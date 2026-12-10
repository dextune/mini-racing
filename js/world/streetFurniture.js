/**
 * Stage 5 — Micro-Detail Street Furniture & Roadside Props (`MRC.StreetFurniture`):
 *   1. Streetlights (Instanced Davit-Arm Cobra-Head LED Streetlights): Tapered galvanized poles, curved
 *      outreach davit arms, die-cast cobra-head housings, emissive LED undersides, & Stage 7
 *      `PointGlowManager` volumetric cones + ground glow pools along `S1 VILLAGE`, intersections,
 *      convenience store / garage / logistics frontages, and `S3 BRIDGE` approaches.
 *   2. Traffic Signals (Animated 3-Color Cantilevered Traffic Signals): Heavy mast + horizontal cantilever arm
 *      + pedestrian walk/stop box + 3-lens signal head (`Red / Amber / Green`) with sun visors at both
 *      T-junction intersections, dynamically cycling `Green -> Amber -> Red` smoothly every frame!
 *   3. Road Signage (Road & Rally Signage Suite): Circular speed-limit signs (`50` / `80`), yellow diamond
 *      winding-road & pedestrian-crossing signs, roadside green highway guide boards (`RALLY-1`), and
 *      sector kilometer marker posts (`S1..S6` `KM 0.0..0.5`).
 *   4. Bins, Benches & Micro-Props: Twin recycle/trash bins (`RECYCLE / TRASH`), slatted hardwood
 *      & cast-iron benches with armrests, red cast-iron fire hydrants, yellow/black steel crash bollards,
 *      and cast-iron storm drain grates (tagged `userData.microProp = true` for Stage 8's 115m culler!).
 * Strict track clearance: all roadside furniture sits strictly outside `ROAD_W * 0.5 + 1.25m`.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function buildStreetFurniture(engine, MAT, track, infra, lighting) {
    const { scene } = engine;
    const { enableShadows, makeCanvas, toTexture } = MRC.Math;
    const P = MRC.Primitives;
    const R = MRC.Registry;
    const { trackCurve, ROAD_W, SECTORS, getWorldTerrainHeight, isSpotClear, registerSpot } = track;
    const halfW = ROAD_W * 0.5;

    const matGalv = MAT.galvanizedSteel || MAT.steelBridge;
    const matConc = MAT.concreteWeathered || MAT.concrete;
    const matDark = MAT.ironDark;

    function createSignMat(w, h, drawFn) {
      const c = makeCanvas(w, h);
      drawFn(c.getContext('2d'), w, h);
      return new THREE.MeshStandardMaterial({
        map: toTexture(c, 1, 1, true, true),
        roughness: 0.36,
        metalness: 0.14
      });
    }

    function placeRoadside(u, lat) {
      const uw = ((u % 1) + 1) % 1;
      const p = trackCurve.getPointAt(uw);
      const tan = trackCurve.getTangentAt(uw).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const wx = p.x + right.x * lat, wz = p.z + right.z * lat;
      return {
        x: wx,
        y: getWorldTerrainHeight(wx, wz),
        roadY: p.y,
        z: wz,
        yaw: Math.atan2(tan.x, tan.z),
        right: right,
        tan: tan
      };
    }

    // =========================================================================
    // 1. Streetlights (Instanced Davit-Arm Cobra-Head LED Streetlights)
    // =========================================================================
    (function buildStreetlights() {
      const lampSpots = [];
      // S1/S2 village & commercial corridor + S3 bridge approaches + S6 entry
      const uCandidates = [
        0.008, 0.028, 0.048, 0.069, 0.088, 0.106, 0.134, 0.154, 0.172, 0.192, 0.212,
        0.236, 0.368, 0.382, 0.452, 0.468, 0.945, 0.975
      ];
      uCandidates.forEach(function (u, idx) {
        const side = (idx % 2 === 0) ? 1 : -1;
        const lat = side * (halfW + 1.55);
        const sp = placeRoadside(u, lat);
        if (!isSpotClear(sp.x, sp.z, halfW + 1.25, 1.1)) return;
        registerSpot(sp.x, sp.z, 0.75);
        // Aim outreach arm (+X of pole) inward toward road centerline
        const armYaw = Math.atan2(-sp.right.x * side, -sp.right.z * side) - Math.PI * 0.5;
        lampSpots.push({ x: sp.x, y: sp.y, z: sp.z, roadY: sp.roadY, yaw: armYaw });
      });

      if (!lampSpots.length) return;

      // Merged pole + curved davit arm geometry (instanced in 1 draw call!)
      const plinth = new THREE.CylinderGeometry(0.17, 0.22, 0.42, 8);
      plinth.translate(0, 0.21, 0);
      const shaft = new THREE.CylinderGeometry(0.055, 0.105, 5.6, 8);
      shaft.translate(0, 3.15, 0);
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 5.85, 0),
        new THREE.Vector3(0.42, 6.65, 0),
        new THREE.Vector3(1.68, 6.58, 0)
      );
      const arm = new THREE.TubeGeometry(curve, 8, 0.044, 6, false);
      const poleGeo = MRC.Batcher.mergeBufferGeometries([plinth, shaft, arm], true, false, false);

      const head = new THREE.BoxGeometry(0.68, 0.13, 0.28);
      head.translate(1.92, 6.56, 0);
      const lens = new THREE.BoxGeometry(0.52, 0.04, 0.22);
      lens.translate(1.94, 6.49, 0);

      const lensMat = R.getStdMat(0xFFF6DE, 0.22, 0.05, false, 0xFFD996, 1.9);

      const N = lampSpots.length;
      const poleInst = new THREE.InstancedMesh(poleGeo, matGalv, N);
      const headInst = new THREE.InstancedMesh(head, matDark, N);
      const lensInst = new THREE.InstancedMesh(lens, lensMat, N);
      poleInst.castShadow = true;
      poleInst.receiveShadow = true;
      headInst.castShadow = true;
      poleInst.matrixAutoUpdate = false;
      headInst.matrixAutoUpdate = false;
      lensInst.matrixAutoUpdate = false;

      const d = new THREE.Object3D();
      for (let i = 0; i < N; i++) {
        const s = lampSpots[i];
        d.position.set(s.x, s.y - 0.08, s.z);
        d.rotation.set(0, s.yaw, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        poleInst.setMatrixAt(i, d.matrix);
        headInst.setMatrixAt(i, d.matrix);
        lensInst.setMatrixAt(i, d.matrix);

        if (lighting) {
          const tipX = s.x + Math.cos(s.yaw) * 1.92;
          const tipZ = s.z - Math.sin(s.yaw) * 1.92;
          lighting.registerPointGlow({
            x: tipX,
            y: s.y + 6.38,
            z: tipZ,
            groundY: s.roadY,
            colorHex: 0xFFD89A,
            radius: 5.8,
            coneHeight: Math.max(3.5, (s.y + 6.38) - s.roadY),
            alwaysOn: false,
            intensity: 0.95
          });
        }
      }
      poleInst.instanceMatrix.needsUpdate = true;
      headInst.instanceMatrix.needsUpdate = true;
      lensInst.instanceMatrix.needsUpdate = true;
      poleInst.updateMatrix();
      headInst.updateMatrix();
      lensInst.updateMatrix();
      scene.add(poleInst, headInst, lensInst);
    })();

    // =========================================================================
    // 2. Traffic Signals (Animated 3-Color Cantilevered Traffic Signals at Intersections)
    // =========================================================================
    const trafficSignals = [];
    (infra.signalAnchors || []).forEach(function (sa, idx) {
      const sg = new THREE.Group();
      sg.name = 'CantileverTrafficSignal_' + idx;
      const gy = getWorldTerrainHeight(sa.x, sa.z);
      sg.position.set(sa.x, gy, sa.z);
      // Orient so -X extends cantilever arm across road shoulder and -Z faces approaching drivers!
      sg.rotation.y = sa.yaw;

      const dirIn = -sa.side; // toward road centerline
      const armLen = 3.15;
      const headX = dirIn * 2.45;
      const headY = 5.35;

      // Grounded plinth, vertical galvanized mast, cantilever arm & diagonal gusset
      sg.add(
        P.cyl(0.24, 0.28, 0.95, 8, matConc, [0, -0.25, 0]),
        P.cyl(0.095, 0.135, 5.65, 8, matGalv, [0, 2.95, 0]),
        P.cyl(0.068, 0.085, armLen, 8, matGalv, [dirIn * armLen * 0.5, 5.42, 0], [0, 0, Math.PI / 2]),
        P.cyl(0.036, 0.036, 1.05, 6, matGalv, [dirIn * 0.42, 5.02, 0], [0, 0, dirIn * 0.72]),
        // 3-lens horizontal signal head housing + backing plate + sun visors
        P.box(1.18, 0.46, 0.05, matDark, [headX, headY, 0.12]),
        P.box(1.06, 0.36, 0.24, matDark, [headX, headY, 0]),
        // Pedestrian signal box on vertical mast
        P.box(0.24, 0.48, 0.22, matDark, [dirIn * 0.18, 2.35, 0])
      );

      [-0.33, 0, 0.33].forEach(function (lx) {
        sg.add(P.cyl(0.115, 0.115, 0.18, 10, matDark, [headX + lx, headY + 0.06, -0.18], [Math.PI / 2, 0, 0], true));
      });

      // Dynamic 3-color lenses (marked dynamic so Batcher preserves independent material states!)
      const redMat = new THREE.MeshStandardMaterial({ color: 0x380808, emissive: 0xFF2020, emissiveIntensity: 0.08, roughness: 0.22 });
      const ambMat = new THREE.MeshStandardMaterial({ color: 0x382405, emissive: 0xFFAA00, emissiveIntensity: 0.08, roughness: 0.22 });
      const grnMat = new THREE.MeshStandardMaterial({ color: 0x06381C, emissive: 0x12F57A, emissiveIntensity: 2.10, roughness: 0.22 });
      const pedStopMat = new THREE.MeshStandardMaterial({ color: 0x360808, emissive: 0xFF2424, emissiveIntensity: 1.6, roughness: 0.28 });
      const pedWalkMat = new THREE.MeshStandardMaterial({ color: 0x06341A, emissive: 0x18F080, emissiveIntensity: 0.08, roughness: 0.28 });

      const lensGroup = new THREE.Group();
      lensGroup.userData.dynamic = true;
      lensGroup.add(
        P.cyl(0.10, 0.10, 0.04, 12, redMat, [headX - 0.33, headY, -0.13], [Math.PI / 2, 0, 0]),
        P.cyl(0.10, 0.10, 0.04, 12, ambMat, [headX,        headY, -0.13], [Math.PI / 2, 0, 0]),
        P.cyl(0.10, 0.10, 0.04, 12, grnMat, [headX + 0.33, headY, -0.13], [Math.PI / 2, 0, 0]),
        P.box(0.14, 0.14, 0.03, pedStopMat, [dirIn * 0.18, 2.46, -0.12]),
        P.box(0.14, 0.14, 0.03, pedWalkMat, [dirIn * 0.18, 2.24, -0.12])
      );
      sg.add(lensGroup);

      enableShadows(sg, true, true);
      scene.add(sg);
      trafficSignals.push({
        phaseOffset: sa.phaseOffset || 0,
        prevState: -1,
        redMat: redMat,
        ambMat: ambMat,
        grnMat: grnMat,
        pedStopMat: pedStopMat,
        pedWalkMat: pedWalkMat
      });
    });

    // =========================================================================
    // 3. Road Signage (Speed-Limit 50/80, Yellow Diamond, Green Highway Guide & KM Markers)
    // =========================================================================
    (function buildSignageSuite() {
      function makeSpeedMat(num) {
        return createSignMat(128, 128, function (ctx, w, h) {
          ctx.fillStyle = '#F5F6F8'; ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#D42424'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(64, 64, 50, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#15181C'; ctx.font = 'bold 50px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(num), 64, 66);
        });
      }

      const speed50Mat = makeSpeedMat(50);
      const speed80Mat = makeSpeedMat(80);

      const diamondWindingMat = createSignMat(128, 128, function (ctx, w, h) {
        ctx.fillStyle = '#F2B818'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#16181A'; ctx.lineWidth = 7; ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.save(); ctx.translate(64, 64); ctx.rotate(-Math.PI * 0.25);
        ctx.strokeStyle = '#16181A'; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-8, 30); ctx.bezierCurveTo(-8, 10, 18, 10, 16, -6); ctx.bezierCurveTo(14, -20, -14, -14, -10, -30); ctx.stroke();
        ctx.restore();
      });

      const guideBoardMat = createSignMat(256, 128, function (ctx, w, h) {
        ctx.fillStyle = '#0D5C3C'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#F2F6F4'; ctx.lineWidth = 5; ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = '#1B5FA8'; ctx.fillRect(14, 14, 54, 22);
        ctx.fillStyle = '#FFF'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('RALLY-1', 41, 29);
        ctx.textAlign = 'left'; ctx.font = 'bold 16px sans-serif';
        ctx.fillText('↑ SUMMIT PASS    2.4km', 16, 58);
        ctx.fillText('↗ LOGISTICS HUB  1.1km', 16, 84);
        ctx.fillText('← VILLAGE CTR    0.6km', 16, 108);
      });

      // Speed limit & diamond warning signs
      [
        { u: 0.042, side: 1,  type: 'speed50' },
        { u: 0.118, side: -1, type: 'diamond' },
        { u: 0.184, side: 1,  type: 'speed80' },
        { u: 0.352, side: -1, type: 'speed80' },
        { u: 0.482, side: 1,  type: 'diamond' },
        { u: 0.788, side: -1, type: 'speed50' },
        { u: 0.872, side: 1,  type: 'diamond' }
      ].forEach(function (cfg) {
        const sp = placeRoadside(cfg.u, cfg.side * (halfW + 1.45));
        if (!isSpotClear(sp.x, sp.z, halfW + 1.18, 0.9)) return;
        registerSpot(sp.x, sp.z, 0.6);
        const sg = new THREE.Group();
        sg.position.set(sp.x, sp.y, sp.z);
        sg.rotation.y = sp.yaw;
        sg.userData.microProp = true;
        sg.add(P.cyl(0.036, 0.04, 2.25, 7, matGalv, [0, 0.95, 0]));
        if (cfg.type === 'diamond') {
          sg.add(P.box(0.58, 0.58, 0.04, diamondWindingMat, [0, 2.02, 0], [0, 0, Math.PI * 0.25]));
        } else {
          const discMat = cfg.type === 'speed50' ? speed50Mat : speed80Mat;
          sg.add(P.cyl(0.32, 0.32, 0.04, 14, discMat, [0, 2.02, 0], [Math.PI / 2, 0, 0]));
        }
        enableShadows(sg, true, false);
        scene.add(sg);
      });

      // Large Twin-Post Green Highway Destination Guide Boards (`RALLY-1`)
      [0.082, 0.222].forEach(function (gu, idx) {
        const sp = placeRoadside(gu, (idx === 0 ? 1 : -1) * (halfW + 2.35));
        if (!isSpotClear(sp.x, sp.z, halfW + 1.6, 1.4)) return;
        registerSpot(sp.x, sp.z, 1.2);
        const bg = new THREE.Group();
        bg.position.set(sp.x, sp.y, sp.z);
        bg.rotation.y = sp.yaw;
        bg.add(
          P.cyl(0.055, 0.06, 3.3, 8, matGalv, [-0.85, 1.45, 0]),
          P.cyl(0.055, 0.06, 3.3, 8, matGalv, [ 0.85, 1.45, 0]),
          P.box(2.35, 1.18, 0.08, guideBoardMat, [0, 2.55, 0])
        );
        enableShadows(bg, true, true);
        scene.add(bg);
      });

      // 6 Sector Kilometer Marker Posts (S1..S6)
      const secColors = ['#2B6CB0', '#389852', '#D97724', '#8E5B32', '#C53030', '#D55B88'];
      SECTORS.forEach(function (sec, idx) {
        const sp = placeRoadside(sec.uStart + 0.006, -(halfW + 1.38));
        if (!isSpotClear(sp.x, sp.z, halfW + 1.16, 0.7)) return;
        const kmMat = createSignMat(64, 128, function (ctx, w, h) {
          ctx.fillStyle = '#ECEEE8'; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = secColors[idx % secColors.length]; ctx.fillRect(0, 0, w, 40);
          ctx.fillStyle = '#FFF'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('S' + (idx + 1), 32, 26);
          ctx.fillStyle = '#181A1D'; ctx.font = 'bold 14px sans-serif';
          ctx.fillText('KM', 32, 66);
          ctx.font = 'bold 20px sans-serif';
          ctx.fillText((sec.uStart * 0.53).toFixed(1), 32, 94);
        });
        const mg = new THREE.Group();
        mg.position.set(sp.x, sp.y, sp.z);
        mg.rotation.y = sp.yaw;
        mg.userData.microProp = true;
        mg.add(P.box(0.24, 1.05, 0.14, kmMat, [0, 0.42, 0]));
        scene.add(mg);
      });
    })();

    // =========================================================================
    // 4. Bins, Benches, Hydrants, Bollards & Grates (Micro-Detail Roadside Props)
    // =========================================================================
    (function buildMicroFurniture() {
      const twinBinMat = createSignMat(128, 128, function (ctx, w, h) {
        ctx.fillStyle = '#1F5FA8'; ctx.fillRect(0, 0, 64, h);
        ctx.fillStyle = '#454C56'; ctx.fillRect(64, 0, 64, h);
        ctx.fillStyle = '#0B0D10';
        ctx.fillRect(12, 16, 40, 16); ctx.fillRect(76, 16, 40, 16);
        ctx.fillStyle = '#FFF'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('RECYCLE', 32, 54); ctx.fillText('TRASH', 96, 54);
      });

      const bollardMat = createSignMat(32, 64, function (ctx, w, h) {
        ctx.fillStyle = '#EAB308'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#16181B'; ctx.fillRect(0, 8, w, 9); ctx.fillRect(0, 24, w, 8);
        ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0, 17, w, 7);
      });

      const grateMat = createSignMat(64, 64, function (ctx, w, h) {
        ctx.fillStyle = '#090B0E'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#524941'; ctx.lineWidth = 7; ctx.strokeRect(3, 3, w - 6, h - 6);
        ctx.fillStyle = '#524941';
        for (let y = 10; y <= 52; y += 9) ctx.fillRect(6, y, w - 12, 4);
      });

      const hydrantRed = R.getStdMat(0xC82820, 0.38, 0.32, false);

      function addBenchAndBin(x, z, rotY) {
        if (!isSpotClear(x, z, halfW + 1.45, 0.9)) return;
        registerSpot(x, z, 1.1);
        const y = getWorldTerrainHeight(x, z);
        const bg = new THREE.Group();
        bg.position.set(x, y, z);
        bg.rotation.y = rotY;
        bg.userData.microProp = true;

        // Slatted hardwood seat & backrest + cast-iron leg/armrest frames
        [-0.76, 0, 0.76].forEach(function (lx) {
          bg.add(
            P.box(0.05, 0.45, 0.50, matDark, [lx, 0.22, 0]),
            P.box(0.05, 0.46, 0.06, matDark, [lx, 0.62, -0.22]),
            P.box(0.05, 0.04, 0.46, matDark, [lx, 0.61, 0.02])
          );
        });
        for (let s = 0; s < 3; s++) {
          bg.add(
            P.box(1.76, 0.035, 0.12, MAT.woodBarn, [0, 0.46, -0.14 + s * 0.14]),
            P.box(1.76, 0.095, 0.035, MAT.woodBarn, [0, 0.56 + s * 0.12, -0.20])
          );
        }

        // Adjacent Twin-Compartment Recycle/Trash Bin
        bg.add(
          P.box(0.68, 0.88, 0.38, twinBinMat, [1.32, 0.44, 0]),
          P.box(0.74, 0.06, 0.44, matGalv, [1.32, 0.90, 0])
        );

        enableShadows(bg, true, true);
        scene.add(bg);
      }

      // Benches + twin bins along S1 Village, Overpass landings, Bus Stop, & Festival Plaza perimeter
      [0.036, 0.078, 0.132, 0.168].forEach(function (u, i) {
        const side = i % 2 === 0 ? 1 : -1;
        const sp = placeRoadside(u, side * (halfW + 2.25));
        addBenchAndBin(sp.x, sp.z, sp.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5));
      });
      addBenchAndBin(11.5, 11.2, -0.65);
      addBenchAndBin(-7.5, 11.0,  0.65);

      // Red Cast-Iron Fire Hydrants & Yellow Hazard Crash Bollards along Village & Intersections
      [0.052, 0.095, 0.146, 0.195].forEach(function (u, idx) {
        const sp = placeRoadside(u, (idx % 2 === 0 ? 1 : -1) * (halfW + 1.50));
        if (!isSpotClear(sp.x, sp.z, halfW + 1.25, 0.6)) return;
        const hg = new THREE.Group();
        hg.position.set(sp.x, sp.y, sp.z);
        hg.userData.microProp = true;
        hg.add(
          P.cyl(0.10, 0.12, 0.68, 8, hydrantRed, [0, 0.34, 0]),
          P.sphere(0.10, 8, 6, hydrantRed, [0, 0.70, 0]),
          P.cyl(0.055, 0.055, 0.28, 7, hydrantRed, [0, 0.50, 0], [0, 0, Math.PI / 2]),
          P.cyl(0.065, 0.065, 0.82, 8, bollardMat, [0.55, 0.41, 0])
        );
        enableShadows(hg, true, false);
        scene.add(hg);
      });

      // Roadside Storm Drain Grates seated flush along outer asphalt gutter shoulder (dist = halfW + 0.24m)
      [0.025, 0.060, 0.102, 0.148, 0.188, 0.228].forEach(function (u, idx) {
        const uw = ((u % 1) + 1) % 1;
        const p = trackCurve.getPointAt(uw);
        const tan = trackCurve.getTangentAt(uw).normalize();
        const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        const lat = (idx % 2 === 0 ? 1 : -1) * (halfW + 0.22);
        const grate = P.box(0.42, 0.02, 0.66, grateMat, [
          p.x + right.x * lat,
          p.y + 0.112,
          p.z + right.z * lat
        ], [0, Math.atan2(tan.x, tan.z), 0]);
        grate.userData.microProp = true;
        scene.add(grate);
      });
    })();

    // Per-frame smooth traffic signal cycling (`Green -> Amber -> Red` + Pedestrian `Walk / Stop`)
    let sigClock = 0;
    function update(dt) {
      if (!trafficSignals.length) return;
      sigClock += dt;
      for (let i = 0; i < trafficSignals.length; i++) {
        const ts = trafficSignals[i];
        const cyc = (sigClock + ts.phaseOffset) % 12.0;
        // 0..5.2s: Green | 5.2..6.8s: Amber | 6.8..12.0s: Red (Ped Walk active during Red!)
        const st = cyc < 5.2 ? 0 : (cyc < 6.8 ? 1 : 2);
        if (st !== ts.prevState) {
          ts.prevState = st;
          ts.grnMat.emissiveIntensity = (st === 0) ? 2.2 : 0.07;
          ts.ambMat.emissiveIntensity = (st === 1) ? 2.1 : 0.07;
          ts.redMat.emissiveIntensity = (st === 2) ? 2.2 : 0.07;
          ts.pedWalkMat.emissiveIntensity = (st === 2) ? 1.85 : 0.07;
          ts.pedStopMat.emissiveIntensity = (st !== 2) ? 1.75 : 0.07;
        }
      }
    }

    return { update, signalCount: trafficSignals.length };
  }

  MRC.StreetFurniture = { buildStreetFurniture };
})(window.MRC);
