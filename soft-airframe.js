import * as T from './lib/three.module.min.js';
import {meshComponent} from './damage.js';

// A deformable, mass-weighted beam cage in aircraft coordinates. The rigid
// flight model supplies aerodynamic/inertial loads; the cage solves elastic
// response, damping, permanent strain and broken beams at a fixed step.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export class BeamAirframe {
 constructor(span,nose,gear){
  this.span=span;this.nose=nose;this.gear=gear;this.nodes=[];this.beams=[];this.sections={};this.acc=0;
  const node=(x,y,z,mass=1,anchor=false,key='body')=>{
   const rest=new T.Vector3(x,y,z),id=this.nodes.length;
   this.nodes.push({rest,p:rest.clone(),prev:rest.clone(),inv:anchor?0:1/mass,key});return id;
  };
  const beam=(a,b,key,stiff=.9)=>{
   const len=this.nodes[a].rest.distanceTo(this.nodes[b].rest);
   if(len>.001)this.beams.push({a,b,key,len,original:len,stiff,broken:false});
  };
  const core=node(0,0,0,6,true);
  const bodyF=node(0,0,nose*.43,2,false,'body'),bodyR=node(0,0,-nose*.47,2,false,'body');
  const noseTip=node(0,0,nose*.94,1.2,false,'nose'),tail=node(0,0,-nose*.91,1.2,false,'tail');
  const dorsal=node(0,Math.max(gear*.9,nose*.13),-nose*.83,.65,false,'tail');
  beam(core,bodyF,'body');beam(core,bodyR,'body');beam(bodyF,noseTip,'nose');beam(core,noseTip,'nose',.75);beam(bodyR,tail,'tail');beam(tail,dorsal,'tail');beam(bodyR,dorsal,'tail',.8);
  this.sections.body=[bodyR,core,bodyF];this.sections.nose=[bodyF,noseTip];this.sections.tail=[bodyR,tail,dorsal];
  const gears=[];
  for(const side of [1,-1]){
   const suffix=side>0?'L':'R',wk='wing'+suffix,ek='engine'+suffix;
   const wr=node(side*span*.075,0,0,3,true,wk),mid=node(side*span*.25,.09,0,1.4,false,wk),tip=node(side*span*.49,.12,-nose*.14,.60,false,wk);
   const back=node(side*span*.24,0,-nose*.16,.85,false,wk),front=node(side*span*.22,0,nose*.15,.85,false,wk);
   for(const [a,b,k] of [[wr,mid,1],[mid,tip,.92],[wr,back,.92],[wr,front,.92],[mid,back,.92],[mid,front,.92],[back,front,.8],[tip,back,.82],[tip,front,.82]])beam(a,b,wk,k);
   const engine=node(side*span*.18,-gear*.43,nose*.02,2,false,ek);beam(engine,mid,ek);beam(engine,wr,ek,.92);beam(engine,front,ek,.92);
   const foot=node(side*span*.10,-gear,-nose*.09,1,false,'gear');beam(foot,core,'gear');beam(foot,wr,'gear');beam(foot,bodyR,'gear',.9);gears.push(foot);
   this.sections[wk]=[wr,mid,tip,front,back];this.sections[ek]=[wr,mid,engine]; 
  }
  const noseWheel=node(0,-gear,nose*.69,.8,false,'gear');beam(noseWheel,bodyF,'gear');beam(noseWheel,noseTip,'gear');gears.push(noseWheel);
  this.sections.gear=gears;
 }
 impulse(key,strength,direction){
  for(const id of this.sections[key]||[]){const n=this.nodes[id];if(n.inv)n.prev.addScaledVector(direction,-Math.min(2.2,strength)*Math.min(.11,this.span*.003));}
 }
 step(dt,load={g:1,roll:0,pitch:0,turb:0,ground:false},damage={},onBreak=()=>{}){
  this.acc=Math.min(.10,this.acc+dt);
  const h=1/90;
  while(this.acc>=h){this.acc-=h;
   for(const n of this.nodes){
    if(!n.inv){n.p.copy(n.rest);n.prev.copy(n.rest);continue;}
    const s=n.rest.x<0?-1:1,wing=n.key.startsWith('wing'),engine=n.key.startsWith('engine'),gear=n.key==='gear';
    const displacement=n.p.clone().sub(n.rest),vel=n.p.clone().sub(n.prev).multiplyScalar(.984);
    n.prev.copy(n.p);
    // Distributed lift, inertial torque and runway vibration. The soft
    // support stiffness is strongest along the fuselage's center section.
    const stiffness=wing?19:engine?36:gear?68:48;
    const lift=wing?(load.g??1)*Math.abs(n.rest.x)/Math.max(1,this.span*.5)*this.span*.28:engine?-this.span*.055:0;
    const force=new T.Vector3((load.roll||0)*-.9,(load.g??1)*.34+lift+(load.roll||0)*s*1.8+(load.turb||0)*(wing?2.3:.5),-(load.pitch||0)*.9);
    if(gear&&load.ground)force.y+=Math.max(0,(load.g??1))*this.gear*8;
    n.p.add(vel).addScaledVector(force.addScaledVector(displacement,-stiffness),h*h);
    const max=wing?this.span*.15:gear?this.gear*.65:this.nose*.08;
    const delta=n.p.clone().sub(n.rest);if(delta.length()>max)n.p.copy(n.rest).add(delta.setLength(max));
   }
   // Position-based compliant spring constraints. Yield changes the rest
   // length; the elastic response continues around the yielded shape.
   for(let iteration=0;iteration<5;iteration++)for(const b of this.beams){
    if(b.broken)continue;
    const a=this.nodes[b.a],c=this.nodes[b.b],sum=a.inv+c.inv;if(!sum)continue;
    const d=c.p.clone().sub(a.p),dist=d.length();if(dist<1e-5)continue;
    const strain=(dist-b.len)/b.original,health=1-(damage[b.key]||0);
    if(iteration===0){
     if(health<.40&&Math.abs(strain)>.042)b.len=clamp(b.len+(dist-b.len)*.045,b.original*.70,b.original*1.3);
     if(health<.10&&Math.abs(strain)>.16){b.broken=true;onBreak(b.key);continue;}
    }
    const k=b.stiff*(.48+.52*health),correction=d.multiplyScalar((dist-b.len)/dist*k/sum);
    if(a.inv)a.p.addScaledVector(correction,a.inv);if(c.inv)c.p.addScaledVector(correction,-c.inv);
   }
  }
 }
 offset(id,out=new T.Vector3()){const n=this.nodes[id];return out.copy(n.p).sub(n.rest);}
}

