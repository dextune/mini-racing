<div align="center">

# Mini Racing

<a href="assets/brc.png"><img src="assets/brc.png" alt="Mini Racing’s 56 vehicles, with six on a coastal circuit and the other 50 shown by name below" width="100%" /></a>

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

**Mini Racing** is a 3D WebGL demo built with Three.js r128. Browse the garage, rotate the full-size 3D preview and pick five vehicles for the starting grid. The AI handles driving. Use the broadcast cameras or jump along the circuit on the minimap. Open **Garage** during the race to change the lineup.

Every vehicle has its own GLB. The garage and the track load the same files and share a cache. The [standalone build](export/rc_drift_diorama.html) includes the renderer, all 56 vehicles and 12 scenery models for offline use.

---

## Screenshots

![Vehicle select with the Formula Racer on the showroom floor and all five grid positions filled](assets/screenshots/showroom.jpg)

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
| **Garage** | Browse the horizontal roster, filter six categories, rotate a model or shuffle a five-vehicle lineup. |
| **Moving parts** | Watch the excavator boom, mixer drum, combine reel, sweeper brushes, radar dish and other mechanisms move during a race. |
| **Rendering** | The engine batches static geometry, culls distant props and updates directional shadows on alternate frames. Frame rate depends on hardware, camera and lineup. |
| **Effects** | Use `FX: FAST` for direct rendering or `FX: ULTRA` for bloom. The engine can switch back to the faster preset under load. |
| **Weather and sound** | Cycle through daylight, sunset, rain at night and mist. Enable synthesized engine sounds for inline, sport and diesel vehicles. |

---

## 56-Vehicle Special Roster

Browse the thumbnails along the bottom. Hover over a vehicle or use the arrows to inspect it. Drag the model to turn it. The starting grid at the top shows the five vehicles that will race.

Click a vehicle to add it to a free spot or remove it from the grid. To swap a vehicle on a full grid, choose a starting position at the top, browse to its replacement and press **Replace P1** through **Replace P5**. **Presets** offers four themed lineups. **Shuffle** picks five different vehicles at random.

Select a vehicle name below to open its GLB. **Speed** and **Drift** are the garage ratings out of 100. The live speedometer shows actual race speed in km/h.

