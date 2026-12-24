// The airport: runway, taxiways, aprons with their markings and lights, Terminal 1, tanks, masts. Plans from OpenStreetMap; the markings follow the usual rules for a 3400 x 60 m runway with displaced thresholds.
import * as THREE from './lib/three.module.js';
import {Kit,L,rng,area,pairs} from './velana-kit.js';
import {Q,C} from './velana-dock.js';
const {sin,cos,PI,hypot,max,min,floor,round,abs,sqrt,atan2}=Math;
export const G=2.02;                        // height of the hard surfaces: above the highest bumps of the ground sea.js draws (1.7 m and some 0.3 m of unevenness)
const RX=212,TH=[-1862,734],END=[-2302,1098];     // runway: middle line, thresholds, ends
const KIND=[[L.asph,[.082,.084,.090],.95],[L.asph,[.155,.150,.145],.95],[L.asph,[.46,.40,.31],.9],[L.asph,[.46,.43,.38],.9],[L.asph,[.105,.105,.108],.95],[L.asph,[.36,.35,.33],.9],[L.pave,[.56,.53,.47],.9],[L.brick,[.27,.24,.225],.9],
  // lawn, turf, sand road, running track, dry pitch, blue court, pale court, dark court
  [L.asph,[.085,.125,.045],1],[L.asph,[.055,.135,.042],1],[L.asph,[.50,.44,.34],1],[L.asph,[.40,.105,.06],.95],[L.asph,[.155,.155,.075],1],[L.asph,[.07,.17,.33],.9],[L.asph,[.36,.33,.29],.95],[L.asph,[.075,.085,.08],.95],[L.pave,[.60,.57,.50],.9],
  // 17: the open ground of the airfield, grass and sand as the satellite sees them (GROUND)
  [L.none,[.12,.12,.06],1]];
export function ground(data){const k=new Kit(0,0),c=new Kit(0,0),b=new Kit(0,0);for(const[S,K]of[[data.surf,k],[data.csurf,c]])for(const s of S){const m=KIND[s.k],base=S===data.csurf&&s.k===5,T=base?b:K;T.mat(...m);const y=s.k===6?Q:base?1.985:S===data.csurf?2.03:G;for(const p of s.p)T.flat(pairs(p[0].map(v=>v/10)),p.slice(1).map(h=>pairs(h.map(v=>v/10))),y)}
  // runway end pads are the same concrete; a kerb round the terminal's higher ground
  k.mat(L.conc,C.conc,.9);k.beam(535,146,640,146,.3,1.2,Q,'');
  // sea walls of Male and of the airport's harbour
  for(const w of data.quay){const P=pairs(w);for(let i=0;i<P.length-1;i++){const a=P[i],e=P[i+1];if(hypot(e[0]-a[0],e[1]-a[1])<.3)continue;b.mat(L.conc,[.40,.385,.35],.9);b.beam(...a,...e,.5,-2.6,1.99,'y');b.mat(L.conc,[.52,.50,.46],.85);b.beam(...a,...e,.8,1.95,2.32,'')}}
  return{k,c,b}}
