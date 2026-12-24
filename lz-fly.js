// The Lyzal Air planes in the air and on their wheels. The flight model is lz-handling.js, taken unchanged from Lyzal Air;
// this file adds the runways, easy handling, the autopilot and what counts as a landing. No pictures in here, so tests can fly it.
import {profile, stepFlight} from './lz-handling.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const D = Math.PI / 180, G = 9.81;
export const GLIDE = Math.tan(3.5 * D);   // the same slope as the dots that ui-guide.js draws

// a runway from data/runways.json, seen from the end one lands or starts at (0 or 1)
export function runwayEnd(r, e) {
  const [x0, z0, x1, z1] = e ? [r.X1, r.Z1, r.X0, r.Z0] : [r.X0, r.Z0, r.X1, r.Z1];
  const len = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / len, dz = (z1 - z0) / len, aim = Math.min(300, len * .2);
  return {r, e, len, wid: Math.max(r.wid, 30), dx, dz, x0, z0, X: (x0 + x1) / 2, Z: (z0 + z1) / 2,
    hdg: Math.atan2(dx, -dz), aimX: x0 + dx * aim, aimZ: z0 + dz * aim, aim};
}
// the end that faces the wind. windFrom: compass direction in radians
export const bestEnd = (r, windFrom) => {
  const a = runwayEnd(r, 0);
  return Math.cos(a.hdg - windFrom) >= 0 ? a : runwayEnd(r, 1);
};
// along: metres still to go to the aim point; dev: metres to the right of the centre line
export const locate = (w, X, Z) => {
  const x = X - w.aimX, z = Z - w.aimZ;
  return {along: -(x * w.dx + z * w.dz), dev: x * -w.dz + z * w.dx};
};

