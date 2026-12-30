// Funadhoo: its houses, walls, lamps, quay and moored boats. Placed by tools/make_town.py (data/town.json), built here once when the page starts.
import * as THREE from '../lib/three.module.js';
import {TOWN,TOWNSHADE,MOORED} from './shaders.js';
const {sin,cos,PI,max,min,hypot,atan2,floor,sqrt,abs}=Math;
// what a face is made of, for the shader
const PLAIN=0,WALL=1,TIN=2,CONCRETE=3,GLASS=4,PAVE=5;
const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export class Build{constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.i=[]}
  // a,b,c,d go round the face; its uv in metres: u along a-b, v along a-d
  face(a,b,c,d,col,mat,uv,seed=0){const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],e=(d??c)[0]-a[0],f=(d??c)[1]-a[1],g=(d??c)[2]-a[2];let n=[f*z-g*y,g*x-e*z,e*y-f*x];const l=hypot(...n)||1;n=n.map(q=>q/l);
    const k=this.p.length/3,w=hypot(x,y,z),h=hypot(e,f,g),q=d?[a,b,c,d]:[a,b,c],U=uv??(d?[[0,0],[w,0],[w,h],[0,h]]:[[0,0],[w,0],[w/2,h]]);q.forEach((v,i)=>{this.p.push(...v);this.n.push(...n);this.c.push(...col,mat+seed);this.u.push(...U[i])});d?this.i.push(k,k+2,k+1,k,k+3,k+2):this.i.push(k,k+2,k+1)}
  // a box that stands on y0, turned by a
  box(x,z,a,w,d,y0,y1,col,mat=PLAIN,top=mat,tcol=col,seed=0){const C=cos(a),S=sin(a),P=(i,j,y)=>[x+C*i*w/2-S*j*d/2,y,z+S*i*w/2+C*j*d/2],h=y1-y0;
    const q=[[-1,1],[1,1],[1,-1],[-1,-1]];for(let k=0;k<4;k++){const A=q[k],B=q[(k+1)%4],l=k%2?d:w;this.face(P(...A,y0),P(...B,y0),P(...B,y1),P(...A,y1),col,mat,[[0,0],[l,0],[l,h],[0,h]],seed)}
    this.face(P(-1,1,y1),P(1,1,y1),P(1,-1,y1),P(-1,-1,y1),tcol,top,[[0,0],[w,0],[w,d],[0,d]])}
  pole(x,z,y0,y1,r,col,mat=PLAIN,n=8,r1=r,cap=true){for(let i=0;i<n;i++){const a=i/n*PI*2,b=(i+1)/n*PI*2,A=[x+cos(a)*r,y0,z-sin(a)*r],B=[x+cos(b)*r,y0,z-sin(b)*r],C=[x+cos(b)*r1,y1,z-sin(b)*r1],D=[x+cos(a)*r1,y1,z-sin(a)*r1];this.face(A,B,C,D,col,mat);if(cap&&r1>.01)this.face(D,C,[x,y1,z],null,col,mat)}}
  dome(x,z,y,r,col,sq=1.1){const R=10,V=5,P=(i,j)=>{const a=i/R*PI*2,e=j/V*PI/2;return[x+cos(a)*cos(e)*r,y+sin(e)*r*sq,z-sin(a)*cos(e)*r]};for(let i=0;i<R;i++)for(let j=0;j<V;j++)j<V-1?this.face(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1),col,PLAIN):this.face(P(i,j),P(i+1,j),P(i,V),null,col,PLAIN)}
  // a thin bar between two points
  strut(a,b,w,col){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d),u=abs(d[1])>.9*l?[1,0,0]:[0,1,0];let s=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]];const m=hypot(...s);s=s.map(q=>q/m*w/2);const t=[(d[1]*s[2]-d[2]*s[1])/l,(d[2]*s[0]-d[0]*s[2])/l,(d[0]*s[1]-d[1]*s[0])/l];for(const o of[s,t])this.face(a.map((q,i)=>q-o[i]),a.map((q,i)=>q+o[i]),b.map((q,i)=>q+o[i]),b.map((q,i)=>q-o[i]),col,PLAIN)}
  geometry(){const g=new THREE.BufferGeometry(),n=this.p.length/3;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(this.p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(this.n.map(x=>Math.round(x*127))),3,true));g.setAttribute('aC',new THREE.BufferAttribute(new Float32Array(this.c),4));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(this.u),2));g.setIndex(n>65535?new THREE.BufferAttribute(new Uint32Array(this.i),1):this.i);g.computeBoundingSphere();return g}}

