/**
 * Zero-DOM-Thrash Top-Bar HUD Controller, `FX: FAST / ULTRA` Quality Toggle, Weather Switcher
 * & Pre-Cached 7-Row Leaderboard:
 * - Pre-allocates all 7 leaderboard DOM rows once at startup (`rowNodes[0..6]`) and updates
 *   only changed `.textContent` / swatch style at 10 Hz (ZERO `innerHTML` parsing or GC!).
 * - Wires `#btn-fx` (`FX: FAST` 0-FBO 60fps default <-> `FX: ULTRA` quarter-res bloom & volumetrics)
 *   with automatic synchronization if the 56fps Auto-Governor steps down!
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createHUD(engine, MAT, fx, camSys, audioSys, fleetCount, lighting, postfx) {
    const { scene, keyLight, hemiLight, renderer, updateSkyDomeColors, buildSkyCubeTexture, setEnvCube, requestShadowUpdate, onResize } = engine;
    const { MOODS } = MRC.Config;

    let isPlaying = true, speedIdx = 1, moodIdx = 0, boardTimer = 0.2;
    const speeds = [0.6, 1.0, 1.5, 2.2];
    let activeSunOffset = MOODS[0].sunOff;

    const btnPlay = document.getElementById('btn-play');
    const btnFocus = document.getElementById('btn-focus');
    const btnSpeed = document.getElementById('btn-speed');
    const btnMood = document.getElementById('btn-mood');
    const btnFx = document.getElementById('btn-fx');
    const btnAudio = document.getElementById('btn-audio');
    const btnHud = document.getElementById('btn-hud');
    const btnHudRestore = document.getElementById('btn-hud-restore');
    const driftReadout = document.getElementById('drift-readout');
    const driftDot = document.getElementById('drift-dot');
    const sectorPill = document.getElementById('sector-pill');
    const raceBoard = document.getElementById('race-board');

    const count = fleetCount || 7;
    const rowCache = [];
    raceBoard.textContent = '';
    for (let r = 0; r < count; r++) {
      const row = document.createElement('div');
      row.className = 'race-row';
      const left = document.createElement('span');
      left.className = 'race-row-left';
      const pos = document.createElement('span');
      pos.className = 'race-pos';
      pos.textContent = String(r + 1);
      const sw = document.createElement('span');
      sw.className = 'race-swatch';
      const nm = document.createElement('span');
      nm.className = 'race-name';
      left.appendChild(pos);
      left.appendChild(sw);
      left.appendChild(nm);
      const spd = document.createElement('span');
      spd.className = 'race-spd';
      row.appendChild(left);
      row.appendChild(spd);
      raceBoard.appendChild(row);
      rowCache.push({ row: row, sw: sw, nm: nm, spd: spd, prevName: '', prevKmh: -1, prevFocus: false });
    }

    document.querySelectorAll('#view-group .dock-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        camSys.setView(btn.getAttribute('data-view'));
        if (requestShadowUpdate) requestShadowUpdate();
      });
    });

    btnPlay.addEventListener('click', function () {
      isPlaying = !isPlaying;
      btnPlay.textContent = isPlaying ? 'PAUSE' : 'PLAY';
      btnPlay.classList.toggle('active', !isPlaying);
    });

    btnFocus.addEventListener('click', function () {
      btnFocus.textContent = camSys.cycleFocus();
      boardTimer = 0.2;
      if (requestShadowUpdate) requestShadowUpdate();
    });

    btnSpeed.addEventListener('click', function () {
      speedIdx = (speedIdx + 1) % speeds.length;
      btnSpeed.textContent = speeds[speedIdx].toFixed(1) + 'x';
    });

    // FX: FAST (0-FBO Native 60fps) <-> FX: ULTRA (Quarter-Res Bloom & Volumetrics)
    function syncFxUI(mode) {
      const isUltra = (mode === 'ULTRA');
      if (btnFx) {
        btnFx.textContent = 'FX: ' + mode;
        btnFx.classList.toggle('active', isUltra);
      }
      if (lighting && lighting.setVolumetricQuality) {
        lighting.setVolumetricQuality(isUltra);
      }
    }

    if (postfx && postfx.onModeChange) {
      postfx.onModeChange(function (newMode) { syncFxUI(newMode); });
      syncFxUI(postfx.getMode());
    }

    if (btnFx && postfx && postfx.cycleMode) {
      btnFx.addEventListener('click', function () {
        postfx.cycleMode();
      });
    }

    function applyMood(idx) {
      const m = MOODS[idx];
      btnMood.textContent = m.label;
      scene.background.setHex(m.bg);
      scene.fog = new THREE.FogExp2(m.fog, m.fogD);
      keyLight.color.setHex(m.sun); keyLight.intensity = m.sunI;
      hemiLight.color.setHex(m.hemi); hemiLight.intensity = m.hemiI;
      renderer.toneMappingExposure = m.exp;
      activeSunOffset = m.sunOff;
      updateSkyDomeColors(m.zen, m.hor, m.low);
      if (lighting) {
        lighting.applyMood(m);
      } else {
        setEnvCube(buildSkyCubeTexture(m.zenCss, m.horCss, m.lowCss, m.sunCss, m.sunY));
      }
      if (postfx) postfx.setExposure(m.exp, m.label);
      if (requestShadowUpdate) requestShadowUpdate();
      MAT.tarmac.roughness = m.roadRough;
      MAT.tarmac.envMapIntensity = m.roadEnv;
      if (MAT.asphaltJunction) {
        MAT.asphaltJunction.roughness = m.roadRough;
        MAT.asphaltJunction.envMapIntensity = m.roadEnv;
      }
      MAT.headBeam.opacity = m.beamOp;
      MAT.warmWindow.emissiveIntensity = m.nightEmissive || 1.1;
      fx.setRainEnabled(m.rain);
    }

    btnMood.addEventListener('click', function () {
      moodIdx = (moodIdx + 1) % MOODS.length;
      applyMood(moodIdx);
    });

    btnAudio.addEventListener('click', function () {
      const on = audioSys.toggle();
      btnAudio.textContent = on ? 'SFX ON' : 'SFX OFF';
      btnAudio.classList.toggle('active', on);
    });

    function toggleHudUI() {
      document.body.classList.toggle('hud-hidden');
      requestAnimationFrame(onResize);
    }
    btnHud.addEventListener('click', toggleHudUI);
    if (btnHudRestore) btnHudRestore.addEventListener('click', toggleHudUI);

    let prevSectorName = '', prevHot = false;
    function updateTelemetry(dt, focusEntry, ranked) {
      const focusSt = focusEntry.st;
      const deg = Math.round(Math.abs(focusSt.slip) * 57.3);
      const kmh = Math.round(focusEntry.f.dyn.speed * 6.4);
      const isHot = deg >= 18;
      if (isHot !== prevHot) { prevHot = isHot; driftDot.classList.toggle('hot', isHot); }
      driftReadout.textContent = deg >= 12 ? ('DRIFT ' + deg + '° · ' + kmh + ' km/h') : ('GRIP · ' + kmh + ' km/h');
      if (focusSt.sector.name !== prevSectorName) {
        prevSectorName = focusSt.sector.name;
        sectorPill.textContent = prevSectorName;
      }

      boardTimer += dt;
      if (boardTimer >= 0.12) {
        boardTimer = 0;
        const explicitFocus = camSys.getFocusIndex();
        for (let r = 0; r < ranked.length && r < rowCache.length; r++) {
          const rc = rowCache[r];
          const rf = ranked[r].f;
          const rKmh = Math.round(rf.dyn.speed * 6.4);
          const isFoc = explicitFocus === ranked[r].idx;
          if (rc.prevName !== rf.name) {
            rc.prevName = rf.name;
            rc.nm.textContent = rf.name;
            rc.sw.style.backgroundColor = rf.color;
          }
          if (rc.prevKmh !== rKmh) {
            rc.prevKmh = rKmh;
            rc.spd.textContent = rKmh + ' km/h';
          }
          if (rc.prevFocus !== isFoc) {
            rc.prevFocus = isFoc;
            rc.row.classList.toggle('focused', isFoc);
          }
        }
      }
    }

    return {
      isPlaying: function () { return isPlaying; },
      speedMul: function () { return speeds[speedIdx]; },
      sunOffset: function () { return activeSunOffset; },
      updateTelemetry
    };
  }

  MRC.HUD = { createHUD };
})(window.MRC);
