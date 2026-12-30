import assert from 'node:assert/strict';
import {stallStep,wavePose} from './flight.js';
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-9);
for(const hz of [30,60,144]){
 let v=0;
 for(let i=0;i<hz;i++)v=stallStep(v,.5,.3,50,1/hz);
 close(v,1-Math.exp(-1/.24));
 for(let i=0;i<3*hz;i++)v=stallStep(v,.1,.3,50,1/hz);
 assert.ok(v<.01);
}
for(const yaw of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
 const p=wavePose((x,z)=>.1*x,10,0,0,yaw,2,5);
 close(p.heave,1);close(Math.tan(p.roll),.1*Math.cos(yaw));close(Math.tan(p.pitch),.1*Math.sin(yaw));
}
console.log('Flight and wave tests passed');
import {impactDamage,landingLoads} from './damage.js';
for(const key of ['body','nose','gear','engineL','wingR','tail']){
 assert.equal(impactDamage(key,4500,1000),0);
 assert.equal(impactDamage(key,500000,1000),1);
}
assert.equal(landingLoads(3,1,0,false).gear,0);
assert.equal(landingLoads(6,1,0,false).body,0);
assert.ok(landingLoads(6,1,0,false).gear>0);
assert.equal(landingLoads(14,1,0,false).body,1);
assert.ok(landingLoads(2,1,0,true).body<1);
console.log('Impact and landing tests passed');
import * as T from './lib/three.module.min.js';
import {createWake,floatStep,onFloats,waterHeight} from './water.js';
const scene=new T.Scene(),root=new T.Group(),v=new T.Vector3(0,0,18);
const wake=createWake(scene,-1.78);
for(let i=0;i<180;i++){
 root.position.addScaledVector(v,1/60);wake.update(1/60,true,root,v);
}
assert.ok(wake.mesh.visible);
const attr=wake.mesh.geometry.attributes.position;
close(Math.round((attr.getX(0)+attr.getX(1))*50)/100,-1.95);
assert.ok(attr.getX(8*15+5)<attr.getX(5));
assert.ok(attr.getX(8*15+7)>attr.getX(7));
for(let i=0;i<310;i++)wake.update(1/60,false,root,v);
assert.equal(wake.mesh.visible,false);
const ac={spec:{sea:true}},state={ground:true,surfWater:true};
assert.equal(onFloats(state,ac),true);
for(const change of [{ground:false},{surfWater:false},{crashed:true}])
 assert.equal(onFloats({...state,...change},ac),false);
const motion={y:0,v:-1.7,roll:0,pitch:0};
for(let i=0;i<3600;i++){
 const pose=wavePose(waterHeight,i/8,0,i/120,1,1.95,3.6);
 floatStep(motion,pose,15,1/120);
 assert.ok(Math.abs(motion.y)<.35);
}
console.log('Wake, float motion and contact checks passed');

import {contactLoads} from './damage.js';
const pair=contactLoads('nose','wingR',5200,175000,15);
const swapped=contactLoads('wingR','nose',175000,5200,15);
close(pair.first,swapped.second);
close(pair.second,swapped.first);
close(pair.impulse,swapped.impulse);
assert.ok(pair.second>0);
assert.equal(contactLoads('gear','wingL',5200,175000,2).second,0);
console.log('Reciprocal damage and bump checks passed');