const PAINT=[[0.50,0.50,0.47],[0.53,0.50,0.42],[0.40,0.48,0.49],[0.50,0.42,0.35],[0.43,0.49,0.40],[0.52,0.52,0.51],[0.48,0.43,0.45],[0.36,0.43,0.48]],GREY=[.24,.235,.225],TRIM=[.44,.44,.43],WOOD=[.20,.12,.07];
export function house(B,S,h,ox,oz,Y){
  const [X,Z,a,w,d,kind,floors,ro,wa,sd]=h,r=rnd(sd*7919+13),x=X-ox,z=Z-oz,C=cos(a),Q=sin(a),P=(i,y,j)=>[x+C*i-Q*j,y,z+Q*i+C*j],roof=house.roof[ro].map(c=>c*(.88+.24*r())),wall=PAINT[wa].map(c=>c*(.86+.2*r())),seed=.05+.9*(sd%97)/97;
  const y0=Y,foot=Y+.35,H=3.05,y1=foot+floors*H,W=w/2,D=d/2;
  if(kind===5)return mosque(B,S,x,z,a,w,d,Y);
  B.box(x,z,a,w+.3,d+.3,y0-.4,foot,GREY,CONCRETE);
  const E=[[-W,D],[W,D],[W,-D],[-W,-D]];for(let k=0;k<4;k++){const A=E[k],G=E[(k+1)%4],l=k%2?d:w;B.face(P(A[0],foot,A[1]),P(G[0],foot,G[1]),P(G[0],y1,G[1]),P(A[0],y1,A[1]),wall,WALL,[[0,0],[l,0],[l,y1-foot],[0,y1-foot]],seed)}
  if(kind===3){ // flat concrete roof: a slab that juts out, a low wall round it, the head of the stairs, a tank
    const top=y1+.22;B.box(x,z,a,w+.9,d+.9,y1,top,TRIM,CONCRETE,CONCRETE,[.27,.27,.265]);const t=.16,h1=top+.95;for(const[i,j,ww,dd]of[[0,D-t/2,w,t],[0,-D+t/2,w,t],[W-t/2,0,t,d],[-W+t/2,0,t,d]]){const c=P(i,0,j);B.box(c[0],c[2],a,ww,dd,top,h1,wall,PLAIN)}
    if(floors>1){for(let f=1;f<floors;f++){const c=P(0,0,D+.65);B.box(c[0],c[2],a,w*.72,1.3,foot+f*H-.12,foot+f*H,TRIM,CONCRETE);const e=P(0,0,D+1.27);B.box(e[0],e[2],a,w*.72,.06,foot+f*H,foot+f*H+.95,[.50,.54,.56],PLAIN)}const s=P(-W+1.9,0,-D+2.1);B.box(s[0],s[2],a,3,3.4,top,top+2.4,wall,WALL,CONCRETE,GREY,seed)}
    const c=P(W-1.6,0,-D+1.6);S.pole(c[0],c[2],top,top+1.75,.72,r()<.5?[.055,.06,.065]:[.10,.30,.42],PLAIN,10);return}
  // a pitched tin roof along the longer side; the ends straight (gable) or sloped (hip)
  const o=.62,pitch=kind===4?.36:.46+.16*r(),rise=(D+o)*pitch,eave=y1-.10,ridge=eave+rise,hip=kind===2,k=hip?max(.3,W-D*.92):W+o,sl=hypot(D+o,rise);
  const a1=P(-W-o,eave,D+o),a2=P(W+o,eave,D+o),b1=P(-W-o,eave,-D-o),b2=P(W+o,eave,-D-o),r1=P(-k,ridge,0),r2=P(k,ridge,0),f=W+o;
  B.face(a1,a2,r2,r1,roof,TIN,[[-f,sl],[f,sl],[k,0],[-k,0]],seed);B.face(b2,b1,r1,r2,roof,TIN,[[-f,sl],[f,sl],[k,0],[-k,0]],seed);
  if(hip){const s2=hypot(W+o-k,rise),e=D+o;B.face(a2,b2,r2,null,roof,TIN,[[-e,s2],[e,s2],[0,0]],seed);B.face(b1,a1,r1,null,roof,TIN,[[-e,s2],[e,s2],[0,0]],seed)}
  else for(const s of[1,-1]){const A=P(s*W,y1,s*D),G=P(s*W,y1,-s*D),T=P(s*W,y1+D*pitch,0);B.face(A,G,T,null,wall,CONCRETE)}
  // the edge of the roof
  for(const[p,q]of hip?[[a1,a2],[a2,b2],[b2,b1],[b1,a1]]:[[a1,a2],[b2,b1]]){const u=[p[0],p[1]-.16,p[2]],v=[q[0],q[1]-.16,q[2]];S.face(u,v,q,p,TRIM,PLAIN)}
  // a verandah on posts in front of the lower ones
  if(kind<3&&floors===1&&w>7&&r()<.62){const e=2.1,l=w*.8,v0=foot+2.45,v1=foot+2.95,p1=P(-l/2,v0,D+e),p2=P(l/2,v0,D+e),q1=P(-l/2,v1,D+.02),q2=P(l/2,v1,D+.02);B.face(p1,p2,q2,q1,roof,TIN,[[0,2.2],[l,2.2],[l,0],[0,0]],seed);for(const i of[-l/2+.15,0,l/2-.15]){const c=P(i,0,D+e-.15);S.box(c[0],c[2],a,.12,.12,y0,v0+.03,TRIM)}const m=P(0,0,D+e/2);B.box(m[0],m[2],a,l,e,y0-.2,foot-.12,[.27,.26,.24],CONCRETE)}
  if(r()<.42){const c=P((r()<.5?-1:1)*(W-1),0,-D-1.0);S.pole(c[0],c[2],y0,y0+.5,.8,GREY,CONCRETE,8);S.pole(c[0],c[2],y0+.5,y0+2.1,.66,r()<.6?[.055,.06,.065]:[.62,.64,.64],PLAIN,10)}
  if(r()<.12){const c=P(W*.4,0,0),y=ridge;S.pole(c[0],c[2],y-1,y+2.6,.03,[.4,.4,.4],PLAIN,4)}}
