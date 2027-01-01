// The island airports: real outline where there is one, runway and stands from regions.json, buildings made here.
import * as THREE from 'three';
import {Kit,pairs,area,hex,U,patch,bldMat} from './kit.js?v=4';
import {ground,paint,sign,lamps,rand,W} from './world.js?v=4';
const {sin,cos,PI,hypot,max,min,floor,abs,round}=Math;
export const inside=(R,x,z)=>{let c=false;for(let i=0,j=R.length-1;i<R.length;j=i++)if((R[i][1]>z)!==(R[j][1]>z)&&x<(R[j][0]-R[i][0])*(z-R[i][1])/(R[j][1]-R[i][1])+R[i][0])c=!c;return c};
// flat painted shapes on the ground
export function painted(f,order=8){const P=[],C=[],I=[];const q=(a,b,c,d,C0)=>{if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0)[a,b,c,d]=[d,c,b,a];const i=P.length/3;for(const p of[a,b,c,d]){P.push(p[0],.02,p[1]);C.push(...C0)}I.push(i,i+1,i+2,i,i+2,i+3)};
  const o={q,r:(x0,z0,x1,z1,C0)=>q([x0,z1],[x1,z1],[x1,z0],[x0,z0],C0),line:(p,w,C0)=>{for(let i=0;i<p.length-1;i++){const[x,z]=p[i],[X,Z]=p[i+1],l=hypot(X-x,Z-z);if(l<.05)continue;const nx=-(Z-z)/l*w/2,nz=(X-x)/l*w/2;q([x-nx,z-nz],[X-nx,Z-nz],[X+nx,Z+nz],[x+nx,z+nz],C0)}}};f(o);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);const n=new Float32Array(P.length);for(let i=1;i<n.length;i+=3)n[i]=1;g.setAttribute('normal',new THREE.BufferAttribute(n,3));
  const m=patch(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:THREE.DoubleSide}),{key:'mk',fb:'diffuseColor.rgb*=.72+.36*texture2D(noise,vW.xz/7.).b;'});m.polygonOffset=true;m.polygonOffsetFactor=-order;m.polygonOffsetUnits=-order*7.5;const h=new THREE.Mesh(g,m);h.receiveShadow=true;h.renderOrder=order;return h}