// joints of the concrete slabs, rubber on the runway, oil on the stands. vO is the place minus nothing: the mesh stands at the origin
export const GROUND=`{float px=fwidth(vO.x)+fwidth(vO.z);if(L==8){vec3 C=chartCol(vP.xz);float n=texture(uNoise,vO.xz/61.).r,m=texture(uNoise,vO.xz/9.7).r,t=.5*texture(uNoise,vO.xz*mat2(.8,.6,-.6,.8)/5.3).r+.5*texture(uNoise,vO.xz*mat2(.34,-.94,.94,.34)/3.1).b,e=exp(-px*1.6),w=texture(uNoise,vO.xz/23.).b,g=smoothstep(-.06,.10,(C.g-C.r)/(C.g+C.r+.01)+.36*(n-.5)+(.34*(m-.5)+.42*(w-.5))*e);
  s.alb=mix(C*1.04,mix(C,mix(vec3(.060,.082,.028),vec3(.135,.128,.058),n),.40),g)*(1.+((m-.5)*1.1+(t-.5)*(.8+.9*g)+(w-.5)*.6)*e);s.rough=.97;s.spec=.02;}
else if(L==2&&vT.r<.2&&vO.x<170.&&vO.x>-46.)s.alb*=clamp(dot(chartCol(vP.xz),vec3(.33))/.135,.62,1.55);   // the old runway: dark where it was laid anew, pale at its shoulders
if(L==2&&vT.r>.2){vec2 g=abs(fract(vO.xz/7.5)-.5)*7.5;float j=min(3.75-g.x,3.75-g.y);s.alb*=1.-.45*(1.-smoothstep(.03,.05+px,j))*exp(-px*3.);float o=texture(uNoise,vO.xz/170.).r;s.alb*=.80+.40*o;vec2 c=floor(vO.xz/7.5);s.alb*=.95+.10*hash12(c);}
if(L==2&&vT.r<.2){float o=texture(uNoise,vO.xz/230.).r,q=texture(uNoise,vO.xz*vec2(.02,.0025)).r;s.alb*=.72+.34*o+.24*q;if(abs(vO.x-212.)<31.&&vO.z>-2310.&&vO.z<1100.){float a=abs(vO.x-212.),z1=vO.z+1862.,z2=734.-vO.z;float w=smoothstep(60.,260.,z1)*smoothstep(1150.,500.,z1)+smoothstep(60.,260.,z2)*smoothstep(1150.,500.,z2);float t=exp(-pow((a-4.6)/3.2,2.))+.35*exp(-pow(a/9.,2.));float st=texture(uNoise,vec2(vO.x*.11,vO.z*.0021)).r;s.alb*=1.-.72*sat(w)*t*(.35+1.1*st);s.alb*=1.+.18*smoothstep(22.,27.,a);}}}`;
export function marks(data){const k=new Kit(0,0),W=[.62,.62,.60],Y=[.62,.40,.03],y=G+.012,wh=()=>k.mat(L.none,W,.65),ye=()=>k.mat(L.none,Y,.65);
  const r=(x0,z0,x1,z1)=>k.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0]);wh();
  for(const s of[-1,1])r(RX+s*29-.45,END[0],RX+s*29+.45,END[1]);                         // edge lines
  for(let z=TH[0]+76;z<TH[1]-100;z+=50)r(RX-.45,z,RX+.45,z+30);
  const seg={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'gfabcd'};
  // digit 9 m high and 3.2 m wide; d: +1 its top points north
  const digit=(c,x,z,d)=>{const w=3.2,h=9,t=.85,R=(a,b,p,q)=>r(min(x+d*a,x+d*p),min(z-d*b,z-d*q),max(x+d*a,x+d*p),max(z-d*b,z-d*q));if(c===1){R(-t/2,0,t/2,h);return}for(const s of seg[c])({a:()=>R(-w/2,h-t,w/2,h),b:()=>R(w/2-t,h/2,w/2,h),c:()=>R(w/2-t,0,w/2,h/2),d:()=>R(-w/2,0,w/2,t),e:()=>R(-w/2,0,-w/2+t,h/2),f:()=>R(-w/2,h/2,-w/2+t,h),g:()=>R(-w/2,h/2-t/2,w/2,h/2+t/2)})[s]()};
  for(const[z,d,A]of[[TH[1],1,[3,6]],[TH[0],-1,[1,8]]]){const at=(a,b,x0,x1)=>{const p=z-d*a,q=z-d*b;r(x0,min(p,q),x1,max(p,q))};     // a..b metres in from the threshold
    at(0,1.8,RX-29,RX+29);for(let i=0;i<16;i++){const x=RX-28.8+i*3.6+(i>7?1.8:0);if(x+1.8<RX+30)at(6,36,x,x+1.8)}
    digit(A[0],RX-2.6*d,z-d*49,d);digit(A[1],RX+2.6*d,z-d*49,d);
    for(const s of[-1,1]){at(400,445,RX+s*11.2-3,RX+s*11.2+3);for(const[a,n]of[[150,3],[300,3],[550,2],[700,2],[850,1]])for(let i=0;i<n;i++)at(a,a+22.5,RX+s*(10.5+i*3.3)-.9,RX+s*(10.5+i*3.3)+.9)}
    // arrows before the displaced threshold
    const out=d>0?END[1]-TH[1]:TH[0]-END[0];for(let a=30;a<out-40;a+=60){at(-a-30,-a,RX-.45,RX+.45);const p=z+d*a,q=z+d*(a+10);k.quad([RX-.4,y,p],[RX-3.4,y,q],[RX-2.2,y,q],[RX+.4,y,p]);k.quad([RX+.4,y,p],[RX+2.2,y,q],[RX+3.4,y,q],[RX-.4,y,p])}
    for(const s of[-1,0,1])for(const e of[-1,1]){const X=RX+s*18,p=z+d*3,q=z+d*13;k.quad([X,y,p],[X+e*5,y,q],[X+e*4,y,q],[X-e*.3,y,p+d*.6])}}
  // yellow: middle lines of the taxiways, stand lines, holding bars
  ye();const line=(p,w)=>{const P=pairs(p);for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],l=hypot(b[0]-a[0],b[1]-a[1]);if(l<.05)continue;const nx=-(b[1]-a[1])/l*w/2,nz=(b[0]-a[0])/l*w/2;k.quad([a[0]+nx,y,a[1]+nz],[b[0]+nx,y,b[1]+nz],[b[0]-nx,y,b[1]-nz],[a[0]-nx,y,a[1]-nz])}};
  for(const t of data.taxi)line(t,.45);for(const s of data.stand)if(!(s.p[0]<-40&&s.p[1]>480&&s.p[1]<1020))line(s.p,.3);
  // the stands before Terminal 1 lie where the satellite sees the aircraft, 26 m north of each bridge; yellow fields at the head of the lines, as on both aprons
  for(const z of[551,636,724,807,890,974]){r(-172,z-.15,-55,z+.15);r(-172.3,z-4,-171.9,z+4)}for(let z=530;z<1470;z+=42)r(-69,z-4,-65,z+4);for(let z=142;z<480;z+=41)r(-69,z-4,-65,z+4);for(let z=452;z<780;z+=33)r(425,z-4,429,z+4);
  for(const z of[-1315,-565,189,698,1085])for(let i=0;i<4;i++){const x=104+i*.6;if(i<2)r(x,z-17,x+.3,z+17);else for(let q=-17;q<17;q+=1.8)r(x,z+q,x+.3,z+q+.9)}for(let i=0;i<4;i++)r(322+i*.6,756,322.3+i*.6,790);
  // red lines and service road on the apron before Terminal 1
  k.mat(L.none,[.45,.04,.03],.7);r(-208,500,-207.6,1300);r(-200,500,-199.6,1300);wh();for(let z=500;z<1300;z+=9)r(-204,z,-203.8,z+4.5);
  return k}
