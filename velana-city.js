// The cities: Male, Hulhumale, Vilimale, the works on Gulhifalhu and Thilafushi, and all low buildings of the airport island. One mesh a district, one material; facades from a small set of drawn tiles (4 bays x 4 storeys).
import * as THREE from './lib/three.module.js';
import {texArray,rng,area,copies,pairs} from './velana-kit.js';
const {hypot,round,max,min,floor,cos,sin,PI,abs,sqrt}=Math;
const F={plain:0,balcony:1,recess:2,strip:3,glass:4,old:5,raw:6,shop:7,metal:8,tower:9,school:10,blind:11,roof:12,sheet:13,hiyaa:14,flat:15};
export const G0=1.98;             // where the ground lies in a city
export function city(ctx,V,bin){
  const U=V.U,A='assets/velana/',q=ctx.q.tier;U.uFC={value:texArray(ctx,Array.from({length:16},(_,k)=>A+'fac_c_'+k+'.webp'),512,true)};U.uFM={value:texArray(ctx,Array.from({length:16},(_,k)=>A+'fac_m_'+k+'.webp'),512,false)};
  // uv: bays and storeys. aC tint. aF: tile, seed, storeys, kind of street level
  const mat=ctx.std({double:true,uniforms:{uFC:U.uFC,uFM:U.uFM,uOn:U.uOn},vhead:'attribute vec4 aC;attribute vec4 aF;varying vec3 vT;flat varying vec4 vF;varying float vH;',vtx:'vT=aC.rgb*aC.rgb;vF=aF;vH=aC.a*255.;',
    fhead:'varying vec3 vT;flat varying vec4 vF;varying float vH;uniform sampler2DArray uFC,uFM;uniform float uOn;',
    srf:`int L=int(vF.x+.5);float sd=vF.y;vec2 f=vUv;bool wall=L<12||L>13;vec2 bay=floor(f);
if(!gl_FrontFacing){s.alb=vec3(.45,.44,.42)*(.8+.2*vT);s.N=-normalize(vN);s.rough=.9;}
else if(wall){int l=L;vec2 off=vec2(mod(sd,4.),mod(floor(sd/4.),4.));vec2 t=(f+off)*.25;
  if(f.y<1.&&vF.w>.5&&vF.z>1.5&&L!=8){l=7;t=vec2(f.x+off.x,fract(clamp(f.y,.004,.996))+vF.w-1.)*.25;}
  t.y=-t.y;vec2 gx=dFdx(f)*.25,gy=dFdy(f)*.25;gx.y=-gx.y;gy.y=-gy.y;
  vec4 c=textureGrad(uFC,vec3(t,float(l)),gx,gy);if(l==11||l==5)c.rgb=mix(c.rgb,vec3(.60,.59,.57),(l==11?.5:.35)*smoothstep(.22,.42,c.g));vec3 m=textureGrad(uFM,vec3(t,float(l)),gx,gy).rgb;s.alb=c.rgb*mix(vec3(1.),vT*1.38,m.b);s.alb=mix(s.alb,s.alb*s.alb*1.9,.30)*(L==11?.95:1.)*(.86+.28*texture(uNoise,vec2(vP.x+vP.z+uOrg.x,vP.y*2.+sd*9.)/110.).r);if(l==4)s.alb+=vT*.15;s.rough=mix(.86,.07,m.r);s.spec=mix(.035,.09,m.r);
  vec3 h=hash32(bay+sd*7.31);float lit=step(h.x,(l==7?.72:L==4||L==3?.26:.36)*smoothstep(.1,1.,uOn));s.emi=m.g*mix(vec3(1.,.60,.27),vec3(.80,.92,1.),step(.68,h.y))*lit*(.25+h.z*h.z)*.55*mix(vec3(1.),c.rgb*2.5+.2,.5);
  s.emi+=s.alb*vec3(1.,.72,.42)*.16*uOn*exp(-max(vH-1.,0.)*.30);s.ao=mix(.5,1.,sat(vH*.085+.1));}
else{vec2 t=L==12?absXZ(vP)/12.8:f/12.8;vec3 c=texture(uFC,vec3(t,float(L))).rgb;s.alb=c*vT*1.55;s.rough=L==12?.93:.55;float d=texture(uNoise,absXZ(vP)/90.+sd*.1).r;s.alb*=.72+.56*d;}`});
  const dv=new DataView(bin),cs=[],r=rng(9),squares=new Map();   // squares: which houses stand in each 64 m, for hit()
  const note=(pt,h)=>{const xs=pt.map(p=>p[0]),zs=pt.map(p=>p[1]),o={pt,h};for(let a=floor(min(...xs)/64);a<=floor(max(...xs)/64);a++)for(let b=floor(min(...zs)/64);b<=floor(max(...zs)/64);b++){const k=a*4096+b;let l=squares.get(k);if(!l)squares.set(k,l=[]);l.push(o)}return o};
  for(const c of V.data.chunks){let o=c.off,nv=0,ni=0;const cap=c.v*8,P=new Float32Array(cap*3),N=new Int8Array(cap*4),T=new Float32Array(cap*2),K=new Uint8Array(cap*4),E=new Uint8Array(cap*4),I=new Uint32Array(c.v*14),tanks=[],huts=[];
    const v=(x,y,z,nx,ny,nz,u,w,k,h,e)=>{P[nv*3]=x;P[nv*3+1]=y;P[nv*3+2]=z;N[nv*4]=nx*127;N[nv*4+1]=ny*127;N[nv*4+2]=nz*127;T[nv*2]=u;T[nv*2+1]=w;K[nv*4]=k[0];K[nv*4+1]=k[1];K[nv*4+2]=k[2];K[nv*4+3]=min(255,h);E.set(e,nv*4);return nv++};
    for(let b=0;b<c.count;b++){const n=dv.getUint8(o),st=dv.getUint8(o+1),roof=dv.getUint8(o+2),sd=dv.getUint8(o+3),H=dv.getUint16(o+4,true)/10,lv=max(1,dv.getUint8(o+6)),wc=[dv.getUint8(o+7),dv.getUint8(o+8),dv.getUint8(o+9)],rc=[dv.getUint8(o+12),dv.getUint8(o+13),dv.getUint8(o+14)];o+=16;
      const pt=[];for(let i=0;i<n;i++)pt.push([dv.getInt16(o+i*4,true)/10,dv.getInt16(o+i*4+2,true)/10]);const fl=[];for(let i=0;i<n;i++)fl.push(dv.getUint8(o+4*n+i));o+=4*n+((n+3)>>2)*4;
      if(n<3)continue;note(pt.map(p=>[p[0]+c.x,p[1]+c.z]),G0+H+1);const sg=area(pt)>0?1:-1,rh=roof?0:st===F.hiyaa?1.2:H-lv*(st===F.metal?4.6:3.15)>.3?.85:0,y1=G0+H,yr=y1-rh;let sx=0,sz=0;for(const p of pt){sx+=p[0]/n;sz+=p[1]/n}
      for(let i=0;i<n;i++){const j=(i+1)%n,a=sg>0?pt[j]:pt[i],d=sg>0?pt[i]:pt[j],l=hypot(d[0]-a[0],d[1]-a[1]);if(l<.05)continue;const nx=-(d[1]-a[1])/l,nz=(d[0]-a[0])/l,blind=fl[i]&&st!==F.metal,t=blind&&st<F.hiyaa?F.blind:st,bw=t===F.metal?4:3.2,nb=max(1,round(l/bw))*(l<1.6?.5:1),e=[t,sd,lv,blind||st>=F.hiyaa||c.n==='hulh'?0:1+((sd>>3)+i)%4],vt=st>=F.hiyaa?lv:H/(st===F.metal?4.6:lv>3?3.15:3.3);   // which street level: picture rows count from the top
        const k=v(a[0],G0-1.5,a[1],nx,0,nz,0,-1.2/3.2,wc,0,e);v(d[0],G0-1.5,d[1],nx,0,nz,nb,-1.2/3.2,wc,0,e);v(d[0],y1,d[1],nx,0,nz,nb,vt,wc,H,e);v(a[0],y1,a[1],nx,0,nz,0,vt,wc,H,e);I[ni++]=k;I[ni++]=k+1;I[ni++]=k+2;I[ni++]=k;I[ni++]=k+2;I[ni++]=k+3}
      // roof: flat behind a parapet, or a low ridge of sheet over four-cornered houses
      if(roof&&n===4){const e0=hypot(pt[1][0]-pt[0][0],pt[1][1]-pt[0][1]),e1=hypot(pt[2][0]-pt[1][0],pt[2][1]-pt[1][1]),R=e0>=e1?pt:[pt[1],pt[2],pt[3],pt[0]],Lg=max(e0,e1),Wd=min(e0,e1),h=st===F.flat?min(3.6,Wd*.24):min(2.6,Wd*.13),m0=[(R[0][0]+R[3][0])/2,(R[0][1]+R[3][1])/2],m1=[(R[1][0]+R[2][0])/2,(R[1][1]+R[2][1])/2],e=[F.sheet,sd,0,0],s=hypot(Wd/2,h);
        for(const[p,q2,a,b]of[[R[0],R[1],m1,m0],[R[2],R[3],m0,m1]]){let nx=-(q2[1]-p[1])/Lg,nz=(q2[0]-p[0])/Lg;const cx=(p[0]+q2[0])/2-sx,cz=(p[1]+q2[1])/2-sz;if(nx*cx+nz*cz<0){nx=-nx;nz=-nz}const ny=Wd/2/s,ns=h/s,k=v(p[0]+nx*.35,y1-.05,p[1]+nz*.35,nx*ns,ny,nz*ns,0,0,rc,H,e);v(q2[0]+nx*.35,y1-.05,q2[1]+nz*.35,nx*ns,ny,nz*ns,Lg,0,rc,H,e);v(a[0],y1+h,a[1],nx*ns,ny,nz*ns,Lg,s,rc,H,e);v(b[0],y1+h,b[1],nx*ns,ny,nz*ns,0,s,rc,H,e);sg>0?(I[ni++]=k,I[ni++]=k+2,I[ni++]=k+1,I[ni++]=k,I[ni++]=k+3,I[ni++]=k+2):(I[ni++]=k,I[ni++]=k+1,I[ni++]=k+2,I[ni++]=k,I[ni++]=k+2,I[ni++]=k+3)}
        for(const[p,q2,m]of[[R[3],R[0],m0],[R[1],R[2],m1]]){const l=hypot(q2[0]-p[0],q2[1]-p[1]);let nx=-(q2[1]-p[1])/l,nz=(q2[0]-p[0])/l;if(nx*(m[0]-sx)+nz*(m[1]-sz)<0){nx=-nx;nz=-nz}const e2=[st===F.metal?F.metal:F.blind,sd,lv,0],gc=st===F.flat?[232,232,229]:wc,k=v(p[0],y1,p[1],nx,0,nz,0,.5,gc,H,e2);v(q2[0],y1,q2[1],nx,0,nz,1,.5,gc,H,e2);v(m[0],y1+h,m[1],nx,0,nz,.5,1,gc,H,e2);sg>0?(I[ni++]=k,I[ni++]=k+2,I[ni++]=k+1):(I[ni++]=k,I[ni++]=k+1,I[ni++]=k+2)}}
      else{const S=pt.map(p=>new THREE.Vector2(p[0],p[1]));if(sg<0)S.reverse();const tr=THREE.ShapeUtils.triangulateShape(S,[]),e=[roof?F.sheet:F.roof,sd,0,0],k=nv;for(const p of S)v(p.x,yr,p.y,0,1,0,p.x,p.y,rc,H,e);for(const t of tr){I[ni++]=k+t[0];I[ni++]=k+t[2];I[ni++]=k+t[1]}
        if(!roof&&abs(area(pt))>45){let rx=pt[1][0]-pt[0][0],rz=pt[1][1]-pt[0][1];const l=hypot(rx,rz)||1,h=Math.atan2(rx/l,-rz/l),ins=(t)=>[sx+(pt[t%n][0]-sx)*.55,sz+(pt[t%n][1]-sz)*.55],a=ins(sd),b2=ins(sd+1+(sd>>4)%2);
          if(sd%4)tanks.push([a[0]+c.x,yr,a[1]+c.z,h,.8+(sd%7)*.07,sd%3?[.02,.022,.025]:[.05,.16,.34]]);if(sd%4===1)tanks.push([a[0]+c.x+cos(h)*1.7,yr,a[1]+c.z+sin(h)*1.7,h,.75+(sd%5)*.07,sd%3?[.02,.022,.025]:[.42,.43,.43]]);
          if(lv>2)huts.push([b2[0]+c.x,yr,b2[1]+c.z,h,[1.6+(sd%4)*.25,2.5+(sd%3)*.3,2.2+(sd%5)*.35],wc.map(q0=>(q0/255)**2*.95)])}}}
    const g=new THREE.BufferGeometry(),at=(n0,a,s,nm)=>g.setAttribute(n0,new THREE.BufferAttribute(a.slice(0,nv*s),s,nm));at('position',P,3);at('normal',N,4,true);at('uv',T,2);at('aC',K,4,true);at('aF',E,4);g.setIndex(new THREE.BufferAttribute(nv<65536?Uint16Array.from(I.subarray(0,ni)):I.slice(0,ni),1));g.computeBoundingSphere();
    const an=ctx.anchor(c.x,c.z),m=new THREE.Mesh(g,mat);an.add(m);const near=c.x>-600&&c.n==='hulh';if(near)ctx.flag(m,{cast:true,mirror:true});else if(c.n.startsWith('hml')||c.n.startsWith('male'))ctx.flag(m,{cast:false,mirror:true});cs.push({c,m,an,tanks,huts,tris:ni/3,R:g.boundingSphere.radius})}
  return{cs,mat,note,squares}}
