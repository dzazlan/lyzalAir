// Kitesurfers in two lagoons: east of Hulhumale and east of Funadhoo, three at a time. The same three figures serve both places; nothing is fetched before one of them is near.
// Each rides by himself: he picks a leg across the wind that fits the water, sails it, brings the kite over the top and goes back on the other foot, as one does on a twin tip; the body keeps facing the kite.
// The figure has bones (assets/life/kitesurfer.*, made by tools/build-kitesurfer.py): feet stay on the board and hands on the bar whatever the body does.
import * as THREE from './lib/three.module.js';
const {sin,cos,min,max,abs,PI,hypot,atan2,sqrt,random,sign,acos,exp}=Math,TAU=PI*2,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};
// X,Z the middle; h the way the beach runs; L,W how far along and across they may go (m)
export const SPOTS=[{name:'Hulhumalé',X:1948,Z:-2500,h:.265,L:430,W:125},{name:'Funadhoo',X:-26290,Z:-218130,h:-.02,L:470,W:245}];
const SEEN=3200,LINE=27,LEG=.86,SPRAY=420;
const rgb=(...c)=>c;
// who they are. sleeve: how far down the arm the top goes (m), under 0 no top. hem: height of the hem on the standing body. v: how fast they like it. air: how often and how high they jump
const WHO=[
 {skin:rgb(.32,.17,.095),hair:rgb(.018,.013,.010),top:rgb(.02,.16,.42),mark:rgb(.80,.82,.80),shorts:rgb(.015,.02,.05),trim:rgb(.02,.42,.60),board:rgb(.03,.30,.55),board2:rgb(.85,.86,.82),sleeve:.60,hem:0,pat:0,size:1.0,v:8.6,air:1,kite:[rgb(.02,.20,.62),rgb(.88,.88,.84),rgb(.95,.52,.03)],kp:0,beat:2.6},
 {skin:rgb(.20,.095,.05),hair:rgb(.012,.010,.009),top:rgb(.1,.1,.1),mark:rgb(.1,.1,.1),shorts:rgb(.72,.10,.03),trim:rgb(.90,.62,.10),board:rgb(.75,.12,.04),board2:rgb(.05,.05,.06),sleeve:-1,hem:0,pat:1,size:.97,v:7.2,air:.65,kite:[rgb(.80,.09,.03),rgb(.95,.60,.04),rgb(.05,.05,.06)],kp:1,beat:3.3},
 {skin:rgb(.50,.29,.19),hair:rgb(.75,.78,.76),top:rgb(.045,.05,.06),mark:rgb(.30,.72,.12),shorts:rgb(.045,.05,.06),trim:rgb(.30,.72,.12),board:rgb(.25,.62,.10),board2:rgb(.04,.05,.06),sleeve:.20,hem:-.0,pat:2,size:1.03,v:6.2,air:.4,kite:[rgb(.20,.62,.10),rgb(.04,.05,.06),rgb(.86,.88,.84)],kp:2,beat:3.9},
 // the one the player rides: Lyzal Air's colours, with a helmet
 {skin:rgb(.34,.19,.11),hair:rgb(.86,.56,.10),top:rgb(.82,.84,.84),mark:rgb(.02,.20,.55),shorts:rgb(.015,.07,.26),trim:rgb(.05,.50,.52),board:rgb(.86,.88,.88),board2:rgb(.03,.40,.50),sleeve:.24,hem:0,pat:0,size:1.0,v:9,air:1,helmet:1,kite:[rgb(.02,.13,.48),rgb(.88,.90,.90),rgb(.04,.52,.54)],kp:0,beat:3}];
const RIDERS=3,ME=3,G=4.7;
// what one can do in the air: how it is called, points, radians round the body's side axis (flip) and round the vertical (spin)
export const TRICKS={front:{name:'Front flip',pts:120,rx:1},back:{name:'Back flip',pts:120,rx:-1},spin:{name:'Spin',pts:90,ry:1},grab:{name:'Board grab',pts:60},one:{name:'One hand off',pts:40}};

// ---------- small vectors
const V3=()=>[0,0,0],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>hypot(a[0],a[1],a[2]),unit=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
// a frame: three columns. fr(z,y): z kept, y made square to it. frame along d with a side towards p
const fz=(z,y)=>{z=unit(z);const x=unit(cross(y,z));return[x,cross(z,x),z]},fy=(y,z)=>{y=unit(y);const x=unit(cross(y,z));return[x,y,cross(x,y)]},fd=(d,p)=>{d=unit(d);const z=unit(add(p,d,-dot(p,d)));return[d,cross(z,d),z]};
const mul=(m,v)=>[m[0][0]*v[0]+m[1][0]*v[1]+m[2][0]*v[2],m[0][1]*v[0]+m[1][1]*v[1]+m[2][1]*v[2],m[0][2]*v[0]+m[1][2]*v[1]+m[2][2]*v[2]];
const rel=(P,B)=>[0,1,2].map(c=>[0,1,2].map(r=>P[0][r]*B[0][c]+P[1][r]*B[1][c]+P[2][r]*B[2][c]));   // P * B transposed
const dirOf=(h,y=0)=>[sin(h),y,-cos(h)];

// ---------- the kite: nine square metres, a tube along the front edge, five struts, cloth between them. x across, y away from the rider, z where it flies
function kite(){const p=[],n=[],u=[],t=[],R=2.95,A=1.24,arc=(a,r)=>[sin(a*A)*r,cos(a*A)*r-R],ch=a=>mix(1.95,.62,abs(a)**2.3),le=a=>.80-.78*abs(a)**2.2;
 const at=(a,c)=>{const q=arc(a,R+(.20*c*(1-c)*2.6*(1-c*.45)-(.05*c*c))*(1-a*a*.55)*ch(a)/1.6);return[q[0],q[1],le(a)-c*ch(a)*(1-.03*cos(a*22)*c)]};const NA=28,NC=7;
 for(let i=0;i<=NA;i++)for(let j=0;j<=NC;j++){const a=i/NA*2-1,c=j/NC,e=.004,q=at(a,c),x=sub(at(min(1,a+e),c),at(max(-1,a-e),c)),z=sub(at(a,max(0,c-e)),at(a,min(1,c+e)));p.push(...q);n.push(...unit(cross(z,x)));u.push(a*.5+.5,c,0)}
 for(let i=0;i<NA;i++)for(let j=0;j<NC;j++){const a=i*(NC+1)+j,b=a+NC+1;t.push(a,b,a+1,b,b+1,a+1)}
 const tube=(P,r,k,m)=>{const b=p.length/3;P.forEach((o,i)=>{const d=unit(sub(P[min(P.length-1,i+1)],P[max(0,i-1)])),s=unit(cross(d,[.12,.2,1.01])),w=cross(d,s);for(let j=0;j<m;j++){const a=j/m*TAU,q=add([s[0]*cos(a),s[1]*cos(a),s[2]*cos(a)],w,sin(a));p.push(...add(o,q,r(i/(P.length-1))));n.push(...q);u.push(k===1?i/(P.length-1):i/(P.length-1),j/m,k)}});for(let i=0;i+1<P.length;i++)for(let j=0;j<m;j++){const a=b+i*m+j,c=b+i*m+(j+1)%m;t.push(a,c,c+m,a,c+m,a+m)}};
 tube(Array.from({length:23},(_,i)=>{const a=i/11-1,q=at(a,0);return[q[0],q[1]-.05,q[2]]}),x=>.035+.085*sqrt(max(0,1-(2*x-1)**2)),1,8);
 for(const a of[-.80,-.42,0,.42,.80])tube([0,.18,.4,.65,.9,1].map(c=>{const q=at(a,c),o=arc(a,1),w=[o[0],o[1]+R];return add(q,unit([w[0],w[1],0]),-.045*(1-c*.6))}),x=>.055*(1-.55*x),2,6);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(p.length/3*2),2));g.setAttribute('aT',new THREE.BufferAttribute(new Float32Array(u),3));g.setIndex(t);
 // where the lines are tied: front ones by a bridle, back ones at the tips
 const knot=s=>add(at(s*.34,0),[0,-.95,-.32]);return{g,front:[-1,1].map(s=>({k:knot(s),to:[at(s*.16,0),at(s*.62,0)]})),back:[-1,1].map(s=>at(s,.82))}}

