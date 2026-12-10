/**
 * Stages 3 & 4 — Commercial, Industrial & Agricultural Complex Builder (`MRC.Districts`):
 *   - Stage 3 (Commercial & Industrial Facilities):
 *     1. Convenience Store (`24H MART / KONBINI`): Grounded parking apron, painted parking bays & wheel stops,
 *        illuminated tri-color `24H MART` fascia, automatic glass sliding doors, visible stocked interior
 *        shelves & illuminated beverage coolers, ice chest, newspaper rack, & stainless bollards.
 *     2. Auto Repair Garage (`Rally AUTO SERVICE` Twin-Bay Rally Garage): Grounded tarmac apron, weathered concrete
 *        & peeling-paint steel workshop, half-open shutter + wide-open bay with 2-post hydraulic vehicle lift,
 *        mechanics' red tool chests, air compressor, racing slick tire racks, & oil drums.
 *     3. Warehouse & Logistics Hub (`VALLEY LOGISTICS HUB`): Grounded heavy concrete compound enclosed by barbed
 *        chain-link wire-mesh perimeter fence + security guardhouse, twin corrugated gable-roof
 *        warehouses with clerestory skylights, raised loading docks, numbered dock shutters & rubber bumpers,
 *        stacked 20ft ribbed ISO containers, Euro pallets, & yellow counterbalance forklift!
 *   - Stage 4 (Rural & Agricultural Environment):
 *     4. Twin Grain Silo Complex: Twin ribbed galvanized grain silos on conical hopper legs, overhead connecting
 *        steel catwalk truss bridge, safety-cage vertical ladders, & inclined grain-loading auger tube.
 *     5. Vinyl Greenhouse Complex: 3-bay arched galvanized pipe greenhouses with translucent poly film, rolled-up
 *        side ventilation skirts, sliding end doors, irrigation headers, & dense inner green crop rows.
 *     6. Farm Machinery & Cropland Cluster: Rotary disc plow/harrow implement, diesel irrigation water pump beside
 *        flooded reflective rice paddy plot (`MAT.water`) with earthen bunds & rice seedlings, and wrapped
 *        white/green cylindrical silage bales.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function buildDistricts(engine, MAT, track, infra, lighting) {
    const { scene } = engine;
    const { enableShadows, makeCanvas, toTexture, localToWorldXZ } = MRC.Math;
    const P = MRC.Primitives;
    const R = MRC.Registry;
    const { getWorldTerrainHeight, nearestRoadInfo, ROAD_W } = track;
    const Z = infra.MASTER_ZONES;

    const matConc = MAT.concreteWeathered || MAT.concrete;
    const matRust = MAT.rustedSteel || MAT.steelRust;
    const matGalv = MAT.galvanizedSteel || MAT.steelBridge;
    const whiteMat = R.getStdMat(0xECEAE2, 0.46, 0.05, false);
    const darkFrameMat = R.getStdMat(0x23272E, 0.48, 0.42, false);
    const yellowMat = R.getStdMat(0xE5A91A, 0.38, 0.25, false);

    function createCanvasSign(w, h, drawFn, emissiveHex, emissiveInt) {
      const c = makeCanvas(w, h);
      drawFn(c.getContext('2d'), w, h);
      const tex = toTexture(c, 1, 1, true, true);
      if (emissiveHex) {
        return new THREE.MeshStandardMaterial({
          map: tex, emissive: emissiveHex, emissiveMap: tex, emissiveIntensity: emissiveInt || 0.9, roughness: 0.32
        });
      }
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.50, metalness: 0.12 });
    }

    function computeSiteDeckY(cx, cz, rotY, w, d, lip) {
      let maxH = -Infinity;
      const hw = w * 0.5, hd = d * 0.5;
      for (let ix = -1; ix <= 1; ix++) {
        for (let iz = -1; iz <= 1; iz++) {
          const wp = localToWorldXZ(cx, cz, rotY, ix * hw, iz * hd);
          const h = getWorldTerrainHeight(wp.x, wp.z);
          if (h > maxH) maxH = h;
        }
      }
      return maxH + (lip !== undefined ? lip : 0.14);
    }

    // Verify or nudge any ground zone if needed so every perimeter corner clears ROAD_W*0.5 + 2.8m
    function createGroundedSite(zone, apronMat) {
      let cx = zone.x, cz = zone.z;
      const minClear = ROAD_W * 0.5 + 2.8 + Math.min(zone.w, zone.d) * 0.35;
      const info = nearestRoadInfo(cx, cz);
      if (info.dist < minClear && info.pt) {
        const vx = cx - info.pt.x, vz = cz - info.pt.z;
        const len = Math.hypot(vx, vz) || 1;
        const push = minClear - info.dist + 0.5;
        cx += (vx / len) * push;
        cz += (vz / len) * push;
      }
      const deckY = computeSiteDeckY(cx, cz, zone.rotY, zone.w, zone.d, 0.14);
      const g = new THREE.Group();
      g.name = zone.id;
      g.position.set(cx, deckY, cz);
      g.rotation.y = zone.rotY || 0;
      P.addGroundedPlinth(g, cx, cz, zone.rotY || 0, zone.w, zone.d, getWorldTerrainHeight, matConc, apronMat || MAT.asphaltJunction, 0.0);
      return { group: g, cx: cx, cz: cz, deckY: deckY, rotY: zone.rotY || 0 };
    }

    // =========================================================================
    // 1. Convenience Store (24H MART / KONBINI Convenience Store)
    // =========================================================================
    (function buildConvenienceStore() {
      const site = createGroundedSite(Z.COMMERCIAL_KONBINI, MAT.asphaltJunction);
      const g = site.group;

      const konbiniSignMat = createCanvasSign(512, 96, function (ctx, w, h) {
        ctx.fillStyle = '#F7F8F5'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#00A4E4'; ctx.fillRect(0, 0, w, 20);
        ctx.fillStyle = '#F37021'; ctx.fillRect(0, 20, w, 16);
        ctx.fillStyle = '#009A49'; ctx.fillRect(0, h - 18, w, 18);
        ctx.fillStyle = '#152232'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('24H  VALLEY  MART', w * 0.5, 64);
      }, 0xFFF6E5, 1.05);

      const coolerMat = R.getStdMat(0xD6F4FF, 0.25, 0.1, false, 0x7CE0FF, 1.25);
      const glassClear = R.getStdMat(0x9CC8DC, 0.12, 0.25, false);
      glassClear.transparent = true;
      glassClear.opacity = 0.36;

      // Building shell positioned toward rear (-Z) of parking apron; parking bays in front (+Z)
      const bz = -1.55, bw = 9.2, bd = 5.4, bh = 3.55;
      g.add(
        // Side & rear walls + flat parapet roof (open front facade for visible interior!)
        P.box(bw, bh, 0.24, MAT.plaster, [0, bh * 0.5, bz - bd * 0.5]),
        P.box(0.24, bh, bd, MAT.plaster, [-bw * 0.5, bh * 0.5, bz]),
        P.box(0.24, bh, bd, MAT.plaster, [ bw * 0.5, bh * 0.5, bz]),
        P.box(bw + 0.4, 0.26, bd + 0.85, whiteMat, [0, bh + 0.13, bz + 0.25]),
        // Illuminated tri-color 24H MART fascia wrap
        P.box(bw + 0.52, 0.82, 0.14, konbiniSignMat, [0, bh + 0.22, bz + bd * 0.5 + 0.68]),
        P.box(0.14, 0.82, bd + 0.9, konbiniSignMat, [-bw * 0.5 - 0.22, bh + 0.22, bz + 0.22]),
        P.box(0.14, 0.82, bd + 0.9, konbiniSignMat, [ bw * 0.5 + 0.22, bh + 0.22, bz + 0.22]),
        // Rooftop HVAC condenser unit
        P.box(1.35, 0.78, 0.95, matGalv, [2.6, bh + 0.65, bz - 0.8]),
        // Interior tiled floor, glowing ceiling panels, beverage coolers & stocked gondola shelves!
        P.box(bw - 0.3, 0.05, bd - 0.3, R.getStdMat(0xDDDAD0, 0.35, 0.05, false), [0, 0.06, bz]),
        P.box(bw - 1.2, 0.06, bd - 1.4, R.getStdMat(0xFFF9EA, 0.3, 0, false, 0xFFE8B8, 1.35), [0, bh - 0.05, bz]),
        P.box(4.8, 2.35, 0.55, coolerMat, [-1.6, 1.22, bz - bd * 0.5 + 0.45]),
        P.box(1.6, 1.05, 0.72, R.getStdMat(0x3A4654, 0.55, 0.2, false), [3.0, 0.56, bz - 0.4])
      );

      // Stocked interior retail gondola aisles visible through storefront glass
      [-2.2, 0.4].forEach(function (sx, idx) {
        g.add(
          P.box(0.56, 1.48, 2.5, whiteMat, [sx, 0.78, bz + 0.1]),
          P.box(0.62, 0.14, 2.4, R.getStdMat(idx === 0 ? 0xE04F38 : 0x3488C8, 0.5, 0, false), [sx, 1.18, bz + 0.1]),
          P.box(0.62, 0.14, 2.4, R.getStdMat(0xE8B428, 0.5, 0, false), [sx, 0.68, bz + 0.1])
        );
      });

      // Panoramic storefront mullion frames, automatic sliding glass doors & outdoor ice chest / bollards
      const fz = bz + bd * 0.5;
      g.add(
        P.box(bw, 0.38, 0.16, darkFrameMat, [0, 0.19, fz]),
        P.box(3.1, 2.55, 0.06, glassClear, [-2.75, 1.65, fz]),
        P.box(3.1, 2.55, 0.06, glassClear, [ 2.75, 1.65, fz]),
        P.box(1.9, 2.65, 0.08, glassClear, [0, 1.55, fz - 0.12]),
        P.box(2.1, 0.18, 0.22, darkFrameMat, [0, 2.92, fz]),
        // Outdoor ice-freezer chest & newspaper rack (microProp)
        P.box(1.25, 0.92, 0.68, whiteMat, [-3.3, 0.48, fz + 0.48]),
        P.box(0.58, 1.08, 0.42, R.getStdMat(0x245C9C, 0.5, 0.2, false), [3.6, 0.56, fz + 0.42])
      );

      // 4 Painted white parking bay lines, wheel stops & stainless bollards on front apron (+Z)
      for (let p = 0; p < 5; p++) {
        const px = -4.6 + p * 2.3;
        g.add(P.box(0.11, 0.012, 3.2, whiteMat, [px, 0.05, 2.75]));
        if (p < 4) {
          g.add(
            P.box(1.45, 0.11, 0.18, matConc, [px + 1.15, 0.10, 1.48]),
            P.cyl(0.055, 0.055, 0.78, 8, MAT.chrome, [px + 1.15, 0.42, fz + 0.65])
          );
        }
      }

      if (lighting) {
        const wp = localToWorldXZ(site.cx, site.cz, site.rotY, 0, fz + 0.9);
        lighting.registerPointGlow({
          x: wp.x, y: site.deckY + 3.4, z: wp.z, groundY: site.deckY,
          colorHex: 0xFFF2D6, radius: 7.4, coneHeight: 3.3, alwaysOn: false, intensity: 1.1
        });
      }

      enableShadows(g, true, true);
      scene.add(g);
    })();

    // =========================================================================
    // 2. Auto Repair Garage (Rally AUTO SERVICE Twin-Bay Rally Tuning Garage with 2-Post Lift)
    // =========================================================================
    (function buildAutoServiceGarage() {
      const site = createGroundedSite(Z.AUTO_SERVICE_GARAGE, MAT.asphaltJunction);
      const g = site.group;

      const garageSignMat = createCanvasSign(512, 96, function (ctx, w, h) {
        ctx.fillStyle = '#181D24'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#E54424'; ctx.fillRect(0, 0, 16, h); ctx.fillRect(w - 16, 0, 16, h);
        ctx.fillStyle = '#F6B922'; ctx.fillRect(16, h - 12, w - 32, 12);
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('Rally  AUTO  SERVICE', w * 0.5, 58);
      }, 0xFFE0A6, 0.85);

      const gw = 10.4, gd = 6.2, gh = 4.35, gz = -1.2;
      const fz = gz + gd * 0.5;
      const liftBlue = MAT.peelingPaintBlue || R.getStdMat(0x225894, 0.45, 0.4, false);
      const toolRed = R.getStdMat(0xC82C22, 0.38, 0.35, false);

      g.add(
        // Masonry/weathered concrete side & rear walls + peeling-paint steel upper fascia + roof
        P.box(gw, gh, 0.28, matConc, [0, gh * 0.5, gz - gd * 0.5]),
        P.box(0.28, gh, gd, matConc, [-gw * 0.5, gh * 0.5, gz]),
        P.box(0.28, gh, gd, matConc, [ gw * 0.5, gh * 0.5, gz]),
        // Front twin-bay piers (left, center, right) & upper lintel header
        P.box(1.1, gh, 0.32, matConc, [-gw * 0.5 + 0.55, gh * 0.5, fz]),
        P.box(0.85, gh, 0.32, matConc, [0, gh * 0.5, fz]),
        P.box(1.1, gh, 0.32, matConc, [ gw * 0.5 - 0.55, gh * 0.5, fz]),
        P.box(gw + 0.2, 1.05, 0.36, MAT.peelingPaintBlue || MAT.corrugatedDark, [0, gh - 0.52, fz]),
        P.box(gw + 0.5, 0.24, gd + 0.8, MAT.corrugatedRoof, [0, gh + 0.12, gz + 0.15]),
        P.box(7.8, 0.86, 0.12, garageSignMat, [0, gh + 0.62, fz + 0.18]),
        // Bay 1 (Left, x = -2.45): Roll-up corrugated shutter half-open at top
        P.box(3.75, 1.35, 0.08, MAT.corrugatedRoof, [-2.48, gh - 1.68, fz - 0.06]),
        // Interior epoxy workshop floor
        P.box(gw - 0.5, 0.05, gd - 0.5, R.getStdMat(0x49525A, 0.42, 0.08, false), [0, 0.05, gz])
      );

      // Bay 2 (Right, x = +2.48, WIDE OPEN!): 2-Post Hydraulic Vehicle Lift + Arms!
      [-1.28, 1.28].forEach(function (lx) {
        g.add(
          P.box(0.28, 3.25, 0.28, liftBlue, [2.48 + lx, 1.65, gz + 0.15]),
          P.box(0.52, 0.08, 0.52, matRust, [2.48 + lx, 0.08, gz + 0.15]),
          // Twin articulated yellow swing lift arms
          P.box(0.82, 0.09, 0.12, yellowMat, [2.48 + lx * 0.62, 0.72, gz - 0.45], [0, lx > 0 ? 0.35 : -0.35, 0]),
          P.box(0.82, 0.09, 0.12, yellowMat, [2.48 + lx * 0.62, 0.72, gz + 0.75], [0, lx > 0 ? -0.35 : 0.35, 0])
        );
      });
      // Overhead hydraulic cross-beam
      g.add(P.box(2.84, 0.16, 0.20, liftBlue, [2.48, 3.28, gz + 0.15]));

      // Mechanics' red rolling tool chests, air compressor cylinder, tire rack & oil drums
      g.add(
        P.box(1.25, 1.02, 0.56, toolRed, [0.85, 0.54, gz - gd * 0.5 + 0.55]),
        P.box(1.55, 0.88, 0.62, darkFrameMat, [-2.6, 0.48, gz - gd * 0.5 + 0.58]),
        P.cyl(0.24, 0.24, 1.18, 10, MAT.peelingPaintRed, [-4.3, 0.36, gz + 0.4], [0, 0, Math.PI / 2]),
        P.cyl(0.29, 0.29, 0.88, 10, MAT.peelingPaintOchre, [4.4, 0.48, fz + 0.75]),
        P.cyl(0.29, 0.29, 0.88, 10, liftBlue, [3.75, 0.48, fz + 0.85])
      );
      // Stacked racing slick tires in rack
      for (let t = 0; t < 4; t++) {
        g.add(P.cyl(0.32, 0.32, 0.24, 10, MAT.tire, [-4.35, 0.38 + (t % 2) * 0.68, gz - 1.3 + Math.floor(t / 2) * 0.72], [0, 0, Math.PI / 2]));
      }

      if (lighting) {
        const wp = localToWorldXZ(site.cx, site.cz, site.rotY, 2.48, gz + 0.6);
        lighting.registerPointGlow({
          x: wp.x, y: site.deckY + 3.7, z: wp.z, groundY: site.deckY,
          colorHex: 0xFFE8BE, radius: 7.2, coneHeight: 3.6, alwaysOn: false, intensity: 1.05
        });
      }

      enableShadows(g, true, true);
      scene.add(g);
    })();

    // =========================================================================
    // 3. Warehouse & Logistics Hub (Twin Warehouses + 20ft ISO Container Yard + Forklift + Chain-Link Fence)
    // =========================================================================
    (function buildWarehouseLogisticsComplex() {
      const site = createGroundedSite(Z.LOGISTICS_COMPLEX, matConc);
      const g = site.group;
      const cw = Z.LOGISTICS_COMPLEX.w, cd = Z.LOGISTICS_COMPLEX.d;

      // Twin Corrugated-Steel Gable-Roof Warehouses on North & East sides of compound
      function addWarehouse(lx, lz, rotY, labelPrefix) {
        const wg = new THREE.Group();
        wg.position.set(lx, 0, lz);
        wg.rotation.y = rotY;
        const ww = 12.6, wd = 7.2, wh = 4.6, dockH = 0.85;

        wg.add(
          // Raised concrete loading dock apron & main corrugated body
          P.box(ww + 0.4, dockH, wd + 1.8, matConc, [0, dockH * 0.5, 0.7]),
          P.box(ww, wh, wd, MAT.corrugatedRoof, [0, dockH + wh * 0.5, 0]),
          // Translucent clerestory daylighting window bands along upper walls
          P.box(ww + 0.06, 0.52, wd - 0.8, MAT.greenhouse, [0, dockH + wh - 0.65, 0]),
          // Steel loading-dock rain canopy overhang
          P.box(ww - 0.6, 0.14, 1.85, MAT.corrugatedDark, [0, dockH + 3.45, wd * 0.5 + 0.88])
        );
        P.addGableRoof(wg, ww, wd, dockH + wh, 0.24, 0.45, MAT.corrugatedDark, matGalv, matRust);

        // Rooftop ventilation turbines
        [-3.2, 0, 3.2].forEach(function (vx) {
          wg.add(P.cyl(0.26, 0.22, 0.46, 8, matGalv, [vx, dockH + wh + 1.15, 0]));
        });

        // 3 Numbered Roll-Up Loading Dock Doors + Black Rubber Dock Bumpers
        [-3.6, 0, 3.6].forEach(function (dx, dIdx) {
          const doorMat = createCanvasSign(128, 64, function (ctx, w, h) {
            ctx.fillStyle = '#22384E'; ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#FFD248'; ctx.font = 'bold 32px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(labelPrefix + (dIdx + 1), w * 0.5, 44);
          });
          wg.add(
            P.box(2.35, 2.55, 0.10, MAT.peelingPaintBlue, [dx, dockH + 1.30, wd * 0.5 + 0.04]),
            P.box(1.15, 0.44, 0.08, doorMat, [dx, dockH + 2.92, wd * 0.5 + 0.06]),
            P.box(0.22, 0.42, 0.18, MAT.tire, [dx - 1.05, dockH - 0.25, wd * 0.5 + 1.62]),
            P.box(0.22, 0.42, 0.18, MAT.tire, [dx + 1.05, dockH - 0.25, wd * 0.5 + 1.62])
          );
        });
        g.add(wg);
      }

      addWarehouse(-4.8, -5.8, 0, 'A');
      addWarehouse( 7.6,  2.2, -Math.PI * 0.5, 'B');

      // Stacked 20ft Ribbed ISO Shipping Containers (cobalt blue, rust-oxide red, ochre with peeling paint!)
      function addISOContainer(x, y, z, rotY, bodyMat) {
        const cg = new THREE.Group();
        cg.position.set(x, y, z);
        cg.rotation.y = rotY;
        const cl = 6.06, cw2 = 2.44, ch = 2.59;
        cg.add(P.box(cl, ch, cw2, bodyMat, [0, ch * 0.5, 0]));
        // 8 Corner twist-lock steel castings & vertical end-door locking bars
        [-cl * 0.5, cl * 0.5].forEach(function (ex) {
          [-cw2 * 0.5, cw2 * 0.5].forEach(function (ez) {
            cg.add(
              P.box(0.18, 0.18, 0.18, matRust, [ex, 0.09, ez]),
              P.box(0.18, 0.18, 0.18, matRust, [ex, ch - 0.09, ez])
            );
          });
        });
        [-0.75, -0.25, 0.25, 0.75].forEach(function (bz) {
          cg.add(P.cyl(0.022, 0.022, ch - 0.18, 6, matGalv, [cl * 0.5 + 0.03, ch * 0.5, bz]));
        });
        g.add(cg);
      }

      addISOContainer(-6.5, 0.04, 4.6, 0.04, MAT.peelingPaintBlue);
      addISOContainer(-6.5, 0.04, 7.3, 0.02, MAT.peelingPaintRed);
      addISOContainer(-6.5, 2.63, 4.6, -0.02, MAT.peelingPaintOchre);
      addISOContainer( 0.8, 0.04, 7.6, 0.18, MAT.peelingPaintTeal);

      // Wooden Euro Pallets + Shrink-Wrapped Freight Crates (microProp)
      const palletGroup = new THREE.Group();
      palletGroup.userData.microProp = true;
      [[-0.8, 1.4], [0.8, 1.4], [2.4, 1.6]].forEach(function (pp, idx) {
        palletGroup.add(
          P.box(1.2, 0.14, 0.8, MAT.woodBarn, [pp[0], 0.10, pp[1]]),
          P.box(1.08, 0.86, 0.72, idx === 1 ? whiteMat : R.getStdMat(0xB9935A, 0.85, 0, false), [pp[0], 0.60, pp[1]])
        );
      });
      g.add(palletGroup);

      // Compact Yellow Counterbalance Yard Forklift (chassis, counterweight, ROPS cage, dual mast & forks)
      const fl = new THREE.Group();
      fl.position.set(1.6, 0.04, 3.8);
      fl.rotation.y = 0.65;
      fl.userData.microProp = true;
      fl.add(
        P.box(1.95, 0.78, 1.08, yellowMat, [0, 0.56, 0]),
        P.box(0.55, 0.86, 1.06, darkFrameMat, [-0.82, 0.62, 0]),
        // ROPS overhead guard posts & roof
        P.box(1.15, 0.06, 1.02, darkFrameMat, [-0.1, 1.92, 0]),
        P.cyl(0.03, 0.03, 1.05, 6, darkFrameMat, [-0.62, 1.40, -0.46]),
        P.cyl(0.03, 0.03, 1.05, 6, darkFrameMat, [-0.62, 1.40,  0.46]),
        P.cyl(0.03, 0.03, 1.05, 6, darkFrameMat, [ 0.42, 1.40, -0.46]),
        P.cyl(0.03, 0.03, 1.05, 6, darkFrameMat, [ 0.42, 1.40,  0.46]),
        // Vertical twin hydraulic mast & forks
        P.box(0.10, 2.35, 0.10, darkFrameMat, [1.04, 1.24, -0.34]),
        P.box(0.10, 2.35, 0.10, darkFrameMat, [1.04, 1.24,  0.34]),
        P.box(0.95, 0.05, 0.12, matRust, [1.52, 0.12, -0.26]),
        P.box(0.95, 0.05, 0.12, matRust, [1.52, 0.12,  0.26])
      );
      [[-0.65, -0.52], [-0.65, 0.52], [0.68, -0.52], [0.68, 0.52]].forEach(function (w) {
        fl.add(P.cyl(0.24, 0.24, 0.18, 10, MAT.tire, [w[0], 0.24, w[1]], [Math.PI / 2, 0, 0]));
      });
      g.add(fl);

      // Security Guardhouse & Striped Boom Barrier at West Entrance Gate (-X)
      const gx = -cw * 0.5 + 1.4, gz2 = 0.2;
      g.add(
        P.box(2.1, 2.45, 1.9, whiteMat, [gx, 1.24, gz2 - 3.6]),
        P.box(2.35, 0.16, 2.15, MAT.peelingPaintBlue, [gx, 2.52, gz2 - 3.6]),
        P.box(2.14, 0.88, 1.94, MAT.warmWindow, [gx, 1.52, gz2 - 3.6]),
        P.box(0.32, 1.05, 0.32, yellowMat, [gx, 0.54, gz2 - 2.1]),
        P.box(0.08, 0.10, 4.2, MAT.rallyTape, [gx, 1.08, gz2 + 0.1], [-0.32, 0, 0])
      );

      // Barbed Galvanized Chain-Link Perimeter Fence around compound pad with West gate opening!
      const hw = cw * 0.5 - 0.3, hd = cd * 0.5 - 0.3;
      const runA = [
        { x: -hw, y: 0.04, z: -2.2 },
        { x: -hw, y: 0.04, z: -hd },
        { x:  0,  y: 0.04, z: -hd },
        { x:  hw, y: 0.04, z: -hd },
        { x:  hw, y: 0.04, z:  0 },
        { x:  hw, y: 0.04, z:  hd },
        { x:  0,  y: 0.04, z:  hd },
        { x: -hw, y: 0.04, z:  hd },
        { x: -hw, y: 0.04, z:  3.6 }
      ];
      infra.addChainLinkFenceRun(g, runA, 2.25, true, MAT, function () { return 0.04; });

      if (lighting) {
        const wp = localToWorldXZ(site.cx, site.cz, site.rotY, -2.0, 0.5);
        lighting.registerPointGlow({
          x: wp.x, y: site.deckY + 5.6, z: wp.z, groundY: site.deckY,
          colorHex: 0xFFE6B5, radius: 10.5, coneHeight: 5.5, alwaysOn: false, intensity: 1.0
        });
      }

      enableShadows(g, true, true);
      scene.add(g);
    })();

    // =========================================================================
    // 4. Twin Grain Silos (Twin Galvanized Grain Silos + Catwalk Truss + Auger)
    // =========================================================================
    (function buildTwinSiloComplex() {
      const site = createGroundedSite(Z.TWIN_SILO_COMPLEX, matConc);
      const g = site.group;
      const cylH = 5.4, rSilo = 2.05, legH = 1.85;

      [-2.85, 2.85].forEach(function (sx) {
        g.add(
          // Ribbed galvanized silo drum, conical hopper bottom & conical roof cap
          P.cyl(rSilo, rSilo, cylH, 16, MAT.corrugatedRoof, [sx, legH + cylH * 0.5, 0]),
          P.cone(rSilo, 1.35, 16, MAT.peelingPaintOchre, [sx, legH - 0.66, 0], [Math.PI, 0, 0]),
          P.cone(rSilo + 0.14, 1.25, 16, matGalv, [sx, legH + cylH + 0.62, 0]),
          // Vertical safety-cage access ladder
          P.box(0.42, cylH + 1.1, 0.06, matRust, [sx, legH + cylH * 0.5, rSilo + 0.16])
        );
        // 6 Structural steel support legs around hopper perimeter
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          g.add(P.box(0.18, legH + 0.3, 0.18, matRust, [sx + Math.cos(a) * (rSilo - 0.16), (legH + 0.3) * 0.5, Math.sin(a) * (rSilo - 0.16)]));
        }
        // Safety hoops along ladder
        for (let h = 0; h < 5; h++) {
          g.add(P.cyl(0.34, 0.34, 0.08, 10, matGalv, [sx, legH + 0.9 + h * 1.1, rSilo + 0.34], [0, 0, 0], true));
        }
      });

      // Overhead Connecting Steel Catwalk Truss Bridge between Silo Roofs + Inclined Grain Auger Tube!
      const catY = legH + cylH + 0.45;
      g.add(
        P.box(5.7, 0.12, 0.92, matGalv, [0, catY, 0]),
        P.box(5.7, 0.92, 0.05, MAT.chainLinkMesh, [0, catY + 0.48,  0.45]),
        P.box(5.7, 0.92, 0.05, MAT.chainLinkMesh, [0, catY + 0.48, -0.45]),
        // Inclined grain-loading screw auger pipe from ground intake hopper up to left silo peak
        P.cyl(0.13, 0.13, 8.6, 10, matRust, [-4.3, 3.85, 1.2], [0.22, 0, -0.34]),
        P.box(1.15, 0.65, 1.15, MAT.peelingPaintRed, [-5.6, 0.34, 2.05])
      );

      enableShadows(g, true, true);
      scene.add(g);
    })();

    // =========================================================================
    // 5. Vinyl Greenhouses (3-Bay Arched Ribbed Vinyl Greenhouses + Inner Crop Rows)
    // =========================================================================
    (function buildVinylGreenhouseComplex() {
      const site = createGroundedSite(Z.GREENHOUSE_COMPLEX, R.getStdMat(0x5E4D3B, 0.95, 0, false));
      const g = site.group;
      const bayW = 3.9, bayL = 8.6, bayR = bayW * 0.5;
      const cropMat = MAT.treeGreen || R.getStdMat(0x467832, 0.88, 0, false);
      const soilMat = R.getStdMat(0x473828, 0.96, 0, false);

      // Reusable half-cylinder poly roof shell
      const shellGeo = new THREE.CylinderGeometry(bayR, bayR, bayL, 14, 1, true, 0, Math.PI);
      shellGeo.rotateZ(-Math.PI * 0.5);
      shellGeo.rotateY(Math.PI * 0.5);

      [-4.2, 0, 4.2].forEach(function (bx) {
        const bg = new THREE.Group();
        bg.position.set(bx, 0.04, 0);

        const polyShell = new THREE.Mesh(shellGeo.clone(), MAT.greenhouse);
        polyShell.position.y = 0.55;
        bg.add(polyShell);

        // Rolled-up white ventilation vinyl skirts along both sidewalls + lower wall
        [-bayR, bayR].forEach(function (sx) {
          bg.add(
            P.cyl(0.09, 0.09, bayL, 8, whiteMat, [sx, 0.56, 0], [Math.PI / 2, 0, 0]),
            P.box(0.04, 0.52, bayL, MAT.greenhouse, [sx, 0.26, 0])
          );
        });

        // 7 Galvanized arched pipe ribs + overhead central irrigation pipe
        for (let r = 0; r < 7; r++) {
          const rz = -bayL * 0.5 + (r / 6) * bayL;
          const arch = new THREE.Mesh(R.torusGeo(bayR + 0.02, 0.028, 6, 14, Math.PI), matGalv);
          arch.position.set(0, 0.55, rz);
          bg.add(arch);
        }
        bg.add(P.cyl(0.028, 0.028, bayL - 0.3, 6, matGalv, [0, bayR + 0.32, 0], [Math.PI / 2, 0, 0]));

        // Gable end-frames & sliding aluminum/wood doors
        [-bayL * 0.5, bayL * 0.5].forEach(function (ez) {
          bg.add(
            P.box(0.95, 1.78, 0.07, darkFrameMat, [0, 0.90, ez]),
            P.box(0.82, 1.65, 0.05, MAT.greenhouse, [0, 0.90, ez])
          );
        });

        // 3 Raised dark-soil furrows & lush green vegetable crop rows visible inside!
        [-1.1, 0, 1.1].forEach(function (cx2) {
          bg.add(P.box(0.68, 0.14, bayL - 0.8, soilMat, [cx2, 0.07, 0]));
          for (let p = 0; p < 8; p++) {
            bg.add(P.sphere(0.28, 7, 5, cropMat, [cx2, 0.28, -3.2 + p * 0.92], [1.1, 0.78, 1.1]));
          }
        });

        g.add(bg);
      });

      shellGeo.dispose();
      enableShadows(g, true, true);
      scene.add(g);
    })();

    // =========================================================================
    // 6. Farm Machinery & Cropland (Reflective Rice Paddy + Rotary Harrow + Pump + Silage Bales)
    // =========================================================================
    (function buildFarmlandMachineryCluster() {
      const site = createGroundedSite(Z.FARMLAND_MACHINERY, R.getStdMat(0x63533E, 0.95, 0, false));
      const g = site.group;
      const bundMat = R.getStdMat(0x586636, 0.94, 0, false);
      const seedlingMat = R.getStdMat(0x6BA839, 0.82, 0, false);

      // Flooded Reflective Rice Paddy Plot (`MAT.water`) framed by raised earthen bunds
      const pw = 8.4, pd = 6.6, px = -2.2, pz = 0.6;
      const waterPlane = new THREE.Mesh(R.planeGeo(pw - 0.4, pd - 0.4, true), MAT.water);
      waterPlane.position.set(px, 0.11, pz);
      g.add(
        waterPlane,
        P.box(pw, 0.24, 0.38, bundMat, [px, 0.12, pz - pd * 0.5]),
        P.box(pw, 0.24, 0.38, bundMat, [px, 0.12, pz + pd * 0.5]),
        P.box(0.38, 0.24, pd, bundMat, [px - pw * 0.5, 0.12, pz]),
        P.box(0.38, 0.24, pd, bundMat, [px + pw * 0.5, 0.12, pz])
      );

      // Planted young green rice seedling rows emerging through reflective paddy water
      for (let row = -3; row <= 3; row++) {
        for (let col = -4; col <= 4; col++) {
          g.add(P.cone(0.11, 0.34, 5, seedlingMat, [px + col * 0.82, 0.24, pz + row * 0.82]));
        }
      }

      // Diesel Irrigation Water Pump on bund edge + curved suction pipe dipping into paddy
      g.add(
        P.box(0.86, 0.64, 0.58, MAT.peelingPaintBlue, [2.5, 0.36, 1.4]),
        P.cyl(0.18, 0.18, 0.48, 10, matRust, [2.5, 0.48, 0.95], [Math.PI / 2, 0, 0]),
        P.cyl(0.065, 0.065, 1.45, 8, MAT.cable, [1.85, 0.32, 1.1], [0, 0, 1.18])
      );

      // Red/Rust Rotary Disc Plow & Harrow Implement Frame (microProp)
      const plow = new THREE.Group();
      plow.position.set(4.2, 0.06, -2.2);
      plow.rotation.y = 0.42;
      plow.userData.microProp = true;
      plow.add(
        P.box(2.75, 0.16, 0.95, MAT.peelingPaintRed, [0, 0.42, 0]),
        P.box(0.14, 0.72, 0.95, MAT.peelingPaintRed, [0, 0.76, -0.35]),
        P.cyl(0.06, 0.06, 2.68, 8, matRust, [0, 0.28, 0.25], [0, 0, Math.PI / 2])
      );
      for (let d = -4; d <= 4; d++) {
        plow.add(P.cyl(0.24, 0.24, 0.04, 12, matGalv, [d * 0.28, 0.28, 0.25], [0, 0, Math.PI / 2]));
      }
      g.add(plow);

      // Wrapped White & Pale-Green Cylindrical Silage Bales
      const baleWhite = R.getStdMat(0xECECE6, 0.45, 0.04, false);
      const baleGreen = R.getStdMat(0xA4C8A0, 0.45, 0.04, false);
      [[4.5, 1.8, baleWhite], [5.8, 1.9, baleGreen], [5.1, 3.1, baleWhite], [5.15, 2.35, baleGreen, 0.98]].forEach(function (b) {
        g.add(P.cyl(0.56, 0.56, 1.12, 12, b[2], [b[0], (b[3] || 0) + 0.58, b[1]], [0, b[0], 0]));
      });

      enableShadows(g, true, true);
      scene.add(g);
    })();
  }

  MRC.Districts = { buildDistricts };
})(window.MRC);
