/**
 * Schema-Driven Dynamic 56-Vehicle Fleet Factory & Unified Single-Draw-Call GPU Particle Pools:
 * - Zero duplicated wheel/headbeam/shadow/booster code across all 56 vehicles!
 * - Dynamically spawns any 5-car lineup (`spawnFleet(selectedKeys)`) on a crisp staggered grid,
 *   routing GLB vehicles to fallback+hydration and all 49 special vehicles to `MRC.SpecialVehicleBuilder`.
 * - Cleanly despawns fleets (`despawnFleet(fleet)`) without disposing shared `MRC.Registry` or `MAT` resources.
 * - Unified Ring-Buffer GPU Particle Systems:
 *   1. Volumetric Thermal/Nitro Exhaust Fire (`firePoints`) + Embers (`embPoints`)
 *   2. Multi-Mode Vapor/Smoke Pool (`smokePoints`): Tire Smoke, Gravel Dust, Street-Food Steam,
 *      Chaff Harvest Dust, & Diesel Stack Puffs!
 *   3. Instanced Collision Sparks (`sparkInst`)
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const DEFAULT_WHEELS = [
    { x:  0.44, y: 0.125, z:  0.34, r: 0.125, w: 0.092, steer: true,  style: 'rally_alloy', rim: 'rimSilver' },
    { x:  0.44, y: 0.125, z: -0.34, r: 0.125, w: 0.092, steer: true,  style: 'rally_alloy', rim: 'rimSilver' },
    { x: -0.42, y: 0.125, z:  0.34, r: 0.125, w: 0.092, steer: false, style: 'rally_alloy', rim: 'rimSilver' },
    { x: -0.42, y: 0.125, z: -0.34, r: 0.125, w: 0.092, steer: false, style: 'rally_alloy', rim: 'rimSilver' }
  ];

  function createVehicleSystem(engine, MAT, createNormalMapFromHeight) {
    const { scene } = engine;
    const { fbm2D, clamp, makeCanvas, releaseCanvasOnUpload, enableShadows } = MRC.Math;
    const P = MRC.Primitives;
    const wheelFactory = MRC.WheelRig.createWheelRigFactory(engine, MAT, createNormalMapFromHeight);

    if (MRC.SpecialVehicleBuilder && typeof MRC.SpecialVehicleBuilder.setSharedWheelFactory === 'function') {
      MRC.SpecialVehicleBuilder.setSharedWheelFactory(wheelFactory);
    }

    // =========================================================================
    // 1. UNIFIED SINGLE-DRAW-CALL GPU EXHAUST FIRE, EMBER, SMOKE/STEAM/DIESEL & SPARK POOLS
    // =========================================================================
    const REAL_FIRE_TEX = (function () {
      const S = 96, c = makeCanvas(S, S), ctx = c.getContext('2d'), img = ctx.createImageData(S, S);
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const dx = (x / S - 0.5) * 2.0, dy = (y / S - 0.5) * 2.0;
          const r = Math.sqrt(dx * dx + dy * dy);
          const n1 = fbm2D(x * 0.08 + 4.1, y * 0.08 + 2.3, 991, 3);
          const warpR = r - (n1 - 0.5) * 0.44;
          const core = clamp(1.0 - warpR * 1.14, 0, 1);
          const alpha = Math.pow(core, 1.85);
          const idx = (y * S + x) * 4;
          img.data[idx]     = 255;
          img.data[idx + 1] = Math.round(255 * clamp(0.65 + core * 0.35, 0, 1));
          img.data[idx + 2] = Math.round(255 * clamp(0.35 + core * 0.65, 0, 1));
          img.data[idx + 3] = Math.round(alpha * 255);
        }
      }
      ctx.putImageData(img, 0, 0);
      const t = releaseCanvasOnUpload(new THREE.CanvasTexture(c));
      t.needsUpdate = true;
      return t;
    })();

    const EMBER_SPARK_TEX = (function () {
      const S = 32, c = makeCanvas(S, S), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      g.addColorStop(0.0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,220,140,0.85)');
      g.addColorStop(1.0, 'rgba(255,120,20,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      const t = releaseCanvasOnUpload(new THREE.CanvasTexture(c));
      t.needsUpdate = true;
      return t;
    })();

    const SMOKE_TEX = (function () {
      const S = 64, c = makeCanvas(S, S), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
      g.addColorStop(0.0, 'rgba(255,255,255,0.56)');
      g.addColorStop(0.5, 'rgba(235,232,225,0.26)');
      g.addColorStop(1.0, 'rgba(220,218,210,0.0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
      const t = releaseCanvasOnUpload(new THREE.CanvasTexture(c));
      t.needsUpdate = true;
      return t;
    })();

    const FIRE_CNT = 140, EMBER_CNT = 56, SMOKE_CNT = 108, SPARK_CNT = 36;
    const firePosArr = new Float32Array(FIRE_CNT * 3), fireColArr = new Float32Array(FIRE_CNT * 3), fireState = [];
    for (let i = 0; i < FIRE_CNT; i++) {
      firePosArr[i * 3 + 1] = -999;
      fireState.push({ active: false, life: 0, maxLife: 0.2, mode: 0, vx: 0, vy: 0, vz: 0 });
    }
    const fireGeo = new THREE.BufferGeometry();
    fireGeo.setAttribute('position', new THREE.BufferAttribute(firePosArr, 3));
    fireGeo.setAttribute('color', new THREE.BufferAttribute(fireColArr, 3));
    const firePoints = new THREE.Points(fireGeo, new THREE.PointsMaterial({
      size: 0.42, map: REAL_FIRE_TEX, vertexColors: true, transparent: true, opacity: 0.92,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    }));
    firePoints.frustumCulled = false; firePoints.userData.dynamic = true;

    const embPosArr = new Float32Array(EMBER_CNT * 3), embColArr = new Float32Array(EMBER_CNT * 3), embState = [];
    for (let i = 0; i < EMBER_CNT; i++) {
      embPosArr[i * 3 + 1] = -999;
      embState.push({ active: false, life: 0, maxLife: 0.25, mode: 0, vx: 0, vy: 0, vz: 0 });
    }
    const embGeo = new THREE.BufferGeometry();
    embGeo.setAttribute('position', new THREE.BufferAttribute(embPosArr, 3));
    embGeo.setAttribute('color', new THREE.BufferAttribute(embColArr, 3));
    const embPoints = new THREE.Points(embGeo, new THREE.PointsMaterial({
      size: 0.11, map: EMBER_SPARK_TEX, vertexColors: true, transparent: true, opacity: 0.95,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    }));
    embPoints.frustumCulled = false; embPoints.userData.dynamic = true;

    // Multi-mode Smoke/Dust/Steam/Diesel/Chaff Ring-Buffer Pool:
    // kind: 0 = tire smoke, 1 = gravel dust, 2 = street-food steam, 3 = diesel stack puff, 4 = golden wheat chaff
    const smokePosArr = new Float32Array(SMOKE_CNT * 3), smokeColArr = new Float32Array(SMOKE_CNT * 3), smokeState = [];
    for (let i = 0; i < SMOKE_CNT; i++) {
      smokePosArr[i * 3 + 1] = -999;
      smokeState.push({ active: false, life: 1, rate: 1.4, kind: 0, vx: 0, vy: 0, vz: 0 });
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePosArr, 3));
    smokeGeo.setAttribute('color', new THREE.BufferAttribute(smokeColArr, 3));
    const smokePoints = new THREE.Points(smokeGeo, new THREE.PointsMaterial({
      size: 0.88, map: SMOKE_TEX, vertexColors: true, transparent: true, opacity: 0.62,
      depthWrite: false, sizeAttenuation: true
    }));
    smokePoints.frustumCulled = false; smokePoints.userData.dynamic = true;

    const sparkInst = new THREE.InstancedMesh(
      MRC.Registry.boxGeo(0.038, 0.038, 0.20, false),
      new THREE.MeshBasicMaterial({ color: 0xFFC258, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }),
      SPARK_CNT
    );
    sparkInst.frustumCulled = false; sparkInst.userData.dynamic = true;
    const sparkState = [];
    const _spDummy = new THREE.Object3D();
    for (let i = 0; i < SPARK_CNT; i++) {
      _spDummy.position.set(0, -999, 0); _spDummy.scale.setScalar(0.001); _spDummy.updateMatrix();
      sparkInst.setMatrixAt(i, _spDummy.matrix);
      sparkState.push({ active: false, life: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0 });
    }

    function initFX() {
      scene.add(firePoints, embPoints, smokePoints, sparkInst);
    }

    let fireCursor = 0, emberCursor = 0, pCursor = 0, spCursor = 0;

    function spawnRealExhaustFire(worldPos, jetDir, mode, intensity) {
      const isCatch = mode === 'catchup' ? 1 : 0;
      for (let k = 0; k < 2; k++) {
        const idx = (fireCursor++) % FIRE_CNT;
        const p = fireState[idx], b = idx * 3, rOff = Math.random() * 0.10;
        p.active = true; p.life = 0; p.maxLife = (0.14 + Math.random() * 0.12) * intensity; p.mode = isCatch;
        firePosArr[b]     = worldPos.x + jetDir.x * rOff + (Math.random() - 0.5) * 0.04;
        firePosArr[b + 1] = worldPos.y + jetDir.y * rOff + (Math.random() - 0.5) * 0.03;
        firePosArr[b + 2] = worldPos.z + jetDir.z * rOff + (Math.random() - 0.5) * 0.04;
        const jetSpd = (3.3 + Math.random() * 2.5) * intensity;
        p.vx = jetDir.x * jetSpd + (Math.random() - 0.5) * 0.80;
        p.vy = jetDir.y * jetSpd + 0.35 + Math.random() * 0.55;
        p.vz = jetDir.z * jetSpd + (Math.random() - 0.5) * 0.80;
      }
      if (Math.random() < 0.48) {
        const idx = (emberCursor++) % EMBER_CNT;
        const e = embState[idx], b = idx * 3;
        e.active = true; e.life = 0; e.maxLife = 0.20 + Math.random() * 0.20; e.mode = isCatch;
        embPosArr[b] = worldPos.x; embPosArr[b + 1] = worldPos.y; embPosArr[b + 2] = worldPos.z;
        const es = 4.8 + Math.random() * 3.2;
        e.vx = jetDir.x * es + (Math.random() - 0.5) * 1.6;
        e.vy = jetDir.y * es + 0.4 + Math.random() * 1.0;
        e.vz = jetDir.z * es + (Math.random() - 0.5) * 1.6;
      }
    }

    function spawnVaporPuff(pos, kind, vxBias, vyBias, vzBias) {
      const idx = (pCursor++) % SMOKE_CNT;
      const p = smokeState[idx], b = idx * 3;
      p.active = true; p.life = 0; p.kind = kind || 0;
      p.rate = kind === 2 ? 1.75 : (kind === 3 ? 1.65 : (kind === 1 ? 1.15 : 1.50));
      smokePosArr[b]     = pos.x + (Math.random() - 0.5) * 0.06;
      smokePosArr[b + 1] = pos.y + (kind >= 2 ? 0.02 : 0.08);
      smokePosArr[b + 2] = pos.z + (Math.random() - 0.5) * 0.06;
      p.vx = (vxBias || 0) + (Math.random() - 0.5) * (kind >= 2 ? 0.38 : 0.72);
      p.vy = (vyBias !== undefined ? vyBias : (kind === 1 ? 0.55 : 0.40)) + Math.random() * 0.32;
      p.vz = (vzBias || 0) + (Math.random() - 0.5) * (kind >= 2 ? 0.38 : 0.72);
    }

    function spawnDriftParticle(pos, intensity, isGravel) {
      spawnVaporPuff(pos, isGravel ? 1 : 0, 0, isGravel ? 0.55 : 0.38, 0);
    }

    function spawnWallSparks(pos, count) {
      const n = count || 4;
      for (let k = 0; k < n; k++) {
        const sp = sparkState[(spCursor++) % SPARK_CNT];
        sp.active = true; sp.life = 0;
        sp.x = pos.x; sp.y = pos.y; sp.z = pos.z;
        sp.vx = (Math.random() - 0.5) * 3.8;
        sp.vy = 1.4 + Math.random() * 2.2;
        sp.vz = (Math.random() - 0.5) * 3.8;
      }
    }

    function updateRealExhaustFire(dt) {
      let anyFire = false, anyEmb = false;
      for (let i = 0; i < FIRE_CNT; i++) {
        const p = fireState[i];
        if (!p.active) continue;
        anyFire = true; p.life += dt;
        const b = i * 3;
        if (p.life >= p.maxLife) {
          p.active = false; firePosArr[b + 1] = -999;
          fireColArr[b] = 0; fireColArr[b + 1] = 0; fireColArr[b + 2] = 0;
          continue;
        }
        const t = p.life / p.maxLife, drag = 1 - Math.min(dt * 3.5, 0.5);
        firePosArr[b] += p.vx * dt; firePosArr[b + 1] += p.vy * dt; firePosArr[b + 2] += p.vz * dt;
        p.vx *= drag; p.vy = p.vy * drag + 1.4 * dt; p.vz *= drag;
        const fade = Math.sin(t * Math.PI);
        if (p.mode === 1) {
          fireColArr[b] = fade * (1.0 - t * 0.15);
          fireColArr[b + 1] = fade * clamp(0.95 - t * 0.82, 0.08, 1.0);
          fireColArr[b + 2] = fade * clamp(0.75 - t * 1.50, 0.02, 1.0);
        } else {
          fireColArr[b] = fade * clamp(0.90 - t * 0.80, 0.10, 1.0);
          fireColArr[b + 1] = fade * clamp(1.00 - t * 0.55, 0.25, 1.0);
          fireColArr[b + 2] = fade;
        }
      }
      if (anyFire) { fireGeo.attributes.position.needsUpdate = true; fireGeo.attributes.color.needsUpdate = true; }

      for (let i = 0; i < EMBER_CNT; i++) {
        const e = embState[i];
        if (!e.active) continue;
        anyEmb = true; e.life += dt;
        const b = i * 3;
        if (e.life >= e.maxLife) {
          e.active = false; embPosArr[b + 1] = -999;
          embColArr[b] = 0; embColArr[b + 1] = 0; embColArr[b + 2] = 0;
          continue;
        }
        const t = e.life / e.maxLife, fade = 1 - t;
        embPosArr[b] += e.vx * dt; embPosArr[b + 1] += e.vy * dt; embPosArr[b + 2] += e.vz * dt;
        e.vy -= 2.2 * dt;
        if (e.mode === 1) { embColArr[b] = fade; embColArr[b + 1] = fade * 0.78; embColArr[b + 2] = fade * 0.35; }
        else { embColArr[b] = fade * 0.65; embColArr[b + 1] = fade * 0.94; embColArr[b + 2] = fade; }
      }
      if (anyEmb) { embGeo.attributes.position.needsUpdate = true; embGeo.attributes.color.needsUpdate = true; }
    }

    function updateVehicleFX(dt) {
      let anySmoke = false;
      for (let i = 0; i < SMOKE_CNT; i++) {
        const sp = smokeState[i];
        if (!sp.active) continue;
        anySmoke = true;
        sp.life += dt * sp.rate;
        const b = i * 3;
        if (sp.life >= 1) {
          sp.active = false; smokePosArr[b + 1] = -999;
          smokeColArr[b] = 0; smokeColArr[b + 1] = 0; smokeColArr[b + 2] = 0;
          continue;
        }
        smokePosArr[b] += sp.vx * dt; smokePosArr[b + 1] += sp.vy * dt; smokePosArr[b + 2] += sp.vz * dt;
        const fade = 1 - sp.life;
        if (sp.kind === 1) {
          smokeColArr[b] = 0.74 * fade; smokeColArr[b + 1] = 0.60 * fade; smokeColArr[b + 2] = 0.42 * fade;
        } else if (sp.kind === 2) {
          smokeColArr[b] = 0.97 * fade; smokeColArr[b + 1] = 0.96 * fade; smokeColArr[b + 2] = 0.94 * fade;
        } else if (sp.kind === 3) {
          smokeColArr[b] = 0.24 * fade; smokeColArr[b + 1] = 0.25 * fade; smokeColArr[b + 2] = 0.28 * fade;
        } else if (sp.kind === 4) {
          smokeColArr[b] = 0.86 * fade; smokeColArr[b + 1] = 0.74 * fade; smokeColArr[b + 2] = 0.36 * fade;
        } else {
          smokeColArr[b] = 0.91 * fade; smokeColArr[b + 1] = 0.90 * fade; smokeColArr[b + 2] = 0.88 * fade;
        }
      }
      if (anySmoke) { smokeGeo.attributes.position.needsUpdate = true; smokeGeo.attributes.color.needsUpdate = true; }

      let anySpark = false;
      for (let i = 0; i < SPARK_CNT; i++) {
        const sp = sparkState[i];
        if (!sp.active) continue;
        anySpark = true;
        sp.life += dt * 3.2;
        if (sp.life >= 1) {
          sp.active = false;
          _spDummy.position.set(0, -999, 0); _spDummy.scale.setScalar(0.001); _spDummy.updateMatrix();
          sparkInst.setMatrixAt(i, _spDummy.matrix);
          continue;
        }
        sp.vy -= 9.8 * dt;
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.z += sp.vz * dt;
        _spDummy.position.set(sp.x, sp.y, sp.z);
        _spDummy.lookAt(sp.x + sp.vx, sp.y + sp.vy, sp.z + sp.vz);
        _spDummy.scale.setScalar(1 - sp.life * 0.75);
        _spDummy.updateMatrix();
        sparkInst.setMatrixAt(i, _spDummy.matrix);
      }
      if (anySpark) sparkInst.instanceMatrix.needsUpdate = true;
    }

    const sharedCoreSpriteMat = new THREE.SpriteMaterial({
      map: REAL_FIRE_TEX, color: 0xFFFCE8, transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending
    });

    function attachBoostFlame(body, anchor, upward) {
      const g = new THREE.Group();
      g.position.set(anchor[0], anchor[1], anchor[2]);
      const core = new THREE.Sprite(sharedCoreSpriteMat);
      core.scale.set(0.18, 0.18, 1);
      const outer = new THREE.Sprite(new THREE.SpriteMaterial({
        map: REAL_FIRE_TEX, color: 0xFF7B24, transparent: true, opacity: 0.74, depthWrite: false, blending: THREE.AdditiveBlending
      }));
      outer.position.set(upward ? 0 : -0.08, upward ? 0.08 : 0, 0);
      outer.scale.set(0.32, 0.32, 1);
      const groundGlow = MRC.Batcher.createGlowPool(0xFF7B24, 1.45, 2.0, true);
      groundGlow.position.set(upward ? -0.15 : -0.22, -anchor[1] + 0.03, 0);
      g.add(core, outer, groundGlow);
      g.visible = false;
      body.add(g);
      return { group: g, outer: outer, core: core, light: groundGlow, upward: !!upward };
    }

    // =========================================================================
    // 2. CLEAN PROCEDURAL FALLBACK SHELLS (instantly visible during async GLB fetch)
    // =========================================================================
    function populateFallbackShell(key, body) {
      if (key === 'pojangmacha') {
        body.add(
          P.box(1.18, 0.08, 0.66, MAT.ironDark, [-0.04, 0.22, 0]),
          P.box(1.10, 0.36, 0.62, MAT.chrome, [-0.04, 0.42, 0]),
          P.box(0.38, 0.04, 0.26, MAT.toriiRed, [0.16, 0.61, -0.08]),
          P.box(0.36, 0.04, 0.24, MAT.hay, [-0.16, 0.61, -0.08]),
          P.cyl(0.08, 0.08, 0.28, 10, MAT.steelBridge, [0.46, 0.36, 0.20]),
          P.box(1.26, 0.08, 0.78, MAT.pojangTarp, [0.0, 0.90, 0]),
          P.box(1.28, 0.14, 0.80, MAT.pojangTarp, [0.0, 0.82, 0]),
          P.sphere(0.05, 8, 6, MAT.warmWindow, [0.12, 0.78, 0])
        );
        [[-0.54, -0.32], [0.54, -0.32], [-0.54, 0.32], [0.54, 0.32]].forEach(function (c) {
          body.add(P.cyl(0.015, 0.015, 0.66, 6, MAT.chrome, [c[0], 0.56, c[1]]));
        });
      } else if (key === 'tiller') {
        body.add(
          P.box(0.56, 0.32, 0.36, MAT.tractorRed, [0.52, 0.32, 0]),
          P.cyl(0.13, 0.13, 0.05, 14, MAT.plaster, [0.54, 0.29, 0.19], [Math.PI / 2, 0, 0]),
          P.cyl(0.025, 0.03, 0.48, 8, MAT.ironDark, [0.66, 0.62, -0.13]),
          P.box(0.06, 0.09, 0.14, MAT.headlight, [0.82, 0.36, 0]),
          P.cyl(0.016, 0.016, 0.68, 6, MAT.ironDark, [0.16, 0.48, 0.18], [0, 0, 0.35]),
          P.cyl(0.016, 0.016, 0.68, 6, MAT.ironDark, [0.16, 0.48, -0.18], [0, 0, 0.35]),
          P.box(0.86, 0.28, 0.68, MAT.tillerBlueBed, [-0.48, 0.32, 0]),
          P.box(0.20, 0.12, 0.56, MAT.woodDark, [-0.10, 0.48, 0]),
          P.box(0.32, 0.16, 0.24, MAT.hay, [-0.52, 0.48, 0.10])
        );
      } else {
        const paintMap = {
          truck: MAT.truckWhite, yellow: MAT.driftYellowPaint, hatch: MAT.rallyBluePaint,
          pickup: MAT.pickupRedPaint, coupe: MAT.pandaWhitePaint
        };
        const h = key === 'truck' ? 0.68 : 0.34;
        body.add(
          P.box(1.36, h, 0.62, paintMap[key] || MAT.rallyBluePaint, [0.02, 0.16 + h * 0.5, 0]),
          P.box(0.62, 0.22, 0.54, MAT.glassTint, [0.04, 0.22 + h, 0])
        );
      }
    }

    // =========================================================================
    // 3. UNIFIED DATA-DRIVEN VEHICLE BUILDER (GLB + 49 Procedural Special Vehicles!)
    // =========================================================================
    function buildVehicleFromSchema(schema) {
      const car = new THREE.Group();
      const body = new THREE.Group();
      const modelSlot = new THREE.Group();
      body.add(modelSlot);
      car.add(body);

      const hasGlb = Boolean(schema.glbKey && MRC.Config.MODEL_PATHS[schema.glbKey]);
      let specialNodes = null;

      if (hasGlb) {
        populateFallbackShell(schema.glbKey, modelSlot);
      } else if (MRC.SpecialVehicleBuilder && typeof MRC.SpecialVehicleBuilder.buildVehicleBody === 'function') {
        specialNodes = MRC.SpecialVehicleBuilder.buildVehicleBody(schema, modelSlot, engine, MAT);
      } else {
        populateFallbackShell(schema.key, modelSlot);
      }

      // Weather-reactive dual/single ground headlight beam decals
      const headBeams = Array.isArray(schema.headBeams) ? schema.headBeams : [[1.45, 0.24], [1.45, -0.24]];
      headBeams.forEach(function (hb) {
        const beam = new THREE.Mesh(MRC.Registry.planeGeo(1.45, 0.42, true), MAT.headBeam);
        beam.position.set(hb[0], 0.03, hb[1]);
        beam.userData.keepOnHydrate = true;
        body.add(beam);
      });

      // Dual-layer Contact Ambient Occlusion chassis shadow
      const aoSize = Array.isArray(schema.aoSize) ? schema.aoSize : [1.84, 1.08, 0.0];
      const sh = wheelFactory.createChassisContactAO(aoSize[0], aoSize[1], aoSize[2]);
      car.add(sh);

      let backfireMesh = null;
      if (schema.hasBackfire) {
        backfireMesh = P.cone(0.065, 0.29, 8, MAT.backfire, [-0.82, 0.12, 0.16], [0, 0, Math.PI / 2]);
        backfireMesh.visible = false;
        backfireMesh.userData.keepOnHydrate = true;
        body.add(backfireMesh);
      }

      // Build mechanical wheel corners
      const frontPivots = [], wheels = [], trailerWheelKnuckles = [];
      const wheelList = Array.isArray(schema.wheels) && schema.wheels.length ? schema.wheels : DEFAULT_WHEELS;
      wheelList.forEach(function (ws) {
        const rig = wheelFactory.buildWheelCorner(ws, MAT);
        rig.knuckle.userData.origSpec = ws;
        car.add(rig.knuckle);
        wheels.push(rig.spinHub);
        if (ws.steer) frontPivots.push(rig.knuckle);
        if (ws.onTrailer) trailerWheelKnuckles.push(rig.knuckle);
      });

      // Warm under-canopy street-food glow pool for Pojangmacha
      if (schema.key === 'pojangmacha') {
        const pojangGlow = MRC.Batcher.createGlowPool(0xFF9D3B, 1.95, 1.65, false);
        pojangGlow.position.set(0.0, 0.025, 0.0);
        pojangGlow.userData.keepOnHydrate = true;
        body.add(pojangGlow);
      }

      const boostAnchor = Array.isArray(schema.boostAnchor) ? schema.boostAnchor : [-0.74, 0.14, 0.14];
      const boostFlame = attachBoostFlame(body, boostAnchor, schema.boostUpward);
      boostFlame.group.userData.keepOnHydrate = true;

      car.userData.dynamic = true;
      enableShadows(modelSlot, true, true);
      scene.add(car);

      return {
        root: car,
        body: body,
        modelSlot: modelSlot,
        frontPivots: frontPivots,
        wheels: wheels,
        trailerWheelKnuckles: trailerWheelKnuckles,
        backfireMesh: backfireMesh,
        boostFlame: boostFlame,
        specialNodes: specialNodes,
        // Animated sub-node hooks hydrated by assetLoader.js:
        flywheelNode: null,
        trailerPivotNode: null,
        lanternsNode: null
      };
    }

    function lookupSchemaByKey(k) {
      if (MRC.VehicleCatalog && typeof MRC.VehicleCatalog.getByKey === 'function') {
        const found = MRC.VehicleCatalog.getByKey(k);
        if (found) return found;
      }
      const list = MRC.Config.VEHICLE_SCHEMAS || [];
      for (let i = 0; i < list.length; i++) {
        if (list[i].key === k) return list[i];
      }
      return null;
    }

    function spawnFleet(selectedKeys) {
      let keys;
      if (Array.isArray(selectedKeys) && selectedKeys.length > 0) {
        keys = selectedKeys;
      } else if (MRC.VehicleCatalog && Array.isArray(MRC.VehicleCatalog.DEFAULT_LINEUP) && MRC.VehicleCatalog.DEFAULT_LINEUP.length > 0) {
        keys = MRC.VehicleCatalog.DEFAULT_LINEUP;
      } else {
        keys = (MRC.Config.VEHICLE_SCHEMAS || []).slice(0, 5).map(function (s) { return s.key; });
      }

      const schemas = [];
      for (let i = 0; i < keys.length; i++) {
        const sc = lookupSchemaByKey(keys[i]);
        if (sc) schemas.push(sc);
      }
      if (!schemas.length) {
        const fb = (MRC.Config.VEHICLE_SCHEMAS || []).slice(0, 5);
        for (let i = 0; i < fb.length; i++) schemas.push(fb[i]);
      }

      return schemas.map(function (sc, i) {
        const startDist = 16.0 - i * 3.1;
        const latBase = (i % 2 === 0 ? 0.78 : -0.78);
        const targetLo = sc.targetLo || 11.6;
        const targetHi = sc.targetHi || 19.2;
        return {
          name: sc.name,
          color: sc.color,
          key: sc.key,
          schema: sc,
          obj: buildVehicleFromSchema(sc),
          latBase: latBase,
          aggro: Boolean(sc.aggro),
          dyn: {
            slip: 0, slipVel: 0,
            latCur: latBase, latVel: 0, jolt: 0,
            totalDist: startDist,
            speed: sc.baseSpeed || 14.6,
            targetSpeed: (targetLo + targetHi) * 0.5,
            timer: 1.0 + Math.random() * 1.6,
            accel: sc.accel || 5.6,
            overtakeLat: latBase,
            hermiteP0: latBase, hermiteP1: latBase, hermiteT: 1.0,
            boostType: null, boostTimer: 0,
            u: 0.0,
            trailerYaw: 0, trailerYawVel: 0,
            chugPhase: Math.random() * 6.28,
            vaporTimer: Math.random() * 0.1
          }
        };
      });
    }

    function despawnFleet(fleet) {
      if (!Array.isArray(fleet)) return;
      for (let i = 0; i < fleet.length; i++) {
        const entry = fleet[i];
        if (!entry || !entry.obj || !entry.obj.root) continue;
        const root = entry.obj.root;
        if (root.parent) root.parent.remove(root);
        // Dispose ONLY vehicle-owned merged BufferGeometries; never touch shared Registry or MAT!
        root.traverse(function (node) {
          if (node.isMesh && node.geometry && node.geometry.userData && node.geometry.userData.ownedByVehicle) {
            node.geometry.dispose();
          }
        });
      }
    }

    return {
      createProDriftWheel: wheelFactory.createProDriftWheel,
      buildVehicleFromSchema,
      spawnFleet,
      despawnFleet,
      spawnRealExhaustFire, updateRealExhaustFire,
      initFX, spawnWallSparks, spawnDriftParticle, spawnVaporPuff, updateVehicleFX
    };
  }

  MRC.Vehicles = { createVehicleSystem };
})(window.MRC);
