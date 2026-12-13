// Full-screen vehicle select and starting grid.
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const MAX_SLOTS = 5;

  const FALLBACK_CATEGORIES = [
    { id: 'street',    label: 'STREET FOOD' },
    { id: 'heavy',     label: 'HEAVY' },
    { id: 'rural',     label: 'FARM' },
    { id: 'emergency', label: 'CIVIC' },
    { id: 'rare',      label: 'RARE' },
    { id: 'rally',     label: 'RALLY' }
  ];

  function clampStat(v) {
    const n = Math.round(Number(v) || 0);
    return n < 0 ? 0 : (n > 100 ? 100 : n);
  }

  function deriveStats(raw) {
    if (raw.stats) {
      return {
        speed:  clampStat(raw.stats.speed),
        drift:  clampStat(raw.stats.drift),
        weight: clampStat(raw.stats.weight),
        chaos:  clampStat(raw.stats.chaos)
      };
    }
    const baseSpd = raw.baseSpeed || 14.5;
    const driftG = raw.driftGain || 1.05;
    const mass = raw.mass || 1450;
    return {
      speed:  clampStat((baseSpd - 11.5) * 18 + 38),
      drift:  clampStat((driftG - 0.85) * 150 + 40),
      weight: clampStat((mass - 700) / 35 + 22),
      chaos:  clampStat(raw.aggro ? 82 : 62)
    };
  }

  function getCatalogData() {
    const catMod = MRC.VehicleCatalog || null;
    let rawList = null;
    if (catMod) {
      if (Array.isArray(catMod.VEHICLES)) rawList = catMod.VEHICLES;
      else if (Array.isArray(catMod.CATALOG)) rawList = catMod.CATALOG;
      else if (Array.isArray(catMod.ALL)) rawList = catMod.ALL;
      else if (typeof catMod.getAll === 'function') rawList = catMod.getAll();
    }
    if (!rawList || !rawList.length) {
      rawList = (MRC.Config && MRC.Config.VEHICLE_SCHEMAS) || [];
    }

    const vehicles = rawList.map(function (raw) {
      return {
        key: raw.key,
        name: raw.name || raw.key,
        subtitle: raw.subtitle || '',
        tagline: raw.tagline || raw.desc || raw.description || 'Special drift-tuned diorama racer',
        color: raw.color || '#E8AE68',
        category: raw.category || 'rally',
        badge: raw.badge || 'SPECIAL',
        stats: deriveStats(raw),
        raw: raw
      };
    });

    const byKey = {};
    vehicles.forEach(function (v) { byKey[v.key] = v; });

    let categories = [{ id: 'ALL', label: 'ALL' }];
    if (catMod && Array.isArray(catMod.CATEGORIES) && catMod.CATEGORIES.length) {
      catMod.CATEGORIES.forEach(function (c) {
        if (typeof c === 'string') {
          if (c.toUpperCase() !== 'ALL') categories.push({ id: c, label: c });
        } else if (c && (c.id || c.key || c.label)) {
          const cid = c.id || c.key || c.label;
          if (String(cid).toUpperCase() !== 'ALL') {
            categories.push({ id: cid, label: c.label || c.name || cid });
          }
        }
      });
    } else {
      FALLBACK_CATEGORIES.forEach(function (c) { categories.push(c); });
    }

    const presets = [];
    if (catMod && catMod.PRESETS) {
      if (Array.isArray(catMod.PRESETS)) {
        catMod.PRESETS.forEach(function (p, idx) {
          if (p && Array.isArray(p.keys) && p.keys.length) {
            const pid = p.id || p.key || ('preset_' + idx);
            presets.push({ id: String(pid), label: p.label || p.name || pid, keys: p.keys.slice(0, MAX_SLOTS) });
          }
        });
      } else if (typeof catMod.PRESETS === 'object') {
        Object.keys(catMod.PRESETS).forEach(function (pk) {
          const val = catMod.PRESETS[pk];
          if (Array.isArray(val) && val.length) {
            presets.push({ id: String(pk), label: pk, keys: val.slice(0, MAX_SLOTS) });
          } else if (val && Array.isArray(val.keys) && val.keys.length) {
            const pid = val.id || pk;
            presets.push({ id: String(pid), label: val.label || val.name || pk, keys: val.keys.slice(0, MAX_SLOTS) });
          }
        });
      }
    }

    const defaultLineup = (catMod && Array.isArray(catMod.DEFAULT_LINEUP) && catMod.DEFAULT_LINEUP.length >= MAX_SLOTS)
      ? catMod.DEFAULT_LINEUP.slice(0, MAX_SLOTS)
      : vehicles.slice(0, MAX_SLOTS).map(function (v) { return v.key; });

    return { vehicles, byKey, categories, presets, defaultLineup };
  }

  function matchesCategory(v, cat) {
    if (!cat || cat.id === 'ALL') return true;
    const vc = String(v.category || '').toLowerCase();
    const cid = String(cat.id || '').toLowerCase();
    const clab = String(cat.label || '').toLowerCase();
    return vc === cid || vc === clab;
  }

  function sameKeySet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    const seen = {};
    for (let i = 0; i < a.length; i++) seen[a[i]] = true;
    for (let j = 0; j < b.length; j++) {
      if (!seen[b[j]]) return false;
    }
    return true;
  }

  function imageURL(v) {
    return MRC.thumbnails ? MRC.thumbnails[v.key] : 'assets/thumbnails/' + v.key + '.webp';
  }

  // The stage borrows the GLB cache and the race wheel rig. One small mirror
  // target draws the underside on the floor without cloning the vehicle.
  function createTurntablePreview(canvas, engine, MAT) {
    let renderer;
    if (typeof HTMLCanvasElement !== 'undefined' && canvas instanceof HTMLCanvasElement) {
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      } catch (_) { /* A device may limit the page to a single WebGL context. */ }
    }
    if (!renderer) {
      const still = document.getElementById('preview-still');
      if (still && canvas && canvas.nodeType === 1) {
        still.hidden = false;
        canvas.hidden = true;
        const hint = document.querySelector('.rotate-label');
        if (hint) hint.hidden = true;
      }
      return {
        setVehicle(v) { if (still) still.src = imageURL(v); },
        start() {}, stop() {}, rotate() {}
      };
    }

    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(Math.min(2, Math.max(1.6, window.devicePixelRatio || 1)));
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 60);
    const pitch = .245;
    camera.position.set(0, 15 * Math.sin(pitch), 15 * Math.cos(pitch));
    camera.lookAt(0, 0, 0);
    const turntable = new THREE.Group();
    const floor = new THREE.Group();
    scene.add(turntable, floor);
    scene.add(new THREE.HemisphereLight(0xf4faff, 0x8592a2, .95));
    function light(color, power, x, y, z) {
      const lamp = new THREE.DirectionalLight(color, power);
      lamp.position.set(x, y, z);
      scene.add(lamp);
    }
    light(0xfff2db, 1.4, 4, 6, 3);
    light(0xc1e7ff, 1.75, -4, 3, -3);
    light(0xf2f7ff, .45, -4, 1, 3);

    const target = new THREE.WebGLRenderTarget(1, 1);
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { reflection: { value: target.texture }, ground: { value: .22 } },
      vertexShader: `
        varying vec2 coord;
        void main() {
          coord = uv;
          gl_Position = vec4(position.xy, 0.99, 1.);
        }`,
      fragmentShader: `
        varying vec2 coord;
        uniform sampler2D reflection;
        uniform float ground;
        void main() {
          vec2 d = vec2(.002, .006);
          vec4 c = texture2D(reflection, coord) * .4;
          c += .15 * (texture2D(reflection, coord + d) + texture2D(reflection, coord - d)
                    + texture2D(reflection, coord + vec2(-d.x, d.y))
                    + texture2D(reflection, coord + vec2(d.x, -d.y)));
          gl_FragColor = vec4(sqrt(c.rgb), .34 * c.a * smoothstep(0., ground, coord.y));
        }`
    }));
    mirror.frustumCulled = false;
    mirror.renderOrder = -2;
    floor.add(mirror);

    // A feathered contact patch sits directly under the tread and turns with it.
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      depthWrite: false, transparent: true,
      vertexShader: `
        varying vec2 p;
        void main(){
          p = uv * 2. - 1.;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 p;
        void main() {
          vec2 q = p * p;
          float r = sqrt(sqrt(dot(q, q)));
          float a = .35 * (1. - smoothstep(.25, 1., r)) + .56 * (1. - smoothstep(.45, .76, r));
          gl_FragColor = vec4(.018, .033, .05, a);
        }`
    }));
    shadow.renderOrder = -1;
    shadow.rotation.order = 'YXZ';
    shadow.rotation.x = -Math.PI / 2;
    floor.add(shadow);

    // A broken alignment circle, foreshortened by the same lens as the car.
    const marking = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 160), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 p;
        void main() {
          p = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 p;
        void main() {
          float r = length(p);
          float a = atan(p.y, p.x);
          float arc = step(.96, abs(cos(a * 3.)));
          float line = 1. - smoothstep(.002, .002 + fwidth(r), abs(r - .962));
          float marks = step(.988, cos(a * 96.)) * step(.967, r);
          gl_FragColor = vec4(.85, .93, 1., line * (.28 + .4 * arc) + .42 * marks);
        }`
    }));
    marking.rotation.x = -Math.PI / 2;
    floor.add(marking);

    let width, height, model, activeKey, frame, lastTime, dragging, lastX;
    let radius = 1, low = 0, high = 1, entry = 0, hold = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    function fitCamera() {
      if (!width || !height) return;
      const aspect = width / height;
      const half = Math.max((high - low) / 1.74, radius / (.80 * aspect));
      const center = (high + low) * .5 - half * .017;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = center + half;
      camera.bottom = center - half;
      camera.updateProjectionMatrix();
      marking.scale.setScalar(Math.min(radius * 1.33, camera.right * .975, -camera.bottom / Math.sin(pitch)));
      mirror.material.uniforms.ground.value = Math.max(.06, -camera.bottom / (2 * half));
    }
    function syncSize() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      target.setSize(Math.ceil(width * .5), Math.ceil(height * .5));
      fitCamera();
    }

    function mount(mesh) {
      turntable.clear();
      mesh.position.set(0, 0, 0);
      mesh.updateMatrixWorld(true);
      // A ground decal is often larger than the model. Fit the visible body
      // and wheels only, including the original seven external wheel sets.
      const box = new THREE.Box3();
      const pt = new THREE.Vector3();
      function eachVertex(fn) {
        mesh.traverseVisible(function (node) {
          if (!node.isMesh) return;
          const pos = node.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            fn(pt.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld));
          }
        });
      }
      mesh.traverse(function (n) {
        if (n.isMesh && n.material.isMeshBasicMaterial && n.material.transparent && !n.material.depthWrite) n.visible = false;
      });
      eachVertex(p => box.expandByPoint(p));
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      if (box.isEmpty()) return;
      // Project each vertex's complete circular path. This bound contains
      // every angle of a drag without zooming in and out during rotation.
      radius = 0;
      high = -Infinity;
      low = Infinity;
      eachVertex(function (p) {
        const r = Math.hypot(p.x - center.x, p.z - center.z);
        const y = (p.y - box.min.y) * Math.cos(pitch);
        radius = Math.max(radius, r);
        low = Math.min(low, y - r * Math.sin(pitch));
        high = Math.max(high, y + r * Math.sin(pitch));
      });
      mesh.position.set(-center.x, -box.min.y, -center.z);
      turntable.add(mesh);
      shadow.scale.set(size.x * 1.58, size.z * 1.65, 1);
      fitCamera();
      canvas.dataset.vehicle = mesh.userData.modelSlot.userData.loadedKey || '';
    }

    function setVehicle(v) {
      if (!v || v.key === activeKey) return;
      activeKey = v.key;
      if (model) {
        model.userData.modelSlot.userData.disposed = true;
        MRC.AssetLoader.disposeStandIn(model);
      }
      // A cache hit can finish synchronously before the assignment to model.
      model = MRC.SpecialVehicleBuilder.buildPreviewMesh(v.raw, engine, MAT, function (ready) {
        if (ready === model) mount(ready);
      });
      turntable.rotation.y = -.88;
      entry = reduced.matches ? 0 : .23;
      hold = 0;
      mount(model);
    }
    function rotate(delta) {
      turntable.rotation.y += delta;
      hold = 1.6;
      entry = 0;
    }
    canvas.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      rotate((e.clientX - lastX) * 6 / width);
      lastX = e.clientX;
    });
    canvas.addEventListener('lostpointercapture', function () { dragging = false; });

    function tick(ts) {
      frame = requestAnimationFrame(tick);
      const dt = lastTime ? Math.min(.05, (ts - lastTime) / 1000) : 0;
      lastTime = ts;
      hold -= dt;
      if (!dragging && !reduced.matches && hold <= 0) {
        const step = entry * (1 - Math.exp(-8 * dt));
        entry -= step;
        turntable.rotation.y += step + dt * .16;
      }
      shadow.rotation.y = turntable.rotation.y;
      floor.visible = false;
      turntable.scale.y = -1;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      turntable.scale.y = 1;
      floor.visible = true;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    }

    function start() {
      syncSize();
      if (frame) return;
      lastTime = 0;
      frame = requestAnimationFrame(tick);
    }
    function stop() {
      if (frame) cancelAnimationFrame(frame);
      dragging = false;
      frame = null;
    }
    window.addEventListener('resize', function () { if (frame) syncSize(); });
    return { setVehicle, start, stop, rotate };
  }

  function createLobby(options = {}) {
    const { vehicles, byKey, categories, presets, defaultLineup } = getCatalogData();
    const get = id => document.getElementById(id);
    const lobby = get('vehicle-lobby');
    const grid = get('lobby-grid');
    const slots = get('lobby-slots');
    const start = get('btn-start-race');
    const toggle = get('btn-inspect-toggle');
    const search = get('lobby-search');
    const tabs = get('lobby-cats');
    const presetMenu = get('lobby-presets');
    const presetToggle = get('btn-presets');
    const toast = get('lobby-toast');
    const preview = createTurntablePreview(get('lobby-preview-canvas'), options.engine, options.MAT);
    const padNumber = n => String(n).padStart(2, '0');
    const normalize = keys => Array.from(new Set(keys || [])).filter(k => byKey[k]).slice(0, MAX_SLOTS);

    let selected = normalize(options.initialSelection || defaultLineup);
    let inspected = selected[0] || vehicles[0].key;
    let slotIndex = 0;
    let category = 0;
    let visible = vehicles;
    let opened = false;
    let launched = false;
    let toastTimer;

    function showToast(text) {
      toast.textContent = text;
      toast.classList.add('visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('visible'), 1950);
    }

    function element(tag, cls, text) {
      const el = document.createElement(tag);
      el.className = cls;
      if (text) el.textContent = text;
      return el;
    }

    function thumbnail(v, cls) {
      const img = element('img', cls);
      img.src = imageURL(v);
      img.alt = '';
      img.draggable = false;
      img.width = 320;
      img.height = 192;
      return img;
    }

    // Center on keyboard input, category changes or a slot jump. Pointer hover
    // deliberately leaves the rail still so the next click hits the same car.
    function centerCard(smooth) {
      const card = grid.querySelector('.inspected');
      if (!card || !grid.scrollTo) return;
      grid.scrollTo({
        left: card.offsetLeft + (card.offsetWidth - grid.clientWidth) * .5,
        behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'
      });
    }
    function fitName() {
      const name = get('inspect-name');
      if (!name.offsetWidth) return;
      const width = get('lobby-inspector').clientWidth;
      name.style.transform = 'scaleX(' + Math.min(1, width / name.offsetWidth) + ')';
    }

    function renderInspector() {
      const v = byKey[inspected];
      const index = visible.indexOf(v);
      get('lobby-grid-count').textContent = padNumber(index + 1) + ' / ' + padNumber(visible.length);
      get('bay-number').textContent = padNumber(vehicles.indexOf(v) + 1);
      get('inspect-badge').textContent = categories.find(c => c.id === v.category)?.label || v.badge;
      get('inspect-subtitle').textContent = v.subtitle;
      get('inspect-name').textContent = v.name;
      fitName();
      get('inspect-tagline').textContent = v.tagline;
      for (const stat of ['speed', 'drift', 'weight', 'chaos']) {
        get('stat-val-' + stat).textContent = String(v.stats[stat]);
        get('stat-bar-' + stat).style.width = v.stats[stat] + '%';
      }
      const position = selected.indexOf(inspected);
      toggle.classList.toggle('is-selected', position !== -1);
      toggle.textContent = position !== -1 ? 'Remove from P' + (position + 1)
        : selected.length < MAX_SLOTS ? 'Add to grid' : 'Replace P' + (slotIndex + 1);
      for (const card of grid.children) {
        const active = card.getAttribute('data-key') === inspected;
        card.classList.toggle('inspected', active);
        card.tabIndex = active ? 0 : -1;
      }
      for (const slot of slots.children) {
        slot.classList.toggle('inspected', slot.getAttribute('data-key') === inspected);
      }
      preview.setVehicle(v);
    }

    function inspectVehicle(key, center = true) {
      if (!byKey[key]) return;
      inspected = key;
      if (!visible.includes(byKey[key])) {
        category = 0;
        search.value = '';
        renderGrid();
        return;
      }
      renderInspector();
      if (center) centerCard(true);
    }

    function browse(delta) {
      if (!visible.length) return;
      const current = visible.indexOf(byKey[inspected]);
      const next = (current + delta + visible.length) % visible.length;
      if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      inspectVehicle(visible[next].key);
    }

    function renderGrid() {
      const query = (search.value || '').trim().toLowerCase();
      visible = vehicles.filter(v => matchesCategory(v, categories[category]) &&
        (!query || MRC.VehicleCatalog.matchesSearch(v, query)));
      Array.from(tabs.children).forEach((tab, i) => {
        tab.classList.toggle('active', i === category);
        tab.setAttribute('aria-pressed', String(i === category));
      });
      const active = tabs.children[category];
      if (active && tabs.scrollTo) {
        tabs.scrollTo({ left: active.offsetLeft - (tabs.clientWidth - active.offsetWidth) / 2 });
      }
      grid.innerHTML = '';
      toggle.hidden = !visible.length;
      if (!visible.length) {
        grid.appendChild(element('div', 'lobby-empty', 'No matches. Change category or clear the search.'));
        get('lobby-grid-count').textContent = '00 / 00';
        return;
      }
      if (!visible.includes(byKey[inspected])) inspected = visible[0].key;
      for (const v of visible) {
        const card = element('button', 'v-card');
        card.type = 'button';
        card.setAttribute('data-key', v.key);
        card.appendChild(thumbnail(v, 'v-thumbnail'));
        card.appendChild(element('span', 'v-name', v.name));
        card.appendChild(element('span', 'v-slot-pill'));
        card.addEventListener('pointermove', e => {
          if (e.pointerType === 'mouse' && (e.movementX || e.movementY) && inspected !== v.key) inspectVehicle(v.key, false);
        });
        card.addEventListener('focus', () => inspectVehicle(v.key, false));
        card.addEventListener('click', () => {
          inspectVehicle(v.key, false);
          if (selected.length < MAX_SLOTS || selected.includes(v.key)) toggleVehicle();
        });
        grid.appendChild(card);
      }
      markSelections();
      renderInspector();
      centerCard(false);
    }

    function markSelections() {
      for (const card of grid.children) {
        const key = card.getAttribute('data-key');
        if (!key) continue;
        const i = selected.indexOf(key);
        card.setAttribute('aria-pressed', String(i >= 0));
        card.querySelector('.v-slot-pill').textContent = i < 0 ? '' : 'P' + (i + 1);
      }
    }

    function renderDock() {
      const ready = selected.length === MAX_SLOTS;
      get('lobby-counter').textContent = selected.length + ' / ' + MAX_SLOTS;
      get('lobby-counter').classList.toggle('ready', ready);
      start.disabled = !ready;
      slots.innerHTML = '';
      for (let i = 0; i < MAX_SLOTS; i++) {
        const v = byKey[selected[i]];
        const slot = element('div', v ? 'grid-slot' : 'grid-slot empty');
        const number = element('span', 'slot-num', 'P' + (i + 1));
        if (v) {
          slot.setAttribute('data-key', v.key);
          const inspect = element('button', 'slot-inspect');
          inspect.type = 'button';
          inspect.title = 'Inspect P' + (i + 1) + ' · ' + v.name;
          inspect.setAttribute('aria-label', inspect.title);
          inspect.appendChild(number);
          inspect.appendChild(thumbnail(v, 'slot-thumbnail'));
          inspect.addEventListener('click', () => chooseSlot(i));
          const remove = element('button', 'slot-remove', '×');
          remove.type = 'button';
          remove.setAttribute('aria-label', 'Remove ' + v.name + ' from grid');
          remove.addEventListener('click', () => removeAt(i));
          slot.appendChild(inspect);
          slot.appendChild(remove);
        } else {
          slot.appendChild(number);
          slot.appendChild(element('span', 'slot-empty-label', '+'));
        }
        slots.appendChild(slot);
      }
      presets.forEach((p, i) => {
        const match = sameKeySet(selected, p.keys);
        presetMenu.children[i].classList.toggle('active', match);
        presetMenu.children[i].setAttribute('aria-pressed', String(match));
      });
      markSelections();
      renderInspector();
    }

    function chooseSlot(i) {
      if (!selected[i]) return;
      slotIndex = i;
      inspectVehicle(selected[i]);
    }
    function removeAt(i) {
      selected.splice(i, 1);
      slotIndex = Math.min(slotIndex, Math.max(0, selected.length - 1));
      renderDock();
    }
    function toggleVehicle() {
      const i = selected.indexOf(inspected);
      if (i >= 0) return removeAt(i);
      if (selected.length < MAX_SLOTS) {
        selected.push(inspected);
      } else {
        selected[slotIndex] = inspected;
        slotIndex = (slotIndex + 1) % MAX_SLOTS;
      }
      renderDock();
    }
    function setSelectedKeys(keys) {
      selected = normalize(keys);
      slotIndex = 0;
      if (selected.length) inspectVehicle(selected[0]);
      renderDock();
    }

    function setCategory(i) {
      category = (i + categories.length) % categories.length;
      renderGrid();
    }
    categories.forEach((cat, i) => {
      const tab = element('button', 'cat-pill', cat.label);
      tab.type = 'button';
      tab.addEventListener('click', () => setCategory(i));
      tabs.appendChild(tab);
    });
    get('prev-class').addEventListener('click', () => setCategory(category - 1));
    get('next-class').addEventListener('click', () => setCategory(category + 1));
    get('prev-car').addEventListener('click', () => browse(-1));
    get('next-car').addEventListener('click', () => browse(1));
    grid.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && !e.ctrlKey) {
        e.preventDefault();
        grid.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      }
    }, { passive: false });
    search.addEventListener('input', renderGrid);
    toggle.addEventListener('click', toggleVehicle);
    function showPresets(show) {
      presetMenu.hidden = !show;
      presetToggle.setAttribute('aria-expanded', String(show));
    }
    presets.forEach(p => {
      const btn = element('button', 'dock-preset-btn', p.label);
      btn.type = 'button';
      btn.setAttribute('data-preset', p.id);
      btn.addEventListener('click', () => {
        setSelectedKeys(p.keys);
        showPresets(false);
        presetToggle.focus();
      });
      presetMenu.appendChild(btn);
    });
    presetToggle.addEventListener('click', () => showPresets(presetMenu.hidden));
    lobby.addEventListener('pointerdown', e => {
      if (!e.target.closest('#lobby-presets, #btn-presets')) showPresets(false);
    });
    get('btn-lobby-random').addEventListener('click', () => setSelectedKeys(MRC.VehicleCatalog.getRandomLineup(MAX_SLOTS)));
    get('btn-lobby-clear').addEventListener('click', () => setSelectedKeys([]));

    function launch() {
      if (selected.length !== MAX_SLOTS) return showToast('Choose five vehicles to start.');
      close();
      if (options.onLaunchRace) options.onLaunchRace(selected.slice());
    }
    start.addEventListener('click', launch);

    function back() {
      if (!presetMenu.hidden) {
        showPresets(false);
        presetToggle.focus();
      } else if (search.value || document.activeElement === search) {
        search.value = '';
        search.blur();
        renderGrid();
      } else if (launched) close();
    }
    window.addEventListener('keydown', e => {
      if (!opened || e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'Escape') { e.preventDefault(); back(); return; }
      if (document.activeElement === search) return;
      const button = document.activeElement?.tagName === 'BUTTON';
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') browse(e.key === 'ArrowLeft' ? -1 : 1);
      else if (e.code === 'KeyQ' || e.code === 'KeyE') {
        if (button) document.activeElement.blur();
        setCategory(category + (e.code === 'KeyE' ? 1 : -1));
      }
      else if (/^[1-5]$/.test(e.key)) chooseSlot(Number(e.key) - 1);
      else if (e.key === '/') search.focus();
      else if (e.code === 'Space' && visible.length && (!button || document.activeElement.classList.contains('v-card'))) {
        if (!e.repeat) toggleVehicle();
      } else if (e.key === 'Enter' && !button) launch();
      else return;
      e.preventDefault();
    });

    // Standard mapping. Read input only while this menu has focus.
    const keyHints = Array.from(lobby.querySelectorAll('kbd[data-pad]'));
    const keyboardLabels = keyHints.map(k => k.textContent);
    let padFrame, lastButtons = [], lastPad, nextMove = 0, lastDir = 0, lastSample = 0;
    function setPadHints(connected) {
      if (connected === lastPad) return;
      lastPad = connected;
      keyHints.forEach((k, i) => { k.textContent = connected ? k.dataset.pad : keyboardLabels[i]; });
      lobby.classList.toggle('controller', connected);
    }
    function readPad(ts) {
      padFrame = requestAnimationFrame(readPad);
      if (document.hidden) return;
      const dt = Math.min(.05, (ts - lastSample) / 1000);
      lastSample = ts;
      let pad;
      try { pad = Array.from(navigator.getGamepads()).find(p => p && p.mapping === 'standard'); }
      catch (_) { cancelAnimationFrame(padFrame); }
      setPadHints(!!pad);
      if (!pad) { lastButtons = []; return; }
      const held = pad.buttons.map(b => b.pressed);
      const press = i => held[i] && !lastButtons[i];
      if (document.activeElement === search || press(1)) {
        if (press(1)) back();
        lastButtons = held;
        return;
      }
      const dir = held[14] || pad.axes[0] < -.55 ? -1 : held[15] || pad.axes[0] > .55 ? 1 : 0;
      if (dir && (dir !== lastDir || ts >= nextMove)) {
        browse(dir);
        nextMove = ts + (dir === lastDir ? 150 : 370);
      }
      lastDir = dir;
      if (Math.abs(pad.axes[2]) > .18) preview.rotate(pad.axes[2] * dt * 2.75);
      if (press(4)) setCategory(category - 1);
      if (press(5)) setCategory(category + 1);
      if (press(0) && visible.length) toggleVehicle();
      if (press(2)) get('btn-lobby-random').click();
      if (press(9)) launch();
      lastButtons = held;
    }

    function open(keys) {
      if (keys?.length) selected = normalize(keys);
      inspected = selected[0] || inspected;
      slotIndex = category = 0;
      search.value = '';
      opened = true;
      document.body.classList.add('lobby-open');
      showPresets(false);
      renderGrid();
      renderDock();
      preview.start();
      if (typeof navigator !== 'undefined' && navigator.getGamepads && !padFrame) padFrame = requestAnimationFrame(readPad);
    }
    function close() {
      // Closing at boot is also the autostart path into the running race.
      launched = true;
      if (!opened) return;
      opened = false;
      document.body.classList.remove('lobby-open');
      preview.stop();
      if (padFrame) cancelAnimationFrame(padFrame);
      padFrame = null;
    }
    window.addEventListener('resize', () => {
      if (opened) { fitName(); centerCard(false); }
    });
    if (document.fonts) document.fonts.addEventListener('loadingdone', fitName);
    return {
      open, close, isOpen: () => opened, getSelectedKeys: () => selected.slice(),
      setSelectedKeys, inspectVehicle, el: lobby
    };
  }
  MRC.Lobby = { createLobby };
})(window.MRC);
