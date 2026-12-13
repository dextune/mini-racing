/**
 * Main Application Entrypoint — Self-Budgeting 60fps 10-Stage Open-World 3D Engine:
 * - Registers world stages through `MRC.Budget.registerFeature` (enforcing `0` PointLights,
 *   shadow-caster minimum radius `0.75m`, micro-prop tagging, and r128 `InstancedMesh` frustum culling).
 * - Consolidates untextured PBR meshes into 3 Vertex-Color Master Materials (`MRC.Batcher` v2)
 *   and audits the compiled scene via `MRC.Budget.auditScene`.
 * - Boots with AAA Vehicle Selection Garage Lobby (`MRC.Lobby`) over the live 3D diorama,
 *   supporting dynamic live 5-car fleet swapping via `MRC.launchRace(selectedKeys)` and `MRC.openLobby()`.
 * - Boots in `FX: FAST` (0-FBO native 60fps) with 2-frame interleaved directional shadow updates
 *   and instant `#btn-fx` switching to `FX: ULTRA` (quarter-res bloom + volumetrics).
 */
(function (MRC) {
  'use strict';

  function bootstrap() {
    const container = document.getElementById('canvas-container');
    const engine = MRC.Engine.createEngine(container);
    const lighting = MRC.Lighting.createLightingSystem(engine);
    const { MAT, createNormalMapFromHeight } = MRC.Materials.createMaterials(engine);
    MRC.Weathering.enhanceMaterials(engine, MAT, createNormalMapFromHeight);

    const track = MRC.Track.createTrackAndTerrain(engine, MAT);
    MRC.Infrastructure.registerMasterZones(track);
    MRC.Infrastructure.assertZoneClearance(track);

    const infra = MRC.Budget.registerFeature({
      id: 'stage2_civil_infrastructure',
      stage: 2,
      buildFn: function () { return MRC.Infrastructure.buildCivilInfrastructure(engine, MAT, track, lighting); }
    }, engine.scene);

    MRC.Budget.registerFeature({
      id: 'stage3_4_districts',
      stage: 4,
      buildFn: function () { return MRC.Districts.buildDistricts(engine, MAT, track, infra, lighting); }
    }, engine.scene);

    const env = MRC.Budget.registerFeature({
      id: 'world_environment',
      stage: 4,
      buildFn: function () { return MRC.Environment.createEnvironment(engine, MAT, track); }
    }, engine.scene);

    const vehicles = MRC.Vehicles.createVehicleSystem(engine, MAT, createNormalMapFromHeight);

    const setpieces = MRC.Budget.registerFeature({
      id: 'world_setpieces',
      stage: 4,
      buildFn: function () { return MRC.Setpieces.buildSetpieces(engine, MAT, track, env, vehicles); }
    }, engine.scene);

    const streetFurniture = MRC.Budget.registerFeature({
      id: 'stage5_street_furniture',
      stage: 5,
      buildFn: function () { return MRC.StreetFurniture.buildStreetFurniture(engine, MAT, track, infra, lighting); }
    }, engine.scene);

    // Build split Tunnel vs Exterior GPU-batched glow meshes (with r128 frustum culling & 0 daylight exterior cost)
    lighting.buildPointGlowBatches();
    vehicles.initFX();

    // Spawn initial 5-car default lineup (falls back gracefully if VehicleCatalog is not loaded)
    const defaultLineup = (MRC.VehicleCatalog && Array.isArray(MRC.VehicleCatalog.DEFAULT_LINEUP))
      ? MRC.VehicleCatalog.DEFAULT_LINEUP.slice(0, 5)
      : undefined;
    let activeFleet = vehicles.spawnFleet(defaultLineup);
    MRC.activeFleet = activeFleet;
    const fx = MRC.FX.createWorldFX(engine);

    // Stage 8 v2: Vertex-Color 3-Master-Material Consolidation + 3x3 Macro-Sectors + r128 InstancedMesh Culling
    MRC.Batcher.batchStaticWorld(engine.scene, engine.bindEnvReflection);

    // Hydrate all pre-merged binary Blender GLB assets & pre-compile WebGL shaders
    MRC.AssetLoader.hydrateBlenderAssets(engine, MAT, activeFleet, setpieces.festivalBlenderSlots, env.animatedProps);

    const postfx = MRC.PostFX.createPostFX(engine);
    const audio = MRC.Audio.createAudioSystem();
    const camSys = MRC.Camera.createCameraSystem(engine, track, activeFleet);
    const hud = MRC.HUD.createHUD(engine, MAT, fx, camSys, audio, activeFleet.length, lighting, postfx);
    const physics = MRC.Physics.createPhysicsSystem(engine, MAT, track, env, vehicles, fx, activeFleet);

    const minimap = MRC.Minimap.createMinimap(
      document.getElementById('minimap'),
      track,
      activeFleet,
      function (jumpU) {
        const baseLeadDist = jumpU * track.TRACK_LENGTH;
        for (let i = 0; i < activeFleet.length; i++) {
          activeFleet[i].dyn.totalDist = baseLeadDist - i * 2.8;
          activeFleet[i].dyn.boostType = null;
        }
        if (engine.requestShadowUpdate) engine.requestShadowUpdate();
      }
    );

    const initSim = physics.step(0.016, false, 1.0);
    camSys.update(0.016, initSim.states, initSim.ranked);
    engine.updateShadowFocus(camSys.camState.target, hud.sunOffset());
    MRC.lastBudgetAudit = MRC.Budget.auditScene(engine.scene, engine.renderer, engine.camera, engine.keyLight);
    engine.warmUpShaders();

    // Live 5-car fleet swapper wired to the Garage Lobby & external API
    let lobby = null;

    function launchRace(selectedKeys) {
      if (typeof vehicles.despawnFleet === 'function') {
        vehicles.despawnFleet(activeFleet);
      }
      activeFleet = vehicles.spawnFleet(selectedKeys);
      MRC.activeFleet = activeFleet;

      if (MRC.AssetLoader && typeof MRC.AssetLoader.hydrateFleetVehicles === 'function') {
        MRC.AssetLoader.hydrateFleetVehicles(engine, MAT, activeFleet);
      }
      if (physics && typeof physics.setFleet === 'function') {
        physics.setFleet(activeFleet);
      }
      if (camSys && typeof camSys.setFleet === 'function') {
        camSys.setFleet(activeFleet);
      }
      if (minimap && typeof minimap.setFleet === 'function') {
        minimap.setFleet(activeFleet);
      }
      if (hud && typeof hud.rebuildLeaderboard === 'function') {
        hud.rebuildLeaderboard(activeFleet.length);
      }
      if (hud && typeof hud.resetFocusLabel === 'function') {
        hud.resetFocusLabel();
      } else {
        const btnFocusEl = document.getElementById('btn-focus');
        if (btnFocusEl) btnFocusEl.textContent = 'CAM: PACK';
      }

      if (lobby && typeof lobby.close === 'function') {
        lobby.close();
      } else if (document.body && document.body.classList) {
        document.body.classList.remove('lobby-open');
      }

      if (engine.requestShadowUpdate) engine.requestShadowUpdate();
      const stepSim = physics.step(0.016, false, 1.0);
      const focusEntry = camSys.update(0.016, stepSim.states, stepSim.ranked);
      hud.updateTelemetry(0.2, focusEntry, stepSim.ranked);
      minimap.draw(stepSim.states, 0.1);
      return activeFleet;
    }

    if (MRC.Lobby && typeof MRC.Lobby.createLobby === 'function') {
      lobby = MRC.Lobby.createLobby({
        engine: engine,
        MAT: MAT,
        initialSelection: activeFleet.map(function (f) { return f.key; }),
        onLaunchRace: launchRace
      });
    }

    function openLobby(keys) {
      if (lobby && typeof lobby.open === 'function') {
        lobby.open(keys || activeFleet.map(function (f) { return f.key; }));
      }
    }

    if (hud && typeof hud.setGarageHandler === 'function') {
      hud.setGarageHandler(function () { openLobby(); });
    }

    MRC.launchRace = launchRace;
    MRC.openLobby = openLobby;

    const autoStart = (typeof location !== 'undefined' && location.search && location.search.indexOf('autostart=1') >= 0);
    if (lobby) {
      if (autoStart) lobby.close();
      else lobby.open(activeFleet.map(function (f) { return f.key; }));
    }

    const clock = new THREE.Clock();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) clock.getDelta();
    });

    function animate() {
      requestAnimationFrame(animate);
      MRC.MathPool.resetFrame();

      const dt = Math.min(clock.getDelta(), 0.05);
      // The opaque garage owns the screen. Keep the clock current without
      // running a hidden race and rendering a second scene underneath it.
      if (lobby && lobby.isOpen()) {
        if (audio.isOn()) audio.update(false, 0, false, 0);
        return;
      }
      postfx.updateStabilizer(dt);

      const sim = physics.step(dt, hud.isPlaying(), hud.speedMul());
      const focusEntry = camSys.update(dt, sim.states, sim.ranked);

      streetFurniture.update(dt);
      lighting.update(dt, camSys.camState.target);
      MRC.Batcher.updateSpatialCulling(dt, engine.camera.position);
      MRC.Batcher.updateScenery(engine.camera);
      engine.updateShadowFocus(camSys.camState.target, hud.sunOffset());

      hud.updateTelemetry(dt, focusEntry, sim.ranked);
      minimap.draw(sim.states, dt);
      audio.update(hud.isPlaying(), sim.maxSlip, sim.anyGravel, focusEntry.f.dyn.speed, focusEntry.f.schema.engineVoice);

      postfx.render(engine.scene, engine.camera);
    }
    animate();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.MRC);
