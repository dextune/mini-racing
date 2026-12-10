/**
 * Core Math, Deterministic PRNG, 2D Value/FBM Noise, C1/C2 Spline Helpers,
 * Zero-GC Frame Scratch MathPool & Auto-Releasing WebGL CanvasTexture Factory
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const PI = Math.PI;
  const TAU = Math.PI * 2;

  function createRNG(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2D(x, y, seed) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise2D(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (hash2D(xi, yi, seed) * (1 - u) + hash2D(xi + 1, yi, seed) * u) * (1 - v) +
           (hash2D(xi, yi + 1, seed) * (1 - u) + hash2D(xi + 1, yi + 1, seed) * u) * v;
  }

  function fbm2D(x, y, seed, octaves) {
    let val = 0, amp = 0.5, freq = 1;
    for (let i = 0; i < octaves; i++) {
      val += amp * valueNoise2D(x * freq, y * freq, seed + i * 31);
      freq *= 2.02; amp *= 0.5;
    }
    return val;
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function damp(cur, target, lambda, dt) {
    return dt <= 0 ? cur : cur + (target - cur) * (1 - Math.exp(-lambda * dt));
  }

  function angleWrap(rad) {
    let a = (rad + PI) % TAU;
    if (a < 0) a += TAU;
    return a - PI;
  }

  function lerpAngle(a, b, t) {
    return a + angleWrap(b - a) * t;
  }

  function dampAngle(cur, target, lambda, dt) {
    return angleWrap(cur + angleWrap(target - cur) * (1 - Math.exp(-lambda * dt)));
  }

  function quinticSmooth(t) {
    const c = clamp(t, 0, 1);
    return c * c * c * (c * (c * 6 - 15) + 10);
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / Math.max(edge1 - edge0, 1e-5), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function cubicHermite(p0, v0, p1, v1, span, u) {
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p0 +
           (u3 - 2 * u2 + u) * (v0 * span) +
           (-2 * u3 + 3 * u2) * p1 +
           (u3 - u2) * (v1 * span);
  }

  function localToWorldXZ(ox, oz, rotY, lx, lz) {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    return { x: ox + lx * c + lz * s, z: oz - lx * s + lz * c };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function releaseCanvasOnUpload(tex) {
    tex.onUpdate = function () {
      if (tex.image && tex.image.width > 1) {
        tex.image.width = 1;
        tex.image.height = 1;
      }
      tex.onUpdate = null;
    };
    return tex;
  }

  function toTexture(canvas, rx, ry, isColor, clampEdge) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (rx || ry) tex.repeat.set(rx || 1, ry || 1);
    if (isColor) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 2;
    tex.needsUpdate = true;
    return releaseCanvasOnUpload(tex);
  }

  function enableShadows(obj, cast, receive) {
    obj.traverse(function (c) {
      if (c.isMesh) { c.castShadow = cast !== false; c.receiveShadow = receive !== false; }
    });
    return obj;
  }

  function freezeStaticObject(obj) {
    obj.traverse(function (c) {
      c.updateMatrix();
      c.matrixAutoUpdate = false;
    });
    return obj;
  }

  // Zero-GC Frame Scratch MathPool (rewound once per frame in animate())
  let _banks = null;
  const _cursors = { v3: 0, quat: 0, mat4: 0, euler: 0, color: 0 };
  const _sizes = { v3: 96, quat: 32, mat4: 32, euler: 24, color: 24 };

  function ensurePool() {
    if (_banks) return;
    _banks = { v3: [], quat: [], mat4: [], euler: [], color: [] };
    for (let i = 0; i < _sizes.v3; i++) _banks.v3.push(new THREE.Vector3());
    for (let i = 0; i < _sizes.quat; i++) _banks.quat.push(new THREE.Quaternion());
    for (let i = 0; i < _sizes.mat4; i++) _banks.mat4.push(new THREE.Matrix4());
    for (let i = 0; i < _sizes.euler; i++) _banks.euler.push(new THREE.Euler());
    for (let i = 0; i < _sizes.color; i++) _banks.color.push(new THREE.Color());
  }

  const MathPool = {
    resetFrame: function () {
      _cursors.v3 = 0; _cursors.quat = 0; _cursors.mat4 = 0; _cursors.euler = 0; _cursors.color = 0;
    },
    v3: function (x, y, z) {
      ensurePool();
      const v = _banks.v3[(_cursors.v3++) % _sizes.v3];
      return v.set(x || 0, y || 0, z || 0);
    },
    quat: function () {
      ensurePool();
      return _banks.quat[(_cursors.quat++) % _sizes.quat].identity();
    },
    mat4: function () {
      ensurePool();
      return _banks.mat4[(_cursors.mat4++) % _sizes.mat4].identity();
    },
    euler: function (x, y, z, order) {
      ensurePool();
      return _banks.euler[(_cursors.euler++) % _sizes.euler].set(x || 0, y || 0, z || 0, order || 'XYZ');
    },
    color: function (hex) {
      ensurePool();
      return _banks.color[(_cursors.color++) % _sizes.color].set(hex !== undefined ? hex : 0xffffff);
    }
  };

  MRC.Math = {
    PI, TAU,
    createRNG, hash2D, valueNoise2D, fbm2D,
    hexToRgb, lerp, clamp, damp, angleWrap, lerpAngle, dampAngle,
    quinticSmooth, smoothstep, cubicHermite, localToWorldXZ,
    makeCanvas, releaseCanvasOnUpload, toTexture, enableShadows, freezeStaticObject
  };
  MRC.MathPool = MathPool;
})(window.MRC);
