import base64
import json
import os
import re
import subprocess
import tempfile
import zipfile

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_ZIP = os.path.join(PKG, "dist", "mini_racing_engine.zip")
OUT_HTML = os.path.join(PKG, "export", "rc_drift_diorama.html")

module_order = [
    "js/core/math.js",
    "js/core/config.js",
    "js/core/registry.js",
    "js/core/budget.js",
    "js/core/batcher.js",
    "js/core/primitives.js",
    "js/core/engine.js",
    "js/core/postfx.js",
    "js/systems/lighting.js",
    "js/materials/materials.js",
    "js/materials/weathering.js",
    "js/world/track.js",
    "js/world/infrastructure.js",
    "js/world/districts.js",
    "js/world/environment.js",
    "js/entities/wheelRig.js",
    "js/entities/vehicles.js",
    "js/world/setpieces.js",
    "js/world/streetFurniture.js",
    "js/entities/assetLoader.js",
    "js/entities/fx.js",
    "js/systems/audio.js",
    "js/systems/camera.js",
    "js/systems/physics.js",
    "js/ui/minimap.js",
    "js/ui/hud.js",
    "js/main.js",
]

# 1. Syntax-check every individual JS module
for rel in module_order:
    p = os.path.join(PKG, rel)
    res = subprocess.run(["node", "--check", p], capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Syntax error in {rel}:\n{res.stderr}")
print(f"Syntax check PASSED on all {len(module_order)} modular JS files.")

# 2. Package modular engine ZIP
os.makedirs(os.path.dirname(OUT_ZIP), exist_ok=True)
zip_count = 0
with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, dirs, files in os.walk(PKG):
        dirs[:] = sorted(d for d in dirs if d not in ("dist", "export", ".git", ".venv"))
        for fn in sorted(files):
            if fn == "rc_drift_diorama.html" or fn.endswith(".mp4"): continue
            full = os.path.join(root, fn)
            arc = "mini_racing_engine/" + os.path.relpath(full, PKG)
            zf.write(full, arc)
            zip_count += 1

# 3. Compile single-file self-contained Canvas HTML with all 19 GLBs embedded as base64 Data URIs
glb_key_map = {
    "truck":       "kei_food_truck.glb",
    "yellow":      "jdm_yellow_sedan.glb",
    "hatch":         "rally_blue_hatch.glb",
    "pickup":      "crimson_pickup.glb",
    "coupe":       "panda_coupe.glb",
    "pojangmacha": "pojangmacha_cart.glb",
    "tiller":      "power_tiller.glb",
    "pine":        "blender_pine.glb",
    "broadleaf":   "blender_broadleaf.glb",
    "rock":        "blender_rock.glb",
    "horse":       "blender_horse.glb",
    "cow":         "blender_cow.glb",
    "sheep":       "blender_sheep.glb",
    "train":       "blender_train.glb",
    "helicopter":  "blender_helicopter.glb",
    "combine":     "blender_combine.glb",
    "tractor":     "blender_tractor.glb",
    "eventTruck":  "blender_event_truck.glb",
    "caravan":     "blender_caravan.glb",
}
b64_glbs = {}
for k, fn in glb_key_map.items():
    raw = open(os.path.join(PKG, "assets/models", fn), "rb").read()
    b64_glbs[k] = "data:application/octet-stream;base64," + base64.b64encode(raw).decode("ascii")

js_chunks = []
for rel_js in module_order:
    code = open(os.path.join(PKG, rel_js), encoding="utf-8").read()
    if rel_js == "js/core/config.js":
        code, n_sub = re.subn(
            r"const MODEL_PATHS = \{[\s\S]*?\};",
            "const MODEL_PATHS = " + json.dumps(b64_glbs) + ";",
            code,
            count=1,
        )
        assert n_sub == 1, "Failed to inline MODEL_PATHS!"
    js_chunks.append(f"// --- MODULE: {rel_js} ---\n" + code)

combined_js = "\n\n".join(js_chunks)
tmp_bundle = os.path.join(tempfile.gettempdir(), "mini_racing_7car_bundle.js")
open(tmp_bundle, "w", encoding="utf-8").write(combined_js)
r_b = subprocess.run(["node", "--check", tmp_bundle], capture_output=True, text=True)
if r_b.returncode != 0:
    raise RuntimeError(f"Bundle JS syntax error:\n{r_b.stderr}")

css_tokens = open(os.path.join(PKG, "css/tokens.css"), encoding="utf-8").read()
css_hud = open(os.path.join(PKG, "css/hud.css"), encoding="utf-8").read()

canvas_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mini Racing — 3D Drift Diorama</title>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+KR:wght@400;500;600;700&display=swap');
{css_tokens}
{css_hud}
  </style>
</head>
<body>
  <header class="top-panel-bar" id="top-panel-bar">
    <div class="top-left-strip">
      <div class="title-main">MINI RACING</div>
      <div class="telemetry-row">
        <div class="drift-badge">
          <span class="drift-dot" id="drift-dot"></span>
          <span id="drift-readout">GRIP · 94 km/h</span>
        </div>
        <div class="sector-pill" id="sector-pill">S1 VILLAGE</div>
      </div>
    </div>

    <div class="control-dock" id="control-dock" role="toolbar" aria-label="Stage Controls">
      <div class="dock-group" id="view-group">
        <button class="dock-btn active" data-view="follow" type="button">FOLLOW</button>
        <button class="dock-btn" data-view="bumper" type="button">ACTION</button>
        <button class="dock-btn" data-view="heli" type="button">HELI</button>
        <button class="dock-btn" data-view="drone" type="button">DRONE</button>
        <button class="dock-btn" data-view="free" type="button">FREE</button>
      </div>
      <div class="dock-divider"></div>
      <div class="dock-group">
        <button class="dock-btn" id="btn-play" type="button">PAUSE</button>
        <button class="dock-btn" id="btn-focus" type="button">CAM: PACK</button>
        <button class="dock-btn" id="btn-speed" type="button">1.0x</button>
        <button class="dock-btn" id="btn-mood" type="button">DAYLIGHT</button>
        <button class="dock-btn" id="btn-fx" type="button">FX: FAST</button>
        <button class="dock-btn" id="btn-audio" type="button">SFX OFF</button>
      </div>
    </div>

    <button class="hud-toggle" id="btn-hud" type="button">UI</button>
  </header>

  <button class="hud-restore-float" id="btn-hud-restore" type="button">UI</button>

  <div id="canvas-container"></div>

  <div class="title-card" id="title-card">
    <div class="race-board" id="race-board"></div>
  </div>

  <div class="minimap-wrap" id="minimap-wrap">
    <div class="minimap-label"><span>MAP</span><span>CLICK JUMP</span></div>
    <canvas id="minimap" width="156" height="156"></canvas>
  </div>

  <div class="hint-pill" id="hint-pill">DRAG: ORBIT &middot; RIGHT-CLICK / WASD: MOVE &middot; MAP: JUMP</div>

  <script>
{combined_js}
  </script>
</body>
</html>
"""
os.makedirs(os.path.dirname(OUT_HTML), exist_ok=True)
open(OUT_HTML, "w", encoding="utf-8").write(canvas_html)
print(f"ZIP ({zip_count} files): {os.path.getsize(OUT_ZIP)/1024:.1f} KB | CANVAS HTML (19 GLBs): {os.path.getsize(OUT_HTML)/1024:.1f} KB")
