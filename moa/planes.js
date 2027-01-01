// Aircraft, their paint, and the vehicles of the apron.
import * as THREE from 'three';
import {Kit,patch,hex,bldMat} from './kit.js?v=4';
import {W} from './world.js?v=4';
export const NAMES={'A350-1000':'Airbus A350-1000','A330-200':'Airbus A330-200','A320':'Airbus A320','B737-10':'Boeing 737-10','ATR72-600':'ATR 72-600','Dash8-300':'Dash 8-300','TwinOtter':'DHC-6 Twin Otter'};
const RAD={'A350-1000':3.05,'A330-200':2.82,'A320':2.07,'B737-10':1.95,'ATR72-600':1.43,'ATR42-600':1.43,'Dash8-200':1.35,'A321':2.07,'Legacy650':1.12,'B787-9':2.79,'Dash8-300':1.35,'TwinOtter':1};
import {AIRLINE as LIV} from './airlines.js?v=4';
export const airline=l=>LIV[l];
function sheet(L,type,h){const[zmin,zmax,ymin,ymax]=h.liv,H=ymax-ymin,len=zmax-zmin,R=RAD[type],c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d'),Y=y=>(ymax-y)/H*256,X=m=>m/len*1024; // X: metres from the nose
  for(const s of[0,1]){g.save();g.beginPath();g.rect(0,s*256,1024,256);g.clip();g.fillStyle=L.base;g.fillRect(0,s*256,1024,256);g.translate(0,s*256);
    const side=f=>{g.save();if(s){g.translate(1024,0);g.scale(-1,1)}f();g.restore()};
    side(()=>{g.fillStyle=L.acc;g.beginPath();g.moveTo(X(len*.60),256);g.quadraticCurveTo(X(len*.74),Y(-R*.2),X(len*.80),Y(R*.9));g.lineTo(X(len*.86),0);g.lineTo(1024,0);g.lineTo(1024,256);g.fill();
      g.fillStyle=L.tail;g.beginPath();g.moveTo(X(len*.66),256);g.quadraticCurveTo(X(len*.78),Y(-R*.1),X(len*.83),Y(R*.9));g.lineTo(X(len*.885),0);g.lineTo(1024,0);g.lineTo(1024,256);g.fill();
      g.fillStyle=L.tail;g.fillRect(0,Y(-R*.62),X(len*.7),256)});
    g.restore()}
  return c}
let H,BUF,LZ;const geos={},mats={};
export function setFleet(head,buf,imgs){H=head;BUF=buf;LZ=imgs}
function geo(type,part){const k=type+part;if(geos[k])return geos[k];const q=H[type].parts[part],g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int16Array(BUF,q.p,q.v*4),4),3,0,false));g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(BUF,q.n,q.v*4),4),3,0,true));
  g.setAttribute('paint',new THREE.BufferAttribute(new Uint8Array(BUF,q.c,q.v*4),4,true));g.setIndex(new THREE.BufferAttribute(q.w===2?new Uint16Array(BUF,q.x,q.i):new Uint32Array(BUF,q.x,q.i),1));g.computeBoundingSphere();g.userData.shared=1;return geos[k]=g}
