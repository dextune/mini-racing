const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const WebSocket = require('/usr/share/nodejs/ws');

const ROOT = '/working_dir/c_3956d4eff68d036e/artifacts/file_generation/ttl=63d/intermediate/mini_racing_engine';
const OUT_MP4 = process.argv[2] || '/working_dir/c_3956d4eff68d036e/artifacts/file_generation/ttl=63d/output/rally_heli_view_720p_60fps_30s.mp4';
const FPS = parseInt(process.argv[3] || '60', 10);
const DURATION = parseFloat(process.argv[4] || '30.0');
const PROBE_ONLY = process.argv.includes('--probe');

const INIT_HOOK_JS = `
(() => {
  window.__glbTotal = 0;
  window.__glbLoaded = 0;
  window.__lockstepActive = false;
  window.__mrcAnimateCb = null;
  window.__forcedDt = 0;
  window.__forcedSpeedMul = 1.45;
  window.__recMode = false;
  window.__recTime = 0.0;

  function smootherstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  function mix(a, b, t) { return a + (b - a) * t; }

  function getHeliZoomPose(t) {
    if (t < 8.5) {
      return { dist: 27.5, phi: 0.90, fov: 34.0 };
    } else if (t < 13.0) {
      const s = smootherstep(8.5, 13.0, t);
      return { dist: mix(27.5, 10.2, s), phi: mix(0.90, 1.08, s), fov: mix(34.0, 22.5, s) };
    } else if (t < 16.5) {
      return { dist: 10.2, phi: 1.08, fov: 22.5 };
    } else if (t < 21.0) {
      const s = smootherstep(16.5, 21.0, t);
      return { dist: mix(10.2, 43.5, s), phi: mix(1.08, 0.78, s), fov: mix(22.5, 38.5, s) };
    } else if (t < 25.5) {
      const s = smootherstep(21.0, 25.5, t);
      return { dist: mix(43.5, 27.5, s), phi: mix(0.78, 0.90, s), fov: mix(38.5, 34.0, s) };
    }
    return { dist: 27.5, phi: 0.90, fov: 34.0 };
  }

  const origRAF = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function(cb) {
    window.__mrcAnimateCb = cb;
    if (window.__lockstepActive) return 1;
    return origRAF(cb);
  };

  let _THREE = undefined;
  Object.defineProperty(window, 'THREE', {
    configurable: true, enumerable: true,
    get() { return _THREE; },
    set(val) {
      _THREE = val;
      if (!val) return;
      const OrigRenderer = val.WebGLRenderer;
      if (OrigRenderer && !OrigRenderer.__hooked) {
        function WrappedWebGLRenderer(params) {
          const p = Object.assign({}, params || {}, { preserveDrawingBuffer: true });
          return new OrigRenderer(p);
        }
        WrappedWebGLRenderer.prototype = OrigRenderer.prototype;
        Object.setPrototypeOf(WrappedWebGLRenderer, OrigRenderer);
        WrappedWebGLRenderer.__hooked = true;
        val.WebGLRenderer = WrappedWebGLRenderer;
      }
      if (val.Clock && val.Clock.prototype) {
        const origGetDelta = val.Clock.prototype.getDelta;
        val.Clock.prototype.getDelta = function() {
          if (window.__forcedDt > 0) return window.__forcedDt;
          return origGetDelta.call(this);
        };
      }
      let _GLTFLoader = val.GLTFLoader;
      Object.defineProperty(val, 'GLTFLoader', {
        configurable: true, enumerable: true,
        get() { return _GLTFLoader; },
        set(LoaderCls) {
          if (LoaderCls && LoaderCls.prototype && !LoaderCls.__hooked) {
            const origLoad = LoaderCls.prototype.load;
            LoaderCls.prototype.load = function(url, onLoad, onProgress, onError) {
              window.__glbTotal++;
              return origLoad.call(this, url,
                function(gltf) { try { if (onLoad) onLoad(gltf); } finally { window.__glbLoaded++; } },
                onProgress,
                function(err) { window.__glbLoaded++; if (onError) onError(err); }
              );
            };
            LoaderCls.__hooked = true;
          }
          _GLTFLoader = LoaderCls;
        }
      });
    }
  });

  const hatchObj = {};
  let _Camera = undefined;
  Object.defineProperty(hatchObj, 'Camera', {
    configurable: true, enumerable: true,
    get() { return _Camera; },
    set(camMod) {
      if (camMod && camMod.createCameraSystem && !camMod.__hooked) {
        const origCreate = camMod.createCameraSystem;
        camMod.createCameraSystem = function(engine, track, fleet) {
          const sys = origCreate(engine, track, fleet);
          window.__mrcEngine = engine;
          window.__mrcCamSys = sys;
          const origUpdate = sys.update;
          sys.update = function(dt, states, ranked) {
            if (window.__recMode) {
              const pose = getHeliZoomPose(window.__recTime);
              sys.camState.tDist = pose.dist;
              sys.camState.tPhi = pose.phi;
              sys.camState.dist += (pose.dist - sys.camState.dist) * Math.min(1, dt * 6.5);
              sys.camState.phi += (pose.phi - sys.camState.phi) * Math.min(1, dt * 6.5);
              const res = origUpdate(dt, states, ranked);
              engine.camera.fov = pose.fov;
              engine.camera.updateProjectionMatrix();
              return res;
            }
            return origUpdate(dt, states, ranked);
          };
          return sys;
        };
        camMod.__hooked = true;
      }
      _Camera = camMod;
    }
  });

  let _HUD = undefined;
  Object.defineProperty(hatchObj, 'HUD', {
    configurable: true, enumerable: true,
    get() { return _HUD; },
    set(hudMod) {
      if (hudMod && hudMod.createHUD && !hudMod.__hooked) {
        const origCreateHUD = hudMod.createHUD;
        hudMod.createHUD = function() {
          const hud = origCreateHUD.apply(this, arguments);
          const origSpeed = hud.speedMul;
          hud.speedMul = function() { return window.__forcedSpeedMul > 0 ? window.__forcedSpeedMul : origSpeed(); };
          return hud;
        };
        hudMod.__hooked = true;
      }
      _HUD = hudMod;
    }
  });

  window.MRC = hatchObj;

  window.__prepareHeliRecording = function(fps, warmupFrames) {
    const dt = 1.0 / fps;
    window.__lockstepActive = true;
    window.__forcedDt = dt;
    window.__recMode = true;
    window.__recTime = 0.0;

    for (const id of ['top-panel-bar', 'btn-hud-restore', 'title-card', 'minimap-wrap', 'hint-pill']) {
      const el = document.getElementById(id);
      if (el) el.style.setProperty('display', 'none', 'important');
    }
    const cc = document.getElementById('canvas-container');
    if (cc) {
      cc.style.width = '1280px';
      cc.style.height = '720px';
    }

    if (window.__mrcCamSys) {
      window.__mrcCamSys.setView('heli');
      const cs = window.__mrcCamSys.camState;
      cs.dist = 27.5; cs.tDist = 27.5;
      cs.phi = 0.90;  cs.tPhi = 0.90;
    }
    if (window.__mrcEngine) {
      window.__mrcEngine.renderer.setPixelRatio(1.0);
      window.__mrcEngine.renderer.setSize(1280, 720);
      window.__mrcEngine.camera.aspect = 1280 / 720;
      window.__mrcEngine.camera.updateProjectionMatrix();
      window.__mrcEngine.requestShadowUpdate();
    }
    for (let i = 0; i < warmupFrames; i++) {
      window.__recTime = 0.0;
      if (window.__mrcAnimateCb) window.__mrcAnimateCb(performance.now());
    }
    window.__glCanvas = document.querySelector('#canvas-container canvas');
    return {
      glbTotal: window.__glbTotal,
      glbLoaded: window.__glbLoaded,
      w: window.__glCanvas ? window.__glCanvas.width : 0,
      h: window.__glCanvas ? window.__glCanvas.height : 0
    };
  };

  window.__stepAndCapture = function(frameIdx, fps) {
    window.__forcedDt = 1.0 / fps;
    window.__recTime = frameIdx / fps;
    if (window.__mrcEngine) {
      window.__mrcEngine.renderer.setPixelRatio(1.0);
      if (window.__glCanvas && (window.__glCanvas.width !== 1280 || window.__glCanvas.height !== 720)) {
        window.__mrcEngine.renderer.setSize(1280, 720);
      }
      window.__mrcEngine.requestShadowUpdate();
    }
    if (window.__mrcAnimateCb) window.__mrcAnimateCb(performance.now());
    return window.__glCanvas.toDataURL('image/jpeg', 0.93);
  };
})();
`;

