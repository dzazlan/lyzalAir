// The player's aircraft: a twin turboprop on floats. Shapes come from assets/plane/plane.bin (tools/plane/build.py), pictures from tools/plane/paint.py.
// One draw call per material: every moving part is a "bone", a 3x4 matrix in a uniform, and each vertex knows its bone.
import * as THREE from './lib/three.module.js';
import {spray} from './plane-spray.js';import {cockpitMat,cockpitUpdate} from './plane-cockpit.js';
const M4=THREE.Matrix4,V3=THREE.Vector3,V4=THREE.Vector4,clamp=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;
const NB=24;   // bones outside

// ---------- shared GLSL
export const BONES=n=>`attribute vec4 aux;attribute vec2 kind;varying vec4 vAux;varying float vKind;uniform vec4 uB[${n*3}];`;   // aux: bone, roughness, metal, ao
export const BONE=`{int b=int(aux.x+.5)*3;vec4 q=vec4(p,1.);p=vec3(dot(uB[b],q),dot(uB[b+1],q),dot(uB[b+2],q));n=vec3(dot(uB[b].xyz,n),dot(uB[b+1].xyz,n),dot(uB[b+2].xyz,n));vAux=vec4(aux.x,aux.yzw/255.);vKind=kind.x;}`;
// lamps on the aircraft shine on the aircraft itself. uLamp: position lights, strobe, beacon, landing lights
const LAMPS=`uniform vec4 uLamp;
vec3 lampOn(vec3 o,vec3 n,vec3 at,vec3 c){vec3 d=at-o;float l=dot(d,d);return c*max(dot(n,d)/sqrt(l)*.8+.2,0.)/(l+.03);}
vec3 lamps(vec3 o,vec3 n){if(uLamp.x+uLamp.y+uLamp.z<.001)return vec3(0.);vec3 c=vec3(0.);
 c+=uLamp.x*(lampOn(o,n,vec3(-9.98,1.35,-.1),vec3(.030,.0024,.0012))+lampOn(o,n,vec3(9.98,1.35,-.1),vec3(.0012,.026,.006))+lampOn(o,n,vec3(0.,.32,9.95),vec3(.016)));
 c+=uLamp.y*(lampOn(o,n,vec3(-9.98,1.36,.18),vec3(.42,.46,.52))+lampOn(o,n,vec3(9.98,1.36,.18),vec3(.42,.46,.52)));
 c+=uLamp.z*(lampOn(o,n,vec3(0.,3.70,8.62),vec3(.15,.007,.003))+lampOn(o,n,vec3(0.,-1.14,1.2),vec3(.15,.007,.003)));return c;}
`;
// paint: the livery picture holds distances to the edges of the coloured areas (m), so the edges are sharp from any distance
const LIV=`uniform sampler2D uLiv;
const vec3 WHITE=vec3(.80,.805,.79),LAGOON=vec3(.0040,.079,.128),CORAL=vec3(.80,.145,.045);
float edge(float d,float a){return sat(d/a+.5);}
vec3 kandu(vec2 uv,float z){vec4 L=texture(uLiv,uv);float d=(L.r-.5)*.5,a=max(fwidth(d)*.85,2e-4);if(a>.05)a=.05;float w=mix(.020,.085,smoothstep(-5.,5.5,z)),g=mix(.010,.034,smoothstep(-5.,5.5,z));
 float blue=edge(d,a);vec3 c=mix(WHITE,LAGOON,blue);c=mix(c,CORAL,edge(w*.5-abs(d+g+w*.5),a));
 float t=(L.g-.5)*.12;c=mix(c,mix(LAGOON,WHITE,blue),edge(t,max(fwidth(t)*.85,2e-4)));t=(L.b-.5)*.2;return mix(c,WHITE*1.04,edge(t,max(fwidth(t)*.85,2e-4)));}
`;
const GLOSS=`s.coat=uCoat*sat((.56-s.rough)*5.)*(1.-s.metal);`;

