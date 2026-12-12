<div align="center">

# Mini Racing

<img src="assets/brc.png" alt="Mini Racing" width="100%" />

<p><sub>Choose five of 56 miniature vehicles and follow their autonomous race through six countryside sectors.</sub></p>

<p>
  <img src="https://img.shields.io/badge/type-3D_WebGL_Demo-1f2937?style=flat-square" alt="Type" />
  <img src="https://img.shields.io/badge/three.js-r128-111827?style=flat-square" alt="Three.js r128" />
  <img src="https://img.shields.io/badge/models-68_GLB-374151?style=flat-square" alt="68 GLB assets" />
  <img src="https://img.shields.io/badge/roster-56_Special_Vehicles-2563eb?style=flat-square" alt="56 Special Vehicles" />
  <img src="https://img.shields.io/badge/target-60fps_(%E2%89%A4160_DC)-15803d?style=flat-square" alt="60fps Target" />
</p>

<p>
  <sub>
    <a href="#overview">Overview</a> &middot;
    <a href="#screenshots">Screenshots</a> &middot;
    <a href="#highlights">Highlights</a> &middot;
    <a href="#56-vehicle-special-roster">56-Vehicle Roster</a> &middot;
    <a href="#stage-sectors">Stage Sectors</a> &middot;
    <a href="#quick-start">Quick Start</a> &middot;
    <a href="#viewer-controls">Viewer Controls</a> &middot;
    <a href="#project-structure">Structure</a>
  </sub>
</p>

</div>

---

## Overview

**Mini Racing** is a 3D WebGL demo built with Three.js r128. Search the English garage catalog, rotate a vehicle on the turntable, and select five vehicles for the starting grid. The AI handles driving. Use the broadcast cameras or jump along the circuit on the minimap. Open **Garage** during the race to change the lineup.

Every vehicle has its own GLB. The garage and the track load the same files and share a cache. The [standalone build](export/rc_drift_diorama.html) includes the renderer, all 56 vehicles and 12 scenery models for offline use.

---

## Screenshots

| | |
| :---: | :---: |
| <img src="assets/screenshots/01_village_overview.jpg" alt="Village Overview" width="100%" /><br /><sub>Village &amp; Farmland Overview</sub> | <img src="assets/screenshots/02_summit_tunnel.jpg" alt="Summit Tunnel" width="100%" /><br /><sub>Summit Tunnel &amp; Sakura Approach</sub> |
| <img src="assets/screenshots/03_pack_cornering.jpg" alt="Pack Cornering" width="100%" /><br /><sub>Gravel-to-Tarmac Pack Transition</sub> | <img src="assets/screenshots/04_tarmac_battle.jpg" alt="Tarmac Battle" width="100%" /><br /><sub>Tarmac Pack Cornering</sub> |
| <img src="assets/screenshots/05_gravel_drift.jpg" alt="Gravel Drift" width="100%" /><br /><sub>Gravel Sector Drift &amp; Diesel Stack</sub> | <img src="assets/screenshots/06_hairpin_transition.jpg" alt="Hairpin Transition" width="100%" /><br /><sub>Mountain Hairpin &amp; Retaining Walls</sub> |
| <img src="assets/screenshots/07_countryside_stage.jpg" alt="Countryside Stage" width="100%" /><br /><sub>Countryside Intersection &amp; Pasture</sub> | <img src="assets/screenshots/08_street_chase.jpg" alt="Street Chase" width="100%" /><br /><sub>Overhead Signal &amp; Street Chase</sub> |

---

## Highlights

| Area | Details |
| :--- | :--- |
| **Garage** | Search by name, filter six categories, spin the preview, or randomize a five-vehicle lineup. |
| **Moving parts** | Watch the excavator boom, mixer drum, combine reel, sweeper brushes, radar dish and other mechanisms move during a race. |
| **Rendering** | The engine batches static geometry, culls distant props and updates directional shadows on alternate frames. Frame rate depends on hardware, camera and lineup. |
| **Effects** | Use `FX: FAST` for direct rendering or `FX: ULTRA` for bloom. The engine can switch back to the faster preset under load. |
| **Weather and sound** | Cycle through daylight, sunset, rain at night and mist. Enable synthesized engine sounds for inline, sport and diesel vehicles. |

