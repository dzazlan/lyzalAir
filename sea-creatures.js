// Eagle rays and blacktip sharks in the lagoons: a handful, each its own size, only near the camera and only over shallow water.
// One shape and one small picture each, drawn as instances; the swimming is done in the vertex shader. Nothing is fetched before the first lagoon is close.
import * as THREE from './lib/three.module.js';
const TAU=Math.PI*2,FAR=210,HIGH=170;
// size: wing span of a ray, length of a shark (m). v: cruising speed. beat: strokes a second. deep: water they like
const KIND={ray:{n:3,size:[1.2,3],v:[.55,1.1],beat:.42,deep:[1.3,11],turn:.22},shark:{n:4,size:[1.1,2.3],v:[.7,1.4],beat:.85,deep:[.75,9],turn:.45}};
const SWIM={ // a: x strokes so far, y how strong, z lean into the turn
 ray:'{float a=abs(p.x)*2.,f=a*a;p.y+=f*(.17*aSw.y*sin(aSw.x-a*1.0)-.05);p.x*=1.-.10*f*aSw.y*abs(cos(aSw.x-a));p.x+=aSw.z*.5*max(0.,p.z)*max(0.,p.z);if(p.z>.25)p.y+=.10*(p.z-.25)*sin(aSw.x*.5-p.z*5.);}',
 shark:'{float t=p.z+.5,b=(.012+.075*t*t)*aSw.y,s=sin(aSw.x-t*4.2);p.x+=b*s+aSw.z*(t-.35)*(t-.35)*.55*sign(t-.35);n.x+=n.z*b*4.*cos(aSw.x-t*4.2);}'};
