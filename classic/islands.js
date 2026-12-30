import {surfaceUniforms} from './kandu-visuals.js?v=10.29.0';
// islands.js - the atolls of the wider Maldives: reef rims, lagoons, islands, villages, harbours and resorts.
// Built from world.json (made by world_gen.py). Each atoll is a handful of merged meshes; palms, houses and water villas
// are instanced and only shown near the camera.
import { mergeGeometries } from './lib/jsm/utils/BufferGeometryUtils.js';

export function buildAtolls(ctx) {
  const { THREE, scene, world, buildPalms, seaMaterial, groundMeshes, airportWalk, blockMeshes, WATER_Y, B2T, makeSurf, veg: VEGS } = ctx;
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
  const strip = (g) => { const k = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(k.attributes)) if (n !== 'position' && n !== 'normal' && n !== 'color') k.deleteAttribute(n); return k; };
  // ---- island terrain: rings stepping in from the shore; beach, wet sand, a gentle rise, forest floor, clearings, village ground
  const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (hsh(ix, iy) * (1 - sx) + hsh(ix + 1, iy) * sx) * (1 - sy) + (hsh(ix, iy + 1) * (1 - sx) + hsh(ix + 1, iy + 1) * sx) * sy; };
  const fbm = (x, y) => vn(x, y) * 0.55 + vn(x * 2.1 + 5.2, y * 2.1 + 1.3) * 0.3 + vn(x * 4.3 + 9.1, y * 4.3 + 7.7) * 0.15;
  const inPoly = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const LEVELS = [0, 1.5, 4, 7, 11, 16, 23, 32, 44, 60, 80, 105, 140, 190];
  function terrainH(d, x, y, town) {   // height above the island base (m): beach rises gently, interior bumps; villages stay flatter
    const rise = Math.min(1, d / 18); const bump = town ? 0.12 : 0.55 * fbm(x * 0.02, y * 0.02);
    return 0.05 + rise * rise * (3 - 2 * rise) * (town ? 0.35 : 0.75) + rise * bump;
  }
  function islandShape(I) {   // a slightly wobbly shoreline (no straight edges)
    const r = I.island.slice(0, -1);
    return r.map(([x, y], i) => { const [xp, yp] = r[(i - 1 + r.length) % r.length], [xn, yn] = r[(i + 1) % r.length]; let nx = yn - yp, ny = -(xn - xp); const l = Math.hypot(nx, ny) || 1;
      const w = (fbm(x * 0.03, y * 0.03) - 0.5) * 7; return [x + nx / l * w, y + ny / l * w]; });
  }
  function terrainGeo(I, ring) {
    const n = ring.length, cx = ring.reduce((s_, p) => s_ + p[0], 0) / n, cy = ring.reduce((s_, p) => s_ + p[1], 0) / n;
    const pos = [], colr = [], idx = []; const vegR = I.veg || [], townR = I.town;
    const L_ = c => c.map(v => Math.pow(v, 2.2));   // colours below are screen colours; the renderer wants linear light
    const sandC = L_([0.88, 0.84, 0.74]), floorA = L_([0.29, 0.49, 0.19]), floorB = L_([0.39, 0.58, 0.24]), grassC = L_([0.48, 0.72, 0.30]), soilC = L_([0.38, 0.31, 0.2]), townC = L_([0.82, 0.78, 0.66]);
    let rows = 0;
    for (const d of LEVELS) {
      for (let i = 0; i < n; i++) {
        const [x, y] = ring[i], ux = cx - x, uy = cy - y, L = Math.hypot(ux, uy) || 1, f = Math.min(d / L, 0.96);
        const px = x + ux * f, py = y + uy * f, dd = Math.min(d, L * 0.96);
        const town = !!townR && inPoly(px, py, townR), veg = !town && vegR.some(r => inPoly(px, py, r));
        pos.push(px, terrainH(dd, px, py, town), -py);
        let c = sandC;
        if (town) c = townC.map(v => v * (0.92 + 0.12 * fbm(px * 0.05, py * 0.05)));
        else if (veg && dd > 6) { const k = fbm(px * 0.012 + 3, py * 0.012 + 8), t = Math.min(1, (dd - 6) / 8);
          const base = k < 0.38 ? grassC : floorA.map((v, j) => v + (floorB[j] - v) * fbm(px * 0.05, py * 0.05));
          const mixd = base.map((v, j) => v * 0.85 + soilC[j] * 0.15 * fbm(px * 0.2, py * 0.2));
          c = sandC.map((v, j) => v + (mixd[j] - v) * t); }
        colr.push(...c);
      }
      rows++;
      if (LEVELS.indexOf(d) > 0 && Math.min(...ring.map(([x, y]) => Math.hypot(cx - x, cy - y))) < d) break;
    }
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c2 = a + n, d2 = b + n; idx.push(a, c2, b, b, c2, d2); }
    // centre cap
    const last = (rows - 1) * n, cen = pos.length / 3, lc = [0, 0, 0]; let lh = 0;
    for (let i = 0; i < n; i++) { lh += pos[(last + i) * 3 + 1]; for (let j = 0; j < 3; j++) lc[j] += colr[(last + i) * 3 + j]; }
    pos.push(cx, lh / n, -cy); colr.push(...lc.map(v => v / n));
    for (let i = 0; i < n; i++) idx.push(last + i, cen, last + (i + 1) % n);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3)); g.setIndex(idx);
    // make sure the faces point up
    g.computeVertexNormals(); const nrm = g.attributes.normal; let up = 0; for (let i = 0; i < nrm.count; i++) up += nrm.getY(i);
    if (up < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
    return g;
  }
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, name: 'Island_Terrain' });
  const fallbackSurface=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);fallbackSurface.needsUpdate=true;
  terrainMat.userData.surfaceMaps={grass:{value:fallbackSurface},sand:{value:fallbackSurface},canopy:{value:fallbackSurface},enabled:{value:0}};
  terrainMat.onBeforeCompile = sh => {   // fine grain on the sand and leaf litter, fading with distance (no tiling texture)
    const sm=terrainMat.userData.surfaceMaps;
    Object.assign(sh.uniforms,{uGrassTile:sm.grass,uSandTile:sm.sand,uCanopyTile:sm.canopy,uSurfaceDetail:sm.enabled,uKanduGround:surfaceUniforms?.uKanduGround||sm.sand,uKanduVisual:surfaceUniforms?.uKanduVisual||{value:0}});
    sh.vertexShader = 'varying vec3 vTW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vTW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vTW; uniform sampler2D uGrassTile,uSandTile,uCanopyTile;uniform float uSurfaceDetail,uKanduVisual;uniform sampler2D uKanduGround;
float th1(vec2 p) { vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float tn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(th1(i), th1(i + vec2(1, 0)), f.x), mix(th1(i + vec2(0, 1)), th1(i + vec2(1, 1)), f.x), f.y); }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float tdist = length(vTW - cameraPosition), tdet = 1.0 - smoothstep(80.0, 900.0, tdist);
  float green = smoothstep(.005,.08,diffuseColor.g-diffuseColor.r);
  if(uSurfaceDetail>.5 && tdist<1800.){
    float gt=dot(texture2D(uGrassTile,vTW.xz*.45).rgb,vec3(.33));
    float st=dot(texture2D(uSandTile,vTW.xz*.37).rgb,vec3(.33));
    float detail=mix(clamp(st/.63,.65,1.35),clamp(gt/.18,.53,1.5),green);
    diffuseColor.rgb*=mix(1.,detail,1.-smoothstep(450.,1800.,tdist));
  }
  if(uSurfaceDetail>.5 && green>.025) {
    float aerial=smoothstep(65.,350.,cameraPosition.y-vTW.y)*green;
    vec3 trees=texture2D(uCanopyTile,vTW.xz*.018).rgb;
    diffuseColor.rgb=mix(diffuseColor.rgb,trees*1.25,aerial*.82);
  }
  if(uKanduVisual>.5){
    float k=texture2D(uKanduGround,vTW.xz*.12).r;
    diffuseColor.rgb*=mix(1.,.79+.40*k,(1.-smoothstep(100.,1250.,tdist))*.65);
  }
  float grain = .5; if(tdist < 950.0) grain = tn(vTW.xz * 2.3) * 0.6 + tn(vTW.xz * 7.0) * 0.4;
  // Alternating pale coral sand and warm wet shoreline, fading before aliasing.
  float wet=(1.0-smoothstep(-1.75,-.55,vTW.y))*(1.0-green);
  float ripple=.5+.5*sin(dot(vTW.xz,vec2(1.5,.81))+tn(vTW.xz*.16)*3.0);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.82,.89),wet*.72);
  diffuseColor.rgb*=1.0-.055*ripple*tdet*(1.0-green);
  diffuseColor.rgb *= mix(1.0, 0.86 + 0.24 * grain, tdet * mix(0.5, 1.0, green));
  diffuseColor.rgb *= 0.92 + 0.12 * tn(vTW.xz * 0.15);
  // Broad natural vegetation mosaics visible from an approach, maintained
  // even when close-up texture detail is disabled on older tablets.
  float mosaic=tn(vTW.xz*.008)*.65+tn(vTW.xz*.033)*.35;
  float slope=1.-abs(normalize(cross(dFdx(vTW),dFdy(vTW))).y);
  float coral=smoothstep(.22,.66,slope)*smoothstep(.25,.70,mosaic)*(1.-green);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.40,.32),coral*.65);
  diffuseColor.rgb*=mix(vec3(.94,.98,1.01),vec3(1.02,1.13,.94),mosaic*green);
  float lit = smoothstep(0.45, 0.75, tn(vTW.xz * 0.22) * 0.7 + tn(vTW.xz * 1.1) * 0.3) * green * mix(0.35, 1.0, tdet);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.1, 0.06) * (0.8 + 0.4 * grain), lit * 0.32);
  diffuseColor.rgb *= 1.0 - 0.18 * green * smoothstep(0.5, 0.8, tn(vTW.xz * 0.05 + 7.0));`);
  };
  terrainMat.customProgramCacheKey = () => 'island-terrain-v82';
  function beachGeoC(ring, width, drop) {   // the beach below the island edge: dry sand to wet sand at the waterline, then under water
    const g = beachGeo(ring.concat([ring[0]]), width, drop), n = g.attributes.position.count, c = [];
    for (let i = 0; i < n; i++) { const wet = i % 2; c.push(...(wet ? [0.36, 0.32, 0.23] : [0.75, 0.68, 0.53])); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
  }
  function mesh(geos, mat, group, ground = true) {
    if (!geos.length) return null;
    const g = mergeGeometries(geos.map(strip)); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m);
    if (ground) { g.computeBoundsTree && g.computeBoundsTree(); groundMeshes.push(m); airportWalk.push(m); }
    return m;
  }
  // lagoon colours for one atoll: r = beach, g = surf on the reef, b = lagoon (atoll inside half strength, island lagoons full)
  function atollSeaMap(A) {
    const all = A.rim.slice(); let res = 8;
    const x0 = Math.min(...all.map(p => p[0])) - 500, x1 = Math.max(...all.map(p => p[0])) + 500, y0 = Math.min(...all.map(p => p[1])) - 500, y1 = Math.max(...all.map(p => p[1])) + 500;
    res = Math.max(res, Math.ceil(Math.max(x1-x0,y1-y0)/1536));
    const Wp = Math.ceil((x1 - x0) / res), Hp = Math.ceil((y1 - y0) / res);
    const cv = document.createElement('canvas'); cv.width = Wp; cv.height = Hp; const g = cv.getContext('2d', { willReadFrequently: true });
    const path = rings => { g.beginPath(); for (const r of rings) r.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - x0) / res, (y1 - y) / res)); g.closePath(); };
    const layer = (fn) => { g.clearRect(0, 0, Wp, Hp); g.lineJoin = 'round'; fn(); return g.getImageData(0, 0, Wp, Hp).data; };
    const shores = A.islands.map(i => i.island), lagoons = A.islands.map(i => i.lagoon);
    const r = layer(() => { for (const [w, a] of [[110, 0.14], [70, 0.16], [40, 0.2], [20, 0.3], [8, 0.5]]) { path(shores); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); } path(shores); g.fillStyle = '#fff'; g.fill(); });
    const gg = layer(() => { for (const [w, a] of [[220,.05],[120,.09],[60,.14],[30,.22],[12,.32]]) { path([A.rim]); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); }
      for (const [w, a] of [[20, 0.25], [8, 0.5]]) { path(lagoons); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); } });
    const b = layer(() => { path([A.rim]); g.fillStyle = 'rgba(255,255,255,0.52)'; g.fill(); for (const [w, a] of [[700,.05],[450,.08],[290,.11],[170,.15],[90,.20],[40,.24]]) { path([A.rim]); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); }
      for (const [w, a] of [[420,.06],[260,.1],[160,.14],[80,.21],[40,.29]]) { path(lagoons); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w / res; g.stroke(); } path(lagoons); g.fillStyle = '#fff'; g.fill(); });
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
      const shape = islandShape(I); I.shape = shape;
      sand.push(terrainGeo(I, shape)); sand.push(beachGeoC(shape, I.kind === 'sandbank' ? 10 : 16, 2.6));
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
    mesh(sand, terrainMat, G);
    const detail = [];
    const w = mesh(wood, mats.wood, G, true); if (w) detail.push(w);
    const r = mesh(rock, mats.rock, G, true); if (r) detail.push(r);
    if (palms.length && !VEGS) { const pg = buildPalms(palms); G.add(pg); detail.push(pg); }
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
    if(makeSurf)G.add(makeSurf(A.islands.map(I=>I.shape||I.island)));
    const map = atollSeaMap(A);
    const lg = new THREE.PlaneGeometry(map.W, map.H); lg.rotateX(-Math.PI / 2);
    const sea = new THREE.Mesh(lg, seaMaterial(null, map)); sea.position.copy(W2T(map.x0 + map.W / 2, map.y1 - map.H / 2, WATER_Y)); sea.receiveShadow = false; sea.renderOrder = -6; scene.add(sea);
    const R_ = Math.max(...A.rim.map(([x, y]) => Math.hypot(x - A.cx, y - A.cy)));
    if (VEGS) VEGS.addChunk('atoll:' + A.name, A.islands.filter(I => I.kind !== 'sandbank').map(I => ({ shape: I.shape, veg: I.veg, town: I.town, kind: I.kind, height: (d, x, y, town) => terrainH(Math.min(d, 190), x, y, town) })), A.cx, -A.cy, R_);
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
