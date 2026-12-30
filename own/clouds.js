// The cumulus field: 64 clouds in a square of 16 km that repeats, each of about 30 puffs on a flat floor. It drifts with the wind.
import * as THREE from '../lib/three.module.js';
import {CLOUD,CLOUDTOP} from './shaders.js';
const L=16000,ROW=8,{sin,cos,sqrt,min,max,floor,hypot,PI}=Math;
export function createClouds({R,U,scene,cam,tex,lite}){
  let s=77;const r=()=>(s=s*48271%2147483647)/2147483647,P=[],C=[];
  const rank=[...Array(ROW*ROW).keys()];for(let i=rank.length-1;i>0;i--){const j=floor(r()*(i+1));[rank[i],rank[j]]=[rank[j],rank[i]]}
  for(let n=0;n<ROW*ROW;n++){const cx=((n%ROW)+.5+(r()-.5)*.85)/ROW*L-L/2,cz=(floor(n/ROW)+.5+(r()-.5)*.85)/ROW*L-L/2,size=r(),rad=280+760*size**2.2,high=rad*(.48+.40*r())+80,turn=r()*PI,long=1.05+.4*r(),q=[];
    const put=(a,d,y,w)=>{const x=cos(a)*d*long,z=sin(a)*d/long;q.push([x*cos(turn)-z*sin(turn),y,x*sin(turn)+z*cos(turn),w])};
    const m=11+floor(6*size);for(let i=0;i<m;i++){const w=rad*(.50-.20*i/m)*(.8+.4*r());put(i*2.4+r()*.6,rad*.78*sqrt(i/m),w*.20,w)}      // the wide flat floor
    const towers=2+floor(r()*2.6);for(let t=0;t<towers;t++){const a=r()*PI*2,d=rad*(t?.22+.36*r():.12*r()),top=high*(t?.45+.4*r():1);let y=rad*.16,w=rad*(t?.36:.46);for(let i=0;i<4&&y+w*.8<top;i++){put(a+(r()-.5)*.9,d+(r()-.5)*rad*.22,y+w*.2,w);y+=w*(.55+.25*r());w=max(w*(.72+.18*r()),rad*.24)}for(let i=0;i<2;i++)put(a+(r()-.5)*.8,d+(r()-.5)*w*1.3,top-w*(.8+.5*i),max(w*(.95-.35*i),rad*.20))}
    for(let i=0;i<7;i++){const w=rad*(.14+.16*r()*r());put(r()*PI*2,rad*(.62+.27*r()),w*(.2+.7*r()),w)}      // shreds round the edge
    q.sort((a,b)=>b[3]-a[3]);C.push({a:P.length/12,n:q.length,cx,cz,rank:(rank[n]+.5)/rank.length});const K=1.18;for(const p of q)P.push(...p.map(v=>v*K),cx,cz,rad*1.05*K,high*K,(rank[n]+.5)/rank.length,floor(r()*8),r()*PI*2,r())}
  const N=P.length/12,h=Math.ceil(N/256),D=new Float32Array(768*h*4);D.set(P);const list=new THREE.DataTexture(D,768,h,THREE.RGBAFormat,THREE.FloatType);list.needsUpdate=true;
  const top=new THREE.WebGLRenderTarget(512,512,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping});U.tShade.value=top.texture;
  const back=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false});Object.assign(U,{tList:{value:list},uCount:{value:N},tPuff:{value:tex},tBack:{value:back.texture},uBack:{value:0}});
  const card=new THREE.PlaneGeometry(2,2),geo=n=>{const g=new THREE.InstancedBufferGeometry();g.index=card.index;g.setAttribute('position',card.attributes.position);const a=new THREE.InstancedBufferAttribute(new Float32Array(n),1);g.setAttribute('iN',a);g.instanceCount=n;return[g,a]};
  const over={transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:U,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
  const [g,ids]=geo(N*9);ids.setUsage(THREE.DynamicDrawUsage);const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({...over,vertexShader:CLOUD.vert,fragmentShader:CLOUD.frag}));mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh);const alone=new THREE.Scene();
  const [tg,ta]=geo(N*9);for(let i=0;i<N*9;i++)ta.array[i]=i;const tm=new THREE.Mesh(tg,new THREE.ShaderMaterial({...over,depthTest:false,blendDst:THREE.OneMinusSrcColorFactor,vertexShader:CLOUDTOP.vert,fragmentShader:CLOUDTOP.frag}));tm.frustumCulled=false;const ts=new THREE.Scene();ts.add(tm);
  let stale=true,wait=0,was=[1e9,0,0];const BIN=2048,key=new Uint16Array(N*9),tmp=new Float32Array(N*9),cnt=new Uint32Array(BIN+1),clear=new THREE.Color();
  // far ones first. Clouds beyond ten kilometres go with their biggest puffs only
  const sort=()=>{const ox=U.uCloud.value.x,oz=U.uCloud.value.y,cover=U.uCloud.value.z*1.12,m=(a)=>((a%L)+L)%L,c=cam.position;let k=0;cnt.fill(0);
    for(const q of C){if(cover<q.rank-.045)continue;const x0=m(q.cx+ox-c.x+L/2)-L/2,z0=m(q.cz+oz-c.z+L/2)-L/2;for(let e=0;e<9;e++){const x=x0+(e%3-1)*L,z=z0+(floor(e/3)-1)*L,far=hypot(x,z);if(far>23500)continue;const n=far>10000?min(q.n,15):q.n;
      for(let i=0;i<n;i++){const o=(q.a+i)*12,d=hypot(x+P[o],1150+P[o+1]-c.y,z+P[o+2]),b=BIN-1-min(BIN-1,floor(d/12.5));key[k]=b;tmp[k++]=q.a+i+e*N;cnt[b+1]++}}}
    for(let i=0;i<BIN;i++)cnt[i+1]+=cnt[i];for(let i=0;i<k;i++)ids.array[cnt[key[i]]++]=tmp[i];g.instanceCount=k;ids.clearUpdateRanges();ids.addUpdateRange(0,k);ids.needsUpdate=true};
  return{count:N,shadows:()=>{stale=true},/** the clouds alone, for the picture the sea mirrors */only(c){if(!g.instanceCount)sort();const home=mesh.parent;alone.add(mesh);R.render(alone,c);if(home&&home!==alone)home.add(mesh)},
    render(){const old=R.getClearAlpha();R.getClearColor(clear);R.setClearColor(0,0);
      if(stale){stale=false;wait=0;R.setRenderTarget(top);R.clear();R.render(ts,cam)}
      const p=cam.position;if(--wait<=0||hypot(p.x-was[0],p.y-was[1],p.z-was[2])>120){wait=20;was=[p.x,p.y,p.z];sort()}
      // from below they are always behind everything else: drawn first, on a picture of half the size. From higher up they stand among the rest
      const low=p.y<1050;U.uBack.value=low?1:0;
      if(low){const w=R.domElement.width>>1,h=R.domElement.height>>1;if(back.width!==w||back.height!==h)back.setSize(w,h);alone.add(mesh);R.setRenderTarget(back);R.clear();R.render(alone,cam)}else scene.add(mesh);
      R.setRenderTarget(null);R.setClearColor(clear,old)}}}
