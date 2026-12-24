// People. The figures are baked by tools/folk/bake.py (two levels each: about 1700 and 500 triangles); here they are read, dressed and put where they stand.
import * as THREE from './lib/three.module.js';
const {min,max,round,floor,sqrt,sin,cos,hypot}=Math;
let D=null;
// name -> [near,far], each {n,t,p (metres),d (normals),k (part),a (shade 0..1),i}
export const load=ctx=>D??=Promise.all([ctx.bin('assets/folk.bin'),ctx.json('assets/folk.json')]).then(([b,j])=>{const v=new DataView(b),o={};for(const k in j)o[k]=j[k].map(([q,n,i,t])=>{const f={n,t,p:new Float32Array(n*3),d:new Float32Array(n*3),k:new Uint8Array(n),a:new Float32Array(n),i:new Uint16Array(b.slice(i,i+t*6))};for(let s=0;s<n;s++){const e=q+s*12;for(let c=0;c<3;c++){f.p[s*3+c]=v.getInt16(e+c*2,true)/1e4;f.d[s*3+c]=v.getInt8(e+6+c)/127}f.k[s]=v.getUint8(e+9);f.a[s]=v.getUint8(e+10)/255}return f});return figures=o});
export let figures={};
// parts: 1 top 2 bottom 3 skin 4 hair 5 shoes 6 bag or hat 7 dark things 8 band, strap
const STD={1:[.7,.7,.68],2:[.06,.08,.13],3:[.30,.17,.10],4:[.02,.018,.016],5:[.50,.49,.46],6:[.45,.36,.20],7:[.02,.02,.022],8:[.05,.05,.06]},ROUGH={1:.92,2:.92,3:.55,4:.6,5:.7,6:.8,7:.3,8:.85};
export const dress=c=>({...STD,...c});

// ---------- for the islands' builder (isles-geo.js): one figure as part of a model
export function onto(G,name,lod,x,y,z,ry,c,layers,s=1){const f=figures[name]?.[lod];if(!f)return;c=dress(c);G.at(x,y,z,ry,()=>{const b=G.p.length/3;let k=0;for(let v=0;v<f.n;v++){if(f.k[v]!==k){k=f.k[v];G.set(k===3||k===7?layers.flat:layers.canvas,c[k],{rough:ROUGH[k]})}const q=v*3,h=f.a[v],t=c[k];G.vert([f.p[q],f.p[q+1],f.p[q+2]],[f.d[q],f.d[q+1],f.d[q+2]],f.p[q]+f.p[q+2],f.p[q+1],0,[t[0]*h,t[1]*h,t[2]*h])}for(let i=0;i<f.t*3;i++)G.i.push(b+f.i[i])},{sx:s,sy:s,sz:s})}

