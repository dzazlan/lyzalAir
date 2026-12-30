// Plants of the Maldives, made here: coconut palms leaflet by leaflet, broad-leaved trees, beach shrub, screw pines, undergrowth; three levels of detail each, and pictures of them (impostors) from 32 sides for far away.
import * as THREE from './lib/three.module.js';
import {TAU,clamp,mix,smooth,rng,INST,FADE,Pool} from './isles-geo.js';
const V3=THREE.Vector3,V=(x=0,y=0,z=0)=>new V3(x,y,z),UP=V(0,1,0);
// places in leaf.webp (2048x1024), see tools/isles/paint.py
const REG=(x,y,w,h)=>(u,v)=>[(x+1.5+u*(w-3))/2048,1-(y+h-1.5-v*(h-3))/1024];
const R={frond:REG(0,0,1024,256),dead:REG(1024,0,1024,256),bark:REG(0,256,256,256),wood:REG(256,256,256,256),leaflet:REG(512,256,512,64),sword:REG(512,320,512,64),nut:REG(512,384,128,128),banana:REG(640,384,384,128),almond:REG(0,512,512,512),hib:REG(512,512,512,512),sca:REG(1024,512,512,512),under:REG(1536,512,512,512)};
// the same sprays, many in one picture, for the larger cards of the simpler models
const FAR=new Map([[R.almond,REG(1024,256,256,256)],[R.hib,REG(1280,256,256,256)],[R.sca,REG(1536,256,256,256)],[R.under,REG(1792,256,256,256)]]);
// what a leaf is made of: kind 0 wood, 1 a leaf with its own flat face, 2 a spray in a crown (soft normals)
class Leafy{
  constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.w=[];this.k=[];this.i=[]}
  v(p,n,uv,{t=[1,1,1],ao=1,w=[0,0,0,0],k=1}={}){this.p.push(p.x,p.y,p.z);this.n.push(n.x*127,n.y*127,n.z*127,0);this.u.push(uv[0],uv[1]);this.c.push(...t.map(x=>clamp(x*.5)*255),clamp(ao)*255);this.w.push(...w.map(x=>clamp(x)*255));this.k.push(k,0,0,0);return this.p.length/3-1}
  f(...a){this.i.push(...a)}
  get tris(){return this.i.length/3}
  build(){   // a face turned away from its normals would be lit from the wrong side: turn it round
    const P=this.p,N=this.n,I=this.i;for(let t=0;t<I.length;t+=3){const[a,b,c]=[I[t]*3,I[t+1]*3,I[t+2]*3],ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],n=I[t]*4,m=I[t+1]*4,o=I[t+2]*4;if((uy*vz-uz*vy)*(N[n]+N[m]+N[o])+(uz*vx-ux*vz)*(N[n+1]+N[m+1]+N[o+1])+(ux*vy-uy*vx)*(N[n+2]+N[m+2]+N[o+2])<0){const q=I[t+1];I[t+1]=I[t+2];I[t+2]=q}}
    const g=new THREE.BufferGeometry(),A=(k,a,n,T,norm)=>g.setAttribute(k,new THREE.BufferAttribute(new T(a),n,norm));A('position',this.p,3,Float32Array);A('normal',this.n,4,Int8Array,true);A('uv',this.u,2,Float32Array);A('aC',this.c,4,Uint8Array,true);A('aW',this.w,4,Uint8Array,true);A('aK',this.k,4,Uint8Array,false);g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.i),1));return g}
}
// a stem along points with radii. H: height of the whole plant, for the wind
function stem(L,pts,rad,seg,reg,{H=1,flex=0,ph=0,t=[1,1,1],ao=[1,1],vk=1}={}){const ring=(c,d,r)=>{const s=Math.abs(d.y)>.95?V(1,0,0):V().crossVectors(UP,d).normalize(),q=V().crossVectors(d,s).normalize();s.crossVectors(q,d).normalize();return Array.from({length:seg+1},(_,k)=>{const a=k/seg*TAU,n=s.clone().multiplyScalar(Math.cos(a)).addScaledVector(q,Math.sin(a));return{p:c.clone().addScaledVector(n,r),n,u:k/seg}})};
  for(let i=0;i<pts.length-1;i++){const d0=pts[Math.min(i+1,pts.length-1)].clone().sub(pts[Math.max(0,i-1)]).normalize(),d1=pts[Math.min(i+2,pts.length-1)].clone().sub(pts[i]).normalize(),a=ring(pts[i],d0,rad[i]),b=ring(pts[i+1],d1,rad[i+1]),id=[[],[]];
    for(const[j,r]of[[0,a],[1,b]])for(const q of r){const y=clamp(q.p.y/H);id[j].push(L.v(q.p,q.n,reg(q.u,j*vk),{t,ao:mix(ao[0],ao[1],(i+j)/(pts.length-1)),w:[y*y,flex*(i+j)/(pts.length-1),0,ph],k:0}))}
    for(let k=0;k<seg;k++)L.f(id[0][k],id[0][k+1],id[1][k+1],id[0][k],id[1][k+1],id[1][k])}}
