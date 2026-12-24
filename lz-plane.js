// Draws a Lyzal Air plane in this game's light. The shapes come out of the Lyzal Air fleet (its Blender models, exported with their moving parts);
// each plane is one file of points, one list of parts and one livery picture, and is fetched only when somebody chooses it.
import * as THREE from './lib/three.module.js';
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, NB = 32, NS = 8, M4 = THREE.Matrix4, V4 = THREE.Vector4;
const LIN = Array.from({length: 256}, (_, i) => {const v = i / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)});

export function lyzalPlane(ctx) {
  const group = new THREE.Group(); group.name = 'lyzal'; group.visible = false; ctx.scene.add(group);
  const uB = {value: Array.from({length: NB * 3}, (_, i) => new V4(i % 3 === 0 ? 1 : 0, i % 3 === 1 ? 1 : 0, i % 3 === 2 ? 1 : 0, 0))};
  const uS = {value: Array.from({length: NS * 3}, (_, i) => new V4(i % 3 === 0 ? 1 : 0, i % 3 === 1 ? 1 : 0, i % 3 === 2 ? 1 : 0, 0))};   // the eight pieces it can break into
  const uIn = {value: 0}, uLamp = {value: 0}, uLv = {value: null};
  // every moving part is a bone: three rows of a matrix. kinds: 1 livery, 2 glass, 3 lamp, 4 screen
  const mat = () => ctx.std({vcol: true, still: 1, double: true, rough: 1, uniforms: {uB, uS, uIn, uLamp, uLv},
    vhead: `attribute vec3 aux;attribute float kind,sec;uniform vec4 uS[${NS * 3}];attribute vec2 lv;varying vec3 vA;varying float vK;varying vec2 vL;uniform vec4 uB[${NB * 3}];`,
    vobj: 'vA=aux/vec3(1.,255.,255.);vK=kind;vL=lv;{int b=int(aux.x+.5)*3;vec4 q=vec4(p,1.);p=vec3(dot(uB[b],q),dot(uB[b+1],q),dot(uB[b+2],q));n=vec3(dot(uB[b].xyz,n),dot(uB[b+1].xyz,n),dot(uB[b+2].xyz,n));int c=int(sec+.5)*3;q=vec4(p,1.);p=vec3(dot(uS[c],q),dot(uS[c+1],q),dot(uS[c+2],q));n=vec3(dot(uS[c].xyz,n),dot(uS[c+1].xyz,n),dot(uS[c+2].xyz,n));}',
    fhead: 'varying vec3 vA;varying float vK;varying vec2 vL;uniform float uIn,uLamp;uniform sampler2D uLv;',
    srf: `int k=int(vK+.5);s.rough=vA.y;s.metal=vA.z*.8;s.coat=.35*sat((.6-s.rough)*4.)*(1.-s.metal);
 if(uIn>.5)s.ao=.5;
 if(k==1){bool lf=vO.x<=0.;vec2 g=vec2(1.,.5),q=vec2(lf?vL.x:1.-vL.x,clamp(vL.y,.003,.997)*.5+(lf?0.:.5));vec3 c=textureGrad(uLv,q,dFdx(vL)*g,dFdy(vL)*g).rgb;if(gl_FrontFacing)s.alb=c*.86;s.rough=.32;s.coat=.8;}
 else if(k==2){if(uIn>.5)discard;s.alb=vec3(.010,.014,.018);s.rough=.05;s.metal=0.;s.coat=1.;}
 else if(k==3)s.emi=s.alb*uLamp*14.;else if(k==4)s.emi=s.alb*1.2;else s.alb*=.9;`});
  const m = mat(), body = new THREE.Mesh(new THREE.BufferGeometry(), m), room = new THREE.Mesh(new THREE.BufferGeometry(), m);
  for (const q of [body, room]) {q.frustumCulled = false; group.add(q)}
  ctx.flag(body, {cast: true, mirror: true});
  // ---------- a turning propeller: a faint disc with a bright rim, in place of the blades
  const discs = [], ring = new THREE.PlaneGeometry(2, 2);
  const uShow = {value: 0}, discM = ctx.mat({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: {uShow},
    vs: 'varying vec3 vP,vN;varying vec2 vQ;void main(){vQ=position.xy;vec4 W=modelMatrix*vec4(position,1.);vP=W.xyz;vN=mat3(modelMatrix)*vec3(0.,0.,1.);gl_Position=projectionMatrix*viewMatrix*W;}',
    fs: `uniform float uShow;varying vec3 vP,vN;varying vec2 vQ;void main(){if(uPass==1)discard;float r=length(vQ);if(r>1.||r<.1||uShow<.01)discard;vec3 N=normalize(vN);if(dot(N,uCam-vP)<0.)N=-N;
 float tip=smoothstep(.90,.93,r),a=(.17+.10*tip+.05*sin(atan(vQ.y,vQ.x)*3.+uTime*9.))*smoothstep(1.,.985,r)*smoothstep(.1,.2,r)*uShow;Surf s=surf(vP,N,mix(vec3(.05),vec3(.75,.5,.05),tip*.7),.4);gl_FragColor=vec4(haze(shade(s),vP)*a,a);}`});

  let J = null, now = '', T1 = new M4(), T2 = new M4(), T3 = new M4(), rest = [], inv = [], spin = 0, busy = null;
  const geometry = (J, s, buf) => {
    const g = new THREE.BufferGeometry(); if (!s) return g;
    const n = s.n, p = new Int16Array(buf, s.p, n * 3), P = new Float32Array(n * 3), k = J.scale / 32767;
    for (let i = 0; i < n * 3; i++) P[i] = p[i] * k;
    const four = (a, A, z) => {const o = new A(n * 4); for (let i = 0; i < n; i++) {o[i * 4] = a[i * 3]; o[i * 4 + 1] = a[i * 3 + 1]; o[i * 4 + 2] = a[i * 3 + 2]; o[i * 4 + 3] = z} return o};
    const c = new Uint8Array(buf, s.c, n * 3), C = new Uint16Array(n * 4); for (let i = 0; i < n; i++) {for (let j = 0; j < 3; j++) C[i * 4 + j] = LIN[c[i * 3 + j]] * 65535; C[i * 4 + 3] = 65535}
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(four(new Int8Array(buf, s.q, n * 3), Int8Array, 0), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(C, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf.slice(s.u, s.u + n * 4)), 2, true));
    g.setAttribute('lv', g.attributes.uv);
    g.setAttribute('aux', new THREE.BufferAttribute(four(new Uint8Array(buf, s.a, n * 3), Uint8Array, 0), 4));
    g.setAttribute('kind', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf, s.k, n)), 1));
    g.setAttribute('sec', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setIndex(new THREE.BufferAttribute(s.wide ? new Uint32Array(buf.slice(s.i, s.i + s.ni * 4)) : new Uint16Array(buf.slice(s.i, s.i + s.ni * 2)), 1));
    return g;
  };
  // which piece a face belongs to when the plane breaks: 0 cabin, 1 nose, 2 tail, 3 4 wings, 5 6 engines, 7 wheels. nose at -z, left at -x
  let sections = {};
  const cutUp = (g, J) => {
    const P = g.attributes.position.array, aux = g.attributes.aux.array, I = g.index.array, n = P.length / 3; let z0 = 1e9, z1 = -1e9; for (let i = 2; i < P.length; i += 3) {if (P[i] < z0) z0 = P[i]; if (P[i] > z1) z1 = P[i]}
    const L = z1 - z0, E = J.bones.filter(b => (b.t === 'prop' || b.t === 'fan') && b.m).map(b => [b.m[12], b.m[13], b.t === 'fan' ? J.span * .042 : (b.r || 1.8) * .42]), T = J.bones.map(b => b.t);
    const of = (x, y, z, b) => {const t = T[b]; if (t === 'gear' || t === 'wrud') return 7; if (t === 'prop' || t === 'fan' || t === 'blade') return x < 0 ? 5 : 6; if (z > z1 - L * .26) return 2; const a = Math.abs(x); if (a > J.span * .085) {for (const e of E) if (Math.abs(x - e[0]) < e[2] && Math.abs(y - e[1]) < e[2] * 1.15) return x < 0 ? 5 : 6; return x < 0 ? 3 : 4} return z < z0 + L * .14 ? 1 : 0};
    const own = new Int8Array(n).fill(-1), more = new Map(), dup = [], out = new Uint32Array(I.length);
    for (let t = 0; t < I.length; t += 3) {const a = I[t], b = I[t + 1], c = I[t + 2], k = of((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3, (P[a * 3 + 2] + P[b * 3 + 2] + P[c * 3 + 2]) / 3, aux[a * 4]);
      for (let j = 0; j < 3; j++) {const v = I[t + j]; if (own[v] < 0) own[v] = k; if (own[v] === k) out[t + j] = v; else {const q = v * 8 + k; let m = more.get(q); if (m === undefined) {m = n + dup.length; more.set(q, m); dup.push([v, k])} out[t + j] = m}}}
    for (const [name, a] of Object.entries(g.attributes)) {const z = a.itemSize, o = new a.array.constructor((n + dup.length) * z); o.set(a.array); dup.forEach(([v], i) => {for (let j = 0; j < z; j++) o[(n + i) * z + j] = a.array[v * z + j]}); g.setAttribute(name, new THREE.BufferAttribute(o, z, a.normalized))}
    const s = g.attributes.sec.array; for (let i = 0; i < n; i++) s[i] = Math.max(0, own[i]); dup.forEach(([, k], i) => s[n + i] = k); g.setIndex(new THREE.BufferAttribute(out, 1));
    const NAME = ['body', 'nose', 'tail', 'wingL', 'wingR', 'engineL', 'engineR', 'gear'], p = g.attributes.position.array, r = {}; NAME.forEach(k => r[k] = {n: 0, ext: Array.from({length: 6}, () => [-1e9, null])});
    for (let i = 0; i < s.length; i++) {const e = r[NAME[s[i]]]; e.n++; for (let a = 0; a < 6; a++) {const v = p[i * 3 + (a >> 1)] * (a & 1 ? -1 : 1); if (v > e.ext[a][0]) e.ext[a] = [v, i]}}
    for (const k of NAME) {const e = r[k]; if (!e.n) continue; const x = e.ext.map(q => q[0]); e.c = new THREE.Vector3((x[0] - x[1]) / 2, (x[2] - x[3]) / 2, (x[4] - x[5]) / 2); e.r = Math.max(.3, Math.hypot(x[0] + x[1], x[2] + x[3], x[4] + x[5]) / 2); e.pts = e.ext.map(q => new THREE.Vector3(p[q[1] * 3], p[q[1] * 3 + 1], p[q[1] * 3 + 2]).sub(e.c)); delete e.ext}
    return r;
  };
  const setSec = (i, m) => {const e = m.elements, a = uS.value; a[i * 3].set(e[0], e[4], e[8], e[12]); a[i * 3 + 1].set(e[1], e[5], e[9], e[13]); a[i * 3 + 2].set(e[2], e[6], e[10], e[14])};
  const sec = {set: (i, m, show) => setSec(i, show ? m : ZERO), reset() {for (let i = 0; i < NS; i++) setSec(i, ID)}};
  const api = {group, uIn, sec, get sections() {return sections}, get meta() {return J}, get id() {return now},
    async load(id) {
      if (now === id) return J;
      if (busy) await busy.catch(() => {});
      return busy = (async () => {
        const [meta, buf, pic] = await Promise.all([ctx.json(`lyzal/${id}.json`), ctx.bin(`lyzal/${id}.bin`), ctx.blob(`lyzal/${id}.webp`).then(b => createImageBitmap(b, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}))]);
        J = meta; now = id;
        body.geometry.dispose(); room.geometry.dispose(); body.geometry = geometry(J, J.sec[0], buf); room.geometry = geometry(J, J.sec[1], buf); sections = cutUp(body.geometry, J); if (J.sec[1]) cutUp(room.geometry, J); sec.reset();
        uLv.value?.dispose(); const t = new THREE.Texture(pic); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; t.onUpdate = () => {pic.close?.(); t.onUpdate = null}; uLv.value = t;   // the picture lives on the graphics chip from then on
        rest = J.bones.map(b => b.m ? new M4().fromArray(b.m) : new M4()); inv = rest.map(r => r.clone().invert());
        for (const d of discs.splice(0)) group.remove(d);
        J.bones.forEach((b, i) => {if (b.t !== 'prop') return; const d = new THREE.Mesh(ring, discM); d.matrixAutoUpdate = false; d.frustumCulled = false; d.renderOrder = 6;
          d.matrix.makeScale(b.r || 1.3, b.r || 1.3, 1).setPosition(b.m[12], b.m[13], b.m[14] - .12); group.add(d); discs.push(d)});
        for (let i = 0; i < NB; i++) row(i, ID);
        return J;
      })();
    },
    // s: ail ele rud flaps gear (1 down) -1..1, spool 0..1, wrud
    draw(s, dt, inside, dy = 0) {
      if (!J) return;
      const ac = ctx.ac; ctx.local(ac.X, ac.Z, group.position, ac.Y); group.quaternion.copy(ac.q);
      if (dy) {T3.makeRotationFromQuaternion(ac.q); const e = T3.elements; group.position.x += e[4] * dy; group.position.y += e[5] * dy; group.position.z += e[6] * dy}
      const fast = s.spool > .16; spin += dt * (J.jet ? 5 + s.spool * 34 : s.spool * 62); uShow.value = J.jet ? 0 : clamp((s.spool - .13) * 8, 0, 1);
      uIn.value = inside ? 1 : 0; room.visible = inside; body.visible = !inside || !!J.sec[1];   // the Boeings have no cockpit: a clear view from the nose
       uLamp.value = .25 + (ctx.wx.night || 0);
      J.bones.forEach((b, i) => {
        let a = 0, ax = 'X';
        switch (b.t) {
          case 'prop': case 'fan': ax = 'Z'; a = -spin; break;
          case 'blade': return;   // set together with its hub
          case 'ail': a = s.ail * b.s * .34; break; case 'ele': a = s.ele * .36; break; case 'flap': a = -s.flaps * .6; break;
          case 'rud': ax = 'Y'; a = -s.rud * .42; break; case 'wrud': ax = 'Y'; a = -(s.wrud || 0) * .5; break;
          case 'gear': {const f = (1 - s.gear) * b.f.length; if (f < .001) {row(i, ID); return}
            const k = Math.min(b.f.length - 1, Math.floor(f)), t = Math.min(1, f - k), A = k ? b.f[k - 1] : ID.elements, B = b.f[k], e = T1.elements;
            for (let j = 0; j < 16; j++) e[j] = A[j] + (B[j] - A[j]) * t; row(i, T1); return}
          default: return;
        }
        T1['makeRotation' + ax](a); T2.multiplyMatrices(rest[i], T1).multiply(inv[i]); row(i, T2); if (b.b) row(b.b, fast ? ZERO : T2);
      });
    }};
  const ID = new M4(), ZERO = new M4().makeScale(0, 0, 0);
  const row = (i, m) => {const e = m.elements, a = uB.value; a[i * 3].set(e[0], e[4], e[8], e[12]); a[i * 3 + 1].set(e[1], e[5], e[9], e[13]); a[i * 3 + 2].set(e[2], e[6], e[10], e[14])};
  return api;
}
