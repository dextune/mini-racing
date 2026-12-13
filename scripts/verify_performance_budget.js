#!/usr/bin/env node
/**
 * Automated Headless Performance Budget & Zero-Regression Gate (`scripts/verify_performance_budget.js`):
 * Evaluates all 30 Contract v1 engine modules in Three.js r128 and enforces:
 *   1. 56-vehicle catalog integrity (`MRC.VehicleCatalog.CATALOG.length === 56`, 100% unique keys)
 *   2. Exhaustive sweep of ALL 49 procedural stand-ins via `MRC.SpecialVehicleBuilder.buildVehicleBody`
 *      and `buildPreviewMesh` (zero exceptions, `meshCount >= 1`, `pointLights === 0`, body draw calls `<= 8`)
 *   3. Initial boot opens the AAA 5-car selection lobby (`document.body.classList.contains('lobby-open') === true`)
 *      with default `FX: FAST` (0 fullscreen FBO passes)
 *   4. `MRC.launchRace(['excavator', 'ppeongtwigi', 'bungeoppang', 'hotdog_mobile', 'lunar_rover'])` closes the lobby,
 *      spawns 5 vehicles, passes `MRC.Budget.auditScene` (`estimatedDrawCalls <= 160`, `pointLights === 0`,
 *      `unculledInstanced === 0`), and runs 120 frames with zero `NaN`s and `< 1.0 ms/frame`
 *   5. `MRC.launchRace(['fire_ladder', 'cement_mixer', 'zamboni', 'pojangmacha', 'tiller'])` swaps the 5-car fleet
 *      cleanly with zero draw-call leak and runs another 120 frames with zero `NaN`s and `< 1.0 ms/frame`
 *   6. 2-Frame Interleaved Directional Shadow Cadence updates shadow maps at ~50% frequency (`<= frames * 0.56`)
 *   7. Clicking `#btn-fx` activates `FX: ULTRA`, and simulated `23ms` frame load trips the 56fps Auto-Governor back to `FX: FAST`
 */
'use strict';

const fs = require('fs');
const path = require('path');

const THREE = Object.assign({}, require('../vendor/three.min.js'));
if (!THREE.sRGBEncoding) THREE.sRGBEncoding = 3001;
if (!THREE.LinearEncoding) THREE.LinearEncoding = 3000;

function make2DCtx() {
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', lineCap: '',
    fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, bezierCurveTo() {}, arc() {}, ellipse() {}, fill() {}, stroke() {},
    fillText() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, drawImage() {},
    createImageData(iw, ih) { return { data: new Uint8ClampedArray(iw * ih * 4) }; },
    putImageData() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; }
  };
}

function camelDataKey(attr) {
  return attr.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
}

function matchesSimpleSelector(el, sel) {
  if (!sel || !el) return false;
  const s = sel.trim();
  if (!s) return false;
  if (s.startsWith('#')) return el.id === s.slice(1);
  if (s.startsWith('.')) return el.classList.contains(s.slice(1));
  const attrEq = s.match(/^\[([a-zA-Z0-9_-]+)=["']?([^"'\]]+)["']?\]$/);
  if (attrEq) return String(el.getAttribute(attrEq[1])) === attrEq[2];
  const attrOnly = s.match(/^\[([a-zA-Z0-9_-]+)\]$/);
  if (attrOnly) return el.getAttribute(attrOnly[1]) !== undefined;
  return el.tagName === s.toUpperCase();
}

function collectMatches(root, sel, out, stopAtFirst) {
  const kids = root.children || [];
  for (let i = 0; i < kids.length; i++) {
    const ch = kids[i];
    if (matchesSimpleSelector(ch, sel)) {
      out.push(ch);
      if (stopAtFirst) return true;
    }
    if (collectMatches(ch, sel, out, stopAtFirst) && stopAtFirst) return true;
  }
  return false;
}

