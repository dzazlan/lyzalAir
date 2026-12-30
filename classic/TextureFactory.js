// Lyzal Air Flight Sim, procedural PBR textures ("TextureFactory").
// Builds tileable canvas textures once at start-up (colour, bump and roughness maps) and caches them.
// The models have no texture coordinates, so worldMapped() projects the textures in world space:
// ground from above, walls from the side. That keeps the existing models and coordinates untouched.

import { slim } from '../lean.js';

export function createTextureFactory(THREE, renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cache = new Map();

  // ---- noise: tileable value noise with octaves (period must divide the canvas size)
  function makeNoise(seed) {
    const P = 256, g = new Float32Array(P * P); let s = seed * 9301 + 49297;
    for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    const at = (x, y) => g[((y & (P - 1)) * P) + (x & (P - 1))];
    return function n(x, y, period) {   // x, y in cells; wraps at `period` cells
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const w = (a) => ((a % period) + period) % period;
      const a = at(w(xi), w(yi)), b = at(w(xi + 1), w(yi)), c = at(w(xi), w(yi + 1)), d = at(w(xi + 1), w(yi + 1));
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  function fbm(n, x, y, base, oct = 4) { let s = 0, a = 0.5, f = 1, t = 0; for (let o = 0; o < oct; o++) { s += a * n(x * f, y * f, base * f); t += a; a *= 0.5; f *= 2; } return s / t; }

  // build colour / bump / roughness canvases from one per-pixel function: f(u, v) -> [r, g, b, height 0..1, roughness 0..1]
  function bake(key, size, f) {
    if (cache.has(key)) return cache.get(key);
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
    const cc = mk(), cb = mk(), cr = mk();
    const ic = cc.getContext('2d').createImageData(size, size), ib = cb.getContext('2d').createImageData(size, size), ir = cr.getContext('2d').createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const [r, g, b, h, ro] = f(x / size, y / size, x, y), i = (y * size + x) * 4;
      ic.data[i] = r * 255; ic.data[i + 1] = g * 255; ic.data[i + 2] = b * 255; ic.data[i + 3] = 255;
      ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = h * 255; ib.data[i + 3] = 255;
      ir.data[i] = ir.data[i + 1] = ir.data[i + 2] = ro * 255; ir.data[i + 3] = 255;
    }
    cc.getContext('2d').putImageData(ic, 0, 0); cb.getContext('2d').putImageData(ib, 0, 0); cr.getContext('2d').putImageData(ir, 0, 0);
    const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return slim(t); };   // the canvas goes once the graphics card has it
    const set = { map: tex(cc, true), bump: tex(cb, false), rough: tex(cr, false) };
    cache.set(key, set); return set;
  }
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const N1 = makeNoise(1), N2 = makeNoise(2), N3 = makeNoise(3);

  // Four authored albedo tiles and low-resolution inferred relief. Retains
  // the procedural fallback if the network or texture decoder is unavailable.
  async function loadPhotographic(){
    const keys=['grass','asphalt','concrete','sand'];
    await Promise.all(keys.map(async key=>{
      let timer, pending;
      try{
        pending=new THREE.TextureLoader().loadAsync(new URL('textures/'+key+'-v5.webp',import.meta.url).href);
        const map=await Promise.race([pending,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('texture timeout')),8000);})]);
        map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=aniso;
        const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d',{willReadFrequently:true});
        g.drawImage(map.image,0,0,256,256);const im=g.getImageData(0,0,256,256),src=im.data.slice();
        const lum=i=>.2126*src[i]+.7152*src[i+1]+.0722*src[i+2];
        for(let y=0;y<256;y++)for(let x=0;x<256;x++){
          const i=(y*256+x)*4,avg=(lum((y*256+((x+3)&255))*4)+lum((y*256+((x-3)&255))*4)+lum((((y+3)&255)*256+x)*4)+lum((((y-3)&255)*256+x)*4))*.25;
          im.data[i]=im.data[i+1]=im.data[i+2]=Math.max(16,Math.min(239,128+(lum(i)-avg)*1.35));im.data[i+3]=255;
        }
        g.putImageData(im,0,0);
        const bump=slim(new THREE.CanvasTexture(c));bump.wrapS=bump.wrapT=THREE.RepeatWrapping;bump.anisotropy=aniso;
        cache.set(key,{map,bump,rough:null,authored:true});
      }catch(e){pending?.then(t=>t.dispose()).catch(()=>{});console.warn('Fallback surface:',key,e.message);}finally{clearTimeout(timer);}
    }));return keys.filter(k=>cache.get(k)?.authored);
  }

  // Values are detail around a mean of ~0.87 so the material's own colour still sets the overall tone.
  const T = {
    asphalt: () => bake('asphalt', 512, (u, v) => {
      const grain = N1(u * 256, v * 256, 256), mid = fbm(N2, u * 8, v * 8, 8), big = fbm(N3, u * 2, v * 2, 2, 3);
      const stone = grain > 0.86 ? 0.18 : grain < 0.1 ? -0.12 : 0;               // light and dark aggregate
      const patch = big > 0.62 ? -0.07 : 0;                                       // repaired patches
      const crack = Math.abs(fbm(N2, u * 4 + 7, v * 4, 4, 3) - 0.5) < 0.0035 ? -0.1 : 0;
      const L = clamp(0.8 + (mid - 0.5) * 0.18 + stone + patch + crack);
      return [L, L, L * 1.01, clamp(0.5 + stone * 1.5 + crack * 2 + (grain - 0.5) * 0.4), clamp(0.82 + (mid - 0.5) * 0.2 - patch)];
    }),
    concrete: () => bake('concrete', 512, (u, v, x, y) => {   // two by two slabs with expansion joints
      const su = Math.floor(u * 2), sv = Math.floor(v * 2), slab = N3(su * 3.7, sv * 2.3, 256);
      const ju = Math.min((u * 2) % 1, 1 - (u * 2) % 1), jv = Math.min((v * 2) % 1, 1 - (v * 2) % 1), joint = Math.min(ju, jv) < 0.004;
      const grain = N1(u * 256, v * 256, 256), mid = fbm(N2, u * 16, v * 16, 16);
      const stain = fbm(N3, u * 4 + 3, v * 4 + 1, 4, 3), oil = stain > 0.66 ? -(stain - 0.66) * 0.9 : 0;
      const L = clamp(0.86 + (slab - 0.5) * 0.1 + (mid - 0.5) * 0.08 + (grain - 0.5) * 0.08 + oil - (joint ? 0.32 : 0));
      return [L, L * 0.995, L * 0.98, clamp(joint ? 0.1 : 0.55 + (grain - 0.5) * 0.3), clamp(0.78 - oil * 0.8 + (mid - 0.5) * 0.15)];
    }),
    grass: () => bake('grass', 512, (u, v) => {
      const b1 = N1(u * 128, v * 128, 128), b2 = N2(u * 300, v * 300, 300), patch = fbm(N3, u * 4, v * 4, 4);
      const soil = patch < 0.34 ? (0.34 - patch) * 2.2 : 0;
      const g = 0.72 + (b1 - 0.5) * 0.35 + (b2 - 0.5) * 0.25 + (patch - 0.5) * 0.25;
      return [clamp(g * (0.86 + soil * 0.6)), clamp(g * (1.0 - soil * 0.3)), clamp(g * (0.7 + soil * 0.2)), clamp(0.5 + (b2 - 0.5) * 0.8), 0.92];
    }),
    sand: () => bake('sand', 512, (u, v) => {
      const sp = N1(u * 400, v * 400, 400), rip = Math.sin((v * 22 + fbm(N2, u * 4, v * 4, 4) * 3) * Math.PI * 2) * 0.5 + 0.5, big = fbm(N3, u * 3, v * 3, 3);
      const L = clamp(0.84 + (sp - 0.5) * 0.18 + (rip - 0.5) * 0.06 + (big - 0.5) * 0.1 + (sp > 0.93 ? -0.25 : 0));
      return [L, L * 0.98, L * 0.93, clamp(0.4 + rip * 0.3 + (sp - 0.5) * 0.3), 0.95];
    }),
    rock: () => bake('rock', 512, (u, v) => {
      const cell = fbm(N1, u * 10, v * 10, 10, 3), edge = Math.abs(cell - 0.5) < 0.03, grain = N2(u * 256, v * 256, 256);
      const L = clamp(0.75 + (cell - 0.5) * 0.4 + (grain - 0.5) * 0.15 - (edge ? 0.3 : 0));
      return [L, L * 0.97, L * 0.92, clamp(cell * 0.8 + (edge ? -0.3 : 0.1)), 0.9];
    }),
    wall: () => bake('wall', 512, (u, v) => {   // painted concrete cladding: panels and horizontal bands
      const pu = (u * 4) % 1, pv = (v * 2) % 1, seam = Math.min(pu, 1 - pu) < 0.006 || Math.min(pv, 1 - pv) < 0.01;
      const band = pv > 0.46 && pv < 0.54 ? -0.05 : 0, grain = N1(u * 256, v * 256, 256), mid = fbm(N2, u * 8, v * 8, 8);
      const streak = fbm(N3, u * 24, v * 2, 24, 2) * (1 - pv) * 0.12;            // rain streaks under each band
      const L = clamp(0.9 + band + (grain - 0.5) * 0.06 + (mid - 0.5) * 0.06 - streak - (seam ? 0.2 : 0));
      return [L, L, L * 0.99, clamp(seam ? 0.15 : 0.55 + (grain - 0.5) * 0.2), clamp(0.8 + (mid - 0.5) * 0.1)];
    }),
    corrugated: () => bake('corrugated', 512, (u, v) => {   // ribbed metal sheet, ribs along v
      const rib = Math.sin(u * 64 * Math.PI * 2) * 0.5 + 0.5, grain = N1(u * 256, v * 256, 256), rust = fbm(N2, u * 6, v * 6, 6);
      const lap = (v * 2) % 1 < 0.012;                                            // sheet overlaps
      const L = clamp(0.8 + (rib - 0.5) * 0.16 + (grain - 0.5) * 0.06 - (rust > 0.7 ? (rust - 0.7) * 0.6 : 0) - (lap ? 0.15 : 0));
      return [L, L, L * 1.01, clamp(rib * 0.9 + 0.05), clamp(0.45 + (rust - 0.5) * 0.3 + (1 - rib) * 0.1)];
    }),
    planks: () => bake('planks', 512, (u, v) => {
      const row = Math.floor(v * 8), pv = (v * 8) % 1, off = N3(row * 5.1, 1, 256), pu = (u * 2 + off) % 1;
      const gap = pv < 0.04 || pu < 0.006, grain = fbm(N1, u * 2 + row, v * 64, 2, 3), tone = N2(row * 3.3, Math.floor(u * 2 + off), 256);
      const L = clamp(0.78 + (grain - 0.5) * 0.25 + (tone - 0.5) * 0.15 - (gap ? 0.45 : 0));
      return [L, L * 0.86, L * 0.7, clamp(gap ? 0 : 0.5 + (grain - 0.5) * 0.5), 0.85];
    }),
    paint: () => bake('paint', 256, (u, v) => {   // worn road paint: grain bleeding through, flakes
      const g = N1(u * 128, v * 128, 128), flake = fbm(N2, u * 8, v * 8, 8, 3);
      const L = clamp(0.92 + (g - 0.5) * 0.1 - (flake > 0.68 ? 0.35 : 0));
      return [L, L, L, clamp(0.6 - (flake > 0.68 ? 0.3 : 0) + (g - 0.5) * 0.2), clamp(0.6 + (flake > 0.68 ? 0.25 : 0))];
    }),
  };

  // rubber deposits in the touchdown zone: dark streaks on a transparent canvas (drawn as a decal)
  function skidMarks() {
    if (cache.has('skid')) return cache.get('skid');
    const c = document.createElement('canvas'); c.width = 256; c.height = 2048; const g = c.getContext('2d');
    for (let i = 0; i < 900; i++) {
      const x = 128 + (Math.random() - 0.5) * 2 * (Math.random() < 0.5 ? 40 : 90) * Math.random(), y = Math.pow(Math.random(), 1.6) * 2048, len = 30 + Math.random() * 260;
      const a = 0.04 + Math.random() * 0.1 * (1 - y / 2048);
      g.strokeStyle = `rgba(8,8,8,${a})`; g.lineWidth = 1.5 + Math.random() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 3, y + len); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = aniso; t.colorSpace = THREE.SRGBColorSpace; cache.set('skid', t); return slim(t);
  }

  // ---- project a texture set onto a material in world space (no UVs needed)
  //   mode 'ground': from above (x, z); 'tri': picks the axis the surface faces (walls get vertical uv)
  function worldMapped(mat, set, metresPerTile, opts = {}) {
    const m = mat.clone();
    m.map = set.map; if (opts.bump !== false) { m.bumpMap = set.bump; m.bumpScale = opts.bumpScale ?? 0.6; } m.roughnessMap = set.rough;
    if(set.authored&&opts.baseColor)m.color.set(opts.baseColor);
    else if (opts.tint !== false) m.color.multiplyScalar(opts.brighten ?? 1.12);
    if (opts.roughness !== undefined) m.roughness = opts.roughness; else m.roughness = Math.max(m.roughness, 0.6);
    if (opts.metalness !== undefined) m.metalness = opts.metalness;
    const scale = 1 / (set.authored?(opts.photoTile??metresPerTile):metresPerTile), tri = opts.mode === 'tri';
    m.onBeforeCompile = sh => {
      sh.uniforms.uWScale = { value: scale };
      sh.vertexShader = 'uniform float uWScale;\nvarying vec3 vWP_; varying vec3 vWN_;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vec4 wp_ = modelMatrix * vec4(position, 1.0);
        #ifdef USE_INSTANCING
          wp_ = modelMatrix * instanceMatrix * vec4(position, 1.0);
        #endif
        vec3 wn_ = normalize(mat3(modelMatrix) * normal);
        vWP_ = wp_.xyz; vWN_ = wn_;
        vec2 wuv_ = ${tri ? 'abs(wn_.y) > 0.6 ? wp_.xz : (abs(wn_.x) > abs(wn_.z) ? vec2(wp_.z, -wp_.y) : vec2(wp_.x, -wp_.y))' : 'wp_.xz'};
        wuv_ *= uWScale;
        #ifdef USE_MAP
          vMapUv = wuv_;
        #endif
        #ifdef USE_BUMPMAP
          vBumpMapUv = wuv_;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = wuv_;
        #endif`);
      // a second, much larger sample breaks up the repeat seen from the air
      sh.fragmentShader = `varying vec3 vWP_; varying vec3 vWN_;
float wh1_(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wn_(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh1_(i), wh1_(i + vec2(1, 0)), f.x), mix(wh1_(i + vec2(0, 1)), wh1_(i + vec2(1, 1)), f.x), f.y); }
float winMask_ = 0.0;
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
          vec3 macro_ = texture2D(map, vMapUv * 0.0713 + vec2(0.37, 0.11)).rgb;
          diffuseColor.rgb *= 0.86 + 0.28 * dot(macro_, vec3(0.333));
        #endif
        ${opts.extra || ''}`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.08, winMask_);`).replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.6, winMask_);`);
    };
    m.customProgramCacheKey = () => 'wmap-' + (tri ? 't' : 'g') + (opts.key || '') + (set.authored?'photo':'proc');
    return m;
  }

  return { T, skidMarks, worldMapped, cache, loadPhotographic };
}
