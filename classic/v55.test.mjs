import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from './lib/three.module.min.js';
import {shoreGeometry,surfFactory} from './shore-surf.js';
import {tireStep,surfaceGrip} from './ground-roll.js';
import {PROFILES,pixelRatio} from './graphics.js';
const sq=[[0,0],[100,0],[100,100],[0,100],[0,0]];
for(const r of [sq,[...sq].reverse()]){
 const g=shoreGeometry(T,[r],-1.78);
 assert.equal(g.attributes.position.count,8);assert.equal(g.index.count,24);
 const p=g.attributes.position;
 for(let i=1;i<8;i+=2){assert.ok(p.getX(i)<0||p.getX(i)>100||p.getZ(i)>0||p.getZ(i)<-100);assert.equal(g.attributes.shoreDistance.getX(i),39);}
}
const state={uTime:{value:0},uNight:{value:0}},mesh=surfFactory(T,state,-1.78)([sq]);assert.equal(mesh.material.uniforms.uTime,state.uTime);
assert.ok(surfaceGrip('Grass').grip<surfaceGrip('Asphalt_Runway').grip);
assert.ok(surfaceGrip('Grass').rolling>surfaceGrip('Asphalt_Runway').rolling);
const sideways=tireStep(30,0,0,0,9.81,.62,1/60);assert.ok(sideways.x>29.8&&sideways.slip>29.8);
let x=15,z=35;
for(let i=0;i<60;i++){const next=tireStep(x,z,0,0,9.81,.62,1/60);assert.ok(Math.hypot(next.x,next.z)<=Math.hypot(x,z)+1e-8);({x,z}=next);}
assert.ok(x>8&&x<10);assert.equal(z,35);
const dry=tireStep(10,30,0,0,9.81,.62,1/60),grass=tireStep(10,30,0,0,9.81,.36,1/60);
assert.ok(grass.slip>dry.slip);
const braking=tireStep(10,30,0,-.10,9.81,.62,1/60);assert.ok(braking.slip>dry.slip);
assert.ok(pixelRatio(PROFILES.high,1180,820,2,1,true)>1.3);
const html=fs.readFileSync('index.html','utf8');assert.match(html,/antialias: true/);assert.match(html,/st.vel.y=0; st.skid=lateral.length/);assert.doesNotMatch(html,/st.vel.applyQuaternion\(yq\)/);
assert.ok(html.includes('v'+JSON.parse(fs.readFileSync('release.json')).version));
console.log('v5.5 coast geometry, shared animated surf, tire friction, braking, momentum, high tablet resolution passed.');
