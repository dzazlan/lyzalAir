// Draws the animals and corals of ../sealife.js: in the water, seen through its surface, and above it when they come up.
// The sea (SEA in shaders.js) paints its own floor, so whatever swims cannot simply stand in the scene: the sea would hide it. Animals and corals are painted into a picture of their own first,
// each point where its light leaves the water on the way to the eye (Snell's law), dimmed and coloured by the water it went through. The sea then lays that picture over its floor, under its mirror, glitter and foam.
// If nothing is near, none of this is worked out.
// Shapes: world/data/sealife.glb, made by tools/blender/build_sealife.py. They have no skeletons: MOVE bends them. x to the left, y up, z to the nose.
import * as THREE from '../lib/three.module.js';
import {GLTFLoader} from '../classic/lib/jsm/loaders/GLTFLoader.js';
import {COMMON} from './shaders.js';import {CORALS,FISH,corals,schools,startle,fishAt,createSealife} from './animals.js';
const {sin,cos,hypot,min,max}=Math;
const FORM={turtle:['Turtle',0],sting:['Sting',1],eagle:['Eagle',2],manta:['Manta',3],dolphin:['Dolphin',4],shark:['Shark',5],flying:['Flying',6]},MOST=10,SWARM=80,REACH=42,HERD=90;

// uMove: beat, how strongly, which kind, size
const MOVE=/*glsl*/`uniform vec4 uMove;attribute vec4 color;centroid varying vec4 vC;centroid varying vec3 vAt;
void move(inout vec3 p,inout vec3 n){float b=uMove.x,f=uMove.y,k=uMove.z,g=p.x<0.?-1.:1.;vC=color;vAt=p;
  if(k<.5){   // turtle: the front flippers beat like wings, the hind ones steer
    float w=(color.a-.5)*2.,a=max(w,0.),h=max(-w,0.);vec3 c=vec3(g*.21,-.03,w>0.?.24:-.36),q=p-c;float up=(.62*sin(b)+.10)*f*a-.18*h*sin(b+1.)*f,sw=.42*cos(b)*f*a;
    q.xy=turn(q.xy,g*up);q.xz=turn(q.xz,-g*sw);p=c+q;n.xy=turn(n.xy,g*up);}
  else if(k<1.5){float q=clamp(abs(p.x)/.55,0.,1.),a=.085*f*q*q;p.y+=a*sin(b+p.z*8.);n.z-=a*8.*cos(b+p.z*8.);p.x*=1.-.04*f*q;}   // stingray: a ripple runs along its edge
  else if(k<3.5){float s=k<2.5?.8:1.6,q=clamp(abs(p.x)/s,0.,1.2),A=(k<2.5?.30:.62)*f,t=b-q*1.35;p.y+=A*pow(q,1.7)*sin(t)-A*.10*sin(b);p.x*=1.-.13*f*q*abs(sin(t));   // rays that fly
    n.x-=g*A/s*(1.7*pow(q,.7)*sin(t)-1.35*pow(q,1.7)*cos(t));}
  else if(k>5.5){p.x*=mix(1.,mix(.28,1.,smoothstep(.2,.9,f)),smoothstep(.012,.03,abs(p.x)));p.x+=.010*sin(b)*smoothstep(-.02,-.14,p.z);}   // flying fish: wings folded in the water, spread in the air
  else if(k>4.5){float q=max(.32-p.z,0.),a=.16*f*q*sqrt(q),t=b+p.z*3.4;p.x+=a*sin(t)+.010*f*sin(b+2.6);n.z-=a*3.4*cos(t);}   // shark: from side to side
  else{float q=max(.40-p.z,0.)/1.4,a=.17*f*q*sqrt(q),t=b+p.z*2.3;p.y+=a*sin(t)-.012*f*sin(b+1.);n.z-=a*2.3*cos(t);}   // dolphin: the tail goes up and down
  p*=uMove.w;n=normalize(n+vec3(0.,1e-4,0.));}`;
