// vegetation.js - tropical plants for every island: 8 coconut palm designs, broadleaf trees, coastal bushes, ferns and grass.
// Placement follows density maps (forest, mixed palms, open clearings, a beach fringe of leaning palms and bushes).
// Drawing: a fixed set of instanced meshes for the whole world. Each plant is drawn detailed near the camera, simpler further out
// and as a tiny shape far away (3 levels of detail). Islands are planted only when their atoll comes near, and freed when it leaves.
// Wind sways fronds and leaves in the vertex shader.
export function initVegetation(ctx) {
  const { THREE, scene, uTime, exclude = () => false } = ctx;
  const compact=!!ctx.compact;
  const D = compact?{near:65,mid:750,far:4000,bush:75,ground:65}:{ near: 210, mid: 1500, far: 7500, bush: 150, ground: 130 };     // level-of-detail distances (m), scaled by quality
  let Q = 1, groundOn = true;

  // ------------------------------------------------------------ texture atlas: bark | palm frond | fern | grass
  function drawAtlas(S) {
    const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const k = S / 1024;
    let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // bark (x 0-256): grey-brown with leaf-scar rings and fibres
    const bg = g.createLinearGradient(0, 0, 128 * k, 0); bg.addColorStop(0, '#6a5d4d'); bg.addColorStop(0.5, '#8f8170'); bg.addColorStop(1, '#6a5d4d');
    g.fillStyle = bg; g.fillRect(0, 0, 128 * k, S);
    for (let y = 0; y < 1024; y += 22 + R() * 18) { g.fillStyle = `rgba(60,50,40,${0.3 + R() * 0.25})`; g.fillRect(0, y * k, 128 * k, (2 + R() * 2.5) * k); g.fillStyle = 'rgba(175,160,135,0.3)'; g.fillRect(0, (y + 3) * k, 128 * k, 2 * k); }
    for (let i = 0; i < 700; i++) { g.fillStyle = R() < 0.5 ? 'rgba(50,40,30,0.22)' : 'rgba(190,175,150,0.18)'; g.fillRect(R() * 128 * k, R() * S, 1.5 * k, (4 + R() * 14) * k); }
    // leaf clusters for broadleaf canopies (x 128-256, y 0-512): many overlapping oval leaves
    for (let i = 0; i < 160; i++) { const r = Math.sqrt(R()) * 56, a = R() * 6.283, x = (192 + Math.cos(a) * r) * k, y = (256 + Math.sin(a) * r * 3.4) * k, l = (14 + R() * 10) * k;
      g.fillStyle = ['#4a8a35', '#5c9c3c', '#3b7a2c', '#6aa842', '#2e6624'][i % 5]; g.beginPath(); g.ellipse(x, y, l, l * 0.45, R() * 6.283, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(20,45,15,0.5)'; g.lineWidth = 1 * k; g.stroke(); }
    g.fillStyle = '#ffffff'; g.fillRect(128 * k, 960 * k, 128 * k, 64 * k);
    // palm frond (x 256-768): a rachis with drooping leaflets on both sides, gaps between them
    const cx = 512 * k;
    for (let i = 0; i < 70; i++) {
      const t = i / 70, y = (t * 1000 + 8) * k, L = (40 + 205 * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.04))) * (0.85 + R() * 0.25) * k;
      if (R() < 0.07) continue;
      for (const sg of [-1, 1]) {
        const ang = (0.55 + R() * 0.2), ex = cx + sg * L * Math.cos(ang * 0.6), ey = y + L * Math.sin(ang) * 0.95;
        const gr = g.createLinearGradient(cx, y, ex, ey); const h = R();
        gr.addColorStop(0, h < 0.5 ? '#2e6e24' : '#357a28'); gr.addColorStop(0.6, h < 0.5 ? '#4f9a36' : '#5aa33a'); gr.addColorStop(1, h < 0.3 ? '#a9c25a' : '#86b648');
        g.fillStyle = gr; g.beginPath(); g.moveTo(cx, y - 4 * k);
        g.quadraticCurveTo(cx + sg * L * 0.45, y + L * 0.12 - 7 * k, ex, ey);
        g.quadraticCurveTo(cx + sg * L * 0.45, y + L * 0.12 + 7 * k, cx, y + 5 * k); g.fill();
      }
    }
    g.strokeStyle = '#b9b26a'; g.lineCap = 'round';
    for (let y = 0; y < 1010; y += 10) { g.lineWidth = (9 - y / 1024 * 6) * k; g.beginPath(); g.moveTo(cx, y * k); g.lineTo(cx, (y + 11) * k); g.stroke(); }
    // fern (x 768-1024, y 0-512): small fronds fanning up from the bottom
    for (let f = 0; f < 7; f++) {
      const a = -1.25 + f * 0.42 + (R() - 0.5) * 0.15, bx = 896 * k, by = 505 * k, len = (300 + R() * 150) * k;
      for (let s = 0; s < 22; s++) { const t = s / 22, px = bx + Math.sin(a) * len * t, py = by - Math.cos(a) * len * t * (1 - t * 0.25), l = (38 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)) + 4) * k;
        g.fillStyle = s % 2 ? '#3f7d2f' : '#4c8f37';
        for (const sg of [-1, 1]) { g.beginPath(); g.ellipse(px + sg * Math.cos(a) * l * 0.5, py + sg * Math.sin(a) * l * 0.5, l * 0.55, 4 * k, a + sg * 0.0 + Math.PI / 2 * 0 + (sg < 0 ? Math.PI : 0), 0, Math.PI * 2); g.fill(); } }
    }
    // grass (x 768-1024, y 512-1024): blades from the bottom edge
    for (let b = 0; b < 90; b++) {
      const x0 = (770 + R() * 250) * k, h = (180 + R() * 300) * k, lean = (R() - 0.5) * 90 * k, w = (3 + R() * 4) * k;
      g.fillStyle = ['#5f8f35', '#73a23e', '#4c7a2c', '#8ab04c'][b % 4];
      g.beginPath(); g.moveTo(x0 - w, 1022 * k); g.quadraticCurveTo(x0 + lean * 0.3, 1022 * k - h * 0.6, x0 + lean, 1022 * k - h); g.quadraticCurveTo(x0 + lean * 0.3 + w, 1022 * k - h * 0.6, x0 + w, 1022 * k); g.fill();
    }
    return c;
  }
  // mipmaps that keep leaves solid far away (normal mipmaps average the see-through gaps and crowns fade out)
  function makeAtlas() {
    const base = drawAtlas(1024); const levels = [base];
    let cur = base;
    while (cur.width > 1) {
      const w = Math.max(1, cur.width >> 1), c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d');
      g.drawImage(cur, 0, 0, w, w);
      if (w >= 4) { const im = g.getImageData(0, 0, w, w), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = Math.min(255, d[i] * 1.6); g.putImageData(im, 0, 0); }
      levels.push(c); cur = c;
    }
    const t = new THREE.Texture(base); t.mipmaps = levels; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  const atlas = makeAtlas();

  // ------------------------------------------------------------ materials (wind in the vertex shader, leafy grain on foliage)
  function windify(m, key, foliage) {
    m.onBeforeCompile = sh => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime; attribute float aWind;\nvarying vec3 vVW;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  float ph = instanceMatrix[3].x * 0.11 + instanceMatrix[3].z * 0.07;
  #else
  float ph = 0.0;
  #endif
  float gust = 0.65 + 0.35 * sin(uTime * 0.35 + ph * 0.3);
  transformed.x += (sin(uTime * 1.55 + ph) * 0.16 + sin(uTime * 2.9 + ph * 1.7) * 0.05) * aWind * gust;
  transformed.z += (sin(uTime * 1.25 + ph * 1.3) * 0.12) * aWind * gust;
  transformed.y += sin(uTime * 2.3 + ph + position.x) * 0.06 * aWind * gust;`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  vVW = (modelMatrix * ${'vec4(transformed, 1.0)'}).xyz;
  #ifdef USE_INSTANCING
  vVW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
      sh.fragmentShader = 'varying vec3 vVW;\nfloat vh1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh1(i),vh1(i+vec2(1,0)),f.x),mix(vh1(i+vec2(0,1)),vh1(i+vec2(1,1)),f.x),f.y);}\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  ${foliage ? `float vd = 1.0 - smoothstep(60.0, 700.0, length(vVW - cameraPosition));
  float leafy = vn(vVW.xz * 2.2 + vVW.y * 1.7) * 0.6 + vn(vVW.xz * 6.0 - vVW.y * 3.1) * 0.4;
  diffuseColor.rgb *= mix(1.0, 0.62 + 0.62 * leafy, vd);` : ''}`);
    };
    m.customProgramCacheKey = () => key;
  }
  const leafMat = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.82 }); windify(leafMat, 'veg-leaf-v1', false);
  const leafMatFar = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.3, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 }); windify(leafMatFar, 'veg-leaf-far-v1', false);
  const folMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }); windify(folMat, 'veg-fol-v1', true);
  const treeMat = new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.88 }); windify(treeMat, 'veg-tree-v1', true);
  const depthLeaf = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });

  // ------------------------------------------------------------ geometry builders
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lin = c => c.map(v => Math.pow(v, 2.2));
  class GB {   // geometry builder: positions, normals, uvs, colours, wind weights
    constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.w = []; this.i = []; }
    v(p, n, u, v, c, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); this.w.push(w); return this.p.length / 3 - 1; }
    t(a, b, c) { this.i.push(a, b, c); }
    q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    add(geo, color, wind = 0, uvAt = [0.1, 0.5]) {   // append another geometry (e.g. a sphere), one colour
      const g = geo.index ? geo : geo; const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3;
      const cf = typeof color === 'function' ? color : () => color;
      for (let k = 0; k < P.count; k++) { const p = V(P.getX(k), P.getY(k), P.getZ(k)); this.v(p, V(N.getX(k), N.getY(k), N.getZ(k)), uvAt[0], uvAt[1], cf(p), typeof wind === 'function' ? wind(p) : wind); }
      if (g.index) for (const x of g.index.array) this.i.push(base + x); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    }
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.w, 1));
      g.setIndex(this.i); g.computeBoundingSphere(); return g; }
  }
  // ---- coconut palm: curved tapered trunk, a crown of arched fronds with leaflets, coconuts; lod 0 / 1 / 2
  const PALMS = [   // height, lean, extra bend, fronds, frond length, droop, coconuts, trunk radius, dead fronds
    { H: 9.5, lean: 0.06, bend: 0.03, nf: 18, fl: 4.6, droop: 1.0, nuts: 8, r: 0.24, dead: 1 },
    { H: 12.5, lean: 0.10, bend: 0.06, nf: 16, fl: 4.4, droop: 1.15, nuts: 6, r: 0.23, dead: 2 },
    { H: 7.2, lean: 0.04, bend: 0.0, nf: 20, fl: 4.2, droop: 0.85, nuts: 10, r: 0.26, dead: 0 },
    { H: 14.0, lean: 0.12, bend: -0.05, nf: 15, fl: 4.8, droop: 1.3, nuts: 4, r: 0.22, dead: 1 },
    { H: 10.5, lean: 0.16, bend: 0.1, nf: 17, fl: 4.5, droop: 1.05, nuts: 8, r: 0.24, dead: 1 },
    { H: 8.5, lean: 0.38, bend: 0.12, nf: 16, fl: 4.3, droop: 1.1, nuts: 6, r: 0.24, dead: 1 },      // leaning beach palms
    { H: 11.0, lean: 0.48, bend: 0.2, nf: 15, fl: 4.5, droop: 1.2, nuts: 5, r: 0.23, dead: 2 },
    { H: 6.0, lean: 0.55, bend: 0.25, nf: 17, fl: 4.0, droop: 0.95, nuts: 7, r: 0.25, dead: 0 },
  ];
  const FROND = [lin([0.78, 0.86, 0.62]), lin([0.9, 0.95, 0.75]), lin([1.0, 1.0, 0.85])], DEAD = lin([0.78, 0.62, 0.38]);
  function palmGeo(P, lod, seed) {
    let s_ = seed * 9301 + 49297; const R = () => ((s_ = (s_ * 9301 + 49297) % 233280) / 233280);
    const b = new GB(), H = P.H;
    const at = t => V(H * (P.lean * t + P.bend * t * t), H * t * (1 - 0.35 * P.lean * P.lean), 0);
    // trunk
    const sides = [7, 4, 3][lod], segs = [10, 3, 1][lod];
    const bark = lin([0.95, 0.93, 0.9]);
    for (let j = 0; j <= segs; j++) {
      const t = j / segs, c = at(t), tan = at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize();
      const side = V(0, 0, 1), nrm = V().crossVectors(tan, side).normalize();
      const r = P.r * (1.2 - 0.5 * t + 0.55 * Math.exp(-t * 18));
      for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2, dir = nrm.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
        b.v(c.clone().addScaledVector(dir, r), dir, 0.005 + 0.11 * k / sides, t, bark, 0.012 * t * t * H); }
    }
    for (let j = 0; j < segs; j++) for (let k = 0; k < sides; k++) { const a = j * (sides + 1) + k, c2 = a + sides + 1; b.q(a, c2, c2 + 1, a + 1); }
    const top = at(1), up = V(0, 1, 0);
    // crown
    const nf = [P.nf, 6, 5][lod], seg = [7, 2, 1][lod], wid = [1, 1.35, 1.6][lod];
    for (let f = 0; f < nf; f++) {
      const yaw = f * 2.39996 + R() * 0.3, layer = f / nf;                       // golden-angle spiral
      const dead = lod === 0 && f >= nf - P.dead;
      const pitch = dead ? -1.25 : 0.75 - layer * 1.25 + (R() - 0.5) * 0.25;   // young fronds point up, old ones droop
      const L = P.fl * (0.85 + R() * 0.3) * (dead ? 0.8 : 1), dr = P.droop * (dead ? 0.4 : 1);
      const dir = V(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
      const sideV = V(-Math.sin(yaw), 0, Math.cos(yaw));
      const col = dead ? DEAD : FROND[f % 3];
      const base = b.p.length / 3;
      for (let j = 0; j <= seg; j++) {
        const t = j / seg, c = top.clone().addScaledVector(dir, L * t).add(V(0, -dr * t * t * L * 0.55, 0));
        const w = (0.95 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.05)) + 0.08) * wid * (dead ? 0.55 : 1);
        const nUp = c.clone().sub(top).normalize().add(up).normalize();     // soft, rounded crown lighting
        const fold = -0.28 * w;
        const v = 1 - t * 0.98;
        b.v(c.clone().addScaledVector(sideV, -w).add(V(0, fold, 0)), nUp, 0.25, v, col, t * t);
        b.v(c, nUp, 0.5, v, col, t * t);
        b.v(c.clone().addScaledVector(sideV, w).add(V(0, fold, 0)), nUp, 0.75, v, col, t * t);
      }
      for (let j = 0; j < seg; j++) { const a = base + j * 3; b.q(a, a + 3, a + 4, a + 1); b.q(a + 1, a + 4, a + 5, a + 2); }
    }
    // coconuts and the crown shank
    if (lod === 0 && P.nuts) {
      const nutG = new THREE.IcosahedronGeometry(0.16, 0), nc = lin([0.42, 0.4, 0.16]), nc2 = lin([0.33, 0.27, 0.12]);
      for (let k = 0; k < P.nuts; k++) { const a = k / P.nuts * Math.PI * 2 + R(), r = 0.22 + R() * 0.1; const g = nutG.clone(); g.translate(top.x + Math.cos(a) * r, top.y - 0.3 - R() * 0.25, top.z + Math.sin(a) * r); b.add(g, k % 3 ? nc : nc2, 0, [0.19, 0.03]); }
    }
    if (lod < 1) { const sh = new THREE.CylinderGeometry(P.r * 0.75, P.r * 0.9, 0.7, 7, 1); sh.translate(top.x, top.y - 0.25, top.z); b.add(sh, lin([0.55, 0.58, 0.36]), 0, [0.19, 0.03]); }
    return b.geo();
  }
  // ---- broadleaf trees and bushes: lumpy canopies (displaced spheres), trunks; vertex colours, darker underneath
  const hsh = (x, y, z) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return v - Math.floor(v); };
  function leafCards(b, cx, cy, cz, r, sx, sy, sz, n, seed, top, bot) {   // see-through leaf clusters on the canopy surface
    let s_ = seed; const R = () => ((s_ = (s_ * 9301 + 49297) % 233280) / 233280);
    for (let k = 0; k < n; k++) {
      const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u), d = V(q * Math.cos(a), u * 0.85 + 0.1, q * Math.sin(a)).normalize();
      const c = V(cx + d.x * r * sx, cy + d.y * r * sy, cz + d.z * r * sz), size = r * (0.55 + R() * 0.3);
      const t1 = V().crossVectors(d, V(0.3, 1, 0.2)).normalize(), t2 = V().crossVectors(d, t1).normalize();
      const rot = R() * 6.283, e1 = t1.clone().multiplyScalar(Math.cos(rot)).addScaledVector(t2, Math.sin(rot)).multiplyScalar(size * 0.5), e2 = V().crossVectors(d, e1).normalize().multiplyScalar(size);
      const sh = 0.55 + 0.45 * (0.5 + 0.5 * d.y), col = [sh * 0.95, sh, sh * 0.9], w = 0.5;   // the texture has the colour; just shade underneath
      const i0 = b.v(c.clone().sub(e1).sub(e2), d, 0.125, 0.5, col, w), i1 = b.v(c.clone().add(e1).sub(e2), d, 0.25, 0.5, col, w), i2 = b.v(c.clone().add(e1).add(e2), d, 0.25, 1.0, col, w), i3 = b.v(c.clone().sub(e1).add(e2), d, 0.125, 1.0, col, w);
      b.q(i0, i1, i2, i3);
    }
  }
  function blob(r, detail, sx, sy, sz, cx, cy, cz, seed, colTop, colBot, b, wind, uvAt = [0.19, 0.03]) {
    const g = new THREE.IcosahedronGeometry(r, detail); const P = g.attributes.position;
    for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), n = 0.82 + 0.36 * hsh(Math.round(x * 3) + seed, Math.round(y * 3), Math.round(z * 3));
      P.setXYZ(k, x * n * sx + cx, y * n * sy + cy, z * n * sz + cz); }
    g.computeVertexNormals();
    // normals point away from the canopy centre: soft, rounded light
    const N = g.attributes.normal; for (let k = 0; k < P.count; k++) { const d = V(P.getX(k) - cx, (P.getY(k) - cy) * 0.8, P.getZ(k) - cz).normalize(); N.setXYZ(k, d.x, d.y, d.z); }
    b.add(g, p => { const t = Math.min(1, Math.max(0, (p.y - (cy - r * sy)) / (2 * r * sy))); return colBot.map((v, j) => v + (colTop[j] - v) * t); }, wind, uvAt);
  }
  const TREES = [
    { name: 'almond', trunk: 3.2, tr: 0.28, lumps: [[0, 5.2, 0, 2.6, 1, 0.75, 1], [1.7, 4.6, 0.6, 1.9, 1, 0.7, 1], [-1.5, 4.8, -0.8, 2.0, 1, 0.7, 1], [0.3, 4.5, -1.9, 1.8, 1, 0.7, 1], [-0.4, 6.4, 0.5, 1.7, 1, 0.8, 1]], top: lin([0.32, 0.52, 0.2]), bot: lin([0.12, 0.24, 0.09]) },
    { name: 'breadfruit', trunk: 4.5, tr: 0.3, lumps: [[0, 7.5, 0, 2.6, 0.9, 1.25, 0.9], [1.4, 6.0, 0.5, 2.0, 1, 1, 1], [-1.3, 6.4, -0.6, 2.0, 1, 1, 1], [0.2, 9.4, 0.1, 1.7, 1, 1, 1]], top: lin([0.27, 0.48, 0.17]), bot: lin([0.09, 0.2, 0.07]) },
    { name: 'pandanus', trunk: 2.5, tr: 0.16, lumps: [[1.2, 3.6, 0, 1.3, 1, 0.8, 1], [-1.1, 3.9, 0.7, 1.2, 1, 0.8, 1], [0, 4.6, -1.0, 1.35, 1, 0.8, 1]], top: lin([0.45, 0.58, 0.26]), bot: lin([0.2, 0.3, 0.12]), multi: true },
  ];
  const BARK2 = lin([0.42, 0.35, 0.27]);
  function treeGeo(T, lod) {
    const b = new GB();
    if (T.multi) {   // pandanus: several leaning stems on prop roots
      for (const [lx, lz] of [[1.2, 0], [-1.1, 0.7], [0, -1.0]]) { const g = new THREE.CylinderGeometry(T.tr * 0.7, T.tr, 3.8, [6, 4, 3][lod], 1); g.rotateZ(-lx * 0.18); g.rotateX(lz * 0.18); g.translate(lx * 0.5, 1.9, lz * 0.5); b.add(g, BARK2, 0, [0.19, 0.03]); }
    } else { const g = new THREE.CylinderGeometry(T.tr * 0.7, T.tr * 1.2, T.trunk + 1.5, [7, 5, 3][lod], 1); g.translate(0, (T.trunk + 1.5) / 2, 0); b.add(g, BARK2, 0, [0.19, 0.03]); }
    if (lod === 0) T.lumps.forEach(([x, y, z, r, sx, sy, sz], i) => {
      blob(r * 0.86, 1, sx, sy, sz, x, y, z, i * 7, T.top.map(v => v * 0.8), T.bot, b, p => Math.min(1, Math.max(0, (p.y - T.trunk) * 0.06)), [0.19, 0.03]);
      leafCards(b, x, y, z, r * 0.95, sx, sy, sz, 16, i * 13 + 5, T.top, T.bot);
    });
    else { const ys = T.lumps.map(l => l[1]), cy = ys.reduce((a, v) => a + v, 0) / ys.length, R_ = Math.max(...T.lumps.map(l => Math.hypot(l[0], l[2]) + l[3]));
      blob(R_ * 0.95, 0, 1, T.multi ? 0.55 : 0.7, 1, 0, cy, 0, 3, T.top, T.bot, b, 0.04); }
    return b.geo();
  }
  function bushGeo(lod) {   // coastal scaevola / beach bushes: a few low lumps
    const b = new GB(), top = lin([0.42, 0.6, 0.26]), bot = lin([0.16, 0.3, 0.1]);
    if (lod === 0) [[0, 0.7, 0, 1.0], [0.9, 0.55, 0.3, 0.75], [-0.8, 0.6, -0.4, 0.8], [0.1, 0.5, 0.9, 0.7]].forEach(([x, y, z, r], i) => { blob(r * 0.85, 0, 1, 0.75, 1, x, y, z, i * 5, top.map(v => v * 0.85), bot, b, p => p.y * 0.05); leafCards(b, x, y, z, r * 0.9, 1, 0.75, 1, 7, i * 11 + 3, top, bot); });
    else blob(1.4, 0, 1, 0.6, 1, 0, 0.6, 0, 2, top, bot, b, 0.03);
    return b.geo();
  }
  function crossQuads(u0, u1, v0, v1, w, h, n, col) {   // a few crossed see-through cards (ferns, grass)
    const b = new GB();
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2, nn = V(0, 1, 0);
      const i0 = b.v(V(-dx, 0, -dz), nn, u0, v0, col, 0), i1 = b.v(V(dx, 0, dz), nn, u1, v0, col, 0), i2 = b.v(V(dx, h, dz), nn, u1, v1, col, 0.25), i3 = b.v(V(-dx, h, -dz), nn, u0, v1, col, 0.25); b.q(i0, i1, i2, i3); }
    return b.geo();
  }

  // ------------------------------------------------------------ pools: one instanced mesh per design and level of detail
  const pools = [];
  function pool(geo, mat, cap, shadow, depthMat) {
    if(compact)cap=Math.max(64,Math.floor(cap*.24));
    const im = new THREE.InstancedMesh(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = !!shadow; im.receiveShadow = true;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (depthMat) im.customDepthMaterial = depthMat;
    im.name = 'Veg'; scene.add(im); const p = { im, cap, n: 0 }; pools.push(p); return p;
  }
  // kinds 0-7 palms, 8-10 trees, 11 bush, 12 fern, 13 grass
  const KIND = [];
  PALMS.forEach((P, i) => KIND.push({ lod: [pool(palmGeo(P, 0, i + 1), leafMat, 500, true, depthLeaf), pool(palmGeo(P, 1, i + 1), leafMatFar, 4000), pool(palmGeo(P, 2, i + 1), leafMatFar, 9000)] }));
  TREES.forEach(T => KIND.push({ lod: [pool(treeGeo(T, 0), treeMat, 700, true, depthLeaf), pool(treeGeo(T, 1), folMat, 5000), pool(treeGeo(T, 2), folMat, 12000)] }));
  KIND.push({ lod: [pool(bushGeo(0), treeMat, 3500, true, depthLeaf), pool(bushGeo(1), folMat, 9000), null] });
  KIND.push({ lod: [pool(crossQuads(0.75, 1.0, 0.5, 1.0, 1.6, 1.1, 3, lin([0.9, 1, 0.9])), leafMat, 3000), null, null], ground: true });
  KIND.push({ lod: [pool(crossQuads(0.75, 1.0, 0.0, 0.5, 1.1, 0.7, 3, lin([1, 1, 0.92])), leafMat, 4000), null, null], ground: true });

  // ------------------------------------------------------------ planting
  const fb = (x, y) => { const h = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
    const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy; };
    return vn(x, y) * 0.55 + vn(x * 2.1 + 5.2, y * 2.1 + 1.3) * 0.3 + vn(x * 4.3 + 9.1, y * 4.3 + 7.7) * 0.15; };
  const inPoly = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  function shoreDist(x, y, r) { let best = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, ay] = r[j], [bx, by] = r[i], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), ex = ax + dx * t - x, ey = ay + dy * t - y, d = ex * ex + ey * ey; if (d < best) best = d; } return Math.sqrt(best); }
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), Y = V(0, 1, 0);
  function* plantIsland(I, base) {
    // I: { shape (ring [x,y]), veg (rings), town (ring|null), kind, airport, height(d, x, y, town) }
    const ring = I.shape, xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let seed = Math.floor(Math.abs(x0 * 13.7 + y0 * 7.3)) % 2147483646 + 1; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out = []; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const step = compact?4.6:3.4, palmBias = I.kind === 'resort' ? 1.5 : I.kind === 'village' ? 0.8 : 1;
    let work=0;
    for (let gy = y0; gy <= y1; gy += step) for (let gx = x0; gx <= x1; gx += step) {
      if(++work%96===0)yield;
      const x = gx + (R() - 0.5) * step, y = gy + (R() - 0.5) * step;
      if (exclude(x,-y) || !inPoly(x, y, ring) || (I.keepOut && I.keepOut(x, y))) continue;
      const d = shoreDist(x, y, ring), town = I.town && inPoly(x, y, I.town), veg = !town && (I.veg || []).some(r => inPoly(x, y, r));
      const r = R(), n1 = fb(x * 0.012 + base, y * 0.012), n2 = fb(x * 0.05, y * 0.05 + base);
      let kind = -1;
      if (town) { if (r < 0.012) kind = Math.floor(R() * 5); }
      else if (!veg) { if (!I.airport && d > 3 && d < 11 && r < 0.05) kind = 5 + Math.floor(R() * 3); else if (!I.airport && d > 6 && r > 0.975) kind = 11; }
      else {
        const forest = n1 > 0.5, clearing = n1 < 0.34, coast = d < 22 && !I.airport;
        if (coast) { if (r < 0.15 * palmBias) kind = d < 16 ? 5 + Math.floor(R() * 3) : Math.floor(R() * 5); else if (r < 0.45) kind = 11; else if (r < 0.55) kind = 13; }
        else if (forest) { if (r < 0.10) kind = 8 + Math.min(2, Math.floor(n2 * 3)); else if (r < 0.17 * palmBias) kind = Math.floor(R() * 5); else if (r < 0.29) kind = 11; else if (r < 0.45) kind = 12; }
        else if (clearing) { if (r < 0.03 * palmBias) kind = Math.floor(R() * 8); else if (r < 0.05) kind = 11; else if (r < 0.32) kind = 13; }
        else { if (r < 0.11 * palmBias) kind = Math.floor(R() * 5); else if (r < 0.14) kind = 8 + Math.floor(R() * 3); else if (r < 0.2) kind = 11; else if (r < 0.34) kind = 13; else if (r < 0.38) kind = 12; }
      }
      if (kind < 0) continue;
      let yaw = R() * Math.PI * 2;
      if (kind >= 5 && kind <= 7) { yaw = Math.atan2(-(y - cy), x - cx) + (R() - 0.5) * 0.6; }   // leaning palms lean out over the beach (their lean is +x)
      const s = kind < 8 ? 0.70 + R() * 0.60 : kind < 11 ? 0.75 + R() * 0.5 : kind === 11 ? 0.7 + R() * 0.7 : 0.7 + R() * 0.6;
      out.push(kind, x, I.height(d, x, y, town) - 0.08, y, yaw, s, 0.88 + R() * 0.2, 0.9 + R() * 0.15, 0.85 + R() * 0.2);
    }
    return out;
  }
  // ------------------------------------------------------------ chunks: one per island group (atoll or airport island), planted on demand
  const chunks = new Map();   // key -> { islands, data: Float32Array (16 matrix + 3 colour + kind, x, z per plant), n, cx, cz, R, live }
  const STRIDE = 22;
  function addChunk(key, islands, cx, cz, R) { chunks.set(key, { islands, cx, cz, R, data: null, n: 0, queue: null, live: false }); }
  // plants at given spots: [kind, x, height, y, yaw, scale, r, g, b] each (x, y are map metres; y north)
  function addPoints(key, pts, cx, cz, R) { chunks.set(key, { islands: [], pre: pts, cx, cz, R, data: null, n: 0, queue: null }); dirty = true; }
  function* build(c) {
    // Yield while scanning the grid AND while packing instances. A large airport
    // can no longer block the main thread for one entire island.
    const parts=c.pre?[c.pre]:[];
    for(const I of c.islands)parts.push(yield* plantIsland(I,(c.cx*.001)%7));
    const n=parts.reduce((a,p)=>a+p.length/9,0),data=new Float32Array(n*STRIDE);let k=0,work=0;
    for(const p of parts)for(let i=0;i<p.length;i+=9){
      if(++work%128===0)yield;
      const kind=p[i],x=p[i+1],h=p[i+2],y=p[i+3],yaw=p[i+4],s=p[i+5];
      if(exclude(x,-y))continue;
      ps.set(x,h,-y);qq.setFromAxisAngle(Y,yaw);sc.setScalar(s);m4.compose(ps,qq,sc);
      const o=k*STRIDE;data.set(m4.elements,o);data[o+16]=p[i+6];data[o+17]=p[i+7];data[o+18]=p[i+8];
      data[o+19]=kind;data[o+20]=x;data[o+21]=-y;k++;
    }
    c.data=data;c.n=k;c.queue=null;
  }
  // ------------------------------------------------------------ every few frames: choose a detail level for every plant near the camera
  let lastX = 1e9, lastZ = 1e9, lastY=1e9,lastT = 0, dirty = true;
  function update(cam, now) {
    // Nearest pending chunk first, with a strict cooperative work budget.
    const pending=[];
    for(const c of chunks.values()){
      const d=Math.hypot(cam.x-c.cx,cam.z-c.cz)-c.R;
      if(d<D.far*Q+500&&!c.data)pending.push({c,d});
      else if(d>D.far*Q+3000){
        if(c.data){c.data=null;c.n=0;dirty=true;}
        if(c.queue){c.queue.return();c.queue=null;}
      }
    }
    pending.sort((a,b)=>a.d-b.d);
    const deadline=performance.now()+2.0;
    for(const {c} of pending){
      if(!c.queue)c.queue=build(c);
      do {if(c.queue.next().done){dirty=true;break;}} while(performance.now()<deadline);
      if(performance.now()>=deadline)break;
    }
    const moved = Math.hypot(cam.x - lastX, cam.z - lastZ);
    const climbed=Math.abs(cam.y-lastY);
    // Keep draw buffers stable between refreshes. Even newly completed chunks
    // are batched at most four times a second.
    if(now-lastT<(compact?.45:.25))return;
    if(!dirty&&moved<35&&climbed<35&&now-lastT<.85)return;
    if(!dirty&&moved<6&&climbed<8)return;
    lastX=cam.x;lastZ=cam.z;lastY=cam.y;lastT=now;dirty=false;
    for (const p of pools) p.n = 0;
    const n0 = (D.near * Q) ** 2, n1 = (D.mid * Q) ** 2, n2 = (D.far * Q) ** 2, nb = (D.bush * Q) ** 2, ng = (D.ground * Q) ** 2;
    const camY = Math.max(0, cam.y);
    const aerial=camY>180,high=camY>420;
    for (const c of chunks.values()) {
      if (!c.data) continue;
      if (Math.hypot(cam.x - c.cx, cam.z - c.cz) - c.R > D.far * Q) continue;
      const A = c.data;
      for (let i = 0; i < c.n; i++) {
        const o = i * STRIDE, kind = A[o + 19], dx = A[o + 20] - cam.x, dz = A[o + 21] - cam.z, d2 = dx * dx + dz * dz + camY * camY * 0.5;
        const K = KIND[kind]; let lv;
        // Ground clutter is replaced by the aerial canopy texture; keep the
        // most visible palms and trees as silhouettes, without large high-LOD buffers.
        if((aerial||compact)&&(K.ground||kind===11&&aerial))continue;
        if(high && kind<11 && d2>n1 && i%3!==0)continue;
        if (K.ground) { if (!groundOn || d2 > ng) continue; lv = 0; }
        else if (kind === 11) lv = d2 < nb ? 0 : d2 < n1 ? 1 : -1;
        else lv = d2 < n0 ? 0 : d2 < n1 ? 1 : d2 < n2 ? 2 : -1;
        if (lv < 0) continue; if((aerial||compact)&&lv===0&&!K.ground&&kind<11)lv=1; const P = K.lod[lv]; if (!P || P.n >= P.cap) continue;
        const im = P.im; im.instanceMatrix.array.set(A.subarray(o, o + 16), P.n * 16);
        im.instanceColor.array[P.n * 3] = A[o + 16]; im.instanceColor.array[P.n * 3 + 1] = A[o + 17]; im.instanceColor.array[P.n * 3 + 2] = A[o + 18]; P.n++;
      }
    }
    for (const p of pools) { p.im.count = p.n; if (p.n) { const m=p.im.instanceMatrix,c=p.im.instanceColor;
      m.clearUpdateRanges();m.addUpdateRange(0,p.n*16);m.needsUpdate=true;
      c.clearUpdateRanges();c.addUpdateRange(0,p.n*3);c.needsUpdate=true; } }
  }
  function setQuality(level) { Q = level === 'low' ? 0.6 : level === 'high' ? 1.35 : 1; groundOn = level !== 'low'; dirty = true; }
  function stats() { return pools.reduce((a, p) => { a.instances += p.n; a.tris += p.n * (p.im.geometry.index ? p.im.geometry.index.count / 3 : 0); return a; }, { instances: 0, tris: 0, pools: pools.length }); }
  function detail() { return pools.map((p, i) => p.n ? `${i}:${p.n}x${p.im.geometry.index.count / 3}` : '').filter(Boolean).join(' '); }
  return { addChunk, addPoints, update, setQuality, stats, detail, chunks, PALMS, palmGeo, leafMat };
}
