import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fleetRecordList,chooseFleetStand,standFits,fleetSpec,fleetLabel} from './fleet-custom.js';
import {BOEING} from './international-jets.js';
import * as T from './lib/three.module.min.js';
import {skinAttribute,drawSkinSilhouette,liveryLandmarks,silhouetteTriangles} from './livery-geometry.js';
import {createRequire} from 'node:module';
const layout=JSON.parse(fs.readFileSync('velana_layout.json','utf8'));
const models={...BOEING,'ATR72-600':{label:'ATR 72-600',span:27,stand:'T2-1'},'A320':{label:'Airbus A320',span:35.8,jet:true,stand:'T1-3'},'C-130J':{label:'C-130J',span:40.4,stand:'E-1'}};
const occupied=new Set(['T1-1','T1-2','T1-3','T2-1','T2-2','T2-3','T2-4','T2-5','T2-6','T2-8','E-1','E-2','E-3']);
assert.equal(chooseFleetStand(layout,models['B787-9'],occupied).id,'T1-4');
assert.equal(chooseFleetStand(layout,models['ATR72-600'],occupied).id,'T2-7');
assert.equal(chooseFleetStand(layout,models['C-130J'],occupied).id,'E-4');
assert.equal(chooseFleetStand(layout,models['ATR72-600'],occupied,s=>s.id!=='T2-7').id,'T2-9');
assert.equal(chooseFleetStand(layout,models['B787-9'],new Set(layout.stands.map(s=>s.id))),null);
assert.equal(standFits(models['B787-9'],layout.stands.find(s=>s.id==='T2-7')),false);
const records=[{id:'OWN-1',serial:1,model:'ATR72-600',stand:'T2-7'},{id:'OWN-2',serial:2,model:'ATR72-600',stand:'T2-9'},{id:'OWN-3',serial:3,model:'B787-9',stand:'T2-10'},{id:'OWN-4',serial:4,model:'B787-9',stand:'T1-4'},{id:'OWN-5',serial:5,model:'B787-9',stand:'T1-4'}];
const restored=fleetRecordList(JSON.parse(JSON.stringify(records)),models,layout,8,occupied);
assert.deepEqual(restored.map(r=>r.id),['OWN-1','OWN-2','OWN-4']);
const a=fleetSpec(models,restored[0]),b=fleetSpec(models,restored[1]);
assert.equal(a.model,b.model);assert.notEqual(a.stand,b.stand);assert.notEqual(fleetLabel(a),fleetLabel(b));
a.note='independent';assert.notEqual(b.note,a.note);assert.equal(models['ATR72-600'].stand,'T2-1');
assert.equal(fleetSpec(models,restored[2]).minRunway,2450);
assert.deepEqual(fleetRecordList([{id:'OWN-1',serial:1,model:'__proto__',stand:'T1-4'}],models),[]);

