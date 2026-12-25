import assert from 'node:assert/strict';
import * as T from '../classic/lib/three.module.min.js';
import {createFire,stepFire,igniteCrash,impactCategory,extinguish,enginePower,fireLiftLoss} from '../classic/flight-upgrade.js';
import {landingLoads,touchdownResult,impactDamage,breakAway,restoreRigidParts} from '../classic/damage.js';
import {profile,stepFlight} from '../classic/handling.js';
import {createRigidDebris,stepRigidDebris} from '../classic/wreck.js';
const test=(label,fn)=>{fn();console.log('PASS '+label);};
test('healthy engines and floatplane water contact unchanged',()=>{
 const f=createFire();for(let i=0;i<600;i++)stepFire(f,1/60,{wet:true,power:1});
 assert.equal(enginePower(f,{}),1);assert.equal(f.engineL.secured,false);assert.equal(f.engineR.secured,false);
 assert.equal(enginePower(f,{engineL:.5}),.75);
});
test('two independent engine stages and extinguishers',()=>{
 const f=createFire(), d={engineL:.65};stepFire(f,.1,{damage:d,power:.6});
 assert.equal(f.engineL.stage,1);assert.equal(f.engineR.stage,0);assert.ok(enginePower(f,d)<.6);
 stepFire(f,5,{damage:d,power:.6});assert.equal(f.engineL.stage,2);
 assert.equal(enginePower(f,d),.5);
 assert.equal(extinguish(f,false),'Switch engines OFF first');
 assert.equal(extinguish(f,true),'Fire extinguished');assert.equal(f.engineL.uses,1);assert.equal(f.engineR.uses,2);
 assert.equal(enginePower(f,d),.5);
});
test('fire spreads only while attached; wing damage follows timed stages',()=>{
 const f=createFire(),d={engineR:.7},hits=[];
 const cfg={damage:d,power:1,damagePart:(k,a)=>hits.push([k,a])};
 stepFire(f,5,cfg);assert.equal(f.engineR.stage,2);
 stepFire(f,25,cfg);assert.equal(f.engineR.stage,3);
 stepFire(f,15,cfg);assert.ok(fireLiftLoss(f)>0);
 stepFire(f,15,cfg);assert.deepEqual(hits,[['engineR',1],['wingR',1]]);
 const detached=createFire(),dc={damage:{engineL:1},power:0,damagePart:()=>{throw Error('detached engine spread');}};
 stepFire(detached,.1,dc);assert.equal(detached.engineL.stage,2);
 stepFire(detached,25,dc);assert.equal(detached.engineL.stage,4);
});
test('land wreck retains fire after detachment bounded to 55 seconds; water suppresses it',()=>{
 const f=createFire();igniteCrash(f);
 stepFire(f,20,{damage:{engineL:1,engineR:1}});
 assert.equal(f.engineL.stage,2);assert.equal(f.engineR.stage,2);
 stepFire(f,35,{damage:{engineL:1,engineR:1}});assert.equal(f.engineL.stage,4);
 const g=createFire();igniteCrash(g);stepFire(g,.1,{wet:true});assert.equal(g.engineL.stage,0);
});
test('landing thresholds and directional impact limits',()=>{
 for(const [sink,result] of [[0,'smooth'],[1.5,'firm'],[3,'hard'],[6,'gear damage'],[10,'gear failure'],[20,'breakup']])assert.equal(touchdownResult(sink),result);
 assert.equal(landingLoads(2,1,0,false,60).gear,0);
 assert.equal(landingLoads(10,1,0,false,60).gear,1);
 assert.equal(landingLoads(20,1,0,false,60).body,1);
 assert.equal(impactCategory(2,65,1,.02,false),'disabled'); // not simply speed
 assert.equal(impactCategory(21,30,1,0,false),'breakup');
 assert.equal(impactCategory(3,50,1,0,true),'ditch');
 assert.equal(impactCategory(3,62,1,0,true),'water-breakup');
 assert.equal(impactDamage('wingL',.5*10000*20**2,10000),1);
});
test('rigid debris shares geometry/material, inherits velocity, and repairs visibility',()=>{
 const scene=new T.Scene(),root=new T.Group();scene.add(root);
 const m=new T.Mesh(new T.BoxGeometry(4,1,2),new T.MeshBasicMaterial());m.name='Wing_L';m.position.x=3;root.add(m);
 const plane={root,meshes:[m],spec:{m:10000}};
 const g=breakAway(plane,'wingL',scene);assert.ok(g);assert.equal(m.visible,false);assert.equal(g.children[0].geometry,m.geometry);assert.equal(g.children[0].material,m.material);
 const p=createRigidDebris(g,'wingL',plane,new T.Vector3(0,0,40),new T.Vector3());
 assert.ok(p.v.z>=40);assert.ok(p.points.length<=6);
 for(let i=0;i<600;i++)stepRigidDebris(p,1/45,()=>({y:0,water:false,surface:'runway'}));
 assert.ok(Number.isFinite(p.mesh.position.y));assert.ok(p.mesh.position.y>=0);
 restoreRigidParts(plane);assert.equal(m.visible,true);scene.remove(g);
});
test('existing regional flight integrator still accelerates and takes off',()=>{
 const s=profile({span:27,vr:116,vs0:81,roll:45},'ATR72-600');
 const p={speed:0,alt:0,heading:0,track:0,pitch:0,bank:0,climb:0,rollV:0,pitchV:0,throttle:0,grounded:true};
 let t=0,dist=0;
 while(p.grounded&&t<60){const v=stepFlight(p,{roll:0,pitch:1,yaw:0,throttle:1,gear:true,flaps:0,brake:0},s,1/60);dist+=v.flat/60;t+=1/60;}
 assert.equal(p.grounded,false);assert.ok(p.speed>50&&p.speed<70);console.log('  takeoff',Math.round(t)+' s',Math.round(p.speed*3.6)+' km/h',Math.round(dist)+' m');
});
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createWreck,stepWreck} from '../classic/wreck.js';
import {UPGRADE,applyAirframeLOD} from '../classic/flight-upgrade.js';
test('actual game crash integration: rigid assemblies separate, gear delay, no reset, repair',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const extract=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to));
 const src=extract('function damageState(P)','function strikePropellers(')+extract('function repairAircraft(P)','function updateDebris(')+extract('function updateImpactMotion(dt)','function clearImpact()')+extract('function crash(msg)','const WIND');
 const root=new T.Group(),scene=new T.Scene();scene.add(root);
 const mesh=(name,x,z,section)=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial());m.name=name;m.position.set(x,0,z);if(section)m.userData.section=section;root.add(m);return m;};
 const meshes=[mesh('Fuselage',0,0,'body'),mesh('Nose',0,5,'nose'),mesh('Fin_Tail',0,-5,'tail'),mesh('Wing_L',4,0),mesh('Wing_R',-4,0),mesh('Engine_L',3,1),mesh('Engine_R',-3,1),mesh('Gear_Nose',0,3)];
 const P={root,meshes,spec:{m:20000,span:20},noseZ:6,gearH:2,bellyProfile:{height:.7},fire:createFire()};
 const st={pos:new T.Vector3(0,2,0),q:new T.Quaternion(),w:new T.Vector3(),vel:new T.Vector3(0,-21,52),gear:true,surfWater:false};
 const ctx={ac:P,st,THREE:T,scene,impactMotion:null,impactCategory,igniteCrash,createFire,createWreck,stepWreck,impactDamage,createRigidDebris,breakAway,restoreRigidParts,applyAirframeLOD,UPGRADE,TOUCH:true,STEP:1/60,debris:[],debrisId:0,contactTimes:new Map(),parkedMotion:new Map(),flying:()=>true,fwd:new T.Vector3(),up:new T.Vector3(),left:new T.Vector3(),performance:{now:()=>0},LANDING:{hide(){}},MISSIONS:null,view:{},D2R:Math.PI/180,trails:{impact(){}},startImpact(){},playImpactSound(){},toast(){},groundAt:()=>({y:0,water:false}),crashInfo:null,crashT:0};
 runInNewContext(src,ctx);ctx.crash('test impact');
 assert.equal(st.crashed,true);assert.equal(ctx.debris.length,6);assert.equal(P.fire.engineL.stage,2);assert.equal(P.damage.body,1);assert.equal(meshes[0].visible,true);assert.equal(meshes[7].visible,true);
 assert.ok(ctx.debris.every(p=>p.mesh.children.every(m=>meshes.some(original=>original.geometry===m.geometry))));
 ctx.impactMotion.age=UPGRADE.gearDelay;ctx.updateImpactMotion(1/45);
 assert.equal(P.damage.gear,1);assert.equal(meshes[7].visible,false);assert.equal(ctx.debris.length,7);
 ctx.repairAircraft(P);assert.equal(ctx.debris.length,0);assert.ok(meshes.every(m=>m.visible));assert.ok(!P.wrecked);
});
