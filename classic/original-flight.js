// Original arcade-realistic flight model for the new Lyzal Air aircraft.
// Numbers follow the attached reference brief. Speeds in the tuning tables are
// km/h; this integrator works in m/s. Fixed inner step is 1/50 s.
export const PHYS_DT = 1 / 50;
export const KMH = 1 / 3.6;
const G = 9.81, D2R = Math.PI / 180;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const sat = x => clamp(x, 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
const toward = (x, t, d) => x + clamp(t - x, -d, d);
const ease = (x, t, rate, dt) => x + (t - x) * (1 - Math.exp(-rate * dt));

export const PRESETS = Object.freeze({
  beginner: {rollSrc: 'tilt', rollOut: 'angle', rollSens: 0.7, rollSmooth: 0.5, pitchSrc: 'tilt', pitchOut: 'elevation', pitchSens: 0.25, pitchSmooth: 0.5, invert: true},
  preset1: {rollSrc: 'tilt', rollOut: 'angle', rollSens: 0.7, rollSmooth: 0.3, pitchSrc: 'tilt', pitchOut: 'rate', pitchSens: 1.0, pitchSmooth: 0.25, invert: true},
  joystick: {rollSrc: 'joystick', rollOut: 'rate', rollSens: 1.0, rollSmooth: 1.0, pitchSrc: 'joystick', pitchOut: 'rate', pitchSens: 0.8, pitchSmooth: 0.25, invert: true},
  mixed: {rollSrc: 'tilt', rollOut: 'angle', rollSens: 0.7, rollSmooth: 0.2, pitchSrc: 'joystick', pitchOut: 'rate', pitchSens: 0.8, pitchSmooth: 0.25, invert: true}
});

export function originalProfile(spec) {
  const t = spec.tune;
  return {
    original: true,
    mass: spec.m,
    top: t.maxSpeed * KMH,
    stall: t.stall * KMH,
    rotation: (t.takeOff || t.stall * 1.24) * KMH,
    fullLift: t.fullLift * KMH,
    shake: t.vibrate * KMH,
    breakSpeed: t.critical * KMH,
    gearWarn: t.gearWarn * KMH,
    flapWarn: t.flapWarn * KMH,
    acceleration: t.maxThrust,
    dyn: t.maxThrust / Math.pow(t.maxSpeed * KMH, 3),
    gUp: t.gPos,
    gDown: -t.gNeg,
    rollRate: t.rollEffect * 8 * D2R,
    pitchRate: t.pitchEffect * 7 * D2R,
    slowNose: 8 * D2R,
    gearDrag: t.gearDrag,
    flapDrag: t.flapDrag,
    spoilerDrag: t.spoilers,
    brake: 2.8,
    reverse: t.reverser,
    ceiling: t.maxAlt,
    wheelbase: spec.span * 0.42,
    tune: t
  };
}

export function freshOriginal(o = {}) {
  return {
    speed: 0, heading: 0, track: 0, pitch: 0, bank: 0, climb: 0, throttle: 0,
    rollV: 0, pitchV: 0, grounded: true, alt: 0, stalled: false,
    thrust: 0, aoa: 0, g: 1, gRed: 0, tilt: 0, tiltWant: 0, gear: 1, gearWant: 1,
    flaps: 0, rpm: 0, engines: 1, fuel: 1, health: 100, brakeCurve: 0,
    elev: 0, rollCmd: 0, pitchCmd: 0, acc: 0, blade: 0, hover: 0,
    ...o
  };
}

function aoaFactor(aoa, t) {
  if (aoa < t.aoaTake) return 0.65 * sat((aoa - t.aoaFlight) / Math.max(0.2, t.aoaTake - t.aoaFlight));
  if (aoa < t.aoaOpt) return 0.65 + 0.35 * sat((aoa - t.aoaTake) / Math.max(0.2, t.aoaOpt - t.aoaTake));
  return 1 - 0.3 * sat((aoa - t.aoaOpt) / Math.max(0.2, t.aoaMax - t.aoaOpt));
}

function liftFactor(speedKmh, aoa, alt, flaps, t, lostWing) {
  if (lostWing || aoa >= t.aoaMax) return 0;
  const af = aoaFactor(aoa, t);
  const v0 = t.stall * 0.5;
  const s1 = sat((speedKmh - v0) / Math.max(1, t.takeOff - v0));
  const s2 = sat((speedKmh - v0) / Math.max(1, t.fullLift - v0));
  const thin = 1 - sat((alt - t.maxAlt) / 1000);
  const p = s1 * s2 * thin;
  const flapsIdx = flaps * t.flapsFull;
  const flapsFactor = t.flapsFull - flapsIdx < 1 ? 1 : 1 - 0.5 * Math.pow(0.4, t.flapsFull - flapsIdx);
  if (p < 1) {
    const e = 0.2 + 2.8 * Math.min(af, 1);
    return (1 - Math.pow(1 - p, e)) * flapsFactor;
  }
  return (aoa <= t.aoaOpt ? p : af) * flapsFactor;
}

function brakeEffect(speedKmh, curve) {
  if (!curve || !curve.length) return 30;
  if (speedKmh <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    if (speedKmh <= curve[i][0]) {
      const a = curve[i - 1], b = curve[i], u = (speedKmh - a[0]) / Math.max(1e-3, b[0] - a[0]);
      return lerp(a[1], b[1], u);
    }
  }
  return curve[curve.length - 1][1];
}

export function shapeControls(state, raw, presetName, dt, tilt) {
  const p = PRESETS[presetName] || PRESETS.mixed;
  const srcRoll = p.rollSrc === 'tilt' && tilt && tilt.ok ? tilt.x : raw.x;
  const srcPitch = p.pitchSrc === 'tilt' && tilt && tilt.ok ? tilt.y : raw.y;
  const rollT = clamp(srcRoll * p.rollSens, -1, 1);
  const pitchIn = (p.invert ? -srcPitch : srcPitch) * p.pitchSens;
  const er = 1 - Math.exp(-dt / Math.max(0.04, p.rollSmooth));
  const ep = 1 - Math.exp(-dt / Math.max(0.04, p.pitchSmooth));
  const ee = 1 - Math.exp(-dt / 0.1);
  state.rollCmd += (rollT - state.rollCmd) * er;
  state.elev += (pitchIn - state.elev) * ee;
  if (p.pitchOut === 'elevation') state.pitchCmd += (clamp(state.elev, -1, 1) - state.pitchCmd) * ep;
  else state.pitchCmd += (clamp(state.elev, -1, 1) - state.pitchCmd) * ep;
  state.rollOut = p.rollOut;
  state.pitchOut = p.pitchOut;
  return state;
}

function stepOnce(p, input, s, dt) {
  const t = s.tune, v = Math.max(0, p.speed), kmh = v / KMH;
  const flaps = sat(input.flaps || 0), gear = input.gear ? 1 : 0;
  p.gearWant = gear;
  p.gear = toward(p.gear, gear, dt / 3);
  p.flaps = toward(p.flaps, flaps, dt / 2.2);

  if (t.tilt) {
    const want = clamp(input.tilt ?? p.tiltWant, -90, 0);
    p.tiltWant = want;
    p.tilt = toward(p.tilt, want, t.tiltRate * dt);
    p.hover = sat((-p.tilt) / 90);
  } else {
    p.tilt = 0; p.hover = 0;
  }

  const reverse = !!input.reverse && p.grounded;
  if (reverse) p.throttle = toward(p.throttle, 0, t.throttleRate * dt);
  else p.throttle = toward(p.throttle, sat(input.throttle), t.throttleRate * dt);

  const engines = clamp(input.engineFactor ?? 1, 0, 1) * (p.health > 0 ? 1 : 0);
  p.engines = engines;
  let target;
  if (reverse) target = (input.brake > 0 && kmh <= 0.4) ? 0 : -engines * t.reverser * t.maxThrust;
  else target = engines * p.throttle * (t.tilt ? lerp(t.maxThrustFull, t.maxThrust, 1 - p.hover) : t.maxThrust);
  if (!reverse) target *= 1 - sat(input.brake || 0);
  p.thrust += (target - p.thrust) * 0.3 * (dt / PHYS_DT);
  p.rpm = sat(Math.abs(p.thrust) / Math.max(0.2, t.maxThrust));

  const aoa = p.grounded ? p.pitch / D2R : (p.pitch - p.climb) / D2R;
  p.aoa = aoa;
  let lift = liftFactor(kmh, aoa, p.alt, p.flaps, t, input.lostWing);
  if (t.tilt) {
    const scale = 1 + sat((Math.abs(p.thrust) - t.responsive) / Math.max(0.2, t.maxThrustFull - t.responsive));
    lift *= scale;
    const retract = 1 - sat((kmh - t.bladeUntil) / Math.max(1, t.bladeRetract - t.bladeUntil));
    p.blade = toward(p.blade, retract * t.bladeMax * Math.max(p.hover, 0.15), t.bladeSpeed * dt);
  }

  let f = 1;
  if (input.brake || input.spoiler) f += t.spoilers * (input.spoiler || 0) + t.props * (input.brake || 0);
  if (p.gear > 0.2) f += t.gearDrag * (input.gearDamaged ? 0.75 : 1) * p.gear;
  if (p.flaps > 0.02) f += p.flaps * t.flapDrag;
  if (aoa > t.aoaTake) {
    const u = sat((aoa - t.aoaTake) / Math.max(0.2, t.aoaMax - t.aoaTake));
    f += u * u * t.aoaDrag;
  }
  if (t.tilt) f += t.tiltDrag * p.hover * sat(Math.max(0, aoa) / 12);
  const drag = t.staticDrag + (s.dyn || 8e-7) * v * v * f;
  const damp = 1 / (1 + drag * dt);

  let pitchIn = clamp(input.pitch, -1, 1), rollIn = clamp(input.roll, -1, 1), yawIn = clamp(input.yaw, -1, 1);
  if (input.rollOut === 'angle') {
    const wantBank = rollIn * (input.assist ? 45 : 70) * D2R;
    rollIn = clamp((wantBank - p.bank) * 2.4, -1, 1);
  }
  if (input.pitchOut === 'elevation') {
    const wantPitch = pitchIn * 18 * D2R;
    pitchIn = clamp((wantPitch - p.pitch) * 2.2, -1, 1);
  }

  const g = p.g;
  if (pitchIn > 1e-4) p.gRed = clamp(p.gRed + t.gPosDelta * (t.gPos - g) / t.gPos, t.gPosReduce, 0);
  else if (pitchIn < -1e-4) p.gRed = clamp(p.gRed - t.gNegDelta * (t.gNeg - g) / t.gNeg, 0, t.gNegReduce);
  else p.gRed = 0;
  pitchIn = clamp(pitchIn - p.gRed, -1, 1);

  const slow = sat(1 - kmh / Math.max(40, t.takeOff));
  const pitchT = pitchIn * t.pitchEffect * (1 + t.slowPitch * slow * slow);
  const rollT = -rollIn * t.rollEffect;
  const yawT = yawIn * t.yawEffect + t.bankTurn * sat(Math.abs(p.bank) / (t.bankMax * D2R)) * Math.sign(p.bank || 0);

  if (p.grounded) {
    p.bank = ease(p.bank, 0, 6, dt);
    if (v > s.rotation * 0.78) p.pitch = clamp(p.pitch + Math.max(pitchIn, 0.15) * dt * 0.7, 0, 12 * D2R);
    if (pitchIn <= 0) p.pitch = ease(p.pitch, 0, 1.6, dt);
    const steerLim = t.steerMax * D2R * (1 - 0.88 * sat((kmh - 8) / 70));
    const steer = clamp((yawIn - rollIn) * steerLim, -steerLim, steerLim);
    p.heading = wrap(p.heading + Math.tan(steer) * v / Math.max(6, s.wheelbase) * dt);
    p.climb = 0;
    p.rollV = 0; p.pitchV = pitchT;
  } else {
    if (input.lostWing) {
      p.rollV = ease(p.rollV, (input.wingBias || 1) * 1.55, 2, dt);
      p.bank = wrap(p.bank + p.rollV * dt);
    } else {
      p.rollV = ease(p.rollV, rollT * 0.22, 5, dt);
      const maxBank = (input.assist ? 45 : 75) * D2R;
      p.bank = clamp(p.bank + p.rollV * dt, -maxBank, maxBank);
      if (input.assist && Math.abs(rollIn) < 0.03 && Math.abs(p.bank) < t.autoRollMax * D2R)
        p.bank = ease(p.bank, 0, t.autoRoll, dt);
    }
    p.pitchV = ease(p.pitchV, pitchT * 0.18, 5, dt);
    p.pitch = clamp(p.pitch + (input.lostTail ? -0.3 : p.pitchV) * dt, -35 * D2R, 45 * D2R);
    if (!input.pitch && Math.abs(p.pitch) < t.autoPitchMax * D2R) p.pitch = ease(p.pitch, 0, t.autoPitch, dt);
    const turn = -G * Math.tan(clamp(p.bank, -1.2, 1.2)) / Math.max(v, 18);
    p.heading = wrap(p.heading + (turn + yawT * 0.08) * dt);
    if (t.tilt && p.hover > 0.45) {
      p.pitch = clamp(p.pitch + pitchIn * 0.7 * dt, -25 * D2R, 25 * D2R);
      p.bank = clamp(p.bank + rollIn * 0.8 * dt, -30 * D2R, 30 * D2R);
    }
  }

  p.stalled = !p.grounded && (lift < 0.18 || aoa >= t.aoaMax || input.lostWing);
  if (p.stalled && !input.lostWing && !p.grounded) p.pitch = ease(p.pitch, -12 * D2R, t.stallRecover * 0.25, dt);

  const hoverLift = t.tilt ? sat(Math.abs(p.thrust) / G) * p.hover : 0;
  let lifted = false;
  if (p.grounded) {
    const canFly = t.tilt ? (p.hover > 0.55 && Math.abs(p.thrust) > G * 1.02) : (v >= s.rotation * 0.92 && p.pitch > 1.0 * D2R && lift > 0.35);
    if (!input.lostWing && canFly) {
      p.grounded = false;
      p.climb = t.tilt && p.hover > 0.55 ? 8 * D2R : p.pitch * 0.12;
      lifted = true;
    }
  } else {
    const want = input.lostWing ? -68 * D2R : p.stalled ? -28 * D2R : (p.pitch - (1 - lift) * 7 * D2R);
    const rate = input.lostWing ? 1.4 : p.stalled ? 0.55 : 0.7 + 1.1 * lift;
    p.climb = ease(p.climb, want, rate, dt);
    const inv = G / Math.max(v, 10);
    p.climb += clamp(0, -(s.gDown + 1) * inv * dt, (s.gUp - 1) * inv * dt);
  }

  let acc = p.thrust - G * Math.sin(p.grounded ? 0 : p.climb);
  if (!p.grounded) {
    const need = Math.max(0.05, lift + hoverLift);
    acc += (need - 1) * G * Math.cos(p.climb) * 0.15;
  }
  if (p.grounded) {
    const br = (input.brake || 0) * brakeEffect(kmh, t.brakeCurve) * 0.045;
    acc -= br + (v > 0.05 ? 0.12 : 0) + (input.surfaceDrag || 0);
    if (reverse) acc -= Math.abs(p.thrust);
  }
  p.speed = p.grounded && (input.brake || 0) >= 0.99 && v < 0.35 ? 0 : Math.max(0, v + acc * dt);
  p.speed *= damp;
  if (!p.grounded) {
    const align = t.aero * dt * Math.max(lift, 0.05);
    p.track = wrap(p.track + wrap(p.heading - p.track) * sat(align * 18 + 0.08));
  } else p.track = p.heading;

  const vs = p.speed * Math.sin(p.climb);
  p.g = 1 + (p.pitchV * Math.max(p.speed, 12)) / G;
  p.fuel = Math.max(0, (p.fuel ?? 1) - dt * lerp(t.fuelIdle, t.fuelFull, p.throttle) / Math.max(1, t.fuelCap));
  return {
    lift: Math.max(lift, hoverLift),
    lifted,
    stall: s.stall,
    grip: sat(lift),
    flat: p.speed * Math.cos(p.climb),
    vertical: p.grounded ? 0 : vs
  };
}

export function stepOriginal(p, input, s, dt) {
  // The host already calls this at a fixed step. Integrate that step directly so a
  // 60 Hz game loop does not skip the 50 Hz inner clock and stall the take-off roll.
  return stepOnce(p, input, s, Math.min(dt, 0.05));
}

export function overspeedState(p, s, dt) {
  const kmh = p.speed / KMH, t = s.tune;
  const buff = sat((kmh - t.vibrate) / Math.max(1, t.critical - t.vibrate));
  const time = kmh > t.critical ? (p.overT || 0) + dt : Math.max(0, (p.overT || 0) - dt * 2);
  p.overT = time;
  return {buff, time, fail: time >= 1.8, warning: kmh > t.vibrate ? 'OVERSPEED' : p.gear > 0.5 && kmh > t.gearWarn ? 'GEAR SPEED' : p.flaps > 0.05 && kmh > t.flapWarn ? 'FLAP SPEED' : ''};
}
