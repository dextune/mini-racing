/**
 * Deterministic 120 Hz Sub-Stepped Dynamic-Fleet Rally Physics, 4-Point Slope Grounding,
 * Crisp Restitution Wall-Tap Rebound, Mass-Weighted 2-Body Collision Solver & Special-Node Animator (`MRC.Physics`):
 * - Supports dynamic fleet hot-swapping via `setFleet(newFleet)` without recreating the physics system.
 * - Reads per-vehicle `schema.massSpec` (falling back to `MASS_SPECS` / `DEFAULT_MASS_SPEC`) across all 56 vehicles.
 * - Animates model `specialNodes` (`beacon`, `mixerDrum`, `armPivot`, `sweeperBrush`, `radarDish`)
 *   and drives `schema.steamAnchors` & `schema.dieselStackTip` emitters for any vehicle that defines them!
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const MASS_SPECS = {
    truck:       { mass: 2680, wb: 0.86, tw: 0.66, rest: 0.38, fric: 0.14, kick: 1.55 },
    yellow:      { mass: 1420, wb: 0.88, tw: 0.68, rest: 0.48, fric: 0.10, kick: 2.15 },
    hatch:       { mass: 1230, wb: 0.78, tw: 0.68, rest: 0.50, fric: 0.09, kick: 2.35 },
    pickup:      { mass: 1980, wb: 0.94, tw: 0.72, rest: 0.42, fric: 0.12, kick: 1.85 },
    coupe:       { mass:  960, wb: 0.84, tw: 0.64, rest: 0.52, fric: 0.08, kick: 2.45 },
    pojangmacha: { mass: 1540, wb: 0.72, tw: 0.68, rest: 0.42, fric: 0.12, kick: 1.80 },
    tiller:      { mass: 1120, wb: 1.02, tw: 0.64, rest: 0.40, fric: 0.13, kick: 1.75 }
  };

  const DEFAULT_MASS_SPEC = { mass: 1450, wb: 0.86, tw: 0.68, rest: 0.44, fric: 0.11, kick: 2.00 };

  function getMassSpec(entry) {
    return (entry && entry.schema && entry.schema.massSpec) || MASS_SPECS[entry && entry.key] || DEFAULT_MASS_SPEC;
  }

  function createPhysicsSystem(engine, MAT, track, env, vehicles, fx, initialFleet) {
    const { clamp, lerp, smoothstep, cubicHermite, TAU } = MRC.Math;
    const { cloudGroup } = engine;
    const { sampleTrack, TRACK_LENGTH, ROAD_W, getSectorAt, getWorldTerrainHeight, getTerrainSlopeAngles } = track;
    const { animatedProps } = env;
    const { spawnWallSparks, spawnDriftParticle, spawnVaporPuff, spawnRealExhaustFire, updateRealExhaustFire, updateVehicleFX } = vehicles;
    const { spawnSkidmark, updateRain } = fx;

    const FIXED_DT = 1 / 120;
    const MAX_SUBSTEPS = 4;
    let accum = 0, fxTimer = 0, backfireTimer = 0, backfireCarIdx = -1, t = 0;

    const SECTORS_FALLBACK = MRC.Config.SECTORS[0];
    let fleet = [];
    let carStates = [];
    let rankedBuf = [];

    function setFleet(newFleet) {
      fleet = Array.isArray(newFleet) ? newFleet : [];
      carStates = fleet.map(function () {
        return {
          pos: new THREE.Vector3(),
          tan: new THREE.Vector3(),
          slip: 0,
          sector: SECTORS_FALLBACK,
          slopeAngle: 0,
          camberAngle: 0
        };
      });
      rankedBuf = fleet.map(function (f, idx) {
        return { idx: idx, f: f, st: carStates[idx] };
      });
      backfireTimer = 0;
      backfireCarIdx = -1;
    }

    setFleet(initialFleet);

    const _pCur = new THREE.Vector3(), _tCur = new THREE.Vector3();
    const _pFront = new THREE.Vector3(), _pRear = new THREE.Vector3();
    const _right = new THREE.Vector3(), _tmpV1 = new THREE.Vector3(), _tmpV2 = new THREE.Vector3();
    const _xNeg = new THREE.Vector3(-1, 0, 0), _stackJet = new THREE.Vector3(-0.32, 0.94, 0);

    function sampleCornerOnlyDrift(u, driftGain, isGravel) {
      const c0 = sampleTrack(u, null, null);
      const c1 = sampleTrack(u + 0.014, null, null);
      const raw = c0 * 0.72 + c1 * 0.28;
      const deadzone = isGravel ? 0.036 : 0.050;
      const absC = Math.abs(raw);
      if (absC < deadzone) return 0;
      const excess = (absC - deadzone) / 0.22;
      const gain = (driftGain || 1.0) * (isGravel ? 1.18 : 1.0);
      return clamp((raw >= 0 ? 1 : -1) * Math.pow(excess * gain, 0.82) * 0.88, -0.94, 0.94);
    }

    function sampleRoadSurfaceHeightAt(u, lat, pSample, rightVec) {
      const halfW = ROAD_W * 0.5;
      const absL = Math.abs(lat);
      if (absL <= halfW + 0.35) {
        const crown = lerp(0.142, 0.120, clamp(absL / halfW, 0, 1));
        return pSample.y + crown;
      }
      const wx = pSample.x + rightVec.x * lat;
      const wz = pSample.z + rightVec.z * lat;
      const onBridge = (u > 0.388 && u < 0.446);
      return onBridge ? (pSample.y + 0.12) : Math.max(getWorldTerrainHeight(wx, wz) + 0.02, pSample.y - 0.18);
    }

    function integrateCarSubstep(idx, entry, dt, isPlaying, speedRatio) {
      const carObj = entry.obj, state = entry.dyn, schema = entry.schema;
      const mSpec = getMassSpec(entry);
      const uW = ((state.totalDist / TRACK_LENGTH) % 1 + 1) % 1;
      state.u = uW;
      sampleTrack(uW, _pCur, _tCur);
      const sector = getSectorAt(uW);

      const targetSlip = sampleCornerOnlyDrift(uW, schema.driftGain, sector.gravel);
      const prevSign = Math.sign(state.slip);
      const slipAcc = (targetSlip - state.slip) * (entry.aggro ? 36 : 30) - state.slipVel * 8.6;
      state.slipVel += slipAcc * dt;
      state.slip = clamp(state.slip + state.slipVel * dt, -0.92, 0.92);

      if (schema.hasBackfire && (Math.abs(state.slipVel) > 1.9 || (prevSign !== 0 && prevSign !== Math.sign(state.slip))) && backfireTimer <= 0) {
        backfireTimer = 0.14;
        backfireCarIdx = idx;
      }

      const desiredLat = state.overtakeLat + state.slip * 0.44;
      const latForce = (desiredLat - state.latCur) * 19.0 - state.latVel * 6.8;
      state.latVel += latForce * dt;
      state.latCur += state.latVel * dt;

      if (state.wallCooldown === undefined) state.wallCooldown = 0;
      if (state.wallCooldown > 0) state.wallCooldown -= dt;

      const sinSlip = Math.abs(Math.sin(state.slip));
      const dynHalfExtent = 0.56 + sinSlip * 0.14;
      const maxLat = ROAD_W * 0.5 - dynHalfExtent;
      let wallSide = 0, impactVel = 0;

      if (state.latCur > maxLat) {
        impactVel = Math.max(0, state.latVel);
        state.latCur = maxLat;
        wallSide = 1;
        state.latVel = -(impactVel * mSpec.rest + 0.36);
        state.slipVel -= (0.85 + impactVel * 0.55) * mSpec.kick;
        state.slip *= 0.84;
        state.speed = Math.max(9.0, state.speed * (1.0 - clamp(impactVel * 0.025 * mSpec.fric, 0.005, 0.08)));
        state.jolt = 0.14 + clamp(impactVel * 0.03, 0, 0.08);
      } else if (state.latCur < -maxLat) {
        impactVel = Math.max(0, -state.latVel);
        state.latCur = -maxLat;
        wallSide = -1;
        state.latVel = (impactVel * mSpec.rest + 0.36);
        state.slipVel += (0.85 + impactVel * 0.55) * mSpec.kick;
        state.slip *= 0.84;
        state.speed = Math.max(9.0, state.speed * (1.0 - clamp(impactVel * 0.025 * mSpec.fric, 0.005, 0.08)));
        state.jolt = -(0.14 + clamp(impactVel * 0.03, 0, 0.08));
      }
      state.jolt *= Math.exp(-dt * 10.5);

      _right.set(-_tCur.z, 0, _tCur.x).normalize();
      const carYaw = Math.atan2(-_tCur.z, _tCur.x) - state.slip;
      const cosSlip = Math.cos(state.slip);
      const sinSlipSigned = Math.sin(state.slip);

      const halfWB = mSpec.wb * 0.5;
      const halfTW = mSpec.tw * 0.5;
      const duF = (halfWB * cosSlip) / TRACK_LENGTH;
      const dLatF = halfWB * sinSlipSigned;
      const duR = (halfTW * sinSlipSigned) / TRACK_LENGTH;
      const dLatR = halfTW * cosSlip;

      sampleTrack(uW + duF, _pFront, null);
      sampleTrack(uW - duF, _pRear, null);

      const hCenter = sampleRoadSurfaceHeightAt(uW, state.latCur, _pCur, _right);
      const hFront  = sampleRoadSurfaceHeightAt(uW + duF, state.latCur + dLatF, _pFront, _right);
      const hRear   = sampleRoadSurfaceHeightAt(uW - duF, state.latCur - dLatF, _pRear, _right);

      sampleTrack(uW - duR, _tmpV1, null);
      const hLeft = sampleRoadSurfaceHeightAt(uW - duR, state.latCur - dLatR, _tmpV1, _right);
      sampleTrack(uW + duR, _tmpV2, null);
      const hRight = sampleRoadSurfaceHeightAt(uW + duR, state.latCur + dLatR, _tmpV2, _right);

      const chordMidY = (hFront + hRear + hLeft + hRight) * 0.25;
      const targetGroundY = Math.max(hCenter, chordMidY) - 0.008;

      if (state.groundY === undefined) {
        state.groundY = targetGroundY;
        state.groundVelY = 0;
        state.surfPitch = 0;
        state.surfRoll = 0;
      }

      if (targetGroundY >= state.groundY) {
        state.groundY = targetGroundY;
        state.groundVelY = 0;
      } else {
        state.groundVelY -= 38.0 * dt;
        state.groundY = Math.max(targetGroundY, state.groundY + state.groundVelY * dt);
        if (state.groundY <= targetGroundY) state.groundVelY = 0;
      }

      const rawPitch = clamp(Math.atan2(hFront - hRear, mSpec.wb), -0.58, 0.58);
      const rawCamber = clamp(Math.atan2(hLeft - hRight, mSpec.tw), -0.45, 0.45);
      const smoothK = 1 - Math.exp(-dt * 28.0);
      state.surfPitch = lerp(state.surfPitch, rawPitch, smoothK);
      state.surfRoll  = lerp(state.surfRoll, rawCamber, smoothK);

      carObj.root.position.set(_pCur.x + _right.x * state.latCur, state.groundY, _pCur.z + _right.z * state.latCur);
      carObj.root.rotation.order = 'YXZ';
      carObj.root.rotation.y = carYaw;
      carObj.root.rotation.z = state.surfPitch;
      carObj.root.rotation.x = state.surfRoll;

      if (wallSide !== 0 && impactVel > 0.16 && state.wallCooldown <= 0 && isPlaying) {
        state.wallCooldown = 0.09;
        carObj.root.updateMatrixWorld();
        _tmpV1.set(-0.52, 0.24, wallSide * 0.36).applyMatrix4(carObj.root.matrixWorld);
        spawnWallSparks(_tmpV1, Math.min(6, 3 + Math.round(impactVel * 1.4)));
      }

      if (state.prevRoadY === undefined) {
        state.prevRoadY = state.groundY; state.heave = 0; state.heaveVel = 0; state.wheelSpin = 0; state.prevSpd = state.speed;
      }
      const roadVertVel = (state.groundY - state.prevRoadY) / Math.max(dt, 0.001);
      state.prevRoadY = state.groundY;
      const targetHeave = clamp(-roadVertVel * 0.011, -0.048, 0.058);
      state.heaveVel += ((targetHeave - state.heave) * 66.0 - state.heaveVel * 13.2) * dt;
      state.heave = clamp(state.heave + state.heaveVel * dt, -0.045, 0.065);

      let dieselChugY = 0, dieselChugRoll = 0;
      if ((entry.key === 'tiller' || schema.engineVoice === 'diesel') && isPlaying) {
        const amp = entry.key === 'tiller' ? 1.0 : 0.45;
        const chugHz = 8.5 + speedRatio * 11.5;
        state.chugPhase = (state.chugPhase + dt * chugHz * TAU) % TAU;
        const pulse = Math.sin(state.chugPhase) + 0.35 * Math.sin(state.chugPhase * 2);
        dieselChugY = pulse * 0.0048 * amp;
        dieselChugRoll = pulse * 0.012 * amp;
      }
      carObj.body.position.y = state.heave + dieselChugY;

      const longAcc = (state.speed - state.prevSpd) / Math.max(dt, 0.001);
      state.prevSpd = state.speed;
      const targetPitch = clamp(longAcc * 0.0045, -0.045, 0.055);
      carObj.body.rotation.z = lerp(carObj.body.rotation.z, targetPitch, 1 - Math.exp(-dt * 10));

      const rollGain = schema.rollGain || 0.13;
      const targetBodyRoll = -state.slip * rollGain - state.slipVel * 0.02 + state.jolt + dieselChugRoll;
      carObj.body.rotation.x = lerp(carObj.body.rotation.x, targetBodyRoll, 1 - Math.exp(-dt * 12));

      const counterSteer = clamp(state.slip * 0.88, -0.62, 0.62);
      for (let i = 0; i < carObj.frontPivots.length; i++) carObj.frontPivots[i].rotation.y = counterSteer;
      state.wheelSpin = (state.wheelSpin - dt * 42 * speedRatio) % TAU;
      for (let i = 0; i < carObj.wheels.length; i++) {
        const wheel = carObj.wheels[i];
        const radius = wheel.userData.radius;
        wheel.rotation.z = radius ? (wheel.rotation.z - dt * state.speed / radius) % TAU : state.wheelSpin;
      }

      // GLB Animated Sub-Nodes (POJANGMACHA & POWER TILLER)
      if (carObj.lanternsNode) {
        carObj.lanternsNode.rotation.x = clamp(state.slip * 0.38 + Math.sin(t * 5.2 + idx) * 0.05, -0.45, 0.45);
        carObj.lanternsNode.rotation.z = clamp(-targetPitch * 2.2 + Math.cos(t * 4.4) * 0.04, -0.32, 0.32);
      }
      if (carObj.flywheelNode) {
        carObj.flywheelNode.rotation.z = (state.wheelSpin * 2.8) % TAU;
      }
      if (carObj.trailerPivotNode) {
        const desiredHitchYaw = clamp(-state.slip * 0.52 - state.latVel * 0.045, -0.42, 0.42);
        const hForce = (desiredHitchYaw - state.trailerYaw) * 26.0 - state.trailerYawVel * 8.2;
        state.trailerYawVel += hForce * dt;
        state.trailerYaw = clamp(state.trailerYaw + state.trailerYawVel * dt, -0.44, 0.44);
        carObj.trailerPivotNode.rotation.y = state.trailerYaw;
      }

      // Shared GLB and fallback joints
      if (carObj.specialNodes) {
        const sn = carObj.specialNodes;
        if (sn.beacon) {
          sn.beacon.rotation.y = (sn.beacon.rotation.y + dt * 9.5) % TAU;
        }
        if (sn.mixerDrum) {
          sn.mixerDrum.rotation.x = (sn.mixerDrum.rotation.x + dt * 2.2) % TAU;
        }
        if (sn.armPivot) {
          sn.armPivot.rotation.z = Math.sin(t * 2.5 + idx) * 0.14;
        }
        if (sn.sweeperBrush) {
          sn.sweeperBrush.rotation.y = (sn.sweeperBrush.rotation.y + dt * 9.0) % TAU;
        }
        if (sn.headerReel) sn.headerReel.rotation.z = (sn.headerReel.rotation.z - dt * 5) % TAU;
        if (sn.roller) sn.roller.rotation.z = (sn.roller.rotation.z - dt * state.speed / 0.225) % TAU;
        if (sn.brushLeft) sn.brushLeft.rotation.y = (sn.brushLeft.rotation.y + dt * 9) % TAU;
        if (sn.brushRight) sn.brushRight.rotation.y = (sn.brushRight.rotation.y - dt * 9) % TAU;
        if (sn.fan) sn.fan.rotation.x = (sn.fan.rotation.x + dt * 16) % TAU;
        if (sn.propeller) sn.propeller.rotation.x = (sn.propeller.rotation.x + dt * 11) % TAU;
        if (sn.radarDish) {
          sn.radarDish.rotation.y = Math.sin(t * 1.4 + idx) * 0.8;
        }
      }

      const cs = carStates[idx];
      cs.pos.copy(carObj.root.position);
      cs.tan.copy(_tCur);
      cs.slip = state.slip;
      cs.sector = sector;
      cs.slopeAngle = state.surfPitch;
      cs.camberAngle = state.surfRoll;
    }

    function stepSubstep(subDt, isPlaying, baseSpd) {
      let maxTotalDist = -1e9;
      for (let i = 0; i < fleet.length; i++) {
        if (fleet[i].dyn.totalDist > maxTotalDist) maxTotalDist = fleet[i].dyn.totalDist;
      }

      for (let i = 0; i < fleet.length; i++) {
        const f = fleet[i], d = f.dyn, sc = f.schema;
        const gapToLead = maxTotalDist - d.totalDist;

        if (isPlaying) {
          d.timer -= subDt;
          if (d.timer <= 0) {
            d.timer = 1.7 + Math.random() * 2.3;
            const lo = sc.targetLo || 11.2;
            const hi = gapToLead < 0.9 ? 16.2 : (sc.targetHi || 19.4);
            d.targetSpeed = lo + Math.random() * (hi - lo);
          }

          if (d.boostType === 'catchup') {
            if (gapToLead <= 3.2) { d.boostType = null; d.boostTimer = 0; }
          } else if (gapToLead > 11.0) {
            d.boostType = 'catchup'; d.boostTimer = 99;
          } else if (d.boostType === 'random') {
            d.boostTimer -= subDt;
            if (d.boostTimer <= 0) { d.boostType = null; d.boostTimer = 0; }
          } else if (Math.random() < 0.16 * subDt) {
            d.boostType = 'random'; d.boostTimer = 1.9 + Math.random() * 1.4;
          }

          const uCur = ((d.totalDist / TRACK_LENGTH) % 1 + 1) % 1;
          sampleTrack(uCur, null, _tCur);
          const gravMul = clamp(1.0 - _tCur.y * 1.08, 0.78, 1.28);
          const cornerMul = lerp(1.10, 0.88, clamp(Math.abs(d.slip) / 0.85, 0, 1));
          const boostAdd = d.boostType === 'catchup' ? 7.4 : (d.boostType === 'random' ? 5.6 : 0);
          const effTarget = (d.targetSpeed + boostAdd) * gravMul * cornerMul * baseSpd;

          const linAccel = (d.boostType ? 9.6 : d.accel) * baseSpd;
          const diffSpd = effTarget - d.speed;
          const maxStep = linAccel * subDt;
          if (Math.abs(diffSpd) <= maxStep) d.speed = effTarget;
          else d.speed += Math.sign(diffSpd) * maxStep;

          d.totalDist += d.speed * subDt;
        }

        let desiredLane = f.latBase;
        for (let j = 0; j < fleet.length; j++) {
          if (i === j) continue;
          const aheadGap = fleet[j].dyn.totalDist - d.totalDist;
          if (aheadGap > -0.8 && aheadGap < 6.8 && d.speed >= fleet[j].dyn.speed - 0.6) {
            desiredLane = fleet[j].dyn.latCur >= 0 ? -1.24 : 1.24;
            break;
          }
        }
        if (Math.abs(desiredLane - d.hermiteP1) > 0.15) {
          d.hermiteP0 = d.overtakeLat;
          d.hermiteP1 = desiredLane;
          d.hermiteT = 0;
        }
        d.hermiteT = Math.min(1.0, d.hermiteT + subDt * 1.65);
        d.overtakeLat = cubicHermite(d.hermiteP0, 0, d.hermiteP1, 0, 1.0, d.hermiteT);

        integrateCarSubstep(i, f, isPlaying ? subDt : 0.0001, isPlaying, d.speed / 14.5);
      }

      // Mass-Weighted Anisotropic 2-Body Sliding & Momentum-Transfer Collision Solver
      for (let i = 0; i < fleet.length; i++) {
        for (let j = i + 1; j < fleet.length; j++) {
          const dA = fleet[i].dyn, dB = fleet[j].dyn;
          const mA = getMassSpec(fleet[i]).mass;
          const mB = getMassSpec(fleet[j]).mass;
          const invSum = 1.0 / (mA + mB);
          const wA = mB * invSum;
          const wB = mA * invSum;

          const lonDiff = dB.totalDist - dA.totalDist;
          const latDiff = dB.latCur - dA.latCur;
          const absLon = Math.abs(lonDiff), absLat = Math.abs(latDiff);

          if (absLon < 1.54 && absLat < 0.86) {
            const penLat = 0.86 - absLat, penLon = 1.54 - absLon;
            const sgnLat = latDiff >= 0 ? 1 : -1;
            if (penLat < penLon || absLat > 0.50) {
              dA.latCur -= sgnLat * penLat * wA * 1.04;
              dB.latCur += sgnLat * penLat * wB * 1.04;
              const rubImpulse = 2.4 + penLat * 5.2;
              dA.latVel -= sgnLat * rubImpulse * wA * 1.8;
              dB.latVel += sgnLat * rubImpulse * wB * 1.8;
              dA.jolt = -sgnLat * 0.24 * wA;
              dB.jolt =  sgnLat * 0.24 * wB;
            } else {
              const bIsFront = lonDiff >= 0;
              const front = bIsFront ? dB : dA, rear = bIsFront ? dA : dB;
              const wFront = bIsFront ? wB : wA, wRear = bIsFront ? wA : wB;
              front.totalDist += penLon * wFront;
              rear.totalDist  -= penLon * wRear;
              if (rear.speed > front.speed) {
                const relV = rear.speed - front.speed;
                const jImpulse = relV * 1.32 + 0.55;
                front.speed += jImpulse * wFront;
                rear.speed = Math.max(9.2, rear.speed - jImpulse * wRear);
              }
              rear.latVel += (front.latCur >= 0 ? -1 : 1) * 3.2 * wRear * 1.6;
              front.jolt = 0.18 * wFront;
              rear.jolt = -0.18 * wRear;
            }
            if (isPlaying && Math.random() < 0.28) {
              const pA = fleet[i].obj.root.position, pB = fleet[j].obj.root.position;
              _tmpV1.set((pA.x + pB.x) * 0.5, (pA.y + pB.y) * 0.5 + 0.30, (pA.z + pB.z) * 0.5);
              spawnWallSparks(_tmpV1, 3);
            }
          }
        }
      }
    }

    function step(dt, isPlaying, speedMul) {
      t += dt;
      if (isPlaying) {
        accum = Math.min(accum + dt, FIXED_DT * MAX_SUBSTEPS);
        while (accum >= FIXED_DT) {
          stepSubstep(FIXED_DT, true, speedMul);
          accum -= FIXED_DT;
        }
      } else {
        stepSubstep(0.0001, false, speedMul);
      }

      let maxSlip = 0, anyGravel = false;
      for (let i = 0; i < fleet.length; i++) {
        const f = fleet[i], d = f.dyn, st = carStates[i];
        maxSlip = Math.max(maxSlip, Math.abs(st.slip));
        if (st.sector.gravel) anyGravel = true;

        if (f.obj.boostFlame) {
          const bf = f.obj.boostFlame;
          if (d.boostType && isPlaying) {
            bf.group.visible = true;
            const isCatch = d.boostType === 'catchup';
            const glowHex = isCatch ? 0xFF7818 : 0x24CCFF;
            bf.outer.material.color.setHex(glowHex);
            bf.light.material.color.setHex(glowHex);
            const flick = 0.78 + Math.random() * 0.52;
            bf.core.scale.set(0.16 * flick, 0.16 * flick, 1);
            bf.outer.scale.set(0.30 * flick, 0.30 * flick, 1);
            bf.outer.material.rotation = Math.random() * TAU;
            bf.light.intensity = 1.6 + Math.random() * 1.4;
            f.obj.root.updateMatrixWorld();
            bf.group.getWorldPosition(_tmpV1);
            _tmpV2.copy(bf.upward ? _stackJet : _xNeg).applyQuaternion(f.obj.root.quaternion).normalize();
            spawnRealExhaustFire(_tmpV1, _tmpV2, d.boostType, isCatch ? 1.12 : 0.98);
          } else {
            bf.group.visible = false;
          }
        }

        if (isPlaying && ((f.schema.steamAnchors && f.schema.steamAnchors.length) || f.schema.dieselStackTip)) {
          d.vaporTimer -= dt;
          if (d.vaporTimer <= 0) {
            f.obj.root.updateMatrixWorld();
            if (f.schema.steamAnchors && f.schema.steamAnchors.length) {
              d.vaporTimer = 0.085;
              const anch = f.schema.steamAnchors[Math.floor(Math.random() * f.schema.steamAnchors.length)];
              _tmpV1.set(anch[0], anch[1], anch[2]).applyMatrix4(f.obj.root.matrixWorld);
              spawnVaporPuff(_tmpV1, 2, 0, 0.62, 0);
            } else if (f.schema.dieselStackTip) {
              d.vaporTimer = clamp(0.11 - (d.speed / 240), 0.045, 0.11);
              const tip = f.schema.dieselStackTip;
              _tmpV1.set(tip[0], tip[1], tip[2]).applyMatrix4(f.obj.root.matrixWorld);
              spawnVaporPuff(_tmpV1, 3, -st.tan.x * 0.6, 1.35, -st.tan.z * 0.6);
            }
          }
        }
      }

      if (backfireTimer > 0 && isPlaying) {
        backfireTimer -= dt;
        const bEntry = backfireCarIdx >= 0 && backfireCarIdx < fleet.length ? fleet[backfireCarIdx] : null;
        const yCar = bEntry && bEntry.obj;
        if (yCar && yCar.boostFlame && Math.random() < 0.45) {
          yCar.root.updateMatrixWorld();
          yCar.boostFlame.group.getWorldPosition(_tmpV1);
          _tmpV2.copy(_xNeg).applyQuaternion(yCar.root.quaternion).normalize();
          spawnRealExhaustFire(_tmpV1, _tmpV2, 'catchup', 0.85);
        }
      }

      if (isPlaying && (maxSlip > 0.24 || anyGravel)) {
        const inten = clamp((maxSlip - 0.2) / 0.65, anyGravel ? 0.35 : 0.15, 1.0);
        fxTimer += dt;
        if (fxTimer > 0.044) {
          fxTimer = 0;
          for (let i = 0; i < fleet.length; i++) {
            if (Math.abs(carStates[i].slip) > 0.24 || carStates[i].sector.gravel) {
              const rootM = fleet[i].obj.root;
              rootM.updateMatrixWorld();
              _tmpV1.set(-0.46, 0.1, 0).applyMatrix4(rootM.matrixWorld);
              spawnDriftParticle(_tmpV1, inten, carStates[i].sector.gravel);
              if (inten > 0.30 && !carStates[i].sector.gravel) {
                const syaw = rootM.rotation.y, spitch = rootM.rotation.z, sroll = rootM.rotation.x;
                _tmpV1.set(-0.42, 0.0, 0.30).applyMatrix4(rootM.matrixWorld);
                spawnSkidmark(_tmpV1, syaw, false, spitch, sroll);
                _tmpV1.set(-0.42, 0.0, -0.30).applyMatrix4(rootM.matrixWorld);
                spawnSkidmark(_tmpV1, syaw, false, spitch, sroll);
              }
            }
          }
        }
      }

      updateVehicleFX(dt);
      updateRealExhaustFire(dt);
      updateRain(dt);

      // Living World Mechanical & Ecological Animations
      cloudGroup.position.x = Math.sin(t * 0.015) * 18;
      if (animatedProps.waterwheel) animatedProps.waterwheel.rotation.x += dt * 0.85;
      for (let i = 0; i < animatedProps.turbines.length; i++) {
        animatedProps.turbines[i].hub.rotation.z = (animatedProps.turbines[i].hub.rotation.z - dt * animatedProps.turbines[i].speed) % TAU;
      }

      if (animatedProps.heliRotor) animatedProps.heliRotor.rotation.y = (animatedProps.heliRotor.rotation.y + dt * 18.5) % TAU;
      if (animatedProps.heliTailRotor) animatedProps.heliTailRotor.rotation.z = (animatedProps.heliTailRotor.rotation.z + dt * 28.0) % TAU;
      if (animatedProps.windsock) {
        animatedProps.windsock.rotation.y = Math.sin(t * 1.9) * 0.28 + 0.35;
        animatedProps.windsock.rotation.z = Math.sin(t * 5.6) * 0.08;
      }
      if (animatedProps.heliFlight) {
        const hAng = t * 0.16;
        const hx = 4.0 + Math.cos(hAng) * 34.0;
        const hz = -4.0 + Math.sin(hAng * 2.0) * 20.0;
        const vx = -Math.sin(hAng) * 34.0;
        const vz =  Math.cos(hAng * 2.0) * 40.0;
        const hGround = getWorldTerrainHeight(hx, hz);
        const hy = Math.max(15.5 + Math.sin(t * 0.9) * 1.1, hGround + 9.5);
        animatedProps.heliFlight.position.set(hx, hy, hz);
        const hYaw = Math.atan2(-vz, vx);
        const turnBank = clamp(Math.sin(hAng * 2.0) * 0.24, -0.26, 0.26);
        animatedProps.heliFlight.rotation.order = 'YXZ';
        animatedProps.heliFlight.rotation.set(turnBank, hYaw, -0.09);
      }

      if (animatedProps.combineReel) animatedProps.combineReel.rotation.z = (animatedProps.combineReel.rotation.z - dt * 3.2) % TAU;
      if (animatedProps.combineSlot && isPlaying) {
        const cAng = t * 0.22;
        const cx = 24.5 + Math.cos(cAng) * 3.4;
        const cz = 55.2 + Math.sin(cAng) * 2.0;
        const cvx = -Math.sin(cAng) * 3.4, cvz = Math.cos(cAng) * 2.0;
        const cyaw = Math.atan2(-cvz, cvx);
        const cy = getWorldTerrainHeight(cx, cz);
        const csl = getTerrainSlopeAngles(cx, cz, cyaw, 0.8);
        animatedProps.combineSlot.position.set(cx, cy, cz);
        animatedProps.combineSlot.rotation.order = 'YXZ';
        animatedProps.combineSlot.rotation.set(csl.rollX, cyaw, csl.pitchZ);
        if (Math.random() < dt * 7.5) {
          _tmpV1.set(cx - Math.cos(cyaw) * 1.5, cy + 0.95, cz + Math.sin(cyaw) * 1.5);
          spawnVaporPuff(_tmpV1, 4, -Math.cos(cyaw) * 0.8, 0.45, Math.sin(cyaw) * 0.8);
        }
      }

      if (animatedProps.train) {
        const trPhase = (t * 0.085) % TAU;
        const trX = Math.sin(trPhase) * 72.0 - Math.sin(trPhase * 3.0) * 3.5;
        animatedProps.train.position.x = trX;
        const nearStation = Math.abs(trX - (-8.0)) < 24.0;
        if (animatedProps.railSignalRed && animatedProps.railSignalGreen) {
          animatedProps.railSignalRed.emissiveIntensity = nearStation ? 2.4 : 0.08;
          animatedProps.railSignalGreen.emissiveIntensity = nearStation ? 0.08 : 2.2;
        }
      }

      if (animatedProps.campLight) animatedProps.campLight.intensity = 2.4 + Math.sin(t * 11.0) * 0.55 + Math.cos(t * 17.0) * 0.3;
      if (animatedProps.centralFire) animatedProps.centralFire.intensity = 2.8 + Math.sin(t * 9.5 + 1.2) * 0.65 + Math.cos(t * 15.0) * 0.35;
      if (animatedProps.stageLights.length === 2) {
        animatedProps.stageLights[0].intensity = 1.8 + Math.sin(t * 4.2) * 1.1;
        animatedProps.stageLights[1].intensity = 1.8 + Math.cos(t * 4.2) * 1.1;
      }

      for (let i = 0; i < animatedProps.animals.length; i++) {
        const an = animatedProps.animals[i];
        const phi = i * 2.39996 + an.phase;
        const w = 0.84 + (i % 5) * 0.08;
        const grazeEnv = smoothstep(-0.2, 0.55, Math.sin(t * 0.48 * w + phi));
        const nibble = grazeEnv * 0.055 * Math.sin(t * 8.2 * w + phi);
        if (an.head) {
          an.head.rotation.z = -(grazeEnv * 0.52 + nibble);
          an.head.rotation.y = Math.sin(t * 0.31 * w + phi * 1.3) * 0.18 * (1 - grazeEnv * 0.55);
        }
        if (an.tail) {
          const flick = Math.pow(Math.sin(t * 0.92 * w + phi * 1.7), 6);
          an.tail.rotation.x = Math.sin(t * 1.8 * w + phi) * 0.18 + flick * 0.36;
        }
        if (an.body) {
          const br = 1.0 + Math.sin(t * 1.65 * w + phi) * 0.015;
          an.body.scale.set(1.0, br, br);
        }
      }

      if (MAT.waterfallMat.map) MAT.waterfallMat.map.offset.y += dt * 1.35;
      if (MAT.water.normalMap) { MAT.water.normalMap.offset.x += dt * 0.14; MAT.water.normalMap.offset.y += dt * 0.08; }
      if (animatedProps.boat) { animatedProps.boat.position.y = -1.08 + Math.sin(t * 1.8) * 0.05; animatedProps.boat.rotation.z = Math.sin(t * 1.3) * 0.04; }
      for (let i = 0; i < animatedProps.laundry.length; i++) animatedProps.laundry[i].mesh.rotation.x = Math.sin(t * 2.2 + animatedProps.laundry[i].phase) * 0.24;
      for (let i = 0; i < animatedProps.mists.length; i++) {
        const m = animatedProps.mists[i]; m.life = (m.life + dt * m.spd) % 1;
        m.mesh.position.set(m.ox + Math.sin(t * 1.6 + i) * 0.35, 0.35 + m.life * 2.1, m.oz + m.life * 0.9);
        const scM = 0.65 + m.life * 1.9; m.mesh.scale.set(scM, scM * 0.72, scM); m.mesh.material.opacity = Math.sin(m.life * Math.PI) * 0.34;
      }
      if (animatedProps.petalInst && animatedProps.petals.length) {
        if (!animatedProps._pDummy) animatedProps._pDummy = new THREE.Object3D();
        const pd = animatedProps._pDummy;
        for (let i = 0; i < animatedProps.petals.length; i++) {
          const pt = animatedProps.petals[i];
          pt.y -= dt * pt.spd; if (pt.y < pt.baseY + 0.08) pt.y = pt.baseY + 5.2;
          pd.position.set(pt.bx + Math.sin(t * 1.4 + pt.phase) * 0.65, pt.y, pt.bz + Math.cos(t * 1.2 + pt.phase) * 0.55);
          pd.rotation.set(t * 1.8 + pt.phase, t * 1.3, pt.phase);
          pd.updateMatrix();
          animatedProps.petalInst.setMatrixAt(i, pd.matrix);
        }
        animatedProps.petalInst.instanceMatrix.needsUpdate = true;
      }

      for (let i = 0; i < fleet.length; i++) {
        rankedBuf[i].idx = i; rankedBuf[i].f = fleet[i]; rankedBuf[i].st = carStates[i];
      }
      rankedBuf.sort(function (a, b) { return b.f.dyn.totalDist - a.f.dyn.totalDist; });
      return { states: carStates, ranked: rankedBuf, maxSlip: maxSlip, anyGravel: anyGravel };
    }

    return { step, setFleet };
  }

  MRC.Physics = { createPhysicsSystem };
})(window.MRC);