function mat(type,liv){const k=type+liv;if(mats[k])return mats[k];const L=LIV[liv],t=new THREE.Texture(liv==='lz'&&LZ[type]?LZ[type]:sheet(L,type,H[type]));t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=8;t.needsUpdate=true;
  const m=patch(new THREE.MeshStandardMaterial({roughness:.36,metalness:0,side:THREE.DoubleSide}),{key:'pl',uniforms:{sheet:{value:t},bx:{value:new THREE.Vector4(...H[type].liv)},qs:{value:H[type].q},nac:{value:new THREE.Color(L.nac)}},
    vd:'attribute vec4 paint;varying vec4 vP;varying vec3 vO;varying float vS;uniform float qs;',vb:'vP=paint;vO=position*qs;vS=normal.x;',
    fd:'varying vec4 vP;varying vec3 vO;varying float vS;uniform sampler2D sheet;uniform vec4 bx;uniform vec3 nac;',
    fb:`vec3 c0=vP.rgb*vP.rgb;float sd=abs(vS)>.12?sign(vS):sign(vO.x);vec2 uv=vec2((bx.y-vO.z)/(bx.y-bx.x),clamp((bx.w-vO.y)/(bx.w-bx.z),.002,.998)*.5);if(sd<0.)uv=vec2(1.-uv.x,uv.y+.5);vec3 sk=textureGrad(sheet,uv,dFdx(vec2(vO.z,vO.y))/(bx.y-bx.x),dFdy(vec2(vO.z,vO.y))/(bx.y-bx.x)).rgb;
      diffuseColor.rgb=vP.a>.9?sk*.93:vP.a>.3?nac*.93:min(c0,vec3(.86));rgh=max(max(c0.r,c0.g),c0.b)<.035?.12:.36;
      if(vP.a<.3&&max(c0.r,c0.b)<.035&&vO.z>bx.x+4.)glow+=vec3(1.,.78,.5)*night*.35*step(.35,h21(floor(vec2(vO.z*1.9,sd+3.))));`});m.userData.fleet=1;return mats[k]=m}
export const dim=type=>{const h=H[type];return{nose:h.liv[1],tail:-h.liv[0],gear:-h.low}};
const ROT={};
export function plane(type,liv){const h=H[type],g=new THREE.Group(),m=mat(type,liv),body=new THREE.Group();body.position.y=-h.low;g.add(body);g.userData={type,liv,spin:[],body};
  for(const n in h.parts){const o=new THREE.Mesh(geo(type,n),m);o.scale.setScalar(h.q);o.position.set(...h.parts[n].o);o.castShadow=o.receiveShadow=true;o.renderOrder=20;o.customDepthMaterial=undefined;body.add(o);if(n!=='body')g.userData.spin.push(o)}
  return g}
// floats for the Twin Otter
function floats(){const k=new Kit(),c=hex('#f2f2ee');for(const s of[-1,1]){const x=s*1.55,G=[];for(const[z,w,t,b]of[[5.1,.06,.25,.1],[4.6,.3,.38,-.25],[3.4,.44,.42,-.5],[0,.46,.42,-.62],[-.6,.46,.42,-.45],[-3.4,.34,.4,-.2],[-4.6,.08,.36,.05]])G.push(Array.from({length:9},(_,j)=>{const a=j/8*6.2832;return[x+Math.cos(a)*w,(t+b)/2+Math.sin(a)*(t-b)/2,z]}));k.skin(G,c,7,true);
    k.box(x-.47,.0,-2,x+.47,.08,2.4,hex('#1d6fb8'));for(const z of[1.7,-.9])for(const e of[0,1])k.beam(x,z,s*.75,z-(e?.9:0),.1,.35,1.75,c);k.box(x-.05,.1,-4.9,x+.05,.95,-4.5,hex('#1d6fb8'))}k.beam(-1.5,1.7,1.5,1.7,.09,.5,.6,c);k.beam(-1.5,-.9,1.5,-.9,.09,.5,.6,c);return k.geo()}
let FG;export function seaplane(liv){const g=plane('TwinOtter',liv);FG??=Object.assign(floats(),{userData:{shared:1}});const f=new THREE.Mesh(FG,bldMat);f.castShadow=true;f.renderOrder=20;f.position.y=-.1;g.add(f);g.userData.body.position.y=2.15;return g}
export function seaplanes(spots,liv){const g=new THREE.Group(),h=H.TwinOtter,m=mat('TwinOtter',liv);FG??=Object.assign(floats(),{userData:{shared:1}});const A=new THREE.Matrix4(),B=new THREE.Matrix4();const mk=(ge,ma,f)=>{const o=new THREE.InstancedMesh(ge,ma,spots.length);spots.forEach((s,i)=>{A.makeRotationY(s[2]).setPosition(s[0],-1.9,s[1]);o.setMatrixAt(i,A.multiply(f(i)))});o.castShadow=o.receiveShadow=true;o.renderOrder=20;o.computeBoundingSphere();g.add(o)};
  for(const n in h.parts){const o=h.parts[n].o;mk(geo('TwinOtter',n),m,i=>B.makeRotationZ(n==='body'?0:i*1.3).scale(new THREE.Vector3(h.q,h.q,h.q)).setPosition(o[0],o[1]+2.15,o[2]))}mk(FG,bldMat,()=>B.makeTranslation(0,-.1,0));return g}

