import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as T from '../classic/lib/three.module.min.js';
import {contactLoads,impactDamage,breakAway,restoreRigidParts} from '../classic/aircraft-preview-damage.js';
import {createFire,igniteCrash,stepFire,impactCategory,UPGRADE,applyAirframeLOD} from '../classic/aircraft-preview-flight-upgrade.js';
import {createWreck,stepWreck,createRigidDebris} from '../classic/wreck.js';
const test=(label,fn)=>{fn();console.log('PASS '+label);};
const mass={A330:175000,ATR:21000,Twin:5200};
test('slow bump causes no full breakup',()=>{
 const x=contactLoads('nose','body',mass.ATR,mass.Twin,2,27,20);
 assert.equal(x.firstPlan.breakup,false);assert.equal(x.secondPlan.breakup,false);
 assert.ok(x.first<.05&&x.second<.05);
});
test('wide-body against floatplane: lighter plane receives substantially greater damage',()=>{
 const x=contactLoads('nose','body',mass.A330,mass.Twin,24,60.3,19.81);
 assert.ok(x.first<.1);assert.ok(x.second>.9);
 assert.equal(x.firstPlan.breakup,false);assert.equal(x.secondPlan.breakup,true);
 assert.ok(x.impulse/mass.Twin>20*x.impulse/mass.A330);
 console.log('  wide-body damage',Math.round(x.first*100)+'%, floatplane',Math.round(x.second*100)+'%');
});
test('same-size contact and normal-only collision have symmetric energy and impulse',()=>{
 const x=contactLoads('nose','nose',mass.ATR,mass.ATR,30,27,27);
 assert.equal(x.first,x.second);assert.equal(x.firstPlan.breakup,true);
 assert.equal(x.secondPlan.breakup,true);assert.equal(x.energy,.5*(mass.ATR/2)*30**2);
 const x0=contactLoads('wingL','wingR',mass.ATR,mass.ATR,0);
 assert.equal(x0.impulse,0);assert.equal(x0.first,0);
});
test('wing strike is local rather than automatically destroying a whole airframe',()=>{
 const x=contactLoads('wingL','wingR',mass.ATR,mass.ATR,22,27,27);
 assert.equal(x.first,1);assert.equal(x.firstPlan.breakup,false);
 assert.equal(x.second,1);assert.equal(x.secondPlan.breakup,false);
});
const html=readFileSync(new URL('../aircraft-preview.html',import.meta.url),'utf8');
const extract=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to));
const src=extract('function damageState(P)','function strikePropellers(')+extract('function repairAircraft(P)','function updateDebris(')+extract('function beginCollisionWreck(P','// A cached local box')+extract('function receiveContact','function checkAircraftCollision');
function makePlane(scene,m,span,traffic=false){
 const root=new T.Group();scene.add(root);const meshes=[];
 const add=(name,x,z,section)=>{const o=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());o.name=name;o.position.set(x,0,z);if(section)o.userData.section=section;root.add(o);meshes.push(o);};
 add('Fuselage',0,0,'body');add('Nose',0,5,'nose');add('Fin_Tail',0,-5,'tail');
 add('Wing_L',4,0);add('Wing_R',-4,0);add('Engine_L',3,1);add('Engine_R',-3,1);add('Gear_Nose',0,3);
 root.position.set(0,2,5);
 return {root,meshes,spec:{m,span,label:'fixture'},noseZ:6,gearH:2,bellyProfile:{height:.7},interior:[],fire:createFire(),traffic,velocity:new T.Vector3(),react(v){this.velocity.copy(v);this.impacted=this.wrecked;}};
}
function fixture(m1,s1,m2,s2,traffic=false,speed=24){
 const scene=new T.Scene(),ac=makePlane(scene,m1,s1),P=makePlane(scene,m2,s2,traffic);
 ac.root.position.z=-2;
 const st={pos:ac.root.position.clone(),q:new T.Quaternion(),w:new T.Vector3(),vel:new T.Vector3(0,0,speed),ground:true,gear:true,t:1};
 const ctx={ac,st,THREE:T,scene,impactMotion:null,contactLoads,igniteCrash,createFire,stepFire,createWreck,stepWreck,impactDamage,createRigidDebris,breakAway,restoreRigidParts,applyAirframeLOD,UPGRADE,TOUCH:true,STEP:1/60,debris:[],debrisId:0,collisionFires:new Set(),contactTimes:new WeakMap(),parkedMotion:new Map(),flying:()=>true,crash(){st.crashed=true;ctx.disassembleAircraft(ac,st.vel);},toast(){},groundAt:()=>({y:0,water:false,surface:'runway'})};
 runInNewContext(src,ctx);
 return {ctx,ac,P,st,hit:(first,second,point=new T.Vector3(0,2,2))=>ctx.receiveContact({P,v:P.velocity.clone(),n:new T.Vector3(0,0,-1),first,second,point},st.pos.clone())};
}
for(const traffic of [false,true])test('actual collision handler disassembles '+(traffic?'AI':'parked')+' aircraft, delays gear, keeps shared meshes and restores',()=>{
 const {ctx,ac,P,st,hit}=fixture(mass.A330,60.3,mass.Twin,19.81,traffic);
 hit('nose','body');
 assert.equal(P.wrecked,true);assert.equal(P.damage.body,1);assert.equal(P.breakupDone,true);
 assert.ok(P.collisionWreck);assert.ok(P.collisionWreck.vel.z>20);
 assert.ok(!st.crashed);assert.ok(ac.damage.nose<.1);
 assert.equal(ctx.debris.filter(d=>d.P===P).length,6);
 assert.equal(P.meshes[0].visible,true);assert.equal(P.meshes[7].visible,true);
 // Opposite impulse preserves the initial total longitudinal momentum.
 const final=mass.A330*st.vel.z+mass.Twin*P.collisionWreck.vel.z;
 assert.ok(Math.abs(final-mass.A330*24)<1e-4);
 assert.ok(ctx.collisionFires.has(P));
 if(traffic)assert.ok(P.impacted);
 const w=P.collisionWreck; w.age=UPGRADE.gearDelay;ctx.stepCollisionWreck(P,1/30);
 assert.equal(P.damage.gear,1);assert.equal(P.meshes[7].visible,false);
 assert.equal(ctx.debris.filter(d=>d.P===P).length,7);
 for(const d of ctx.debris)for(const m of d.mesh.children)assert.ok(P.meshes.some(o=>o.geometry===m.geometry&&o.material===m.material));
 ctx.repairAircraft(P);assert.equal(P.collisionWreck,null);assert.equal(ctx.debris.length,0);assert.ok(P.meshes.every(m=>m.visible));assert.ok(!ctx.collisionFires.has(P));
});
test('local wing strikes damage both planes independently and keep the fuselage',()=>{
 const {ctx,P,ac,hit}=fixture(mass.ATR,27,mass.ATR,27,false,22);
 hit('wingL','wingR');
 assert.equal(P.damage.wingR,1);assert.equal(P.damage.engineR,1);
 assert.equal(P.damage.body,0);assert.equal(P.meshes[0].visible,true);
 assert.equal(P.meshes[3].visible,true);assert.equal(P.meshes[4].visible,false);
 assert.equal(ac.damage.wingL,1);
 // Equal severe strikes do not exceed the global touch-device assembly limit.
 assert.ok(ctx.debris.length<=16);
});
test('equal high-speed head-on collision breaks up both using at most 16 assemblies',()=>{
 const {ctx,P,ac,st,hit}=fixture(mass.ATR,27,mass.ATR,27,false,60);
 hit('nose','nose');assert.equal(P.breakupDone,true);assert.equal(ac.breakupDone,true);assert.equal(st.crashed,true);
 assert.equal(ctx.debris.length,12);
 assert.ok(ctx.debris.length<=16);
});
test('off-centre strike rotates the target without adding any rigid solver at rest before contact',()=>{
 const {P,hit}=fixture(mass.A330,60.3,mass.Twin,19.81,false,24);
 assert.equal(P.collisionWreck,undefined);
 hit('nose','body',new T.Vector3(4,2,2));
 assert.ok(P.collisionWreck.omega.length()>.01);
});
