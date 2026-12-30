// The tiltrotor's winch: a cable with a hook under the belly that lifts vehicles, cargo and parked planes. The load hangs like a pendulum,
// well damped so that it calms down by itself; let go high up, it comes down on a parachute.
const G=9.81,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const WINCH={reach:45,rest:8,gap:4,climbMass:60000,chuteFrom:8,chuteFall:5};
/** How much of its climb is left with a load of m kilograms. */
export const strain=m=>clamp(1.12-m/WINCH.climbMass,.35,1);
/** One step of the hanging weight. p,v: place and speed of the hook, a: where the cable leaves the aircraft, len: cable, floor: lowest place for the hook. */
export function swing(p,v,a,av,len,floor,dt){
 v.y-=G*dt;const calm=Math.exp(-dt*.55);v.x=av.x+(v.x-av.x)*calm;v.z=av.z+(v.z-av.z)*calm;
 p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;
 let x=p.x-a.x,y=p.y-a.y,z=p.z-a.z;const d=Math.hypot(x,y,z);let tight=false;
 if(d>len&&d>1e-6){tight=true;x/=d;y/=d;z/=d;p.x=a.x+x*len;p.y=a.y+y*len;p.z=a.z+z*len;const out=(v.x-av.x)*x+(v.y-av.y)*y+(v.z-av.z)*z;if(out>0){v.x-=x*out;v.y-=y*out;v.z-=z*out}}
 let ground=false;if(p.y<=floor){p.y=floor;if(v.y<0)v.y=0;const f=Math.exp(-dt*5);v.x*=f;v.z*=f;ground=true}
 return {tight,ground};
}
export function createWinch({THREE:T,scene,shade,things,under,settle,toast}){
 const UP=new T.Vector3(0,1,0),a=new T.Vector3(),av=new T.Vector3(),p=new T.Vector3(),v=new T.Vector3(),q=new T.Quaternion(),q2=new T.Quaternion(),t1=new T.Vector3(),t2=new T.Vector3(),from=new T.Vector3(),shift=new T.Vector3(),dp=new T.Vector3();
 let rig=null,crates=null,len=0,want=0,freed=null,load=null,target=null,scan=0,floor=0,floorT=0,yaw=0,ground=false,last=null;const falling=[];
 const group=()=>{if(rig)return rig;const g=new T.Group(),rope=new T.CylinderGeometry(.035,.035,1,6),dark=new T.MeshStandardMaterial({color:0x23282c,roughness:.6}),yel=new T.MeshStandardMaterial({color:0xffb21c,roughness:.45}),mk=m=>{const o=new T.Mesh(rope,m);g.add(o);return o};
  const hook=new T.Group(),blk=new T.Mesh(new T.CylinderGeometry(.16,.22,.42,10),yel),c=new T.Mesh(new T.TorusGeometry(.17,.045,8,16,4.6),dark);c.position.y=-.36;c.rotation.z=2.6;hook.add(blk,c);g.add(hook);
  const ring=new T.Mesh(new T.RingGeometry(.86,1,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffb21c,transparent:true,opacity:.85,depthWrite:false,side:T.DoubleSide}));ring.renderOrder=3;
  rig={g,cable:mk(dark),sling:[mk(dark),mk(dark),mk(dark),mk(dark)],hook,ring};g.traverse(o=>{if(o.isMesh)o.castShadow=true});shade?.(g);scene.add(g,ring);return rig};
 const chute=(()=>{let geo,mat;return r=>{if(!geo){geo=new T.SphereGeometry(1,16,6,0,Math.PI*2,0,1.25);const n=geo.attributes.position.count,c=new Float32Array(n*3),A=new T.Color(0x2fb7c4),B=new T.Color(0xffffff);for(let i=0;i<n;i++)((i%17)>>1&1?A:B).toArray(c,i*3);geo.setAttribute('color',new T.BufferAttribute(c,3));mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8})}const m=new T.Mesh(geo,mat);m.scale.set(r,r*.8,r);scene.add(m);return m}})();
 const stretch=(o,A,B)=>{t1.copy(B).sub(A);const d=t1.length()||.001;o.position.copy(A).addScaledVector(t1,.5);o.scale.set(1,d,1);o.quaternion.setFromUnitVectors(UP,t1.multiplyScalar(1/d))};
 // ---- crates to carry: they wait near the place where the winch is let down
 function cargo(P,free){
  if(!crates){const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.7});
   const mesh=parts=>{const pos=[],nor=[],col=[],C=new T.Color();for(const [geo,x,y,z,c] of parts){const e=geo.toNonIndexed();e.translate(x,y,z);C.set(c);pos.push(...e.attributes.position.array);nor.push(...e.attributes.normal.array);for(let i=0;i<e.attributes.position.count;i++)col.push(C.r,C.g,C.b)}const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(pos,3));b.setAttribute('normal',new T.Float32BufferAttribute(nor,3));b.setAttribute('color',new T.Float32BufferAttribute(col,3));const m=new T.Mesh(b,mat);m.castShadow=m.receiveShadow=true;const g=new T.Group();g.add(m);shade?.(g);scene.add(g);return g};
   const B=(w,h,d)=>new T.BoxGeometry(w,h,d),box=(c,d)=>{const l=[[B(2.3,2.2,4.4),0,1.2,0,c]];for(let z=-2;z<=2;z+=.5)for(const s of [-1,1])l.push([B(.06,2.1,.16),s*1.17,1.2,z,d]);for(const s of [-1,1])for(const e of [-1,1])l.push([B(.16,2.36,.16),s*1.12,1.18,e*2.16,0x2c3338]);l.push([B(.05,1.9,.05),-.04,1.2,2.23,0x2c3338],[B(.05,1.9,.05),.04,1.2,2.23,0x2c3338]);return mesh(l)};
   const tank=()=>mesh([[new T.CylinderGeometry(1,1,3.2,20).rotateX(Math.PI/2),0,1.35,0,0x2f86c9],[new T.CylinderGeometry(1.03,1.03,.12,20).rotateX(Math.PI/2),0,1.35,.9,0xffffff],[new T.CylinderGeometry(1.03,1.03,.12,20).rotateX(Math.PI/2),0,1.35,-.9,0xffffff],[B(2,.5,.25),0,.25,1,0x2c3338],[B(2,.5,.25),0,.25,-1,0x2c3338]]);
   const pal=()=>mesh([[B(2,.16,2),0,.1,0,0x9b7446],[B(.9,.8,.9),-.48,.58,-.48,0xb98b56],[B(.9,.8,.9),.48,.58,-.48,0xc39a66],[B(.9,.8,.9),-.48,.58,.48,0xc39a66],[B(.9,.8,.9),.48,.58,.48,0xb98b56],[B(1,.75,1),0,1.36,0,0xd9b078],[B(1.94,.05,.08),0,1,0,0x2f7a3a],[B(.08,.05,1.94),0,1,0,0x2f7a3a]]);
   crates=[{kind:'crate',name:'Sea container',g:box(0xd8541f,0xb8430f),h:2.35,r:2.6,mass:3000},{kind:'crate',name:'Water tank',g:tank(),h:2.4,r:2.2,mass:3500},{kind:'crate',name:'Boxes',g:pal(),h:1.75,r:1.8,mass:900}];for(const c of crates){c.pos=c.g.position;c.yaw=0;c.world=(m,o)=>c.g.localToWorld(o.set(...m));c.place=(x,r,yw)=>{c.g.position.copy(x);c.g.quaternion.copy(r);c.yaw=yw;c.g.updateMatrixWorld(true)};c.base=0;c.pts=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,z])=>[x*c.r*.36,c.h,z*c.r*(c.h>2?.62:.4)]);c.g.visible=false}}
  const o=P.root.position;let n=0;
  crates.forEach((c,i)=>{if(c===load||falling.some(f=>f.o===c)||c.g.visible&&c.g.position.distanceTo(o)<260)return;
   for(let k=0;k<24;k++){const an=yaw+.6+i*2.1+k*.55,d=26+k*1.7,x=o.x+Math.sin(an)*d,z=o.z+Math.cos(an)*d,g=under(x,z,o.y);if(g.water||!free(x,z,g.y,3.5))continue;if(crates.some(b=>b!==c&&b.g.visible&&b.g.position.distanceToSquared(t2.set(x,g.y,z))<64))continue;c.g.position.set(x,g.y,z);c.yaw=an;c.g.rotation.set(0,an,0);c.g.visible=true;c.g.updateMatrixWorld(true);n++;break}
   if(!n&&c.g.position.distanceTo(o)>=260)c.g.visible=false});return n}
 const topOf=o=>t2.copy(o.pos).setY(o.pos.y+o.h);
 function nearest(){let b=null,bd=1e9;for(const o of [...things(),...(crates||[]).filter(c=>c.g.visible)]){if(o===load||falling.some(f=>f.o===o))continue;const d=Math.hypot(o.pos.x-a.x,o.pos.z-a.z);if(o===freed){if(d<o.r+9)continue;freed=null}if(d<bd&&d<40&&o.pos.y+o.h<a.y-1){bd=d;b=o}}if(b)b.d=bd;return b}
 const put=(o,at,yw,lean)=>{q2.setFromAxisAngle(UP,yw);if(lean)q2.premultiply(q.setFromUnitVectors(UP,lean));t2.set(0,o.h,0).applyQuaternion(q2);o.place(from.copy(at).sub(t2),q2,yw)};
 const api={
  get out(){return !!last},get load(){return load},get target(){return target},get ground(){return ground},get crates(){return crates},falling,
  /** what the button does now */
  get label(){return !last?'WINCH':load?'RELEASE':target&&target.d<Math.max(3.5,target.r)?'HOOK UP':'WINCH IN'},
  /** numbers for the flight model */
  get flight(){return last?{loaded:!!load,strain:load?strain(load.mass):1,minAgl:load?load.h+(load.base||0)+WINCH.gap:target&&target.d<target.r+6?target.h+(target.base||0)+WINCH.gap-1:0,steer:!load&&target&&target.d<16?[target.pos.x-a.x,target.pos.z-a.z]:null}:null},
  lower(P,state,free,yw){last={P,state};freed=null;yaw=yw;anchor();p.copy(a).setY(a.y-.6);v.set(0,0,0);len=.8;want=3;group();const n=cargo(P,free);toast(n?'Winch down. Fly over a vehicle, a parked plane or a crate':'Winch down. Fly over something to lift',3200)},
  grab(){if(!target)return false;const o=target;if(a.y-topOf(o).y>WINCH.reach){toast('Come lower: the cable is '+WINCH.reach+' metres long',2200);return false}
   load=o;o.take?.();p.copy(topOf(o));v.set(0,0,0);yaw=o.yaw;len=Math.max(a.distanceTo(p)+.2,WINCH.gap);want=Math.min(len,WINCH.rest);floorT=0;target=null;toast(o.name+' hooked up. Push the lever up'+(strain(o.mass)<.6?'\nThis one is heavy: it climbs slowly':''),2800);return true},
  /** lets go: sets it down, or drops it (with a parachute from higher up) */
  release(now){if(!load)return;const o=load,g=under(o.pos.x,o.pos.z,p.y-o.h+3),h=p.y-o.h-(o.base||0)-g.y;load=null;freed=o;ground=false;
   if(now||h<1.2){settle(o,g,yaw);toast(o.name+(g.water?'':' set down'),1500)}
   else{const f={o,p:p.clone(),v:v.clone(),yaw,c:null};if(h>WINCH.chuteFrom)f.c=chute(Math.max(2.4,Math.min(9,o.r*1.1)));falling.push(f);toast(f.c?'Parachute!':o.name+' let go',1500)}
   want=3;len=Math.min(len,8)},
  stow(now){if(load)api.release(now);last=null;target=null;if(rig){rig.g.visible=rig.ring.visible=false}},
  /** with the flight model, sixty times a second */
  step(dt){if(!last)return;anchor();
   if(load){len+=clamp(want-len,-2.6*dt,1.5*dt);if((floorT-=dt)<=0){floorT=p.y-load.h-floor>20?.2:.05;floor=under(p.x,p.z,p.y-load.h+2).y+(load.base||0)}
    const s=swing(p,v,a,av,len,floor+load.h,dt);ground=s.ground;if(ground&&!s.tight)want=Math.max(want,Math.min(WINCH.reach,a.distanceTo(p)));else if(!ground)want=WINCH.rest;
    if(!ground){let d=last.yaw-yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw+=d*Math.min(1,dt*.7)}}
   else{if((scan-=dt)<=0){scan=.2;target=nearest();const g=under(a.x,a.z,a.y);floor=target&&target.d<target.r+3?target.pos.y+target.h:g.y;want=clamp(a.y-floor-1.1,2,WINCH.reach)}
    len+=clamp(want-len,-9*dt,9*dt);swing(p,v,a,av,len,-9,dt);v.multiplyScalar(Math.exp(-dt*1.5))}},
  /** once a picture */
  draw(dt){for(let i=falling.length;i--;){const f=falling[i],o=f.o;f.v.y=f.c?Math.max(f.v.y-G*dt*.8,-WINCH.chuteFall):f.v.y-G*dt;if(f.c&&f.v.y<-WINCH.chuteFall)f.v.y=-WINCH.chuteFall;const k=Math.exp(-dt*(f.c?.6:.1));f.v.x*=k;f.v.z*=k;f.p.addScaledVector(f.v,dt);const g=under(f.p.x,f.p.z,f.p.y-o.h+3);
     if(f.p.y-o.h-(o.base||0)<=g.y){falling.splice(i,1);settle(o,g,f.yaw);if(f.c)f.c.removeFromParent();continue}
     put(o,f.p,f.yaw,null);if(f.c)f.c.position.copy(f.p).setY(f.p.y+f.c.scale.x*1.1)}
   if(!last)return;anchor(true);const R=group(),P0=dp.copy(p).add(shift);R.g.visible=true;
   if(load){t1.copy(a).sub(p).normalize();const lean=ground?null:t1.clone().lerp(UP,.45).normalize();put(load,P0,yaw,lean);R.hook.position.copy(P0).setY(P0.y+1.25);const m=load.pts;for(let i=0;i<4;i++){R.sling[i].visible=true;stretch(R.sling[i],from.copy(R.hook.position).setY(R.hook.position.y-.35),load.world(m[i],new T.Vector3()))}}
   else{R.hook.position.copy(P0);for(const s of R.sling)s.visible=false}
   stretch(R.cable,a,from.copy(R.hook.position).setY(R.hook.position.y+.2));
   R.ring.visible=!!target;if(target){const g=target.pos.y-(target.base||0);R.ring.position.set(target.pos.x,g+.12,target.pos.z);R.ring.scale.setScalar(target.r+.6)}}
 };
 // the flight model runs in steps of its own; the picture may show the aircraft a little earlier, and the load with it
 function anchor(picture){const s=last.state();a.set(0,-1.2,-.4).applyQuaternion(s.q).add(s.pos);av.copy(s.vel);last.yaw=s.yaw;if(picture){shift.copy(last.P.root.position).sub(s.pos);a.add(shift)}}
 return api;
}
