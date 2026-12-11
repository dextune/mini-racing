/**
 * AAA Racing-Game Vehicle Selection Garage Lobby (`MRC.Lobby`):
 * - 56-vehicle searchable, category-filtered motorsport grid (`ALL`, 6 Korean categories with live counts)
 * - Right-side Live 3D Showroom Turntable (`#lobby-preview-canvas`) with drag-to-spin, auto-fit tall-vehicle
 *   camera framing, warm + cool dual rim lights, and 4 animated spec bars
 * - Bottom 5-Slot Starting Grid Dock (`P1..P5` with click-to-inspect), active-synced Presets (`data-preset`),
 *   Random 5, Clear, `Enter` / `Escape` keyboard shortcuts, and `START RACE (5/5) ▶` CTA
 * - Zero in-race GPU overhead: turntable RAF loop is strictly paused/cancelled whenever lobby is closed.
 * - Headless-safe: guards WebGL preview creation so Node performance budget tests never spawn extra renderers.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const MAX_SLOTS = 5;

  const FALLBACK_CATEGORIES = [
    { id: 'street',    label: '길거리·노점' },
    { id: 'heavy',     label: '중장비·건설' },
    { id: 'rural',     label: '농촌·특수' },
    { id: 'emergency', label: '긴급·공공' },
    { id: 'rare',      label: '희귀·이색' },
    { id: 'rally',     label: '랠리·스포츠' }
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

  function deriveBadge(raw) {
    if (raw.badge) return String(raw.badge).toUpperCase();
    const paths = (MRC.Config && MRC.Config.MODEL_PATHS) || {};
    if (paths[raw.key]) return 'GLB';
    const cat = String(raw.category || '').toLowerCase();
    if (cat.indexOf('heavy') >= 0 || cat.indexOf('중장비') >= 0) return 'HEAVY';
    if (cat.indexOf('rare') >= 0 || cat.indexOf('희귀') >= 0) return 'RARE';
    if (cat.indexOf('rally') >= 0 || cat.indexOf('랠리') >= 0) return 'RALLY';
    return 'SPECIAL';
  }

  function badgeClassFor(badge) {
    const b = String(badge || 'SPECIAL').toUpperCase();
    if (b === 'GLB') return 'badge-glb';
    if (b === 'HEAVY') return 'badge-heavy';
    if (b === 'RARE') return 'badge-rare';
    if (b === 'RALLY') return 'badge-rally';
    return 'badge-special';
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
        nameKr: raw.nameKr || raw.krName || raw.name || raw.key,
        tagline: raw.tagline || raw.desc || raw.description || 'Special drift-tuned diorama racer',
        color: raw.color || '#E8AE68',
        category: raw.category || 'rally',
        categoryKr: raw.categoryKr || '',
        badge: deriveBadge(raw),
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
            categories.push({ id: cid, label: c.label || c.nameKr || c.name || cid });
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
            presets.push({ id: String(pid), label: p.label || p.nameKr || p.name || pid, keys: p.keys.slice(0, MAX_SLOTS) });
          }
        });
      } else if (typeof catMod.PRESETS === 'object') {
        Object.keys(catMod.PRESETS).forEach(function (pk) {
          const val = catMod.PRESETS[pk];
          if (Array.isArray(val) && val.length) {
            presets.push({ id: String(pk), label: pk, keys: val.slice(0, MAX_SLOTS) });
          } else if (val && Array.isArray(val.keys) && val.keys.length) {
            const pid = val.id || pk;
            presets.push({ id: String(pid), label: val.label || val.nameKr || val.name || pk, keys: val.keys.slice(0, MAX_SLOTS) });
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
    const vck = String(v.categoryKr || '').toLowerCase();
    const cid = String(cat.id || '').toLowerCase();
    const clab = String(cat.label || '').toLowerCase();
    return vc === cid || vc === clab || vck === cid || vck === clab;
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

  // =========================================================================
  // LIVE 3D SHOWROOM TURNTABLE (Strictly browser-only & paused when closed)
  // =========================================================================
  function createTurntablePreview(canvasEl, engine, MAT) {
    const canRunWebGL = (
      typeof window !== 'undefined' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      canvasEl instanceof HTMLCanvasElement &&
      typeof THREE !== 'undefined' &&
      typeof THREE.WebGLRenderer === 'function'
    );

    if (!canRunWebGL) {
      return {
        setVehicle: function () {},
        start: function () {},
        stop: function () {}
      };
    }

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        alpha: true,
        powerPreference: 'low-power'
      });
    } catch (_) {
      return {
        setVehicle: function () {},
        start: function () {},
        stop: function () {}
      };
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 344 / 184, 0.1, 40);
    const BASE_CAM_DIR = new THREE.Vector3(2.85, 1.56, 2.95).normalize();
    let camDist = 4.32;
    let camLookY = 0.42;

    function updatePreviewCamera() {
      camera.position.set(
        BASE_CAM_DIR.x * camDist,
        BASE_CAM_DIR.y * camDist + (camLookY - 0.38) * 0.45,
        BASE_CAM_DIR.z * camDist
      );
      camera.lookAt(0, camLookY, 0);
    }
    updatePreviewCamera();

    // 4-Point Motorsport Studio Lighting (Hemi + Key + Cool Cyan Rim + Crisp Warm Rim)
    const hemi = new THREE.HemisphereLight(0xDCEBFF, 0x1A202C, 0.92);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xFFF3DE, 1.42);
    key.position.set(3.6, 5.4, 3.2);
    scene.add(key);
    const coolRim = new THREE.DirectionalLight(0x58C6FF, 0.95);
    coolRim.position.set(-3.8, 2.6, -3.2);
    scene.add(coolRim);
    const warmRim = new THREE.DirectionalLight(0xFFD08A, 1.05);
    warmRim.position.set(-2.6, 3.1, 3.5);
    scene.add(warmRim);

    // Showroom Turntable Plinth
    const turntable = new THREE.Group();
    scene.add(turntable);

    const discMat = new THREE.MeshStandardMaterial({
      color: 0x151A22, roughness: 0.42, metalness: 0.65
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.32, 0.08, 40), discMat);
    disc.position.y = -0.04;
    turntable.add(disc);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xE8AE68, transparent: true, opacity: 0.72
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.20, 1.245, 48), ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.004;
    turntable.add(ring);

    const vehicleHolder = new THREE.Group();
    turntable.add(vehicleHolder);

    const gltfLoader = (typeof THREE.GLTFLoader === 'function') ? new THREE.GLTFLoader() : null;
    const glbCache = {};
    let activeKey = null;
    let rafId = null;
    let lastTs = 0;
    let dragging = false, lastX = 0;

    canvasEl.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      try { canvasEl.setPointerCapture(e.pointerId); } catch (_) {}
    });
    canvasEl.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      turntable.rotation.y += dx * 0.012;
    });
    function endDrag(e) {
      dragging = false;
      try { canvasEl.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    canvasEl.addEventListener('pointerup', endDrag);
    canvasEl.addEventListener('pointercancel', endDrag);

    function syncSize() {
      const w = canvasEl.clientWidth || 344;
      const h = canvasEl.clientHeight || 184;
      if (w > 0 && h > 0) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    }

    function buildFallbackMesh(v) {
      const g = new THREE.Group();
      const col = new THREE.Color(v.color || '#E8AE68');
      const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.35 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0x1A2838, roughness: 0.15, metalness: 0.75 });
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1A1D22, roughness: 0.85, metalness: 0.1 });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.34, 0.74), bodyMat);
      chassis.position.y = 0.28;
      g.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.30, 0.64), glassMat);
      cabin.position.set(-0.08, 0.56, 0);
      g.add(cabin);

      const wGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.11, 16);
      wGeo.rotateX(Math.PI * 0.5);
      [[0.46, 0.15, 0.38], [0.46, 0.15, -0.38], [-0.46, 0.15, 0.38], [-0.46, 0.15, -0.38]].forEach(function (p) {
        const w = new THREE.Mesh(wGeo, wheelMat);
        w.position.set(p[0], p[1], p[2]);
        g.add(w);
      });
      return g;
    }

    function mountCenteredMesh(mesh) {
      while (vehicleHolder.children.length > 0) {
        vehicleHolder.remove(vehicleHolder.children[0]);
      }
      if (!mesh) return;
      mesh.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh);
      if (!box.isEmpty()) {
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        // Fit both horizontal footprint and vertical height so tall vehicles
        // (double_decker, crane_truck, ladder_truck, etc.) never clip the top edge.
        const horizSpan = Math.max(size.x, size.z, 0.5);
        const vertSpan = Math.max(size.y, 0.35);
        const scaleByHoriz = 1.72 / horizSpan;
        const scaleByHeight = 1.12 / vertSpan;
        const scale = Math.min(1.28, Math.max(0.42, Math.min(scaleByHoriz, scaleByHeight)));

        const wrapper = new THREE.Group();
        mesh.position.set(-center.x, -box.min.y, -center.z);
        wrapper.add(mesh);
        wrapper.scale.setScalar(scale);
        vehicleHolder.add(wrapper);

        const fittedH = vertSpan * scale;
        const fittedW = horizSpan * scale;
        camLookY = Math.min(0.56, Math.max(0.32, fittedH * 0.48));
        camDist = Math.max(4.15, fittedH * 3.75, fittedW * 2.25);
        updatePreviewCamera();
      } else {
        vehicleHolder.add(mesh);
        camLookY = 0.42;
        camDist = 4.32;
        updatePreviewCamera();
      }
    }

    function setVehicle(v) {
      if (!v || v.key === activeKey) return;
      activeKey = v.key;
      const keyForLoad = v.key;

      let mesh = null;
      if (MRC.SpecialVehicleBuilder && typeof MRC.SpecialVehicleBuilder.buildPreviewMesh === 'function') {
        try {
          mesh = MRC.SpecialVehicleBuilder.buildPreviewMesh(v.raw || v, engine, MAT);
        } catch (_) {
          mesh = null;
        }
      }
      if (!mesh) mesh = buildFallbackMesh(v);
      mountCenteredMesh(mesh);

      // If vehicle has a real Blender GLB model, hydrate it smoothly on top of the turntable
      const modelPaths = (MRC.Config && MRC.Config.MODEL_PATHS) || {};
      const glbUrl = modelPaths[v.key];
      if (glbUrl && gltfLoader) {
        if (glbCache[v.key]) {
          mountCenteredMesh(glbCache[v.key].clone(true));
        } else {
          gltfLoader.load(glbUrl, function (gltf) {
            if (!gltf || !gltf.scene) return;
            glbCache[keyForLoad] = gltf.scene;
            if (activeKey === keyForLoad) {
              mountCenteredMesh(gltf.scene.clone(true));
            }
          }, undefined, function () {});
        }
      }
    }

    function tick(ts) {
      rafId = requestAnimationFrame(tick);
      const dt = lastTs ? Math.min((ts - lastTs) * 0.001, 0.05) : 0.016;
      lastTs = ts;
      if (!dragging) turntable.rotation.y += dt * 0.62;
      renderer.render(scene, camera);
    }

    function start() {
      syncSize();
      if (rafId !== null) return;
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }

    function stop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    window.addEventListener('resize', function () {
      if (rafId !== null) syncSize();
    });

    return { setVehicle, start, stop };
  }

  // =========================================================================
  // MAIN LOBBY CONTROLLER
  // =========================================================================
  function createLobby(opts) {
    const options = opts || {};
    const engine = options.engine || null;
    const MAT = options.MAT || null;
    const onLaunchRace = typeof options.onLaunchRace === 'function' ? options.onLaunchRace : function () {};

    const catalog = getCatalogData();
    const vehicles = catalog.vehicles;
    const byKey = catalog.byKey;
    const categories = catalog.categories;
    const presets = catalog.presets;

    let activeCategory = 'ALL';
    let searchQuery = '';
    let selectedKeys = [];
    let inspectedKey = null;
    let isOpenFlag = false;
    let hasLaunchedOnce = false;
    let toastTimer = null;
    const presetButtons = [];

    // DOM references (null-safe for minimal DOM mocks)
    const elLobby = document.getElementById('vehicle-lobby');
    const elSubtitle = document.getElementById('lobby-subtitle');
    const elSearch = document.getElementById('lobby-search');
    const elCats = document.getElementById('lobby-cats');
    const elGridCount = document.getElementById('lobby-grid-count');
    const elGrid = document.getElementById('lobby-grid');
    const elPreviewCanvas = document.getElementById('lobby-preview-canvas');
    const elInspectBadge = document.getElementById('inspect-badge');
    const elInspectSlotTag = document.getElementById('inspect-slot-tag');
    const elInspectSwatch = document.getElementById('inspect-swatch');
    const elInspectNameKr = document.getElementById('inspect-name-kr');
    const elInspectNameEn = document.getElementById('inspect-name-en');
    const elInspectTagline = document.getElementById('inspect-tagline');
    const elBtnInspectToggle = document.getElementById('btn-inspect-toggle');
    const elDock = document.getElementById('lobby-dock');
    const elCounter = document.getElementById('lobby-counter');
    const elPresets = document.getElementById('lobby-presets');
    const elBtnRandom = document.getElementById('btn-lobby-random');
    const elBtnClear = document.getElementById('btn-lobby-clear');
    const elSlots = document.getElementById('lobby-slots');
    const elBtnStart = document.getElementById('btn-start-race');
    const elToast = document.getElementById('lobby-toast');

    const statBars = {
      speed:  { bar: document.getElementById('stat-bar-speed'),  val: document.getElementById('stat-val-speed') },
      drift:  { bar: document.getElementById('stat-bar-drift'),  val: document.getElementById('stat-val-drift') },
      weight: { bar: document.getElementById('stat-bar-weight'), val: document.getElementById('stat-val-weight') },
      chaos:  { bar: document.getElementById('stat-bar-chaos'),  val: document.getElementById('stat-val-chaos') }
    };

    const preview = createTurntablePreview(elPreviewCanvas, engine, MAT);

    if (elSubtitle) {
      elSubtitle.textContent = 'SPECIAL GARAGE · ' + vehicles.length + ' VEHICLES';
    }

    function normalizeKeys(keys) {
      const out = [];
      const seen = {};
      (keys || []).forEach(function (k) {
        if (byKey[k] && !seen[k] && out.length < MAX_SLOTS) {
          seen[k] = true;
          out.push(k);
        }
      });
      return out;
    }

    selectedKeys = normalizeKeys(options.initialSelection && options.initialSelection.length ? options.initialSelection : catalog.defaultLineup);
    inspectedKey = selectedKeys[0] || (vehicles[0] ? vehicles[0].key : null);

    function showToast(msg) {
      if (elToast) {
        elToast.textContent = msg;
        elToast.classList.add('visible');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
          elToast.classList.remove('visible');
        }, 2300);
      }
      if (elDock && elDock.classList) {
        elDock.classList.remove('dock-pulse');
        if (typeof elDock.offsetWidth === 'number') void elDock.offsetWidth;
        elDock.classList.add('dock-pulse');
      }
    }

    function getFilteredVehicles() {
      const q = searchQuery.trim().toLowerCase();
      const activeCatObj = categories.find(function (c) { return c.id === activeCategory; }) || categories[0];
      return vehicles.filter(function (v) {
        if (!matchesCategory(v, activeCatObj)) return false;
        if (!q) return true;
        return (
          v.nameKr.toLowerCase().indexOf(q) >= 0 ||
          v.name.toLowerCase().indexOf(q) >= 0 ||
          v.key.toLowerCase().indexOf(q) >= 0 ||
          v.tagline.toLowerCase().indexOf(q) >= 0 ||
          v.badge.toLowerCase().indexOf(q) >= 0
        );
      });
    }

    function renderCategories() {
      if (!elCats) return;
      elCats.textContent = '';
      if (elCats.children && elCats.children.length) elCats.children.length = 0;

      categories.forEach(function (cat) {
        const count = cat.id === 'ALL'
          ? vehicles.length
          : vehicles.filter(function (v) { return matchesCategory(v, cat); }).length;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-pill' + (activeCategory === cat.id ? ' active' : '');
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', activeCategory === cat.id ? 'true' : 'false');

        const lbl = document.createElement('span');
        lbl.textContent = cat.label;
        const cnt = document.createElement('span');
        cnt.className = 'cat-count';
        cnt.textContent = String(count);

        btn.appendChild(lbl);
        btn.appendChild(cnt);
        btn.addEventListener('click', function () {
          activeCategory = cat.id;
          renderCategories();
          renderGrid();
        });
        elCats.appendChild(btn);
      });
    }

    function syncPresetActiveState() {
      for (let i = 0; i < presetButtons.length; i++) {
        const item = presetButtons[i];
        const isMatch = sameKeySet(selectedKeys, item.keys);
        if (item.btn.classList) item.btn.classList.toggle('active', isMatch);
        if (item.btn.setAttribute) item.btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
      }
    }

    function renderPresets() {
      if (!elPresets || !presets.length) return;
      presetButtons.length = 0;
      presets.forEach(function (preset) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dock-preset-btn';
        btn.setAttribute('data-preset', preset.id);
        btn.setAttribute('aria-pressed', 'false');
        btn.textContent = preset.label;
        const validKeys = normalizeKeys(preset.keys);
        btn.addEventListener('click', function () {
          if (validKeys.length) {
            selectedKeys = validKeys.slice();
            inspectVehicle(selectedKeys[0]);
            syncSelectionUI();
          }
        });
        if (elBtnRandom && typeof elPresets.insertBefore === 'function') {
          elPresets.insertBefore(btn, elBtnRandom);
        } else {
          elPresets.appendChild(btn);
        }
        presetButtons.push({ id: preset.id, keys: validKeys, btn: btn });
      });
      syncPresetActiveState();
    }

    function renderGrid() {
      if (!elGrid) return;
      const list = getFilteredVehicles();
      if (elGridCount) {
        elGridCount.textContent = 'SHOWING ' + list.length + ' / ' + vehicles.length + ' VEHICLES';
      }

      elGrid.textContent = '';
      if (elGrid.children && elGrid.children.length) elGrid.children.length = 0;

      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'lobby-empty';
        empty.textContent = '검색 조건에 맞는 차량이 없습니다.';
        elGrid.appendChild(empty);
        return;
      }

      list.forEach(function (v) {
        const slotIdx = selectedKeys.indexOf(v.key);
        const isSelected = slotIdx >= 0;
        const isInspected = inspectedKey === v.key;

        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'v-card' + (isSelected ? ' selected' : '') + (isInspected ? ' inspected' : '');
        card.setAttribute('data-key', v.key);
        if (card.style && typeof card.style.setProperty === 'function') {
          card.style.setProperty('--v-color', v.color);
        }

        const stripe = document.createElement('div');
        stripe.className = 'v-card-stripe';
        if (stripe.style) stripe.style.backgroundColor = v.color;

        const body = document.createElement('div');
        body.className = 'v-card-body';

        const top = document.createElement('div');
        top.className = 'v-card-top';

        const badge = document.createElement('span');
        badge.className = 'v-badge ' + badgeClassFor(v.badge);
        badge.textContent = v.badge;

        const slotPill = document.createElement('span');
        slotPill.className = 'v-slot-pill';
        slotPill.textContent = isSelected ? ('P' + (slotIdx + 1)) : '';

        top.appendChild(badge);
        top.appendChild(slotPill);

        const nmKr = document.createElement('div');
        nmKr.className = 'v-name-kr';
        nmKr.textContent = v.nameKr;

        const nmEn = document.createElement('div');
        nmEn.className = 'v-name-en';
        nmEn.textContent = v.name;

        const mini = document.createElement('div');
        mini.className = 'v-mini-stats';

        // Mini SPD
        const s1 = document.createElement('div');
        s1.className = 'v-mini-stat';
        const l1 = document.createElement('div');
        l1.className = 'v-mini-label';
        l1.textContent = 'SPD ' + v.stats.speed;
        const t1 = document.createElement('div');
        t1.className = 'v-mini-track';
        const f1 = document.createElement('div');
        f1.className = 'v-mini-fill';
        if (f1.style) f1.style.width = v.stats.speed + '%';
        t1.appendChild(f1);
        s1.appendChild(l1);
        s1.appendChild(t1);

        // Mini DRF
        const s2 = document.createElement('div');
        s2.className = 'v-mini-stat';
        const l2 = document.createElement('div');
        l2.className = 'v-mini-label';
        l2.textContent = 'DRF ' + v.stats.drift;
        const t2 = document.createElement('div');
        t2.className = 'v-mini-track';
        const f2 = document.createElement('div');
        f2.className = 'v-mini-fill drf';
        if (f2.style) f2.style.width = v.stats.drift + '%';
        t2.appendChild(f2);
        s2.appendChild(l2);
        s2.appendChild(t2);

        mini.appendChild(s1);
        mini.appendChild(s2);

        body.appendChild(top);
        body.appendChild(nmKr);
        body.appendChild(nmEn);
        body.appendChild(mini);

        card.appendChild(stripe);
        card.appendChild(body);

        card.addEventListener('mouseenter', function () { inspectVehicle(v.key); });
        card.addEventListener('focus', function () { inspectVehicle(v.key); });
        card.addEventListener('click', function () {
          inspectVehicle(v.key);
          toggleVehicle(v.key);
        });

        elGrid.appendChild(card);
      });
    }

    function renderInspector() {
      const v = byKey[inspectedKey] || vehicles[0];
      if (!v) return;
      inspectedKey = v.key;

      const slotIdx = selectedKeys.indexOf(v.key);
      const isSelected = slotIdx >= 0;

      if (elInspectBadge) {
        elInspectBadge.className = 'v-badge ' + badgeClassFor(v.badge);
        elInspectBadge.textContent = v.badge;
      }
      if (elInspectSlotTag) {
        elInspectSlotTag.textContent = isSelected ? ('P' + (slotIdx + 1)) : '';
        elInspectSlotTag.classList.toggle('visible', isSelected);
      }
      if (elInspectSwatch && elInspectSwatch.style) {
        elInspectSwatch.style.backgroundColor = v.color;
      }
      if (elInspectNameKr) elInspectNameKr.textContent = v.nameKr;
      if (elInspectNameEn) elInspectNameEn.textContent = v.name;
      if (elInspectTagline) elInspectTagline.textContent = v.tagline;

      ['speed', 'drift', 'weight', 'chaos'].forEach(function (statName) {
        const entry = statBars[statName];
        const val = v.stats[statName];
        if (entry && entry.bar && entry.bar.style) entry.bar.style.width = val + '%';
        if (entry && entry.val) entry.val.textContent = String(val);
      });

      if (elBtnInspectToggle) {
        elBtnInspectToggle.textContent = isSelected ? '✓ 출전 명단에서 제거' : '+ 출전 슬롯에 추가';
        elBtnInspectToggle.classList.toggle('is-selected', isSelected);
      }

      preview.setVehicle(v);
    }

    function renderDock() {
      const count = selectedKeys.length;
      const isReady = count === MAX_SLOTS;

      if (elCounter) {
        elCounter.textContent = count + ' / ' + MAX_SLOTS + (isReady ? ' READY' : ' SELECT');
        elCounter.classList.toggle('ready', isReady);
      }

      if (elBtnStart) {
        elBtnStart.textContent = 'START RACE (' + count + '/' + MAX_SLOTS + ') ▶';
        elBtnStart.disabled = !isReady;
      }

      syncPresetActiveState();

      if (!elSlots) return;
      elSlots.textContent = '';
      if (elSlots.children && elSlots.children.length) elSlots.children.length = 0;

      for (let i = 0; i < MAX_SLOTS; i++) {
        const key = selectedKeys[i];
        const v = key ? byKey[key] : null;
        const slot = document.createElement('div');
        const isInspected = !!(v && v.key === inspectedKey);
        slot.className = 'grid-slot' + (v ? (isInspected ? ' inspected' : '') : ' empty');

        if (v) {
          slot.setAttribute('data-key', v.key);
          slot.setAttribute('role', 'button');
          slot.setAttribute('tabindex', '0');

          const head = document.createElement('div');
          head.className = 'slot-head';

          const numWrap = document.createElement('div');
          numWrap.className = 'slot-num-wrap';
          const num = document.createElement('span');
          num.className = 'slot-num';
          num.textContent = 'P' + (i + 1);
          const sw = document.createElement('span');
          sw.className = 'slot-swatch';
          if (sw.style) sw.style.backgroundColor = v.color;
          numWrap.appendChild(num);
          numWrap.appendChild(sw);

          const rm = document.createElement('button');
          rm.type = 'button';
          rm.className = 'slot-remove';
          rm.setAttribute('aria-label', v.nameKr + ' 제거');
          rm.textContent = '×';
          rm.addEventListener('click', function (e) {
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            removeVehicle(v.key);
          });

          head.appendChild(numWrap);
          head.appendChild(rm);

          const nmKr = document.createElement('div');
          nmKr.className = 'slot-name-kr';
          nmKr.textContent = v.nameKr;

          const nmEn = document.createElement('div');
          nmEn.className = 'slot-name-en';
          nmEn.textContent = v.name;

          slot.appendChild(head);
          slot.appendChild(nmKr);
          slot.appendChild(nmEn);

          slot.addEventListener('click', function (e) {
            if (e && e.target && e.target.classList && e.target.classList.contains('slot-remove')) return;
            inspectVehicle(v.key);
          });
        } else {
          const emptyNum = document.createElement('span');
          emptyNum.className = 'slot-num';
          emptyNum.textContent = 'P' + (i + 1);
          const emptyLbl = document.createElement('span');
          emptyLbl.className = 'slot-empty-label';
          emptyLbl.textContent = 'EMPTY SLOT';
          slot.appendChild(emptyNum);
          slot.appendChild(emptyLbl);
        }

        elSlots.appendChild(slot);
      }
    }

    function syncSelectionUI() {
      renderGrid();
      renderInspector();
      renderDock();
    }

    function inspectVehicle(key) {
      if (!byKey[key]) return;
      inspectedKey = key;
      renderInspector();
      // Update inspected highlight on both grid cards and dock slots without full rebuild
      if (elGrid && elGrid.children) {
        for (let i = 0; i < elGrid.children.length; i++) {
          const ch = elGrid.children[i];
          if (ch && ch.getAttribute && ch.classList) {
            ch.classList.toggle('inspected', ch.getAttribute('data-key') === key);
          }
        }
      }
      if (elSlots && elSlots.children) {
        for (let j = 0; j < elSlots.children.length; j++) {
          const sl = elSlots.children[j];
          if (sl && sl.getAttribute && sl.classList) {
            sl.classList.toggle('inspected', sl.getAttribute('data-key') === key);
          }
        }
      }
    }

    function removeVehicle(key) {
      const idx = selectedKeys.indexOf(key);
      if (idx < 0) return;
      selectedKeys.splice(idx, 1);
      syncSelectionUI();
    }

    function toggleVehicle(key) {
      if (!byKey[key]) return;
      const idx = selectedKeys.indexOf(key);
      if (idx >= 0) {
        selectedKeys.splice(idx, 1);
        syncSelectionUI();
        return;
      }
      if (selectedKeys.length >= MAX_SLOTS) {
        showToast('5대가 모두 선택되었습니다 — 슬롯에서 해제 후 선택하세요');
        return;
      }
      selectedKeys.push(key);
      syncSelectionUI();
    }

    function launchSelected() {
      if (selectedKeys.length !== MAX_SLOTS) {
        showToast('출전할 차량 5대를 모두 선택해 주세요');
        return;
      }
      hasLaunchedOnce = true;
      close();
      onLaunchRace(selectedKeys.slice());
    }

    // Wire static controls
    if (elSearch) {
      elSearch.addEventListener('input', function () {
        searchQuery = elSearch.value || '';
        renderGrid();
      });
    }

    if (elBtnInspectToggle) {
      elBtnInspectToggle.addEventListener('click', function () {
        if (inspectedKey) toggleVehicle(inspectedKey);
      });
    }

    if (elBtnRandom) {
      elBtnRandom.addEventListener('click', function () {
        const pool = vehicles.map(function (v) { return v.key; });
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        selectedKeys = pool.slice(0, MAX_SLOTS);
        if (selectedKeys[0]) inspectedKey = selectedKeys[0];
        syncSelectionUI();
      });
    }

    if (elBtnClear) {
      elBtnClear.addEventListener('click', function () {
        selectedKeys = [];
        syncSelectionUI();
      });
    }

    if (elBtnStart) {
      elBtnStart.addEventListener('click', launchSelected);
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', function (e) {
        if (!isOpenFlag || !e) return;
        if (e.key === 'Escape' && hasLaunchedOnce) {
          close();
          return;
        }
        if (e.key === 'Enter' && selectedKeys.length === MAX_SLOTS) {
          const activeEl = (typeof document !== 'undefined') ? document.activeElement : null;
          if (activeEl && activeEl === elSearch) return;
          const tag = activeEl && activeEl.tagName ? String(activeEl.tagName).toUpperCase() : '';
          if (tag === 'INPUT' || tag === 'TEXTAREA') return;
          if (typeof e.preventDefault === 'function') e.preventDefault();
          launchSelected();
        }
      });
    }

    function open(currentKeys) {
      if (Array.isArray(currentKeys) && currentKeys.length) {
        selectedKeys = normalizeKeys(currentKeys);
        if (selectedKeys[0]) inspectedKey = selectedKeys[0];
      }
      isOpenFlag = true;
      if (document.body && document.body.classList) {
        document.body.classList.add('lobby-open');
      }
      renderCategories();
      syncSelectionUI();
      preview.start();
    }

    function close() {
      isOpenFlag = false;
      if (document.body && document.body.classList) {
        document.body.classList.remove('lobby-open');
      }
      preview.stop();
    }

    renderPresets();
    renderCategories();
    syncSelectionUI();

    return {
      open: open,
      close: close,
      isOpen: function () { return isOpenFlag; },
      getSelectedKeys: function () { return selectedKeys.slice(); },
      setSelectedKeys: function (keys) {
        selectedKeys = normalizeKeys(keys);
        if (selectedKeys[0]) inspectedKey = selectedKeys[0];
        syncSelectionUI();
      },
      inspectVehicle: inspectVehicle,
      el: elLobby
    };
  }

  MRC.Lobby = { createLobby };
})(window.MRC);