// ---------- the coconut palm
// line of one frond: points, along, across, up
function frondLine({c,az,e,len,droop,twist,seg}){const out=[],d=V(Math.sin(az),0,Math.cos(az));let p=c.clone();for(let i=0;i<=seg;i++){const s=i/seg,a=e-droop*s**1.35,t=d.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP,Math.sin(a)).normalize(),x=V().crossVectors(t,UP).normalize(),n=V().crossVectors(x,t).normalize(),k=twist*s;const X=x.clone().multiplyScalar(Math.cos(k)).addScaledVector(n,Math.sin(k)),N=n.clone().multiplyScalar(Math.cos(k)).addScaledVector(x,-Math.sin(k));out.push({p:p.clone(),t,x:X,n:N,s});p=p.clone().addScaledVector(t,len/seg)}return out}
const at=(L,s)=>{const f=clamp(s)*(L.length-1),i=Math.min(L.length-2,Math.floor(f)),k=f-i,a=L[i],b=L[i+1];return{p:a.p.clone().lerp(b.p,k),t:a.t.clone().lerp(b.t,k).normalize(),x:a.x.clone().lerp(b.x,k).normalize(),n:a.n.clone().lerp(b.n,k).normalize(),s}};
const reach=s=>(smooth(-.06,.16,s)*.35+.65*Math.max(0,Math.sin(Math.PI*clamp(s*.86+.12)))**.6);
export function palm(o,lod){const L=new Leafy(),r=rng(o.seed),H=o.h,tr=[],rad=[],TS=[12,7,3][lod];let p=V(),n=48;const fine=[p.clone()];
  for(let i=0;i<n;i++){const t=(i+.5)/n,a=o.lean*Math.pow(1-t,o.bend)+o.lean*.12+.05*Math.sin(t*5+o.seed);p=p.clone().add(V(Math.sin(a),Math.cos(a),Math.sin(t*4+o.seed)*.03).multiplyScalar(H/n));fine.push(p)}
  for(let i=0;i<=TS;i++){const t=(i/TS)**(lod<2?.9:1);tr.push(fine[Math.round(t*n)].clone());rad.push((mix(.155,.105,t)+.17*Math.exp(-t*H/.55)+.04*Math.exp(-t*H/2))*Math.min(1,H/12+.35)*(1+(lod?0:.05*(i%2))))}
  tr[0].y=-.4;stem(L,tr,rad,[10,6,3][lod],R.bark,{H,t:[.95,.95,.95],ao:[.75,.9],vk:lod?1:1});
  const top=fine[n].clone(),old=mix(1,1.15,0),N=[o.n,Math.round(o.n*.86),Math.max(9,Math.round(o.n*.6))][lod],dead=[o.dead,Math.min(o.dead,2),Math.min(o.dead,1)][lod];
  // brown sheaths round the foot of the crown
  if(lod<2){const q=[top.clone().add(V(0,-.55,0)),top.clone().add(V(0,-.1,0)),top.clone().add(V(0,.45,0)),top.clone().add(V(0,1.2,0))];stem(L,q,[.12,.25,.19,.02],lod?4:7,R.dead,{H,t:[.55,.5,.45],ao:[.6,.7]})}
  for(let i=0;i<N+dead;i++){const D=i>=N,t=D?1:i/(N-1),az=i*2.39996+r()*.5+o.seed,e=D?-1.12-r()*.3:mix(1.42,-.38,t**.82)+(r()-.5)*.16,len=o.fl*(D?.86:mix(.62,1,smooth(0,.35,t))*mix(1,.93,smooth(.7,1,t)))*(.93+r()*.14),droop=D?.25+r()*.2:mix(.55,1.30,smooth(0,.55,t))*(.85+r()*.35)*(1-.35*smooth(.75,1,t)),twist=(r()-.5)*(D?1.6:.8),seg=[10,6,3][lod],ph=r();
    const F=frondLine({c:top.clone().add(V(Math.sin(az)*.13,mix(.35,-.18,t),Math.cos(az)*.13)),az,e,len,droop,twist,seg}),fold=D?-.9:mix(.42,-.42,smooth(.05,.9,t)),ao0=D?.5:mix(1,.55,smooth(.45,1,t)),age=D?[1,1,1]:[mix(1.18,.92,t)*(.93+r()*.14),mix(1.10,.95,t),mix(.9,.9,t)],trunkW=.98,W=(s,f)=>[trunkW,s*s*.95,f,ph];
    if(D)for(const q of age.keys())age[q]*=.72+r()*.3;
    if(lod===0){   // the midrib, then every leaflet for itself
      const M=[],rr=[];for(let k=0;k<=5;k++){M.push(at(F,k/5).p);rr.push(mix(.042,.008,(k/5)**.7))}
      const s0=L.p.length/3;stem(L,M,rr,4,(u,v)=>R.leaflet(.1+.5*v,.47+.06*u),{H,ph,t:D?[2.,1.3,1.6]:[1.35,1.25,1.1],ao:[ao0*.8,1]});for(let q=s0,z=0;q<L.p.length/3;q++,z++){const ss=(Math.floor(z/10)+(Math.floor(z/5)%2))/5;L.w[q*4]=trunkW*255;L.w[q*4+1]=ss*ss*.95*255}
      const m=o.m;for(const side of[-1,1])for(let k=0;k<m;k++){const s=.075+.92*(k+.5+(r()-.5)*.5)/m;if(D&&r()<.3)continue;const f=at(F,s),l=reach(s)*len*.205*(.9+r()*.18)*(D?.8:1),a=mix(1.22,.52,s**1.5)+(r()-.5)*.12,b=fold+(r()-.5)*.35,wd=len*mix(.0098,.006,s)*(D?.8:1.15);
        const d=f.t.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.x,side*Math.sin(a)*Math.cos(b)).addScaledVector(f.n,Math.sin(a)*Math.sin(b)).normalize(),wx=V().crossVectors(d,f.n).normalize().addScaledVector(f.n,(r()-.5)*.8).normalize(),sag=D?.35:.10+.16*t+r()*.08;
        const A=f.p,B=A.clone().addScaledVector(d,l*.52).add(V(0,-l*sag*.32,0)),C=A.clone().addScaledVector(d,l*.97).add(V(0,-l*sag*1.25,0)),n0=V().crossVectors(wx,d).normalize();if(n0.dot(f.n)<0)n0.negate();const n1=n0.clone().addScaledVector(d,.35*(sag+.1)).normalize(),tn=(D?[2.6,1.35,2.2]:[1,1,1]).map((q,z)=>q*age[z]*(.88+r()*.24)),ao=ao0*(s<.2?.75:1);
        const q=[L.v(A.clone().addScaledVector(wx,-wd*.7),n0,R.leaflet(0,.1),{t:tn,ao:ao*.7,w:W(s,.1)}),L.v(A.clone().addScaledVector(wx,wd*.7),n0,R.leaflet(0,.9),{t:tn,ao:ao*.7,w:W(s,.1)}),L.v(B.clone().addScaledVector(wx,wd),n1,R.leaflet(.5,1),{t:tn,ao,w:W(s,.5)}),L.v(B.clone().addScaledVector(wx,-wd),n1,R.leaflet(.5,0),{t:tn,ao,w:W(s,.5)}),L.v(C,n1,R.leaflet(1,.5),{t:tn,ao,w:W(s,1)})];
        L.f(q[0],q[1],q[2],q[0],q[2],q[3],q[3],q[2],q[4])}
    }else for(const side of[-1,1]){const ids=[],wd=len*.185*(lod>1?1.1:1);for(let k=0;k<=seg;k++){const f=F[k],s=f.s,b=fold-(k%2?.12:-.04)*(lod>1?0:1),d=f.x.clone().multiplyScalar(side*Math.cos(b)).addScaledVector(f.n,Math.sin(b)),sag=(D?.3:.12+.3*t),o1=f.p.clone().addScaledVector(d,wd).add(V(0,-wd*sag,0)),nn=f.n.clone().multiplyScalar(Math.cos(b)).addScaledVector(f.x,-side*Math.sin(b)).normalize(),rg=D?R.dead:R.frond;
        ids.push([L.v(f.p,nn,rg(s,0),{t:age,ao:ao0*.85,w:W(s,0)}),L.v(o1,nn.clone().addScaledVector(d,.35).normalize(),rg(s,1),{t:age,ao:ao0,w:W(s,.6)})])}
      for(let k=0;k<seg;k++){const[a,b]=ids[k],[c,d]=ids[k+1];side>0?L.f(a,b,d,a,d,c):L.f(a,d,b,a,c,d)}}}
  // coconuts hang in bunches under the leaves
  if(lod<2)for(let i=0;i<(lod?Math.min(o.nuts,3):o.nuts);i++){const b=i%3,az=b*2.1+o.seed+r()*.9,q=top.clone().add(V(Math.sin(az)*(.26+r()*.14),-.12-r()*.42,Math.cos(az)*(.26+r()*.14))),rr=.115+r()*.025,g=r(),t=g<.6?[1,1.05,.8]:g<.8?[1.7,1.25,.6]:[1.1,.7,.6],n0=L.p.length/3,A=lod?3:6,B=lod?2:4;for(let y=0;y<=B;y++)for(let x=0;x<=A;x++){const a=x/A*TAU,c=y/B*Math.PI,nn=V(Math.sin(c)*Math.cos(a),Math.cos(c),Math.sin(c)*Math.sin(a));L.v(q.clone().add(nn.clone().multiply(V(rr,rr*1.25,rr))),nn,R.nut(x/A,y/B),{t,ao:.75,w:[.97,0,0,.3],k:0})}
    for(let y=0;y<B;y++)for(let x=0;x<A;x++){const a=n0+y*(A+1)+x;L.f(a,a+1,a+A+2,a,a+A+2,a+A+1)}}
  return L}