// white, with a golden dome and one minaret: our own drawing, not the real one
function mosque(B,S,x,z,a,w,d,Y){const WH=[.62,.62,.60],GO=[.62,.42,.10],C=cos(a),Q=sin(a),P=(i,j)=>[x+C*i-Q*j,z+Q*i+C*j];B.box(x,z,a,w+3,d+3,Y-.3,Y+.5,[.60,.59,.56],CONCRETE);B.box(x,z,a,w,d,Y+.5,Y+5.6,WH,WALL,CONCRETE,[.70,.70,.68],.5);B.box(x,z,a,w+1.2,d+1.2,Y+5.6,Y+6,WH);B.box(x,z,a,w*.5,w*.5,Y+6,Y+7.8,WH);B.pole(x,z,Y+7.8,Y+8.8,3.5,WH,PLAIN,12);B.dome(x,z,Y+8.8,3.7,GO);B.pole(x,z,Y+12.7,Y+14,.09,GO,PLAIN,5);
  for(const[i,j]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const c=P(i*(w/2-.6),j*(d/2-.6));S.dome(c[0],c[1],Y+6,.75,GO)}for(let i=-2;i<=2;i++){const c=P(i*3.4,d/2+1.9);B.pole(c[0],c[1],Y+.5,Y+4.2,.22,WH,PLAIN,8)}{const c=P(0,d/2+1.2);B.box(c[0],c[1],a,w,2.4,Y+4.2,Y+4.6,WH)}
  const m=P(w/2+3,-d/2+1.5);B.box(m[0],m[1],a,3,3,Y-.3,Y+6,WH);B.pole(m[0],m[1],Y+6,Y+19,1.15,WH,PLAIN,12,.95);B.pole(m[0],m[1],Y+19,Y+19.5,1.9,WH,PLAIN,12);B.pole(m[0],m[1],Y+19.5,Y+22.5,.8,WH,PLAIN,10);B.dome(m[0],m[1],Y+22.5,1.0,GO,1.5)}

