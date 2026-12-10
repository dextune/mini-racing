/**
 * High-Performance 3D Rendering Engine Core (60fps Low-Spec Fill-Rate & 2-Frame Shadow Cadence):
 * - Integrated-GPU-Friendly Default DPR `Math.min(window.devicePixelRatio || 1, 1.0)` (clamped `0.72..1.10`)
 * - 2-Frame Interleaved Directional Shadow Map Cadence (`shadowMap.autoUpdate = false`, updating every 2nd frame
 *   or immediately on mood switch / focus jump > 3.0m) — cuts shadow-pass vertex & draw-call cost by 50%
 *   with zero perceptible lag thanks to world-texel-snapped frustum quantization!
 * - Auto-Releasing Procedural Sky CubeTexture Reflections & Shader Warm-Up (`warmUpShaders`)
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createEngine(container) {
    const { makeCanvas, createRNG, clamp } = MRC.Math;
    const { mergeBufferGeometries } = MRC.Batcher;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9DB8CE);
    scene.fog = new THREE.FogExp2(0xAEC3D4, 0.0040);

    const skyDomeGeo = new THREE.SphereGeometry(260, 14, 10);
    skyDomeGeo.deleteAttribute('uv');
    const skyPos = skyDomeGeo.attributes.position, skyCols = [];
    const cZen = new THREE.Color(0x3C6FA8), cHor = new THREE.Color(0xCBD8E2), cLow = new THREE.Color(0x7E8C94), tmpSky = new THREE.Color();
    for (let i = 0; i < skyPos.count; i++) {
      const ny = skyPos.getY(i) / 260;
      if (ny >= 0) tmpSky.copy(cHor).lerp(cZen, Math.pow(ny, 0.55));
      else tmpSky.copy(cHor).lerp(cLow, Math.pow(-ny, 0.5));
      skyCols.push(tmpSky.r, tmpSky.g, tmpSky.b);
    }
    skyDomeGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyCols, 3));
    const skyDome = new THREE.Mesh(skyDomeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    skyDome.frustumCulled = false;
    skyDome.userData.dynamic = true;
    skyDome.matrixAutoUpdate = false;
    skyDome.updateMatrix();
    scene.add(skyDome);

    function updateSkyDomeColors(zenHex, horHex, lowHex) {
      const pos = skyDomeGeo.attributes.position;
      const col = skyDomeGeo.attributes.color;
      cZen.setHex(zenHex); cHor.setHex(horHex); cLow.setHex(lowHex);
      for (let i = 0; i < pos.count; i++) {
        const ny = pos.getY(i) / 260;
        if (ny >= 0) tmpSky.copy(cHor).lerp(cZen, Math.pow(ny, 0.55));
        else tmpSky.copy(cHor).lerp(cLow, Math.pow(-ny, 0.5));
        col.setXYZ(i, tmpSky.r, tmpSky.g, tmpSky.b);
      }
      col.needsUpdate = true;
    }

    function buildSkyCubeTexture(zenCss, horCss, lowCss, sunCss, sunYFrac) {
      const S = 64, faces = [];
      for (let f = 0; f < 6; f++) {
        const c = makeCanvas(S, S), ctx = c.getContext('2d');
        if (f === 2) { ctx.fillStyle = zenCss; ctx.fillRect(0, 0, S, S); }
        else if (f === 3) { ctx.fillStyle = lowCss; ctx.fillRect(0, 0, S, S); }
        else {
          const g = ctx.createLinearGradient(0, 0, 0, S);
          g.addColorStop(0.0, zenCss); g.addColorStop(0.50, horCss);
          g.addColorStop(0.56, lowCss); g.addColorStop(1.0, lowCss);
          ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
          if (f === 0 || f === 4) {
            const sg = ctx.createRadialGradient(S * 0.55, S * sunYFrac, 2, S * 0.55, S * sunYFrac, S * 0.42);
            sg.addColorStop(0.0, sunCss); sg.addColorStop(0.35, horCss); sg.addColorStop(1.0, 'rgba(255,255,255,0)');
            ctx.fillStyle = sg; ctx.fillRect(0, 0, S, S);
          }
        }
        faces.push(c);
      }
      const cube = new THREE.CubeTexture(faces);
      cube.encoding = THREE.sRGBEncoding;
      cube.needsUpdate = true;
      cube.onUpdate = function () {
        for (let f = 0; f < faces.length; f++) {
          faces[f].width = 1;
          faces[f].height = 1;
        }
        cube.onUpdate = null;
      };
      return cube;
    }

    let currentEnvCube = buildSkyCubeTexture('#3C6FA8', '#DCE6F0', '#5A6258', '#FFF8E2', 0.24);
    const envBoundMaterials = [];
    function bindEnvReflection(mat, intensity) {
      if (!mat) return mat;
      mat.envMap = currentEnvCube;
      mat.envMapIntensity = intensity;
      mat.needsUpdate = true;
      if (envBoundMaterials.indexOf(mat) === -1) envBoundMaterials.push(mat);
      return mat;
    }
    function setEnvCube(newCube) {
      if (currentEnvCube && currentEnvCube !== newCube && !(currentEnvCube.userData && currentEnvCube.userData.cachedHDRI) && currentEnvCube.dispose) currentEnvCube.dispose();
      currentEnvCube = newCube;
      for (let i = 0; i < envBoundMaterials.length; i++) {
        envBoundMaterials[i].envMap = currentEnvCube;
        envBoundMaterials[i].needsUpdate = true;
      }
    }

    // Integrated-GPU-friendly DPR budget: boot crisp at <= 1.0, scale within [0.72..1.10]
    const MIN_DPR = 0.72;
    const deviceDpr = window.devicePixelRatio || 1;
    const maxDpr = Math.max(MIN_DPR, Math.min(deviceDpr, 1.10));
    let currentDpr = clamp(Math.min(deviceDpr, 1.0), MIN_DPR, maxDpr);

    const renderer = new THREE.WebGLRenderer({
      antialias: currentDpr <= 1.10,
      powerPreference: 'high-performance',
      stencil: false
    });
    renderer.setPixelRatio(currentDpr);
    renderer.setSize(Math.max(container.clientWidth, 1), Math.max(container.clientHeight, 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(34, Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1), 0.3, 340);

    const hemiLight = new THREE.HemisphereLight(0xDCEAF6, 0x52583E, 0.85);
    scene.add(hemiLight);

    const SHADOW_HALF_EXTENT = 24;
    const SHADOW_MAP_RES = 1024;
    const SHADOW_TEXEL_WORLD = (SHADOW_HALF_EXTENT * 2) / SHADOW_MAP_RES;

    const keyLight = new THREE.DirectionalLight(0xFFF3DA, 1.42);
    keyLight.position.set(24, 34, 18);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = SHADOW_MAP_RES;
    keyLight.shadow.mapSize.height = SHADOW_MAP_RES;
    keyLight.shadow.camera.near = 6;
    keyLight.shadow.camera.far = 92;
    keyLight.shadow.camera.left = -SHADOW_HALF_EXTENT;
    keyLight.shadow.camera.right = SHADOW_HALF_EXTENT;
    keyLight.shadow.camera.top = SHADOW_HALF_EXTENT;
    keyLight.shadow.camera.bottom = -SHADOW_HALF_EXTENT;
    keyLight.shadow.bias = -0.00055;
    keyLight.shadow.normalBias = 0.028;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight(0xB8D4F0, 0.38);
    rimLight.position.set(-28, 18, -22);
    scene.add(rimLight);

    let shadowParity = 1;
    let forceShadowUpdate = true;
    let prevTargetX = Infinity, prevTargetY = Infinity, prevTargetZ = Infinity;
    let prevSunX = Infinity, prevSunY = Infinity, prevSunZ = Infinity;
    const JUMP_DIST_SQ = 9.0;

    function requestShadowUpdate() {
      forceShadowUpdate = true;
      renderer.shadowMap.needsUpdate = true;
    }

    function updateShadowFocus(targetPos, sunOff) {
      const dx = targetPos.x - prevTargetX, dy = targetPos.y - prevTargetY, dz = targetPos.z - prevTargetZ;
      const targetJumped = (dx * dx + dy * dy + dz * dz) > JUMP_DIST_SQ;
      const sunChanged = (sunOff[0] !== prevSunX || sunOff[1] !== prevSunY || sunOff[2] !== prevSunZ);

      prevTargetX = targetPos.x; prevTargetY = targetPos.y; prevTargetZ = targetPos.z;
      shadowParity = (shadowParity + 1) & 1;
      const immediate = forceShadowUpdate || sunChanged || targetJumped;

      if (immediate || shadowParity === 0) {
        if (immediate) shadowParity = 0;
        forceShadowUpdate = false;
        prevSunX = sunOff[0]; prevSunY = sunOff[1]; prevSunZ = sunOff[2];

        const qStep = SHADOW_TEXEL_WORLD * 8;
        const sx = Math.round(targetPos.x / qStep) * qStep;
        const sy = Math.round(targetPos.y / qStep) * qStep;
        const sz = Math.round(targetPos.z / qStep) * qStep;
        keyLight.target.position.set(sx, sy, sz);
        keyLight.position.set(sx + sunOff[0], sy + sunOff[1], sz + sunOff[2]);
        renderer.shadowMap.needsUpdate = true;
      }
    }

    const cRng = createRNG(909);
    const basePuff = new THREE.SphereGeometry(1, 6, 4);
    basePuff.deleteAttribute('uv');
    const cloudGeos = [];
    const m4 = new THREE.Matrix4(), qId = new THREE.Quaternion(), vPos = new THREE.Vector3(), vSc = new THREE.Vector3();
    for (let i = 0; i < 14; i++) {
      const bx = (cRng() - 0.5) * 250, by = 48 + cRng() * 18, bz = (cRng() - 0.5) * 250;
      for (let p = 0; p < 4; p++) {
        const r = 4.2 + cRng() * 4.5;
        vPos.set(bx + (p - 1.5) * 3.8, by + (cRng() - 0.5) * 1.1, bz + (cRng() - 0.5) * 2.4);
        vSc.set(r, r * 0.44, r * 0.82);
        m4.compose(vPos, qId, vSc);
        const cg = basePuff.clone();
        cg.applyMatrix4(m4);
        cloudGeos.push(cg);
      }
    }
    basePuff.dispose();
    const mergedClouds = mergeBufferGeometries(cloudGeos, true, false, false);
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xF4F2EC, transparent: true, opacity: 0.68, depthWrite: false });
    const cloudGroup = new THREE.Mesh(mergedClouds, cloudMat);
    cloudGroup.userData.dynamic = true;
    cloudGroup.frustumCulled = false;
    scene.add(cloudGroup);

    const SCRATCH = {
      v0: new THREE.Vector3(), v1: new THREE.Vector3(), v2: new THREE.Vector3(),
      v3: new THREE.Vector3(), v4: new THREE.Vector3(), v5: new THREE.Vector3(),
      v6: new THREE.Vector3(), v7: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      m0: new THREE.Matrix4(), q0: new THREE.Quaternion(),
      c0: new THREE.Color(), c1: new THREE.Color(), c2: new THREE.Color(), c3: new THREE.Color()
    };

    let avgFrameMs = 16.6, qualityTimer = 0;
    function updateAdaptiveQuality(dt) {
      avgFrameMs = avgFrameMs * 0.90 + (dt * 1000) * 0.10;
      qualityTimer += dt;
      if (qualityTimer > 1.2) {
        qualityTimer = 0;
        let nextDpr = currentDpr;
        if (avgFrameMs > 18.5 && currentDpr > MIN_DPR) nextDpr = clamp(currentDpr - 0.12, MIN_DPR, maxDpr);
        else if (avgFrameMs < 13.2 && currentDpr < maxDpr) nextDpr = clamp(currentDpr + 0.08, MIN_DPR, maxDpr);
        if (Math.abs(nextDpr - currentDpr) > 0.035) {
          currentDpr = nextDpr;
          renderer.setPixelRatio(currentDpr);
          return true;
        }
      }
      return false;
    }

    function warmUpShaders() {
      if (typeof renderer.compile === 'function') {
        renderer.compile(scene, camera);
      }
      requestShadowUpdate();
    }

    function onResize() {
      const w = Math.max(container.clientWidth, 1), h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);

    return {
      scene, camera, renderer, container,
      hemiLight, keyLight, rimLight, cloudGroup,
      SCRATCH,
      updateSkyDomeColors, buildSkyCubeTexture, bindEnvReflection, setEnvCube,
      updateShadowFocus, requestShadowUpdate, updateAdaptiveQuality, warmUpShaders, onResize,
      getPixelRatio: function () { return currentDpr; }
    };
  }

  MRC.Engine = { createEngine };
})(window.MRC);
