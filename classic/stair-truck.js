// The stair truck: a staircase on the chassis of the catering truck, for jets where there is no bridge. It goes up and down, and finds a door by itself.
// Metres, front +z, left +x. The staircase hangs at the back of the chassis (PIVOT) and is slanted by a shear, so that posts stay upright and steps level at every height.
import { mergeGeometries } from './lib/jsm/utils/BufferGeometryUtils.js';
export const LOW = 2.68, HIGH = 5.6, NOSE = 5.6;         // height of the platform above the ground, and how far its bumper is ahead of the truck's middle
const PIVOT = [1.12, -4.05], TOP = 2.0, RUN = TOP - PIVOT[1], N = 20, HALF = .74, WIDE = 1.12, FLAP = .86;
export const JETS = /^Door_\d+[LR]$/;
// Where they wait at Velana: x east, z south, heading; and how many stand at each other airport that jets can use
export const STAIR_SPOTS = [[-320, 1435, -90], [-350, 1655, -90], [-350, 1728, -90]], PER_AIRPORT = 2, MIN_RUNWAY = 1700;
const C = { white: 0xeef1f3, steel: 0xb9c0c5, grey: 0x6d747a, dark: 0x2b2f33, black: 0x131416, yellow: 0xf2b90c, teal: 0x28b0ad, blue: 0x0a4aa3, red: 0xc4161c, chrome: 0xdfe5e9 };
/** The truck without its box, with a staircase. src: VEH_Catering_Truck as loaded, side: the material with the airline's picture. */
export function stairTruck(T, src) {
  const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .15 }); paint.name = 'Stair_Paint'; let side = null, lamp = null; src.traverse(o => { if (o.isMesh && o.material.name === 'Catering_Side') side = o.material; if (o.isMesh && o.material.name === 'Ground_Beacon') lamp = o; });
  const root = src.clone(true); root.name = 'VEH_Stair_Truck'; root.position.set(0, 0, 0); for (const n of ['Deck', 'Arm_A', 'Arm_B', 'Truck_Lamp']) { const l = []; root.traverse(o => { if (o.name === n) l.push(o); }); for (const o of l) o.removeFromParent(); }
  const tint = (g, c) => { const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const box = (l, c, w, h, d, x, y, z, rx = 0) => l.push(tint(new T.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c));
  const tube = (l, c, r, a, b, n = 8) => { const p = new T.Vector3(...a), q = new T.Vector3(...b), d = q.clone().sub(p), g = new T.CylinderGeometry(r, r, d.length(), n, 1); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); const m = p.add(q).multiplyScalar(.5); l.push(tint(g.translate(m.x, m.y, m.z), c)); };
  const mesh = (l, name) => { const m = new T.Mesh(mergeGeometries(l), paint); m.name = name; l.forEach(g => g.dispose()); return m; };
  // ---- what never moves: the lowest steps behind the truck, the frame over the chassis, the outer parts of the lifts
  let l = []; const S = 5, rise = PIVOT[0] / S, run = .27;
  for (let i = 0; i < S; i++) { const y = rise * (i + 1) - (i === S - 1 ? .01 : 0), z = PIVOT[1] - (S - i - .5) * run; box(l, C.grey, HALF * 2 - .04, .035, run + .03, 0, y - .018, z); box(l, C.yellow, HALF * 2 - .04, .038, .035, 0, y - .017, z - run / 2 + .005); box(l, C.dark, HALF * 2 - .06, rise - .04, .012, 0, y - rise / 2 - .02, z - run / 2 + .03); }
  const z0 = PIVOT[1] - S * run, sl = Math.atan2(PIVOT[0], S * run), len = Math.hypot(PIVOT[0], S * run);
  for (const x of [-1, 1]) { box(l, C.white, .06, .26, len, x * (HALF + .03), PIVOT[0] / 2 - .06, (PIVOT[1] + z0) / 2, -sl); box(l, C.yellow, .064, .03, len, x * (HALF + .03), PIVOT[0] / 2 + .075, (PIVOT[1] + z0) / 2, -sl);
    for (const [y, z] of [[.02, z0 + .05], [PIVOT[0], PIVOT[1] - .05]]) tube(l, C.steel, .024, [x * (HALF + .03), y, z], [x * (HALF + .03), y + 1.0, z]);
    tube(l, C.yellow, .028, [x * (HALF + .03), 1.02, z0 + .05], [x * (HALF + .03), PIVOT[0] + 1.0, PIVOT[1] - .05]); tube(l, C.steel, .016, [x * (HALF + .03), .52, z0 + .05], [x * (HALF + .03), PIVOT[0] + .5, PIVOT[1] - .05]);
    box(l, C.black, .16, .06, .3, x * (HALF - .02), .03, z0 + .12);
    // hinge plates, long frame, masts behind the cab, feet of the cylinders
    box(l, C.white, .05, .42, .5, x * (HALF + .09), .98, PIVOT[1] + .05); tube(l, C.chrome, .05, [x * (HALF + .13), PIVOT[0] - .08, PIVOT[1] + .02], [x * (HALF - .05), PIVOT[0] - .08, PIVOT[1] + .02]);
    box(l, C.white, .12, .16, 5.7, x * .62, 1.0, -1.05); box(l, C.white, .13, 1.55, .13, x * .60, 1.62, 1.83); box(l, C.yellow, .15, .05, .15, x * .60, 2.38, 1.83); box(l, C.white, .05, .05, 1.1, x * .60, 1.7, 1.42, .9); }
  for (const z of [-3.6, -1.9, .1, 1.6]) box(l, C.white, 1.3, .1, .1, 0, 1.0, z); box(l, C.white, 1.3, .12, .1, 0, 2.3, 1.83); box(l, C.white, 1.3, .1, .1, 0, 1.55, 1.83);
  tube(l, C.steel, .05, [-.7, .95, -1.35], [.7, .95, -1.35]);
  // pump and control box on the left, lamps that light the steps
  box(l, C.white, .42, .5, .95, .95, .72, .35); box(l, C.black, .012, .2, .3, 1.166, .8, .35); box(l, C.red, .02, .06, .06, 1.168, .82, .6); box(l, C.yellow, .43, .05, .96, .95, .5, .35);
  root.add(mesh(l, 'Stair_Fixed'));
  // ---- the slanting flight: made level here, z from 0 to RUN, y above the line of the steps
  l = []; const X = HALF + .03;
  for (const x of [-1, 1]) { box(l, C.white, .055, .30, RUN, x * X, -.10, RUN / 2); for (const y of [.045, -.245]) box(l, C.white, .10, .022, RUN, x * (X + .02), y, RUN / 2); box(l, C.steel, .04, .2, RUN * .62, x * (X - .055), -.13, RUN * .69);
    for (let i = 0; i <= 6; i++) { const z = .06 + (RUN - .12) * i / 6; tube(l, C.steel, .022, [x * X, 0, z], [x * X, 1.0, z]); }
    tube(l, C.yellow, .029, [x * X, 1.0, 0], [x * X, 1.0, RUN]); tube(l, C.steel, .015, [x * X, .80, .05], [x * X, .80, RUN - .05]);
    box(l, C.white, .014, .50, RUN - .14, x * (X + .012), .41, RUN / 2); box(l, C.blue, .018, .13, RUN - .14, x * (X + .012), .27, RUN / 2); box(l, C.teal, .018, .045, RUN - .14, x * (X + .012), .37, RUN / 2); }
  for (const z of [.5, 2.0, 3.5, 5.4]) box(l, C.steel, HALF * 2, .06, .06, 0, -.20, z);
  const flight = new T.Group(); flight.name = 'Stair_Flight'; flight.matrixAutoUpdate = false; flight.add(mesh(l, 'Stair_Rails')); root.add(flight);
  // ---- steps: each one stays level
  l = []; const dz = RUN / N; box(l, C.grey, HALF * 2 - .05, .035, dz + .02, 0, -.018, 0); for (let i = 0; i < 4; i++) box(l, C.dark, HALF * 2 - .12, .004, .016, 0, .001, -.06 + i * .055); box(l, C.yellow, HALF * 2 - .05, .04, .034, 0, -.018, -dz / 2 + .006);
  const g = mergeGeometries(l), steps = new T.InstancedMesh(g, paint, N); steps.name = 'Stair_Steps'; steps.frustumCulled = false; root.add(steps);
  // ---- the platform over the cab
  l = []; const L = NOSE - TOP, m = L / 2;
  box(l, C.grey, WIDE * 2, .05, L, 0, -.025, m); for (let i = 0; i < 15; i++) box(l, C.dark, WIDE * 2 - .2, .004, .02, 0, .002, .15 + i * .24); for (const x of [-1, 1]) { box(l, C.white, .08, .17, L, x * (WIDE - .02), -.12, m); box(l, C.yellow, .012, .05, L, x * (WIDE + .024), -.03, m); }
  for (const z of [.05, 1.2, 2.4, L - .06]) box(l, C.white, WIDE * 2 - .1, .13, .08, 0, -.115, z); box(l, C.yellow, WIDE * 2, .012, .09, 0, .003, L - .05);
  box(l, C.black, WIDE * 2 + .06, .2, .12, 0, -.11, L - .02); for (const x of [-.9, -.3, .3, .9]) tube(l, C.black, .075, [x - .22, -.11, L + .04], [x + .22, -.11, L + .04]);
  for (const x of [-1, 1]) { const B = L - .78; for (let i = 0; i <= 4; i++) { const z = .05 + (B - .1) * i / 4; tube(l, C.steel, .024, [x * WIDE, 0, z], [x * WIDE, 1.08, z]); } tube(l, C.yellow, .029, [x * WIDE, 1.08, .02], [x * WIDE, 1.08, B]); tube(l, C.steel, .016, [x * WIDE, .98, .05], [x * WIDE, .98, B - .05]);
    tube(l, C.steel, .022, [x * X, 0, .03], [x * X, 1.0, .03]); tube(l, C.yellow, .028, [x * X, 1.0, .03], [x * WIDE, 1.08, .05]); box(l, C.white, WIDE - X, .82, .02, x * (WIDE + X) / 2, .5, .04);
    tube(l, C.dark, .03, [x * (WIDE - .02), 1.08, .1], [x * (WIDE - .02), 1.55, .1]); box(l, C.chrome, .16, .07, .1, x * (WIDE - .06), 1.56, .14); }
  const deck = new T.Group(); deck.name = 'Stair_Deck'; deck.add(mesh(l, 'Stair_Platform')); root.add(deck);
  // picture on the sides
  if (side) for (const x of [-1, 1]) { const w = L - .86, p = new T.PlaneGeometry(w, .86); p.rotateY(x * Math.PI / 2); const q = p.attributes.position, uv = p.attributes.uv; for (let i = 0; i < q.count; i++) { const a = q.getZ(i) / w + .5, b = .5 - q.getY(i) / .86; uv.setXY(i, x < 0 ? a : 1 - a, (x < 0 ? 28 + b * 178 : 284 + b * 178) / 512); } const o = new T.Mesh(p, side); o.name = 'Stair_Sign'; o.position.set(x * (WIDE + .016), .50, w / 2 + .04); deck.add(o); const back = new T.Mesh(tint(new T.BoxGeometry(.016, .86, w), C.white), paint); back.position.set(x * (WIDE + .003), .50, w / 2 + .04); deck.add(back); }
  // the guards beside the door, and the plate that bridges the gap to it
  for (const [n, x] of [['Guard_L', 1], ['Guard_R', -1]]) { l = []; for (const y of [.35, .70, 1.05]) tube(l, y > 1 ? C.yellow : C.steel, y > 1 ? .029 : .018, [x * (WIDE - .05), y, L - .84], [x * (WIDE - .05), y, L - .02]); tube(l, C.steel, .022, [x * (WIDE - .05), 0, L - .04], [x * (WIDE - .05), 1.05, L - .04]); const o = mesh(l, n); deck.add(o); }
  l = []; box(l, C.steel, 1.36, .03, FLAP, 0, -.012, FLAP / 2); box(l, C.yellow, 1.36, .034, .05, 0, -.012, FLAP - .03); const flap = mesh(l, 'Stair_Flap'); flap.position.z = L; deck.add(flap);
  // ---- lifts: cylinder and rod to the flight, inner masts under the platform
  l = []; tube(l, C.dark, .075, [0, 0, 0], [0, 0, 1.75], 12); tube(l, C.steel, .085, [0, 0, 1.68], [0, 0, 1.76], 12); const cyl = mesh(l, 'Lift_A'); l = []; tube(l, C.chrome, .045, [0, 0, 0], [0, 0, 1], 10); const rod = mesh(l, 'Rod_A');
  for (const [k, x] of [['A', .5], ['B', -.5]]) { const p = k === 'A' ? cyl : cyl.clone(), q = k === 'A' ? rod : rod.clone(); p.name = 'Lift_' + k; q.name = 'Rod_' + k; p.position.x = q.position.x = x; root.add(p, q); }
  l = []; for (const x of [-1, 1]) box(l, C.steel, .095, 1, .095, x * .60, .5, 1.83); const mast = mesh(l, 'Lift_Mast'); root.add(mast);
  if (lamp) { const b = lamp.clone(); b.name = 'Stair_Lamp'; b.position.set(WIDE - .02, 1.66, .1); deck.add(b); }
  root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  root.userData = { label: 'stair truck', length: 10.4, width: 2.5, wheelR: src.userData.wheelR || .395, stair: true }; return root;
}
const smooth = k => k * k * (3 - 2 * k), angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export function createStairs({ THREE: T, cars, vehProxies, planes, under, toggleDoor, clear, toast, driven }) {
  const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), M = new T.Matrix4(), Z = new T.Vector3(0, 0, 1), plain = new T.MeshBasicMaterial({ side: T.DoubleSide }), unit = new T.BoxGeometry(1, 1, 1);
  /** Gives a vehicle made from stairTruck() its moving parts, and shapes to walk on and to bump into. */
  function fit(c) {
    const n = {}; c.model.traverse(o => { if (/^(Stair_|Guard_|Lift_|Rod_)/.test(o.name)) n[o.name] = o; }); c.model.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    const wall = (p, w, h, d, x, y, z) => { const m = new T.Mesh(unit, plain); m.visible = false; m.scale.set(w, h, d); m.position.set(x, y, z); p.add(m); m.userData.stairs = true; return m; };
    // for other vehicles and for whoever walks round it: the chassis and the cab, both below the steps
    vehProxies.splice(vehProxies.indexOf(c.proxy), 1); c.proxy.removeFromParent(); for (const [w, h, d, y, z] of [[2.2, .85, 6.1, .5, -1.05], [2.4, 2.2, 2.2, 1.2, 3.1]]) { const m = wall(c.g, w, h, d, 0, y, z); m.userData.car = c; m.userData.stairs = false; vehProxies.push(m); c.proxy = m; }
    const low = new T.Group(); low.matrixAutoUpdate = false; const foot = PIVOT[1] - 5 * .27, s = PIVOT[0] / (PIVOT[1] - foot); low.matrix.set(1, 0, 0, 0, 0, 1, s, 0, 0, 0, 1, foot, 0, 0, 0, 1); c.g.add(low);
    const W = [wall(low, HALF * 2, .02, 1.36, 0, 0, .68), ...[-1, 1].map(x => wall(low, .05, 1.7, 1.3, x * (HALF + .03), .85, .72))], fl = n.Stair_Flight, D = n.Stair_Deck, L = NOSE - TOP;
    W.push(wall(fl, HALF * 2, .02, RUN + .02, 0, 0, RUN / 2), ...[-1, 1].map(x => wall(fl, .05, 1.8, RUN, x * (HALF + .03), .85, RUN / 2)), wall(D, WIDE * 2, .02, L, 0, -.01, L / 2), wall(D, 1.36, .02, FLAP, 0, -.01, L + FLAP / 2), ...[-1, 1].flatMap(x => [wall(D, .05, 1.8, L + .1, x * WIDE, .9, L / 2), wall(D, WIDE - HALF, 1.8, .05, x * (WIDE + HALF) / 2, .9, .02), wall(D, WIDE - .68, 1.8, .05, x * (WIDE + .68) / 2, .9, L + .05), wall(D, .04, 1.8, .42, x * .70, .9, L + .24)]));
    const gate = wall(D, 1.4, 1.8, .05, 0, .9, L); W.push(gate); c.walk = W; c.stair = { gate, n };
    c.lift = { h: 0, go: 0, max: HIGH - LOW, slow: 1.5, set(h) {
      const y = LOW + h, k = (y - PIVOT[0]) / RUN; fl.matrix.set(1, 0, 0, 0, 0, 1, k, PIVOT[0], 0, 0, 1, PIVOT[1], 0, 0, 0, 1); fl.matrixWorldNeedsUpdate = true; D.position.set(0, y, TOP);
      for (let i = 0; i < N; i++) n.Stair_Steps.setMatrixAt(i, M.makeTranslation(0, PIVOT[0] + (i + 1) * (y - PIVOT[0]) / N, PIVOT[1] + (i + .5) * RUN / N)); n.Stair_Steps.instanceMatrix.needsUpdate = true;
      for (const q of ['A', 'B']) { const p = n['Lift_' + q], r = n['Rod_' + q]; a.set(p.position.x, .95, -1.35); const z = TOP - 1.0; b.set(p.position.x, PIVOT[0] + (z - PIVOT[1]) * k - .24, z); p.position.copy(a); r.position.copy(a); v.copy(b).sub(a); r.scale.z = v.length(); v.normalize(); p.quaternion.setFromUnitVectors(Z, v); r.quaternion.copy(p.quaternion); }
      const m = n.Lift_Mast; m.position.y = 1.2; m.scale.y = Math.max(.1, y - .17 - 1.2); c.g.updateMatrixWorld(true); } };
    c.lift.set(0); guards(c, null); return c;
  }
  // the guard on the side where the open door stands is folded away; without a plane both are out and the front is shut
  function guards(c, side) { const n = c.stair.n; n.Guard_L.visible = side !== 1; n.Guard_R.visible = side !== -1; c.stair.gate.scale.x = side === null ? 1.4 : .001; c.stair.gate.position.y = side === null ? .9 : -50; n.Stair_Flap.visible = side !== null; }
  /** Where the truck has to stand for a door, and how high. */
  function berth(P, name) {
    const d = P.doorInfo?.[name]; if (!d) return null; const R = P.root, s = Math.sign(d.c.x) || 1; v.set(s, 0, 0).applyQuaternion(R.quaternion); v.y = 0; v.normalize(); a.set(d.c.x, d.sill, d.c.z).applyMatrix4(R.matrixWorld);
    const far = NOSE + .45, x = a.x + v.x * far, z = a.z + v.z * far, g = under(x, z, R.position.y - P.gearH + .5), h = a.y - .04 - g.y; if (g.water || h < LOW - .12 || h > HIGH + .1) return null;
    return { P, name, x, z, y: g.y, yaw: Math.atan2(-v.x, -v.z), h: Math.max(0, Math.min(HIGH - LOW, h - LOW)), ox: v.x, oz: v.z, side: s * Math.sign(1), at: R.position.clone(), q: R.quaternion.clone() };
  }
  const taken = (P, name, c) => cars.some(o => o !== c && o.dock?.P === P && o.dock.name === name);
  const fits = (P, name) => JETS.test(name) && !P.wrecked && !P.water && P.root.visible;
  /** The nearest door this truck can go to from here, or null. */
  function reach(c, range = 15) {
    const p = c.g.position; let best = null, bd = range;
    for (const P of Object.values(planes)) { if (P.root.position.distanceTo(p) > 60) continue; for (const name in P.doorInfo) { if (!fits(P, name) || taken(P, name, c)) continue; const t = berth(P, name); if (!t) continue; const d = Math.hypot(t.x - p.x, t.z - p.z), out = (p.x - t.x) * t.ox + (p.z - t.z) * t.oz; if (out < -2.5 || Math.abs(angle(c.yaw - t.yaw)) > 1.5) continue; if (d < bd) { bd = d; best = t; } } }
    return best;
  }
  function start(c, t, jump = false) {   // jump: it was called, and comes the last metres only
    const p = c.g.position, back = 7.5; if (jump) { p.set(t.x + t.ox * back, t.y, t.z + t.oz * back); c.yaw = t.yaw; c.lift.h = t.h; c.lift.set(t.h); }
    c.speed = 0; c.thr = 0; c.vy = 0; c.pitch = c.roll = 0; c.steer = 0; c.lift.go = 0; guards(c, null);
    c.dock = { ...t, phase: 'in', t: 0, h0: c.lift.h, x0: p.x, z0: p.z, yaw0: c.yaw, T: Math.max(2.2, Math.hypot(t.x - p.x, t.z - p.z) / 1.7) }; }
  function leave(c) { const d = c.dock; if (!d || d.phase === 'out') return; guards(c, null); const p = c.g.position; Object.assign(d, { phase: 'out', t: 0, x0: p.x, z0: p.z, yaw0: c.yaw, h0: c.lift.h, T: 4.5 }); }
  const free = c => c.stair && !c.dock && !c.tow && !c.carried && !driven(c);
  /** Brings a free truck to a door of this plane. Resolves the door itself when none is given. */
  function send(P, name = null, near = 1600) {
    const order = name ? [name] : [P.spec.stairs, 'Door_1L', 'Door_2L', 'Door_1R', 'Door_2R'].filter((n, i, l) => n && l.indexOf(n) === i), c = cars.filter(c => free(c) && c.g.position.distanceTo(P.root.position) < near).sort((x, y) => x.g.position.distanceTo(P.root.position) - y.g.position.distanceTo(P.root.position))[0]; if (!c) return null;
    for (const n of order) { if (!fits(P, n) || taken(P, n)) continue; const t = berth(P, n); if (!t || !clear(c, t.x, t.z, t.yaw, t.y, P) || !clear(c, t.x + t.ox * 7.5, t.z + t.oz * 7.5, t.yaw, t.y, P)) continue; c.home ??= { p: c.g.position.clone(), yaw: c.yaw }; c.called ??= { p: c.g.position.clone(), yaw: c.yaw, ai: null }; start(c, t, true); return c; }
    return null;
  }
  function step(dt) {
    for (const c of cars) { const d = c.dock; if (!d) continue; const P = d.P, p = c.g.position;
      if (d.phase !== 'out' && (P.wrecked || !P.root.visible || P.root.position.distanceToSquared(d.at) > .04 || Math.abs(P.root.quaternion.dot(d.q)) < .99999)) { leave(c); }
      if (d.phase === 'on') continue; d.t += dt; const k = Math.min(1, d.t / d.T);
      if (d.phase === 'in') { // up first, then slowly to the door
        const up = Math.min(1, k * 1.7), e = smooth(Math.max(0, (k - .12) / .88)); if (c.lift.h !== d.h) c.lift.h = d.h0 + (d.h - d.h0) * smooth(up); c.lift.set(c.lift.h); const mid = 3.2 * (1 - e); const x1 = d.x + d.ox * mid, z1 = d.z + d.oz * mid; const f = smooth(e), ox = p.x, oz = p.z;
        p.x = d.x0 + (x1 - d.x0) * f; p.z = d.z0 + (z1 - d.z0) * f; if (k === 1) { p.x = d.x; p.z = d.z; } c.yaw = d.yaw0 + angle(d.yaw - d.yaw0) * smooth(Math.min(1, e * 1.4)); p.y += (d.y - p.y) * Math.min(1, dt * 8); c.spin += Math.hypot(p.x - ox, p.z - oz) / c.wheelR; for (const w of c.wheels) w.rotation.x = c.spin;
        if (k === 1) { p.y = d.y; c.lift.h = d.h; c.g.rotation.set(0, c.yaw, 0, 'YXZ'); c.lift.set(d.h); d.phase = 'on'; const f_ = v.set(0, 0, 1).applyQuaternion(P.root.quaternion), left = f_.x * Math.cos(c.yaw) - f_.z * Math.sin(c.yaw); guards(c, left > 0 ? 1 : -1); c.g.updateMatrixWorld(true); d.done?.(c); } }
      else { const e = smooth(k); p.x = d.x0 + d.ox * 8 * e; p.z = d.z0 + d.oz * 8 * e; c.lift.h = d.h0 * (1 - smooth(Math.max(0, (k - .35) / .65))); c.lift.set(c.lift.h); c.spin -= 8 * dt / d.T / c.wheelR; for (const w of c.wheels) w.rotation.x = c.spin; if (k === 1) c.dock = null; }
      c.g.rotation.set(0, c.yaw, 0, 'YXZ'); c.g.updateMatrixWorld(true); }
  }
  return { fit, reach, start, leave, send, step, free, berth, at: P => cars.find(c => c.dock?.P === P && c.dock.phase !== 'out') || null };
}
