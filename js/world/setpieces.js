/**
 * Grand Open-World Setpieces, Festival Plaza, Event Stage Truck, Caravans & Central Campground
 * (Refactored onto `MRC.Primitives` & `MRC.Registry` — Strictly Off-Track via `isRoadSafe()`)
 *
 * Key Upgrades & Continuity Repairs:
 * - Zero-floating sloped foundation plinths (`addGroundedPlinth`) under Grandstand, Watchtower,
 *   Radome, Wind Turbines, Railway Station, Helipad, and Horse Stable + Silo.
 * - Southern Railway (`z = 76`): Added live two-aspect Red/Green railway block signal mast,
 *   vintage `SAKURA VALLEY` station signboard, station lamp glow pool, and platform trusses.
 * - Grain Silo: External safety-cage ladder + conical roof ribs + grain unloading auger chute.
 * - Airborne Broadcast Rally Helicopter (`animatedProps.heliFlight`) + dynamic fluttering windsock!
 * - Working Field Combine Harvester (`animatedProps.combineSlot`) + 15 Terrain-Slope-Aligned Animals!
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function buildSetpieces(engine, MAT, track, env, vehicles) {
    const { scene } = engine;
    const { createRNG, enableShadows } = MRC.Math;
    const { createGlowPool, getSharedStandardMat, mergeGroupByMaterial } = MRC.Batcher;
    const { ROAD_W, nearestRoadInfo, getWorldTerrainHeight, getTerrainSlopeAngles } = track;
    const { addSaggingWire, animatedProps } = env;
    const { createProDriftWheel } = vehicles;
    const P = MRC.Primitives;
    const R = MRC.Registry;

    function isRoadSafe(x, z, radius) {
      return nearestRoadInfo(x, z).dist >= (ROAD_W * 0.5 + (radius || 2.5) + 3.2);
    }

    function addBuntingString(p1, p2, sag, count) {
      P.addBuntingString(scene, p1, p2, sag, count, MAT.cable);
    }

    function buildGrandOpenWorldSetpieces() {
      // 1. SOUTHERN RAILWAY CORRIDOR (z = +76), TRACKSIDE SIGNAL MAST & UNMANNED STATION
      const railZ = 76, railY = 2.6, trackLen = 175;
      const ballast = P.box(trackLen, 0.28, 2.48, MAT.rock, [0, railY - 0.14, railZ]);
      ballast.receiveShadow = true; scene.add(ballast);
      [-0.56, 0.56].forEach(function (rz) {
        scene.add(
          P.box(trackLen, 0.09, 0.06, MAT.steelBridge, [0, railY + 0.06, railZ + rz]),
          P.box(trackLen, 0.03, 0.11, MAT.chrome, [0, railY + 0.11, railZ + rz]) // polished rail crown
        );
      });

      const spanStep = 5.5;
      for (let rx = -trackLen * 0.5 + 3; rx <= trackLen * 0.5 - 3; rx += spanStep) {
        if (!isRoadSafe(rx, railZ, 2.6)) continue;
        const gC = getWorldTerrainHeight(rx, railZ);
        const gN = getWorldTerrainHeight(rx, railZ - 5.2), gS = getWorldTerrainHeight(rx, railZ + 5.2);
        const clr = (railY - 0.26) - gC;
        if (gN > railY + 0.2 || gS > railY + 0.2) {
          [-1, 1].forEach(function (sd) {
            const bH = sd < 0 ? gN : gS;
            if (bH > railY - 0.1) {
              const wH = Math.min(4.4, bH - (railY - 0.55));
              scene.add(P.box(spanStep + 0.12, wH, 0.44, MAT.masonry, [rx, (railY - 0.45) + wH * 0.5, railZ + sd * 2.85], [-sd * 0.12, 0, 0]));
            }
          });
        } else if (clr > 0.02 && clr < 1.35) {
          const eH = clr + 0.55;
          const emb = P.cyl(1.75, 3.1, eH, 4, MAT.rock, [rx, (railY - 0.24) - eH * 0.5, railZ], [0, Math.PI * 0.25, 0]);
          emb.scale.set((spanStep * 0.72) / 2.2, 1, 1);
          scene.add(emb);
        } else if (clr >= 1.35) {
          const pH = clr + 0.75;
          scene.add(
            P.box(1.38, pH, 2.38, MAT.masonry, [rx, (railY - 0.26) - pH * 0.5, railZ]),
            P.box(1.88, 0.30, 2.68, MAT.concrete, [rx, railY - 0.34, railZ])
          );
        }
      }

      const slCount = 116;
      const sleepers = new THREE.InstancedMesh(R.boxGeo(0.24, 0.09, 1.88, false), MAT.woodDark, slCount);
      sleepers.matrixAutoUpdate = false;
      const sd = new THREE.Object3D();
      for (let i = 0; i < slCount; i++) {
        sd.position.set(-trackLen * 0.5 + 1 + i * (trackLen / slCount), railY + 0.01, railZ);
        sd.updateMatrix(); sleepers.setMatrixAt(i, sd.matrix);
      }
      sleepers.instanceMatrix.needsUpdate = true; sleepers.updateMatrix(); scene.add(sleepers);

      // Detailed Unmanned Rural Station (grounded concrete platform, signboard, timetable, clock, lamp glow)
      const stG = new THREE.Group(); stG.position.set(-8, railY, railZ - 2.35);
      P.addGroundedPlinth(stG, -8, railZ - 2.35, 0, 12.0, 2.3, getWorldTerrainHeight, MAT.concrete, null, 0.42);
      stG.add(
        P.box(11.6, 0.02, 0.16, getSharedStandardMat(0xE8C228, 0.65, 0, false), [0, 0.43, 0.92]),
        P.box(6.8, 0.12, 2.5, MAT.corrugatedRoof, [0, 2.58, -0.05], [-0.1, 0, 0]),
        P.box(2.8, 0.38, 0.52, MAT.woodBarn, [-1.1, 0.62, -0.45]),
        P.box(6.2, 1.65, 0.10, MAT.plaster, [0, 1.25, -1.05]),
        P.box(0.85, 1.05, 0.04, MAT.menuBoard, [1.45, 1.38, -0.98]), // illuminated timetable board
        P.box(0.09, 1.65, 0.09, MAT.ironDark, [3.75, 1.25, -0.2]),
        P.box(0.09, 1.65, 0.09, MAT.ironDark, [5.15, 1.25, -0.2]),
        P.box(1.62, 0.62, 0.08, MAT.stationSign, [4.45, 1.68, -0.2]),
        P.cyl(0.05, 0.06, 2.4, 6, MAT.ironDark, [-4.8, 1.60, -0.3]),
        P.cyl(0.28, 0.28, 0.08, 12, MAT.warmWindow, [-4.8, 2.82, -0.3], [Math.PI / 2, 0, 0])
      );
      [-2.6, 0, 2.6].forEach(function (px) {
        stG.add(
          P.box(0.14, 2.2, 0.14, MAT.woodDark, [px, 1.4, -0.65]),
          P.box(0.10, 0.12, 2.3, MAT.woodBarn, [px, 2.48, -0.05], [-0.1, 0, 0])
        );
      });
      const stGlow = createGlowPool(0xFFD084, 4.4, 1.6, false);
      stGlow.position.set(0, 0.44, 0.1);
      stG.add(stGlow);
      enableShadows(stG, true, true); scene.add(stG);

      // Dynamic Two-Aspect Railway Block Signal Mast beside station approach (x = 4.5, z = 74.3)
      const sigG = new THREE.Group(); sigG.position.set(4.5, railY, railZ - 1.65);
      sigG.add(
        P.box(0.55, 1.4, 0.55, MAT.concrete, [0, -0.65, 0]),
        P.cyl(0.07, 0.09, 3.6, 8, MAT.ironDark, [0, 1.8, 0]),
        P.box(0.36, 0.86, 0.22, MAT.ironDark, [0, 3.35, 0])
      );
      const sigRedMat = new THREE.MeshStandardMaterial({ color: 0x551010, emissive: 0xFF1810, emissiveIntensity: 0.1, roughness: 0.2 });
      const sigGrnMat = new THREE.MeshStandardMaterial({ color: 0x105522, emissive: 0x24FF68, emissiveIntensity: 2.2, roughness: 0.2 });
      const sigRed = P.sphere(0.11, 8, 6, sigRedMat, [0, 3.54, 0.08]);
      const sigGrn = P.sphere(0.11, 8, 6, sigGrnMat, [0, 3.16, 0.08]);
      sigRed.userData.dynamic = true; sigGrn.userData.dynamic = true;
      sigG.add(sigRed, sigGrn);
      scene.add(sigG);
      animatedProps.railSignalRed = sigRedMat;
      animatedProps.railSignalGreen = sigGrnMat;

      // 2-Car Vintage Train Group (hydrated by `blender_train.glb`)
      const train = new THREE.Group(); train.position.set(-50, railY + 0.08, railZ);
      const trCream = getSharedStandardMat(0xDFD6C0, 0.42, 0, false);
      [-4.65, 4.65].forEach(function (cx) {
        train.add(P.box(8.6, 1.65, 1.85, trCream, [cx, 1.15, 0]));
      });
      enableShadows(train, true, true); scene.add(train);
      train.userData.dynamic = true; animatedProps.train = train;

      // 2. GROUNDED MOUNTAIN WIND TURBINES (nacelle anemometer, yaw ring, tapered blades, aviation beacons)
      const beaconMat = R.getStdMat(0xFF2418, 0.2, 0, false, 0xFF180C, 2.5);
      [[-82, -74], [-42, -88], [32, -86], [88, -62]].forEach(function (wp, idx) {
        const wy = getWorldTerrainHeight(wp[0], wp[1]), wRot = 0.4 + idx * 0.25;
        const wt = new THREE.Group(); wt.position.set(wp[0], wy, wp[1]); wt.rotation.y = wRot;
        P.addGroundedPlinth(wt, wp[0], wp[1], wRot, 3.8, 3.8, getWorldTerrainHeight, MAT.concrete, MAT.masonry, 0.15);
        wt.add(
          P.cyl(1.5, 1.85, 0.75, 12, MAT.concrete, [0, 0.52, 0]),
          P.cyl(0.32, 0.78, 18.5, 12, MAT.plaster, [0, 9.75, 0]),
          P.cyl(0.46, 0.46, 0.22, 10, MAT.steelBridge, [0, 18.95, 0]), // yaw bearing ring
          P.box(1.18, 1.08, 2.42, MAT.plaster, [0, 19.12, 0.30]),
          P.cyl(0.03, 0.03, 0.55, 6, MAT.steelBridge, [0.32, 19.88, -0.55]), // anemometer mast
          P.sphere(0.16, 6, 6, beaconMat, [0, 19.78, -0.42])
        );
        const hub = new THREE.Group(); hub.position.set(0, 19.12, 1.58);
        hub.rotation.z = idx * 0.85;
        hub.add(P.cone(0.45, 0.98, 10, MAT.plaster, [0, 0, 0], [Math.PI / 2, 0, 0]));
        for (let b = 0; b < 3; b++) {
          const a = (b / 3) * Math.PI * 2;
          const bl = P.cyl(0.08, 0.30, 7.2, 6, MAT.plaster, [Math.cos(a) * 4.2, Math.sin(a) * 4.2, 0], [0, 0, a - Math.PI / 2]);
          bl.scale.set(1.0, 1.0, 0.28);
          hub.add(
            P.cyl(0.16, 0.22, 1.2, 8, MAT.steelBridge, [Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0], [0, 0, a - Math.PI / 2]),
            bl,
            P.box(0.22, 0.65, 0.08, MAT.gasAccent, [Math.cos(a) * 7.5, Math.sin(a) * 7.5, 0], [0, 0, a - Math.PI / 2])
          );
        }
        hub.userData.dynamic = true; mergeGroupByMaterial(hub);
        wt.add(hub); enableShadows(wt, true, false); scene.add(wt);
        animatedProps.turbines.push({ hub: hub, speed: 0.78 + idx * 0.12 });
      });

      // 3. GROUNDED SUMMIT WEATHER RADOME (geodesic dome + catwalk handrail + access stair)
      const radX = -76, radZ = -72, radY = getWorldTerrainHeight(radX, radZ);
      const rad = new THREE.Group(); rad.position.set(radX, radY, radZ);
      P.addGroundedPlinth(rad, radX, radZ, 0, 6.2, 6.2, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.12);
      const rDomeGeo = new THREE.IcosahedronGeometry(3.1, 2);
      rad.add(
        P.cyl(2.6, 3.0, 3.8, 14, MAT.concrete, [0, 2.02, 0]),
        P.cyl(3.42, 3.42, 0.18, 16, MAT.steelBridge, [0, 3.88, 0]),
        new THREE.Mesh(R.torusGeo(3.38, 0.04, 6, 20), MAT.guardrail),
        new THREE.Mesh(rDomeGeo, MAT.plaster),
        P.cyl(0.04, 0.06, 1.6, 6, MAT.steelBridge, [0, 9.05, 0]),
        P.sphere(0.13, 6, 6, beaconMat, [0, 9.90, 0])
      );
      rad.children[rad.children.length - 4].rotation.x = Math.PI / 2;
      rad.children[rad.children.length - 4].position.y = 4.65;
      rad.children[rad.children.length - 3].position.y = 5.55;
      enableShadows(rad, true, true); scene.add(rad);

      // 4. GROUNDED Rally GRANDSTAND, HELIPAD (+WINDSOCK & SERVICE GEAR) & AIRBORNE BROADCAST HELICOPTER!
      const gsX = -2, gsZ = 36, gsRot = 0.08;
      if (isRoadSafe(gsX, gsZ, 6.0)) {
        const gsy = getWorldTerrainHeight(gsX, gsZ);
        const stand = new THREE.Group(); stand.position.set(gsX, gsy, gsZ); stand.rotation.y = gsRot;
        P.addGroundedPlinth(stand, gsX, gsZ, gsRot, 10.6, 4.6, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.06);
        const specCols = [0xD44838, 0x3B72B4, 0xE2B238, 0x489258, 0xE4DFD4];
        for (let tier = 0; tier < 4; tier++) {
          stand.add(P.box(10.5, 0.56, 1.15, MAT.woodBarn, [0, 0.34 + tier * 0.58, 1.55 - tier * 1.05]));
          for (let s = 0; s < 10; s++) {
            P.addSpectator(stand, -4.35 + s * 0.96, 0.62 + tier * 0.58, 1.55 - tier * 1.05, 0, specCols[(tier + s) % specCols.length], MAT.plaster);
          }
        }
        stand.add(
          P.box(10.6, 0.95, 0.10, MAT.guardrail, [0, 2.86, -2.10]),
          P.box(10.5, 0.62, 0.10, MAT.stageBanner, [0, 0.42, 2.16]),
          P.box(11.0, 0.14, 4.9, MAT.corrugatedRoof, [0, 4.18, 0.0], [0.12, 0, 0])
        );
        [-4.8, 0, 4.8].forEach(function (px) {
          stand.add(P.box(0.18, 4.15, 0.18, MAT.steelRust, [px, 2.12, -1.95]));
        });
        enableShadows(stand, true, true); scene.add(stand);
        addBuntingString(new THREE.Vector3(gsX - 5.5, gsy + 4.1, gsZ + 2.2), new THREE.Vector3(gsX + 5.5, gsy + 4.1, gsZ + 2.2), 0.55, 14);
      }

      const hpX = -14, hpZ = 16;
      if (isRoadSafe(hpX, hpZ, 5.0)) {
        const hpy = getWorldTerrainHeight(hpX, hpZ);
        const hPad = new THREE.Group(); hPad.position.set(hpX, hpy, hpZ);
        P.addGroundedPlinth(hPad, hpX, hpZ, 0, 8.8, 8.8, getWorldTerrainHeight, MAT.masonry, null, 0.04);
        hPad.add(
          P.cyl(4.3, 4.7, 0.48, 22, MAT.concrete, [0, 0.12, 0]),
          new THREE.Mesh(R.ringGeo(3.55, 3.82, 24, true), MAT.rallyFog),
          P.box(0.35, 0.03, 2.6, MAT.rallyFog, [-0.9, 0.375, 0]),
          P.box(0.35, 0.03, 2.6, MAT.rallyFog, [ 0.9, 0.375, 0]),
          P.box(1.80, 0.03, 0.35, MAT.rallyFog, [0, 0.375, 0]),
          P.cyl(0.04, 0.05, 3.4, 6, MAT.steelBridge, [4.5, 1.7, -2.0]),
          // Helipad aviation fuel drums & fire extinguisher box
          P.cyl(0.28, 0.28, 0.86, 10, MAT.gasAccent, [-3.8, 0.78, -2.2]),
          P.cyl(0.28, 0.28, 0.86, 10, MAT.rallyBluePaint, [-3.2, 0.78, -2.5])
        );
        hPad.children[2].position.y = 0.375;

        const wsPivot = new THREE.Group();
        wsPivot.position.set(4.5, 3.25, -2.0);
        wsPivot.userData.dynamic = true;
        wsPivot.add(P.cone(0.22, 1.15, 8, MAT.mirrorOrange, [0.55, -0.10, 0], [0, 0, -1.28]));
        hPad.add(wsPivot);
        animatedProps.windsock = wsPivot;
        enableShadows(hPad, true, true); scene.add(hPad);

        // Airborne Broadcast Rally Helicopter patrolling smoothly above the rally stage!
        const heliFlight = new THREE.Group();
        heliFlight.position.set(hpX, hpy + 12.0, hpZ);
        heliFlight.userData.dynamic = true;
        const heliSlot = new THREE.Group();
        heliSlot.userData.dynamic = true;
        const hBody = P.sphere(0.95, 10, 8, MAT.rallyBluePaint, [0, 0.85, 0]);
        const rotor = new THREE.Group(); rotor.position.set(0, 2.05, 0); rotor.userData.dynamic = true;
        rotor.add(P.box(5.8, 0.04, 0.18, MAT.ironDark, [0, 0, 0]));
        heliSlot.add(hBody, rotor);
        heliFlight.add(heliSlot);
        scene.add(heliFlight);
        animatedProps.heliFlight = heliFlight;
        animatedProps.heliSlot = heliSlot;
        animatedProps.heliRotor = rotor;
        animatedProps.heliTailRotor = null;
      }

      // 5. GROUNDED VILLAGE FIRE WATCHTOWER
      const fwX = -26, fwZ = 34;
      if (isRoadSafe(fwX, fwZ, 3.0)) {
        const fwy = getWorldTerrainHeight(fwX, fwZ);
        const fw = new THREE.Group(); fw.position.set(fwX, fwy, fwZ);
        P.addGroundedPlinth(fw, fwX, fwZ, 0, 2.0, 2.0, getWorldTerrainHeight, MAT.concrete, null, 0.06);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) {
          fw.add(P.cyl(0.065, 0.11, 8.8, 6, MAT.steelRust, [c[0] * 0.62, 4.46, c[1] * 0.62], [-c[1] * 0.045, 0, c[0] * 0.045]));
        });
        [2.26, 4.66, 7.06].forEach(function (ty) {
          fw.add(P.box(1.36, 0.08, 1.36, MAT.steelRust, [0, ty, 0]));
          [-0.64, 0.64].forEach(function (fz) {
            fw.add(
              P.box(1.95, 0.05, 0.05, MAT.steelRust, [0, ty - 1.1, fz], [0, 0,  0.82]),
              P.box(1.95, 0.05, 0.05, MAT.steelRust, [0, ty - 1.1, fz], [0, 0, -0.82])
            );
          });
        });
        for (let r = 0; r < 14; r++) {
          fw.add(P.box(0.42, 0.035, 0.035, MAT.ironDark, [0, 0.66 + r * 0.50, 0.66]));
        }
        fw.add(
          P.box(2.05, 0.14, 2.05, MAT.woodDark, [0, 7.51, 0]),
          P.cone(1.72, 1.15, 4, MAT.corrugatedDark, [0, 9.41, 0], [0, Math.PI / 4, 0]),
          P.cyl(0.18, 0.28, 0.38, 10, MAT.rimGold, [0, 8.51, 0])
        );
        [-0.95, 0.95].forEach(function (ro) {
          fw.add(
            P.box(2.05, 0.07, 0.07, MAT.steelRust, [0, 8.21, ro]),
            P.box(0.07, 0.07, 2.05, MAT.steelRust, [ro, 8.21, 0])
          );
        });
        enableShadows(fw, true, true); scene.add(fw);
        addBuntingString(new THREE.Vector3(fwX, fwy + 6.9, fwZ), new THREE.Vector3(fwX + 10, fwy + 4.4, fwZ + 4), 0.9, 14);
        addBuntingString(new THREE.Vector3(fwX, fwy + 6.9, fwZ), new THREE.Vector3(fwX - 8, fwy + 4.2, fwZ + 6), 0.8, 12);
      }

      // 6. RIVERSIDE GLAMPING CAMPGROUND & TWIN-CABLE SUSPENSION BRIDGE
      const cmpX = 48, cmpZ = -34;
      if (isRoadSafe(cmpX, cmpZ, 5.5)) {
        const cmpy = getWorldTerrainHeight(cmpX, cmpZ);
        const cmp = new THREE.Group(); cmp.position.set(cmpX, cmpy, cmpZ);
        [[0, 0, 0xD8682C, 0.3], [3.4, -1.8, 0x2E7A72, -0.5], [-2.8, -2.4, 0xE2D8C0, 0.8]].forEach(function (td) {
          const ty = getWorldTerrainHeight(cmpX + td[0], cmpZ + td[1]) - cmpy;
          cmp.add(
            P.box(1.85, 0.45, 1.85, MAT.woodDark, [td[0], ty - 0.18, td[1]], [0, td[3], 0]),
            P.cone(1.25, 1.35, 4, getSharedStandardMat(td[2], 0.85, 0, false), [td[0], ty + 0.68, td[1]], [0, td[3], 0])
          );
        });
        const vanY = getWorldTerrainHeight(cmpX - 4.2, cmpZ + 1.4) - cmpy;
        const van = new THREE.Group(); van.position.set(-4.2, vanY, 1.4); van.rotation.y = 0.5;
        van.add(
          P.box(2.6, 1.15, 1.25, MAT.plaster, [0, 0.80, 0]),
          P.box(2.64, 0.38, 1.28, MAT.tentBlue, [0, 0.52, 0]),
          P.box(0.85, 0.42, 1.30, MAT.warmWindow, [0.45, 0.96, 0])
        );
        cmp.add(van);
        const fy = getWorldTerrainHeight(cmpX + 0.6, cmpZ + 2.2) - cmpy;
        const fire = P.cone(0.32, 0.62, 6, MAT.lanternRed, [0.6, fy + 0.32, 2.2]);
        const campLight = createGlowPool(0xFF7B28, 5.2, 2.6, true); campLight.position.set(0.6, fy + 0.05, 2.2);
        cmp.add(fire, campLight);
        animatedProps.campLight = campLight;
        enableShadows(cmp, true, true); scene.add(cmp);
      }

      const sbX = 72, sbZ = -18, sbRot = 0.4;
      if (isRoadSafe(sbX, sbZ, 4.5)) {
        const cosB = Math.cos(sbRot), sinB = Math.sin(sbRot);
        const toW = function (lx, dy, lz) {
          return new THREE.Vector3(sbX + lx * cosB + lz * sinB, 0.55 + dy, sbZ - lx * sinB + lz * cosB);
        };
        const sb = new THREE.Group(); sb.position.set(sbX, 0.55, sbZ); sb.rotation.y = sbRot;
        const halfSpan = 8.2;
        for (let pz = -halfSpan; pz <= halfSpan; pz += 0.48) {
          const archY = 0.22 * (1 - (pz / halfSpan) * (pz / halfSpan));
          sb.add(P.box(1.75, 0.08, 0.38, MAT.woodBarn, [0, archY, pz]));
        }
        [-0.78, 0.78].forEach(function (sx) {
          sb.add(
            P.box(0.12, 0.14, halfSpan * 2 + 0.4, MAT.woodDark, [sx, 0.04, 0]),
            P.box(0.07, 0.07, halfSpan * 2, MAT.woodBarn, [sx * 1.08, 0.98, 0]),
            P.box(0.05, 0.05, halfSpan * 2, MAT.woodBarn, [sx * 1.08, 0.54, 0])
          );
        });
        [-halfSpan, halfSpan].forEach(function (tz) {
          sb.add(
            P.box(2.3, 1.8, 0.9, MAT.concrete, [0, -1.1, tz * 1.14]), // gravity anchor block in bank
            P.box(2.1, 0.20, 0.20, MAT.woodDark, [0, 3.05, tz])
          );
          [-0.88, 0.88].forEach(function (tx) {
            sb.add(P.box(0.22, 5.4, 0.22, MAT.woodDark, [tx, 0.55, tz]));
          });
          const sgn = tz > 0 ? 1 : -1;
          for (let st = 1; st <= 5; st++) {
            sb.add(P.box(1.70, 0.24, 0.38, MAT.woodBarn, [0, -st * 0.18, tz + sgn * st * 0.36]));
          }
        });
        [-0.88, 0.88].forEach(function (cx) {
          addSaggingWire(toW(cx, 3.05, -halfSpan), toW(cx, 3.05, halfSpan), 1.65);
          for (let hz = -halfSpan + 1.35; hz <= halfSpan - 1.35; hz += 1.35) {
            const t = (hz + halfSpan) / (halfSpan * 2);
            const cabY = 3.05 - Math.sin(t * Math.PI) * 1.65;
            const deckY = 0.22 * (1 - (hz / halfSpan) * (hz / halfSpan));
            const hLen = Math.max(0.2, cabY - deckY);
            sb.add(P.cyl(0.016, 0.016, hLen, 5, MAT.cable, [cx, deckY + hLen * 0.5, hz]));
          }
        });
        enableShadows(sb, true, true); scene.add(sb);
      }

      // 7. GROUNDED HORSE STABLE, SAFETY-CAGE GRAIN SILO, TERRAIN FENCE & 15 SLOPE-ALIGNED ANIMALS
      const stX = 28, stZ = 22, stRot = -0.35;
      if (isRoadSafe(stX, stZ, 6.5)) {
        const sty = getWorldTerrainHeight(stX, stZ);
        const ranch = new THREE.Group(); ranch.position.set(stX, sty, stZ); ranch.rotation.y = stRot;
        P.addGroundedPlinth(ranch, stX, stZ, stRot, 7.6, 4.8, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.06);
        ranch.add(P.box(7.2, 3.4, 4.4, MAT.pickupRedPaint, [0, 1.76, 0]));
        P.addGableRoof(ranch, 7.2, 4.4, 3.46, 0.45, 0.38, MAT.corrugatedDark, MAT.ironDark, MAT.plaster);
        ranch.add(
          P.box(1.1, 0.85, 1.1, MAT.plaster, [0, 4.92, 0]),
          P.cone(0.95, 0.65, 4, MAT.corrugatedDark, [0, 5.65, 0], [0, Math.PI / 4, 0]),
          P.box(2.1, 0.52, 0.72, MAT.woodDark, [2.4, 0.34, 3.4]),
          P.box(1.92, 0.08, 0.56, MAT.water, [2.4, 0.58, 3.4]),
          // Detailed Grain Silo (grounded concrete pedestal + safety-cage ladder + auger chute!)
          P.cyl(1.75, 1.85, 1.8, 14, MAT.concrete, [-5.2, -0.5, -0.6]),
          P.cyl(1.50, 1.55, 7.2, 16, MAT.chrome, [-5.2, 3.55, -0.6]),
          P.cone(1.60, 1.15, 16, MAT.steelBridge, [-5.2, 7.72, -0.6]),
          P.cyl(0.11, 0.11, 4.8, 8, MAT.steelBridge, [-3.4, 2.8, 0.8], [0.22, 0, -0.62]) // grain auger chute
        );
        for (let h = 1.2; h <= 6.6; h += 0.9) {
          const hoop = new THREE.Mesh(R.torusGeo(0.32, 0.025, 5, 12), MAT.steelBridge);
          hoop.rotation.x = Math.PI / 2;
          hoop.position.set(-5.2, h, 1.18);
          ranch.add(hoop);
        }
        ranch.add(
          P.box(0.05, 6.4, 0.05, MAT.ironDark, [-5.38, 3.6, 0.96]),
          P.box(0.05, 6.4, 0.05, MAT.ironDark, [-5.02, 3.6, 0.96])
        );
        [-2.2, 0, 2.2].forEach(function (dx) {
          ranch.add(
            P.box(1.4, 1.7, 0.12, MAT.woodDark, [dx, 0.91, 2.2]),
            P.box(1.3, 0.9, 0.16, MAT.woodBarn, [dx, 0.51, 2.24]),
            P.box(1.48, 0.12, 0.18, MAT.plaster, [dx, 1.80, 2.22])
          );
        });
        enableShadows(ranch, true, true); scene.add(ranch);

        P.addTerrainFenceLoop(
          scene, stX, stZ, stRot,
          [[-7.8, 6.5], [9.8, 6.5], [9.8, -4.5], [-7.8, -4.5]],
          [7, 5, 7, 5],
          function (side, k) { return side === 0 && k === 4; },
          isRoadSafe, getWorldTerrainHeight, MAT.woodDark, MAT.woodBarn
        );
        addBuntingString(new THREE.Vector3(stX - 5, sty + 4.2, stZ + 2), new THREE.Vector3(stX + 6, sty + 3.8, stZ + 4), 0.7, 12);
      }

      // 15 Terrain-Slope-Aligned Grazing Animals (hooves follow hillside pitch & roll!)
      function addGrazingAnimal(x, z, type, yaw) {
        if (!isRoadSafe(x, z, 1.8)) return;
        const y = getWorldTerrainHeight(x, z);
        if (y < -0.2) return;
        const sl = getTerrainSlopeAngles(x, z, yaw, 0.45);
        const ag = new THREE.Group();
        ag.position.set(x, y, z);
        ag.rotation.order = 'YXZ';
        ag.rotation.set(sl.rollX, yaw, sl.pitchZ);

        const isSheep = type === 'sheep', isHorse = type === 'horse';
        const bodyMat = isSheep ? MAT.plaster : (isHorse ? MAT.woodBarn : MAT.plaster);
        const bLen = isSheep ? 0.65 : (isHorse ? 1.25 : 1.15);
        const bH = isSheep ? 0.42 : (isHorse ? 0.52 : 0.58);
        const legH = isSheep ? 0.34 : (isHorse ? 0.72 : 0.54);
        ag.add(P.box(bLen, bH, bH * 0.85, bodyMat, [0, legH + bH * 0.45, 0]));
        if (type === 'cow') ag.add(P.box(0.45, 0.38, bH * 0.88, MAT.ironDark, [0.1, legH + bH * 0.48, 0]));
        const headG = new THREE.Group(); headG.position.set(bLen * 0.52, legH + bH * 0.7, 0);
        headG.add(P.box(isSheep ? 0.28 : 0.38, isSheep ? 0.24 : 0.28, 0.24, isSheep ? MAT.ironDark : bodyMat, [0.14, 0.05, 0]));
        ag.add(headG);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (l) {
          ag.add(P.box(0.09, legH, 0.09, isSheep ? MAT.ironDark : MAT.woodDark, [l[0] * bLen * 0.36, legH * 0.5, l[1] * bH * 0.28]));
        });
        MRC.Batcher.mergeGroupByMaterial(ag, function (c) { return c === headG || c.parent === headG; }, engine.bindEnvReflection);
        enableShadows(ag, false, true); scene.add(ag);
        ag.userData.dynamic = true;
        const animRec = { head: headG, root: ag, baseYaw: yaw, x: x, z: z, phase: x * 0.7 + z * 0.4 };
        animatedProps.animals.push(animRec);
        if (window.__blenderEnvRegistry) window.__blenderEnvRegistry.animals.push({ group: ag, type: type, bodyMat: bodyMat, animRec: animRec });
      }

      [
        [25, 26, 'horse', 0.4], [30, 27, 'horse', -0.8], [34, 24, 'horse', 1.2],
        [22, 34, 'cow', 0.2],   [26, 36, 'cow', -1.1],   [18, 38, 'cow', 0.9], [14, 42, 'cow', 2.1],
        [36, 40, 'sheep', 0.5], [38, 41, 'sheep', -0.4], [37, 38, 'sheep', 1.7], [40, 39, 'sheep', 2.4],
        [8, 22, 'sheep', 0.8],  [10, 23, 'sheep', -0.6], [9, 20, 'sheep', 1.4],  [-6, 20, 'cow', -0.3]
      ].forEach(function (a) { addGrazingAnimal(a[0], a[1], a[2], a[3]); });

      // 8. GROUNDED CULTIVATED FURROWED CROP FIELDS + ACTIVE COMBINE HARVESTER
      const stemMat = getSharedStandardMat(0x365824, 0.85, 0, false);
      const leafOuterMat = getSharedStandardMat(0x3C6B2C, 0.82, 0, true);
      function addCropField(x, z, rotY, cropType) {
        if (!isRoadSafe(x, z, 5.5)) return;
        const y = getWorldTerrainHeight(x, z);
        if (y < -0.1) return;
        const sl = getTerrainSlopeAngles(x, z, rotY, 2.5);
        const fg = new THREE.Group();
        fg.position.set(x, y - 0.04, z);
        fg.rotation.order = 'YXZ';
        fg.rotation.set(sl.rollX * 0.65, rotY, sl.pitchZ * 0.65);

        const soil = P.box(8.4, 0.75, 6.4, MAT.woodDark, [0, -0.30, 0]);
        soil.receiveShadow = true; fg.add(soil);
        const cropMat = cropType === 'pumpkin' ? MAT.mirrorOrange : (cropType === 'wheat' ? MAT.hay : MAT.treeGreen);
        for (let row = -2; row <= 2; row++) {
          fg.add(P.box(7.8, 0.22, 0.58, MAT.woodBarn, [0, 0.14, row * 1.12]));
          for (let col = -3; col <= 3; col++) {
            const px = col * 1.05, pz = row * 1.12;
            if (cropType === 'cabbage') {
              fg.add(
                P.sphere(0.24, 7, 6, cropMat, [px, 0.36, pz]),
                P.cyl(0.36, 0.20, 0.14, 7, leafOuterMat, [px, 0.28, pz])
              );
            } else if (cropType === 'pumpkin') {
              fg.add(
                P.sphere(0.30, 8, 6, cropMat, [px, 0.36, pz], [1.15, 0.78, 1.15]),
                P.cyl(0.03, 0.045, 0.14, 5, stemMat, [px, 0.58, pz], [0, 0, 0.25])
              );
            } else {
              fg.add(P.cyl(0.28, 0.18, 0.76, 6, cropMat, [px, 0.54, pz]));
            }
          }
        }
        fg.add(
          P.box(0.08, 0.95, 0.08, MAT.woodDark, [4.1, 0.5, 3.0]),
          P.box(0.55, 0.32, 0.06, MAT.plaster, [4.1, 0.85, 3.0])
        );
        enableShadows(fg, true, true); scene.add(fg);
      }

      addCropField(12, 46, 0.15, 'cabbage');
      addCropField(22, 56, -0.1, 'wheat');
      addCropField(40, 44, 0.35, 'pumpkin');
      addCropField(50, 26, -0.5, 'wheat');
      addCropField(-16, 20, 0.4, 'cabbage');

      const chX = 25.5, chZ = 54.5;
      if (isRoadSafe(chX, chZ, 3.2)) {
        const ch = new THREE.Group(); ch.position.set(chX, getWorldTerrainHeight(chX, chZ), chZ); ch.rotation.y = 0.3;
        ch.userData.dynamic = true;
        ch.add(P.box(2.8, 1.35, 1.55, getSharedStandardMat(0x3A7A3E, 0.45, 0.2, false), [0, 1.15, 0]));
        enableShadows(ch, true, true); scene.add(ch);
        animatedProps.combineSlot = ch;
        animatedProps.combineReel = null;
      }
    }

    const festivalBlenderSlots = { eventStage: null, foodTrucks: [], caravans: [] };

    function buildFestivalAndCentralCampground() {
      const fRng = createRNG(8808);
      const specColors = [0xE64838, 0x3B82C4, 0xF2B830, 0x46A868, 0xD85CA8, 0xF0ECE4, 0x38B8C8];

      function addPicnicTable(x, z, rotY, hasParasol, parasolHex) {
        if (!isRoadSafe(x, z, 1.2)) return;
        const y = getWorldTerrainHeight(x, z);
        if (y < -0.2) return;
        const pt = new THREE.Group(); pt.position.set(x, y, z); pt.rotation.y = rotY;
        pt.add(
          P.box(1.5, 0.08, 0.78, MAT.woodBarn, [0, 0.72, 0]),
          P.box(1.5, 0.06, 0.28, MAT.woodBarn, [0, 0.42,  0.62]),
          P.box(1.5, 0.06, 0.28, MAT.woodBarn, [0, 0.42, -0.62]),
          P.box(0.10, 0.72, 1.35, MAT.woodDark, [-0.55, 0.35, 0]),
          P.box(0.10, 0.72, 1.35, MAT.woodDark, [ 0.55, 0.35, 0])
        );
        if (hasParasol) {
          pt.add(
            P.cyl(0.03, 0.03, 2.25, 6, MAT.chrome, [0, 1.12, 0]),
            P.cone(1.18, 0.42, 8, getSharedStandardMat(parasolHex, 0.78, 0, true), [0, 2.28, 0])
          );
        }
        enableShadows(pt, true, true); scene.add(pt);
      }

      const fCx = 2, fCz = 4, fCy = getWorldTerrainHeight(fCx, fCz);
      const plazaPad = P.cyl(14.5, 15.4, 0.95, 32, getSharedStandardMat(0x9C9282, 0.92, 0, false), [fCx, fCy - 0.43, fCz]);
      plazaPad.receiveShadow = true;
      const plazaRim = new THREE.Mesh(R.torusGeo(14.55, 0.18, 6, 32), MAT.masonry);
      plazaRim.rotation.x = Math.PI / 2; plazaRim.position.set(fCx, fCy + 0.06, fCz);

      const fArch = new THREE.Group(); fArch.position.set(fCx, getWorldTerrainHeight(fCx, fCz + 14.2), fCz + 14.2);
      [-2.6, 2.6].forEach(function (ax) { fArch.add(P.cyl(0.12, 0.15, 4.1, 8, MAT.woodDark, [ax, 1.75, 0])); });
      fArch.add(
        P.box(5.8, 0.56, 0.22, MAT.toriiRed, [0, 3.65, 0]),
        P.box(4.6, 0.26, 0.26, MAT.warmWindow, [0, 3.65, 0])
      );
      scene.add(plazaPad, plazaRim, fArch);

      const poleCoords = [
        [fCx - 12, fCz - 7], [fCx + 12, fCz - 7],
        [fCx - 13, fCz + 5], [fCx + 13, fCz + 5],
        [fCx - 7,  fCz + 13], [fCx + 7,  fCz + 13]
      ];
      const poleTops = [];
      const bulbMat = R.getStdMat(0xFFF2C8, 0.2, 0, false, 0xFFBA52, 1.9);
      poleCoords.forEach(function (pc) {
        if (!isRoadSafe(pc[0], pc[1], 1.0)) return;
        const py = getWorldTerrainHeight(pc[0], pc[1]);
        const pole = P.cyl(0.09, 0.13, 4.9, 8, MAT.woodDark, [pc[0], py + 2.15, pc[1]]);
        pole.castShadow = true;
        scene.add(pole);
        poleTops.push(new THREE.Vector3(pc[0], py + 4.4, pc[1]));
      });
      [[0, 1], [2, 3], [4, 5], [0, 3], [1, 2], [2, 5], [3, 4]].forEach(function (pair) {
        if (poleTops[pair[0]] && poleTops[pair[1]]) {
          const pA = poleTops[pair[0]], pB = poleTops[pair[1]];
          addBuntingString(pA, pB, 0.95, 14);
          for (let b = 1; b <= 7; b++) {
            const t = b / 8;
            const bp = new THREE.Vector3().lerpVectors(pA, pB, t);
            bp.y -= Math.sin(t * Math.PI) * 0.95 + 0.18;
            scene.add(P.sphere(0.09, 6, 6, bulbMat, [bp.x, bp.y, bp.z]));
          }
        }
      });

      // Event Stage Truck
      const evX = 2, evZ = -4.5;
      if (isRoadSafe(evX, evZ, 5.0)) {
        const evY = getWorldTerrainHeight(evX, evZ);
        const evGroup = new THREE.Group();
        evGroup.position.set(evX, evY, evZ);
        evGroup.scale.setScalar(1.32);
        const stL1 = createGlowPool(0x38C8FF, 7.5, 2.2, true); stL1.position.set(-2.0, 0.08, 2.8);
        const stL2 = createGlowPool(0xFF3E9D, 7.5, 2.2, true); stL2.position.set( 2.0, 0.08, 2.8);
        evGroup.add(stL1, stL2);
        animatedProps.stageLights.push(stL1, stL2);
        scene.add(evGroup);
        evGroup.userData.dynamic = true; festivalBlenderSlots.eventStage = evGroup;

        for (let a = 0; a < 20; a++) {
          const ax = evX + (fRng() - 0.5) * 9.5, az = evZ + 3.6 + fRng() * 5.2;
          if (!isRoadSafe(ax, az, 0.6)) continue;
          const ay = getWorldTerrainHeight(ax, az);
          P.addSpectator(scene, ax, ay, az, Math.atan2(evX - ax, evZ - az), specColors[a % specColors.length], MAT.plaster);
        }
      }

      // 5 Parked Festival Food Trucks
      [
        { x: -8.8, z:  1.2, rot: -0.25, color: 0x4ECDC4, umbrella: 0xE65A48 },
        { x: -8.2, z:  8.5, rot:  0.42, color: 0xFF6B5A, umbrella: 0xF2B830 },
        { x: 12.6, z:  1.0, rot:  3.38, color: 0xF4B942, umbrella: 0x3B82C4 },
        { x: 11.8, z:  8.8, rot:  2.70, color: 0x9B7EDE, umbrella: 0x4ECDC4 },
        { x:  2.2, z: 13.8, rot:  1.57, color: 0x4EA8DE, umbrella: 0xE67E45 }
      ].forEach(function (fs) {
        if (!isRoadSafe(fs.x, fs.z, 3.2)) return;
        const fy = getWorldTerrainHeight(fs.x, fs.z);
        const ftGroup = new THREE.Group();
        ftGroup.position.set(fs.x, fy, fs.z);
        ftGroup.rotation.y = fs.rot;
        const ftScale = 1.68;
        const bodyHolder = new THREE.Group();
        bodyHolder.scale.setScalar(ftScale);
        ftGroup.add(bodyHolder);
        [[0.48, 0.33], [0.48, -0.33], [-0.38, 0.33], [-0.38, -0.33]].forEach(function (w) {
          const wh = createProDriftWheel(0.128 * ftScale, 0.09 * ftScale, MAT.rimSilver, w[1] > 0);
          wh.position.set(w[0] * ftScale, 0.128 * ftScale, w[1] * ftScale);
          ftGroup.add(wh);
        });
        const warmGlow = createGlowPool(0xFFD27D, 3.6, 1.4, false);
        warmGlow.position.set(-0.2, 0.05, 1.35);
        ftGroup.add(
          warmGlow,
          P.box(0.45, 0.72, 0.32, MAT.menuBoard, [1.35, 0.36, 1.15], [0, 0.4, 0]),
          P.cyl(0.20, 0.18, 0.68, 8, MAT.steelBridge, [-1.35, 0.34, 1.05])
        );
        enableShadows(ftGroup, true, true);
        scene.add(ftGroup);
        bodyHolder.userData.dynamic = true;
        festivalBlenderSlots.foodTrucks.push({ holder: bodyHolder, color: fs.color });

        const dirX = Math.sin(fs.rot) * 3.1, dirZ = Math.cos(fs.rot) * 3.1;
        addPicnicTable(fs.x + dirX, fs.z + dirZ, fs.rot, true, fs.umbrella);
      });

      // 4 Vintage Caravans
      [
        { x: -12.5, z: -12.5, rot:  0.55, stripe: 0x2C8E8A },
        { x:  -6.5, z: -20.5, rot:  0.15, stripe: 0xD4623C },
        { x:  14.8, z: -13.5, rot: -2.45, stripe: 0xD8A236 },
        { x:  17.5, z:  -4.8, rot: -1.85, stripe: 0x4A78B8 }
      ].forEach(function (cs) {
        if (!isRoadSafe(cs.x, cs.z, 3.6)) return;
        const cy = getWorldTerrainHeight(cs.x, cs.z);
        const cvGroup = new THREE.Group();
        cvGroup.position.set(cs.x, cy, cs.z);
        cvGroup.rotation.y = cs.rot;
        cvGroup.scale.setScalar(1.38);
        const lantern = createGlowPool(0xFFC878, 3.8, 1.3, false);
        lantern.position.set(0, 0.05, 1.45);
        cvGroup.add(lantern);
        scene.add(cvGroup);
        cvGroup.userData.dynamic = true;
        festivalBlenderSlots.caravans.push({ holder: cvGroup, stripe: cs.stripe });
      });

      // Central Campground (x = 3.5, z = -17.5)
      const cgX = 3.5, cgZ = -17.5;
      if (isRoadSafe(cgX, cgZ, 7.5)) {
        const cgy = getWorldTerrainHeight(cgX, cgZ);
        const cg = new THREE.Group(); cg.position.set(cgX, cgy, cgZ);
        cg.add(
          P.cyl(1.95, 2.05, 0.72, 12, getSharedStandardMat(0xEFEAE0, 0.85, 0, false), [-4.2, 0.36, -1.8]),
          P.cone(2.05, 2.25, 12, getSharedStandardMat(0xF5F1E6, 0.84, 0, false), [-4.2, 1.84, -1.8]),
          P.box(0.75, 1.25, 0.25, R.getStdMat(0xFFCC78, 0.6, 0, false, 0xFF9C38, 0.75), [-3.3, 0.65, -0.35], [0, 0.6, 0])
        );

        [
          [ 4.2, -2.0, 0xD8682C, -0.55, 'aframe'],
          [ 4.8,  2.6, 0x2E7A72, -1.95, 'dome'],
          [-4.8,  2.4, 0xC8A234,  1.25, 'aframe'],
          [ 0.2, -5.2, 0x3E689C,  0.08, 'dome'],
          [-0.8,  4.8, 0xB8463C,  2.85, 'aframe']
        ].forEach(function (td) {
          if (!isRoadSafe(cgX + td[0], cgZ + td[1], 2.0)) return;
          const tg = new THREE.Group();
          const ty = getWorldTerrainHeight(cgX + td[0], cgZ + td[1]) - cgy;
          tg.position.set(td[0], ty, td[1]); tg.rotation.y = td[3];
          const tMat = getSharedStandardMat(td[2], 0.82, 0, true);
          if (td[4] === 'dome') {
            const dome = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), tMat);
            dome.scale.set(1.1, 0.92, 1.25);
            tg.add(dome);
          } else {
            tg.add(P.cone(1.55, 1.65, 4, tMat, [0, 0.82, 0], [0, Math.PI / 4, 0]));
          }
          // Guy ropes & pegs
          [[-1.3, -1.1], [1.3, -1.1], [-1.3, 1.1], [1.3, 1.1]].forEach(function (gp) {
            tg.add(P.cyl(0.008, 0.008, 0.75, 4, MAT.cable, [gp[0] * 0.88, 0.32, gp[1] * 0.88], [0, 0, gp[0] > 0 ? 0.55 : -0.55]));
          });
          cg.add(tg);
        });

        for (let st = 0; st < 10; st++) {
          const sa = (st / 10) * Math.PI * 2;
          const rockS = new THREE.Mesh(R.dodecaGeo(0.18, 0), MAT.rock);
          rockS.position.set(Math.cos(sa) * 0.72, 0.10, Math.sin(sa) * 0.72);
          cg.add(rockS);
        }
        // Split firewood logs & glowing ember bed inside stone ring
        for (let lg = 0; lg < 4; lg++) {
          cg.add(P.cyl(0.06, 0.07, 0.82, 6, MAT.woodDark, [0, 0.14, 0], [0.22, lg * 0.78, Math.PI / 2]));
        }
        const fire = P.cone(0.42, 0.95, 7, R.getStdMat(0xFF741C, 0.3, 0, false, 0xFF4C08, 2.2), [0, 0.48, 0]);
        const cFireLight = createGlowPool(0xFF7B24, 7.2, 2.8, true);
        cFireLight.position.set(0, 0.06, 0);
        animatedProps.centralFire = cFireLight;
        for (let tp = 0; tp < 3; tp++) {
          const ta = (tp / 3) * Math.PI * 2;
          cg.add(P.cyl(0.025, 0.035, 1.85, 6, MAT.woodDark, [Math.cos(ta) * 0.42, 0.82, Math.sin(ta) * 0.42], [0, -ta, 0.36]));
        }
        cg.add(fire, cFireLight, P.sphere(0.18, 8, 6, MAT.ironDark, [0, 0.88, 0]));

        for (let lb = 0; lb < 4; lb++) {
          const la = lb * (Math.PI / 2) + 0.4;
          cg.add(P.cyl(0.18, 0.19, 1.75, 8, MAT.woodDark, [Math.cos(la + Math.PI / 2) * 2.15, 0.22, Math.sin(la + Math.PI / 2) * 2.15], [0, la, Math.PI / 2]));
        }

        enableShadows(cg, true, true);
        scene.add(cg);

        addPicnicTable(cgX + 2.4, cgZ + 5.2, 0.25, false, 0xFFFFFF);
        addPicnicTable(cgX - 2.8, cgZ - 5.2, -0.3, false, 0xFFFFFF);
        addBuntingString(new THREE.Vector3(cgX - 4.5, cgy + 3.2, cgZ + 2.5), new THREE.Vector3(cgX + 4.8, cgy + 3.2, cgZ - 2.2), 0.75, 14);
        addBuntingString(new THREE.Vector3(cgX - 4.2, cgy + 3.0, cgZ - 2.5), new THREE.Vector3(cgX + 4.5, cgy + 3.0, cgZ + 2.5), 0.75, 14);
      }
    }

    buildGrandOpenWorldSetpieces();
    buildFestivalAndCentralCampground();

    return { isRoadSafe, festivalBlenderSlots };
  }

  MRC.Setpieces = { buildSetpieces };
})(window.MRC);
