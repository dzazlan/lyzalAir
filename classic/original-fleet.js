// Original low-poly aircraft for Lyzal Air. Geometry, colours and names are
// original. Proportions follow the attached reference brief. No textures.
import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';

const D2R = Math.PI / 180;
const KG = 786; // mass-ratio to kilograms, matching the existing C-130-class scale

const BRAKE_HEAVY = [[0, 30], [40, 60], [80, 90], [100, 80], [200, 20]];
const BRAKE_TWIN = [[0, 8], [40, 14], [80, 14], [90, 10], [200, 8]];
const BRAKE_SMALL = [[0, 3], [40, 6], [80, 6], [100, 4], [200, 3]];
const BRAKE_LARGE = [[0, 24], [70, 24], [75, 90], [90, 100], [200, 20]];

function tune(o) { return o; }

export const ORIGINAL = {
  Hauler4: {
    label: 'Lyzal Hauler', note: 'Original four-engine turboprop transport',
    original: true, m: 70 * KG, S: 162, span: 40.1, P: 4 * 3200e3, vs1: 100, vs0: 92, vr: 113,
    cd0: 0.032, eye: [0.55, 0.95, 3.9], stand: 'E-4', sound: 'hauler4', spin: 'PropSpin',
    roll: 40, cam: 38, minRunway: 980, length: 28.8, height: 12.1, gearH: 3.43,
    engines: 4, blades: 4, propR: 2.05, colour: 0xb7bec4, accent: 0x4d565c,
    tune: tune({
      maxThrust: 4.0, maxSpeed: 610, stall: 170, takeOff: 210, fullLift: 250, vibrate: 690, critical: 820,
      gearWarn: 350, flapWarn: 330, maxAlt: 8200, throttleRate: 0.5, reverser: 0.4,
      gearDrag: 2.5, flapDrag: 4, spoilers: 0, props: 12, aoaDrag: 15, staticDrag: 0.0037, dynDrag: 1,
      rollEffect: 5, pitchEffect: 2, yawEffect: 1, bankTurn: 0.5, bankMax: 45, slowPitch: 0.42,
      autoRoll: 0.25, autoRollMax: 20, autoPitch: 0.11, autoPitchMax: 5, stallRecover: 2,
      aoaFlight: 2, aoaTake: 7, aoaOpt: 12, aoaMax: 25, flapsFull: 10, aero: 0.028,
      gPos: 3.5, gNeg: -2.5, gPosDelta: 0.04, gNegDelta: 0.038, gPosReduce: -0.7, gNegReduce: 0.57,
      steerMax: 55, brakeCurve: BRAKE_HEAVY, fuelCap: 15000, fuelIdle: 0.25, fuelFull: 1.2,
      health: 100, tilt: false,
      damage: {gear: [35, 95], tip: [10, 0], wing: [15, 0], steep: [20, 25], forward: [40, 65], torn: 23}
    })
  },
  Reefliner: {
    label: 'Lyzal Reefliner', note: 'Original twin turboprop regional plane',
    original: true, m: 20 * KG, S: 61, span: 26.9, P: 2 * 1900e3, vs1: 96, vs0: 81, vr: 116,
    cd0: 0.03, eye: [0.44, 0.48, 2.7], stand: 'T2-7', sound: 'reefliner', spin: 'PropSpin',
    roll: 46, cam: 31, minRunway: 1100, length: 27.2, height: 7.7, gearH: 2.55,
    engines: 2, blades: 6, propR: 1.95, colour: 0xf2f4f5, accent: 0x2f6f86,
    tune: tune({
      maxThrust: 3.5, maxSpeed: 570, stall: 150, takeOff: 215, fullLift: 290, vibrate: 610, critical: 680,
      gearWarn: 330, flapWarn: 340, maxAlt: 7800, throttleRate: 0.5, reverser: 0.3,
      gearDrag: 3.0, flapDrag: 2.4, spoilers: 10, props: 8, aoaDrag: 0, staticDrag: 0.003, dynDrag: 1,
      rollEffect: 2, pitchEffect: 1.5, yawEffect: 1, bankTurn: 0.4, bankMax: 45, slowPitch: 0.42,
      autoRoll: 0.3, autoRollMax: 20, autoPitch: 0.15, autoPitchMax: 5, stallRecover: 2,
      aoaFlight: 0, aoaTake: 7, aoaOpt: 15, aoaMax: 25, flapsFull: 5, aero: 0.028,
      gPos: 3.0, gNeg: -2.0, gPosDelta: 0.05, gNegDelta: 0.05, gPosReduce: -0.9, gNegReduce: 0.9,
      steerMax: 55, brakeCurve: BRAKE_TWIN, fuelCap: 5700, fuelIdle: 0.11, fuelFull: 0.54,
      health: 40, tilt: false,
      damage: {gear: [35, 100], tip: [10, 0], wing: [20, 0], steep: [20, 25], forward: [38, 56], torn: 20}
    })
  },
  Skipper2: {
    label: 'Lyzal Skipper', note: 'Original small twin pusher',
    original: true, m: 4 * KG, S: 28, span: 16.0, P: 2 * 520e3, vs1: 78, vs0: 65, vr: 94,
    cd0: 0.034, eye: [0.32, 0.42, 2.1], stand: 'T2-9', sound: 'skipper2', spin: 'PropSpin',
    roll: 58, cam: 16, minRunway: 620, length: 12.0, height: 4.3, gearH: 2.2,
    engines: 2, blades: 5, propR: 1.15, colour: 0xe8ecee, accent: 0x3d6d62, pusher: true,
    tune: tune({
      maxThrust: 4.4, maxSpeed: 580, stall: 120, takeOff: 175, fullLift: 240, vibrate: 650, critical: 790,
      gearWarn: 320, flapWarn: 300, maxAlt: 6000, throttleRate: 0.5, reverser: 0.5,
      gearDrag: 2.0, flapDrag: 4, spoilers: 8, props: 8, aoaDrag: 15, staticDrag: 0.0024, dynDrag: 1,
      rollEffect: 2, pitchEffect: 0.7, yawEffect: 0.3, bankTurn: 0.2, bankMax: 45, slowPitch: 0.35,
      autoRoll: 0.3, autoRollMax: 20, autoPitch: 0.15, autoPitchMax: 5, stallRecover: 4,
      aoaFlight: 0, aoaTake: 10, aoaOpt: 15, aoaMax: 30, flapsFull: 5, aero: 0.028,
      gPos: 4.5, gNeg: -3.0, gPosDelta: 0.04, gNegDelta: 0.04, gPosReduce: -0.72, gNegReduce: 0.9,
      steerMax: 60, brakeCurve: BRAKE_SMALL, fuelCap: 850, fuelIdle: 0.02, fuelFull: 0.12,
      health: 30, tilt: false,
      damage: {gear: [35, 100], tip: [15, 0], wing: [22, 0], steep: [15, 20], forward: [40, 70], torn: 20}
    })
  },
  Tiltwing: {
    label: 'Lyzal Tiltwing', note: 'Original tilt-wing VTOL',
    original: true, m: 58 * KG, S: 78, span: 33.9, P: 4 * 3800e3, vs1: 100, vs0: 86, vr: 119,
    cd0: 0.034, eye: [0.5, 0.85, 3.6], stand: 'T2-10', sound: 'tiltwing', spin: 'PropSpin',
    roll: 42, cam: 38, minRunway: 420, length: 33.7, height: 10.6, gearH: 3.64,
    engines: 4, blades: 4, propR: 2.6, colour: 0xd5dbe0, accent: 0x5b6770, tilt: true,
    tune: tune({
      maxThrust: 6.8, maxThrustFull: 12.2, maxSpeed: 880, stall: 160, takeOff: 220, fullLift: 320,
      vibrate: 910, critical: 1040, gearWarn: 420, flapWarn: 450, maxAlt: 8500, throttleRate: 1.0, reverser: 0.3,
      gearDrag: 3.0, flapDrag: 1.9, spoilers: 22, props: 10, aoaDrag: 0, staticDrag: 0.0036, dynDrag: 1,
      rollEffect: 4, pitchEffect: 1.7, yawEffect: 1.1, bankTurn: 0.4, bankMax: 40, slowPitch: 0.42,
      autoRoll: 0.25, autoRollMax: 20, autoPitch: 0.13, autoPitchMax: 5, stallRecover: 2,
      aoaFlight: 0, aoaTake: 10, aoaOpt: 15, aoaMax: 30, flapsFull: 5, aero: 0.028,
      gPos: 5.5, gNeg: -3.0, gPosDelta: 0.05, gNegDelta: 0.05, gPosReduce: -0.72, gNegReduce: 0.6,
      steerMax: 55, brakeCurve: BRAKE_HEAVY, fuelCap: 12000, fuelIdle: 0.29, fuelFull: 1.4,
      health: 100, tilt: true, tiltRate: 20, responsive: 3, tiltDrag: 80,
      bladeMax: 1.68, bladeSpeed: 0.9, bladeUntil: 400, bladeRetract: 580,
      damage: {gear: [35, 120], tip: [12, 0], wing: [15, 0], steep: [20, 30], forward: [40, 65], torn: 23}
    })
  },
  Heavy4: {
    label: 'Lyzal Heavy', note: 'Original large four-engine transport',
    original: true, m: 150 * KG, S: 210, span: 42.4, P: 4 * 4100e3, vs1: 112, vs0: 97, vr: 130,
    cd0: 0.03, eye: [0.62, 1.15, 4.4], stand: 'E-5', sound: 'heavy4', spin: 'PropSpin',
    roll: 32, cam: 51, minRunway: 1400, length: 45.7, height: 15.1, gearH: 4.3,
    engines: 4, blades: 8, propR: 2.65, colour: 0xc5ccd1, accent: 0x3f474d,
    tune: tune({
      maxThrust: 4.5, maxSpeed: 780, stall: 180, takeOff: 240, fullLift: 360, vibrate: 820, critical: 940,
      gearWarn: 420, flapWarn: 450, maxAlt: 9000, throttleRate: 0.5, reverser: 0.4,
      gearDrag: 3.0, flapDrag: 1.5, spoilers: 31, props: 11, aoaDrag: 0, staticDrag: 0.004, dynDrag: 1,
      rollEffect: 3, pitchEffect: 1.5, yawEffect: 1, bankTurn: 0.4, bankMax: 45, slowPitch: 0.42,
      autoRoll: 0.2, autoRollMax: 20, autoPitch: 0.1, autoPitchMax: 5, stallRecover: 2,
      aoaFlight: 3, aoaTake: 12, aoaOpt: 18, aoaMax: 25, flapsFull: 5, aero: 0.028,
      gPos: 5.0, gNeg: -3.0, gPosDelta: 0.05, gNegDelta: 0.05, gPosReduce: -0.9, gNegReduce: 0.9,
      steerMax: 55, brakeCurve: BRAKE_LARGE, fuelCap: 60000, fuelIdle: 0.71, fuelFull: 3.55,
      health: 100, tilt: false,
      damage: {gear: [40, 120], tip: [10, 0], wing: [20, 0], steep: [20, 30], forward: [40, 65], torn: 20}
    })
  }
};

