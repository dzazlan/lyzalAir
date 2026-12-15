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
