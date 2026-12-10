/**
 * Canonical ResourceRegistry (`MRC.Registry`):
 * - Deduplicates BufferGeometries, MeshStandardMaterials, MeshBasicMaterials & CanvasTextures
 *   by canonical parameter signature so identical dimensions/colors share 1 GPU VBO / Shader.
 * - Automatically strips dead `uv`/`color` attributes on untextured primitives.
 * - Automatically releases 2D CPU canvas bitmaps (1x1) upon GPU upload.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const geoCache = new Map();
  const stdMatCache = new Map();
  const basicMatCache = new Map();
  const texCache = new Map();

  function q(n) {
    return typeof n === 'number' ? Math.round(n * 10000) / 10000 : n;
  }

  function pruneAttributes(geo, keepUV, keepColor) {
    if (!keepUV && geo.attributes.uv) geo.deleteAttribute('uv');
    if (!keepColor && geo.attributes.color) geo.deleteAttribute('color');
    return geo;
  }

  function getGeo(key, factoryFn) {
    let g = geoCache.get(key);
    if (!g) {
      g = factoryFn();
      g.computeBoundingSphere();
      g.userData.registryShared = true;
      geoCache.set(key, g);
    }
    return g;
  }

  function boxGeo(w, h, d, keepUV) {
    const uv = keepUV !== false;
    const key = 'box|' + q(w) + '|' + q(h) + '|' + q(d) + '|' + (uv ? 1 : 0);
    return getGeo(key, function () {
      return pruneAttributes(new THREE.BoxGeometry(w, h, d), uv, false);
    });
  }

  function cylGeo(rt, rb, h, segs, openEnded, keepUV) {
    const s = segs || 8, oe = !!openEnded, uv = keepUV !== false;
    const key = 'cyl|' + q(rt) + '|' + q(rb) + '|' + q(h) + '|' + s + '|' + (oe ? 1 : 0) + '|' + (uv ? 1 : 0);
    return getGeo(key, function () {
      return pruneAttributes(new THREE.CylinderGeometry(rt, rb, h, s, 1, oe), uv, false);
    });
  }

  function coneGeo(r, h, segs, keepUV) {
    const s = segs || 8, uv = keepUV !== false;
    const key = 'cone|' + q(r) + '|' + q(h) + '|' + s + '|' + (uv ? 1 : 0);
    return getGeo(key, function () {
      return pruneAttributes(new THREE.ConeGeometry(r, h, s), uv, false);
    });
  }

  function sphereGeo(r, ws, hs, keepUV) {
    const w = ws || 8, h = hs || 6, uv = keepUV !== false;
    const key = 'sph|' + q(r) + '|' + w + '|' + h + '|' + (uv ? 1 : 0);
    return getGeo(key, function () {
      return pruneAttributes(new THREE.SphereGeometry(r, w, h), uv, false);
    });
  }

  function torusGeo(r, tube, rs, ts, arc) {
    const a = arc !== undefined ? arc : Math.PI * 2;
    const key = 'tor|' + q(r) + '|' + q(tube) + '|' + (rs || 8) + '|' + (ts || 16) + '|' + q(a);
    return getGeo(key, function () {
      return new THREE.TorusGeometry(r, tube, rs || 8, ts || 16, a);
    });
  }

  function planeGeo(w, h, horiz) {
    const key = 'pln|' + q(w) + '|' + q(h) + '|' + (horiz ? 1 : 0);
    return getGeo(key, function () {
      const g = new THREE.PlaneGeometry(w, h);
      if (horiz) g.rotateX(-Math.PI / 2);
      return g;
    });
  }

  function ringGeo(ri, ro, segs, horiz) {
    const key = 'rng|' + q(ri) + '|' + q(ro) + '|' + (segs || 20) + '|' + (horiz ? 1 : 0);
    return getGeo(key, function () {
      const g = new THREE.RingGeometry(ri, ro, segs || 20);
      if (horiz) g.rotateX(-Math.PI / 2);
      return g;
    });
  }

  function dodecaGeo(r, detail) {
    const key = 'dod|' + q(r) + '|' + (detail || 0);
    return getGeo(key, function () {
      return new THREE.DodecahedronGeometry(r, detail || 0);
    });
  }

  function getStdMat(colorHex, roughness, metalness, doubleSided, emissiveHex, emissiveInt) {
    const r = roughness !== undefined ? roughness : 0.82;
    const m = metalness !== undefined ? metalness : 0.0;
    const ds = !!doubleSided;
    const em = emissiveHex || 0x000000;
    const ei = emissiveInt || 0.0;
    const key = colorHex + '|' + r.toFixed(2) + '|' + m.toFixed(2) + '|' + (ds ? 1 : 0) + '|' + em + '|' + ei.toFixed(2);
    let mat = stdMatCache.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: r,
        metalness: m,
        emissive: em,
        emissiveIntensity: ei,
        side: ds ? THREE.DoubleSide : THREE.FrontSide
      });
      stdMatCache.set(key, mat);
    }
    return mat;
  }

  function getBasicMat(colorHex, opacity, additive, doubleSided, mapTex) {
    const op = opacity !== undefined ? opacity : 1.0;
    const add = !!additive;
    const ds = !!doubleSided;
    const tid = mapTex ? mapTex.uuid : 'none';
    const key = colorHex + '|' + op.toFixed(2) + '|' + (add ? 1 : 0) + '|' + (ds ? 1 : 0) + '|' + tid;
    let mat = basicMatCache.get(key);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        map: mapTex || null,
        transparent: op < 1.0 || add || !!mapTex,
        opacity: op,
        depthWrite: !(op < 1.0 || add),
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: ds ? THREE.DoubleSide : THREE.FrontSide
      });
      basicMatCache.set(key, mat);
    }
    return mat;
  }

  function getProceduralTex(key, w, h, drawFn, rx, ry, isColor, clampEdge) {
    let tex = texCache.get(key);
    if (!tex) {
      const c = MRC.Math.makeCanvas(w, h);
      drawFn(c.getContext('2d'), w, h);
      tex = MRC.Math.toTexture(c, rx, ry, isColor, clampEdge);
      texCache.set(key, tex);
    }
    return tex;
  }

  function disposeAll() {
    geoCache.forEach(function (g) { g.dispose(); });
    stdMatCache.forEach(function (m) { m.dispose(); });
    basicMatCache.forEach(function (m) { m.dispose(); });
    texCache.forEach(function (t) { t.dispose(); });
    geoCache.clear(); stdMatCache.clear(); basicMatCache.clear(); texCache.clear();
  }

  function getStats() {
    return {
      cachedGeometries: geoCache.size,
      cachedMaterials: stdMatCache.size + basicMatCache.size,
      cachedTextures: texCache.size
    };
  }

  MRC.Registry = {
    getGeo, boxGeo, cylGeo, coneGeo, sphereGeo, torusGeo, planeGeo, ringGeo, dodecaGeo,
    getStdMat, getBasicMat, getProceduralTex, disposeAll, getStats
  };
})(window.MRC);