---

## 56-Vehicle Special Roster

The [vehicle catalog](js/core/vehicleCatalog.js) defines the English names, descriptions, wheel positions and driving parameters. The [model registry](js/core/config.js) resolves each catalog entry to a unique file in [assets/models](assets/models).

| Category | Total | New GLBs | Examples |
| --- | ---: | ---: | --- |
| Street Food | 10 | 8 | Takoyaki Van, Fish-Shaped Cakes, Coffee Tuk-Tuk |
| Heavy | 10 | 10 | Excavator, Cement Mixer, Road Roller |
| Farm | 9 | 8 | Combine, Milk Tanker, Logging Truck |
| Civic | 10 | 10 | Street Sweeper, Ladder Truck, Crash Tender |
| Rare | 10 | 10 | Lunar Rover, Duck Boat, Polar Snowcat |
| Rally | 7 | 3 | Monster Truck, Dakar Truck, Formula Racer |
| **Total** | **56** | **49** | |

### The 49 new models

[![All 49 new models rendered from the GLB files](assets/screenshots/fleet.jpg)](assets/screenshots/fleet.jpg)

Each new GLB opens as a complete vehicle with wheels, vertex-painted details and separate pivots for moving parts. The engine drives those pivots during playback. The files use the glTF 2.0 `KHR_mesh_quantization` extension. Use a compatible viewer, such as Blender 4.3 or the included Three.js loader.

### Original seven models

The original Blender exports keep their existing file names and external wheel rigs. The garage and track both assemble the wheels at runtime.

| # | Vehicle | GLB Asset | Audio | Visual Details |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **FOOD TRUCK** | `kei_food_truck.glb` | `inline` | Kei-class food truck with balanced drift dynamics |
| 2 | **YELLOW GT** | `jdm_yellow_sedan.glb` | `sport` | Cambered bronze alloys, aggressive cornering, exhaust backfire |
| 3 | **BLUE HATCH** | `rally_blue_hatch.glb` | `sport` | High-acceleration rally hatchback, gold rims, exhaust backfire |
| 4 | **CRIMSON PICKUP** | `crimson_pickup.glb` | `inline` | Wide-stance crimson pickup with large-diameter wheels |
| 5 | **AE86 COUPE** | `panda_coupe.glb` | `sport` | Classic panda-tone coupe tuned for deep drift angles |
| 6 | **STREET STALL** | `pojangmacha_cart.glb` | `inline` | Korean street-food cart with swinging `Lanterns` physics and cooking steam |
| 7 | **POWER TILLER** | `power_tiller.glb` | `diesel` | Agricultural tiller with spinning `Flywheel`, articulated `TrailerPivot` hitch, and diesel exhaust stack |

---

## Stage Sectors

The closed-loop circuit spans 22 3D spline waypoints across six countryside zones.

| Sector | Spline (`u`) | Surface | Theme |
| :--- | :---: | :---: | :--- |
| **S1 VILLAGE** | `0.00 – 0.14` | Tarmac | Countryside village, street props, and festival plaza |
| **S2 FARMLAND** | `0.14 – 0.36` | Tarmac | Farmland fields with tractors, combine harvesters, and livestock |
| **S3 BRIDGE** | `0.36 – 0.50` | Tarmac | River crossing and bridge span |
| **S4 GRAVEL** | `0.50 – 0.70` | Gravel | Loose-surface rally stretch with dense dust plumes |
| **S5 SUMMIT** | `0.70 – 0.86` | Tarmac | Elevated mountain hairpins and scenic overlook |
| **S6 SAKURA** | `0.86 – 1.00` | Tarmac | Cherry-blossom avenue looping back into the village |

---

## Quick Start

### Run locally

Serve the repository root over HTTP so the browser can load individual models as needed.

```bash
python -m http.server 8080
```