// ---------- vehicles: front to +z, standing at the origin
const wh=(k,x,z,r=.45)=>{for(const s of[-1,1])k.wheel(s*x,r,z,r,.3)};
const cab=(k,w,z0,z1,h,c)=>{k.box(-w,.5,z0,w,1.5,z1,c);k.box(-w*.94,1.5,z0+.1,w*.94,h,z1-.35,W.glass,7,c);k.box(-w*.9,.7,z1,-w*.55,.95,z1+.06,W.lamp,4);k.box(w*.55,.7,z1,w*.9,.95,z1+.06,W.lamp,4);k.box(-.25,h,z0+.3,.25,h+.22,z0+.6,[1,.45,.02],4)};
export const V={
  tug(k){k.box(-1.35,.35,-3.2,1.35,1.35,3.2,W.yellow);k.box(-1.2,1.35,.2,1.2,2.2,1.9,W.glass,7,W.white);k.box(-1.36,.35,-3.25,1.36,.6,3.25,W.dark);wh(k,1.15,2.1,.6);wh(k,1.15,-2.1,.6);k.box(-.25,2.2,.8,.25,2.45,1.1,[1,.45,.02],4);k.box(-.1,.5,3.2,.1,.65,6.5,W.yellow)},
  bags(k){k.box(-.75,.35,-1.3,.75,1.05,1.4,W.white);k.box(-.7,1.05,-1.1,.7,1.9,-.1,W.glass,7,W.teal);wh(k,.7,.9,.38);wh(k,.7,-.8,.38);for(let i=0;i<3;i++){const z=-4-i*3.7;k.box(-.85,.5,z-1.5,.85,.68,z+1.5,W.dark);for(const a of[-1,1])for(const b of[-1,1])k.box(a*.82-.04,.68,z+b*1.45-.04,a*.82+.04,2.1,z+b*1.45+.04,W.steel);k.box(-.9,2.1,z-1.55,.9,2.18,z+1.55,W.teal);const C=['#8c3b2e','#2f4a66','#3d3f42','#b98d3f','#55704a'];for(let j=0;j<6;j++)k.box(-.7+(j%2)*.72,.7,z-1.3+(j>>1)*.9,-.06+(j%2)*.72,1.15+((i+j)%3)*.28,z-.55+(j>>1)*.9,hex(C[(i*2+j)%5]));wh(k,.75,z+1,.27);wh(k,.75,z-1,.27);k.box(-.04,.45,z+1.5,.04,.55,z+2.3,W.dark)}},
  fuel(k){cab(k,1.25,3,5.2,2.7,W.white);k.box(-1.2,.7,-5.2,1.2,1,2.9,W.dark);const C=hex('#f1f1ee');const n=14,G=[-5.1,-4.8,2.3,2.6].map((z,i)=>Array.from({length:n+1},(_,j)=>{const a=j/n*6.2832,r=i%3?1:.8;return[Math.cos(a)*1.25*r,2+Math.sin(a)*.95*r,z]}));k.skin(G,C,0,true);k.box(-1.28,1.75,-4.6,1.28,2.1,2.2,W.red);wh(k,1.1,4);wh(k,1.1,-2.6);wh(k,1.1,-3.8)},
  cater(k){cab(k,1.25,2.7,4.7,2.6,W.white);k.box(-1.2,.7,-4,1.2,.95,2.6,W.dark);for(const s of[-1,1]){k.box(s*.9-.1,.95,-2.6,s*.9+.1,3.3,-2.3,W.steel);k.box(s*.9-.1,.95,.9,s*.9+.1,3.3,1.2,W.steel)}k.box(-1.3,3.3,-3.8,1.3,5.6,2.5,W.white);k.box(-1.31,4,-3.7,1.31,4.5,2.4,W.teal);k.box(-1.3,3.25,2.5,1.3,3.45,4.9,W.steel);wh(k,1.1,3.7);wh(k,1.1,-2.5)},
  stairs(k){k.box(-1.2,.45,-3.6,1.2,.9,3.4,W.white);k.box(-1.15,.9,1.9,-.1,2.1,3.3,W.glass,7,W.white);for(let i=0;i<14;i++)k.box(-.05,.9+i*.17,-3.6+i*.36,1.15,1.05+i*.17,-3.2+i*.36,W.steel);k.box(-.15,3.2,1.5,1.25,3.35,4.1,W.steel);for(const x of[-.15,1.2])k.quad([x,1.9,-3.5],[x,4.3,1.6],[x,4.4,1.6],[x,2.05,-3.5],W.yellow),k.quad([x,2.05,-3.5],[x,4.4,1.6],[x,4.3,1.6],[x,1.9,-3.5],W.yellow);k.box(-.2,5,1.3,1.3,5.15,4.1,W.teal);for(const x of[-.15,1.2])for(const z of[1.5,3.9])k.box(x-.04,3.3,z-.04,x+.04,5,z+.04,W.steel);wh(k,1.05,2.4);wh(k,1.05,-2.4)},
  bus(k){k.box(-1.45,.4,-6.6,1.45,1.25,6.6,W.teal);k.box(-1.45,1.25,-6.6,1.45,2.6,6.6,W.glass,7);k.box(-1.48,2.6,-6.65,1.48,3.05,6.65,W.white);for(const z of[-6,-3.3,-.6,2.1,4.8])for(const s of[-1,1])k.box(s*1.46-.03,1.2,z-.1,s*1.46+.03,2.6,z+.1,W.white);k.box(-.9,3.05,-3,.9,3.35,1,W.off);k.box(-1.3,.6,6.6,-.8,.85,6.66,W.lamp,4);k.box(.8,.6,6.6,1.3,.85,6.66,W.lamp,4);wh(k,1.3,4.4,.5);wh(k,1.3,-4,.5)},
  car(k){const C=hex('#14181b');k.box(-.95,.4,-2.5,.95,1.05,2.5,C);k.box(-.85,1.05,-1.9,.85,1.65,1.1,W.glass,7,C);k.box(-.9,.55,2.5,-.5,.75,2.55,W.lamp,4);k.box(.5,.55,2.5,.9,.75,2.55,W.lamp,4);wh(k,.85,1.55,.36);wh(k,.85,-1.5,.36)},
  van(k){cab(k,.95,-2.2,2.3,2.1,W.white);k.box(-.96,1,-2.2,.96,1.2,1.8,W.teal);wh(k,.85,1.5,.36);wh(k,.85,-1.4,.36)},
  follow(k){cab(k,.95,-2.2,2.3,1.95,W.yellow);for(let i=0;i<5;i++)k.box(-.97,.6,-2.2+i*.9,.97,1.4,-1.8+i*.9,W.black);k.box(-.8,2.1,-1,.8,2.6,-.85,[1,.5,.05],4);wh(k,.85,1.5,.36);wh(k,.85,-1.4,.36)},
  loader(k){k.box(-1.6,.45,-3.8,1.6,.95,4.2,W.yellow);k.box(-1.5,2.6,-3.6,1.5,2.85,1.6,W.steel);k.box(-1.6,2.8,-3.6,-1.45,3.3,4,W.yellow);k.box(1.45,2.8,-3.6,1.6,3.3,4,W.yellow);k.box(-1.3,2.85,-3.2,1.3,4.3,-1.6,W.steel);k.box(-1.5,2.6,2,1.5,2.85,4.2,W.steel);for(const z of[-3,0,3.2])for(const s of[-1,1])k.box(s*1.1-.1,.95,z-.1,s*1.1+.1,2.6,z+.1,W.dark);wh(k,1.4,3);wh(k,1.4,-2.6)},
  fire(k){cab(k,1.45,2.9,5.6,3.1,W.red);k.box(-1.45,.7,-5.4,1.45,3,2.9,W.red);k.box(-1.46,1.3,-5.3,1.46,1.55,5.5,W.white);k.cyl(0,3.6,3.1,3.6,.3,.25,W.steel,8);k.box(-.12,3.5,3.4,.12,3.75,5.8,W.steel);wh(k,1.25,3.9,.68);wh(k,1.25,-2,.68);wh(k,1.25,-3.9,.68)},
  gpu(k){k.box(-.8,.4,-1.4,.8,1.7,1.4,W.yellow);k.box(-.81,.8,-1,.81,1.3,1,W.dark);wh(k,.7,.8,.3);wh(k,.7,-.8,.3)},
  dhoni(k){const c=hex('#f3f3ee'),G=[];for(const[z,w,y]of[[-9,1.9,1.5],[-6,2.4,1.2],[0,2.6,1.1],[5,2,1.5],[8,1,2.3],[9.6,.15,3.4]])G.push([[-w,y,z],[-w*.9,.3,z],[0,-.7,z],[w*.9,.3,z],[w,y,z]]);k.skin(G,c,7,false);k.skin(G,c,7,true);const q=G.map(r=>[[r[0][0],r[0][1]-.25,r[0][2]],[r[4][0],r[4][1]-.25,r[4][2]]]);k.skin(q,W.wood,0,false);k.skin(q,W.wood,0,true);k.box(-2,1,-7.5,2,3.1,3,W.white,1);k.box(-2.3,3.1,-8.3,2.3,3.35,3.8,hex('#2a7fb0'))},
  ferry(k){const c=hex('#f5f6f5'),G=[];for(const[z,w,y]of[[-13,3,1.8],[0,3.3,1.9],[8,2.6,2.3],[13.5,.2,3.1]])G.push([[-w,y,z],[-w*.85,-.6,z],[0,-.9,z],[w*.85,-.6,z],[w,y,z]]);k.skin(G,hex('#14628c'),7,false);k.skin(G,hex('#14628c'),7,true);const q=G.map(r=>[[r[0][0],r[0][1],r[0][2]],[r[4][0],r[4][1],r[4][2]]]);k.skin(q,c,0,false);k.skin(q,c,0,true);k.box(-2.8,1.9,-12,2.8,4.3,7,c,1);k.box(-2.3,4.3,-3,2.3,6.3,5.5,c,1);k.box(-2.6,6.3,-9,2.6,6.5,6,c)}
};
const vg={};export function vehicle(n){if(!vg[n]){const k=new Kit();V[n](k);vg[n]=k.geo();vg[n].userData.shared=1}const m=new THREE.Mesh(vg[n],bldMat);m.castShadow=m.receiveShadow=true;m.renderOrder=20;return m}

