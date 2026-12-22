// Lyzal Air Flight Sim, Phase 1 visuals ("WorldRenderer").
// Time of day with sun and moon, sky, stars and sun glare; cumulus cloud decks with fly-through whiteout;
// airport light glow, PAPI glide-slope lights and animated windsocks; aircraft navigation, beacon, strobe
// and landing lights; propeller blur discs; tyre-smoke and water-spray particles; lit windows at night.
// Everything is procedural (no image or sound files) and batched so it stays light on iPads.
// index.html calls initFX(ctx) once the world is loaded and fx.update(dt) every frame.

export function initFX(ctx) {
  const { THREE, scene, camera, renderer, sun, hemi, sky, store, B2T, LAYOUT, WATER_Y } = ctx;
  const D2R = Math.PI / 180;
  const v3 = () => new THREE.Vector3();
  const tmp = v3(), tmp2 = v3();
  const env = {
    hour: store.get('tod', 10.5), clouds: store.get('clouds', 'scattered'), windKt: store.get('windKt', 10), windFrom: 60,
    lights: Object.assign({ nav: true, beacon: true, strobe: true, landing: true }, store.get('lights', {})),
    night: 0, sunElev: 50, time: 0,
  };

  // ------------------------------------------------------------ sky dome: sky colours, sun disc and glow, moon and stars
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped:false,
    uniforms: { uSunDir: { value: v3() }, uMoonDir: { value: v3() }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
                uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 }, uSunVis: { value: 1 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uSunDir, uMoonDir, uZenith, uHorizon, uSunCol; uniform float uNight, uTime, uSunVis; varying vec3 vDir;
      float hsh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.48));
        if (h < 0.0) col = mix(uHorizon, uHorizon * 0.55, clamp(-h * 5.0, 0.0, 1.0));
        float sd = max(dot(d, uSunDir), 0.0);
        col += uSunCol * (pow(sd, 8.0) * 0.16 + pow(sd, 75.0) * 0.48) * uSunVis;
        col += uSunCol * exp(-max(h,0.0)*7.0)*0.045*uSunVis;            // glow around the sun
        col += uSunCol * smoothstep(0.99955, 0.9998, sd) * 6.0 * uSunVis;                  // sun disc
        if (uNight > 0.01 && h > 0.0) {                                                    // stars, gently twinkling
          vec3 p = floor(d * 380.0); float s = hsh(p);
          col += vec3(step(0.9982, s) * (0.6 + 0.4 * sin(uTime * 1.7 + s * 60.0))) * uNight * smoothstep(0.0, 0.2, h);
        }
        float md = dot(d, uMoonDir);
        col += vec3(0.92, 0.95, 1.0) * smoothstep(0.99935, 0.99965, md) * uNight * 2.0 + vec3(0.25, 0.3, 0.45) * pow(max(md, 0.0), 120.0) * uNight * 0.35;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  sky.material.dispose(); sky.material = skyMat;

  // sun glare sprite (soft, additive)
  const glareTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,250,235,0.9)'); gr.addColorStop(0.15, 'rgba(255,230,190,0.35)'); gr.addColorStop(1, 'rgba(255,220,180,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glareTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  glare.scale.setScalar(2600); glare.renderOrder = -15; glare.frustumCulled = false; scene.add(glare);

  // time-of-day key frames by sun elevation (degrees)
  const KEYS = [
    [-18, { z: '#02060f', h: '#0a1530', s: '#8aa6dc', si: 0.4, hs: '#4a5f8c', hg: '#141a28', hi: 0.42, ex: 1.15 }],
    [-6, { z: '#0f2148', h: '#e47c56', s: '#ff9a62', si: 0.12, hs: '#5a6c96', hg: '#2a2a33', hi: 0.4, ex: 1.15 }],
    [0, { z: '#2b5596', h: '#ffb27a', s: '#ff8f45', si: 0.9, hs: '#9fb5d8', hg: '#6b5e52', hi: 0.6, ex: 1.15 }],
    [8, { z: '#3a73c0', h: '#ffd8aa', s: '#ffc37e', si: 1.8, hs: '#cfe0f2', hg: '#8f8576', hi: 0.85, ex: 1.15 }],
    [25, { z: '#328fe2', h: '#c1e6fa', s: '#fff4e4', si: 2.75, hs: '#e0f3ff', hg: '#95a694', hi: 1.36, ex: 1.15 }],
    [70, { z: '#2088de', h: '#bce8fa', s: '#fff9ed', si: 2.85, hs: '#e4f5ff', hg: '#a0af96', hi: 1.48, ex: 1.18 }],
  ].map(([e, k]) => [e, Object.fromEntries(Object.entries(k).map(([n, v]) => [n, typeof v === 'string' ? new THREE.Color(v) : v]))]);
  function keyAt(elev) {
    let i = 0; while (i < KEYS.length - 2 && elev > KEYS[i + 1][0]) i++;
    const [e0, a] = KEYS[i], [e1, b] = KEYS[i + 1], t = Math.max(0, Math.min(1, (elev - e0) / (e1 - e0))), o = {};
    for (const n in a) o[n] = typeof a[n] === 'number' ? a[n] + (b[n] - a[n]) * t : a[n].clone().lerp(b[n], t);
    return o;
  }
  // sun position for the Maldives in early December (latitude 4.2 N, declination -22.3)
  function sunDir(hour) {
    const lat = 4.2 * D2R, dec = -22.3 * D2R, H = (hour - 12) * 15 * D2R;
    const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
    let az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(H));   // from north, clockwise
    return { el, dir: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) };
  }
  const SUN_DIR = ctx.SUN_DIR;   // index.html places the sun light along this vector every frame
  const baseDensity = scene.fog.density || 0.000105;
  // ---- environment map for reflections: a tiny sky-and-ground scene rendered through PMREM, refreshed with the time of day
  const pmrem = ctx.compact?null:new THREE.PMREMGenerator(renderer);
  const envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    uniforms: { uZ: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uG: { value: new THREE.Color() }, uS: { value: new THREE.Color() }, uD: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uZ, uH, uG, uS, uD; varying vec3 vD;
      float n(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main() { vec3 d = normalize(vD); vec3 c = d.y > 0.0 ? mix(uH, uZ, pow(d.y, 0.5)) : mix(uH * 0.8, uG, pow(-d.y, 0.35));
        float horizon=exp(-abs(d.y)*12.0);c=mix(c,uH*.88,horizon*.38);
        float cloud=(sin(d.x*14.+sin(d.z*9.))+sin(d.z*17.+sin(d.x*11.)))*.25+.5;
        c=mix(c,mix(uH,uS*.8,.25),smoothstep(.52,.84,cloud)*smoothstep(.04,.22,d.y)*.20);
        c += uS * pow(max(dot(d, uD), 0.0), 40.0) * 3.0; gl_FragColor = vec4(c, 1.0); }` });
  const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), envMat));
  let envRT = null, envTimer = 0;
  function refreshEnv(k, dir) {
    if(!pmrem)return;
    envMat.uniforms.uZ.value.copy(k.z); envMat.uniforms.uH.value.copy(k.h); envMat.uniforms.uG.value.set('#5f6f60').multiplyScalar(0.25 + 0.75 * (1 - env.night));
    envMat.uniforms.uS.value.copy(k.s).multiplyScalar(Math.max(0, Math.min(1, (env.sunElev + 2) / 6))); envMat.uniforms.uD.value.copy(dir);
    clearTimeout(envTimer);
    envTimer = setTimeout(() => { const rt = pmrem.fromScene(envScene, 0.02); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; }, envRT ? 250 : 0);
  }
  let glassMats = []; const fogBase=new THREE.Color(); const cloudFogColor=new THREE.Color(.86,.88,.9);
  function applyTime() {
    const { el, dir } = sunDir(env.hour), elev = el / D2R; env.sunElev = elev;
    const k = keyAt(elev);
    env.night = Math.max(0, Math.min(1, (-2 - elev) / 10));
    const moon = sunDir((env.hour + 12) % 24).dir;
    // the directional light is the sun by day and the moon by night
    const lightDir = elev > -3 ? dir : moon;
    SUN_DIR.copy(lightDir.y < 0.08 ? lightDir.clone().setY(0.08).normalize() : lightDir);
    sun.color.copy(k.s); sun.intensity = k.si;
    hemi.color.copy(k.hs); hemi.groundColor.copy(k.hg); hemi.intensity = k.hi;
    // Keep shadows readable without washing out each surface. The environment
    // supplies indirect fill; contrast comes from the directional sun.
    renderer.toneMappingExposure = k.ex; hemi.intensity = k.hi * (ctx.compact?1.18:.85);
    scene.environmentIntensity=.72+.15*env.night;
    scene.fog.color.copy(k.h); fogBase.copy(k.h);
    skyMat.uniforms.uSunDir.value.copy(dir); skyMat.uniforms.uMoonDir.value.copy(moon);
    skyMat.uniforms.uZenith.value.copy(k.z); skyMat.uniforms.uHorizon.value.copy(k.h); skyMat.uniforms.uSunCol.value.copy(k.s);
    skyMat.uniforms.uNight.value = env.night; skyMat.uniforms.uSunVis.value = Math.max(0, Math.min(1, (elev + 2) / 4));
    glare.material.opacity = Math.max(0, Math.min(1, (elev + 1) / 6)) * 0.9; glare.material.color.copy(k.s);
    for (const m of glassMats) { m.emissive.set('#ffd28a'); m.emissiveIntensity = env.night * 1.4; }
    cloudMat.uniforms.uSun.value.copy(k.s).multiplyScalar(Math.min(1.3, k.si / 2.2)); cloudMat.uniforms.uAmb.value.copy(k.hs).multiplyScalar(k.hi * 0.72);
    glowMat.uniforms.uBright.value = 0.16 + env.night * 1.1;
    refreshEnv(k, dir);
  }

  // ------------------------------------------------------------ glow points (airport lights, PAPI, aircraft lights) share one material
  const glowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uBright: { value: 1 }, uScale: { value: 600 } },
    vertexShader: `attribute vec3 color; attribute float size; varying vec3 vC; varying float vF;
      uniform float uScale;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = -mv.z;
        mv.xyz -= normalize(mv.xyz) * min(d * 0.012, 40.0);   // pull toward the camera so far-off ground never hides a light
        gl_Position = projectionMatrix * mv; vC = color; gl_PointSize = clamp(size * uScale / d, 2.5, 48.0); vF = clamp(1.0 - d / 16000.0, 0.0, 1.0); }`,
    fragmentShader: `uniform float uBright; varying vec3 vC; varying float vF;
      void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
        float a = exp(-r * 3.5) + 0.5 * exp(-r * 18.0); gl_FragColor = vec4(vC * a * uBright * vF, 1.0); }`,
  });
  function glowPoints(list) {   // list: [{p: Vector3, c: Color, s: size in metres}]
    const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n);
    list.forEach((l, i) => { pos.set([l.p.x, l.p.y, l.p.z], i * 3); col.set([l.c.r, l.c.g, l.c.b], i * 3); siz[i] = l.s; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(siz, 1));
    const pts = new THREE.Points(g, glowMat); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts); return pts;
  }
  const WHITE = new THREE.Color(1, 0.95, 0.82), GREEN = new THREE.Color(0.15, 1, 0.3), RED = new THREE.Color(1, 0.12, 0.08), BLUE = new THREE.Color(0.2, 0.4, 1);

  // Velana: glow on top of the lights already in the airport model
  const airportLights = [];
  ctx.airport.updateMatrixWorld(true);
  ctx.airport.traverse(o => {
    if (!o.isMesh) return;
    const nm = (o.name + ' ' + (o.parent?.name || ''));
    const col = /Threshold_Lights/.test(nm) ? GREEN : /Runway_End_Lights/.test(nm) ? RED : /(Runway_Edge|Approach)_Lights/.test(nm) ? WHITE : null;
    if (/Terminal_Glass|Building_Windows/.test(o.material?.name || '')) { o.material = o.material.clone(); glassMats.push(o.material); }
    if (/Windsocks/.test(nm)) o.userData.windsock = true;
    if (!col) return;
    const pa = o.geometry.attributes.position, cells = new Map();
    for (let i = 0; i < pa.count; i++) { tmp.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const key = Math.round(tmp.x / 1.5) + ',' + Math.round(tmp.z / 1.5);
      const c = cells.get(key) || { s: v3(), n: 0 }; c.s.add(tmp); c.n++; cells.set(key, c); }
    for (const c of cells.values()) airportLights.push({ p: c.s.divideScalar(c.n).setY(c.s.y + 0.15), c: col, s: /Approach/.test(nm) ? 1.6 : 1.1 });
  });
  // island airports: edge, threshold, end and apron lights generated from each runway
  const FL = (Array.isArray(ctx.FND) ? ctx.FND : [ctx.FND]).filter(Boolean);
  const aptWorld = (F, x, y, z = 0.25) => B2T(F.origin_X + x, F.origin_Y + y, z);
  for (const F of FL) {
    const h = F.runway.heading * D2R, half = F.runway.length / 2, wd = F.runway.width / 2 + 1.5;
    const at = (s, o) => [Math.sin(h) * s + Math.cos(h) * o, Math.cos(h) * s - Math.sin(h) * o];
    for (let s = -half; s <= half + 0.1; s += 60) for (const o of [-wd, wd]) { const [x, y] = at(s, o); airportLights.push({ p: aptWorld(F, x, y), c: WHITE, s: 1.1 }); }
    for (let o = -wd + 1; o <= wd - 1; o += 3) for (const [s, c] of [[-half - 1, GREEN], [half + 1, GREEN], [-half - 3, RED], [half + 3, RED]]) { const [x, y] = at(s, o); airportLights.push({ p: aptWorld(F, x, y), c, s: 1.1 }); }
    const ac0 = F.apron.c, aL = (F.apron.L || 150) / 2, aW = (F.apron.W || 50) / 2 + 1;
    for (let s = -aL; s <= aL; s += 25) for (const o of [-aW, aW]) { const [x, y] = at(s, o); airportLights.push({ p: aptWorld(F, ac0[0] + x, ac0[1] + y), c: BLUE, s: 0.9 }); }
  }
  airportLights.push(...(ctx.extraLights || []));
  glowPoints(airportLights);

  // ------------------------------------------------------------ PAPI: four lights left of each runway touchdown point
  const papis = [];   // { units: [{p, set}], idx0 }
  function addPapi(thrX, thrY, hdgDeg, halfW) {   // threshold point (world X/Y), landing heading, half runway width
    const h = hdgDeg * D2R, f = [Math.sin(h), Math.cos(h)], left = [-Math.cos(h), Math.sin(h)];
    const sets = [3.5, 3.17, 2.83, 2.5], units = [];   // nearest the runway is set highest: on the glide path you see two white, two red
    for (let i = 0; i < 4; i++) { const off = halfW + 15 + i * 9;
      const X = thrX + f[0] * 300 + left[0] * off, Y = thrY + f[1] * 300 + left[1] * off; units.push({ p: B2T(X, Y, 0), set: sets[i] }); }
    papis.push(units);
  }
  const rw = LAYOUT.runways[0];
  addPapi(rw.thr36[0], rw.thr36[1], 0, 30); addPapi(rw.thr18[0], rw.thr18[1], 180, 30);
  for (const F of FL) { const h = F.runway.heading, half = F.runway.length / 2, a = h * D2R, hw = F.runway.width / 2;
    addPapi(F.origin_X - Math.sin(a) * half, F.origin_Y - Math.cos(a) * half, h, hw); addPapi(F.origin_X + Math.sin(a) * half, F.origin_Y + Math.cos(a) * half, (h + 180) % 360, hw); }
  const papiList = papis.flat().map(u => { u.p.y = ctx.groundAt(u.p.x, u.p.z).y + 0.9; return { p: u.p, c: RED.clone(), s: 2.2 }; });
  const papiPts = glowPoints(papiList);
  const papiBox = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.9, 1.0), new THREE.MeshStandardMaterial({ color: '#30353a', roughness: 0.6 }), papiList.length);
  papiList.forEach((l, i) => papiBox.setMatrixAt(i, new THREE.Matrix4().makeTranslation(l.p.x, l.p.y - 0.45, l.p.z))); scene.add(papiBox);
  function updatePapi() {
    const eye = camera.position, col = papiPts.geometry.attributes.color; let k = 0;
    for (const units of papis) for (const u of units) {
      const ang = Math.atan2(eye.y - u.p.y, Math.hypot(eye.x - u.p.x, eye.z - u.p.z)) / D2R;
      const c = ang > u.set ? WHITE : RED; col.setXYZ(k++, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }

  // ------------------------------------------------------------ windsocks: orange-and-white socks that swing with the wind
  const sockPos = [];
  { const cells = new Map();
    ctx.airport.traverse(o => { if (!o.isMesh || !o.userData.windsock) return; o.visible = false;
      const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { tmp.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
        const key = Math.round(tmp.x / 30) + ',' + Math.round(tmp.z / 30); const c = cells.get(key) || { s: v3(), n: 0, ymin: 1e9 }; c.s.add(tmp); c.n++; c.ymin = Math.min(c.ymin, tmp.y); cells.set(key, c); } });
    for (const c of cells.values()) { const p = c.s.divideScalar(c.n); p.y = c.ymin; sockPos.push(p); }
    for (const F of FL) { const a = F.runway.heading * D2R, o = F.runway.width / 2 + 45, p = aptWorld(F, -Math.cos(a) * o + Math.sin(a) * -(F.runway.length / 2 - 250), Math.sin(a) * o + Math.cos(a) * -(F.runway.length / 2 - 250), 0); p.y = ctx.groundAt(p.x, p.z).y; sockPos.push(p); }
  }
  const socks = [];
  { const poleG = new THREE.CylinderGeometry(0.07, 0.09, 6, 8); poleG.translate(0, 3, 0);
    const poleM = new THREE.MeshStandardMaterial({ color: '#c8cdd2', metalness: 0.5, roughness: 0.4 });
    // the sock: a tapering open tube along +x, five bands alternating orange and white
    const segs = 10, rad = 12, pos = [], colA = [], idx = [];
    for (let i = 0; i <= segs; i++) { const t = i / segs, r = 0.45 - 0.25 * t, band = Math.floor(t * 4.999) % 2 === 0;
      for (let j = 0; j <= rad; j++) { const a = j / rad * Math.PI * 2; pos.push(t * 3.6, Math.cos(a) * r, Math.sin(a) * r); colA.push(...(band ? [1, 0.35, 0.02] : [0.97, 0.97, 0.97])); } }
    for (let i = 0; i < segs; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    for (const p of sockPos) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.slice(), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.setIndex(idx); g.computeVertexNormals();
      const sock = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }));
      const pole = new THREE.Mesh(poleG, poleM); pole.position.copy(p); pole.castShadow = true; scene.add(pole);
      const piv = new THREE.Group(); piv.position.set(p.x, p.y + 5.8, p.z); piv.add(sock); scene.add(piv); sock.castShadow = true;
      socks.push({ piv, sock, base: Float32Array.from(pos), phase: Math.random() * 6 });
    }
  }
  function updateSocks(dt) {
    const toward = (env.windFrom + 180) * D2R, kt = env.windKt, lift = Math.min(1, kt / 15);
    for (const s of socks) {
      s.piv.rotation.set(0, -(toward - Math.PI / 2) + Math.sin(env.time * 1.3 + s.phase) * 0.06 * lift, 0, 'YXZ');
      // droop: limp in calm air, straight out at 15 kt; ripple along the tube
      const pa = s.sock.geometry.attributes.position, b = s.base;
      for (let i = 0; i < pa.count; i++) { const x0 = b[i * 3], t = x0 / 3.6, droop = (1 - lift) * 1.3 * Math.pow(t, 1.3) + 0.15 * t;
        const wob = Math.sin(env.time * 7 + t * 6 + s.phase) * 0.06 * t * lift;
        pa.setXYZ(i, x0 * (0.75 + 0.25 * lift), b[i * 3 + 1] - droop * 3.6 * 0.6 + wob, b[i * 3 + 2] + wob * 0.6); }
      pa.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------ clouds: instanced billboards in puffy clusters
  const cloudTex = (() => {
    const c=document.createElement('canvas');c.width=c.height=192;
    const g=c.getContext('2d'), im=g.createImageData(192,192);
    const hash=(x,y)=>{const h=Math.sin(x*127.1+y*311.7)*43758.5453;return h-Math.floor(h);};
    const noise=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y);let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);return (hash(ix,iy)*(1-u)+hash(ix+1,iy)*u)*(1-v)+(hash(ix,iy+1)*(1-u)+hash(ix+1,iy+1)*u)*v;};
    for(let y=0;y<192;y++)for(let x=0;x<192;x++){
      const u=x/95.5-1,v=y/95.5-1,r=Math.hypot(u,v*1.15);
      const n=.58*noise(x*.037,y*.037)+.27*noise(x*.083+8,y*.083)+.15*noise(x*.19,y*.19);
      const a=Math.max(0,Math.min(1,(.89-r+(n-.5)*.65)*3.4));
      const shade=.49+.51*Math.max(0,Math.min(1,.66-v*.47+n*.28));
      const i=(y*192+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=255*shade;im.data[i+3]=255*a*a*.87;
    }
    g.putImageData(im,0,0);return new THREE.CanvasTexture(c);
  })();
  const cloudMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uDrift: { value: new THREE.Vector3() }, uTex: { value: cloudTex }, uSun: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(0.7, 0.75, 0.8) } }]),
    vertexShader: `uniform vec3 uDrift; varying vec2 vUv; varying float vShade; #include <fog_pars_vertex>
      void main() { vUv = uv; vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + uDrift; float s = length(instanceMatrix[0].xyz);
        vec4 mvPosition = modelViewMatrix * vec4(c, 1.0); mvPosition.xy += position.xy * s; vShade = 0.5 + 0.5 * position.y + instanceMatrix[1].w;
        gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`,
    fragmentShader: `uniform sampler2D uTex; uniform vec3 uSun, uAmb; varying vec2 vUv; varying float vShade; #include <fog_pars_fragment>
      void main() { vec4 t = texture2D(uTex, vUv); if (t.a < 0.01) discard; vec3 col = (uAmb * .65 + uSun * (.16 + .87 * clamp(vShade,0.,1.))) * (0.48+0.52*t.r);
        gl_FragColor = vec4(col, t.a * 0.88); #include <fog_fragment> #include <tonemapping_fragment> #include <colorspace_fragment> }`,
  });
  cloudMat.vertexShader = cloudMat.vertexShader.replace(/#include <(\w+)>/g, '\n#include <$1>\n');
  cloudMat.fragmentShader = cloudMat.fragmentShader.replace(/#include <(\w+)>/g, '\n#include <$1>\n');
  const MAXC = 130, clusters = [], puffs = [];
  { let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < MAXC; i++) {
      const X = -14000 + r() * 26000, Y = -12000 + r() * 42000, base = 620 + r() * 380, R = 140 + r() * 180;
      const c = { p: B2T(X, Y, base + R * 0.35), R, H: R * 0.55 }; clusters.push(c);
      const n = 9 + Math.floor(r() * 9);
      for (let k = 0; k < n; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * R, hh = (r() - 0.25) * R * 0.5;
        puffs.push({ c: i, p: c.p.clone().add(new THREE.Vector3(Math.cos(a) * d, hh, Math.sin(a) * d)), s: (0.55 + r() * 0.6) * R }); }
    }
  }
  const cloudGeo = new THREE.PlaneGeometry(2, 2);
  const cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, puffs.length);
  cloudMesh.frustumCulled = false; cloudMesh.renderOrder = 8; scene.add(cloudMesh);
  const COVER = { clear: 0, few: 30, scattered: 70, broken: MAXC };
  let cloudQuality=1, cloudRefresh=0;
  const cm=new THREE.Matrix4(), cloudEye=new THREE.Vector3();
  function layoutClouds() {
    const nC=COVER[env.clouds]??70;let k=0;const m=cm;
    cloudEye.copy(camera.position).sub(cloudMat.uniforms.uDrift.value);
    // Keep all weather volumes active for fly-through fog; draw only nearby/visible-density billboards.
    const selected=puffs.filter((pf,i)=>pf.c<nC && pf.p.distanceToSquared(cloudEye)<(8500+cloudQuality*16000)**2 && (cloudQuality>=.99 || (i*37%100)<cloudQuality*100));
    // Bound the number of overlapping transparent quads, particularly on tablets.
    if(cloudQuality<.8&&selected.length>Math.round(420*cloudQuality+80)){
      selected.sort((a,b)=>a.p.distanceToSquared(cloudEye)-b.p.distanceToSquared(cloudEye));
      selected.length=Math.round(420*cloudQuality+80);
    }
    selected.sort((a,b)=>b.p.distanceToSquared(cloudEye)-a.p.distanceToSquared(cloudEye));
    for (const pf of selected) { m.makeScale(pf.s, pf.s, pf.s); m.setPosition(pf.p);
      m.elements[7] = (pf.p.y - clusters[pf.c].p.y) / clusters[pf.c].H * 0.4;   // brighter on top, darker underneath
      cloudMesh.setMatrixAt(k++, m); }
    cloudMesh.count = k; cloudMesh.instanceMatrix.needsUpdate = true; env.activeClusters = nC;
  }
  // inside a cloud: fade to white
  let inCloud = 0; const tmpCloud=new THREE.Color();
  function updateCloudFog(dt) {
    let inside = 0; const cp = tmp2.copy(camera.position).sub(cloudMat.uniforms.uDrift.value);
    for (let i = 0; i < (env.activeClusters || 0); i++) { const c = clusters[i]; const dx = (cp.x - c.p.x) / c.R, dy = (cp.y - c.p.y) / c.H, dz = (cp.z - c.p.z) / c.R; const d = dx * dx + dy * dy + dz * dz; if (d < 1) inside = Math.max(inside, 1 - d); }
    inCloud += (Math.min(1, inside * 3) - inCloud) * Math.min(1, dt * 3);
    const hy = Math.max(0, camera.position.y), alt = Math.min(1, Math.max(0, (hy - 300) / 4500)), altF = 1 - 0.6 * alt * alt * (3 - 2 * alt);   // thinner haze when looking down from high up
    scene.fog.density = baseDensity * altF * (1 - inCloud) + 0.025 * inCloud;
    if (inCloud > 0.01) scene.fog.color.lerp(tmpCloud.copy(cloudFogColor).multiplyScalar(0.35 + 0.65 * (1 - env.night)), inCloud);
  }

  // ------------------------------------------------------------ aircraft lights, propeller discs
  const navCols = { L: RED, R: GREEN, T: WHITE };
  const planeFX = new WeakMap();
  // one landing spotlight, moved to whichever plane is being flown (eight would slow every surface on an iPad)
  const spot = new THREE.SpotLight('#fff6e4', 0, 700, 0.32, 0.5, 1.2); scene.add(spot, spot.target); let spotOn = null;
  function setupPlane(P) {
    const root = P.root; root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), pts = [];
    let maxX = 0, minZ = 1e9, tipL = v3(), tipR = v3(), tail = v3(), nL = 0, nR = 0, fTop = -1e9, fBot = 1e9, fLen = P.noseZ * 2;
    const props = new Set();
    const spin = P.actions[P.spec.spin]; if (spin) for (const t of spin.getClip().tracks) { const o = root.getObjectByName(t.name.split('.')[0]); if (o) props.add(o); }
    const isProp = o => { let n = o; while (n && n !== root) { if (props.has(n) || /Prop|Gear|Wheel|Strut|Float/i.test(n.name)) return true; n = n.parent; } return false; };
    root.traverse(o => { if (!o.isMesh || isProp(o) || P.interior.includes(o) || o.name === 'Boarding_Stairs') return;
      const pa = o.geometry.attributes.position; const step = Math.max(1, Math.floor(pa.count / 4000));
      for (let i = 0; i < pa.count; i += step) { tmp.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).applyMatrix4(inv); pts.push(tmp.x, tmp.y, tmp.z);
        maxX = Math.max(maxX, Math.abs(tmp.x)); if (tmp.z < minZ) { minZ = tmp.z; tail.copy(tmp); } } });
    for (let i = 0; i < pts.length; i += 3) { const x = pts[i];
      if (x > maxX * 0.985) { tipL.add(tmp.set(pts[i], pts[i + 1], pts[i + 2])); nL++; } if (x < -maxX * 0.985) { tipR.add(tmp.set(pts[i], pts[i + 1], pts[i + 2])); nR++; }
      if (Math.abs(x) < 0.3 && Math.abs(pts[i + 2]) < fLen * 0.15) { fTop = Math.max(fTop, pts[i + 1]); fBot = Math.min(fBot, pts[i + 1]); } }
    tipL.divideScalar(Math.max(1, nL)); tipR.divideScalar(Math.max(1, nR));
    // nav (red left, green right, white tail), beacons top and bottom, strobes on the tips, landing light under the nose
    const L = [{ k: 'navL', p: tipL.clone().add(new THREE.Vector3(0.05, 0, 0)), c: RED, s: 0.9 }, { k: 'navR', p: tipR.clone().add(new THREE.Vector3(-0.05, 0, 0)), c: GREEN, s: 0.9 },
               { k: 'navT', p: tail.clone().add(new THREE.Vector3(0, 0, -0.05)), c: WHITE, s: 0.8 },
               { k: 'bcnT', p: new THREE.Vector3(0, fTop + 0.12, -fLen * 0.05), c: RED, s: 1.1 }, { k: 'bcnB', p: new THREE.Vector3(0, fBot - 0.1, -fLen * 0.02), c: RED, s: 1.1 },
               { k: 'strL', p: tipL.clone().add(new THREE.Vector3(0.08, 0, -0.15)), c: WHITE, s: 2.2 }, { k: 'strR', p: tipR.clone().add(new THREE.Vector3(-0.08, 0, -0.15)), c: WHITE, s: 2.2 },
               { k: 'lnd', p: new THREE.Vector3(0, fBot + 0.35, P.noseZ - fLen * 0.12), c: WHITE, s: 1.6 }];
    const n = L.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n);
    L.forEach((l, i) => { pos.set([l.p.x, l.p.y, l.p.z], i * 3); siz[i] = l.s; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(siz, 1));
    const lights = new THREE.Points(g, glowMat); lights.frustumCulled = false; lights.renderOrder = 6; lights.userData.fx = true; root.add(lights);
    // landing light: a real spotlight plus a faint light cone, used at dusk and night
    const coneG = new THREE.CylinderGeometry(0.15, 7, 60, 18, 6, true); coneG.translate(0, -30, 0); coneG.rotateX(-Math.PI / 2 + 0.1);
    { const pa = coneG.attributes.position, cc = new Float32Array(pa.count * 3);   // bright at the lamp, fading to nothing at the far end
      for (let i = 0; i < pa.count; i++) { const f = Math.pow(1 - Math.min(1, pa.getZ(i) / 60), 2); cc.set([f, f * 0.96, f * 0.86], i * 3); } coneG.setAttribute('color', new THREE.BufferAttribute(cc, 3)); }
    const cone = new THREE.Mesh(coneG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true }));
    cone.position.copy(L[7].p); cone.userData.fx = true; root.add(cone);
    // Real animated blades remain visible. No fake circular mesh or rim:
    // it resembled a metal hoop and was especially obvious from behind.
    const fx = { lights, L, cone, lnd: L[7].p.clone() };
    planeFX.set(P, fx); return fx;
  }
  function updatePlanes(dt) {
    const ac = ctx.ac(), flying = ctx.flying(), st = ctx.st;
    for (const P of ctx.planes()) {
      if(ctx.compact&&P!==ac&&!planeFX.has(P))continue;
      const fx = planeFX.get(P) || setupPlane(P);
      const live = P === ac && flying, col = fx.lights.geometry.attributes.color;
      const t = env.time, strobe = (t % 1.3 < 0.06) || (t % 1.3 > 0.16 && t % 1.3 < 0.22), beacon = 0.5 + 0.5 * Math.sin(t * 6.3);
      const on = {
        navL: live && env.lights.nav, navR: live && env.lights.nav, navT: live && env.lights.nav,
        bcnT: live && env.lights.beacon && beacon > 0.55, bcnB: live && env.lights.beacon && beacon < 0.45,
        strL: live && env.lights.strobe && !st.ground && strobe, strR: live && env.lights.strobe && !st.ground && strobe,
        lnd: live && env.lights.landing,
      };
      fx.L.forEach((l, i) => { const k = on[l.k] ? 1 : 0; col.setXYZ(i, l.c.r * k, l.c.g * k, l.c.b * k); });
      col.needsUpdate = true;
      const night = env.night, lnd = on.lnd ? 1 : 0;
      fx.cone.material.opacity = lnd * night * 0.1;
      if (live) { if (spotOn !== P) { P.root.add(spot, spot.target); spot.position.copy(fx.lnd); spot.target.position.copy(fx.lnd).add(tmp2.set(0, -12, 120)); spotOn = P; } spot.intensity = lnd * night * 260; }
      else if (spotOn === P && !live) spot.intensity = 0;
    }
  }

  // ------------------------------------------------------------ particles: tyre smoke on touchdown, spray on the water (pooled)
  const NP = ctx.compact?100:220, pPos = new Float32Array(NP * 3), pSize = new Float32Array(NP), pAlpha = new Float32Array(NP), pVel = new Float32Array(NP * 3), pLife = new Float32Array(NP), pMax = new Float32Array(NP), pGrow = new Float32Array(NP);
  const pCol = new Float32Array(NP * 3), pGravity=new Float32Array(NP);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pg.setAttribute('size', new THREE.BufferAttribute(pSize, 1)); pg.setAttribute('alpha', new THREE.BufferAttribute(pAlpha, 1)); pg.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, uniforms: { uScale: { value: 600 } },
    vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying float vA; varying vec3 vC; uniform float uScale; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(size*uScale/-mv.z, 1.0, 110.0); vA = alpha; vC = color; }',
    fragmentShader: 'varying float vA; varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); if (r>1.) discard; gl_FragColor = vec4(vC, vA*(1.-r)*(1.-r)); }' });
  const particles = new THREE.Points(pg, pMat); particles.frustumCulled = false; particles.renderOrder = 9; scene.add(particles);
  let pNext = 0;
  function emit(p, v, size, grow, life, alpha, col, gravity=col.r>.9?6:-.3) {
    const i = pNext; pNext = (pNext + 1) % NP;
    pPos.set([p.x, p.y, p.z], i * 3); pVel.set([v.x, v.y, v.z], i * 3); pSize[i] = size; pGrow[i] = grow; pLife[i] = life; pMax[i] = life; pAlpha[i] = alpha; pGravity[i]=gravity; pCol.set([col.r, col.g, col.b], i * 3);
  }
  const SMOKE = new THREE.Color(0.85, 0.85, 0.85), SPRAY = new THREE.Color(0.95, 0.98, 1);
  const SCRAPE=new THREE.Color(.25,.24,.23), SPARK=new THREE.Color(1,.59,.15);
  const DAMAGE_SMOKE=new THREE.Color(.20,.22,.23),FIRE=new THREE.Color(1,.41,.075);
  let damageAcc=0,fuelAcc=0;const FUEL_MIST=new THREE.Color(.78,.77,.66);
  let wasGround = true, lastVy = 0, sprayAcc = 0, scrapeAcc=0, skidAcc=0;
  const scrapePos=v3(),scrapeVel=v3();
  function updateParticles(dt) {
    const ac = ctx.ac(), st = ctx.st;
    if (ac && ctx.flying()) {
      const fwd = v3().set(0, 0, 1).applyQuaternion(ac.root.quaternion), side = v3().set(1, 0, 0).applyQuaternion(ac.root.quaternion), spd = st.vel.length();
      if (st.ground && !wasGround && !st.bellySlide && !st.surfWater && (lastVy < -0.6 || spd > 25)) {        // touchdown: a puff from each main wheel
        for (const sgn of [-1, 1]) for (let k = 0; k < 8; k++) {
          const p = ac.root.position.clone().addScaledVector(side, sgn * ac.spec.span * 0.11).addScaledVector(fwd, -ac.noseZ * 0.15); p.y = ctx.groundAt(p.x, p.z).y + 0.3;
          emit(p, v3().copy(st.vel).multiplyScalar(0.25).add(v3().set((Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2)), 1.2, 4.5, 1.6 + Math.random(), 0.55, SMOKE);
        }
      }
      if(st.bellySlide&&st.ground&&!st.surfWater&&!st.crashed&&spd>2){
        scrapeAcc+=dt*Math.min(26,spd*1.05);
        while(scrapeAcc>=1){
          scrapeAcc--;
          scrapePos.copy(ac.root.position).addScaledVector(fwd,-ac.noseZ*.14).addScaledVector(side,(Math.random()-.5)*1.2);
          scrapePos.y=ctx.groundAt(scrapePos.x,scrapePos.z).y+.12;
          const spark=Math.random()<.72;
          scrapeVel.copy(fwd).multiplyScalar(-2-Math.random()*3).addScaledVector(side,(Math.random()-.5)*3);
          scrapeVel.y=spark?1+Math.random()*2:.45+Math.random();
          emit(scrapePos,scrapeVel,spark?.13:.65,spark?-.05:1.8,spark?.35:.95,spark?.95:.48,spark?SPARK:SCRAPE,spark?9.81:-.3);
        }
      }else scrapeAcc=0;
      if(st.ground&&!st.bellySlide&&!st.surfWater&&!st.crashed&&st.skid>1.8&&spd>8){
        skidAcc+=dt*Math.min(12,st.skid*2);
        while(skidAcc>=1){skidAcc--;const p=scrapePos.copy(ac.root.position).addScaledVector(fwd,-ac.noseZ*.15).addScaledVector(side,(Math.random()-.5)*ac.spec.span*.22);p.y=ctx.groundAt(p.x,p.z).y+.2;scrapeVel.copy(st.vel).multiplyScalar(.12);scrapeVel.y=.6;emit(p,scrapeVel,.55,2.1,.8,.42,SMOKE);}
      }else skidAcc=0;
      if (ac.spec.sea && st.surfWater && st.ground && !st.crashed && spd > 4) {                                                         // spray off the floats
        sprayAcc += dt * Math.min(40, spd * 1.2);
        while (sprayAcc > 1) { sprayAcc--; const sgn = Math.random() < 0.5 ? -1 : 1;
          const p = ac.root.position.clone().addScaledVector(side, sgn * 2.32).addScaledVector(fwd, Math.random()*2-.45); p.y = WATER_Y + .045;
          emit(p, v3().copy(side).multiplyScalar(sgn * (1 + Math.random() * 2)).add(v3().set(0, 1.5 + Math.random() * 2, 0)).addScaledVector(st.vel, 0.3), 0.32, 1.55, 0.68, Math.min(.68,spd*.027), SPRAY); }
      }
      wasGround = st.ground; lastVy = st.vel.y;
    }
    // Sustained smoke/fire at the damaged component rather than at the camera.
    // The same fixed particle pool is reused and water extinguishes the flame.
    const d=ac?.damage;
    if(d&&!(st.surfWater&&st.ground)&&(d.engineL>.55||d.engineR>.55||d.body>.72)){
      const rate=ctx.compact?7:13;damageAcc+=dt*rate;
      while(damageAcc>=1){damageAcc--;
        const key=d.body>.72?'body':d.engineL>=d.engineR?'engineL':'engineR';
        const sign=key==='engineL'?1:key==='engineR'?-1:0;
        scrapePos.set(sign*ac.spec.span*.18,ac.gearH*.08,-ac.noseZ*.12).applyQuaternion(ac.root.quaternion).add(ac.root.position);
        const fire=d[key]>.86&&(st.crashed||st.ground)&&Math.random()<.27;
        scrapeVel.set((Math.random()-.5)*1.7,1.2+Math.random()*1.7,(Math.random()-.5)*1.7).addScaledVector(st.vel,.12);
        emit(scrapePos,scrapeVel,fire?1.1:1.8,fire?.8:2.9,fire?.65:4.3,fire?.78:.55,fire?FIRE:DAMAGE_SMOKE,-.7);
      }
    }else damageAcc=0;
    // Leaking tanks produce a separate liquid/mist trail; fire and smoke
    // are driven by actual tank state. No additional particle draw calls.
    const leaking=ac?.fuel?.tanks.filter(t=>t.level>0&&t.leak>0);
    if(leaking?.length){
      fuelAcc+=dt*(ctx.compact?9:16);
      while(fuelAcc>=1){fuelAcc--;
        const index=ac.fuel.tanks[0].level>0&&ac.fuel.tanks[0].leak>0&&(ac.fuel.tanks[1].leak<=0||Math.random()<.5)?0:1,tank=ac.fuel.tanks[index];
        if(tank.level<=0||tank.leak<=0)continue;
        const sign=index===0?1:-1;
        scrapePos.set(sign*ac.spec.span*.22,-ac.gearH*.14,-ac.noseZ*.05).applyQuaternion(ac.root.quaternion).add(ac.root.position);
        const fire=tank.fire&&!(st.surfWater&&st.ground)&&Math.random()<.35,smoke=tank.fire&&!fire&&!(st.surfWater&&st.ground);
        scrapeVel.set((Math.random()-.5)*.7,fire||smoke?1.6+Math.random():-.8-Math.random(),(Math.random()-.5)*.7).addScaledVector(st.vel,fire||smoke?.16:.45);
        emit(scrapePos,scrapeVel,fire?1.3:smoke?1.6:.3,fire?1.1:smoke?2.8:1.2,fire?.8:smoke?3.5:1.8,.65,fire?FIRE:smoke?DAMAGE_SMOKE:FUEL_MIST,fire||smoke?-.9:5);
      }
    }else fuelAcc=0;
    for (let i = 0; i < NP; i++) { if (pLife[i] <= 0) { pAlpha[i] = 0; continue; }
      pLife[i] -= dt; const t = 1 - pLife[i] / pMax[i];
      pVel[i * 3 + 1] -= pGravity[i] * dt;        // spray falls back, smoke drifts up
      for (let a = 0; a < 3; a++) { pVel[i * 3 + a] *= 1 - dt * 1.2; pPos[i * 3 + a] += pVel[i * 3 + a] * dt; }
      pSize[i] += pGrow[i] * dt; pAlpha[i] = Math.max(0, (1 - t)) * (pAlpha[i] > 0 ? 0.6 : 0); }
    pg.attributes.position.needsUpdate = pg.attributes.size.needsUpdate = pg.attributes.alpha.needsUpdate = pg.attributes.color.needsUpdate = true;
  }

  // ------------------------------------------------------------ frame update and settings
  layoutClouds(); applyTime();
  function update(dt) {
    env.time += dt; skyMat.uniforms.uTime.value = env.time;
    const sd = skyMat.uniforms.uSunDir.value; glare.position.copy(camera.position).addScaledVector(sd, 15000);
    glowMat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * D2R / 2));
    pMat.uniforms.uScale.value = glowMat.uniforms.uScale.value;
    { const to = (env.windFrom + 180) * D2R, sp = 0.6 + env.windKt * 0.25;   // clouds drift slowly downwind
      cloudMat.uniforms.uDrift.value.x += Math.sin(to) * sp * dt; cloudMat.uniforms.uDrift.value.z -= Math.cos(to) * sp * dt; }
    updatePapi(); updateSocks(dt); updatePlanes(dt); updateParticles(dt);
    if((cloudRefresh+=dt)>1.2){cloudRefresh=0;layoutClouds();}
    scene.fog.color.copy(fogBase); updateCloudFog(dt);
  }
  const PRESETS = { dawn: 6.15, day: 10.5, golden: 17.2, dusk: 18.35, night: 21.5 };
  return {
    env, update, PRESETS,
    setQuality(q){cloudQuality=Math.max(.35,Math.min(1,q));layoutClouds();},
    setHour(h) { env.hour = (h + 24) % 24; store.set('tod', env.hour); applyTime(); },
    setClouds(c) { env.clouds = c; store.set('clouds', c); layoutClouds(); },
    setWind(kt) { env.windKt = kt; store.set('windKt', kt); },
    setLight(k, on) { env.lights[k] = on; store.set('lights', env.lights); },
  };
}