// Reproduce the ATR control-surface issue: a face whose coordinates all sit
// just left of zero, but its normal faces the other side.
const root=new T.Group(),rudder=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial());
rudder.name='Rudder';root.add(rudder);
rudder.geometry.setAttribute('position',new T.Float32BufferAttribute([-.0001,2,-4,-.0001,4,-4,-.0001,2,-2],3));
rudder.geometry.setAttribute('normal',new T.Float32BufferAttribute([1,0,0,1,0,0,1,0,0],3));root.updateMatrixWorld(true);
const box={zmin:-5,zmax:5,ymin:-1,ymax:5};
rudder.geometry.setAttribute('liv',skinAttribute(T,rudder,box));
assert.ok([...Array(3)].every((_,i)=>rudder.geometry.attributes.liv.getZ(i)===1));
for(let side=0;side<2;side++){
 let polygons=0;silhouetteTriangles([rudder],side,1024,256,()=>polygons++);assert.equal(polygons,1);
}
const req=createRequire(import.meta.url);let canvas;try{canvas=req('@napi-rs/canvas').createCanvas;}catch{}
if(canvas){
 const masks=[0,1].map(side=>{const c=canvas(1024,256),x=c.getContext('2d');drawSkinSilhouette(x,[rudder],side,1024,256);return x.getImageData(0,0,1024,256).data;});
 for(let side=0;side<2;side++)assert.ok(masks[side].some((v,i)=>i%4===3&&v>128));
}
const html=fs.readFileSync('index.html','utf8'),paint=fs.readFileSync('paint.js','utf8');
assert.match(html,/await restoreOwnedFleet\(\)/);assert.match(html,/pendingFleetStands.add\(stand.id\)/);
assert.match(html,/spawnAircraft:spawnOwnedAircraft/);assert.match(html,/beginFlying\(planes\[chosen\]\)/);
assert.match(paint,/DB.set\('d_'\+created.id/);assert.match(paint,/drawSkinSilhouette/);
console.log('Fleet: real stand compatibility, reservations, independent model identities, restore and two-sided rudder projection passed.');

// Exercise the same game lifecycle functions that the UI invokes, using
// actual Three.js scene groups and simulated asynchronous model loading.
const runtime=html.slice(html.indexOf('const pendingFleetStands=new Set();'),html.indexOf('function standOf(P)'));
const modelDefs={...models};
let stored={};
const boot=new Function('T','FLEET_MODELS','LAYOUT','chooseFleetStand','fleetRecordList','fleetSpec','saved',`
 const FLEET=Object.fromEntries(Object.entries(FLEET_MODELS).filter(([id])=>!id.startsWith('B')));
 let ownedRecords=saved.ownedFleet||[], loadReady=true, chosen='A320', ac=null, seated=null, fail=false;
 const planes={},TRAFFIC={planes:[]},EXTRA_FLEET_LIMIT=4,scene=new T.Scene();
 const walker={pos:new T.Vector3(10000,0,10000)},CONTACT=null,vis=null;
 const store={get:(k,d)=>saved[k]??d,set:(k,v)=>saved[k]=JSON.parse(JSON.stringify(v))};
 const groundAt=()=>({water:false,y:0}),repairAircraft=()=>{},renderStart=()=>{};
 async function loadPlane(id,cb,spec){
  await Promise.resolve();
  if(fail)throw Error('load failed');
  const root=new T.Group();scene.add(root);
  const P={id,modelId:spec.model,spec,root,mixer:new T.AnimationMixer(root)};
  planes[id]=P;return P;
 }
 function parkAtStand(P){const s=LAYOUT.stands.find(s=>s.id===P.spec.stand);P.root.position.set(s.x,3,-s.y);}
 ${runtime}
 return{spawnOwnedAircraft,removeOwnedAircraft,restoreOwnedFleet,planes,TRAFFIC,pendingFleetStands,fleetCatalog,setFail:v=>fail=v};
`);
const sim=boot(T,modelDefs,layout,chooseFleetStand,fleetRecordList,fleetSpec,stored);
sim.TRAFFIC.planes.push({stand:'T1-1'},{stand:'T1-2'});
const inFlight=sim.spawnOwnedAircraft('B787-9');
await assert.rejects(sim.spawnOwnedAircraft('B787-9'),/already being prepared/);
const p1=await inFlight,p2=await sim.spawnOwnedAircraft('B787-9');
assert.notEqual(p1.id,p2.id);assert.notEqual(p1.spec.stand,p2.spec.stand);assert.notEqual(p1.root,p2.root);assert.notEqual(p1.mixer,p2.mixer);
assert.ok(!['T1-1','T1-2','T1-3'].includes(p1.spec.stand));assert.equal(sim.pendingFleetStands.size,0);
assert.equal(sim.fleetCatalog()[p1.id].model,'B787-9');
sim.setFail(true);await assert.rejects(sim.spawnOwnedAircraft('ATR72-600'),/load failed/);
assert.equal(sim.pendingFleetStands.size,0);assert.equal(stored.ownedFleet.length,2);sim.setFail(false);
const p3=await sim.spawnOwnedAircraft('ATR72-600');assert.equal(stored.ownedFleet.length,3);
sim.removeOwnedAircraft(p1);assert.equal(stored.ownedFleet.length,2);assert.ok(!sim.planes[p1.id]);
const sim2=boot(T,modelDefs,layout,chooseFleetStand,fleetRecordList,fleetSpec,stored);
await sim2.restoreOwnedFleet();assert.ok(sim2.planes[p2.id]);assert.ok(sim2.planes[p3.id]);assert.equal(sim2.planes[p2.id].spec.stand,p2.spec.stand);
assert.ok(!sim2.planes[p1.id]);
console.log('Fleet runtime: asynchronous reservation, error rollback, independent aircraft, deletion and reload passed.');
