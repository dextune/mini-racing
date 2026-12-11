<div align="center">

# Mini Racing

<img src="assets/brc.png" alt="Mini Racing" width="100%" />

<p><sub>Autonomous real-time 3D WebGL drift diorama demo featuring a 56-vehicle special roster and AAA 5-car selection garage lobby, built with Three.js r128 and Blender 3.4.1.</sub></p>

<p>
  <img src="https://img.shields.io/badge/type-3D_WebGL_Demo-1f2937?style=flat-square" alt="Type" />
  <img src="https://img.shields.io/badge/three.js-r128-111827?style=flat-square" alt="Three.js r128" />
  <img src="https://img.shields.io/badge/blender-3.4.1_(19_GLB)-374151?style=flat-square" alt="Blender 3.4.1" />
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

**Mini Racing** is a real-time interactive 3D WebGL showcase — not a playable driving game.

At launch, you enter the **AAA 5-Car Selection Garage Lobby** to browse a **56-vehicle special roster** (49 procedural special vehicles + 7 Blender GLB hero vehicles), filter by category or keyword, inspect builds on an interactive 3D turntable, and assemble any 5-car racing grid. Once launched, your chosen 5 autonomous AI vehicles continuously drift and battle through a handcrafted 6-sector countryside loop while you observe the action with broadcast-style cameras, dynamic weather moods, optional procedural audio, a click-to-jump minimap, and instant mid-race fleet swapping via the `GARAGE` button. The entire project runs natively in the browser from **30 modular Vanilla JS files** with zero build tools and maintains a strict **60fps** (`<= 160` draw calls) frame budget.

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
| **AAA 5-Car Garage Lobby** | Start screen with live search, category pills, interactive 3D turntable inspector, 5-slot lineup dock, Randomize/Clear actions, and mid-race `GARAGE` fleet swap with zero draw-call leaks. |
| **56-Vehicle Special Roster** | 49 procedural special vehicles (`specialVehicleBuilder.js`) + 7 Blender 3.4.1 GLB hero vehicles, each with bespoke silhouettes, animated attachments, tire smoke, gravel dust, and exhaust FX. |
| **60fps Scale-Proof Rendering** | Static vertex-color merging and `InstancedMesh` consolidation (`<= 160` draw calls) with 0-FBO `FX: FAST` default rendering and 2-frame interleaved directional shadow updates. |
| **Lazy Bloom & Auto-Governor** | Quarter-resolution `FX: ULTRA` bloom activates on demand and automatically steps back to `FX: FAST` below 56fps. |
| **19 Blender 3.4.1 GLB Assets** | Asynchronous hydration of 7 hero vehicles, trees, rocks, livestock, train, helicopter, farm machinery, and festival props. |
| **4 Atmosphere Moods & Audio** | Live switching between `DAYLIGHT`, `SUNSET`, `RAIN NIGHT` (wet tarmac reflections + rain), and `MIST`, paired with procedural Web Audio `inline`, `sport`, and `diesel` engine synthesis. |

---

## 56-Vehicle Special Roster

All 56 vehicles are registered in [`js/core/vehicleCatalog.js`](js/core/vehicleCatalog.js) and run on the same autonomous spline/drift AI with animated wheel rigs, body roll, and custom sub-part animations.

### Category Breakdown

| Category | Count | Featured Vehicles |
| :--- | :---: | :--- |
| **GLB Hero Vehicles** | 7 | **Pojangmacha** (swinging lanterns &amp; cooking steam), **Power Tiller** (spinning flywheel &amp; articulated trailer), **Food Truck**, **Yellow GT**, **Blue Hatch**, **Pickup**, **AE86 Coupe** |
| **Korean Street &amp; Specialty** | — | **Ppeongtwigi Truck** (puffed-rice cannon), **Bungeoppang Cart**, **Tteokbokki / Street Stalls**, and local neighborhood rides |
| **Construction &amp; Heavy Machinery** | — | **Excavator** (articulated boom &amp; bucket), **Cement Mixer** (rotating drum), **Bulldozer**, **Dump Truck**, **Forklift**, **Road Roller**, **Crane** |
| **Emergency &amp; Municipal** | — | **Fire Ladder Truck**, **Ambulance**, **Police Cruiser**, **Zamboni** (ice resurfacer), **Street Sweeper**, **Garbage Truck**, **Snowplow** |
| **Food, Novelty &amp; Sci-Fi** | — | **Hotdog Mobile**, **Lunar Rover**, **Ice Cream Van**, **Double-Decker Bus**, **Taco Truck**, **Amphibious Craft**, and more wacky builds |

