/**
 * Shared Procedural PBR Material Library (100% MeshStandardMaterial, Normal + Roughness Maps)
 * Every procedural CanvasTexture automatically releases its 2D CPU backing bitmap upon GPU upload.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createMaterials(engine) {
    const { createRNG, fbm2D, hexToRgb, lerp, clamp, makeCanvas, toTexture, releaseCanvasOnUpload } = MRC.Math;
    const { bindEnvReflection } = engine;

    function createFoliageTexture(seed, baseHex, darkHex, hiHex) {
      const W = 128, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
      const bc = makeCanvas(W, H), bctx = bc.getContext('2d');
      ctx.fillStyle = darkHex; ctx.fillRect(0, 0, W, H);
      bctx.fillStyle = '#404040'; bctx.fillRect(0, 0, W, H);
      const rng = createRNG(seed);
      for (let i = 0; i < 240; i++) {
        const lx = rng() * W, ly = rng() * H, lr = 3 + rng() * 6;
        ctx.fillStyle = i % 5 === 0 ? hiHex : (i % 2 === 0 ? baseHex : darkHex);
        ctx.beginPath(); ctx.ellipse(lx, ly, lr * 1.3, lr * 0.8, rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
        bctx.fillStyle = i % 2 === 0 ? '#D0D0D0' : '#808080';
        bctx.beginPath(); bctx.arc(lx, ly, lr, 0, Math.PI * 2); bctx.fill();
      }
      return new THREE.MeshStandardMaterial({
        map: toTexture(c, 2, 2, true), bumpMap: toTexture(bc, 2, 2, false), bumpScale: 0.06,
        roughness: 0.92, metalness: 0.0
      });
    }

    function createNormalMapFromHeight(W, H, heightFn, strength) {
      const c = makeCanvas(W, H), ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
      const hBuf = new Float32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hBuf[y * W + x] = heightFn(x / W, y / H);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const xm = (x - 1 + W) % W, xp = (x + 1) % W, ym = (y - 1 + H) % H, yp = (y + 1) % H;
          const dx = (hBuf[y * W + xp] - hBuf[y * W + xm]) * strength;
          const dy = (hBuf[yp * W + x] - hBuf[ym * W + x]) * strength;
          const len = Math.sqrt(dx * dx + dy * dy + 1);
          const idx = (y * W + x) * 4;
          img.data[idx]     = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
          img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
          img.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
          img.data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return toTexture(c, 1, 1, false);
    }

    function createRoadMaterial(isGravel) {
      const W = 128, H = 256, c = makeCanvas(W, H), ctx = c.getContext('2d');
      const rc = makeCanvas(W, H), rctx = rc.getContext('2d');
      const rng = createRNG(isGravel ? 777 : 555);
      if (isGravel) {
        ctx.fillStyle = '#82674A'; ctx.fillRect(0, 0, W, H);
        rctx.fillStyle = '#EAEAEA'; rctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 2200; i++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(175,144,104,0.28)' : 'rgba(48,34,20,0.28)';
          ctx.fillRect(rng() * W, rng() * H, 2 + rng() * 5, 2 + rng() * 7);
        }
        ctx.fillStyle = 'rgba(48, 32, 18, 0.38)'; ctx.fillRect(28, 0, 24, H); ctx.fillRect(76, 0, 24, H);
        ctx.fillStyle = 'rgba(138, 112, 80, 0.55)'; ctx.fillRect(0, 0, 14, H); ctx.fillRect(W - 14, 0, 14, H);
      } else {
        ctx.fillStyle = '#3E4044'; ctx.fillRect(0, 0, W, H);
        rctx.fillStyle = '#B8B8B8'; rctx.fillRect(0, 0, W, H);
        for (let i = 0; i < 2400; i++) {
          const rx = rng() * W, ry = rng() * H, rw = 2 + rng() * 4, rh = 2 + rng() * 6;
          ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
          ctx.fillRect(rx, ry, rw, rh);
        }
        ctx.fillStyle = 'rgba(16, 16, 18, 0.34)'; ctx.fillRect(24, 0, 26, H); ctx.fillRect(78, 0, 26, H);
        rctx.fillStyle = '#6A6A6A'; rctx.fillRect(24, 0, 26, H); rctx.fillRect(78, 0, 26, H);
        for (let p = 0; p < 18; p++) {
          const px = 20 + rng() * (W - 40), py = rng() * H, pr = 10 + rng() * 22;
          const pg = rctx.createRadialGradient(px, py, 2, px, py, pr);
          pg.addColorStop(0, '#181818'); pg.addColorStop(1, 'rgba(180,180,180,0)');
          rctx.fillStyle = pg; rctx.beginPath(); rctx.arc(px, py, pr, 0, Math.PI * 2); rctx.fill();
        }
        ctx.fillStyle = 'rgba(232, 228, 220, 0.84)'; ctx.fillRect(10, 0, 5, H); ctx.fillRect(W - 15, 0, 5, H);
        ctx.fillStyle = 'rgba(222, 146, 44, 0.92)'; ctx.fillRect(W * 0.5 - 3, 0, 6, H);
      }
      const nMap = createNormalMapFromHeight(64, 64, function (u, v) {
        return fbm2D(u * (isGravel ? 24 : 32), v * (isGravel ? 24 : 32), isGravel ? 811 : 611, 3);
      }, isGravel ? 2.4 : 1.5);
      const mat = new THREE.MeshStandardMaterial({
        map: toTexture(c, 1, 1, true),
        roughnessMap: toTexture(rc, 1, 1, false),
        normalMap: nMap,
        normalScale: new THREE.Vector2(isGravel ? 0.85 : 0.45, isGravel ? 0.85 : 0.45),
        roughness: isGravel ? 0.94 : 0.62,
        metalness: isGravel ? 0.04 : 0.14
      });
      if (!isGravel) bindEnvReflection(mat, 0.65);
      return mat;
    }

    function createCorrugatedMaterial(seed, baseHex, rustHex) {
      const W = 128, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
      const base = hexToRgb(baseHex), rust = hexToRgb(rustHex), img = ctx.createImageData(W, H);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / W, v = y / H;
          const ridge = Math.sin(u * Math.PI * 2 * 14) * 0.5 + 0.5;
          const rf = clamp((fbm2D(u * 6, v * 5, seed, 3) - 0.44) * 2.1, 0, 0.85);
          const sh = 0.82 + ridge * 0.26;
          const i = (y * W + x) * 4;
          img.data[i]     = clamp(lerp(base[0] * sh, rust[0], rf), 0, 255);
          img.data[i + 1] = clamp(lerp(base[1] * sh, rust[1], rf), 0, 255);
          img.data[i + 2] = clamp(lerp(base[2] * sh, rust[2], rf), 0, 255);
          img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return new THREE.MeshStandardMaterial({ map: toTexture(c, 2, 2, true), roughness: 0.72, metalness: 0.42, side: THREE.DoubleSide });
    }

    function createMasonryMaterial() {
      const W = 128, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
      const base = hexToRgb('#7C7A74'), moss = hexToRgb('#485B32'), img = ctx.createImageData(W, H);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const u = x / W, v = y / H;
          const row = Math.floor(v * 6), colOff = (row % 2) * 0.5;
          const seam = ((v * 6) % 1 < 0.08 || (u * 5 + colOff) % 1 < 0.06) ? 0.46 : 1.0;
          const n = fbm2D(u * 8, v * 8, 333, 3);
          let r = base[0] * (0.82 + n * 0.28) * seam, g = base[1] * (0.82 + n * 0.28) * seam, b = base[2] * (0.82 + n * 0.28) * seam;
          if (v < 0.25) { const m = (0.25 - v) * 2.0; r = lerp(r, moss[0], m); g = lerp(g, moss[1], m); b = lerp(b, moss[2], m); }
          const i = (y * W + x) * 4;
          img.data[i] = clamp(r, 0, 255); img.data[i + 1] = clamp(g, 0, 255); img.data[i + 2] = clamp(b, 0, 255); img.data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      return new THREE.MeshStandardMaterial({ map: toTexture(c, 3, 1, true), roughness: 0.92 });
    }

    function createCanvasMat(w, h, drawFn, opts) {
      const c = makeCanvas(w, h);
      drawFn(c.getContext('2d'), w, h);
      const o = opts || {};
      const tex = toTexture(c, o.rx || 1, o.ry || 1, true, o.clamp);
      return new THREE.MeshStandardMaterial(Object.assign({ map: tex, roughness: 0.55 }, o.matProps || {}));
    }

    function createEmissiveCanvasMat(w, h, drawFn, emHex, emInt) {
      const c = makeCanvas(w, h);
      drawFn(c.getContext('2d'), w, h);
      const tex = toTexture(c, 1, 1, true, true);
      return new THREE.MeshStandardMaterial({
        map: tex, emissive: emHex, emissiveMap: tex, emissiveIntensity: emInt, roughness: 0.34
      });
    }

    function createContactShadowTexture(opacity) {
      const c = makeCanvas(128, 128), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
      g.addColorStop(0, 'rgba(8, 9, 12, ' + (opacity || 0.78) + ')');
      g.addColorStop(0.58, 'rgba(10, 11, 14, ' + ((opacity || 0.78) * 0.45) + ')');
      g.addColorStop(1, 'rgba(10, 11, 14, 0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      return releaseCanvasOnUpload(tex);
    }

    const MAT = {
      tarmac: createRoadMaterial(false),
      gravel: createRoadMaterial(true),
      masonry: createMasonryMaterial(),
      wetBasalt: new THREE.MeshStandardMaterial({ color: 0x2D3136, roughness: 0.38, metalness: 0.08 }),
      steelRust: new THREE.MeshStandardMaterial({ color: 0x5E2E22, roughness: 0.72, metalness: 0.45 }),
      steelBridge: new THREE.MeshStandardMaterial({ color: 0x4E5962, roughness: 0.58, metalness: 0.56 }),
      corrugatedRoof: createCorrugatedMaterial(201, '#888A88', '#7D4428'),
      corrugatedDark: createCorrugatedMaterial(211, '#494C50', '#603622'),
      concrete: new THREE.MeshStandardMaterial({ color: 0x807E78, roughness: 0.9, metalness: 0.04 }),
      plaster: new THREE.MeshStandardMaterial({ color: 0xDCD5C4, roughness: 0.88 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x4B392B, roughness: 0.92 }),
      woodBarn: new THREE.MeshStandardMaterial({ color: 0x7A5D44, roughness: 0.92 }),
      toriiRed: new THREE.MeshStandardMaterial({ color: 0xB43226, roughness: 0.74 }),
      greenhouse: new THREE.MeshStandardMaterial({ color: 0xE2EAEF, roughness: 0.38, transparent: true, opacity: 0.64, side: THREE.DoubleSide }),
      hay: new THREE.MeshStandardMaterial({ color: 0xC2A662, roughness: 0.96 }),
      guardrail: new THREE.MeshStandardMaterial({ color: 0xDAD6CD, roughness: 0.40, metalness: 0.42 }),

      chevron: createCanvasMat(128, 128, function (ctx) {
        ctx.fillStyle = '#DDD9CE'; ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = '#C62E22';
        ctx.beginPath(); ctx.moveTo(26, 12); ctx.lineTo(68, 12); ctx.lineTo(108, 64); ctx.lineTo(68, 116); ctx.lineTo(26, 116); ctx.lineTo(66, 64); ctx.closePath(); ctx.fill();
      }, { clamp: true, matProps: { metalness: 0.12 } }),

      stageBanner: createCanvasMat(512, 96, function (ctx) {
        ctx.fillStyle = '#181C24'; ctx.fillRect(0, 0, 512, 96);
        ctx.fillStyle = '#E84A27'; ctx.fillRect(0, 0, 512, 12); ctx.fillRect(0, 84, 512, 12);
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('VALLEY  COUNTRY  STAGE', 256, 62);
      }, { clamp: true }),

      rallyTape: createCanvasMat(128, 32, function (ctx) {
        ctx.fillStyle = '#E8E4DC'; ctx.fillRect(0, 0, 128, 32);
        ctx.fillStyle = '#CC2E22'; for (let i = 0; i < 128; i += 32) ctx.fillRect(i, 0, 16, 32);
      }, { rx: 6, ry: 1, matProps: { roughness: 0.7, side: THREE.DoubleSide } }),

      vending: createEmissiveCanvasMat(128, 256, function (ctx) {
        ctx.fillStyle = '#DCD8CE'; ctx.fillRect(0, 0, 128, 256);
        ctx.fillStyle = '#FFF5DC'; ctx.fillRect(10, 14, 108, 124);
        const cols = ['#C2382C', '#3474B4', '#448C50', '#D89E2C', '#62528E'];
        for (let r = 0; r < 3; r++) for (let col = 0; col < 6; col++) { ctx.fillStyle = cols[(r * 2 + col) % cols.length]; ctx.fillRect(16 + col * 16, 22 + r * 40, 11, 24); }
        ctx.fillStyle = '#AE342A'; ctx.fillRect(10, 148, 108, 32);
        ctx.fillStyle = '#202224'; ctx.fillRect(14, 192, 100, 44);
      }, 0xFFE6B5, 0.45),

      menuBoard: createEmissiveCanvasMat(256, 128, function (ctx) {
        ctx.fillStyle = '#142632'; ctx.fillRect(0, 0, 256, 128);
        ctx.strokeStyle = '#62DCFF'; ctx.lineWidth = 4; ctx.strokeRect(6, 6, 244, 116);
        ctx.fillStyle = '#D8FAFF'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('DRIFT CAFE', 128, 42);
        ctx.fillStyle = '#8FE4FF'; ctx.font = '15px sans-serif'; ctx.fillText('COFFEE 350   LATTE 420', 128, 76); ctx.fillText('CREPE  500   SODA  300', 128, 102);
      }, 0x35B8EE, 0.7),

      stationSign: createCanvasMat(256, 96, function (ctx) {
        ctx.fillStyle = '#F6F3EA'; ctx.fillRect(0, 0, 256, 96);
        ctx.fillStyle = '#1D4E80'; ctx.fillRect(0, 72, 256, 24);
        ctx.strokeStyle = '#1D4E80'; ctx.lineWidth = 5; ctx.strokeRect(3, 3, 250, 90);
        ctx.fillStyle = '#161C24'; ctx.font = 'bold 25px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('SAKURA VALLEY', 128, 40);
        ctx.fillStyle = '#4E5864'; ctx.font = '13px sans-serif'; ctx.fillText('LOCAL RAIL  ·  ELEV 2.6m', 128, 61);
        ctx.fillStyle = '#FFFFFF'; ctx.font = 'bold 12px sans-serif'; ctx.fillText('< FARMLAND          SUMMIT >', 128, 88);
      }, { clamp: true }),

      noren: new THREE.MeshStandardMaterial({ color: 0x263852, roughness: 0.92, side: THREE.DoubleSide }),
      cable: new THREE.MeshStandardMaterial({ color: 0x202022, roughness: 0.85 }),
      mirrorOrange: new THREE.MeshStandardMaterial({ color: 0xDF6A26, roughness: 0.48 }),
      lanternRed: new THREE.MeshStandardMaterial({ color: 0xDF4634, emissive: 0xFF5522, emissiveIntensity: 0.9, roughness: 0.6 }),
      lanternCream: new THREE.MeshStandardMaterial({ color: 0xF5E6C8, emissive: 0xFFB855, emissiveIntensity: 0.8, roughness: 0.6 }),
      gasRoof: new THREE.MeshStandardMaterial({ color: 0xDFDBD2, roughness: 0.45, metalness: 0.15 }),
      gasAccent: new THREE.MeshStandardMaterial({ color: 0xCC3C24, roughness: 0.45 }),
      tentBlue: new THREE.MeshStandardMaterial({ color: 0x2E5888, roughness: 0.82, side: THREE.DoubleSide }),
      tentRed: new THREE.MeshStandardMaterial({ color: 0xB0342A, roughness: 0.82, side: THREE.DoubleSide }),
      tractorRed: new THREE.MeshStandardMaterial({ color: 0xBE3226, roughness: 0.48, metalness: 0.22 }),
      pojangTarp: new THREE.MeshStandardMaterial({ color: 0xE6521E, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide }),
      tillerBlueBed: new THREE.MeshStandardMaterial({ color: 0x3C607E, roughness: 0.56, metalness: 0.28 }),

      water: (function () {
        const wn = createNormalMapFromHeight(64, 64, function (u, v) {
          return fbm2D(u * 12, v * 12, 404, 3) + Math.sin(u * Math.PI * 8 + v * Math.PI * 4) * 0.14;
        }, 2.1);
        wn.repeat.set(8, 8);
        const wm = new THREE.MeshStandardMaterial({
          color: 0x1E546E, roughness: 0.11, metalness: 0.38,
          normalMap: wn, normalScale: new THREE.Vector2(0.55, 0.55)
        });
        return bindEnvReflection(wm, 1.45);
      })(),

      pineDark: createFoliageTexture(901, '#2D4724', '#1B2D16', '#426034'),
      pineMid: createFoliageTexture(902, '#3D5B2E', '#253A1C', '#567642'),
      treeGreen: createFoliageTexture(903, '#4E6B34', '#2F461F', '#728E4C'),
      bushOlive: createFoliageTexture(904, '#5A6D36', '#364420', '#7E914C'),
      sakuraPink: createFoliageTexture(905, '#EB9FB6', '#C97892', '#F8CEDC'),
      mapleRed: createFoliageTexture(906, '#C24D26', '#822C14', '#E2743B'),
      mapleGold: createFoliageTexture(907, '#CFA032', '#8E681A', '#EAC256'),
      hydrangea: createFoliageTexture(908, '#6B8CC4', '#446296', '#9BB8E8'),
      flowerYellow: createFoliageTexture(909, '#E6C844', '#6E8236', '#F8E478'),
      flowerWhite: createFoliageTexture(910, '#EAE6DC', '#5E7438', '#FFFFFF'),
      bark: new THREE.MeshStandardMaterial({ color: 0x4E3D2E, roughness: 0.96 }),

      rock: (function () {
        const W = 128, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
        const img = ctx.createImageData(W, H);
        const base = hexToRgb('#6E6A62'), dark = hexToRgb('#44413C');
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const u = x / W, v = y / H;
            const n = fbm2D(u * 6, v * 12, 911, 4);
            const strata = Math.sin(v * 26 + n * 5) * 0.5 + 0.5;
            const m = clamp(n * 0.72 + strata * 0.28, 0, 1);
            const i = (y * W + x) * 4;
            img.data[i]     = clamp(lerp(dark[0], base[0], m), 0, 255);
            img.data[i + 1] = clamp(lerp(dark[1], base[1], m), 0, 255);
            img.data[i + 2] = clamp(lerp(dark[2], base[2], m), 0, 255);
            img.data[i + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        return new THREE.MeshStandardMaterial({ map: toTexture(c, 2, 2, true), roughness: 0.94, metalness: 0.02 });
      })(),

      waterfallMat: createCanvasMat(128, 256, function (ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, '#DFF4FA'); g.addColorStop(0.5, '#6EB8CE'); g.addColorStop(1, '#ECFAFD');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256);
        const rng = createRNG(808);
        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.58)' : 'rgba(180,234,248,0.40)';
          ctx.fillRect(rng() * 124, rng() * 256, 2 + rng() * 6, 26 + rng() * 65);
        }
      }, { rx: 1, ry: 2, matProps: { roughness: 0.22, transparent: true, opacity: 0.90, side: THREE.DoubleSide } }),

      gasPylon: createEmissiveCanvasMat(128, 256, function (ctx) {
        ctx.fillStyle = '#E6E2DA'; ctx.fillRect(0, 0, 128, 256);
        ctx.fillStyle = '#C83422'; ctx.fillRect(0, 0, 128, 68);
        ctx.fillStyle = '#FFF'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('TOUGE', 64, 34); ctx.font = 'bold 18px sans-serif'; ctx.fillText('OIL', 64, 58);
        ctx.fillStyle = '#1A1E24'; ctx.fillRect(10, 82, 108, 154);
        ctx.fillStyle = '#FF9C38'; ctx.font = 'bold 24px monospace'; ctx.fillText('168', 64, 126);
        ctx.fillStyle = '#78E888'; ctx.fillText('154', 64, 174); ctx.fillStyle = '#78C8FF'; ctx.fillText('132', 64, 222);
      }, 0xFFDCA8, 0.45),

      busSign: createCanvasMat(128, 128, function (ctx) {
        ctx.fillStyle = '#2B568E'; ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = '#F2EFE6'; ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1E3C66'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BUS', 64, 54); ctx.font = 'bold 18px sans-serif'; ctx.fillText('VALLEY', 64, 84);
      }, { clamp: true }),

      stageTimer: createEmissiveCanvasMat(256, 96, function (ctx) {
        ctx.fillStyle = '#14171C'; ctx.fillRect(0, 0, 256, 96);
        ctx.strokeStyle = '#E84A27'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, 248, 88);
        ctx.fillStyle = '#62FF88'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'center'; ctx.fillText('SS4  02:14.8', 128, 60);
      }, 0x44FF77, 0.75),

      driftYellowPaint: bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xDDA614, roughness: 0.28, metalness: 0.25 }), 1.15),
      truckWhite:       bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xE6E2D8, roughness: 0.34, metalness: 0.06 }), 1.05),
      rallyBluePaint:   bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0x1E549C, roughness: 0.26, metalness: 0.30 }), 1.15),
      pickupRedPaint:   bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xA82E24, roughness: 0.30, metalness: 0.22 }), 1.10),
      pandaWhitePaint:  bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xE2DFD6, roughness: 0.30, metalness: 0.10 }), 1.05),

      bumperGrey:  new THREE.MeshStandardMaterial({ color: 0x262628, roughness: 0.72, metalness: 0.14 }),
      ironDark:    new THREE.MeshStandardMaterial({ color: 0x222326, roughness: 0.62, metalness: 0.45 }),
      carbon:      new THREE.MeshStandardMaterial({ color: 0x1A1B1F, roughness: 0.45, metalness: 0.25 }),
      chrome:      bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xD2D8DE, roughness: 0.18, metalness: 0.88 }), 1.45),
      burntTi:     bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0x768EB8, roughness: 0.24, metalness: 0.82 }), 1.35),
      tire:        new THREE.MeshStandardMaterial({ color: 0x18181A, roughness: 0.88, metalness: 0.04 }),
      rimSilver:   bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xC8CDD4, roughness: 0.24, metalness: 0.82 }), 1.35),
      rimBronze:   bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0x745C3E, roughness: 0.28, metalness: 0.78 }), 1.30),
      rimGold:     bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xC2982E, roughness: 0.26, metalness: 0.82 }), 1.35),
      caliperRed:  bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0xCC2C20, roughness: 0.34, metalness: 0.38 }), 1.05),
      glassTint:   bindEnvReflection(new THREE.MeshStandardMaterial({ color: 0x18222C, roughness: 0.12, metalness: 0.55 }), 1.55),
      cyanInterior:new THREE.MeshStandardMaterial({ color: 0x22AEF5, emissive: 0x1298EC, emissiveIntensity: 1.15, roughness: 0.35 }),
      headlight:   new THREE.MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xFFF5D8, emissiveIntensity: 2.2 }),
      rallyFog:    new THREE.MeshStandardMaterial({ color: 0xFFE680, emissive: 0xFFD040, emissiveIntensity: 2.0 }),
      amberTurn:   new THREE.MeshStandardMaterial({ color: 0xFFA228, emissive: 0xFF8811, emissiveIntensity: 1.4 }),
      taillight:   new THREE.MeshStandardMaterial({ color: 0xFF2B1C, emissive: 0xFF1E10, emissiveIntensity: 2.0 }),
      warmWindow:  new THREE.MeshStandardMaterial({ color: 0xFFE3B2, emissive: 0xFFA94D, emissiveIntensity: 1.1, roughness: 0.35 }),
      backfire:    new THREE.MeshBasicMaterial({ color: 0x78C8FF, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
      headBeam: (function () {
        const bc = makeCanvas(128, 64), bctx = bc.getContext('2d');
        const g = bctx.createRadialGradient(12, 32, 2, 54, 32, 62);
        g.addColorStop(0, 'rgba(255, 244, 210, 0.45)'); g.addColorStop(0.45, 'rgba(255, 240, 200, 0.14)'); g.addColorStop(1, 'rgba(255, 240, 200, 0)');
        bctx.fillStyle = g; bctx.fillRect(0, 0, 128, 64);
        const tex = releaseCanvasOnUpload(new THREE.CanvasTexture(bc));
        tex.encoding = THREE.sRGBEncoding; tex.needsUpdate = true;
        return new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.36, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      })(),
      shadowTex: createContactShadowTexture(0.76)
    };

    return { MAT, createNormalMapFromHeight };
  }

  MRC.Materials = { createMaterials };
})(window.MRC);
