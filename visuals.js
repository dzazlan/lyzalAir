// Lyzal Air Flight Sim, surface upgrade: procedural PBR textures on the airport, Funadhoo and the fleet,
// rubber skid marks in the touchdown zones, and a tower mast with a red obstruction light.
// Changes only materials and adds a few decorative meshes; coordinates, physics and controls are untouched.
import { createTextureFactory } from './TextureFactory.js';

export function applySurfaces({ THREE, renderer, scene, airport, funadhoo, planes, groundAt, B2T, LAYOUT, FND, groups = [] }) {
  const TF = createTextureFactory(THREE, renderer), T = TF.T;
  // material name -> [texture set, metres per tile, options]
  const RULES = {
    Asphalt_Runway: [T.asphalt, 10, { roughness: 0.86 }], Asphalt_Taxiway: [T.asphalt, 9, { roughness: 0.86 }], Asphalt_Shoulder: [T.asphalt, 8, { roughness: 0.9 }],
    Road: [T.asphalt, 8, { roughness: 0.88 }], Concrete_Apron: [T.concrete, 10, { roughness: 0.8 }],
    Grass: [T.grass, 7, { roughness: 0.95, key: 'grass', extra: `
        { // airport grass: mowing stripes, dry patches, lush darker clumps
          float d_ = length(vWP_ - cameraPosition), det_ = 1.0 - smoothstep(150.0, 2500.0, d_);
          float stripe_ = step(0.5, fract(vWP_.x / 14.0)) * 0.07 * (1.0 - smoothstep(600.0, 4000.0, d_));
          float dry_ = smoothstep(0.55, 0.8, wn_(vWP_.xz * 0.012) * 0.7 + wn_(vWP_.xz * 0.05) * 0.3);
          float lush_ = smoothstep(0.6, 0.85, wn_(vWP_.xz * 0.03 + 9.0));
          diffuseColor.rgb *= 1.0 - stripe_;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.12, 0.62), dry_ * 0.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.7, 0.85, 0.62), lush_ * 0.6);
          diffuseColor.rgb *= 0.9 + 0.2 * wn_(vWP_.xz * 0.9) * det_;
        }` }], Sand: [T.sand, 6, { roughness: 0.96 }], FND_Sand: [T.sand, 6, { roughness: 0.96 }], FND_Beach: [T.sand, 5, { roughness: 0.96 }],
    FND_Town: [T.sand, 9, { roughness: 0.95, brighten: 1.05 }], Seawall_Rock: [T.rock, 3, { mode: 'tri', roughness: 0.92 }],
    Marking_White: [T.paint, 3, { roughness: 0.55, bumpScale: 0.3 }], Marking_Yellow: [T.paint, 3, { roughness: 0.55, bumpScale: 0.3 }],
    Building_Wall: [T.wall, 6, { mode: 'tri', roughness: 0.8, key: 'facade', extra: `
        { // building walls: floors, window rows with mullions, a plinth (on vertical faces only)
          vec3 n_ = normalize(vWN_);
          if (abs(n_.y) < 0.3 && vWP_.y > 0.6) {
            float s_ = abs(n_.x) > abs(n_.z) ? vWP_.z : vWP_.x;
            float fl_ = fract((vWP_.y - 0.4) / 4.2), col_ = fract(s_ / 2.6);
            float win_ = step(0.3, fl_) * step(fl_, 0.86) * step(0.1, col_) * step(col_, 0.9);
            float mull_ = step(0.48, fract(s_ / 2.6 * 2.0)) * step(fract(s_ / 2.6 * 2.0), 0.52);
            winMask_ = win_ * (1.0 - mull_);
            vec3 glass_ = vec3(0.05, 0.09, 0.12) + 0.06 * wn_(vec2(floor(s_ / 2.6), floor(vWP_.y / 4.2)) * 3.7);
            diffuseColor.rgb = mix(diffuseColor.rgb, glass_, winMask_);
            diffuseColor.rgb *= 1.0 - 0.18 * step(0.94, fl_);
          }
        }` }], Building_Wall_Grey: [T.wall, 6, { mode: 'tri', roughness: 0.8, key: 'facade', extra: `
        { // building walls: floors, window rows with mullions, a plinth (on vertical faces only)
          vec3 n_ = normalize(vWN_);
          if (abs(n_.y) < 0.3 && vWP_.y > 0.6) {
            float s_ = abs(n_.x) > abs(n_.z) ? vWP_.z : vWP_.x;
            float fl_ = fract((vWP_.y - 0.4) / 4.2), col_ = fract(s_ / 2.6);
            float win_ = step(0.3, fl_) * step(fl_, 0.86) * step(0.1, col_) * step(col_, 0.9);
            float mull_ = step(0.48, fract(s_ / 2.6 * 2.0)) * step(fract(s_ / 2.6 * 2.0), 0.52);
            winMask_ = win_ * (1.0 - mull_);
            vec3 glass_ = vec3(0.05, 0.09, 0.12) + 0.06 * wn_(vec2(floor(s_ / 2.6), floor(vWP_.y / 4.2)) * 3.7);
            diffuseColor.rgb = mix(diffuseColor.rgb, glass_, winMask_);
            diffuseColor.rgb *= 1.0 - 0.18 * step(0.94, fl_);
          }
        }` }], T1_Arch_White: [T.wall, 5, { mode: 'tri', roughness: 0.7 }],
    Jet_Bridge: [T.wall, 4, { mode: 'tri', roughness: 0.6, metalness: 0.2 }], House_Wall: [T.wall, 5, { mode: 'tri', roughness: 0.85, key: 'house', extra: `
        { // building walls: floors, window rows with mullions, a plinth (on vertical faces only)
          vec3 n_ = normalize(vWN_);
          if (abs(n_.y) < 0.3 && vWP_.y > 0.6) {
            float s_ = abs(n_.x) > abs(n_.z) ? vWP_.z : vWP_.x;
            float fl_ = fract((vWP_.y - 0.4) / 3.4), col_ = fract(s_ / 3.1);
            float win_ = step(0.3, fl_) * step(fl_, 0.86) * step(0.1, col_) * step(col_, 0.9);
            float mull_ = step(0.48, fract(s_ / 3.1 * 2.0)) * step(fract(s_ / 3.1 * 2.0), 0.52);
            winMask_ = win_ * (1.0 - mull_);
            vec3 glass_ = vec3(0.05, 0.09, 0.12) + 0.06 * wn_(vec2(floor(s_ / 3.1), floor(vWP_.y / 3.4)) * 3.7);
            diffuseColor.rgb = mix(diffuseColor.rgb, glass_, winMask_);
            diffuseColor.rgb *= 1.0 - 0.18 * step(0.94, fl_);
          }
        }` }],
    Hangar_Cladding: [T.corrugated, 3, { mode: 'tri', roughness: 0.5, metalness: 0.45 }], Hangar_Door: [T.corrugated, 2.5, { mode: 'tri', roughness: 0.55, metalness: 0.4 }],
    Roof_Grey: [T.corrugated, 3, { mode: 'tri', roughness: 0.5, metalness: 0.4 }], Roof_Blue: [T.corrugated, 3, { mode: 'tri', roughness: 0.45, metalness: 0.35 }],
    Roof_White: [T.corrugated, 3, { mode: 'tri', roughness: 0.5, metalness: 0.3 }], Roof_Red: [T.corrugated, 3, { mode: 'tri', roughness: 0.5, metalness: 0.35 }],
    T1_Roof: [T.corrugated, 4, { mode: 'tri', roughness: 0.45, metalness: 0.4 }], House_Roof: [T.corrugated, 2.5, { mode: 'tri', roughness: 0.45, metalness: 0.4, tint: false }],
    Wood_Deck: [T.planks, 3, { roughness: 0.85 }], Pontoon: [T.concrete, 4, { roughness: 0.8 }],
  };
  const done = new Map();
  const upgrade = o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material, name = m.name;
    if (/Terminal_Glass|Building_Windows/.test(name)) {   // dark reflective glass (reflects the generated sky)
      if (!done.has(m.uuid)) { const g = m.clone(); g.color.set('#33505e'); g.metalness = 0.9; g.roughness = 0.1; g.envMapIntensity = 1.4; done.set(m.uuid, g); }
      o.material = done.get(m.uuid); return;
    }
    if (name === 'Steel') { m.metalness = 0.8; m.roughness = 0.35; return; }
    const r = RULES[name]; if (!r) return;
    if (!done.has(m.uuid)) done.set(m.uuid, TF.worldMapped(m, r[0](), r[1], r[2]));
    o.material = done.get(m.uuid); o.receiveShadow = true;
  };
  airport.traverse(upgrade);
  if (funadhoo) funadhoo.traverse(upgrade);
  for (const g of groups) if (g && g !== funadhoo) g.traverse(upgrade);

  // ---- the fleet: realistic paint, metal, rubber and glass
  for (const P of planes) {
    P.root.traverse(o => {
      if (!o.isMesh) return;
      const mats = [o.material, o.userData.livMat, o.userData.plainMat].filter(Boolean);
      for (const m of mats) {
        if (!m.isMeshStandardMaterial) continue;
        const n = m.name || '';
        if (/Livery_White|DefaultWhite/.test(n)) {
          // Aircraft paint is glossy dielectric, not bare metal: keep reflections
          // readable while avoiding plastic-looking or blown-out white fuselages.
          m.roughness = 0.24; m.metalness = 0.06; m.envMapIntensity = 1.30;
        }
        else if (/Wing_Gray/.test(n)) { m.roughness = 0.42; m.metalness = 0.2; }
        else if (/^Metal|Metal_Dark|Spinner|Chrome|Steel/.test(n)) { m.roughness = 0.22; m.metalness = 0.85; }
        else if (/Rubber|Tire|Tyre/.test(n)) { m.roughness = 0.9; m.metalness = 0; }
        else if (/Window_Glass|Cockpit_Glass|Glass/.test(n)) { m.roughness = 0.09; m.metalness = 0.28; m.envMapIntensity = 1.50; if (m.color.getHSL({}).l > 0.4) m.color.set('#22343f'); }
        else if (/Prop_Black/.test(n)) { m.roughness = 0.45; m.metalness = 0.35; }
        else if (/Headset/.test(n)) { m.color.set('#2b2f34'); m.roughness = 0.6; }   // pilots' headsets: dark, like the real ones
      }
      if (!P.interior.includes(o)) { o.castShadow = true; o.receiveShadow = true; }
    });
  }

  // ---- rubber deposits in each touchdown zone (transparent decals over the runway)
  const skid = TF.skidMarks();
  const decal = (X, Y, hdg, w, len) => {
    const g = new THREE.PlaneGeometry(w, len); g.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ map: skid, transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const m = new THREE.Mesh(g, mat), h = hdg * Math.PI / 180, cx = X + Math.sin(h) * len / 2, cy = Y + Math.cos(h) * len / 2;
    const p = B2T(cx, cy); p.y = groundAt(p.x, p.z).y + 0.03; m.position.copy(p); m.rotation.y = -h + Math.PI; m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
  };
  const rw = LAYOUT.runways[0];
  decal(rw.thr36[0], rw.thr36[1] + 120, 0, 24, 800); decal(rw.thr18[0], rw.thr18[1] - 120, 180, 24, 800);
  for (const F of (Array.isArray(FND) ? FND : [FND]).filter(Boolean)) { const h = F.runway.heading, a = h * Math.PI / 180, half = F.runway.length / 2, w = F.runway.width * 0.43;
    decal(F.origin_X - Math.sin(a) * (half - 90), F.origin_Y - Math.cos(a) * (half - 90), h, w, 420);
    decal(F.origin_X + Math.sin(a) * (half - 90), F.origin_Y + Math.cos(a) * (half - 90), (h + 180) % 360, w, 420); }

  // ---- control tower: mast, turning radar and a red obstruction light on top
  const lights = [];
  const towerTop = obj => { const b = new THREE.Box3().setFromObject(obj); return new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2); };
  let radar = null;
  const mast = top => {
    const steel = new THREE.MeshStandardMaterial({ color: '#d7dbe0', metalness: 0.8, roughness: 0.3 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6, 8), steel); pole.position.copy(top).add(new THREE.Vector3(1.2, 3, 1.2)); pole.castShadow = true; scene.add(pole);
    const dish = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 0.25), new THREE.MeshStandardMaterial({ color: '#f2f4f6', metalness: 0.3, roughness: 0.4 }));
    const piv = new THREE.Group(); piv.position.copy(top).add(new THREE.Vector3(-1.2, 1.4, -1.2)); piv.add(dish); dish.position.z = 0.4; scene.add(piv);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 8), steel); post.position.copy(top).add(new THREE.Vector3(-1.2, 0.7, -1.2)); scene.add(post);
    lights.push({ p: top.clone().add(new THREE.Vector3(1.2, 6.2, 1.2)), c: new THREE.Color(1, 0.08, 0.05), s: 1.4 });
    return piv;
  };
  airport.traverse(o => { if (!radar && /Control_Tower/.test(o.name) && o.isMesh) radar = mast(towerTop(o)); });
  let radar2 = null;
  if (funadhoo) funadhoo.traverse(o => { if (!radar2 && o.isMesh && o.geometry.type === 'BoxGeometry' && o.geometry.parameters.height > 10) radar2 = mast(towerTop(o)); });
  return {
    extraLights: lights,
    update(dt) { if (radar) radar.rotation.y += dt * 1.6; if (radar2) radar2.rotation.y += dt * 1.6; },
  };
}