// ---------- one spray of leaves, a square card standing on its foot (or lying), with soft normals that point out of the crown
function card(L,c,n,up,size,reg,{mid,soft=.75,ao=1,t=[1,1,1],w=[.8,.3,.6,0],bend=.18,k=2}={}){const x=V().crossVectors(up,n).normalize(),y=V().crossVectors(n,x).normalize(),q=[];for(const[u,v]of[[0,0],[1,0],[1,1],[0,1]]){const p=c.clone().addScaledVector(x,(u-.5)*size).addScaledVector(y,(v-.5)*size).addScaledVector(n,-bend*size*((u-.5)**2+(v-.5)**2)*2),m=p.clone().sub(mid).normalize().multiplyScalar(soft).addScaledVector(n,1-soft).normalize();q.push(L.v(p,m,reg(u,v),{t,ao,w,k}))}L.f(q[0],q[1],q[2],q[0],q[2],q[3])}
// dark inside of a crown: closes the gaps
function core(L,c,rx,ry,seg,rows,{H,t=[.62,.66,.60],ao=.5,half=false,reg=R.under}={}){const zig=q=>1-Math.abs(1-(q%2));const n0=L.p.length/3;for(let y=0;y<=rows;y++)for(let x=0;x<=seg;x++){const a=x/seg*TAU,b=y/rows*Math.PI*(half?.55:1),k=1+.13*Math.sin(a*3+y*2),n=V(Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)),p=c.clone().add(V(n.x*rx*k,n.y*ry,n.z*rx*k));L.v(p,n,reg(.27+.46*zig(x/seg*4),.32+.40*zig(y/rows*2)),{t,ao:ao*mix(.5,1,1-y/rows),w:[clamp(p.y/H)**2,.05,0,0],k:2})}for(let y=0;y<rows;y++)for(let x=0;x<seg;x++){const a=n0+y*(seg+1)+x;L.f(a,a+1,a+seg+2,a,a+seg+2,a+seg+1)}}
// ---------- broad-leaved trees: trunk, limbs, a crown of round lobes set with sprays
export function tree(o,lod){const reg=lod?FAR.get(o.reg):o.reg,und=lod?FAR.get(R.under):R.under,L=new Leafy(),r=rng(o.seed),H=o.h,C=V(0,o.cy,0),limbs=[];
  for(let i=0;i<o.lobes;i++){const t=i/o.lobes,az=i*2.39996+r()*.4,tier=o.tiers?Math.floor(t*o.tiers)/Math.max(1,o.tiers-1):Math.pow(t,.7),y=o.tiers?mix(H-o.lr*.75,o.cy-o.ry*.35,tier):o.cy+o.ry*(1-1.45*tier)*.62,k=o.tiers?mix(.30,1,Math.sqrt(tier))*(.8+r()*.25):Math.sqrt(clamp(1-((y-o.cy)/o.ry)**2))*.70*(.82+r()*.3);limbs.push({c:V(Math.cos(az)*o.r*k,y+(r()-.5)*.5,Math.sin(az)*o.r*k),r:o.lr*(.85+r()*.35),az})}
  limbs.push({c:V(0,H-o.lr*.8,0),r:o.lr*.95,az:0});
  const fork=V(r()*.3,o.fork,r()*.3),ts=[8,5,3][lod];stem(L,[V(0,-.4,0),V(.03,.5,.02),fork.clone().multiplyScalar(.6),fork],[o.tr*1.5,o.tr*1.05,o.tr*.9,o.tr*.8],ts,R.wood,{H,ao:[.65,.5]});
  if(lod<2)for(const b of limbs.slice(0,lod?4:99)){const e=b.c.clone().lerp(fork,.12);stem(L,[fork.clone().add(V(0,-.2,0)),fork.clone().lerp(e,.5).add(V(0,.35*(e.y-fork.y)*.4,0)),e],[o.tr*.55,o.tr*.33,o.tr*.1],lod?3:5,R.wood,{H,ao:[.5,.35],flex:.1})}
  if(o.roots&&lod<2)for(let i=0;i<(lod?4:12);i++){const a=i*2.4,q=V(Math.cos(a)*(o.r*.18+r()*o.r*.3),0,Math.sin(a)*(o.r*.18+r()*o.r*.3));stem(L,[V(q.x*1.05,-.3,q.z*1.05),V(q.x,o.cy*.75,q.z)],[.05+r()*.09,.04],lod?3:4,R.wood,{H,ao:[.6,.35]})}
  if(o.tiers&&lod<2){for(const[i,b]of limbs.entries())if(!lod||i%2===0||i===limbs.length-1)core(L,b.c.clone().add(V(0,-b.r*.10,0)),b.r*(lod?.85:.68),b.r*.30,[8,5][lod],[4,2][lod],{H,ao:.6,reg})}
  else{core(L,V(0,o.cy+.1*o.ry,0),o.r*.70,o.ry*.70,[12,9,6][lod],[6,5,3][lod],{H,ao:.62,reg});if(lod<1)for(const b of limbs)core(L,b.c,b.r*.66,b.r*.60,lod?5:7,lod?3:4,{H,ao:.66,reg})}
  const N=[o.cards,Math.round(o.cards*.34),Math.round(o.cards*.12)][lod],S=o.cs*[1,1.55,2.5][lod];
  for(let i=0;i<N;i++){const b=limbs[i%limbs.length],z=1-((i+.5)/N*1.0+r()*.35)%1*(o.tiers?1.05:1.45),a=r()*TAU,s=Math.sqrt(Math.max(0,1-z*z)),d=V(s*Math.cos(a),z,s*Math.sin(a)),k=o.tiers?.55:.9,far=.80+r()*.28,c=b.c.clone().add(V(d.x*b.r*far,d.y*b.r*k*far,d.z*b.r*far)),out=c.clone().sub(C),h=clamp((c.y-(o.cy-o.ry))/(2*o.ry)),depth=clamp(out.length()/Math.max(o.r,o.ry));
    if(out.lengthSq()>1&&d.dot(out.clone().normalize())<-.55)d.negate();const n=d.clone().lerp(out.clone().normalize(),.35).add(V((r()-.5)*1.1,(r()-.15)*.7,(r()-.5)*1.1)).normalize(),up=out.clone().setY(out.y+.2).cross(n).cross(n).negate();if(up.lengthSq()<.01)up.set(0,1,0);const g=.86+r()*.28;
    card(L,c,n,up,S*(.8+r()*.4),r()<(o.mix||0)?und:reg,{mid:C.clone().lerp(b.c,.45).add(V(0,-o.ry*.25,0)),soft:.72,ao:mix(.42,1,h**.8)*mix(.6,1,depth**2),t:[g*o.t[0]*(.95+r()*.1),g*o.t[1],g*o.t[2]],w:[clamp(c.y/H)**2*.7,.22,.55,r()]})}
  return L}
