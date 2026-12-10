/**
 * Stage 6 — PBR Weathering & Surface Texturing Suite (`MRC.Weathering`):
 * Upgrades and extends `MAT` with multi-map procedural `THREE.MeshStandardMaterial`s
 * (`map` + `normalMap` + `roughnessMap` + `metalnessMap` where applicable):
 *   1. Weathered Patched Asphalt (`MAT.tarmac` upgrade + `MAT.asphaltJunction`):
 *      Aggregate micro-grain, bitumen tar crack repairs, polished dual wheel-ruts, & wet-puddle islands.
 *   2. Weathered Formwork Concrete (`MAT.concreteWeathered`):
 *      Form panel seams, tie-rod snap holes, vertical rain-drip efflorescence & basal moss streaks.
 *   3. Oxidized Rusted Structural Steel (`MAT.rustedSteel`):
 *      Mill-scale dark steel + orange/ochre iron-oxide rust islands (roughness 0.94 on rust vs 0.36 metallic edges).
 *   4. Peeling & Chipped Industrial Paint (`MAT.peelingPaintBlue`, `MAT.peelingPaintRed`, `MAT.peelingPaintOchre`):
 *      Topcoat paint with chipped flake borders exposing pale primer grey & underlying dark steel + flake-step normal map.
 *   5. Galvanized Diamond Chain-Link Wire Mesh (`MAT.chainLinkMesh`):
 *      Crisp `alphaTest: 0.45`, `DoubleSide` woven diamond galvanized wire texture casting real chain-link shadows
 *      with zero alpha-sorting artifacts.
 * Every procedural 2D canvas releases its CPU bitmap (`1x1`) immediately upon GPU upload.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function enhanceMaterials(engine, MAT, createNormalMapFromHeight) {
    const { createRNG, fbm2D, hexToRgb, lerp, clamp, makeCanvas, toTexture, releaseCanvasOnUpload } = MRC.Math;
    const { bindEnvReflection } = engine;

    // 1. Weathered Patched Asphalt (upgrades MAT.tarmac + adds MAT.asphaltJunction without center stripe)
    function buildWeatheredAsphalt(withLaneStripes, seed) {
      const W = 128, H = 256;
      const c = makeCanvas(W, H), ctx = c.getContext('2d');
      const rc = makeCanvas(W, H), rctx = rc.getContext('2d');
      const rng = createRNG(seed || 615);

      ctx.fillStyle = '#393C41';
      ctx.fillRect(0, 0, W, H);
      rctx.fillStyle = '#BCBCBC';
      rctx.fillRect(0, 0, W, H);

      // Aggregate mineral micro-grain
      for (let i = 0; i < 2600; i++) {
        const rx = rng() * W, ry = rng() * H, rw = 1.5 + rng() * 3.5, rh = 1.5 + rng() * 5.0;
        ctx.fillStyle = rng() > 0.48 ? 'rgba(235,238,244,0.055)' : 'rgba(10,12,15,0.095)';
        ctx.fillRect(rx, ry, rw, rh);
      }

      // Patched asphalt repair rectangles
      for (let p = 0; p < 5; p++) {
        const px = 14 + rng() * (W - 52), py = rng() * (H - 44), pw = 18 + rng() * 26, ph = 22 + rng() * 36;
        ctx.fillStyle = 'rgba(36, 38, 43, 0.52)';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(14, 15, 18, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(px, py, pw, ph);
        rctx.fillStyle = '#9E9E9E';
        rctx.fillRect(px, py, pw, ph);
      }

      // Polished dual wheel-rut tracks
      ctx.fillStyle = 'rgba(18, 19, 22, 0.34)';
      ctx.fillRect(23, 0, 26, H);
      ctx.fillRect(79, 0, 26, H);
      rctx.fillStyle = '#686868';
      rctx.fillRect(23, 0, 26, H);
      rctx.fillRect(79, 0, 26, H);

      // Bitumen tar crack-seal snakes (glossy low-roughness black tar seams)
      for (let cr = 0; cr < 9; cr++) {
        let cx = 12 + rng() * (W - 24), cy = rng() * H;
        ctx.strokeStyle = 'rgba(12, 13, 15, 0.86)';
        ctx.lineWidth = 1.5 + rng() * 1.1;
        rctx.strokeStyle = '#242424';
        rctx.lineWidth = 2.4;
        ctx.beginPath();
        rctx.beginPath();
        ctx.moveTo(cx, cy);
        rctx.moveTo(cx, cy);
        for (let s = 0; s < 7; s++) {
          cx = clamp(cx + (rng() - 0.5) * 20, 6, W - 6);
          cy = clamp(cy + 6 + rng() * 12, 0, H);
          ctx.lineTo(cx, cy);
          rctx.lineTo(cx, cy);
        }
        ctx.stroke();
        rctx.stroke();
      }

      // Damp micro-puddle specular islands
      for (let pd = 0; pd < 16; pd++) {
        const px = 18 + rng() * (W - 36), py = rng() * H, pr = 9 + rng() * 20;
        const pg = rctx.createRadialGradient(px, py, 2, px, py, pr);
        pg.addColorStop(0, '#161616');
        pg.addColorStop(1, 'rgba(180,180,180,0)');
        rctx.fillStyle = pg;
        rctx.beginPath();
        rctx.arc(px, py, pr, 0, Math.PI * 2);
        rctx.fill();
      }

      if (withLaneStripes) {
        // Weathered white edge lines & amber center line with tire-wear gaps
        ctx.fillStyle = 'rgba(232, 228, 218, 0.84)';
        ctx.fillRect(10, 0, 5, H);
        ctx.fillRect(W - 15, 0, 5, H);
        ctx.fillStyle = 'rgba(224, 148, 42, 0.90)';
        ctx.fillRect(W * 0.5 - 3, 0, 6, H);
        for (let w = 0; w < 26; w++) {
          ctx.fillStyle = 'rgba(56, 58, 64, 0.45)';
          ctx.fillRect(8, rng() * H, W - 16, 1.5 + rng() * 2.5);
        }
      }

      const nMap = createNormalMapFromHeight(64, 64, function (u, v) {
        const agg = fbm2D(u * 34, v * 34, (seed || 615) + 17, 3);
        const crack = Math.abs(fbm2D(u * 9, v * 9, (seed || 615) + 41, 3) - 0.5) < 0.025 ? -0.35 : 0;
        return agg + crack;
      }, 1.65);

      const mat = new THREE.MeshStandardMaterial({
        map: toTexture(c, withLaneStripes ? 1 : 3, withLaneStripes ? 1 : 3, true),
        roughnessMap: toTexture(rc, withLaneStripes ? 1 : 3, withLaneStripes ? 1 : 3, false),
        normalMap: nMap,
        normalScale: new THREE.Vector2(0.48, 0.48),
        roughness: 0.62,
        metalness: 0.14
      });
      return bindEnvReflection(mat, 0.68);
    }

    // Upgrade MAT.tarmac textures in place so existing track references inherit Stage 6 weathering
    const upgradedTarmac = buildWeatheredAsphalt(true, 615);
    if (MAT.tarmac) {
      if (MAT.tarmac.map) MAT.tarmac.map.dispose();
      if (MAT.tarmac.roughnessMap) MAT.tarmac.roughnessMap.dispose();
      if (MAT.tarmac.normalMap) MAT.tarmac.normalMap.dispose();
      MAT.tarmac.map = upgradedTarmac.map;
      MAT.tarmac.roughnessMap = upgradedTarmac.roughnessMap;
      MAT.tarmac.normalMap = upgradedTarmac.normalMap;
      MAT.tarmac.normalScale.copy(upgradedTarmac.normalScale);
      MAT.tarmac.needsUpdate = true;
    }
    MAT.asphaltJunction = buildWeatheredAsphalt(false, 649);

    // 2. Weathered Formwork Concrete (Weathered Concrete: tie-rod holes, panel joints, efflorescence & basal moss)
    (function buildFormworkConcrete() {
      const W = 128, H = 128;
      const c = makeCanvas(W, H), ctx = c.getContext('2d');
      const rc = makeCanvas(W, H), rctx = rc.getContext('2d');
      const base = hexToRgb('#85847E'), moss = hexToRgb('#4B5D36');
      const img = ctx.createImageData(W, H);
      const rImg = rctx.createImageData(W, H);

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / W, v = y / H;
          const n = fbm2D(u * 10, v * 10, 701, 3);
          const drip = fbm2D(u * 22, v * 3.5, 709, 3);
          const seam = ((u * 2) % 1 < 0.024 || (v * 3) % 1 < 0.026) ? 0.66 : 1.0;

          let r = base[0] * (0.84 + n * 0.24) * seam;
          let g = base[1] * (0.84 + n * 0.24) * seam;
          let b = base[2] * (0.84 + n * 0.24) * seam;
          let rough = 220;

          // Rain-drip dark staining from upper panel joints + white efflorescence streaks
          if (drip > 0.58) {
            const st = clamp((drip - 0.58) * 1.4, 0, 0.36) * (1 - v * 0.5);
            r *= (1 - st * 0.65); g *= (1 - st * 0.65); b *= (1 - st * 0.62);
            rough = 175;
          } else if (drip < 0.26 && v > 0.2 && v < 0.75) {
            const ef = clamp((0.26 - drip) * 1.3, 0, 0.24);
            r = lerp(r, 224, ef); g = lerp(g, 224, ef); b = lerp(b, 220, ef);
          }

          // Basal damp moss patina near bottom (v > 0.78)
          if (v > 0.78) {
            const mf = clamp(((v - 0.78) / 0.22) * (0.55 + n * 0.75), 0, 0.72);
            r = lerp(r, moss[0], mf); g = lerp(g, moss[1], mf); b = lerp(b, moss[2], mf);
            rough = 242;
          }

          const idx = (y * W + x) * 4;
          img.data[idx] = clamp(r, 0, 255);
          img.data[idx + 1] = clamp(g, 0, 255);
          img.data[idx + 2] = clamp(b, 0, 255);
          img.data[idx + 3] = 255;
          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rough;
          rImg.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      rctx.putImageData(rImg, 0, 0);

      // Formwork tie-rod recessed holes
      ctx.fillStyle = 'rgba(38, 38, 36, 0.78)';
      [20, 44, 84, 108].forEach(function (tx) {
        [18, 60, 102].forEach(function (ty) {
          ctx.beginPath(); ctx.arc(tx, ty, 2.2, 0, Math.PI * 2); ctx.fill();
        });
      });

      const nMap = createNormalMapFromHeight(64, 64, function (u, v) {
        const seamD = ((u * 2) % 1 < 0.03 || (v * 3) % 1 < 0.03) ? -0.35 : 0;
        return fbm2D(u * 18, v * 18, 719, 3) * 0.65 + seamD;
      }, 1.8);
      nMap.wrapS = nMap.wrapT = THREE.RepeatWrapping;
      nMap.repeat.set(2, 2);

      MAT.concreteWeathered = new THREE.MeshStandardMaterial({
        map: toTexture(c, 2, 2, true),
        roughnessMap: toTexture(rc, 2, 2, false),
        normalMap: nMap,
        normalScale: new THREE.Vector2(0.52, 0.52),
        roughness: 0.88,
        metalness: 0.05
      });
    })();

    // 3. Oxidized Rusted Structural Steel (Rusted Steel: contrast between matte iron-oxide rust & metallic steel)
    (function buildRustedSteel() {
      const W = 128, H = 128;
      const c = makeCanvas(W, H), ctx = c.getContext('2d');
      const rc = makeCanvas(W, H), rctx = rc.getContext('2d');
      const mc = makeCanvas(W, H), mctx = mc.getContext('2d');
      const steel = hexToRgb('#4B535C'), rustDeep = hexToRgb('#6E3019'), rustBright = hexToRgb('#B65824');
      const img = ctx.createImageData(W, H);
      const rImg = rctx.createImageData(W, H);
      const mImg = mctx.createImageData(W, H);

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / W, v = y / H;
          const rustN = fbm2D(u * 7.5, v * 7.5, 821, 4);
          const streak = fbm2D(u * 18, v * 4, 829, 3);
          const mask = clamp((rustN * 0.75 + streak * 0.35 - 0.44) * 2.8, 0, 1);
          const core = clamp((mask - 0.35) * 1.6, 0, 1);

          let r = lerp(steel[0], rustDeep[0], mask);
          let g = lerp(steel[1], rustDeep[1], mask);
          let b = lerp(steel[2], rustDeep[2], mask);
          r = lerp(r, rustBright[0], core * 0.72);
          g = lerp(g, rustBright[1], core * 0.72);
          b = lerp(b, rustBright[2], core * 0.72);

          const roughByte = Math.round(lerp(96, 242, mask));   // 0.38 bare steel -> 0.95 matte rust
          const metalByte = Math.round(lerp(218, 18, mask));   // 0.85 bare steel -> 0.07 oxidized rust
          const idx = (y * W + x) * 4;
          img.data[idx] = clamp(r, 0, 255);
          img.data[idx + 1] = clamp(g, 0, 255);
          img.data[idx + 2] = clamp(b, 0, 255);
          img.data[idx + 3] = 255;
          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughByte; rImg.data[idx + 3] = 255;
          mImg.data[idx] = mImg.data[idx + 1] = mImg.data[idx + 2] = metalByte; mImg.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      rctx.putImageData(rImg, 0, 0);
      mctx.putImageData(mImg, 0, 0);

      const nMap = createNormalMapFromHeight(64, 64, function (u, v) {
        return fbm2D(u * 14, v * 14, 821, 4);
      }, 2.1);
      nMap.wrapS = nMap.wrapT = THREE.RepeatWrapping;
      nMap.repeat.set(2, 2);

      MAT.rustedSteel = bindEnvReflection(new THREE.MeshStandardMaterial({
        map: toTexture(c, 2, 2, true),
        roughnessMap: toTexture(rc, 2, 2, false),
        metalnessMap: toTexture(mc, 2, 2, false),
        normalMap: nMap,
        normalScale: new THREE.Vector2(0.62, 0.62),
        roughness: 0.92,
        metalness: 0.85
      }), 1.05);
      MAT.steelRust = MAT.rustedSteel;
    })();

    // 4. Peeling & Chipped Industrial Paint (Peeling Paint: paint topcoat -> grey primer halo -> dark bare steel)
    function buildPeelingPaintMat(paintHex, seed, corrugatedRibs) {
      const W = 128, H = 128;
      const c = makeCanvas(W, H), ctx = c.getContext('2d');
      const rc = makeCanvas(W, H), rctx = rc.getContext('2d');
      const paint = hexToRgb(paintHex), primer = hexToRgb('#B8BDC2'), underSteel = hexToRgb('#3A3F45'), rust = hexToRgb('#8C4322');
      const img = ctx.createImageData(W, H);
      const rImg = rctx.createImageData(W, H);

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / W, v = y / H;
          const rib = corrugatedRibs ? (Math.sin(u * Math.PI * 2 * 16) * 0.14 + 0.92) : 1.0;
          const edgeWear = (v < 0.09 || v > 0.91 || u < 0.06 || u > 0.94) ? 0.22 : 0.0;
          const chipField = fbm2D(u * 8.5, v * 8.5, seed, 4) + edgeWear;

          let r, g, b, rough;
          if (chipField < 0.56) {
            // Intact industrial topcoat paint
            r = paint[0] * rib; g = paint[1] * rib; b = paint[2] * rib;
            rough = 112;
          } else if (chipField < 0.63) {
            // Raised peeling paint & exposed primer border ring
            r = primer[0] * rib; g = primer[1] * rib; b = primer[2] * rib;
            rough = 195;
          } else {
            // Underlying exposed dark steel with spot rust
            const rf = clamp((chipField - 0.68) * 3.0, 0, 0.72);
            r = lerp(underSteel[0], rust[0], rf) * rib;
            g = lerp(underSteel[1], rust[1], rf) * rib;
            b = lerp(underSteel[2], rust[2], rf) * rib;
            rough = Math.round(lerp(135, 232, rf));
          }

          const idx = (y * W + x) * 4;
          img.data[idx] = clamp(r, 0, 255);
          img.data[idx + 1] = clamp(g, 0, 255);
          img.data[idx + 2] = clamp(b, 0, 255);
          img.data[idx + 3] = 255;
          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rough;
          rImg.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      rctx.putImageData(rImg, 0, 0);

      const nMap = createNormalMapFromHeight(64, 64, function (u, v) {
        const chip = fbm2D(u * 8.5, v * 8.5, seed, 4) < 0.59 ? 0.55 : 0.0;
        const ribH = corrugatedRibs ? Math.sin(u * Math.PI * 2 * 16) * 0.35 : 0.0;
        return chip + ribH;
      }, 2.2);
      nMap.wrapS = nMap.wrapT = THREE.RepeatWrapping;
      nMap.repeat.set(2, 1);

      return bindEnvReflection(new THREE.MeshStandardMaterial({
        map: toTexture(c, 2, 1, true),
        roughnessMap: toTexture(rc, 2, 1, false),
        normalMap: nMap,
        normalScale: new THREE.Vector2(0.58, 0.58),
        roughness: 0.68,
        metalness: 0.42
      }), 0.95);
    }

    MAT.peelingPaintBlue  = buildPeelingPaintMat('#21588E', 931, true);
    MAT.peelingPaintRed   = buildPeelingPaintMat('#9C3628', 947, true);
    MAT.peelingPaintOchre = buildPeelingPaintMat('#C68826', 963, true);
    MAT.peelingPaintTeal  = buildPeelingPaintMat('#2B6E68', 977, false);

    // 5. Galvanized Diamond Chain-Link Wire Mesh (Chain-Link Wire Mesh: crisp alphaTest 0.45, zero transparency sort bugs!)
    (function buildChainLinkMaterial() {
      const S = 128;
      const c = makeCanvas(S, S), ctx = c.getContext('2d');
      ctx.clearRect(0, 0, S, S);

      const cells = 4;
      const step = S / cells;
      ctx.lineCap = 'square';

      // Dark wire shadow pass for depth legibility
      ctx.strokeStyle = 'rgba(72, 78, 86, 0.98)';
      ctx.lineWidth = 4.6;
      for (let i = -cells; i <= cells * 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step + S, S);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(i * step + S, 0);
        ctx.lineTo(i * step, S);
        ctx.stroke();
      }

      // Bright galvanized zinc highlight core
      ctx.strokeStyle = 'rgba(216, 224, 232, 1.0)';
      ctx.lineWidth = 2.4;
      for (let i = -cells; i <= cells * 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step + S, S);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(i * step + S, 0);
        ctx.lineTo(i * step, S);
        ctx.stroke();
      }

      // Knuckle twist highlights at diamond intersections
      ctx.fillStyle = '#EEF4FA';
      for (let gy = 0; gy <= cells * 2; gy++) {
        for (let gx = 0; gx <= cells * 2; gx++) {
          if ((gx + gy) % 2 === 0) {
            ctx.beginPath();
            ctx.arc(gx * (step * 0.5), gy * (step * 0.5), 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      const tex = releaseCanvasOnUpload(new THREE.CanvasTexture(c));
      tex.encoding = THREE.sRGBEncoding;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(8, 3);
      tex.anisotropy = 4;
      tex.needsUpdate = true;

      MAT.chainLinkMesh = bindEnvReflection(new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.45,
        transparent: false,
        roughness: 0.36,
        metalness: 0.78,
        side: THREE.DoubleSide
      }), 1.15);

      MAT.galvanizedSteel = bindEnvReflection(new THREE.MeshStandardMaterial({
        color: 0xAEB6BE,
        roughness: 0.34,
        metalness: 0.76
      }), 1.20);
    })();

    return MAT;
  }

  MRC.Weathering = { enhanceMaterials };
})(window.MRC);