// ---------- the airport: terminal and fire station under white vaults, the fence, cars, a mast with a windsock
function airport(H,K,T,A,ox,oz,world){const[ax,az]=A.ax,M=[A.mid[0]-ox,A.mid[1]-oz],W=(al,ac)=>[M[0]+ax*al-az*ac,M[1]+az*al+ax*ac],an=atan2(az,ax),gy=(x,z)=>world.at(x+ox,z+oz).y,WH=[.66,.67,.67],MINT=[.24,.42,.34],GL=[.03,.06,.07];
  const vault=(al,ac,w,d,h,rise)=>{const y=gy(...W(al,ac))-.1,P=(i,j,k)=>{const q=W(al+i,ac+j);return[q[0],k,q[1]]},n=12,o=1.4,f=i=>{const t=i/n*2-1;return[t*(w/2+o),y+h+rise*(1-t*t)]};const c=W(al,ac);H.box(c[0],c[1],an,w,d,y,y+h,MINT,WALL,PLAIN,MINT,.3);
    for(let i=0;i<n;i++){const[a,p]=f(i),[b,q]=f(i+1);H.face(P(a,d/2+o,p+.25),P(b,d/2+o,q+.25),P(b,-d/2-o,q+.25),P(a,-d/2-o,p+.25),WH,PLAIN);for(const s of[1,-1]){H.face(P(a,s*(d/2+o),p-.25),P(b,s*(d/2+o),q-.25),P(b,s*(d/2+o),q+.25),P(a,s*(d/2+o),p+.25),WH,PLAIN);const cl=x=>max(-w/2,min(w/2,x));H.face(P(cl(a),s*d/2,y+h-.1),P(cl(b),s*d/2,y+h-.1),P(cl(b),s*d/2,q),P(cl(a),s*d/2,p),i%3===1?GL:[.34,.52,.44],PLAIN)}}
    const e=W(al,ac-d/2-.06);H.box(e[0],e[1],an,w*.7,.1,y+.4,y+3.1,GL,PLAIN)};
  vault(-144,164,30,24,4.4,4.2);vault(-243,170,22,20,5.2,3.4);{const c=W(-226,172),y=gy(...c);H.box(c[0],c[1],an,12,15,y,y+4,MINT,WALL,TIN,WH,.6);const d=W(-144,181);H.box(d[0],d[1],an,14,8,gy(...d)+3.4,gy(...d)+3.65,WH);for(const i of[-6,6]){const e=W(-144+i,184);H.pole(e[0],e[1],gy(...e),gy(...e)+3.5,.16,WH,PLAIN,6)}}
  // the fence: posts and three rails
  const FG=[.16,.27,.21];for(const l of A.fence)for(let i=0;i+1<l.length;i++){const a=[l[i][0]-ox,l[i][1]-oz],b=[l[i+1][0]-ox,l[i+1][1]-oz],L=hypot(b[0]-a[0],b[1]-a[1]),n=max(1,Math.round(L/6)),at=t=>{const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;return[x,gy(x,z),z]};for(let k=0;k<n;k++){const p=at(k/n),q=at((k+1)/n);K.strut([p[0],p[1]-.2,p[2]],[p[0],p[1]+2.2,p[2]],.09,FG);for(const h of[.25,1.2,2.15])K.strut([p[0],p[1]+h,p[2]],[q[0],q[1]+h,q[2]],.045,FG)}}
  // cars
  const CC=[[.60,.60,.60],[.05,.05,.06],[.35,.04,.03],[.05,.12,.28],[.45,.45,.46],[.62,.62,.60]];let s=5;for(const[al,ac,t]of[[-286,200],[-280.6,200],[-277.9,200],[-269.8,200],[-264.4,200],[-261.7,200],[-283.3,216],[-267,216],[-256.2,216],[-250.8,216],[-190,199,1],[-120,217,1],[-206,140,1],[-128,144]]){const c=W(al,ac),y=gy(...c)+.05,a=an+(t?0:PI/2),col=CC[s++*5%6],C=cos(a),Q=sin(a);K.box(c[0],c[1],a,4.2,1.75,y+.28,y+.95,col);K.box(c[0]-C*.2,c[1]-Q*.2,a,2.3,1.6,y+.95,y+1.5,GL,PLAIN,PLAIN,col);for(const i of[-1.3,1.3])K.box(c[0]+C*i,c[1]+Q*i,a,.65,1.8,y,y+.6,[.02,.02,.02])}
  {const c=W(-28,196),y=gy(...c);T.pole(c[0],c[1],y-.2,y+1.1,3.6,[.60,.60,.58],CONCRETE,16);for(let i=0;i<6;i++)T.pole(c[0],c[1],y+1.1+i*2,y+3.1+i*2,.22,i%2?[.62,.62,.60]:[.46,.05,.03],PLAIN,8);T.strut([c[0],y+12.6,c[1]],[c[0]+2.8,y+12.1,c[1]+1.2],.7,[.60,.22,.03])}
}