// ---------- sea lettuce and other beach shrub: a dense low mound down to the sand
export function shrub(o,lod){const reg=lod?FAR.get(o.reg):o.reg,und=lod?FAR.get(R.under):R.under,L=new Leafy(),r=rng(o.seed),H=o.h,N=[o.cards,Math.round(o.cards*.30),Math.max(5,Math.round(o.cards*.11))][lod],S=o.cs*[1,1.6,2.4][lod];
  core(L,V(0,-.1,0),o.r*.80,H*.82,[10,7,5][lod],[5,4,2][lod],{H,ao:.62,half:true,t:[.7,.72,.66],reg});
  for(let i=0;i<N;i++){const z=clamp(1-(i+.5)/N*1.02,.02,1)**.8,a=i*2.39996+r()*.6,s=Math.sqrt(1-z*z),bump=1+.20*Math.sin(a*3+o.seed)+.1*r(),d=V(s*Math.cos(a),z,s*Math.sin(a)),c=V(d.x*o.r*.84*bump,Math.max(.12,z*H*.84*bump),d.z*o.r*.84*bump),n=d.clone().add(V((r()-.5)*.5,.35+(r()-.5)*.4,(r()-.5)*.5)).normalize(),g=.88+r()*.26,up=V(-n.x*.3,1,-n.z*.3);
    card(L,c,n,up,S*(.82+r()*.36),r()<(o.mix||0)?und:reg,{mid:V(0,-H*.5,0),soft:.7,ao:mix(.45,1,z**.6),t:[g*o.t[0],g*o.t[1],g*o.t[2]],w:[.15*z,.12,.5,r()]})}
  return L}
