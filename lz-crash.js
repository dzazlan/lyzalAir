// What a crash does: the break-up and rigid pieces of Lyzal Air (lz-wreck.js, lz-damage.js), on the ground and the sea of this world, with fire and smoke.
import * as THREE from './lib/three.module.js';
import {createWreck, stepWreck, createRigidDebris, stepRigidDebris} from './lz-wreck.js';
import {impactDamage, landingLoads} from './lz-damage.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, FLIP = new Q().setFromAxisAngle(new V3(0, 1, 0), Math.PI), KG = {'A320': 62e3, 'A330-200': 18e4, 'B737-800': 62e3, 'B787-9': 19e4, 'ATR72-600': 21e3, 'ATR42-600': 17e3, 'Dash8-300': 18e3, 'KingAir350': 6e3, 'C-130J': 55e3, 'C-295': 19e3, 'Do228-MPA': 5900};
export const PART = {nose: 'nose', body: 'cabin', tail: 'tail', wingL: 'left wing', wingR: 'right wing', engineL: 'left engine', engineR: 'right engine', gear: 'landing gear'};
export const SEC = ['body', 'nose', 'tail', 'wingL', 'wingR', 'engineL', 'engineR', 'gear'];

export function crashes(ctx, A, S, world) {
  let w = null, dmg = null, pieces = [], pos = new V3(), q = new Q(), acc = 0, heat = 0, old = 0;
  const ground = (x, z) => {const g = world.ground(x, z); return g.land ? {y: g.y, water: false, surface: g.strip ? 'asphalt' : 'sand'} : {y: 0, water: true}};
  // ---------- smoke, fire and spray: soft round pictures that face the camera
  const N = 90, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const iP = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), iC = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); geo.setAttribute('iP', iP); geo.setAttribute('iC', iC); geo.instanceCount = N;
  const fxM = ctx.mat({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vs: 'attribute vec4 iP,iC;varying vec2 vQ;varying vec4 vC;varying vec3 vP;void main(){vQ=position.xy;vC=iC;vec4 W=modelMatrix*vec4(iP.xyz,1.);vP=W.xyz;vec4 e=viewMatrix*W;e.xy+=position.xy*iP.w;gl_Position=projectionMatrix*e;}',
    fs: 'varying vec2 vQ;varying vec4 vC;varying vec3 vP;void main(){if(uPass==1)discard;float r=dot(vQ,vQ);if(r>1.||vC.a<.004)discard;float a=vC.a*(1.-r)*(1.-r);gl_FragColor=vec4(haze(vC.rgb,vP)*a,a);}'});
  const cloud = new THREE.Mesh(geo, fxM), fxG = new THREE.Group(); cloud.frustumCulled = false; cloud.renderOrder = 7; fxG.add(cloud); fxG.visible = false; ctx.scene.add(fxG); const puffs = []; let O = [0, 0];
  const puff = (p, v, o) => {if (puffs.length >= N) puffs.shift(); puffs.push({p: p.clone(), v, t: 0, life: 3, r: 2, grow: 2, c: [.12, .12, .12], a: .5, ...o})}, rnd = k => (Math.random() - .5) * 2 * k;
  const drawFx = dt => {
    const sun = .25 + .9 * Math.max(0, ctx.U.uSun.value.y); for (let i = puffs.length - 1; i >= 0; i--) {const o = puffs[i]; o.t += dt; if (o.t > o.life) {puffs.splice(i, 1); continue} if (o.drop) o.v.y -= 9.8 * dt; else o.v.multiplyScalar(Math.exp(-dt * .5)); o.p.addScaledVector(o.v, dt)}
    for (let i = 0; i < N; i++) {const o = puffs[i]; if (!o) {iC.setW(i, 0); iP.setW(i, 0); continue} const k = o.t / o.life, l = o.glow ? o.glow * (1 - k * .6) : sun; iP.setXYZW(i, o.p.x - O[0], o.p.y, o.p.z - O[1], o.r + o.grow * o.t); iC.setXYZW(i, o.c[0] * l, o.c[1] * l, o.c[2] * l, o.a * Math.min(1, k * 8) * (1 - k))}
    iP.needsUpdate = iC.needsUpdate = true; ctx.local(O[0], O[1], fxG.position, 0);
  };
  const splash = (x, z, v) => {ctx.emit('splash', x, z, Math.min(2.4, v * .12)); for (let i = 0; i < 7; i++) puff(new V3(x + rnd(3), .4, z + rnd(3)), new V3(rnd(3), 3 + Math.random() * v * .28, rnd(3)), {life: 1.6, r: 1.2, grow: 2.6, c: [.85, .9, .92], a: .5, drop: 1})};
  const dust = (p, v) => {for (let i = 0; i < 6; i++) puff(p.clone().add(new V3(rnd(3), .5, rnd(3))), new V3(rnd(4), 1 + Math.random() * 3, rnd(4)), {life: 2.4, r: 2, grow: 3, c: [.55, .48, .36], a: Math.min(.5, v * .03)})};

  const detach = (key, vel, omega) => {
    const s = A.sections?.[key]; if (!s?.n || pieces.some(p => p.key === key)) return;
    const qk = q.clone().multiply(FLIP), o = new THREE.Object3D(); o.position.copy(s.c).applyQuaternion(qk).add(pos); o.quaternion.copy(qk); o.userData.radius = s.r; o.userData.contactPoints = s.pts;
    const p = createRigidDebris(o, key, {root: {position: pos}, spec: {m: w.mass}}, vel, omega); p.c = s.c; p.i = SEC.indexOf(key); pieces.push(p);
  };
  const hurt = (key, x, vel) => {
    if (!(x > 0) || !(key in dmg) || dmg[key] >= 1) return; dmg[key] = Math.min(1, dmg[key] + x); if (dmg[key] < 1 || key === 'body') return; detach(key, vel, w.omega);
    if (key === 'wingL' || key === 'wingR') {hurt('engine' + key.at(-1), 1, vel); if (!w.water) heat = Math.max(heat, 1)}
    if (key.startsWith('engine') && !w.water) heat = Math.max(heat, .6);
  };
  const im = new Q(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), t1 = new V3(), ONE = new V3(1, 1, 1);
  return {
    get on() {return !!w}, get damage() {return dmg}, get pieces() {return pieces}, get speed() {return w && !w.rest ? w.vel.length() : 0},
    list() {return SEC.filter(k => dmg?.[k] >= .35).map(k => [PART[k], dmg[k]])},
    start(why) {
      const J = A.meta, h = Math.cos(S.climb) * S.V, v = new V3(Math.sin(S.trk) * h, S.vs, -Math.cos(S.trk) * h), m = KG[J.model] || 15e3;
      dmg = Object.fromEntries(SEC.map(k => [k, 0])); pieces = []; heat = 0; acc = 0; old = 0; pos.set(S.X, S.Y, S.Z); q.copy(ctx.ac.q).multiply(FLIP);
      w = createWreck({noseZ: J.noseZ, spec: {span: J.span, m}, gearH: J.gearH}, v, q, new V3(rnd(.15), rnd(.2), rnd(.25)), why === 'sea', S.gear > .5); O = [S.X, S.Z]; fxG.visible = true;
      const up = new V3(0, 1, 0).applyQuaternion(q).y, l = landingLoads(-v.y, up, S.pitch, S.gear < .5, h), hit = k => impactDamage(k, .5 * m * S.V ** 2, m);
      if (why === 'wall') {hurt('nose', 1, v); hurt(Math.random() < .5 ? 'wingL' : 'wingR', hit('wingL') * .9, v); hurt('body', hit('body') * .6, v); w.vel.x *= -.12; w.vel.z *= -.12; w.vel.y = Math.min(2, w.vel.y); w.omega.y += rnd(1.2); if (S.V > 40) heat = 1; dust(pos, 20)}
      else if (why === 'wing') {const k = S.bank > 0 ? 'wingR' : 'wingL'; hurt(k, 1, v); w.omega.add(new V3(0, S.bank > 0 ? -.9 : .9, 0)); dust(pos, 14)}
      else if (why === 'sea') {splash(S.X, S.Z, 16); for (const k in l) hurt(k, l[k] * .7, v); if (S.V > 55) {hurt('nose', .7, v); hurt(Math.random() < .5 ? 'wingL' : 'wingR', .8, v)}}
      else {for (const k in l) hurt(k, l[k], v); if (-v.y > 9) heat = Math.max(heat, .8); dust(pos, 12)}
      ctx.emit('crashed', why); return w;
    },
    clear() {w = null; pieces = []; puffs.length = 0; fxG.visible = false; A.sec?.reset()},
    update(dt) {
      if (!w) return; old += dt; acc = Math.min(.12, acc + dt); const h = 1 / 60;
      while (acc >= h) {
        acc -= h; stepWreck(w, pos, q, h, ground, dmg, (key, v, wet) => {hurt(key, impactDamage(key, .5 * w.mass * v * v, w.mass) * (wet ? .65 : 1), w.vel); if (wet) splash(pos.x, pos.z, v); else {dust(pos, v); if (v > 5) ctx.m.sound?.ui?.('stamp')}});
        for (const p of pieces) {const wet = p.wet; stepRigidDebris(p, h, ground); if (!wet && p.mesh.position.y < .4 && ground(p.mesh.position.x, p.mesh.position.z).water) {p.wet = true; splash(p.mesh.position.x, p.mesh.position.z, Math.min(18, p.v.length()))}}
      }
      const ac = ctx.ac; ac.X = pos.x; ac.Y = pos.y; ac.Z = pos.z; ac.q.copy(q).multiply(FLIP);
      im.copy(ac.q).invert(); for (const p of pieces) {t1.copy(p.mesh.position).sub(pos).applyQuaternion(im); m1.compose(t1, im.clone().multiply(p.mesh.quaternion), ONE); m2.makeTranslation(-p.c.x, -p.c.y, -p.c.z); A.sec.set(p.i, m1.multiply(m2), p.mesh.visible)}
      if (w.water && pos.y < 1) heat = Math.max(0, heat - dt * 1.5);
      if (heat > 0 && Math.random() < dt * 26) {const s = new V3(rnd(4), 1, rnd(5)).applyQuaternion(q).add(pos), wd = ctx.wx.windFrom, u = ctx.wx.windSpd * .5, wv = () => new V3(-Math.sin(wd) * u + rnd(.8), 4 + Math.random() * 3, Math.cos(wd) * u + rnd(.8));
        puff(s, wv(), {life: 4.5, r: 2, grow: 2.4, c: [.10, .10, .11], a: .62 * heat}); puff(s, new V3(rnd(1), 3 + Math.random() * 2, rnd(1)), {life: .8, r: 1.3, grow: -.9, c: [1, .34, .06], a: .55 * heat, glow: 6})}
      drawFx(dt);
    }, get age() {return w ? old : 0}};
}
