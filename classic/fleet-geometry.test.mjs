// Headless geometry integration check: use the project's own Draco decoder,
// not a substitute aircraft. Textures are stubbed because Node has no browser image decoder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import * as T from './lib/three.module.min.js';
import {GLTFLoader} from './lib/jsm/loaders/GLTFLoader.js';
import {computeBoundsTree,acceleratedRaycast} from './lib/bvh/index.module.js';
import {AIRFRAME_REFERENCES,addAirframeDetail} from './airframe-detail.js';
import {correctAirframe,AIRFRAME_SHAPES} from './airframe-shape.js';
import {contactProfile} from './belly.js';
import {prepareAirframe,meshComponent} from './damage.js';
import {deformStructure,restoreStructure} from './structural.js';
import {updateSoftFrame,resetSoftFrame} from './soft-airframe.js';
import {damageCabin,repairCabin} from './cabin-damage.js';
import {buildTerminal,terminalVegetationExcluded} from './terminal.js';
import {gateCenter,dockTarget,UPPER_FLOOR} from './airport-gates.js';
import {skinAttribute,liveryLandmarks,silhouetteTriangles,under,FIN_NODE} from './livery-geometry.js';
const layout=JSON.parse(fs.readFileSync('velana_layout.json','utf8')),jets=[],liveryBoxes=JSON.parse(fs.readFileSync('livery/liveries.json','utf8'));
globalThis.self=globalThis;
const require=createRequire(import.meta.url),D=await require('./draco/draco_decoder.js')({});
const decoder=new D.Decoder();
T.BufferGeometry.prototype.computeBoundsTree=computeBoundsTree;T.Mesh.prototype.raycast=acceleratedRaycast;
const draco={preload(){},decodeDracoFile(buffer,done,map,types,color,reject){
 const b=new D.DecoderBuffer(),m=new D.Mesh();try{
 b.Init(new Int8Array(buffer),buffer.byteLength);const status=decoder.DecodeBufferToMesh(b,m);assert.ok(status.ok());
 const geometry=new T.BufferGeometry();
 for(const [key,id] of Object.entries(map)){
  const attr=decoder.GetAttributeByUniqueId(m,id),arr=new D.DracoFloat32Array();
  decoder.GetAttributeFloatForAllPoints(m,attr,arr);
  const Ctor=globalThis[types[key]]||Float32Array,result=new Ctor(arr.size());
  for(let i=0;i<result.length;i++)result[i]=arr.GetValue(i);
  geometry.setAttribute(key,new T.BufferAttribute(result,attr.num_components()));D.destroy(arr);
 }
 const face=new D.DracoInt32Array(),indices=new Uint32Array(m.num_faces()*3);
 for(let i=0;i<m.num_faces();i++){decoder.GetFaceFromMesh(m,i,face);for(let j=0;j<3;j++)indices[i*3+j]=face.GetValue(j);}
 D.destroy(face);geometry.setIndex(new T.BufferAttribute(indices,1));done(geometry);
 }catch(e){reject(e);}finally{D.destroy(m);D.destroy(b);}
}};
const loader=new GLTFLoader().setDRACOLoader(draco).register(()=>({name:'NodeTextureStub',loadTexture(){return Promise.resolve(new T.Texture());}}));
for(const [id,ref] of Object.entries(AIRFRAME_REFERENCES)){
 const file=fs.readFileSync(new URL('./models/'+id+'.glb',import.meta.url));
 const gl=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
 const root=gl.scene,size=new T.Box3().setFromObject(root).getSize(new T.Vector3());
 assert.ok(Math.abs(size.z/ref.length-1)<.08,id+' length differs by more than 8%');
 assert.ok(Math.abs(size.x/ref.span-1)<.05,id+' span differs by more than 5%');
 const count=gl.animations.length;const result=correctAirframe(root,id);assert.ok(result.changed>0,id+' no nose correction');if(id.startsWith('ATR'))assert.equal(result.panes,6,id+' missing windshield panes');prepareAirframe(root,ref.span);
 const meshes=[];root.traverse(o=>{if(o.isMesh){o.geometry.computeBoundsTree();meshes.push(o);}});
 // Project the actual GLB centerline rudder, including triangles that
 // the previous all-three-vertices side filter discarded.
 const skin=meshes.filter(m=>/^(Livery_White|DefaultWhite)$/.test(m.material.name)&&under(m,root,/^(Fuselage|Airframe|Stabilizer_V|Rudder|Dorsal_Fin|Belly_Fairing|Door_)/));
 const uvBox=liveryBoxes[id==='Dash8-Amb'?'Dash8-200':id];
 root.updateMatrixWorld(true);
 for(const m of skin)m.geometry.setAttribute('liv',skinAttribute(T,m,uvBox,id==='KingAir350'?.86:Infinity));
 const landmarks=liveryLandmarks(skin,root);
 assert.ok(landmarks.finTop<landmarks.ftop&&landmarks.finU<.97,id+' fin UV landmarks');
 const rudders=skin.filter(m=>under(m,root,/^Rudder/));
 assert.ok(rudders.length,id+' true rudder');
 for(const side of [0,1]){
  let polygons=0,area=0;
  silhouetteTriangles(rudders,side,1024,256,points=>{polygons++;for(let k=0;k<points.length;k++){const p=points[k],q=points[(k+1)%points.length];area+=p[0]*q[1]-q[0]*p[1];}});
  assert.ok(polygons&&area>20,id+' full rudder on side '+side);
 }
 const pivots={};root.traverse(o=>{if(o.name.endsWith('_Pivot'))pivots[o.name]=o;});
 const gearH=gl.scene.children[0]?.userData.ground_offset_m||-new T.Box3().setFromObject(root).min.y;
 const profile=contactProfile(T,{root,pivots,meshes,interior:[],gearH,spec:{jet:id.startsWith('A3')}});
 if(id==='A320'||id==='ATR72-600'){
   const P={root,meshes,gearH,noseZ:new T.Box3().setFromObject(root).max.z,spec:{span:ref.span}};
   const wing=meshes.find(m=>meshComponent(P,m)==='wingL'&&m.geometry.attributes.position.count>20&&!m.geometry.attributes.position.isInterleavedBufferAttribute);
   assert.ok(wing,id+' wing mesh for deformation');
   const intact=wing.geometry,pos=Array.from(intact.attributes.position.array),idx=Array.from(intact.index.array);
   assert.ok(deformStructure(P,'wingL',.68,true)>0,id+' actual wing bends');
   assert.notDeepEqual(Array.from(wing.geometry.attributes.position.array),pos);
   assert.deepEqual(Array.from(intact.attributes.position.array),pos);
   assert.deepEqual(Array.from(intact.index.array),idx);
   restoreStructure(P);assert.equal(wing.geometry,intact);
   console.log(id,'actual wing progressive deformation and repair passed');
   P.interior=meshes.filter(m=>{let n=m;while(n&&n!==root){if(/^(Cabin_|Cockpit_|Lavatory|Galley)/.test(n.name))return true;n=n.parent;}return false;});P.damage={};
   const sim={vel:new T.Vector3(0,0,65),w:new T.Vector3(),ground:false,crashed:false,t:0};
   const t0=performance.now();
   for(let i=0;i<24;i++)updateSoftFrame(P,sim,1/30,true);
   const entries=[...P.softFrame.meshes.values()];assert.ok(entries.length&&P.softFrame.vertices>0,id+' elastic geometry');
   assert.ok(entries.some(e=>e.key.startsWith('wing')&&e.geometry.attributes.position.array.some((v,i)=>Math.abs(v-e.source.attributes.position.array[i])>1e-5)),id+' actual dynamic wing deflection');
   console.log(id,'elastic vertices',P.softFrame.vertices,'allocated',P.softFrame.allocated,'24 updates including init ms',Math.round(performance.now()-t0));
   resetSoftFrame(P);assert.ok(entries.every(e=>e.mesh.geometry===e.source),id+' restored flex');
   const cockpit=P.interior.filter(m=>{let n=m;while(n&&n!==root){if(/^Cockpit/.test(n.name))return true;n=n.parent;}return false;});
   assert.ok(cockpit.length,id+' cockpit assets');assert.ok(damageCabin(P,'nose',.86,true)>0,id+' cabin deformed');
   assert.ok(P.interior.some(m=>m.cabinSource&&m.geometry.attributes.position.array.some((v,i)=>Math.abs(v-m.cabinSource.attributes.position.array[i])>1e-5)));
   console.log(id,'cabin meshes deformed',P.interior.filter(m=>m.cabinSource).length,'cockpit meshes deformed',cockpit.filter(m=>m.cabinSource).length);
   repairCabin(P);assert.ok(P.interior.every(m=>!m.cabinSource));
 }

 assert.ok(Number.isFinite(profile.height)&&profile.height>0&&profile.height<=gearH,id+' valid belly height');
 assert.equal(profile.props.length,id.startsWith('A3')?0:id==='C-130J'?4:2,id+' propeller contact stations');
 assert.ok(profile.props.every(p=>p.radius>.2&&p.radius<4&&['engineL','engineR'].includes(p.key)),id+' prop radius/key');
 if(id==='A320'||id==='A330-200'){
  const door=new T.Box3().setFromObject(pivots.Door_1L_Pivot),stand=layout.stands.find(s=>s.id===(id==='A320'?'T1-3':'T1-1'));
  const P={id,root,spec:{jet:true,span:ref.span,stairs:'Door_1L'},gearH,noseZ:new T.Box3().setFromObject(root).max.z,doorInfo:{Door_1L:{c:door.getCenter(new T.Vector3()),sill:door.min.y,entry:true}}};
  const point=gateCenter(stand,P.noseZ);root.position.set(point.x,gearH+.05,point.z);root.rotation.y=-Math.PI/2;root.updateMatrixWorld(true);
  assert.ok(dockTarget(T,P,stand),id+' actual door fits terminal bridge');jets.push(P);
  root.position.set(0,0,0);root.rotation.y=0;root.updateMatrixWorld(true);
  jets[jets.length-1].mark=point;
 }
 console.log(id,'belly height',profile.height.toFixed(2),'gear height',gearH.toFixed(2),'prop minimum y',profile.props.map(p=>(p.center.y-p.radius).toFixed(2)));
 const group=addAirframeDetail({root,id,meshes,spec:{span:ref.span}});
 assert.ok(group?.children.length>0,id+' missing detail');assert.ok(group.userData.detailTriangles<1800);assert.ok(group.children.every(o=>!o.name.includes('seam')&&!o.name.includes('engine')),id+' unexpected artificial rings');
 assert.ok(group.children.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)));
 assert.equal(gl.animations.length,count);
 console.log(id,'nose vertices',result.changed,'fitted panes',result.panes,'length',size.z.toFixed(2),'span',size.x.toFixed(2),'added triangles',group.userData.detailTriangles,'animation clips',count);
}
// Test real airport GLB geometry rather than only fabricated collision fixtures.
const file=fs.readFileSync(new URL('./models/Velana.glb',import.meta.url));
const airport=(await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
const scene=new T.Scene();scene.add(airport);scene.updateMatrixWorld(true);
const groundMeshes=[];
airport.traverse(o=>{if(o.isMesh&&/^(Pavement|Island|Causeway|Docks)/.test(o.name+'')||o.isMesh&&/^(Pavement|Island|Causeway|Docks)/.test(o.parent?.name||'')){o.geometry.computeBoundsTree();groundMeshes.push(o);}});
for(const stand of layout.stands){
 const ray=new T.Raycaster(new T.Vector3(stand.x,150,-stand.y),new T.Vector3(0,-1,0),0,170);
 assert.ok(ray.intersectObjects(groundMeshes,false)[0]?.point.y>-1.7,stand.id+' ground parking');
}
const airportWalk=[],blockMeshes=[];
airport.traverse(o=>{if(o.isMesh&&o.parent?.name==='Terminal_1'){o.geometry.computeBoundsTree();airportWalk.push(o);blockMeshes.push(o);}});
assert.ok(airportWalk.length>=7,'legacy terminal collision surfaces found');
const terminal=buildTerminal({scene,airport,airportWalk,blockMeshes,layout});
assert.equal(terminal.stats().legacyShellRemoved,7);
assert.equal(terminal.stats().levels,2);assert.equal(terminal.bridges.length,6);
assert.equal(terminal.stats().doors,2);
assert.ok(!airportWalk.some(o=>o.material.name==='Jet_Bridge'),'legacy nonfunctional jet bridges removed');
for(const P of jets){P.root.position.set(P.mark.x,P.gearH+.05,P.mark.z);P.root.rotation.y=-Math.PI/2;scene.add(P.root);P.root.updateMatrixWorld(true);}
terminal.updateBridges(jets,2);
for(const P of jets){const b=terminal.bridgeFor(P);assert.ok(b,P.id+' docked');assert.ok(!airportWalk.includes(b.barrier));assert.ok(b.segments.every(s=>airportWalk.includes(s.floor)));}
const ray=new T.Raycaster(new T.Vector3(-377,1.5,1212),new T.Vector3(-1,0,0),0,22);
assert.ok(ray.intersectObjects(airportWalk,false).length,'closed entrance blocks player');
for(let i=0;i<30;i++)terminal.updateDoors(terminal.exit,1/30);
// Exit is 14 m away: walk closer before automatic panels open.
const approach=new T.Vector3(-387,.18,1212);
for(let i=0;i<50;i++)terminal.updateDoors(approach,1/30);
assert.equal(terminal.doors[0].open,1);
assert.equal(ray.intersectObjects(airportWalk,false).length,0,'real airport doorway is unobstructed');
ray.ray.origin.z=1217;assert.ok(ray.intersectObjects(airportWalk,false).length,'glazed facade remains solid');
for(let i=0;i<60;i++)terminal.updateDoors(null,1/30);
ray.ray.origin.z=1212;assert.ok(ray.intersectObjects(airportWalk,false).length,'closed again');
assert.ok(terminalVegetationExcluded(-455,1400));assert.ok(terminalVegetationExcluded(-390,1212));assert.ok(!terminalVegetationExcluded(-300,1400));assert.ok(!terminalVegetationExcluded(-455,1700));
console.log('Actual Velana GLB: 7 obsolete shell and bridge meshes removed, actual Airbus doors docked, working sliding entrances and planting exclusions verified.');
D.destroy(decoder);console.log('All 12 actual Draco aircraft loaded, geometry measured and detailed.');