// ---------- screw pine: stilt roots, few forked limbs, whorls of long sword leaves
export function pandanus(o,lod){const L=new Leafy(),r=rng(o.seed),H=o.h,heads=[];if(lod<2){stem(L,[V(0,.5,0),V(.1,H*.3,0),V(.05,H*.45,.1)],[.11,.10,.09],lod?4:6,R.wood,{H,t:[1.2,1.15,1.05],ao:[.6,.6]});for(let i=0;i<(lod?4:9);i++){const a=i*2.4;stem(L,[V(Math.cos(a)*(.5+r()*.45),-.2,Math.sin(a)*(.5+r()*.45)),V(.05,.7+r()*.8,0)],[.035,.045],3,R.wood,{H,t:[1.2,1.1,1],ao:[.8,.6]})}}
  for(let i=0;i<5;i++){const a=i*2.39996+r(),k=i?.9+r()*.8:.2,h=H*(i?.62+r()*.25:.92);heads.push(V(Math.cos(a)*k,h,Math.sin(a)*k));if(lod<2)stem(L,[V(.05,H*.42,.05),V(Math.cos(a)*k*.6,H*.52+.1,Math.sin(a)*k*.6),heads[i]],[.085,.075,.06],lod?3:5,R.wood,{H,t:[1.2,1.15,1.05],ao:[.6,.6]})}
  const m=[30,13,6][lod],seg=[3,2,1][lod],wd=[.045,.085,.17][lod];for(const c of heads)for(let i=0;i<m;i++){const t=(i+.5)/m,az=i*2.39996,e=mix(1.35,-.45,t),len=(1.15+r()*.35)*mix(.75,1.1,t),x=V(-Math.sin(az),0,Math.cos(az)),d=V(Math.cos(az),0,Math.sin(az)),ids=[];let p=c.clone();const g=.85+r()*.3,ph=r();
    for(let k=0;k<=seg;k++){const s=k/seg,a=e-1.5*s*s*mix(.6,1.1,t),T=d.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP,Math.sin(a)),n=V().crossVectors(x,T).normalize();if(n.y<0)n.negate();const w=wd*(1-s*.75),st={t:[g*1.25,g*1.3,g*1.0],ao:mix(.6,1,s)*mix(1,.65,t),w:[.6,s*s*.35,s*.4,ph],k:1};ids.push([L.v(p.clone().addScaledVector(x,-w),n,R.sword(s*.98,0),st),L.v(p.clone().addScaledVector(x,w),n,R.sword(s*.98,1),st)]);p=p.clone().addScaledVector(T,len/seg)}
    for(let k=0;k<seg;k++)L.f(ids[k][0],ids[k][1],ids[k+1][1],ids[k][0],ids[k+1][1],ids[k+1][0])}
  return L}
// ---------- banana, taro, young growth: big leaves from the ground
export function banana(o,lod){const L=new Leafy(),r=rng(o.seed),H=o.h,St=3;for(let q=0;q<St;q++){const c=V((r()-.5)*1.5,0,(r()-.5)*1.5),h=H*(.35+r()*.2),top=c.clone().add(V((r()-.5)*.3,h,(r()-.5)*.3));if(lod<2)stem(L,[c.clone().setY(-.2),top],[.11,.06],lod?3:6,R.leaflet,{H,t:[1.6,1.35,1.3],ao:[.55,.8]});
    const m=[8,5,3][lod],seg=[4,2,1][lod];for(let i=0;i<m;i++){const t=(i+.5)/m,az=i*2.39996+q,e=mix(1.35,.35,t),len=H*(.52+r()*.12),x=V(-Math.sin(az),0,Math.cos(az)),d=V(Math.cos(az),0,Math.sin(az)),ids=[],wd=len*.15*(lod>1?1.4:1),ph=r(),g=.85+r()*.3;let p=top.clone();for(let k=0;k<=seg;k++){const s=k/seg,a=e-1.7*s**1.4,T=d.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP,Math.sin(a)),n=V().crossVectors(x,T).normalize();if(n.y<0)n.negate();const st={t:[g,g,g],ao:mix(.65,1,s),w:[.3,s*s*.6,s*.4,ph],k:1},up=n.clone().multiplyScalar(wd*.35);ids.push([L.v(p.clone().addScaledVector(x,-wd).add(up),n.clone().addScaledVector(x,.35).normalize(),R.banana(s,0),st),L.v(p.clone(),n,R.banana(s,.5),st),L.v(p.clone().addScaledVector(x,wd).add(up),n.clone().addScaledVector(x,-.35).normalize(),R.banana(s,1),st)]);p=p.clone().addScaledVector(T,len/seg)}
      for(let k=0;k<seg;k++)for(let j=0;j<2;j++){const a=ids[k][j],b=ids[k][j+1],c1=ids[k+1][j+1],d1=ids[k+1][j];L.f(a,b,c1,a,c1,d1)}}}
  const N=[14,7,3][lod];for(let i=0;i<N;i++){const a=i*2.4,k=.4+r()*1.1;card(L,V(Math.cos(a)*k,.45+r()*.3,Math.sin(a)*k),V(Math.cos(a)*.6,.8,Math.sin(a)*.6).normalize(),UP,1.25*[1,1.3,1.8][lod],R.under,{mid:V(0,-1,0),ao:.7,w:[.05,.1,.4,r()]})}
  return L}

// ---------- the list of kinds. the worker (isles-work.js) uses the same order: 0-2 palms, 3-5 trees, 6 shrub, 7 screw pine, 8 undergrowth
export const KINDS=[
  {name:'palm tall',h:17,hc:10.5,r:11.6,f:palm,o:{seed:3,h:17,lean:.20,bend:1.6,n:23,fl:5.3,dead:3,nuts:9,m:34}},
  {name:'palm leaning',h:14,hc:8.5,r:10.6,f:palm,o:{seed:11,h:15.2,lean:.62,bend:1.25,n:21,fl:5.2,dead:2,nuts:8,m:34}},
  {name:'palm young',h:8.5,hc:6.2,r:7.6,f:palm,o:{seed:29,h:7.4,lean:.16,bend:1.1,n:17,fl:4.9,dead:1,nuts:0,m:32}},
  {name:'sea almond',h:12,hc:6.2,r:7.6,f:tree,o:{seed:5,h:12,cy:7.4,ry:4.1,r:5.7,lr:2.3,lobes:15,tiers:4,fork:3.0,tr:.24,cards:260,cs:1.6,reg:R.almond,t:[.86,.86,.84]}},
  {name:'hibiscus',h:9.5,hc:5,r:6.6,f:tree,o:{seed:8,h:9.6,cy:5.3,ry:4.2,r:5.0,lr:2.0,lobes:13,fork:1.7,tr:.20,cards:260,cs:1.55,reg:R.hib,mix:.15,t:[.88,.88,.86]}},
  {name:'banyan',h:15,hc:7.6,r:10.6,f:tree,o:{seed:21,h:15,cy:9,ry:5.9,r:8,lr:3,lobes:18,fork:3.2,tr:.5,cards:380,cs:2.0,reg:R.under,mix:0,roots:1,t:[.86,.92,.9]}},
  {name:'sea lettuce',h:2.3,hc:.9,r:2.9,f:shrub,o:{seed:4,h:2.0,r:2.1,cards:84,cs:1.15,reg:R.sca,mix:.08,t:[.74,.76,.72]}},
  {name:'screw pine',h:4.6,hc:2.4,r:3.3,f:pandanus,o:{seed:9,h:4.2}},
  {name:'undergrowth',h:3,hc:1.5,r:2.6,f:banana,o:{seed:13,h:3.4}}];
