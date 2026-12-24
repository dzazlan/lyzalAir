import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as Real from './lib/three.module.min.js';
import {createTextureFactory} from './TextureFactory.js';
import {applySurfaces} from './visuals.js';
import {initContactShadows,contactOpacity} from './cinematic.js';
import {PROFILES,targetFPS,pixelRatio} from './graphics.js';
const names=['grass','asphalt','concrete','sand'];
let total=0;
for(const name of names){
 const a=fs.readFileSync(new URL('textures/'+name+'-v5.webp',import.meta.url));
 assert.equal(a.toString('ascii',0,4),'RIFF');assert.equal(a.toString('ascii',8,12),'WEBP');total+=a.length;
}
assert.ok(total<450000,'all four surface textures stay below 450 KB');
let fail=null;
class MockLoader{
 async loadAsync(url){if(fail&&url.includes(fail))throw Error('simulated missing texture');const t=new Real.Texture();t.image={width:512,height:512};return t;}
}
const T={...Real,TextureLoader:MockLoader};
globalThis.document={createElement(){
 const c={width:0,height:0};c.getContext=()=>({drawImage(){},putImageData(){},stroke(){},beginPath(){},moveTo(){},lineTo(){},
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
 getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(125)};}});
 return c;
}};
const renderer={capabilities:{getMaxAnisotropy(){return 8;}}};
let f=createTextureFactory(T,renderer);
assert.deepEqual(await f.loadPhotographic(),names);
const authored=f.T.grass();assert.equal(authored.authored,true);assert.equal(authored.map.colorSpace,T.SRGBColorSpace);assert.equal(authored.bump.image.width,256);assert.equal(f.T.grass(),authored);
fail='grass';f=createTextureFactory(T,renderer);
assert.equal((await f.loadPhotographic()).length,3);assert.equal(f.T.grass().authored,undefined);fail=null;
const scene=new T.Scene(),airport=new T.Group();scene.add(airport);
for(const name of ['Grass','Asphalt_Runway','Concrete_Apron','Sand','LZ_Runway_Marked','Terminal_V5_paving']){
 const mesh=new T.Mesh(new T.PlaneGeometry(8,8),new T.MeshStandardMaterial({name,color:'#6baf38',map:name==='LZ_Runway_Marked'?new T.Texture():null}));airport.add(mesh);
}
const modelRoot=new T.Group(),livery=new T.MeshStandardMaterial({name:'Livery_White'});
livery.onBeforeCompile=sh=>{sh.uniforms.originalLivery={value:42};};livery.customProgramCacheKey=()=> 'original-livery';
const modelMesh=new T.Mesh(new T.SphereGeometry(1,12,8),livery);modelRoot.add(modelMesh);
const out=await applySurfaces({THREE:T,scene,renderer,airport,planes:[{root:modelRoot,interior:[]}],groundAt:()=>({y:0,water:false}),B2T:(x,y)=>new T.Vector3(x,0,-y),LAYOUT:{runways:[{thr36:[0,0],thr18:[0,1000]}]},FND:[]});
assert.deepEqual(out.authored,names);
for(const m of airport.children){
 const shader={uniforms:{},vertexShader:Real.ShaderLib.standard.vertexShader,fragmentShader:Real.ShaderLib.standard.fragmentShader};
 m.material.onBeforeCompile(shader);
 if(m.material.name==='LZ_Runway_Marked')assert.ok(shader.uniforms.uRunwayDetail.value);
 else{
  assert.ok(m.material.map&&m.material.bumpMap&&m.material.roughnessMap===null);
  assert.ok(shader.uniforms.uWScale.value>0);assert.match(shader.fragmentShader,/vWP_/);
 }
}
assert.equal(airport.children[0].material.color.getHexString(),'b7e6a4');
const airShader={uniforms:{},vertexShader:Real.ShaderLib.standard.vertexShader,fragmentShader:Real.ShaderLib.standard.fragmentShader};
livery.onBeforeCompile(airShader);assert.equal(airShader.uniforms.originalLivery.value,42);assert.match(airShader.fragmentShader,/airGrain_/);assert.equal(livery.customProgramCacheKey(),'original-livery:v5-air-paint');
const cscene=new T.Scene(),cam=new T.PerspectiveCamera(),air={root:new T.Group(),spec:{span:19.8},noseZ:10,gearH:2};
cam.position.set(0,2,-8);air.root.position.set(0,2,0);let water=false;
const contact=initContactShadows({scene:cscene,groundAt:()=>({y:0,water})});
contact.update(.2,[air],cam);assert.equal(contact.stats().visible,1);assert.ok(contactOpacity(0,10)>contactOpacity(8,10));
water=true;contact.update(.3,[air],cam);assert.equal(contact.stats().visible,0);
water=false;air.root.position.y=100;contact.update(.3,[air],cam);assert.equal(contact.stats().visible,0);
air.root.position.y=2;contact.update(.3,[air],cam);assert.equal(contact.stats().visible,1);contact.setEnabled(false);assert.equal(contact.stats().visible,0);contact.dispose();assert.equal(cscene.children.length,0);
for(const p of Object.values(PROFILES))assert.ok(pixelRatio(p,1180,820,2,1,true)**2*1180*820<=2200001);
assert.equal(targetFPS(PROFILES.ultra,true),30);
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');assert.match(html,/vis = await applySurfaces/);assert.match(html,/flight-v5\.css/);assert.match(html,/R=Math\.max\(20,\(r\.width-knob\.offsetWidth\)/);
console.log('v5: four asset files, shared maps, fallback, actual Three.js material callbacks, marked runways, local occlusion, disposal, iPad budget and responsive control sizing passed.');
