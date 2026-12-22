import * as T from './lib/three.module.min.js';
import {meshComponent} from './damage.js';
export function segmentBox(a,b,box,pad=.18){
 const d=b.clone().sub(a);let lo=0,hi=1;
 for(const k of ['x','y','z']){
  const min=box.min[k]-pad,max=box.max[k]+pad,v=d[k];
  if(Math.abs(v)<1e-8){if(a[k]<min||a[k]>max)return null;continue;}
  let t0=(min-a[k])/v,t1=(max-a[k])/v;if(t0>t1)[t0,t1]=[t1,t0];
  lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return null;
 }
 return lo;
}
export function strikeProfile(P){
 const boxes=new Map(),v=new T.Vector3();P.root.updateMatrixWorld(true);
 const inv=P.root.matrixWorld.clone().invert();
 for(const m of P.meshes){
  const key=meshComponent(P,m);if(!key||!m.isMesh||m.userData.trim||P.interior?.includes(m))continue;
  const g=m.structuralOriginal||m.flexSource||m.geometry,p=g.attributes.position,idx=g.index,mat=inv.clone().multiply(m.matrixWorld);
  const box=boxes.get(key)||new T.Box3();const step=Math.max(1,Math.floor((idx?.count||p.count)/5000));
  for(let i=0;i<(idx?.count||p.count);i+=step)box.expandByPoint(v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(mat));
  boxes.set(key,box);
 }
 return boxes;
}
export function birdContact(a,b,boxes,damage={}){
 let first=null;
 for(const [key,box] of boxes){if(damage[key]>=1)continue;const t=segmentBox(a,b,box);if(t!==null&&(!first||t<first.t))first={key,t};}
 return first;
}
export function createBirdFlock(scene,compact=false){
 const capacity=compact?12:24,birds=[],mat=new T.MeshStandardMaterial({color:0x606365,roughness:.95,side:T.DoubleSide});
 const body=new T.InstancedMesh(new T.SphereGeometry(.13,5,4).scale(.6,.65,1.8),mat,capacity);
 const wingGeo=new T.BufferGeometry();wingGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,.10,.46,0,-.04,.29,0,-.16,0,0,-.12],3));wingGeo.setIndex([0,1,2,0,2,3]);wingGeo.computeVertexNormals();
 const left=new T.InstancedMesh(wingGeo,mat,capacity),right=new T.InstancedMesh(wingGeo.clone().scale(-1,1,1),mat,capacity);
 for(const m of [body,left,right]){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);}
 const m4=new T.Matrix4(),q=new T.Quaternion(),wq=new T.Quaternion(),one=new T.Vector3(1,1,1),axis=new T.Vector3(0,0,1),forward=new T.Vector3(0,0,1),oldLocal=new T.Vector3(),newLocal=new T.Vector3();
 let time=0,plane=null,lastPos=null,lastQ=null,boxes=null,age=0;
 function clear(){birds.length=0;body.count=left.count=right.count=0;plane=null;lastPos=lastQ=boxes=null;age=0;}
 function spawn(P,st){
  clear();plane=P;boxes=strikeProfile(P);lastPos=P.root.position.clone();lastQ=P.root.quaternion.clone().invert();
  const yaw=st.yaw||0,dir=forward.clone().applyQuaternion(P.root.quaternion),side=new T.Vector3(1,0,0).applyQuaternion(P.root.quaternion);
  const dist=Math.max(70,Math.min(180,st.vel.length()*2.5)),base=P.root.position.clone().addScaledVector(dir,dist);
  for(let i=0;i<capacity;i++){
   const angle=i*2.39996,r=Math.sqrt(i)*Math.max(.7,P.spec.span*.04),p=base.clone().addScaledVector(side,Math.cos(angle)*r).addScaledVector(dir,Math.sin(angle)*r);
   p.y+=Math.sin(i*1.7)*1.3;
   const v=side.clone().multiplyScalar(3.2).addScaledVector(dir,-1.5).add(new T.Vector3(0,.18*Math.cos(i),0));
   birds.push({p,v,phase:i*1.2,alive:true});
  }
  return birds.length;
 }
 function update(P,st,dt,onStrike){
  if(!birds.length||P!==plane||st.crashed){if(birds.length)clear();return;}
  time+=dt;age+=dt;const root=P.root,inv=root.quaternion.clone().invert(),center=new T.Vector3(),avg=new T.Vector3();let n=0;
  for(const b of birds)if(b.alive){center.add(b.p);avg.add(b.v);n++;}
  if(n===0||age>24||center.clone().multiplyScalar(1/Math.max(1,n)).distanceTo(root.position)>420){clear();return;}
  center.multiplyScalar(1/n);avg.multiplyScalar(1/n);
  let render=0;
  for(const b of birds){if(!b.alive)continue;
   oldLocal.copy(b.p).sub(lastPos).applyQuaternion(lastQ);
   const accel=center.clone().sub(b.p).multiplyScalar(.085).addScaledVector(avg.clone().sub(b.v),.38);
   for(const o of birds)if(o!==b&&o.alive){const d=b.p.clone().sub(o.p),r=d.lengthSq();if(r<1.4&&r>.001)accel.addScaledVector(d,.8/r);}
   b.v.addScaledVector(accel,dt);b.v.y+=Math.sin(time*2+b.phase)*dt*.13;b.v.clampLength(1.7,8);b.p.addScaledVector(b.v,dt);
   newLocal.copy(b.p).sub(root.position).applyQuaternion(inv);
   const hit=birdContact(oldLocal,newLocal,boxes,P.damage||{});
   if(hit&&st.vel.clone().sub(b.v).length()>5){b.alive=false;onStrike(hit.key,st.vel.clone().sub(b.v).length());continue;}
   q.setFromUnitVectors(forward,b.v.clone().normalize());m4.compose(b.p,q,one);body.setMatrixAt(render,m4);
   const flap=Math.sin(time*13+b.phase)*.6;
   for(const [m,s] of [[left,1],[right,-1]]){wq.copy(q).multiply(new T.Quaternion().setFromAxisAngle(axis,flap*s));m4.compose(b.p,wq,one);m.setMatrixAt(render,m4);}
   render++;
  }
  lastPos.copy(root.position);lastQ.copy(inv);
  for(const m of [body,left,right]){m.count=render;m.instanceMatrix.needsUpdate=true;}
 }
 return {spawn,update,clear,get count(){return birds.filter(b=>b.alive).length;},get meshes(){return [body,left,right];}};
}
