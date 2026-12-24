// The Lyzal Air fleet in the world of Kandu: a hangar to choose a plane in, trips between the real runways, beside the seaplane of Kandu, which is left as it is.
// Land planes borrow the game while they fly: fly.js stands still and this file fills ctx.ac and ctx.view instead. Everything that is changed is put back at the end.
import * as THREE from './lib/three.module.js';
import {lyzalPlane} from './lz-plane.js';
import {lyzalSim, runwayEnd, bestEnd, marks, GLIDE} from './lz-fly.js';
import {HINT} from './ui-words.js';
import {airports} from './lz-ports.js';
import {crashes} from './lz-crash.js';
import {menu} from './lz-menu.js';

const clamp = (x, a, b) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), D = Math.PI / 180;
const FLEET = [
  ['kandu', 'Seaplane', 'Lands on water'], ['ATR72-600', 'ATR 72-600', 'Turboprop, 70 seats'], ['ATR42-600', 'ATR 42-600', 'Turboprop, 48 seats'],
  ['Dash8-300', 'Dash 8-300', 'Turboprop, 50 seats'], ['Dash8-200', 'Dash 8-200', 'Turboprop, 37 seats'], ['A320', 'Airbus A320', 'Jet, 152 seats'],
  ['A330-200', 'Airbus A330-200', 'Big jet, 246 seats'], ['B737-800', 'Boeing 737-800', 'Jet'], ['B787-9', 'Boeing 787-9', 'Big jet'],
  ['KingAir350', 'King Air 350', 'Small turboprop, 8 seats'], ['Dash8-Amb', 'Air Ambulance', 'Dash 8, medical flights'], ['Do228-MPA', 'Coast Guard', 'Dornier 228, sea patrol'],
  ['C-130J', 'C-130J Hercules', 'Four engines, cargo'], ['C-295', 'C-295', 'Military transport']];
const CSS = `
.home h1{white-space:nowrap;padding-bottom:.14em}.home .ttl{flex-wrap:wrap;gap:6px 16px}
.lz-pick{min-height:56px;padding:0 20px;border-radius:14px;background:#0a4aa3;color:#fff;font-size:18px;font-weight:600;text-align:center;white-space:nowrap}
.lz .card{width:min(100%,980px)}.lz h2{margin-bottom:14px}
.lz-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(164px,1fr));gap:10px}
.lz-p{display:block;border-radius:14px;background:rgba(255,255,255,.08);padding:8px 10px 10px;text-align:left;touch-action:pan-y}
.lz-p img{display:block;width:100%;aspect-ratio:2;object-fit:contain}.lz-p b{display:block;font-size:16px;line-height:1.25;font-weight:600}.lz-p span{display:block;font-size:13px;line-height:1.3;color:#b9d0d9}
.lz-p[aria-checked=true]{background:#fff;color:var(--ink)}.lz-p[aria-checked=true] span{color:#48626f}
.lz-bar{position:sticky;bottom:-26px;display:flex;flex-wrap:wrap;align-items:end;gap:10px 14px;margin:16px -24px -26px;padding:14px 24px 20px;background:var(--deep);box-shadow:0 -1px 0 rgba(255,255,255,.14)}
.lz-bar label{flex:1 1 180px;min-width:0;font-size:14px;color:#cfe0e6}.lz-bar select{display:block;width:100%;height:52px;margin-top:4px;padding:0 12px;border:0;border-radius:12px;background:rgba(255,255,255,.13);color:#fff;font-size:17px}.lz-bar option{color:#111}
.lz-bar .fly{flex:1 1 180px}.lz-bar p{flex:2 1 280px;font-size:15px;color:#cfe0e6}.lz .x{color:#fff}
.lz-arr .card{width:min(100%,460px)}.lz-arr .facts{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:8px 16px;margin:14px 0 0;padding:12px 0;border:solid rgba(255,255,255,.16);border-width:1px 0}.lz-arr .facts dt{font-weight:500;color:#b9d0d9}.lz-arr .facts dd{color:#fff}.lz-arr .acts{display:grid;gap:10px;margin-top:18px}.lz-arr .big{font-size:64px;font-weight:600;letter-spacing:-.04em;line-height:1}
@media (max-width:859px) and (orientation:portrait){.home .go .lz-pick{flex:1 1 100%}}
@media (min-width:860px) and (min-height:600px){.home .go{flex-wrap:wrap!important}}
@media (max-width:520px){.lz-grid{grid-template-columns:1fr 1fr}}`;

