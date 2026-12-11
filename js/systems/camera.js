/**
 * Gimbal-Stabilized 5-Mode Camera Controller (FOLLOW / ACTION / HELI / DRONE / FREE):
 * - Cylindrical 2nd-order S-curve inertia `DRONE` camera across 6 viewpoints (`FRONT`, `LEFT`, `RIGHT`,
 *   `REAR`, `AERIAL NEAR`, `AERIAL FAR`) swinging smoothly around the side (never clipping through roofs)
 *   while locking gaze continuously on the target vehicle.
 * - True camera-position terrain collision floor clamp (`getWorldTerrainHeight(camX, camZ) + 1.15m`)
 *   in ALL 5 camera modes so the lens never clips underground on `S5 SUMMIT` mountain slopes!
 * - Supports dynamic live fleet swapping via `setFleet(newFleet)`.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createCameraSystem(engine, track, initialFleet) {
    const { camera, renderer, SCRATCH } = engine;
    const { clamp, lerp, angleWrap } = MRC.Math;
    const { DRONE_VIEWPOINTS } = MRC.Config;
    const { sampleTrack, getWorldTerrainHeight } = track;

    let fleet = initialFleet || [];
    let activeView = 'follow', focusIdx = -1;
    const camState = {
      theta: 0.72, phi: 1.15, dist: 11.8, target: new THREE.Vector3(-42, 1.5, 28),
      tTheta: 0.72, tPhi: 1.15, tDist: 11.8, tTarget: new THREE.Vector3(-42, 1.5, 28)
    };

    const physDrone = {
      initialized: false, vpIdx: 3,
      dist: 6.0, distVel: 0, height: 1.9, heightVel: 0, relAng: Math.PI, angVel: 0,
      targetDist: 5.8, targetHeight: 1.85, targetRelAng: Math.PI, targetFov: 37,
      anchorYaw: 0, carIdx: 0, prevCarIdx: 0, carBlend: 1.0, timer: 0, dur: 5.5
    };

    function setFleet(newFleet) {
      fleet = newFleet || [];
      focusIdx = -1;
      physDrone.carIdx = 0;
      physDrone.prevCarIdx = 0;
      physDrone.carBlend = 1.0;
    }

    function initPhysDroneFromCamera() {
      const dx = camera.position.x - camState.target.x;
      const dy = camera.position.y - camState.target.y;
      const dz = camera.position.z - camState.target.z;
      physDrone.dist = clamp(Math.hypot(dx, dz), 4.8, 36.0);
      physDrone.height = clamp(dy, 1.4, 22.0);
      physDrone.relAng = angleWrap(Math.atan2(dx, dz) - physDrone.anchorYaw);
      physDrone.distVel = 0; physDrone.heightVel = 0; physDrone.angVel = 0;
      physDrone.vpIdx = 3;
      const vp = DRONE_VIEWPOINTS[3];
      physDrone.targetDist = vp.dist; physDrone.targetHeight = vp.height;
      physDrone.targetRelAng = vp.relAng; physDrone.targetFov = vp.fov;
      physDrone.carIdx = focusIdx === -1 ? 0 : focusIdx;
      physDrone.prevCarIdx = physDrone.carIdx;
      physDrone.carBlend = 1.0;
      physDrone.timer = 0; physDrone.dur = 5.5;
      physDrone.initialized = true;
    }

    function chooseNextDroneManeuver(rankedList) {
      let nextVp = Math.floor(Math.random() * DRONE_VIEWPOINTS.length);
      if (nextVp === physDrone.vpIdx) nextVp = (nextVp + 1 + Math.floor(Math.random() * (DRONE_VIEWPOINTS.length - 1))) % DRONE_VIEWPOINTS.length;
      physDrone.vpIdx = nextVp;
      const vp = DRONE_VIEWPOINTS[nextVp];
      physDrone.targetDist = vp.dist; physDrone.targetHeight = vp.height;
      physDrone.targetRelAng = vp.relAng; physDrone.targetFov = vp.fov;
      physDrone.timer = 0; physDrone.dur = 5.6 + Math.random() * 2.4;
      if (focusIdx !== -1) {
        physDrone.carIdx = focusIdx; physDrone.carBlend = 1.0;
      } else if (rankedList && rankedList.length && Math.random() < 0.45) {
        const nextCar = rankedList[Math.floor(Math.random() * Math.min(4, rankedList.length))].idx;
        if (nextCar !== physDrone.carIdx) {
          physDrone.prevCarIdx = physDrone.carIdx;
          physDrone.carIdx = nextCar; physDrone.carBlend = 0.0;
        }
      }
    }

    const keys = {};
    window.addEventListener('keydown', function (e) { keys[e.code] = true; });
    window.addEventListener('keyup', function (e) { keys[e.code] = false; });

    let dragMode = null, lx = 0, ly = 0;
    const dom = renderer.domElement;
    dom.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    dom.addEventListener('pointerdown', function (e) {
      dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
      lx = e.clientX; ly = e.clientY;
      try { dom.setPointerCapture(e.pointerId); } catch (_) {}
    });
    dom.addEventListener('pointermove', function (e) {
      if (!dragMode) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      if (dragMode === 'orbit') {
        camState.tTheta -= dx * 0.007;
        camState.tPhi = clamp(camState.tPhi - dy * 0.006, 0.25, 1.44);
      } else {
        const fwd = SCRATCH.v0; camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
        const right = SCRATCH.v1.crossVectors(fwd, SCRATCH.up).normalize();
        const scale = camState.dist * 0.0018;
        camState.tTarget.addScaledVector(right, -dx * scale).addScaledVector(fwd, dy * scale);
        setView('free');
      }
    });
    function endPtr(e) { dragMode = null; try { dom.releasePointerCapture(e.pointerId); } catch (_) {} }
    dom.addEventListener('pointerup', endPtr);
    dom.addEventListener('pointercancel', endPtr);
    dom.addEventListener('wheel', function (e) {
      e.preventDefault();
      camState.tDist = clamp(camState.tDist * (e.deltaY > 0 ? 1.09 : 0.91), 4.2, 95);
    }, { passive: false });

    function setView(v) {
      activeView = v;
      document.querySelectorAll('#view-group .dock-btn').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-view') === v);
      });
      if (v === 'follow') { camState.tDist = 11.8; camState.tPhi = 1.15; }
      else if (v === 'bumper') { camState.tDist = 5.2; camState.tPhi = 1.32; }
      else if (v === 'heli') { camState.tDist = 32.0; camState.tPhi = 0.88; }
      else if (v === 'drone') { initPhysDroneFromCamera(); }
      else if (v === 'free') { camState.tDist = clamp(camState.tDist, 18, 65); }
    }

    function cycleFocus() {
      if (!fleet.length) {
        focusIdx = -1;
        return 'CAM: PACK';
      }
      focusIdx = focusIdx >= fleet.length - 1 ? -1 : focusIdx + 1;
      if (focusIdx !== -1 && activeView === 'drone') {
        physDrone.prevCarIdx = physDrone.carIdx;
        physDrone.carIdx = focusIdx;
        physDrone.carBlend = 0.0;
      }
      if (activeView === 'free') setView('follow');
      return focusIdx === -1 ? 'CAM: PACK' : ('CAM: ' + fleet[focusIdx].name);
    }

    function getFocusIndex() { return focusIdx; }

    function update(dt, states, ranked) {
      const lobbyOpen = document.body && document.body.classList && document.body.classList.contains('lobby-open');
      if (!lobbyOpen) {
        const moveSpd = 26 * dt;
        const forward = SCRATCH.v0; camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
        const rightV = SCRATCH.v1.crossVectors(forward, SCRATCH.up).normalize();
        let movedFree = false;
        if (keys['KeyW'] || keys['ArrowUp'])    { camState.tTarget.addScaledVector(forward, moveSpd); movedFree = true; }
        if (keys['KeyS'] || keys['ArrowDown'])  { camState.tTarget.addScaledVector(forward, -moveSpd); movedFree = true; }
        if (keys['KeyD'] || keys['ArrowRight']) { camState.tTarget.addScaledVector(rightV, moveSpd); movedFree = true; }
        if (keys['KeyA'] || keys['ArrowLeft'])  { camState.tTarget.addScaledVector(rightV, -moveSpd); movedFree = true; }
        if (movedFree && activeView !== 'free') setView('free');
      }

      if (focusIdx >= fleet.length) focusIdx = -1;
      const safeRanked1 = ranked[Math.min(1, ranked.length - 1)] || ranked[0];
      const focusEntry = focusIdx === -1 ? safeRanked1 : { idx: focusIdx, f: fleet[focusIdx], st: states[focusIdx] };
      const focusSt = focusEntry.st;

      if (activeView === 'drone') {
        if (!physDrone.initialized) initPhysDroneFromCamera();
        physDrone.timer += dt;
        if (physDrone.timer >= physDrone.dur) chooseNextDroneManeuver(ranked);

        const curSt = states[physDrone.carIdx] || ranked[0].st;
        const prevSt = states[physDrone.prevCarIdx] || curSt;
        physDrone.carBlend = Math.min(1.0, physDrone.carBlend + dt * 1.10);
        const cb = physDrone.carBlend * physDrone.carBlend * (3 - 2 * physDrone.carBlend);
        const carPos = SCRATCH.v2.lerpVectors(prevSt.pos, curSt.pos, cb);

        const tgtF = fleet[physDrone.carIdx] || ranked[0].f;
        const baseU = tgtF.dyn.u;
        const tAvg = SCRATCH.v3.set(0, 0, 0), tTmp = SCRATCH.v5;
        sampleTrack(baseU - 0.010, null, tTmp); tAvg.add(tTmp);
        sampleTrack(baseU, null, tTmp);         tAvg.add(tTmp);
        sampleTrack(baseU + 0.014, null, tTmp); tAvg.add(tTmp);
        sampleTrack(baseU + 0.028, null, tTmp); tAvg.add(tTmp);
        tAvg.normalize();

        const desiredYaw = Math.atan2(tAvg.x, tAvg.z);
        const yDiff = angleWrap(desiredYaw - physDrone.anchorYaw);
        const maxYawStep = 0.62 * dt;
        physDrone.anchorYaw += clamp(yDiff * (1 - Math.exp(-dt * 1.75)), -maxYawStep, maxYawStep);

        // Cylindrical 2nd-order S-curve inertia (swings smoothly around vehicle radius, never piercing roof)
        const kP = 1.65, kD = 2.55;
        physDrone.distVel = clamp(physDrone.distVel + ((physDrone.targetDist - physDrone.dist) * kP - physDrone.distVel * kD) * dt, -6.2, 6.2);
        physDrone.dist = Math.max(4.6, physDrone.dist + physDrone.distVel * dt);

        physDrone.heightVel = clamp(physDrone.heightVel + ((physDrone.targetHeight - physDrone.height) * kP - physDrone.heightVel * kD) * dt, -4.0, 4.0);
        physDrone.height += physDrone.heightVel * dt;

        const aDiff = angleWrap(physDrone.targetRelAng - physDrone.relAng);
        physDrone.angVel = clamp(physDrone.angVel + (aDiff * 1.42 - physDrone.angVel * 2.48) * dt, -0.52, 0.52);
        physDrone.relAng += physDrone.angVel * dt;

        if (Math.abs(camera.fov - physDrone.targetFov) > 0.05) {
          camera.fov = lerp(camera.fov, physDrone.targetFov, 1 - Math.exp(-dt * 2.5));
          camera.updateProjectionMatrix();
        }

        const worldAng = physDrone.anchorYaw + physDrone.relAng;
        const camX = carPos.x + Math.sin(worldAng) * physDrone.dist;
        const camZ = carPos.z + Math.cos(worldAng) * physDrone.dist;
        const camY = Math.max(carPos.y + physDrone.height, getWorldTerrainHeight(camX, camZ) + 1.15);

        const lookTarget = SCRATCH.v4.set(carPos.x, carPos.y + 0.50, carPos.z);
        camera.position.set(camX, camY, camZ);
        camera.up.set(0, 1, 0);
        camera.lookAt(lookTarget);
        camState.target.copy(lookTarget);
      } else {
        physDrone.initialized = false;
        if (activeView === 'follow' || activeView === 'bumper' || activeView === 'heli') {
          if (focusIdx === -1) {
            const p0 = ranked[0].st.pos;
            const p1 = (ranked[1] || ranked[0]).st.pos;
            const p2 = (ranked[2] || ranked[1] || ranked[0]).st.pos;
            camState.tTarget.set(
              p0.x * 0.40 + p1.x * 0.38 + p2.x * 0.22,
              p0.y * 0.40 + p1.y * 0.38 + p2.y * 0.22 + 0.62,
              p0.z * 0.40 + p1.z * 0.38 + p2.z * 0.22
            );
          } else {
            camState.tTarget.set(focusSt.pos.x, focusSt.pos.y + 0.55, focusSt.pos.z);
          }
          if (!dragMode) {
            const baseU = focusEntry.f.dyn.u;
            const tAvg = SCRATCH.v3.set(0, 0, 0), tTmp = SCRATCH.v5;
            sampleTrack(baseU - 0.018, null, tTmp); tAvg.add(tTmp);
            sampleTrack(baseU, null, tTmp);         tAvg.add(tTmp);
            sampleTrack(baseU + 0.020, null, tTmp); tAvg.add(tTmp);
            sampleTrack(baseU + 0.042, null, tTmp); tAvg.add(tTmp);
            tAvg.normalize();
            const behindTheta = Math.atan2(-tAvg.x, -tAvg.z) + (activeView === 'heli' ? 0.52 : 0.32);
            const diff = angleWrap(behindTheta - camState.tTheta);
            const maxTurn = (activeView === 'bumper' ? 0.75 : 0.42) * dt;
            camState.tTheta += clamp(diff * (1 - Math.exp(-dt * (activeView === 'bumper' ? 1.8 : 1.05))), -maxTurn, maxTurn);
          }
        }
        const dampPos = 1 - Math.exp(-dt * (dragMode ? 7.0 : 3.6));
        const dampAng = 1 - Math.exp(-dt * (dragMode ? 8.0 : 2.4));
        camState.theta = lerp(camState.theta, camState.tTheta, dampAng);
        camState.phi = lerp(camState.phi, camState.tPhi, dampPos);
        camState.dist = lerp(camState.dist, camState.tDist, dampPos);
        camState.target.lerp(camState.tTarget, dampPos);

        const sinP = Math.sin(camState.phi);
        const cx = camState.target.x + camState.dist * sinP * Math.sin(camState.theta);
        const cz = camState.target.z + camState.dist * sinP * Math.cos(camState.theta);
        const cy = Math.max(camState.target.y + camState.dist * Math.cos(camState.phi), getWorldTerrainHeight(cx, cz) + 1.15);
        camera.position.set(cx, cy, cz);
        camera.up.set(0, 1, 0);
        if (Math.abs(camera.fov - 34) > 0.08) {
          camera.fov = lerp(camera.fov, 34, 1 - Math.exp(-dt * 4.0));
          camera.updateProjectionMatrix();
        }
        camera.lookAt(camState.target);
      }

      return focusEntry;
    }

    return { setView, cycleFocus, getFocusIndex, setFleet, update, camState };
  }

  MRC.Camera = { createCameraSystem };
})(window.MRC);