[Street Food (10)](#street-food) · [Heavy (10)](#heavy) · [Farm (9)](#farm) · [Civic (10)](#civic) · [Rare (10)](#rare) · [Rally (7)](#rally)

### Street Food

| Preview | Vehicle | What to look for | Speed | Drift |
| :---: | :--- | :--- | ---: | ---: |
| <img src="assets/thumbnails/pojangmacha.webp" width="110" alt="STREET STALL" /> | [STREET STALL](assets/models/pojangmacha_cart.glb) | A striped canopy and two swinging lanterns sit above the cart's tiny front wheels. Watch the steam trail behind it in a drift. | 74 | 92 |
| <img src="assets/thumbnails/truck.webp" width="110" alt="FOOD TRUCK" /> | [FOOD TRUCK](assets/models/kei_food_truck.glb) | The white kitchen box towers over a short cab. Its compact wheelbase suits the village streets. | 66 | 64 |
| <img src="assets/thumbnails/ppeongtwigi.webp" width="110" alt="PUFFED RICE" /> | [PUFFED RICE](assets/models/ppeongtwigi.glb) | A roasting drum and a stack of rice cakes fill the back of this blue market truck. The drum turns as the truck runs. | 70 | 76 |
| <img src="assets/thumbnails/bungeoppang.webp" width="110" alt="FISH-SHAPED CAKES" /> | [FISH-SHAPED CAKES](assets/models/bungeoppang.glb) | A fish sign marks the red bean cake stand. Its large spoked wheels and light frame give it the highest drift rating in Street Food. | 72 | 95 |
| <img src="assets/thumbnails/roasted_sweet_potato.webp" width="110" alt="SWEET POTATO" /> | [SWEET POTATO](assets/models/roasted_sweet_potato.glb) | The round oven, roof vent and stacked sweet potatoes give this winter snack truck its distinctive silhouette. | 68 | 72 |
| <img src="assets/thumbnails/tteokbokki_truck.webp" width="110" alt="RICE CAKE TRUCK" /> | [RICE CAKE TRUCK](assets/models/tteokbokki_truck.glb) | Look for the red pepper on the roof and the serving counter along the side. This is the fastest entry in Street Food by garage rating. | 75 | 80 |
| <img src="assets/thumbnails/takoyaki_van.webp" width="110" alt="TAKOYAKI VAN" /> | [TAKOYAKI VAN](assets/models/takoyaki_van.glb) | A red octopus perches above a row of golden takoyaki. The rooftop sign makes the van easy to follow in a crowd. | 71 | 78 |
| <img src="assets/thumbnails/ice_cream_truck.webp" width="110" alt="ICE CREAM VAN" /> | [ICE CREAM VAN](assets/models/ice_cream_truck.glb) | A giant soft-serve cone, pink trim and striped awning stand out against the van's white body. | 69 | 70 |
| <img src="assets/thumbnails/cotton_candy_cart.webp" width="110" alt="COTTON CANDY" /> | [COTTON CANDY](assets/models/cotton_candy_cart.glb) | The spinning candy bowl and pastel parasol sit on a narrow cart that slides easily through tight turns. | 70 | 94 |
| <img src="assets/thumbnails/coffee_tuktuk.webp" width="110" alt="COFFEE TUK-TUK" /> | [COFFEE TUK-TUK](assets/models/coffee_tuktuk.glb) | A canvas canopy shelters a coffee bar behind the driver. One front wheel steers the three-wheeled cart. | 73 | 86 |

### Heavy

| Preview | Vehicle | What to look for | Speed | Drift |
| :---: | :--- | :--- | ---: | ---: |
| <img src="assets/thumbnails/excavator.webp" width="110" alt="EXCAVATOR" /> | [EXCAVATOR](assets/models/excavator.glb) | The cab and engine cover sit on crawler tracks. A pivoting boom swings the bucket in front of the machine. | 60 | 52 |
| <img src="assets/thumbnails/mini_excavator.webp" width="110" alt="MINI DIGGER" /> | [MINI DIGGER](assets/models/mini_excavator.glb) | An open cab, short tracks and a folded boom make this orange digger more agile than the full-size excavator. | 66 | 70 |
| <img src="assets/thumbnails/bulldozer.webp" width="110" alt="BULLDOZER" /> | [BULLDOZER](assets/models/bulldozer.glb) | Twin tracks carry a wide steel blade. The low, broad stance makes the bulldozer easy to spot from above. | 58 | 48 |
| <img src="assets/thumbnails/dump_truck.webp" width="110" alt="DUMP TRUCK" /> | [DUMP TRUCK](assets/models/dump_truck.glb) | A full load of rock and soil rides in a high-sided yellow bed behind the quarry cab. | 65 | 56 |
| <img src="assets/thumbnails/cement_mixer.webp" width="110" alt="CEMENT MIXER" /> | [CEMENT MIXER](assets/models/cement_mixer.glb) | Watch the striped mixing drum turn between the cab and rear chute, even while the truck slides sideways. | 63 | 58 |
| <img src="assets/thumbnails/road_roller.webp" width="110" alt="ROAD ROLLER" /> | [ROAD ROLLER](assets/models/road_roller.glb) | A steel drum spans the full width of the front axle. It rolls independently of the two rear tires. | 56 | 46 |
| <img src="assets/thumbnails/forklift.webp" width="110" alt="FORKLIFT" /> | [FORKLIFT](assets/models/forklift.glb) | The upright mast frames a pallet of boxes. The compact forklift has the highest drift rating in Heavy. | 68 | 88 |
| <img src="assets/thumbnails/crane_truck.webp" width="110" alt="MOBILE CRANE" /> | [MOBILE CRANE](assets/models/crane_truck.glb) | A telescoping boom reaches over the cab, with the hook hanging in front of the windshield. | 62 | 50 |
| <img src="assets/thumbnails/bucket_truck.webp" width="110" alt="BUCKET TRUCK" /> | [BUCKET TRUCK](assets/models/bucket_truck.glb) | A jointed white lift folds above the blue chassis and carries a work basket over the cab. | 66 | 62 |
| <img src="assets/thumbnails/pump_truck.webp" width="110" alt="PUMP TRUCK" /> | [PUMP TRUCK](assets/models/pump_truck.glb) | Green delivery pipes follow the folded sections of the concrete boom across the roof. | 62 | 52 |

### Farm

| Preview | Vehicle | What to look for | Speed | Drift |
| :---: | :--- | :--- | ---: | ---: |
| <img src="assets/thumbnails/tiller.webp" width="110" alt="POWER TILLER" /> | [POWER TILLER](assets/models/power_tiller.glb) | A small diesel engine pulls a blue trailer. The exposed flywheel spins while the trailer pivots through turns. | 73 | 84 |
| <img src="assets/thumbnails/agri_tractor.webp" width="110" alt="FARM TRACTOR" /> | [FARM TRACTOR](assets/models/agri_tractor.glb) | Deep tire lugs and oversized rear wheels give this red tractor its unmistakable profile on gravel. | 68 | 66 |
| <img src="assets/thumbnails/combine_harvester.webp" width="110" alt="COMBINE" /> | [COMBINE](assets/models/combine_harvester.glb) | A wide cutting head leads the green harvester. The front reel turns as the combine crosses the fields. | 61 | 50 |
| <img src="assets/thumbnails/rice_transplanter.webp" width="110" alt="TRANSPLANTER" /> | [TRANSPLANTER](assets/models/rice_transplanter.glb) | A sloping rack of rice seedlings sits above narrow wheels and an open operator's seat. | 67 | 78 |
| <img src="assets/thumbnails/sprayer_truck.webp" width="110" alt="SPRAYER TRUCK" /> | [SPRAYER TRUCK](assets/models/sprayer_truck.glb) | Look for a cylindrical tank and a large rear fan that spins behind the blue cab. | 69 | 68 |
| <img src="assets/thumbnails/logging_truck.webp" width="110" alt="LOGGING TRUCK" /> | [LOGGING TRUCK](assets/models/logging_truck.glb) | Straps secure a tall stack of logs to the red truck. The exposed ends are easiest to see from the chase camera. | 66 | 60 |
| <img src="assets/thumbnails/milk_tanker.webp" width="110" alt="MILK TANKER" /> | [MILK TANKER](assets/models/milk_tanker.glb) | The polished tank carries a rooftop walkway, rails and a dairy sign on the side. | 67 | 58 |
| <img src="assets/thumbnails/grain_hauler.webp" width="110" alt="GRAIN HAULER" /> | [GRAIN HAULER](assets/models/grain_hauler.glb) | The long unloading auger sits above a green hopper full of grain. Red and white markers outline the bed. | 64 | 56 |
| <img src="assets/thumbnails/orchard_cart.webp" width="110" alt="ORCHARD CART" /> | [ORCHARD CART](assets/models/orchard_cart.glb) | Crates of red apples ride on the back of a small lime-green cab. The cart leads Farm in drift rating. | 71 | 90 |

### Civic

| Preview | Vehicle | What to look for | Speed | Drift |
| :---: | :--- | :--- | ---: | ---: |
| <img src="assets/thumbnails/fire_ladder.webp" width="110" alt="LADDER TRUCK" /> | [LADDER TRUCK](assets/models/fire_ladder.glb) | A long silver ladder runs above the red cab and equipment lockers. Watch the roof beacon in motion. | 76 | 62 |
| <img src="assets/thumbnails/ambulance.webp" width="110" alt="AMBULANCE" /> | [AMBULANCE](assets/models/ambulance.glb) | The white patient compartment rises above a lime-striped cab with blue medical symbols and red emergency lights. | 82 | 74 |
| <img src="assets/thumbnails/police_cruiser.webp" width="110" alt="POLICE CRUISER" /> | [POLICE CRUISER](assets/models/police_cruiser.glb) | The low blue-and-white sedan pairs a roof light bar with the highest speed rating in Civic. | 90 | 86 |
| <img src="assets/thumbnails/water_cannon.webp" width="110" alt="WATER TRUCK" /> | [WATER TRUCK](assets/models/water_cannon.glb) | Spray bars sit at both ends of the blue tank. A rear ladder leads to the railings on top. | 66 | 58 |
| <img src="assets/thumbnails/street_sweeper.webp" width="110" alt="STREET SWEEPER" /> | [STREET SWEEPER](assets/models/street_sweeper.glb) | Two counter-rotating brushes extend past the front wheels of this short municipal truck. | 68 | 74 |
| <img src="assets/thumbnails/garbage_truck.webp" width="110" alt="GARBAGE TRUCK" /> | [GARBAGE TRUCK](assets/models/garbage_truck.glb) | A green collection body and a projecting rear hopper give this truck a long tail in corners. | 64 | 56 |
| <img src="assets/thumbnails/snow_plow.webp" width="110" alt="SNOW PLOW" /> | [SNOW PLOW](assets/models/snow_plow.glb) | A curved yellow blade stretches beyond the cab, with a striped edge marking its width. | 66 | 60 |
| <img src="assets/thumbnails/tow_truck.webp" width="110" alt="TOW TRUCK" /> | [TOW TRUCK](assets/models/tow_truck.glb) | A bright yellow recovery boom, raised hook and amber roof lights make the tow truck easy to find. | 84 | 82 |
| <img src="assets/thumbnails/armored_van.webp" width="110" alt="ARMORED VAN" /> | [ARMORED VAN](assets/models/armored_van.glb) | Small windows and heavy dark panels enclose the cash compartment behind the cab. | 70 | 58 |
| <img src="assets/thumbnails/airport_crash_tender.webp" width="110" alt="CRASH TENDER" /> | [CRASH TENDER](assets/models/airport_crash_tender.glb) | This lime-green airport rescue vehicle carries a roof-mounted water nozzle and a row of emergency lights. | 80 | 64 |

### Rare

| Preview | Vehicle | What to look for | Speed | Drift |
| :---: | :--- | :--- | ---: | ---: |
| <img src="assets/thumbnails/hotdog_mobile.webp" width="110" alt="HOT DOG MOBILE" /> | [HOT DOG MOBILE](assets/models/hotdog_mobile.glb) | A giant hot dog with a stripe of mustard forms the body of this low-slung red delivery vehicle. | 78 | 76 |
| <img src="assets/thumbnails/zamboni.webp" width="110" alt="ZAMBONI" /> | [ZAMBONI](assets/models/zamboni.glb) | The open driver's seat overlooks a boxy ice resurfacer with a surprisingly high drift rating. | 66 | 88 |
| <img src="assets/thumbnails/tuktuk_taxi.webp" width="110" alt="TUK-TUK TAXI" /> | [TUK-TUK TAXI](assets/models/tuktuk_taxi.glb) | Neon pink rails frame a turquoise three-wheeler. A single front wheel steers the taxi through the pack. | 74 | 94 |
| <img src="assets/thumbnails/double_decker.webp" width="110" alt="LONDON BUS" /> | [LONDON BUS](assets/models/double_decker.glb) | Two rows of windows and a red upper deck make this double-decker bus stand above the other vehicles. | 66 | 64 |
| <img src="assets/thumbnails/hearse_limo.webp" width="110" alt="HEARSE LIMO" /> | [HEARSE LIMO](assets/models/hearse_limo.glb) | Chrome trim follows the long black body from the front grille to the rear cargo door. | 80 | 72 |
| <img src="assets/thumbnails/amphibious_duck.webp" width="110" alt="DUCK BOAT" /> | [DUCK BOAT](assets/models/amphibious_duck.glb) | A yellow boat hull surrounds the wheels of this open tour vehicle. A propeller spins at the stern. | 69 | 68 |
| <img src="assets/thumbnails/lunar_rover.webp" width="110" alt="LUNAR ROVER" /> | [LUNAR ROVER](assets/models/lunar_rover.glb) | A moving dish scans above the gold foil panels and solar array on this open lunar vehicle. | 77 | 90 |
| <img src="assets/thumbnails/safari_jeep.webp" width="110" alt="SAFARI JEEP" /> | [SAFARI JEEP](assets/models/safari_jeep.glb) | Zebra stripes cover the body below a loaded roof rack, spotlights and a spare tire. | 79 | 82 |
| <img src="assets/thumbnails/mobile_bath_truck.webp" width="110" alt="BATH TRUCK" /> | [BATH TRUCK](assets/models/mobile_bath_truck.glb) | A giant rubber duck rides above a blue bathhouse on wheels. Look for the spa sign beside the tub. | 67 | 70 |
| <img src="assets/thumbnails/snowcat.webp" width="110" alt="POLAR SNOWCAT" /> | [POLAR SNOWCAT](assets/models/snowcat.glb) | Wide tracks and a roof-mounted cargo box carry this bright red expedition vehicle across the course. | 70 | 64 |

### Rally

| Preview | Vehicle | What to look for | Speed | Drift |
| :---: | :--- | :--- | ---: | ---: |
| <img src="assets/thumbnails/yellow.webp" width="110" alt="YELLOW GT" /> | [YELLOW GT](assets/models/jdm_yellow_sedan.glb) | Bronze rims and bright yellow bodywork mark this sport sedan. Watch for exhaust flashes as it accelerates out of a slide. | 88 | 84 |
| <img src="assets/thumbnails/hatch.webp" width="110" alt="BLUE HATCH" /> | [BLUE HATCH](assets/models/rally_blue_hatch.glb) | Gold wheels and a high rear wing frame a short blue hatchback built for fast direction changes. | 91 | 90 |
| <img src="assets/thumbnails/pickup.webp" width="110" alt="CRIMSON PICKUP" /> | [CRIMSON PICKUP](assets/models/crimson_pickup.glb) | The open bed, broad stance and large tires distinguish this red pickup from the lower rally cars. | 78 | 76 |
| <img src="assets/thumbnails/coupe.webp" width="110" alt="AE86 COUPE" /> | [AE86 COUPE](assets/models/panda_coupe.glb) | The black-and-white coupe has the highest drift rating in the garage. Try the summit hairpins to see its long slides. | 93 | 98 |
| <img src="assets/thumbnails/monster_truck.webp" width="110" alt="MONSTER TRUCK" /> | [MONSTER TRUCK](assets/models/monster_truck.glb) | The raised magenta cab sits above exposed suspension and four oversized tires. | 84 | 78 |
| <img src="assets/thumbnails/dakar_truck.webp" width="110" alt="DAKAR TRUCK" /> | [DAKAR TRUCK](assets/models/dakar_truck.glb) | A tall rally cab, roof lights and a red, white and blue livery mark this desert racing truck. | 89 | 80 |
| <img src="assets/thumbnails/formula_racer.webp" width="110" alt="FORMULA RACER" /> | [FORMULA RACER](assets/models/formula_racer.glb) | The open cockpit, exposed tires and broad rear wing sit low to the road. It has the highest speed rating in the garage. | 99 | 92 |

### Model files

The [catalog](js/core/vehicleCatalog.js) supplies the names, ratings and wheel positions. The [model registry](js/core/config.js) maps the 56 entries to [individual GLBs](assets/models).

The [49 newly modeled vehicles](assets/screenshots/fleet.jpg) include wheels and use the glTF 2.0 `KHR_mesh_quantization` extension. Open them in a compatible viewer such as Blender 4.3. The demo animates their steering and moving parts with JavaScript.

Seven original Blender models use external wheel assemblies. The garage, race and thumbnails include those wheels for the Street Stall, Food Truck, Power Tiller, Yellow GT, Blue Hatch, Crimson Pickup and AE86 Coupe.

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

Open [the local demo](http://localhost:8080/index.html). The page loads the renderer and the Barlow typefaces locally. Opening `index.html` directly may cause the browser to block model requests.

### Run offline

Download [rc_drift_diorama.html](export/rc_drift_diorama.html) and open it directly in a browser with WebGL and `DecompressionStream('gzip')` support. The file embeds 56 thumbnails, 30 application modules, both vendor scripts, styles, fonts and 68 individually compressed models. The browser decompresses models on demand.

---

## Viewer Controls

The cars drive themselves. Choose a lineup in the garage and direct the cameras during the race.

### Vehicle select

| Action | Keyboard or mouse | Standard gamepad |
| :--- | :--- | :--- |
| Browse vehicles | Left / Right, scroll or hover | D-pad or left stick |
| Change category | Q / E | Left / right shoulder |
| Rotate preview | Drag the model | Right stick |
| Inspect a grid position | 1–5 or click the position | — |
| Add, remove or confirm a swap | Space or the action below the ratings | Bottom face button |
| Shuffle the lineup | Shuffle | Left face button |
| Find a vehicle | / or the search icon | — |
| Start with five vehicles | Enter or Start Race | Start / Options |
| Dismiss search or return to a running race | Escape | Right face button |

On touchscreens, swipe the thumbnails and tap the action beneath the ratings. When a button has keyboard focus, Space or Enter activates that button. The garage pauses the track simulation until you start or resume the race.

### Race cameras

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
│   ├── thumbnails/                     # 56 WebP images used by the garage and this guide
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
│   ├── render_thumbnails.py            # Render each complete vehicle with its wheel rig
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

After a model or wheel change, regenerate the stills with Python Playwright. Set `CHROMIUM_PATH` to use a local Chromium executable or install the browser as shown below.

```bash
python -m pip install playwright
python -m playwright install chromium
python scripts/render_thumbnails.py
```

Run the checks and refresh the standalone build after making any changes.

```bash
node scripts/verify_performance_budget.js
python scripts/compile_bundle.py
```

The test checks thumbnail uniqueness, category navigation, search, slot swaps and the hidden race renderer. It parses all 56 vehicle GLBs with the local Three.js loader and checks wheel placement, moving joints, preview isolation, caching and fleet swaps. It also measures the simulation with fallback assets. GPU performance needs a separate browser run. The bundle script checks JavaScript syntax and rebuilds the offline HTML and modular ZIP.

See the [architecture and validation guide](docs/ADVANCEMENT_GUIDE.md) for asset conventions and rendering targets.

## Fonts

The garage uses the Latin subsets of Barlow and Barlow Condensed from Fontsource. Both are distributed under the SIL Open Font License 1.1. See the [Barlow license](vendor/fonts/LICENSE-Barlow.txt) and [Barlow Condensed license](vendor/fonts/LICENSE-BarlowCondensed.txt).

## License

The project is available under the [MIT License](LICENSE), including for commercial use. Retain the copyright and license notice when distributing copies or substantial portions.

Third-party components retain their own licenses: [Three.js](vendor/LICENSE-three.txt), [Barlow](vendor/fonts/LICENSE-Barlow.txt), and [Barlow Condensed](vendor/fonts/LICENSE-BarlowCondensed.txt).
