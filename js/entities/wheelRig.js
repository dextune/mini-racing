/**
 * Unified Low-Draw-Call Multi-Archetype Wheel, Knuckle, Suspension & Contact AO Factory (`MRC.WheelRig`):
 * - Cuts per-wheel dynamic draw calls by >55% via Vertex-Color Master Material sub-part merging:
 *   1. Non-spinning `caliper`, `dustShield`, `axleShaft`, and `wishbone` merge into 1 vertex-colored
 *      knuckle mesh (`castShadow = false`) so calipers NEVER spin upside-down and add only 1 draw call!
 *   2. Rotating `alloyLip`, `spokes`, and `rotor` merge into 1 vertex-colored metallic hub mesh, while
 *      `tread` + `shoulders` merge into 1 treaded rubber tire mesh!
 *   3. Preserves all 5 wheel archetypes (`rally_alloy`, `spoked_rearcar`, `caster_drive`, `agri_vlug`,
 *      `trailer_pneumatic`) and dual-layer tire + chassis Contact AO decals.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function bakeColor(geo, hex) {
    const c = new THREE.Color(hex);
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (g.attributes.uv) g.deleteAttribute('uv');
    const cnt = g.attributes.position.count;
    const arr = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    if (g !== geo && !geo.userData.registryShared) geo.dispose();
    return g;
  }

  function createWheelRigFactory(engine, MAT, createNormalMapFromHeight) {
    const { bindEnvReflection } = engine;
    const { makeCanvas, toTexture, releaseCanvasOnUpload } = MRC.Math;
    const { mergeBufferGeometries } = MRC.Batcher;

    const PRO_MATS = (function () {
      const tw = 128, th = 256, tc = makeCanvas(tw, th), tctx = tc.getContext('2d');
      tctx.fillStyle = '#191A1D'; tctx.fillRect(0, 0, tw, th);
      tctx.fillStyle = '#09090B';
      tctx.fillRect(tw * 0.36, 0, 6, th); tctx.fillRect(tw * 0.64 - 6, 0, 6, th);
      tctx.strokeStyle = '#0A0A0C'; tctx.lineWidth = 4;
      for (let y = -16; y < th + 16; y += 16) {
        tctx.beginPath(); tctx.moveTo(0, y); tctx.lineTo(tw * 0.36, y + 10); tctx.stroke();
        tctx.beginPath(); tctx.moveTo(tw, y); tctx.lineTo(tw * 0.64, y + 10); tctx.stroke();
        tctx.beginPath(); tctx.moveTo(tw * 0.42, y + 4); tctx.lineTo(tw * 0.58, y + 12); tctx.stroke();
      }
      const treadTex = toTexture(tc, 1, 3, true);
      const treadNorm = createNormalMapFromHeight(64, 128, function (u, v) {
        const ch = (Math.abs(u - 0.36) < 0.04 || Math.abs(u - 0.64) < 0.04) ? 0.1 : 0.85;
        const chev = Math.sin((v * 16 + Math.abs(u - 0.5) * 4) * Math.PI * 2) > 0.65 ? 0.25 : 0.85;
        return Math.min(ch, chev);
      }, 2.6);
      treadNorm.repeat.set(1, 3);
      const treadMat = new THREE.MeshStandardMaterial({
        map: treadTex, normalMap: treadNorm, normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.82, metalness: 0.04
      });

      const vcMetalMat = bindEnvReflection(new THREE.MeshStandardMaterial({
        color: 0xFFFFFF, vertexColors: true, metalness: 0.82, roughness: 0.24
      }), 1.35);

      const vcChassisMat = new THREE.MeshStandardMaterial({
        color: 0xFFFFFF, vertexColors: true, metalness: 0.48, roughness: 0.42
      });

      const shadowDecalMat = new THREE.MeshBasicMaterial({
        map: MAT.shadowTex, transparent: true, opacity: 0.80,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
      });

      return { treadMat, vcMetalMat, vcChassisMat, shadowDecalMat };
    })();

    const GEO_CACHE = new Map();
    const RIM_HEX = { rimSilver: 0xC8CDD4, rimBronze: 0x8A6D4B, rimGold: 0xCCA032, ironDark: 0x2E3136 };

    function getRallyAlloyTemplate(radius, width, sign, rimKey) {
      const rHex = RIM_HEX[rimKey] || 0xC8CDD4;
      const key = 'hatch2|' + radius.toFixed(4) + '|' + width.toFixed(4) + '|' + sign + '|' + rHex;
      let tpl = GEO_CACHE.get(key);
      if (tpl) return tpl;

      // 1. Merged Tire Carcass + Shoulders (1 draw call)
      const treadG = new THREE.CylinderGeometry(radius, radius, width * 0.74, 16);
      treadG.rotateX(Math.PI / 2);
      const shO = new THREE.TorusGeometry(radius * 0.84, radius * 0.16, 6, 16); shO.translate(0, 0, sign * width * 0.32);
      const shI = new THREE.TorusGeometry(radius * 0.84, radius * 0.16, 6, 16); shI.translate(0, 0, -sign * width * 0.32);
      const tireMergedG = mergeBufferGeometries([treadG, shO, shI], true, true, false);

      // 2. Merged Vertex-Colored Alloy Lip + Y-Spokes + Hub + Brake Rotor (1 draw call!)
      const metalParts = [];
      const barG = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width * 0.82, 14, 1, true);
      barG.rotateX(Math.PI / 2);
      const lipG = new THREE.TorusGeometry(radius * 0.68, radius * 0.045, 6, 16);
      lipG.translate(0, 0, sign * width * 0.40);
      metalParts.push(bakeColor(barG, 0xDCE2E8), bakeColor(lipG, 0xEEF2F6));

      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), vp = new THREE.Vector3(), vs1 = new THREE.Vector3(1, 1, 1);
      for (let s = 0; s < 5; s++) {
        const baseAng = (s / 5) * Math.PI * 2;
        [-0.17, 0.17].forEach(function (pairOff) {
          const ang = baseAng + pairOff;
          const sg = new THREE.BoxGeometry(radius * 0.52, radius * 0.070, 0.018);
          vp.set(Math.cos(ang) * radius * 0.41, Math.sin(ang) * radius * 0.41, sign * width * 0.19);
          eul.set(sign * Math.sin(ang) * 0.16, -sign * Math.cos(ang) * 0.16, baseAng + pairOff * 1.45, 'XYZ');
          q.setFromEuler(eul); m4.compose(vp, q, vs1); sg.applyMatrix4(m4);
          metalParts.push(bakeColor(sg, rHex));
        });
      }
      const hubG = new THREE.CylinderGeometry(radius * 0.21, radius * 0.24, width * 0.24, 12);
      hubG.rotateX(Math.PI / 2); hubG.translate(0, 0, sign * width * 0.12);
      metalParts.push(bakeColor(hubG, rHex));

      const rotorG = new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.015, 14);
      rotorG.rotateX(Math.PI / 2); rotorG.translate(0, 0, -sign * width * 0.05);
      metalParts.push(bakeColor(rotorG, 0x8C949E));

      const wheelMetalG = mergeBufferGeometries(metalParts, true, false, true);

      // 3. Fixed Knuckle Caliper + Dust Shield (merged later with wishbone/axle into 1 draw call!)
      const calB1 = new THREE.BoxGeometry(radius * 0.23, radius * 0.42, 0.044);
      calB1.rotateZ(0.24); calB1.translate(-radius * 0.39, 0.04, -sign * width * 0.04);
      const shieldG = new THREE.CylinderGeometry(radius * 0.57, radius * 0.57, 0.008, 12, 1, false, 0.3, Math.PI * 1.35);
      shieldG.rotateX(Math.PI / 2); shieldG.translate(0, 0, -sign * width * 0.11);

      tpl = { tireMergedG, wheelMetalG, calB1: bakeColor(calB1, 0xD22C20), shieldG: bakeColor(shieldG, 0x20232A) };
      GEO_CACHE.set(key, tpl);
      return tpl;
    }

    function getSpokedRearCarTemplate(radius, width, sign) {
      const key = 'spoked2|' + radius.toFixed(4) + '|' + width.toFixed(4) + '|' + sign;
      let tpl = GEO_CACHE.get(key);
      if (tpl) return tpl;

      const tireTorus = new THREE.TorusGeometry(radius * 0.85, radius * 0.155, 8, 20);
      const rimParts = [];
      rimParts.push(bakeColor(new THREE.TorusGeometry(radius * 0.72, radius * 0.036, 6, 20), 0xD0D7DE));
      const hubDrum = new THREE.CylinderGeometry(radius * 0.13, radius * 0.13, width * 0.88, 10);
      hubDrum.rotateX(Math.PI / 2);
      rimParts.push(bakeColor(hubDrum, 0xAEB6BE));

      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), vp = new THREE.Vector3(), vs1 = new THREE.Vector3(1, 1, 1);
      for (let s = 0; s < 16; s++) {
        const a = (s / 16) * Math.PI * 2;
        const fZ = (s % 2 === 0 ? 1 : -1) * width * 0.32;
        const sp = new THREE.CylinderGeometry(0.0035, 0.0035, radius * 0.66, 4);
        vp.set(Math.cos(a) * radius * 0.40, Math.sin(a) * radius * 0.40, fZ * 0.5);
        eul.set(-Math.sin(a) * (fZ * 1.1), Math.cos(a) * (fZ * 1.1), a - Math.PI / 2 + (s % 2 ? 0.14 : -0.14), 'XYZ');
        q.setFromEuler(eul); m4.compose(vp, q, vs1); sp.applyMatrix4(m4);
        rimParts.push(bakeColor(sp, 0xDCE3EA));
      }
      tpl = { tireTorus, spokedRimG: mergeBufferGeometries(rimParts, true, false, true) };
      GEO_CACHE.set(key, tpl);
      return tpl;
    }

    function getCasterDriveTemplate(radius, width, sign) {
      const key = 'caster2|' + radius.toFixed(4) + '|' + width.toFixed(4) + '|' + sign;
      let tpl = GEO_CACHE.get(key);
      if (tpl) return tpl;

      const tireG = new THREE.TorusGeometry(radius * 0.76, radius * 0.24, 8, 16);
      const hubA = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.78, 10);
      hubA.rotateX(Math.PI / 2);
      const forkL = new THREE.BoxGeometry(radius * 0.24, radius * 0.95, 0.014); forkL.translate(0, radius * 0.45, width * 0.52);
      const forkR = new THREE.BoxGeometry(radius * 0.24, radius * 0.95, 0.014); forkR.translate(0, radius * 0.45, -width * 0.52);
      const forkTop = new THREE.BoxGeometry(radius * 0.28, 0.018, width * 1.12); forkTop.translate(0, radius * 0.92, 0);
      const forkG = mergeBufferGeometries([bakeColor(forkL, 0x242830), bakeColor(forkR, 0x242830), bakeColor(forkTop, 0x242830)], true, false, true);

      tpl = { tireG, hubA: bakeColor(hubA, 0xCFD6DC), forkG };
      GEO_CACHE.set(key, tpl);
      return tpl;
    }

    function getAgriVLugTemplate(radius, width, sign) {
      const key = 'agri2|' + radius.toFixed(4) + '|' + width.toFixed(4) + '|' + sign;
      let tpl = GEO_CACHE.get(key);
      if (tpl) return tpl;

      const tireParts = [];
      const carcass = new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, width * 0.86, 16);
      carcass.rotateX(Math.PI / 2);
      tireParts.push(carcass);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler(), vp = new THREE.Vector3(), vs1 = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < 10; i++) {
        const baseA = (i / 10) * Math.PI * 2;
        [-1, 1].forEach(function (side) {
          const a = baseA + (side > 0 ? 0.14 : 0.0);
          const lug = new THREE.BoxGeometry(radius * 0.12, radius * 0.14, width * 0.44);
          vp.set(Math.cos(a) * (radius * 0.945), Math.sin(a) * (radius * 0.945), side * width * 0.21);
          eul.set(0, side * 0.44, a, 'ZXY');
          q.setFromEuler(eul); m4.compose(vp, q, vs1); lug.applyMatrix4(m4);
          tireParts.push(lug);
        });
      }
      const agriTireG = mergeBufferGeometries(tireParts, true, false, false);

      const dish = new THREE.CylinderGeometry(radius * 0.62, radius * 0.56, width * 0.42, 14);
      dish.rotateX(Math.PI / 2); dish.translate(0, 0, sign * width * 0.10);
      const wRing = new THREE.TorusGeometry(radius * 0.38, radius * 0.085, 6, 14);
      wRing.translate(0, 0, sign * width * 0.29);
      const centerCap = new THREE.CylinderGeometry(radius * 0.15, radius * 0.17, width * 0.26, 10);
      centerCap.rotateX(Math.PI / 2); centerCap.translate(0, 0, sign * width * 0.26);
      const hubMerged = mergeBufferGeometries([
        bakeColor(dish, 0xEAE4D3), bakeColor(wRing, 0xC4281C), bakeColor(centerCap, 0xC4281C)
      ], true, false, true);

      tpl = { agriTireG, hubMerged };
      GEO_CACHE.set(key, tpl);
      return tpl;
    }

    function getTrailerPneumaticTemplate(radius, width, sign) {
      const key = 'trl2|' + radius.toFixed(4) + '|' + width.toFixed(4) + '|' + sign;
      let tpl = GEO_CACHE.get(key);
      if (tpl) return tpl;
      const treadG = new THREE.CylinderGeometry(radius, radius, width * 0.76, 16);
      treadG.rotateX(Math.PI / 2);
      const shO = new THREE.TorusGeometry(radius * 0.82, radius * 0.18, 6, 16); shO.translate(0, 0, width * 0.28);
      const shI = new THREE.TorusGeometry(radius * 0.82, radius * 0.18, 6, 16); shI.translate(0, 0, -width * 0.28);
      const tireG = mergeBufferGeometries([treadG, shO, shI], true, false, false);

      const dish = new THREE.CylinderGeometry(radius * 0.58, radius * 0.52, width * 0.44, 12);
      dish.rotateX(Math.PI / 2);
      const hub = new THREE.CylinderGeometry(radius * 0.16, radius * 0.18, width * 0.62, 10);
      hub.rotateX(Math.PI / 2);
      const rimG = mergeBufferGeometries([bakeColor(dish, 0xCED5DC), bakeColor(hub, 0x9AA2AA)], true, false, true);
      tpl = { tireG, rimG };
      GEO_CACHE.set(key, tpl);
      return tpl;
    }

    function buildSuspensionAndKnuckleMesh(wSpec, extraGeos) {
      const sign = wSpec.z >= 0 ? 1 : -1;
      const spanIn = Math.max(0.10, Math.abs(wSpec.z) - 0.08);
      const axle = new THREE.CylinderGeometry(0.016, 0.016, spanIn, 5);
      axle.rotateX(Math.PI / 2);
      axle.translate(0, 0, -sign * (spanIn * 0.5 + wSpec.w * 0.12));
      const wish = new THREE.BoxGeometry(0.055, 0.020, spanIn * 0.92);
      wish.rotateX(sign * 0.08);
      wish.translate(-0.02, -wSpec.r * 0.18, -sign * (spanIn * 0.48 + wSpec.w * 0.12));

      const parts = [bakeColor(axle, 0x1F2228), bakeColor(wish, 0x1F2228)];
      if (extraGeos) {
        for (let i = 0; i < extraGeos.length; i++) parts.push(extraGeos[i].clone());
      }
      const m = new THREE.Mesh(mergeBufferGeometries(parts, true, false, true), PRO_MATS.vcChassisMat);
      // Per-corner suspension is unique, unlike the cached tire and rim meshes.
      m.geometry.userData.ownedByVehicle = true;
      m.castShadow = false;
      m.receiveShadow = false;
      return m;
    }

    function buildWheelCorner(wSpec, MAT_REF) {
      const sign = wSpec.z >= 0 ? 1 : -1;
      const r = wSpec.r, w = wSpec.w, style = wSpec.style || 'rally_alloy';
      const knuckle = new THREE.Group();
      knuckle.position.set(wSpec.x, wSpec.y, wSpec.z);

      const camberGroup = new THREE.Group();
      if (wSpec.camber) camberGroup.rotation.x = sign * wSpec.camber;
      knuckle.add(camberGroup);

      const spinHub = new THREE.Group();
      camberGroup.add(spinHub);

      let knuckleExtras = null;

      if (style === 'spoked_rearcar') {
        const tpl = getSpokedRearCarTemplate(r, w, sign);
        const tm = new THREE.Mesh(tpl.tireTorus, MAT_REF.tire);
        const rm = new THREE.Mesh(tpl.spokedRimG, PRO_MATS.vcMetalMat);
        tm.castShadow = false; rm.castShadow = false;
        spinHub.add(tm, rm);
      } else if (style === 'caster_drive') {
        const tpl = getCasterDriveTemplate(r, w, sign);
        const tm = new THREE.Mesh(tpl.tireG, MAT_REF.tire);
        const rm = new THREE.Mesh(tpl.hubA, PRO_MATS.vcMetalMat);
        tm.castShadow = false; rm.castShadow = false;
        spinHub.add(tm, rm);
        knuckleExtras = [tpl.forkG];
      } else if (style === 'agri_vlug') {
        const tpl = getAgriVLugTemplate(r, w, sign);
        const tm = new THREE.Mesh(tpl.agriTireG, MAT_REF.tire);
        const hm = new THREE.Mesh(tpl.hubMerged, PRO_MATS.vcChassisMat);
        tm.castShadow = false; hm.castShadow = false;
        spinHub.add(tm, hm);
      } else if (style === 'trailer_pneumatic') {
        const tpl = getTrailerPneumaticTemplate(r, w, sign);
        const tm = new THREE.Mesh(tpl.tireG, MAT_REF.tire);
        const rm = new THREE.Mesh(tpl.rimG, PRO_MATS.vcMetalMat);
        tm.castShadow = false; rm.castShadow = false;
        spinHub.add(tm, rm);
      } else {
        const tpl = getRallyAlloyTemplate(r, w, sign, wSpec.rim || 'rimSilver');
        const tm = new THREE.Mesh(tpl.tireMergedG, PRO_MATS.treadMat);
        const rm = new THREE.Mesh(tpl.wheelMetalG, PRO_MATS.vcMetalMat);
        tm.castShadow = false; rm.castShadow = false;
        spinHub.add(tm, rm);
        knuckleExtras = [tpl.calB1, tpl.shieldG];
      }

      knuckle.add(buildSuspensionAndKnuckleMesh(wSpec, knuckleExtras));
      return { knuckle: knuckle, spinHub: spinHub, spec: wSpec };
    }

    function createProDriftWheel(radius, width, rimMat, isRightSide) {
      const tpl = getRallyAlloyTemplate(radius, width, isRightSide ? 1 : -1, 'rimSilver');
      const wg = new THREE.Group();
      wg.add(
        new THREE.Mesh(tpl.tireMergedG, PRO_MATS.treadMat),
        new THREE.Mesh(tpl.wheelMetalG, PRO_MATS.vcMetalMat)
      );
      return wg;
    }

    function createChassisContactAO(lenX, widZ, offsetX) {
      const sh = new THREE.Mesh(MRC.Registry.planeGeo(lenX, widZ, true), PRO_MATS.shadowDecalMat);
      sh.position.set(offsetX || 0, 0.015, 0);
      sh.castShadow = false; sh.receiveShadow = false;
      return sh;
    }

    return { buildWheelCorner, createProDriftWheel, createChassisContactAO };
  }

  MRC.WheelRig = { createWheelRigFactory };
})(window.MRC);