// every small light of the airport and the streets: one cloud of points. [x,y,z, r,g,b, strength, when 0 at night 1 always]
export function lights(data,V){const o=[],w=[1,.93,.78],a=(x,y,z,c,s=1,al=0)=>o.push([x,y,z,...c,s,al]);const y=G+.25,R=[1,.05,.03],Gr=[.05,1,.35],B=[.10,.22,1],A=[1,.55,.08],SO=[1,.60,.25];
  for(let z=END[0]+30;z<END[1];z+=60)for(const s of[-1,1]){const d=min(abs(z-END[0]),abs(z-END[1]));a(RX+s*30.5,y,z,d<600?A:w,1.1)}
  for(let z=TH[0]+15;z<TH[1];z+=30)a(RX,G+.05,z,w,.55);
  for(const[z,s]of[[TH[1],1],[TH[0],-1]]){for(let i=-10;i<=10;i++)a(RX+i*2.9,y,z+s*1.5,Gr,1);for(let i=-10;i<=10;i++)a(RX+i*2.9,y,(s>0?END[1]:END[0])+s*2,R,1);
    // approach lights stand on the ground before the threshold, some in the sea
    for(let k=1;k<=12;k++){const e=(s>0?END[1]:END[0])+s*k*30;if(s>0&&k>5)break;for(let i=-2;i<=2;i++)a(RX+i*1.1,y+.4,e,w,1.6);if(k===5||k===10)for(let i=-7;i<=7;i++)a(RX+i*2,y+.4,e,w,1.3)}
    for(let i=0;i<4;i++)a(RX+s*(-45-i*9),y+.4,z-s*400,[1,1,1],3,1),V.papi.push({i:o.length-1,k:i,s,z:z-s*400})}
  for(const t of data.taxi){const P=pairs(t);let c=0;for(let i=0;i<P.length-1;i++){const p=P[i],q=P[i+1],l=hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/l,nz=(q[0]-p[0])/l;for(let d=30-c;d<l;d+=30){const x=p[0]+(q[0]-p[0])*d/l,z=p[1]+(q[1]-p[1])*d/l;if(abs(x-RX)<34)continue;a(x,G+.05,z,Gr,.5);for(const s of[-1,1])a(x+nx*18.5*s,y,z+nz*18.5*s,B,.8)}c=(c+l)%30}}
  for(const[x,y1,z]of V.masts)for(let i=-2;i<=2;i++)a(x,y1,z+i*.7,[1,.95,.85],5);
  for(const s of data.streets){const P=pairs(s);let c=0;for(let i=0;i<P.length-1;i++){const p=P[i],q=P[i+1],l=hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/l,nz=(q[0]-p[0])/l;for(let d=32-c;d<l;d+=32)a(p[0]+(q[0]-p[0])*d/l+nx*4.5,8.5,p[1]+(q[1]-p[1])*d/l+nz*4.5,p[0]>400?[1,.90,.74]:SO,2.0);c=(c+l)%32}}
  for(const l of V.lamps)if(l[4])a(l[0],l[4],l[1],[1,.82,.58],1.1);
  for(const l of V.reds)a(l[0],l[1],l[2],R,1.6);
  return o}
