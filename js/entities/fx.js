/**
 * Single-Draw-Call Pooled Environmental FX:
 * - 1 InstancedMesh for 180 Persistent Asphalt Drift Skidmarks (down from 220 individual Meshes!)
 * - 1 LineSegments buffer for Animated Rain Streaks
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createWorldFX(engine) {
    const { scene, camera } = engine;
    const { createRNG } = MRC.Math;

    const MAX_SKIDS = 180;
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x101012, transparent: true, opacity: 0.42,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2
    });
    const skidGeo = new THREE.PlaneGeometry(0.46, 0.14);
    skidGeo.rotateX(-Math.PI / 2);
    const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
    skidInst.frustumCulled = false;
    skidInst.userData.dynamic = true;
    const _skDummy = new THREE.Object3D();
    for (let i = 0; i < MAX_SKIDS; i++) {
      _skDummy.position.set(0, -999, 0);
      _skDummy.scale.setScalar(0.001);
      _skDummy.updateMatrix();
      skidInst.setMatrixAt(i, _skDummy.matrix);
    }
    skidInst.instanceMatrix.needsUpdate = true;
    scene.add(skidInst);

    let skidCursor = 0;
    function spawnSkidmark(pos, yaw, isGravel, pitchZ, rollX) {
      if (isGravel) return;
      _skDummy.position.set(pos.x, pos.y + 0.024, pos.z);
      _skDummy.rotation.order = 'YXZ';
      _skDummy.rotation.set(rollX || 0, yaw, pitchZ || 0);
      _skDummy.scale.setScalar(1);
      _skDummy.updateMatrix();
      skidInst.setMatrixAt(skidCursor % MAX_SKIDS, _skDummy.matrix);
      skidInst.instanceMatrix.needsUpdate = true;
      skidCursor++;
    }

    // Compact Rain Streaks (720 streaks -> crisp & fast)
    const RAIN_COUNT = 720;
    const rainPos = new Float32Array(RAIN_COUNT * 6);
    const rainVel = new Float32Array(RAIN_COUNT);
    const rRng = createRNG(4044);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (rRng() - 0.5) * 46, ry = rRng() * 26, rz = (rRng() - 0.5) * 46;
      rainPos[i * 6] = rx; rainPos[i * 6 + 1] = ry; rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.12; rainPos[i * 6 + 4] = ry - 0.85; rainPos[i * 6 + 5] = rz;
      rainVel[i] = 24 + rRng() * 14;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({ color: 0xB8D6F0, transparent: true, opacity: 0.42, depthWrite: false });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    rainLines.frustumCulled = false;
    rainLines.userData.dynamic = true;
    scene.add(rainLines);

    let isRainy = false;
    function setRainEnabled(flag) { isRainy = !!flag; rainLines.visible = isRainy; }

    function updateRain(dt) {
      if (!isRainy) return;
      const rp = rainGeo.attributes.position.array;
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const dy = rainVel[i] * dt;
        rp[i * 6 + 1] -= dy; rp[i * 6 + 4] -= dy;
        if (rp[i * 6 + 1] < cy - 12) {
          const nx = cx + (Math.random() - 0.5) * 44;
          const ny = cy + 12 + Math.random() * 13;
          const nz = cz + (Math.random() - 0.5) * 44;
          rp[i * 6] = nx; rp[i * 6 + 1] = ny; rp[i * 6 + 2] = nz;
          rp[i * 6 + 3] = nx - 0.12; rp[i * 6 + 4] = ny - 0.85; rp[i * 6 + 5] = nz;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    return { spawnSkidmark, setRainEnabled, updateRain };
  }

  MRC.FX = { createWorldFX };
})(window.MRC);