export function creatures(ctx,rnd){
 const V=ctx.view,ch={},M=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(0,0,0,'YXZ'),P=new THREE.Vector3(),S=new THREE.Vector3();
 let state=0,sets=null,wait=0;const all=[];
 // water one may swim in: shallow, near enough to land to be a lagoon or reef flat, off the beach
 const fit=(X,Z,k)=>{ctx.chart.at(X,Z,ch);return ch.lvl<2&&ch.sd<-7&&ch.depth>k.deep[0]&&ch.depth<k.deep[1]};
 async function load(){state=1;
  const [J,B]=await Promise.all([ctx.json('assets/life/creatures.json'),ctx.bin('assets/life/creatures.bin')]);
  sets=Object.entries(KIND).map(([name,k])=>{const e=J[name],g=new THREE.BufferGeometry(),q=new Int16Array(B,e.p,e.n*3),p=new Float32Array(e.n*3);for(let i=0;i<p.length;i++)p[i]=q[i]/32767*e.s;
   g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(B,e.m,e.n*3).slice(),3,true));g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(B,e.u,e.n*2).slice(),2,true));g.setIndex(new THREE.BufferAttribute(new Uint16Array(B,e.x,e.i).slice(),1));
   const sw=new THREE.InstancedBufferAttribute(new Float32Array(k.n*3),3);sw.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aSw',sw);
   const m=new THREE.InstancedMesh(g,ctx.std({double:true,rough:.55,spec:.03,map:ctx.tex(`assets/life/${name}.webp`,{flipY:false,aniso:2}),vhead:'attribute vec3 aSw;',vobj:SWIM[name],srf:name==='shark'?'s.alb=pow(s.alb,vec3(.80))*1.45;':'s.alb=s.alb*1.9+vec3(.012,.018,.022);'}),k.n);m.name='Lagoon_'+name;m.frustumCulled=false;m.visible=false;m.count=0;ctx.scene.add(m);return{name,k,m,sw}});state=2}
 // one more, somewhere round the camera and not right in front of the eyes
 const spawn=s=>{for(let t=0;t<7;t++){const a=rnd()*TAU,d=32+rnd()*110,X=V.X+Math.sin(a)*d,Z=V.Z-Math.cos(a)*d;if(!fit(X,Z,s.k))continue;
   const u=rnd(),z=s.k.size[0]+(s.k.size[1]-s.k.size[0])*u*u;all.push({s,X,Z,h:rnd()*TAU,w:0,goal:0,v:0,v0:s.k.v[0]+(s.k.v[1]-s.k.v[0])*rnd(),z,ph:rnd()*TAU,y:-.6,lay:rnd(),age:0,t:rnd()*4,scare:0});return}};
 const step=(c,dt)=>{const k=c.s.k,dx=c.X-V.X,dz=c.Z-V.Z,near=Math.hypot(dx,dz);c.age+=dt;
  // somebody in the water or low above it: away from there
  if(near<5.5&&V.Y<4&&c.scare<=0){c.scare=2.6;c.goal=Math.atan2(dx,-dz)+(rnd()-.5)*.8}c.scare-=dt;
  if((c.t-=dt)<0){c.t=1.1+rnd()*.5;
   if(c.scare<=0)c.goal=c.h+(rnd()-.5)*(rnd()<.2?2.6:.9);
   if(rnd()<.1)c.lay=rnd();
   // the way ahead must stay in the right water: the first heading that does
   const ok=h=>fit(c.X+Math.sin(h)*7,c.Z-Math.cos(h)*7,k)&&fit(c.X+Math.sin(h)*14,c.Z-Math.cos(h)*14,k);
   if(!ok(c.goal))for(const a of[.6,-.6,1.2,-1.2,1.9,-1.9,2.6,-2.6,3.14])if(ok(c.h+a)){c.goal=c.h+a;break}
   ctx.chart.at(c.X,c.Z,ch);c.d=ch.lvl<2&&ch.sd<-2?ch.depth:0}
  let e=Math.atan2(Math.sin(c.goal-c.h),Math.cos(c.goal-c.h));const run=c.scare>0?2.6:1,w=Math.max(-1,Math.min(1,e*1.6))*k.turn*run;c.w+=(w-c.w)*Math.min(1,dt*2.2);c.h+=c.w*dt;
  const v=c.v0*run*Math.sqrt(c.z/1.3);c.v+=(v-c.v)*Math.min(1,dt*1.5);c.X+=Math.sin(c.h)*c.v*dt;c.Z-=Math.cos(c.h)*c.v*dt;c.ph+=TAU*k.beat*(run>1?2.1:.75+.35*c.v0)/Math.sqrt(c.z/1.3)*dt;
  // between the surface and the bed; a shark over the flats sometimes shows its fin
  const body=c.z*(c.s.name==='shark'?.13:.12),low=-(c.d||1)+body+.12,high=c.s.name==='shark'&&c.lay>.8?-c.z*.105:-body-.28,y=Math.max(low,Math.min(high,high+(Math.max(low,-3.2)-high)*Math.min(1,c.lay*1.1)));c.y+=(y-c.y)*Math.min(1,dt*.35);
  return near<FAR&&c.d!==0};
 return dt=>{const off=globalThis.LZ_SEALIFE===false||V.Y>HIGH;
  if(off){if(all.length){all.length=0;for(const s of sets||[])s.m.visible=false}return}
  if((wait-=dt)<0){wait=.45;
   if(!state){for(let t=0;t<5;t++){const a=rnd()*TAU,d=rnd()*130;if(fit(V.X+Math.sin(a)*d,V.Z-Math.cos(a)*d,KIND.ray)){load().catch(e=>{state=3;console.warn('Sea creatures',e)});break}}}
   else if(state===2)for(const s of sets)if(all.filter(c=>c.s===s).length<s.k.n)spawn(s)}
  if(state!==2)return;dt=Math.min(dt,.1);
  for(let i=all.length;i--;)if(!step(all[i],dt))all.splice(i,1);
  for(const s of sets){let n=0;for(const c of all)if(c.s===s){const z=c.z*Math.min(1,c.age/1.5);E.set(0,-c.h,-c.w*(s.name==='ray'?.9:.25));Q.setFromEuler(E);s.m.setMatrixAt(n,M.compose(P.set(c.X-ctx.org.X,c.y,c.Z-ctx.org.Z),Q,S.setScalar(z)));s.sw.setXYZ(n,c.ph%(TAU*2),c.scare>0?1.5:1,-c.w*.9);n++}
   s.m.count=n;s.m.visible=n>0;if(n){s.m.instanceMatrix.needsUpdate=true;s.sw.needsUpdate=true}}
 }}
