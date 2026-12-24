// Original simplified multi-point rigid-body wreck solver. All forces are in SI
// units; the solver is independent of frame rendering and of flight assist.
import * as T from './lib/three.module.min.js';
const UP=new T.Vector3(0,1,0);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function wreckProbes(aircraft,gearDown=true){
 const n=aircraft.noseZ,tail=aircraft.hullBounds?.min.z??-n*.9,span=aircraft.spec.span,gear=aircraft.gearH,belly=aircraft.bellyProfile?.height??gear*.56;
 return [
  {key:'nose',local:new T.Vector3(0,-gear*.26,n*.9)},
  {key:'body',local:new T.Vector3(0,-belly,0)},
  {key:'body',local:new T.Vector3(0,-belly*.8,-n*.32)},
  {key:'body',local:new T.Vector3(0,-belly*.8,n*.36)},
  {key:'body',local:new T.Vector3(0,belly*.8,0)},
  {key:'body',local:new T.Vector3(Math.min(gear,span*.055),0,0)},
  {key:'body',local:new T.Vector3(-Math.min(gear,span*.055),0,0)},
  {key:'gear',local:new T.Vector3(0,-gear,n*.33)},
  {key:'gear',local:new T.Vector3(0,-gear,-n*.12)},
  {key:'tail',local:new T.Vector3(0,-gear*.12,tail*.88)},
  {key:'wingL',local:new T.Vector3(span*.46,0,0)},
  {key:'wingR',local:new T.Vector3(-span*.46,0,0)},
  {key:'engineL',local:new T.Vector3(span*.17,-gear*.35,n*.1)},
  {key:'engineR',local:new T.Vector3(-span*.17,-gear*.35,n*.1)}
 ].filter(p=>gearDown||p.key!=='gear');
}
export function createWreck(plane,velocity,orientation,localSpin,water=false,gearDown=true){
 return {vel:velocity.clone(),omega:localSpin.clone().applyQuaternion(orientation),probes:wreckProbes(plane,gearDown),
  mass:plane.spec.m, radius:Math.max(2,plane.spec.span*.33),water,age:0,flood:0,acc:0,rest:false,contacts:new Map(),maxImpulse:0};
}
export function impulseAt(v,omega,r,normal,mass,inertia,restitution,friction){
 const contact=v.clone().add(new T.Vector3().crossVectors(omega,r)),vn=contact.dot(normal);
 if(vn>=0)return 0;
 const rxn=new T.Vector3().crossVectors(r,normal),effective=1/mass+rxn.lengthSq()/inertia;
 const j=-(1+restitution)*vn/effective,imp=normal.clone().multiplyScalar(j);
 const tangent=contact.clone().addScaledVector(normal,-vn);
 const speed=tangent.length();
 if(speed>.001){
  tangent.divideScalar(speed);const rxt=new T.Vector3().crossVectors(r,tangent);
  const jt=Math.min(friction*j,speed/(1/mass+rxt.lengthSq()/inertia));imp.addScaledVector(tangent,-jt);
 }
 v.addScaledVector(imp,1/mass);omega.addScaledVector(new T.Vector3().crossVectors(r,imp),1/inertia);
 return j;
}
export function stepWreck(w,pos,q,dt,ground,damage,onImpact){
 if(w.rest)return;
 w.age+=dt;const m=w.mass,I=m*w.radius*w.radius*.58;
 w.vel.y-=9.81*dt;
 const omega=w.omega.length();if(omega>1e-6)q.premultiply(new T.Quaternion().setFromAxisAngle(w.omega.clone().divideScalar(omega),Math.min(omega,4)*dt)).normalize();
 pos.addScaledVector(w.vel,dt);
 let waterContacts=0,landContacts=0,maxPen=0,deepest=null;
 const speedBefore=w.vel.length();
 const center=ground(pos.x,pos.z,pos.y+10);
 if(pos.y-center.y>w.radius*3+5){w.omega.multiplyScalar(Math.exp(-dt*.08));return;}
 for(const probe of w.probes){
  if(probe.key!=='body'&&damage[probe.key]>=1)continue;
  const r=probe.local.clone().applyQuaternion(q),p=pos.clone().add(r),g=ground(p.x,p.z,p.y+3);
  let pen=g.y-p.y;
  if(pen<=0)continue;
  if(g.water){
   waterContacts++;w.water=true;
   const buoyancy=Math.max(0,1-w.flood*1.25)*clamp(pen,0,3);
   w.vel.y+=(buoyancy*15/Math.max(1,w.probes.length))*dt;
   // Water resistance sharply grows on immersion, without explosive impulses.
   const waterDrag=Math.exp(-dt*(.45+Math.min(2.5,pen*.8))/3);
   w.vel.multiplyScalar(waterDrag);w.omega.multiplyScalar(waterDrag);
   const entry=Math.max(0,-w.vel.y)+Math.min(12,Math.hypot(w.vel.x,w.vel.z)*.15);
   if(entry>4&&w.age-(w.contacts.get(probe.key)??-1)>.35){w.contacts.set(probe.key,w.age);onImpact(probe.key,entry,true);}
   continue;
  }
  landContacts++;
  if(pen>maxPen){maxPen=pen;deepest=probe;}
  const closing=Math.max(0,-w.vel.clone().add(new T.Vector3().crossVectors(w.omega,r)).dot(UP));
  const j=impulseAt(w.vel,w.omega,r,UP,m,I,.12,.58);
  w.maxImpulse=Math.max(w.maxImpulse,j);
  if(closing>2.4&&w.age-(w.contacts.get(probe.key)??-1)>.22){
   w.contacts.set(probe.key,w.age);onImpact(probe.key,closing,false);
  }
 }
 if(landContacts){
  w.water=false;pos.y+=Math.min(maxPen,Math.max(.8,w.radius*.35));
  w.vel.x*=Math.exp(-dt*.75);w.vel.z*=Math.exp(-dt*.75);w.omega.multiplyScalar(Math.exp(-dt*1.1));
  if(w.age>1&&maxPen<.08&&w.vel.length()<.48&&w.omega.length()<.24&&deepest){w.vel.set(0,0,0);w.omega.set(0,0,0);w.rest=true;}
 } else if(waterContacts){
  w.flood=clamp(w.flood+dt*(w.ditch?.006:damage.body>.8?.042:.014),0,1);
  if(w.flood>.15){const side=new T.Vector3(1,0,0).applyQuaternion(q);w.omega.addScaledVector(side,-dt*Math.min(.18,w.flood*.23));}
  // A flooded wreck sinks slowly and stops consuming collision work well below the surface.
  if(w.flood>.85&&w.vel.y<-2.5)w.vel.y=-2.5;
  if(w.flood>=1&&pos.y<ground(pos.x,pos.z,pos.y+100).y-20){w.rest=true;w.vel.set(0,0,0);w.omega.set(0,0,0);}
 }
 // Conservative safety bound for a lightweight browser simulation.
 if(w.omega.length()>4)w.omega.setLength(4);
 if(w.vel.length()>Math.max(300,speedBefore+20))w.vel.setLength(Math.max(300,speedBefore+20));
}