export const LODR=[[0,0,56,66],[46,56,165,190],[148,165,470,530],[425,470,3050,3400],[2700,3050,12500,14500]];   // near, middle, far, picture of one, picture of a clump: comes in, goes out (metres)

// how the satellite saw this forest, against the mean forest: trees take a good part of it on, near and far alike
const TINT=/*glsl*/`uniform vec4 uChK;vec3 forest(vec3 b,float seed,float dif){vec3 c=chartCol(b.xz)*uChK.rgb;float l=max(luma(c),.004);c=mix(vec3(l),c,.7);return .86*mix(vec3(1.),clamp(c,.5,1.9),uChK.w)*mix(vec3(1.-dif*.6,1.-dif*.4,1.-dif*.6),vec3(1.+dif*.8,1.+dif*.45,1.-dif*.2),fract(seed*7.31));}
`;
const WIND=/*glsl*/`
vec3 blow(vec3 w,vec3 b,float hy,vec4 a,float seed){float ws=uWind.z,ph=seed*43.,T=uTime;float g=texture(uNoise,(b.xz+uOrg-uWind.xy*T*ws*.7)/512.).b;float A=ws*ws*.0011*(.35+1.3*g+uWind.w*.6*sin(T*.7+ph));
  vec2 d=uWind.xy*A*a.x*hy*.22;d+=vec2(-uWind.y,uWind.x)*sin(T*1.15+ph)*A*a.x*hy*.05+uWind.xy*sin(T*1.45+ph*2.)*A*a.x*hy*.07;float f=a.y,q=a.w*6.283;
  d+=uWind.xy*f*A*2.6;float s1=sin(T*(1.9+a.w)+q+ph),s2=sin(T*3.3+q*3.+ph);float am=f*(.10+A*1.9);w.xz+=d+vec2(-uWind.y,uWind.x)*s1*am*.55;w.y+=(s2*.5+s1*.4)*am*.6-f*A*.8;
  float fl=a.z*(.012+.0045*ws);w+=vec3(sin(T*8.1+q*9.+w.x*3.),sin(T*9.7+q*7.+w.z*3.),cos(T*7.3+q*5.))*fl;return w;}
`;
export function foliage(ctx,S){return ctx.std({map:S.leaf,cut:.30,double:true,rough:.5,spec:.035,trans:[1.05,1.40,.42],uniforms:{uTl:S.uTl,uR:{value:new THREE.Vector4(0,0,1e6,1e6+1)},uIsNight:S.uIsNight,uLn:{value:S.leafn},uChK:S.uChK},
  vhead:INST+TINT+WIND+`attribute vec4 aC,aW,aK,iP,iQ;varying vec4 vK;varying float vCr;`,
  vtx:`{float sl=mod(iQ.w+.5,64.);vec2 o=uTl[int(sl)].xy;vec3 b=vec3(iP.x+o.x,iP.z,iP.y+o.y);vF=lod(b);float cr=floor(iQ.z)/8.,l=fract(iQ.z)-.5,sd=iQ.y;vec3 q=p*iP.w;float cl=cos(l),nl=sin(l),cy=cos(iQ.x),sy=sin(iQ.x);
    q=vec3(q.x*cl+q.y*nl,q.y*cl-q.x*nl,q.z);n=vec3(n.x*cl+n.y*nl,n.y*cl-n.x*nl,n.z);w=vec3(q.x*cy-q.z*sy,q.y,q.x*sy+q.z*cy);n=vec3(n.x*cy-n.z*sy,n.y,n.x*sy+n.z*cy);
    w=blow(w,b,max(q.y,0.),aW,sd)+b;w.y-=sag(b.xz);float hf=sqrt(aW.x);vCol.rgb=aC.rgb*2.*(aK.x>.5?forest(b,sd,.25):vec3(.8+.4*fract(sd*5.7)));vK=vec4(aK.x,aC.a*mix(1.,.35+.65*smoothstep(.05,.9,hf),cr*.8),mix(1.,.35+.65*smoothstep(.2,.85,hf),cr),0.);if(vF<=0.)w=vec3(0.);}`,
  fhead:`uniform sampler2D uLn;varying vec4 vK;varying float vF;`,
  srf:`${FADE}{if(uPass==0){   // leaves finer than a pixel cover a part of it, not all or nothing
      vec2 q=vUv*vec2(2048.,1024.),qx=dFdx(q),qy=dFdy(q);float mp=.5*log2(max(max(dot(qx,qx),dot(qy,qy)),1.));cov=mix(cov,sat(tx.a*1.75-.12),smoothstep(1.,3.,mp)*(vK.x>1.5?.35:.8));if(cov<.06)discard;}vec3 nn=texture(uLn,vUv).xyz;vec3 t=vec3(nn.xy*2.-1.,.8);if(vK.x>1.5)s.N=normalize(vN);t.xy*=vK.x<.5?1.3:.8;s.N=bump(s.N,vP,vUv,normalize(t));float lf=step(.5,vK.x);s.ao=vK.y;s.vis=vK.z;s.trans*=lf*(.35+.9*nn.z)*vK.y;s.rough=mix(.85,.56,lf);s.spec=.028*(.3+.7*vK.y);}`})}

