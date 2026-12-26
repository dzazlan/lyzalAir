// The seaplanes tied up at the docks of the seaplane terminal: Kandu's own Twin Otter (by apo), drawn as instances of its two coarse shapes.
// One picture set at half size for all of them, nothing is loaded before somebody comes near, and far away nothing is drawn.
import {packedTexture,rawPicture,seaplaneFiles,decodePart,alongside,KANDU_PAINT} from './kandu-visuals.js?v=10.15.0';
const NEAR=190,FAR=3600,REST=2.55;
// white, band, stripe (linear colours). Most of them wear the paint of the flying one
const OWN=[[.80,.805,.79],[.004,.079,.128],[.80,.145,.045]],hue=l=>l.map(h=>[16,8,0].map(s=>(((h>>s&255)/255+.055)/1.055)**2.4)),PAINT=[OWN,OWN,hue([0xe9e6da,0x12858a,0xf0b429]),hue([0xeceae6,0x7d1a2c,0xd9a441])];
export function dockSeaplanes({THREE:T,scene,berths,datum,blockMeshes,airportWalk}){
 const g=new T.Group();g.name='Dock_Seaplanes';g.visible=false;scene.add(g);
 const list=berths.map((p,i)=>({x:p.X-datum.X,z:p.Z-datum.Z,y:(p.Y||0)-datum.Y+REST,yaw:Math.PI-p.hdg,paint:PAINT[p.livery%4],ph:i*2.4}));
 const c=new T.Vector3();for(const p of list)c.add(new T.Vector3(p.x,0,p.z));c.divideScalar(list.length||1);const reach=Math.max(0,...list.map(p=>Math.hypot(p.x-c.x,p.z-c.z)));
 // what planes, boats and people bump into: the body, the wing and the two floats, never drawn
 {const P=[],I=[],m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1);
  for(const p of list){m.compose(new T.Vector3(p.x,p.y,p.z),q.setFromAxisAngle(up,p.yaw),one);
   for(const [cx,cy,cz,w,h,d] of [[0,-.15,.9,1.6,1.7,9.8],[0,1.02,-.05,19.8,.3,2],[0,2,-8.6,.3,3,2],[1.95,-2.45,-.3,1,1.1,10],[-1.95,-2.45,-.3,1,1.1,10]]){const b=new T.BoxGeometry(w,h,d).translate(cx,cy,cz).applyMatrix4(m),n=P.length/3;P.push(...b.attributes.position.array);I.push(...[...b.index.array].map(i=>i+n));b.dispose();}}
  if(I.length){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(P,3));b.setIndex(I);b.computeVertexNormals();b.computeBoundingSphere();b.computeBoundsTree?.();
   const hit=new T.Mesh(b,new T.MeshBasicMaterial({visible:false}));hit.name='Dock_Seaplanes_Solid';hit.updateMatrixWorld(true);scene.add(hit);blockMeshes.push(hit);airportWalk.push(hit);}}
 let state=0,parts=null;
 async function build(){
  const [meta,blob,a,b,liv]=await Promise.all([...seaplaneFiles(),
   packedTexture(T,'assets/plane/a_col1.webp',{max:512}),packedTexture(T,'assets/plane/b_col1.webp',{max:512}),rawPicture(T,'assets/plane/livery1.webp')]);
  let buf=await blob.arrayBuffer();
  const whole=(lod,mat)=>{const m=meta.mesh.find(m=>m.lod===lod&&m.mat===mat),P=[],N=[],U=[],I=[];
   meta.bones.forEach((n,k)=>{const q=decodePart(T,meta,buf,m,k);if(!q)return;const o=meta.piv?.[n]?.[0]||[0,0,0],s=P.length/3,A=q.attributes;for(let i=0;i<A.position.count;i++)P.push(A.position.getX(i)-o[0],A.position.getY(i)+o[1],A.position.getZ(i)-o[2]);N.push(...A.normal.array);U.push(...A.uv.array);for(const i of q.index.array)I.push(i+s);q.dispose();});
   const r=new T.BufferGeometry();r.setAttribute('position',new T.Float32BufferAttribute(P,3));r.setAttribute('normal',new T.Float32BufferAttribute(N,3));r.setAttribute('uv',new T.Float32BufferAttribute(U,2));r.setIndex(I);return r;};
  const skin=new T.MeshStandardMaterial({name:'DockSeaplane',map:a,roughness:.48,metalness:.06}),floats=new T.MeshStandardMaterial({name:'DockSeaplaneFloats',map:b,color:0xe1e6e5,roughness:.56});
  skin.onBeforeCompile=sh=>{sh.uniforms.kanduLivery={value:liv};
   sh.vertexShader='attribute float az;attribute vec3 pA,pB,pC;varying float vAz;varying vec3 vA,vB,vC;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vAz=az;vA=pA;vB=pB;vC=pC;');
   sh.fragmentShader='uniform sampler2D kanduLivery;varying float vAz;varying vec3 vA,vB,vC;\n'+KANDU_PAINT+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   diffuseColor.rgb*=kanduPaintAt(texture2D(kanduLivery,vMapUv),vAz,vA,vB,vC);`);};skin.customProgramCacheKey=()=>'dock-seaplane-1';
  parts=[2,3].map(l=>['skA','skB'].map(k=>{const q=whole(l,k);if(k==='skA')alongside(T,q);if(k==='skA')for(const n of ['pA','pB','pC'])q.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(list.length*3),3));
   const m=new T.InstancedMesh(q,k==='skA'?skin:floats,list.length);m.count=0;m.frustumCulled=false;m.castShadow=l===2;m.receiveShadow=true;g.add(m);return m;}));
  buf=null;state=2;
 }
 const m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),v=new T.Vector3(),one=new T.Vector3(1,1,1);
 function update(cam,time,wave=.2){
  const d=Math.max(0,Math.hypot(cam.x-c.x,cam.z-c.z)-reach);
  if(!list.length||d>FAR){g.visible=false;return;}
  if(!state){if(d<1500){state=1;build().catch(x=>{state=3;console.warn('Dock seaplanes',x);});}return;}
  if(state!==2)return;g.visible=true;const h=Math.min(.5,Math.max(0,wave));let n=[0,0];
  for(const p of list){const near=Math.hypot(cam.x-p.x,cam.y-p.y,cam.z-p.z)<NEAR?0:1,j=n[near]++;
   e.set(.03*h*Math.sin(time*1.1+p.ph),p.yaw,.042*h*Math.sin(time*1.45+p.ph*1.7));m4.compose(v.set(p.x,p.y+h*.12*Math.sin(time*1.3+p.ph*.6),p.z),q.setFromEuler(e),one);
   for(const m of parts[near])m.setMatrixAt(j,m4);['pA','pB','pC'].forEach((a,i)=>{parts[near][0].geometry.attributes[a].setXYZ(j,...p.paint[i]);});}
  parts.forEach((s,i)=>{for(const m of s){m.count=n[i];m.visible=n[i]>0;m.instanceMatrix.needsUpdate=true;}for(const a of ['pA','pB','pC'])s[0].geometry.attributes[a].needsUpdate=true;});
 }
 return {group:g,list,update,get ready(){return state===2;}};
}
