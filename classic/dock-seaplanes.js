// The seaplanes tied up at the docks of the seaplane terminal: our own floatplane as instances of two shapes in one small file.
// Nothing is loaded before somebody comes near, and far away nothing is drawn.
const NEAR=150,FAR=3600,REST=1.86;
// white, band, stripe
const hue=l=>l.map(h=>[16,8,0].map(s=>(((h>>s&255)/255+.055)/1.055)**2.4)),PAINT=[hue([0xf4f6f5,0x0a4aa3,0x35b8b1]),hue([0xf4f6f5,0x0a4aa3,0x35b8b1]),hue([0xe9e6da,0x12858a,0xf0b429]),hue([0xeceae6,0x7d1a2c,0xd9a441])];
export function dockSeaplanes({THREE:T,scene,berths,datum,blockMeshes,airportWalk,load}){
 const g=new T.Group();g.name='Dock_Seaplanes';g.visible=false;scene.add(g);
 const list=berths.map((p,i)=>({x:p.X-datum.X,z:p.Z-datum.Z,y:(p.Y||0)-datum.Y+REST,yaw:Math.PI-p.hdg,paint:PAINT[p.livery%4],ph:i*2.4}));
 const c=new T.Vector3();for(const p of list)c.add(new T.Vector3(p.x,0,p.z));c.divideScalar(list.length||1);const reach=Math.max(0,...list.map(p=>Math.hypot(p.x-c.x,p.z-c.z)));
 // what planes, boats and people bump into: the body, the wing and the two floats, never drawn
 {const P=[],I=[],m=new T.Matrix4(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1);
  for(const p of list){m.compose(new T.Vector3(p.x,p.y,p.z),q.setFromAxisAngle(up,p.yaw),one);
   for(const [cx,cy,cz,w,h,d] of [[0,0,-.2,1.6,1.8,9.6],[0,1.15,-.6,19.4,.3,2],[0,2.2,-8.9,.3,3,2],[1.85,-1.7,-.5,1,1.2,9.2],[-1.85,-1.7,-.5,1,1.2,9.2]]){const b=new T.BoxGeometry(w,h,d).translate(cx,cy,cz).applyMatrix4(m),n=P.length/3;P.push(...b.attributes.position.array);I.push(...[...b.index.array].map(i=>i+n));b.dispose();}}
  if(I.length){const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(P,3));b.setIndex(I);b.computeVertexNormals();b.computeBoundingSphere();b.computeBoundsTree?.();
   const hit=new T.Mesh(b,new T.MeshBasicMaterial({visible:false}));hit.name='Dock_Seaplanes_Solid';hit.updateMatrixWorld(true);scene.add(hit);blockMeshes.push(hit);airportWalk.push(hit);}}
 let state=0,parts=null;
 async function build(){
  const file=(await load('models/DockSeaplane.glb')).scene;file.updateMatrixWorld(true);
  const skin=new T.MeshStandardMaterial({name:'DockSeaplane',roughness:.42,metalness:.04,side:T.DoubleSide});
  skin.onBeforeCompile=sh=>{
   sh.vertexShader='attribute vec4 color;attribute vec3 pA,pB,pC;varying vec4 vC;varying vec3 vA,vB,vD,vP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vC=color;vA=pA;vB=pB;vD=pC;vP=position;');
   sh.fragmentShader='varying vec4 vC;varying vec3 vA,vB,vD,vP;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 own=vC.rgb;
   if(vC.a>.9){float s=-vP.z*.55+(vP.y-.2)*-.9-2.4;own=s>.42?vB:s>.12?vD:vA;}   // a slanting band over the tail
   else if(vC.a>.4)own=vB;else if(vC.a>.15)own=vA;
   diffuseColor.rgb=own;`);};skin.customProgramCacheKey=()=>'dock-seaplane-2';
  parts=['Near','Far'].map((name,l)=>{const src=file.getObjectByName(name),q=src.geometry.clone().applyMatrix4(src.matrixWorld);
   for(const n of ['pA','pB','pC'])q.setAttribute(n,new T.InstancedBufferAttribute(new Float32Array(list.length*3),3));
   const m=new T.InstancedMesh(q,skin,list.length);m.count=0;m.frustumCulled=false;m.castShadow=!l;m.receiveShadow=true;g.add(m);src.geometry.dispose();return m;});
  state=2;
 }
 const m4=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),v=new T.Vector3(),one=new T.Vector3(1,1,1);
 function update(cam,time,wave=.2){
  const d=Math.max(0,Math.hypot(cam.x-c.x,cam.z-c.z)-reach);
  if(!list.length||d>FAR){g.visible=false;return;}
  if(!state){if(d<1500){state=1;build().catch(x=>{state=3;console.warn('Dock seaplanes',x);});}return;}
  if(state!==2)return;g.visible=true;const h=Math.min(.5,Math.max(0,wave));let n=[0,0];
  for(const p of list){const near=Math.hypot(cam.x-p.x,cam.y-p.y,cam.z-p.z)<NEAR?0:1,j=n[near]++;
   e.set(.03*h*Math.sin(time*1.1+p.ph),p.yaw,.042*h*Math.sin(time*1.45+p.ph*1.7));m4.compose(v.set(p.x,p.y+h*.12*Math.sin(time*1.3+p.ph*.6),p.z),q.setFromEuler(e),one);
   parts[near].setMatrixAt(j,m4);['pA','pB','pC'].forEach((a,i)=>{parts[near].geometry.attributes[a].setXYZ(j,...p.paint[i]);});}
  parts.forEach((m,i)=>{m.count=n[i];m.visible=n[i]>0;m.instanceMatrix.needsUpdate=true;for(const a of ['pA','pB','pC'])m.geometry.attributes[a].needsUpdate=true;});
 }
 return {group:g,list,update,get ready(){return state===2;}};
}