// CPU mesh skinning on the active airframe only. Shared liveries/index buffers
// are never edited. Budget limits count actual referenced vertices, not the
// much larger duplicated glTF partition buffers. Non-active aircraft use
// the permanent damage geometry only.
function releaseEntry(entry){
 const {mesh,source,geometry}=entry;
 if(mesh.geometry===geometry)mesh.geometry=source;
 delete mesh.flexSource;geometry.disposeBoundsTree?.();geometry.dispose();
}
export function resetSoftFrame(P,part=null,reset=true){
 if(!P?.softFrame)return;
 const s=P.softFrame;
 for(const [m,e] of s.meshes){if(!part||e.key===part){releaseEntry(e);s.meshes.delete(m);s.vertices-=e.ids.length;s.allocated-=e.source.attributes.position.count;}}
 if(reset&&!part)delete P.softFrame;else s.cooldown=.18;
}
function rigFor(P){return P.softFrame??={rig:new BeamAirframe(P.spec.span,P.noseZ,P.gearH),meshes:new Map(),vertices:0,allocated:0,build:false,cooldown:0,tick:0,normalTick:0,damageEvents:new Set(),lastVy:0,load:1}}
export function softImpact(P,key,amount,velocity){
 if(amount<=.01)return;
 const s=rigFor(P),dir=velocity.clone().applyQuaternion(P.root.quaternion.clone().invert()).normalize().negate();
 if(dir.lengthSq()<.01)dir.set(0,1,0);
 s.rig.impulse(key,amount*2,dir);
}
function addMeshes(P,s,compact){
 const budget=compact?65000:155000,large=compact?135000:310000;
 P.root.updateMatrixWorld(true);const inv=P.root.matrixWorld.clone().invert(),p=new T.Vector3();
 const priority={wingL:0,wingR:0,body:1,tail:2,nose:2,gear:3,engineL:3,engineR:3};
 const candidates=P.meshes.map(mesh=>({mesh,key:meshComponent(P,mesh)})).filter(({mesh:m,key})=>key&&m.isMesh&&!m.userData.trim&&!m.userData.damageOriginal&&!P.interior?.includes(m)&&!s.meshes.has(m)).sort((a,b)=>(priority[a.key]??9)-(priority[b.key]??9));
 for(const {mesh:m,key} of candidates){
  const source=m.geometry,attr=source?.attributes.position,section=s.rig.sections[key];
  if(!attr||attr.isInterleavedBufferAttribute||!section||attr.count>large)continue;
  const ids=source.index?Uint32Array.from(new Set(source.index.array)):Uint32Array.from({length:attr.count},(_,i)=>i);
  if(ids.length+s.vertices>budget||attr.count+s.allocated>(compact?190000:460000))continue;
  const to=inv.clone().multiply(m.matrixWorld),i0=new Uint8Array(ids.length),i1=new Uint8Array(ids.length),weight=new Float32Array(ids.length);
  for(let j=0;j<ids.length;j++){
   p.fromBufferAttribute(attr,ids[j]).applyMatrix4(to);
   let da=Infinity,db=Infinity,a=section[0],b=a;
   for(const id of section){const d=p.distanceToSquared(s.rig.nodes[id].rest);if(d<da){db=da;b=a;da=d;a=id;}else if(d<db){db=d;b=id;}}
   i0[j]=a;i1[j]=b;weight[j]=!Number.isFinite(db)?1:db/(da+db+1e-7);
  }
  const geometry=new T.BufferGeometry();
  for(const [name,a] of Object.entries(source.attributes))geometry.setAttribute(name,name==='position'||name==='normal'?a.clone():a);
  geometry.setIndex(source.index?.clone()||null);for(const group of source.groups)geometry.addGroup(group.start,group.count,group.materialIndex);
  geometry.setDrawRange(source.drawRange.start,source.drawRange.count);
  geometry.computeBoundingBox();geometry.boundingBox.expandByScalar(P.spec.span*.16);geometry.computeBoundingSphere();geometry.boundingSphere.radius+=P.spec.span*.16;
  geometry.computeBoundsTree?.();
  m.flexSource=source;m.geometry=geometry;
  s.meshes.set(m,{mesh:m,key,source,geometry,ids,i0,i1,weight});s.vertices+=ids.length;s.allocated+=attr.count;
 }
 s.build=true;
}
export function updateSoftFrame(P,st,dt,compact=false,onBreak=()=>{}){
 if(!P)return;
 const s=rigFor(P);
 const g=st.crashed?0:st.ground?.22:clamp(1+(st.vel.y-s.lastVy)/Math.max(.016,dt)/9.81,-1,3.3);
 s.lastVy=st.vel.y;s.load+=(g-s.load)*Math.min(1,dt*5);
 const force={g:s.load,ground:st.ground,roll:st.w?.z||0,pitch:st.w?.x||0,turb:(st.buffet||0)*Math.sin((st.t||0)*12)};
 s.rig.step(dt,force,P.damage||{},key=>s.damageEvents.add(key));
 for(const key of s.damageEvents)onBreak(key);s.damageEvents.clear();
 s.cooldown=Math.max(0,s.cooldown-dt);
 if(!s.build&&!s.cooldown)addMeshes(P,s,compact);
 else if(s.cooldown===0&&s.rebuild){s.rebuild=false;addMeshes(P,s,compact);}
 s.tick+=dt;if(s.tick<(compact?1/24:1/40))return;s.tick=0;
 s.normalTick+=(compact?1/24:1/40);const normals=s.normalTick>.25;if(normals)s.normalTick=0;
 P.root.updateMatrixWorld(true);
 const offsets=s.rig.nodes.map((_,i)=>s.rig.offset(i)),inv=P.root.matrixWorld.clone().invert(),m3=new T.Matrix3(),local=new T.Vector3();
 for(const [m,e] of s.meshes){
  if(m.geometry!==e.geometry||m.userData.damageOriginal||!m.visible)continue;
  m3.setFromMatrix4(inv.clone().multiply(m.matrixWorld).invert());
  const src=e.source.attributes.position,dst=e.geometry.attributes.position;
  for(let j=0;j<e.ids.length;j++){
   const id=e.ids[j],a=offsets[e.i0[j]],b=offsets[e.i1[j]],w=e.weight[j];
   local.copy(b).lerp(a,w).applyMatrix3(m3);dst.setXYZ(id,src.getX(id)+local.x,src.getY(id)+local.y,src.getZ(id)+local.z);
  }
  dst.needsUpdate=true;
  if(normals){e.geometry.computeVertexNormals();if(e.geometry.boundsTree)e.geometry.boundsTree.refit();}
 }
}
export function releaseDamagedFlex(P,key){if(!P?.softFrame)return;resetSoftFrame(P,key,false);P.softFrame.rebuild=true;}
// Match the same cage interpolation used by the rendered skin when casting
// collision probes and solving wreck contacts. No change for inactive planes.
export function softPoint(P,key,x,y,z,out=new T.Vector3()){
 out.set(x,y,z);
 const rig=P?.softFrame?.rig,section=rig?.sections[key];if(!section)return out;
 let da=Infinity,db=Infinity,a=section[0],b=a;
 for(const id of section){const d=out.distanceToSquared(rig.nodes[id].rest);if(d<da){db=da;b=a;da=d;a=id;}else if(d<db){db=d;b=id;}}
 const w=!Number.isFinite(db)?1:db/(da+db+1e-7);
 return out.addScaledVector(rig.offset(a),w).addScaledVector(rig.offset(b),1-w);
}