// ---------- pictures of plants from 8 sides at 4 heights. two textures: colour (square root) with cover, normal with ambient occlusion; both already multiplied by the cover, which makes their small versions right
export const EL=[0,.38,.86,1.42];
export function impostors(ctx,S,geos,clumps){const Q=ctx.q.tier>1?96:64,COLS=2,n=KINDS.length+clumps.length,rows=Math.ceil(n/COLS),W=Q*8*COLS,H=Q*4*rows,R0=ctx.renderer,mk=()=>new THREE.WebGLRenderTarget(W,H,{type:THREE.UnsignedByteType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,anisotropy:2}),
    tmp=new THREE.WebGLRenderTarget(Q*8,Q*4,{type:THREE.UnsignedByteType,depthBuffer:true,samples:4,generateMipmaps:false,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),paste=new THREE.ShaderMaterial({uniforms:{uT:{value:tmp.texture}},vertexShader:ctx.passVS,fragmentShader:'varying vec2 vUv;uniform sampler2D uT;void main(){gl_FragColor=texture2D(uT,vUv);}',depthTest:false,depthWrite:false,blending:THREE.NoBlending});   // one kind at a time with many samples, then into the big picture
  const col=mk(),nor=mk(),sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,200),mode={value:0},mats=[];
  const mat=new THREE.ShaderMaterial({uniforms:{uMap:{value:S.leaf},uLn:{value:S.leafn},uMode:mode,uM:{value:new THREE.Vector4(0,0,0,1)},uYaw:{value:0},uTint:{value:1}},side:THREE.DoubleSide,vertexShader:`attribute vec4 aC,aW,aK;uniform vec4 uM;uniform float uYaw;varying vec2 vUv;varying vec3 vN;varying vec4 vC;varying float vK;void main(){vUv=uv;float c=cos(uYaw),s=sin(uYaw);vec3 p=position*uM.w;vN=vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c);p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c)+uM.xyz;vC=aC;vK=aK.x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform sampler2D uMap,uLn;uniform int uMode;uniform float uTint;varying vec2 vUv;varying vec3 vN;varying vec4 vC;varying float vK;void main(){vec4 t=texture2D(uMap,vUv);if(t.a<.33)discard;vec3 N=normalize(vN);if(!gl_FrontFacing&&vK<1.5)N=-N;gl_FragColor=uMode==0?vec4(sqrt(clamp(t.rgb*vC.rgb*2.*uTint,0.,1.)),1.):vec4(N*.5+.5,vC.a);}`});
  // the second picture keeps ambient occlusion in its alpha, so it cannot also carry the cover: the first one's is used
  const info=[],old=R0.getRenderTarget(),oc=new THREE.Color(),oa=R0.getClearAlpha();R0.getClearColor(oc);const ac=R0.autoClear;R0.autoClear=false;
  const list=[...KINDS.map((k,i)=>({hc:k.hc,r:k.r,put:[{g:geos[i][1],m:[0,0,0,1],yaw:0}]})),...clumps];
  for(const rt of[col,nor]){mode.value=rt===col?0:1;
    list.forEach((k,i)=>{while(sc.children.length)sc.remove(sc.children[0]);for(const q of k.put){const m=new THREE.Mesh(q.g,mat);m.frustumCulled=false;m.onBeforeRender=()=>{mat.uniforms.uM.value.set(...q.m);mat.uniforms.uYaw.value=q.yaw;mat.uniforms.uTint.value=q.t||1;mat.uniformsNeedUpdate=true};sc.add(m)}
      const bx=(i%COLS)*Q*8,by=Math.floor(i/COLS)*Q*4;info[i]=new THREE.Vector4(bx/W,by/H,k.r,k.hc);tmp.viewport.set(0,0,Q*8,Q*4);R0.setRenderTarget(tmp);R0.setClearColor(0,0);R0.clear(true,true,false);
      for(let e=0;e<4;e++)for(let a=0;a<8;a++){const t=a/8*TAU,E=EL[e],d=V(Math.cos(E)*Math.sin(t),Math.sin(E),Math.cos(E)*Math.cos(t));cam.left=cam.bottom=-k.r;cam.right=cam.top=k.r;cam.updateProjectionMatrix();cam.position.set(0,k.hc,0).addScaledVector(d,100);cam.up.set(0,1,0);cam.lookAt(0,k.hc,0);cam.updateMatrixWorld();tmp.viewport.set(a*Q,e*Q,Q,Q);R0.setRenderTarget(tmp);R0.render(sc,cam)}
      rt.viewport.set(bx,by,Q*8,Q*4);ctx.pass(paste,rt)})}
  tmp.dispose();paste.dispose();mat.dispose();
  R0.setClearColor(oc,oa);R0.autoClear=ac;R0.setRenderTarget(old);
  const uSp={value:Array.from({length:16},(_,i)=>info[i]||info[0])},grid=new THREE.Vector4(Q/W,Q/H,.5/W,.5/H);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([0,0,1,0,1,1,0,1]),2));g.setIndex([0,1,2,0,2,3]);
  const mt=ctx.std({cut:.5,rough:.75,spec:.03,trans:[1,1,1],uniforms:{uTl:S.uTl,uR:{value:new THREE.Vector4()},uSp,uGrid:{value:grid},uIc:{value:col.texture},uIn:{value:nor.texture},uChK:S.uChK},
    vhead:INST+TINT+`attribute vec4 iP,iQ;uniform vec4 uSp[16];varying vec4 vA,vB;varying vec4 vI;varying vec3 vTi;`,
    vtx:`{float sl=mod(iQ.w+.5,64.),sp=floor((iQ.w+.5)/64.);vec2 o=uTl[int(sl)].xy;vec3 b=vec3(iP.x+o.x,iP.z,iP.y+o.y);vec4 k=uSp[int(sp)];vF=lod(b,sp>8.5?1.:clamp(k.z/10.,.42,1.));float l=sp<3.?fract(iQ.z)-.5:0.;b.y-=sag(b.xz);vec3 off=vec3(sin(l)*k.w,k.w*cos(l),0.)*iP.w;float cy=cos(iQ.x),sy=sin(iQ.x);off=vec3(off.x*cy,off.y,off.x*sy);vec3 c=b+off;
      vec3 D=normalize(uCam-c);if(abs(D.y)>.995)D=normalize(vec3(D.x+.05,D.y,D.z+.05));vec3 X=normalize(cross(vec3(0.,1.,0.),D)),Y=cross(D,X);w=c+(X*position.x+Y*position.y)*k.z*iP.w;
      vec3 O=vec3(D.x*cy+D.z*sy,D.y,-D.x*sy+D.z*cy);float az=atan(O.x,O.z)/6.2831853*8.;az=az<0.?az+8.:az;float a0=floor(az),el=asin(clamp(O.y,0.,1.)),e0=el<${EL[1]}?0.:el<${EL[2]}?1.:2.,et=e0<.5?el/${EL[1]}:e0<1.5?(el-${EL[1]})/${(EL[2]-EL[1]).toFixed(3)}:min(1.,(el-${EL[2]})/${(EL[3]-EL[2]).toFixed(3)});
      vA=vec4(k.xy,mod(a0,8.),az-a0);vB=vec4(e0,smoothstep(.15,.85,et),mod(a0+1.,8.),k.w*2.*iP.w);vI=vec4(iQ.x,floor(iQ.z)/8.,iQ.y,b.y);vTi=forest(b,iQ.y,sp<8.5?.25:.12);if(vF<=0.)w=vec3(0.);}`,
    fhead:`uniform sampler2D uIc,uIn;uniform vec4 uGrid;varying vec4 vA,vB,vI;varying vec3 vTi;varying float vF;vec2 fr(float a,float e){return vA.xy+(vec2(a,e)+clamp(vUv,.012,.988))*uGrid.xy;}`,
    srf:`{vec2 a=fr(vA.z,vB.x),b=fr(vB.z,vB.x),c=fr(vA.z,vB.x+1.),d=fr(vB.z,vB.x+1.);float t=vA.w,e=vB.y;t=smoothstep(.2,.8,t);vec4 q=mix(mix(texture(uIc,a),texture(uIc,b),t),mix(texture(uIc,c),texture(uIc,d),t),e);if(q.a<.08)discard;
      vec2 u=e>.5?(t>.5?d:c):(t>.5?b:a);vec4 m=texture(uIn,u);float ca=max(texture(uIc,u).a,.05);vec3 N=m.xyz/ca*2.-1.;float ao=sat(m.a/ca);float cy=cos(vI.x),sy=sin(vI.x);N=normalize(vec3(N.x*cy-N.z*sy,N.y,N.x*sy+N.z*cy)+vec3(0.,.15,0.));vec3 al=q.rgb/q.a;al*=al;
      float hf=sat((vP.y-vI.w)/vB.w);cov=sat((q.a-.42)/max(fwidth(q.a),.12)+.5);if(uPass!=0&&q.a<.42)discard;if(uPass==0&&cov<.02)discard;cov*=smoothstep(0.,1.,vF);if(vF<.999&&vF<=ign(gl_FragCoord.xy))discard;
      s.N=N;s.alb=al*vTi*mix(.62,1.08,smoothstep(.1,.95,hf));s.trans=s.alb*vec3(1.05,1.35,.5)*.5*ao;s.ao=ao*mix(1.,.35+.65*smoothstep(.05,.9,hf),vI.y*.8);s.vis=mix(1.,.35+.65*smoothstep(.2,.85,hf),vI.y)*mix(.7,1.,ao);s.rough=.6;}`});
  return{geo:g,mat:mt,col,nor}}