Open [the local demo](http://localhost:8080/index.html). The page uses a local renderer and system fonts. Opening `index.html` directly may cause the browser to block model requests.

### Run offline

Download [rc_drift_diorama.html](export/rc_drift_diorama.html) and open it directly in a browser with WebGL and `DecompressionStream('gzip')` support. All 30 application modules, both vendor scripts, styles and 68 individually compressed models are embedded. The browser decompresses models on demand.

---

## Viewer Controls

This is a view-only autonomous 3D demo. Controls let you customize the 5-car roster, camera viewpoints, and visual presets.

* **Garage Lobby** — Filter/search the 56-vehicle catalog, inspect models in 3D, fill 5 lineup slots (or click Randomize), and press **Start Race**
* **Left-Click Drag** — Orbit camera around the current target
* **Right-Click Drag / `WASD`** — Move freely in `FREE` camera mode
* **Click Minimap** — Jump camera immediately to any section of the circuit

| Control | Function |
| :--- | :--- |
| `GARAGE` | Reopen the 5-car selection lobby at any time to swap the active racing grid |
| `FOLLOW` / `ACTION` / `HELI` / `DRONE` / `FREE` | Switch between 5 broadcast and free-roam camera modes |
| `PAUSE` | Pause or resume the live diorama |
| `CAM: PACK` | Toggle between pack framing and single-vehicle focus |
| `1.0x` | Cycle playback speed |
| `DAYLIGHT` | Cycle atmosphere moods (`DAYLIGHT` / `SUNSET` / `RAIN NIGHT` / `MIST`) |
| `FX: FAST` | Switch rendering preset (`FX: FAST` 0-FBO / `FX: ULTRA` bloom) |
| `SFX OFF` | Toggle procedural ambient engine audio |
| `UI` | Hide or restore all HUD overlays |

---

## Project Structure

```text
mini-racing/
├── index.html                          # Modular demo entry point (30 JS modules, serve via HTTP)
├── export/
│   └── rc_drift_diorama.html           # Standalone single-file bundle (renderer, 30 modules and 68 GLBs)
├── assets/
│   ├── brc.png                         # Hero banner image
│   ├── screenshots/                    # In-demo screenshots
│   └── models/                         # 56 vehicles and 12 scenery GLBs
├── css/
│   ├── tokens.css                      # Design tokens
│   ├── hud.css                         # Top viewer bar, telemetry strip, and minimap styles
│   └── lobby.css                       # Five-vehicle garage & 3D inspector styles
├── js/
│   ├── core/                           # math, vehicleCatalog, config, registry, budget, batcher, primitives, engine, postfx
│   ├── materials/                      # materials, weathering
│   ├── world/                          # track, infrastructure, districts, environment, setpieces, streetFurniture
│   ├── entities/                       # wheelRig, specialVehicleBuilder, vehicles, assetLoader, fx
│   ├── systems/                        # lighting, audio, camera, physics
│   ├── ui/                             # minimap, hud, lobby
│   └── main.js                         # Demo bootstrap, lobby/race lifecycle, and render loop
├── vendor/                             # Three.js r128, GLTFLoader and the MIT license
├── scripts/
│   ├── fleet/                          # Vehicle modeling scripts and indexed GLB exporter
│   ├── compile_bundle.py               # 30-module syntax validator, ZIP packager, and standalone HTML builder
│   ├── verify_performance_budget.js    # Model loading, fleet swaps and simulated frame budgets
│   └── record_heli_cdp_webgl.js        # CDP-based heli-cam WebGL recorder
└── docs/
    └── ADVANCEMENT_GUIDE.md            # Technical architecture and 60fps guardrail guide
```

---

## Build & Performance Verification

All runtime assets are checked in. Rebuilding the 49 new vehicles requires Python 3, NumPy and Node.js. Run from the repository root. The generator leaves the seven original vehicles and 12 scenery assets untouched.

```bash
python -m pip install numpy
python scripts/fleet/build.py
```

To rebuild a subset, pass vehicle keys or category IDs, for example `python scripts/fleet/build.py excavator street_food`. Each new model is checked against the mesh and stored vertex limits during export.

```bash
node scripts/verify_performance_budget.js
python scripts/compile_bundle.py
```

The test parses all 56 vehicle GLBs with the local Three.js loader and checks wheel placement, moving joints, preview isolation, caching and fleet swaps. It also measures the simulation with fallback assets. GPU performance needs a separate browser run. The bundle script checks JavaScript syntax and rebuilds the offline HTML and modular ZIP.

See the [architecture and validation guide](docs/ADVANCEMENT_GUIDE.md) for asset conventions and rendering targets.
