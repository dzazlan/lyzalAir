// Impact thresholds and debris lifetime for the original aircraft.
// Speeds are km/h. Below min: no damage. Between: damaged. Above unsafe: destroyed.
export const DEBRIS_LIFE = 120;
export const DEBRIS_LIFE_RAND = 20;
export const DEBRIS_CAP = 24;

export function partHit(table, part, speedKmh) {
  const row = table[part];
  if (!row) return 0;
  const [min, unsafe] = row;
  if (speedKmh < min) return 0;
  if (!unsafe || speedKmh < unsafe) return Math.min(0.92, (speedKmh - min) / Math.max(4, (unsafe || min + 18) - min));
  return 1;
}

export function crashHit(table, speedKmh, steep) {
  const row = steep ? table.steep : table.forward;
  if (!row) return 0;
  const [min, unsafe] = row;
  if (speedKmh < min) return 0;
  if (speedKmh < unsafe) return 0.45 + 0.4 * (speedKmh - min) / Math.max(1, unsafe - min);
  return 1;
}

export function debrisExpiry(now = Math.random) {
  return DEBRIS_LIFE + now() * DEBRIS_LIFE_RAND;
}

export function originalLanding(spec, sinkMs, speedMs, pitch, gearDown) {
  const table = spec.tune.damage;
  const sinkKmh = Math.abs(sinkMs) * 3.6;
  const spd = speedMs * 3.6;
  const steep = pitch < -0.28 || pitch > 0.42;
  const gear = gearDown ? partHit(table, 'gear', sinkKmh) : 0;
  const wing = partHit(table, 'wing', sinkKmh * 0.7 + Math.max(0, Math.abs(pitch) - 0.2) * 40);
  const tip = partHit(table, 'tip', sinkKmh * 0.55);
  const full = crashHit(table, Math.max(sinkKmh, spd * (steep ? 0.55 : 0.22)), steep);
  return {gear, wing, tip, full, healthLoss: gear * 8 + wing * 18 + full * 40};
}
