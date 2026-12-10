/**
 * Stage 7 v2 — Cached Multi-Bounce HDRI Sky Probe & Zero-Overdraw Split Tunnel/Exterior `PointGlowManager` (`MRC.Lighting`):
 * - Lazy-cached 6-face `128x128` HDRI Sky `CubeTexture` per mood (`0.00ms` instant mood switch after first visit,
 *   deterministically shrinking all 6 2D canvases to `1x1` on GPU upload).
 * - Split **Tunnel Sodium Emitters (`alwaysOn: true`, 6 lamps)** vs **Exterior Emitters (`alwaysOn: false`)**:
 *   In `DAYLIGHT`, `extConeInst.visible = false` and `extPoolInst.visible = false` (**0 vertex/fragment work**!).
 * - Zero-copy r128 `computeInstancedBoundingSphere` enabled on all glow `InstancedMesh`es (`frustumCulled = true`).
 * - Volumetric quality tier synced with `FX: FAST` / `FX: ULTRA`:
 *   In `FX: FAST` (default), God-Rays & exterior air cones are hidden (`visible = false`, **0 fullscreen alpha overdraw**)
 *   while keeping rich wet-asphalt ground light pools active in `SUNSET / RAIN NIGHT / MIST` and tunnel lamps on!
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const PRESETS = {
    'DAYLIGHT': {
      skyZen: [0.18, 0.43, 0.79], skyHor: [0.75, 0.84, 0.93],
      mieCol: [1.0, 0.96, 0.86], mieStr: 0.36, sunDisc: 2.1,
      cloudCol: [0.97, 0.98, 1.0], cloudShad: [0.68, 0.76, 0.86], cloudCov: 0.42,
      gndRoad: [0.22, 0.24, 0.26], gndTurf: [0.24, 0.31, 0.19], bounce: 0.34,
      nightBounce: [0.0, 0.0, 0.0],
      godRayOp: 0.11, godRayHex: 0xFFF4D8,
      extGain: 0.0, tunnelGain: 1.0, wetness: 0.05
    },
    'SUNSET': {
      skyZen: [0.18, 0.20, 0.42], skyHor: [0.90, 0.50, 0.30],
      mieCol: [1.0, 0.62, 0.26], mieStr: 0.92, sunDisc: 2.5,
      cloudCol: [1.0, 0.68, 0.42], cloudShad: [0.36, 0.24, 0.34], cloudCov: 0.50,
      gndRoad: [0.20, 0.16, 0.17], gndTurf: [0.22, 0.17, 0.13], bounce: 0.42,
      nightBounce: [0.16, 0.09, 0.04],
      godRayOp: 0.26, godRayHex: 0xFF9D4D,
      extGain: 0.82, tunnelGain: 1.0, wetness: 0.18
    },
    'RAIN NIGHT': {
      skyZen: [0.025, 0.04, 0.085], skyHor: [0.075, 0.115, 0.185],
      mieCol: [0.30, 0.42, 0.62], mieStr: 0.24, sunDisc: 0.38,
      cloudCol: [0.09, 0.14, 0.22], cloudShad: [0.03, 0.045, 0.08], cloudCov: 0.78,
      gndRoad: [0.04, 0.055, 0.085], gndTurf: [0.03, 0.045, 0.055], bounce: 0.20,
      nightBounce: [0.26, 0.17, 0.08],
      godRayOp: 0.0, godRayHex: 0x6F90BA,
      extGain: 1.0, tunnelGain: 1.08, wetness: 0.92
    },
    'MIST': {
      skyZen: [0.46, 0.55, 0.64], skyHor: [0.68, 0.75, 0.80],
      mieCol: [0.90, 0.95, 0.98], mieStr: 0.64, sunDisc: 0.82,
      cloudCol: [0.80, 0.85, 0.88], cloudShad: [0.62, 0.68, 0.73], cloudCov: 0.80,
      gndRoad: [0.24, 0.27, 0.30], gndTurf: [0.24, 0.30, 0.26], bounce: 0.30,
      nightBounce: [0.07, 0.07, 0.07],
      godRayOp: 0.18, godRayHex: 0xE6F2F8,
      extGain: 0.86, tunnelGain: 1.0, wetness: 0.45
    }
  };

  function hash3(ix, iy, iz) {
    let n = (ix * 15731 + iy * 789221 + iz * 1376312589) | 0;
    n = (n << 13) ^ n;
    return 1.0 - ((n * (n * n * 15731 + 789221) + 1376312589) & 0x7fffffff) / 1073741824.0;
  }

  function noise3(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
    const lerp = MRC.Math.lerp;
    const x00 = lerp(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), ux);
    const x10 = lerp(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), ux);
    const x01 = lerp(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), ux);
    const x11 = lerp(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), ux);
    return 0.5 + 0.5 * lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
  }

  function fbm3(x, y, z) {
    return 0.58 * noise3(x, y, z) + 0.28 * noise3(x * 2.1 + 9.3, y * 2.1 + 4.7, z * 2.1 + 13.1) + 0.14 * noise3(x * 4.3, y * 4.3, z * 4.3);
  }

  function buildHDRISkyCube(label, sunDir) {
    const p = PRESETS[label] || PRESETS['DAYLIGHT'];
    const { clamp, lerp, smoothstep, makeCanvas } = MRC.Math;
    const SIZE = 96; // Crisp reflection probe, 44% faster build than 128x128
    const faces = new Array(6);
    const sdx = -sunDir.x, sdy = sunDir.y, sdz = sunDir.z;

    for (let face = 0; face < 6; face++) {
      const canvas = makeCanvas(SIZE, SIZE);
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(SIZE, SIZE);
      const d = img.data;

      for (let py = 0; py < SIZE; py++) {
        const v = 1.0 - ((py + 0.5) / SIZE) * 2.0;
        for (let px = 0; px < SIZE; px++) {
          const u = ((px + 0.5) / SIZE) * 2.0 - 1.0;
          let rx = 0, ry = 0, rz = 0;
          if (face === 0) { rx = 1; ry = v; rz = -u; }
          else if (face === 1) { rx = -1; ry = v; rz = u; }
          else if (face === 2) { rx = u; ry = 1; rz = -v; }
          else if (face === 3) { rx = u; ry = -1; rz = v; }
          else if (face === 4) { rx = u; ry = v; rz = 1; }
          else { rx = -u; ry = v; rz = -1; }

          const inv = 1.0 / Math.sqrt(rx * rx + ry * ry + rz * rz);
          const dx = rx * inv, dy = ry * inv, dz = rz * inv;
          const sunDot = clamp(dx * sdx + dy * sdy + dz * sdz, -1, 1);
          const sunPos = Math.max(sunDot, 0);
          let r = 0, g = 0, b = 0;

          if (dy >= -0.02) {
            const upT = clamp(dy, 0, 1);
            const rayT = Math.pow(upT, 0.52);
            r = lerp(p.skyHor[0], p.skyZen[0], rayT);
            g = lerp(p.skyHor[1], p.skyZen[1], rayT);
            b = lerp(p.skyHor[2], p.skyZen[2], rayT);

            const horBand = Math.exp(-upT * 5.0);
            const mie = p.mieStr * (horBand * (0.28 + 0.72 * sunPos * sunPos) + Math.pow(sunPos, 5.0) * 0.52 + Math.pow(sunPos, 24.0) * 0.62);
            r += p.mieCol[0] * mie; g += p.mieCol[1] * mie; b += p.mieCol[2] * mie;

            if (upT > 0.04) {
              const proj = 1.75 / (upT + 0.22);
              const cn = fbm3(dx * proj * 0.85, upT * 1.4, dz * proj * 0.85);
              const thr = 1.0 - p.cloudCov;
              const cm = smoothstep(thr - 0.14, thr + 0.24, cn) * smoothstep(0.04, 0.24, upT);
              if (cm > 0.002) {
                const lit = clamp(0.44 + 0.56 * sunPos + 0.22 * Math.pow(sunPos, 6), 0, 1);
                r = lerp(r, lerp(p.cloudShad[0], p.cloudCol[0], lit), cm * 0.80);
                g = lerp(g, lerp(p.cloudShad[1], p.cloudCol[1], lit), cm * 0.80);
                b = lerp(b, lerp(p.cloudShad[2], p.cloudCol[2], lit), cm * 0.80);
              }
            }

            const disc = smoothstep(0.9962, 0.9992, sunDot) * p.sunDisc + Math.pow(sunPos, 92) * (p.sunDisc * 0.40);
            r += p.mieCol[0] * disc; g += p.mieCol[1] * disc; b += p.mieCol[2] * disc;
          } else {
            const downT = clamp(-dy, 0, 1);
            const pn = noise3(dx * 5.5, dy * 3.0, dz * 5.5);
            const rm = smoothstep(0.42, 0.62, pn);
            const gr = lerp(p.gndTurf[0], p.gndRoad[0], rm);
            const gg = lerp(p.gndTurf[1], p.gndRoad[1], rm);
            const gb = lerp(p.gndTurf[2], p.gndRoad[2], rm);
            const reflSun = clamp(dx * sdx + (-dy) * sdy + dz * sdz, 0, 1);
            const glint = Math.pow(reflSun, lerp(8, 26, p.wetness)) * (0.18 + 0.55 * p.wetness) * rm;
            const sod = (0.4 + 0.6 * pn) * (1 - 0.35 * downT);

            r = gr + lerp(p.skyHor[0], p.skyZen[0], 0.45) * p.bounce * 0.45 + p.mieCol[0] * glint + p.nightBounce[0] * sod;
            g = gg + lerp(p.skyHor[1], p.skyZen[1], 0.45) * p.bounce * 0.45 + p.mieCol[1] * glint + p.nightBounce[1] * sod;
            b = gb + lerp(p.skyHor[2], p.skyZen[2], 0.45) * p.bounce * 0.45 + p.mieCol[2] * glint + p.nightBounce[2] * sod;

            const fogMix = Math.exp(-downT * 4.4);
            r = lerp(r, p.skyHor[0], fogMix);
            g = lerp(g, p.skyHor[1], fogMix);
            b = lerp(b, p.skyHor[2], fogMix);
          }

          r = r / (1 + r * 0.24); g = g / (1 + g * 0.24); b = b / (1 + b * 0.24);
          const idx = (py * SIZE + px) * 4;
          d[idx]     = clamp(Math.round(Math.pow(clamp(r, 0, 1), 0.92) * 255), 0, 255);
          d[idx + 1] = clamp(Math.round(Math.pow(clamp(g, 0, 1), 0.92) * 255), 0, 255);
          d[idx + 2] = clamp(Math.round(Math.pow(clamp(b, 0, 1), 0.92) * 255), 0, 255);
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      faces[face] = canvas;
    }

    const cube = new THREE.CubeTexture(faces);
    cube.encoding = THREE.sRGBEncoding;
    cube.needsUpdate = true;
    cube.onUpdate = function () {
      for (let f = 0; f < 6; f++) {
        faces[f].width = 1;
        faces[f].height = 1;
      }
      cube.onUpdate = null;
    };
    return cube;
  }

  function createLightingSystem(engine) {
    const { scene } = engine;
    const { clamp, makeCanvas, releaseCanvasOnUpload } = MRC.Math;

    let volumetricUltra = false; // Default false in FX: FAST -> 0 God-Ray / air-cone overdraw!
    let currentMoodLabel = 'DAYLIGHT';

    // 1. Lean 5-Shaft Solar God-Ray System (Active ONLY in FX: ULTRA when godRayOp > 0)
    const shaftCount = 5;
    const pos = new Float32Array(shaftCount * 4 * 3);
    const nrm = new Float32Array(shaftCount * 4 * 3);
    const uvs = new Float32Array(shaftCount * 4 * 2);
    const seeds = new Float32Array(shaftCount * 4);
    const idxArr = new Uint16Array(shaftCount * 6);
    let vc = 0, ic = 0;

    for (let s = 0; s < shaftCount; s++) {
      const rad = 28 + s * 11;
      const th = s * 2.39996323;
      const cx = Math.cos(th) * rad, cz = Math.sin(th) * rad;
      const hw = 6.5 + (s % 3) * 2.4, bLen = 68, y0 = 2.0;
      const ang = th + Math.PI * 0.35;
      const dx = Math.cos(ang) * hw, dz = Math.sin(ang) * hw;
      const nx = -Math.sin(ang), nz = Math.cos(ang);
      const baseV = vc;
      const vx = [cx - dx, cx + dx, cx + dx * 0.76, cx - dx * 0.76];
      const vy = [y0, y0, y0 + bLen, y0 + bLen];
      const vz = [cz - dz, cz + dz, cz + dz * 0.76, cz - dz * 0.76];
      const vu = [0, 1, 1, 0], vv = [0, 0, 1, 1];
      for (let k = 0; k < 4; k++) {
        pos[vc * 3] = vx[k]; pos[vc * 3 + 1] = vy[k]; pos[vc * 3 + 2] = vz[k];
        nrm[vc * 3] = nx;    nrm[vc * 3 + 1] = 0;     nrm[vc * 3 + 2] = nz;
        uvs[vc * 2] = vu[k]; uvs[vc * 2 + 1] = vv[k];
        seeds[vc] = (s * 0.618) % 1.0;
        vc++;
      }
      idxArr[ic++] = baseV; idxArr[ic++] = baseV + 1; idxArr[ic++] = baseV + 2;
      idxArr[ic++] = baseV; idxArr[ic++] = baseV + 2; idxArr[ic++] = baseV + 3;
    }

    const godGeo = new THREE.BufferGeometry();
    godGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    godGeo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    godGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    godGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    godGeo.setIndex(new THREE.BufferAttribute(idxArr, 1));

    const godUniforms = {
      uColor: { value: new THREE.Color(0xFFF4D8) },
      uOpacity: { value: 0.11 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
      uTime: { value: 0.0 }
    };

    const godMat = new THREE.ShaderMaterial({
      uniforms: godUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: [
        'attribute float aSeed;',
        'varying vec2 vUv;',
        'varying vec3 vWorldPos;',
        'varying vec3 vWorldNormal;',
        'varying float vSeed;',
        'void main() {',
        '  vUv = uv; vSeed = aSeed;',
        '  vec4 wp = modelMatrix * vec4(position, 1.0);',
        '  vWorldPos = wp.xyz;',
        '  vWorldNormal = normalize(mat3(modelMatrix) * normal);',
        '  gl_Position = projectionMatrix * viewMatrix * wp;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor;',
        'uniform float uOpacity;',
        'uniform vec3 uSunDir;',
        'uniform float uTime;',
        'varying vec2 vUv;',
        'varying vec3 vWorldPos;',
        'varying vec3 vWorldNormal;',
        'varying float vSeed;',
        'void main() {',
        '  vec3 toCam = cameraPosition - vWorldPos;',
        '  float dist = length(toCam);',
        '  vec3 viewDir = toCam / max(dist, 0.001);',
        '  float angleFade = smoothstep(0.08, 0.55, abs(dot(normalize(vWorldNormal), viewDir)));',
        '  float lat = pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265), 2.3);',
        '  float lon = smoothstep(0.0, 0.24, vUv.y) * pow(1.0 - smoothstep(0.18, 1.0, vUv.y), 1.35);',
        '  float sunAlign = clamp(dot(-viewDir, normalize(uSunDir)), -1.0, 1.0);',
        '  float phase = 0.35 + 0.65 * pow(max(sunAlign * 0.5 + 0.5, 0.0), 2.2);',
        '  float distFade = smoothstep(12.0, 32.0, dist) * (1.0 - smoothstep(125.0, 195.0, dist));',
        '  float a = uOpacity * angleFade * lat * lon * phase * distFade * (0.85 + 0.15 * sin(uTime * 0.4 + vSeed * 6.28));',
        '  if (a < 0.002) discard;',
        '  gl_FragColor = vec4(uColor * a, a);',
        '}'
      ].join('\n')
    });

    const godRayMesh = new THREE.Mesh(godGeo, godMat);
    godRayMesh.visible = false; // Off in default FX: FAST
    godRayMesh.frustumCulled = false;
    godRayMesh.renderOrder = 16;
    godRayMesh.userData.dynamic = true;
    godRayMesh.userData.allowNoCull = true;
    godRayMesh.userData.skipBatch = true;
    scene.add(godRayMesh);

    // 2. Split Tunnel vs Exterior GPU-Batched PointGlowManager (0 THREE.PointLights!)
    const tunnelEmitters = [];
    const extEmitters = [];
    let tunnelConeInst = null, tunnelPoolInst = null;
    let extConeInst = null, extPoolInst = null;

    function registerPointGlow(opts) {
      const rec = {
        x: opts.x,
        y: opts.y,
        z: opts.z,
        groundY: opts.groundY !== undefined ? opts.groundY : Math.max(0, opts.y - (opts.coneHeight || 4.0)),
        color: new THREE.Color(opts.colorHex !== undefined ? opts.colorHex : 0xFFD694),
        radius: opts.radius || 5.2,
        coneHeight: opts.coneHeight !== undefined ? opts.coneHeight : 4.2,
        intensity: opts.intensity !== undefined ? opts.intensity : 1.0
      };
      if (opts.alwaysOn || opts.zone === 'tunnel') tunnelEmitters.push(rec);
      else extEmitters.push(rec);
    }

    function buildConeGradientTex() {
      const c = makeCanvas(32, 128), ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 0.42)');
      g.addColorStop(0.25, 'rgba(255, 248, 230, 0.20)');
      g.addColorStop(0.75, 'rgba(255, 235, 200, 0.05)');
      g.addColorStop(1.0, 'rgba(255, 225, 180, 0.0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 128);
      const tex = releaseCanvasOnUpload(new THREE.CanvasTexture(c));
      tex.encoding = THREE.sRGBEncoding; tex.needsUpdate = true;
      return tex;
    }

    function buildPoolRadialTex() {
      const c = makeCanvas(128, 128), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
      g.addColorStop(0.35, 'rgba(255, 244, 220, 0.42)');
      g.addColorStop(0.72, 'rgba(255, 225, 185, 0.11)');
      g.addColorStop(1.0, 'rgba(255, 210, 160, 0.0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
      const tex = releaseCanvasOnUpload(new THREE.CanvasTexture(c));
      tex.encoding = THREE.sRGBEncoding; tex.needsUpdate = true;
      return tex;
    }

    const _d = new THREE.Object3D();
    const _col = new THREE.Color();

    function populatePair(list, coneGeo, coneMat, poolGeo, poolMat, namePrefix) {
      if (!list.length) return { cone: null, pool: null };
      const N = list.length;
      const cInst = new THREE.InstancedMesh(coneGeo, coneMat, N);
      const pInst = new THREE.InstancedMesh(poolGeo, poolMat, N);
      cInst.name = namePrefix + 'VolumetricCones';
      pInst.name = namePrefix + 'GroundPools';
      cInst.renderOrder = 14;
      pInst.renderOrder = 3;
      cInst.matrixAutoUpdate = false;
      pInst.matrixAutoUpdate = false;
      cInst.userData.dynamic = true;
      pInst.userData.dynamic = true;
      cInst.userData.skipBatch = true;
      pInst.userData.skipBatch = true;

      for (let i = 0; i < N; i++) {
        const em = list[i];
        const cr = em.radius * 0.52;
        _d.position.set(em.x, em.y, em.z);
        _d.rotation.set(0, 0, 0);
        _d.scale.set(cr, Math.max(0.6, em.coneHeight), cr);
        _d.updateMatrix();
        cInst.setMatrixAt(i, _d.matrix);

        _d.position.set(em.x, em.groundY + 0.135, em.z);
        _d.scale.set(em.radius, 1, em.radius);
        _d.updateMatrix();
        pInst.setMatrixAt(i, _d.matrix);

        _col.copy(em.color).multiplyScalar(clamp(em.intensity, 0, 1.35));
        cInst.setColorAt(i, _col);
        pInst.setColorAt(i, _col);
      }
      cInst.instanceMatrix.needsUpdate = true;
      pInst.instanceMatrix.needsUpdate = true;
      if (cInst.instanceColor) cInst.instanceColor.needsUpdate = true;
      if (pInst.instanceColor) pInst.instanceColor.needsUpdate = true;
      cInst.updateMatrix();
      pInst.updateMatrix();

      // Enable exact r128 world boundingSphere frustum culling!
      MRC.Batcher.computeInstancedBoundingSphere(cInst);
      MRC.Batcher.computeInstancedBoundingSphere(pInst);
      scene.add(cInst, pInst);
      return { cone: cInst, pool: pInst };
    }

    function buildPointGlowBatches() {
      const conePart = new THREE.CylinderGeometry(0.08, 0.40, 1.0, 10, 1, true);
      conePart.translate(0, -0.5, 0);
      const haloPart = new THREE.SphereGeometry(0.14, 7, 5);
      const hUv = haloPart.attributes.uv;
      for (let i = 0; i < hUv.count; i++) hUv.setXY(i, 0.5, 0.96);
      const mergedCone = MRC.Batcher.mergeBufferGeometries([conePart, haloPart], true, true, false);

      const coneMat = new THREE.MeshBasicMaterial({
        map: buildConeGradientTex(), transparent: true, opacity: 0.72,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
      });
      const poolGeo = new THREE.PlaneGeometry(1, 1);
      poolGeo.rotateX(-Math.PI / 2);
      const poolMat = new THREE.MeshBasicMaterial({
        map: buildPoolRadialTex(), transparent: true, opacity: 0.72,
        depthWrite: false, blending: THREE.AdditiveBlending
      });

      const tPair = populatePair(tunnelEmitters, mergedCone, coneMat, poolGeo, poolMat, 'TunnelGlow');
      tunnelConeInst = tPair.cone;
      tunnelPoolInst = tPair.pool;

      const ePair = populatePair(extEmitters, mergedCone, coneMat, poolGeo, poolMat, 'PointGlow');
      extConeInst = ePair.cone;
      extPoolInst = ePair.pool;

      syncVisibility();
    }

    function syncVisibility() {
      const p = PRESETS[currentMoodLabel] || PRESETS['DAYLIGHT'];
      const extActive = p.extGain > 0.02;

      // Exterior lamps: 0 draw calls in DAYLIGHT! In FAST mode at night/sunset, keep ground pools but skip air-cone overdraw!
      if (extPoolInst) extPoolInst.visible = extActive;
      if (extConeInst) extConeInst.visible = extActive && volumetricUltra;

      // Dark Mountain Tunnel sodium lamps: ground pools always on; cones on in ULTRA or night
      if (tunnelPoolInst) tunnelPoolInst.visible = true;
      if (tunnelConeInst) tunnelConeInst.visible = volumetricUltra || extActive;

      godRayMesh.visible = volumetricUltra && p.godRayOp > 0.005;
    }

    function setVolumetricQuality(isUltra) {
      volumetricUltra = !!isUltra;
      syncVisibility();
    }

    const _upAxis = new THREE.Vector3(0, 1, 0);
    const _sunDir = new THREE.Vector3(24, 34, 18).normalize();
    const hdriCache = {};

    function getCachedHDRICube(label, sunDir) {
      if (!hdriCache[label]) {
        const c = buildHDRISkyCube(label, sunDir);
        c.userData = { cachedHDRI: true };
        hdriCache[label] = c;
      }
      return hdriCache[label];
    }

    function applyMood(moodObj) {
      currentMoodLabel = (moodObj && moodObj.label) || 'DAYLIGHT';
      const p = PRESETS[currentMoodLabel] || PRESETS['DAYLIGHT'];
      const off = (moodObj && moodObj.sunOff) || [24, 34, 18];
      _sunDir.set(off[0], off[1], off[2]).normalize();

      engine.setEnvCube(getCachedHDRICube(currentMoodLabel, _sunDir));

      godUniforms.uColor.value.setHex(p.godRayHex);
      godUniforms.uOpacity.value = p.godRayOp;
      godUniforms.uSunDir.value.copy(_sunDir);
      godRayMesh.quaternion.setFromUnitVectors(_upAxis, _sunDir);

      syncVisibility();
    }

    let elapsed = 0;
    function update(dt, focusPos) {
      if (!godRayMesh.visible) return;
      elapsed += dt;
      godUniforms.uTime.value = elapsed;
      if (focusPos) godRayMesh.position.set(focusPos.x * 0.45, 0, focusPos.z * 0.45);
    }

    engine.setEnvCube(getCachedHDRICube('DAYLIGHT', _sunDir));
    godRayMesh.quaternion.setFromUnitVectors(_upAxis, _sunDir);

    return {
      registerPointGlow,
      buildPointGlowBatches,
      setVolumetricQuality,
      applyMood,
      update,
      getEmitterCount: function () { return tunnelEmitters.length + extEmitters.length; }
    };
  }

  MRC.Lighting = { createLightingSystem, buildHDRISkyCube };
})(window.MRC);
