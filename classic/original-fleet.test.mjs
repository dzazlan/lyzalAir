import assert from 'node:assert/strict';
import * as THREE from './lib/three.module.min.js';
import {ORIGINAL, buildOriginal, countTriangles} from './original-fleet.js';
import {originalProfile, freshOriginal, stepOriginal, shapeControls, PRESETS} from './original-flight.js';
import {originalLanding, partHit, debrisExpiry, DEBRIS_CAP} from './original-crash.js';
import {ORIGINAL_SOUND} from './original-audio.js';

for (const id of Object.keys(ORIGINAL)) {
  const built = buildOriginal(id);
  const tris = countTriangles(built.scene);
  console.log(id, 'tris', tris);
  assert.ok(tris > 200 && tris < 5000, id + ' triangle count ' + tris);
  assert.ok(built.scene.getObjectByName('Fuselage'));
  assert.ok(built.scene.getObjectByName('Wing'));
  assert.ok(built.animations.some(c => c.name === 'PropSpin'));
  assert.ok(built.animations.some(c => c.name === 'GearRetract'));
  assert.ok(ORIGINAL_SOUND[id], id + ' sound');
  built.scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); } });
}

const spec = ORIGINAL.Hauler4;
const hp = originalProfile(spec);
const p = freshOriginal({grounded: true, throttle: 0});
let t = 0, lifted = false;
for (let i = 0; i < 50 * 40 && !lifted; i++) {
  const r = stepOriginal(p, {roll: 0, pitch: t > 18 ? 0.7 : 0, yaw: 0, throttle: 1, gear: true, flaps: 0.4, brake: 0, assist: true}, hp, 1 / 50);
  t += 1 / 50;
  if (r.lifted) lifted = true;
}
console.log('hauler takeoff', {t, kmh: p.speed * 3.6, lifted, grounded: p.grounded});
assert.ok(lifted && !p.grounded, 'Hauler should lift off');
assert.ok(p.speed * 3.6 > 150 && p.speed * 3.6 < 280, 'take-off speed near the brief');

const air = freshOriginal({grounded: false, speed: 90, alt: 800, pitch: 0.04, throttle: 0.7});
for (let i = 0; i < 50 * 8; i++) stepOriginal(air, {roll: 0.2, pitch: 0, yaw: 0, throttle: 0.7, gear: false, flaps: 0, brake: 0, assist: true}, hp, 1 / 50);
assert.ok(Number.isFinite(air.speed) && air.speed > 20);

const stall = freshOriginal({grounded: false, speed: 28, alt: 600, pitch: 0.4, throttle: 0.1});
for (let i = 0; i < 80; i++) stepOriginal(stall, {roll: 0, pitch: 1, yaw: 0, throttle: 0.1, gear: false, flaps: 0, brake: 0}, hp, 1 / 50);
assert.ok(stall.stalled || stall.aoa > 12);

const tilt = ORIGINAL.Tiltwing, th = originalProfile(tilt);
const hover = freshOriginal({grounded: true, tilt: -80, tiltWant: -80});
let hop = false;
for (let i = 0; i < 50 * 12; i++) {
  const r = stepOriginal(hover, {roll: 0, pitch: 0, yaw: 0, throttle: 1, gear: true, flaps: 0, brake: 0, tilt: -85}, th, 1 / 50);
  if (r.lifted) { hop = true; break; }
}
console.log('tiltwing hover', {hop, thrust: hover.thrust, tilt: hover.tilt});
assert.ok(hop, 'tilt-wing should lift in hover');

const hit = originalLanding(spec, 12, 40, -0.05, true);
assert.ok(hit.gear > 0);
assert.equal(partHit(spec.tune.damage, 'gear', 10), 0);
assert.ok(debrisExpiry(() => 0.5) >= 120 && debrisExpiry(() => 0.5) <= 140);
assert.equal(DEBRIS_CAP, 24);

const ctl = {rollCmd: 0, pitchCmd: 0, elev: 0};
shapeControls(ctl, {x: 0.6, y: -0.4}, 'mixed', 1 / 30, {ok: true, x: 0.5, y: 0.1});
assert.ok(Math.abs(ctl.rollCmd) > 0);
assert.ok(PRESETS.mixed.invert);

console.log('original fleet, flight, crash and preset checks passed');