// ---------- for the terminal's builder (velana-kit.js)
const lay=(K,f,c,none)=>{const b=K.nv;K.need(f.n,f.t*3);let k=0;for(let v=0;v<f.n;v++){const q=v*3,h=f.a[v],t=c[f.k[v]];K.C=[0,1,2].map(j=>round(255*sqrt(min(1,max(0,t[j]*h)))));if(k!==f.k[v]){k=f.k[v];K.M=[none,round(ROUGH[k]*255),0,0]}K.v(f.p[q],f.p[q+1],f.p[q+2],f.d[q],f.d[q+1],f.d[q+2],0,0)}for(let i=0;i<f.t*3;i++)K.i[K.ni++]=b+f.i[i]};
// a figure whose top, bottom and skin take their colours from the instance (keys 1 to 3); the shade goes into the alpha of aC
export function keyed(Kit,none,name,lod){const f=figures[name][lod],K=new Kit(0,0),c=dress();K.home();K.need(f.n,f.t*3);for(let v=0;v<f.n;v++){const q=v*3,k=f.k[v];K.C=c[k].map(x=>round(255*sqrt(x)));K.M=[none,round(ROUGH[k]*255),0,k<4?249+k:0];const e=K.v(f.p[q],f.p[q+1],f.p[q+2],f.d[q],f.d[q+1],f.d[q+2],0,0);K.c[e*4+3]=round(f.a[v]*255)}for(let i=0;i<f.t*3;i++)K.i[K.ni++]=f.i[i];return K.mesh()}
// a crowd that stands still: list of [X,Y,Z,heading,scale,figure name,colours]. Two meshes at most: everybody within R simply, the nearest few finely
export function crowd(ctx,Kit,none,mat,list,ox,oz,{R=430,near=[20,24,30,34][ctx.q.tier],cap=[8,12,18,24][ctx.q.tier]}={}){
  const far=new Kit(ox,oz),at=[];for(const o of list){const f=figures[o[5]][1];o[7]=dress(o[6]);far.at(o[0],o[1],o[2],o[3],o[4]);at.push([far.ni,f.t*3]);lay(far,f,o[7],none)}far.home();
  const all=far.i.slice(0,far.ni),g=far.mesh();g.setIndex(new THREE.BufferAttribute(new Uint32Array(far.ni),1).setUsage(THREE.DynamicDrawUsage));const lo=new THREE.Mesh(g,mat);
  const nv=cap*1150,ni=cap*2100*3,h=new THREE.BufferGeometry(),B=(A,n,z)=>new THREE.BufferAttribute(new A(nv*n),n,z).setUsage(THREE.DynamicDrawUsage);h.setAttribute('position',B(Float32Array,3));h.setAttribute('normal',B(Int8Array,4,true));h.setAttribute('uv',B(Float32Array,2));h.setAttribute('aC',B(Uint8Array,4,true));h.setAttribute('aM',B(Uint8Array,4));h.setIndex(new THREE.BufferAttribute(new Uint32Array(ni),1).setUsage(THREE.DynamicDrawUsage));h.setDrawRange(0,0);const hi=new THREE.Mesh(h,mat);
  lo.frustumCulled=hi.frustumCulled=false;hi.geometry.boundingSphere=lo.geometry.boundingSphere;let lx=1e9,ly=0,lz=0,had='';
  const C={lo,hi,update(V){if(hypot(V.X-lx,V.Y-ly,V.Z-lz)<1.5)return;lx=V.X;ly=V.Y;lz=V.Z;const d=list.map((o,i)=>[hypot(o[0]-V.X,o[1]+1-V.Y,o[2]-V.Z),i]).sort((a,b)=>a[0]-b[0]),n=d.filter(e=>e[0]<near).slice(0,cap).map(e=>e[1]).sort((a,b)=>a-b),S=new Set(n);
      const I=g.index.array;let k=0;for(const[m,i]of d){if(m>R)break;if(S.has(i))continue;const[a,l]=at[i];I.set(all.subarray(a,a+l),k);k+=l}g.setDrawRange(0,k);g.index.clearUpdateRanges();g.index.addUpdateRange(0,max(k,3));g.index.needsUpdate=true;C.any=k>0||n.length>0;
      const key=n.join();if(key===had)return;had=key;const K=C.K??=new Kit(ox,oz);K.nv=K.ni=0;for(const i of n){const o=list[i];K.at(o[0],o[1],o[2],o[3],o[4]);lay(K,figures[o[5]][0],o[7],none)}K.home();if(K.nv>nv||K.ni>ni)return;
      for(const[a,s,z]of[['position',K.p,3],['normal',K.n,4],['uv',K.u,2],['aC',K.c,4],['aM',K.m,4]]){const b=h.attributes[a];b.array.set(s.subarray(0,K.nv*z));b.clearUpdateRanges();b.addUpdateRange(0,max(z,K.nv*z));b.needsUpdate=true}h.index.array.set(K.i.subarray(0,K.ni));h.index.clearUpdateRanges();h.index.addUpdateRange(0,max(3,K.ni));h.index.needsUpdate=true;h.setDrawRange(0,K.ni)}};return C}
