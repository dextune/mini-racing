/**
 * Main Application Entrypoint — Self-Budgeting 60fps 10-Stage Open-World 3D Engine:
 * - Registers world stages through `MRC.Budget.registerFeature` (enforcing `0` PointLights,
 *   shadow-caster minimum radius `0.75m`, micro-prop tagging, and r128 `InstancedMesh` frustum culling).
 * - Consolidates untextured PBR meshes into 3 Vertex-Color Master Materials (`MRC.Batcher` v2)
 *   and audits the compiled scene via `MRC.Budget.auditScene`.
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

    const fleet = vehicles.spawnFleet();
    const fx = MRC.FX.createWorldFX(engine);

    // Stage 8 v2: Vertex-Color 3-Master-Material Consolidation + 3x3 Macro-Sectors + r128 InstancedMesh Culling
    MRC.Batcher.batchStaticWorld(engine.scene, engine.bindEnvReflection);

    // Architectural Performance Budget Audit Gate
    

    // Hydrate all 19 pre-merged binary Blender GLB assets & pre-compile WebGL shaders
    MRC.AssetLoader.hydrateBlenderAssets(engine, MAT, fleet, setpieces.festivalBlenderSlots, env.animatedProps);

    const postfx = MRC.PostFX.createPostFX(engine);
    const audio = MRC.Audio.createAudioSystem();
    const camSys = MRC.Camera.createCameraSystem(engine, track, fleet);
    const hud = MRC.HUD.createHUD(engine, MAT, fx, camSys, audio, fleet.length, lighting, postfx);
    const physics = MRC.Physics.createPhysicsSystem(engine, MAT, track, env, vehicles, fx, fleet);

    const minimap = MRC.Minimap.createMinimap(
      document.getElementById('minimap'),
      track,
      fleet,
      function (jumpU) {
        const baseLeadDist = jumpU * track.TRACK_LENGTH;
        for (let i = 0; i < fleet.length; i++) {
          fleet[i].dyn.totalDist = baseLeadDist - i * 2.8;
          fleet[i].dyn.boostType = null;
        }
        if (engine.requestShadowUpdate) engine.requestShadowUpdate();
      }
    );

    const initSim = physics.step(0.016, false, 1.0);
    camSys.update(0.016, initSim.states, initSim.ranked);
    engine.updateShadowFocus(camSys.camState.target, hud.sunOffset());
    MRC.lastBudgetAudit = MRC.Budget.auditScene(engine.scene, engine.renderer, engine.camera, engine.keyLight);
    engine.warmUpShaders();

    const clock = new THREE.Clock();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) clock.getDelta();
    });

    function animate() {
      requestAnimationFrame(animate);
      MRC.MathPool.resetFrame();

      const dt = Math.min(clock.getDelta(), 0.05);
      postfx.updateStabilizer(dt);

      const sim = physics.step(dt, hud.isPlaying(), hud.speedMul());
      const focusEntry = camSys.update(dt, sim.states, sim.ranked);

      streetFurniture.update(dt);
      lighting.update(dt, camSys.camState.target);
      MRC.Batcher.updateSpatialCulling(dt, engine.camera.position);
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