const mats = {};
function mat(name, color, extra = {}) {
  const key = name + color + JSON.stringify(extra);
  return mats[key] ||= new T.MeshStandardMaterial({name, color, roughness: extra.rough ?? 0.55, metalness: extra.metal ?? 0.12, side: extra.side || T.FrontSide, transparent: !!extra.transparent, opacity: extra.opacity ?? 1, depthWrite: extra.depthWrite ?? true});
}
function paint(geo, color) {
  const c = new T.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  geo.setAttribute('color', new T.BufferAttribute(a, 3));
  return geo;
}

function mesh(parent, name, geo, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, material);
  m.name = name; m.position.set(x, y, z); parent.add(m); return m;
}

function fuselage(len, rad, colour) {
  const g = new T.CylinderGeometry(rad * 0.72, rad, len * 0.78, 8, 3, false);
  g.rotateX(Math.PI / 2);
  const nose = new T.SphereGeometry(rad * 0.78, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  nose.rotateX(-Math.PI / 2); nose.translate(0, 0, len * 0.39);
  const tail = new T.ConeGeometry(rad * 0.72, len * 0.22, 8);
  tail.rotateX(-Math.PI / 2); tail.translate(0, rad * 0.08, -len * 0.48);
  return mergeGeometries([paint(g, colour), paint(nose, colour), paint(tail, colour)]);
}

function wingGeo(span, root, tip, thick, sweep, dihedral, colour) {
  const half = span / 2, pos = [], idx = [];
  const add = (x, y, z) => { pos.push(x, y, z); return pos.length / 3 - 1; };
  for (const s of [-1, 1]) {
    const y0 = 0, y1 = Math.tan(dihedral * D2R) * half;
    const zLead0 = root * 0.25, zTrail0 = -root * 0.75;
    const zLead1 = zLead0 - Math.tan(sweep * D2R) * half, zTrail1 = zLead1 - tip;
    const a = add(0, y0, zLead0), b = add(s * half, y1, zLead1), c = add(s * half, y1, zTrail1), d = add(0, y0, zTrail0);
    const e = add(0, y0 - thick, zLead0), f = add(s * half, y1 - thick * 0.45, zLead1), g = add(s * half, y1 - thick * 0.45, zTrail1), h = add(0, y0 - thick, zTrail0);
    if (s > 0) idx.push(a, b, c, a, c, d, e, h, g, e, g, f, a, e, f, a, f, b, d, c, g, d, g, h, b, f, g, b, g, c, a, d, h, a, h, e);
    else idx.push(a, c, b, a, d, c, e, f, g, e, g, h, a, b, f, a, f, e, d, g, c, d, h, g, b, c, g, b, g, f, a, h, d, a, e, h);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return paint(geo, colour);
}

function bladeFan(blades, radius, colour) {
  const parts = [];
  for (let i = 0; i < blades; i++) {
    const b = new T.BoxGeometry(radius * 0.12, radius * 0.92, 0.035);
    b.translate(0, radius * 0.48, 0);
    b.rotateZ(i * Math.PI * 2 / blades);
    parts.push(b);
  }
  const hub = new T.CylinderGeometry(radius * 0.12, radius * 0.14, radius * 0.16, 6);
  hub.rotateX(Math.PI / 2);
  parts.push(hub);
  return paint(mergeGeometries(parts), colour);
}

export function countTriangles(root) {
  let n = 0;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry;
    n += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
  });
  return n;
}

