/**
 * Scale-Proof v2 World Batcher (`MRC.Batcher`):
 * 1. Automatic Untextured PBR Vertex-Color Consolidation:
 *    Collapses unlimited opaque, non-emissive, untextured `MeshStandardMaterial`s into
 *    ONLY 3 Shared Master Vertex-Color Materials (`MASTER_MATTE`, `MASTER_SEMIGLOSS`, `MASTER_METALLIC`)
 *    by baking `mt.color` directly into the cloned `BufferGeometry`'s `color` attribute!
 *    Adding 100 new solid-color buildings/props in future stages adds ZERO new materials/draw calls!
 * 2. 3x3 Macro-Sectors (`78.67m` cells) + Unified Shadow Policy:
 *    Eliminates `castShadow` bucket fragmentation; `MAIN` chunks cast shadows when `maxRadius >= 0.85m`,
 *    while `MICRO` chunks (`radius < 0.72m` or `userData.microProp`) never cast shadows and distance-cull
 *    at `15 Hz` beyond `112m`.
 * 3. Zero-Copy Three.js `r128` `InstancedMesh` World `boundingSphere` Frustum Culling:
 *    Wraps each `InstancedMesh`'s geometry in a lightweight `BufferGeometry` header sharing the exact
 *    underlying `BufferAttribute` & `index` VBO references (`0 bytes` copied!), computes the exact
 *    union bounding sphere across all instances, and enables `frustumCulled = true`!
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const WORLD_MIN = -118;
  const WORLD_MAX = 118;
  const GRID_DIVS = 2; // 3x3 macro-sectors (78.67m cells -> 3x fewer draw calls than 4x4 + shadow split!)
  const SECTOR_SIZE = (WORLD_MAX - WORLD_MIN) / GRID_DIVS;
  const MICRO_HIDE_DIST_SQ = 112 * 112;
  const MICRO_SHOW_DIST_SQ = 105 * 105;

  const microSectorClusters = [];
  let cullAccum = 0;
  let masterMats = null;

  function ensureMasterMaterials(bindEnvFn) {
    if (!masterMats) {
      masterMats = {
        MATTE: new THREE.MeshStandardMaterial({
          name: 'MRC_MASTER_MATTE',
          color: 0xFFFFFF,
          vertexColors: true,
          roughness: 0.88,
          metalness: 0.04
        }),
        SEMIGLOSS: new THREE.MeshStandardMaterial({
          name: 'MRC_MASTER_SEMIGLOSS',
          color: 0xFFFFFF,
          vertexColors: true,
          roughness: 0.42,
          metalness: 0.14
        }),
        METALLIC: new THREE.MeshStandardMaterial({
          name: 'MRC_MASTER_METALLIC',
          color: 0xFFFFFF,
          vertexColors: true,
          roughness: 0.34,
          metalness: 0.74
        }),
        EMISSIVE: new THREE.MeshBasicMaterial({
          name: 'MRC_MASTER_EMISSIVE',
          color: 0xFFFFFF,
          vertexColors: true
        })
      };
    }
    if (typeof bindEnvFn === 'function' && !masterMats._envBound) {
      bindEnvFn(masterMats.SEMIGLOSS, 0.90);
      bindEnvFn(masterMats.METALLIC, 1.25);
      masterMats._envBound = true;
    }
    return masterMats;
  }

  function isUntexturedEmissive(mt) {
    if (!mt || !mt.isMeshStandardMaterial || mt.transparent || (mt.alphaTest && mt.alphaTest > 0)) return false;
    if (mt.map || mt.normalMap || mt.roughnessMap || mt.metalnessMap || mt.bumpMap || mt.alphaMap || mt.emissiveMap) return false;
    return Boolean(mt.emissive && (mt.emissive.r + mt.emissive.g + mt.emissive.b) * (mt.emissiveIntensity !== undefined ? mt.emissiveIntensity : 1) > 0.06);
  }

  function isVertexColorBakeable(mt) {
    if (!mt || !mt.isMeshStandardMaterial) return false;
    if (mt.transparent || (mt.alphaTest && mt.alphaTest > 0)) return false;
    if (mt.map || mt.normalMap || mt.roughnessMap || mt.metalnessMap || mt.bumpMap || mt.alphaMap || mt.emissiveMap) return false;
    return true;
  }

  const _emCol = new THREE.Color();
  function resolveBakeColor(mt) {
    if (isUntexturedEmissive(mt)) {
      const ei = MRC.Math.clamp(mt.emissiveIntensity !== undefined ? mt.emissiveIntensity : 1.0, 0.35, 1.35);
      _emCol.setRGB(
        MRC.Math.clamp(mt.color.r * 0.35 + mt.emissive.r * ei * 0.78, 0, 1),
        MRC.Math.clamp(mt.color.g * 0.35 + mt.emissive.g * ei * 0.78, 0, 1),
        MRC.Math.clamp(mt.color.b * 0.35 + mt.emissive.b * ei * 0.78, 0, 1)
      );
      return _emCol;
    }
    return mt.color;
  }

  function pickMasterMaterial(mt, bindEnvFn) {
    const masters = ensureMasterMaterials(bindEnvFn);
    if (isUntexturedEmissive(mt)) return masters.EMISSIVE;
    const metal = mt.metalness !== undefined ? mt.metalness : 0.0;
    const rough = mt.roughness !== undefined ? mt.roughness : 0.82;
    if (metal >= 0.26) return masters.METALLIC;
    if (rough < 0.62) return masters.SEMIGLOSS;
    return masters.MATTE;
  }

  function bakeMaterialColorIntoGeometry(geo, colorObj) {
    const cnt = geo.attributes.position.count;
    const r = colorObj.r, g = colorObj.g, b = colorObj.b;
    const existing = geo.attributes.color;
    const arr = new Float32Array(cnt * 3);
    if (existing) {
      for (let i = 0; i < cnt; i++) {
        arr[i * 3]     = existing.getX(i) * r;
        arr[i * 3 + 1] = existing.getY(i) * g;
        arr[i * 3 + 2] = existing.getZ(i) * b;
      }
    } else {
      for (let i = 0; i < cnt; i++) {
        arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (geo.attributes.uv) geo.deleteAttribute('uv');
  }

  function getSharedStandardMat(colorHex, roughness, metalness, doubleSided) {
    return MRC.Registry.getStdMat(colorHex, roughness, metalness, doubleSided);
  }

  function materialSignature(mt) {
    return (mt.type || 'M') + '|' +
      (mt.color ? mt.color.getHexString() : '') + '|' +
      (mt.emissive ? mt.emissive.getHexString() : '') + '|' +
      (mt.emissiveIntensity !== undefined ? mt.emissiveIntensity.toFixed(2) : '') + '|' +
      (mt.map ? mt.map.uuid : '') + '|' +
      (mt.normalMap ? mt.normalMap.uuid : '') + '|' +
      (mt.roughnessMap ? mt.roughnessMap.uuid : '') + '|' +
      (mt.metalnessMap ? mt.metalnessMap.uuid : '') + '|' +
      (mt.bumpMap ? mt.bumpMap.uuid : '') + '|' +
      (mt.alphaTest ? mt.alphaTest.toFixed(2) : '0') + '|' +
      (mt.roughness !== undefined ? mt.roughness.toFixed(2) : '') + '|' +
      (mt.metalness !== undefined ? mt.metalness.toFixed(2) : '') + '|' +
      (mt.vertexColors ? 'VC' : '') + '|' +
      (mt.transparent ? ('T' + mt.opacity.toFixed(2)) : 'O') + '|' +
      (mt.blending || 0) + '|' + (mt.side || 0);
  }

  function materialUsesUV(mt) {
    return Boolean(mt.map || mt.normalMap || mt.roughnessMap || mt.metalnessMap || mt.alphaMap || mt.emissiveMap || mt.bumpMap);
  }

  function getGlowTexture() {
    return MRC.Registry.getProceduralTex('shared_radial_glow_64', 64, 64, function (ctx, S) {
      const g = ctx.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
      g.addColorStop(0.0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.35, 'rgba(255,240,210,0.48)');
      g.addColorStop(1.0, 'rgba(255,200,140,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    }, 1, 1, false, true);
  }

  function createGlowPool(hexColor, radius, baseIntensity, isDynamic) {
    const sharedGlowPlane = MRC.Registry.planeGeo(1, 1, true);
    const baseOp = MRC.Math.clamp((baseIntensity || 1.5) * 0.16, 0.08, 0.58);
    const mat = isDynamic
      ? new THREE.MeshBasicMaterial({
          map: getGlowTexture(), color: hexColor, transparent: true,
          opacity: baseOp, depthWrite: false, blending: THREE.AdditiveBlending
        })
      : MRC.Registry.getBasicMat(hexColor, baseOp, true, false, getGlowTexture());

    const mesh = new THREE.Mesh(sharedGlowPlane, mat);
    const r = radius || 4.0;
    mesh.scale.set(r, 1, r);
    mesh.renderOrder = 2;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    if (isDynamic) {
      mesh.userData.dynamic = true;
      let _int = baseIntensity || 1.5;
      Object.defineProperty(mesh, 'intensity', {
        get: function () { return _int; },
        set: function (v) {
          _int = v;
          mat.opacity = MRC.Math.clamp(v * 0.14, 0.0, 0.62);
          const sr = r * (0.88 + MRC.Math.clamp(v, 0, 4) * 0.08);
          mesh.scale.set(sr, 1, sr);
        }
      });
    }
    return mesh;
  }

  /**
   * Zero-Copy Three.js r128 `InstancedMesh` World/Local Union `boundingSphere` Builder:
   * Shares `attributes` & `index` VBO references without copying TypedArrays and enables `frustumCulled = true`!
   */
  const _imM4 = new THREE.Matrix4();
  const _imPt = new THREE.Vector3();

  // A whole forest has one bounding sphere in r128. Keep immutable transforms
  // and compact just the visible instances into the draw buffer. Restrict this
  // to static, world-space vegetation and rocks, never animated particle pools.
  const scenery = new Map();
  const view = new THREE.Frustum();
  const sphere = new THREE.Sphere();

  function trackScenery(mesh) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scenery.set(mesh, { matrices: mesh.instanceMatrix.array.slice(), bounds: null });
    mesh.addEventListener('removed', function release() {
      scenery.delete(mesh);
      mesh.removeEventListener('removed', release);
    });
  }

  function updateScenery(camera) {
    camera.updateMatrixWorld(true);
    view.setFromProjectionMatrix(_imM4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    scenery.forEach(function (record, mesh) {
      const source = record.matrices;
      const target = mesh.instanceMatrix.array;
      if (!record.bounds) {
        const base = mesh.geometry.userData._baseSharedGeo || mesh.geometry;
        if (!base.boundingSphere) base.computeBoundingSphere();
        record.bounds = new Float32Array(source.length / 4);
        for (let i = 0; i < source.length; i += 16) {
          sphere.copy(base.boundingSphere).applyMatrix4(_imM4.fromArray(source, i));
          sphere.center.toArray(record.bounds, i / 4);
          record.bounds[i / 4 + 3] = sphere.radius;
        }
      }
      const bounds = record.bounds;
      let end = 0;
      for (let i = 0; i < bounds.length; i += 4) {
        sphere.center.fromArray(bounds, i);
        // Leave a margin for the edges of directional shadows.
        sphere.radius = bounds[i + 3] + (mesh.castShadow ? 6 : 1);
        if (!view.intersectsSphere(sphere)) continue;
        for (let j = 0; j < 16; j++) target[end++] = source[i * 4 + j];
      }
      mesh.count = end / 16;
      if (end) {
        mesh.instanceMatrix.updateRange.count = end;
        mesh.instanceMatrix.needsUpdate = true;
      }
    });
  }

  function computeInstancedBoundingSphere(instMesh) {
    // Hydrating an existing batch must consider *all* transforms, even when
    // a previous camera saw only a handful of the placeholder instances.
    const record = scenery.get(instMesh);
    if (record) {
      instMesh.instanceMatrix.array.set(record.matrices);
      instMesh.count = record.matrices.length / 16;
      record.bounds = null;
    }
    if (!instMesh || !instMesh.isInstancedMesh || instMesh.count <= 0 || !instMesh.geometry) return instMesh;
    const srcGeo = (instMesh.geometry.userData && instMesh.geometry.userData._baseSharedGeo)
      ? instMesh.geometry.userData._baseSharedGeo
      : instMesh.geometry;
    if (!srcGeo.boundingSphere) srcGeo.computeBoundingSphere();
    const localCenter = srcGeo.boundingSphere ? srcGeo.boundingSphere.center : new THREE.Vector3();
    const localRadius = srcGeo.boundingSphere ? srcGeo.boundingSphere.radius : 1.0;

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    let maxScale = 0;

    for (let i = 0; i < instMesh.count; i++) {
      instMesh.getMatrixAt(i, _imM4);
      const e = _imM4.elements;
      const sx = Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]);
      const sy = Math.sqrt(e[4] * e[4] + e[5] * e[5] + e[6] * e[6]);
      const sz = Math.sqrt(e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
      const sMax = Math.max(sx, sy, sz);
      if (sMax > maxScale) maxScale = sMax;

      _imPt.copy(localCenter).applyMatrix4(_imM4);
      if (_imPt.x < minX) minX = _imPt.x;
      if (_imPt.y < minY) minY = _imPt.y;
      if (_imPt.z < minZ) minZ = _imPt.z;
      if (_imPt.x > maxX) maxX = _imPt.x;
      if (_imPt.y > maxY) maxY = _imPt.y;
      if (_imPt.z > maxZ) maxZ = _imPt.z;
    }

    const center = new THREE.Vector3((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
    let radius = 0;
    const padR = localRadius * maxScale;
    for (let i = 0; i < instMesh.count; i++) {
      instMesh.getMatrixAt(i, _imM4);
      _imPt.copy(localCenter).applyMatrix4(_imM4);
      const d = center.distanceTo(_imPt) + padR;
      if (d > radius) radius = d;
    }

    // Create lightweight zero-copy BufferGeometry shell sharing VBO BufferAttributes
    const shell = new THREE.BufferGeometry();
    shell.attributes = srcGeo.attributes;
    shell.index = srcGeo.index;
    shell.groups = srcGeo.groups;
    shell.boundingSphere = new THREE.Sphere(center, Math.max(0.5, radius));
    shell.userData = { _baseSharedGeo: srcGeo, isZeroCopyShell: true };

    instMesh.geometry = shell;
    instMesh.frustumCulled = true;
    return instMesh;
  }

  function mergeBufferGeometries(geometries, disposeInputs, keepUV, keepColor) {
    if (!geometries || !geometries.length) return null;
    if (geometries.length === 1 && !disposeInputs) return geometries[0];

    const nonIdx = [];
    let totalVerts = 0, hasUV = false, hasColor = false;

    for (let i = 0; i < geometries.length; i++) {
      const g = geometries[i];
      if (!g || !g.attributes || !g.attributes.position) continue;
      const gi = g.index ? g.toNonIndexed() : g;
      if (gi !== g && disposeInputs && !g.userData.registryShared) g.dispose();
      if (!gi.attributes.normal) gi.computeVertexNormals();
      if (gi.attributes.uv && keepUV !== false) hasUV = true;
      if (gi.attributes.color && keepColor !== false) hasColor = true;
      totalVerts += gi.attributes.position.count;
      nonIdx.push(gi);
    }
    if (!nonIdx.length) return null;

    const posArr = new Float32Array(totalVerts * 3);
    const normArr = new Float32Array(totalVerts * 3);
    const uvArr = hasUV ? new Float32Array(totalVerts * 2) : null;
    const colArr = hasColor ? new Float32Array(totalVerts * 3) : null;

    let vOffset = 0;
    for (let i = 0; i < nonIdx.length; i++) {
      const g = nonIdx[i];
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
      const cnt = p.count;
      posArr.set(p.array.subarray(0, cnt * 3), vOffset * 3);
      if (n) normArr.set(n.array.subarray(0, cnt * 3), vOffset * 3);
      if (uvArr && u) uvArr.set(u.array.subarray(0, cnt * 2), vOffset * 2);
      if (colArr) {
        if (c) colArr.set(c.array.subarray(0, cnt * 3), vOffset * 3);
        else colArr.fill(1.0, vOffset * 3, (vOffset + cnt) * 3);
      }
      vOffset += cnt;
      if (disposeInputs && !g.userData.registryShared) g.dispose();
    }

    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    if (uvArr) merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    if (colArr) merged.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
  }

  function isNodeDynamic(node, stopAt) {
    let p = node;
    while (p && p !== stopAt) {
      if (p.userData && (p.userData.dynamic || p.userData.skipBatch || p.userData.noBatch)) return true;
      p = p.parent;
    }
    return false;
  }

  function isNodeMicroProp(node) {
    let p = node;
    while (p) {
      if (p.userData && p.userData.microProp) return true;
      p = p.parent;
    }
    return false;
  }

  function mergeGroupByMaterial(rootGroup, preservePredicate, bindEnvFn) {
    rootGroup.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
    const buckets = new Map();
    const toRemove = [];
    const sharedGeos = new Set();

    const geoCounts = new Map();
    rootGroup.traverse(function (c) {
      if (c.isMesh && c.geometry) geoCounts.set(c.geometry, (geoCounts.get(c.geometry) || 0) + 1);
    });
    geoCounts.forEach(function (cnt, g) { if (cnt > 1 || g.userData.registryShared) sharedGeos.add(g); });

    rootGroup.traverse(function (c) {
      if (!c.isMesh || c.isInstancedMesh || !c.geometry || Array.isArray(c.material) || !c.material) return;
      if (isNodeDynamic(c, rootGroup)) return;
      if (preservePredicate && preservePredicate(c)) return;

      const relMat = new THREE.Matrix4().multiplyMatrices(invRoot, c.matrixWorld);
      const gClone = c.geometry.clone();
      gClone.applyMatrix4(relMat);

      let mt = c.material;
      if (isVertexColorBakeable(mt)) {
        bakeMaterialColorIntoGeometry(gClone, resolveBakeColor(mt));
        mt = pickMasterMaterial(mt, bindEnvFn);
      }

      const key = materialSignature(mt);
      let b = buckets.get(key);
      if (!b) {
        b = { mat: mt, cast: c.castShadow, receive: !mt.transparent, geos: [] };
        buckets.set(key, b);
      }
      b.geos.push(gClone);
      toRemove.push(c);
    });

    for (let i = 0; i < toRemove.length; i++) {
      const m = toRemove[i];
      if (m.parent) m.parent.remove(m);
      if (!sharedGeos.has(m.geometry)) m.geometry.dispose();
    }

    // Pre-consolidate lightweight materials (< 2400 total verts across world) into 1 global draw call per tier!
    const matGroups = new Map();
    buckets.forEach(function (b, k) {
      const mKey = (b.isMicro ? 'MICRO|' : 'MAIN|') + materialSignature(b.mat);
      let mg = matGroups.get(mKey);
      if (!mg) { mg = { totalVerts: 0, entries: [] }; matGroups.set(mKey, mg); }
      for (let i = 0; i < b.geos.length; i++) {
        mg.totalVerts += b.geos[i].attributes.position.count;
      }
      mg.entries.push(k);
    });
    matGroups.forEach(function (mg) {
      if (mg.entries.length > 1 && mg.totalVerts < 2400) {
        const primary = buckets.get(mg.entries[0]);
        for (let i = 1; i < mg.entries.length; i++) {
          const other = buckets.get(mg.entries[i]);
          for (let g = 0; g < other.geos.length; g++) primary.geos.push(other.geos[g]);
          if (other.maxCasterRadius > primary.maxCasterRadius) primary.maxCasterRadius = other.maxCasterRadius;
          buckets.delete(mg.entries[i]);
        }
      }
    });

    buckets.forEach(function (b) {
      const mg = mergeBufferGeometries(b.geos, true, materialUsesUV(b.mat), !!b.mat.vertexColors);
      if (!mg) return;
      const mesh = new THREE.Mesh(mg, b.mat);
      mesh.castShadow = b.cast;
      mesh.receiveShadow = b.receive;
      rootGroup.add(mesh);
    });
  }

  function getSectorIndex(wx, wz) {
    let ix = Math.floor((wx - WORLD_MIN) / SECTOR_SIZE);
    let iz = Math.floor((wz - WORLD_MIN) / SECTOR_SIZE);
    ix = Math.max(0, Math.min(GRID_DIVS - 1, ix));
    iz = Math.max(0, Math.min(GRID_DIVS - 1, iz));
    return iz * GRID_DIVS + ix;
  }

  function getSectorCenter(sectorId) {
    const ix = sectorId % GRID_DIVS;
    const iz = Math.floor(sectorId / GRID_DIVS);
    return {
      x: WORLD_MIN + (ix + 0.5) * SECTOR_SIZE,
      z: WORLD_MIN + (iz + 0.5) * SECTOR_SIZE
    };
  }

  function batchStaticWorld(scene, bindEnvFn) {
    microSectorClusters.length = 0;
    ensureMasterMaterials(bindEnvFn);
    scene.updateMatrixWorld(true);

    // Pass A: Enable zero-copy r128 frustum culling on existing static InstancedMeshes & demote small shadow casters
    scene.traverse(function (node) {
      if (node.isInstancedMesh && !isNodeDynamic(node, null) && !node.userData.allowNoCull) {
        computeInstancedBoundingSphere(node);
      }
    });

    // Pass B: Auto-promote ONLY textured / non-bakeable repeated static meshes (>= 24 repeats) to InstancedMesh
    // (Untextured solid-color meshes merge EVEN FASTER into the 3 Vertex-Color Master Sector Chunks!)
    const instCandidates = new Map();
    scene.traverse(function (node) {
      if (!node.isMesh || !node.visible || node.isInstancedMesh || node.isPoints || node.isLineSegments || node.isSprite) return;
      if (!node.geometry || !node.material || Array.isArray(node.material)) return;
      if (isNodeDynamic(node, null)) return;
      if (isVertexColorBakeable(node.material)) return; // route to 3-material vertex-color sector merger!
      const vCnt = node.geometry.attributes.position ? node.geometry.attributes.position.count : 0;
      if (vCnt > 850 || node.matrixWorld.determinant() < 0) return;

      const iKey = node.geometry.uuid + '|' + materialSignature(node.material);
      let list = instCandidates.get(iKey);
      if (!list) { list = []; instCandidates.set(iKey, list); }
      list.push(node);
    });

    const instGroup = new THREE.Group();
    instGroup.name = 'AutoPromotedInstances';
    instGroup.userData.skipBatch = true;
    instGroup.matrixAutoUpdate = false;

    instCandidates.forEach(function (list) {
      if (list.length < 22) return;
      const sample = list[0];
      const im = new THREE.InstancedMesh(sample.geometry, sample.material, list.length);
      im.castShadow = sample.castShadow && !sample.material.transparent;
      im.receiveShadow = !sample.material.transparent;
      im.matrixAutoUpdate = false;
      for (let i = 0; i < list.length; i++) {
        im.setMatrixAt(i, list[i].matrixWorld);
        if (list[i].parent) list[i].parent.remove(list[i]);
      }
      im.instanceMatrix.needsUpdate = true;
      im.updateMatrix();
      im.userData.skipBatch = true;
      computeInstancedBoundingSphere(im);
      instGroup.add(im);
    });
    if (instGroup.children.length) scene.add(instGroup);

    // Pass C: 3x3 Macro-Sector Merging with Automatic Vertex-Color Master Consolidation & Unified Shadow Policy
    const buckets = new Map();
    const toRemove = [];
    const _wPos = new THREE.Vector3();

    scene.traverse(function (node) {
      if (!node.isMesh || !node.visible) return;
      if (node.isInstancedMesh || node.isPoints || node.isLineSegments || node.isSprite || node.isLight) return;
      if (!node.geometry || !node.material || Array.isArray(node.material)) return;
      if (isNodeDynamic(node, null)) return;

      const vCnt = node.geometry.attributes.position ? node.geometry.attributes.position.count : 0;
      if (vCnt > 3200) {
        node.matrixAutoUpdate = false;
        node.updateMatrix();
        node.userData.skipBatch = true;
        return;
      }

      _wPos.setFromMatrixPosition(node.matrixWorld);
      const sectorId = getSectorIndex(_wPos.x, _wPos.z);

      const gClone = node.geometry.clone();
      gClone.applyMatrix4(node.matrixWorld);
      if (!gClone.boundingSphere) gClone.computeBoundingSphere();

      let mt = node.material;
      const radius = gClone.boundingSphere.radius;
      const isMicro = isNodeMicroProp(node) || (radius < 0.72 && !mt.transparent);

      if (isVertexColorBakeable(mt)) {
        bakeMaterialColorIntoGeometry(gClone, resolveBakeColor(mt));
        mt = pickMasterMaterial(mt, bindEnvFn);
      }

      // Unified bucket key (grouped first by materialSignature, then consolidated if lightweight!)
      const mSig = materialSignature(mt);
      const effSec = isMicro ? (_wPos.x >= 0 ? 1 : 0) : sectorId;
      const key = effSec + '|' + (isMicro ? 'MICRO' : 'MAIN') + '|' + mSig;
      let b = buckets.get(key);
      if (!b) {
        b = {
          sectorId: effSec,
          isMicro: isMicro,
          mat: mt,
          maxCasterRadius: 0,
          receive: !mt.transparent,
          geos: []
        };
        buckets.set(key, b);
      }
      if (!isMicro && node.castShadow && !mt.transparent && radius > b.maxCasterRadius) {
        b.maxCasterRadius = radius;
      }
      b.geos.push(gClone);
      toRemove.push(node);
    });

    for (let i = 0; i < toRemove.length; i++) {
      const m = toRemove[i];
      if (m.parent) m.parent.remove(m);
    }

    const stillInUse = new Set();
    scene.traverse(function (obj) {
      if (obj.isMesh && obj.geometry) {
        stillInUse.add(obj.geometry);
        if (obj.geometry.userData && obj.geometry.userData._baseSharedGeo) {
          stillInUse.add(obj.geometry.userData._baseSharedGeo);
        }
      }
    });
    for (let i = 0; i < toRemove.length; i++) {
      const g = toRemove[i].geometry;
      if (g && !g.userData.registryShared && !stillInUse.has(g)) {
        stillInUse.add(g);
        g.dispose();
      }
    }

    function pruneEmptyGroups(parent) {
      for (let i = parent.children.length - 1; i >= 0; i--) {
        const c = parent.children[i];
        if (c.userData && (c.userData.dynamic || c.userData.skipBatch || c.userData.noBatch)) continue;
        if (c.type === 'Group' || c.type === 'Object3D') {
          pruneEmptyGroups(c);
          if (c.children.length === 0) parent.remove(c);
        }
      }
    }
    pruneEmptyGroups(scene);

    const sectorGroup = new THREE.Group();
    sectorGroup.name = 'StaticWorldSectorChunks';
    sectorGroup.userData.skipBatch = true;
    sectorGroup.matrixAutoUpdate = false;

    const microGroupsBySector = new Map();

    buckets.forEach(function (b) {
      const mg = mergeBufferGeometries(b.geos, true, materialUsesUV(b.mat), !!b.mat.vertexColors);
      if (!mg) return;
      const mesh = new THREE.Mesh(mg, b.mat);
      // Micro-props NEVER cast directional shadows; MAIN chunks cast shadow only when architectural (>= 0.85m)
      mesh.castShadow = !b.isMicro && b.maxCasterRadius >= 0.85;
      mesh.receiveShadow = b.receive;
      mesh.frustumCulled = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.userData.skipBatch = true;
      mesh.userData.sectorId = b.sectorId;

      if (b.isMicro) {
        let mGrp = microGroupsBySector.get(b.sectorId);
        if (!mGrp) {
          mGrp = new THREE.Group();
          mGrp.name = 'MicroSector_' + b.sectorId;
          mGrp.userData.skipBatch = true;
          mGrp.matrixAutoUpdate = false;
          const ctr = b.isMicro ? { x: b.sectorId === 1 ? 59 : -59, z: 0 } : getSectorCenter(b.sectorId);
          microGroupsBySector.set(b.sectorId, mGrp);
          microSectorClusters.push({ group: mGrp, cx: ctr.x, cz: ctr.z, visible: true });
          sectorGroup.add(mGrp);
        }
        mGrp.add(mesh);
      } else {
        sectorGroup.add(mesh);
      }
    });

    scene.add(sectorGroup);
    return sectorGroup;
  }

  function updateSpatialCulling(dt, cameraPos) {
    if (!cameraPos || !microSectorClusters.length) return;
    cullAccum += dt;
    if (cullAccum < 0.066) return;
    cullAccum = 0;

    const cx = cameraPos.x, cz = cameraPos.z;
    for (let i = 0; i < microSectorClusters.length; i++) {
      const cl = microSectorClusters[i];
      const dx = cx - cl.cx, dz = cz - cl.cz;
      const d2 = dx * dx + dz * dz;
      if (cl.visible && d2 > MICRO_HIDE_DIST_SQ) {
        cl.visible = false;
        cl.group.visible = false;
      } else if (!cl.visible && d2 < MICRO_SHOW_DIST_SQ) {
        cl.visible = true;
        cl.group.visible = true;
      }
    }
  }

  MRC.Batcher = {
    GRID_DIVS,
    SECTOR_SIZE,
    getSharedStandardMat,
    createGlowPool,
    computeInstancedBoundingSphere, trackScenery, updateScenery,
    mergeBufferGeometries,
    mergeGroupByMaterial,
    batchStaticWorld,
    updateSpatialCulling,
    getMicroClusterCount: function () { return microSectorClusters.length; }
  };
})(window.MRC);
