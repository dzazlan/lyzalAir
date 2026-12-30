// Everything people built on the islands, from the map's own lists (cells.js, vec): villages, roads, jetties, water villas, breakwaters, boats. In squares of 320 m: simple bodies as far as one can see them, whole houses close by.
import * as THREE from '../lib/three.module.js';
import {Build,house,boat} from './town.js';
import {BUILT,ROAD} from './looks.js';
import {TOWNSHADE,MOORED,TOWN} from './shaders.js';
import {lampMat,lamps} from './lamps.js';
const {sin,cos,PI,max,min,hypot,atan2,floor,ceil,abs,round,sqrt}=Math,S=320,T=10240,clamp=(x,a,b)=>min(b,max(a,x));
const PLAIN=0,WALL=1,TIN=2,CONCRETE=3,GLASS=4,PAVE=5,THATCH=6,PLANK=7,BAND=8,BALCONY=9,METAL=10;
export const M={PLAIN,WALL,TIN,CONCRETE,GLASS,PAVE,THATCH,PLANK,BAND,BALCONY,METAL,HIYAA:11};
export const ROOFS=[[.40,.41,.41],[.215,.23,.245],[.055,.15,.30],[.055,.17,.125],[.30,.055,.035],[.38,.185,.125],[.18,.10,.065],[.32,.285,.22]];house.roof=ROOFS;
export const PAINTS=[[.50,.50,.47],[.53,.50,.42],[.40,.48,.49],[.50,.42,.35],[.43,.49,.40],[.52,.52,.51],[.48,.43,.45],[.36,.43,.48]];
const hash=(x,z)=>{let n=Math.imul(floor(x*5)|0,374761393)+Math.imul(floor(z*5)|0,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296},H16=THREE.DataUtils.toHalfFloat;
/** a Build as a mesh with small vertices, kept on the graphics card only */
export function pack(B){const n=B.p.length/3,g=new THREE.BufferGeometry(),C=new Uint16Array(n*4),U=new Uint16Array(n*2),N=new Int8Array(n*4);for(let i=0;i<n*4;i++)C[i]=H16(B.c[i]);for(let i=0;i<n*2;i++)U[i]=H16(clamp(B.u[i],-6e4,6e4));for(let i=0;i<n;i++)for(let k=0;k<3;k++)N[i*4+k]=round(B.n[i*3+k]*127);
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(B.p),3));g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('aC',new THREE.Float16BufferAttribute(C,4));g.setAttribute('uv',new THREE.Float16BufferAttribute(U,2));g.setIndex(new THREE.BufferAttribute(n>65535?new Uint32Array(B.i):new Uint16Array(B.i),1));g.computeBoundingSphere();
  const free=function(){this.array=null};for(const a in g.attributes)g.attributes[a].onUpload(free);g.index.onUpload(free);return g}
/** strips and areas on the ground: position, kind, half width, length, uv */
export class Flat{constructor(){this.p=[];this.r=[];this.u=[];this.i=[]}
  strip(q,hw,kind,len=0,at,step=9){let run=0;const D=[];for(let e=0;e+3<q.length;e+=2){const x=q[e],z=q[e+1],dx=q[e+2]-x,dz=q[e+3]-z,l=hypot(dx,dz);if(l<.3)continue;const n=max(1,ceil(l/step));for(let k=0;k<n;k++)D.push([x+dx*k/n,z+dz*k/n,run+l*k/n,dx/l,dz/l]);run+=l;D.end=[q[e+2],q[e+3],run,dx/l,dz/l]}if(!D.end)return;D.push(D.end);let o=-1;
    D.forEach((d,i)=>{const a=D[max(0,i-1)],b=d;let tx=a[3]+b[3],tz=a[4]+b[4],m=hypot(tx,tz);if(m<.3){tx=b[3];tz=b[4];m=1}tx/=m;tz/=m;const c=max(.45,tx*b[3]+tz*b[4]),w=hw/c;const k=this.p.length/3;for(const s of[-1,1]){const x=d[0]-tz*w*s,z=d[1]+tx*w*s;this.p.push(x,at(x,z),z);this.r.push(kind,hw,len);this.u.push(d[2],s*hw)}if(o>=0)this.i.push(o,k,o+1,o+1,k,k+1);o=k})}
  area(rings,kind,at,hw=99){const V=rings.map(r=>{const o=[];for(let i=0;i<r.length;i+=2)o.push(new THREE.Vector2(r[i],r[i+1]));if(o.length>1&&o[0].distanceTo(o[o.length-1])<.05)o.pop();return o});if(V[0].length<3)return;const t=THREE.ShapeUtils.triangulateShape(V[0],V.slice(1)),k=this.p.length/3;for(const r of V)for(const v of r){this.p.push(v.x,at(v.x,v.y),v.y);this.r.push(kind,hw,0);this.u.push(v.x,0)}for(const q of t)this.i.push(k+q[0],k+q[1],k+q[2])}
  geometry(ox=0,oz=0){for(let i=0;i<this.p.length;i+=3){this.p[i]-=ox;this.p[i+2]-=oz}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('aR',new THREE.BufferAttribute(new Float32Array(this.r),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(this.u),2));g.setIndex(this.i);g.computeBoundingSphere();const f=function(){this.array=null};for(const a in g.attributes)g.attributes[a].onUpload(f);g.index.onUpload(f);return g}}
