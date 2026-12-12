# Mini Racing — 3D architecture and performance targets

The demo loads 30 JavaScript modules and the local Three.js r128 renderer and GLTFLoader. Run `python scripts/compile_bundle.py` to build `dist/mini_racing_engine.zip` and `export/rc_drift_diorama.html`.

The frame-time target is **16.7 ms at 60 fps**. Check representative camera angles and lineups on real hardware. The headless test measures simulation cost and selected scene configurations. Wide angles and mixes of detailed original vehicles can exceed the 160-draw target.

## Vehicle assets

* Use [the catalog](../js/core/vehicleCatalog.js) as the source of wheel centers, sizes and display names. Keep internal keys stable across the catalog, model registry and exporter.
* For the 49 generated vehicles, edit the category scripts under [scripts/fleet](../scripts/fleet) and run `python scripts/fleet/build.py`. The generator uses Python, NumPy and Node.js. The other 19 files are the seven original vehicle bodies and 12 scenery models.
* Models face +X with +Y up and +Z to the right. Ground contact is at Y = 0. The exporter indexes vertices by position, color and optional normal. It uses `KHR_mesh_quantization`, flat normals for hard edges and explicit normals for rounded bodywork. Equal wheels reuse mesh data. Each wheel node retains its own center and outward orientation.
* The garage displays complete generated scenes. For driving, the loader reparents `Wheel_N` under steering and spin pivots. Rolling speed depends on wheel radius. Keep the joint origin at the mechanical hinge and register any new animated part in `assetLoader.js` and `physics.js`. Movements are controlled by JavaScript.
* The seven original Blender bodies use the existing external wheel rigs in both views. The garage and race share parsed assets. Each preview and vehicle has its own scene transforms.

---

## 1. Bottleneck Analysis

Four WebGL costs affected desktop and integrated GPUs after Stage 10.

### 1.1 Multi-Pass FBO & Full-Resolution SSAO Fill-Rate Amplification
Rendering the scene to an offscreen render target (`sceneRT`) followed by bloom extraction, separable Gaussian blur, 8-tap depth-based SSAO, and ACES tone-mapping composition adds 4 full/half-screen fragment passes per frame (2.5x–3.5x fill-rate overhead).

### 1.2 Solid Material x Spatial Sector x Shadow Flag Draw-Call Explosion
Creating individual solid-color `THREE.MeshStandardMaterial` instances per district multiplies across spatial grid sectors (`4x4`), `MAIN / MICRO` tiers, and `castShadow (0/1)` permutations, inflating static chunk counts from 228 to **435+**.

### 1.3 Three.js `r128` `InstancedMesh` `frustumCulled = false` Trap
Three.js `r128` does not automatically compute world-space bounding spheres for `InstancedMesh`. Setting `frustumCulled = false` to avoid premature clipping forces thousands of off-camera trees, rocks, and streetlights to be submitted every frame in both camera and shadow passes.

### 1.4 Unnecessary Daytime Light Submission & Translucent Overdraw
Moving inactive daytime streetlights to `-9999` instead of setting `visible = false`, or layering large `AdditiveBlending` god-ray quads across the viewport, creates severe ROP alpha overdraw.

---

## 2. Rendering techniques

### 2.1 Untextured PBR Vertex-Color 3-Master Consolidation (`js/core/batcher.js` v2)
All opaque untextured `MeshStandardMaterial` instances without emissive maps automatically have their `material.color` baked into vertex `color` attributes (`Float32Array`) during `MRC.Batcher.batchStaticWorld()`, merging into **3 master materials**:

1. **`MRC_MASTER_MATTE`** (`vertexColors: true, roughness: 0.88, metalness: 0.04`): concrete, curbs, timber, soil, walls
2. **`MRC_MASTER_SEMIGLOSS`** (`vertexColors: true, roughness: 0.42, metalness: 0.14`): painted panels, barriers, sign frames, vehicle props
3. **`MRC_MASTER_METALLIC`** (`vertexColors: true, roughness: 0.34, metalness: 0.74`): steel trusses, galvanized pipes, guardrails, louvers

Adding hundreds of new solid-color buildings or props adds **0 extra static draw calls** per sector.

### 2.2 Zero-Copy `r128` `InstancedMesh` World Bounding-Sphere Culling
`MRC.Batcher.computeInstancedBoundingSphere(instMesh)` wraps the geometry in a lightweight `THREE.BufferGeometry` header sharing original `attributes` and `index` references (zero VBO copies), computes the aggregate world `THREE.Sphere` across all instance matrices, and enables `frustumCulled = true`.

Static trees and rocks also keep a copy of the original transforms. Each frame, `updateScenery(camera)` writes the visible subset to the instance buffer with a margin for shadows. When the detailed meshes arrive, the loader restores the full set before recomputing bounds.

### 2.3 Split Tunnel / Exterior `PointGlowManager` (`js/systems/lighting.js` v2)
Dynamic `THREE.PointLight` instances are strictly **0** across the entire engine. Localized lighting is separated into always-on tunnel buffers (`TunnelGlow*`) and night/sunset exterior buffers (`PointGlow*`). During `DAYLIGHT`, `extPoolInst.visible = false` and `extConeInst.visible = false` reduce exterior glow draw calls to **0**.

### 2.4 2-Frame Interleaved Texel-Snapped Shadow Updates (`js/core/engine.js`)
With `renderer.shadowMap.autoUpdate = false`, shadow maps rebuild once every 2 frames (`shadowParity === 0`), cutting shadow-pass submission cost by **50%**. The shadow frustum snaps to world texel steps to prevent shimmering, and `requestShadowUpdate()` triggers an immediate 0-frame rebuild on weather switches or camera/minimap jumps (`> 3.0m`).

