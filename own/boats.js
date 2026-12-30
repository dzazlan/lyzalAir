// Water that remembers: waves and foam left behind by whatever moves on it, worked out on the card in a square of 256 m round the nearest mover. And a small dhoni to try it with.
import * as THREE from '../lib/three.module.js';
import {WAKE,BOAT} from './shaders.js';
const {sin,cos,PI,min,max,hypot,atan2,round}=Math,N=512,CELL=.5;

export function createWake({R,U}){
  const mk=()=>new THREE.WebGLRenderTarget(N,N,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false});let a=mk(),b=mk();
  const u={uOld:{value:null},uShift:{value:new THREE.Vector2()},uMid:{value:new THREE.Vector2()},uM:{value:Array.from({length:6},()=>new THREE.Vector4(0,0,0,0))},uD:{value:Array.from({length:6},()=>new THREE.Vector4())}},g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,vertexShader:WAKE.vert,fragmentShader:WAKE.frag,depthTest:false,depthWrite:false}));m.frustumCulled=false;const sc=new THREE.Scene();sc.add(m);const cam=new THREE.Camera();
  const mid=new THREE.Vector2(1e9,1e9);let left=0;U.uWakeBox.value.set(0,0,0);
  // movers: [{x, z, vx, vz, hdg, len, wid, push}] in the world's own metres
  const step=(dt,movers,eye)=>{const near=movers.map(o=>[hypot(o.x-eye.x,o.z-eye.z),o]).filter(q=>q[0]<1500).sort((p,q)=>p[0]-q[0]).slice(0,6).map(q=>q[1]);if(!near.length){if(mid.x<1e8){mid.set(1e9,1e9);U.uWakeBox.value.z=0}return}
    left=min(left+dt,.05);const old=R.getRenderTarget(),ac=R.autoClear;R.autoClear=false;
    // the square runs along with the first mover; most of it lies behind him, where the wake is
    const f=near[0],sp=hypot(f.vx,f.vz),bx=f.x-(sp>.5?f.vx/sp:0)*52,bz=f.z-(sp>.5?f.vz/sp:0)*52;
    if(hypot(mid.x-f.x,mid.y-f.z)>400){for(const t of[a,b]){R.setRenderTarget(t);R.setClearColor(0,0);R.clear()}mid.set(round(bx/CELL)*CELL,round(bz/CELL)*CELL)}
    while(left>=1/60){left-=1/60;const nx=round((mid.x+(bx-mid.x)*.03)/CELL)*CELL,nz=round((mid.y+(bz-mid.y)*.03)/CELL)*CELL,q=hypot(bx-mid.x,bz-mid.y)>16;u.uShift.value.set(q?nx-mid.x:0,q?nz-mid.y:0).divideScalar(N*CELL);if(q)mid.set(nx,nz);u.uMid.value.copy(mid);
      for(let i=0;i<6;i++){const o=near[i];if(o){const v=hypot(o.vx,o.vz);u.uM.value[i].set(o.x-o.vx*left,o.z-o.vz*left,sin(o.hdg),-cos(o.hdg));u.uD.value[i].set(o.len,o.wid,min(v/6,2.2)*(o.push??1),v)}else u.uD.value[i].set(0,0,0,0)}
      u.uOld.value=a.texture;R.setRenderTarget(b);R.render(sc,cam);[a,b]=[b,a]}
    R.setRenderTarget(old);R.autoClear=ac;U.tWake.value=a.texture;U.uWakeBox.value.set(mid.x-N*CELL/2,mid.y-N*CELL/2,1/(N*CELL))};
  return{step}}

// ---------- the dhoni: 11 m, white with a blue line, the bow curved high as they are built here
export function createDhoni({U,scene}){
  const P=[],K=[],I=[],L=11,add=(x,y,z,c)=>{P.push(x,y,z);K.push(...c);return P.length/3-1},WHITE=[.80,.80,.76],BLUE=[.03,.17,.36],DECK=[.40,.27,.15],DARK=[.05,.06,.07],ROOF=[.74,.76,.74];
  const grid=(nu,nv,f,col,flip)=>{const id=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const p=f(i/nu,j/nv);id.push(add(...p,typeof col==='function'?col(i/nu,j/nv,p):col))}for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=i*(nv+1)+j,b=a+nv+1,q=[id[a],id[a+1],id[b],id[b+1]];flip?I.push(q[0],q[2],q[1],q[1],q[2],q[3]):I.push(q[0],q[1],q[2],q[1],q[3],q[2])}};
  // z runs from the stern (+) to the bow (-)
  const half=t=>1.38*Math.pow(max(0,sin(PI*(.16+.84*t)*1.0)),.62)*(t<.93?1:1),top=t=>.85+.16*(1-t)+1.35*max(0,t-.72)**1.6*6.2,zed=(t,v)=>L*(.5-t)-(t>.8?(t-.8)*2.2*v:0),keel=t=>-.45+.95*max(0,t-.78)*1.6;
  for(const s of[-1,1])grid(26,8,(t,v)=>{const y=keel(t)+(top(t)-keel(t))*v,w=half(t)*Math.pow(v,.42)*(.80+.20*v);return[s*w,y,zed(t,v)]},(t,v)=>v>.80&&v<.93?BLUE:v<.30?[.35,.08,.05]:WHITE,s<0);
  grid(20,4,(t,v)=>[half(t*.9)*.90*(v*2-1),.48,zed(t*.9,.6)],DECK,false);
  const boxy=(x,y,z,w,h,d,c)=>{for(const[ax,s]of[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]])grid(1,1,(a,b)=>{const q=[0,0,0],i=(ax+1)%3,j=(ax+2)%3,e=[w/2,h/2,d/2];q[ax]=s*e[ax];q[i]=(a*2-1)*e[i];q[j]=(b*2-1)*e[j];return[x+q[0],y+q[1],z+q[2]]},c,s>0)};
  for(const x of[-.95,.95])for(const z of[-1.6,.6,2.9])boxy(x,1.35,z,.07,1.8,.07,WHITE);grid(6,6,(a,b)=>[(a*2-1)*1.22,2.30+.16*(1-(a*2-1)**2),-2.0+b*5.3],ROOF,true);grid(6,6,(a,b)=>[(a*2-1)*1.22,2.24+.16*(1-(a*2-1)**2),-2.0+b*5.3],[.5,.5,.48],false);
  boxy(0,.75,3.7,.9,.6,.8,DARK);for(const z of[-1.2,.2,1.6])boxy(0,.72,z,1.9,.10,.42,[.52,.36,.20]);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setAttribute('aC',new THREE.BufferAttribute(new Float32Array(K),3));g.setIndex(I);const flat=g.toNonIndexed();flat.computeVertexNormals();
  const m=new THREE.Mesh(flat,new THREE.ShaderMaterial({uniforms:U,vertexShader:BOAT.vert,fragmentShader:BOAT.frag,side:THREE.DoubleSide}));m.rotation.order='YXZ';m.renderOrder=1.6;m.frustumCulled=false;scene.add(m);return m}
// its round: down one side of the blue basin and back up the other
export function roundOf(points){const c=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal'),len=c.getLength();c.arcLengthDivisions=600;return{len,at:s=>{const t=((s/len)%1+1)%1,p=c.getPointAt(t),d=c.getTangentAt(t);return{X:p.x,Z:p.z,hdg:atan2(d.x,-d.z)}}}}