// Detached rigid assemblies inherit the aircraft's linear and angular momentum.
// Contact points are measured once from their intact mesh. No vertices are edited.
const PIECE_MASS={wingL:.09,wingR:.09,engineL:.045,engineR:.045,gear:.025,nose:.10,tail:.08,propL:.004,propR:.004};
export function createRigidDebris(mesh,key,plane,velocity,omega,normal=null){
 const arm=mesh.position.clone().sub(plane.root.position), mass=Math.max(3,plane.spec.m*(PIECE_MASS[key]??.04));
 const v=velocity.clone().add(new T.Vector3().crossVectors(omega,arm));
 const spin=omega.clone();
 // A small separation impulse lets the newly broken assembly clear its joint.
 const out=normal?.clone()??arm.clone().normalize();
 if(out.lengthSq()<.001)out.set(0,1,0);
 const speed=velocity.length(), kick=Math.min(3,.04*speed);
 v.addScaledVector(out.normalize(),kick);
 spin.add(new T.Vector3().crossVectors(arm,out).multiplyScalar(.025*kick));
 return {mesh,key,v,spin,mass,radius:mesh.userData.radius??.4,points:mesh.userData.contactPoints??[new T.Vector3(0,-.3,0)],rest:false,age:0,settled:0,acc:0};
}
export function stepRigidDebris(p,dt,ground){
 if(p.rest)return;
 p.age+=dt;
 const {mesh,v,spin,radius,mass,points}=p;
 v.y-=9.81*dt;
 const omega=spin.length();
 if(omega>1e-6)mesh.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(spin.clone().divideScalar(omega),Math.min(omega,8)*dt)).normalize();
 mesh.position.addScaledVector(v,dt);
 const center=ground(mesh.position.x,mesh.position.z,mesh.position.y+radius+4);
 if(mesh.position.y-center.y>radius+1){p.settled=0;return;}
 // Resolve only the actual contact extremities of the rotating assembly.
 const contacts=[];let wet=0,depth=0;
 for(const local of points){
   const r=local.clone().applyQuaternion(mesh.quaternion),x=mesh.position.clone().add(r),g=ground(x.x,x.z,x.y+radius+4);
   const pen=g.y-x.y;if(pen<=0)continue;
   if(g.water){wet++;depth=Math.max(depth,pen);continue;}
   contacts.push({r,pen,grip:/grass|sand/i.test(g.surface||'')?.75:.48});
 }
 if(contacts.length){
   contacts.sort((a,b)=>b.pen-a.pen);
   for(const c of contacts)impulseAt(v,spin,c.r,UP,mass,Math.max(.1,mass*radius*radius*.32),.12,c.grip);
   mesh.position.y+=contacts[0].pen+.002;
   const damp=Math.exp(-dt*1.7);v.x*=damp;v.z*=damp;spin.multiplyScalar(Math.exp(-dt*2.8));
   if(v.length()<.40&&spin.length()<.20)p.settled+=dt;else p.settled=0;
   if(p.settled>.3){p.rest=true;v.set(0,0,0);spin.set(0,0,0);}
 }else if(wet){
   const drag=Math.exp(-dt*(2+Math.min(3,depth)));
   v.multiplyScalar(drag);spin.multiplyScalar(drag);
   if(mesh.position.y<center.y-radius-12||p.age>45){p.rest=true;mesh.visible=false;v.set(0,0,0);spin.set(0,0,0);}
 }else p.settled=0;
 if(spin.length()>8)spin.setLength(8);
}