/** a boat at its mooring, as the driver of boats wants to know it */
export const berth=(A,i,X,Z,h,k,s)=>({X,Z,h,k,s,hide(on){A.array[i*4+3]=on?0:s;A.needsUpdate=true}});
export const roadMat=U=>new THREE.ShaderMaterial({uniforms:U,vertexShader:ROAD.vert,fragmentShader:ROAD.frag,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-4});
export const builtMat=U=>new THREE.ShaderMaterial({uniforms:U,vertexShader:BUILT.vert,fragmentShader:BUILT.frag,side:THREE.DoubleSide});
export const shadeMat=(U,g=1.5)=>new THREE.ShaderMaterial({uniforms:U,vertexShader:TOWNSHADE.vert.replace('float g=1.5;',`float g=${g.toFixed(2)};`),fragmentShader:TOWNSHADE.frag,side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8});

// ---------- the simple bodies
export function pitched(B,x,z,A,w,d,y0,y1,rise,o,col,mat,rc,rm,hip,sd){const C=cos(A),Q=sin(A),P=(i,y,j)=>[x+C*i-Q*j,y,z+Q*i+C*j],W=w/2,D=d/2,E=[[-W,D],[W,D],[W,-D],[-W,-D]];
  for(let k=0;k<4;k++){const a=E[k],b=E[(k+1)%4],l=k%2?d:w;B.face(P(a[0],y0,a[1]),P(b[0],y0,b[1]),P(b[0],y1,b[1]),P(a[0],y1,a[1]),col,mat,[[0,0],[l,0],[l,y1-y0],[0,y1-y0]],sd)}
  const e=y1-.08,t=e+rise,k=hip?max(.2,W-D*.9):W+o,f=W+o,sl=hypot(D+o,rise),a1=P(-f,e,D+o),a2=P(f,e,D+o),b1=P(-f,e,-D-o),b2=P(f,e,-D-o),r1=P(-k,t,0),r2=P(k,t,0);
  B.face(a1,a2,r2,r1,rc,rm,[[-f,sl],[f,sl],[k,0],[-k,0]],sd);B.face(b2,b1,r1,r2,rc,rm,[[-f,sl],[f,sl],[k,0],[-k,0]],sd);
  if(hip){const s2=hypot(f-k,rise),g=D+o;B.face(a2,b2,r2,null,rc,rm,[[-g,s2],[g,s2],[0,0]],sd);B.face(b1,a1,r1,null,rc,rm,[[-g,s2],[g,s2],[0,0]],sd)}
  else for(const s of[1,-1])B.face(P(s*W,y1,s*D),P(s*W,y1,-s*D),P(s*W,y1+rise*D/(D+o),0),null,col,PLAIN)}