const MIME = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.glb':'application/octet-stream' };
const srv = http.createServer((req, res) => {
  const u = req.url.split('?')[0];
  if (u === '/vendor/three.min.js') { res.writeHead(200, {'Content-Type':'application/javascript'}); return res.end(fs.readFileSync('/tmp/three_r128.min.js')); }
  if (u === '/vendor/rec_hook.js') { res.writeHead(200, {'Content-Type':'application/javascript'}); return res.end(fs.readFileSync('/tmp/rec_hook.js')); }
  if (u === '/vendor/GLTFLoader.js') { res.writeHead(200, {'Content-Type':'application/javascript'}); return res.end(fs.readFileSync('/tmp/GLTFLoader_r128.js')); }
  let fp = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!fs.existsSync(fp)) { res.writeHead(404); return res.end(); }
  if (u === '/index.html' || u === '/') {
    let html = fs.readFileSync(fp, 'utf8')
      .replace(/https:\/\/cdnjs[^"]+three\.min\.js/, '/vendor/three.min.js')
      .replace(/https:\/\/cdn\.jsdelivr[^"]+GLTFLoader\.js/, '/vendor/GLTFLoader.js')
      .replace(/@import url\([^)]+\);/g, '');
    res.writeHead(200, {'Content-Type':'text/html'});
    return res.end(html);
  }
  res.writeHead(200, {'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream'});
  res.end(fs.readFileSync(fp));
});

srv.listen(18924, '127.0.0.1', async () => {
  const chrome = spawn('/usr/bin/google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage',
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
    '--window-size=1280,720', '--remote-debugging-port=19223', 'about:blank'
  ], { stdio: 'ignore' });

  let targets = null;
  for (let i = 0; i < 40; i++) {
    await new Promise(r => setTimeout(r, 150));
    try {
      const txt = await new Promise((res, rej) => {
        http.get('http://127.0.0.1:19223/json/list', r => {
          let d = ''; r.on('data', c => d += c); r.on('end', () => res(d));
        }).on('error', rej);
      });
      targets = JSON.parse(txt).filter(t => t.type === 'page');
      if (targets.length) break;
    } catch (_) {}
  }

  const ws = new WebSocket(targets[0].webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
  await new Promise(r => ws.once('open', r));
  let msgId = 0;
  const pending = new Map();
  ws.on('message', raw => {
    const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  });
  const send = (method, params = {}) => new Promise(res => {
    const id = ++msgId; pending.set(id, res); ws.send(JSON.stringify({ id, method, params }));
  });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  
  await send('Page.navigate', { url: 'http://127.0.0.1:18924/index.html' });

  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 200));
    const r = await send('Runtime.evaluate', { expression: 'window.__glbTotal >= 19 && window.__glbLoaded >= 19 && !!window.__mrcAnimateCb', returnByValue: true });
    if (r.result && r.result.result && r.result.result.value === true) break;
  }

  const prep = await send('Runtime.evaluate', { expression: `window.__prepareHeliRecording(${FPS}, ${FPS * 3})`, returnByValue: true });
  console.log('Prepared:', prep.result.result.value);

  if (PROBE_ONLY) {
    const t0 = Date.now();
    for (let f = 0; f < 10; f++) {
      const r = await send('Runtime.evaluate', { expression: `window.__stepAndCapture(${f}, ${FPS})`, returnByValue: true });
      const b64 = r.result.result.value.split(',')[1];
      if (f === 9) fs.writeFileSync('/tmp/probe_frame.jpg', Buffer.from(b64, 'base64'));
    }
    const dtMs = (Date.now() - t0) / 10;
    console.log(`10 lockstep WebGL frames: ${dtMs.toFixed(1)} ms/frame`);
    ws.close(); chrome.kill(); srv.close();
    return;
  }

  const totalFrames = Math.round(FPS * DURATION);
  const ffmpeg = spawn('/usr/bin/ffmpeg', [
    '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'fast', '-crf', '19',
    '-movflags', '+faststart', OUT_MP4
  ], { stdio: ['pipe', 'ignore', 'ignore'] });

  const tStart = Date.now();
  for (let f = 0; f < totalFrames; f++) {
    const r = await send('Runtime.evaluate', { expression: `window.__stepAndCapture(${f}, ${FPS})`, returnByValue: true });
    const b64 = r.result.result.value.split(',')[1];
    const buf = Buffer.from(b64, 'base64');
    if (!ffmpeg.stdin.write(buf)) {
      await new Promise(res => ffmpeg.stdin.once('drain', res));
    }
    if ((f + 1) % (FPS * 5) === 0 || (f + 1) === totalFrames) {
      const el = (Date.now() - tStart) / 1000;
      console.log(`Frame ${f+1}/${totalFrames} (${((f+1)/FPS).toFixed(1)}s) | elapsed=${el.toFixed(1)}s`);
    }
  }
  ffmpeg.stdin.end();
  await new Promise((res, rej) => ffmpeg.on('close', code => code === 0 ? res() : rej(new Error('ffmpeg ' + code))));
  console.log('Saved MP4:', OUT_MP4, fs.statSync(OUT_MP4).size, 'bytes');
  ws.close(); chrome.kill(); srv.close();
});
