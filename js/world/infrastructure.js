/**
 * Stages 1 & 2 — Master Layout / Zoning Scale-Lock & Civil Infrastructure (`MRC.Infrastructure`):
 *   - Stage 1: Deterministic `MASTER_ZONES` spatial registry (`-118..+118m`), `registerMasterZones(track)`
 *     obstacle reservation, and `assertZoneClearance(track)` spatial invariant verifier.
 *   - Stage 2:
 *     1. Chain-Link Fence (`addChainLinkFenceRun`): Reusable terrain-conforming sloped diamond chain-link
 *        & rockfall catch-fence builder (`MAT.chainLinkMesh` alphaTest 0.45 + barbed-wire V-arms).
 *     2. Intersections (`buildIntersections`): 2 flush paved asphalt T-junction branch streets (`u = 0.064`
 *        `S1 VILLAGE` & `u = 0.200` `S2 COMMERCIAL`) meeting the outer track edge seamlessly at
 *        `roadY + 0.118m` with white stop lines, 5-bar zebra crosswalks, corner curbs, & Rally chicanes.
 *     3. Mountain Tunnel (`buildMountainTunnel`): 13-rib `S5 SUMMIT` (`u = 0.806..0.844`) reinforced concrete
 *        portal & avalanche gallery tunnel (`clear inner width = 7.20m`, `clear height = 4.40m`),
 *        portal headwalls, splayed wingwalls, hillside rock/earth overburden cap, & 12 always-on
 *        interior warm sodium ceiling luminaires registered in `PointGlowManager`.
 *     4. Pedestrian Overpass (`buildPedestrianOverpass`): Steel Warren-truss pedestrian footbridge (`u = 0.125`)
 *        with `8.75m` clear road span, `roadY + 4.55m` deck height, grounded concrete plinths,
 *        dual switchback steel staircases, and enclosed chain-link wire-mesh safety cage.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const MASTER_ZONES = Object.freeze({
    AUTO_SERVICE_GARAGE:       { id: 'AUTO_SERVICE_GARAGE',       type: 'ground',   x: -33.0, z: 61.5, w: 13.0, d: 10.0, r: 8.5, rotY: -0.18 },
    INTERSECTION_SERVICE_PARK: { id: 'INTERSECTION_SERVICE_PARK', type: 'junction', u: 0.064, side: 1, streetW: 5.4, streetL: 13.5 },
    PEDESTRIAN_OVERPASS:       { id: 'PEDESTRIAN_OVERPASS',       type: 'overhead', u: 0.125, clearW: 8.75, clearH: 4.55 },
    COMMERCIAL_KONBINI:        { id: 'COMMERCIAL_KONBINI',        type: 'ground',   x:  15.5, z: 65.5, w: 14.0, d:  9.4, r: 8.8, rotY:  0.00 },
    INTERSECTION_COMMERCIAL:   { id: 'INTERSECTION_COMMERCIAL',   type: 'junction', u: 0.200, side: 1, streetW: 5.6, streetL: 14.0 },
    GREENHOUSE_COMPLEX:        { id: 'GREENHOUSE_COMPLEX',        type: 'ground',   x:  51.5, z: 64.0, w: 15.0, d: 10.5, r: 9.2, rotY:  0.06 },
    TWIN_SILO_COMPLEX:         { id: 'TWIN_SILO_COMPLEX',         type: 'ground',   x:  68.5, z: 58.0, w: 12.0, d:  9.5, r: 8.0, rotY: -0.22 },
    FARMLAND_MACHINERY:        { id: 'FARMLAND_MACHINERY',        type: 'ground',   x:  80.0, z: 46.5, w: 15.0, d: 12.0, r: 9.6, rotY: -0.35 },
    LOGISTICS_COMPLEX:         { id: 'LOGISTICS_COMPLEX',         type: 'ground',   x:  88.0, z: 22.0, w: 26.0, d: 22.0, r: 16.5, rotY: 0.00 },
    MOUNTAIN_TUNNEL:           { id: 'MOUNTAIN_TUNNEL',           type: 'overhead', uStart: 0.806, uEnd: 0.844, clearW: 7.20, clearH: 4.40 }
  });

  function placeAtSpline(trackCurve, u, latOffset) {
    const uw = ((u % 1) + 1) % 1;
    const p = trackCurve.getPointAt(uw);
    const tan = trackCurve.getTangentAt(uw).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    return {
      center: p,
      pos: p.clone().addScaledVector(right, latOffset || 0),
      tan: tan,
      right: right,
      yaw: Math.atan2(tan.x, tan.z)
    };
  }

  /**
   * Reserves all Stage 1-4 spatial footprints in `track.registerSpot` BEFORE trees/poles spawn
   */
  function registerMasterZones(track) {
    const { trackCurve, registerSpot, ROAD_W } = track;
    Object.keys(MASTER_ZONES).forEach(function (k) {
      const z = MASTER_ZONES[k];
      if (z.type === 'ground') {
        registerSpot(z.x, z.z, z.r);
      } else if (z.type === 'junction') {
        const p0 = placeAtSpline(trackCurve, z.u, z.side * (ROAD_W * 0.5 + 3.5)).pos;
        const p1 = placeAtSpline(trackCurve, z.u, z.side * (ROAD_W * 0.5 + 10.5)).pos;
        registerSpot(p0.x, p0.z, 5.2);
        registerSpot(p1.x, p1.z, 5.8);
      } else if (z.id === 'PEDESTRIAN_OVERPASS') {
        [-1, 1].forEach(function (s) {
          const ps = placeAtSpline(trackCurve, z.u, s * (ROAD_W * 0.5 + 3.6)).pos;
          registerSpot(ps.x, ps.z, 4.8);
        });
      } else if (z.id === 'MOUNTAIN_TUNNEL') {
        for (let i = 0; i <= 6; i++) {
          const u = z.uStart + (z.uEnd - z.uStart) * (i / 6);
          const pt = trackCurve.getPointAt(u);
          registerSpot(pt.x, pt.z, 7.2);
        }
      }
    });
  }

  function assertZoneClearance(track) {
    const { nearestRoadInfo, ROAD_W } = track;
    const minReq = ROAD_W * 0.5 + 0.65;
    const violations = [];
    Object.keys(MASTER_ZONES).forEach(function (k) {
      const z = MASTER_ZONES[k];
      if (z.type === 'ground') {
        const info = nearestRoadInfo(z.x, z.z);
        if (info.dist < minReq + Math.min(z.w, z.d) * 0.45) {
          violations.push(k + ': center dist ' + info.dist.toFixed(2) + 'm');
        }
        if (Math.abs(z.z - 76.0) < 4.5 + z.d * 0.5) {
          violations.push(k + ': railway clearance');
        }
      } else if (z.type === 'overhead') {
        if (z.clearW < ROAD_W + 2.6 || z.clearH < 4.2) {
          violations.push(k + ': overhead span too small');
        }
      }
    });
    return { passed: violations.length === 0, violations: violations };
  }

  /**
   * Reusable Sloped Chain-Link & Rockfall Wire-Mesh Fence Builder
   * points: array of [x, z] or { x, y, z } world coordinates. If y is omitted, queries getHeightFn(x, z).
   */
  function addChainLinkFenceRun(parent, points, height, hasBarbedTop, MAT, getHeightFn) {
    if (!points || points.length < 2) return null;
    const P = MRC.Primitives;
    const R = MRC.Registry;
    const matPost = MAT.galvanizedSteel || MAT.steelBridge;
    const matMesh = MAT.chainLinkMesh;
    const wireMat = R.getStdMat(0x7C848D, 0.42, 0.72, false);
    const fenceGroup = new THREE.Group();
    fenceGroup.name = 'ChainLinkFenceRun';

    const resolved = points.map(function (pt) {
      const px = Array.isArray(pt) ? pt[0] : pt.x;
      const pz = Array.isArray(pt) ? pt[1] : pt.z;
      const py = (!Array.isArray(pt) && pt.y !== undefined) ? pt.y : getHeightFn(px, pz);
      return { x: px, y: py, z: pz };
    });

    for (let i = 0; i < resolved.length; i++) {
      const p = resolved[i];
      // Galvanized post embedded 0.35m below ground
      const post = P.cyl(0.042, 0.046, height + 0.38, 7, matPost, [p.x, p.y + (height - 0.38) * 0.5, p.z]);
      post.castShadow = true;
      fenceGroup.add(post);

      if (hasBarbedTop) {
        // Outward 45-deg security extension arm
        const nextP = resolved[Math.min(i + 1, resolved.length - 1)];
        const prevP = resolved[Math.max(i - 1, 0)];
        const yaw = Math.atan2(nextP.x - prevP.x, nextP.z - prevP.z);
        const arm = P.cyl(0.022, 0.024, 0.38, 6, matPost, [p.x, p.y + height + 0.12, p.z], [0, yaw, 0.58]);
        fenceGroup.add(arm);
      }

      if (i === 0) continue;
      const a = resolved[i - 1], b = p;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      const hLen = Math.hypot(dx, dz);
      if (hLen < 0.15) continue;
      const fullLen = Math.hypot(hLen, dy);
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(dy, hLen);
      const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5, mz = (a.z + b.z) * 0.5;

      // Top & bottom galvanized tension rails
      [0.06, height - 0.04].forEach(function (rh) {
        const rail = P.box(0.045, 0.045, fullLen + 0.04, matPost, [mx, my + rh, mz], [pitch, yaw, 0, 'YXZ']);
        fenceGroup.add(rail);
      });

      if (hasBarbedTop) {
        [height + 0.12, height + 0.24].forEach(function (bh) {
          fenceGroup.add(P.box(0.018, 0.018, fullLen + 0.04, wireMat, [mx, my + bh, mz], [pitch, yaw, 0, 'YXZ']));
        });
      }

      // Sloped quad BufferGeometry for diamond chain-link mesh panel (conforms cleanly to hillside terrain!)
      const panelGeo = new THREE.BufferGeometry();
      const yPad = 0.05;
      const posArr = new Float32Array([
        a.x, a.y + yPad,          a.z,
        b.x, b.y + yPad,          b.z,
        b.x, b.y + height - 0.04, b.z,
        a.x, a.y + height - 0.04, a.z
      ]);
      const nx = -dz / hLen, nz = dx / hLen;
      const nrmArr = new Float32Array([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz]);
      const uScale = Math.max(1, hLen / 2.2), vScale = Math.max(1, height / 1.8);
      const uvArr = new Float32Array([0, 0, uScale, 0, uScale, vScale, 0, vScale]);
      panelGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      panelGeo.setAttribute('normal', new THREE.BufferAttribute(nrmArr, 3));
      panelGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      panelGeo.setIndex([0, 1, 2, 0, 2, 3]);
      panelGeo.computeBoundingSphere();

      const panelMesh = new THREE.Mesh(panelGeo, matMesh);
      panelMesh.castShadow = true;
      panelMesh.receiveShadow = true;
      fenceGroup.add(panelMesh);
    }

    parent.add(fenceGroup);
    return fenceGroup;
  }

  function buildCivilInfrastructure(engine, MAT, track, lighting) {
    const { scene } = engine;
    const { enableShadows, makeCanvas, toTexture } = MRC.Math;
    const P = MRC.Primitives;
    const R = MRC.Registry;
    const { trackCurve, ROAD_W, getWorldTerrainHeight } = track;
    const halfW = ROAD_W * 0.5;

    const signalAnchors = [];

    // =========================================================================
    // 1. Intersections (2 Flush Paved T-Junction Intersections + Crosswalks + Rally Chicanes)
    // =========================================================================
    const whiteLineMat = R.getStdMat(0xEAE7DE, 0.52, 0.04, false);
    const curbMat = MAT.concreteWeathered || MAT.concrete;
    const barrierRed = R.getStdMat(0xCC2E22, 0.48, 0.08, false);
    const barrierWhite = R.getStdMat(0xECEAE2, 0.48, 0.08, false);

    [MASTER_ZONES.INTERSECTION_SERVICE_PARK, MASTER_ZONES.INTERSECTION_COMMERCIAL].forEach(function (jCfg, idx) {
      const anchor = placeAtSpline(trackCurve, jCfg.u, 0);
      const side = jCfg.side; // +1 = outer right side of road
      const roadTopY = anchor.center.y + 0.118;
      // Branch axis points outward perpendicular to track tangent
      const bx = anchor.right.x * side, bz = anchor.right.z * side;
      const branchYaw = Math.atan2(bx, bz);

      const jGroup = new THREE.Group();
      jGroup.name = 'Intersection_' + idx;
      // Place group origin at outer edge of main rally road (dist = halfW)
      jGroup.position.set(
        anchor.center.x + bx * halfW,
        roadTopY,
        anchor.center.z + bz * halfW
      );
      jGroup.rotation.y = branchYaw;

      const sw = jCfg.streetW;
      const sl = jCfg.streetL;

      // Grounded sub-roadbed plinth under side-street apron so it never floats on hillside slopes
      P.addGroundedPlinth(
        jGroup,
        jGroup.position.x + bx * (sl * 0.5 + 0.6),
        jGroup.position.z + bz * (sl * 0.5 + 0.6),
        branchYaw,
        sw + 1.4,
        sl,
        getWorldTerrainHeight,
        curbMat,
        null,
        -0.05
      );
      // Shift plinth center forward along +Z of jGroup
      const plinthChild = jGroup.children[jGroup.children.length - 1];
      if (plinthChild) plinthChild.position.z = sl * 0.5 + 0.5;

      // Flush side-street asphalt deck (starts at z = 0.04 outside racing lane so zero ridge crosses track!)
      const apron = P.box(sw, 0.06, sl, MAT.asphaltJunction || MAT.tarmac, [0, -0.03, sl * 0.5 + 0.04]);
      apron.receiveShadow = true;
      jGroup.add(apron);

      // Flared corner fillet triangles/curbs set back at z >= 0.85m (dist >= halfW + 0.85 = 3.025m > 2.825m!)
      [-1, 1].forEach(function (lr) {
        jGroup.add(
          P.box(1.5, 0.055, 2.2, MAT.asphaltJunction || MAT.tarmac, [lr * (sw * 0.5 + 0.65), -0.032, 1.15], [0, lr * 0.36, 0]),
          P.box(0.24, 0.16, sl - 0.9, curbMat, [lr * (sw * 0.5 + 0.14), 0.05, sl * 0.5 + 0.55]),
          P.box(1.65, 0.15, 0.24, curbMat, [lr * (sw * 0.5 + 0.88), 0.045, 0.86], [0, lr * 0.28, 0])
        );
      });

      // Crisp 5-bar zebra pedestrian crosswalk across side street (z = 1.65m) + white stop line (z = 3.45m)
      for (let b = -2; b <= 2; b++) {
        jGroup.add(P.box(0.46, 0.014, 1.45, whiteLineMat, [b * 0.96, 0.008, 1.75]));
      }
      jGroup.add(
        P.box(sw * 0.46, 0.014, 0.28, whiteLineMat, [-sw * 0.24, 0.008, 3.45]),
        P.box(0.14, 0.012, sl - 4.0, R.getStdMat(0xE0962A, 0.55, 0.04, false), [0, 0.007, 3.8 + (sl - 4.0) * 0.5])
      );

      // Red/White Rally water-filled stage closure chicane barriers 5.3m back along side street
      for (let c = -2; c <= 2; c++) {
        const bMat = (c + 2) % 2 === 0 ? barrierRed : barrierWhite;
        jGroup.add(
          P.box(1.02, 0.68, 0.42, bMat, [c * 1.06, 0.34, 5.35]),
          P.box(0.92, 0.14, 0.50, bMat, [c * 1.06, 0.07, 5.35])
        );
      }

      enableShadows(jGroup, true, true);
      scene.add(jGroup);

      // Export cantilevered traffic signal mount spot on corner curb (strictly >= ROAD_W*0.5 + 1.35m from track!)
      const sigLat = side * (halfW + 1.55);
      const sigSplineU = jCfg.u - 0.0075;
      const sigSpot = placeAtSpline(trackCurve, sigSplineU, sigLat);
      signalAnchors.push({
        x: sigSpot.pos.x,
        y: anchor.center.y,
        z: sigSpot.pos.z,
        yaw: anchor.yaw,
        side: side,
        phaseOffset: idx * 5.0
      });
    });

    // =========================================================================
    // 2. Mountain Tunnel (13-Rib S5 SUMMIT Concrete Portal & Avalanche Gallery Tunnel)
    // =========================================================================
    (function buildMountainTunnel() {
      const tz = MASTER_ZONES.MOUNTAIN_TUNNEL;
      const ribCount = 13;
      const innerW = tz.clearW;   // 7.20m clear width (ROAD_W 4.35 + 2.85m)
      const innerH = tz.clearH;   // 4.40m clear headroom
      const wallT = 0.66;
      const roofT = 0.72;
      const matConc = MAT.concreteWeathered || MAT.concrete;
      const sodiumMat = R.getStdMat(0xFFE09E, 0.25, 0.05, false, 0xFFA834, 2.4);

      const portalSignMat = (function () {
        const c = makeCanvas(256, 64), ctx = c.getContext('2d');
        ctx.fillStyle = '#143828'; ctx.fillRect(0, 0, 256, 64);
        ctx.strokeStyle = '#F2F5F0'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 248, 56);
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 21px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('SUMMIT TUNNEL  210m', 128, 28);
        ctx.fillStyle = '#FFD24C'; ctx.font = 'bold 15px sans-serif';
        ctx.fillText('MAX HEADROOM  4.4m', 128, 50);
        return new THREE.MeshStandardMaterial({ map: toTexture(c, 1, 1, true, true), roughness: 0.45 });
      })();

      const tGroup = new THREE.Group();
      tGroup.name = 'SummitMountainTunnel';

      for (let i = 0; i < ribCount; i++) {
        const frac = i / (ribCount - 1);
        const u = tz.uStart + (tz.uEnd - tz.uStart) * frac;
        const sp = placeAtSpline(trackCurve, u, 0);
        const nextU = tz.uStart + (tz.uEnd - tz.uStart) * Math.min(1, (i + 1) / (ribCount - 1));
        const prevU = tz.uStart + (tz.uEnd - tz.uStart) * Math.max(0, (i - 1) / (ribCount - 1));
        const segLen = Math.max(1.55, trackCurve.getPointAt(nextU).distanceTo(trackCurve.getPointAt(prevU)) * 0.56);

        const rib = new THREE.Group();
        rib.position.set(sp.center.x, sp.center.y + 0.10, sp.center.z);
        rib.rotation.y = sp.yaw;

        // Upslope (-right or +right depending on hillside) & downslope reinforced concrete walls
        // Mountain rises toward NW; inner side has solid wall, outer cliff side has avalanche gallery columns + beam!
        const leftGround = getWorldTerrainHeight(sp.center.x - sp.right.x * (innerW * 0.5 + 0.5), sp.center.z - sp.right.z * (innerW * 0.5 + 0.5));
        const rightGround = getWorldTerrainHeight(sp.center.x + sp.right.x * (innerW * 0.5 + 0.5), sp.center.z + sp.right.z * (innerW * 0.5 + 0.5));
        const leftDrop = Math.max(1.4, (sp.center.y + 0.10) - leftGround + 0.95);
        const rightDrop = Math.max(1.4, (sp.center.y + 0.10) - rightGround + 0.95);

        // Full left retaining tunnel wall + deep footing
        rib.add(
          P.box(wallT, innerH + leftDrop, segLen + 0.16, matConc, [-(innerW * 0.5 + wallT * 0.5), (innerH - leftDrop) * 0.5, 0]),
          // Continuous concrete safety jersey curb along inner tunnel bases (strictly at +-3.32m > 2.825m!)
          P.box(0.32, 0.48, segLen + 0.16, matConc, [-(innerW * 0.5 - 0.16), 0.24, 0]),
          P.box(0.32, 0.48, segLen + 0.16, matConc, [ (innerW * 0.5 - 0.16), 0.24, 0]),
          // Orange/amber reflective tunnel wall delineation strip
          P.box(0.04, 0.10, segLen * 0.72, MAT.amberTurn, [-(innerW * 0.5 - 0.02), 1.05, 0])
        );

        // Outer wall: solid portal walls near ends (i<=2 or i>=ribCount-3), open avalanche-gallery columns in middle!
        const isPortalEnd = (i === 0 || i === ribCount - 1);
        const isSolidSide = (i <= 2 || i >= ribCount - 3);
        if (isSolidSide) {
          rib.add(P.box(wallT, innerH + rightDrop, segLen + 0.16, matConc, [innerW * 0.5 + wallT * 0.5, (innerH - rightDrop) * 0.5, 0]));
        } else {
          rib.add(
            P.box(wallT, rightDrop + 0.85, segLen + 0.16, matConc, [innerW * 0.5 + wallT * 0.5, (0.85 - rightDrop) * 0.5, 0]),
            P.box(wallT * 0.92, innerH - 0.85, segLen * 0.52, matConc, [innerW * 0.5 + wallT * 0.5, 0.85 + (innerH - 0.85) * 0.5, 0])
          );
        }

        // Heavy arched/haunched reinforced concrete roof slab + chamfered corner haunches
        const totalW = innerW + wallT * 2 + 0.36;
        rib.add(
          P.box(totalW, roofT, segLen + 0.18, matConc, [0, innerH + roofT * 0.5, 0]),
          P.box(1.15, 0.55, segLen + 0.14, matConc, [-(innerW * 0.5 - 0.25), innerH - 0.16, 0], [0, 0,  0.48]),
          P.box(1.15, 0.55, segLen + 0.14, matConc, [ (innerW * 0.5 - 0.25), innerH - 0.16, 0], [0, 0, -0.48])
        );

        // Rock & alpine earth overburden cap atop tunnel roof
        if (i >= 1 && i <= ribCount - 2) {
          rib.add(
            P.box(totalW - 0.4, 1.35, segLen + 0.12, MAT.rock, [-0.35, innerH + roofT + 0.62, 0]),
            P.dodecaGeo ? new THREE.Mesh(R.dodecaGeo(1.35, 1), MAT.rock) : P.box(1.8, 1.2, 1.8, MAT.rock)
          );
          const capRock = rib.children[rib.children.length - 1];
          capRock.position.set(-1.2 + (i % 3) * 0.9, innerH + roofT + 1.35, 0);
          capRock.scale.set(1.5, 0.78, 1.15);
        }

        // Portal headwalls, splayed wingwalls, hazard chevrons & tunnel nameplate at entry & exit
        if (isPortalEnd) {
          const dirZ = (i === 0) ? -1 : 1;
          rib.add(
            P.box(totalW + 1.6, 1.45, 0.75, matConc, [0, innerH + roofT + 0.55, dirZ * 0.32]),
            P.box(totalW + 1.85, 0.22, 0.92, MAT.masonry, [0, innerH + roofT + 1.34, dirZ * 0.32]),
            P.box(3.4, 0.86, 0.10, portalSignMat, [0, innerH + 0.62, dirZ * (segLen * 0.5 + 0.14)], [0, dirZ < 0 ? Math.PI : 0, 0])
          );
          [-1, 1].forEach(function (s) {
            rib.add(
              P.box(0.55, 3.6, 2.8, MAT.masonry, [s * (innerW * 0.5 + 1.45), 1.4, dirZ * 1.55], [0, s * dirZ * 0.42, 0]),
              P.box(0.42, 1.65, 0.08, MAT.rallyTape, [s * (innerW * 0.5 + 0.34), 1.15, dirZ * (segLen * 0.5 + 0.12)])
            );
          });
        }

        // Interior warm high-pressure sodium ceiling strip fixtures (alwaysOn = true even in DAYLIGHT!)
        if (i >= 1 && i <= ribCount - 2) {
          rib.add(
            P.box(0.28, 0.10, 1.05, MAT.ironDark, [0, innerH - 0.05, 0]),
            P.box(0.18, 0.05, 0.92, sodiumMat, [0, innerH - 0.10, 0])
          );
          if (lighting && i % 2 === 1) {
            lighting.registerPointGlow({
              x: sp.center.x,
              y: sp.center.y + innerH - 0.05,
              z: sp.center.z,
              groundY: sp.center.y,
              colorHex: 0xFFB448,
              radius: 5.8,
              coneHeight: innerH - 0.15,
              alwaysOn: true,
              intensity: 1.15
            });
          }
        }

        tGroup.add(rib);
      }

      enableShadows(tGroup, true, true);
      scene.add(tGroup);

      // Rockfall protective galvanized chain-link catch-fences flanking S5 tunnel approaches
      const approachPtsA = [], approachPtsB = [];
      for (let k = 0; k <= 5; k++) {
        const pA = placeAtSpline(trackCurve, tz.uStart - 0.004 - k * 0.0055, -(halfW + 1.85)).pos;
        approachPtsA.push([pA.x, pA.z]);
        const pB = placeAtSpline(trackCurve, tz.uEnd + 0.004 + k * 0.0055, -(halfW + 1.85)).pos;
        approachPtsB.push([pB.x, pB.z]);
      }
      addChainLinkFenceRun(scene, approachPtsA, 2.35, false, MAT, getWorldTerrainHeight);
      addChainLinkFenceRun(scene, approachPtsB, 2.35, false, MAT, getWorldTerrainHeight);
    })();

    // =========================================================================
    // 3. Pedestrian Overpass (Steel Warren-Truss Pedestrian Overpass + Switchback Stairs + Chain-Link Cage)
    // =========================================================================
    (function buildPedestrianOverpass() {
      const oz = MASTER_ZONES.PEDESTRIAN_OVERPASS;
      const anchor = placeAtSpline(trackCurve, oz.u, 0);
      const roadY = anchor.center.y + 0.12;
      const spanW = oz.clearW;     // 8.75m clear span across road (pier centers at +-4.65m > 2.825m!)
      const deckH = oz.clearH;     // 4.55m above road surface (> 4.2m headroom!)
      const walkW = 2.15;
      const pierX = spanW * 0.5 + 0.32; // +-4.695m from road centerline

      const matSteel = MAT.peelingPaintTeal || MAT.steelBridge;
      const matRust = MAT.rustedSteel || MAT.steelRust;
      const matConc = MAT.concreteWeathered || MAT.concrete;
      const matGalv = MAT.galvanizedSteel || MAT.steelBridge;

      const ovGroup = new THREE.Group();
      ovGroup.name = 'PedestrianOverpass';
      ovGroup.position.set(anchor.center.x, roadY, anchor.center.z);
      ovGroup.rotation.y = anchor.yaw;

      // Piers, grounded concrete footings, & dual switchback steel staircases on Left (-X) and Right (+X)
      [-1, 1].forEach(function (side) {
        const px = side * pierX;
        const pierWorldX = anchor.center.x + anchor.right.x * px;
        const pierWorldZ = anchor.center.z + anchor.right.z * px;
        const groundY = getWorldTerrainHeight(pierWorldX, pierWorldZ);
        const dropBelowRoad = Math.max(0.95, roadY - groundY + 0.95);

        // Grounded concrete pier plinth & twin H-beam steel columns
        ovGroup.add(
          P.box(1.55, dropBelowRoad + 0.45, walkW + 0.65, matConc, [px, 0.45 - (dropBelowRoad + 0.45) * 0.5, 0]),
          P.box(0.32, deckH - 0.35, 0.32, matSteel, [px, 0.35 + (deckH - 0.35) * 0.5, -walkW * 0.42]),
          P.box(0.32, deckH - 0.35, 0.32, matSteel, [px, 0.35 + (deckH - 0.35) * 0.5,  walkW * 0.42]),
          P.box(0.28, 0.34, walkW + 0.3, matSteel, [px, deckH - 0.18, 0]),
          P.cyl(0.06, 0.06, 2.2, 6, matRust, [px, deckH * 0.55, 0], [0.72, 0, 0])
        );

        // Switchback steel staircase outside the pier (strictly away from track at |x| >= pierX + 1.15m!)
        const stairX1 = px + side * 1.15;
        const stairX2 = px + side * 2.35;
        const stairWorldX = anchor.center.x + anchor.right.x * stairX2;
        const stairWorldZ = anchor.center.z + anchor.right.z * stairX2;
        const sGround = getWorldTerrainHeight(stairWorldX, stairWorldZ);
        const sBaseLocalY = sGround - roadY;
        const midY = (sBaseLocalY + deckH) * 0.5;
        const runZ = 3.4;

        // Grounded stair landing pad plinth
        ovGroup.add(
          P.box(2.7, 1.35, 2.0, matConc, [px + side * 1.75, sBaseLocalY - 0.62, -runZ * 0.5 - 0.6]),
          // Intermediate half-landing platform & support posts
          P.box(2.55, 0.14, 1.45, matSteel, [px + side * 1.75, midY, runZ * 0.5 + 0.65]),
          P.cyl(0.09, 0.10, Math.max(1.2, midY - sBaseLocalY + 0.9), 7, matSteel, [stairX1, midY - (midY - sBaseLocalY + 0.9) * 0.5, runZ * 0.5 + 1.1]),
          P.cyl(0.09, 0.10, Math.max(1.2, midY - sBaseLocalY + 0.9), 7, matSteel, [stairX2, midY - (midY - sBaseLocalY + 0.9) * 0.5, runZ * 0.5 + 1.1]),
          // Upper pier landing extension
          P.box(1.55, 0.16, walkW, matSteel, [stairX1, deckH, 0])
        );

        // Lower flight (ground -> mid-landing along +Z) & upper return flight (mid-landing -> deck along -Z)
        const stepsPerFlight = 8;
        for (let st = 0; st < stepsPerFlight; st++) {
          const t0 = (st + 0.5) / stepsPerFlight;
          // Flight 1 (outer lane stairX2)
          ovGroup.add(P.box(0.96, 0.06, 0.36, matGalv, [
            stairX2,
            sBaseLocalY + (midY - sBaseLocalY) * t0,
            -runZ * 0.5 + runZ * t0
          ]));
          // Flight 2 (inner lane stairX1)
          ovGroup.add(P.box(0.96, 0.06, 0.36, matGalv, [
            stairX1,
            midY + (deckH - midY) * t0,
            runZ * 0.5 - runZ * t0
          ]));
        }

        // Sloped stringer beams & handrails on both flights
        const f1Len = Math.hypot(runZ, midY - sBaseLocalY);
        const f1Pitch = -Math.atan2(midY - sBaseLocalY, runZ);
        const f2Len = Math.hypot(runZ, deckH - midY);
        const f2Pitch = Math.atan2(deckH - midY, runZ);

        ovGroup.add(
          P.box(0.08, 0.18, f1Len + 0.3, matSteel, [stairX2 + side * 0.48, (sBaseLocalY + midY) * 0.5, 0], [f1Pitch, 0, 0]),
          P.box(0.05, 0.05, f1Len + 0.3, matGalv,  [stairX2 + side * 0.48, (sBaseLocalY + midY) * 0.5 + 0.95, 0], [f1Pitch, 0, 0]),
          P.box(0.08, 0.18, f2Len + 0.3, matSteel, [stairX1 - side * 0.48, (midY + deckH) * 0.5, 0], [f2Pitch, 0, 0]),
          P.box(0.05, 0.05, f2Len + 0.3, matGalv,  [stairX1 - side * 0.48, (midY + deckH) * 0.5 + 0.95, 0], [f2Pitch, 0, 0])
        );
      });

      // Main Overhead Bridge Span Deck, Warren Truss Girders & Enclosed Chain-Link Safety Cage
      const bridgeLen = pierX * 2 + 0.9;
      const cageH = 2.15;
      ovGroup.add(
        // Structural I-beam bottom chords & anti-slip concrete/steel deck
        P.box(bridgeLen, 0.24, walkW + 0.28, matSteel, [0, deckH - 0.10, 0]),
        P.box(bridgeLen - 0.2, 0.06, walkW - 0.12, matConc, [0, deckH + 0.04, 0]),
        // Overhead cage roof frame & translucent rain canopy strip
        P.box(bridgeLen, 0.10, walkW + 0.24, matGalv, [0, deckH + cageH, 0]),
        // Rally banner plate mounted cleanly on front & rear bridge fascia above 4.55m clearance
        P.box(5.6, 0.68, 0.08, MAT.stageBanner, [0, deckH - 0.02,  walkW * 0.5 + 0.19]),
        P.box(5.6, 0.68, 0.08, MAT.stageBanner, [0, deckH - 0.02, -(walkW * 0.5 + 0.19)], [0, Math.PI, 0])
      );

      // Side Warren truss diagonals + vertical mullions + diamond chain-link wire-mesh safety panels!
      const bays = 6;
      const bayW = bridgeLen / bays;
      [-1, 1].forEach(function (zs) {
        const zSide = zs * (walkW * 0.5 + 0.08);
        ovGroup.add(
          P.box(bridgeLen, 0.10, 0.08, matSteel, [0, deckH + 1.08, zSide]),
          // Full-span alpha-tested diamond chain-link wire-mesh safety wall (`MAT.chainLinkMesh`)
          P.box(bridgeLen - 0.16, cageH - 0.14, 0.02, MAT.chainLinkMesh, [0, deckH + cageH * 0.5, zSide])
        );
        for (let b = 0; b <= bays; b++) {
          const bx = -bridgeLen * 0.5 + b * bayW;
          ovGroup.add(P.box(0.09, cageH, 0.09, matGalv, [bx, deckH + cageH * 0.5, zSide]));
          if (b < bays) {
            const diagAngle = (b % 2 === 0 ? 1 : -1) * Math.atan2(bayW, 1.05);
            const diagLen = Math.hypot(bayW, 1.05);
            ovGroup.add(P.box(0.07, diagLen, 0.07, matSteel, [bx + bayW * 0.5, deckH + 0.54, zSide], [0, 0, diagAngle]));
          }
        }
      });

      // Warm under-deck pedestrian walkway light registered in PointGlowManager
      if (lighting) {
        lighting.registerPointGlow({
          x: anchor.center.x,
          y: roadY + deckH + cageH - 0.15,
          z: anchor.center.z,
          groundY: roadY,
          colorHex: 0xFFE6B0,
          radius: 6.2,
          coneHeight: deckH + cageH - 0.2,
          alwaysOn: false,
          intensity: 0.85
        });
      }

      enableShadows(ovGroup, true, true);
      scene.add(ovGroup);
    })();

    return {
      MASTER_ZONES,
      signalAnchors,
      addChainLinkFenceRun
    };
  }

  MRC.Infrastructure = {
    MASTER_ZONES,
    registerMasterZones,
    assertZoneClearance,
    addChainLinkFenceRun,
    buildCivilInfrastructure
  };
})(window.MRC);