const WOOD=[.17,.105,.065],TH=[[.20,.155,.10],[.16,.125,.085],[.235,.185,.12]];
/** one house: B its body, S (or null) what one only sees near by. h: x, z, width, length, heading, kind, storeys; ox, oz: the middle of the world; Y the ground */
function simple(B,S,h,ox,oz,Y){let[X,Z,w,d,a,t,fl]=h;const r=hash(X,Z),r2=hash(Z,X),sd=.05+.9*r;if(d>w){[w,d]=[d,w];a+=PI/2}const x=X-ox,z=Z-oz;
  const wc=PAINTS[floor(r*8)].map(c=>c*(.86+.2*r2)),rc=ROOFS[floor(r2*8)].map(c=>c*(.88+.24*r));
  if(t===6||t===7){const over=t===6,y=over?1.55:Y+.35,D=TH[floor(r2*3)],W=w*.80,L=d*.80,hh=y+2.75;   // a villa: a wooden house under thatch, over the water on stilts and with a deck
    if(over){B.box(x,z,a,w+1.6,d+1.6,y-.22,y,WOOD.map(c=>c*1.5),PLANK,PLANK,WOOD.map(c=>c*1.9),sd);if(S)for(let i=-1;i<=1;i++)for(const j of[-1,0,1]){const C=cos(a),Q=sin(a),u=i*w*.45,v=j*d*.45;S.pole(x+C*u-Q*v,z+Q*u+C*v,-2.6,y-.2,.14,[.20,.17,.13],PLAIN,5)}}else B.box(x,z,a,W+.6,L+.6,Y-.5,y,[.30,.28,.24],CONCRETE);
    pitched(B,x,z,a,W,L,y,hh,L*.46+.9,1.15,r<.6?WOOD.map(c=>c*2.1):[.50,.47,.40],WALL,D,THATCH,true,sd);if(over&&S){const C=cos(a),Q=sin(a),u=w*.5+1.4;S.box(x+C*u,z+Q*u,a,1.3,1.6,-.6,y-.5,WOOD.map(c=>c*1.7),PLANK)}return}
  if(t===5)return void house(B,S||B,[X,Z,a,clamp(w,11,26),clamp(d,11,26),5,1,0,0,133],ox,oz,Y);
  if(S&&t<5)return void house(B,S,[X,Z,a,w,d,w*d<30?1:t,fl,floor(r2*8),floor(r*8),round(r*997)],ox,oz,Y);
  if(t===8){B.box(x,z,a,w+.4,d+.4,Y-.6,Y+.2,[.25,.245,.235],CONCRETE);pitched(B,x,z,a,w,d,Y+.2,Y+5.4,d*.13+.3,.5,r<.5?[.44,.46,.46]:wc,METAL,r<.6?ROOFS[0]:rc,TIN,false,sd);return}
  const H=3.05,y1=Y+.35+fl*H;if(t===3){const C=cos(a),Q=sin(a),P=(i,y,j)=>[x+C*i-Q*j,y,z+Q*i+C*j],W=w/2,D=d/2,E=[[-W,D],[W,D],[W,-D],[-W,-D]],y0=Y-.4,yt=y1+.95;for(let k=0;k<4;k++){const p=E[k],q=E[(k+1)%4],l=k%2?d:w;B.face(P(p[0],y0,p[1]),P(q[0],y0,q[1]),P(q[0],yt,q[1]),P(p[0],yt,p[1]),wc,WALL,[[0,-.75],[l,-.75],[l,yt-Y-.35],[0,yt-Y-.35]],sd)}B.face(P(-W,y1+.1,D),P(W,y1+.1,D),P(W,y1+.1,-D),P(-W,y1+.1,-D),[.27,.27,.265],CONCRETE);return}
  pitched(B,x,z,a,w,d,Y-.3,y1,(d/2+.6)*(.46+.16*r),.6,wc,WALL,rc,TIN,t===2,sd)}