### 2.5 Default `FX: FAST` Direct Rendering + Lazy `FX: ULTRA` & 56fps Auto-Governor (`js/core/postfx.js` v2)
* **`FX: FAST` (Default)**: Direct rendering to the hardware `ACESFilmicToneMapping` backbuffer with **0 offscreen FBO passes**.
* **`FX: ULTRA` (On-Demand)**: Lazily allocates FBOs on first toggle, enabling **quarter-resolution (`0.28x`) 5-tap separable Gaussian bloom** and volumetric light shafts without full-screen SSAO.
* **56fps (`18.2ms`) Auto-Governor**: If average frame time exceeds `18.2ms` for `1.2s` in `FX: ULTRA`, the engine automatically steps back to `FX: FAST` and syncs the HUD button state.

---

## 3. Performance budgets

Use `MRC.Budget.auditScene()` to inspect scene estimates. The automated test checks selected scenes and the exporter enforces the per-vehicle limits.

| Metric | Target | Implementation |
| :--- | :--- | :--- |
| Effective Draw Calls (`estimatedDrawCalls`) | `<= 160` calls | `MRC.Batcher` v2 3-master vertex-color merge + `3x3` sectors |
| Active Triangles (`totalTriangles`) | `<= 220,000` tris | GLB `join_by_material` & instanced props |
| Dynamic Point / Spot Lights (`pointLights`) | `=== 0` | Auto-stripped by `MRC.Budget.registerFeature` |
| Unculled Static Instances (`unculledInstanced`) | `=== 0` | `computeInstancedBoundingSphere` wrapping |
| Shadow Caster Min Radius (`SHADOW_MIN_RADIUS`) | `>= 0.75m` (chunks `>= 0.85m`) | Small props auto-demoted to `castShadow = false` |
| Micro-Prop Distance Culling | `15 Hz`, hidden `> 112m` | `userData.microProp = true` sector clustering |
| Procedural 2D Canvas Bitmaps | Shrunk to `1x1 px` on upload | `releaseCanvasOnUpload` / `tex.onUpdate` hook |
| Generated vehicle GLB | `<= 13` primitive draws, `<= 8,500` stored vertices | `scripts/fleet/glb.py` counts each stored mesh once for vertices and every visible instance for draws |
| Roadway Clearance | `>= ROAD_W * 0.5 + 0.65m` | `assertZoneClearance` & `isSpotClear` |

---

## 4. Coding Conventions (Stage 11+)

### 4.1 Wrap New World Builders with `MRC.Budget.registerFeature`

```javascript
MRC.Budget.registerFeature({
  id: 'stage11_harbor_pier',
  stage: 11,
  isMicro: false,
  shadowMinRadius: 0.75,
  buildFn: function (group) {
    const P = MRC.Primitives;
    const R = MRC.Registry;
    // Route untextured materials through R.getStdMat so Batcher v2 auto-bakes vertex colors
    const deckMat = R.getStdMat(0x7A6852, 0.86, 0.04, false);
    const craneMat = R.getStdMat(0xD9821E, 0.42, 0.68, false);
    group.add(
      P.box(14.0, 1.2, 6.0, deckMat, [0, 0.6, 0]),
      P.box(1.2, 7.5, 1.2, craneMat, [4.5, 4.3, 0])
    );
  }
}, engine.scene);
```

### 4.2 Micro-Props & Local Lighting Rules
* Tag prop groups smaller than `0.72m` radius with `group.userData.microProp = true`.
* Use `lighting.registerPointGlow({ x, y, z, groundY, colorHex, radius, coneHeight, alwaysOn: false })` instead of `THREE.PointLight` (`alwaysOn: true` is reserved for tunnel interiors).
* Route every procedural `CanvasTexture` through `MRC.Math.toTexture(...)` or `MRC.Math.releaseCanvasOnUpload(tex)` so bitmaps shrink to `1x1` immediately after GPU upload.

### 4.3 Mandatory 60fps Contract

```text
[MANDATORY 60FPS CONTRACT]
1. Three.js r128 strict IIFE under `window.MRC`; ZERO `THREE.PointLight` / `SpotLight` (use `lighting.registerPointGlow`).
2. Route all untextured materials through `MRC.Registry.getStdMat(...)` and primitives through `MRC.Primitives` so `MRC.Batcher` v2 auto-bakes them into the 3 Vertex-Color Master Materials with 0 extra draw calls.
3. Wrap every new world builder in `MRC.Budget.registerFeature({ id, stage, buildFn }, engine.scene)` and tag props `< 0.72m` with `userData.microProp = true`.
4. Every `InstancedMesh` MUST call `MRC.Batcher.computeInstancedBoundingSphere(inst)` (never leave `frustumCulled = false` on static instances), and every 2D canvas texture MUST shrink to `1x1` on `tex.onUpdate`.
5. Respect `nearestRoadInfo(x, z).dist >= ROAD_W * 0.5 + 0.65m` and `addGroundedPlinth` (`0.85m` below `minCornerY`).
```

---

## 5. Automated Headless Performance Verification

Run the headless verification gate from the repository root.

```bash
node scripts/verify_performance_budget.js
```

The headless simulation checks the two fallback lineups for draw calls, triangles, lights, culling and CPU frame time. It also exercises the shadow schedule and the switch from Ultra to Fast mode. The next phase parses all 56 real vehicle GLBs, loads each in both the garage and a racing grid, and checks wheel positions, steering pivots, outward rim orientation, animated joints, ground contact and one read per URL.

For a visual check, open the modular page over HTTP and the standalone HTML offline. Inspect a tracked vehicle, a three-wheeler, a truck and a racer from both sides. Start the race, return to the garage and switch the entire lineup.