export const YE=[1,.60,.02],WH=[.86,.86,.84],RD=[.80,.06,.04];
export function buildRegion(g,id,name,tier,scene){
  const S=new THREE.Group();scene.add(S);const hw=g.W/2,L=g.L/2,r=rand(round(g.L)+id.charCodeAt(0));U.pools.value.forEach(p=>p.z=-1);
  S.add(ground(2,g.taxi,0,3),ground(3,g.apron,0,4),ground(1,g.runway,0,5,[0,-L,L,hw]));
  const num=h=>String(round(((h%360)+360)%360/10)||36).padStart(2,'0');
  S.add(painted(({r,line})=>{for(const s of[-1,1])r(s*(hw-1)-.45,-L,s*(hw-1)+.45,L,WH);for(let z=-L+75;z<L-75;z+=50)r(-.45,z,.45,z+28,WH);
    for(const d of[-1,1]){const at=(a,b,x0,x1)=>{const p=d*(L-a),q=d*(L-b);r(x0,min(p,q),x1,max(p,q),WH)};at(0,1.5,-hw+1,hw-1);const n=hw>20?6:4;for(let i=0;i<n;i++)for(const s of[-1,1]){const x=s*(2+i*3.4);at(5,32,min(x,x+s*1.7),max(x,x+s*1.7))}const am=L>700?300:170;for(const s of[-1,1]){at(am,am+40,s*9-2.5,s*9+2.5)}}
    line([[0,g.zN],[g.lane,g.zN]],.45,YE);line([[g.lane,g.zN],[g.lane,g.zS]],.5,YE);line([[g.lane,g.zS],[0,g.zS]],.45,YE);for(const z of[g.zN,g.zS])for(let i=0;i<4;i++){const x=-hw-38-i*1.1;if(i<2)r(x,z-9,x+.4,z+9,YE);else for(let q=-9;q<9;q+=2)r(x,z+q,x+.4,z+q+1,YE)}
    if(!g.tight){const rx=g.term.x1+5;r(rx,g.term.z0-8,rx+.3,g.term.z1+8,WH)}}));
  S.add(paint(num(g.hdg),0,L-44,11,15,0),paint(num(g.hdg+180),0,-L+44,11,15,PI));
  const k=new Kit();
  // ---------- terminal
  const Q=g.term,zc=(Q.z0+Q.z1)/2,span=Q.z1-Q.z0,xf=Q.x1,dp=Q.x1-Q.x0,h=tier===1?5.4:tier===2?7.5:9;
  const z0=zc-span/2,z1=zc+span/2;k.box(xf-dp,0,z0,xf,h*.42,z1,W.off,1);k.box(xf-dp+.5,h*.42,z0+.5,xf-.5,h,z1-.5,W.glass,2,W.off);
  const roof=tier===1?hex('#2f7f86'):W.white,G=[],N=40;for(let i=0;i<=N;i++){const t=i/N,z=z0-7+(span+14)*t;G.push(Array.from({length:11},(_,j)=>{const u=j/10,x=xf-dp-7+(dp+15)*u;let y;if(tier===1)y=h+.3+4.2*(1-abs(u*2-1));else if(tier===2)y=h+.4+4*sin(PI*u)**.8+1.3*sin(t*PI*6)*(.4+u);else y=h+.6+6*sin(PI*u)**.9*(.45+.55*cos((t-.5)*PI*1.15))+2.2*abs(t-.5)*2*u;return[x,y,z]}))}
  k.skin(G,roof,tier===1?3:0,true);k.skin(G.map(a=>a.map(p=>[p[0],p[1]-.5,p[2]])),W.off,0,false);for(const e of[0,10])for(let i=0;i<N;i++){const a=G[i][e],b=G[i+1][e],l=p=>[p[0],p[1]-.5,p[2]];e?k.quad(l(b),l(a),a,b,W.white):k.quad(l(a),l(b),b,a,W.white)}for(const i of[0,N])for(let j=0;j<10;j++){const a=G[i][j],b=G[i][j+1],l=p=>[p[0],p[1]-.5,p[2]];i?k.quad(l(a),l(b),b,a,W.white):k.quad(l(b),l(a),a,b,W.white)}
  if(tier>1)for(let i=5;i<N-3;i+=6)for(const j of[4,5])for(let u=0;u<3;u++){const a=G[i+u][j],b=G[i+u+1][j],c=G[i+u+1][j+1],d=G[i+u][j+1],l=p=>[p[0],p[1]+.3,p[2]];k.quad(l(a),l(b),l(c),l(d),W.glass,2,i)}
  for(let z=z0;z<=z1;z+=12)for(const x of[xf+6,xf-dp-5])k.cyl(x,z,0,h-.1,.25,.25,W.white,7,0,false);
  const s=sign(name.toUpperCase()+' AIRPORT',min(span*.6,54),tier===1?2.6:3.6,'#ffffff','#0e5f74');s.position.set(xf+8.3,h+(tier===1?-.6:-1),zc);s.rotation.y=PI/2;S.add(s);
  // VIP lounge, tower, fire station, hangar, tanks
  const bx=xf-dp;const tz=z1+(tier===1?16:22);k.box(bx,0,tz-7,bx+14,7,tz+7,W.off,1);k.cyl(bx+7,tz,7,tier===1?15:tier===2?22:31,2.7,2.3,W.white,14);const th=tier===1?15:tier===2?22:31;k.cyl(bx+7,tz,th,th+1.6,2.4,4.6,W.white,14);k.cyl(bx+7,tz,th+1.6,th+4.6,4.3,5,W.glass,14,2,false);k.cyl(bx+7,tz,th+4.6,th+5.2,5.5,5.5,W.teal,14);k.cyl(bx+7,tz,th+5.2,th+10,.12,.06,W.red,5);k.cyl(bx+7,tz,th+10,th+10.4,.3,.3,[1,.05,.03],6,4);
  const fz=z0-30;k.box(bx+2,0,fz-13,bx+22,6.4,fz+13,hex('#d9d6cc'),3,W.grey);for(let i=0;i<3;i++)k.quad([bx+22.06,.1,fz-3.6+i*8-2.6],[bx+22.06,.1,fz-3.6+i*8-8.6],[bx+22.06,4.8,fz-3.6+i*8-8.6],[bx+22.06,4.8,fz-3.6+i*8-2.6],W.red,3);k.home();
  {const V=new Kit();}
  // ---------- seaplane pier
  const P=g.pier,ph=-.5;k.box(P.shore-14,ph-.5,P.z-3,P.x,ph,P.z+3,hex('#b08a5e'));k.box(P.x-3,ph-.5,P.z-76,P.x+3,ph,P.z+84,hex('#b08a5e'));for(let z=P.z-74;z<P.z+84;z+=12)for(const e of[-2.7,2.7])k.cyl(P.x+e,z,-4,ph+.9,.22,.22,hex('#6f5437'),6);
  k.box(P.shore-26,0,P.z-11,P.shore-10,3.4,P.z+11,W.glass,2,W.wood);{const a=[P.shore-18,P.z],b=12,t=15;for(const[p,q]of[[[a[0]-b,a[1]-t],[a[0]+b,a[1]-t]],[[a[0]+b,a[1]-t],[a[0]+b,a[1]+t]],[[a[0]+b,a[1]+t],[a[0]-b,a[1]+t]],[[a[0]-b,a[1]+t],[a[0]-b,a[1]-t]]]){k.tri([p[0],3.3,p[1]],[a[0],9,a[1]],[q[0],3.3,q[1]],W.thatch);k.tri([p[0],3.3,p[1]],[q[0],3.3,q[1]],[a[0],9,a[1]],W.thatch)}}
  // masts
  let m=0;const mast=new Set();for(let z0=g.zN+80;z0<g.zE+30;z0+=tier===1?70:88){/* never on the lead-in line of a stand: between two stands instead */let z=z0,x=Q.x1+(g.tight?-9:6);const st=g.stands.reduce((a,b)=>abs(b.z-z0)<abs(a.z-z0)?b:a),hw=st.t==='W'?34:st.t==='N'?21:17.5;if(abs(st.z-z0)<hw){z=st.z+(z0<st.z?-hw:hw);x=min(x,st.x-6)}if(mast.has(round(z)))continue;mast.add(round(z));k.cyl(x,z,0,18,.3,.16,W.steel,7);k.box(x-.2,17.2,z-1.7,x+.6,18.3,z+1.7,W.steel);k.box(x+.6,17.3,z-1.6,x+.75,18.2,z+1.6,W.lamp,4);if(m<20)U.pools.value[m++].set(x+42,z,54)}U.pools.value[20].set(P.x,P.z-35,46);U.pools.value[21].set(P.x,P.z+45,46);
  S.add(k.mesh());
  // ---------- lights
  {const A=[],C0=[],Z=[],a=(x,y,z,c,q)=>{A.push(x,y,z);C0.push(...c);Z.push(q)},w=[1,.95,.8],Re=[1,.06,.03],Gr=[.05,1,.35],B=[.12,.28,1];for(let z=-L;z<=L;z+=50)for(const e of[-1,1])a(e*(hw+1),.4,z,w,3);for(const d of[-1,1])for(let i=-6;i<=6;i++){a(i*hw/6.5,.4,d*(L+1),d>0?Gr:Re,2.4)}for(let i=0;i<4;i++)a(-(hw+14+i*7),.8,L-(L>700?300:170),i<2?w:Re,5);
    for(let z=g.zN;z<g.zS;z+=24)for(const e of[-11,11])a(g.lane+e,.4,z,B,2);for(const z of[g.zN,g.zS])for(let x=-hw-10;x>g.lane;x-=22)for(const e of[-11,11])a(x,.4,z+e,B,2);for(let z=-420;z<480;z+=60)for(const e of[-22,22])a(P.x+145+e,-1.2,P.z+z,[1,.8,.2],2.4);for(let z=P.z-74;z<P.z+84;z+=12)a(P.x-2.7,.6,z,w,1.6);S.add(lamps(A,C0,Z))}
  return S}
