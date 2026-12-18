import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from './lib/three.module.min.js';
import {flightNear,groundIndex,airportMask,canopyTile,paintAirportGround} from './scenery-v51.js';
import {RenderBudget,pixelRatio,PROFILES} from './graphics.js';
import {initVegetation} from './vegetation.js';

const meshes=[],root=new T.Group();
const plane=(x,z,y=0,w=800)=>{const m=new T.Mesh(new T.PlaneGeometry(w,w),new T.MeshBasicMaterial());m.rotation.x=-Math.PI/2;m.position.set(x,y,z);root.add(m);meshes.push(m);return m;};
for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++)plane(x*900,z*900);
const top=plane(0,0,.06,80);
const index=groundIndex(T,meshes,1024);root.updateMatrixWorld(true);
const ray=new T.Raycaster(), down=new T.Vector3(0,-1,0);
for(let x=-3900;x<4000;x+=223)for(let z=-3900;z<4000;z+=317){
 ray.set(new T.Vector3(x,500,z),down);const brute=ray.intersectObjects(meshes,false),local=ray.intersectObjects(index.at(x,z),false);
 assert.equal(local.length,brute.length);assert.equal(local[0]?.object,brute[0]?.object);
 assert.ok(index.at(x,z).length<5,'spatial filter');
}
assert.ok(index.at(0,0).includes(top));const extra=plane(12000,12000);assert.ok(index.at(12000,12000).includes(extra),'incremental indexing');
assert.equal(flightNear('wing',40,1000),.3);assert.equal(flightNear('chase',80,400),9.6);assert.equal(flightNear('chase',15,0),1.7999999999999998);
assert.ok(flightNear('chase',50,400)>5);
const b=new RenderBudget();assert.ok(b.observeStall(1900,true));assert.equal(b.scale,.75);assert.equal(b.observeStall(10000,true),true);assert.equal(b.scale,.55);assert.equal(b.observeStall(900,false),false);
assert.ok(pixelRatio(PROFILES.ultra,1180,820,2,1,true)**2*1180*820<=1250001);

// Canvas contract for the texture painters and vegetation atlas. The renderer's
// shader hooks are invoked separately below using the actual Three shader library.
const noop=()=>{};const gradient={addColorStop:noop};
let fillCount=0;
globalThis.document={createElement(){const canvas={width:0,height:0};
 const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
   getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),fill:()=>fillCount++},{get:(o,k)=>o[k]??noop});
 canvas.getContext=()=>ctx;return canvas;}};
const F=JSON.parse(fs.readFileSync('funadhoo.json','utf8'));const mask=airportMask(T,F);
assert.ok(mask.tex.image.width<=512);assert.equal(mask.tex.flipY,false);assert.ok(fillCount>=F.veg.length);
const canopy=canopyTile(T);assert.equal(canopy.image.width,256);assert.equal(canopy.wrapS,T.RepeatWrapping);
const mat=new T.MeshStandardMaterial(), grass=new T.Texture(), sand=new T.Texture();
paintAirportGround(T,mat,mask,grass,sand,canopy);
const sh={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
mat.onBeforeCompile(sh);assert.equal(sh.uniforms.uLandMask.value,mask.tex);assert.equal(sh.uniforms.uLandGrass.value,grass);
assert.match(sh.fragmentShader,/mix\(grass,crowns/);assert.match(sh.vertexShader,/vLandWorld=/);
const scene=new T.Scene();const veg=initVegetation({THREE:T,scene,uTime:{value:0}});
const ring=[[-100,-100],[100,-100],[100,100],[-100,100],[-100,-100]];
veg.addChunk('test',[{shape:ring,veg:[ring],height:()=>0.1,kind:'airport',airport:true}],0,0,150);
let ticks=0;while(!veg.chunks.get('test').data&&ticks<300){veg.update(new T.Vector3(0,5,0),++ticks*.1);}
assert.ok(veg.chunks.get('test').n>0);assert.ok(ticks>1,'planting spread across updates');
veg.update(new T.Vector3(0,5,0),ticks*.1+1);assert.ok(veg.stats().instances>0);
veg.update(new T.Vector3(0,450,0),ticks*.1+2);assert.ok(veg.stats().instances>0);
veg.update(new T.Vector3(20000,5,20000),ticks*.1+3);assert.equal(veg.chunks.get('test').data,null);
const html=fs.readFileSync('index.html','utf8');
assert.match(html,/ground.push\(flat\(F.island,0,surface\)\)/);
assert.doesNotMatch(html,/flat\(r, 0\.03/);
assert.match(html,/GROUND_INDEX.at\(x,z\)/);
assert.match(html,/scenery-v51\.js/);
console.log('v5.1: spatial index equals full raycasts, camera depth, single terrain, canopy/mask hooks, incremental vegetation lifecycle, stall response and pixel cap passed.');