// the skin. The eagle ray has white spots on its dark back, too fine for one colour per point
const SKIN=/*glsl*/`centroid varying vec4 vC;centroid varying vec3 vAt;uniform vec4 uMove;
vec3 skin(float up){vec3 a=vC.rgb;if(uMove.z>1.5&&uMove.z<2.5){vec2 q=vAt.xz/.066,i=floor(q);float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(float(x),float(y)),h=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5453);m=min(m,length(q-c-.18-h*.64)+.16*h.x);}
  float w=fwidth(q.x)+fwidth(q.y);a=mix(a,vec3(.62,.64,.62),smoothstep(.30+w*.5,.30-w*.5,m)*smoothstep(.1,.5,up)*smoothstep(.62,.40,vAt.z)*smoothstep(-.52,-.30,vAt.z)/(1.+w*w*.5));}return a;}`;
// centroid: a point's values are never guessed from beyond the edge of a thin fin.  uSee: height of the water, how open the sea is, 1 for a shadow. uFloor: height of the ground under it
const UNDER={vs:(coral)=>/*glsl*/`uniform vec3 uSee;uniform float uFloor;centroid varying vec3 vN,vP;centroid varying float vWay,vTone;${coral?'attribute vec4 iP,iQ;attribute vec4 color;uniform float uClock;centroid varying vec4 vC;centroid varying vec3 vAt;centroid varying float vBase;':MOVE}
void main(){vec3 p=position,n=normal;vec4 w;float ground=uFloor,sea=uSee.x;vTone=0.;
  ${coral===2?`vC=color;vAt=p;float s=iP.w*smoothstep(${REACH.toFixed(1)},${(REACH-9).toFixed(1)},distance(iP.xz,uCam.xz)),q=max(.03-p.z,0.);p.x+=q*.32*sin(uClock*iQ.z+iQ.y+p.z*16.);p*=s;float sh=sin(iQ.x),ch=cos(iQ.x);p=vec3(-ch*p.x+sh*p.z,p.y,-sh*p.x-ch*p.z);n=vec3(-ch*n.x+sh*n.z,n.y,-sh*n.x-ch*n.z);w=vec4(iP.xyz+p,1.);ground=iQ.w;vTone=-1.;vBase=-1e3;`:coral?`vC=color;vAt=p;float s=iP.w*smoothstep(${REACH.toFixed(1)},${(REACH-9).toFixed(1)},distance(iP.xz,uCam.xz));p.y-=iQ.y;p*=s;p.xz=turn(p.xz,iQ.x);n.xz=turn(n.xz,iQ.x);w=vec4(iP.xyz+p,1.);ground=iP.y;vTone=iQ.z;vBase=ground-.02;`:'move(p,n);w=modelMatrix*vec4(p,1.);n=mat3(modelMatrix)*n;'}
  vN=n;
  if(uSee.z>.5){float up=max(w.y-ground,0.);vec2 t=uSun.xz/max(length(uSun.xz),1e-3);float q=length(uSun.xz)/1.333;w.xz-=t*q/sqrt(1.-q*q)*up;w.y=ground+.01;vTone=up;}
  vP=w.xyz;float d=sea-w.y,h=max(uCam.y-sea,.05);vec2 D=w.xz-uCam.xz;float L=length(D);vWay=0.;vec3 at=w.xyz;
  if(d>0.&&L>.01){float a=0.,b=L;for(int i=0;i<12;i++){float x=(a+b)*.5,air=x/sqrt(x*x+h*h),y=L-x,wet=1.333*y/sqrt(y*y+d*d);if(air<wet)a=x;else b=x;}float x=(a+b)*.5;at=vec3(uCam.x+D.x/L*x,sea,uCam.z+D.y/L*x);vWay=length(vec2(L-x,d));}else if(d>0.){at.y=sea;vWay=d;}
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);float far=length(at-uCam)+vWay;gl_Position.z=gl_Position.w*(clamp(far/160.,0.,1.)*1.98-.99);}`,
 fs:(coral)=>/*glsl*/`uniform vec3 uSee;uniform float uFloor;centroid varying vec3 vN,vP;centroid varying float vWay,vTone;${coral?'centroid varying vec4 vC;centroid varying vec3 vAt;centroid varying float vBase;':SKIN}
void main(){float d=uSee.x-vP.y;if(d<0.)discard;if(uSee.z>.5){gl_FragColor=vec4(0.,0.,0.,.52*exp(-d*.10)*exp(-vTone*.22)*smoothstep(.05,.25,uSun.y));return;}
  ${coral?'if(vP.y<vBase)discard;':''}vec3 N=normalize(vN+vec3(0.,1e-4,0.));if(!gl_FrontFacing)N=-N;
  vec3 a=${coral?`vC.rgb*mix(vec3(1.),vTone<0.?vec3(1.):vTone<.45?vec3(1.10,.92,.62):vTone<.70?vec3(1.15,.84,.80):vTone<.86?vec3(.90,1.02,.62):vec3(.90,.84,1.15),.8)`:'skin(N.y)'};
  ${coral===1?`{vec2 q=vec2(vAt.x+vAt.y*.6,vAt.z-vAt.y*.7);float l=length(vP-uCam),f1=texture(tClouds,q*.75).g,f2=texture(tClouds,q.yx*2.6+.3).b,f3=texture(tClouds,q*9.).g;a*=mix(1.,smoothstep(.12,.88,f1*.30+f2*.38+f3*.32)*1.5+.28,.95*exp(-l/40.));}   // polyps, grooves and old scars, too fine for the points
`:''}  float sunDown=sqrt(1.-(1.-uSun.y*uSun.y)/1.777),sh=cloudShade(vP.xz);vec3 S=normalize(vec3(uSun.x/1.333,sunDown,uSun.z/1.333)),sunC=uSunC*sh;
  float c1=texture(tLight,turn(vP.xz,.3)/7.4+vec2(uTime*.021,uTime*.013)).r,c2=texture(tLight,turn(vP.xz,-.7)/8.4-vec2(uTime*.018,-uTime*.016)).g,ca=mix(1.,.46+min(c1,c2)*6.4,.70*smoothstep(.05,.5,d)*exp(-d*.17));
  vec3 lit=a*(uAmb*(.70+.30*N.y)+sunC*uSun.y*(max(dot(N,S),0.)*ca+.16*max(-N.y,0.)+.10));
  vec3 kw=vec3(.52,.092,.040),deep=mix(vec3(.0012,.0125,.036),vec3(.0010,.030,.066),(1.-uSee.y)*.8),light=sunC*uSun.y*.96+uAmb;
  gl_FragColor=vec4(lit*exp(-kw*(vWay+d/sunDown))+deep*light*(1.-exp(-(kw+.05)*vec3(.55,1.,1.)*(vWay+d))),1.);}`};

