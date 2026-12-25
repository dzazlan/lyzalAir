// Original lightweight aircraft trim geometry, conforming to the supplied airframe.
// Existing animated GLBs, paint UVs, seats and pivots are not replaced.
import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';

export const AIRFRAME_REFERENCES = {
 'ATR72-600':{length:27.17,span:27.05,kind:'regional',antennas:3},
 'ATR42-600':{length:22.67,span:24.57,kind:'regional',antennas:2},
 'Dash8-200':{length:22.25,span:25.89,kind:'regional',antennas:3},
 'Dash8-300':{length:25.68,span:27.43,kind:'regional',antennas:3},
 'Dash8-Amb':{length:22.25,span:25.89,kind:'regional',antennas:3},
 'A320':{length:37.57,span:35.8,kind:'jet',antennas:4},
 'A330-200':{length:58.82,span:60.3,kind:'jet',antennas:5},
 'KingAir350':{length:14.22,span:17.65,kind:'utility',antennas:2},
 'TwinOtter':{length:15.77,span:19.81,kind:'utility',antennas:2},
 'C-130J':{length:29.79,span:40.41,kind:'cargo',antennas:3},
 'A400M':{length:45.1,span:42.4,kind:'cargo',antennas:3},
 'Tiltrotor':{length:17.5,span:14.6,kind:'cargo',antennas:2},
 'C-295':{length:24.45,span:25.81,kind:'cargo',antennas:3},
 'Do228-MPA':{length:16.56,span:16.97,kind:'utility',antennas:2}
};
const metal=new T.MeshStandardMaterial({name:'Detail_BrushedMetal',color:0x89959d,roughness:.44,metalness:.72});
const white=new T.MeshStandardMaterial({name:'Detail_Radome',color:0xe2e5e5,roughness:.42,metalness:.03});
const seam=new T.MeshStandardMaterial({name:'Detail_Seam',color:0x67717a,roughness:.82,metalness:.12});
const dark=new T.MeshStandardMaterial({name:'Detail_Pitot',color:0x343c42,roughness:.54,metalness:.65});
const lamp=new T.MeshStandardMaterial({name:'Detail_Lens',color:0xffe9c2,emissive:0x887554,emissiveIntensity:.3,roughness:.17,metalness:.12});
const mats={metal,white,seam,dark,lamp};
const vertical=new T.Vector3(0,1,0);
function rod(a,b,r,s=6){
 const d=b.clone().sub(a),g=new T.CylinderGeometry(r,r,d.length(),s,1);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vertical,d.normalize()));
 return g.translate(...a.clone().add(b).multiplyScalar(.5).toArray());
}
function ellipsoid(pos,scale,s=8){return new T.SphereGeometry(1,s,5).scale(...scale).translate(...pos);}
function blade(base,h,w){
 const v=new Float32Array([-.028,0,-w*.45,.028,0,-w*.45,0,h,-w*.16, -.028,0,w*.55,.028,0,w*.55,0,h,-w*.16]);
 const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(v,3));g.setIndex([0,1,2,3,5,4,0,2,3,1,4,2,0,3,4,0,4,1]);g.computeVertexNormals();g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(12),2));return g.translate(...base.toArray());
}
export function addAirframeDetail(P){
 const ref=AIRFRAME_REFERENCES[P.id];if(!ref)return null;
 const root=P.root;root.updateMatrixWorld(true);
 // Fuselage mesh includes multiple glTF primitive children on some aircraft.
 const skin=[];root.traverse(o=>{if(!o.isMesh)return;let q=o,ok=false;while(q&&q!==root){if(/^(Fuselage|Airframe)/.test(q.name))ok=true;q=q.parent;}if(ok&&/Livery_White|DefaultWhite|Fuselage|body|paint/i.test(o.material?.name||o.name))skin.push(o);});
 if(!skin.length)root.traverse(o=>{if(o.isMesh&&/^(Fuselage|Airframe)/.test(o.name))skin.push(o);});
 if(!skin.length)return null;
 const bbox=new T.Box3();skin.forEach(m=>bbox.union(new T.Box3().setFromObject(m)));
 const inv=root.matrixWorld.clone().invert(), box=bbox.clone().applyMatrix4(inv);
 const len=box.max.z-box.min.z,rad=Math.min(ref.span*.083,Math.max(.5,(box.max.x-box.min.x)*.5));
 const ray=new T.Raycaster(), local=new T.Vector3(), target=new T.Vector3(), dir=new T.Vector3();
 const buckets=new Map(),group=new T.Group();group.name='Reference_Airframe_Details';root.add(group);
 function add(section,material,g){const k=section+':'+material;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(g);}
 function surface(z,angle){
  local.set(Math.sin(angle)*rad*3,Math.cos(angle)*rad*3,z);target.set(0,0,z);dir.copy(target).sub(local).normalize();
  ray.set(local.clone().applyMatrix4(root.matrixWorld),dir.clone().transformDirection(root.matrixWorld));ray.far=rad*4;
  const hit=ray.intersectObjects(skin,false)[0];if(!hit)return null;
  const p=hit.point.clone().applyMatrix4(inv),normal=dir.clone().negate();
  return p.addScaledVector(normal,.012);
 }
 // No detached seam rods: actual GLB skin already has its own panel lines.
 // Blade aerials, low-profile satcom fairing and static ports, in scale with type.
 for(let i=0;i<ref.antennas;i++){
  const z=box.max.z-len*(.27+i*.55/Math.max(1,ref.antennas-1)),p=surface(z,0);
  if(p)add('body','white',blade(p,Math.min(.32,rad*.22),Math.min(.25,rad*.18)));
 }
 if(ref.kind==='jet'||ref.kind==='regional'){
  const p=surface(box.max.z-len*.48,0);
  if(p)add('body','white',ellipsoid(p.toArray(),[rad*.23,.09,rad*.48],12));
 }
 for(const side of [-1,1]){
  const p=surface(box.max.z-len*.14,side*Math.PI/2);
  if(p){
   const tip=p.clone().add(new T.Vector3(side*.12,.015,.21));
   add('nose','dark',rod(p,tip,.015));
   add('nose','metal',rod(tip,tip.clone().add(new T.Vector3(0,0,.12)),.012));
   const q=surface(box.max.z-len*.24,side*Math.PI/2+side*.45);
   if(q)add('body','metal',ellipsoid(q.toArray(),[.024,.07,.10]));
  }
 }
 // Original flush access fasteners and lower-body drain mast, conformed
 // to the actual fuselage by raycasts. No guessed engine rings or seams.
 for(const side of [-1,1]){
  for(const f of [.32,.37,.58,.63]){
   const p=surface(box.max.z-len*f,side*1.30);
   if(p)add('body','metal',ellipsoid(p.toArray(),[.018,.024,.024],5));
  }
  const port=surface(box.max.z-len*.19,side*1.75);
  if(port)add('nose','dark',ellipsoid(port.toArray(),[.017,.035,.048],6));
 }
 const belly=surface(box.max.z-len*.56,Math.PI);
 if(belly){const end=belly.clone().add(new T.Vector3(0,-Math.min(.105,rad*.09),-.10));add('body','metal',rod(belly,end,.014,5));}
 // Engine cowls use their original geometry; never add guessed circular lips.
 for(const [key,geos] of buckets){
  if(!geos.length)continue;
  const [section,material]=key.split(':');const m=new T.Mesh(mergeGeometries(geos),mats[material]);geos.forEach(g=>g.dispose());
  if(!m.geometry)continue;
  m.name='Detail_'+section+'_'+material;m.userData={section,trim:true,airframeDetail:true};m.castShadow=false;m.receiveShadow=true;group.add(m);
 }
 group.userData.detailTriangles=group.children.reduce((n,m)=>n+(m.geometry.index?.count||m.geometry.attributes.position.count)/3,0);return group;
}
