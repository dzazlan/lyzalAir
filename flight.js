// Lyzal Air Flight Sim, Phase 2 flight helpers ("PhysicsEngine" parts).
// Engine spool-up and reverse, wind with gusts, ground effect, and ILS approach beams (localizer and
// 3-degree glide slope) for every runway end. index.html's physics() and autopilot call these.

export const ENGINE = {
  // seconds for the engine to get ~63% of the way to the throttle setting (jets spool slower than turboprops)
  tauUp: spec => spec.jet ? 3.2 : 1.6, tauDown: spec => spec.jet ? 2.2 : 1.1, idle: spec => spec.jet ? 0.04 : 0.025,
};

// st.eng = { n: 0..1 engine power, rev: 0..1 how far the reversers/props are in reverse }
export function engineStep(st, spec, dt) {
  const e = st.eng || (st.eng = { n: 0, rev: 0 });
  const revTarget = st.rev && st.ground ? 1 : 0;
  e.rev += (revTarget - e.rev) * Math.min(1, dt / 0.9);
  // in reverse, the throttle sets reverse power; going in or out of reverse passes through idle first
  const want = st.engOff || st.engStart > 0 ? 0 : Math.abs(revTarget - e.rev) > 0.15 ? 0 : st.thr;
  const tau = want > e.n ? ENGINE.tauUp(spec) : ENGINE.tauDown(spec);
  e.n += (want - e.n) * Math.min(1, dt / tau);
  return e;
}
// effective power for thrust (idle is a little above zero), signed by reverse
export function enginePower(st, spec) {
  if (st.engOff || st.engStart > 0) return 0;          // engines switched off (or still starting)
  const e = st.eng || { n: st.thr, rev: 0 }, p = ENGINE.idle(spec) + (1 - ENGINE.idle(spec)) * e.n;
  return p * (1 - e.rev) - p * e.rev * 0.55;
}

// wind: steady part from the menu setting plus smooth gusts (stronger wind, bigger gusts; calmer close to the ground)
export function windAt(env, t, agl, out) {
  const kt = env ? env.windKt : 0, from = (env ? env.windFrom : 60) * Math.PI / 180, spd = kt * 0.5144;
  const to = from + Math.PI;
  const shear = Math.min(1, 0.55 + agl / 300);               // slower right at the surface
  out.set(Math.sin(to) * spd * shear, 0, -Math.cos(to) * spd * shear);
  if (kt > 0.5) {
    const g = spd * 0.16;
    out.x += g * (Math.sin(t * 0.71) * 0.6 + Math.sin(t * 1.93 + 1.3) * 0.3 + Math.sin(t * 4.1 + 0.4) * 0.1);
    out.z += g * (Math.sin(t * 0.83 + 2.1) * 0.6 + Math.sin(t * 2.31 + 0.7) * 0.3 + Math.sin(t * 3.7 + 2.9) * 0.1);
    out.y += g * 0.45 * (Math.sin(t * 1.17 + 0.9) * 0.6 + Math.sin(t * 2.9 + 1.7) * 0.4) * Math.min(1, agl / 30);
  }
  return out;
}

// ground effect: within about one wingspan of the surface, less induced drag and a little more lift
export function groundEffect(agl, span) {
  const r = Math.max(0, agl) / span;
  if (r > 1) return { drag: 1, lift: 1 };
  const k = (16 * r) ** 2;
  // A wing close to the surface still has profile drag and nonzero induced drag.
  // Preserve a moderate reduction instead of allowing induced drag to disappear.
  return { drag: 0.55 + 0.45 * k / (1 + k), lift: 1 + 0.06 * Math.max(0, 1 - r * 2) };
}

// ILS: one per runway end. Glide slope aims 300 m past the threshold at 3 degrees.
export function buildILS({ LAYOUT, FND, groundAt, B2T }) {
  const list = [];
  const add = (name, thrX, thrY, hdg, len) => {
    const short = len < 1600, aim = short ? 200 : 300;        // short runways: aim closer to the threshold
    const h = hdg * Math.PI / 180, aimX = thrX + Math.sin(h) * aim, aimY = thrY + Math.cos(h) * aim;
    const p = B2T(aimX, aimY), gy = groundAt(p.x, p.z).y;
    list.push({ name, hdg, thrX, thrY, aimX, aimY, aimY3: gy, short });
  };
  const rw = LAYOUT.runways[0];
  add('Velana runway 36', rw.thr36[0], rw.thr36[1], 0, 3000);
  add('Velana runway 18', rw.thr18[0], rw.thr18[1], 180, 3000);
  for (const F of (Array.isArray(FND) ? FND : [FND]).filter(Boolean)) {
    const h = F.runway.heading, a = h * Math.PI / 180, half = F.runway.length / 2;
    add(F.name + ' runway ' + F.runway.names[0], F.origin_X - Math.sin(a) * half, F.origin_Y - Math.cos(a) * half, h, F.runway.length);
    add(F.name + ' runway ' + F.runway.names[1], F.origin_X + Math.sin(a) * half, F.origin_Y + Math.cos(a) * half, (h + 180) % 360, F.runway.length);
  }
  return list;
}
// where the plane is relative to an ILS: distance to the aim point along the course (m), sideways offset
// (m, + = right of the centreline looking along the landing direction), glide-slope height (m above the aim point)
export function ilsDev(ils, X, Y) {
  const h = ils.hdg * Math.PI / 180, fx = Math.sin(h), fy = Math.cos(h);
  const dx = X - ils.aimX, dy = Y - ils.aimY;
  const along = -(dx * fx + dy * fy);                 // positive before the aim point
  const cross = dx * fy - dy * fx;
  return { along, cross, gsAlt: Math.max(0, along) * Math.tan(3 * Math.PI / 180) };
}
 
// Angles in radians. Separated flow builds faster than it clears.
export function stallStep(previous, alpha, critical, speed, dt) {
  const depth = Math.max(0, Math.min(1, (alpha-critical)*180/Math.PI/6));
  const target = speed > 5 ? depth*depth*(3-2*depth) : 0;
  return previous + (target-previous)*(-Math.expm1(-dt/(target>previous ? .24 : .65)));
}

// Local +Z points forward and +X points left. Sample across the float footprint.
export function wavePose(height, x, z, time, yaw, halfWidth, halfLength) {
  const c=Math.cos(yaw), s=Math.sin(yaw);
  const sample=(l,f)=>height(x+c*l+s*f,z-s*l+c*f,time);
  const a=sample(halfWidth,0), b=sample(-halfWidth,0);
  const bow=sample(0,halfLength), stern=sample(0,-halfLength);
  return { heave:(a+b+bow+stern)/4, roll:Math.atan2(a-b,2*halfWidth),
    pitch:Math.atan2(bow-stern,2*halfLength) };
}
