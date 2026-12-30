// Rocks of the reef side: round grey boulders, the broken brown ledge at the water's edge, rubble between them. Three shapes, one draw call each for every 100 m of shore.
import * as THREE from '../lib/three.module.js';
import {ROCK} from './shaders.js';
const {sin,cos,floor,hypot,abs,max,min}=Math;
const h3=(x,y,z)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1440662683)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
const noise=(x,y,z)=>{const i=floor(x),j=floor(y),k=floor(z),s=t=>t*t*(3-2*t),a=s(x-i),b=s(y-j),c=s(z-k),m=(p,q,t)=>p+(q-p)*t;return m(m(m(h3(i,j,k),h3(i+1,j,k),a),m(h3(i,j+1,k),h3(i+1,j+1,k),a),b),m(m(h3(i,j,k+1),h3(i+1,j,k+1),a),m(h3(i,j+1,k+1),h3(i+1,j+1,k+1),a),b),c)};
// a ball pushed in and out. faces: hard edges, as broken rock has them
function rock(detail,f,faces){let g=new THREE.IcosahedronGeometry(1,detail);const p=g.attributes.position,v=new THREE.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();f(v);p.setXYZ(i,v.x,v.y,v.z)}
  if(!faces){const key=new Map(),P=[],I=[];for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(4)).join();if(!key.has(k)){key.set(k,P.length/3);P.push(p.getX(i),p.getY(i),p.getZ(i))}I.push(key.get(k))}g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setIndex(I)}
  else g.deleteAttribute('uv');g.computeVertexNormals();return g}
const boulder=v=>{const n=noise(v.x*1.3+5,v.y*1.3,v.z*1.3)*.34+noise(v.x*3+9,v.y*3,v.z*3)*.10+.72;v.multiplyScalar(n);v.y=v.y*.74+.22};
const ledge=v=>{const a=noise(v.x*1.9+3,v.y*1.9+8,v.z*1.9),b=1-abs(noise(v.x*3.7,v.y*3.7+4,v.z*3.7)*2-1),c=h3(Math.round(v.x*97),Math.round(v.y*97),Math.round(v.z*97)),t=max(0,v.y),r=.60+.50*a+.10*(c-.5);v.x*=r*1.3;v.z*=r;v.y=v.y*(.26+.26*a)+t*(b*b*.55+c*.20)*.95};
const chip=v=>{const n=.62+.6*noise(v.x*1.9+1,v.y*1.9+2,v.z*1.9);v.multiplyScalar(n);v.y=v.y*.7+.18};
// square cut stone: a box with its corners a little off
const cut=()=>{const g=new THREE.BoxGeometry(1.3,1.0,1.15).toNonIndexed(),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=q=>.86+.22*h3(Math.round(x*3)+q,Math.round(y*3)+7,Math.round(z*3)+q*5);p.setXYZ(i,x*k(1),y*k(2)+.18,z*k(3))}g.deleteAttribute('uv');g.computeVertexNormals();return g};
const block=v=>{const m=max(abs(v.x),abs(v.y),abs(v.z));v.multiplyScalar(.55+.38/m*.9*(.8+.35*noise(v.x*1.7+4,v.y*1.7,v.z*1.7+2)));v.y=v.y*.72+.2};
export function createRocks({lite,U,scene}){
  const small=[rock(1,boulder,false),rock(1,ledge,true),rock(0,chip,true),rock(1,block,true),cut()],shapes=[rock(lite?3:5,boulder,false),rock(lite?3:5,ledge,true),rock(1,chip,true),rock(1,block,true),cut()],S=100,m=new THREE.ShaderMaterial({uniforms:U,vertexShader:ROCK.vert,fragmentShader:ROCK.frag});let list=[],total=0;
  const add=({X:X0,Q:Q0})=>{const n=X0.length/4,P=new Float32Array(n*4),Q=new Float32Array(n*4),sets=new Map(),own=[],keys=new Int32Array(n),order=new Uint32Array(n);for(let i=0;i<n;i++){keys[i]=(floor(X0[i*4+2]/S)*4096+floor(X0[i*4]/S))*8+Q0[i*4+2];order[i]=i}order.sort((a,b)=>keys[a]-keys[b]);
  for(let i=0;i<n;i++){const o=order[i]*4;for(let k=0;k<4;k++){P[i*4+k]=X0[o+k];Q[i*4+k]=Q0[o+k]}const c=keys[order[i]];let q=sets.get(c);if(!q)sets.set(c,q={a:i,b:i,k:Q[i*4+2]});q.b=i+1}
  for(const q of sets.values()){const iP=new THREE.InstancedBufferAttribute(P.subarray(q.a*4,q.b*4),4),iQ=new THREE.InstancedBufferAttribute(Q.subarray(q.a*4,q.b*4),4),mk=s=>{const g=new THREE.InstancedBufferGeometry();g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);g.setAttribute('iP',iP);g.setAttribute('iQ',iQ);g.instanceCount=q.b-q.a;return g},g=mk(shapes[q.k]),g2=mk(small[q.k]);
    let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=q.a;i<q.b;i++){x0=min(x0,P[i*4]);x1=max(x1,P[i*4]);z0=min(z0,P[i*4+2]);z1=max(z1,P[i*4+2])}const mid=new THREE.Vector3((x0+x1)/2,.5,(z0+z1)/2),r=hypot(x1-x0,z1-z0)/2+4;g.boundingSphere=g2.boundingSphere=new THREE.Sphere(mid,r);const o=new THREE.Mesh(g,m),o2=new THREE.Mesh(g2,m);o.renderOrder=o2.renderOrder=1.1;scene.add(o,o2);own.push({o,o2,mid,r,far:[620,520,75,620,1500][q.k]})}
  list.push(...own);total+=n;return()=>{const gone=new Set(own);list=list.filter(l=>!gone.has(l));for(const l of own){scene.remove(l.o,l.o2);for(const g of[l.o.geometry,l.o2.geometry]){g.index=null;for(const a of['position','normal'])g.deleteAttribute(a);g.dispose()}}total-=n}};
  const shift=(dx,dz)=>{for(const l of list){const a=l.o.geometry.attributes.iP,P=a.array;for(let i=0;i<P.length;i+=4){P[i]-=dx;P[i+2]-=dz}a.needsUpdate=true;l.mid.x-=dx;l.mid.z-=dz;for(const g of new Set([l.o.geometry.boundingSphere,l.o2.geometry.boundingSphere])){g.center.x=l.mid.x;g.center.z=l.mid.z}}};
  return{shift,get count(){return total},add,update:c=>{// close by the full shape, farther off one with a quarter of the faces
    for(const l of list){const D=l.mid.distanceTo(c)-l.r,near=D<(lite?14:45);l.o.visible=near;l.o2.visible=!near&&D<l.far}}}}