export function kitesurfers(ctx,rnd=random){
 const V=ctx.view,ch={},wv=new THREE.Vector3(),old=[];let state=0,J=null,riders=[],spot=null,wait=0,mesh=null,lines=null,spray=null,shown=false,KT=null,wdir=null,wspd=6,clock=0;const o3=ctx.org;
 const inBox=(s,X,Z,k=1)=>{const x=X-s.X,z=Z-s.Z,a=x*sin(s.h)-z*cos(s.h),c=x*cos(s.h)+z*sin(s.h);return abs(a)<s.L*k&&abs(c)<s.W*k};
 // water one may ride in: inside the lagoon, off the beach, not too shallow, not out over the reef's edge
 const fit=(X,Z)=>{if(!inBox(spot,X,Z))return false;ctx.chart.at(X,Z,ch);return ch.lvl>1||ch.sd<-17&&ch.depth>.3&&ch.depth<9};
 const near=()=>{let b=null,bd=SEEN;for(const s of SPOTS){const d=hypot(s.X-V.X,s.Z-V.Z);if(d<bd){bd=d;b=s}}return b};
 // ---------- what is drawn
 async function load(){state=1;const[j,b]=await Promise.all([ctx.json('assets/life/kitesurfer.json'),ctx.bin('assets/life/kitesurfer.bin')]);J=j;
  const g=new THREE.BufferGeometry(),q=new Int16Array(b,j.p,j.n*3),p=new Float32Array(j.n*3);for(let i=0;i<p.length;i++)p[i]=q[i]/32767*j.s;const A=(k,a,n,z)=>g.setAttribute(k,new THREE.BufferAttribute(a.slice(),n,z));
  g.setAttribute('position',new THREE.BufferAttribute(p,3));A('normal',new Int8Array(b,j.m,j.n*3),3,true);A('aB',new Uint8Array(b,j.b,j.n*4),4,false);A('aW',new Uint8Array(b,j.w,j.n*4),4,true);A('aK',new Uint8Array(b,j.t,j.n*2),2,false);g.setAttribute('uv',new THREE.BufferAttribute(new Uint8Array(j.n*2),2));g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,j.x,j.i).slice(),1));
  KT=kite();
  const SKIN=`{mat3x4 M=mat3x4(0.);for(int i=0;i<4;i++){int k=int(aB[i]+.5)*3;float w=aW[i];M[0]+=uB[k]*w;M[1]+=uB[k+1]*w;M[2]+=uB[k+2]*w;}vec4 q=vec4(p,1.),m=vec4(n,0.);p=vec3(dot(M[0],q),dot(M[1],q),dot(M[2],q));n=normalize(vec3(dot(M[0],m),dot(M[1],m),dot(M[2],m)));}`;
  const y0=j.waist.toFixed(3),[ax,ay]=j.joints.uaL,[ex,ey]=j.joints.faL;
  const WEAR=`{float k=floor(vK.x/16.+.5),sh=vK.y/255.;vec3 o=vO,c;float x=abs(o.x),r=.55;
   if(k<.5){c=uC[0];r=.42;float arm=dot(vec2(x,o.y)-vec2(${ax},${ay}),normalize(vec2(${(ex-ax).toFixed(3)},${(ey-ay).toFixed(3)})));bool isArm=x>.205&&o.y>.86||x>.186&&o.y>1.24;
    float neck=1.492+.030*smoothstep(.02,.10,x)-.045*smoothstep(.02,.10,o.z);
    bool top=uFit.x>0.&&o.y>${y0}&&o.y<neck&&(!isArm||arm<uFit.x);
    if(top){c=uC[2];r=.62;float e=isArm?1.:0.;if(uFit.z<.5){if(isArm&&arm>.04||o.y<1.18&&x>.10)c=uC[3];if(abs(o.y-1.335-x*.25)<.012&&!isArm)c=uC[3]*1.;if(isArm&&fract(arm*4.)<.12)c=uC[5];}else{if(abs(x-.118-(o.y-1.2)*.12)<.009&&!isArm)c=uC[3];if(isArm&&arm>uFit.x-.018)c=uC[3];}if(!isArm&&o.z<0.&&x<.0035)c*=.35;}
    if(!isArm&&o.y<${y0}&&o.y>uFit.y){c=uC[4];r=.72;float side=smoothstep(.0,.02,x-.135-(1.-o.y)*.05);
     if(uFit.z<.5){if(o.y<uFit.y+.05)c=uC[5];}else if(uFit.z<1.5){float w=sin(o.y*46.+sin(o.x*31.)*1.6+o.z*9.);c=mix(uC[4],uC[5],smoothstep(.55,.7,w)*smoothstep(.92,.80,o.y));}else if(o.y<uFit.y+.012)c=uC[3];c*=.86+.14*sin(o.x*70.+o.y*18.+o.z*50.);}
    if(!isArm&&o.y>=${y0}-.012&&o.y<${y0}+.135){c=vec3(.022,.023,.026);r=.6;float e=min(o.y-${y0}+.012,${y0}+.135-o.y);if(e<.010)c=uC[5]*.7;if(abs(o.y-${y0}-.055)<.018&&o.z>-.03)c=vec3(.055);}
    if(o.y>1.62&&k<.5&&o.z>.13&&o.y<1.655&&x<.028)c*=vec3(.86,.62,.60);}
   else if(k<1.5){c=uC[1];r=uFit.w>.5?.28:.75;if(uFit.w<.5)c*=.7+.6*fract(sin(dot(floor(o.xz*260.),vec2(12.9,78.2)))*437.);else if(abs(x-.045)<.008)c=uC[3];}
   else if(k<2.5){c=vec3(.30);if(length(vec2(x-.032,o.y-1.668))<.0085)c=vec3(.02);r=.15;}
   else if(k<3.5){c=o.x>0.?vec3(.62,.02,.015):vec3(.03,.10,.42);if(x<.17&&x>.03)c=mix(c,vec3(.03),.75);r=.7;}
   else if(k<4.5){c=uC[6];float d=x*.9+abs(o.z)*.6;if(d>.42&&d<.47)c=uC[7];if(x>.52)c=uC[7];r=.22;}
   else if(k<5.5){c=mix(uC[7],uC[6],step(.0,sin(o.x*9.+o.z*7.)));r=.2;}
   else if(k<7.5){c=vec3(.025);r=.5;}
   else{c=uC[7]*.8;r=.45;}
   s.alb=c*mix(.55,1.,sh);s.ao=sh;s.rough=r;s.spec=k<.5&&r<.5?.045:.035;}`;
  const KS=`{float k=vT.z;vec2 q=vT.xy;vec3 a=uC[0],b=uC[1],d=uC[2],c;float x=abs(q.x*2.-1.);
   if(k<.5){if(uKP<.5){c=x<.30?b:a;if(x>.80)c=d;if(abs(x-.30-q.y*.10)<.018)c=d;if(q.y>.90)c=mix(a,vec3(.02),.6);}
    else if(uKP<1.5){float w=x*2.2+q.y*.9;c=w<.75?b:w<1.25?mix(b,a,.55):a;if(x>.86)c=d;if(q.y>.92)c=d;}
    else{c=b;if(q.y>.18+.5*x&&q.y<.40+.5*x)c=a;if(x>.84)c=c==b?a:d;if(x<.05)c=d;}
    float e=min(abs(fract(x/.42+.0)-.0),1.);c*=1.-.25*smoothstep(.012,.0,min(abs(x-.42),min(abs(x-.80),x)));c*=.93+.07*sin(q.y*90.);s.rough=.45;s.trans=c*.55;}
   else if(k<1.5){c=x>.75?d:mix(a,vec3(.02),.72);if(x<.10)c=b;s.rough=.4;}else{c=b*.9;s.rough=.4;}s.alb=c;}`;
  mesh=WHO.map((w,i)=>{const uB={value:Array.from({length:57},()=>new THREE.Vector4())},c=l=>({value:l.map(v=>new THREE.Vector3(...v))});
   const m=new THREE.Mesh(g,ctx.std({rough:.5,uniforms:{uB,uC:c([w.skin,w.hair,w.top,w.mark,w.shorts,w.trim,w.board,w.board2]),uFit:{value:new THREE.Vector4(w.sleeve,j.hem+w.hem,w.pat,i===2||w.helmet?1:0)}},vhead:'attribute vec4 aB,aW;attribute vec2 aK;uniform vec4 uB[57];varying vec2 vK;',vobj:SKIN,vtx:'vK=aK;',fhead:'uniform vec3 uC[8];uniform vec4 uFit;varying vec2 vK;',srf:WEAR}));m.name='Kite_rider'+i;
   const k=new THREE.Mesh(KT.g,ctx.std({double:true,rough:.45,uniforms:{uC:c(w.kite),uKP:{value:w.kp},uFl:{value:0}},vhead:'attribute vec3 aT;uniform float uFl;varying vec3 vT;',vobj:'vT=aT;if(aT.z<.5){float e=aT.y*aT.y*aT.y;p.y+=e*uFl*(.022*sin(uTime*31.+aT.x*41.)+.016*sin(uTime*19.-aT.x*23.));p.y-=.03*aT.y*sin(aT.x*3.1416*5.)*sin(aT.x*3.1416*5.);}p.x*=1.+.025*uFl*sin(uTime*2.3);',fhead:'uniform vec3 uC[3];uniform float uKP;varying vec3 vT;',srf:KS}));k.name='Kite_'+i;
   for(const o of[m,k]){o.frustumCulled=false;o.visible=false;o.matrixAutoUpdate=false;ctx.scene.add(o);ctx.flag(o,{cast:true,mirror:true})}return{m,k,uB:uB.value,uFl:k.material.uniforms.uFl}});
  // lines: thin ribbons, never thinner than a dot of the screen
  const NL=WHO.length*30,quad=()=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=0;return g},ia=(g,k,n,z)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(n*z),z);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a};
  const lg=quad(),lit='vec3 lit=(uSunE*max(uSun.y,.12)/PI*cloudShadow(vP)+ambient(vec3(0.,1.,0.)));';lines={A:ia(lg,'iA',NL,4),B:ia(lg,'iB',NL,4),n:0,uPx:{value:.001}};
  lines.m=new THREE.Mesh(lg,ctx.mat({uniforms:{uPx:lines.uPx},transparent:true,depthWrite:false,side:THREE.DoubleSide,vs:'attribute vec4 iA,iB;uniform float uPx;varying vec3 vP;varying vec2 vL;void main(){vec3 w=mix(iA.xyz,iB.xyz,position.x),d=normalize(iB.xyz-iA.xyz),e=uCam-w;float r=length(e),px=r*uPx,hw=max(.0016,px*.46);vP=w+normalize(cross(d,e))*hw*position.y;vL=vec2(clamp(.0016/(px*.46)*3.2,.30,1.)*smoothstep(700.,160.,r),iA.w);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
   fs:`varying vec3 vP;varying vec2 vL;void main(){${lit}vec3 c=(vL.y<.5?vec3(.60,.62,.62):vL.y<1.5?vec3(.56,.44,.42):vec3(.42,.47,.55))*lit;   // front lines grey, the outer ones only a hint of red and blue
gl_FragColor=vec4(haze(c,vP),vL.x*.62);}`,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));
  // spray: drops and mist that are thrown once and then fall by themselves in the shader
  const sg=quad();spray={A:ia(sg,'iA',SPRAY,4),B:ia(sg,'iB',SPRAY,4),i:0,lo:1e9,hi:-1,end:-1,uNow:{value:0},base:{X:o3.X,Z:o3.Z}};sg.instanceCount=SPRAY;
  spray.m=new THREE.Mesh(sg,ctx.mat({uniforms:{uNow:spray.uNow},transparent:true,depthWrite:false,side:THREE.DoubleSide,vs:'attribute vec4 iA,iB;uniform float uNow;varying vec3 vP;varying vec4 vS;void main(){float a=uNow-iA.w,L=.22+.62*fract(iB.w),s=floor(iB.w)*.02;vec2 q=vec2(position.x*2.-1.,position.y);float f=a/L;float dr=(1.-exp(-a*1.6))/1.6;vec3 c=iA.xyz+vec3(iB.x*dr+uWind.x*a*a*1.1,iB.y*a-4.6*a*a,iB.z*dr+uWind.y*a*a*1.1);float r=s*(.45+1.1*f);vec2 vel=vec2(0.);vec3 R=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x),U=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);c.y=max(c.y,.02);vP=c+(R*q.x+U*q.y*.8)*r;vS=vec4(q,f,fract(iB.w*7.31));gl_Position=a>=0.&&f<1.?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(0.,0.,0.,-1.);}',
   fs:`varying vec3 vP;varying vec4 vS;void main(){float r=length(vS.xy),f=vS.z,a=0.;vec2 q=vS.xy*4.6+vS.w*37.;vec2 c=floor(q),e=fract(q);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j)),h=fract(sin(vec2(dot(c+o,vec2(127.1,311.7)),dot(c+o,vec2(269.5,183.3))))*43758.5);float R=mix(.30,.12,f)*(.2+h.x*h.x);a=max(a,smoothstep(R,R*.45,length(o+h-e)));}vec4 n=texture(uNoise,vS.xy*.21+vS.w);a=a*.62+smoothstep(.30,.8,n.r)*.42*(1.-f);a*=smoothstep(1.,.45,r+(.5-n.g)*.5)*(1.-f*f)*smoothstep(0.,.05,f);if(a<.01)discard;${lit}gl_FragColor=vec4(haze(vec3(.80,.86,.88)*lit*1.05,vP),min(a*.85,.9));}`,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));
  for(const o of[lines.m,spray.m]){o.frustumCulled=false;o.visible=false;ctx.scene.add(o)}lines.m.name='Kite_lines';spray.m.name='Kite_spray';spray.m.renderOrder=2;
  state=2}
 const drop=(p,v,size,late=0)=>{const s=spray,i=s.i=(s.i+1)%SPRAY;s.A.array.set([p[0]-s.base.X,p[1],p[2]-s.base.Z,ctx.time+late],i*4);s.B.array.set([...v,Math.floor(size*50)+rnd()*.98],i*4);s.end=ctx.time+2;s.dirty=true};
 const burst=(p,n,k,v)=>{for(let i=0;i<n;i++){const a=rnd()*TAU,q=.6+rnd()*2.6*k;drop([p[0]+cos(a)*.35,.05,p[2]+sin(a)*.35],[cos(a)*q+v[0]*.45,(1.3+rnd()*3.1)*k,sin(a)*q+v[2]*.45],.14+rnd()*.36*k,rnd()*.10)}};

 // ---------- how they ride
 const start=s=>{spot=s;riders=WHO.slice(0,RIDERS).map((w,i)=>{let X=s.X,Z=s.Z;for(let t=0;t<60;t++){const a=(rnd()*1.6-.8)*s.L,c=(rnd()*1.6-.8)*s.W;X=s.X+sin(s.h)*a+cos(s.h)*c;Z=s.Z-cos(s.h)*a+sin(s.h)*c;if(fit(X,Z)&&riders.every?.(r=>hypot(r.X-X,r.Z-Z)>60)!==false&&old.every(o=>hypot(o[0]-X,o[1]-Z)>70)){old.push([X,Z]);break}}
   const side=rnd()<.5?-1:1;return rider(i,w,X,Z,side)});old.length=0};
 const rider=(i,w,X,Z,side)=>({i,m:i,w,X,Z,y:0,vy:0,side,u:side*w.v*.8,off:0,offT:0,leg:80+rnd()*120,mode:'ride',t:0,T:0,air:0,hop:4+rnd()*9,lean:.45,hp:.72,edge:.3,face:side*.3,look:side*1.1,D:null,Dv:V3(),kf:null,steer:0,vx:0,vz:0,free:0,freeT:0,fw:6+rnd()*8,ph:rnd()*9,beat:w.beat*(.85+rnd()*.3),n:0,squat:0,sq:0,roll:0,pitch:0,em:0,tw:0,storm:false,crouch:0,by:0,slow:1,rx:0,ry:0,grab:0});
 const axis=(r,off=r.off)=>wdir+PI/2+off;     // which way the board's right end points
 // how far it is before the water ends
 const run=(X,Z,h,l=240)=>{for(let d=8;d<=l;d+=8)if(!fit(X+sin(h)*d,Z-cos(h)*d))return d-8;return l};
 // a new leg: right or left across the wind, a bit up or down it, where there is room
 const plan=r=>{let b=-1e9,bo=0;for(const e of[-.62,-.38,-.14,.08,.26,.40]){const up=e+(rnd()-.5)*.14,off=r.side>0?up:-up,h=axis(r,off)+(r.side<0?PI:0),l=run(r.X,r.Z,h),X=r.X+sin(h)*l*.6,Z=r.Z-cos(h)*l*.6,w=dirOf(wdir),m=((X-spot.X)*w[0]+(Z-spot.Z)*w[2]);let s=min(l,190)-abs(m)*.42+rnd()*70+up*18;for(const q of riders)if(q!==r){const d=hypot(q.X-X,q.Z-Z);if(d<70)s-=(70-d)*1.3}if(s>b){b=s;bo=off;r.leg=max(18,min(l-14,70+rnd()*170))}}r.offT=bo;r.offN=0};
 const step=(r,dt)=>{const w=r.w,storm=ctx.m.sky.state?.flash>0,rain=storm||ctx.wx.rain>.4;r.t+=dt;r.ph+=dt;
  const gust=clamp(wspd/7.5,.62,1.45),sit=storm&&r.i>0;
  const vel=axis(r)+(r.u<0?PI:0),vh=abs(r.u);
  // others: the later one gives way
  let slow=1,duck=0,clash=false;if(!r.me)for(const q of riders)if(q!==r){const dx=q.X-r.X,dz=q.Z-r.Z,d=hypot(dx,dz)+.01;if(d<15){const p=(15-d)*(q.me?.6:.16)*dt;r.X-=dx/d*p;r.Z-=dz/d*p}   // drift apart when close
   if(d>75||q.i>r.i&&q.mode!=='sit')continue;const rx=sin(vel)*vh-(q.vx||0),rz=-cos(vel)*vh-(q.vz||0),rv=rx*rx+rz*rz,t=clamp((dx*rx+dz*rz)/(rv+.1),0,6),c=hypot(dx-rx*t,dz-rz*t);if(t>.05&&c<17){const w_=dirOf(wdir);duck=(dx*w_[0]+dz*w_[2])>0?1:-1;slow=min(slow,clamp((d-14)/26,.2,1));if(t<4.2&&c<12)clash=true}}r.slow+=(slow-r.slow)*min(1,dt*3);
  let grab=0,ut=r.side*w.v*gust*(rain?.72:1)*(1-.22*clamp(r.side>0?r.off:-r.off,-1,1))*r.slow*(1+.10*sin(r.ph*.37+r.i)),acc=.9;
  let Kth=r.side*.98,Kph=.60+(rain?.25:0),lean=.30+.34*clamp(vh/9)*gust,hp=.735,edge=.24+.22*clamp(vh/8),face=r.side*.30,look=r.side*1.12,steer=0,free=0;
  // the kite is worked up and down for power: more when the wind is light, and by some more than others
  const s1=sin(r.ph*TAU/r.beat+sin(r.ph*.31)*.8),wk=(rain?.10:.24)*(1.35-gust*.45);Kph+=s1*wk;Kth+=r.side*cos(r.ph*TAU/r.beat)*wk*.45;lean+=.07*s1;
  if(r.me)({ut,acc,Kth,Kph,lean,hp,edge,face,look,steer,free,grab}=pilot(r,dt,gust,vh,vel,{ut,acc,Kth,Kph,lean,hp,edge,face,look,steer,free,grab},s1));
  else if(r.mode==='ride'){
   // long carves on the way
   r.offN=.13*sin(r.ph*.55+r.i*2)*sst(0,3,r.t)+duck*.22;r.leg-=vh*dt;
   const ahead=vh*2.3+11,h=vel;if(r.t>(clash?.5:1.6)&&(clash&&fit(r.X-sin(h)*30,r.Z+cos(h)*30)||r.leg<0||!fit(r.X+sin(h)*ahead,r.Z-cos(h)*ahead)||!fit(r.X+sin(h)*ahead*.5,r.Z-cos(h)*ahead*.5))||sit){r.mode='turn';r.t=0;r.T=1.05+rnd()*.35;r.gone=false}
   else if(!rain&&!clash&&(r.hop-=dt)<0&&vh>4.6&&r.t>2.5){r.hop=(9+rnd()*15)/w.air;const hh=(.7+rnd()*1.5)*(.6+.6*w.air),g=4.7,T=2*sqrt(2*hh/g);if(r.leg>vh*(T+3)&&run(r.X,r.Z,h,120)>vh*(T+3.6)){r.mode='load';r.t=0;r.hh=hh}}
   if((r.fw-=dt)<0){r.freeT=rnd()<.35*w.air&&!rain?1:0;r.fw=r.freeT?2.5+rnd()*3:7+rnd()*12}free=r.freeT;
  }else if(r.mode==='turn'){  // the kite goes up over the head, the board loses way, he sinks back on his heels and is pulled off on the other foot
   ut=0;acc=r.t<.35?.9:2.1;Kth=r.side*mix(.25,-.35,sst(.4,1.2,r.t));Kph=1.22;lean=mix(.46,.36,sst(0,r.T,r.t));hp=.60;edge=.38;steer=-r.side*.5;face=r.side*.30*(1-sst(.2,r.T,r.t));look=mix(r.side*1.1,-r.side*.8,sst(.25,r.T*.95,r.t));
   if(abs(r.u)<2.1&&r.t>r.T*.7){if(sit){r.mode='sit';r.t=0}else{r.side*=-1;r.n++;plan(r);r.mode='off';r.t=0}}
  }else if(r.mode==='off'){const k=sst(-.6,1.6,r.t);ut*=k*1.02;acc=mix(2.6,1.2,k);Kth=r.side*mix(.75,1.12,k);Kph=mix(.95,.42,k);lean=mix(.38,.64,k);hp=mix(.52,.70,k);steer=r.side*.6*(1-k);edge=mix(.15,.40,k);if(r.t>2.2){r.mode='ride';r.t=0}
  }else if(r.mode==='load'){Kth=r.side*.30;Kph=1.36;lean=.74;hp=.55;edge=.55;steer=-r.side*.7;ut*=1.04;if(r.t>.62){r.mode='air';r.t=0;r.g=4.7;r.vy=sqrt(2*r.g*r.hh);r.air=.001;r.tw=(rnd()-.5)*.5;burst([r.X,0,r.Z],34,.75,dirOf(vel).map(v=>v*vh))}
  }else if(r.mode==='air'){const T=2*r.vy0/r.g||1.6,f=clamp(r.t/T);ut*=.92;acc=.25;Kth=r.side*mix(.15,.95,sst(.5,1,f));Kph=mix(1.36,.72,sst(.55,1,f));lean=mix(.55,.18,sst(0,.35,f))+.18*sst(.7,1,f);hp=mix(.74,.47,sin(PI*clamp(f*1.05)));edge=mix(.45,-.05,sst(0,.3,f));steer=r.side*.4*(f-.5);free=r.hh>1.5&&f>.2&&f<.72?1:0;look=r.side*mix(1.1,.9,f)
  }else if(r.mode==='sit'){ut=0;acc=2;Kth=.12*sin(r.ph*.4);Kph=1.33;lean=1.02;hp=.60;edge=.75;face=0;look=sin(r.ph*.23)*.9;if(!storm&&r.t>3){r.side=rnd()<.5?-1:1;plan(r);r.mode='off';r.t=0}}
  // speed along the board, and the board's turning
  const a=acc*(abs(ut)>abs(r.u)?1:1);r.u+=clamp((ut-r.u)*a,-6.5,3.4+0*a>0?6.5:6.5)*min(1,dt)*(r.air?1:1);
  const ot=clamp((r.mode==='turn'&&!r.me?r.offT+r.side*-.30*sst(0,1,r.t):r.offT)+(r.offN||0),-.85,.85),od=clamp((ot-r.off)*1.5,-.62,.62);r.od=(r.od||0)+(od-(r.od||0))*min(1,dt*3);if(!r.air)r.off+=r.od*dt;
  const ax=axis(r),rt=dirOf(ax);r.X+=rt[0]*r.u*dt;r.Z+=rt[2]*r.u*dt;r.vx=rt[0]*r.u;r.vz=rt[2]*r.u;
  // carving: the board banks into the turn, the body with it
  const cv=r.od*r.u*.055;edge+=clamp(-cv*sign(1),-.25,.25);lean+=clamp(abs(cv)*.6,0,.14);
  // up and down
  const sea=ctx.m.sea?.height?.(r.X,r.Z)||0,pl=-.035+.035*clamp(vh/6);
  if(r.air){if(r.air<.01){r.vy0=r.vy;r.air=.02}r.vy-=r.g*dt;r.y+=r.vy*dt;if(r.y<sea+pl&&r.vy<0){if(r.me)touch(r,sea);const k=clamp(-r.vy/5,.35,1);r.y=sea+pl;r.air=0;if(r.mode!=='wipe')r.mode='ride';r.t=0;r.sq=-1.9*k;r.u*=.80;burst([r.X,0,r.Z],70,.65+.55*k,[r.vx,0,r.vz]);ctx.m.sea?.splash?.(r.X,r.Z,.35*k)}}
  else{const chop=(sin(r.ph*7.3+r.i)*.5+sin(r.ph*11.9)*.3+sin(r.ph*4.1)*.6)*.016*clamp(vh/6),yt=r.mode==='wipe'?sea-.85+.5*sst(.7,1.6,r.t):r.mode==='sit'?sea-.40:sea+mix(-.36,pl,sst(.3,3.4,vh))+chop;r.y+=(yt-r.y)*min(1,dt*(r.mode==='sit'?2.5:vh<3.4?5:9));r.pt=.06+.10*(1-clamp(vh/6))+chop*1.6}
  // knees take up the landing and the chop
  r.sq+=(-r.squat*70-r.sq*9)*dt;r.squat+=r.sq*dt;
  const e=(k,v,s)=>{r[k]+=(v-r[k])*min(1,dt*s)};e('lean',lean,3.2);e('hp',hp+.018*sin(r.ph*6.1)*clamp(vh/6),5);e('edge',edge,4);e('face',face,2.2);e('look',look,3.2);e('steer',steer+.10*s1,4);e('free',free,3);e('grab',grab,7);e('pitch',r.air?.20*r.side*sin(min(PI,r.t*1.9)):r.side*(r.pt||0),6);e('roll',r.air?r.tw*sin(min(PI,r.t*1.6)):0,4);
  // the kite: moves over a ball round the bar, pulled to where it should be, no faster than kites fly
  const kh=wdir+Kth,T=[sin(kh)*cos(Kph),sin(Kph),-cos(kh)*cos(Kph)];if(!r.D){r.D=T;r.kf=[0,1,0]}
  {const d=sub(T,r.D),want=d.map(v=>v*2.1),l=len(want),m=1.05;if(l>m)for(let i=0;i<3;i++)want[i]*=m/l;for(let i=0;i<3;i++){r.Dv[i]+=(want[i]-r.Dv[i])*min(1,dt*3.2);r.D[i]+=r.Dv[i]*dt}r.D=unit(r.D);if(r.D[1]<.16){r.D[1]=.16;r.D=unit(r.D)}
   const sd=dot(r.D,dirOf(wdir+PI/2)),up=add([0,1,0],r.D,-r.D[1]),out=dirOf(wdir+PI/2),o=add(out,r.D,-dot(out,r.D)),rest=unit(add(unit(add(up,[0,1e-3,0])),unit(o),clamp(sd*1.5,-1,1)*.75)),sp=len(r.Dv),f=unit(lerp3(rest,sp>1e-3?unit(r.Dv):rest,sst(.12,.75,sp)*.85));r.kf=unit(lerp3(r.kf,f,min(1,dt*3.4)));r.kf=unit(add(r.kf,r.D,-dot(r.kf,r.D)))}
  // spray off the edge that is dug in, more when it bites
  if(!r.air&&vh>2.6){r.em+=dt*(16+vh*5.5)*(r.mode==='turn'?1.7:1);const up=dirOf(wdir+PI);while(r.em>1){r.em-=1;const q=rnd()*.8-.15,b=sign(r.u);drop([r.X+rt[0]*q*b*-.6+up[0]*.16,.03+r.y*.5,r.Z+rt[2]*q*b*-.6+up[2]*.16],[r.vx*(.30+rnd()*.25)+up[0]*(.5+rnd()*1.7),.7+rnd()*1.5+edge*1.2,r.vz*(.30+rnd()*.25)+up[2]*(.5+rnd()*1.7)],.10+rnd()*.22)}}
  if(!r.air&&vh>.8)ctx.m.sea?.wake?.({X:r.X-rt[0]*sign(r.u)*.5,Z:r.Z-rt[2]*sign(r.u)*.5,hdg:vel,spd:vh*.9,width:.62,id:'kite'+r.i+'_'+r.n%2+(r.hops||0)%2});if(r.mode==='air'&&!r.was)r.hops=(r.hops||0)+1;r.was=r.mode==='air'};

 // ---------- the body: from the numbers above to nineteen bones
 const bend=(a,b,l1,l2,pole)=>{const d=sub(b,a),l=min(len(d),(l1+l2)*.9985),u=unit(d),p=unit(add(pole,u,-dot(pole,u))),x=(l*l+l1*l1-l2*l2)/(2*l),h=sqrt(max(0,l1*l1-x*x));return add(add(a,u,x),p,h)};
 const about=(v,a,t)=>{const c=cos(t),s=sin(t),d=dot(a,v)*(1-c),x=cross(a,v);return[v[0]*c+x[0]*s+a[0]*d,v[1]*c+x[1]*s+a[1]*d,v[2]*c+x[2]*s+a[2]*d]};
 let BD=null;const bind=()=>{const j=J.joints,o={};for(const s of'LR'){o['a'+s]=unit(sub(j['fa'+s],lerp3(j['ua'+s],j['ha'+s],.5)));o['ua'+s]=fd(sub(j['fa'+s],j['ua'+s]),o['a'+s]);o['fa'+s]=fd(sub(j['ha'+s],j['fa'+s]),o['a'+s]);o['th'+s]=fd(sub(j['sh'+s],j['th'+s]),[0,0,1]);o['sh'+s]=fd(sub(j['fo'+s],j['sh'+s]),[0,0,1]);const d=unit(sub(j['kn'+s],j['ha'+s])),ax=unit(j['ax'+s]);o['ha'+s]=fd(ax,d);o.l=[len(sub(j['fa'+s],j['ua'+s])),len(sub(j['ha'+s],j['fa'+s])),len(sub(j['sh'+s],j['th'+s])),len(sub(j['fo'+s],j['sh'+s]))]}return o};
 const pose=(r,U)=>{const j=J.joints;BD??=bind();const S=r.w.size,set=(k,R,from,to)=>{if(turned){R=R.map(rot);to=add(pivot,rot(sub(to,pivot)))}const p=mul(R,from);for(let i=0;i<3;i++)U[k*3+i].set(R[0][i]*S,R[1][i]*S,R[2][i]*S,(to[i]-p[i])*S)};   // all in metres of the figure, round the board's middle
  const turned=abs(r.rx)+abs(r.ry)>.002;let pivot=null,La=null;const rot=v=>about(about(v,La,r.rx),[0,1,0],r.ry),tor=v=>about(about(v,[0,1,0],-r.ry),La,-r.rx);
  const UP=[0,1,0],Kh=unit([r.D[0],0,r.D[2]]),bx=axis(r),R_=dirOf(bx),L_=R_.map(v=>-v),Fb=dirOf(bx-PI/2);
  // the board: banked on its heel edge, its nose up
  const ce=cos(r.edge),se=sin(r.edge),N0=[UP[0]*ce-Fb[0]*se,ce,UP[2]*ce-Fb[2]*se],gs=(r.side>0?1:-1)*sst(0,1,r.grab),bp=r.pitch-gs*.60,cp=cos(bp),sp=sin(bp);let lx=[L_[0]*cp,-sp,L_[2]*cp];lx=unit(add(lx,N0,0));const by=unit(add(N0,lx,-dot(N0,lx))),bz=cross(lx,by),BR=[lx,by,bz];
  const lean=r.lean+r.roll*.3,back=unit(add(Kh,dirOf(wdir),.6)),A=unit([-back[0]*sin(lean)+R_[0]*sign(r.u)*.05,cos(lean),-back[2]*sin(lean)+R_[2]*sign(r.u)*.05]),hp=clamp(r.hp+r.squat*.55,.40,.80);
  const f0=wdir+r.face+r.roll,trail=-sign(r.u||1)*.055;
  const pel=add(add(mul(BR,[0,.11,-.02]),A,hp),R_,trail),sitb=.16*(1-sst(.5,.78,hp));for(let i=0;i<3;i++)pel[i]-=dirOf(f0)[i]*sitb;
  const up1=unit(add(add(A,UP,.22),L_,gs*.40)),up2=unit(add(add(add(A,UP,.42),dirOf(f0),.10+sitb*1.2),L_,gs*1.35)),up3=unit(add(add(add(A,UP,.8),dirOf(f0),.12),L_,gs*.8));
  const P=fy(up1,dirOf(f0)),Sp=fy(unit(lerp3(up1,up2,.6)),dirOf(f0+r.look*.10)),C=fy(up2,dirOf(f0+r.look*.24)),Ne=fy(up3,dirOf(f0+r.look*.5)),He=fy(unit(add(up3,UP,.6)),dirOf(clamp(r.look*.98-r.face*0,-1.35,1.35)*1+f0,r.air?-.25:-.04));
  const go=(R,a,b,o)=>add(o,mul(R,sub(j[b],j[a])));La=dirOf(f0-PI/2);pivot=go(P,'pelvis','hook',pel);set(0,P,j.pelvis,pel);const sp0=go(P,'pelvis','spine',pel);set(1,Sp,j.spine,sp0);const c0=go(Sp,'spine','chest',sp0);set(2,C,j.chest,c0);const n0=go(C,'chest','neck',c0);set(3,Ne,j.neck,n0);const h0=go(Ne,'neck','head',n0);set(4,He,j.head,h0);
  // the bar, on the line from the hook to the kite
  const hook=pivot,D=turned?unit(tor(r.D)):r.D,low=turned?1-sst(-.5,.55,dot(D,A)):0,xb=unit(add(C[0],D,-dot(C[0],D))),yb=cross(D,xb),cs=cos(r.steer*.55),ss=sin(r.steer*.55),x2=[0,1,2].map(i=>xb[i]*cs-D[i]*ss*1),y2=unit(add(D,x2,-dot(D,x2))),bar=add(add(hook,D,mix(.46-.11*sst(.80,.97,D[1])+.05*sin(r.ph*2.2)-.05*r.squat,.21,low)),dirOf(f0),.24*low),BB=[x2,y2,cross(x2,y2)];set(17,BB,[0,0,0],bar);set(18,BR,[0,0,0],[0,0,0]);
  const hd=unit(add(D,UP,-.55)),tf=dirOf(f0),rear=r.side>0?'L':'R';   // the hand behind
  for(const s of'LR'){const g=s==='L'?1:-1,q=5+(s==='L'?0:3),fr=s===rear?r.free:0,sh=go(C,'chest','ua'+s,c0);
   const ax=x2.map(v=>v*g),HR=rel(fd(ax,hd),BD['ha'+s]);let wr=add(add(bar,x2,g*(fr>0?.17:.165)),mul(HR,sub(j['ha'+s],j['grip'+s])));let H2=HR;
   if(fr>.01){const o=add(add(add(sh,C[0],g*.36),UP,-.20+.05*sin(r.ph*2.7)),dirOf(wdir+PI),.16),k=sst(0,1,fr);wr=lerp3(wr,o,k);const d2=unit(add(sub(wr,sh),UP,.25)),a2=unit(add(tf.map(v=>-v),UP,-.35));const t=fd(unit(lerp3(ax,a2,k)),unit(lerp3(hd,d2,k)));H2=rel(t,BD['ha'+s])}
   if(s===rear&&r.grab>.01){const k=sst(0,1,r.grab),o=mul(BR,[g*.46,.04,-.12]);wr=lerp3(wr,o,k)}   // down to the back edge, by the foot
   const pole=add(add(UP.map(v=>v*-.9),C[0],g*.62),tf,-.25),el=bend(sh,wr,BD.l[0],BD.l[1],pole),lw=add(el,unit(sub(wr,el)),BD.l[1]);
   const pk=unit(sub(el,lerp3(sh,lw,.5)));set(q,rel(fd(sub(el,sh),pk),BD['ua'+s]),j['ua'+s],sh);set(q+1,rel(fd(sub(lw,el),pk),BD['fa'+s]),j['fa'+s],el);set(q+2,H2,j['ha'+s],lw);
   // legs: heels down, knees over the toes
   const b=11+(s==='L'?0:3),hip=go(P,'pelvis','th'+s,pel),ya=g*.21,cy=cos(ya),sy=sin(ya),FR=[[0,1,2].map(i=>BR[0][i]*cy-BR[2][i]*sy),BR[1],[0,1,2].map(i=>BR[0][i]*sy+BR[2][i]*cy)],an=add(mul(BR,[g*.25,.036,0]),mul(FR,[0,j['fo'+s][1],-.055])),kp=add(add(BR[2],BR[0],g*.42),UP,.45),kn=bend(hip,an,BD.l[2],BD.l[3],kp),pk2=unit(sub(kn,lerp3(hip,an,.5)));
   set(b,rel(fd(sub(kn,hip),kp),BD['th'+s]),j['th'+s],hip);set(b+1,rel(fd(sub(an,kn),kp),BD['sh'+s]),j['sh'+s],kn);set(b+2,FR,j['fo'+s],an)}
  if(!turned)return{bar:bar.map(v=>v*S),BB};return{bar:add(pivot,rot(sub(bar,pivot))).map(v=>v*S),BB:BB.map(rot)}};
 const seg=(a,b,c)=>{const L=lines,i=L.n++;L.A.array.set([a[0],a[1],a[2],c],i*4);L.B.array.set([b[0],b[1],b[2],0],i*4)};
 const draw=(r,K)=>{const x=r.X-o3.X,z=r.Z-o3.Z,{bar,BB}=pose(r,K.uB),m=K.m.matrix;m.makeTranslation(x,r.y,z);K.m.matrixWorldNeedsUpdate=true;K.m.visible=hypot(r.X-V.X,r.Z-V.Z,V.Y)<2200;
  // the kite sits square to its lines, with its front edge a little towards the rider
  const o=[x+bar[0],r.y+bar[1],z+bar[2]],top=add(o,BB[1],.58),kp=add(o,r.D,LINE),f=unit(add(r.kf,r.D,-.10)),y=unit(add(r.D,f,-dot(r.D,f))),X=cross(y,f);K.k.matrix.set(X[0],y[0],f[0],kp[0],X[1],y[1],f[1],kp[1],X[2],y[2],f[2],kp[2],0,0,0,1);K.k.matrixWorldNeedsUpdate=true;K.k.visible=true;K.uFl.value=.6+.7*clamp(wspd/10)+(r.mode==='turn'?.5:0);
  if(K.m.visible&&hypot(r.X-V.X,r.Z-V.Z,V.Y)<700){const at=q=>add(add(add(kp,X,q[0]),y,q[1]),f,q[2]),w=dirOf(wdir),long=(a,b,c,sag)=>{let p=a;for(let i=1;i<=5;i++){const t=i/5,s=sag*4*t*(1-t),q=lerp3(a,b,t);q[0]+=w[0]*s;q[1]-=s*.45;q[2]+=w[2]*s;seg(p,q,c);p=q}};
   KT.front.forEach((q,i)=>{const k=at(q.k);long(top,k,0,.10);for(const e of q.to)seg(k,at(e),0)});
   // the lines at the bar's ends cross to the tips on the same side; the slack one hangs more
   const lx=dot(X,BB[0])>0?1:-1;[-1,1].forEach((s,i)=>{const e=add(add(o,BB[0],s*.285),BB[1],.03);long(e,at(KT.back[(s*lx+1)/2]),s>0?1:2,.22+.12*abs(r.steer)+.05*sin(r.ph*1.7+i))})}};
 const hide=()=>{if(!shown)return;shown=false;for(const K of mesh||[])K.m.visible=K.k.visible=false;if(lines)lines.m.visible=spray.m.visible=false};
 // ---------- the player's own rider. in: x to the right and left across the wind (one looks downwind), y + towards the wind, pow 0..1 the kite's power, jump held or not
 let me=null;const say=(r,k,o={})=>r.ev.push({k,...o});
 const wet=(X,Z)=>{ctx.chart.at(X,Z,ch);return ch.lvl>1||ch.sd<-8&&ch.depth>.28},pfit=(X,Z)=>wet(X,Z)&&hypot(X-spot.X,Z-spot.Z)<2100;
 const time=r=>{const h=max(0,r.y);return(r.vy+sqrt(max(0,r.vy*r.vy+2*G*h)))/G};   // seconds left in the air
 const pilot=(r,dt,gust,vh,vel,o,s1)=>{const I=r.in,easy=r.easy,want=abs(I.x)>.22?sign(I.x):0,pow=.6+.55*clamp(I.pow),high=mix(.06,.44,sst(1.5,6.2,vh)),up=I.y>0?min(1,I.y)*high:max(-1,I.y)*.75;r.speed=vh;
  if(I.y>.6&&!want&&r.mode!=='air'){if((r.push=(r.push||0)+dt)>.7){r.push=-9;say(r,'wind')}}else if(r.push>0||want)r.push=min(0,r.push||0);if((r.hold-=dt)<0)r.force=0;const side=r.force||want;
  // which way along the axis leads up or down the wind depends on the side one rides to
  const offFor=(s,u)=>s>0?u:-u;if(r.mode!=='air')r.offT=offFor(r.side,r.force?r.up:up);r.offN=0;
  const head=(s,u)=>axis(r,offFor(s,u))+(s<0?PI:0),far=vh*2.1+9;
  if(r.mode==='ride'||r.mode==='load'){
   o.ut=want||r.force?r.side*9.4*gust*pow*(.5+.5*max(abs(I.x),r.force?.8:0))*(1-.72*max(0,r.force?r.up:up)+.12*max(0,-(r.force?r.up:up))):r.side*vh*.3;o.acc=want||r.force?1.0:.55;o.lean+=.10*(pow-.8);o.Kph-=.09;
   const h=vel;let out=!pfit(r.X+sin(h)*far,r.Z-cos(h)*far)||!pfit(r.X+sin(h)*far*.5,r.Z-cos(h)*far*.5);
   if(easy&&out&&vh>1){let u=null;for(const c of[.25,.44,-.45,-.75]){const q=head(r.side,c);if(pfit(r.X+sin(q)*far,r.Z-cos(q)*far)&&pfit(r.X+sin(q)*far*2,r.Z-cos(q)*far*2)){u=c;break}}
    if(u!==null&&r.t>.4){r.offT=offFor(r.side,u)}else{r.force=-r.side;r.up=0;for(const c of[0,.25,-.3,.44,-.6]){const q=head(-r.side,c);if(pfit(r.X+sin(q)*30,r.Z-cos(q)*30)){r.up=c;break}}r.hold=4.5;say(r,'edge')}}
   if(!easy&&!pfit(r.X+sin(h)*2.5,r.Z-cos(h)*2.5)&&vh>1){r.u*=.15;r.mode='wipe';r.t=0;r.back=-r.side;say(r,'beach');burst([r.X,0,r.Z],30,.6,[0,0,0])}
   if(r.mode==='wipe')return o;
   if(side&&side!==r.side){r.mode=vh>2?'turn':'off';if(r.mode==='off')r.side=side;r.t=0;r.ch=0;r.T=1.0;return o}
   if(!side&&vh<.8){if((r.idle+=dt)>.9){r.mode='sit';r.t=0;r.idle=0}}else r.idle=0;
   // JUMP: held it loads the edge and sends the kite up, let go it lifts him off
   if(I.jump&&vh>2.4){if(r.mode!=='load'){r.mode='load';r.t=0;r.ch=0}r.ch=min(1,r.ch+dt/1.05)}else if(I.jump&&!r.told){r.told=true;say(r,'slow')}if(!I.jump)r.told=false;
   if(r.mode==='load'){const c=r.ch;o.Kth=r.side*mix(.8,.15,c);o.Kph=mix(.75,1.40,c);o.lean=mix(o.lean,.78,c);o.hp=mix(.70,.50,c);o.edge=mix(o.edge,.58,c);o.steer=-r.side*.7;
    if(!I.jump||c>=1&&(r.full=(r.full||0)+dt)>.9){r.full=0;const hh=(.7+5.6*c**1.25)*clamp(vh/8.5,.35,1.12)*clamp(pow,.7,1.15);r.mode='air';r.t=0;r.g=G;r.vy=sqrt(2*G*hh);r.air=.001;r.tw=0;r.rx=r.ry=0;r.gx=r.gy=r.wx=r.wy=0;r.done=[];r.grabT=r.oneT=0;r.top=0;r.long=0;say(r,'off',{h:hh});burst([r.X,0,r.Z],24+(hh*8|0),.6+.10*hh,dirOf(vel).map(v=>v*vh))}}
  }else if(r.mode==='turn'){o.ut=0;o.acc=r.t<.3?1.1:2.6;o.Kth=r.side*mix(.25,-.45,sst(.3,1.0,r.t));o.Kph=1.20;o.lean=mix(.46,.36,sst(0,r.T,r.t));o.hp=.60;o.edge=.40;o.steer=-r.side*.5;o.face=r.side*.30*(1-sst(.2,r.T,r.t));o.look=mix(r.side*1.1,-r.side*.8,sst(.2,r.T*.9,r.t));
   if(side===r.side&&r.t<.5){r.mode='ride';r.t=1}else if(abs(r.u)<2.3&&r.t>.6){r.side*=-1;r.n++;r.mode='off';r.t=0}
  }else if(r.mode==='off'){const q=sst(-.6,1.4,r.t);o.ut=r.side*9.4*gust*pow*q;o.acc=mix(2.6,1.2,q);o.Kth=r.side*mix(.75,1.12,q);o.Kph=mix(.95,.42,q);o.lean=mix(.38,.64,q);o.hp=mix(.52,.70,q);o.steer=r.side*.6*(1-q);o.edge=mix(.15,.40,q);if(r.t>1.7||side&&side!==r.side&&r.t>.6){r.mode='ride';r.t=0}
  }else if(r.mode==='air'){const left=time(r),all=r.t+left,f=clamp(r.t/all);r.top=max(r.top,r.y);r.long=r.t;o.ut=r.side*max(vh,3);o.acc=.2;o.Kth=r.side*mix(.12,.85,sst(.6,1,f));o.Kph=mix(1.42,.85,sst(.62,1,f));o.lean=mix(.5,.16,sst(0,.3,f))+.16*sst(.75,1,f);o.edge=mix(.4,-.05,sst(0,.3,f));o.steer=0;o.look=r.side*.9;
   const busy=abs(r.gx-r.rx)+abs(r.gy-r.ry)>.3;o.hp=mix(.74,busy?.44:.52,sin(PI*clamp(f*1.05)));if(!busy&&left<.45)o.hp=.70;
   // round and round: as fast as it takes to be upright again in time
   const go=(g,c,w)=>{const n=g-c,v=sign(n)*clamp(abs(n)/max(.10,left-.24),min(4.4,abs(n)*7),9);w+=(v-w)*min(1,dt*9);const s=w*dt;return abs(s)>=abs(n)?[g,0]:[c+s,w]};[r.rx,r.wx]=go(r.gx,r.rx,r.wx);[r.ry,r.wy]=go(r.gy,r.ry,r.wy);
   r.grabT-=dt;r.oneT-=dt;if(left<.4)r.grabT=r.oneT=0;o.grab=r.grabT>0?1:0;if(o.grab)o.hp=.42;o.free=r.oneT>0?1:0;
  }else if(r.mode==='wipe'){o.ut=0;o.acc=2.2;o.Kth=.2*r.side;o.Kph=1.25;o.lean=1.15;o.hp=.5;o.edge=.9;o.free=1;o.look=0;r.rx+=(0-r.rx)*min(1,dt*2.4);r.ry+=(0-r.ry)*min(1,dt*2.4);if(r.t>1.7){r.mode='sit';r.t=0;r.rx=r.ry=0}
  }else if(r.mode==='sit'){o.ut=0;o.acc=2;o.Kth=.12*sin(r.ph*.4);o.Kph=1.33;o.lean=1.02;o.hp=.60;o.edge=.75;o.face=0;o.look=sin(r.ph*.23)*.7;
   if(side&&r.t>.35){const q=head(side,0);r.side=side;if(!pfit(r.X+sin(q)*12,r.Z-cos(q)*12)){r.side=-side;r.force=-side;r.up=0;r.hold=2.5}r.mode='off';r.t=0}}
  return o};
 // back on the water: upright it counts, on his head it does not
 const touch=(r,sea)=>{const wrap=a=>atan2(sin(a),cos(a)),e=max(abs(wrap(r.rx)),abs(wrap(r.ry))),secs=r.long;
  if(e>.95){r.mode='wipe';r.rx=wrap(r.rx);r.ry=wrap(r.ry);burst([r.X,0,r.Z],80,1.25,[r.vx,0,r.vz]);say(r,'wipe',{sink:-r.vy});r.u*=.35;return}
  r.rx=r.ry=0;const n=r.done.length,count={};for(const t of r.done)count[t]=(count[t]||0)+1;let p=r.top*22+secs*18;for(const t in count)for(let i=0;i<count[t];i++)p+=TRICKS[t].pts*(1+.35*i);p*=1+.25*max(0,Object.keys(count).length-1);
  if(r.top>2.2)burst([r.X,0,r.Z],30,.9+.05*r.top,[r.vx,0,r.vz]);say(r,'land',{tricks:Object.entries(count).map(([t,c])=>(c>1?c+'× ':'')+TRICKS[t].name),height:r.top,secs,pts:Math.round(p/5)*5,sink:-r.vy})};
 const trick=t=>{const r=me,T=TRICKS[t];if(!r||r.mode!=='air'||!T)return false;const left=time(r);
  if(T.rx||T.ry){const need=T.rx?abs(r.gx-r.rx)+TAU:abs(r.gy-r.ry)+TAU;if(T.rx&&sign(r.gx-r.rx)*T.rx<0&&abs(r.gx-r.rx)>.2)return false;if(r.easy&&need/max(.05,left-.24)>6.8){say(r,'late');return false}if(T.rx)r.gx+=T.rx*TAU;else r.gy+=r.side*TAU}
  else{if(left<.75||(t==='grab'?r.grabT:r.oneT)>0){if(left<.75)say(r,'late');return false}if(t==='grab')r.grabT=min(1.1,left-.4);else r.oneT=min(1.1,left-.4)}
  r.done.push(t);say(r,'trick',{t,name:T.name});return true};
 const others=()=>globalThis.LZ_KITES!==false&&!(ctx.wx.hour<6||ctx.wx.hour>18.55);
 /** Puts the player on a kite in the water next to X,Z. Resolves with his rider; the island must have been drawn. */
 const ride=async(X,Z,{easy=true}={})=>{if(me)return me;const s=SPOTS.slice().sort((a,b)=>hypot(a.X-X,a.Z-Z)-hypot(b.X-X,b.Z-Z))[0];if(!state)await load();for(let i=0;state!==2&&i<200;i++)await new Promise(f=>setTimeout(f,50));if(state!==2)throw Error('The kite could not be loaded');await ctx.chart.need(X,Z,900);
  if(spot!==s){spot=s;const w=ctx.m.sky.wind(s.X,8,s.Z,wv);wdir=atan2(w.x,-w.z);riders=[];if(others()){start(s);for(const r of riders)plan(r);for(let i=0;i<60;i++)for(const r of riders)step(r,.05)}}
  // the nearest water one can start in, and the side with more room
  let b=null,bd=1e9;for(let d=0;d<=420&&!b;d+=10)for(let a=0;a<TAU;a+=PI/10){const x=X+sin(a)*d,z=Z-cos(a)*d;if(!wet(x,z)||!inBox(s,x,z,1.3))continue;const q=hypot(x-s.X,z-s.Z)*.05+d;if(q<bd){bd=q;b=[x,z]}}b??=[s.X,s.Z];
  const r=rider(-1,WHO[ME],b[0],b[1],1);Object.assign(r,{m:ME,me:true,easy,u:0,mode:'sit',in:{x:0,y:0,pow:.6,jump:false},ev:[],idle:0,hold:0,force:0,up:0,ch:0,done:[],top:0,long:0,speed:0,y:-.4});riders.push(r);me=r;return r};
 const leave=()=>{const r=me;if(!r)return null;me=null;riders=riders.filter(q=>q!==r);return{X:r.X,Z:r.Z,y:r.y}};
 const api=dt=>{const night=ctx.wx.hour<6||ctx.wx.hour>18.55;if(!me&&(globalThis.LZ_KITES===false||V.Y>2600||night&&!shown)){hide();return}
  if((wait-=dt)<0&&me){wait=.5;if(!others()&&riders.length>1)riders=[me]}else if(wait<0){wait=.5;const s=near();if(!s||night){if(spot){spot=null;riders=[];hide()}}else if(!state){load().catch(e=>{state=3;console.warn('Kitesurfers',e)})}else if(state===2&&s!==spot){spot=s;const w=ctx.m.sky.wind(s.X,8,s.Z,wv);wdir=atan2(w.x,-w.z);const d=wdir;start(s);wdir=d;for(const r of riders)plan(r);for(let i=0;i<60;i++)for(const r of riders)step(r,.05)}}
  if(!spot||state!==2)return;dt=clamp(dt,0,.05);shown=true;
  // the wind at the lagoon. never quite still: there is always a breeze to ride on out there
  if((clock-=dt)<0){clock=.2;const w=ctx.m.sky.wind(spot.X,8,spot.Z,wv),s=hypot(w.x,w.z),h=atan2(w.x,-w.z);wspd+=(clamp(s,5.6,13)-wspd)*.2;if(s>.5){const d=atan2(sin(h-wdir),cos(h-wdir));wdir+=clamp(d*.08,-.01,.01)}}
  for(const r of riders)step(r,dt);lines.n=0;riders.forEach(r=>draw(r,mesh[r.m]));mesh.forEach((K,i)=>{if(!riders.some(r=>r.m===i))K.m.visible=K.k.visible=false});
  lines.uPx.value=2*Math.tan(ctx.cam.fov*PI/360)/ctx.U.uRes.value.y;lines.m.geometry.instanceCount=lines.n;lines.m.visible=lines.n>0;for(const a of[lines.A,lines.B]){a.clearUpdateRanges();a.addUpdateRange(0,max(4,lines.n*4));a.needsUpdate=true}
  const s=spray;s.uNow.value=ctx.time;s.m.position.set(0,0,0);if(s.dirty){s.A.needsUpdate=s.B.needsUpdate=true;s.dirty=false}s.m.visible=ctx.time<s.end};
 ctx.on('org',()=>{if(!spray)return;const dx=o3.X-spray.base.X,dz=o3.Z-spray.base.Z,a=spray.A.array;for(let i=0;i<SPRAY;i++){a[i*4]-=dx;a[i*4+2]-=dz}spray.base.X=o3.X;spray.base.Z=o3.Z;spray.dirty=true});
 Object.defineProperties(api,{riders:{get:()=>riders},spot:{get:()=>spot},wind:{get:()=>[wdir,wspd]},fit:{get:()=>fit},state:{get:()=>state}});api.ride=ride;api.leave=leave;api.trick=trick;Object.defineProperties(api,{me:{get:()=>me}});return api}