// ---------- boats: a hull drawn out from bow to stern, and what stands on it. z runs from stern (+) to bow (-)
export function boat(k){const B=new Build(),L=[13,9,19,27][k],W=[3.7,2.7,5,6.6][k]/2,F=[1.05,.85,1.5,2.0][k],WH=[.62,.62,.60],BL=[.04,.20,.40],DK=[.42,.36,.27],GL=[.03,.05,.07],band=[[.04,.22,.42],[.45,.06,.04],[.05,.28,.24],[.05,.10,.26]][k];
  const half=t=>W*(t<.62?.90+.10*sin(t/.62*PI/2):sqrt(max(0,1-((t-.62)/.38)**2.1))),top=t=>F*(1+.10*(1-t)**2+(k===1?.22:.85)*max(0,(t-.55)/.45)**2.2),zed=(t,v)=>L*(.5-t)-(t>.75?(t-.75)*L*.16*v:0),keel=t=>-.6+max(0,t-.8)*2.2;
  const N=14,V=[0,.32,.72,.86,1],pt=(s,t,v)=>[s*half(t)*v**.45,keel(t)+(top(t)-keel(t))*v,zed(t,v)];
  for(const s of[1,-1])for(let i=0;i<N;i++)for(let j=0;j<4;j++){const t=i/N,u=(i+1)/N,c=j===0?[.20,.06,.04]:j===2?band:WH,q=[pt(s,t,V[j]),pt(s,u,V[j]),pt(s,u,V[j+1]),pt(s,t,V[j+1])];s>0?B.face(...q,c,PLAIN):B.face(q[1],q[0],q[3],q[2],c,PLAIN)}
  B.face(pt(-1,0,.3),pt(1,0,.3),pt(1,0,1),pt(-1,0,1),WH,PLAIN);const dk=k===1?.55:.80;for(let i=0;i<N;i++){const t=i/N,u=(i+1)/N,y=q=>top(q)*dk;B.face([-half(t)*.95,y(t),zed(t,.8)],[half(t)*.95,y(t),zed(t,.8)],[half(u)*.95,y(u),zed(u,.8)],[-half(u)*.95,y(u),zed(u,.8)],DK,PLAIN)}
  const bx=(x,z,w,d,y0,y1,c,m=PLAIN)=>B.box(x,z,0,w,d,y0,y1,c,m),D=F*dk;
  if(k===0){for(const x of[-1.35,1.35])for(const z of[-1.8,.8,3.6])bx(x,z,.09,.09,D,D+2.1,WH);bx(0,.9,3.3,6.4,D+2.1,D+2.22,[.72,.74,.73]);bx(0,3.9,2.2,1.9,D,D+2.0,WH);bx(0,3.2,1.9,.1,D+1.1,D+1.75,GL);for(const z of[-1.4,0,1.4])bx(0,z,2.6,.4,D,D+.42,[.45,.30,.17])}
  if(k===1){bx(0,.2,1.5,.9,D,D+1.0,WH);bx(0,-.3,1.4,.08,D+.9,D+1.4,GL);for(const x of[-.8,.8])for(const z of[-.4,1.4])bx(x,z,.06,.06,D,D+1.95,[.6,.6,.6]);bx(0,.5,2.0,2.5,D+1.95,D+2.03,BL);bx(0,2.2,1.8,.6,D,D+.5,[.55,.55,.52]);for(const x of[-.45,.45])bx(x,4.55,.42,.6,-.1,1.35,[.05,.05,.06])}
  if(k===2){bx(0,3.2,3.4,5.2,D,D+2.3,WH);bx(0,3.2,3.46,5.26,D+1.25,D+1.85,GL);bx(0,3.2,3.9,6.0,D+2.3,D+2.42,[.70,.72,.72]);bx(0,2.4,2.2,2.4,D+2.42,D+4.2,WH);bx(0,2.4,2.26,2.46,D+3.2,D+3.8,GL);bx(0,2.4,2.9,3.4,D+4.2,D+4.3,WH);bx(0,2.8,.09,.09,D+4.3,D+6.6,[.6,.6,.6]);bx(0,-3.2,2.6,3,D,D+.6,[.36,.42,.44]);bx(0,7.6,3.4,.5,D,D+.7,[.5,.4,.25])}
  if(k===3){bx(0,1.5,5.0,13,D,D+2.4,WH);bx(0,1.5,5.06,12,D+1.1,D+1.8,GL);bx(0,1.5,5.5,14,D+2.4,D+2.55,[.70,.72,.72]);bx(0,.2,4.2,9,D+2.55,D+4.7,WH);bx(0,.2,4.26,8.4,D+3.45,D+4.1,GL);bx(0,.2,4.8,10,D+4.7,D+4.85,[.72,.74,.74]);bx(0,-1.6,2.6,2.6,D+4.85,D+6.6,WH);bx(0,-1.6,2.66,2.66,D+5.6,D+6.2,GL);bx(0,1.5,.8,1.2,D+4.85,D+6.5,band);bx(0,.4,.1,.1,D+6.6,D+9,[.6,.6,.6])}
  return B.geometry()}