export function buildOriginal(id) {
  const s = ORIGINAL[id];
  if (!s) throw Error('Unknown original aircraft ' + id);
  const L = s.length, R = Math.max(0.7, s.height * 0.16), span = s.span, gearH = s.gearH;
  const root = new T.Group(), body = new T.Group();
  root.add(body);
  body.userData.ground_offset_m = gearH;
  const skin = mat('Livery_White', s.colour, {rough: 0.48});
  const dark = mat('Cockpit_Glass', 0x1a2a33, {rough: 0.18, metal: 0.2, transparent: true, opacity: 0.78, depthWrite: false});
  const metal = mat('Metal_Brushed', 0x8b969e, {rough: 0.35, metal: 0.65});
  const tire = mat('Rubber_Tire', 0x1c2124, {rough: 0.92});
  const accent = mat('Accent_Paint', s.accent, {rough: 0.5});
  const clips = [];
  const vcol = new T.MeshStandardMaterial({name: 'Vertex_Skin', vertexColors: true, roughness: 0.52, metalness: 0.1});

  mesh(body, 'Fuselage', fuselage(L, R, s.colour), vcol);
  mesh(body, 'Belly_Fairing', new T.BoxGeometry(R * 1.15, R * 0.28, L * 0.28), accent, 0, -R * 0.72, -L * 0.02);

  const wingY = R * 0.72, wingHost = s.tilt ? new T.Group() : body;
  if (s.tilt) { wingHost.name = 'WingTilt_Pivot'; wingHost.position.set(0, wingY, L * 0.04); body.add(wingHost); }
  const sweep = id === 'Heavy4' ? 15 : id === 'Reefliner' ? 5.5 : id === 'Skipper2' ? 8.6 : id === 'Tiltwing' ? -17 : 0;
  const dihedral = id === 'Hauler4' ? 1.2 : id === 'Skipper2' ? 2.9 : id === 'Tiltwing' ? -2.9 : id === 'Heavy4' ? -5 : 1.2;
  const rootC = id === 'Hauler4' ? 4.95 : id === 'Heavy4' ? 6.3 : id === 'Reefliner' ? 2.7 : id === 'Skipper2' ? 2.0 : 4.53;
  const tipC = id === 'Hauler4' ? 2.64 : id === 'Heavy4' ? 2.7 : id === 'Reefliner' ? 1.5 : id === 'Skipper2' ? 0.46 : 1.39;
  const wing = mesh(wingHost, 'Wing', wingGeo(span, rootC, tipC, Math.max(0.16, R * 0.16), sweep, dihedral, s.colour), vcol, 0, s.tilt ? 0 : wingY, s.tilt ? 0 : L * 0.02);
  wing.userData.section = 'body';

  const surf = (parent, name, w, h, d, x, y, z) => {
    const p = new T.Group(); p.name = name + '_Pivot'; p.position.set(x, y, z); parent.add(p);
    mesh(p, name, new T.BoxGeometry(w, h, d), accent);
    return p;
  };
  surf(wingHost, 'Aileron_L', span * 0.12, 0.06, rootC * 0.28, span * 0.36, (s.tilt ? 0 : wingY) - 0.02, -rootC * 0.55);
  surf(wingHost, 'Aileron_R', span * 0.12, 0.06, rootC * 0.28, -span * 0.36, (s.tilt ? 0 : wingY) - 0.02, -rootC * 0.55);
  surf(wingHost, 'Flap_L', span * 0.16, 0.06, rootC * 0.32, span * 0.18, (s.tilt ? 0 : wingY) - 0.03, -rootC * 0.58);
  surf(wingHost, 'Flap_R', span * 0.16, 0.06, rootC * 0.32, -span * 0.18, (s.tilt ? 0 : wingY) - 0.03, -rootC * 0.58);

  const tailZ = -L * 0.42, finH = s.height * 0.42;
  if (id === 'Reefliner' || id === 'Heavy4') {
    mesh(body, 'Stabilizer_V', new T.BoxGeometry(0.16, finH, L * 0.12), skin, 0, R + finH * 0.45, tailZ);
    mesh(body, 'Stabilizer_H', new T.BoxGeometry(span * 0.28, 0.1, L * 0.09), skin, 0, R + finH * 0.92, tailZ - L * 0.02);
    surf(body, 'Elevator_L', span * 0.12, 0.06, L * 0.04, span * 0.08, R + finH * 0.92, tailZ - L * 0.07);
    surf(body, 'Elevator_R', span * 0.12, 0.06, L * 0.04, -span * 0.08, R + finH * 0.92, tailZ - L * 0.07);
  } else {
    mesh(body, 'Stabilizer_V', new T.BoxGeometry(0.14, finH, L * 0.11), skin, 0, R * 0.7 + finH * 0.4, tailZ);
    mesh(body, 'Stabilizer_H', new T.BoxGeometry(span * 0.26, 0.09, L * 0.08), skin, 0, R * 0.35, tailZ);
    surf(body, 'Elevator_L', span * 0.11, 0.05, L * 0.035, span * 0.07, R * 0.35, tailZ - L * 0.05);
    surf(body, 'Elevator_R', span * 0.11, 0.05, L * 0.035, -span * 0.07, R * 0.35, tailZ - L * 0.05);
  }
  surf(body, 'Rudder', 0.08, finH * 0.7, L * 0.045, 0, R * 0.7 + finH * 0.35, tailZ - L * 0.06);

  mesh(body, 'Window_Glass', new T.BoxGeometry(R * 1.15, R * 0.38, L * 0.08), dark, 0, R * 0.42, L * 0.34);
  const stripe = mesh(body, 'Cheatline', new T.BoxGeometry(R * 2.02, R * 0.08, L * 0.7), accent, 0, R * 0.05, 0);

  const engineX = s.engines === 4 ? [span * 0.16, span * 0.32] : [span * 0.22];
  const spinTracks = [];
  let ei = 0;
  for (const side of [1, -1]) {
    for (const x0 of engineX) {
      const x = side * x0, label = (side > 0 ? 'L' : 'R') + (engineX.length > 1 ? (x0 === engineX[0] ? '1' : '2') : '');
      const z = s.pusher ? -rootC * 0.15 : L * 0.06;
      const nac = mesh(wingHost, 'Nacelle_' + label, new T.CylinderGeometry(R * 0.28, R * 0.32, R * 1.5, 7), skin, x, (s.tilt ? -R * 0.15 : wingY - R * 0.35), z);
      nac.rotation.x = Math.PI / 2;
      const prop = new T.Group();
      prop.name = 'Prop_' + label;
      prop.position.set(x, s.tilt ? -R * 0.15 : wingY - R * 0.35, z + (s.pusher ? -R * 0.85 : R * 0.85));
      wingHost.add(prop);
      mesh(prop, 'PropSpin_' + label, bladeFan(s.blades, s.propR, 0x2a3136), metal);
      spinTracks.push(new T.NumberKeyframeTrack(prop.name + '.rotation[z]', [0, 1], [0, Math.PI * 2 * (side > 0 ? 1 : -1)]));
    }
  }
  clips.push(new T.AnimationClip('PropSpin', 1, spinTracks));
  if (s.tilt) clips.push(new T.AnimationClip('WingTilt', 4.5, [new T.NumberKeyframeTrack('WingTilt_Pivot.rotation[x]', [0, 4.5], [0, -Math.PI / 2])]));

  const gear = new T.Group(); gear.name = 'Gear_Pivot'; body.add(gear);
  const wheels = id === 'Skipper2' ? [[0, L * 0.28, 0.23], [R * 0.95, -L * 0.06, 0.31], [-R * 0.95, -L * 0.06, 0.31]]
    : id === 'Tiltwing' ? [[0.45, L * 0.3, 0.43], [-0.45, L * 0.3, 0.43], [R * 1.05, -L * 0.04, 0.5], [-R * 1.05, -L * 0.04, 0.5], [R * 1.05, -L * 0.12, 0.5], [-R * 1.05, -L * 0.12, 0.5]]
    : id === 'Heavy4' ? [[0.4, L * 0.32, 0.5], [-0.4, L * 0.32, 0.5], [R * 1.1, 0.1, 0.58], [-R * 1.1, 0.1, 0.58], [R * 1.1, -0.5, 0.58], [-R * 1.1, -0.5, 0.58], [R * 1.1, -1.1, 0.58], [-R * 1.1, -1.1, 0.58]]
    : [[0.28, L * 0.3, 0.4], [-0.28, L * 0.3, 0.4], [R * 1.05, -L * 0.05, 0.55], [-R * 1.05, -L * 0.05, 0.55], [R * 1.2, -L * 0.05, 0.55], [-R * 1.2, -L * 0.05, 0.55]];
  for (const [x, z, r] of wheels) {
    mesh(gear, 'Gear_Strut', new T.CylinderGeometry(0.06, 0.07, gearH - r, 5), metal, x, -gearH + r + (gearH - r) / 2, z);
    const w = mesh(gear, 'Wheel', new T.CylinderGeometry(r, r, r * 0.55, 8), tire, x, -gearH + r, z);
    w.rotation.z = Math.PI / 2;
  }
  clips.push(new T.AnimationClip('GearRetract', 3, [new T.NumberKeyframeTrack('Gear_Pivot.position[y]', [0, 3], [0, gearH * 0.78])]));

  const interior = new T.Group(); interior.name = 'Cabin_Interior'; body.add(interior);
  mesh(interior, 'Cabin_Floor', new T.BoxGeometry(R * 1.5, 0.08, L * 0.55), mat('Cabin_Panel', 0xcbd3d6, {rough: 0.75}), 0, -R * 0.35, -L * 0.02);
  mesh(body, 'Airframe', new T.BoxGeometry(R * 0.2, R * 0.2, L * 0.2), skin, 0, 0, 0).visible = false;

  return {
    scene: root,
    animations: clips,
    seats: [[0.35, -R * 0.1, L * 0.28], [-0.35, -R * 0.1, L * 0.28]],
    livBox: null
  };
}

export function ensureOriginalStand(layout) {
  if (!layout?.stands) return;
  if (!layout.stands.some(s => s.id === 'E-5')) {
    layout.stands.push({id: 'E-5', x: 345, y: -1530, heading_deg: 90, class: 'B'});
  }
}