// world: ground(X,Z) -> {y, land, strip}; hit(X,Y,Z) -> something solid or null
export function lyzalSim(world) {
  const S = {X: 0, Y: 0, Z: 0, V: 0, vs: 0, hdg: 0, trk: 0, pitch: 0, bank: 0, thr: 0, flaps: 0, gear: 1, grounded: true, aloft: false,
    agl: 0, ail: 0, ele: 0, rud: 0, spin: 0, spool: 0, stalled: false, dead: '', auto: false, level: 'easy', from: null, to: null, leg: '',
    event: '', land: null, t: 0, along: 1e9, dev: 0, dist: 0, spd: 0, hand: false, windFrom: 1};
  let h = null, spec = null, p = null, gearY = 2, airT = 0;

  S.load = m => {spec = {wingY: m.jet ? -m.gearH * .28 : m.gearH * .3, ...m}; h = profile(spec, m.model); if (m.jet) h.brake = 4.2;   // the island runways are short for them
    gearY = m.gearH; S.h = h; S.approach = h.stall * 1.32};
  const fresh = o => ({speed: 0, heading: 0, track: 0, pitch: 0, bank: 0, climb: 0, throttle: 0, rollV: 0, pitchV: 0, grounded: true, alt: 0, stalled: false, ...o});
  const show = () => {S.V = p.speed; S.hdg = wrap(-p.heading); S.trk = wrap(-p.track); S.pitch = p.pitch; S.bank = p.bank; S.thr = p.throttle;
    S.grounded = p.grounded; S.vs = p.speed * Math.sin(p.climb); S.climb = p.climb; S.stalled = p.stalled};

  // on the runway, ready to go
  S.stand = w => {
    S.from = w; S.X = w.x0 + w.dx * Math.min(45, spec.span * .9); S.Z = w.z0 + w.dz * Math.min(45, spec.span * .9);
    S.Y = world.ground(S.X, S.Z).y + gearY; p = fresh({heading: -w.hdg, track: -w.hdg});
    Object.assign(S, {gear: 1, flaps: .3, aloft: false, dead: '', leg: '', event: '', land: null, t: 0, agl: 0, wantFlaps: .3}); airT = 0; show(); aim();
  };
  // on the way down, so many metres before the runway
  S.final = (w, dist) => {
    S.to = w; S.X = w.aimX - w.dx * dist; S.Z = w.aimZ - w.dz * dist; S.Y = dist * GLIDE + world.ground(w.aimX, w.aimZ).y + gearY;
    const v = dist > 5000 ? h.stall * 1.65 : S.approach;
    p = fresh({speed: v, heading: -w.hdg, track: -w.hdg, grounded: false, climb: -3.5 * D, throttle: .3, alt: S.Y});
    p.pitch = p.climb + h.slowNose * .6;
    Object.assign(S, {gear: dist > 7000 ? 0 : 1, flaps: .5, aloft: true, dead: '', leg: 'final', event: '', land: null, wantFlaps: .5}); airT = 99; show(); aim();
  };

  const aim = () => {
    const w = S.to; S.agl = Math.max(0, S.Y - gearY - world.ground(S.X, S.Z).y);
    if (!w) {S.along = 1e9; S.dev = 0; S.dist = 0; return}
    const l = locate(w, S.X, S.Z); S.along = l.along; S.dev = l.dev; S.dist = Math.hypot(S.X - w.aimX, S.Z - w.aimZ);
  };

  // ---------- where the autopilot would go now: climb angle, bank and speed
  const FIX = () => spec.jet ? 13000 : 9500;
  const guide = () => {
    const w = S.to, v = Math.max(p.speed, 40), o = {gam: 0, phi: 0, spd: h.top * .62}, fix = FIX();
    const jet = spec.jet, cruise = w ? clamp(S.total * .045, 500, jet ? 2600 : 1700) : 900;
    const steer = trk => clamp(1.25 * wrap(trk - S.trk), -30 * D, 30 * D);
    if (!w) {o.gam = clamp((cruise - S.agl) / (v * 7), -5 * D, 9 * D); return o}
    const ground = world.ground(w.aimX, w.aimZ).y + gearY, off = Math.abs(wrap(w.hdg - S.trk));
    if (S.leg !== 'final') {
      const fx = w.aimX - w.dx * fix, fz = w.aimZ - w.dz * fix, d = Math.hypot(fx - S.X, fz - S.Z);
      if (d < 2600 || (S.along > fix * .55 && S.along < fix * 1.5 && Math.abs(S.dev) < S.along * .22 && off < 1.2)) S.leg = 'final';
      else {
        o.phi = steer(Math.atan2(fx - S.X, -(fz - S.Z)));
        const alt = Math.min(cruise, fix * GLIDE + Math.max(0, d - 3000) * .06);
        o.gam = clamp((alt - (S.Y - ground)) / (v * 7), -5 * D, 9 * D);
        o.spd = d < 9000 ? h.stall * 1.9 : h.top * .62; return o;
      }
    }
    if (S.along < -w.len * .5 && S.agl > 25) {S.leg = 'round'; return o}
    // on the line: the further off it, the steeper back to it
    o.phi = clamp(steer(w.hdg - clamp(S.dev / Math.max(700, v * 13), -.8, .8)), -28 * D, 28 * D);
    const want = Math.max(0, S.along) * GLIDE, high = S.Y - ground - want;
    o.gam = clamp(-Math.atan(GLIDE) * (S.along > 0 ? 1 : .3) - high / (v * 5), -7 * D, high < -30 ? 4 * D : 0);
    o.spd = S.along > 6500 ? h.stall * 1.65 : S.approach;
    return o;
  };

  // u: x right, y pull, rud right (-1..1), thr 0..1, flaps 0..1 or null while they look after themselves
  S.step = (dt, u) => {
    if (S.dead || !p) return;
    S.t += dt; S.event = ''; aim();
    const easy = S.level !== 'real', g = guide(), hands = Math.abs(u.x) < .05 && Math.abs(u.y) < .05, v = p.speed;
    const near = S.to && S.aloft && S.leg === 'final' && S.along < 9000;
    const inCone = near && S.along > -400 && Math.abs(S.dev) < 60 + S.along * .14 && Math.abs(wrap(S.trk - S.to.hdg)) < .5;
    let gam, phi, thr = u.thr, yaw = -u.rud, roll, pull = 0, brake = 0;

    // ---------- wheels and flaps mind themselves
    const gearDown = p.grounded || (S.to && S.aloft && S.dist < 8500 && S.agl < 750) || (S.agl < 45 && airT < 6);
    S.gear = clamp(S.gear + (gearDown ? 1 : -1) * dt / 5, p.grounded ? 1 : 0, 1);
    S.wantFlaps = u.flaps ?? (p.grounded && !S.aloft ? .3 : !S.aloft || airT < 9 && S.agl < 160 ? .3 : near && v < h.stall * 2.1 ? (S.along < 5200 ? 1 : .5) : 0);
    S.flaps += clamp(S.wantFlaps - S.flaps, -dt / 6, dt / 6);

    if (p.grounded) {
      const w = S.aloft ? S.to || S.from : S.from, straight = w && Math.abs(wrap(S.hdg - w.hdg)) < .5;
      if (S.auto) thr = S.aloft ? 0 : 1;
      if (straight && Math.abs(u.x) < .05 && (easy || S.auto)) {   // hands off it stays on the centre line
        const l = locate(w, S.X, S.Z), want = w.hdg - clamp(l.dev * .02, -.12, .12);
        yaw = clamp(-wrap(want - S.hdg) * 2.5, -.5, .5) - u.rud;
      }
      brake = thr < .03 ? 1 : 0; roll = u.x;
      const up = v > h.rotation * (S.auto ? .98 : 1.1);
      pull = !easy && !S.auto ? u.y : !S.aloft && thr > .4 && (up || u.y > .06 && v > h.rotation * .9) ? .8 : 0;
    } else {
      airT += dt;
      if (S.auto) {gam = g.gam; phi = g.phi}
      else if (easy) {
        const ex = q => q * (.45 + .55 * Math.abs(q));
        gam = u.y > 0 ? ex(u.y) * 14 * D : ex(u.y) * 12 * D; phi = ex(u.x) * 42 * D;
        if (hands && inCone && v < h.stall * 2.3) {gam = g.gam; phi = g.phi}   // lined up and hands off: it follows the dots down
        else if (hands && airT < 25 && thr > .6 && S.agl < 350) gam = 6 * D;   // just off the ground it climbs away by itself
      }
      if (S.auto || easy) {
        if (!S.auto) phi = clamp(phi, -(8 * D + S.agl * .02), 8 * D + S.agl * .02);
        {const m = .75 * Math.asin(clamp((S.agl + gearY + spec.wingY - .6) / (spec.span * .48), .02, 1)); phi = clamp(phi, -m, m)}   // no steeper than the wing tips allow
        if (v < h.stall * 1.12) gam = Math.min(gam, -3 * D + S.agl * 0);
        if (S.agl < 24 && gam < 0) gam = Math.max(gam, -Math.atan((.55 + S.agl * .17) / Math.max(v, 30)));   // the last metres
        const lift = clamp((v - h.stall * (1 - .15 * S.flaps)) / (h.fullLift - h.stall * (1 - .15 * S.flaps)), 0, 1);
        pull = clamp((gam + h.slowNose * (1 - lift) - p.pitch) * 7 + (gam - p.climb) * 2, -1, 1);
        roll = clamp((phi - p.bank) * 3.2, -1, 1);
      } else {pull = u.y; roll = u.x}
      if (S.auto) {
        const drag = h.acceleration * (v / h.top) ** 2 * (1 + S.gear * h.gearDrag + S.flaps * h.flapDrag);
        thr = clamp((clamp((g.spd - v) * .22, -1.6, 2.2) + drag + G * Math.sin(p.climb)) / h.acceleration, 0, 1);
        if (S.agl < 7 && near) thr = 0;
        if (airT < 10 && !near) thr = 1;
      }
    }
    S.guide = g; S.lined = !!inCone; S.want = thr; S.ail += (roll - S.ail) * Math.min(1, dt * 9); S.ele += (pull - S.ele) * Math.min(1, dt * 9); S.rud += (-yaw - S.rud) * Math.min(1, dt * 9);
    S.spool += (Math.max(.24, thr) - S.spool) * Math.min(1, dt * .8);

    const gr = world.ground(S.X, S.Z);
    p.alt = S.Y;
    const r = stepFlight(p, {roll, pitch: pull, yaw, throttle: thr, brake, flaps: S.flaps, gear: S.gear > .5, assist: easy, surfaceDrag: p.grounded && !gr.strip ? 1.6 : 0}, h, dt);
    if (r.lifted) {S.event = 'liftoff'; if (!S.aloft) airT = 0; S.aloft = true; S.bounced = (S.bounced || 0) + 1}
    const c = -p.track; S.X += Math.sin(c) * r.flat * dt; S.Z -= Math.cos(c) * r.flat * dt; S.Y += r.vertical * dt; show();

    // ---------- what lies below
    const n = world.ground(S.X, S.Z), low = n.y + gearY;
    if (p.grounded) {
      S.Y += (low - S.Y) * Math.min(1, dt * 12);
      if (!n.land) {S.dead = 'sea'; return}
      if (S.aloft && v < 1.2) {S.event = 'stopped'}
    } else if (S.Y <= low) {
      if (!n.land) {S.dead = 'sea'; return}
      const sink = -r.vertical;
      if (sink > (easy ? 7.5 : 5) || Math.abs(p.bank) > .42 || p.pitch < -.16) {S.dead = 'hard'; return}
      p.grounded = true; p.climb = 0; S.Y = low; S.event = 'touchdown';
      const w = S.to, l = w && locate(w, S.X, S.Z);
      S.land = {sink, speed: v, strip: !!n.strip, dev: l ? l.dev : 0, past: l ? -l.along : 0, on: !!w && Math.abs(l.dev) < w.wid && -l.along > -w.aim - 40 && -l.along < w.len - w.aim, auto: S.auto};
      show();
    }
    // a wing that reaches the ground before the wheels
    if (!p.grounded && n.land && S.agl < spec.span * .5 && S.Y + spec.wingY - Math.abs(Math.sin(p.bank)) * spec.span * .48 < n.y) {S.dead = 'wing'; return}
    if (!(p.grounded && n.strip) && S.Y < 130 && world.hit(S.X, S.Y - 1, S.Z)) S.dead = 'wall';
  };
  S.total = 0;
  S.trip = (from, to) => {S.to = to; S.total = to ? Math.hypot(from.X - to.X, from.Z - to.Z) : 0; S.stand(from)};
  return S;
}
// how good was it, out of 100
export function marks(l, w) {
  const soft = clamp(1.2 - l.sink / 4.2, 0, 1), mid = clamp(1.1 - Math.abs(l.dev) / (w.wid * .45), 0, 1), spot = clamp(1.15 - Math.abs(l.past - 60) / 420, 0, 1);
  return {total: Math.round((soft * 50 + mid * 28 + spot * 22) * (l.on ? 1 : .5)), soft, mid, spot};
}