export async function make(ctx){
  const group=new THREE.Group(),U=ctx.U,ac=ctx.ac,tierHi=()=>ctx.q.tier>=2;group.name='aircraft';group.visible=false;ctx.scene.add(group);
  const api={group,eye:{x:-.40,y:.385,z:-2.74},seat:{x:-.50,y:.27,z:1.55},floatCam:{x:-4.3,y:-1.75,z:4.2},wingCam:{x:-9.2,y:2.05,z:2.9},ready:null,parts:{}};
  // ---------- bones: rows of 3x4 matrices
  const uB={value:Array.from({length:NB*3},(_,i)=>new V4(i%3===0?1:0,i%3===1?1:0,i%3===2?1:0,0))},bones={},piv={};
  const row=(arr,i,m)=>{const e=m.elements;arr[i*3].set(e[0],e[4],e[8],e[12]);arr[i*3+1].set(e[1],e[5],e[9],e[13]);arr[i*3+2].set(e[2],e[6],e[10],e[14])};
  const T1=new M4(),T2=new M4(),I4=new M4(),ax=new V3();
  // turn by a about the part's own axis (or another), out = parent * T(p) R T(-p)
  const turn=(out,p,axis,a,parent)=>{ax.set(axis[0],axis[1],axis[2]);out.makeRotationAxis(ax,a);const e=out.elements,x=p[0],y=p[1],z=p[2];e[12]=x-(e[0]*x+e[4]*y+e[8]*z);e[13]=y-(e[1]*x+e[5]*y+e[9]*z);e[14]=z-(e[2]*x+e[6]*y+e[10]*z);if(parent)out.premultiply(parent);return out};
  const Z=new M4().makeScale(0,0,0),MM={};
  // ---------- materials
  const uLamp={value:new V4()},uLiv={value:null},tex={},small=()=>ctx.q.tier<2?'1':'';
  const load=(n,o)=>ctx.tex('assets/plane/'+n+'.webp',{repeat:false,aniso:8,...o});
  const s1=small();for(const k of['a','b']){tex[k+'C']=load(k+'_col'+s1);tex[k+'N']=load(k+'_nor'+s1,{srgb:false});tex[k+'O']=load(k+'_orm',{srgb:false})}
  uLiv.value=load('livery'+s1,{srgb:false});tex.liv2=load('livery2',{srgb:false});
  const own={uB,uLamp};
  const skin=(k,srf,u={},o={})=>ctx.std({map:tex[k+'C'],normalMap:tex[k+'N'],orm:tex[k+'O'],rough:1,metal:0,coat:.85,still:1,uniforms:{...own,...u},vhead:BONES(NB),vobj:BONE,srf,...o});
  const mats={
    skA:skin('a',`s.alb=kandu(uv,vO.z)*tx.rgb;${GLOSS}s.emi=s.alb*lamps(vO,normalize(vO-vec3(0.,.0,clamp(vO.z,-5.,8.))));`,{uLiv},{fhead:LAMPS+LIV}),
    skB:skin('b',`s.alb=tx.rgb*vec3(.86,.865,.85);${GLOSS}s.emi=s.alb*lamps(vO,vec3(0.,sign(vN.y),0.));`,{},{fhead:LAMPS}),
    det:ctx.std({vcol:1,still:1,rough:1,uniforms:{...own},vhead:BONES(NB),vobj:BONE,fhead:'varying vec4 vAux;varying float vKind;'+LAMPS,
      srf:`s.rough=vAux.y;s.metal=vAux.z;s.ao=vAux.w;int k=int(vKind+.5);if(k==1)s.coat=.8;
 s.emi=s.alb*lamps(vO,normalize(vO+vec3(0.,1.,0.)))*step(.5,1.-s.metal);
 if(k>=10){s.ao=1.;if(k==10)s.emi=vec3(60.,56.,48.)*uLamp.w;else if(k==11)s.emi=vec3(14.,.7,.25)*uLamp.x;else if(k==12)s.emi=vec3(.4,11.,3.)*uLamp.x;else if(k==13)s.emi=vec3(70.,75.,85.)*uLamp.y;else if(k==14)s.emi=vec3(45.,2.,.8)*uLamp.z;else s.emi=vec3(8.)*uLamp.x;}`})};
  // glass: mirrors the sky, lets most light through, a little salt on it that shines when the sun stands behind
  const blend={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor};
  mats.gls=ctx.mat({...blend,side:THREE.DoubleSide,vs:`varying vec3 vP,vN,vO;void main(){vO=position;vec4 W=modelMatrix*vec4(position,1.);vP=W.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*W;}`,
    fs:`varying vec3 vP,vN,vO;void main(){if(uPass==2&&vP.y<0.)discard;if(uPass==1){discard;}
 vec3 V=normalize(uCam-vP),N=normalize(vN);float in_=dot(N,V)<0.?1.:0.;if(in_>.5)N=-N;float nv=max(dot(N,V),.02),F=min(1.,(.045+.955*pow(1.-nv,5.))*1.7);vec3 R=reflect(-V,N);float v=sunVis(vP,in_>.5?-N:N);
 vec3 c=envRefl(R,.03)*F*mix(1.,.10,in_);float g=max(dot(R,uSun),0.);c+=uSunE*v*(in_>.5?0.:pow(g,2600.)*55.*F+pow(g,60.)*.010);
 // salt, smears
 vec2 q=vec2(vO.x*1.3+vO.z,vO.y-vO.z*.4);float sa=smoothstep(.52,.80,texture(uNoise,q*.9).r)*.5+smoothstep(.70,.95,texture(uNoise,q*vec2(9.,5.)).b)*.5;float fw=pow(max(dot(-V,uSun),0.),5.);
 c+=uSunE*v*(.0016+.012*fw)*(.25+sa);float T=mix(.80,.93,in_)*(1.-sa*.03);float a=1.-(1.-F)*T;gl_FragColor=vec4(haze(c/max(a,.02),vP)*max(a,.02),a);}`});
  // ---------- the discs of the turning propellers. what one sees is each blade smeared over the arc it travels while the shutter is open
  const uP={value:[new V4(),new V4()]};   // angle, arc (rad), how much of it shows, blade angle added
  mats.prop=ctx.mat({...blend,side:THREE.DoubleSide,uniforms:{uP},defines:{},vs:`attribute float side;varying vec3 vP,vA,vX,vY;varying vec2 vQ;varying float vS;void main(){mat3 M=mat3(modelMatrix);vA=M*vec3(0.,0.,-1.);vX=M[0];vY=M[1];vQ=position.xy;vS=side;vec3 p=position;p.x+=side<.5?-2.82:2.82;p.y+=.5;p.z=-2.42-.035*length(vQ);vec4 W=modelMatrix*vec4(p,1.);vP=W.xyz;gl_Position=projectionMatrix*viewMatrix*W;}`,
    fs:`uniform vec4 uP[2];varying vec3 vP,vA,vX,vY;varying vec2 vQ;varying float vS;
float cov(float d,float b,float w){return max(0.,min(min(b,w),(w+b)*.5-abs(d)))/w;}
void main(){if(uPass==1)discard;if(uPass==2&&vP.y<0.)discard;vec4 k=vS<.5?uP[0]:uP[1];float r=length(vQ);if(k.z<.003||r>1.297||r<.2)discard;
 float ch=r<.42?mix(.095,.185,sat((r-.24)/.18)):mix(.185,.214,sat((r-.42)/.25))*(1.-.50*sat((r-.95)/.30)-.5*sat((r-1.24)/.055));float b=ch/r,w=k.y,an=atan(vQ.x,vQ.y)-k.x+w*.5;float d=mod(an+PI/3.,2.*PI/3.)-PI/3.;
 float A=cov(d,b,w)+cov(d-2.*PI/3.,b,w)+cov(d+2.*PI/3.,b,w),mean=3.*b/(2.*PI);A=mix(A,mean,.45*sat(w-1.))*1.95;
 vec3 ax=normalize(vA),tg=normalize(vX*vQ.y-vY*vQ.x),V=normalize(uCam-vP);float tw=radians(mix(mix(44.,31.,sat((r-.2)/.3)),13.5,sat((r-.5)/.8)))+k.w;
 vec3 nb=normalize(ax*cos(tw)-tg*sin(tw));if(dot(nb,V)<0.)nb=-nb;float se=dot(nb,V)/max(abs(dot(ax,V)),.055);A=1.-pow(1.-clamp(A,0.,.96),min(se,9.));
 float tip=smoothstep(1.185,1.195,r),hub=1.-smoothstep(.29,.31,r);Surf s=surf(vP,nb,mix(mix(vec3(.055,.057,.060),vec3(.85,.56,.05),tip),vec3(.25),hub),.36);vec3 c=shade(s);float a=min(.92,A*(1.+.8*tip))*k.z*smoothstep(1.297,1.285,r);gl_FragColor=vec4(haze(c,vP)*a,a);}`});
  // ---------- glow round the lamps
  const LG=[[-9.985,1.36,-.10,0,-1,0,-.5],[9.985,1.36,-.10,1,1,0,-.5],[0,.32,9.90,2,0,0,1],[-9.98,1.37,.16,3,-1,.1,.1],[9.98,1.37,.16,3,1,.1,.1],[0,3.66,8.62,4,0,.5,0],[0,-1.13,1.2,4,0,-1,0],[-7.35,1.16,-.60,5,0,-.03,-1],[7.35,1.16,-.60,5,0,-.03,-1]];
  {const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('at',new THREE.InstancedBufferAttribute(new Float32Array(LG.flatMap(l=>l.slice(0,4))),4));g.setAttribute('way',new THREE.InstancedBufferAttribute(new Float32Array(LG.flatMap(l=>l.slice(4))),3));g.instanceCount=LG.length;
    mats.glow=ctx.mat({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,uniforms:{uLamp},vs:`attribute vec4 at;attribute vec3 way;varying vec2 vQ;varying vec3 vC;uniform vec4 uLamp;void main(){vQ=position.xy;vec4 W=modelMatrix*vec4(at.xyz,1.);vec3 V=uCam-W.xyz;float d=length(V);V/=d;vec3 w=mat3(modelMatrix)*way;float f=dot(w,V)/max(length(w),.01);int k=int(at.w+.5);float on=k<3?uLamp.x*smoothstep(-.35,.1,f):k==3?uLamp.y*smoothstep(-.5,.0,f):k==4?uLamp.z*smoothstep(-.4,.1,f):uLamp.w*(.03+pow(max(f,0.),14.)*3.);
 vC=(k==0?vec3(6.,.30,.10):k==1?vec3(.15,4.6,1.1):k==2?vec3(3.):k==3?vec3(34.,37.,42.):k==4?vec3(22.,.9,.3):vec3(24.,22.,18.5))*on;float s=(k==3?.55:k==5?.50:k==4?.42:.20)+d*.0065;vec3 R=normalize(cross(vec3(0.,1.,0.),V)+1e-4),Up=cross(V,R);W.xyz+=V*.22+(R*position.x+Up*position.y)*s;gl_Position=on<.002?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*W;}`,
      fs:`varying vec2 vQ;varying vec3 vC;void main(){if(uPass==1)discard;float r=length(vQ);if(r>1.)discard;float a=pow(1.-r,3.)*.35+exp(-r*r*90.);gl_FragColor=vec4(vC*a*(1.-r),1.);}`});
    const m=new THREE.Mesh(g,mats.glow);m.frustumCulled=false;m.renderOrder=9;group.add(m);api.parts.glow=m}
  // ---------- reading the shapes
  const geos={};let cp=null;
  const read=(J,buf,m)=>{const g=new THREE.BufferGeometry(),n=m.nv,D=new DataView(buf,m.v),i16=new Int16Array(buf,m.v,n*12),u8=new Uint8Array(buf,m.v,n*24),i8=new Int8Array(buf,m.v,n*24),u16=new Uint16Array(buf,m.v,n*12),P=new Float32Array(n*3),N=new Int8Array(n*4),K=new Uint8Array(n*4),X=new Uint8Array(n*4),C=new Uint16Array(n*4),T=new Uint16Array(n*2),k=J.scale/32767,lin=v=>{v/=255;return Math.round((v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4))*65535)};const LT=Array.from({length:256},(_,i)=>lin(i));
    for(let i=0;i<n;i++){const a=i*12,b=i*24;P[i*3]=i16[a]*k;P[i*3+1]=i16[a+1]*k;P[i*3+2]=i16[a+2]*k;K[i*4]=u8[b+6];N[i*4]=i8[b+8];N[i*4+1]=i8[b+9];N[i*4+2]=i8[b+10];T[i*2]=u16[a+6];T[i*2+1]=u16[a+7];C[i*4]=LT[u8[b+16]];C[i*4+1]=LT[u8[b+17]];C[i*4+2]=LT[u8[b+18]];X[i*4]=u8[b+19];X[i*4+1]=u8[b+20];X[i*4+2]=u8[b+21];X[i*4+3]=u8[b+11]}
    g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,4,true));g.setAttribute('uv',new THREE.BufferAttribute(T,2,true));
    if(m.mat==='det'||m.mat==='cpt')g.setAttribute('color',new THREE.BufferAttribute(C,4,true));if(m.lod<2||m.lod===9){g.setAttribute('aux',new THREE.BufferAttribute(X,4));g.setAttribute('kind',new THREE.BufferAttribute(K,4))}
    const I=m.wide?new Uint32Array(buf,m.i,m.ni):new Uint16Array(buf,m.i,m.ni);g.setIndex(new THREE.BufferAttribute(I.slice(),1));g.computeBoundingSphere();return g};
  const add=(g,m,o={})=>{const q=new THREE.Mesh(g,m);q.frustumCulled=false;group.add(q);ctx.flag(q,o);return q};
  let far=null;const waiting=[];
  api.ready=ctx.wait((async()=>{
    const[J,buf]=await Promise.all([ctx.json('assets/plane/plane.json'),ctx.bin('assets/plane/plane.bin')]);Object.assign(piv,J.piv);J.bones.forEach((b,i)=>{bones[b]=i;MM[b]=new M4()});
    for(const m of J.mesh)geos[m.lod+m.mat]=read(J,buf,m);const p=api.parts;
    for(const l of[0,1])for(const k of['skA','skB','det'])p[l+k]=add(geos[l+k],mats[k],{cast:true,mirror:true});
    p.gls0=add(geos['0gls'],mats.gls);p.gls1=add(geos['1gls'],mats.gls);p.gls0.renderOrder=p.gls1.renderOrder=3;p.gls1.layers.enable(2);
    const c=J.mesh.find(m=>m.mat==='cpt');if(c){cp=cockpitMat(ctx,c,J);p.cpt=add(geos['9cpt'],cp.mat);p.cpt.visible=false}
    far=true;lod();waiting.splice(0).forEach(f=>f());group.visible=true})());
  {const g=new THREE.BufferGeometry(),P=[],S=[],X=[];for(const s of[0,1]){const o=P.length/3,n=48;for(let r=0;r<2;r++)for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,q=r?1.3:.2;P.push(Math.sin(a)*q,Math.cos(a)*q,0);S.push(s)}for(let i=0;i<n;i++)X.push(o+i,o+i+n+1,o+i+1,o+i+1,o+i+n+1,o+i+n+2)}g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('side',new THREE.Float32BufferAttribute(S,1));g.setIndex(X);const m=add(g,mats.prop,{mirror:true});m.renderOrder=6;api.parts.disc=m}
  // the coarse one is drawn on slow machines, and elsewhere wherever nobody looks closely: mirror, shadow
  const lod=()=>{const t=ctx.q.tier,p=api.parts;if(!p['0skA'])return;for(const k of['skA','skB','det']){const a=p['0'+k],b=p['1'+k];const hi=t>0,sh=t>1;a.visible=hi;for(const[o,main,cast,mir]of[[a,hi,sh,false],[b,!hi,!sh,true]]){o.layers.mask=(main?1:0)|(cast?2:0)|(mir?4:0)}}p.gls0.layers.mask=t>0?1:0;p.gls1.layers.mask=(t>0?0:1)|4};
  ctx.on('quality',lod);
  // ---------- the parked ones: instances of the two coarse shapes. each livery paints with its own fields and colours
  const LV=[['#e7e8e5','#0a4468','#e8693f'],['#e9e6da','#12858a','#f0b429'],['#eceae6','#7d1a2c','#d9a441'],['#e4e9e8','#1c4a3e','#9cc24b']],lots=[];
  const pmat=(k,cast)=>{const A=k==='a',O={};return ctx.std({map:tex[k+'C'],orm:tex[k+'O'],normalMap:tex[k+'N'],rough:1,metal:0,coat:.7,uniforms:A?{uLiv,uLiv2:{value:tex.liv2},uLC:{value:LV.flatMap(l=>l.map(c=>{const q=new THREE.Color(c);return new V3(q.r,q.g,q.b)}))}}:{},vhead:'attribute float livery;varying float vL;',vobj:'vL=livery;',
    fhead:'varying float vL;'+(A?LIV+`uniform sampler2D uLiv2;uniform vec3 uLC[12];
vec3 other(vec2 uv,vec3 o){int k=int(vL+.5);vec4 L=texture(uLiv2,uv);vec3 a=uLC[k*3],b=uLC[k*3+1],e=uLC[k*3+2];float d=(k==1?L.r:k==2?L.g:L.b)*.5-.25,q=max(fwidth(d)*.85,2e-4);if(q>.05)q=.05;float m=edge(d,q);vec3 c=mix(a,b,m);c=mix(c,e,edge(.022-abs(d+(k==2?.0:.055)),q));
 // its registration on the tail boom, out of a strip in the corner of the picture
 vec2 r=vec2(o.z-4.95,o.y+.165);r=vec2(r.x*.9934+r.y*.1147,-r.x*.1147+r.y*.9934);if(o.x>0.)r.x=1.66-r.x;vec2 t=vec2(1418.+r.x*111.,1858.+float(k-1)*40.+35.-r.y*111.);if(r.x>-.04&&r.x<1.70&&r.y>-.04&&r.y<.30&&abs(o.z-5.8)<1.2){float f=(textureLod(uLiv2,vec2(t.x,2048.-t.y)/2048.,0.).a-.5)*.5;c=mix(c,mix(b,a,m),edge(f,max(q*3.7,.02)));}return c;}`:''),
    srf:(A?`s.alb=(vL<.5?kandu(uv,vO.z):other(uv,vO))*tx.rgb;`:`s.alb=tx.rgb*vec3(.86,.865,.85);`)+GLOSS})};
  let pm=null;const qh=new THREE.Quaternion(),qr=new THREE.Quaternion(),eu=new THREE.Euler(0,0,0,'YXZ'),sc1=new V3(1,1,1),ps=new V3();
  // list of {X,Z,Y (of the water or the deck under it),hdg,livery}. returns {update(list), free()}; keeps rocking by itself
  api.parked=list=>{const lot={list:[],g:null,mesh:[],near:[],t:0,seen:-1};
    lot.set=l=>{lot.list=l.map((p,i)=>({X:p.X,Z:p.Z,Y:p.Y??0,hdg:p.hdg||0,livery:clamp(p.livery|0,0,3),dry:!!p.dry,ph:i*2.4+p.X*.7}));lot.seen=-1;if(!l.length)return;if(lot.g)ctx.free(lot.g);const cx=l.reduce((a,p)=>a+p.X,0)/l.length,cz=l.reduce((a,p)=>a+p.Z,0)/l.length;lot.cx=cx;lot.cz=cz;lot.g=ctx.anchor(cx,cz);
      const go=()=>{pm??={a:pmat('a'),b:pmat('b')};lot.mesh=[2,3].map(l=>['skA','skB'].map(k=>{const g=geos[l+k].clone();g.userData.shared=0;g.setAttribute('livery',new THREE.InstancedBufferAttribute(new Float32Array(lot.list.length),1));const m=new THREE.InstancedMesh(g,pm[k==='skA'?'a':'b'],lot.list.length);m.count=0;m.frustumCulled=false;lot.g.add(m);ctx.flag(m,{cast:l===2,mirror:l===2});return m}));lot.seen=-1};
      if(far)go();else waiting.push(go)};
    lot.update=lot.set;lot.free=()=>{if(lot.g)ctx.free(lot.g);lots.splice(lots.indexOf(lot),1)};lots.push(lot);lot.set(list||[]);return lot};
  const m4=new M4();
  const rock=dt=>{for(const L of lots){if(!L.mesh.length)continue;const V=ctx.view,d=Math.hypot(V.X-L.cx,V.Z-L.cz);L.g.visible=d<9000;if(d>9000)continue;L.t-=dt;const n=L.list.length;let a=0,b=0;const t=ctx.time;
      for(let i=0;i<n;i++){const p=L.list[i],r=Math.hypot(V.X-p.X,V.Y-p.Y,V.Z-p.Z),hs=p.dry?0:clamp(ctx.wx.hs,0,.6),nr=r<(ctx.q.tier>0?230:90);eu.set(.010*hs*3*Math.sin(t*1.1+p.ph)+.0,-p.hdg,.014*hs*3*Math.sin(t*1.45+p.ph*1.7));qh.setFromEuler(eu);const h=p.dry?0:hs*.12*Math.sin(t*1.3+p.ph*.6);m4.compose(ps.set(p.X-L.cx,p.Y+2.55+h,p.Z-L.cz),qh,sc1);const k=nr?0:1,j=nr?a++:b++;for(const m of L.mesh[k]){m.setMatrixAt(j,m4);m.geometry.attributes.livery.array[j]=p.livery}}
      for(const[k,c]of[[0,a],[1,b]])for(const m of L.mesh[k]){m.count=c;m.visible=c>0;if(c){m.instanceMatrix.needsUpdate=true;m.geometry.attributes.livery.needsUpdate=true}}}};
  // ---------- water thrown up by the floats
  const spr=spray(ctx);api.spray=spr;
  // ---------- every picture
  const st={wr:[1,1],pitch:[1.15,1.15],hx:0,hy:0,ht:0,cpt:false,el:0};let look=[0,0];
  const AX=[1,0,0],AY=[0,1,0],HL=[-.4,.29,-2.63],HR=[.4,.29,-2.63],HP={turn,row,mix,clamp,ss},two=n=>[n+'L',n+'R'],NM={vane:two('vane'),flap:two('flap'),ail:two('ail'),wr:two('wr'),prop:two('prop'),bl:['L','R'].map(s=>[0,1,2].map(k=>'b'+s+k))};
  api.update=dt=>{
    ctx.local(ac.X,ac.Z,group.position,ac.Y);group.quaternion.copy(ac.q);group.updateMatrixWorld();const f=ctx.focus;f.X=ac.X;f.Y=ac.Y+.6;f.Z=ac.Z;f.r=14;
    rock(dt);spr.update(dt);if(!far)return;const t=ctx.time,B=uB.value,cam=ctx.game.cam==='cockpit'&&ctx.game.phase!=='menu'||api.inside===true;
    // where the group is, seen from the camera, decides which parts are worth drawing
    const V=ctx.view,dist=Math.hypot(V.X-ac.X,V.Y-ac.Y,V.Z-ac.Z);group.visible=dist<7000;
    const set=(n,m)=>row(B,bones[n],m),put=(n,a,parent,axis)=>{const p=piv[n];turn(MM[n],p[0],axis||p[1],a,parent);set(n,MM[n])};
    // flaps: the front vane follows half way; the ailerons droop with the flaps and still steer
    const fl=clamp(ac.flaps,0,1),d=fl*.646,shake=ac.stall>0?Math.sin(t*61)*.012*ac.stall:0;
    for(let i=0;i<2;i++){const s=i?'R':'L',k=i?-1:1;put(NM.vane[i],d*.5);put(NM.flap[i],d);const a=clamp(ac.ail,-1,1)*k;put(NM.ail[i],fl*.30+a*(a>0?.28:.36)+shake)}
    st.el+=(clamp(ac.ele,-1,1)-st.el)*Math.min(1,dt*14);put('elev',-st.el*(st.el>0?.42:.28)+shake);put('etab',st.el*.22,MM.elev);put('rud',clamp(ac.rud,-1,1)*.36);put('rtab',-clamp(ac.rud,-1,1)*.2,MM.rud);
    // water rudders: lifted by a cable after take-off, steer when down
    for(let i=0;i<2;i++){const n=NM.wr[i],w=ac.wrudDown?0:1;st.wr[i]+=clamp(w-st.wr[i],-dt*1.3,dt*1.3);const p=piv[n];turn(T1,p[0],AY,clamp(ac.wrud,-1,1)*.52*(1-st.wr[i]));put(n,-1.72*ss(0,1,st.wr[i]),T1)}
    // propellers. standing: feathered. slow: real blades. fast: the disc
    for(let i=0;i<2;i++){const np=ac.np[i]||0,w=np*230.4,arc=clamp(w/115,.02,2.0),show=ss(.16,.42,arc),want=np<.15?1.15:ac.reverse>.05?-.62*ac.reverse:mix(-.05,.17,clamp((ac.ias-20)/55,0,1));st.pitch[i]+=clamp(want-st.pitch[i],-dt*.8,dt*.8);const an=ac.prop[i]||0;put(NM.prop[i],an);
      const P=uP.value[i];P.set(an%(Math.PI*2),arc,show,st.pitch[i]);for(let k=0;k<3;k++){const n=NM.bl[i][k];if(arc>.30)set(n,Z);else put(n,st.pitch[i],MM[NM.prop[i]])}}
    // lights
    const L=ac.lights||{},dk=mix(.28,1,clamp(ctx.wx.night,0,1)),ph=(t%1.25)/1.25,fl2=x=>x<.035||(x>.11&&x<.145)?1:0,run=(ac.np[0]+ac.np[1])>.15,b=run||ac.engine?.[0]>0?Math.pow(Math.max(0,Math.sin(t*4.4)),8):0;uLamp.value.set(L.nav?mix(.5,1,dk):0,L.strobe&&run&&!(ac.onWater&&(ac.gs??ac.ias)<3)?fl2(ph)*mix(.5,1,dk):0,run?b*dk:0,L.land?mix(.6,1,dk):0);
    // the crew look about now and then
    st.ht-=dt;if(st.ht<0){st.ht=1.2+Math.random()*3.5;st.hx=(Math.random()-.5)*(Math.random()<.4?1.9:.7);st.hy=(Math.random()-.6)*.4}const e=Math.min(1,dt*4);look[0]+=(st.hx-look[0])*e;look[1]+=(st.hy-look[1])*e;
    turn(T2,HL,AY,-ac.rud*.2+look[0]*.6);if(cam)set('headL',Z);else{set('headL',T2)}turn(T2,HR,AY,look[0]*-.8);turn(T1,HR,AX,look[1]);T2.multiply(T1);set('headR',T2);set('out',cam?Z:I4);
    if(api.parts.cpt){api.parts.cpt.visible=cam;if(cam)cockpitUpdate(ctx,cp,dt,HP,fl)}
    if(cam!==st.cpt){st.cpt=cam;api.parts.disc.renderOrder=6}};
  api.lod=lod;return api}
