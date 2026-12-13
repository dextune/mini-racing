/**
 * Bespoke 3D Procedural Special Vehicle Builder (`MRC.SpecialVehicleBuilder`):
 * - Builds silhouette-distinct, immediately recognizable 3D procedural meshes for all
 *   49 GLB stand-ins across 6 categories (Street Food, Heavy Construction,
 *   Rural/Agri, Emergency/Civic, Rare/Novelty, Rally/Motorsport).
 * - Local axes: +X = Forward, +Y = Up (Ground = 0), +Z = Right.
 * - Performance Budget Compliant:
 *   * Zero THREE.PointLight instances.
 *   * Static chassis & props are merged via `MRC.Batcher.mergeGroupByMaterial` into
 *     at most 3-4 shared vertex-color master draw calls per vehicle.
 *   * Animated sub-parts (`beacon`, `mixerDrum`, `armPivot`, `sweeperBrush`, `radarDish`)
 *     are individually merged and tagged `userData.dynamic = true` for smooth animation in `physics.js`.
 * - Exports `buildPreviewMesh(schema, engine, MAT)` for 3D Garage Turntable previews of all 56 vehicles.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const SUPPORTED_KEYS = [
    // Street Food (8)
    'ppeongtwigi', 'bungeoppang', 'roasted_sweet_potato', 'tteokbokki_truck',
    'takoyaki_van', 'ice_cream_truck', 'cotton_candy_cart', 'coffee_tuktuk',
    // Heavy Construction (10)
    'excavator', 'mini_excavator', 'bulldozer', 'dump_truck', 'cement_mixer',
    'road_roller', 'forklift', 'crane_truck', 'bucket_truck', 'pump_truck',
    // Rural / Agri (8)
    'agri_tractor', 'combine_harvester', 'rice_transplanter', 'sprayer_truck',
    'logging_truck', 'milk_tanker', 'grain_hauler', 'orchard_cart',
    // Emergency / Civic (10)
    'fire_ladder', 'ambulance', 'police_cruiser', 'water_cannon', 'street_sweeper',
    'garbage_truck', 'snow_plow', 'tow_truck', 'armored_van', 'airport_crash_tender',
    // Rare / Novelty (10)
    'hotdog_mobile', 'zamboni', 'tuktuk_taxi', 'double_decker', 'hearse_limo',
    'amphibious_duck', 'lunar_rover', 'safari_jeep', 'mobile_bath_truck', 'snowcat',
    // Rally / Motorsport (3)
    'monster_truck', 'dakar_truck', 'formula_racer'
  ];

  let sharedWheelFactory = null;

  function setSharedWheelFactory(wf) {
    sharedWheelFactory = wf;
  }

  // Material helper routing through MRC.Registry so Batcher bakes vertex colors cleanly
  function mat(hex, rough, metal, emHex, emInt, doubleSided) {
    return MRC.Registry.getStdMat(
      hex,
      rough !== undefined ? rough : 0.44,
      metal !== undefined ? metal : 0.14,
      !!doubleSided,
      emHex || 0x000000,
      emInt || 0.0
    );
  }

  // Shared palette shortcuts (tuned to MRC.Batcher Glossy/Metallic/Matte PBR buckets)
  function makePalette() {
    return {
      // Matte architectural/natural bucket (rough >= 0.65)
      dark:      mat(0x202328, 0.72, 0.12),
      rubber:    mat(0x18191C, 0.88, 0.04),
      wood:      mat(0x7E5A38, 0.86, 0.02),
      woodDark:  mat(0x4E3622, 0.88, 0.02),
      sand:      mat(0xD6B478, 0.68, 0.04),
      brown:     mat(0x6E4828, 0.82, 0.04),
      gravel:    mat(0x76746E, 0.92, 0.02),
      // Metallic & reflective glass bucket (metal >= 0.55)
      iron:      mat(0x2B2F36, 0.42, 0.58),
      steel:     mat(0x8D96A0, 0.32, 0.74),
      chrome:    mat(0xD8DFE6, 0.20, 0.88),
      gold:      mat(0xD8A832, 0.24, 0.84),
      copper:    mat(0xB86634, 0.26, 0.80),
      glass:     mat(0x1B2B3A, 0.14, 0.56),
      glassLite: mat(0x466C8A, 0.16, 0.56),
      // Glossy automotive paint bucket (rough 0.24..0.31, metal 0.16..0.24)
      white:     mat(0xECEAE2, 0.28, 0.16),
      cream:     mat(0xF4EAD2, 0.30, 0.16),
      yellow:    mat(0xE8B418, 0.26, 0.20),
      catYellow: mat(0xE4A414, 0.28, 0.20),
      orange:    mat(0xE66418, 0.27, 0.18),
      red:       mat(0xCE2822, 0.24, 0.22),
      crimson:   mat(0xA81D1A, 0.25, 0.22),
      blue:      mat(0x225EA8, 0.26, 0.22),
      navy:      mat(0x1B2C4A, 0.28, 0.22),
      sky:       mat(0x5BB6E8, 0.27, 0.18),
      teal:      mat(0x1B9C9A, 0.26, 0.20),
      green:     mat(0x2E8A3E, 0.27, 0.20),
      agriGreen: mat(0x287834, 0.28, 0.20),
      lime:      mat(0xC2DC1E, 0.25, 0.20),
      pink:      mat(0xF294B4, 0.28, 0.16),
      mint:      mat(0x8BE0C4, 0.28, 0.16),
      purple:    mat(0x6C2EA8, 0.24, 0.24),
      // Emissive lights & beacons
      headlight: mat(0xFFFFFF, 0.25, 0.10, 0xFFF5D8, 1.3),
      taillight: mat(0xFF281C, 0.25, 0.10, 0xFF1E10, 1.3),
      amberGlow: mat(0xFFA820, 0.25, 0.10, 0xFF8C00, 1.3),
      redGlow:   mat(0xFF2420, 0.25, 0.10, 0xFF1414, 1.3),
      blueGlow:  mat(0x2488FF, 0.25, 0.10, 0x1A6EFF, 1.3),
      warmGlow:  mat(0xFFE4A8, 0.30, 0.05, 0xFFB040, 1.2)
    };
  }

  function addBox(g, w, h, d, m, pos, rot) {
    const mesh = MRC.Primitives.box(w, h, d, m, pos, rot);
    g.add(mesh);
    return mesh;
  }

  function addCyl(g, rt, rb, h, segs, m, pos, rot) {
    const mesh = MRC.Primitives.cyl(rt, rb, h, segs || 10, m, pos, rot);
    g.add(mesh);
    return mesh;
  }

  function addCone(g, r, h, segs, m, pos, rot) {
    const mesh = MRC.Primitives.cone(r, h, segs || 10, m, pos, rot);
    g.add(mesh);
    return mesh;
  }

  function addSphere(g, r, ws, hs, m, pos, sc) {
    const mesh = MRC.Primitives.sphere(r, ws || 10, hs || 8, m, pos, sc);
    g.add(mesh);
    return mesh;
  }

  // Reusable small truck cab + flatbed chassis helper
  function buildKeiTruckBase(g, C, cabMat, bedMat, bedLen) {
    const bl = bedLen || 0.88;
    // Frame rail & bumpers
    addBox(g, 1.48, 0.09, 0.62, C.dark, [0.02, 0.20, 0]);
    addBox(g, 0.08, 0.09, 0.68, C.iron, [0.76, 0.21, 0]);
    addBox(g, 0.08, 0.08, 0.66, C.iron, [-0.72, 0.21, 0]);
    // Forward cab
    addBox(g, 0.48, 0.46, 0.66, cabMat, [0.48, 0.47, 0]);
    addBox(g, 0.44, 0.18, 0.62, C.glass, [0.51, 0.58, 0]);
    addBox(g, 0.46, 0.05, 0.66, cabMat, [0.47, 0.72, 0]);
    // Headlights & taillights
    addBox(g, 0.04, 0.07, 0.12, C.headlight, [0.73, 0.34, 0.22]);
    addBox(g, 0.04, 0.07, 0.12, C.headlight, [0.73, 0.34, -0.22]);
    addBox(g, 0.04, 0.06, 0.11, C.taillight, [-0.73, 0.24, 0.22]);
    addBox(g, 0.04, 0.06, 0.11, C.taillight, [-0.73, 0.24, -0.22]);
    // Flatbed
    addBox(g, bl, 0.12, 0.68, bedMat || cabMat, [-0.26, 0.29, 0]);
    addBox(g, bl, 0.14, 0.04, bedMat || cabMat, [-0.26, 0.39, 0.32]);
    addBox(g, bl, 0.14, 0.04, bedMat || cabMat, [-0.26, 0.39, -0.32]);
    addBox(g, 0.04, 0.14, 0.68, bedMat || cabMat, [-0.26 - bl * 0.5 + 0.02, 0.39, 0]);
  }

  // Reusable heavy truck cab-over base
  function buildHeavyCabBase(g, C, cabMat, frameLen, cabX) {
    const fl = frameLen || 1.66;
    const cx = cabX !== undefined ? cabX : 0.56;
    addBox(g, fl, 0.12, 0.68, C.dark, [0.0, 0.24, 0]);
    addBox(g, 0.10, 0.12, 0.78, C.iron, [cx + 0.32, 0.24, 0]);
    // High cab
    addBox(g, 0.54, 0.62, 0.74, cabMat, [cx, 0.60, 0]);
    addBox(g, 0.50, 0.24, 0.70, C.glass, [cx + 0.04, 0.72, 0]);
    addBox(g, 0.56, 0.06, 0.74, cabMat, [cx, 0.92, 0]);
    // Grille & lights
    addBox(g, 0.05, 0.20, 0.44, C.iron, [cx + 0.28, 0.42, 0]);
    addBox(g, 0.04, 0.08, 0.12, C.headlight, [cx + 0.28, 0.35, 0.26]);
    addBox(g, 0.04, 0.08, 0.12, C.headlight, [cx + 0.28, 0.35, -0.26]);
    addBox(g, 0.04, 0.07, 0.12, C.taillight, [-fl * 0.5, 0.26, 0.25]);
    addBox(g, 0.04, 0.07, 0.12, C.taillight, [-fl * 0.5, 0.26, -0.25]);
  }

  // Reusable striped awning canopy
  function addStripedAwning(g, C, cx, cy, cz, lenX, widZ, colA, colB, tiltX) {
    const stripes = 6;
    const sw = lenX / stripes;
    for (let i = 0; i < stripes; i++) {
      const sx = cx - lenX * 0.5 + (i + 0.5) * sw;
      addBox(g, sw * 0.98, 0.04, widZ, i % 2 === 0 ? colA : colB, [sx, cy, cz], [tiltX || 0, 0, 0]);
    }
  }

  // Reusable tracked undercarriage (for excavator, mini_excavator, bulldozer, snowcat)
  // Wide armored track shrouds cleanly enclose underlying wheelRig tires without side protrusion.
  function addTrackedUndercarriage(g, C, lenX, trackW, trackH, trackZ, colorMat) {
    const m = colorMat || C.rubber;
    const cy = trackH * 0.5 + 0.02;
    [-trackZ, trackZ].forEach(function (z) {
      const sgn = z >= 0 ? 1 : -1;
      addBox(g, lenX, trackH, trackW, m, [0, cy, z]);
      // Outer armored track side-guard & top track fender shroud
      addBox(g, lenX * 0.94, trackH * 0.66, 0.035, C.iron, [0, cy + 0.02, z + sgn * (trackW * 0.5 + 0.005)]);
      addBox(g, lenX * 1.02, 0.04, trackW + 0.04, C.dark, [0, trackH + 0.03, z]);
      addCyl(g, trackH * 0.5, trackH * 0.5, trackW * 1.02, 10, C.iron, [lenX * 0.48, cy, z], [Math.PI / 2, 0, 0]);
      addCyl(g, trackH * 0.5, trackH * 0.5, trackW * 1.02, 10, C.iron, [-lenX * 0.48, cy, z], [Math.PI / 2, 0, 0]);
    });
    addBox(g, lenX * 0.74, 0.12, trackZ * 1.9, C.dark, [0, trackH * 0.72, 0]);
  }

  // Animated beacon builder (single spinning lightbar or dome)
  function makeBeacon(C, pos, mode) {
    const bg = new THREE.Group();
    bg.position.set(pos[0], pos[1], pos[2]);
    if (mode === 'police' || mode === 'fire' || mode === 'ems') {
      addBox(bg, 0.12, 0.05, 0.44, C.iron, [0, 0.02, 0]);
      addBox(bg, 0.11, 0.08, 0.18, mode === 'ems' ? C.blueGlow : C.redGlow, [0, 0.07, 0.13]);
      addBox(bg, 0.11, 0.08, 0.18, mode === 'fire' ? C.redGlow : C.blueGlow, [0, 0.07, -0.13]);
      addBox(bg, 0.10, 0.07, 0.08, C.headlight, [0, 0.07, 0]);
    } else {
      addCyl(bg, 0.06, 0.075, 0.04, 8, C.iron, [0, 0.02, 0]);
      addCyl(bg, 0.055, 0.06, 0.09, 8, C.amberGlow, [0, 0.08, 0]);
      addBox(bg, 0.09, 0.06, 0.03, C.headlight, [0, 0.08, 0]);
    }
    return bg;
  }

  // =========================================================================
  // ALL 49 BESPOKE VEHICLE BUILDERS
  // =========================================================================
  const BUILDERS = {
    // ----------------------- STREET FOOD (8) -------------------------------
    ppeongtwigi: function (g, sn, C) {
      buildKeiTruckBase(g, C, C.blue, C.steel, 0.92);
      // Red flame stove under pressure cannon
      addBox(g, 0.36, 0.18, 0.34, C.iron, [-0.14, 0.42, 0]);
      addSphere(g, 0.09, 8, 6, C.redGlow, [-0.14, 0.50, 0], [1.2, 0.6, 1.0]);
      // Rotating black pressure cannon drum (ppeongtwigi machine)
      const drum = new THREE.Group();
      drum.position.set(-0.16, 0.64, 0);
      addCyl(drum, 0.14, 0.16, 0.44, 12, C.dark, [0, 0, 0], [0, 0, Math.PI / 2]);
      addCyl(drum, 0.17, 0.17, 0.06, 12, C.chrome, [0.10, 0, 0], [0, 0, Math.PI / 2]);
      addCyl(drum, 0.17, 0.17, 0.06, 12, C.chrome, [-0.10, 0, 0], [0, 0, Math.PI / 2]);
      addBox(drum, 0.08, 0.24, 0.08, C.red, [0.22, 0, 0]); // pressure lid latch
      sn.mixerDrum = drum;
      // White puffed rice sacks piled at rear
      addSphere(g, 0.16, 8, 6, C.white, [-0.52, 0.50, 0.14], [1.0, 1.35, 0.95]);
      addSphere(g, 0.16, 8, 6, C.cream, [-0.52, 0.50, -0.14], [1.0, 1.35, 0.95]);
      addSphere(g, 0.14, 8, 6, C.white, [-0.46, 0.72, 0.0], [1.1, 1.1, 1.0]);
      // Roof megaphone speaker
      addCyl(g, 0.02, 0.02, 0.14, 6, C.iron, [0.48, 0.80, 0]);
      addCone(g, 0.10, 0.22, 10, C.white, [0.54, 0.88, 0], [0, 0, -Math.PI / 2]);
    },

    bungeoppang: function (g, sn, C) {
      // Rearcar cart chassis + stainless counter
      addBox(g, 1.24, 0.08, 0.66, C.iron, [-0.02, 0.22, 0]);
      addBox(g, 1.12, 0.38, 0.62, C.steel, [-0.02, 0.44, 0]);
      // Front push/steer frame + headlight
      addBox(g, 0.26, 0.12, 0.44, C.red, [0.58, 0.30, 0]);
      addCyl(g, 0.05, 0.05, 0.06, 8, C.headlight, [0.72, 0.32, 0], [0, 0, Math.PI / 2]);
      // Brass fish-mold griddle
      addBox(g, 0.52, 0.07, 0.34, C.gold, [0.06, 0.66, -0.06]);
      addBox(g, 0.12, 0.04, 0.24, C.copper, [-0.08, 0.70, -0.06]);
      addBox(g, 0.12, 0.04, 0.24, C.copper, [0.14, 0.70, -0.06]);
      // Steam vent chimney
      addCyl(g, 0.045, 0.05, 0.46, 8, C.chrome, [-0.36, 0.86, -0.18]);
      // 4 canopy posts
      [[-0.50, -0.28], [0.46, -0.28], [-0.50, 0.28], [0.46, 0.28]].forEach(function (p) {
        addCyl(g, 0.018, 0.018, 0.52, 6, C.chrome, [p[0], 0.88, p[1]]);
      });
      // Red/white striped awning
      addStripedAwning(g, C, -0.02, 1.12, 0, 1.18, 0.78, C.red, C.white, 0);
      // Iconic golden fish-shaped roof sign!
      addSphere(g, 0.14, 10, 8, C.gold, [0.04, 1.28, 0], [1.9, 0.95, 0.32]);
      addCone(g, 0.12, 0.18, 6, C.orange, [-0.24, 1.28, 0], [0, 0, -Math.PI / 2]);
      addSphere(g, 0.025, 6, 6, C.dark, [0.18, 1.31, 0.045]);
      addSphere(g, 0.025, 6, 6, C.dark, [0.18, 1.31, -0.045]);
    },

    roasted_sweet_potato: function (g, sn, C) {
      buildKeiTruckBase(g, C, C.orange, C.iron, 0.92);
      // Silver barrel drum oven
      addCyl(g, 0.28, 0.28, 0.62, 14, C.chrome, [-0.18, 0.62, 0], [0, 0, Math.PI / 2]);
      addCyl(g, 0.295, 0.295, 0.04, 14, C.iron, [-0.02, 0.62, 0], [0, 0, Math.PI / 2]);
      addCyl(g, 0.295, 0.295, 0.04, 14, C.iron, [-0.34, 0.62, 0], [0, 0, Math.PI / 2]);
      // Glowing ember firebox door on side/back
      addBox(g, 0.22, 0.16, 0.06, C.redGlow, [-0.18, 0.50, 0.27]);
      addBox(g, 0.22, 0.16, 0.06, C.amberGlow, [-0.18, 0.50, -0.27]);
      // Tall chimney stack
      addCyl(g, 0.045, 0.055, 0.52, 8, C.dark, [-0.36, 1.04, 0.10]);
      addCone(g, 0.08, 0.06, 8, C.iron, [-0.36, 1.31, 0.10]);
      // Sweet potato crate at rear
      addBox(g, 0.24, 0.16, 0.44, C.wood, [-0.58, 0.44, 0]);
      addSphere(g, 0.07, 6, 6, C.purple, [-0.58, 0.54, 0.10], [1.4, 0.8, 0.8]);
      addSphere(g, 0.07, 6, 6, C.crimson, [-0.58, 0.54, -0.10], [1.4, 0.8, 0.8]);
    },

    tteokbokki_truck: function (g, sn, C) {
      buildKeiTruckBase(g, C, C.yellow, C.red, 0.94);
      // Stall counter box & canopy
      addBox(g, 0.94, 0.34, 0.68, C.red, [-0.26, 0.48, 0]);
      addBox(g, 0.94, 0.05, 0.72, C.chrome, [-0.26, 0.67, 0]);
      // Steaming red tteokbokki pan & golden eomuk broth pot
      addBox(g, 0.36, 0.06, 0.32, C.crimson, [-0.06, 0.71, -0.08]);
      addBox(g, 0.32, 0.06, 0.32, C.amberGlow, [-0.46, 0.71, -0.08]);
      // Corner posts + high stall roof
      [[-0.70, -0.30], [0.18, -0.30], [-0.70, 0.30], [0.18, 0.30]].forEach(function (p) {
        addBox(g, 0.04, 0.48, 0.04, C.yellow, [p[0], 0.90, p[1]]);
      });
      addBox(g, 1.00, 0.08, 0.76, C.yellow, [-0.26, 1.15, 0]);
      // Fold-up side hatch awning + hanging menu board
      addBox(g, 0.92, 0.04, 0.36, C.red, [-0.26, 1.08, 0.48], [0.42, 0, 0]);
      addBox(g, 0.74, 0.16, 0.04, C.warmGlow, [-0.26, 1.24, 0.36]);
    },

    takoyaki_van: function (g, sn, C) {
      // Retro boxy rounded van
      addBox(g, 1.54, 0.44, 0.74, C.cream, [0.0, 0.40, 0]);
      addBox(g, 1.50, 0.36, 0.72, C.crimson, [0.0, 0.78, 0]);
      addBox(g, 0.44, 0.24, 0.68, C.glass, [0.54, 0.76, 0]);
      addBox(g, 0.05, 0.08, 0.14, C.headlight, [0.78, 0.36, 0.24]);
      addBox(g, 0.05, 0.08, 0.14, C.headlight, [0.78, 0.36, -0.24]);
      addBox(g, 0.05, 0.07, 0.14, C.taillight, [-0.78, 0.36, 0.24]);
      addBox(g, 0.05, 0.07, 0.14, C.taillight, [-0.78, 0.36, -0.24]);
      // Side serving window + warm lantern strip
      addBox(g, 0.72, 0.26, 0.04, C.dark, [-0.14, 0.74, 0.36]);
      for (let i = 0; i < 4; i++) {
        addSphere(g, 0.045, 8, 6, C.warmGlow, [-0.42 + i * 0.20, 0.92, 0.40]);
      }
      // Giant takoyaki / red octopus roof mascot!
      addSphere(g, 0.22, 10, 8, C.red, [-0.06, 1.14, 0], [1.05, 0.95, 1.05]);
      addSphere(g, 0.04, 6, 6, C.white, [0.14, 1.18, 0.08]);
      addSphere(g, 0.04, 6, 6, C.white, [0.14, 1.18, -0.08]);
      // Tentacle curl ring
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        addCyl(g, 0.035, 0.045, 0.16, 6, C.red, [-0.06 + Math.cos(ang) * 0.22, 1.01, Math.sin(ang) * 0.22], [Math.sin(ang) * 0.6, 0, -Math.cos(ang) * 0.6]);
      }
    },

    ice_cream_truck: function (g, sn, C) {
      // Pastel mint & pink boxy van
      addBox(g, 1.56, 0.42, 0.74, C.mint, [0.0, 0.40, 0]);
      addBox(g, 1.54, 0.40, 0.72, C.white, [0.0, 0.80, 0]);
      addBox(g, 1.56, 0.07, 0.75, C.pink, [0.0, 0.60, 0]);
      addBox(g, 0.44, 0.26, 0.68, C.glass, [0.56, 0.78, 0]);
      addBox(g, 0.05, 0.08, 0.13, C.headlight, [0.79, 0.36, 0.24]);
      addBox(g, 0.05, 0.08, 0.13, C.headlight, [0.79, 0.36, -0.24]);
      addBox(g, 0.05, 0.07, 0.13, C.taillight, [-0.79, 0.36, 0.24]);
      addBox(g, 0.05, 0.07, 0.13, C.taillight, [-0.79, 0.36, -0.24]);
      // Serving window + pastel awning
      addBox(g, 0.72, 0.26, 0.04, C.glassLite, [-0.14, 0.78, 0.36]);
      addStripedAwning(g, C, -0.14, 0.94, 0.44, 0.78, 0.22, C.pink, C.white, 0.35);
      // Giant swirled ice cream cone on roof!
      addCone(g, 0.12, 0.32, 10, C.sand, [-0.08, 1.12, 0], [Math.PI, 0, -0.22]);
      addSphere(g, 0.13, 10, 8, C.pink, [-0.02, 1.28, 0]);
      addSphere(g, 0.10, 10, 8, C.cream, [0.01, 1.39, 0]);
      addSphere(g, 0.04, 8, 6, C.red, [0.02, 1.49, 0]); // cherry on top
    },

    cotton_candy_cart: function (g, sn, C) {
      // Pastel tricycle cart
      addBox(g, 1.02, 0.34, 0.64, C.pink, [-0.06, 0.36, 0]);
      addBox(g, 1.04, 0.06, 0.66, C.white, [-0.06, 0.55, 0]);
      addBox(g, 0.42, 0.12, 0.20, C.sky, [0.46, 0.28, 0]);
      addCyl(g, 0.025, 0.025, 0.44, 6, C.chrome, [0.48, 0.48, 0], [0, 0, -0.25]);
      addBox(g, 0.04, 0.04, 0.42, C.dark, [0.42, 0.68, 0]); // handlebars
      addCyl(g, 0.05, 0.05, 0.06, 8, C.headlight, [0.60, 0.40, 0], [0, 0, Math.PI / 2]);
      // Spinning pastel cotton candy dome!
      const candy = new THREE.Group();
      candy.position.set(-0.10, 0.68, 0);
      addCyl(candy, 0.24, 0.22, 0.12, 12, C.chrome, [0, -0.04, 0]);
      addSphere(candy, 0.18, 10, 8, C.pink, [0, 0.08, 0.06]);
      addSphere(candy, 0.17, 10, 8, C.sky, [0, 0.08, -0.06]);
      addSphere(candy, 0.14, 10, 8, C.cream, [0.06, 0.14, 0]);
      sn.mixerDrum = candy;
      // Umbrella canopy on pole
      addCyl(g, 0.022, 0.022, 0.86, 6, C.chrome, [-0.46, 0.86, 0]);
      addCone(g, 0.52, 0.22, 8, C.sky, [-0.46, 1.32, 0]);
      addCone(g, 0.53, 0.10, 8, C.pink, [-0.46, 1.26, 0]);
    },

    coffee_tuktuk: function (g, sn, C) {
      // 3-wheel espresso cart
      addBox(g, 0.48, 0.36, 0.52, C.teal, [0.44, 0.36, 0]);
      addBox(g, 0.08, 0.26, 0.48, C.glass, [0.64, 0.64, 0], [0, 0, -0.18]);
      addCyl(g, 0.06, 0.06, 0.06, 8, C.headlight, [0.70, 0.36, 0], [0, 0, Math.PI / 2]);
      // Espresso bar rear box
      addBox(g, 0.84, 0.40, 0.66, C.woodDark, [-0.22, 0.38, 0]);
      addBox(g, 0.86, 0.05, 0.68, C.cream, [-0.22, 0.60, 0]);
      // Gleaming copper espresso machine
      addBox(g, 0.34, 0.26, 0.28, C.copper, [-0.14, 0.75, 0]);
      addCyl(g, 0.04, 0.04, 0.12, 8, C.chrome, [-0.04, 0.90, 0.06]);
      addCyl(g, 0.04, 0.04, 0.12, 8, C.chrome, [-0.04, 0.90, -0.06]);
      // Menu chalkboard on side
      addBox(g, 0.36, 0.26, 0.04, C.dark, [-0.42, 0.76, 0.32]);
      // Canopy posts + striped cafe awning
      [[-0.60, -0.30], [0.56, -0.26], [-0.60, 0.30], [0.56, 0.26]].forEach(function (p) {
        addCyl(g, 0.018, 0.018, 0.64, 6, C.iron, [p[0], 0.80, p[1]]);
      });
      addStripedAwning(g, C, -0.04, 1.12, 0, 1.24, 0.74, C.teal, C.cream, 0);
    },

    // ----------------------- HEAVY CONSTRUCTION (10) -----------------------
    excavator: function (g, sn, C) {
      addTrackedUndercarriage(g, C, 1.38, 0.22, 0.31, 0.38, C.rubber);
      // Slewing yellow upper house + counterweight + glass cab
      addBox(g, 0.92, 0.42, 0.66, C.catYellow, [-0.14, 0.50, 0]);
      addBox(g, 0.28, 0.38, 0.68, C.dark, [-0.56, 0.48, 0]); // counterweight
      addBox(g, 0.50, 0.44, 0.34, C.glass, [0.06, 0.74, 0.16]); // left/right cab
      addBox(g, 0.52, 0.06, 0.36, C.catYellow, [0.06, 0.97, 0.16]);
      addCyl(g, 0.035, 0.035, 0.36, 8, C.iron, [-0.44, 0.86, -0.20]); // exhaust
      // Articulated 2-stage boom + stick + toothed bucket
      const arm = new THREE.Group();
      arm.position.set(0.24, 0.56, -0.14);
      addBox(arm, 0.68, 0.12, 0.11, C.catYellow, [0.28, 0.22, 0], [0, 0, 0.62]); // boom
      addBox(arm, 0.52, 0.10, 0.09, C.catYellow, [0.64, 0.16, 0], [0, 0, -0.92]); // stick
      addBox(arm, 0.24, 0.18, 0.24, C.iron, [0.78, -0.08, 0], [0, 0, 0.45]); // bucket
      sn.armPivot = arm;
      sn.beacon = makeBeacon(C, [0.04, 1.00, 0.16], 'amber');
    },

    mini_excavator: function (g, sn, C) {
      addTrackedUndercarriage(g, C, 1.12, 0.20, 0.27, 0.32, C.rubber);
      // Front dozer blade
      addBox(g, 0.10, 0.20, 0.76, C.orange, [0.64, 0.18, 0], [0, 0, -0.18]);
      // Compact orange cab + ROPS canopy
      addBox(g, 0.74, 0.34, 0.58, C.orange, [-0.08, 0.44, 0]);
      addBox(g, 0.42, 0.06, 0.50, C.dark, [-0.04, 0.96, 0]);
      [[-0.22, -0.22], [0.14, -0.22], [-0.22, 0.22], [0.14, 0.22]].forEach(function (p) {
        addCyl(g, 0.02, 0.02, 0.42, 6, C.dark, [p[0], 0.76, p[1]]);
      });
      // Compact swing boom/bucket
      const arm = new THREE.Group();
      arm.position.set(0.26, 0.48, 0);
      addBox(arm, 0.54, 0.10, 0.09, C.orange, [0.22, 0.20, 0], [0, 0, 0.72]);
      addBox(arm, 0.42, 0.08, 0.08, C.orange, [0.50, 0.18, 0], [0, 0, -0.95]);
      addBox(arm, 0.18, 0.15, 0.20, C.iron, [0.62, -0.02, 0], [0, 0, 0.4]);
      sn.armPivot = arm;
    },

    bulldozer: function (g, sn, C) {
      addTrackedUndercarriage(g, C, 1.38, 0.24, 0.32, 0.39, C.iron);
      // Heavy yellow engine hood + ROPS cage
      addBox(g, 0.72, 0.42, 0.52, C.catYellow, [0.18, 0.50, 0]);
      addBox(g, 0.56, 0.34, 0.56, C.catYellow, [-0.28, 0.46, 0]);
      addBox(g, 0.54, 0.06, 0.56, C.catYellow, [-0.24, 1.02, 0]);
      [[-0.48, -0.24], [0.00, -0.24], [-0.48, 0.24], [0.00, 0.24]].forEach(function (p) {
        addBox(g, 0.045, 0.44, 0.045, C.dark, [p[0], 0.80, p[1]]);
      });
      addCyl(g, 0.04, 0.045, 0.36, 8, C.dark, [0.28, 0.86, 0.14]); // vertical exhaust
      // Heavy wide curved front blade + push arms
      addBox(g, 0.12, 0.42, 0.94, C.catYellow, [0.80, 0.28, 0], [0, 0, -0.18]);
      addBox(g, 0.56, 0.08, 0.08, C.iron, [0.46, 0.22, 0.44]);
      addBox(g, 0.56, 0.08, 0.08, C.iron, [0.46, 0.22, -0.44]);
      // Rear 3-tooth steel ripper
      addBox(g, 0.16, 0.10, 0.54, C.iron, [-0.72, 0.30, 0]);
      [-0.18, 0, 0.18].forEach(function (z) {
        addBox(g, 0.08, 0.24, 0.05, C.dark, [-0.80, 0.18, z], [0, 0, 0.25]);
      });
    },

    dump_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.catYellow, 1.66, 0.56);
      // Angled ribbed dump bed + cab protector canopy
      addBox(g, 1.08, 0.48, 0.82, C.orange, [-0.28, 0.62, 0]);
      addBox(g, 0.42, 0.08, 0.82, C.orange, [0.44, 0.96, 0], [0, 0, 0.12]); // canopy lip
      // Side ribs
      for (let i = 0; i < 4; i++) {
        addBox(g, 0.06, 0.44, 0.86, C.catYellow, [-0.66 + i * 0.26, 0.62, 0]);
      }
      // Mounded gravel load
      addSphere(g, 0.36, 10, 8, C.gravel, [-0.28, 0.88, 0], [1.35, 0.55, 0.95]);
      addSphere(g, 0.24, 8, 6, C.dark, [-0.08, 0.92, 0.08], [1.1, 0.45, 0.9]);
    },

    cement_mixer: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.white, 1.70, 0.58);
      // Support cradle + rear discharge chute
      addBox(g, 0.16, 0.44, 0.62, C.iron, [0.16, 0.52, 0]);
      addBox(g, 0.14, 0.38, 0.52, C.iron, [-0.72, 0.48, 0]);
      addBox(g, 0.34, 0.08, 0.22, C.steel, [-0.86, 0.44, 0], [0, 0, 0.45]); // chute
      // Rotating striped mixing drum
      const drum = new THREE.Group();
      drum.position.set(-0.26, 0.72, 0);
      drum.rotation.z = 0.20;
      addCyl(drum, 0.24, 0.34, 0.34, 12, C.white, [0.30, 0, 0], [0, 0, Math.PI / 2]);
      addCyl(drum, 0.34, 0.34, 0.34, 12, C.red, [0.0, 0, 0], [0, 0, Math.PI / 2]);
      addCyl(drum, 0.34, 0.20, 0.36, 12, C.blue, [-0.32, 0, 0], [0, 0, Math.PI / 2]);
      addBox(drum, 0.72, 0.06, 0.68, C.yellow, [0, 0, 0]); // visible rotation stripe bar
      sn.mixerDrum = drum;
    },

    road_roller: function (g, sn, C) {
      // Heavy wide front steel compactor drum
      addCyl(g, 0.30, 0.30, 0.86, 16, C.steel, [0.54, 0.30, 0], [Math.PI / 2, 0, 0]);
      addBox(g, 0.48, 0.12, 0.92, C.catYellow, [0.46, 0.42, 0]); // yoke
      // Articulated rear chassis & cab
      addBox(g, 0.82, 0.36, 0.62, C.catYellow, [-0.30, 0.48, 0]);
      addBox(g, 0.44, 0.32, 0.56, C.glass, [-0.22, 0.80, 0]);
      addBox(g, 0.48, 0.06, 0.60, C.catYellow, [-0.22, 0.98, 0]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.70, 0.46, 0.30]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.70, 0.46, -0.30]);
      sn.beacon = makeBeacon(C, [-0.22, 1.01, 0], 'amber');
    },

    forklift: function (g, sn, C) {
      // Compact orange counterbalance body
      addBox(g, 0.86, 0.36, 0.62, C.orange, [-0.14, 0.34, 0]);
      addBox(g, 0.24, 0.34, 0.64, C.dark, [-0.52, 0.34, 0]); // rear counterweight
      // Overhead ROPS safety cage
      addBox(g, 0.58, 0.05, 0.56, C.dark, [-0.10, 0.98, 0]);
      [[-0.36, -0.24], [0.16, -0.24], [-0.36, 0.24], [0.16, 0.24]].forEach(function (p) {
        addCyl(g, 0.022, 0.022, 0.48, 6, C.dark, [p[0], 0.74, p[1]]);
      });
      // Tall twin vertical mast
      addBox(g, 0.07, 1.06, 0.07, C.iron, [0.34, 0.68, 0.18]);
      addBox(g, 0.07, 1.06, 0.07, C.iron, [0.34, 0.68, -0.18]);
      addBox(g, 0.05, 0.06, 0.42, C.iron, [0.34, 1.18, 0]);
      // Dual steel forks carrying wooden pallet + crates
      addBox(g, 0.52, 0.04, 0.07, C.steel, [0.62, 0.22, 0.15]);
      addBox(g, 0.52, 0.04, 0.07, C.steel, [0.62, 0.22, -0.15]);
      addBox(g, 0.44, 0.06, 0.54, C.wood, [0.62, 0.27, 0]);
      addBox(g, 0.38, 0.32, 0.46, C.sand, [0.62, 0.46, 0]);
      sn.beacon = makeBeacon(C, [-0.10, 1.01, 0], 'amber');
    },

    crane_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.catYellow, 1.78, 0.62);
      // Long flatbed + 4 outrigger stabilizer pads
      addBox(g, 1.24, 0.12, 0.76, C.iron, [-0.26, 0.36, 0]);
      [[-0.78, 0.40], [-0.78, -0.40], [0.22, 0.40], [0.22, -0.40]].forEach(function (p) {
        addBox(g, 0.14, 0.16, 0.12, C.catYellow, [p[0], 0.26, p[1]]);
      });
      // Crane turntable + telescopic yellow boom
      addCyl(g, 0.22, 0.24, 0.22, 10, C.dark, [-0.24, 0.52, 0]);
      const arm = new THREE.Group();
      arm.position.set(-0.24, 0.66, 0);
      addBox(arm, 1.24, 0.16, 0.16, C.catYellow, [0.46, 0.22, 0], [0, 0, 0.32]);
      addBox(arm, 0.56, 0.11, 0.11, C.dark, [1.08, 0.44, 0], [0, 0, 0.32]);
      addBox(arm, 0.10, 0.14, 0.10, C.red, [1.32, 0.36, 0]); // hook block
      sn.armPivot = arm;
      sn.beacon = makeBeacon(C, [0.62, 0.95, 0], 'amber');
    },

    bucket_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.white, 1.66, 0.56);
      // Utility tool lockers
      addBox(g, 1.04, 0.34, 0.74, C.white, [-0.26, 0.46, 0]);
      addBox(g, 1.06, 0.06, 0.76, C.yellow, [-0.26, 0.42, 0]);
      // Folding hydraulic aerial arm + white worker basket
      const arm = new THREE.Group();
      arm.position.set(-0.44, 0.64, 0);
      addBox(arm, 0.74, 0.10, 0.10, C.yellow, [0.30, 0.22, 0], [0, 0, 0.55]);
      addBox(arm, 0.68, 0.09, 0.09, C.white, [0.46, 0.46, 0], [0, 0, -0.20]);
      // Worker fiberglass bucket
      addBox(arm, 0.28, 0.28, 0.28, C.white, [0.84, 0.50, 0]);
      addBox(arm, 0.30, 0.04, 0.30, C.yellow, [0.84, 0.64, 0]);
      sn.armPivot = arm;
      sn.beacon = makeBeacon(C, [0.56, 0.95, 0], 'amber');
    },

    pump_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.white, 1.82, 0.64);
      // Rear concrete hopper + pump deck
      addBox(g, 1.24, 0.22, 0.76, C.red, [-0.26, 0.40, 0]);
      addBox(g, 0.28, 0.32, 0.64, C.iron, [-0.82, 0.46, 0]);
      // Z-fold articulated red/white concrete boom
      const arm = new THREE.Group();
      arm.position.set(-0.34, 0.62, 0);
      addBox(arm, 1.18, 0.14, 0.14, C.red, [0.38, 0.22, 0], [0, 0, 0.26]);
      addBox(arm, 1.06, 0.12, 0.12, C.white, [0.34, 0.40, 0], [0, 0, -0.14]);
      addBox(arm, 0.96, 0.10, 0.10, C.red, [0.28, 0.54, 0], [0, 0, 0.18]);
      sn.armPivot = arm;
      sn.beacon = makeBeacon(C, [0.64, 0.95, 0], 'amber');
    },

    // ----------------------- RURAL / AGRI (8) ------------------------------
    agri_tractor: function (g, sn, C) {
      // Tall green engine hood + red accent stripe + front counterweight
      addBox(g, 0.76, 0.42, 0.44, C.agriGreen, [0.30, 0.52, 0]);
      addBox(g, 0.78, 0.08, 0.46, C.yellow, [0.30, 0.52, 0]);
      addBox(g, 0.14, 0.22, 0.46, C.iron, [0.72, 0.36, 0]); // front weights
      addBox(g, 0.04, 0.08, 0.10, C.headlight, [0.70, 0.56, 0.14]);
      addBox(g, 0.04, 0.08, 0.10, C.headlight, [0.70, 0.56, -0.14]);
      // Rear high glazed cab + big wheel arches
      addBox(g, 0.62, 0.34, 0.68, C.agriGreen, [-0.34, 0.52, 0]);
      addBox(g, 0.58, 0.46, 0.62, C.glass, [-0.32, 0.92, 0]);
      addBox(g, 0.66, 0.07, 0.68, C.agriGreen, [-0.32, 1.18, 0]);
      // Vertical exhaust stack
      addCyl(g, 0.032, 0.036, 0.56, 8, C.dark, [0.24, 0.94, 0.25]);
    },

    combine_harvester: function (g, sn, C) {
      // Boxy green & yellow grain hopper body + front cab
      addBox(g, 1.18, 0.74, 0.76, C.agriGreen, [-0.14, 0.62, 0]);
      addBox(g, 0.86, 0.22, 0.78, C.yellow, [-0.28, 1.04, 0]);
      addBox(g, 0.42, 0.42, 0.52, C.glass, [0.34, 0.84, 0.10]);
      addBox(g, 0.46, 0.06, 0.56, C.white, [0.34, 1.07, 0.10]);
      // Unloading auger pipe angled back
      addCyl(g, 0.06, 0.06, 0.88, 8, C.white, [-0.46, 1.14, -0.34], [0.22, 0, 1.22]);
      // Wide front header + rotating threshing reel (rotated Y=90 so local X spin rolls reel forward!)
      addBox(g, 0.28, 0.24, 1.04, C.yellow, [0.64, 0.26, 0]);
      const reelWrapper = new THREE.Group();
      reelWrapper.position.set(0.76, 0.38, 0);
      reelWrapper.rotation.y = Math.PI / 2;
      const reel = new THREE.Group();
      addCyl(reel, 0.04, 0.04, 1.02, 8, C.iron, [0, 0, 0], [0, 0, Math.PI / 2]);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addBox(reel, 0.98, 0.035, 0.035, C.red, [0, Math.cos(a) * 0.13, Math.sin(a) * 0.13]);
      }
      reelWrapper.add(reel);
      reel.userData.wrapper = reelWrapper;
      sn.mixerDrum = reel;
    },

    rice_transplanter: function (g, sn, C) {
      // Compact narrow green machine
      addBox(g, 1.06, 0.22, 0.50, C.green, [0.06, 0.34, 0]);
      addBox(g, 0.46, 0.24, 0.38, C.white, [0.38, 0.52, 0]);
      addBox(g, 0.05, 0.08, 0.16, C.headlight, [0.62, 0.52, 0]);
      // Driver seat + steering column
      addBox(g, 0.22, 0.18, 0.26, C.dark, [-0.04, 0.54, 0]);
      addCyl(g, 0.02, 0.02, 0.34, 6, C.iron, [0.16, 0.62, 0], [0, 0, 0.32]);
      // Slanted multi-lane seedling tray rack at rear with fresh green rice mats
      addBox(g, 0.46, 0.06, 0.86, C.steel, [-0.52, 0.54, 0], [0, 0, 0.68]);
      for (let i = 0; i < 4; i++) {
        addBox(g, 0.38, 0.07, 0.16, C.lime, [-0.50, 0.60, -0.30 + i * 0.20], [0, 0, 0.68]);
      }
    },

    sprayer_truck: function (g, sn, C) {
      buildKeiTruckBase(g, C, C.white, C.steel, 0.92);
      // Big white cylindrical chemical tank
      addCyl(g, 0.26, 0.26, 0.72, 12, C.white, [-0.26, 0.62, 0], [0, 0, Math.PI / 2]);
      addCyl(g, 0.07, 0.07, 0.08, 8, C.blue, [-0.26, 0.90, 0]);
      // Folded yellow spray booms along sides with brass nozzle tips
      [-0.40, 0.40].forEach(function (z) {
        addBox(g, 1.18, 0.06, 0.06, C.yellow, [-0.14, 0.54, z]);
        for (let i = 0; i < 4; i++) {
          addCyl(g, 0.018, 0.018, 0.08, 6, C.gold, [-0.58 + i * 0.30, 0.48, z]);
        }
      });
    },

    logging_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.agriGreen, 1.78, 0.62);
      // Steel U-shaped log bunks
      [-0.66, 0.04].forEach(function (x) {
        addBox(g, 0.08, 0.08, 0.78, C.iron, [x, 0.36, 0]);
        addBox(g, 0.07, 0.52, 0.07, C.iron, [x, 0.62, 0.36]);
        addBox(g, 0.07, 0.52, 0.07, C.iron, [x, 0.62, -0.36]);
      });
      // Stacked timber logs (3 bottom + 2 mid + 1 top)
      const logCoords = [
        [0.48, -0.20], [0.48, 0.0], [0.48, 0.20],
        [0.64, -0.10], [0.64, 0.10],
        [0.80, 0.0]
      ];
      logCoords.forEach(function (lc) {
        addCyl(g, 0.095, 0.095, 1.16, 10, C.woodDark, [-0.30, lc[0], lc[1]], [0, 0, Math.PI / 2]);
        addCyl(g, 0.085, 0.085, 1.18, 8, C.sand, [-0.30, lc[0], lc[1]], [0, 0, Math.PI / 2]);
      });
    },

    milk_tanker: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.sky, 1.70, 0.58);
      // Gleaming cylindrical chrome/white dairy tank
      addCyl(g, 0.32, 0.32, 1.06, 16, C.chrome, [-0.28, 0.66, 0], [0, 0, Math.PI / 2]);
      addSphere(g, 0.32, 12, 8, C.chrome, [0.25, 0.66, 0], [0.38, 1.0, 1.0]);
      addSphere(g, 0.32, 12, 8, C.chrome, [-0.81, 0.66, 0], [0.38, 1.0, 1.0]);
      // Blue dairy accent band + top hatches
      addCyl(g, 0.325, 0.325, 0.26, 16, C.blue, [-0.28, 0.66, 0], [0, 0, Math.PI / 2]);
      [-0.56, -0.28, 0.0].forEach(function (x) {
        addCyl(g, 0.07, 0.07, 0.08, 8, C.steel, [x, 1.00, 0]);
      });
    },

    grain_hauler: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.green, 1.66, 0.56);
      // High-sided green/gold grain hopper bed
      addBox(g, 1.08, 0.56, 0.78, C.green, [-0.28, 0.60, 0]);
      addBox(g, 1.10, 0.10, 0.80, C.gold, [-0.28, 0.84, 0]);
      // Overflowing golden grain mound
      addSphere(g, 0.34, 10, 8, C.yellow, [-0.28, 0.92, 0], [1.45, 0.42, 0.95]);
      // Tarp bows across top
      [-0.64, -0.28, 0.08].forEach(function (x) {
        addBox(g, 0.04, 0.04, 0.80, C.steel, [x, 1.02, 0]);
      });
    },

    orchard_cart: function (g, sn, C) {
      // Low bright yellow motorized orchard cart
      addBox(g, 1.28, 0.16, 0.66, C.yellow, [0.0, 0.24, 0]);
      addBox(g, 0.34, 0.26, 0.44, C.yellow, [0.46, 0.40, 0]);
      addBox(g, 0.04, 0.08, 0.16, C.headlight, [0.64, 0.42, 0]);
      addBox(g, 0.18, 0.14, 0.26, C.dark, [0.22, 0.46, 0]); // seat
      // Stacked orange Jeju tangerine crates on bed!
      const crates = [
        [-0.14, 0.42, 0.16], [-0.14, 0.42, -0.16],
        [-0.48, 0.42, 0.16], [-0.48, 0.42, -0.16],
        [-0.32, 0.64, 0.0]
      ];
      crates.forEach(function (p) {
        addBox(g, 0.30, 0.20, 0.28, C.orange, p);
        addSphere(g, 0.07, 6, 6, C.amberGlow, [p[0] + 0.05, p[1] + 0.11, p[2] + 0.05]);
        addSphere(g, 0.07, 6, 6, C.orange, [p[0] - 0.05, p[1] + 0.11, p[2] - 0.05]);
      });
    },

    // ----------------------- EMERGENCY / CIVIC (10) ------------------------
    fire_ladder: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.red, 1.82, 0.62);
      // Side equipment lockers with chrome shutters
      addBox(g, 1.18, 0.42, 0.76, C.red, [-0.26, 0.50, 0]);
      addBox(g, 0.88, 0.26, 0.78, C.chrome, [-0.26, 0.48, 0]);
      // Extendable silver aerial ladder on turntable
      const arm = new THREE.Group();
      arm.position.set(-0.56, 0.78, 0);
      addBox(arm, 1.32, 0.06, 0.05, C.chrome, [0.62, 0.22, 0.12], [0, 0, 0.22]);
      addBox(arm, 1.32, 0.06, 0.05, C.chrome, [0.62, 0.22, -0.12], [0, 0, 0.22]);
      for (let r = 0; r < 6; r++) {
        addBox(arm, 0.03, 0.03, 0.24, C.steel, [0.10 + r * 0.20, 0.10 + r * 0.044, 0]);
      }
      sn.armPivot = arm;
      sn.beacon = makeBeacon(C, [0.62, 0.95, 0], 'fire');
    },

    ambulance: function (g, sn, C) {
      // Crisp white boxy EMS van
      addBox(g, 1.62, 0.42, 0.76, C.white, [0.0, 0.40, 0]);
      addBox(g, 1.18, 0.52, 0.78, C.white, [-0.22, 0.74, 0]);
      addBox(g, 0.44, 0.32, 0.72, C.glass, [0.54, 0.74, 0]);
      addBox(g, 0.46, 0.06, 0.74, C.white, [0.54, 0.92, 0]);
      // Bold red horizontal stripe + medical cross on both sides
      addBox(g, 1.64, 0.10, 0.79, C.red, [0.0, 0.44, 0]);
      [-0.40, 0.40].forEach(function (z) {
        addBox(g, 0.24, 0.07, 0.02, C.red, [-0.22, 0.76, z]);
        addBox(g, 0.07, 0.24, 0.02, C.red, [-0.22, 0.76, z]);
      });
      addBox(g, 0.05, 0.08, 0.14, C.headlight, [0.82, 0.36, 0.24]);
      addBox(g, 0.05, 0.08, 0.14, C.headlight, [0.82, 0.36, -0.24]);
      addBox(g, 0.05, 0.08, 0.14, C.taillight, [-0.82, 0.36, 0.24]);
      addBox(g, 0.05, 0.08, 0.14, C.taillight, [-0.82, 0.36, -0.24]);
      sn.beacon = makeBeacon(C, [0.50, 0.95, 0], 'ems');
    },

    police_cruiser: function (g, sn, C) {
      // Korean white/navy police sedan
      addBox(g, 1.56, 0.26, 0.72, C.white, [0.0, 0.30, 0]);
      addBox(g, 1.58, 0.12, 0.73, C.navy, [0.0, 0.21, 0]);
      addBox(g, 0.78, 0.26, 0.64, C.glass, [-0.04, 0.54, 0]);
      addBox(g, 0.66, 0.05, 0.64, C.white, [-0.06, 0.68, 0]);
      // Yellow/blue livery stripe + push bumper
      addBox(g, 1.12, 0.06, 0.74, C.yellow, [0.0, 0.34, 0]);
      addBox(g, 0.08, 0.16, 0.44, C.dark, [0.82, 0.28, 0]);
      addBox(g, 0.04, 0.07, 0.14, C.headlight, [0.79, 0.32, 0.24]);
      addBox(g, 0.04, 0.07, 0.14, C.headlight, [0.79, 0.32, -0.24]);
      addBox(g, 0.04, 0.07, 0.14, C.taillight, [-0.79, 0.32, 0.24]);
      addBox(g, 0.04, 0.07, 0.14, C.taillight, [-0.79, 0.32, -0.24]);
      sn.beacon = makeBeacon(C, [-0.04, 0.70, 0], 'police');
    },

    water_cannon: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.navy, 1.72, 0.54);
      // Armored white/blue water tank body + front ram bar
      addBox(g, 1.14, 0.58, 0.78, C.white, [-0.26, 0.62, 0]);
      addBox(g, 1.16, 0.14, 0.80, C.blue, [-0.26, 0.56, 0]);
      addBox(g, 0.14, 0.24, 0.82, C.dark, [0.88, 0.28, 0]); // ram bar
      // Dual roof water turret cannons
      const turret = new THREE.Group();
      turret.position.set(0.32, 0.96, 0);
      addCyl(turret, 0.10, 0.12, 0.12, 8, C.iron, [0, 0.04, 0]);
      addCyl(turret, 0.035, 0.045, 0.42, 8, C.chrome, [0.18, 0.10, 0.10], [0, 0, Math.PI / 2 - 0.18]);
      addCyl(turret, 0.035, 0.045, 0.42, 8, C.chrome, [0.18, 0.10, -0.10], [0, 0, Math.PI / 2 - 0.18]);
      sn.radarDish = turret;
      sn.beacon = makeBeacon(C, [0.60, 0.95, 0], 'police');
    },

    street_sweeper: function (g, sn, C) {
      // Compact municipal orange/white cab-over sweeper
      addBox(g, 0.54, 0.54, 0.68, C.orange, [0.38, 0.52, 0]);
      addBox(g, 0.48, 0.26, 0.64, C.glass, [0.44, 0.64, 0]);
      // Rear suction debris hopper
      addBox(g, 0.86, 0.56, 0.72, C.white, [-0.30, 0.54, 0]);
      addBox(g, 0.88, 0.10, 0.74, C.orange, [-0.30, 0.42, 0]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.66, 0.34, 0.22]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.66, 0.34, -0.22]);
      // Twin spinning front-bottom broom brushes
      const brush = new THREE.Group();
      brush.position.set(0.70, 0.12, 0);
      addCyl(brush, 0.22, 0.24, 0.10, 12, C.yellow, [0, 0, 0.26]);
      addCyl(brush, 0.22, 0.24, 0.10, 12, C.yellow, [0, 0, -0.26]);
      addBox(brush, 0.40, 0.04, 0.05, C.dark, [0, 0.06, 0.26]);
      addBox(brush, 0.40, 0.04, 0.05, C.dark, [0, 0.06, -0.26]);
      sn.sweeperBrush = brush;
      sn.beacon = makeBeacon(C, [0.38, 0.80, 0], 'amber');
    },

    garbage_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.white, 1.72, 0.58);
      // Green compactor body + angled rear hopper packer
      addBox(g, 0.96, 0.62, 0.78, C.green, [-0.16, 0.62, 0]);
      addBox(g, 0.38, 0.54, 0.76, C.white, [-0.74, 0.56, 0], [0, 0, -0.24]);
      addBox(g, 0.98, 0.08, 0.80, C.yellow, [-0.16, 0.42, 0]);
      sn.beacon = makeBeacon(C, [0.58, 0.95, 0], 'amber');
    },

    snow_plow: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.orange, 1.66, 0.52);
      // Wide angled yellow curved front snow plow blade
      addBox(g, 0.12, 0.38, 0.98, C.yellow, [0.92, 0.26, 0], [0, 0.24, -0.15]);
      addBox(g, 0.34, 0.08, 0.36, C.iron, [0.76, 0.22, 0]);
      // Rear V-box salt spreader hopper
      addBox(g, 0.96, 0.38, 0.72, C.iron, [-0.28, 0.52, 0]);
      addBox(g, 0.90, 0.12, 0.64, C.white, [-0.28, 0.74, 0]); // road salt
      sn.beacon = makeBeacon(C, [0.52, 0.95, 0], 'amber');
    },

    tow_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.yellow, 1.68, 0.56);
      // Red/yellow flatbed wrecker deck
      addBox(g, 1.06, 0.14, 0.76, C.red, [-0.28, 0.36, 0]);
      // Rear hydraulic A-frame tow boom
      const arm = new THREE.Group();
      arm.position.set(-0.36, 0.48, 0);
      addBox(arm, 0.72, 0.09, 0.09, C.yellow, [-0.28, 0.22, 0.16], [0, 0.18, -0.45]);
      addBox(arm, 0.72, 0.09, 0.09, C.yellow, [-0.28, 0.22, -0.16], [0, -0.18, -0.45]);
      addBox(arm, 0.12, 0.14, 0.12, C.iron, [-0.62, 0.34, 0]); // winch hook
      sn.armPivot = arm;
      sn.beacon = makeBeacon(C, [0.56, 0.95, 0], 'amber');
    },

    armored_van: function (g, sn, C) {
      // Angular dark navy cash-in-transit armored van
      addBox(g, 1.62, 0.68, 0.78, C.navy, [0.0, 0.56, 0]);
      addBox(g, 0.38, 0.32, 0.74, C.navy, [0.64, 0.44, 0], [0, 0, -0.22]);
      // Small recessed armored windshield & slit gun ports
      addBox(g, 0.08, 0.18, 0.58, C.glass, [0.58, 0.74, 0], [0, 0, -0.15]);
      [-0.40, 0.40].forEach(function (z) {
        addBox(g, 0.14, 0.08, 0.03, C.steel, [0.16, 0.68, z]);
        addBox(g, 0.14, 0.08, 0.03, C.steel, [-0.26, 0.68, z]);
      });
      // Reinforced steel ram bumper
      addBox(g, 0.14, 0.18, 0.84, C.iron, [0.84, 0.26, 0]);
      addBox(g, 0.04, 0.08, 0.14, C.headlight, [0.82, 0.42, 0.24]);
      addBox(g, 0.04, 0.08, 0.14, C.headlight, [0.82, 0.42, -0.24]);
      addBox(g, 0.32, 0.08, 0.32, C.iron, [-0.14, 0.94, 0]); // roof hatch
    },

    airport_crash_tender: function (g, sn, C) {
      // Futuristic lime-yellow 6x6 airport fire beast
      addBox(g, 1.78, 0.54, 0.84, C.lime, [0.0, 0.50, 0]);
      addBox(g, 1.30, 0.34, 0.82, C.lime, [-0.22, 0.88, 0]);
      // Sharply sloped panoramic black windshield
      addBox(g, 0.52, 0.42, 0.78, C.glass, [0.58, 0.74, 0], [0, 0, -0.46]);
      // Red emergency stripe
      addBox(g, 1.80, 0.10, 0.86, C.red, [0.0, 0.46, 0]);
      addBox(g, 0.05, 0.09, 0.16, C.headlight, [0.90, 0.38, 0.28]);
      addBox(g, 0.05, 0.09, 0.16, C.headlight, [0.90, 0.38, -0.28]);
      // Roof turret water/foam cannon
      const cannon = new THREE.Group();
      cannon.position.set(0.24, 1.06, 0);
      addCyl(cannon, 0.10, 0.12, 0.14, 8, C.iron, [0, 0.05, 0]);
      addCyl(cannon, 0.045, 0.06, 0.54, 8, C.chrome, [0.24, 0.14, 0], [0, 0, Math.PI / 2 - 0.16]);
      sn.armPivot = cannon;
      sn.beacon = makeBeacon(C, [0.46, 1.06, 0], 'fire');
    },

    // ----------------------- RARE / NOVELTY (10) ---------------------------
    hotdog_mobile: function (g, sn, C) {
      // Chassis plate
      addBox(g, 1.48, 0.12, 0.66, C.red, [0.0, 0.22, 0]);
      // Giant golden-tan toasted hotdog bun (two side halves)
      addCyl(g, 0.20, 0.20, 1.44, 12, C.sand, [0.0, 0.42, 0.18], [0, 0, Math.PI / 2]);
      addCyl(g, 0.20, 0.20, 1.44, 12, C.sand, [0.0, 0.42, -0.18], [0, 0, Math.PI / 2]);
      // Glossy crimson-red frankfurter sausage nestled inside!
      addCyl(g, 0.22, 0.22, 1.66, 14, C.red, [0.0, 0.58, 0], [0, 0, Math.PI / 2]);
      addSphere(g, 0.22, 10, 8, C.red, [0.83, 0.58, 0]);
      addSphere(g, 0.22, 10, 8, C.red, [-0.83, 0.58, 0]);
      // Wavy yellow mustard stripe along the top!
      for (let i = 0; i < 7; i++) {
        const mx = -0.60 + i * 0.20;
        const mz = (i % 2 === 0 ? 1 : -1) * 0.06;
        addBox(g, 0.22, 0.045, 0.055, C.yellow, [mx, 0.80, mz], [0, (i % 2 === 0 ? 0.5 : -0.5), 0]);
      }
      // Small tinted driver bubble windshield
      addSphere(g, 0.18, 10, 8, C.glass, [0.22, 0.72, 0], [1.4, 0.85, 1.0]);
      addBox(g, 0.05, 0.08, 0.12, C.headlight, [0.76, 0.34, 0.22]);
      addBox(g, 0.05, 0.08, 0.12, C.headlight, [0.76, 0.34, -0.22]);
    },

    zamboni: function (g, sn, C) {
      // Boxy white/ice-blue ice resurfacer
      addBox(g, 1.12, 0.54, 0.76, C.white, [0.16, 0.48, 0]);
      addBox(g, 1.14, 0.14, 0.78, C.sky, [0.16, 0.38, 0]);
      // Rear snow conditioner blade box
      addBox(g, 0.38, 0.28, 0.84, C.blue, [-0.56, 0.28, 0]);
      // Elevated rear driver seat & steering wheel
      addBox(g, 0.22, 0.24, 0.28, C.dark, [-0.48, 0.64, 0.14]);
      addCyl(g, 0.02, 0.02, 0.28, 6, C.iron, [-0.30, 0.76, 0.14], [0, 0, 0.35]);
      // Side water tank
      addCyl(g, 0.14, 0.14, 0.64, 10, C.sky, [-0.14, 0.76, -0.20], [0, 0, Math.PI / 2]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.73, 0.52, 0.24]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.73, 0.52, -0.24]);
    },

    tuktuk_taxi: function (g, sn, C) {
      // Compact bright teal/yellow 3-wheeler
      addBox(g, 0.54, 0.42, 0.58, C.teal, [0.36, 0.40, 0]);
      addBox(g, 0.56, 0.12, 0.60, C.yellow, [0.36, 0.28, 0]);
      addBox(g, 0.08, 0.28, 0.54, C.glass, [0.58, 0.70, 0], [0, 0, -0.20]);
      addCyl(g, 0.07, 0.07, 0.06, 10, C.headlight, [0.65, 0.42, 0], [0, 0, Math.PI / 2]);
      // Open rear passenger cabin + bench
      addBox(g, 0.72, 0.26, 0.66, C.teal, [-0.26, 0.32, 0]);
      addBox(g, 0.28, 0.24, 0.58, C.red, [-0.46, 0.52, 0]);
      // Canopy posts + yellow roof
      [[-0.58, -0.28], [0.46, -0.24], [-0.58, 0.28], [0.46, 0.24]].forEach(function (p) {
        addCyl(g, 0.018, 0.018, 0.54, 6, C.chrome, [p[0], 0.74, p[1]]);
      });
      addBox(g, 1.12, 0.07, 0.68, C.yellow, [-0.06, 1.02, 0]);
    },

    double_decker: function (g, sn, C) {
      // Tall iconic crimson-red London two-story bus
      addBox(g, 1.72, 0.52, 0.76, C.red, [0.0, 0.46, 0]);
      addBox(g, 1.72, 0.52, 0.76, C.red, [0.0, 1.00, 0]);
      // Lower & upper deck window bands
      addBox(g, 1.54, 0.24, 0.78, C.glass, [-0.04, 0.56, 0]);
      addBox(g, 1.60, 0.24, 0.78, C.glass, [0.0, 1.04, 0]);
      addBox(g, 0.06, 0.22, 0.64, C.glass, [0.86, 1.04, 0]);
      addBox(g, 0.06, 0.22, 0.64, C.glass, [0.86, 0.54, 0]);
      // Glowing yellow destination board + cream deck band
      addBox(g, 0.06, 0.11, 0.50, C.warmGlow, [0.87, 0.80, 0]);
      addBox(g, 1.74, 0.06, 0.78, C.cream, [0.0, 0.74, 0]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.87, 0.30, 0.26]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.87, 0.30, -0.26]);
      addBox(g, 0.04, 0.08, 0.12, C.taillight, [-0.87, 0.34, 0.26]);
      addBox(g, 0.04, 0.08, 0.12, C.taillight, [-0.87, 0.34, -0.26]);
    },

    hearse_limo: function (g, sn, C) {
      // Long sleek glossy-black classic limousine
      addBox(g, 1.88, 0.28, 0.72, C.dark, [0.0, 0.30, 0]);
      // Elongated rear glass viewing cabin + roof
      addBox(g, 1.24, 0.32, 0.66, C.glass, [-0.26, 0.58, 0]);
      addBox(g, 1.26, 0.06, 0.68, C.dark, [-0.26, 0.76, 0]);
      // Silver landau bars on rear pillars + chrome grille
      [-0.34, 0.34].forEach(function (z) {
        addBox(g, 0.26, 0.04, 0.03, C.chrome, [-0.62, 0.58, z], [0, 0, 0.65]);
      });
      addBox(g, 0.06, 0.18, 0.38, C.chrome, [0.95, 0.32, 0]);
      addBox(g, 0.04, 0.07, 0.12, C.headlight, [0.95, 0.32, 0.25]);
      addBox(g, 0.04, 0.07, 0.12, C.headlight, [0.95, 0.32, -0.25]);
      addBox(g, 0.04, 0.07, 0.12, C.taillight, [-0.95, 0.32, 0.25]);
      addBox(g, 0.04, 0.07, 0.12, C.taillight, [-0.95, 0.32, -0.25]);
    },

    amphibious_duck: function (g, sn, C) {
      // Boat-hull wheeled tour truck with pointed bow
      addBox(g, 1.46, 0.38, 0.78, C.navy, [-0.08, 0.38, 0]);
      addBox(g, 1.48, 0.12, 0.80, C.white, [-0.08, 0.54, 0]);
      // Pointed maritime bow
      addCone(g, 0.42, 0.48, 4, C.white, [0.84, 0.42, 0], [0, Math.PI / 4, -Math.PI / 2]);
      // Open tourist bench rows + striped red/white canopy
      [[-0.64, -0.34], [0.46, -0.34], [-0.64, 0.34], [0.46, 0.34]].forEach(function (p) {
        addCyl(g, 0.018, 0.018, 0.46, 6, C.chrome, [p[0], 0.80, p[1]]);
      });
      addStripedAwning(g, C, -0.10, 1.04, 0, 1.24, 0.78, C.red, C.white, 0);
      // Spinning brass rear propeller!
      const prop = new THREE.Group();
      prop.position.set(-0.86, 0.28, 0);
      addCyl(prop, 0.04, 0.04, 0.08, 8, C.gold, [0, 0, 0], [0, 0, Math.PI / 2]);
      addBox(prop, 0.03, 0.24, 0.05, C.gold, [-0.02, 0, 0]);
      addBox(prop, 0.03, 0.05, 0.24, C.gold, [-0.02, 0, 0]);
      sn.mixerDrum = prop;
    },

    lunar_rover: function (g, sn, C) {
      // Gold foil thermal-blanketed chassis
      addBox(g, 1.38, 0.16, 0.76, C.gold, [0.0, 0.28, 0]);
      addBox(g, 0.42, 0.22, 0.62, C.gold, [0.44, 0.42, 0]); // front battery pack
      // Twin astronaut seats + center console
      addBox(g, 0.26, 0.26, 0.22, C.white, [-0.14, 0.48, 0.20]);
      addBox(g, 0.26, 0.26, 0.22, C.white, [-0.14, 0.48, -0.20]);
      addBox(g, 0.18, 0.20, 0.14, C.iron, [0.16, 0.46, 0]);
      // Vertical stereo camera mast
      addCyl(g, 0.02, 0.02, 0.56, 6, C.chrome, [0.46, 0.76, -0.18]);
      addBox(g, 0.10, 0.10, 0.18, C.white, [0.46, 1.04, -0.18]);
      // Foldable mesh radar dish (scanning!)
      const dish = new THREE.Group();
      dish.position.set(0.32, 0.58, 0.22);
      addCyl(dish, 0.02, 0.02, 0.34, 6, C.chrome, [0, 0.16, 0]);
      addCone(dish, 0.22, 0.12, 12, C.gold, [0.04, 0.38, 0], [0, 0, -1.1]);
      sn.radarDish = dish;
    },

    safari_jeep: function (g, sn, C) {
      // Zebra-striped open-top 4x4!
      const stripes = 7;
      const sl = 1.46 / stripes;
      for (let i = 0; i < stripes; i++) {
        addBox(g, sl * 0.98, 0.34, 0.72, i % 2 === 0 ? C.white : C.dark, [-0.73 + (i + 0.5) * sl, 0.38, 0]);
      }
      // Windshield + tubular roll cage + roof rack
      addBox(g, 0.06, 0.28, 0.66, C.glass, [0.28, 0.68, 0], [0, 0, -0.18]);
      [[-0.58, -0.32], [0.22, -0.32], [-0.58, 0.32], [0.22, 0.32]].forEach(function (p) {
        addCyl(g, 0.022, 0.022, 0.44, 6, C.dark, [p[0], 0.74, p[1]]);
      });
      addBox(g, 0.86, 0.05, 0.68, C.iron, [-0.18, 0.96, 0]);
      addBox(g, 0.24, 0.14, 0.16, C.red, [-0.36, 1.04, 0.16]); // jerrycan
      // Rear-mounted spare tire
      addCyl(g, 0.16, 0.16, 0.10, 12, C.rubber, [-0.78, 0.44, 0], [0, 0, Math.PI / 2]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.74, 0.40, 0.22]);
      addBox(g, 0.04, 0.08, 0.12, C.headlight, [0.74, 0.40, -0.22]);
    },

    mobile_bath_truck: function (g, sn, C) {
      buildKeiTruckBase(g, C, C.white, C.sky, 0.96);
      // White/sky-blue welfare bath module
      addBox(g, 0.96, 0.66, 0.74, C.white, [-0.26, 0.64, 0]);
      addBox(g, 0.98, 0.12, 0.76, C.sky, [-0.26, 0.46, 0]);
      // Tiled blue-and-white bath tub visible on side cutaway
      addBox(g, 0.56, 0.24, 0.78, C.sky, [-0.22, 0.66, 0]);
      addBox(g, 0.48, 0.06, 0.80, C.white, [-0.22, 0.78, 0]);
      // Stainless water heater tank + roof steam vent stack
      addCyl(g, 0.12, 0.12, 0.44, 10, C.chrome, [-0.62, 0.74, 0.20]);
      addCyl(g, 0.045, 0.045, 0.30, 8, C.steel, [-0.14, 1.12, 0]);
    },

    snowcat: function (g, sn, C) {
      addTrackedUndercarriage(g, C, 1.54, 0.25, 0.31, 0.39, C.rubber);
      // Bright crimson-red Arctic cabin
      addBox(g, 1.32, 0.48, 0.72, C.red, [-0.02, 0.58, 0]);
      addBox(g, 1.16, 0.28, 0.68, C.glass, [0.06, 0.72, 0]);
      addBox(g, 1.24, 0.06, 0.72, C.red, [0.02, 0.88, 0]);
      // Roof expedition cargo rack + orange rescue gear + twin spotlights
      addBox(g, 0.88, 0.05, 0.64, C.iron, [-0.12, 0.94, 0]);
      addBox(g, 0.36, 0.14, 0.44, C.orange, [-0.24, 1.02, 0]);
      addCyl(g, 0.05, 0.05, 0.08, 8, C.headlight, [0.52, 0.95, 0.18], [0, 0, Math.PI / 2]);
      addCyl(g, 0.05, 0.05, 0.08, 8, C.headlight, [0.52, 0.95, -0.18], [0, 0, Math.PI / 2]);
    },

    // ----------------------- RALLY / MOTORSPORT (3) ------------------------
    monster_truck: function (g, sn, C) {
      // Exposed tubular chassis & lifted suspension cradle
      addBox(g, 1.24, 0.16, 0.50, C.iron, [0.0, 0.40, 0]);
      // High-lifted aggressive pickup body (electric purple + racing stripe)
      addBox(g, 1.54, 0.32, 0.74, C.purple, [0.0, 0.64, 0]);
      addBox(g, 1.56, 0.08, 0.22, C.yellow, [0.0, 0.80, 0]);
      addBox(g, 0.64, 0.26, 0.66, C.glass, [0.08, 0.90, 0]);
      addBox(g, 0.58, 0.05, 0.66, C.purple, [0.08, 1.04, 0]);
      // Roll bar in bed + roof spotlights
      addCyl(g, 0.028, 0.028, 0.36, 6, C.chrome, [-0.28, 0.92, 0.26]);
      addCyl(g, 0.028, 0.028, 0.36, 6, C.chrome, [-0.28, 0.92, -0.26]);
      addBox(g, 0.05, 0.06, 0.54, C.chrome, [-0.28, 1.10, 0]);
      addBox(g, 0.06, 0.06, 0.38, C.headlight, [-0.26, 1.14, 0]);
      addBox(g, 0.05, 0.08, 0.14, C.headlight, [0.78, 0.64, 0.24]);
      addBox(g, 0.05, 0.08, 0.14, C.headlight, [0.78, 0.64, -0.24]);
    },

    dakar_truck: function (g, sn, C) {
      buildHeavyCabBase(g, C, C.sand, 1.72, 0.56);
      // Aggressive desert-rally angled box fairing
      addBox(g, 1.12, 0.64, 0.80, C.sand, [-0.26, 0.64, 0]);
      addBox(g, 1.14, 0.14, 0.82, C.red, [-0.26, 0.52, 0]);
      addBox(g, 0.44, 0.32, 0.78, C.dark, [-0.64, 0.84, 0], [0, 0, -0.45]); // sloped fairing
      // Front bullbar + rally light pod
      addBox(g, 0.12, 0.24, 0.76, C.dark, [0.88, 0.34, 0]);
      addBox(g, 0.06, 0.08, 0.42, C.headlight, [0.86, 0.46, 0]);
      // Twin roof-mounted spare tires
      addCyl(g, 0.15, 0.15, 0.10, 12, C.rubber, [-0.22, 1.02, 0.18]);
      addCyl(g, 0.15, 0.15, 0.10, 12, C.rubber, [-0.22, 1.02, -0.18]);
    },

    formula_racer: function (g, sn, C) {
      // Ultra-low open-wheel F1 wedge nose & monocoque
      addBox(g, 1.56, 0.16, 0.34, C.red, [0.02, 0.22, 0]);
      addBox(g, 0.62, 0.14, 0.22, C.red, [0.64, 0.19, 0], [0, 0, -0.14]); // wedge nose
      // Sculpted sidepods
      addBox(g, 0.74, 0.20, 0.22, C.red, [-0.14, 0.24, 0.26]);
      addBox(g, 0.74, 0.20, 0.22, C.red, [-0.14, 0.24, -0.26]);
      addBox(g, 0.68, 0.06, 0.76, C.dark, [-0.10, 0.14, 0]); // floor plank
      // Cockpit halo + airbox intake
      addBox(g, 0.34, 0.18, 0.24, C.dark, [-0.08, 0.38, 0]);
      addBox(g, 0.24, 0.24, 0.16, C.red, [-0.26, 0.44, 0]);
      // Wide multi-element front wing
      addBox(g, 0.20, 0.04, 0.88, C.dark, [0.86, 0.12, 0]);
      addBox(g, 0.16, 0.08, 0.04, C.red, [0.86, 0.16, 0.44]);
      addBox(g, 0.16, 0.08, 0.04, C.red, [0.86, 0.16, -0.44]);
      // Tall rear wing
      addBox(g, 0.22, 0.05, 0.74, C.dark, [-0.78, 0.56, 0], [0, 0, 0.14]);
      addBox(g, 0.22, 0.34, 0.04, C.red, [-0.78, 0.42, 0.37]);
      addBox(g, 0.22, 0.34, 0.04, C.red, [-0.78, 0.42, -0.37]);
      addBox(g, 0.04, 0.06, 0.08, C.taillight, [-0.82, 0.22, 0]);
    }
  };

  function markOwnedAndMerge(group, bindEnvFn) {
    group.traverse(function (c) {
      if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    if (MRC.Batcher && typeof MRC.Batcher.mergeGroupByMaterial === 'function') {
      MRC.Batcher.mergeGroupByMaterial(group, null, bindEnvFn);
    }
    group.traverse(function (c) {
      if (c.isMesh && c.geometry && !c.geometry.userData.registryShared) {
        c.geometry.userData.ownedByVehicle = true;
      }
    });
  }

  /**
   * Builds a bespoke procedural vehicle body into `targetSlot` and returns `specialNodes`.
   */
  function buildVehicleBody(schema, targetSlot, engine, MAT) {
    const C = makePalette();
    const key = schema && schema.key ? schema.key : 'formula_racer';
    const staticGroup = new THREE.Group();
    staticGroup.name = 'StaticBody_' + key;
    const specialNodes = {};

    const builder = BUILDERS[key];
    if (builder) {
      builder(staticGroup, specialNodes, C, schema, MAT);
    } else {
      // Fallback distinctive cab-over body using schema color
      const accentHex = (schema && schema.color) ? parseInt(String(schema.color).replace('#', ''), 16) : 0x3B8CFF;
      buildKeiTruckBase(staticGroup, C, mat(isNaN(accentHex) ? 0x3B8CFF : accentHex, 0.27, 0.20), C.steel, 0.88);
    }

    const bindEnv = engine && engine.bindEnvReflection ? engine.bindEnvReflection : null;
    markOwnedAndMerge(staticGroup, bindEnv);
    targetSlot.add(staticGroup);

    // Merge each animated sub-part internally, mark dynamic, and attach cleanly
    Object.keys(specialNodes).forEach(function (k) {
      const node = specialNodes[k];
      if (!node) return;
      markOwnedAndMerge(node, bindEnv);
      node.userData.dynamic = true;
      // Attach wrapper (if any) or node directly to targetSlot
      if (node.userData.wrapper) {
        node.userData.wrapper.userData.dynamic = true;
        targetSlot.add(node.userData.wrapper);
      } else if (!node.parent) {
        targetSlot.add(node);
      } else {
        node.parent.userData.dynamic = true;
      }
    });

    return specialNodes;
  }

  function buildGlbFallbackBody(key, targetSlot, MAT) {
    const P = MRC.Primitives;
    if (key === 'pojangmacha') {
      targetSlot.add(
        P.box(1.18, 0.08, 0.66, MAT.ironDark, [-0.04, 0.22, 0]),
        P.box(1.10, 0.36, 0.62, MAT.chrome, [-0.04, 0.42, 0]),
        P.box(1.26, 0.08, 0.78, MAT.pojangTarp, [0.0, 0.90, 0]),
        P.box(1.28, 0.14, 0.80, MAT.pojangTarp, [0.0, 0.82, 0])
      );
    } else if (key === 'tiller') {
      targetSlot.add(
        P.box(0.56, 0.32, 0.36, MAT.tractorRed, [0.52, 0.32, 0]),
        P.cyl(0.025, 0.03, 0.48, 8, MAT.ironDark, [0.66, 0.62, -0.13]),
        P.box(0.86, 0.28, 0.68, MAT.tillerBlueBed, [-0.48, 0.32, 0])
      );
    } else {
      const paintMap = {
        truck: MAT.truckWhite, yellow: MAT.driftYellowPaint, hatch: MAT.rallyBluePaint,
        pickup: MAT.pickupRedPaint, coupe: MAT.pandaWhitePaint
      };
      const h = key === 'truck' ? 0.68 : 0.34;
      targetSlot.add(
        P.box(1.36, h, 0.62, paintMap[key] || MAT.rallyBluePaint, [0.02, 0.16 + h * 0.5, 0]),
        P.box(0.62, 0.22, 0.54, MAT.glassTint, [0.04, 0.22 + h, 0])
      );
    }
  }

  function getOrCreateWheelFactory(engine, MAT) {
    if (sharedWheelFactory) return sharedWheelFactory;
    const dummyNormFn = function () {
      const c = MRC.Math.makeCanvas(4, 4);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#8080FF';
      ctx.fillRect(0, 0, 4, 4);
      return MRC.Math.toTexture(c, 1, 1, false);
    };
    sharedWheelFactory = MRC.WheelRig.createWheelRigFactory(engine, MAT, dummyNormFn);
    return sharedWheelFactory;
  }

  /**
   * Instantiates ANY of the 56 vehicles (body + wheels + contact AO) cleanly for the 3D Garage Turntable.
   */
  function buildPreviewMesh(schema, engine, MAT, onReady) {
    const root = new THREE.Group();
    root.name = 'Preview_' + (schema ? schema.key : 'unknown');
    const body = new THREE.Group();
    const modelSlot = new THREE.Group();
    body.add(modelSlot);
    root.add(body);

    const glbKey = schema && schema.glbKey ? schema.glbKey : null;
    const cached = MRC.AssetLoader.hasCachedWheels(glbKey);
    if (!cached) {
      if (SUPPORTED_KEYS.includes(schema.key)) {
        buildVehicleBody(schema, modelSlot, engine, MAT);
      } else {
        buildGlbFallbackBody(schema.key, modelSlot, MAT);
      }
    }

    const runningGear = new THREE.Group();
    root.add(runningGear);
    const wf = getOrCreateWheelFactory(engine, MAT);
    const wheels = (!cached && schema && Array.isArray(schema.wheels)) ? schema.wheels : [];
    for (let i = 0; i < wheels.length; i++) {
      const rig = wf.buildWheelCorner(wheels[i], MAT);
      runningGear.add(rig.knuckle);
    }

    if (schema && schema.aoSize) {
      root.add(wf.createChassisContactAO(schema.aoSize[0], schema.aoSize[1], schema.aoSize[2]));
    }

    root.userData.modelSlot = modelSlot;
    if (glbKey && MRC.AssetLoader) {
      MRC.AssetLoader.hydratePreviewSlot(engine, glbKey, modelSlot, function (hasWheels) {
        if (hasWheels) {
          MRC.AssetLoader.disposeStandIn(runningGear);
          runningGear.clear();
        }
        if (onReady) onReady(root);
      });
    }
    return root;
  }

  MRC.SpecialVehicleBuilder = {
    SUPPORTED_KEYS,
    setSharedWheelFactory,
    buildVehicleBody,
    buildPreviewMesh
  };
})(window.MRC);
