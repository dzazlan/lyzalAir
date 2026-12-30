import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from './lib/three.module.min.js';
import {buildTerminal} from './terminal.js';
import {UPPER_FLOOR,gateCenter,dockTarget,freeGates,taxiExit} from './airport-gates.js';
import {buildBoeing,BOEING} from './international-jets.js';
import {initTraffic,AI_INTERNATIONAL_TYPES,aiTrafficAllowed} from './traffic.js';
import {analysePhoto} from './photo-livery.js';
const layout=JSON.parse(fs.readFileSync('velana_layout.json','utf8'));
const scene=new T.Scene(),walk=[],blocks=[],airport=new T.Group(),legacy=new T.Group();legacy.name='Terminal_1';airport.add(legacy);
for(const name of ['Jet_Bridge','Jet_Bridge_Dark','Steel','Terminal_Glass']){const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({name}));legacy.add(m);walk.push(m);blocks.push(m);}
const terminal=buildTerminal({scene,airportWalk:walk,blockMeshes:blocks,airport,layout});
assert.equal(terminal.stats().levels,2);assert.equal(terminal.bridges.length,6);assert.equal(legacy.children.length,0);
scene.updateMatrixWorld(true);
const r=new T.Raycaster(),down=new T.Vector3(0,-1,0);
function floorAt(x,z,y){r.set(new T.Vector3(x,y,z),down);r.far=12;return r.intersectObjects(walk,false)[0]?.point.y}
assert.ok(Math.abs(floorAt(-420,1310,5.7)-UPPER_FLOOR)<.01);
assert.ok(Math.abs(floorAt(-441,1310,.8)-.18)<.01);
for(let i=0;i<29;i++){const x=-450-(29-i-.5)*.43;assert.ok(Math.abs(floorAt(x,1380,6)-(.18+(i+1)*(UPPER_FLOOR-.18)/29))<.02);}
const fake={id:'A320',spec:{jet:true,span:35.8,stairs:'Door_1L'},root:new T.Group(),gearH:4.02,noseZ:16.25,doorInfo:{Door_1L:{c:new T.Vector3(1.7,.3,11.82),sill:-.615,entry:true}}};scene.add(fake.root);
const stand=layout.stands[0],c=gateCenter(stand,fake.noseZ);fake.root.position.set(c.x,fake.gearH+.05,c.z);fake.root.rotation.y=-Math.PI/2;
assert.ok(dockTarget(T,fake,stand));terminal.updateBridges([fake],2);assert.equal(terminal.bridgeFor(fake)?.id,'T1-1');
const b=terminal.bridges[0];assert.ok(!walk.includes(b.barrier));assert.ok(walk.includes(b.segments[0].floor));assert.ok(walk.includes(b.segments[1].floor));
fake.root.position.x+=5;terminal.updateBridges([fake],.1);assert.ok(walk.includes(b.barrier));assert.ok(!walk.includes(b.segments[0].floor));
assert.deepEqual(freeGates(layout,{jet:true,span:60.3},new Set(['T1-2']),new Set(['T1-1','T1-3'])).map(s=>s.id),['T1-4','T1-5','T1-6']);
assert.equal(freeGates(layout,{jet:false,span:27},new Set(),new Set()).length,0);
assert.ok(taxiExit(layout,{hdg:180},0,0));assert.ok(taxiExit(layout,{hdg:0},0,-800));
const templates={};
for(const [id,spec] of Object.entries(BOEING)){
 const g=buildBoeing(id),root=g.scene;root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(root);
 assert.ok(bounds.max.x-bounds.min.x>spec.span-1);assert.ok(bounds.max.z-bounds.min.z>spec.length-1);
 assert.ok(root.getObjectByName('Door_1L_Pivot'));assert.ok(g.seats.length>30);
 const dBox=new T.Box3().setFromObject(root.getObjectByName('Door_1L_Pivot'));const d={c:dBox.getCenter(new T.Vector3()),sill:dBox.min.y,entry:true};
 const mixer=new T.AnimationMixer(root);let actions={};for(const clip of g.animations)actions[clip.name]=mixer.clipAction(clip);
 const P={id,spec,root,gearH:spec.gearH,noseZ:bounds.max.z,doorInfo:{Door_1L:d},actions};
 root.position.set(0,0,0);root.rotation.y=0;root.updateMatrixWorld(true);
 assert.ok(g.animations.some(c=>c.name==='GearRetract'));assert.ok(g.animations.some(c=>c.name==='FanSpin'));
 const c=gateCenter(stand,P.noseZ);root.position.set(c.x,P.gearH+.05,c.z);root.rotation.y=-Math.PI/2;assert.ok(dockTarget(T,P,stand),id+' can dock');root.visible=false;templates[id]=P;
}
// Synthetic side-on silhouette: alpha mask, body and tail orientation.
const w=120,h=48,rgba=new Uint8ClampedArray(w*h*4);
for(let y=25;y<37;y++)for(let x=8;x<110;x++)rgba[(y*w+x)*4+3]=255;
for(let y=7;y<25;y++)for(let x=92;x<110;x++)rgba[(y*w+x)*4+3]=255;
const ph=analysePhoto(rgba,w,h);assert.equal(ph.nose,'left');assert.equal(ph.minX,8);assert.equal(ph.maxX,109);assert.equal(ph.bodyTop,25);assert.ok(ph.confident);
assert.equal(analysePhoto(new Uint8ClampedArray(4*w*h),w,h),null);
// Simulate the actual scheduler, arrival, runway exit, stand snapping and
// claim handshake on a flat airport. No WebGL or external calls.
const grad={addColorStop(){}};
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>grad,fillRect(){},fillStyle:''})})};
const camera={position:new T.Vector3(-440,1.7,1400)},L={name:'Velana ILS18',hdg:180,thrX:0,thrY:1598,aimX:0,aimY:1350,aimY3:.05},ap={name:'Velana',len:3396};
const tr=initTraffic({THREE:T,scene,planes:{},templates,FLEET:{'A320':{stand:'T1-3'},'A330-200':{stand:'T1-1'}},MIN_RWY:{},LAYOUT:layout,ILS:()=>[L],AIRPORTS:()=>[ap],places:()=>[],groundAt:()=>({y:.05,water:false}),WATER_Y:-1.78,camera,st:{pos:camera.position},flyingPlane:()=>false,repairAircraft(){},damagePart(){}});
tr.setCounts(2,0);tr.update(.05);assert.equal(tr.parkedVisitors().length,1);assert.equal(tr.parkedVisitors()[0].c.id,'B787-9');
assert.deepEqual(AI_INTERNATIONAL_TYPES,['A320','A330-200','B787-9']);assert.equal(aiTrafficAllowed('B737-800'),false);assert.ok(BOEING['B737-800'],'737 remains available to players');
const a=tr.parkedVisitors()[0];assert.ok(tr.hold(a));assert.ok(tr.finishClaim(a));assert.equal(tr.parkedVisitors().length,0);
let incoming;
for(let i=0;i<5500;i++){tr.update(.1);assert.ok(tr.planes.every(a=>a.c.id!=='B737-800'));incoming=tr.parkedVisitors().find(a=>a.c.id==='B787-9');if(incoming)break;}
assert.ok(incoming,'Boeing widebody arrives and taxis to an available stand');
const ss=layout.stands.find(s=>s.id===incoming.stand),cp=gateCenter(ss,incoming.c.noseZ);
assert.ok(Math.hypot(incoming.c.root.position.x-cp.x,incoming.c.root.position.z-cp.z)<.01);
assert.equal(incoming.hdg,270);assert.ok(tr.hold(incoming));assert.ok(tr.finishClaim(incoming));
// Timed turnaround: a parked visitor pushes back, vacates the stand, and taxis
// toward its outbound runway without teleporting while a player is at the gate.
const tr2=initTraffic({THREE:T,scene,planes:{},templates,FLEET:{'A320':{stand:'T1-3'},'A330-200':{stand:'T1-1'}},MIN_RWY:{},LAYOUT:layout,ILS:()=>[L],AIRPORTS:()=>[ap],places:()=>[],groundAt:()=>({y:.05,water:false}),WATER_Y:-1.78,camera,st:{pos:camera.position},flyingPlane:()=>false,repairAircraft(){},damagePart(){}});
tr2.setCounts(1,0);tr2.update(.05);const dep=tr2.parkedVisitors()[0];assert.ok(dep);
camera.position.set(-440,1.7,1000);
for(let i=0;i<1800&&dep.mode==='parked';i++){tr2.update(.1);assert.ok(tr2.planes.every(a=>a.c.id!=='B737-800'));}
assert.equal(dep.mode,'pushback');
for(let i=0;i<400&&dep.mode==='pushback';i++)tr2.update(.1);
assert.equal(dep.mode,'taxiOut');assert.equal(dep.stand,null);
console.log('v6: terminal floor and stair raycasts, six bridges and boarding collision, original Boeing geometry and door heights, photo analysis, AI arrival/taxi/claim passed.');
