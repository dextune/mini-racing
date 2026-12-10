/**
 * 3D Rally Track Spline, O(1) 2048-Sample TrackLUT, 32x32 Spatial Road-Distance Hash,
 * Terrain Heightfield + Slope Normal Query, Crowned Road Ribbon, Embankment Skirts,
 * Hillside Concrete Drainage Box Culverts, FIA Apex Curbs & Splayed Bridge Wingwalls
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createTrackAndTerrain(engine, MAT) {
    const { scene } = engine;
    const { valueNoise2D, fbm2D, hexToRgb, lerp, clamp, quinticSmooth, makeCanvas, releaseCanvasOnUpload, enableShadows } = MRC.Math;
    const { ROAD_W, STAGE_WAYPOINTS, SECTORS } = MRC.Config;
    const P = MRC.Primitives;

    const stageWaypoints = STAGE_WAYPOINTS.map(function (w) { return new THREE.Vector3(w[0], w[1], w[2]); });
    const trackCurve = new THREE.CatmullRomCurve3(stageWaypoints, true, 'catmullrom', 0.45);
    const TRACK_LENGTH = trackCurve.getLength();

    function getSectorAt(u) {
      const uu = ((u % 1) + 1) % 1;
      for (let i = 0; i < SECTORS.length; i++) {
        if (uu >= SECTORS[i].uStart && uu < SECTORS[i].uEnd) return SECTORS[i];
      }
      return SECTORS[0];
    }

    // 1) Pre-Baked O(1) 2048-Sample Track Lookup Table [px, py, pz, tx, ty, tz, curv]
    const LUT_SIZE = 2048;
    const trackLUT = new Float32Array(LUT_SIZE * 7);
    (function buildTrackLUT() {
      for (let i = 0; i < LUT_SIZE; i++) {
        const u = i / LUT_SIZE;
        const p = trackCurve.getPointAt(u);
        const t = trackCurve.getTangentAt(u).normalize();
        const tA = trackCurve.getTangentAt(((u + 0.007) % 1 + 1) % 1).normalize();
        const tB = trackCurve.getTangentAt(((u - 0.007) % 1 + 1) % 1).normalize();
        const curv = tB.x * tA.z - tB.z * tA.x;
        const base = i * 7;
        trackLUT[base] = p.x; trackLUT[base + 1] = p.y; trackLUT[base + 2] = p.z;
        trackLUT[base + 3] = t.x; trackLUT[base + 4] = t.y; trackLUT[base + 5] = t.z;
        trackLUT[base + 6] = curv;
      }
    })();

    function sampleTrack(u, outPos, outTan) {
      const uw = ((u % 1) + 1) % 1;
      const fIdx = uw * LUT_SIZE;
      const i0 = Math.floor(fIdx) % LUT_SIZE;
      const i1 = (i0 + 1) % LUT_SIZE;
      const frac = fIdx - Math.floor(fIdx);
      const b0 = i0 * 7, b1 = i1 * 7;
      if (outPos) {
        outPos.set(
          trackLUT[b0]     + (trackLUT[b1]     - trackLUT[b0])     * frac,
          trackLUT[b0 + 1] + (trackLUT[b1 + 1] - trackLUT[b0 + 1]) * frac,
          trackLUT[b0 + 2] + (trackLUT[b1 + 2] - trackLUT[b0 + 2]) * frac
        );
      }
      if (outTan) {
        outTan.set(
          trackLUT[b0 + 3] + (trackLUT[b1 + 3] - trackLUT[b0 + 3]) * frac,
          trackLUT[b0 + 4] + (trackLUT[b1 + 4] - trackLUT[b0 + 4]) * frac,
          trackLUT[b0 + 5] + (trackLUT[b1 + 5] - trackLUT[b0 + 5]) * frac
        ).normalize();
      }
      return trackLUT[b0 + 6] + (trackLUT[b1 + 6] - trackLUT[b0 + 6]) * frac;
    }

    // 2) Fast 32x32 Spatial Hash Grid for nearestRoadInfo(x, z)
    const roadSamples = [];
    const GRID_N = 32, GRID_MIN = -128, GRID_SPAN = 256, CELL_W = GRID_SPAN / GRID_N;
    const roadGrid = new Array(GRID_N * GRID_N);
    for (let g = 0; g < roadGrid.length; g++) roadGrid[g] = [];

    for (let i = 0; i < 320; i++) {
      const u = i / 320;
      const b = Math.floor(u * LUT_SIZE) * 7;
      const s = { x: trackLUT[b], y: trackLUT[b + 1], z: trackLUT[b + 2], u: u };
      roadSamples.push(s);
      const gx = clamp(Math.floor((s.x - GRID_MIN) / CELL_W), 0, GRID_N - 1);
      const gz = clamp(Math.floor((s.z - GRID_MIN) / CELL_W), 0, GRID_N - 1);
      for (let dz = -2; dz <= 2; dz++) {
        const nz = gz + dz; if (nz < 0 || nz >= GRID_N) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = gx + dx; if (nx < 0 || nx >= GRID_N) continue;
          roadGrid[nz * GRID_N + nx].push(s);
        }
      }
    }

    const _roadRes = { dist: 0, pt: null, y: 0, u: 0 };
    function nearestRoadInfo(x, z) {
      const gx = clamp(Math.floor((x - GRID_MIN) / CELL_W), 0, GRID_N - 1);
      const gz = clamp(Math.floor((z - GRID_MIN) / CELL_W), 0, GRID_N - 1);
      const bucket = roadGrid[gz * GRID_N + gx];
      const list = bucket.length ? bucket : roadSamples;
      let bestDistSq = Infinity, bestPt = roadSamples[0];
      for (let i = 0; i < list.length; i++) {
        const s = list[i], dx = x - s.x, dz = z - s.z, d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) { bestDistSq = d2; bestPt = s; }
      }
      _roadRes.dist = Math.sqrt(bestDistSq);
      _roadRes.pt = bestPt;
      _roadRes.y = bestPt.y;
      _roadRes.u = bestPt.u;
      return _roadRes;
    }

    function getRiverCenterZ(x) { return -28 + Math.sin(x * 0.045) * 9 - (x - 50) * 0.25; }

    function rawBaseTerrainHeight(x, z) {
      const nwMountain = clamp((-x * 0.13 - z * 0.10) + 2.8, 0, 20.5);
      const ridgeNoise = fbm2D(x * 0.018 + 12, z * 0.018 + 12, 101, 4) * 9.0;
      const rollingHills = (fbm2D(x * 0.04 + 4, z * 0.04 + 4, 202, 3) - 0.45) * 3.6;
      const edgeDist = Math.max(Math.abs(x), Math.abs(z));
      const rimLift = edgeDist > 74 ? Math.pow((edgeDist - 74) / 28, 1.7) * 14.0 : 0;
      let h = nwMountain * 0.65 + ridgeNoise * 0.45 + rollingHills + rimLift - 1.2;
      if (x > 22) {
        const rz = getRiverCenterZ(x);
        const rDist = Math.abs(z - rz);
        if (rDist < 14) {
          const t = clamp(1 - rDist / 14, 0, 1);
          h = lerp(h, -2.1, t * t * (3 - 2 * t));
        }
      }
      return h;
    }

    const PLAZA_LEVEL_Y = rawBaseTerrainHeight(2.0, 4.0);
    const CAMP_LEVEL_Y  = rawBaseTerrainHeight(3.5, -17.5);

    function getWorldTerrainHeight(x, z) {
      let h = rawBaseTerrainHeight(x, z);
      const info = nearestRoadInfo(x, z);
      const isBridgeSpan = (info.u > 0.39 && info.u < 0.445);
      const halfW = ROAD_W * 0.5;
      const roadMask = (!isBridgeSpan && info.dist < 10.5)
        ? (1.0 - quinticSmooth((info.dist - (halfW + 0.55)) / 7.5))
        : 0.0;

      const dPlaza = Math.hypot(x - 2.0, z - 4.0);
      if (dPlaza < 20.5) {
        const wP = (1.0 - quinticSmooth((dPlaza - 14.6) / 5.9)) * (1.0 - roadMask);
        h = lerp(h, PLAZA_LEVEL_Y, wP);
      }

      const dCamp = Math.hypot(x - 3.5, z + 17.5);
      if (dCamp < 15.0) {
        const wC = (1.0 - quinticSmooth((dCamp - 9.8) / 5.2)) * (1.0 - roadMask);
        h = lerp(h, CAMP_LEVEL_Y, wC);
      }

      if (Math.abs(x) <= 91.5) {
        const dzRail = Math.abs(z - 76.0);
        const railBedFloor = 2.26;
        if (dzRail < 9.0 && h > railBedFloor) {
          const endFade = 1.0 - quinticSmooth((Math.abs(x) - 85.5) / 6.0);
          const cutW = (1.0 - quinticSmooth((dzRail - 2.8) / 6.2)) * endFade * (1.0 - roadMask);
          h = lerp(h, railBedFloor, cutW);
        }
      }

      if (!isBridgeSpan && info.dist < 10.5) {
        h = lerp(h, info.pt.y - 0.16, roadMask);
      }
      return h;
    }

    // Computes local terrain pitch (around local Z/X depending on forward axis) & roll for natural slope seating!
    function getTerrainSlopeAngles(x, z, yaw, span) {
      const d = span || 0.55;
      const fx = Math.cos(yaw) * d, fz = -Math.sin(yaw) * d;
      const rx = Math.sin(yaw) * d, rz =  Math.cos(yaw) * d;
      const hF = getWorldTerrainHeight(x + fx, z + fz);
      const hB = getWorldTerrainHeight(x - fx, z - fz);
      const hR = getWorldTerrainHeight(x + rx, z + rz);
      const hL = getWorldTerrainHeight(x - rx, z - rz);
      return {
        pitchZ: clamp(Math.atan2(hF - hB, d * 2), -0.34, 0.34),
        rollX:  clamp(Math.atan2(hL - hR, d * 2), -0.34, 0.34)
      };
    }

    const placedObstacles = [];
    function registerSpot(x, z, r) { placedObstacles.push({ x: x, z: z, r: r }); }
    function isSpotClear(x, z, minRoadDist, minObjPad) {
      if (nearestRoadInfo(x, z).dist < (minRoadDist || (ROAD_W * 0.5 + 2.2))) return false;
      for (let i = 0; i < placedObstacles.length; i++) {
        const o = placedObstacles[i];
        const rr = o.r + (minObjPad || 1.2);
        const dx = x - o.x, dz = z - o.z;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
      return true;
    }

    function buildOpenWorldTerrain() {
      const size = 236, segs = 86;
      const geo = new THREE.PlaneGeometry(size, size, segs, segs);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, getWorldTerrainHeight(pos.getX(i), pos.getZ(i)));
      }
      geo.computeVertexNormals();

      const TW = 512, TH = 512;
      const tc = makeCanvas(TW, TH), tctx = tc.getContext('2d');
      const img = tctx.createImageData(TW, TH);
      const cMeadow = hexToRgb('#5B723E'), cPaddy = hexToRgb('#788A40'), cGold = hexToRgb('#A49448');
      const cForest = hexToRgb('#3D522E'), cRock = hexToRgb('#6B655B'), cDirt = hexToRgb('#7E684E'), cSand = hexToRgb('#928265');

      for (let py = 0; py < TH; py++) {
        for (let px = 0; px < TW; px++) {
          const x = (px / (TW - 1) - 0.5) * size;
          const z = (py / (TH - 1) - 0.5) * size;
          const y = getWorldTerrainHeight(x, z);
          const n = fbm2D(x * 0.045 + 7, z * 0.045 + 7, 301, 3);
          const grain = valueNoise2D(x * 0.35, z * 0.35, 319);

          let r = cMeadow[0], g = cMeadow[1], b = cMeadow[2];
          if (x > -8 && z > 16 && y < 3.6) {
            const gx = Math.floor(x * 0.14), gz = Math.floor(z * 0.14);
            const fx = (x * 0.14) - gx, fz = (z * 0.14) - gz;
            const isBund = (fx < 0.07 || fz < 0.07);
            const col = ((gx + gz) % 2 === 0) ? cPaddy : cGold;
            r = lerp(r, col[0], 0.72); g = lerp(g, col[1], 0.72); b = lerp(b, col[2], 0.72);
            if (isBund) { r *= 0.68; g *= 0.66; b *= 0.62; }
          }
          if (y > 3.2) {
            const ft = clamp((y - 3.2) / 4.2, 0, 0.82);
            r = lerp(r, cForest[0], ft); g = lerp(g, cForest[1], ft); b = lerp(b, cForest[2], ft);
          }
          if (y > 8.5) {
            const rt = clamp((y - 8.5) / 5.5, 0, 0.85);
            r = lerp(r, cRock[0], rt); g = lerp(g, cRock[1], rt); b = lerp(b, cRock[2], rt);
          }
          if (y < -0.45) {
            const st = clamp((-0.45 - y) / 1.4, 0, 0.88);
            r = lerp(r, cSand[0], st); g = lerp(g, cSand[1], st); b = lerp(b, cSand[2], st);
          }
          if (nearestRoadInfo(x, z).dist < ROAD_W * 1.05) {
            r = lerp(r, cDirt[0], 0.62); g = lerp(g, cDirt[1], 0.62); b = lerp(b, cDirt[2], 0.62);
          }
          const sh = 0.84 + n * 0.22 + grain * 0.1;
          const idx = (py * TW + px) * 4;
          img.data[idx] = clamp(r * sh, 0, 255);
          img.data[idx + 1] = clamp(g * sh, 0, 255);
          img.data[idx + 2] = clamp(b * sh, 0, 255);
          img.data[idx + 3] = 255;
        }
      }
      tctx.putImageData(img, 0, 0);

      const terrainTex = releaseCanvasOnUpload(new THREE.CanvasTexture(tc));
      terrainTex.encoding = THREE.sRGBEncoding;
      terrainTex.anisotropy = 4;
      terrainTex.needsUpdate = true;

      const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        map: terrainTex, roughness: 0.94, metalness: 0.02
      }));
      terrain.receiveShadow = true;
      terrain.matrixAutoUpdate = false; terrain.updateMatrix();
      terrain.userData.skipBatch = true;
      scene.add(terrain);

      const riverMesh = new THREE.Mesh(MRC.Registry.planeGeo(115, 78, true), MAT.water);
      riverMesh.position.set(62, -1.15, -28);
      riverMesh.receiveShadow = true;
      riverMesh.matrixAutoUpdate = false; riverMesh.updateMatrix();
      riverMesh.userData.skipBatch = true;
      scene.add(riverMesh);
    }

    function buildRoadRibbon() {
      const totalSegs = 340, halfW = ROAD_W * 0.5;
      const tarmacPos = [], tarmacUV = [], tarmacIdx = [];
      const gravelPos = [], gravelUV = [], gravelIdx = [];
      const skirtPos  = [], skirtCol = [], skirtIdx  = [];
      const curbPos   = [], curbCol  = [], curbIdx   = [];

      const cShoulder = new THREE.Color(0x6C5D4A);
      const cEmbank   = new THREE.Color(0x475A34);
      const cBridgeG  = new THREE.Color(0x4A525A);
      const cCurbR    = new THREE.Color(0xCC3428);
      const cCurbW    = new THREE.Color(0xEAE8E0);

      function pushRoadSurface(arrP, arrUV, arrI, iStart, iEnd) {
        const baseV = arrP.length / 3;
        for (let i = iStart; i <= iEnd; i++) {
          const u = (i % totalSegs) / totalSegs;
          const p = trackCurve.getPointAt(u), tan = trackCurve.getTangentAt(u).normalize();
          const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
          const pL = p.clone().addScaledVector(right, -halfW);
          const pR = p.clone().addScaledVector(right,  halfW);
          arrP.push(pL.x, pL.y + 0.12, pL.z, p.x, p.y + 0.142, p.z, pR.x, pR.y + 0.12, pR.z);
          const vCoord = (i / totalSegs) * 54;
          arrUV.push(0, vCoord, 0.5, vCoord, 1, vCoord);
        }
        for (let k = 0; k < iEnd - iStart; k++) {
          const r0 = baseV + k * 3, r1 = r0 + 3;
          arrI.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
          arrI.push(r0 + 1, r0 + 2, r1 + 2, r0 + 1, r1 + 2, r1 + 1);
        }
      }

      const gStart = Math.floor(0.50 * totalSegs), gEnd = Math.floor(0.70 * totalSegs);
      pushRoadSurface(tarmacPos, tarmacUV, tarmacIdx, 0, gStart);
      pushRoadSurface(gravelPos, gravelUV, gravelIdx, gStart, gEnd);
      pushRoadSurface(tarmacPos, tarmacUV, tarmacIdx, gEnd, totalSegs);

      // Continuous 3D Roadbed Embankment Skirts reaching 0.65m below hillside ground
      const shoulderW = 0.44, skirtW = 1.65;
      for (let i = 0; i <= totalSegs; i++) {
        const u = (i % totalSegs) / totalSegs;
        const p = trackCurve.getPointAt(u), tan = trackCurve.getTangentAt(u).normalize();
        const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        const onBridgeSpan = (u > 0.390 && u < 0.445);

        const offs = [-(halfW + shoulderW + skirtW), -(halfW + shoulderW), -halfW, halfW, halfW + shoulderW, halfW + shoulderW + skirtW];
        for (let c = 0; c < 6; c++) {
          const lat = offs[c];
          const wx = p.x + right.x * lat, wz = p.z + right.z * lat;
          let wy, col;
          if (c === 2 || c === 3) {
            wy = p.y + 0.116;
            col = onBridgeSpan ? cBridgeG : cShoulder;
          } else if (c === 1 || c === 4) {
            wy = onBridgeSpan ? p.y - 0.14 : p.y + 0.06;
            col = onBridgeSpan ? cBridgeG : cShoulder;
          } else {
            const gY = getWorldTerrainHeight(wx, wz);
            wy = onBridgeSpan ? p.y - 0.24 : Math.min(p.y - 0.34, gY - 0.65);
            col = onBridgeSpan ? cBridgeG : cEmbank;
          }
          skirtPos.push(wx, wy, wz);
          skirtCol.push(col.r, col.g, col.b);
        }

        if (!onBridgeSpan && (u < 0.495 || u > 0.705) && i < totalSegs) {
          const curv = sampleTrack(u, null, null);
          if (Math.abs(curv) > 0.085) {
            const side = curv > 0 ? 1 : -1;
            const uN = ((i + 1) % totalSegs) / totalSegs;
            const pN = trackCurve.getPointAt(uN), tN = trackCurve.getTangentAt(uN).normalize();
            const rN = new THREE.Vector3(-tN.z, 0, tN.x).normalize();
            const cCol = (i % 2 === 0) ? cCurbR : cCurbW;
            const cbBase = curbPos.length / 3;
            const inLat = side * (halfW - 0.05), outLat = side * (halfW + 0.30);
            curbPos.push(
              p.x  + right.x * inLat,  p.y  + 0.122, p.z  + right.z * inLat,
              p.x  + right.x * outLat, p.y  + 0.165, p.z  + right.z * outLat,
              pN.x + rN.x    * inLat,  pN.y + 0.122, pN.z + rN.z    * inLat,
              pN.x + rN.x    * outLat, pN.y + 0.165, pN.z + rN.z    * outLat
            );
            for (let k = 0; k < 4; k++) curbCol.push(cCol.r, cCol.g, cCol.b);
            if (side > 0) curbIdx.push(cbBase, cbBase + 1, cbBase + 3, cbBase, cbBase + 3, cbBase + 2);
            else          curbIdx.push(cbBase, cbBase + 3, cbBase + 1, cbBase, cbBase + 2, cbBase + 3);
          }
        }
      }

      for (let i = 0; i < totalSegs; i++) {
        const r0 = i * 6, r1 = r0 + 6;
        skirtIdx.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
        skirtIdx.push(r0 + 1, r0 + 2, r1 + 2, r0 + 1, r1 + 2, r1 + 1);
        skirtIdx.push(r0 + 3, r0 + 4, r1 + 4, r0 + 3, r1 + 4, r1 + 3);
        skirtIdx.push(r0 + 4, r0 + 5, r1 + 5, r0 + 4, r1 + 5, r1 + 4);
      }

      function makeSurfaceMesh(p, uv, idx, mat) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat);
        m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.skipBatch = true;
        scene.add(m);
      }
      makeSurfaceMesh(tarmacPos, tarmacUV, tarmacIdx, MAT.tarmac);
      makeSurfaceMesh(gravelPos, gravelUV, gravelIdx, MAT.gravel);

      const skGeo = new THREE.BufferGeometry();
      skGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
      skGeo.setAttribute('color', new THREE.Float32BufferAttribute(skirtCol, 3));
      skGeo.setIndex(skirtIdx); skGeo.computeVertexNormals();
      const skMesh = new THREE.Mesh(skGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 }));
      skMesh.receiveShadow = true; skMesh.matrixAutoUpdate = false; skMesh.updateMatrix(); skMesh.userData.skipBatch = true;
      scene.add(skMesh);

      if (curbPos.length) {
        const cbGeo = new THREE.BufferGeometry();
        cbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
        cbGeo.setAttribute('color', new THREE.Float32BufferAttribute(curbCol, 3));
        cbGeo.setIndex(curbIdx); cbGeo.computeVertexNormals();
        const cbMesh = new THREE.Mesh(cbGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
        cbMesh.receiveShadow = true; cbMesh.matrixAutoUpdate = false; cbMesh.updateMatrix(); cbMesh.userData.skipBatch = true;
        scene.add(cbMesh);
      }

      // S3->S4 & S4->S5 Tarmac/Gravel Concrete Transition Apron Rumble Strips
      [0.50, 0.70].forEach(function (tu) {
        const tp = trackCurve.getPointAt(tu), tt = trackCurve.getTangentAt(tu).normalize();
        const apron = P.box(ROAD_W + 0.5, 0.03, 0.55, MAT.concrete, [tp.x, tp.y + 0.118, tp.z], [0, Math.atan2(tt.x, tt.z), 0]);
        apron.receiveShadow = true;
        scene.add(apron);
      });

      // Hillside Concrete Drainage Box Culverts embedded under steep embankment skirts (strictly below road surface!)
      [0.21, 0.33, 0.57, 0.66, 0.76, 0.89].forEach(function (cu) {
        const cp = trackCurve.getPointAt(cu), ct = trackCurve.getTangentAt(cu).normalize();
        const yaw = Math.atan2(ct.x, ct.z);
        const culG = new THREE.Group();
        culG.position.set(cp.x, cp.y - 0.36, cp.z);
        culG.rotation.y = yaw;
        const span = ROAD_W + 2.3;
        culG.add(
          P.box(span, 0.52, 0.88, MAT.concrete, [0, 0, 0]),
          P.box(span + 0.08, 0.34, 0.52, MAT.ironDark, [0, -0.04, 0]),
          P.box(0.16, 0.68, 1.32, MAT.masonry, [ span * 0.5, 0.06, 0]),
          P.box(0.16, 0.68, 1.32, MAT.masonry, [-span * 0.5, 0.06, 0])
        );
        enableShadows(culG, true, true);
        scene.add(culG);
      });

      // Concrete Bridge Abutments, Steel Finger Expansion Joints & 35-deg Splayed Wingwalls (u=0.388, u=0.446)
      [[0.388, -1], [0.446, 1]].forEach(function (ab) {
        const u = ab[0], dirS = ab[1];
        const p = trackCurve.getPointAt(u), tt = trackCurve.getTangentAt(u).normalize();
        const right = new THREE.Vector3(-tt.z, 0, tt.x).normalize();
        const yaw = Math.atan2(tt.x, tt.z);
        const abG = new THREE.Group();
        abG.add(
          P.box(ROAD_W + 1.9, 3.2, 1.35, MAT.concrete, [p.x + tt.x * dirS * 0.32, 0.75 - 1.62, p.z + tt.z * dirS * 0.32], [0, yaw, 0]),
          P.box(ROAD_W + 0.22, 0.026, 0.26, MAT.steelBridge, [p.x, 0.75 + 0.122, p.z], [0, yaw, 0])
        );
        [-1, 1].forEach(function (side) {
          abG.add(P.box(0.44, 3.3, 2.45, MAT.masonry, [
            p.x + right.x * side * (halfW + 1.15) + tt.x * dirS * 1.1,
            0.75 - 1.35,
            p.z + right.z * side * (halfW + 1.15) + tt.z * dirS * 1.1
          ], [0, yaw + side * dirS * 0.52, 0]));
        });
        enableShadows(abG, true, true);
        scene.add(abG);
      });
    }

    buildOpenWorldTerrain();
    buildRoadRibbon();

    return {
      stageWaypoints, trackCurve, sampleTrack, TRACK_LENGTH, ROAD_W, SECTORS,
      getSectorAt, nearestRoadInfo, getRiverCenterZ, getWorldTerrainHeight, getTerrainSlopeAngles,
      registerSpot, isSpotClear, placedObstacles
    };
  }

  MRC.Track = { createTrackAndTerrain };
})(window.MRC);
