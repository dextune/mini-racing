/**
 * Declarative Commonized Primitives & Terrain-Continuous Prefab Builders (`MRC.Primitives`):
 * - Eliminates duplicated `new THREE.BoxGeometry` / `CylinderGeometry` / `SphereGeometry` calls
 *   by routing all shapes through `MRC.Registry`.
 * - `addGroundedPlinth`: Samples 4 corners + 4 midpoints in rotated world space and builds a
 *   battered masonry/concrete foundation plinth extending 0.85m below the lowest hillside corner
 *   so ZERO buildings, stations, stands, towers, or shrines ever float on slopes!
 * - `addGableRoof`, `addSaggingWire`, `addBuntingString`, `addTerrainFenceLoop`, `addSpectator`.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const R = MRC.Registry;
  const { lerp, localToWorldXZ } = MRC.Math;

  function applyTransform(mesh, pos, rot) {
    if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) {
      if (rot[3]) mesh.rotation.order = rot[3];
      mesh.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    }
    return mesh;
  }

  function box(w, h, d, mat, pos, rot) {
    const keepUV = Boolean(mat && (mat.map || mat.normalMap || mat.roughnessMap || mat.bumpMap));
    return applyTransform(new THREE.Mesh(R.boxGeo(w, h, d, keepUV), mat), pos, rot);
  }

  function cyl(rt, rb, h, segs, mat, pos, rot, openEnded) {
    const keepUV = Boolean(mat && (mat.map || mat.normalMap || mat.roughnessMap || mat.bumpMap));
    return applyTransform(new THREE.Mesh(R.cylGeo(rt, rb, h, segs, openEnded, keepUV), mat), pos, rot);
  }

  function cone(r, h, segs, mat, pos, rot) {
    const keepUV = Boolean(mat && (mat.map || mat.normalMap || mat.roughnessMap || mat.bumpMap));
    return applyTransform(new THREE.Mesh(R.coneGeo(r, h, segs, keepUV), mat), pos, rot);
  }

  function sphere(r, ws, hs, mat, pos, sc) {
    const keepUV = Boolean(mat && (mat.map || mat.normalMap || mat.roughnessMap || mat.bumpMap));
    const m = new THREE.Mesh(R.sphereGeo(r, ws, hs, keepUV), mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (sc) m.scale.set(sc[0], sc[1], sc[2]);
    return m;
  }

  /**
   * Guarantees zero floating building corners on sloped hillsides!
   * Samples 9 footprint points in world space and extends a stone/concrete foundation
   * plinth + top coping slab down to `minCornerY - buryDepth`.
   */
  function addGroundedPlinth(parentGroup, worldX, worldZ, rotY, width, depth, getTerrainHeight, plinthMat, copingMat, baseLocalY) {
    const yOrigin = parentGroup.position.y;
    const topLocalY = baseLocalY !== undefined ? baseLocalY : 0.04;
    const hw = width * 0.5, hd = depth * 0.5;
    const probes = [
      [-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd],
      [0, -hd], [0, hd], [-hw, 0], [hw, 0], [0, 0]
    ];
    let minWorldY = Infinity;
    for (let i = 0; i < probes.length; i++) {
      const wp = localToWorldXZ(worldX, worldZ, rotY, probes[i][0], probes[i][1]);
      const h = getTerrainHeight(wp.x, wp.z);
      if (h < minWorldY) minWorldY = h;
    }
    const bottomWorldY = minWorldY - 0.85;
    const topWorldY = yOrigin + topLocalY;
    const plinthH = Math.max(0.45, topWorldY - bottomWorldY);
    const plinth = box(width + 0.28, plinthH, depth + 0.28, plinthMat, [0, topLocalY - plinthH * 0.5, 0]);
    parentGroup.add(plinth);
    if (copingMat) {
      const coping = box(width + 0.36, 0.08, depth + 0.36, copingMat, [0, topLocalY + 0.02, 0]);
      parentGroup.add(coping);
    }
    return plinth;
  }

  function addGableRoof(parentGroup, width, depth, baseY, pitchRad, overhang, roofMat, ridgeMat, fasciaMat) {
    const ov = overhang !== undefined ? overhang : 0.42;
    const slopeSpan = (depth * 0.5 + ov) / Math.cos(pitchRad);
    const rise = Math.tan(pitchRad) * (depth * 0.28);
    const zOff = (depth * 0.5 + ov) * 0.5;
    const r1 = box(width + ov * 2, 0.11, slopeSpan, roofMat, [0, baseY + rise, zOff], [pitchRad, 0, 0]);
    const r2 = box(width + ov * 2, 0.11, slopeSpan, roofMat, [0, baseY + rise, -zOff], [-pitchRad, 0, 0]);
    parentGroup.add(r1, r2);
    if (ridgeMat) {
      const ridgeH = baseY + Math.tan(pitchRad) * (depth * 0.5 + ov * 0.35) + 0.06;
      parentGroup.add(box(width + ov * 2 + 0.08, 0.16, 0.22, ridgeMat, [0, ridgeH, 0]));
    }
    if (fasciaMat) {
      const eaveY = baseY - 0.04;
      parentGroup.add(
        box(width + ov * 2, 0.10, 0.06, fasciaMat, [0, eaveY, depth * 0.5 + ov]),
        box(width + ov * 2, 0.10, 0.06, fasciaMat, [0, eaveY, -(depth * 0.5 + ov)])
      );
    }
  }

  function addSaggingWire(scene, p1, p2, sag, radius, cableMat, segs) {
    const n = segs || 10;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = new THREE.Vector3().lerpVectors(p1, p2, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      pts.push(p);
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, radius || 0.018, 4, false), cableMat);
    scene.add(tube);
    return tube;
  }

  const BUNTING_COLS = [0xD93829, 0xE6B828, 0x2B6CB0, 0xF2EFE6, 0x389852, 0xE27228];
  let _flagGeo = null;
  function addBuntingString(scene, p1, p2, sag, count, cableMat) {
    addSaggingWire(scene, p1, p2, sag, 0.016, cableMat, 10);
    if (!_flagGeo) {
      _flagGeo = new THREE.ConeGeometry(0.21, 0.40, 3);
      _flagGeo.rotateX(Math.PI);
      _flagGeo.userData.registryShared = true;
    }
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const pt = new THREE.Vector3().lerpVectors(p1, p2, t);
      pt.y -= Math.sin(t * Math.PI) * sag + 0.17;
      const flag = new THREE.Mesh(_flagGeo, R.getStdMat(BUNTING_COLS[i % BUNTING_COLS.length], 0.78, 0, false));
      flag.position.copy(pt);
      scene.add(flag);
    }
  }

  function addTerrainFenceLoop(scene, centerX, centerZ, rotY, corners, segCounts, gatePredicate, isSafeFn, getHeightFn, postMat, railMat) {
    const cosF = Math.cos(rotY), sinF = Math.sin(rotY);
    for (let side = 0; side < corners.length; side++) {
      const cA = corners[side], cB = corners[(side + 1) % corners.length];
      const segs = segCounts[side] || 6;
      let prevPt = null;
      for (let k = 0; k <= segs; k++) {
        const lx = lerp(cA[0], cB[0], k / segs), lz = lerp(cA[1], cB[1], k / segs);
        const wx = centerX + lx * cosF + lz * sinF, wz = centerZ - lx * sinF + lz * cosF;
        if (isSafeFn && !isSafeFn(wx, wz, 1.2)) { prevPt = null; continue; }
        const wy = getHeightFn(wx, wz);
        const post = box(0.14, 1.42, 0.14, postMat, [wx, wy + 0.48, wz], [0, rotY, 0]);
        post.castShadow = true;
        scene.add(post);
        const curPt = { x: wx, y: wy, z: wz };
        if (prevPt && (!gatePredicate || !gatePredicate(side, k))) {
          const dx = curPt.x - prevPt.x, dy = curPt.y - prevPt.y, dz = curPt.z - prevPt.z;
          const hLen = Math.hypot(dx, dz), fullLen = Math.hypot(hLen, dy);
          const yawR = Math.atan2(dx, dz), pitchR = -Math.atan2(dy, hLen);
          [0.48, 0.92].forEach(function (rh) {
            const rail = box(0.07, 0.10, fullLen + 0.06, railMat,
              [(prevPt.x + curPt.x) * 0.5, (prevPt.y + curPt.y) * 0.5 + rh, (prevPt.z + curPt.z) * 0.5],
              [pitchR, yawR, 0, 'YXZ']);
            rail.castShadow = true;
            scene.add(rail);
          });
        }
        prevPt = curPt;
      }
    }
  }

  function addSpectator(parent, x, y, z, yaw, shirtHex, headMat) {
    const sg = new THREE.Group();
    sg.position.set(x, y, z);
    if (yaw) sg.rotation.y = yaw;
    sg.add(
      cyl(0.055, 0.06, 0.30, 6, R.getStdMat(0x252A34, 0.88, 0, false), [-0.05, 0.15, 0]),
      cyl(0.055, 0.06, 0.30, 6, R.getStdMat(0x252A34, 0.88, 0, false), [ 0.05, 0.15, 0]),
      cyl(0.105, 0.13, 0.44, 7, R.getStdMat(shirtHex, 0.82, 0, false), [0, 0.48, 0]),
      sphere(0.11, 8, 6, headMat, [0, 0.80, 0])
    );
    parent.add(sg);
    return sg;
  }

  MRC.Primitives = {
    box, cyl, cone, sphere,
    addGroundedPlinth, addGableRoof, addSaggingWire, addBuntingString,
    addTerrainFenceLoop, addSpectator
  };
})(window.MRC);