// how far in front of its middle an aircraft has its nose wheel, read from the lowest points of the model
const GZ={};export function gearZ(type){if(GZ[type]!==undefined)return GZ[type];const h=H[type],q=h.parts.body,p=new Int16Array(BUF,q.p,q.v*4);let n=0,z=0,zx=-1e9;for(let i=0;i<q.v;i++){const y=p[i*4+1]*h.q+q.o[1],Z=p[i*4+2]*h.q+q.o[2];if(y<h.low+.35&&Z>0)zx=Math.max(zx,Z)}for(let i=0;i<q.v;i++){const y=p[i*4+1]*h.q+q.o[1],Z=p[i*4+2]*h.q+q.o[2];if(y<h.low+.35&&Z>zx-1.2){z+=Z;n++}}return GZ[type]=n&&zx>h.liv[1]*.3?z/n:h.liv[1]*.75}
// the tip of a wing: how far out, how high above the ground, how far forward
const TIP={};export function wingTip(type){if(TIP[type])return TIP[type];const h=H[type],q=h.parts.body,p=new Int16Array(BUF,q.p,q.v*4);let m=0;for(let i=1;i<q.v;i++)if(p[i*4]>p[m*4])m=i;return TIP[type]=[p[m*4]*h.q+q.o[0],p[m*4+1]*h.q+q.o[1]-h.low,p[m*4+2]*h.q+q.o[2]]}
