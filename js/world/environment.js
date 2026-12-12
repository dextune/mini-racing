/**
 * Open-World Environment Builder (Refactored onto `MRC.Primitives` & `MRC.Registry`):
 * - 100% Zero-Floating Hillside Foundations via `addGroundedPlinth` on every building & shrine
 * - Detailed Riveted Steel Truss Bridge (gusset plates, bearing shoes, portal sway bracing)
 * - 3 Stepped Wet-Basalt Cliff Waterfalls (eliminating floating water sheets) + Plunge Foam Rings
 * - W-Beam Guardrails with Reflector Tabs, Retaining Walls, Utility Wire Networks & Instanced Forests
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createEnvironment(engine, MAT, track) {
    const { scene } = engine;
    const { createRNG, enableShadows } = MRC.Math;
    const { trackCurve, ROAD_W, getSectorAt, getWorldTerrainHeight, nearestRoadInfo, registerSpot, isSpotClear } = track;
    const P = MRC.Primitives;
    const R = MRC.Registry;

    function placeOnRoad(u, lateralOffset) {
      const uu = ((u % 1) + 1) % 1;
      const p = trackCurve.getPointAt(uu), tan = trackCurve.getTangentAt(uu).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      return { pos: p.clone().addScaledVector(right, lateralOffset || 0), yaw: Math.atan2(tan.x, tan.z), tan: tan, right: right };
    }

    function addSaggingWire(p1, p2, sag) {
      return P.addSaggingWire(scene, p1, p2, sag, 0.018, MAT.cable, 10);
    }

    const animatedProps = {
      waterwheel: null, boat: null, laundry: [], petals: [], mists: [],
      turbines: [], train: null, railSignalRed: null, railSignalGreen: null,
      heliRotor: null, heliTailRotor: null, heliFlight: null, windsock: null,
      combineSlot: null, combineReel: null, tractorSlot: null,
      campLight: null, animals: [], stageLights: [], centralFire: null
    };

    function buildWorldEnvironment() {
      const rng = createRNG(1200);

      // 1. Rally START/FINISH ARCH + STEEL OVERPASS SHELTER + GROUNDED SECURITY BOOTH
      const ar = placeOnRoad(0.015, 0);
      const arch = new THREE.Group(); arch.position.copy(ar.pos); arch.rotation.y = ar.yaw;
      const aW = ROAD_W + 2.4, aH = 4.0;
      [-aW * 0.5, aW * 0.5].forEach(function (ax) {
        arch.add(
          P.box(0.32, aH, 0.32, MAT.ironDark, [ax, aH * 0.5, 0]),
          P.box(0.56, 0.9, 0.56, MAT.concrete, [ax, -0.35, 0])
        );
      });
      arch.add(
        P.box(aW + 0.52, 0.86, 0.24, MAT.stageBanner, [0, aH - 0.15, 0]),
        P.box(aW + 0.62, 0.10, 0.32, MAT.steelBridge, [0, aH + 0.32, 0])
      );
      enableShadows(arch, true, true); scene.add(arch);

      const ov = placeOnRoad(0.058, 0);
      const shelter = new THREE.Group(); shelter.position.copy(ov.pos); shelter.rotation.y = ov.yaw;
      const spanW = ROAD_W + 2.5, lenD = 6.8, shH = 3.15;
      [-spanW * 0.5, spanW * 0.5].forEach(function (cx) {
        [-2.5, 0, 2.5].forEach(function (cz) {
          shelter.add(
            P.box(0.22, shH, 0.22, MAT.steelRust, [cx, shH * 0.5, cz]),
            P.box(0.42, 0.85, 0.42, MAT.concrete, [cx, -0.35, cz])
          );
        });
        shelter.add(P.box(0.24, 0.28, lenD, MAT.steelRust, [cx, shH - 0.1, 0]));
      });
      shelter.add(P.box(spanW + 0.9, 0.12, lenD + 0.5, MAT.corrugatedRoof, [0, shH + 0.08, 0], [0, 0, 0.04]));
      enableShadows(shelter, true, true); scene.add(shelter);

      const bPos = placeOnRoad(0.072, ROAD_W * 0.5 + 1.65);
      registerSpot(bPos.pos.x, bPos.pos.z, 2.2);
      const boothY = getWorldTerrainHeight(bPos.pos.x, bPos.pos.z);
      const booth = new THREE.Group(); booth.position.set(bPos.pos.x, boothY, bPos.pos.z); booth.rotation.y = bPos.yaw;
      P.addGroundedPlinth(booth, bPos.pos.x, bPos.pos.z, bPos.yaw, 1.35, 1.25, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.04);
      booth.add(
        P.box(1.25, 1.5, 1.15, MAT.plaster, [0, 0.79, 0]),
        P.box(1.44, 0.14, 1.34, MAT.concrete, [0, 1.56, 0]),
        P.box(0.55, 1.1, 0.06, MAT.ironDark, [0, 0.59, 0.56]),
        P.box(0.72, 0.46, 0.08, MAT.warmWindow, [-0.60, 0.98, 0])
      );
      enableShadows(booth, true, true); scene.add(booth);

      // 2. GROUNDED GAS STATION & AUTO GARAGE + COUNTRYSIDE BUS STOP
      const gsP = placeOnRoad(0.108, -(ROAD_W * 0.5 + 5.2));
      registerSpot(gsP.pos.x, gsP.pos.z, 5.5);
      const gsY = getWorldTerrainHeight(gsP.pos.x, gsP.pos.z);
      const gas = new THREE.Group(); gas.position.set(gsP.pos.x, gsY, gsP.pos.z); gas.rotation.y = gsP.yaw;
      P.addGroundedPlinth(gas, gsP.pos.x, gsP.pos.z, gsP.yaw, 7.2, 8.6, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.08);
      gas.add(
        P.box(5.6, 0.30, 6.2, MAT.gasRoof, [0.5, 3.05, 0]),
        P.box(5.74, 0.16, 6.34, MAT.gasAccent, [0.5, 3.20, 0]),
        P.box(2.6, 2.8, 5.4, MAT.plaster, [-2.2, 1.48, 0]),
        P.box(2.76, 0.14, 5.56, MAT.corrugatedDark, [-2.2, 2.92, 0]),
        P.box(0.08, 1.2, 2.8, MAT.warmWindow, [-0.88, 1.42, -0.6]),
        P.box(0.95, 2.6, 0.35, MAT.gasPylon, [3.2, 2.48, 3.8]),
        P.cyl(0.10, 0.12, 1.4, 8, MAT.ironDark, [3.2, 0.78, 3.8])
      );
      [[-1.6, -2.0], [2.4, -2.0], [-1.6, 2.0], [2.4, 2.0]].forEach(function (cp) {
        gas.add(P.box(0.24, 3.0, 0.24, MAT.plaster, [cp[0], 1.55, cp[1]]));
      });
      [-1.0, 1.0].forEach(function (pz) {
        gas.add(
          P.box(0.46, 1.26, 0.56, MAT.gasAccent, [0.5, 0.90, pz]),
          P.box(0.48, 0.28, 0.50, MAT.warmWindow, [0.5, 1.20, pz]),
          P.box(0.68, 0.14, 1.2, MAT.concrete, [0.5, 0.15, pz])
        );
      });
      enableShadows(gas, true, true); scene.add(gas);

      const bsP = placeOnRoad(0.175, ROAD_W * 0.5 + 2.1);
      registerSpot(bsP.pos.x, bsP.pos.z, 3.2);
      const bsY = getWorldTerrainHeight(bsP.pos.x, bsP.pos.z);
      const bus = new THREE.Group(); bus.position.set(bsP.pos.x, bsY, bsP.pos.z); bus.rotation.y = bsP.yaw;
      P.addGroundedPlinth(bus, bsP.pos.x, bsP.pos.z, bsP.yaw, 1.4, 2.6, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.04);
      bus.add(
        P.box(0.12, 1.85, 2.4, MAT.woodBarn, [0.55, 0.96, 0]),
        P.box(1.12, 1.85, 0.10, MAT.woodBarn, [0.04, 0.96, -1.18]),
        P.box(1.12, 1.85, 0.10, MAT.woodBarn, [0.04, 0.96,  1.18]),
        P.box(1.46, 0.09, 2.75, MAT.corrugatedRoof, [0, 1.96, 0], [0, 0, -0.14]),
        P.box(0.45, 0.08, 1.9, MAT.woodDark, [0.28, 0.48, 0]),
        P.cyl(0.045, 0.045, 2.1, 8, MAT.ironDark, [-0.35, 1.09, 1.45]),
        P.cyl(0.28, 0.28, 0.04, 14, MAT.busSign, [-0.35, 1.99, 1.45], [0, 0, Math.PI / 2])
      );
      enableShadows(bus, true, true); scene.add(bus);

      // 3. FESTIVAL PAPER LANTERN STRINGS ACROSS VILLAGE ROAD
      [0.035, 0.082, 0.128, 0.955].forEach(function (lu) {
        const pL = placeOnRoad(lu, -(ROAD_W * 0.5 + 1.3)).pos, pR = placeOnRoad(lu, (ROAD_W * 0.5 + 1.3)).pos;
        scene.add(
          P.cyl(0.05, 0.07, 4.2, 6, MAT.woodDark, [pL.x, pL.y + 1.8, pL.z]),
          P.cyl(0.05, 0.07, 4.2, 6, MAT.woodDark, [pR.x, pR.y + 1.8, pR.z])
        );
        pL.y += 3.7; pR.y += 3.7; addSaggingWire(pL, pR, 0.52);
        for (let k = 1; k <= 7; k++) {
          const t = k / 8, lp = new THREE.Vector3().lerpVectors(pL, pR, t);
          lp.y -= Math.sin(t * Math.PI) * 0.52 + 0.16;
          scene.add(P.sphere(0.14, 8, 8, k % 2 === 0 ? MAT.lanternRed : MAT.lanternCream, [lp.x, lp.y, lp.z], [0.88, 1.28, 0.88]));
        }
      });

      // 4. CENTRAL VALLEY POND, WOODEN DOCK & GROUNDED COMMUNITY HALL WITH CLOCK TOWER
      const pondX = 4, pondZ = 6, pondY = getWorldTerrainHeight(pondX, pondZ);
      registerSpot(pondX, pondZ, 12.0);
      const pond = P.cyl(9.5, 10.5, 0.25, 28, MAT.water, [pondX, pondY + 0.05, pondZ]);
      pond.scale.set(1.35, 1, 0.85); pond.receiveShadow = true; scene.add(pond);

      const dock = new THREE.Group(); dock.position.set(pondX - 8.2, pondY + 0.3, pondZ + 2.0); dock.rotation.y = 0.22;
      dock.add(P.box(4.8, 0.14, 1.8, MAT.woodBarn, [0, 0, 0]));
      [[-2.0, -0.75], [2.0, -0.75], [-2.0, 0.75], [2.0, 0.75]].forEach(function (p) {
        dock.add(P.cyl(0.09, 0.09, 1.5, 6, MAT.woodDark, [p[0], -0.62, p[1]]));
      });
      enableShadows(dock, true, true); scene.add(dock);

      const hx = -10, hz = -4, hy = getWorldTerrainHeight(hx, hz), hRot = 0.35;
      registerSpot(hx, hz, 7.0);
      const hall = new THREE.Group(); hall.position.set(hx, hy, hz); hall.rotation.y = hRot;
      P.addGroundedPlinth(hall, hx, hz, hRot, 9.2, 4.6, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.05);
      hall.add(P.box(9.2, 4.2, 4.6, MAT.plaster, [0, 2.15, 0]));
      P.addGableRoof(hall, 9.2, 4.6, 4.25, 0.42, 0.45, MAT.corrugatedDark, MAT.ironDark, MAT.woodDark);
      hall.add(
        P.box(1.9, 2.8, 1.9, MAT.woodBarn, [0, 5.75, 0]),
        P.cone(1.6, 1.3, 4, MAT.corrugatedDark, [0, 7.80, 0], [0, Math.PI / 4, 0]),
        P.cyl(0.55, 0.55, 0.08, 14, MAT.warmWindow, [0, 6.32, 0.96], [Math.PI / 2, 0, 0]),
        P.box(0.06, 0.34, 0.04, MAT.ironDark, [0, 6.42, 1.01]),
        P.box(0.26, 0.06, 0.04, MAT.ironDark, [0.10, 6.32, 1.01])
      );
      for (let w = -3; w <= 3; w += 2) {
        hall.add(
          P.box(1.24, 1.34, 0.10, MAT.woodDark, [w, 2.25, 2.31]),
          P.box(1.12, 1.22, 0.11, MAT.warmWindow, [w, 2.25, 2.32])
        );
      }
      enableShadows(hall, true, true); scene.add(hall);

      // 5. GROUNDED VILLAGE HOUSES & BARNS (ZERO FLOATING CORNERS ON HILLSIDES!)
      function addVillageHouse(x, z, rotY, stories, isBarn, hasLaundry) {
        if (!isSpotClear(x, z, ROAD_W * 0.5 + 3.8, 3.2)) return;
        const y = getWorldTerrainHeight(x, z);
        if (y < -0.2) return;
        registerSpot(x, z, 4.2);
        const w = isBarn ? 5.6 : (stories === 2 ? 5.0 : 4.4);
        const d = isBarn ? 3.8 : 3.2;
        const ht = isBarn ? 3.1 : (stories === 2 ? 4.6 : 2.9);

        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
        P.addGroundedPlinth(g, x, z, rotY, w, d, getWorldTerrainHeight, MAT.masonry, MAT.concrete, 0.06);
        g.add(P.box(w, ht, d, isBarn ? MAT.woodBarn : MAT.plaster, [0, ht * 0.5 + 0.06, 0]));

        [-w * 0.48, 0, w * 0.48].forEach(function (bx) {
          g.add(
            P.box(0.15, ht, 0.15, MAT.woodDark, [bx, ht * 0.5 + 0.06,  d * 0.5]),
            P.box(0.15, ht, 0.15, MAT.woodDark, [bx, ht * 0.5 + 0.06, -d * 0.5])
          );
        });

        P.addGableRoof(g, w, d, ht + 0.06, 0.42, 0.42, isBarn ? MAT.corrugatedRoof : MAT.corrugatedDark, MAT.ironDark, MAT.woodDark);
        g.add(
          P.box(w * 0.65, 0.14, 0.58, MAT.woodBarn, [-0.2, 0.14, d * 0.5 + 0.28]),
          P.box(0.38, 0.85, 0.38, MAT.masonry, [w * 0.30, ht + 0.82, -d * 0.20]) // masonry chimney
        );

        if (!isBarn) {
          g.add(
            P.box(2.06, 1.06, 0.08, MAT.woodDark, [-0.6, 1.02, d * 0.5 + 0.01]),
            P.box(1.94, 0.96, 0.09, MAT.warmWindow, [-0.6, 1.02, d * 0.5 + 0.02]),
            P.box(0.06, 1.02, 0.11, MAT.woodDark, [-0.6, 1.02, d * 0.5 + 0.03]),
            P.box(0.84, 1.82, 0.08, MAT.woodDark, [1.05, 0.98, d * 0.5 + 0.02]),
            new THREE.Mesh(R.planeGeo(1.12, 0.44, false), MAT.noren),
            P.box(0.62, 0.46, 0.28, MAT.plaster, [w * 0.5 + 0.16, 0.42, -0.4]),
            P.cyl(0.16, 0.16, 0.30, 8, MAT.ironDark, [w * 0.5 + 0.16, 0.42, -0.4], [0, 0, Math.PI / 2]),
            P.box(0.72, 1.4, 0.55, MAT.vending, [-w * 0.5 - 0.5, 0.76, d * 0.35])
          );
          g.children[g.children.length - 4].position.set(1.05, 1.52, d * 0.5 + 0.12);
          if (stories === 2) {
            g.add(
              P.box(2.6, 0.95, 0.09, MAT.warmWindow, [0, 3.32, d * 0.5 + 0.02]),
              P.box(0.06, 0.98, 0.11, MAT.woodDark, [0, 3.32, d * 0.5 + 0.03]),
              P.box(w + 0.6, 0.09, 0.72, MAT.corrugatedDark, [0, 2.28, d * 0.5 + 0.30], [0.25, 0, 0])
            );
          }
        } else {
          g.add(P.box(2.1, 2.2, 0.10, MAT.woodDark, [0, 1.16, d * 0.5 + 0.02]));
        }

        g.add(
          P.box(w + 1.5, 0.95, 0.22, MAT.masonry, [0, 0.25, d * 0.5 + 1.15]),
          P.sphere(0.46, 8, 6, MAT.hydrangea, [w * 0.45, 0.38, d * 0.5 + 0.80], [1.3, 0.72, 1.1])
        );

        if (hasLaundry) {
          g.add(
            P.cyl(0.04, 0.05, 2.2, 6, MAT.woodDark, [w * 0.5 + 2.2, 0.95, 0.4]),
            P.cyl(0.02, 0.02, 2.0, 5, MAT.ironDark, [w * 0.5 + 1.2, 1.92, 0.4], [0, 0, Math.PI / 2])
          );
          const clothCols = [0xD8D2C5, 0x58789E, 0xC86858, 0xD8B464];
          for (let c = 0; c < 4; c++) {
            const cl = new THREE.Mesh(R.planeGeo(0.32, 0.44, false), R.getStdMat(clothCols[c], 0.9, 0, true));
            cl.position.set(w * 0.5 + 0.45 + c * 0.45, 1.68, 0.4);
            cl.userData.dynamic = true;
            g.add(cl);
            animatedProps.laundry.push({ mesh: cl, phase: x + c * 1.1 });
          }
        }
        enableShadows(g, true, true); scene.add(g);
      }

      [
        [-25, 58, 0.25, 2, false, true],  [-12, 42, -2.8, 1, false, false], [-38, 36, 0.55, 2, false, true],
        [-26, 42, -0.4, 1, true,  false], [-18, 60, 0.15, 2, false, true],  [-4,  62, -0.1, 1, false, false],
        [ 4,  44, 2.95, 2, false, true],  [ 16, 66, 0.12, 1, false, false], [ 28, 65, -0.15, 1, true, false],
        [ 35, 61, -0.3, 1, false, true],  [ 56, 48, -0.8, 2, false, false], [ 48, 36, -1.2, 1, true,  false],
        [ 22, 16, 0.6,  1, false, true],  [-18,  4, 0.2,  2, false, false], [-22,-12, 0.7,  1, false, true],
        [ -2,-16, -0.3, 1, true,  false], [ 14,-14, -0.6, 2, false, false], [ 20, -2, 1.1,  1, false, true],
        [ 18, 26, 0.4,  1, false, false], [  2, 28, -0.2, 2, false, true],  [-14, 28, 0.5,  1, true,  false],
        [-28, 28, -0.4, 1, false, false], [ 32, 32, -0.8, 1, false, false], [ 12, 38, 0.15, 1, false, true],
        [ 12,-55, 0.4,  1, true,  false], [-30,-34, 0.9,  1, false, false], [ 28,-38, -0.5, 1, true,  false]
      ].forEach(function (h) { addVillageHouse(h[0], h[1], h[2], h[3], h[4], h[5]); });

      // Greenhouses (with steel hoop ribs!), Grounded Water Tower, Tractor & Scarecrows
      [[28, 44, 0.18], [33, 45, 0.18], [42, 24, -0.35]].forEach(function (ghd) {
        if (!isSpotClear(ghd[0], ghd[1], ROAD_W * 0.5 + 3.0, 2.5)) return;
        registerSpot(ghd[0], ghd[1], 3.5);
        const gy = getWorldTerrainHeight(ghd[0], ghd[1]);
        const gh = new THREE.Group(); gh.position.set(ghd[0], gy, ghd[1]); gh.rotation.y = ghd[2];
        P.addGroundedPlinth(gh, ghd[0], ghd[1], ghd[2], 3.0, 6.8, getWorldTerrainHeight, MAT.concrete, null, 0.04);
        const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 6.8, 12, 1, false, 0, Math.PI), MAT.greenhouse);
        tunnel.rotation.z = Math.PI / 2; tunnel.rotation.y = Math.PI / 2; tunnel.position.y = 0.04;
        gh.add(tunnel);
        for (let rz = -3.2; rz <= 3.2; rz += 1.6) {
          const hoop = new THREE.Mesh(R.torusGeo(1.52, 0.025, 6, 14, Math.PI), MAT.steelBridge);
          hoop.position.set(0, 0.04, rz);
          gh.add(hoop);
        }
        scene.add(gh);
      });

      const wtX = 36, wtZ = 58;
      if (isSpotClear(wtX, wtZ, ROAD_W * 0.5 + 3.0, 2.0)) {
        registerSpot(wtX, wtZ, 2.5);
        const wty = getWorldTerrainHeight(wtX, wtZ);
        const wt = new THREE.Group(); wt.position.set(wtX, wty, wtZ);
        P.addGroundedPlinth(wt, wtX, wtZ, 0, 1.8, 1.8, getWorldTerrainHeight, MAT.concrete, null, 0.05);
        [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]].forEach(function (c) {
          wt.add(P.box(0.16, 3.6, 0.16, MAT.woodDark, [c[0], 1.85, c[1]]));
        });
        wt.add(
          P.cyl(1.0, 1.05, 1.9, 14, MAT.woodBarn, [0, 4.60, 0]),
          P.cone(1.18, 0.65, 14, MAT.corrugatedRoof, [0, 5.87, 0])
        );
        enableShadows(wt, true, true); scene.add(wt);
      }

      const trX = 24, trZ = 48;
      if (isSpotClear(trX, trZ, ROAD_W * 0.5 + 3.0, 2.0)) {
        registerSpot(trX, trZ, 2.4);
        const trSlope = track.getTerrainSlopeAngles(trX, trZ, 0.75, 0.7);
        const tractor = new THREE.Group();
        tractor.position.set(trX, getWorldTerrainHeight(trX, trZ), trZ);
        tractor.rotation.order = 'YXZ';
        tractor.rotation.set(trSlope.rollX, 0.75, trSlope.pitchZ);
        tractor.scale.setScalar(1.12);
        tractor.userData.dynamic = true;
        tractor.add(P.box(1.5, 0.65, 0.85, MAT.tractorRed, [0, 0.68, 0]));
        enableShadows(tractor, true, true); scene.add(tractor);
        animatedProps.tractorSlot = tractor;
      }

      [[20, 44], [30, 40], [42, 30], [26, 36]].forEach(function (sc) {
        if (!isSpotClear(sc[0], sc[1], ROAD_W * 0.5 + 5.5, 1.5)) return;
        const sg = new THREE.Group(); sg.position.set(sc[0], getWorldTerrainHeight(sc[0], sc[1]), sc[1]); sg.rotation.y = sc[0];
        sg.add(
          P.cyl(0.04, 0.04, 1.65, 6, MAT.woodDark, [0, 0.62, 0]),
          P.cyl(0.03, 0.03, 1.05, 6, MAT.woodDark, [0, 1.05, 0], [0, 0, Math.PI / 2]),
          P.cone(0.32, 0.65, 6, MAT.noren, [0, 0.92, 0]),
          P.sphere(0.13, 8, 6, MAT.plaster, [0, 1.32, 0]),
          P.cone(0.28, 0.18, 8, MAT.hay, [0, 1.48, 0])
        );
        scene.add(sg);
      });

      // 6. SECTOR 3 RIVETED STEEL TRUSS BRIDGE (Gusset plates, bearings, floor beams, portal sway bracing!)
      const br = placeOnRoad(0.415, 0);
      const bridge = new THREE.Group(); bridge.position.set(br.pos.x, 0.75, br.pos.z); bridge.rotation.set(0, br.yaw, 0);
      const bLen = 18.5, bW = ROAD_W + 1.9, bH = 3.55;
      bridge.add(
        P.box(bW, 0.34, bLen, MAT.concrete, [0, -0.15, 0]),
        P.box(0.24, 0.42, bLen, MAT.steelBridge, [-bW * 0.47, -0.34, 0]),
        P.box(0.24, 0.42, bLen, MAT.steelBridge, [ bW * 0.47, -0.34, 0])
      );
      [-6.5, 6.5].forEach(function (pz) {
        bridge.add(
          P.box(bW * 0.88, 3.8, 1.15, MAT.concrete, [0, -2.15, pz]),
          P.box(bW * 0.96, 0.32, 1.45, MAT.masonry, [0, -0.38, pz]) // bearing cap beam
        );
      });
      [-bW * 0.5, bW * 0.5].forEach(function (bx) {
        bridge.add(
          P.box(0.24, 0.24, bLen, MAT.steelBridge, [bx, bH, 0]),
          P.box(0.10, 0.12, bLen, MAT.guardrail, [bx * 0.95, 0.88, 0])
        );
        for (let s = 0; s <= 6; s++) {
          const sz = -bLen * 0.5 + s * (bLen / 6);
          bridge.add(
            P.box(0.20, bH, 0.20, MAT.steelBridge, [bx, bH * 0.5, sz]),
            P.box(0.28, 0.42, 0.46, MAT.ironDark, [bx, bH - 0.12, sz]), // top gusset plate
            P.box(0.28, 0.38, 0.46, MAT.ironDark, [bx, 0.18, sz])       // bottom gusset plate
          );
          if (s < 6) {
            bridge.add(P.box(0.13, 4.35, 0.13, MAT.steelBridge, [bx, bH * 0.5, sz + bLen / 12], [s % 2 === 0 ? 0.72 : -0.72, 0, 0]));
          }
        }
      });
      for (let s = 0; s <= 6; s++) {
        const sz = -bLen * 0.5 + s * (bLen / 6);
        bridge.add(P.box(bW + 0.1, 0.24, 0.20, MAT.steelBridge, [0, -0.36, sz])); // under-deck floor beam
        if (s % 2 === 0) {
          bridge.add(
            P.box(bW + 0.24, 0.24, 0.24, MAT.steelBridge, [0, bH, sz]),
            P.box(1.15, 0.10, 0.10, MAT.steelBridge, [-bW * 0.5 + 0.52, bH - 0.42, sz], [0, 0, 0.68]),
            P.box(1.15, 0.10, 0.10, MAT.steelBridge, [ bW * 0.5 - 0.52, bH - 0.42, sz], [0, 0, -0.68])
          );
        }
      }
      enableShadows(bridge, true, true); scene.add(bridge);

      // Grounded Watermill (merged paddlewheel!) & Bobbing Rowboat
      const wm = new THREE.Group(); wm.position.set(55, -1.1, -24); wm.rotation.y = 0.35;
      wm.add(
        P.box(3.4, 2.2, 3.0, MAT.masonry, [-1.6, -0.8, 0]),
        P.box(3.2, 2.6, 2.8, MAT.woodBarn, [-1.6, 1.3, 0]),
        P.cone(2.6, 1.2, 4, MAT.corrugatedDark, [-1.6, 3.2, 0], [0, Math.PI / 4, 0]),
        P.box(1.6, 0.18, 0.45, MAT.woodDark, [-0.1, 2.35, 0]) // wooden water flume
      );
      const wheel = new THREE.Group(); wheel.position.set(0.25, 1.05, 0);
      const wRim = new THREE.Mesh(R.torusGeo(1.15, 0.08, 8, 18), MAT.woodDark); wRim.rotation.y = Math.PI / 2; wheel.add(wRim);
      for (let p = 0; p < 10; p++) {
        const a = (p / 10) * Math.PI * 2;
        wheel.add(P.box(0.38, 0.08, 0.42, MAT.woodBarn, [0, Math.sin(a) * 1.15, Math.cos(a) * 1.15], [-a, 0, 0]));
        if (p < 5) wheel.add(P.box(0.06, 2.3, 0.08, MAT.woodDark, [0, 0, 0], [a, 0, 0]));
      }
      wheel.userData.dynamic = true;
      MRC.Batcher.mergeGroupByMaterial(wheel);
      wm.add(wheel); enableShadows(wm, true, true); scene.add(wm);
      animatedProps.waterwheel = wheel;

      const boat = new THREE.Group(); boat.position.set(74, -1.08, -28); boat.rotation.y = 0.8;
      boat.add(
        P.box(1.85, 0.32, 0.92, MAT.woodBarn, [0, 0, 0]),
        P.cone(0.46, 0.72, 4, MAT.woodBarn, [1.22, 0, 0], [Math.PI / 4, 0, -Math.PI / 2]),
        P.box(0.24, 0.06, 0.84, MAT.woodDark, [-0.2, 0.16, 0]),
        P.box(0.24, 0.06, 0.84, MAT.woodDark, [ 0.42, 0.16, 0]),
        P.cyl(0.022, 0.028, 1.55, 6, MAT.woodDark, [0.05, 0.22,  0.56], [ 1.18, 0, 0.25]),
        P.cyl(0.022, 0.028, 1.55, 6, MAT.woodDark, [0.05, 0.22, -0.56], [-1.18, 0, 0.25])
      );
      boat.userData.dynamic = true;
      MRC.Batcher.mergeGroupByMaterial(boat);
      scene.add(boat);
      animatedProps.boat = boat;

      // 3 Stepped Wet-Basalt Cliff Waterfalls (water never pours from empty air!) + Plunge Foam Ring
      function addWaterfall(x, z, rotY, height, width) {
        if (nearestRoadInfo(x, z).dist < ROAD_W * 0.5 + width * 1.8 + 3.0) return;
        registerSpot(x, z, width * 2.0);
        const baseY = getWorldTerrainHeight(x, z);
        const wf = new THREE.Group(); wf.position.set(x, baseY - 0.35, z); wf.rotation.y = rotY;

        const cliff = new THREE.Mesh(R.dodecaGeo(width * 1.48, 1), MAT.rock);
        cliff.scale.set(1.38, height / (width * 1.38), 1.02); cliff.position.set(0, height * 0.46, -width * 0.70); wf.add(cliff);
        // Stepped wet dark basalt rock ledges directly behind & beneath the top crest!
        [0.92, 0.62, 0.30].forEach(function (frac, li) {
          wf.add(P.box(width * (1.28 - li * 0.08), height * 0.28, width * 0.72, MAT.wetBasalt, [0, height * frac - 0.35, -0.22 + li * 0.14]));
        });
        [-width * 0.78, width * 0.78].forEach(function (rx) {
          const flank = new THREE.Mesh(R.dodecaGeo(width * 0.86, 1), MAT.rock);
          flank.scale.set(0.95, height / (width * 1.28), 1.05); flank.position.set(rx, height * 0.40, -0.10); wf.add(flank);
        });

        const fallGeo = new THREE.PlaneGeometry(width, height, 6, 12);
        const fPos = fallGeo.attributes.position;
        for (let i = 0; i < fPos.count; i++) {
          const normY = (fPos.getY(i) + height * 0.5) / height;
          fPos.setZ(i, Math.sin(normY * Math.PI * 0.75) * 0.85);
        }
        fallGeo.computeVertexNormals();
        const fallMesh = new THREE.Mesh(fallGeo, MAT.waterfallMat); fallMesh.position.set(0, height * 0.52, 0.28); wf.add(fallMesh);

        wf.add(
          P.cyl(width * 1.18, width * 1.28, 0.35, 18, MAT.water, [0, 0.14, 1.45]),
          new THREE.Mesh(R.ringGeo(width * 0.45, width * 1.05, 18, true), R.getBasicMat(0xECFAFF, 0.46, true, true))
        );
        wf.children[wf.children.length - 1].position.set(0, 0.33, 1.22);

        const mistMat = R.getBasicMat(0xEAF6FA, 0.30, false, false);
        const mistGeo = R.sphereGeo(width * 0.32, 8, 6, false);
        for (let m = 0; m < 8; m++) {
          const mm = new THREE.Mesh(mistGeo, mistMat.clone());
          mm.userData.dynamic = true;
          wf.add(mm);
          animatedProps.mists.push({ mesh: mm, ox: (rng() - 0.5) * width * 0.95, oz: 0.85 + rng() * 0.85, life: m / 8, spd: 0.32 + rng() * 0.22 });
        }
        enableShadows(wf, true, true); scene.add(wf);
      }
      addWaterfall(82, -34, -1.65, 11.5, 4.6);
      addWaterfall(-78, -50, 0.78, 9.6, 3.6);
      addWaterfall(12, -76, 0.12, 9.4, 3.5);

      // 7. GROUNDED SHINTO SHRINE SANCTUARY & Rally TIMING CHECKPOINT
      const sx = -35, sz = -39, sRot = 0.25;
      registerSpot(sx, sz, 7.5);
      const sy0 = getWorldTerrainHeight(sx, sz);
      const shr = new THREE.Group(); shr.position.set(sx, sy0, sz); shr.rotation.y = sRot;
      for (let g = 0; g < 3; g++) {
        const tg = new THREE.Group(); tg.position.set(0, g * 0.45, -g * 2.5);
        [-1.0, 1.0].forEach(function (px) {
          tg.add(
            P.cyl(0.20, 0.24, 1.4, 8, MAT.masonry, [px, -0.55, 0]), // grounded stone plinth block
            P.cyl(0.12, 0.15, 3.2, 8, MAT.toriiRed, [px, 1.60, 0])
          );
        });
        tg.add(
          P.box(3.15, 0.22, 0.28, MAT.toriiRed, [0, 3.16, 0]),
          P.box(3.30, 0.10, 0.32, MAT.ironDark, [0, 3.29, 0]),
          P.box(2.35, 0.14, 0.18, MAT.toriiRed, [0, 2.68, 0])
        );
        shr.add(tg);
      }
      shr.add(P.cyl(0.06, 0.08, 2.2, 7, MAT.hay, [0, 2.75, 0.10], [0, 0, Math.PI / 2]));
      [-0.55, 0, 0.55].forEach(function (zx) { shr.add(P.box(0.12, 0.28, 0.02, MAT.plaster, [zx, 2.55, 0.14])); });
      [-1.65, 1.65].forEach(function (lx) {
        shr.add(
          P.cyl(0.18, 0.26, 1.85, 6, MAT.concrete, [lx, 0.32, 1.1]),
          P.box(0.36, 0.34, 0.36, MAT.warmWindow, [lx, 1.42, 1.1]),
          P.cone(0.42, 0.28, 6, MAT.concrete, [lx, 1.72, 1.1])
        );
      });
      shr.add(
        P.box(4.0, 2.8, 3.2, MAT.masonry, [0, 0.05, -8.2]), // grounded Honden foundation plinth
        P.box(1.1, 0.58, 0.62, MAT.woodDark, [0, 1.45, -6.5]),
        P.box(3.4, 2.4, 2.6, MAT.woodBarn, [0, 2.45, -8.2]),
        P.cone(2.85, 1.35, 4, MAT.corrugatedDark, [0, 4.30, -8.2], [0, Math.PI / 4, 0])
      );
      enableShadows(shr, true, true); scene.add(shr);

      const chkP = placeOnRoad(0.505, ROAD_W * 0.5 + 2.0);
      const chk = new THREE.Group(); chk.position.set(chkP.pos.x, getWorldTerrainHeight(chkP.pos.x, chkP.pos.z), chkP.pos.z); chk.rotation.y = chkP.yaw;
      chk.add(P.box(2.1, 0.82, 0.14, MAT.stageTimer, [0, 2.25, 0]));
      [-0.85, 0.85].forEach(function (tx) { chk.add(P.cyl(0.05, 0.06, 2.8, 6, MAT.ironDark, [tx, 0.85, 0])); });
      enableShadows(chk, true, true); scene.add(chk);

      // 8. W-BEAM GUARDRAILS WITH REFLECTOR TABS, GROUNDED RETAINING WALLS, CHEVRONS & UTILITY POLES
      const prevPoleTips = [];
      for (let i = 0; i < 180; i++) {
        const u = i / 180, uNext = ((i + 1) % 180) / 180;
        const tA = trackCurve.getTangentAt(((u + 0.012) % 1 + 1) % 1);
        const tB = trackCurve.getTangentAt(((u - 0.012) % 1 + 1) % 1);
        const curv = tB.x * tA.z - tB.z * tA.x;
        const sec = getSectorAt(u);
        const isBridge = (u > 0.385 && u < 0.45) || (u > 0.802 && u < 0.848) || (u > 0.056 && u < 0.072) || (u > 0.192 && u < 0.208) || (u > 0.118 && u < 0.132);

        if (!isBridge && !sec.gravel && (Math.abs(curv) > 0.065 || (u > 0.70 && u < 0.88))) {
          const side = curv >= 0 ? -(ROAD_W * 0.5 + 0.72) : (ROAD_W * 0.5 + 0.72);
          const p1 = placeOnRoad(u, side).pos, p2 = placeOnRoad(uNext, side).pos;
          const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
          const rail = P.box(0.08, 0.24, p1.distanceTo(p2) + 0.06, MAT.guardrail, [mid.x, mid.y + 0.52, mid.z]);
          rail.lookAt(p2.x, p2.y + 0.52, p2.z);
          const post = P.box(0.08, 1.15, 0.08, MAT.steelBridge, [p1.x, p1.y + 0.14, p1.z]);
          scene.add(rail, post);
          if (i % 2 === 0) {
            scene.add(P.box(0.05, 0.07, 0.05, MAT.amberTurn, [p1.x, p1.y + 0.66, p1.z]));
          }
        }

        if (!isBridge && u > 0.70 && u < 0.85 && i % 2 === 0) {
          const side = curv >= 0 ? (ROAD_W * 0.5 + 1.65) : -(ROAD_W * 0.5 + 1.65);
          const wp = placeOnRoad(u, side);
          const wall = P.box(0.65, 3.6, 3.85, MAT.masonry, [wp.pos.x, wp.pos.y + 0.55, wp.pos.z], [0, wp.yaw, 0]);
          wall.receiveShadow = true; wall.castShadow = true; scene.add(wall);
        }

        if (!isBridge && i % 3 === 0 && Math.abs(curv) > 0.115) {
          const side = curv > 0 ? -(ROAD_W * 0.5 + 1.35) : (ROAD_W * 0.5 + 1.35);
          const sp = placeOnRoad(u, side);
          if (isSpotClear(sp.pos.x, sp.pos.z, 0.1, 1.5)) {
            const sign = new THREE.Group(); sign.position.copy(sp.pos); sign.rotation.y = sp.yaw + (curv > 0 ? 0.35 : -0.35);
            sign.add(
              P.cyl(0.048, 0.048, 1.75, 8, MAT.ironDark, [0, 0.50, 0]),
              P.box(0.76, 0.76, 0.08, MAT.chevron, [0, 1.28, 0], [0, curv < 0 ? Math.PI : 0, 0])
            );
            scene.add(sign);
          }
        }

        if (u > 0.02 && u < 0.38 && i % 7 === 0) {
          const pp = placeOnRoad(u, ROAD_W * 0.5 + 2.0);
          if (isSpotClear(pp.pos.x, pp.pos.z, 0.1, 1.8)) {
            const py = getWorldTerrainHeight(pp.pos.x, pp.pos.z);
            const pole = new THREE.Group(); pole.position.set(pp.pos.x, py, pp.pos.z); pole.rotation.y = pp.yaw;
            pole.add(
              P.cyl(0.08, 0.13, 5.8, 8, MAT.woodDark, [0, 2.3, 0]),
              P.box(1.32, 0.09, 0.09, MAT.woodBarn, [0, 4.75, 0]),
              P.cyl(0.04, 0.04, 0.14, 6, MAT.plaster, [-0.45, 4.86, 0]),
              P.cyl(0.04, 0.04, 0.14, 6, MAT.plaster, [ 0.45, 4.86, 0])
            );
            scene.add(pole);
            const tipL = new THREE.Vector3(pp.pos.x - pp.right.x * 0.45, py + 4.88, pp.pos.z - pp.right.z * 0.45);
            const tipR = new THREE.Vector3(pp.pos.x + pp.right.x * 0.45, py + 4.88, pp.pos.z + pp.right.z * 0.45);
            if (prevPoleTips.length) {
              const prev = prevPoleTips[prevPoleTips.length - 1];
              addSaggingWire(prev.L, tipL, 0.55); addSaggingWire(prev.R, tipR, 0.55);
            }
            prevPoleTips.push({ L: tipL, R: tipR });
          }
        }
      }

      // Rally Service Tents & Grounded Spectators
      const specColors = [0xD44838, 0x3B72B4, 0xE2B238, 0x489258, 0xD8D4CC, 0x8C4B88];
      [0.03, 0.28, 0.52, 0.78, 0.90].forEach(function (su, sIdx) {
        const side = sIdx % 2 === 0 ? -(ROAD_W * 0.5 + 2.6) : (ROAD_W * 0.5 + 2.6);
        const sp = placeOnRoad(su, side);
        if (!isSpotClear(sp.pos.x, sp.pos.z, 0.1, 2.0)) return;
        const sy = getWorldTerrainHeight(sp.pos.x, sp.pos.z);
        if (sy < -0.2) return;
        registerSpot(sp.pos.x, sp.pos.z, 2.5);
        const pad = new THREE.Group(); pad.position.set(sp.pos.x, sy, sp.pos.z); pad.rotation.y = sp.yaw;
        P.addGroundedPlinth(pad, sp.pos.x, sp.pos.z, sp.yaw, 2.1, 2.1, getWorldTerrainHeight, MAT.woodDark, null, 0.04);
        pad.add(P.cone(1.45, 0.6, 4, sIdx % 2 === 0 ? MAT.tentBlue : MAT.tentRed, [0, 1.68, 0], [0, Math.PI / 4, 0]));
        [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]].forEach(function (l) {
          pad.add(P.cyl(0.035, 0.035, 1.4, 6, MAT.guardrail, [l[0], 0.74, l[1]]));
        });
        for (let k = 0; k < 5; k++) {
          P.addSpectator(pad, (k - 2) * 0.54, 0.04, sIdx % 2 === 0 ? 1.35 : -1.35, 0, specColors[(sIdx + k) % specColors.length], MAT.plaster);
        }
        enableShadows(pad, true, true); scene.add(pad);
      });

      // 9. INSTANCED FORESTS, AUTUMN MAPLES, SAKURA TUNNEL, WILDFLOWERS & BOULDERS
      const pineList = [], decList = [], sakuraList = [], mapleRedList = [], mapleGoldList = [], bushList = [], rockList = [], hayList = [], flowerYList = [];

      for (let i = 0; i < 58; i++) {
        const u = (0.85 + (i / 58) * 0.23) % 1;
        const side = (i % 2 === 0 ? 1 : -1) * (ROAD_W * 0.5 + 2.4 + rng() * 3.2);
        const pt = placeOnRoad(u, side).pos;
        if (!isSpotClear(pt.x, pt.z, ROAD_W * 0.5 + 2.1, 1.8)) continue;
        const h = getWorldTerrainHeight(pt.x, pt.z);
        if (h > -0.4) sakuraList.push({ x: pt.x, y: h, z: pt.z, s: 0.85 + rng() * 0.6 });
      }

      for (let i = 0; i < 1450; i++) {
        const x = (rng() - 0.5) * 214, z = (rng() - 0.5) * 214;
        if (!isSpotClear(x, z, ROAD_W * 0.5 + 2.5, 1.5)) continue;
        const y = getWorldTerrainHeight(x, z);
        if (y < -0.5) continue;

        if (x > -5 && z > 18 && y < 3.4) {
          const r = rng();
          if (r < 0.18) hayList.push({ x: x, y: y, z: z, r: rng() * Math.PI });
          else if (r < 0.42) decList.push({ x: x, y: y, z: z, s: 0.85 + rng() * 0.65 });
          else if (r < 0.68) flowerYList.push({ x: x, y: y, z: z, s: 0.45 + rng() * 0.5 });
          else bushList.push({ x: x, y: y, z: z, s: 0.45 + rng() * 0.55 });
        } else if (y > 2.2 || z < -10 || x < -22) {
          const r = rng();
          if (r < 0.56) pineList.push({ x: x, y: y, z: z, s: 0.9 + rng() * 1.05 });
          else if (r < 0.68) mapleRedList.push({ x: x, y: y, z: z, s: 0.8 + rng() * 0.6 });
          else if (r < 0.78) mapleGoldList.push({ x: x, y: y, z: z, s: 0.8 + rng() * 0.6 });
          else if (r < 0.90) bushList.push({ x: x, y: y, z: z, s: 0.55 + rng() * 0.65 });
          else rockList.push({ x: x, y: y, z: z, s: 0.55 + rng() * 0.85 });
        } else {
          const r = rng();
          if (r < 0.45) decList.push({ x: x, y: y, z: z, s: 0.85 + rng() * 0.7 });
          else if (r < 0.60) mapleGoldList.push({ x: x, y: y, z: z, s: 0.75 + rng() * 0.55 });
          else if (r < 0.82) bushList.push({ x: x, y: y, z: z, s: 0.5 + rng() * 0.6 });
          else flowerYList.push({ x: x, y: y, z: z, s: 0.45 + rng() * 0.45 });
        }
      }

      const blenderEnvRegistry = { pines: [], broadleaf: [], rocks: [], animals: [] };
      window.__blenderEnvRegistry = blenderEnvRegistry;

      function buildMultiTierPines(list) {
        if (!list.length) return;
        const trunkG = new THREE.CylinderGeometry(0.14, 0.26, 2.6, 6); trunkG.translate(0, 1.3, 0);
        const t1 = new THREE.ConeGeometry(1.75, 2.3, 6); t1.translate(0, 2.4, 0);
        const t2 = new THREE.ConeGeometry(1.38, 2.2, 6); t2.translate(0, 3.6, 0);
        const t3 = new THREE.ConeGeometry(0.92, 2.0, 6); t3.translate(0, 4.75, 0);
        const coneMerged = MRC.Batcher.mergeBufferGeometries([t1, t2, t3], true, true, false);
        const mTr = new THREE.InstancedMesh(trunkG, MAT.bark, list.length);
        const m1 = new THREE.InstancedMesh(coneMerged, MAT.pineDark, list.length);
        m1.castShadow = true; m1.receiveShadow = true;
        const d = new THREE.Object3D();
        for (let i = 0; i < list.length; i++) {
          const it = list[i]; d.position.set(it.x, it.y - 0.18, it.z); d.scale.set(it.s, it.s * (0.9 + (i % 5) * 0.06), it.s); d.rotation.set(0, (i * 1.9) % 6.28, 0); d.updateMatrix();
          mTr.setMatrixAt(i, d.matrix); m1.setMatrixAt(i, d.matrix);
        }
        [mTr, m1].forEach(function (m) { m.instanceMatrix.needsUpdate = true; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); });
        MRC.Batcher.trackScenery(mTr);
        MRC.Batcher.trackScenery(m1);
        blenderEnvRegistry.pines.push({ trunk: mTr, foliage: m1, extra: [], list: list });
      }

      function buildClusteredTrees(list, mat) {
        if (!list.length) return;
        const trunkG = new THREE.CylinderGeometry(0.14, 0.25, 2.3, 5); trunkG.translate(0, 1.15, 0);
        const puffG = R.dodecaGeo(1.12, 0);
        const mTr = new THREE.InstancedMesh(trunkG, MAT.bark, list.length);
        const mCr = new THREE.InstancedMesh(puffG, mat, list.length * 2);
        mCr.castShadow = true; mCr.receiveShadow = true;
        const d = new THREE.Object3D();
        const offsets = [[0, 3.1, 0, 1.1], [-0.75, 2.55, 0.45, 0.88], [0.72, 2.6, -0.4, 0.85]];
        let idx = 0;
        for (let i = 0; i < list.length; i++) {
          const it = list[i], rot = (i * 2.1) % 6.28;
          d.position.set(it.x, it.y - 0.18, it.z); d.scale.setScalar(it.s); d.rotation.set(0, rot, 0); d.updateMatrix();
          mTr.setMatrixAt(i, d.matrix);
          for (let k = 0; k < 2; k++) {
            const off = offsets[k];
            const rx = off[0] * Math.cos(rot) - off[2] * Math.sin(rot), rz = off[0] * Math.sin(rot) + off[2] * Math.cos(rot);
            d.position.set(it.x + rx * it.s, it.y + off[1] * it.s, it.z + rz * it.s);
            d.scale.set(it.s * off[3] * 1.15, it.s * off[3] * 0.78, it.s * off[3] * 1.1); d.updateMatrix();
            mCr.setMatrixAt(idx++, d.matrix);
          }
        }
        mTr.instanceMatrix.needsUpdate = true; mCr.instanceMatrix.needsUpdate = true; mTr.matrixAutoUpdate = false; mTr.updateMatrix(); mCr.matrixAutoUpdate = false; mCr.updateMatrix(); scene.add(mTr, mCr);
        MRC.Batcher.trackScenery(mTr);
        MRC.Batcher.trackScenery(mCr);
        blenderEnvRegistry.broadleaf.push({ trunk: mTr, crown: mCr, mat: mat, list: list });
      }

      buildMultiTierPines(pineList);
      buildClusteredTrees(decList, MAT.treeGreen);
      buildClusteredTrees(sakuraList, MAT.sakuraPink);
      buildClusteredTrees(mapleRedList, MAT.mapleRed);
      buildClusteredTrees(mapleGoldList, MAT.mapleGold);

      function addInstancedCluster(list, geo, mat, yOff, sy) {
        if (!list.length) return null;
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        im.castShadow = false; im.receiveShadow = true;
        const d = new THREE.Object3D();
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          d.position.set(it.x, it.y + yOff * (it.s || 1), it.z);
          d.scale.set((it.s || 1) * 1.25, (it.s || 1) * sy, (it.s || 1) * 1.15);
          d.rotation.set(0, it.r !== undefined ? it.r : i * 1.3, 0);
          d.updateMatrix(); im.setMatrixAt(i, d.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
        im.matrixAutoUpdate = false; im.updateMatrix();
        scene.add(im);
        MRC.Batcher.trackScenery(im);
        return im;
      }

      addInstancedCluster(bushList, R.dodecaGeo(0.62, 0), MAT.bushOlive, 0.22, 0.72);
      const rockInst = addInstancedCluster(rockList, R.dodecaGeo(0.65, 0), MAT.rock, 0.14, 0.72);
      if (rockInst) blenderEnvRegistry.rocks.push({ mesh: rockInst, list: rockList });
      addInstancedCluster(flowerYList, R.dodecaGeo(0.42, 0), MAT.flowerYellow, 0.12, 0.45);
      const hayGeo = new THREE.CylinderGeometry(0.55, 0.55, 1.05, 8); hayGeo.rotateZ(Math.PI / 2);
      addInstancedCluster(hayList, hayGeo, MAT.hay, 0.45, 1.0);

      const petalInst = new THREE.InstancedMesh(R.planeGeo(0.12, 0.08, false), R.getBasicMat(0xF5B8CA, 1.0, false, true), 45);
      petalInst.frustumCulled = false; petalInst.userData.dynamic = true;
      scene.add(petalInst);
      animatedProps.petalInst = petalInst;
      for (let i = 0; i < 45; i++) {
        const u = 0.86 + rng() * 0.14, pt = placeOnRoad(u, (rng() - 0.5) * 8.5).pos;
        const startY = pt.y + 0.5 + rng() * 5.2;
        animatedProps.petals.push({ idx: i, bx: pt.x, bz: pt.z, baseY: pt.y, y: startY, spd: 0.45 + rng() * 0.4, phase: rng() * 6.28 });
      }
    }

    buildWorldEnvironment();
    return { placeOnRoad, addSaggingWire, animatedProps };
  }

  MRC.Environment = { createEnvironment };
})(window.MRC);
