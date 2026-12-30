// Lyzal Air Flight Sim, surface upgrade: procedural PBR textures on the airport, Funadhoo and the fleet,
// rubber skid marks in the touchdown zones, and a tower mast with a red obstruction light.
// Changes only materials and adds a few decorative meshes; coordinates, physics and controls are untouched.
import { createTextureFactory } from './TextureFactory.js?v=5.1.0';

import { canopyTile,paintAirportGround } from './scenery-v51.js?v=10.29.0';

export async function applySurfaces({ THREE, renderer, scene, airport, funadhoo, planes, groundAt, B2T, LAYOUT, FND, groups = [] }) {
  const TF = createTextureFactory(THREE, renderer), T = TF.T;
  const authored=await TF.loadPhotographic();
  let canopy=null;const getCanopy=()=>canopy||=(canopyTile(THREE));
  // material name -> [texture set, metres per tile, options]
  const RULES = {
    Terminal_V5_paving:[T.concrete,5,{roughness:.91,baseColor:'#e2d8c8',photoTile:3,bumpScale:.045}],
    Terminal_V5_sand:[T.concrete,5,{roughness:.92,baseColor:'#e6daca',photoTile:3,bumpScale:.04}],
    Terminal_V5_wall:[T.wall,4,{mode:'tri',roughness:.75,bumpScale:.035,brighten:1}],
    Terminal_V5_roof:[T.corrugated,4,{mode:'tri',roughness:.47,bumpScale:.035,metalness:.36,brighten:1}],
    Terminal_V5_wood:[T.planks,3,{mode:'tri',roughness:.68,bumpScale:.05,brighten:1}],

    Asphalt_Runway: [T.asphalt, 10, { roughness:.86,baseColor:'#e3e1dc',photoTile:3.2,bumpScale:.075,key:'tarmac',extra:`
      float patch_=wn_(vWP_.xz*.018+12.0);diffuseColor.rgb*=.83+.24*patch_;
      float seal_=smoothstep(.63,.67,wn_(vWP_.xz*.07));diffuseColor.rgb*=1.-.055*seal_;
      ` }], Asphalt_Taxiway: [T.asphalt, 9, { roughness:.87,baseColor:'#d5d3cf',photoTile:3.2,bumpScale:.075 }], Asphalt_Shoulder: [T.asphalt, 8, { roughness:.93,baseColor:'#b0ab9c',photoTile:3.2,bumpScale:.075 }],
    Road: [T.asphalt, 8, { roughness:.90,baseColor:'#dedbd3',photoTile:3.0,bumpScale:.08 }], Concrete_Apron: [T.concrete, 10, { roughness:.85,baseColor:'#f3eee5',photoTile:3.0,bumpScale:.055,key:'slabs',extra:`
      vec2 cell_=fract((vWP_.xz+vec2(2.7,4.2))/5.5);float edge_=min(min(cell_.x,1.-cell_.x),min(cell_.y,1.-cell_.y));
      float seam_=1.-smoothstep(.001,.005,edge_);float slab_=wn_(floor((vWP_.xz+vec2(2.7,4.2))/5.5));
      diffuseColor.rgb*=(.92+.14*slab_)*(1.-.30*seam_);
      ` }],
    Grass: [T.grass, 7, { roughness:.97,baseColor:'#b7e6a4',photoTile:2.2,bumpScale:.09,key:'grass', extra: `
        { // airport grass: mowing stripes, dry patches, lush darker clumps
          float d_ = length(vWP_ - cameraPosition), det_ = 1.0 - smoothstep(150.0, 2500.0, d_);
          float stripe_ = smoothstep(0.25,0.75,fract(vWP_.x / 14.0)) * 0.04 * (1.0 - smoothstep(600.0, 4000.0, d_));
          float dry_ = smoothstep(0.55, 0.8, wn_(vWP_.xz * 0.012) * 0.7 + wn_(vWP_.xz * 0.05) * 0.3);
          float lush_ = smoothstep(0.6, 0.85, wn_(vWP_.xz * 0.03 + 9.0));
          diffuseColor.rgb *= 1.0 - stripe_;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.04, 0.78), dry_ * 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 1.02, 0.76), lush_ * 0.5);
          diffuseColor.rgb *= 0.85 + 0.25 * wn_(vWP_.xz * 0.07);
          diffuseColor.rgb *= 0.94 + 0.10 * wn_(vWP_.xz * 0.9) * det_;
        }` }], Sand: [T.sand, 6, { roughness:.94,baseColor:'#fff8e8',photoTile:2.8,bumpScale:.06 }], FND_Sand: [T.sand, 6, { roughness:.96,baseColor:'#fff8e8',photoTile:2.8,bumpScale:.06 }], FND_Beach: [T.sand, 5, { roughness:.96,baseColor:'#fff8e8',photoTile:2.5,bumpScale:.06 }],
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
    if(name==='Airport_Ground_V51'&&m.userData.landMask){
      if(!m.userData.landPainted){paintAirportGround(THREE,m,m.userData.landMask,T.grass().map,T.sand().map,getCanopy());m.userData.landPainted=true;}return;
    }
    if(name==='Island_Terrain'&&m.userData.surfaceMaps&&authored.includes('grass')&&authored.includes('sand')){
      m.userData.surfaceMaps.grass.value=T.grass().map;m.userData.surfaceMaps.sand.value=T.sand().map;m.userData.surfaceMaps.enabled.value=1;m.userData.surfaceMaps.canopy.value=getCanopy();return;
    }
    if(name==='LZ_Runway_Marked'&&authored.includes('asphalt')){
      if(!done.has(m.uuid)){
        const copy=m.clone(),atlas=T.asphalt().map;
        copy.onBeforeCompile=sh=>{
          sh.uniforms.uRunwayDetail={value:atlas};
          sh.vertexShader='varying vec3 vRunway;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vRunway=(modelMatrix*vec4(transformed,1.)).xyz;');
          sh.fragmentShader='varying vec3 vRunway;uniform sampler2D uRunwayDetail;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            float visibility=1.-smoothstep(250.,1650.,length(vRunway-cameraPosition));
            float detail=dot(texture2D(uRunwayDetail,vRunway.xz*.31).rgb,vec3(.333));
            float asphaltMask=1.-smoothstep(.16,.48,dot(diffuseColor.rgb,vec3(.333)));
            diffuseColor.rgb*=mix(1.,clamp(detail/.14,.62,1.4),visibility*.75*asphaltMask);
          `);
        };copy.customProgramCacheKey=()=> 'v5-marked-runway';done.set(m.uuid,copy);
      }o.material=done.get(m.uuid);return;
    }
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

  // A fine, varying paint finish on the actual skin, without any added rings,
  // surfaces or collision meshes. Chain the existing livery shader so custom
  // player paint stays intact; distance fade prevents shimmer in flight.
  function finishPaint(m){
    if(m.userData.v5Finish)return;
    const previous=m.onBeforeCompile, key=m.customProgramCacheKey();m.userData.v5Finish=true;
    m.onBeforeCompile=function(sh,r){
      previous.call(this,sh,r);
      sh.vertexShader='varying vec3 vAirFinish;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vAirFinish=position;');
      sh.fragmentShader='varying vec3 vAirFinish;\n'+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float airFade_=1.-smoothstep(40.,140.,length(vViewPosition));
        float airGrain_=fract(sin(dot(vAirFinish,vec3(23.71,41.32,17.53)))*1437.51);
        float airWear_=.5+.5*sin(vAirFinish.z*.75+sin(vAirFinish.y*2.3));
        roughnessFactor=clamp(roughnessFactor+airFade_*(.045*(airGrain_-.5)+.05*airWear_),.16,.77);
      `);
    };m.customProgramCacheKey=()=>key+':v5-air-paint';m.needsUpdate=true;
  }
  // Original material-specific close-up finish. Works on unwrapped and
  // GLB meshes alike; retains any existing livery/lighting shader hooks.
  function closeFinish(m,kind){
    if(m.userData.v64Finish)return;m.userData.v64Finish=true;
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.onBeforeCompile=function(sh,r){
      previous.call(this,sh,r);
      sh.vertexShader='varying vec3 vLzDetail;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLzDetail=position;');
      const weave=kind==='fabric'?1:0,metal=kind==='metal'?1:0,rubber=kind==='rubber'?1:0;
      sh.fragmentShader='varying vec3 vLzDetail;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float detLz_=1.-smoothstep(8.,75.,length(vViewPosition));
        vec3 qLz_=vLzDetail;
        float grainLz_=fract(sin(dot(floor(qLz_*125.),vec3(12.9898,78.233,37.719)))*43758.5453);
        float weaveLz_=.5+.5*sin(qLz_.x*390.)*sin(qLz_.z*355.);
        float brushLz_=.5+.5*sin(qLz_.z*230.+grainLz_*2.);
        float closeLz_=mix(grainLz_,weaveLz_,${weave.toFixed(1)})-.5;
        closeLz_=mix(closeLz_,brushLz_-.5,${metal.toFixed(1)});
        diffuseColor.rgb*=1.+detLz_*closeLz_*mix(.075,.13,${rubber.toFixed(1)});
        `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+detLz_*closeLz_*.09,.08,1.);
        `);
    };m.customProgramCacheKey=()=>key+':v64-'+kind;m.needsUpdate=true;
  }
  // ---- the fleet: realistic paint, metal, rubber and glass
  function finishPlane(P) {
    P.root.traverse(o => {
      if (!o.isMesh) return;
      const mats = [o.material, o.userData.livMat, o.userData.plainMat].filter(Boolean);
      for (const m of mats) {
        if (!m.isMeshStandardMaterial) continue;
        const n = m.name || '';
        if (/Livery_White|DefaultWhite/.test(n)) {
          // Aircraft paint is glossy dielectric, not bare metal: keep reflections
          // readable while avoiding plastic-looking or blown-out white fuselages.
          m.roughness = 0.28; m.metalness = 0.02; m.envMapIntensity = 1.03;
          finishPaint(m);
        }
        else if (/Wing_Gray/.test(n)) { m.roughness = 0.42; m.metalness = 0.2; closeFinish(m,'metal'); }
        else if (/^Metal|Metal_Dark|Spinner|Chrome|Steel/.test(n)) { m.roughness = 0.22; m.metalness = 0.85; closeFinish(m,'metal'); }
        else if (/Rubber|Tire|Tyre/.test(n)) { m.roughness = 0.9; m.metalness = 0; closeFinish(m,'rubber'); }
        else if (/Window_Glass|Cockpit_Glass|Glass/.test(n)) { m.roughness = 0.13; m.metalness = 0.22; m.envMapIntensity = 1.25; if (m.color.getHSL({}).l > 0.4) m.color.set('#22343f'); }
        else if (/Prop_Black/.test(n)) { m.roughness = 0.45; m.metalness = 0.35; }
        else if (/Seat|Fabric|Carpet|Cushion|Upholstery/i.test(n)) {m.roughness=Math.max(.72,m.roughness);closeFinish(m,'fabric');}
        else if (/Cabin|Cockpit|Panel|Plastic|Interior|Floor|Trim/i.test(n)) {closeFinish(m,'panel');}
        else if (/Headset/.test(n)) { m.color.set('#2b2f34'); m.roughness = 0.6; }   // pilots' headsets: dark, like the real ones
      }
      if (!P.interior.includes(o)) { o.castShadow = true; o.receiveShadow = true; }
    });
  }

  for(const P of planes)finishPlane(P);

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
    extraLights: lights, authored, finishPlane,
    update(dt) { if (radar) radar.rotation.y += dt * 1.6; if (radar2) radar2.rotation.y += dt * 1.6; },
  };
}
