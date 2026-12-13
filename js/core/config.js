/**
 * Unified Configuration & Data-Driven Schemas:
 * - Track Spline Waypoints, Sectors, Weather Moods, & 6-Viewpoint Drone Presets
 * - Vehicle and scenery GLB paths
 * - Declarative Vehicle Schemas: uses full 56-vehicle `MRC.VehicleCatalog.CATALOG` when loaded,
 *   with the original 7 Hero Vehicles as built-in fallback.
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  const ROAD_W = 4.35;

  const STAGE_WAYPOINTS = [
    [-42, 1.0,  28], [-34, 0.9,  44], [-14, 1.1,  52],
    [ 14, 2.4,  56], [ 42, 3.4,  52], [ 62, 2.2,  34],
    [ 52, 1.4,  14], [ 36, 1.0,   4], [ 58, 0.75, -14],
    [ 64, 0.75, -24], [ 65, 0.75, -38], [ 48, 2.40, -54],
    [ 22, 5.6, -62], [  2, 7.8, -42], [-18, 9.6, -60],
    [-46, 11.4, -56], [-66, 13.2, -36], [-42, 13.8, -22],
    [-68, 11.2,  -4], [-56, 7.6,  14], [-28, 4.2,  16],
    [-46, 1.8,  22]
  ];

  const SECTORS = [
    { uStart: 0.00, uEnd: 0.14, name: 'S1 VILLAGE',  gravel: false },
    { uStart: 0.14, uEnd: 0.36, name: 'S2 FARMLAND', gravel: false },
    { uStart: 0.36, uEnd: 0.50, name: 'S3 BRIDGE',   gravel: false },
    { uStart: 0.50, uEnd: 0.70, name: 'S4 GRAVEL',   gravel: true  },
    { uStart: 0.70, uEnd: 0.86, name: 'S5 SUMMIT',   gravel: false },
    { uStart: 0.86, uEnd: 1.00, name: 'S6 SAKURA',   gravel: false }
  ];

  const MOODS = [
    { label: 'DAYLIGHT',   bg: 0x9DB8CE, fog: 0xAEC3D4, fogD: 0.0040, sun: 0xFFF3DA, sunI: 1.42, hemi: 0xDCEAF6, hemiI: 0.85, zen: 0x3C6FA8, hor: 0xCBD8E2, low: 0x7E8C94, zenCss: '#3C6FA8', horCss: '#DCE6F0', lowCss: '#5A6258', sunCss: '#FFF8E2', sunY: 0.24, sunOff: [24, 34, 18], roadRough: 0.62, roadEnv: 0.65, exp: 1.02, rain: false, beamOp: 0.14, nightEmissive: 0.35 },
    { label: 'SUNSET',     bg: 0xD27A48, fog: 0xD88856, fogD: 0.0048, sun: 0xFF9C4A, sunI: 1.75, hemi: 0xF0A878, hemiI: 0.62, zen: 0x3A3868, hor: 0xF29452, low: 0x6A4638, zenCss: '#3A3868', horCss: '#F29452', lowCss: '#543A2E', sunCss: '#FFE29A', sunY: 0.44, sunOff: [38, 12, 22], roadRough: 0.44, roadEnv: 1.15, exp: 1.08, rain: false, beamOp: 0.38, nightEmissive: 0.95 },
    { label: 'RAIN NIGHT', bg: 0x0C1320, fog: 0x101826, fogD: 0.0068, sun: 0x6C92CC, sunI: 0.55, hemi: 0x263858, hemiI: 0.58, zen: 0x080D18, hor: 0x1A2842, low: 0x0C121C, zenCss: '#080D18', horCss: '#243B64', lowCss: '#0C121C', sunCss: '#A8CCFF', sunY: 0.32, sunOff: [-22, 28, -16], roadRough: 0.16, roadEnv: 2.10, exp: 1.16, rain: true,  beamOp: 0.74, nightEmissive: 1.65 },
    { label: 'MIST',       bg: 0x7A8C9C, fog: 0x8A9AA8, fogD: 0.0076, sun: 0xDCE8F4, sunI: 0.98, hemi: 0xA8BCCB, hemiI: 0.84, zen: 0x627688, hor: 0x9AAAB8, low: 0x68747C, zenCss: '#627688', horCss: '#A6B6C4', lowCss: '#5C666C', sunCss: '#EEF4FA', sunY: 0.28, sunOff: [18, 30, 20], roadRough: 0.48, roadEnv: 0.90, exp: 0.98, rain: false, beamOp: 0.34, nightEmissive: 0.75 }
  ];

  const DRONE_VIEWPOINTS = [
    { name: 'FRONT',       relAng:  0.12,           dist:  5.8, height:  1.45, fov: 35 },
    { name: 'LEFT',        relAng: -Math.PI * 0.50, dist: 10.5, height:  2.60, fov: 35 },
    { name: 'RIGHT',       relAng:  Math.PI * 0.50, dist: 10.5, height:  2.60, fov: 35 },
    { name: 'REAR',        relAng:  Math.PI,        dist:  5.8, height:  1.85, fov: 37 },
    { name: 'AERIAL NEAR', relAng:  Math.PI + 0.55, dist: 17.5, height:  9.20, fov: 34 },
    { name: 'AERIAL FAR',  relAng:  Math.PI - 0.65, dist: 34.0, height: 20.50, fov: 32 }
  ];

  const MODEL_PATHS = {
    truck:       'assets/models/kei_food_truck.glb',
    yellow:      'assets/models/jdm_yellow_sedan.glb',
    hatch:       'assets/models/rally_blue_hatch.glb',
    pickup:      'assets/models/crimson_pickup.glb',
    coupe:       'assets/models/panda_coupe.glb',
    pojangmacha: 'assets/models/pojangmacha_cart.glb',
    tiller:      'assets/models/power_tiller.glb',
    pine:        'assets/models/blender_pine.glb',
    broadleaf:   'assets/models/blender_broadleaf.glb',
    rock:        'assets/models/blender_rock.glb',
    horse:       'assets/models/blender_horse.glb',
    cow:         'assets/models/blender_cow.glb',
    sheep:       'assets/models/blender_sheep.glb',
    train:       'assets/models/blender_train.glb',
    helicopter:  'assets/models/blender_helicopter.glb',
    combine:     'assets/models/blender_combine.glb',
    tractor:     'assets/models/blender_tractor.glb',
    eventTruck:  'assets/models/blender_event_truck.glb',
    caravan:     'assets/models/blender_caravan.glb'
  };

  /**
   * Built-in Fallback Schema for the Original 7 Hero Vehicles
   * Local Three.js Vehicle Axes: +X = Forward, +Y = Up (Ground = 0), +Z = Right
   */
  const FALLBACK_VEHICLE_SCHEMAS = [
    {
      key: 'truck', glbKey: 'truck', name: 'FOOD TRUCK', color: '#58D6FF',
      latBase: 0.88, startDist: 18.2, baseSpeed: 13.9, targetLo: 11.4, targetHi: 18.6, accel: 5.3,
      aggro: false, driftGain: 0.96, rollGain: 0.16, engineVoice: 'inline',
      aoSize: [2.05, 1.20, 0.08], boostAnchor: [-0.75, 0.16, 0.14],
      headBeams: [[1.60, 0.25], [1.60, -0.25]],
      wheels: [
        { x:  0.48, y: 0.128, z:  0.33, r: 0.128, w: 0.090, steer: true,  style: 'rally_alloy', rim: 'rimSilver', cal: 'caliperRed' },
        { x:  0.48, y: 0.128, z: -0.33, r: 0.128, w: 0.090, steer: true,  style: 'rally_alloy', rim: 'rimSilver', cal: 'caliperRed' },
        { x: -0.38, y: 0.128, z:  0.33, r: 0.128, w: 0.090, steer: false, style: 'rally_alloy', rim: 'rimSilver', cal: 'caliperRed' },
        { x: -0.38, y: 0.128, z: -0.33, r: 0.128, w: 0.090, steer: false, style: 'rally_alloy', rim: 'rimSilver', cal: 'caliperRed' }
      ]
    },
    {
      key: 'yellow', glbKey: 'yellow', name: 'YELLOW GT', color: '#E6B81A',
      latBase: -0.88, startDist: 15.4, baseSpeed: 15.3, targetLo: 12.2, targetHi: 19.6, accel: 5.9,
      aggro: true, driftGain: 1.08, rollGain: 0.12, engineVoice: 'sport',
      aoSize: [1.84, 1.06, 0.00], boostAnchor: [-0.78, 0.13, 0.16], hasBackfire: true,
      headBeams: [[1.48, 0.24], [1.48, -0.24]],
      wheels: [
        { x:  0.44, y: 0.116, z:  0.34, r: 0.116, w: 0.095, steer: true,  camber: 0.12, style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' },
        { x:  0.44, y: 0.116, z: -0.34, r: 0.116, w: 0.095, steer: true,  camber: 0.12, style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' },
        { x: -0.44, y: 0.116, z:  0.34, r: 0.116, w: 0.095, steer: false, camber: 0.06, style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' },
        { x: -0.44, y: 0.116, z: -0.34, r: 0.116, w: 0.095, steer: false, camber: 0.06, style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' }
      ]
    },
    {
      key: 'hatch', glbKey: 'hatch', name: 'BLUE HATCH', color: '#3B8CFF',
      latBase: 0.72, startDist: 12.6, baseSpeed: 15.5, targetLo: 12.4, targetHi: 19.8, accel: 6.1,
      aggro: true, driftGain: 1.12, rollGain: 0.12, engineVoice: 'sport',
      aoSize: [1.72, 1.05, 0.04], boostAnchor: [-0.64, 0.13, 0.15], hasBackfire: true,
      headBeams: [[1.42, 0.24], [1.42, -0.24]],
      wheels: [
        { x:  0.40, y: 0.118, z:  0.34, r: 0.118, w: 0.095, steer: true,  camber: 0.10, style: 'rally_alloy', rim: 'rimGold', cal: 'caliperRed' },
        { x:  0.40, y: 0.118, z: -0.34, r: 0.118, w: 0.095, steer: true,  camber: 0.10, style: 'rally_alloy', rim: 'rimGold', cal: 'caliperRed' },
        { x: -0.38, y: 0.118, z:  0.34, r: 0.118, w: 0.095, steer: false, camber: 0.05, style: 'rally_alloy', rim: 'rimGold', cal: 'caliperRed' },
        { x: -0.38, y: 0.118, z: -0.34, r: 0.118, w: 0.095, steer: false, camber: 0.05, style: 'rally_alloy', rim: 'rimGold', cal: 'caliperRed' }
      ]
    },
    {
      key: 'pickup', glbKey: 'pickup', name: 'CRIMSON PICKUP', color: '#E0483B',
      latBase: -0.72, startDist: 9.8, baseSpeed: 14.5, targetLo: 11.6, targetHi: 19.0, accel: 5.4,
      aggro: false, driftGain: 1.02, rollGain: 0.14, engineVoice: 'inline',
      aoSize: [2.05, 1.16, -0.04], boostAnchor: [-0.88, 0.16, 0.18],
      headBeams: [[1.56, 0.26], [1.56, -0.26]],
      wheels: [
        { x:  0.46, y: 0.140, z:  0.36, r: 0.140, w: 0.105, steer: true,  style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' },
        { x:  0.46, y: 0.140, z: -0.36, r: 0.140, w: 0.105, steer: true,  style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' },
        { x: -0.48, y: 0.140, z:  0.36, r: 0.140, w: 0.105, steer: false, style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' },
        { x: -0.48, y: 0.140, z: -0.36, r: 0.140, w: 0.105, steer: false, style: 'rally_alloy', rim: 'rimBronze', cal: 'caliperRed' }
      ]
    },
    {
      key: 'coupe', glbKey: 'coupe', name: 'AE86 COUPE', color: '#F2EFE6',
      latBase: 0.00, startDist: 7.0, baseSpeed: 15.6, targetLo: 12.4, targetHi: 19.9, accel: 6.0,
      aggro: true, driftGain: 1.20, rollGain: 0.13, engineVoice: 'sport',
      aoSize: [1.72, 1.00, 0.00], boostAnchor: [-0.68, 0.13, 0.16],
      headBeams: [[1.40, 0.22], [1.40, -0.22]],
      wheels: [
        { x:  0.42, y: 0.112, z:  0.32, r: 0.112, w: 0.088, steer: true,  camber: 0.11, style: 'rally_alloy', rim: 'ironDark', cal: 'caliperRed' },
        { x:  0.42, y: 0.112, z: -0.32, r: 0.112, w: 0.088, steer: true,  camber: 0.11, style: 'rally_alloy', rim: 'ironDark', cal: 'caliperRed' },
        { x: -0.42, y: 0.112, z:  0.32, r: 0.112, w: 0.088, steer: false, camber: 0.05, style: 'rally_alloy', rim: 'ironDark', cal: 'caliperRed' },
        { x: -0.42, y: 0.112, z: -0.32, r: 0.112, w: 0.088, steer: false, camber: 0.05, style: 'rally_alloy', rim: 'ironDark', cal: 'caliperRed' }
      ]
    },
    {
      key: 'pojangmacha', glbKey: 'pojangmacha', name: 'STREET STALL', color: '#FF7834',
      latBase: 0.82, startDist: 4.1, baseSpeed: 14.8, targetLo: 11.8, targetHi: 19.3, accel: 5.8,
      aggro: true, driftGain: 1.24, rollGain: 0.19, engineVoice: 'inline',
      aoSize: [1.74, 0.98, 0.02], boostAnchor: [-0.46, 0.13, 0.05],
      steamAnchors: [[0.156, 0.460, -0.097], [-0.106, 0.460, -0.097]],
      headBeams: [[1.44, 0.16], [1.44, -0.16]],
      wheels: [
        { x:  0.534, y: 0.101, z:  0.258, r: 0.101, w: 0.060, steer: true,  style: 'caster_drive' },
        { x:  0.534, y: 0.101, z: -0.258, r: 0.101, w: 0.060, steer: true,  style: 'caster_drive' },
        { x: -0.101, y: 0.175, z:  0.359, r: 0.175, w: 0.056, steer: false, style: 'spoked_rearcar' },
        { x: -0.101, y: 0.175, z: -0.359, r: 0.175, w: 0.056, steer: false, style: 'spoked_rearcar' }
      ]
    },
    {
      key: 'tiller', glbKey: 'tiller', name: 'POWER TILLER', color: '#6CD448',
      latBase: -0.82, startDist: 1.2, baseSpeed: 14.6, targetLo: 11.6, targetHi: 19.1, accel: 6.2,
      aggro: true, driftGain: 1.15, rollGain: 0.14, engineVoice: 'diesel',
      hasTrailer: true, kingpin: [0.1564, 0.1932, 0.0],
      dieselStackTip: [0.662, 0.851, -0.129],
      aoSize: [1.92, 0.92, -0.04], boostAnchor: [0.662, 0.855, -0.129], boostUpward: true,
      headBeams: [[1.52, 0.0]],
      wheels: [
        { x:  0.497, y: 0.170, z:  0.313, r: 0.170, w: 0.083, steer: true,  style: 'agri_vlug' },
        { x:  0.497, y: 0.170, z: -0.313, r: 0.170, w: 0.083, steer: true,  style: 'agri_vlug' },
        { x: -0.524, y: 0.152, z:  0.327, r: 0.152, w: 0.074, steer: false, style: 'trailer_pneumatic', onTrailer: true },
        { x: -0.524, y: 0.152, z: -0.327, r: 0.152, w: 0.074, steer: false, style: 'trailer_pneumatic', onTrailer: true }
      ]
    }
  ];

  const VEHICLE_SCHEMAS = (MRC.VehicleCatalog && Array.isArray(MRC.VehicleCatalog.CATALOG) && MRC.VehicleCatalog.CATALOG.length)
    ? MRC.VehicleCatalog.CATALOG
    : FALLBACK_VEHICLE_SCHEMAS;

  // Additional vehicles use the stable catalog key as their model filename.
  VEHICLE_SCHEMAS.forEach(function (schema) {
    const key = schema.glbKey;
    if (key && !MODEL_PATHS[key]) MODEL_PATHS[key] = 'assets/models/' + key + '.glb';
  });

  MRC.Config = {
    ROAD_W, STAGE_WAYPOINTS, SECTORS, MOODS, DRONE_VIEWPOINTS, MODEL_PATHS, VEHICLE_SCHEMAS
  };
})(window.MRC);
