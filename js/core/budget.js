/**
 * Self-Enforcing Performance Budget, Feature Plugin Guardrails & Scene Auditor (`MRC.Budget`):
 * - Hard Architectural Budgets:
 *     MAX_DRAW_CALLS: 160 | MAX_TRIANGLES: 220,000 | MAX_POINT_LIGHTS: 0
 *     SHADOW_MIN_RADIUS: 0.75m | TARGET_FRAME_MS: 16.8ms (60 FPS)
 * - `registerFeature(spec, targetParent, ctx)`: Standardized plugin contract for Stage 11+
 *   advancements. Automatically strips stray `THREE.PointLight`s, tags small props as `microProp`,
 *   enforces `castShadow = false` below `SHADOW_MIN_RADIUS`, and applies zero-copy r128
 *   `InstancedMesh` world `boundingSphere` frustum culling.
 * - `auditScene(scene, renderer)`: Computes structural & live draw-call estimates, active
 *   triangles, unique material count, shadow casters, and budget compliance report.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const BUDGETS = Object.freeze({
    MAX_DRAW_CALLS: 160,
    MAX_TRIANGLES: 220000,
    MAX_POINT_LIGHTS: 0,
    SHADOW_MIN_RADIUS: 0.75,
    MICRO_MAX_RADIUS: 0.72,
    TARGET_FRAME_MS: 16.8
  });

  const features = Object.create(null);
  const featureOrder = [];
  let frameEmaMs = 16.0;
  let frameSamples = 0;
  let _m4 = null;

  function maxAxisScale(m) {
    const e = m.elements;
    const sx = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
    const sy = e[4] * e[4] + e[5] * e[5] + e[6] * e[6];
    const sz = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
    return Math.sqrt(Math.max(sx, sy, sz));
  }

  function countGeoTriangles(geo) {
    if (!geo) return 0;
    if (geo.index) return Math.floor(geo.index.count / 3);
    const pos = geo.attributes && geo.attributes.position;
    return pos ? Math.floor(pos.count / 3) : 0;
  }

  function effectiveRadius(mesh) {
    const geo = mesh.geometry;
    if (!geo) return 0;
    const base = (geo.userData && geo.userData._baseSharedGeo) ? geo.userData._baseSharedGeo : geo;
    if (!base.boundingSphere) base.computeBoundingSphere();
    const r0 = base.boundingSphere ? base.boundingSphere.radius : 0;
    if (mesh.isInstancedMesh) {
      if (!_m4) _m4 = new THREE.Matrix4();
      let maxR = 0;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, _m4);
        const ri = r0 * maxAxisScale(_m4);
        if (ri > maxR) maxR = ri;
      }
      return maxR * maxAxisScale(mesh.matrixWorld);
    }
    return r0 * maxAxisScale(mesh.matrixWorld);
  }

  function enforceSubtree(root, spec) {
    const minShadowR = typeof spec.shadowMinRadius === 'number' ? spec.shadowMinRadius : BUDGETS.SHADOW_MIN_RADIUS;
    const stats = { meshes: 0, instancedMeshes: 0, triangles: 0, strippedPointLights: 0, demotedShadows: 0 };
    const killLights = [];

    root.updateMatrixWorld(true);
    root.traverse(function (node) {
      if (node.isPointLight || node.isSpotLight) {
        killLights.push(node);
        return;
      }
      if (!node.isMesh) return;

      node.userData = node.userData || {};
      node.userData.featureId = spec.id;

      const tris = countGeoTriangles(node.geometry);
      if (node.isInstancedMesh) {
        stats.instancedMeshes++;
        stats.triangles += tris * Math.max(0, node.count);
      } else {
        stats.meshes++;
        stats.triangles += tris;
      }

      const effR = effectiveRadius(node);
      if (spec.isMicro || (effR > 0 && effR < BUDGETS.MICRO_MAX_RADIUS && node.userData.microProp !== false)) {
        node.userData.microProp = true;
        if (node.castShadow) { node.castShadow = false; stats.demotedShadows++; }
      } else if (node.castShadow && effR > 0 && effR < minShadowR) {
        node.castShadow = false;
        stats.demotedShadows++;
      }

      if (node.isInstancedMesh && MRC.Batcher && typeof MRC.Batcher.computeInstancedBoundingSphere === 'function') {
        if (!node.userData.allowNoCull) MRC.Batcher.computeInstancedBoundingSphere(node);
      }
    });

    for (let i = 0; i < killLights.length; i++) {
      const l = killLights[i];
      if (l.parent) l.parent.remove(l);
      stats.strippedPointLights++;
    }
    return stats;
  }

  function registerFeature(spec, targetParent, ctx) {
    if (!spec || typeof spec.id !== 'string' || typeof spec.buildFn !== 'function') {
      throw new Error('[MRC.Budget] registerFeature requires { id, buildFn }');
    }
    if (!features[spec.id]) featureOrder.push(spec.id);

    const group = new THREE.Group();
    group.name = 'Feature_' + spec.id;
    if (targetParent && targetParent.isObject3D) targetParent.add(group);

    const out = spec.buildFn(group, ctx);
    const stats = enforceSubtree(targetParent && group.children.length === 0 ? targetParent : group, spec);
    if (group.children.length === 0 && group.parent) group.parent.remove(group);

    features[spec.id] = { id: spec.id, stage: spec.stage || 0, stats: stats, output: out };
    return out;
  }

  function recordFrameTime(dtSec) {
    const ms = dtSec * 1000;
    if (!(ms > 0 && ms < 250)) return;
    frameSamples++;
    frameEmaMs = frameSamples === 1 ? ms : (frameEmaMs * 0.92 + ms * 0.08);
  }

  function auditScene(scene, renderer, camera, keyLight) {
    let camFrustum = null, shFrustum = null;
    if (camera && camera.projectionMatrix) {
      camera.updateMatrixWorld(true);
      camFrustum = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      );
    }
    if (keyLight && keyLight.shadow && keyLight.shadow.camera) {
      const sc = keyLight.shadow.camera;
      sc.updateProjectionMatrix();
      sc.updateMatrixWorld(true);
      shFrustum = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse)
      );
    }
    scene.updateMatrixWorld(true);
    let totalMeshes = 0, instancedBatches = 0, sectorChunks = 0, pointLights = 0;
    let totalTriangles = 0, shadowCasters = 0, unculledInstanced = 0;
    let expectedCamDraws = 0, expectedShadowDraws = 0;
    const matSet = new Set();

    function walk(node, inSector) {
      if (!node.visible) return;
      const isSec = inSector || node.name === 'StaticWorldSectorChunks';
      if (node.isPointLight) pointLights++;

      if (node.isMesh && (!node.isInstancedMesh || node.count > 0)) {
        totalMeshes++;
        if (isSec) sectorChunks++;
        const mt = node.material;
        if (mt && mt.uuid) matSet.add(mt.uuid);
        const tris = countGeoTriangles(node.geometry);

        if (node.isInstancedMesh) {
          instancedBatches++;
          totalTriangles += tris * node.count;
          if (!node.frustumCulled && !(node.userData && (node.userData.allowNoCull || node.userData.dynamic))) {
            unculledInstanced++;
          }
        } else {
          totalTriangles += tris;
        }

        let inCam = true;
        if (node.frustumCulled && camFrustum) {
          if (node.geometry && !node.geometry.boundingSphere) node.geometry.computeBoundingSphere();
          inCam = camFrustum.intersectsObject(node);
        }
        if (inCam) expectedCamDraws += (camFrustum ? 1.0 : (node.frustumCulled ? 0.42 : 1.0));

        if (node.castShadow) {
          shadowCasters++;
          let inSh = true;
          if (node.frustumCulled && shFrustum) {
            if (node.geometry && !node.geometry.boundingSphere) node.geometry.computeBoundingSphere();
            inSh = shFrustum.intersectsObject(node);
          }
          if (inSh) expectedShadowDraws += (shFrustum ? 0.5 : 0.22); // 0.5x for 2-frame interleaved shadow cadence
        }
      }

      for (let i = 0; i < node.children.length; i++) {
        walk(node.children[i], isSec);
      }
    }
    walk(scene, false);

    const liveCalls = (renderer && renderer.info && renderer.info.render && renderer.info.render.calls > 0)
      ? renderer.info.render.calls
      : 0;
    const structuralEstimate = Math.round(expectedCamDraws + expectedShadowDraws);
    const estimatedDrawCalls = liveCalls > 0 ? liveCalls : structuralEstimate;

    const violations = [];
    if (estimatedDrawCalls > BUDGETS.MAX_DRAW_CALLS) {
      violations.push('MAX_DRAW_CALLS exceeded: ' + estimatedDrawCalls + ' > ' + BUDGETS.MAX_DRAW_CALLS);
    }
    if (totalTriangles > BUDGETS.MAX_TRIANGLES) {
      violations.push('MAX_TRIANGLES exceeded: ' + totalTriangles + ' > ' + BUDGETS.MAX_TRIANGLES);
    }
    if (pointLights > BUDGETS.MAX_POINT_LIGHTS) {
      violations.push('MAX_POINT_LIGHTS exceeded: ' + pointLights + ' > 0');
    }
    if (unculledInstanced > 0) {
      violations.push('Unculled static InstancedMeshes: ' + unculledInstanced);
    }

    return {
      passed: violations.length === 0,
      totalMeshes,
      instancedBatches,
      sectorChunks,
      pointLights,
      uniqueMaterials: matSet.size,
      shadowCasters,
      unculledInstanced,
      totalTriangles,
      estimatedDrawCalls,
      frameEmaMs: +frameEmaMs.toFixed(2),
      violations
    };
  }

  MRC.Budget = {
    BUDGETS,
    registerFeature,
    recordFrameTime,
    auditScene,
    getFeatures: function () { return featureOrder.map(function (k) { return features[k]; }); }
  };
})(window.MRC);
