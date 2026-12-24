// The airports of Lyzal Air in this world: its departures hall at Velana, open to walk through, and a terminal, a tower and a hangar beside the island runways.
import * as THREE from './lib/three.module.js';
import {buildTerminal, TERMINAL_BOUNDS as TB} from './lz-terminal.js';
const V3 = THREE.Vector3, clamp = (x, a, b) => x < a ? a : x > b ? b : x, G = 2.02, KX = .853, KZ = .887, X1 = -213.7, Z0 = 493;

export function airports(ctx, ports, runwayEnd) {
  const solid = v => ctx.std({color: v.color, rough: v.roughness ?? .7, metal: v.metalness ?? 0, uniforms: {uIn}, fhead: 'uniform float uIn;',
    srf: v.emissive ? 's.emi=s.alb*.9;' : 's.emi=s.alb*uIn;', transparent: !!v.transparent, double: !!v.transparent, ...(v.transparent ? {srf: 's.rough=.05;s.spec=.06;alpha=.16+.5*pow(sat(1.-abs(dot(s.N,s.V))),4.);'} : {})});
  const uIn = {value: 0}, uOn = {value: .12};
  const picture = map => ctx.std({map, double: true, uniforms: {uOn}, fhead: 'uniform float uOn;', srf: 's.rough=.7;s.emi=s.alb*(.25+uOn);'});
  // ---------- Velana. the hall keeps its own metres; this frame lays it where Terminal 1 stands, before the bridges of the map
  let hall = null; const walk = [], block = [];
  if (ctx.m.velana?.hall) {
    const O = ctx.anchor(0, 0), f = new THREE.Group(); f.position.set(X1 + 392 * KX, G - .17, Z0 - TB.z0 * KZ); f.scale.set(KX, 1, KZ); O.add(f);
    const gate = (z, i) => ({id: 'T1-' + (i + 1), class: 'E', x: -380, y: 8 - ((z - Z0) / KZ + TB.z0), heading_deg: 270});
    const T = buildTerminal({scene: f, airportWalk: walk, blockMeshes: block, layout: {stands: [580, 665, 749, 833].map(gate)}, material: (k, v) => solid(v), picture});
    T.outside.traverse(o => {if (o.isMesh && !o.material.transparent) ctx.flag(o, {cast: true, mirror: true})}); T.inside.visible = false;
    hall = {T, f, O}; ctx.m.velana.hall.geometry.setDrawRange(0, 0);
  }
  const toHall = (X, Y, Z, o) => o.set((X - X1) / KX - 392, Y - G + .17, (Z - Z0) / KZ + TB.z0);

  // ---------- walking in it: feet by a ray down, walls by rays ahead. in the hall's own metres, so the moving origin does not matter
  const ray = new THREE.Raycaster(), a = new V3(), b = new V3(), DOWN = new V3(0, -1, 0), UPN = new V3();
  const cast = (o, d, far) => {ray.set(o.clone().applyMatrix4(hall.f.matrixWorld), d.clone().transformDirection(hall.f.matrixWorld)); ray.far = far; ray.near = 0; return ray.intersectObjects(walk, false)[0]};
  const out = p => p.x < -499 || p.x > -392 || p.z < TB.z0 || p.z > TB.z1;
  let seen = NaN; const me = {p: new V3(), yaw: 0, pitch: 0, bob: 0};
  const start = () => {me.p.set(-435, .2, 1212); me.yaw = Math.PI / 2; me.pitch = 0; me.bob = 0};
  const step = (dt, x, y) => {   // x right, y ahead, -1..1
    if (seen !== ctx.org.X + ctx.org.Z / 7 || Math.hypot(me.p.x + 392, 0) < 14) {hall.f.updateWorldMatrix(true, true); seen = ctx.org.X + ctx.org.Z / 7}   // only when the frame, or a door, has moved
    const sp = 4.2 * Math.min(1, Math.hypot(x, y)), l = Math.hypot(x, y) || 1, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
    const mx = (-s * y + c * x) / l * sp * dt, mz = (-c * y - s * x) / l * sp * dt;
    for (const [dx, dz] of [[mx, 0], [0, mz]]) {
      const d = Math.abs(dx + dz); if (d < 1e-5) continue; b.set(Math.sign(dx), 0, Math.sign(dz)); let free = true;
      for (const h of [.55, 1.4]) {a.copy(me.p).y += h; if (cast(a, b, d + .42)) {free = false; break}}
      const nx = me.p.x + dx, nz = me.p.z + dz; if (nx < -497 || nx > -262 || nz < TB.z0 - 60 || nz > TB.z1 + 60 || out({x: nx, z: nz}) && nx < -392) free = false;
      if (!free) continue; a.set(nx, me.p.y + .75, nz); const h = cast(a, DOWN, 3), y1 = h ? a.y - h.distance : out(a) ? 0 : me.p.y; if (y1 < me.p.y - 1.2) continue; me.p.x = nx; me.p.z = nz; me.want = y1;
    }
    me.p.y += ((me.want ?? me.p.y) - me.p.y) * Math.min(1, dt * 12); if (sp > .3) me.bob += dt * sp * 1.9;
    hall.T.updateDoors(me.p, dt);
  };
  const view = V => {V.X = (me.p.x + 392) * KX + X1; V.Y = me.p.y + G - .17 + 1.66 + Math.sin(me.bob) * .022; V.Z = (me.p.z - TB.z0) * KZ + Z0; V.q.setFromEuler(new THREE.Euler(me.pitch, me.yaw, 0, 'YXZ')); V.fov = 68};

  // ---------- the island airports. one set of shapes for all of them
  const box = (l, x0, y0, z0, x1, y1, z1, c) => l.push([x0, y0, z0, x1, y1, z1, c]);
  const build = l => {const g = new THREE.BufferGeometry(), P = [], N = [], C = [], K = []; for (const [x0, y0, z0, x1, y1, z1, c] of l) {const col = new THREE.Color(c), q = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed(); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); const gl = c === GL ? 1 : 0; for (let i = 0; i < 36; i++) {C.push(col.r, col.g, col.b); K.push(gl)}}
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(P.length / 3 * 2).fill(0), 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('gls', new THREE.Float32BufferAttribute(K, 1)); return g};
  const W = '#f1eee6', B = '#2a6cb3', GL = '#1d3b49', S = '#9aa3a8', PV = '#a9a79f', DK = '#4a5459';
  const term = [], tow = [], han = [];   // x along the runway, +z towards it
  box(term, -23, -2, -8, 23, .25, 22, PV); box(term, -22, 0, -8, 22, 6.6, 8, W); box(term, -20.5, .6, 7.9, 20.5, 5.4, 8.15, GL); box(term, -20.5, 1.2, -8.15, 20.5, 5.0, -7.9, GL);
  box(term, -24, 6.6, -10, 24, 7.2, 13.5, B); box(term, -10, 7.2, -6, 10, 8.6, 6, W); box(term, -10.6, 8.6, -6.6, 10.6, 9, 6.6, B);
  for (let i = -20; i <= 20; i += 8) {box(term, i - .2, .2, 12.4, i + .2, 6.6, 12.8, W); box(term, i - .12, .5, 8, i + .12, 6.4, 8.35, W); box(term, i - .12, .5, -8.35, i + .12, 6.4, -8, W)}
  for (const x of [-7, 7]) box(term, x - 1.6, .25, 8, x + 1.6, 3, 8.3, S); box(term, 23, 0, -4, 25.4, 1.7, 6, S); box(term, -19, .25, 14.5, -14, 1.1, 16.2, '#e0a92c'); box(term, 13, .25, 14.4, 17, 1.9, 16.4, W);
  box(tow, -3, -2, -3, 3, 9.6, 3, W); box(tow, -3.6, 9.6, -3.6, 3.6, 10.1, 3.6, S); box(tow, -3.3, 10.1, -3.3, 3.3, 12.7, 3.3, GL); box(tow, -4, 12.7, -4, 4, 13.2, 4, B); box(tow, -.1, 13.2, -.1, .1, 18, .1, S); for (const s of [2.95, -3.1]) for (let y = 2; y < 9; y += 3) box(tow, -.8, y, s, .8, y + 1.3, s + .15, GL);
  box(han, -23, -2, -20, 23, .2, 34, PV); box(han, -22, 0, -19, 22, 11, 19, '#c9ced3'); box(han, -18, .2, 18.9, 18, 9, 19.2, DK); for (let i = -18; i <= 18; i += 6) box(han, i - .12, .2, 19.1, i + .12, 9, 19.35, S); for (let i = 0; i < 6; i++) box(han, -23 + i * 3, 11 + i * .55, -20, 23 - i * 3, 11.6 + i * .55, 20, '#8d949b'); box(han, -18, 9.4, 19, 18, 10.4, 19.25, B);
  const mat = ctx.std({vcol: true, rough: .75, uniforms: {uOn}, vhead: 'attribute float gls;varying float vG;', vobj: 'vG=gls;', fhead: 'varying float vG;uniform float uOn;', srf: 'if(vG>.5){s.rough=.06;s.coat=1.;s.emi=vec3(1.,.78,.45)*max(0.,uOn-.12)*.5;}'});
  const KIND = {term: [build(term), 23, 22, 10], tow: [build(tow), 5, 5, 18], han: [build(han), 23, 34, 15]};
  const plate = t => {const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#2a6cb3'; g.fillRect(0, 0, 1024, 96); g.fillStyle = '#fff'; g.font = '700 62px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.toUpperCase() + ' AIRPORT', 512, 52, 990); const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; return picture(m)};
  const at = {}, made = new Map(), boxes = [];
  // a level, open piece of land beside the runway, clear of the houses and as free of trees as can be
  const seat = (w, half, deep, from, taken, near) => {
    let best = null, bv = 1e9; const nx = -w.dz, nz = w.dx, ob = ctx.m.fly.sim?.obst;
    for (const s of [1, -1]) for (let d = from; d < 330; d += 12) for (let u = -w.len * .42; u <= w.len * .42; u += 24) {
      if (near && Math.hypot(u - near.u, d * s - near.d) > 260) continue;
      if (taken.some(t => Math.abs(t.u - u) < t.half + half + 6 && Math.abs(t.d - d * s) < t.deep + deep + 6)) continue;
      const X = w.X + w.dx * u + nx * d * s, Z = w.Z + w.dz * u + nz * d * s; let lo = 9, hi = -9, veg = 0, ok = true;
      for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1; j++) {ctx.chart.at(X + w.dx * i * half + nx * j * deep, Z + w.dz * i * half + nz * j * deep, at); if (!(at.sd > 5) || at.lvl > 1) {ok = false; break} lo = Math.min(lo, at.y); hi = Math.max(hi, at.y); veg += at.veg || 0}
      if (!ok || hi - lo > 2.2 || ob?.near?.(X, Z, Math.hypot(half, deep) * .9, 0)) continue;
      const v = veg * 45 + d * .5 + Math.abs(u) * .12 + (near ? Math.hypot(u - near.u, d * s - near.d) * .6 : 0); if (v < bv) {bv = v; best = {u, d: d * s, half, deep, X, Z, y: Math.max(lo, 1.3), s}}
    }
    return best;
  };
  const raise = p => {
    const w = runwayEnd(p.r, 0), taken = [], g = ctx.anchor(p.X, p.Z), list = []; let first = null;
    for (const k of ['term', 'tow', 'han']) {const [geo, half, deep, h] = KIND[k], e = seat(w, half, deep, w.wid / 2 + (k === 'tow' ? 60 : 75), taken, first); if (!e) continue; first ??= e; taken.push(e);
      const m = new THREE.Mesh(geo, mat); m.userData.shared = true; m.position.set(e.X - p.X, e.y, e.Z - p.Z); m.rotation.y = Math.atan2(w.dz * e.s, -w.dx * e.s); ctx.flag(m, {cast: true, mirror: true}); g.add(m);
      if (k === 'term') {const q = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.7), plate(p.title)); q.position.set(0, 7.95, 6.1); m.add(q); const r = q.clone(); r.position.z = -6.1; r.rotation.y = Math.PI; m.add(r)}
      const c = {X: e.X, Z: e.Z, dx: w.dx, dz: w.dz, a: half, b: k === 'tow' ? 4 : k === 'term' ? 10 : 20, h: e.y + h, k}; list.push(c); boxes.push(c)}
    return {g, list};
  };
  let t = 0, busy = false;
  return {hall, walk: hall && {me, start, step, view}, made,
    async ready(p) {if (!p || p.icao === 'VRMM' || made.has(p.icao)) return; made.set(p.icao, null); try {await ctx.chart.need?.(p.X, p.Z, 1800)} catch (e) {made.delete(p.icao); return} ctx.chart.at(p.X, p.Z, at); if (at.lvl > 1) {made.delete(p.icao); return} made.set(p.icao, raise(p))},
    hit(X, Y, Z) {for (const o of boxes) {const x = X - o.X, z = Z - o.Z; if (Y < o.h && Math.abs(x * o.dx + z * o.dz) < o.a && Math.abs(-x * o.dz + z * o.dx) < o.b) return o} return null},
    update(dt, walking) {
      const V = ctx.view; uOn.value = .12 + (ctx.wx.night || 0) * .9;
      if (hall) {const n = X1 > V.X - 320 && X1 < V.X + 260 && V.Z > 300 && V.Z < 1100 && V.Y < 70; hall.T.inside.visible = n; hall.T.outside.visible = Math.hypot(V.X + 260, V.Z - 690) < 16000; const i = walking && V.X < X1 && V.X > -306 ? .2 : .05; uIn.value += (i - uIn.value) * Math.min(1, dt * 3 || 1); ctx.m.velana.hall.visible = false}
      if ((t -= dt) > 0 || busy) return; t = 1; for (const p of ports()) {const d = Math.hypot(p.X - V.X, p.Z - V.Z), m = made.get(p.icao); if (m) m.g.visible = d < 14000; else if (d < 9000 && !made.has(p.icao)) {busy = true; this.ready(p).finally(() => busy = false); break}}
    }};
}