export function make(ctx) {
  const F = ctx.m.fly, P = ctx.m.plane, UI = ctx.m.ui, I = ctx.input, g = ctx.game, ac = ctx.ac, snd = () => ctx.m.sound, at = {};
  if (!F || !P || !UI) return null;
  const A = lyzalPlane(ctx), root = UI.root;
  const K = 'lyzal-v1', keep = {plane: 'kandu', from: 'VRMM', to: 'VRCF', seen: {}, coins: 0, stars: {}};
  try {const j = JSON.parse(localStorage.getItem(K) || '{}'); for (const k of ['plane', 'from', 'to']) if (typeof j[k] === 'string') keep[k] = j[k]; if (j.seen && typeof j.seen === 'object') keep.seen = j.seen; if (j.coins > 0) keep.coins = Math.round(+j.coins) || 0; if (j.stars && typeof j.stars === 'object') keep.stars = j.stars} catch (e) {}
  if (!FLEET.some(f => f[0] === keep.plane)) keep.plane = 'kandu';
  const save = () => {try {localStorage.setItem(K, JSON.stringify(keep))} catch (e) {}};
  const isLand = id => id !== 'kandu', nameOf = id => FLEET.find(f => f[0] === id)[1];

  // ---------- airports: the runways of the game, each with its place on the map
  let ports = [], walking = false;
  const ready = ctx.json('data/runways.json').then(l => {
    ports = l.map(r => {
      const X = (r.X0 + r.X1) / 2, Z = (r.Z0 + r.Z1) / 2, title = r.icao === 'VRMM' ? 'Velana' : r.name.replace(/ (International )?Airport.*/, '').replace(/^Villa.*/, 'Maamigili');
      const s = ctx.sites.filter(s => s.kind === 'airport' || s.kind === 'hub').find(s => Math.hypot(s.X - X, s.Z - Z) < 3500);
      return {r, icao: r.icao, X, Z, title, site: s || {id: 'rw-' + r.icao, code: r.icao, X, Z, title, atoll: '', kind: 'airport', host: ''}};
    }).sort((a, b) => a.Z - b.Z);
    if (!ports.some(p => p.icao === keep.from)) keep.from = 'VRMM'; if (!ports.some(p => p.icao === keep.to)) keep.to = 'VRCF'; fillPorts();
  });
  const port = c => ports.find(p => p.icao === c);
  const velana = (X, Z) => X > -260 && X < 395 && Z > -2560 && Z < 1560;   // the flat ground of the airport, as in stunt.js
  const onStrip = (X, Z) => {for (const p of ports) {if (Math.abs(p.X - X) > 2500 || Math.abs(p.Z - Z) > 2500) continue; const w = p.w ??= runwayEnd(p.r, 0), x = X - w.X, z = Z - w.Z; if (Math.abs(x * w.dx + z * w.dz) < w.len / 2 + 30 && Math.abs(x * -w.dz + z * w.dx) < w.wid / 2 + 3) return p} return null};
  const spot = {y: 0, land: false, strip: false};
  const world = {
    ground(X, Z) {
      const s = onStrip(X, Z);
      if (velana(X, Z)) {spot.y = 2.02; spot.land = true; spot.strip = !!s; return spot}
      if (s) {spot.y = 1.8; spot.land = spot.strip = true; return spot}
      ctx.chart.at(X, Z, at); spot.land = at.sd > 0; spot.strip = false; spot.y = at.sd > 0 ? at.y : 0; return spot;
    },
    hit: (X, Y, Z) => velana(X, Z) && X > 150 || onStrip(X, Z) ? null : ctx.m.velana?.hit?.(X, Y, Z) || AP.hit(X, Y, Z) || (Y < 60 && F.sim?.obst?.near?.(X, Z, 1.6, Y) || null)};
  const S = lyzalSim(world), AP = airports(ctx, () => ports, runwayEnd), C = crashes(ctx, A, S, world);
  {const pu = P.update; P.update = dt => {pu(dt); AP.update(dt, walking)}}

  let on = false;
  const eyeOf = J => ({x: -J.eye[0], y: J.eye[1], z: -(J.noseZ - J.eye[2]) - (J.id === 'C-130J' ? .62 : /C-295|Do228/.test(J.id) ? .28 : 0)});

  // ---------- the screens
  const el = (t, c, ...k) => {const e = document.createElement(t); if (c) e.className = c; e.append(...k); return e};
  const btn = (c, label, f) => {const b = el('button', c, label); b.type = 'button'; b.dataset.ui = ''; b.addEventListener('click', () => {snd()?.ui?.('tap'); f(b)}); return b};
  const css = el('style'); css.textContent = CSS; document.head.append(css);
  const pickBtn = btn('lz-pick', '', () => M.show(true));
  root.querySelector('.home .go')?.append(pickBtn);
  const sub = root.querySelector('.home header p'); if (sub) sub.textContent = 'Fly across the Maldives, from airport to airport and reef to reef.';
  const label = () => {pickBtn.textContent = 'Main menu'};
  let sel = keep.plane;
  const grid = el('div', 'lz-grid'); grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', 'Plane');
  const cards = FLEET.map(([id, n, note]) => {const im = el('img'); im.src = `lyzal/${id}-side.webp`; if (id === 'kandu') im.style.borderRadius = '8px'; im.alt = ''; im.loading = 'lazy'; const b = btn('lz-p', '', () => {sel = id; draw()}); b.setAttribute('role', 'radio'); b.append(im, el('b', '', n), el('span', '', note)); grid.append(b); return b});
  const selF = el('select'), selT = el('select'), labF = el('label', '', 'From', selF), labT = el('label', '', 'To', selT), say1 = el('p'), goB = btn('fly', 'Fly', () => go());
  for (const s of [selF, selT]) s.dataset.ui = '';
  const fillPorts = () => {for (const [s, k] of [[selF, 'from'], [selT, 'to']]) {s.replaceChildren(...ports.map(p => {const o = el('option', '', p.title + (keep.seen[p.icao] ? ' \u2713' : '')); o.value = p.icao; return o})); s.value = keep[k]}};
  selF.addEventListener('change', () => {if (selF.value === selT.value) selT.value = selF.value === 'VRMM' ? 'VRCF' : 'VRMM'}); selT.addEventListener('change', () => {if (selF.value === selT.value) selF.value = selT.value === 'VRMM' ? 'VRCF' : 'VRMM'});
  const closeB = btn('x ic', '\u2715', () => hangar(false)); closeB.setAttribute('aria-label', 'Close');
  const card = el('div', 'card', closeB, el('h2', '', 'Choose a plane'), grid, el('div', 'lz-bar', labF, labT, say1, goB)); card.dataset.ui = '';
  const sheet = el('section', 'over lz', card); sheet.hidden = true; sheet.setAttribute('aria-label', 'Choose a plane'); root.append(sheet);
  const arrB = el('div', 'card'); arrB.dataset.ui = ''; const arr = el('section', 'over lz lz-arr', arrB); arr.hidden = true; root.append(arr);
  const draw = () => {cards.forEach((b, i) => b.setAttribute('aria-checked', String(FLEET[i][0] === sel))); const l = isLand(sel); labF.hidden = labT.hidden = !l; say1.hidden = l; say1.textContent = 'This one lands on water. Choose where to go on the start screen.'; goB.textContent = l ? 'Fly' : 'Use this plane'};
  const hangar = v => {sheet.hidden = !v; if (v) {arr.hidden = true; fillPorts(); draw(); card.scrollTop = 0} else if (on && UI.screen === 'flight') {if (done) arr.hidden = false; else I.enabled = true}};
  let busy = false;
  const wait = async (f, t) => {if (busy) return; busy = true; try {await f()} catch (e) {console.error('lyzal', e); UI.pop?.(t || 'That plane could not be loaded. Check the connection and try again.', 5)} busy = false; label()};
  let mission = null;
  const M = menu({el, btn, root, coins: () => keep.coins, stars: id => keep.stars[id] || 0, does: {
    free: () => {mission = null; hangar(true)}, sea: () => M.show(false), settings: () => {M.show(false); UI.show('set')}, walk: () => wait(walkIn, 'The terminal could not be opened. Try again.'),
    inspect: () => wait(async () => {mission = null; if (!isLand(keep.plane)) keep.plane = 'A320'; await enter(); UI.show('photo')}),
    mission: m => wait(async () => {mission = {m, leg: 0, best: 0}; keep.plane = m.plane; [keep.from, keep.to] = m.route; save(); M.list(false); await enter(); pop(m.brief, 7)})}});
  // the menu comes back with the start screen, but not over the map or the pages one opens from there
  let was = ''; new MutationObserver(() => {const n = root.dataset.scr; if (n === 'home' && !['map', 'home', 'log', 'help', 'credits'].includes(was)) M.show(true); else if (n !== 'home') M.show(false); was = n}).observe(root, {attributes: true, attributeFilter: ['data-scr']});
  const go = async () => {
    if (busy) return; busy = true; goB.textContent = 'Getting it ready\u2026';
    try {
      keep.plane = sel; if (isLand(sel)) {keep.from = selF.value; keep.to = selT.value} save();
      mission = null; if (isLand(sel)) {await enter(); sheet.hidden = true}
      else {if (on) UI.show('home'); sheet.hidden = true; M.show(false)}
    } catch (e) {console.error('lyzal', e); UI.pop?.('That plane could not be loaded. Check the connection and try again.', 5)}
    busy = false; draw(); label();
  };

  // ---------- flying a land plane
  let held = null, fade = 0, to = 0, over = 0, warp = 1, acc = 0, take = 0, cam = 'chase', cut = true, done = false, fromP = null, toP = null, asked = false, pauseB = null, eng = null;
  const pop = (t, s) => UI.pop?.(t, s), nav = {hint: 'lz', warn: '', say: '', dist: 0, eta: Infinity, lane: null, rings: [], path: null, total: 1};
  HINT.lz = (d, f, n) => n.say;
  const metres = m => g.units === 'metric' ? `${Math.round(m / 50) * 50} m` : `${Math.round(m / .3048 / 100) * 100} ft`, speed = v => g.units === 'metric' ? `${Math.round(v * 3.6 / 5) * 5} km/h` : `${Math.round(v / .514444 / 5) * 5} kt`;
  const cur = {st: '', t: 0};
  const words = () => {
    const w = S.to, n = nav, l = S.guide; n.dist = S.dist; n.eta = S.V > 20 ? S.dist / S.V : Infinity; n.total = S.total || 1;
    n.warn = S.dead ? '' : S.stalled ? 'stall' : !S.grounded && S.agl < 120 && S.vs < -8 ? 'sink' : Math.abs(S.bank) > .96 ? 'bank' : S.V > S.h.top * 1.06 ? 'overspeed' : '';
    const fin = S.aloft && !S.grounded && w && S.leg === 'final' && S.dist < 14000;
    n.lane = fin && S.agl > 14 ? {X: w.X, Z: w.Z, hdg: w.hdg, len: w.len, wid: w.wid, aimX: w.aimX, aimZ: w.aimZ, along: S.along, dev: S.dev} : null;
    let t = '';
    if (S.grounded && !S.aloft) t = I.thr < .5 ? 'Push the power all the way up.' : S.V < S.h.rotation * .88 ? 'Full power. It keeps itself on the middle of the runway.' : 'Pull back gently and it will leave the ground.';
    else if (S.grounded) t = 'Down. Power off, and the brakes do the rest.';
    else if (S.agl < 260 && S.dist > 9000) t = 'Airborne. The wheels go up by themselves. Let it climb.';
    else if (fin) {
      const high = S.Y - 4 - Math.max(0, S.along) * GLIDE, v = S.along > 6500 ? S.h.stall * 1.65 : S.approach;
      t = S.agl < 12 ? 'Power off, and let it settle.' : S.V > v * 1.18 ? `Take some power off and slow to ${speed(v)}.` : S.V < v * .9 ? `A little more power, up to ${speed(v)}.` : S.lined ? 'Lined up. Let go of the stick and it follows the dots down.' : Math.abs(S.dev) > 60 + S.along * .1 ? `The runway is to your ${S.dev > 0 ? 'left' : 'right'}. Line up with it.` : high > 60 ? 'A bit high. Ease the nose down.' : high < -40 ? 'A bit low. Pull back a little.' : 'Follow the dots down to the runway.';
    } else if (w && l) {
      const fx = w.aimX - w.dx * 10000, fz = w.aimZ - w.dz * 10000, b = Math.atan2(fx - S.X, -(fz - S.Z)), r = wrap(b - S.trk);
      t = Math.abs(r) > .2 ? `Turn ${r < 0 ? 'left' : 'right'} to ${String(Math.round(((b / D) % 360 + 360) % 360) || 360).padStart(3, '0')}\u00b0.` : S.agl < 350 && S.dist > 16000 ? `On course. Climb to about ${metres(600)}.` : S.dist > 16000 ? `On course for ${toP.title}. Skip ahead saves time.` : `${toP.title} is close. Slow down and look for the runway.`;
    }
    if (t !== cur.st && ctx.time - cur.t > 1.2) {cur.st = t; cur.t = ctx.time} n.say = cur.st;
  };
  const fill = () => {
    const J = A.meta; ac.X = S.X; ac.Y = S.Y; ac.Z = S.Z; ac.q.setFromEuler(e0.set(S.pitch, -S.hdg, -S.bank, 'YXZ'));
    const h = Math.cos(S.climb) * S.V; ac.v.set(Math.sin(S.trk) * h, S.vs, -Math.cos(S.trk) * h); ac.w.set(0, 0, 0);
    Object.assign(ac, {ias: S.V, gs: h, alt: Math.max(0, S.Y - J.gearH - 1.8), agl: S.agl, vs: S.grounded ? 0 : S.vs, hdg: S.hdg, trk: S.trk, pitch: S.pitch, bank: S.bank, thr: S.thr, rpm: S.spool, reverse: 0, flaps: S.flaps, ail: S.ail, ele: S.ele, rud: S.rud, wrud: 0, wrudDown: false,
      onWater: false, plane: 0, stall: S.stalled && !S.grounded ? 1 : 0, moored: false, nz: 1, ax: 0, aoa: 0, beta: 0, aloft: S.aloft, grounded: S.grounded});
    ac.np[0] = ac.np[1] = J.jet ? 0 : .32 + .62 * S.spool; ac.engine[0] = ac.engine[1] = J.jet ? 0 : 1; for (const o of ac.floats) {o.wet = 0; o.spd = 0}
  };
  const e0 = new THREE.Euler(), v = new THREE.Vector3(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), Z0 = new THREE.Vector3(), c = {yaw: 0, pit: 0, rol: 0};
  const look = dt => {
    const V = ctx.view, L = I.look, J = A.meta, tall = clamp((1.35 - (ctx.cam.aspect || 1.7)) / .8, 0, 1), e = k => cut ? 1 : 1 - Math.exp(-dt * k);
    if (cam === 'fly-by') {F.cameras.update(dt); return}
    if (cam !== 'chase') {
      const p = cam === 'cockpit' ? eyeOf(J) : {x: -J.span * .44, y: J.span * .05 + 1.6, z: J.span * .20};
      v.set(p.x, p.y, p.z).applyQuaternion(ac.q); V.X = ac.X + v.x; V.Y = ac.Y + v.y; V.Z = ac.Z + v.z;
      q1.setFromEuler(e0.set(clamp((cam === 'cockpit' ? -.07 : -.12) + L.pitch, -1.4, 1.4), (cam === 'cockpit' ? 0 : -.75) + L.yaw, 0, 'YXZ')); V.q.copy(ac.q).multiply(q1); V.fov = (60 + tall * 14) / Math.pow(L.zoom, .6); return;
    }
    if (cut) {c.yaw = S.trk; c.pit = S.climb; c.rol = S.bank}
    c.yaw += wrap(S.trk - c.yaw) * e(2.6); c.pit += (S.climb * .7 - c.pit) * e(2); c.rol += (S.bank - c.rol) * e(3);
    const d = J.cam * (1.12 + tall * .3) + 2.5 * clamp(S.V / 120, 0, 1) * J.cam * .04, yw = c.yaw - L.yaw, pt = clamp(.21 - c.pit * .8 - L.pitch, -.3, 1.45);
    let X = ac.X - Math.sin(yw) * Math.cos(pt) * d, Z = ac.Z + Math.cos(yw) * Math.cos(pt) * d, Y = ac.Y + Math.sin(pt) * d; const gr = world.ground(X, Z); Y = Math.max(Y, gr.y + 1.6);
    const free = 1 - clamp((Math.abs(L.yaw) + Math.abs(L.pitch)) * 1.6, 0, 1), a = J.cam * .8 * free;
    V.X = X; V.Y = Y; V.Z = Z; v.set(ac.X + Math.sin(yw) * a - X, ac.Y + J.cam * .05 + c.pit * a * .5 - Y, ac.Z - Math.cos(yw) * a - Z).normalize(); m4.lookAt(Z0, v, UP); V.q.setFromRotationMatrix(m4); q1.setFromAxisAngle(Z0.set(0, 0, 1), -c.rol * .16 * free); Z0.set(0, 0, 0); V.q.multiply(q1); V.fov = clamp((50 + tall * 13 + 8 * clamp((S.V - 30) / 120, 0, 1)) / Math.pow(L.zoom, .8), 14, 96);
  };
  // jets: a rush of air and a thin whine, for the recorded propellers do not fit them
  const voice = () => {
    const x = snd()?.context, K = snd()?.desk?.D; if (!x || !K || x.state !== 'running') return;
    if (!eng) {
      const n = x.sampleRate * 2 | 0, b = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = x.createBufferSource(), f = x.createBiquadFilter(), a = x.createGain(), o = x.createOscillator(), oa = x.createGain(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.Q.value = .5; a.gain.value = oa.gain.value = 0; o.type = 'sine'; s.connect(f); f.connect(a); a.connect(K.tone); o.connect(oa); oa.connect(K.tone); s.start(); o.start(); eng = {f, a, o, oa};
    }
    const t = x.currentTime, live = on && A.meta?.jet ? 1 : 0, d = Math.hypot(ctx.view.X - ac.X, ctx.view.Y - ac.Y, ctx.view.Z - ac.Z), k = live / (1 + Math.max(0, d - 50) / 110) * (cam === 'cockpit' ? .5 : 1);
    eng.f.frequency.setTargetAtTime(180 + 1500 * S.spool ** 1.4, t, .15); eng.a.gain.setTargetAtTime(k * (.05 + .34 * S.spool), t, .12); eng.o.frequency.setTargetAtTime(900 + 1700 * S.spool, t, .2); eng.oa.gain.setTargetAtTime(k * .012, t, .15);
  };
  const reset = f => {C.clear(); arr.hidden = true; crashCard = false; if (UI.screen === 'flight') I.enabled = true; f(); cut = true; over = 0; acc = 0; warp = 1; S.auto = S.auto && true; I.setThr(S.thr); I.manualFlaps = false; I.setFlaps(S.wantFlaps, false); F.cameras.cut(); fill(); words()};
  const again = () => {done = false; arr.hidden = true; S.auto = false; g.auto = false; reset(() => S.trip(bestEnd(fromP.r, ctx.wx.windFrom), bestEnd(toP.r, ctx.wx.windFrom))); I.setThr(0); I.enabled = UI.screen === 'flight'; cur.st = ''; asked = false};
  let crashCard = false;
  let hold = null;   // something to do once the picture is white
  const dip = f => {if (hold) return; veilN++; hold = f; to = 1};
  const arrive = () => {
    const p = onStrip(S.X, S.Z), w = S.land.on ? S.to : p && Math.cos(runwayEnd(p.r, 0).hdg - S.hdg) >= 0 ? runwayEnd(p.r, 0) : p && runwayEnd(p.r, 1);
    if (!p) {pop('Stopped beside the runway. Full power takes you off again.', 5); S.aloft = false; return}
    done = true; const m = marks({...S.land, on: true}, w), l = S.land; keep.seen[p.icao] = Math.max(keep.seen[p.icao] || 0, l.auto ? 1 : m.total);
    const n = Object.keys(keep.seen).length, here = p === toP, J = here && mission; let won = '', next = null;
    if (J) {J.best += m.total; if (++J.leg < J.m.route.length - 1) next = J; else {const st = l.auto ? 1 : J.best / J.leg >= 80 ? 3 : J.best / J.leg >= 55 ? 2 : 1, old = keep.stars[J.m.id] || 0, pay = old ? Math.round(J.m.pay / 4) : J.m.pay; keep.stars[J.m.id] = Math.max(old, st); keep.coins += pay; won = `Mission complete: ${J.m.title}. ${'\u2605'.repeat(st)} You earned ${pay} coins.`; mission = null}}
    save();
    const stat = (a, b) => el('div', '', el('dt', '', a), el('dd', '', b));
    const facts = el('dl', 'facts', stat('Touchdown', g.units === 'metric' ? l.sink.toFixed(1) + ' m/s' : Math.round(l.sink / .00508) + ' ft/min'), stat('Speed', speed(l.speed)), stat('From the middle', Math.abs(l.dev) < 1 || !l.on ? 'None' : `${Math.round(Math.abs(l.dev))} m`));
    arrB.replaceChildren(el('h2', '', `${here ? 'Welcome to' : 'You landed at'} ${p.title}`), el('p', 'lead', `${A.meta.name}, ${l.auto ? 'landed by the autopilot' : m.total >= 90 ? 'as smooth as it gets' : m.total >= 70 ? 'a lovely landing' : m.total >= 45 ? 'a good landing' : 'down safely'}. ${n} of ${ports.length} airports visited.`), won || next ? el('p', '', won || 'The patient is on board. Now fly them back.') : '', el('div', 'big', String(m.total)), facts,
      el('div', 'acts', next ? btn('fly', 'Continue the mission', () => wait(async () => {keep.from = p.icao; keep.to = next.m.route[next.leg + 1]; await enter()})) : btn('fly', 'Fly on from here', () => {mission = null; keep.from = p.icao; keep.to = p.icao === 'VRMM' ? 'VRCF' : 'VRMM'; hangar(true)}), btn('sec', 'Look around', () => {arr.hidden = true; UI.show('photo')}), btn('sec', 'Back to the start screen', () => {arr.hidden = true; UI.show('home')})));
    I.enabled = false; I.clear(); arr.hidden = false; snd()?.ui?.('stamp');
  };
  const update = dt => {
    if (fade !== to) fade += clamp(to - fade, -dt * 2.4, dt * 2.4); if (ctx.P) ctx.P.exposure = fade < .002 ? 1 : Math.pow(2, 9 * fade * fade);
    if (hold && fade >= 1) {const f = hold; hold = null; f(); Promise.race([ctx.chart.fill?.(S.X, S.Z), new Promise(r => setTimeout(r, 6000))]).catch(() => {}).then(() => to = 0)}
    const u = I.update(dt); S.level = F.level;
    if (S.auto && u.on && I.enabled) {take += dt; if (take > .15) setAuto(false)} else take = 0;
    if (S.dead) {
      if (C.on && C.age > 4.5 && !crashCard && over < 9) {crashCard = true; const l = C.list(), near = S.aloft && S.to && S.dist < 25000;
        arrB.replaceChildren(el('h2', '', S.dead === 'sea' ? 'You came down in the sea' : S.dead === 'wall' ? 'You hit a building' : S.dead === 'wing' ? 'A wing touched the ground' : 'That was too hard'), el('p', 'lead', S.dead === 'sea' ? 'This plane has wheels, so it needs a runway.' : S.dead === 'wall' ? 'Stay higher until you are past the buildings.' : S.dead === 'wing' ? 'Keep the wings level close to the ground.' : 'Ease the nose up just before the wheels touch.'),
          el('div', 'lz-parts', ...l.map(([n, d]) => el('span', '', n[0].toUpperCase() + n.slice(1) + (d >= 1 ? ' broken' : ' damaged')))), el('div', 'acts', btn('fly', near ? 'Try the landing again' : 'Try again', () => {over = 9}), btn('sec', 'Start again from the runway', () => dip(again)), btn('sec', 'Main menu', () => {arr.hidden = true; UI.show('home')})));
        I.enabled = false; I.clear(); arr.hidden = false}
      if (over >= 9 && !hold && to === 0) dip(() => reset(() => S.aloft && S.to && S.dist < 25000 ? S.final(S.to, 6500) : S.stand(S.from)))}
    else if (!hold && !done && fade < .9) {
      if (warp > 1 && !canWarp()) warp = 1; acc += Math.min(dt, .1) * warp; const h = 1 / 60; let n = 0;
      while (acc >= h && n++ < 30 && !S.dead) {
        acc -= h; S.step(h, {x: u.x, y: u.y, rud: u.rud, thr: Math.max(0, I.thr), flaps: I.manualFlaps ? I.flaps : null});
        if (S.event === 'touchdown') {snd()?.ui?.('tap'); pop(S.land.sink < 1.6 ? 'Smooth landing' : S.land.sink < 3.5 ? 'Down' : 'Down, and it was felt', 3)}
        else if (S.event === 'stopped') {arrive(); break}
      }
      if (S.auto) I.setThr(S.thr); if (!I.manualFlaps) I.setFlaps(S.wantFlaps, false);
      if (S.dead) {over = 0; warp = 1; S.auto = g.auto = false; if (cam !== 'chase') setCam('chase'); fill(); C.start(S.dead); ctx.m.sound && snd()?.crash?.(); S.spool = 0; I.setThr(0); pop(S.dead === 'sea' ? 'Into the sea' : S.dead === 'wall' ? 'Into a building' : S.dead === 'wing' ? 'Wing strike' : 'Hard landing', 3)}
      if (!asked && S.to && S.aloft && S.dist < 34000) {asked = true; ctx.chart.need?.(toP.X, toP.Z, 3600)}
    }
    g.phase = S.leg === 'final' && S.dist < 14000 ? 'approach' : 'cruise'; fill(); if (C.on) {C.update(dt); ac.thr = ac.np[0] = ac.np[1] = ac.engine[0] = ac.engine[1] = 0; ac.ias = ac.gs = C.speed; ac.vs = ac.alt = ac.agl = 0} look(dt); if (cut) ctx.post?.cut?.(); cut = false; voice(); words();
  };
  const drawn = dt => {P.group.visible = false; A.group.visible = true; const f = ctx.focus; f.X = ac.X; f.Y = ac.Y; f.Z = ac.Z; f.r = cam === 'cockpit' ? 10 : A.meta.span * .62; A.draw({ail: S.ail, ele: S.ele, rud: S.rud, flaps: S.flaps, gear: S.gear, spool: S.spool}, g.paused ? 0 : dt * Math.min(warp, 1), cam === 'cockpit')};
  const canWarp = () => S.aloft && !S.grounded && S.agl > 200 && S.dist > 14000, canSkip = () => !hold && S.aloft && !S.grounded && S.agl > 60 && S.dist > 16000;
  const setAuto = x => {x = !!x; if (x === S.auto) return; S.auto = x; g.auto = x; if (!x) I.setThr(S.thr); ctx.emit('auto', x)};
  const VIEWS = ['chase', 'cockpit', 'wing', 'fly-by'], orbit = F.cameras.set;
  const setCam = n => {cam = VIEWS.includes(n) ? n : 'chase'; if (cam === 'fly-by') orbit.call(F.cameras, 'fly-by'); else g.cam = cam; I.look.yaw = I.look.pitch = 0; cut = true};
  const swap = (o, k, d) => {held.push([o, k, Object.getOwnPropertyDescriptor(o, k)]); Object.defineProperty(o, k, {configurable: true, enumerable: true, ...d})}, val = x => ({value: x, writable: true});
  const leave = () => {
    if (!on) return; on = false; done = false; arr.hidden = true; C.clear(); walking = false; delete root.dataset.walk; walkUI.hidden = true; for (const [o, k, d] of held.reverse()) if (d) Object.defineProperty(o, k, d); else delete o[k]; held = null;
    g.stunt = false; g.outline = null; g.cam = 'chase'; F.cameras.set('chase'); A.group.visible = false; P.group.visible = true; ctx.focus.r = 14; if (ctx.P) ctx.P.exposure = 1; fade = to = 0; hold = null; if (pauseB) pauseB.b.textContent = pauseB.t; if (eng) {const t = snd().context.currentTime; eng.a.gain.setTargetAtTime(0, t, .05); eng.oa.gain.setTargetAtTime(0, t, .05)}
  };
  // white until the ground here is drawn, so that nobody takes off over water that should be an island
  let veilN = 0; const whenDrawn = async () => {const n = ++veilN; fade = to = 1; await new Promise(r => setTimeout(r, 80)); await Promise.race([Promise.resolve(ctx.chart.fill?.()).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); if (n === veilN && on && !hold) to = 0};
  const take_over = (upd, drw) => {
    if (on) return;
      const pu = P.update, fm = F.menu; on = true; held = [];
      swap(F, 'update', val(upd)); swap(P, 'update', val(dt => {pu(dt); drw(dt)})); swap(F, 'menu', val((...a) => {leave(); return fm.apply(F, a)})); swap(F, 'start', val(async () => {again(); return true}));
      swap(F, 'nav', val(nav)); swap(F, 'lesson', val({on: false})); swap(F, 'auto', {get: () => S.auto, set: setAuto}); swap(F, 'warp', {get: () => warp, set: n => {warp = canWarp() ? clamp(n, 1, 4) : 1}}); swap(F, 'canWarp', {get: canWarp}); swap(F, 'canSkip', {get: () => canSkip() ? 'cruise' : ''}); swap(F, 'state', {get: () => ({crashed: !!S.dead, busy: 0})});
      swap(F, 'skip', val(() => {if (canSkip()) dip(() => reset(() => S.final(S.to, A.meta.jet ? 11000 : 8500)))})); swap(F, 'undock', val(() => {})); swap(F, 'retry', val(() => {over = 9}));
      swap(F, 'cam', {get: () => cam, set: setCam}); swap(F, 'nextCam', val((d = 1) => setCam(VIEWS[(VIEWS.indexOf(cam) + d + 4) % 4]))); const C = F.cameras; swap(C, 'next', val(F.nextCam)); C.orbit(null); swap(C, 'set', val(setCam));
      const p = [...root.querySelectorAll('.pause button')].find(e => /from the lane/.test(e.textContent)); pauseB = p ? {b: p, t: p.textContent} : null; if (p) p.textContent = 'Start again from the runway';
  };
  // ---------- on foot in the departures hall
  const stickEl = el('i'), walkUI = el('div', 'lz-walk', el('p', '', 'Walk with your left thumb. Drag on the right to look around.'), btn('', 'Leave the terminal', () => UI.show('home')), stickEl); walkUI.hidden = true; root.append(walkUI);
  const walkIn = async () => {
    const W = AP.walk; if (!W) throw new Error('no terminal'); await ready; if (on) leave(); if (ctx.stunt?.on) ctx.stunt.leave();
    W.start(); W.view(ctx.view); await Promise.race([ctx.chart.need?.(-260, 690, 2500), new Promise(r => setTimeout(r, 6000))]);
    take_over(dt => {
      if (fade !== to) fade += clamp(to - fade, -dt * 2.4, dt * 2.4); if (ctx.P) ctx.P.exposure = fade < .002 ? 1 : Math.pow(2, 9 * fade * fade);
      const u = I.update(dt), L = I.look; W.me.yaw = wrap(W.me.yaw + L.yaw); W.me.pitch = clamp(W.me.pitch + L.pitch, -1.2, 1.2); L.yaw = L.pitch = 0; L.back = false;
      W.step(Math.min(dt, .05), u.x, -u.y * (I.invertY ? -1 : 1)); W.view(ctx.view); ac.X = ctx.view.X; ac.Y = ctx.view.Y; ac.Z = ctx.view.Z; ac.v.set(0, 0, 0); ac.ias = ac.gs = ac.thr = ac.np[0] = ac.np[1] = ac.engine[0] = ac.engine[1] = 0;
      const s = I.stick, h = I.home(); stickEl.style.left = (s.on ? s.cx : h[0]) + 'px'; stickEl.style.top = (s.on ? s.cy : h[1]) + 'px'; stickEl.style.setProperty('--x', s.x * 46 + 'px'); stickEl.style.setProperty('--y', s.y * 46 * (I.invertY ? -1 : 1) + 'px');
      if (cut) ctx.post?.cut?.(); cut = false;
    }, () => {P.group.visible = A.group.visible = false; const f = ctx.focus; f.X = ctx.view.X; f.Y = 5; f.Z = ctx.view.Z; f.r = 40});
    swap(I, 'zones', val(() => ({stick: [0, innerHeight * .2, innerWidth * .46, innerHeight], thr: [-9, -9, -8, -8]})));
    walking = true; g.stunt = true; g.auto = false; g.phase = 'cruise'; nav.say = nav.warn = ''; nav.lane = null; S.aloft = false; S.dead = ''; cut = true; whenDrawn(); root.dataset.walk = ''; walkUI.hidden = false; UI.show('flight'); I.enabled = true;
  };
  const enter = async () => {
    await ready; if (ctx.stunt?.on) ctx.stunt.leave();
    const f = port(keep.from), t = port(keep.to); await A.load(keep.plane); S.load(A.meta); fromP = f; toP = t;
    await Promise.race([ctx.chart.need?.(f.X, f.Z, 3200), new Promise(r => setTimeout(r, 7000))]);
    if (walking) leave(); take_over(update, drawn);
    AP.ready(f); g.stunt = true; g.from = f.site; g.to = t.site; g.auto = false; g.kind = 'free'; g.phase = 'cruise'; cam = 'chase'; g.cam = 'chase';
    const J = A.meta, w = J.span / 2, k = J.cam / 32; g.outline = [[[0, 1, -2 * k], [w, 1.4 * k, -.4 * k], [w, 1.4 * k, 1.2 * k], [0, 1, 3 * k], .5 * k], [[0, 1, -2 * k], [-w, 1.4 * k, -.4 * k], [-w, 1.4 * k, 1.2 * k], [0, 1, 3 * k], .5 * k], [[0, 0, -J.noseZ * .92], [0, .4 * k, J.noseZ * .92], 2.7 * k], [[0, 1, J.noseZ * .6], [0, 5 * k, J.noseZ * .85], [0, 5 * k, J.noseZ], [0, 1, J.noseZ], .4]];
    again(); UI.show('flight'); I.enabled = true; whenDrawn(); pop(`${f.title}, cleared for take-off to ${t.title}`, 5);
  };
  label();
  M.show(true);
  return {ports3d: AP, crash: C, menu: M, walkIn, get walking() {return walking}, sim: S, plane: A, enter, leave, keep, hangar, setCam, get on() {return on}, get ports() {return ports}};
}