// ---------- everything together: models, materials, and the lists the streaming code (isles.js) fills
export async function plants(ctx,S){S.leaf=ctx.tex('assets/isles/leaf.webp',{aniso:4});S.leafn=ctx.tex('assets/isles/leafn.webp',{srgb:false,aniso:2});S.uChK??={value:new THREE.Vector4(20,17,30,.6)};
  const geos=KINDS.map(k=>[0,1,2].map(l=>k.f(k.o,l).build())),mat=foliage(ctx,S),near=[],P={};
  KINDS.forEach((k,i)=>{k.lk=clamp(k.r/10,.42,1);near.push([0,1,2].map(l=>new Pool(ctx,geos[i][l],mat,[64,400,900][l],{range:LODR[l].map(x=>x*k.lk),order:2})));k.tris=near[i].map(q=>q.tris)});
  // shade: the far models, those round the aircraft first, so that the sharp map draws only them. mirror picture: the far models near by, pictures further off
  const proxy=KINDS.map((k,i)=>new Pool(ctx,geos[i][2],mat,600,{layers:[1],split:true})),mir=KINDS.map((k,i)=>new Pool(ctx,geos[i][2],mat,200,{layers:[2],range:[0,0,130,160]}));
  // clumps for far away: a patch of forest 32 m across: rim with palms, inner forest, low scrub
  const r=rng(77),clump=(n,pick,R0,sc)=>Array.from({length:n},(_,i)=>{const a=i*2.39996,k=R0*Math.sqrt((i+.5)/n),s=pick(i,r());return{g:geos[s][2],m:[Math.cos(a)*k,0,Math.sin(a)*k,sc*(.85+r()*.3)],yaw:r()*TAU,t:.8+r()*.4}});
  const clumps=[{hc:9,r:22,put:clump(17,(i,x)=>x<.62?(x<.3?0:1):x<.85?4:3,15,1)},{hc:7,r:21,put:clump(17,(i,x)=>x<.24?0:x<.45?3:x<.85?4:5,15,1)},{hc:2,r:18,put:clump(20,(i,x)=>x<.6?6:x<.8?8:x<.92?7:2,15,1.25)}];
  let imp=null;P.ready=(async()=>{await Promise.all([S.leaf.ready,S.leafn.ready]);imp=P.imp=impostors(ctx,S,geos,clumps);P.one=new Pool(ctx,imp.geo,imp.mat,8192,{range:LODR[3],order:3});P.mirI=new Pool(ctx,imp.geo,imp.mat,4096,{range:[128,158,2400,3000],layers:[2],order:3});P.clump=new Pool(ctx,imp.geo,imp.mat,8192,{range:LODR[4],order:3})})();ctx.wait(P.ready);
  return Object.assign(P,{geos,mat,near,proxy,mir})}