export async function createSeaDrawing(ctx,land,{burst=()=>{}}={}){
  const files=await Promise.all(['sealife.glb','reef.glb'].map(async f=>(await new GLTFLoader().parseAsync(await ctx.bin(f),'')).scene)),shape=n=>{const m=files[0].getObjectByName(n)||files[1].getObjectByName(n);if(!m)throw Error('sealife.glb, reef.glb: '+n+' is missing');const g=m.geometry.clone(),k=m.scale.x,p=g.getAttribute('position'),a=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){a[i*3]=p.getX(i)*k;a[i*3+1]=p.getY(i)*k;a[i*3+2]=p.getZ(i)*k}g.setAttribute('position',new THREE.BufferAttribute(a,3));return g};
  const U=land.U,o3=land.origin,deep=new THREE.Scene(),v=x=>({value:x}),geo={};for(const k in FORM)geo[k]=shape(FORM[k][0]);
  const make=(coral,shade,u)=>{const m=ctx.mat({uniforms:u,vs:UNDER.vs(coral),fs:UNDER.fs(coral),side:THREE.DoubleSide,...(shade?{transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor}:{blending:THREE.NoBlending})});return m};
  // everybody has three figures: his shadow on the ground, himself in the water, and himself above it
  const slots=Array.from({length:MOST},(_,i)=>{const uMove=v(new THREE.Vector4()),uFloor=v(0),see=v(new THREE.Vector3()),dark=v(new THREE.Vector3(0,0,1)),add=(m,scene,order)=>{const o=new THREE.Mesh(geo.turtle,m);o.frustumCulled=false;o.matrixAutoUpdate=false;o.visible=false;o.renderOrder=order;scene.add(o);return o};
    const top=ctx.std({double:true,uniforms:{uMove},vhead:MOVE,vobj:'move(p,n);',fhead:SKIN,srf:'s.alb=skin(normalize(vN+vec3(0.,1e-4,0.)).y);s.rough=.16;s.spec=.05;'});
    return{uMove,uFloor,see,dark,id:'life'+i,sets:[add(make(false,true,{uMove,uFloor,uSee:dark}),deep,0),add(make(false,false,{uMove,uFloor,uSee:see}),deep,1),add(top,ctx.scene,0)]}});
  // corals: one draw call for each kind, and one for its shadows
  const heads=CORALS.map(K=>{const s=shape(K.name),g=new THREE.InstancedBufferGeometry(),iP=new THREE.InstancedBufferAttribute(new Float32Array(HERD*12),4),iQ=new THREE.InstancedBufferAttribute(new Float32Array(HERD*12),4);g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);g.setAttribute('iP',iP);g.setAttribute('iQ',iQ);g.instanceCount=0;
    const see=v(new THREE.Vector3()),dark=v(new THREE.Vector3(0,0,1)),ms=[make(1,true,{uFloor:v(0),uClock:v(0),uSee:dark}),make(1,false,{uFloor:v(0),uClock:v(0),uSee:see})].map((m,i)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=i;deep.add(o);return o});return{K,g,iP,iQ,see,dark,ms}});
  // the small fish: as the corals, but every fish has its own place in every picture
  const uClock=v(0),shoals=Object.keys(FISH).map(name=>{const s=shape(name),g=new THREE.InstancedBufferGeometry(),[iP,iQ]=[0,1].map(()=>new THREE.InstancedBufferAttribute(new Float32Array(SWARM*4),4).setUsage(THREE.DynamicDrawUsage));g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);g.setAttribute('iP',iP);g.setAttribute('iQ',iQ);g.instanceCount=0;
    const see=v(new THREE.Vector3()),dark=v(new THREE.Vector3(0,0,1)),ms=[make(2,true,{uFloor:v(0),uClock,uSee:dark}),make(2,false,{uFloor:v(0),uClock,uSee:see})].map((m,i)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.visible=false;o.renderOrder=i;deep.add(o);return o});return{name,g,iP,iQ,see,dark,ms}});let swarm=[],clock=0;const one={};
  const shoal=(dt,others)=>{clock=(clock+dt)%3600;uClock.value=clock;if(!low||!swarm.length){for(const f of shoals)for(const m of f.ms)m.visible=false;return}for(const s of swarm)startle(s,dt,others);
    for(const f of shoals){let n=0;for(const s of swarm)if(s.kind===f.name)for(let i=0;i<s.n&&n<SWARM;i++){fishAt(s,i,clock,one);f.iP.setXYZW(n,one.X-o3.X,one.Y+land.tide,one.Z-o3.Z,.85+.3*((i*.618)%1));f.iQ.setXYZW(n++,one.h,i*2.1,7+3*((i*.38)%1)+6*s.scare,s.y)}f.g.instanceCount=n;f.iP.needsUpdate=f.iQ.needsUpdate=n>0;for(const m of f.ms)m.visible=n>0;for(const q of[f.see,f.dark]){q.value.x=land.tide;q.value.y=heads[0].see.value.y}}};
  const life=createSealife({at:land.at,height:land.height,tide:()=>land.tide,middle:(land.bounds.X0+land.bounds.X1)/2});
  const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:true,generateMipmaps:false,samples:4}),size=new THREE.Vector2();U.tUnder.value=rt.texture;let spot=null,herd=0,low=false,clear=new THREE.Color();
  const plant=()=>{const e=land.view;low=e.Y<34;if(!low||spot&&hypot(e.X-spot.X,e.Z-spot.Z)<6)return;spot={X:e.X,Z:e.Z};const all=corals({at:land.at,X:e.X,Z:e.Z,r:REACH+6,most:land.lite?64:HERD}),was=new Map(swarm.map(s=>[s.id,s])),open=land.at(e.X,e.Z).open;herd=all.length;swarm=schools({at:land.at,X:e.X,Z:e.Z,r:REACH+2,most:land.lite?48:SWARM}).map(s=>was.get(s.id)||s);
    heads.forEach((h,k)=>{let n=0;for(const c of all)if(c.k===k)for(let q=0;q<(h.K.feet||1);q++){h.iP.setXYZW(n,c.X-o3.X,c.y,c.Z-o3.Z,c.s);h.iQ.setXYZW(n++,c.a+q*2.2,h.K.sink,h.K.tint?c.c:-1,0)}h.g.instanceCount=n;h.iP.needsUpdate=h.iQ.needsUpdate=true;for(const m of h.ms)m.visible=n>0;for(const q of[h.see,h.dark]){q.value.x=land.tide;q.value.y=open}})};
  const F=[0,0,0].map(()=>new THREE.Vector3()),pose=(a,m)=>{const ch=cos(a.h),sh=sin(a.h),cp=cos(a.pitch),sp=sin(a.pitch),r=a.roll+a.spin,cr=cos(r),sr=sin(r),[x,y,z]=F;z.set(sh*cp,sp,-ch*cp);const lx=-ch,lz=-sh;/* left, level */const ux=z.y*lz-0,uy=z.z*lx-z.x*lz,uz=-z.y*lx;x.set(lx*cr+ux*sr,uy*sr,lz*cr+uz*sr);y.set(ux*cr-lx*sr,uy*cr,uz*cr-lz*sr);
    m.set(x.x,y.x,z.x,a.X-o3.X,x.y,y.y,z.y,a.y+land.tide,x.z,y.z,z.z,a.Z-o3.Z,0,0,0,1)};
  /** once a picture, after the riders have moved. others: what moves on the water */
  const step=(dt,others)=>{life.step(dt,land.view,others);plant();shoal(dt,others);const L=life.list;slots.forEach((s,i)=>{const a=L[i],[shade,body,top]=s.sets;if(!a){shade.visible=body.visible=top.visible=false;return}const sea=land.height(a.X,a.Z),K=FORM[a.kind];
      for(const o of s.sets)if(o.geometry!==geo[a.kind])o.geometry=geo[a.kind];pose(a,body.matrix);for(const o of[body,shade,top]){if(o!==body)o.matrix.copy(body.matrix);o.matrixWorldNeedsUpdate=true}
      s.uMove.value.set(a.beat%6.2831853,a.flap,K[1],a.size);s.uFloor.value=a.g.y;s.see.value.set(sea,a.g.open,0);s.dark.value.x=sea;const near=hypot(a.X-land.view.X,a.Z-land.view.Z)<150;body.visible=near;shade.visible=near&&a.g.depth<12;const y=a.y+land.tide-sea;top.visible=near&&y>(a.kind==='turtle'?-.24:-.55);
      if(!dt)return;if(a.splash)burst([a.X,0,a.Z],Math.round(26*a.splash),.5*a.splash,[sin(a.h)*a.v,0,-cos(a.h)*a.v]);
      if(y>-.22&&!a.leap&&a.kind!=='sting'&&a.kind!=='flying')ctx.m.sea.wake?.({X:a.X,Z:a.Z,hdg:a.h,spd:max(.4,a.v),push:a.kind==='dolphin'?.5:.12,len:a.size*(a.kind==='dolphin'?1.1:.6),wid:.35,id:s.id})})};
  /** the picture of what is under the water, for the sea to lay over its floor */
  const under=(R,cam)=>{const any=low&&herd>0||slots.some(s=>s.sets[1].visible);U.uUnder.value.z=0;if(!any||land.view.Y>90)return;R.getDrawingBufferSize(size);const k=land.lite?.62:.8,w=Math.ceil(size.x*k),h=Math.ceil(size.y*k);if(rt.width!==w||rt.height!==h)rt.setSize(w,h);
    const a=R.getClearAlpha();R.getClearColor(clear);R.setRenderTarget(rt);R.setClearColor(0,0);R.clear();R.render(deep,cam);R.setRenderTarget(null);R.setClearColor(clear,a);U.uUnder.value.set(1/size.x,1/size.y,1)};
  land.before.push(under);
  return{life,step,get herd(){return herd},get swarm(){return swarm}}}