// ---------- Terminal 1 and the furniture of the airport
export function airport(data,V){const k=new Kit(0,0),s=new Kit(0,0),r=rng(21);V.masts=[];V.reds=[[-222,24,560],[-222,24,900],[579,40,173]];V.papi=[];
  // its plan: 363 m straight, then slanting back to a pier 27 m wide; the wave runs along the whole landward side, some 540 m
  const X1=-214,Z0=493,ZE=1009,PL=[[-306,493],[-301,856],[-241,893],[-239,1010]],LN=[0];for(let i=0;i<3;i++)LN.push(LN[i]+hypot(PL[i+1][0]-PL[i][0],PL[i+1][1]-PL[i][1]));
  const LT=LN[3],seg=z=>z<856?0:z<893?1:2,on=z=>{const i=seg(z);return(z-PL[i][1])/(PL[i+1][1]-PL[i][1])},xw=z=>{const i=seg(z);return PL[i][0]+(PL[i+1][0]-PL[i][0])*on(z)},wave=z=>{const i=seg(z);return sin((LN[i]+(LN[i+1]-LN[i])*on(z))/LT*PI*12)},wd=z=>min(1,max(0,(893-z)/37));
  // roof: a long skin whose landward edge rises and falls like the sea, blue-grey sheet
  const mx=(a,b,t)=>a+(b-a)*t,sec=z=>{const w=wave(z),q=wd(z),A=xw(z)-7,B=X1+4.5-A;return[[0,10.4,10.4,2.6],[.106,11.4,12,2.2],[.242,12.6,14.4,1.3],[.435,13.9,17.2,.5],[.55,14.4,18.6,0],[.66,14.6,19,0],[.82,14.2,18.4,0],[1,13.6,17.2,0]].map(p=>[A+B*p[0],G+mx(p[1],p[2],q)+p[3]*w,z])},ry=(x,z)=>{const c=sec(z);let j=0;while(j<6&&c[j+1][0]<x)j++;return mx(c[j][1],c[j+1][1],(x-c[j][0])/(c[j+1][0]-c[j][0]))};
  const N=80,S=[];for(let i=0;i<=N;i++)S.push(sec(Z0-5+(ZE-Z0+8)*i/N));k.mat(L.seam,[.17,.215,.265],.5,.45);k.loft(S,{closed:false,flip:true,us:4.1,vs:7});k.mat(L.none,[.72,.72,.70],.6);k.loft(S.map(c=>c.map(p=>[p[0],p[1]-.7,p[2]])),{closed:false});
  k.mat(L.none,[.74,.75,.75],.5);for(const e of[0,7])k.loft([S.map(c=>[c[e][0],c[e][1]-.72,c[e][2]]),S.map(c=>[c[e][0],c[e][1]+.06,c[e][2]])],{closed:false,flip:e===7});
  for(const i of[0,N]){const c=S[i];for(let j=0;j<7;j++){const a=c[j],b=c[j+1];i?k.quad([a[0],a[1]-.7,a[2]],[b[0],b[1]-.7,b[2]],[b[0],b[1],b[2]],a):k.quad([b[0],b[1]-.7,b[2]],[a[0],a[1]-.7,a[2]],a,b)}}
  // the end walls reach up to the roof
  k.mat(L.plas,[.55,.53,.49],.8);for(const[z,d]of[[Z0,-1],[ZE,1]]){const c=sec(z),x0=xw(z)+6;for(let j=0;j<7;j++){const a=max(x0,c[j][0]),b=min(X1,c[j+1][0]);if(b-a<.1)continue;const ya=ry(a,z)-.65,yb=ry(b,z)-.65;d>0?k.quad([a,G-.3,z],[b,G-.3,z],[b,yb,z],[a,ya,z]):k.quad([b,G-.3,z],[a,G-.3,z],[a,ya,z],[b,yb,z])}}
  // eye-shaped skylights along the crest
  for(let i=0;i<8;i++){const z=Z0+22+i*44.5,x=xw(z)+35,h=ry(x,z)+.25;k.mat(L.none,[.80,.82,.82],.3);const A=[];for(let j=0;j<=8;j++){const t=j/8,w=3.4*sin(PI*t)**.8+.02;A.push([[x-w,h-.9,z-15+30*t],[x-w*.6,h+.9*sin(PI*t),z-15+30*t],[x+w*.6,h+1.1*sin(PI*t),z-15+30*t],[x+w,h-.1,z-15+30*t]])}k.loft(A,{closed:false,flip:true})}
  // airside: glass over a plain ground floor
  const wallE=(x,z0,z1,h)=>{k.mat(L.plas,[.46,.45,.43],.8);k.quad([x,G-.3,z1],[x,G-.3,z0],[x,G+4.6,z0],[x,G+4.6,z1],0,0);for(let z=z0+4;z<z1-6;z+=11){k.mat(L.seam,[.30,.31,.32],.6,.3);k.box(x-.05,G,z,x+.06,G+3.6,z+4.6,'x')}k.mat(L.none,[.70,.71,.71],.5);k.box(x-.4,G+4.6,z0,x+.5,G+5.4,z1);k.mat(L.room,[1,1,1],.3);k.room(x,z1,x,z0,G+5.4,G+9.6,0,0);k.mat(L.none,[.70,.71,.71],.5);k.box(x-.2,G+9.6,z0,x+.3,G+10.1,z1);k.mat(L.none,[.035,.06,.075],.05);k.quad([x,G+10.1,z1],[x,G+10.1,z0],[x,G+h,z0],[x,G+h,z1]);k.mat(L.none,[.62,.63,.63],.5);for(let z=z0;z<=z1;z+=8.6)k.box(x-.1,G,z-.12,x+.35,G+h,z+.12,'yx')};
  wallE(X1,Z0,856,16.9);wallE(X1,856,ZE,13.1);k.mat(L.none,[.035,.06,.075],.05);k.quad([X1,G+13,893],[X1,G+13,856],[X1,G+16.9,856],[X1,G+13.1,893]);
  // landside: the halls behind glass, six metres under the roof's edge; before them columns, and pierced panels where the wave runs low
  const at=(u,o)=>{let i=0;while(i<2&&u>LN[i+1])i++;const a=PL[i],b=PL[i+1],l=LN[i+1]-LN[i],t=u-LN[i],dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;return[a[0]+dx*t+dz*o,a[1]+dz*t-dx*o]},IN=PL.map((p,i)=>i===0?[-300,493]:i===1?[-295,858.5]:i===2?[-235,895.5]:[-233,1009]);      // at: u metres along the front, o metres inwards
  for(let i=0;i<3;i++){const a=IN[i],b=IN[i+1],l=hypot(b[0]-a[0],b[1]-a[1]),n=round(l/7);for(let j=0;j<n;j++){const P=t=>[mx(a[0],b[0],t/n),mx(a[1],b[1],t/n)],p=P(j),q=P(j+1);k.mat(L.room,[1,1,1],.5);k.room(...p,...q,G,G+4,j*7,0);const yp=ry(...p)-.68,yq=ry(...q)-.68;k.quad([p[0],G+5.2,p[1]],[q[0],G+5.2,q[1]],[q[0],yq,q[1]],[p[0],yp,p[1]],j*7+3,0,[j*7+3,0,j*7+10,0,j*7+10,yq-G-5.2,j*7+3,yp-G-5.2]);k.mat(L.none,[.60,.61,.61],.5);k.box(p[0]-.14,G,p[1]-.14,p[0]+.14,yp,p[1]+.14,'yYX')}k.mat(L.plas,[.62,.55,.44],.8);k.beam(...a,...b,1,G+4,G+5.2,'')}
  const nb=54,bw=LT/nb,zAt=u=>at(u,0)[1];for(let i=0;i<=nb;i++){const u=min(LT-1,max(.6,i*bw)),c=at(u,3),h=ry(...c)-.6;k.mat(L.plas,[.70,.66,.58],.8);k.cyl(c[0],c[1],G,h,.42,.42,8,0);if(i===nb||wave(zAt((i+.5)*bw))>-.2)continue;const p=at(u+.7,2.8),q=at(u+bw-.7,2.8),yp=ry(...p)-.7,yq=ry(...q)-.7,o=[(q[1]-p[1]),-(q[0]-p[0])],l=hypot(...o),ox=-o[0]/l*.05,oz=-o[1]/l*.05;
    k.mat(L.none,[.66,.61,.52],.85);k.quad([p[0],G+3.2,p[1]],[q[0],G+3.2,q[1]],[q[0],yq,q[1]],[p[0],yp,p[1]]);k.quad([q[0],G+3.2,q[1]],[p[0],G+3.2,p[1]],[p[0],yp,p[1]],[q[0],yq,q[1]]);
    // openings in the shape of leaves, as on the old coral stone mosques
    k.mat(L.none,[.16,.145,.12],.9);for(let a=0;a<5;a++)for(let b=0;b<2;b++){const t=(a+.5+(b?.0:.0))/5,X=mx(p[0],q[0],t)+ox,Z=mx(p[1],q[1],t)+oz,H=mx(yp,yq,t)-G-3.2,y=G+3.2+H*(b+.5)/2,r=H*.20,wx=(q[0]-p[0])/l*.62,wz=(q[1]-p[1])/l*.62;k.quad([X-wx,y,Z-wz],[X,y-r,Z],[X+wx,y,Z+wz],[X,y+r,Z])}}
  // a pavement along the front, level with the road that passes it
  k.mat(L.pave,[.52,.50,.45],.9);for(let i=0;i<3;i++)k.beam(...at(LN[i]+(i?1:0),2.6),...at(LN[i+1],2.6),7.6,G-.1,G+.15,'y');
  // the name, towards the apron and towards the sea
  const sg=(ax,az,bx,bz,y,h,v0,v1,u1=1)=>s.quad([ax,y,az],[bx,y,bz],[bx,y+h,bz],[ax,y+h,az],0,0,[0,v0,u1,v0,u1,v1,0,v1]);sg(X1+.42,742,X1+.42,694,G+11.6,2.6,.876,1);sg(X1+.42,686,X1+.42,646,G+11.5,3.0,.69,.872);sg(-307.4,677,-307.4,721,G+13.9,2.4,.876,1);k.mat(L.none,[.5,.51,.51],.5);k.box(-307.35,G+13.7,677,-307.15,G+13.9,721);for(let z=680;z<720;z+=9.4)k.box(-307.32,ry(-307.2,z)-.1,z-.06,-307.18,G+13.8,z+.06,'yY');
  // jet bridges: six fixed arms where the map has them; a round head, and tunnels on wheels to the left side of the aircraft parked north of it. V.gates: arm, middle line of the aircraft, big or not
  const tun=(ax,az,bx,bz)=>{const l=hypot(bx-ax,bz-az),P=(t,w)=>[ax+(bx-ax)*t-(bz-az)/l*w,az+(bz-az)*t+(bx-ax)/l*w];
    for(const[t0,t1,w,y0,y1]of[[0,.56,1.45,4.7,7.8],[.46,1,1.25,4.45,7.35]]){const a=P(t0,0),b=P(t1,0);k.mat(L.none,[.66,.67,.67],.5,.1);k.beam(a[0],a[1],b[0],b[1],w*2,G+y0,G+y1,'');k.mat(L.none,[.03,.045,.055],.06);k.beam(...P(t0+.03,0),...P(t1-.04,0),w*2+.05,G+y0+1.1,G+y1-.8,'yab')}
    const e=P(1,0);k.mat(L.none,[.30,.32,.34],.7);k.cyl(e[0],e[1],G+4.3,G+7.5,1.9,1.9,12);k.mat(L.none,[.40,.41,.42],.5,.4);k.at(...[P(.76,0)[0],0,P(.76,0)[1]],atan2(bx-ax,-(bz-az)));k.box(-1.6,G+.9,-.3,1.6,G+4.5,.3);k.mat(L.none,C.black,.9);for(const q of[-1.5,1.5])k.tube([[q-.25,G+.6,0],[q+.25,G+.6,0]],.6,10);k.home()};
  V.gates=[[580,551,1],[665,636,0],[749,724,1],[833,807,0],[917,890,0],[1000,974,1]];for(const[z,c,big]of V.gates){const hx=-184,n=big?-184:-181;k.mat(L.none,[.62,.63,.63],.5,.1);k.box(X1,G+4.7,z-1.6,hx-2,G+7.9,z+1.6);k.mat(L.none,[.03,.045,.055],.06);k.box(X1+1,G+5.7,z-1.63,hx-3,G+7.1,z+1.63,'xXyY');k.mat(L.none,[.50,.51,.52],.6);for(const x of[X1+9,X1+19])k.box(x-.5,G,z-.9,x+.5,G+4.7,z+.9,'yY');k.mat(L.none,[.62,.63,.63],.5,.1);k.cyl(hx,z,G+4.3,G+8.2,2.6,2.6,14);k.cyl(hx,z,G,G+4.3,.6,.6,8,0);
    tun(hx+1,z-2.4,n+(big?7:6),c+(big?4.9:4));tun(hx+2.4,z-.6,big?n+19:hx+14,big?c+4.9:z-5)}
  // masts with floodlights along the aprons
  const mast=(x,z)=>{k.mat(L.none,[.50,.51,.52],.4,.6);k.cyl(x,z,G,G+24,.28,.14,8,0);k.box(x-.25,G+24,z-1.9,x+.25,G+24.4,z+1.9);k.mat(L.none,C.lamp,.4,0,1);k.box(x-.3,G+23.86,z-1.8,x+.3,G+24,z+1.8,'Y');V.masts.push([x,G+23.9,z])};
  for(let z=145;z<480;z+=70)mast(-158,z);for(let z=505;z<1300;z+=88)mast(-209,z+20);for(let z=440;z<820;z+=90)mast(561,z);for(const z of[-560,-460,-360])mast(-205,z);
  // storage tanks: white, a stair round them, a rail on top
  for(const l of data.lm)if(l.k==='tank'){const R=sqrt(abs(area(pairs(l.p)))/PI),[x,z]=l.c;if(x<-600&&x>-3300&&z<1100)continue;const h=x<0&&R<16?(R>8?8.2:7.2):R>12?15:R>8?12:8;k.mat(L.plas,[.76,.76,.74],.55);k.cyl(x,z,1.2,G+h,R,R,R>8?32:18,0);k.mat(L.plas,[.62,.62,.60],.6);{const c=k.v(x,G+h+R*.09,z,0,1,0,x,z),n=R>8?32:18;for(let j=0;j<=n;j++){const a=j/n*2*PI;k.v(x+cos(a)*R,G+h,z+sin(a)*R,cos(a)*.1,.99,sin(a)*.1,cos(a)*R,sin(a)*R)}for(let j=1;j<=n;j++)k.t(c,c+j+1,c+j)}
    if(R>8){k.mat(L.none,[.42,.43,.44],.5,.5);const S2=[];for(let j=0;j<=14;j++){const a=j/14*2.2;S2.push([x+cos(a)*(R+.45),G+h*j/14,z+sin(a)*(R+.45)])}for(let j=0;j<14;j++)k.beam(S2[j][0],S2[j][2],S2[j+1][0],S2[j+1][2],.9,S2[j][1],S2[j][1]+.35,'');for(const e of[.55,1.05])k.tube(Array.from({length:25},(_,j)=>[x+cos(j/24*2*PI)*(R-.1),G+h+e,z+sin(j/24*2*PI)*(R-.1)]),.04,4)}}
  // the open concourse before Terminal 2: a wide roof on columns, white sails over three wells in it, kiosks below (the satellite shows the sails; heights as measured)
  for(const l of data.lm)if(l.k==='conc'){const o=pairs(l.p),inn=(x,z)=>{let c=false;for(let i=0,j=o.length-1;i<o.length;j=i++){const a=o[i],b=o[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c},rf=G+8.3;
    k.mat(L.seam,[.40,.43,.50],.55,.2);k.flat(o,[],rf+.7);k.mat(L.none,[.62,.62,.60],.7);k.flat(o,[],rf,{up:-1});k.mat(L.none,[.72,.72,.70],.5);k.wall(o,rf,rf+.72);
    k.mat(L.plas,[.70,.70,.68],.7);for(let x=-303;x<-206;x+=9.5)for(let z=296;z<416;z+=9.5)if(inn(x-1.5,z-1.5)&&inn(x+1.5,z+1.5)&&inn(x-1.5,z+1.5)&&inn(x+1.5,z-1.5))k.cyl(x,z,G,rf,.26,.26,8,0);
    for(const[x,z,w,d]of[[-222,314,7,14],[-222,340,7,16],[-226,368,14,8],[-250,383,9,6],[-292,366,12,6],[-284,396,8,7],[-262,366,6,6]]){k.mat(L.room,[1,1,1],.2+(-x%7)/20);k.room(x-w/2,z-d/2,x-w/2,z+d/2,G+.1,G+3.1);k.room(x+w/2,z-d/2,x-w/2,z-d/2,G+.1,G+3.1);k.room(x-w/2,z+d/2,x+w/2,z+d/2,G+.1,G+3.1);k.mat(L.none,[[.45,.05,.04],[.70,.70,.68],[.05,.22,.20],[.60,.36,.05]][round(z)%4],.6);k.box(x-w/2-.4,G+3.1,z-d/2-.4,x+w/2+.4,G+3.9,z+d/2+.4,'X');k.mat(L.plas,[.62,.61,.58],.8);k.quad([x+w/2,G,z+d/2],[x+w/2,G,z-d/2],[x+w/2,G+3.9,z-d/2],[x+w/2,G+3.9,z+d/2])}
    // four slack planes from a mast down to the corners
    const sail=(x,z,a,y,h)=>{k.mat(L.none,[.80,.80,.78],.6);const n=4,E=[[-a,-a],[a,-a],[a,a],[-a,a]];for(let e=0;e<4;e++){const p=E[(e+1)%4],q=E[e];for(let i=0;i<n;i++){const t=i/n,u=(i+1)/n,Y=v=>y+h*(1-v)**1.7,P=(v,c)=>[x+c[0]*v,Y(v),z+c[1]*v];k.quad(P(u,p),P(u,q),P(t,q),P(t,p))}}};
    for(const[x,z]of[[-237,321],[-241,352],[-287,387]])sail(x,z,11,rf+.75,4.6);
    // the canopy south of it, where buses set down
    k.mat(L.none,[.76,.76,.74],.6);k.box(-284,G+5.6,456,-256,G+6,491);k.mat(L.none,[.6,.61,.61],.5);for(const x of[-282,-270,-258])for(let z=461;z<491;z+=9)k.cyl(x,z,G,G+5.6,.16,.16,8,0)}
  // the fire station by the new runway: a row of red doors towards it
  for(let i=0;i<7;i++){const z=-603+i*8;k.mat(L.none,[.72,.72,.70],.6);k.box(403.6,G,z-.5,404,G+6.1,z+6.5,'X');k.mat(L.seam,[.30,.028,.025],.55,.1);k.quad([403.55,G,z],[403.55,G,z+6],[403.55,G+5.4,z+6],[403.55,G+5.4,z])}
  // palms on the hotel's shore and along the airport's road
  for(let i=0;i<11;i++)V.palms.push([-384+(i%3)*2.4,-404+i*13.5,8.5+(i*7%5)*.7,1.5]);for(const[x,z]of[[-300,-436],[-318,-438],[-337,-436],[-352,-428],[-296,-356],[-300,-338],[-298,-270],[-306,-262],[-322,-216],[-340,-214]])V.palms.push([x,z,8+(abs(z)%4)*.7,1.7]);
  // jetties on the west side, where the speedboats land
  for(const p of data.piers){const P=pairs(p);k.mat(L.deck,C.wood,.8);for(let i=0;i<P.length-1;i++)k.beam(...P[i],...P[i+1],2.6,1.0,1.25,'')}
  for(const d of data.docks)if(![13135195,13135196,14632375,14632376,14632377,15768242,15768243,15768244,13135194,1098458975,535166273,602711866].includes(d.i)){const o=pairs(d.o);if(!o.every(p=>p[0]<-200))continue;k.mat(L.conc,[.5,.48,.45],.9);k.flat(o,d.h.map(pairs),1.35);k.wall(o,-1.5,1.35)}
  // windsocks
  for(const[x,z]of[[120,966],[106,388],[101,-1512]]){k.mat(L.none,[.75,.75,.74],.5);k.cyl(x,z,G,G+6,.07,.05,6,0);for(let i=0;i<5;i++){k.mat(L.none,i%2?[.8,.8,.78]:C.orange,.8);k.tube([[x-i*.7,G+5.9-i*.06,z+i*.35],[x-(i+1)*.7,G+5.84-i*.06,z+(i+1)*.35]],[.42-i*.05,.37-i*.05],8)}}
  return{k,s}}