// how high the boulders lie on the sea side of the harbour's walls; null anywhere else
export function slopeOf({wall,narm,sarm,airport}){const L=[[airport.tip,1,-1.6,1.95,.24],[wall[0],1,2.4],[wall[1],-1,2.4],[[...narm].reverse(),-1,4.5],[sarm,-1,4.5]],all=L.flatMap(l=>l[0]),x0=min(...all.map(p=>p[0]))-14,x1=max(...all.map(p=>p[0]))+14,z0=min(...all.map(p=>p[1]))-14,z1=max(...all.map(p=>p[1]))+14;
  return(X,Z)=>{if(X<x0||X>x1||Z<z0||Z>z1)return null;let b=11,y=null;for(const[l,s,o,top=o>3?1.0:1.45,fall=.36]of L)for(let i=0;i+1<l.length;i++){const a=l[i],q=l[i+1],vx=q[0]-a[0],vz=q[1]-a[1],n=hypot(vx,vz),t=((X-a[0])*vx+(Z-a[1])*vz)/n/n;if(t*n<-3||t*n>n+3)continue;const d=((X-a[0])*-vz+(Z-a[1])*vx)/n*s-o;if(d>-.6&&d<b){b=d;y=top-d*fall}}return y}}

export function createTown({R,U,scene,world,data,tex,origin}){
  const [bx,bz,bw,bh]=data.box,{X:ox,Z:oz}=origin;U.tTown.value=tex;U.uTown.value.set(bx-ox,bz-oz,1/bw,1/bh);house.roof=data.roof;const G=1.5;
  const big=new THREE.ShaderMaterial({uniforms:U,vertexShader:TOWN.vert,fragmentShader:TOWN.frag,side:THREE.DoubleSide}),shade=new THREE.ShaderMaterial({uniforms:U,vertexShader:TOWNSHADE.vert,fragmentShader:TOWNSHADE.frag,side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  // ---------- in stretches of 180 m from north to south: the houses, and the small things that only show near by
  const parts=new Map(),part=(X,Z)=>{const k=floor(Z/180)*10+(X>-26560?1:0);let q=parts.get(k);if(!q)parts.set(k,q={B:new Build(),S:new Build()});return q};
  for(const h of data.houses){const q=part(h[0],h[1]);house(q.B,q.S,h,ox,oz,h[1]<-217500?max(.8,world.at(h[0],h[1]).y):G)}
  const WC=[[.34,.33,.31],[.40,.385,.34],[.27,.265,.25],[.44,.44,.42],[.30,.35,.35],[.38,.30,.25]];for(const[x0,z0,x1,z1,c]of data.walls){const q=part(x0,z0);q.S.box((x0+x1)/2-ox,(z0+z1)/2-oz,atan2(z1-z0,x1-x0),hypot(x1-x0,z1-z0),.15,G-.2,G+1.25+.35*((c*7)%3)/2,WC[c],CONCRETE)}
  for(const[X,Z,a]of data.lamps){const{S}=part(X,Z),x=X-ox,z=Z-oz,dx=-cos(a),dz=-sin(a);S.pole(x,z,G-.2,G+6.2,.075,[.42,.44,.44],PLAIN,5,.05);S.box(x+dx*.7,z+dz*.7,a,1.5,.09,G+6.1,G+6.2,[.42,.44,.44]);S.box(x+dx*1.4,z+dz*1.4,a,.6,.22,G+6.02,G+6.14,[.75,.75,.70])}
  // ---------- the harbour: quay and arms of concrete, a crest on the stone wall, bollards, tyres
  const H=new Build(),K=new Build(),top=1.42,loc=p=>[p[0]-ox,p[1]-oz],CON=[.27,.262,.245];
  const slab=(p,q,over,back,y)=>{const[a,b]=[loc(p),loc(q)],t=[b[0]-a[0],b[1]-a[1]],l=hypot(...t),u=[t[0]/l,t[1]/l],n=[-u[1],u[0]],A=[a[0]+n[0]*over,a[1]+n[1]*over],B=[b[0]+n[0]*over,b[1]+n[1]*over],C=[b[0]-n[0]*back,b[1]-n[1]*back],D=[a[0]-n[0]*back,a[1]-n[1]*back],f=(q,h)=>[q[0],h,q[1]];
    H.face(f(D,y),f(C,y),f(B,y),f(A,y),CON,PAVE,[[0,0],[l,0],[l,over+back],[0,over+back]]);for(const[p,q]of[[A,B],[B,C],[C,D],[D,A]])H.face(f(p,-3.8),f(q,-3.8),f(q,y),f(p,y),CON,CONCRETE);
    H.box((A[0]+B[0])/2,(A[1]+B[1])/2,atan2(u[1],u[0]),l,.38,y,y+.20,[.62,.52,.16],PLAIN);for(let s=5;s<l-2;s+=8){const x=A[0]+u[0]*s-n[0]*.7,z=A[1]+u[1]*s-n[1]*.7;K.pole(x,z,y,y+.42,.16,[.07,.07,.075],PLAIN,7,.20);const e=[A[0]+u[0]*(s+4)+n[0]*.16,A[1]+u[1]*(s+4)+n[1]*.16];K.box(e[0],e[1],atan2(u[1],u[0]),.85,.3,.25,1.1,[.03,.03,.03])}};
  const E=data.edge;for(let i=0;i+1<E.length;i++)slab(E[i],E[i+1],2.4,7,top);slab(data.narm[1],data.narm[0],4.2,4.6,top);slab(data.sarm[0],data.sarm[1],4.2,4.6,top);
  // the outer wall: a flat walkway on the harbour side with a low kerb towards the sea; its boulders are laid by tools/make_trees.py
  data.wall.forEach((w,q)=>{const side=q?-1:1,y=2.05;for(let i=0;i+1<w.length;i++){const a=loc(w[i]),b=loc(w[i+1]),t=[b[0]-a[0],b[1]-a[1]],l=hypot(...t),n=[-t[1]/l*side,t[0]/l*side],an=atan2(t[1],t[0]),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;H.box(x,z,an,l,4.4,-3.8,y,CON,CONCRETE,PAVE,[.33,.32,.30]);H.box(x+n[0]*2.0,z+n[1]*2.0,an,l+.6,.45,y,y+.55,[.36,.35,.33],CONCRETE)}
    w.forEach((p,i)=>{const c=loc(p),r=i===2&&!q?4.2:2.2;H.pole(c[0],c[1],-3.8,y+.004*i,r,[.33,.32,.30],CONCRETE,16)})});
  // harbour lights: red to port, green to starboard as one comes in
  for(const[p,c]of[[data.wall[0][3],[.10,.42,.16]],[data.wall[1][1],[.55,.05,.04]]]){const q=loc(p);H.pole(q[0],q[1],2,6.5,.35,c,PLAIN,8,.25);H.pole(q[0],q[1],6.5,7.4,.45,[.7,.7,.68],PLAIN,8)}
  // the mast: red and white lattice, 58 m, with dishes, and a hut at its foot
  const T=new Build();for(const[mx,mz,ht]of data.masts??[]){const[x,z]=loc([mx,mz]),big=ht>40,n=big?11:7,w0=big?2.6:1.5,w1=big?.55:.42,W=t=>w0*(1-t)+w1*t,q=[[1,1],[1,-1],[-1,-1],[-1,1]],e=big?.26:.17,b0=e/2;for(let i=0;i<n;i++){const y0=G+ht*i/n,y1=G+ht*(i+1)/n,a=W(i/n),b=W((i+1)/n),c=i%2?[.62,.62,.60]:[.46,.075,.02];for(let k=0;k<4;k++){const p=q[k],r=q[(k+1)%4],A=[x+p[0]*a,y0,z+p[1]*a],B=[x+p[0]*b,y1,z+p[1]*b],C=[x+r[0]*a,y0,z+r[1]*a],D=[x+r[0]*b,y1,z+r[1]*b];T.strut(A,B,e,c);T.strut(A,D,b0,c);T.strut(C,B,b0,c);T.strut(B,D,b0,c)}}
    for(const[f,a,r]of big?[[.79,.4,1.1],[.71,2.6,1.3],[.64,4.2,.9],[.86,3.4,.8]]:[[.70,.6,.75],[.58,3.3,.6]]){const cx=x+cos(a)*(W(f)+.9),cz=z+sin(a)*(W(f)+.9),y=f*ht;T.box(cx,cz,a+PI/2,r*1.7,.35,G+y-r*.85,G+y+r*.85,[.60,.61,.61])}for(let k=0;k<3;k++){const a=k*2.094+.3;T.box(x+cos(a)*(w1+.65),z+sin(a)*(w1+.65),a+PI/2,.35,.18,G+ht-(big?4:2.6),G+ht-(big?1:.3),[.62,.62,.60])}T.pole(x,z,G+ht-(big?0:1.2),G+ht+(big?4:0),.05,[.5,.5,.5],PLAIN,5);T.box(x+(big?6:4),z+1,.17,big?4:3,big?3:2.4,G-.2,G+2.7,[.42,.43,.42],WALL,CONCRETE,GREY,.4)}
  if(data.airport)airport(H,K,T,data.airport,ox,oz,world);
  // goals on the pitch
  {const p=data.pitch.map(loc),m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];for(const[a,b,o]of[[p[0],p[1],p[2]],[p[3],p[2],p[1]]]){const c=m(a,b),t=[b[0]-a[0],b[1]-a[1]],l=hypot(...t),u=[t[0]/l,t[1]/l],v=[o[0]-b[0],o[1]-b[1]],e=hypot(...v),x=c[0]+v[0]/e*4,z=c[1]+v[1]/e*4;for(const s of[-3.66,3.66])K.pole(x+u[0]*s,z+u[1]*s,G,G+2.44,.06,[.8,.8,.8],PLAIN,5);K.box(x,z,atan2(u[1],u[0]),7.4,.12,G+2.38,G+2.5,[.8,.8,.8])}}
  const rows=[];const put=(b,near,sh)=>{if(!b.p.length)return;const g=b.geometry(),free=function(){this.array=null},m=new THREE.Mesh(g,big);for(const a in g.attributes)g.attributes[a].onUpload(free);g.index.onUpload(free);m.renderOrder=.8;scene.add(m);let s=null;if(sh){s=new THREE.Mesh(g,shade);s.renderOrder=1.25;s.frustumCulled=false;scene.add(s)}rows.push({m,s,near,c:g.boundingSphere.center,r:g.boundingSphere.radius})};
  for(const q of parts.values()){put(q.B,0,true);put(q.S,700,true)}put(H,0,false);put(T,0,true);put(K,900,false);
  // ---------- the boats
  const mm=new THREE.ShaderMaterial({uniforms:U,vertexShader:MOORED.vert,fragmentShader:TOWN.frag,side:THREE.DoubleSide,defines:{}}),fleet=[];for(let k=0;k<4;k++){const L=data.boats.filter(b=>b[3]===k);if(!L.length)continue;const s=boat(k),g=new THREE.InstancedBufferGeometry();g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);g.setAttribute('iB',new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(b=>[b[0]-ox,b[1]-oz,b[2],b[4]])),4));g.setAttribute('iT',new THREE.InstancedBufferAttribute(new Float32Array(L.map(b=>b[5]/100)),1));g.instanceCount=L.length;const m=new THREE.Mesh(g,mm);m.frustumCulled=false;m.renderOrder=1.5;scene.add(m);fleet.push(m)}
  const mid=loc(E[1]);let tris=0;for(const o of rows)tris+=o.m.geometry.index.count/3;
  return{tris,free(){const gs=new Set();for(const o of rows)for(const m of[o.m,o.s])if(m){scene.remove(m);gs.add(m.geometry)}for(const m of fleet){scene.remove(m);gs.add(m.geometry)}for(const g of gs)g.dispose();for(const m of[big,shade,mm])m.dispose()},update(cam){for(const o of rows){const d=hypot(o.c.x-cam.x,o.c.y-cam.y,o.c.z-cam.z)-o.r;o.m.visible=!o.near||d<o.near;if(o.s)o.s.visible=d<(o.near?260:900)&&U.uSun.value.y>.05}const f=hypot(mid[0]-cam.x,mid[1]-cam.z,cam.y)<5200;for(const m of fleet)m.visible=f}}}