export function createPlaces({R,U,scene,at,map,origin,rocks,FAR=15000}){
  const mat=builtMat(U),road=roadMat(U),shade=shadeMat(U),mm=new THREE.ShaderMaterial({uniforms:U,vertexShader:MOORED.vert,fragmentShader:TOWN.frag,side:THREE.DoubleSide}),hulls=[],lampM=lampMat(U);
  const keep=o=>{o.userData.at=1;scene.add(o);return o},gone=o=>{if(!o)return;scene.remove(o);o.geometry.dispose()};
  const tiles=new Map();let last=0;const G=(X,Z)=>{const g=at(X,Z);return g.sd>-60&&g.y>.25?g.y:1.45};
  // a tile's lists, sorted into squares
  const open=(i,j,v)=>{const t={i,j,cells:new Map(),v,road:null,boats:null,todo:[]},cell=(x,z)=>{const a=floor(x/S),b=floor(z/S),k=a+'_'+b;let c=t.cells.get(k);if(!c)t.cells.set(k,c={X:(a+.5)*S,Z:(b+.5)*S,H:[],L:[],far:null,near:null,off:null});return c};
    for(const h of v.H)cell(h[0],h[1]).H.push(h);t.solid=new Map();for(const h of v.H){const k=floor(h[0]/40)*8192+floor(h[1]/40);(t.solid.get(k)||t.solid.set(k,[]).get(k)).push(h)}
    for(const w of v.W)if(w.t>=10)for(let e=0;e+3<w.p.length;e+=2){const q=w.p.slice(e,e+4),l=hypot(q[2]-q[0],q[3]-q[1]);if(l<.4)continue;const n=ceil(l/240);for(let k=0;k<n;k++){const a=k/n,b=(k+1)/n,x0=q[0]+(q[2]-q[0])*a,z0=q[1]+(q[3]-q[1])*a,x1=q[0]+(q[2]-q[0])*b,z1=q[1]+(q[3]-q[1])*b;cell((x0+x1)/2,(z0+z1)/2).L.push([x0,z0,x1,z1,w.t,max(1.6,w.w)])}}
    t.todo=[...t.cells.values()];return t};
  const DECK=1.35;
  const lines=(B,St,c)=>{for(const[x0,z0,x1,z1,t,w]of c.L){const x=(x0+x1)/2-origin.X,z=(z0+z1)/2-origin.Z,l=hypot(x1-x0,z1-z0),a=atan2(z1-z0,x1-x0),stone=w>5.5;
      if(t===10){if(stone)B.box(x,z,a,l+w*.2,w,-3,1.42,[.27,.262,.245],CONCRETE,PAVE,[.30,.292,.275]);else{B.box(x,z,a+PI/2,w,l+w*.4,DECK-.22,DECK,WOOD.map(q=>q*1.5),PLANK,PLANK,[.30,.215,.145],.3);if(St)for(let s=2;s<l;s+=5)for(const k of[-1,1])St.pole(x0-origin.X+cos(a)*s-sin(a)*w*.42*k,z0-origin.Z+sin(a)*s+cos(a)*w*.42*k,-2.8,DECK-.1,.12,[.19,.16,.12],PLAIN,5)}}
      else if(t===11){const C=cos(a),Q=sin(a),W=max(2.2,w/2),P=(i,y,j)=>[x+C*i-Q*j,y,z+Q*i+C*j],m=l/2+1;const gr=[.20,.195,.185];B.face(P(-m,-1.2,W+1.6),P(m,-1.2,W+1.6),P(m,1.25,W*.45),P(-m,1.25,W*.45),gr,CONCRETE);B.face(P(m,-1.2,-W-1.6),P(-m,-1.2,-W-1.6),P(-m,1.25,-W*.45),P(m,1.25,-W*.45),gr,CONCRETE);B.face(P(-m,1.25,W*.45),P(m,1.25,W*.45),P(m,1.25,-W*.45),P(-m,1.25,-W*.45),gr,CONCRETE)}
      else{B.box(x,z,a,l+1,max(5,w),2.6,3.4,[.36,.36,.35],CONCRETE,PLAIN,[.085,.086,.09]);for(let s=0;s<l;s+=22)B.box(x0-origin.X+cos(a)*s,z0-origin.Z+sin(a)*s,a,1.2,max(4,w*.8),-5,2.7,[.34,.34,.33],CONCRETE)}}};
  const far=c=>{const B=new Build();for(const h of c.H)simple(B,null,h,origin.X,origin.Z,G(h[0],h[1]));lines(B,null,c);if(!B.p.length){c.far=1;return}const m=new THREE.Mesh(pack(B),mat);m.renderOrder=.8;c.far=keep(m)};
  const near=c=>{const B=new Build(),St=new Build(),Wa=new Build(),Ws=new Build();for(const h of c.H)simple(h[5]===6?Wa:B,h[5]===6?Ws:St,h,origin.X,origin.Z,G(h[0],h[1]));lines(Wa,Ws,c);c.near=[];/* what stands over the water throws no flat shade on its own deck */for(const[b,sh]of[[B,1],[St,1],[Wa,0],[Ws,0]])if(b.p.length){const m=new THREE.Mesh(pack(b),mat);m.renderOrder=.8;keep(m);c.near.push(m);if(sh){const s=new THREE.Mesh(m.geometry,shade);s.renderOrder=1.25;s.frustumCulled=true;s.userData.shade=1;keep(s);c.near.push(s)}}
    // boulders on the breakwaters
    const X=[],Q=[];for(const[x0,z0,x1,z1,t,w]of c.L)if(t===11){const l=hypot(x1-x0,z1-z0),ux=(x1-x0)/l,uz=(z1-z0)/l;let s=hash(x0,z0)*1e4|0;const r=()=>(s=(s*48271+11)%2147483647)/2147483647;for(let k=0,n=l*3.2;k<n;k++){const a=r()*l,b=(r()*2-1)*(w/2+1.3),q=1-abs(b)/(w/2+1.5);X.push(x0+ux*a-uz*b-origin.X,-.35+q*1.5,z0+uz*a+ux*b-origin.Z,.55+.7*r());Q.push(r()*6.28,r(),r()<.6?0:3,0)}}
    c.off=X.length?rocks.add({X:new Float32Array(X),Q:new Float32Array(Q)}):null};
  const less=c=>{const g=new Set();for(const m of c.near||[]){scene.remove(m);g.add(m.geometry)}g.forEach(q=>q.dispose());c.near=null;c.off?.();c.off=null};
  const KIND={0:0,1:1,3:4,4:5,5:4},ways=t=>{const F=new Flat();for(const w of t.v.W){if(w.t<2)F.strip(w.p,max(w.t?.8:1.9,w.w/2),w.t===0&&w.w>6.4?2:w.t,0,G,8);else if(KIND[w.t]!==undefined&&w.t<10)F.area([[...w.p]],KIND[w.t],G)}
    if(!F.i.length){t.road=1;return}const m=new THREE.Mesh(F.geometry(origin.X,origin.Z),road);m.renderOrder=1.05;t.road=keep(m)};
  const fleet=t=>{t.moor=[];const L=[[],[],[],[]];for(const w of t.v.W)if(w.t===10){const n=w.p.length,x=w.p[n-2],z=w.p[n-1],dx=x-w.p[n-4],dz=z-w.p[n-3],l=hypot(dx,dz),r=hash(x,z);if(l<14||r>.42)continue;const k=r<.17?0:r<.36?1:2,s=r*50%1<.5?1:-1,o=w.w/2+(k===2?3.4:2.5),X=x-dx/l*8-dz/l*o*s,Z=z-dz/l*8+dx/l*o*s,g=at(X,Z);if(g.sd>-3||g.depth<.7)continue;L[k].push([X-origin.X,Z-origin.Z,atan2(dx,-dz),.95+.1*r,r])}
    t.boats=[];L.forEach((q,k)=>{if(!q.length)return;const s=hulls[k]??=boat(k),g=new THREE.InstancedBufferGeometry();g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);g.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array(q.flatMap(b=>b.slice(0,4))),4));g.setAttribute('iT',new THREE.InstancedBufferAttribute(new Float32Array(q.map(b=>b[4])),1));g.instanceCount=q.length;const m=new THREE.Mesh(g,mm);m.frustumCulled=false;m.renderOrder=1.5;t.boats.push(keep(m));q.forEach((b,i)=>t.moor.push(berth(g.attributes.iB,i,b[0]+origin.X,b[1]+origin.Z,b[2],k,b[3])))})};
  const glow=t=>{const all=[];for(const[k,step,up,size]of[[0,34,5.6,1],[1,46,3.4,.55],[10,26,2.2,.42]]){const g=lamps(t.v.W.filter(w=>w.t===k).map(w=>w.p),step,origin,G,up,size);if(g){const m=new THREE.Points(g,lampM);m.renderOrder=1.7;m.frustumCulled=true;all.push(keep(m))}}t.glow=all};
  const shut=t=>{for(const m of t.glow||[])gone(m);for(const c of t.cells.values()){less(c);if(c.far&&c.far!==1)gone(c.far)}if(t.road&&t.road!==1)gone(t.road);for(const m of t.boats||[]){scene.remove(m);m.geometry.index=null;for(const a of Object.keys(m.geometry.attributes))if(a[0]!=='i')m.geometry.deleteAttribute(a);m.geometry.dispose()}};
  let wait=0;
  // is there a street, a yard or an apron here?
  const box_=w=>{if(!w.b){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<w.p.length;i+=2){a=min(a,w.p[i]);c=max(c,w.p[i]);b=min(b,w.p[i+1]);d=max(d,w.p[i+1])}w.b=[a,b,c,d]}return w.b};
  const paved=(X,Z)=>{const t=tiles.get(floor(X/T)+'_'+floor(Z/T));if(!t)return false;for(const w of t.v.W){if(w.t>=10||w.t===5)continue;const q=w.p,b=box_(w),h=w.t<2?max(1.9,w.w/2)+.6:0;if(X<b[0]-h||X>b[2]+h||Z<b[1]-h||Z>b[3]+h)continue;
    if(w.t<2){for(let i=0;i+3<q.length;i+=2){const x=q[i],z=q[i+1],dx=q[i+2]-x,dz=q[i+3]-z,k=clamp(((X-x)*dx+(Z-z)*dz)/(dx*dx+dz*dz||1),0,1);if(hypot(X-x-dx*k,Z-z-dz*k)<h)return true}}
    else{let o=false;for(let i=0,j=q.length-2;i<q.length;j=i,i+=2)if((q[i+1]>Z)!==(q[j+1]>Z)&&X<(q[j]-q[i])*(Z-q[i+1])/(q[j+1]-q[i+1])+q[i])o=!o;if(o)return true}}return false};
  return{tiles,mat,road,paved,moored:(X,Z,r)=>{const o=[];for(const t of tiles.values())for(const m of t.moor||[])if(abs(m.X-X)<r&&abs(m.Z-Z)<r&&hypot(m.X-X,m.Z-Z)<r)o.push(m);return o},stats:()=>({places:tiles.size,near:[...tiles.values()].reduce((n,t)=>n+[...t.cells.values()].filter(c=>c.near).length,0)}),
    update(cam,vx=0,vz=0){const X=cam.x+origin.X,Z=cam.z+origin.Z,now=performance.now(),alt=cam.y;
      if(now-wait>400){wait=now;const r=FAR;for(let j=floor((Z-r)/T);j<=floor((Z+r)/T);j++)for(let i=floor((X-r)/T);i<=floor((X+r)/T);i++){const k=i+'_'+j;if(tiles.has(k))continue;const v=map.vec(i,j);if(v)tiles.set(k,open(i,j,v))}
        for(const[k,t]of tiles)if(max(abs((t.i+.5)*T-X),abs((t.j+.5)*T-Z))>T/2+r+5000){shut(t);tiles.delete(k)}}
      // one piece of work at a time, the nearest first
      let best=null,bd=1e9,what=0;const nearR=clamp(620-alt*.9,0,560);
      for(const t of tiles.values()){for(const c of t.cells.values()){const d=max(0,hypot(c.X-X,c.Z-Z)-S*.6);if(c.near&&d>nearR+190)less(c);if(!c.near&&d<nearR&&alt<520&&c.far){if(d<bd){bd=d;best=c;what=1}}else if(!c.far&&d<FAR&&d+300<bd){bd=d+300;best=c;what=2}
          if(c.far&&c.far!==1)c.far.visible=!c.near&&d<FAR;if(c.near)for(const m of c.near)if(m.userData.shade)m.visible=d<420&&U.uSun.value.y>.05}
        if(U.uNight.value>.02&&!t.glow&&t.road)glow(t);if(t.glow)for(const m of t.glow)m.visible=U.uNight.value>.02;
        const td=max(0,max(abs((t.i+.5)*T-X),abs((t.j+.5)*T-Z))-T/2);if(!t.road&&td+400<bd){bd=td+400;best=t;what=3}else if(!t.boats&&td<4000&&td+600<bd){bd=td+600;best=t;what=4}if(t.boats)for(const m of t.boats)m.visible=td<5200}
      if(best&&now-last>(what===1?90:24)){last=now;[0,near,far,ways,fleet][what](best);last=performance.now()}},
    /** is there a house at a place, metres over the sea */
    hit(X,Y,Z){const t=tiles.get(floor(X/T)+'_'+floor(Z/T));if(!t)return false;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const[x,z,w,d,a,k,fl]of t.solid.get(floor(X/40+i)*8192+floor(Z/40+j))||[]){const dx=X-x,dz=Z-z,c=cos(a),s=sin(a);if(abs(c*dx+s*dz)>w/2+.3||abs(c*dz-s*dx)>d/2+.3)continue;if(Y<(k===6?5:k===8?7:1.8+fl*3.05+1.2)&&Y>(k===6?1.5:-1))return true}return false},
    /** the height of a jetty or a villa's deck there, or null */
    deck(X,Z){const t=tiles.get(floor(X/T)+'_'+floor(Z/T));if(!t)return null;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const c=t.cells.get(floor(X/S)+i+'_'+(floor(Z/S)+j));if(!c)continue;for(const[x0,z0,x1,z1,k,w]of c.L){const dx=x1-x0,dz=z1-z0,l=hypot(dx,dz),u=((X-x0)*dx+(Z-z0)*dz)/l,v=((X-x0)*-dz+(Z-z0)*dx)/l;if(u>-w*.2&&u<l+w*.2&&abs(v)<w/2+.1)return k===10?(w>5.5?1.42:DECK):k===11?1.25:3.4}}return null}}}