function makeElem(tag, id) {
  const listeners = {};
  const classes = new Set();
  const children = [];
  const attrs = {};
  const dataset = {};
  let _innerHTML = '';

  const el = {
    tagName: (tag || 'div').toUpperCase(),
    id: id || '',
    width: tag === 'canvas' ? 320 : 156,
    height: tag === 'canvas' ? 240 : 156,
    clientWidth: 1280,
    clientHeight: 720,
    textContent: '',
    value: '',
    disabled: false,
    placeholder: '',
    parentNode: null,
    dataset,
    style: { setProperty() {}, removeProperty() {} },
    children,
    classList: {
      add() { for (let i = 0; i < arguments.length; i++) if (arguments[i]) classes.add(arguments[i]); },
      remove() { for (let i = 0; i < arguments.length; i++) classes.delete(arguments[i]); },
      toggle(c, f) {
        if (f === undefined) {
          if (classes.has(c)) { classes.delete(c); return false; }
          classes.add(c); return true;
        }
        if (f) classes.add(c); else classes.delete(c);
        return !!f;
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) {
      const sv = String(v);
      attrs[k] = sv;
      if (k === 'id') el.id = sv;
      if (k === 'class') {
        classes.clear();
        sv.split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
      }
      if (k.startsWith('data-')) dataset[camelDataKey(k)] = sv;
    },
    getAttribute(k) {
      if (k === 'id') return el.id;
      if (k === 'class') return Array.from(classes).join(' ');
      if (k.startsWith('data-') && attrs[k] === undefined) return dataset[camelDataKey(k)];
      return attrs[k];
    },
    removeAttribute(k) {
      delete attrs[k];
      if (k.startsWith('data-')) delete dataset[camelDataKey(k)];
    },
    appendChild(ch) {
      if (!ch) return ch;
      if (ch.parentNode && ch.parentNode !== el && typeof ch.remove === 'function') ch.remove();
      ch.parentNode = el;
      children.push(ch);
      return ch;
    },
    insertBefore(ch, ref) {
      if (!ch) return ch;
      if (ch.parentNode && ch.parentNode !== el && typeof ch.remove === 'function') ch.remove();
      ch.parentNode = el;
      const idx = ref ? children.indexOf(ref) : -1;
      if (idx >= 0) children.splice(idx, 0, ch);
      else children.push(ch);
      return ch;
    },
    removeChild(ch) {
      const idx = children.indexOf(ch);
      if (idx >= 0) {
        children.splice(idx, 1);
        ch.parentNode = null;
      }
      return ch;
    },
    remove() {
      if (el.parentNode && typeof el.parentNode.removeChild === 'function') {
        el.parentNode.removeChild(el);
      }
    },
    querySelector(sel) {
      const found = [];
      collectMatches(el, sel, found, true);
      return found[0] || null;
    },
    querySelectorAll(sel) {
      const found = [];
      collectMatches(el, sel, found, false);
      return found;
    },
    closest(sel) {
      let cur = el;
      while (cur) {
        if (matchesSimpleSelector(cur, sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    removeEventListener(ev, fn) {
      if (!listeners[ev]) return;
      listeners[ev] = listeners[ev].filter(f => f !== fn);
    },
    dispatchEvent(ev) {
      const type = ev && ev.type;
      if (!type || !listeners[type]) return true;
      const evt = Object.assign({ target: el, currentTarget: el, preventDefault() {}, stopPropagation() {} }, ev);
      listeners[type].slice().forEach(fn => fn(evt));
      return true;
    },
    click(extra) {
      (listeners['click'] || []).slice().forEach(fn => fn(
        Object.assign({ type: 'click', target: el, currentTarget: el, clientX: 80, clientY: 80, preventDefault() {}, stopPropagation() {} }, extra || {})
      ));
    },
    focus() {},
    blur() {},
    scrollIntoView() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: el.width || 156, height: el.height || 156 }; },
    getContext() { return make2DCtx(); },
    setPointerCapture() {},
    releasePointerCapture() {}
  };

  Object.defineProperty(el, 'className', {
    get() { return Array.from(classes).join(' '); },
    set(v) {
      classes.clear();
      String(v || '').split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
    }
  });

  Object.defineProperty(el, 'innerHTML', {
    get() { return _innerHTML; },
    set(v) {
      _innerHTML = String(v || '');
      if (_innerHTML === '') {
        while (children.length) {
          const ch = children.pop();
          if (ch) ch.parentNode = null;
        }
      }
    }
  });

  return el;
}

const els = {};
const initialElementSpecs = [
  ['canvas-container', 'div'],
  ['btn-play', 'button'],
  ['btn-focus', 'button'],
  ['btn-speed', 'button'],
  ['btn-mood', 'button'],
  ['btn-fx', 'button'],
  ['btn-audio', 'button'],
  ['btn-hud', 'button'],
  ['btn-hud-restore', 'button'],
  ['btn-garage', 'button'],
  ['drift-readout', 'span'],
  ['drift-dot', 'span'],
  ['sector-pill', 'div'],
  ['race-board', 'div'],
  ['minimap', 'canvas'],
  // Contract v1 Lobby & Inspector elements
  ['vehicle-lobby', 'section'],
  ['lobby-search', 'input'],
  ['lobby-cats', 'div'],
  ['lobby-grid', 'div'],
  ['lobby-inspector', 'aside'],
  ['lobby-preview-canvas', 'canvas'],
  ['lobby-slots', 'div'],
  ['lobby-dock', 'div'],
  ['btn-start-race', 'button'],
  ['btn-lobby-random', 'button'],
  ['btn-lobby-clear', 'button'],
  ['btn-inspect-toggle', 'button']
];

initialElementSpecs.forEach(([id, tag]) => {
  els[id] = makeElem(tag, id);
});
els['minimap'].width = 156;
els['minimap'].height = 156;

const viewBtns = ['follow', 'bumper', 'heli', 'drone', 'free'].map(v => {
  const b = makeElem('button', 'view-' + v);
  b.setAttribute('data-view', v);
  return b;
});

let rafSeq = 0;
let rafQueue = [];
let sceneRenders = 0;
let postfxPasses = 0;
let shadowRebuilds = 0;
let lastCam = null;
let lastScene = null;
let mainRenderer = null;
let mockDt = 1 / 60;

THREE.WebGLRenderer = function (opts) {
  const isPreview = !!(opts && opts.canvas && opts.canvas.id === 'lobby-preview-canvas');
  this.domElement = (opts && opts.canvas) ? opts.canvas : makeElem('canvas', 'webgl');
  const sm = { enabled: true, type: 0, autoUpdate: true, _needs: false };
  Object.defineProperty(sm, 'needsUpdate', {
    get() { return this._needs; },
    set(v) { this._needs = v; if (v && !isPreview) shadowRebuilds++; }
  });
  this.shadowMap = sm;
  this.toneMapping = 0;
  this.toneMappingExposure = 1;
  this.outputEncoding = 3001;
  this.capabilities = { isWebGL2: true };
  this.extensions = { get: () => true };
  this.info = { render: { calls: 0, triangles: 0 } };
  let _dpr = 1.0;
  this.getPixelRatio = () => _dpr;
  this.setPixelRatio = (d) => { _dpr = d; };
  this.setSize = () => {};
  this.setClearColor = () => {};
  this.compile = () => {};
  this.clear = () => {};
  this.dispose = () => {};
  this.setRenderTarget = () => {};
  if (!isPreview) mainRenderer = this;

  this.render = function (sc, cam) {
    if (isPreview) return;
    if (sc.children.length > 3) {
      sceneRenders++;
      lastScene = sc;
      lastCam = cam;
      this.shadowMap._needs = false;
      sc.traverse(n => {
        if (n.material && n.material.map && typeof n.material.map.onUpdate === 'function') n.material.map.onUpdate();
        if (n.material && n.material.envMap && typeof n.material.envMap.onUpdate === 'function') n.material.envMap.onUpdate();
      });
    } else {
      postfxPasses++;
    }
  };
};

THREE.Clock = function () { this.getDelta = function () { return mockDt; }; };

const bodyEl = makeElem('body', 'body');
Object.values(els).forEach(el => bodyEl.appendChild(el));

global.THREE = THREE;
global.window = global;
global.window.innerWidth = 1280;
global.window.innerHeight = 720;
global.window.devicePixelRatio = 2.0; // Verify engine clamps initial DPR <= 1.0
global.window.addEventListener = function () {};
global.window.removeEventListener = function () {};
global.ResizeObserver = function () { this.observe = () => {}; this.disconnect = () => {}; };
global.requestAnimationFrame = function (cb) {
  const id = ++rafSeq;
  rafQueue.push({ id, cb });
  return id;
};
global.cancelAnimationFrame = function (id) {
  rafQueue = rafQueue.filter(item => item.id !== id);
};
global.document = {
  readyState: 'complete',
  hidden: false,
  body: bodyEl,
  createElement(tag) { return makeElem(tag); },
  getElementById(id) {
    if (!els[id]) {
      els[id] = makeElem('div', id);
      bodyEl.appendChild(els[id]);
    }
    return els[id];
  },
  querySelector(sel) {
    if (sel && sel.startsWith('#') && els[sel.slice(1)]) return els[sel.slice(1)];
    return bodyEl.querySelector(sel);
  },
  querySelectorAll(sel) {
    if (sel && sel.indexOf('#view-group') >= 0) return viewBtns;
    return bodyEl.querySelectorAll(sel);
  },
  addEventListener() {},
  removeEventListener() {}
};

function stepFrame() {
  const pending = rafQueue.splice(0, rafQueue.length);
  for (let i = 0; i < pending.length; i++) {
    pending[i].cb(Date.now());
  }
}

function getActiveFleet(launchReturn) {
  if (Array.isArray(launchReturn)) return launchReturn;
  if (global.MRC && Array.isArray(global.MRC.activeFleet)) return global.MRC.activeFleet;
  if (global.MRC && Array.isArray(global.MRC.fleet)) return global.MRC.fleet;
  if (global.MRC && Array.isArray(global.MRC.vehicles)) return global.MRC.vehicles;
  return null;
}

function assertFleetValid(fleet, label) {
  if (!Array.isArray(fleet) || fleet.length !== 5) {
    throw new Error(`${label}: Expected 5 spawned vehicles, got ${Array.isArray(fleet) ? fleet.length : typeof fleet}`);
  }
}

function assertZeroNaNs(fleet, label, frameIdx) {
  if (!lastCam || Number.isNaN(lastCam.position.x) || Number.isNaN(lastCam.position.y) || Number.isNaN(lastCam.position.z)) {
    throw new Error(`${label}: Camera position NaN at frame ${frameIdx}`);
  }
  if (Array.isArray(fleet)) {
    for (let i = 0; i < fleet.length; i++) {
      const car = fleet[i];
      if (car && car.obj && car.obj.root) {
        const p = car.obj.root.position;
        if (Number.isNaN(p.x) || Number.isNaN(p.y) || Number.isNaN(p.z)) {
          throw new Error(`${label}: Vehicle[${i}] position NaN at frame ${frameIdx}`);
        }
      }
      if (car && car.dyn && (Number.isNaN(car.dyn.speed) || Number.isNaN(car.dyn.totalDist))) {
        throw new Error(`${label}: Vehicle[${i}] dynamics NaN at frame ${frameIdx}`);
      }
    }
  }
}

function runSceneAudit(label) {
  let keyLight = null;
  if (lastScene && Array.isArray(lastScene.children)) {
    keyLight = lastScene.children.find(c => c && c.isDirectionalLight) || null;
  }
  const audit = lastScene
    ? global.MRC.Budget.auditScene(lastScene, mainRenderer, lastCam, keyLight)
    : global.MRC.lastBudgetAudit;

  if (!audit || !audit.passed) {
    throw new Error(`${label} PERFORMANCE BUDGET FAILED: ${JSON.stringify(audit, null, 2)}`);
  }
  if (audit.estimatedDrawCalls > 160) {
    throw new Error(`${label}: estimatedDrawCalls ${audit.estimatedDrawCalls} > 160`);
  }
  if (audit.pointLights !== 0) {
    throw new Error(`${label}: pointLights ${audit.pointLights} !== 0`);
  }
  if (audit.unculledInstanced !== 0) {
    throw new Error(`${label}: unculledInstanced ${audit.unculledInstanced} !== 0`);
  }
  return audit;
}

const rootDir = path.resolve(__dirname, '..');
const moduleOrder = [
  'js/core/math.js',
  'js/core/vehicleCatalog.js',
  'js/core/config.js',
  'js/core/registry.js',
  'js/core/budget.js',
  'js/core/batcher.js',
  'js/core/primitives.js',
  'js/core/engine.js',
  'js/core/postfx.js',
  'js/systems/lighting.js',
  'js/materials/materials.js',
  'js/materials/weathering.js',
  'js/world/track.js',
  'js/world/infrastructure.js',
  'js/world/districts.js',
  'js/world/environment.js',
  'js/entities/wheelRig.js',
  'js/entities/specialVehicleBuilder.js',
  'js/entities/vehicles.js',
  'js/world/setpieces.js',
  'js/world/streetFurniture.js',
  'js/entities/assetLoader.js',
  'js/entities/fx.js',
  'js/systems/audio.js',
  'js/systems/camera.js',
  'js/systems/physics.js',
  'js/ui/minimap.js',
  'js/ui/hud.js',
  'js/ui/lobby.js',
  'js/main.js'
];

let capturedEngine = null;
let capturedMAT = null;

for (const rel of moduleOrder) {
  eval(fs.readFileSync(path.join(rootDir, rel), 'utf8'));
  if (rel === 'js/materials/materials.js' && global.MRC && global.MRC.Materials && typeof global.MRC.Materials.createMaterials === 'function') {
    const origCreateMaterials = global.MRC.Materials.createMaterials;
    global.MRC.Materials.createMaterials = function (engineArg) {
      capturedEngine = engineArg;
      const res = origCreateMaterials.apply(this, arguments);
      capturedMAT = res && res.MAT ? res.MAT : null;
      return res;
    };
  }
}

// 1. Verify 56-vehicle catalog integrity
const catalog = global.MRC && global.MRC.VehicleCatalog && global.MRC.VehicleCatalog.CATALOG;
if (!Array.isArray(catalog) || catalog.length !== 56) {
  throw new Error('Expected MRC.VehicleCatalog.CATALOG.length === 56, got ' + (catalog ? catalog.length : 'undefined'));
}
const keySet = new Set(catalog.map(v => v && v.key).filter(Boolean));
if (keySet.size !== catalog.length) {
  throw new Error(`VehicleCatalog keys are not 100% unique: ${keySet.size} unique out of ${catalog.length}`);
}

// 2. Exhaustive sweep across ALL 49 procedural stand-ins (buildVehicleBody + buildPreviewMesh)
const modelPaths = global.MRC.Config.MODEL_PATHS;
const vehiclePaths = catalog.map(v => modelPaths[v.glbKey]);
if (new Set(vehiclePaths).size !== catalog.length || catalog.some(v =>
    v.key !== v.glbKey || !modelPaths[v.glbKey] || !fs.existsSync(path.join(rootDir, modelPaths[v.glbKey])))) {
  throw new Error('Expected a unique on-disk GLB for each vehicle');
}
const fallbackVehicles = catalog.filter(v => MRC.SpecialVehicleBuilder.SUPPORTED_KEYS.includes(v.key));
if (fallbackVehicles.length !== 49) {
  throw new Error(`Expected 49 procedural stand-ins, found ${fallbackVehicles.length}`);
}
if (!global.MRC.SpecialVehicleBuilder || typeof global.MRC.SpecialVehicleBuilder.buildVehicleBody !== 'function' || typeof global.MRC.SpecialVehicleBuilder.buildPreviewMesh !== 'function') {
  throw new Error('MRC.SpecialVehicleBuilder.buildVehicleBody / buildPreviewMesh missing');
}

let minBodyDrawCalls = Infinity;
let maxBodyDrawCalls = 0;
let previewVerifiedCount = 0;

for (let i = 0; i < fallbackVehicles.length; i++) {
  const schema = fallbackVehicles[i];
  const slot = new THREE.Group();
  try {
    global.MRC.SpecialVehicleBuilder.buildVehicleBody(schema, slot, capturedEngine, capturedMAT);
  } catch (err) {
    throw new Error(`buildVehicleBody threw for "${schema.key}": ${err && err.message ? err.message : err}`);
  }

  let bodyMeshes = 0;
  let bodyPointLights = 0;
  slot.traverse(node => {
    if (node.isPointLight || node.isSpotLight) bodyPointLights++;
    if (node.isMesh) bodyMeshes++;
  });

  if (bodyMeshes < 1) {
    throw new Error(`buildVehicleBody("${schema.key}") produced 0 meshes`);
  }
  if (bodyPointLights !== 0) {
    throw new Error(`buildVehicleBody("${schema.key}") contained ${bodyPointLights} PointLight/SpotLight(s)`);
  }
  if (bodyMeshes > 8) {
    throw new Error(`buildVehicleBody("${schema.key}") exceeded draw-call budget: ${bodyMeshes} > 8`);
  }
  if (bodyMeshes < minBodyDrawCalls) minBodyDrawCalls = bodyMeshes;
  if (bodyMeshes > maxBodyDrawCalls) maxBodyDrawCalls = bodyMeshes;

  let previewGroup;
  try {
    previewGroup = global.MRC.SpecialVehicleBuilder.buildPreviewMesh(schema, capturedEngine, capturedMAT);
  } catch (err) {
    throw new Error(`buildPreviewMesh threw for "${schema.key}": ${err && err.message ? err.message : err}`);
  }

  let previewMeshes = 0;
  let previewPointLights = 0;
  previewGroup.traverse(node => {
    if (node.isPointLight || node.isSpotLight) previewPointLights++;
    if (node.isMesh) previewMeshes++;
  });

  if (previewMeshes < 1) {
    throw new Error(`buildPreviewMesh("${schema.key}") produced 0 meshes`);
  }
  if (previewPointLights !== 0) {
    throw new Error(`buildPreviewMesh("${schema.key}") contained ${previewPointLights} PointLight/SpotLight(s)`);
  }
  previewVerifiedCount++;
}

// 3. Verify initial boot starts in lobby + FX: FAST (0-FBO)
if (!global.document.body.classList.contains('lobby-open')) {
  throw new Error('Expected initial boot to start in lobby (body.classList.contains("lobby-open") === true)');
}
// The 3D inspector is independent of the still images used on every card and slot.
const thumbs = new Set();
const grid = els['lobby-grid'];
const slots = els['lobby-slots'];
function checkThumbnail(item) {
  const key = item.getAttribute('data-key');
  const img = item.querySelector('img');
  const file = 'assets/thumbnails/' + key + '.webp';
  if (!keySet.has(key) || !img || img.src !== file) {
    throw new Error('Mismatched thumbnail for ' + key);
  }
  return file;
}
for (const item of grid.children) {
  const bytes = fs.readFileSync(path.join(rootDir, checkThumbnail(item)));
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('Invalid thumbnail for ' + item.getAttribute('data-key'));
  }
  thumbs.add(require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
}
if (thumbs.size !== catalog.length || grid.children.length !== catalog.length || slots.children.length !== 5) {
  throw new Error('Expected 56 unique thumbnails and 5 starting grid slots');
}
for (const slot of slots.children) checkThumbnail(slot);
slots.children[0].querySelector('.slot-remove').click();
if (slots.children[4].querySelector('img')) throw new Error('Empty slot kept a stale thumbnail');
const replacement = grid.children.find(card => card.getAttribute('aria-pressed') === 'false');
replacement.click();
if (checkThumbnail(slots.children[4]) !== checkThumbnail(replacement)) {
  throw new Error('Starting grid did not follow vehicle selection');
}

// The hidden track must not compete with the active showroom.
stepFrame();
if (sceneRenders !== 0) throw new Error('The track rendered behind the garage');
const categories = els['lobby-cats'];
const search = els['lobby-search'];
const categorySizes = [56, 10, 10, 9, 10, 10, 7];
if (categories.children.length !== categorySizes.length) throw new Error('Missing category');
for (const count of categorySizes) {
  if (grid.children.length !== count || !grid.querySelector('.inspected')) {
    throw new Error('Unexpected category size or missing current vehicle');
  }
  els['next-class'].click();
}
search.value = 'formula';
search.dispatchEvent({ type: 'input' });
if (grid.children.length !== 1 || grid.children[0].getAttribute('data-key') !== 'formula_racer') {
  throw new Error('Search did not isolate the Formula Racer');
}
const oldKeys = slots.children.map(slot => slot.getAttribute('data-key'));
grid.children[0].click();
if (slots.children[0].getAttribute('data-key') !== oldKeys[0]) {
  throw new Error('Browsing a full grid should not replace a starter');
}
els['btn-inspect-toggle'].click();
if (slots.children[0].getAttribute('data-key') !== 'formula_racer' ||
    slots.children.slice(1).some((slot, i) => slot.getAttribute('data-key') !== oldKeys[i + 1])) {
  throw new Error('Slot replacement changed the wrong starting position');
}
els['btn-lobby-clear'].click();
if (!els['btn-start-race'].disabled) throw new Error('An empty lineup can start');
els['btn-lobby-random'].click();
if (els['btn-start-race'].disabled || new Set(slots.children.map(checkThumbnail)).size !== 5) {
  throw new Error('Shuffle must fill all slots with different vehicles');
}

if (els['btn-fx'].textContent !== 'FX: FAST') {
  throw new Error('Expected startup FX mode to be FX: FAST, got ' + els['btn-fx'].textContent);
}
if (postfxPasses !== 0) {
  throw new Error('Expected 0 FBO passes on startup in FX: FAST, got ' + postfxPasses);
}
if (typeof global.MRC.launchRace !== 'function') {
  throw new Error('Expected MRC.launchRace function to be exposed');
}

// 4. Launch Fleet #1 (5 procedural special vehicles)
const fleet1Keys = ['excavator', 'ppeongtwigi', 'bungeoppang', 'hotdog_mobile', 'lunar_rover'];
const fleet1 = getActiveFleet(global.MRC.launchRace(fleet1Keys));
if (global.document.body.classList.contains('lobby-open')) {
  throw new Error('Expected MRC.launchRace (Fleet #1) to close the lobby');
}
assertFleetValid(fleet1, 'Fleet #1');

// Warm 1 frame to sync camera/scene, then audit and run 120 frames
stepFrame();
const audit1 = runSceneAudit('Fleet #1');

shadowRebuilds = 0;
const t1 = process.hrtime.bigint();
for (let f = 0; f < 120; f++) {
  stepFrame();
  assertZeroNaNs(fleet1, 'Fleet #1', f);
}
const fleet1CpuMs = Number(process.hrtime.bigint() - t1) / 1e6 / 120;
const fleet1ShadowRebuilds = shadowRebuilds;
if (fleet1CpuMs >= 1.0) {
  throw new Error(`Fleet #1 CPU budget exceeded: ${fleet1CpuMs.toFixed(3)} ms/frame >= 1.0 ms`);
}
if (postfxPasses !== 0) {
  throw new Error('FX: FAST ran unexpected FBO passes during Fleet #1: ' + postfxPasses);
}
if (fleet1ShadowRebuilds > Math.ceil(120 * 0.56)) {
  throw new Error(`2-frame shadow cadence failed in Fleet #1: ${fleet1ShadowRebuilds} rebuilds in 120 frames`);
}

// 5. Launch Fleet #2 (swap 5-car fleet: 3 procedural + 2 GLB heroes) and check zero draw-call leak
const fleet2Keys = ['fire_ladder', 'cement_mixer', 'zamboni', 'pojangmacha', 'tiller'];
const fleet2 = getActiveFleet(global.MRC.launchRace(fleet2Keys));
if (global.document.body.classList.contains('lobby-open')) {
  throw new Error('Expected MRC.launchRace (Fleet #2) to keep lobby closed');
}
assertFleetValid(fleet2, 'Fleet #2');

stepFrame();
const audit2 = runSceneAudit('Fleet #2');
if (audit2.estimatedDrawCalls > 160) {
  throw new Error(`Fleet #2 draw call leak detected: ${audit2.estimatedDrawCalls} > 160`);
}
if (audit2.totalMeshes > audit1.totalMeshes + 60) {
  throw new Error(`Fleet #2 mesh leak detected: totalMeshes jumped from ${audit1.totalMeshes} to ${audit2.totalMeshes}`);
}

shadowRebuilds = 0;
const t2 = process.hrtime.bigint();
for (let f = 0; f < 120; f++) {
  stepFrame();
  assertZeroNaNs(fleet2, 'Fleet #2', f);
}
const fleet2CpuMs = Number(process.hrtime.bigint() - t2) / 1e6 / 120;
const fleet2ShadowRebuilds = shadowRebuilds;
if (fleet2CpuMs >= 1.0) {
  throw new Error(`Fleet #2 CPU budget exceeded: ${fleet2CpuMs.toFixed(3)} ms/frame >= 1.0 ms`);
}
if (postfxPasses !== 0) {
  throw new Error('FX: FAST ran unexpected FBO passes during Fleet #2: ' + postfxPasses);
}
if (fleet2ShadowRebuilds > Math.ceil(120 * 0.56)) {
  throw new Error(`2-frame shadow cadence failed in Fleet #2: ${fleet2ShadowRebuilds} rebuilds in 120 frames`);
}

// 6. Toggle FX: ULTRA and verify 56fps Auto-Governor step-down under simulated 23ms load
els['btn-fx'].click();
if (els['btn-fx'].textContent !== 'FX: ULTRA') {
  throw new Error('FX toggle to ULTRA failed, got: ' + els['btn-fx'].textContent);
}
mockDt = 0.023; // ~43.5fps simulated heavy GPU load
for (let f = 0; f < 90; f++) {
  stepFrame();
}
if (els['btn-fx'].textContent !== 'FX: FAST') {
  throw new Error('56fps Auto-Governor failed to step down ULTRA -> FAST! Got: ' + els['btn-fx'].textContent);
}

// 7. Read the shipping binary models with the same r128 parser as the browser.
// The synchronous checks above intentionally exercised the network fallback.
async function verifyBinaryFleet() {
  const assert = require('node:assert/strict');
  global.self = global;
  require('../vendor/GLTFLoader.js');
  const reads = new Set();
  MRC.readEmbeddedModel = async function (url) {
    assert(!reads.has(url), 'Duplicate model request: ' + url);
    reads.add(url);
    const bytes = fs.readFileSync(path.join(rootDir, url));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length);
  };

  const joints = {
    beacon: 'beacon', mixer_drum: 'mixerDrum', radar_dish: 'radarDish', excavator_arm: 'armPivot',
    sweeper_brush: 'sweeperBrush'
  };
  const exceptions = {
    tiller: ['Flywheel', 'TrailerPivot'], pojangmacha: ['Lanterns'],
    ppeongtwigi: ['MixerDrum'], cotton_candy_cart: ['SweeperBrush'],
    combine_harvester: ['HeaderReel'], street_sweeper: ['BrushLeft', 'BrushRight'],
    road_roller: ['Roller', 'Beacon'], amphibious_duck: ['Propeller'], sprayer_truck: ['Fan']
  };
  const verified = new Set();
  let wheelCount = 0, jointCount = 0;
  mockDt = 1 / 60;
  for (let start = 0; start < catalog.length; start += 5) {
    const entries = Array.from({ length: 5 }, (_, i) => catalog[(start+i) % catalog.length]);
    const fleet = MRC.launchRace(entries.map(v => v.key));
    // Preview and race request the same files before the loader has resolved.
    const previews = entries.map(v => MRC.SpecialVehicleBuilder.buildPreviewMesh(v, capturedEngine, capturedMAT));
    await new Promise(resolve => setImmediate(resolve));
    stepFrame();
    const moving = [];
    fleet.forEach(function (f, i) {
      const { key, obj, schema } = f;
      const preview = previews[i];
      const slot = preview.userData.modelSlot;
      assert.equal(obj.modelSlot.userData.loadedKey, key, 'Race GLB for ' + key);
      assert.equal(slot.userData.loadedKey, key, 'Preview GLB for ' + key);
      assert.notEqual(slot.children[0], obj.modelSlot.children[0], key + ' shares a mutable scene');
      const count = key === 'road_roller' ? 2 : schema.wheels.length;
      assert.equal(obj.wheels.length, count, key + ' wheel count');
      const isGenerated = MRC.SpecialVehicleBuilder.SUPPORTED_KEYS.includes(key);
      if (isGenerated) {
        const wheels = slot.children[0].children.filter(n => /^Wheel_\d+$/.test(n.name));
        assert.equal(wheels.length, count, key + ' preview wheel count');
        assert.equal(preview.children[1].children.length, 0, key + ' has duplicate wheels');
        assert.equal(obj.runningGear.children.length, count);
        const bounds = new THREE.Box3().setFromObject(slot);
        assert(Math.abs(bounds.min.y) < .006, key + ' ground contact at ' + bounds.min.y);
        assert(bounds.max.x > .3 && bounds.min.x < -.3 && bounds.max.y > .35, key + ' bounds');
        obj.wheels.forEach(w => {
          const wheel = schema.wheels[Number(w.name.slice(6))];
          assert.deepEqual(w.parent.position.toArray(), [wheel.x, wheel.y, wheel.z]);
          assert.equal(obj.frontPivots.includes(w.parent), w.userData.steer);
          assert.equal(w.userData.radius, wheel.r);
          const parked = wheels.find(n => n.name === w.name);
          assert(w.children[0].quaternion.equals(parked.quaternion), key + ' flipped rim');
          assert(w.children[0].geometry === parked.geometry, key + ' duplicated wheel geometry');
        });
      } else {
        assert.equal(preview.children[1].children.length, count, key + ' missing external wheels');
      }
      const special = joints[schema.specialAnim];
      const expected = exceptions[key] || (special ? [special[0].toUpperCase()+special.slice(1)] : []);
      for (const name of expected) {
        const node = obj.modelSlot.getObjectByName(name);
        assert(node && node.userData.dynamic, key + ' missing joint ' + name);
        moving.push([node, node.quaternion.clone(), key]);
      }
      if (!verified.has(key)) {
        wheelCount += obj.wheels.length;
        jointCount += Object.keys(obj.specialNodes).length;
        verified.add(key);
      }
      MRC.AssetLoader.disposeStandIn(preview);
    });
    for (let i = 0; i < 5; i++) stepFrame();
    assertZeroNaNs(fleet, 'Hydrated fleet', start);
    for (const [node, q, key] of moving) {
      assert(!q.equals(node.quaternion), key + ': stationary ' + node.name);
    }
  }
  assert.equal(reads.size, catalog.length);
  assert.equal(verified.size, catalog.length);
  return { vehicles: verified.size, wheels: wheelCount, specialJoints: jointCount, reads: reads.size };
}

verifyBinaryFleet().then(binaryFleet => console.log(JSON.stringify({
  binaryFleet,
  gateStatus: 'PASSED',
  modulesLoaded: moduleOrder.length,
  catalogCount: catalog.length,
  uniqueThumbnails: thumbs.size,
  catalogUniqueKeys: keySet.size,
  all49StandInsVerified: true,
  proceduralSweep: {
    count: fallbackVehicles.length,
    minBodyDrawCalls,
    maxBodyDrawCalls,
    zeroPointLights: true,
    previewMeshesVerified: previewVerifiedCount
  },
  lobbyBootVerified: true,
  fleet1: {
    keys: fleet1Keys,
    budgetAudit: audit1,
    cpuMsPerFrame: +fleet1CpuMs.toFixed(3),
    shadowRebuildsIn120Frames: fleet1ShadowRebuilds
  },
  fleet2: {
    keys: fleet2Keys,
    budgetAudit: audit2,
    cpuMsPerFrame: +fleet2CpuMs.toFixed(3),
    shadowRebuildsIn120Frames: fleet2ShadowRebuilds
  },
  fastModeFboPasses: 0,
  autoGovernorVerified: true
}, null, 2))).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
