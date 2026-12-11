// islands.js - the atolls of the wider Maldives: reef rims, lagoons, islands, villages, harbours and resorts.
// Built from world.json (made by world_gen.py). Each atoll is a handful of merged meshes; palms, houses and water villas
// are instanced and only shown near the camera.
import { mergeGeometries } from './lib/jsm/utils/BufferGeometryUtils.js';

export function buildAtolls(ctx) {
  const { THREE, scene, world, buildPalms, seaMaterial, groundMeshes, airportWalk, blockMeshes, WATER_Y, B2T } = ctx;
  const W2T = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
  const mats = {
    sand: Object.assign(new THREE.MeshStandardMaterial({ color: '#eadfbd', roughness: 0.92 }), { name: 'FND_Sand' }),
    beach: Object.assign(new THREE.MeshStandardMaterial({ color: '#e3d5ad', roughness: 0.92, side: THREE.DoubleSide }), { name: 'FND_Beach' }),
    veg: Object.assign(new THREE.MeshStandardMaterial({ color: '#5e9a48', roughness: 1 }), { name: 'Grass' }),
    town: Object.assign(new THREE.MeshStandardMaterial({ color: '#d8cfb4', roughness: 0.92 }), { name: 'FND_Town' }),
    wood: Object.assign(new THREE.MeshStandardMaterial({ color: '#9a7350', roughness: 0.85 }), { name: 'Wood_Deck' }),
    rock: Object.assign(new THREE.MeshStandardMaterial({ color: '#8e8a80', roughness: 0.95 }), { name: 'Seawall_Rock' }),
  };
  const flatGeo = (ring, y) => { const sh = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x, z))); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
  function beachGeo(ringIn, width = 16, drop = 2.6) {   // sand sloping down under the water all round
    const ring = ringIn.slice(0, -1), n = ring.length, pos = [], idx = [];
    let area = 0; for (let i = 0; i < n; i++) { const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % n]; area += x1 * y2 - x2 * y1; } const sg = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) { const [xp, yp] = ring[(i - 1 + n) % n], [x, y] = ring[i], [xn, yn] = ring[(i + 1) % n];
      let nx = (yn - yp) * sg, ny = -(xn - xp) * sg; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      pos.push(x, 0, -y, x + nx * width, -drop, -(y + ny * width)); }
    for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const strip = (g) => { const k = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(k.attributes)) if (n !== 'position' && n !== 'normal') k.deleteAttribute(n); return k; };
  function mesh(geos, mat, group, ground = true) {
    if (!geos.length) return null;
    const g = mergeGeometries(geos.map(strip)); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m);
    if (ground) { g.computeBoundsTree && g.computeBoundsTree(); groundMeshes.push(m); airportWalk.push(m); }
    return m;
  }
  // lagoon colours for one atoll: r = beach, g = surf on the reef, b = lagoon (atoll inside half strength, island lagoons full)
  function atollSeaMap(A) {
    const all = A.rim.slice(); const res = 8;
    const x0 = Math.min(...all.map(p => p[0])) - 500, x1 = Math.max(...all.map(p => p[0])) + 500, y0 = Math.min(...all.map(p => p[1])) - 500, y1 = Math.max(...all.map(p => p[1])) + 500;
    const Wp = Math.ceil((x1 - x0) / res), Hp = Math.ceil((y1 - y0) / res);
    const cv = document.createElement('canvas'); cv.width = Wp; cv.height = Hp; const g = cv.getContext('2d', { willReadFrequently: true });
    const path = rings => { g.beginPath(); for (const r of rings) r.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - x0) / res, (y1 - y) / res)); g.closePath(); };
    const layer = (fn) => { g.clearRect(0, 0, Wp, Hp); g.lineJoin = 'round'; fn(); return g.getImageData(0, 0, Wp, Hp).data; };
    const shores = A.islands.map(i => i.island), lagoons = A.islands.map(i => i.lagoon);
    const r = layer(() => { for (const [w, a] of [[110, 0.14], [70, 0.16], [40, 0.2], [20, 0.3], [8, 0.5]]) { path(shores); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); } path(shores); g.fillStyle = '#fff'; g.fill(); });
    const gg = layer(() => { for (const [w, a] of [[60, 0.2], [30, 0.35], [12, 0.6]]) { path([A.rim]); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); }
      for (const [w, a] of [[20, 0.25], [8, 0.5]]) { path(lagoons); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); } });
    const b = layer(() => { path([A.rim]); g.fillStyle = 'rgba(255,255,255,0.52)'; g.fill(); for (const [w, a] of [[90, 0.15], [40, 0.2]]) { path([A.rim]); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); }
      for (const [w, a] of [[80, 0.2], [40, 0.25]]) { path(lagoons); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); } path(lagoons); g.fillStyle = '#fff'; g.fill(); });
    const img = new Uint8Array(Wp * Hp * 4);
    for (let i = 0; i < Wp * Hp; i++) { img[i * 4] = r[i * 4 + 3]; img[i * 4 + 1] = gg[i * 4 + 3]; img[i * 4 + 2] = b[i * 4 + 3]; img[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(img, Wp, Hp); t.flipY = false; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return { tex: t, x0, y1, W: Wp * res, H: Hp * res, overlay: true };
  }

  const WALL = ['#f3efe6', '#ead9b5', '#d2e6ea', '#f4d9c8', '#e0e9d0'], ROOF = ['#2f6db5', '#b23a3a', '#3a8d6b', '#8d9196', '#d6a23a'];
  const wallG = new THREE.BoxGeometry(1, 1, 1); wallG.translate(0, 0.5, 0);
  const roofG = new THREE.ConeGeometry(0.75, 1, 4, 1); roofG.rotateY(Math.PI / 4); roofG.translate(0, 0.5, 0);
  // water villa: deck, hut, thatched roof (instanced)
  const villaDeck = new THREE.BoxGeometry(9, 0.4, 9); villaDeck.translate(0, 1.6, 0);
  const villaHut = new THREE.BoxGeometry(6.5, 3, 6); villaHut.translate(0, 3.3, 0.6);
  const villaRoof = new THREE.ConeGeometry(5.6, 3.2, 4, 1); villaRoof.rotateY(Math.PI / 4); villaRoof.translate(0, 6.4, 0.6);
  const villaLegs = mergeGeometries([[-4, -4], [4, -4], [-4, 4], [4, 4]].map(([x, z]) => { const c = new THREE.CylinderGeometry(0.18, 0.18, 4, 5); c.translate(x, -0.4, z); return c; }));
  const matWall = new THREE.MeshStandardMaterial({ roughness: 0.9, name: 'House_Wall' }), matRoof = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.2, flatShading: true, name: 'House_Roof' });
  const matHut = new THREE.MeshStandardMaterial({ color: '#f2ead8', roughness: 0.85 }), matThatch = new THREE.MeshStandardMaterial({ color: '#b08a55', roughness: 1, flatShading: true });

  const atolls = [], places = [];
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), Yax = new THREE.Vector3(0, 1, 0);
  const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (const A of world.atolls) {
    const G = new THREE.Group(); G.name = 'Atoll_' + A.name; scene.add(G);
    const sand = [], beach = [], veg = [], town = [], wood = [], rock = [];
    const palms = [], houses = [], villas = [];
    let pi = 0;
    for (const I of A.islands) {
      sand.push(flatGeo(I.island, 0)); beach.push(beachGeo(I.island, I.kind === 'sandbank' ? 10 : 16));
      for (const r of I.veg || []) veg.push(flatGeo(r, 0.03));
      if (I.town) town.push(flatGeo(I.town, 0.02));
      for (const [x, y] of I.palms || []) palms.push(new THREE.Matrix4().compose(W2T(x, y, 0.02), q.clone().setFromAxisAngle(Yax, rnd(pi, 1) * 6.28), new THREE.Vector3().setScalar(0.8 + rnd(pi++, 2) * 0.4)));
      for (const h of I.houses || []) houses.push(h);
      if (I.jetty) {   // harbour: a stone breakwater and a wooden jetty
        const [[ax, ay], [bx, by]] = I.jetty; const len = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
        const j = new THREE.BoxGeometry(len, 0.5, 5); j.rotateY(-ang); j.translate((ax + bx) / 2, 0.15, -(ay + by) / 2); wood.push(j);
        const bw = new THREE.BoxGeometry(len * 1.3, 2.2, 6); bw.translate(0, -0.6, 22); bw.rotateY(-ang); bw.translate((ax + bx) / 2, 0, -(ay + by) / 2); rock.push(bw);
        places.push({ type: 'harbour', name: A.name + ' harbour', atoll: A.name, X: bx, Y: by });
      }
      if (I.villas) {
        for (const [x, y, a] of I.villas) villas.push([x, y, a]);
        const p = I.villaPath; for (let k = 1; k < p.length; k++) {
          const [ax, ay] = p[k - 1], [bx, by] = p[k]; const len = Math.hypot(bx - ax, by - ay) + 1, ang = Math.atan2(by - ay, bx - ax);
          const j = new THREE.BoxGeometry(len, 0.35, 2.4); j.rotateY(-ang); j.translate((ax + bx) / 2, 0.6, -(ay + by) / 2); wood.push(j);
        }
      }
      const c = I.island.reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]).map(v => v / I.island.length);
      if (I.kind === 'resort') places.push({ type: 'resort', name: I.name, atoll: A.name, X: c[0], Y: c[1], dock: I.villaPath ? I.villaPath[I.villaPath.length - 1] : null });
      if (I.kind === 'village') places.push({ type: 'village', name: A.name + ' island', atoll: A.name, X: c[0], Y: c[1], dock: I.jetty ? I.jetty[1] : null });
      if (I.kind === 'palm' || I.kind === 'sandbank') places.push({ type: I.kind, name: I.kind === 'sandbank' ? 'sandbank' : 'palm island', atoll: A.name, X: c[0], Y: c[1] });
    }
    mesh(sand, mats.sand, G); mesh(beach, mats.beach, G); mesh(veg, mats.veg, G); mesh(town, mats.town, G);
    const detail = [];
    const w = mesh(wood, mats.wood, G, true); if (w) detail.push(w);
    const r = mesh(rock, mats.rock, G, true); if (r) detail.push(r);
    if (palms.length) { const pg = buildPalms(palms); G.add(pg); detail.push(pg); }
    if (houses.length) {
      const n = houses.length, wl = new THREE.InstancedMesh(wallG, matWall, n), rf = new THREE.InstancedMesh(roofG, matRoof, n);
      houses.forEach(([x, y, w_, d, hgt, k], i) => {
        q.setFromAxisAngle(Yax, (k % 2) * 0.03 + rnd(i, 7) * 0.2);
        mtx.compose(W2T(x, y, 0), q, new THREE.Vector3(w_, hgt, d)); wl.setMatrixAt(i, mtx); wl.setColorAt(i, col.set(WALL[k]));
        mtx.compose(W2T(x, y, hgt), q, new THREE.Vector3(w_ * 1.12, 1.6, d * 1.12)); rf.setMatrixAt(i, mtx); rf.setColorAt(i, col.set(ROOF[(k * 3 + i) % 5]));
      });
      for (const im of [wl, rf]) { im.castShadow = im.receiveShadow = true; im.frustumCulled = false; G.add(im); detail.push(im); }
      wl.computeBoundingSphere(); blockMeshes.push(wl); airportWalk.push(wl);
    }
    if (villas.length) {
      const n = villas.length;
      for (const [geo, m] of [[villaDeck, mats.wood], [villaHut, matHut], [villaRoof, matThatch], [villaLegs, mats.wood]]) {
        const im = new THREE.InstancedMesh(geo, m, n);
        villas.forEach(([x, y, a], i) => { q.setFromAxisAngle(Yax, -a * Math.PI / 180 + Math.PI / 2); mtx.compose(W2T(x, y, -0.2), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, mtx); });
        im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; G.add(im); detail.push(im);
        if (geo === villaDeck) { im.computeBoundingSphere(); airportWalk.push(im); }
      }
    }
    G.updateMatrixWorld(true);
    // the atoll's lagoon water
    const map = atollSeaMap(A);
    const lg = new THREE.PlaneGeometry(map.W, map.H); lg.rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(lg, seaMaterial(null, map)); sea.position.copy(W2T(map.x0 + map.W / 2, map.y1 - map.H / 2, WATER_Y)); sea.receiveShadow = false; sea.renderOrder = -6; scene.add(sea);
    const R_ = Math.max(...A.rim.map(([x, y]) => Math.hypot(x - A.cx, y - A.cy)));
    detail.forEach(o => o.visible = false); G.visible = false; sea.visible = false;   // shown by update() when the camera comes near
    atolls.push({ A, G, detail, sea, c: W2T(A.cx, A.cy, 0), R: R_, shown: false });
  }
  // only draw palms, houses and villas near the camera; far atolls keep their sand, bush and lagoon
  const range = { detail: 6000, group: 26000 };
  function update(cam) {
    for (const a of atolls) {
      const d = Math.hypot(cam.x - a.c.x, cam.z - a.c.z) - a.R;
      const near = d < range.detail && cam.y < 6000;
      if (near !== a.shown) { a.shown = near; a.detail.forEach(o => o.visible = near); }
      const vis = d < range.group; if (a.G.visible !== vis) { a.G.visible = vis; a.sea.visible = vis; }
    }
  }
  return { atolls, places, update, range };
}