> Total: **56 unique vehicles** (**49 procedural** via [`js/entities/specialVehicleBuilder.js`](js/entities/specialVehicleBuilder.js) + **7 Blender GLB** heroes). Pick any 5 in the Garage Lobby to build your own custom race grid!

### Blender GLB Hero Assets

| # | Vehicle | GLB Asset | Audio | Visual Details |
| :---: | :--- | :--- | :---: | :--- |
| 1 | **FOOD TRUCK** | `kei_food_truck.glb` | `inline` | Kei-class food truck with balanced drift dynamics |
| 2 | **YELLOW GT** | `jdm_yellow_sedan.glb` | `sport` | Cambered bronze alloys, aggressive cornering, exhaust backfire |
| 3 | **BLUE HATCH** | `rally_blue_hatch.glb` | `sport` | High-acceleration rally hatchback, gold rims, exhaust backfire |
| 4 | **PICKUP** | `crimson_pickup.glb` | `inline` | Wide-stance crimson pickup with large-diameter wheels |
| 5 | **AE86 COUPE** | `panda_coupe.glb` | `sport` | Classic panda-tone coupe tuned for deep drift angles |
| 6 | **POJANGMACHA** | `pojangmacha_cart.glb` | `inline` | Korean street-food cart with swinging `Lanterns` physics and cooking steam |
| 7 | **POWER TILLER** | `power_tiller.glb` | `diesel` | Agricultural tiller with spinning `Flywheel`, articulated `TrailerPivot` hitch, and diesel exhaust stack |

---

## Stage Sectors

The closed-loop circuit spans 22 3D spline waypoints across six countryside zones:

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

### Modular Build (Local HTTP Server — Recommended)

Because `index.html` loads `.glb` assets from `assets/models/`, serve the repository over HTTP to avoid browser `file://` CORS restrictions:

```bash
python -m http.server 8080
```

Open `http://localhost:8080/index.html` in your browser.

> [!NOTE]
> Opening `index.html` directly via `file://` blocks `.glb` requests due to CORS policy, causing the 7 GLB hero vehicles and world props to fall back to placeholder geometry.

### Standalone Single-File Demo (Zero Setup)

For instant offline viewing without a local server, open the pre-compiled single-file bundle directly in any modern browser:

```text
export/rc_drift_diorama.html
```

All 30 JS modules, stylesheets (`tokens.css`, `hud.css`, `lobby.css`), lobby/HUD markup, and 19 `.glb` models are embedded as Base64 Data URIs.

---

## Viewer Controls

This is a view-only autonomous 3D demo. Controls let you customize the 5-car roster, camera viewpoints, and visual presets:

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
│   └── rc_drift_diorama.html           # Standalone single-file bundle (30 modules + 19 GLBs inlined)
├── assets/
│   ├── brc.png                         # Hero banner image
│   ├── screenshots/                    # In-demo screenshots
│   └── models/                         # 19 Blender 3.4.1 .glb 3D assets
├── css/
│   ├── tokens.css                      # Design tokens
│   ├── hud.css                         # Top viewer bar, telemetry strip, and minimap styles
│   └── lobby.css                       # AAA 5-car selection garage lobby & 3D inspector styles
├── js/
│   ├── core/                           # math, vehicleCatalog, config, registry, budget, batcher, primitives, engine, postfx
│   ├── materials/                      # materials, weathering
│   ├── world/                          # track, infrastructure, districts, environment, setpieces, streetFurniture
│   ├── entities/                       # wheelRig, specialVehicleBuilder, vehicles, assetLoader, fx
│   ├── systems/                        # lighting, audio, camera, physics
│   ├── ui/                             # minimap, hud, lobby
│   └── main.js                         # Demo bootstrap, lobby/race lifecycle, and render loop
├── scripts/
│   ├── compile_bundle.py               # 30-module syntax validator, ZIP packager, and standalone HTML builder
│   ├── verify_performance_budget.js    # Automated headless 60fps & 56-vehicle lobby/swap budget gate
│   └── record_heli_cdp_webgl.js        # CDP-based heli-cam WebGL recorder
└── docs/
    └── ADVANCEMENT_GUIDE.md            # Technical architecture and 60fps guardrail guide
```

---

## Build & Performance Verification

Rebuild the standalone HTML bundle and distribution archive:

```bash
python scripts/compile_bundle.py
```

Run the automated headless 60fps performance budget and 56-vehicle lobby/fleet-swap gate:

```bash
node scripts/verify_performance_budget.js
```

For full technical details, see [`docs/ADVANCEMENT_GUIDE.md`](docs/ADVANCEMENT_GUIDE.md).
