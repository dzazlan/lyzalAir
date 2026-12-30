// Sky, sun, clouds, rain, lightning, weather and the nakaiy calendar.
// Air: Hillaire 2020 (transmittance, multiple scattering and sky-view pictures). Clouds: a world-fixed map of cells (seeds below) gives every cloud a signed distance in metres,
// 3D noise pushes that surface in and out, rays step by the distance and are lit by the sun, the sky above and the sea below.
// The clouds are drawn BEFORE the main picture at a part of its size (rays end at the sea by arithmetic, so no depth picture is needed): the dome shows them behind everything,
// a sheet just behind the aircraft lays them over sea and islands when one looks down. So edges in front of clouds get the full antialiasing. composite() does what is near: rain, and the aircraft inside a cloud.
import * as THREE from './lib/three.module.js';
import {DECL,NOISE} from './glsl/common.js';import {SKY} from './glsl/sky.js';
import {ATMO,NOISE3,MAP,CLOUD} from './assets/sky/clouds.glsl.js';
import {PUFF} from './glsl/puffs.js';
import {PRESETS,NAKAIY} from './assets/sky/weather.js';
const V2=THREE.Vector2,V3=THREE.Vector3,V4=THREE.Vector4,RAD=Math.PI/180,TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},mod=(a,n)=>((a%n)+n)%n;
const val=x=>({value:x}),v2=(...a)=>val(new V2(...a)),v3=(...a)=>val(new V3(...a)),v4=(...a)=>val(new V4(...a));
export const MAPW=131072,CELL=1024,CN=MAPW/CELL,TCELL=16384,TN=MAPW/TCELL,N3W=3200,N3D=430,SUN0=[12.5,12.9,13.4];   // sizes in metres: period of the cloud map, a cell of small clouds, of towers, period of the noise and of the fine noise; the sun outside the air
// ray steps, light taps, share of the drawing size, size of the reflected sky
const TIERS=[{N:30,L:3,R:.34,env:128,k:.022},{N:60,L:4,R:.42,env:192,k:.014},{N:92,L:5,R:.5,env:256,k:.010},{N:128,L:6,R:.6,env:256,k:.008}];

// ---------- the sun for the Maldives (4.2 N 73.5 E, UTC+5), year 2026; good to a few arc minutes
const LAT=4.2*RAD,LON=73.5;
function eqToWorld(ra,dec,D,out){const st=(18.697374558+24.06570982441908*D)*15*RAD+LON*RAD,H=st-ra,x=-Math.cos(dec)*Math.sin(H),y=Math.sin(LAT)*Math.sin(dec)+Math.cos(LAT)*Math.cos(dec)*Math.cos(H),n=Math.cos(LAT)*Math.sin(dec)-Math.sin(LAT)*Math.cos(dec)*Math.cos(H);
  let el=Math.asin(clamp(y,-1,1));el+=.0167*RAD/Math.tan(Math.max(el/RAD,-1.2)*RAD+7.31*RAD/(Math.max(el/RAD,-1.2)+4.4));const h=Math.hypot(x,n)||1;return out.set(x/h*Math.cos(el),Math.sin(el),-n/h*Math.cos(el))}
export function sunAt(day,hour,out=new V3()){const D=9496.5+day-1+(hour-5)/24,g=(357.529+.98560028*D)*RAD,L=(280.459+.98564736*D+1.915*Math.sin(g)+.02*Math.sin(2*g))*RAD,e=23.439*RAD;return eqToWorld(Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),Math.asin(Math.sin(e)*Math.sin(L)),D,out)}
export function moonAt(day,hour,out=new V3()){const D=9496.5+day-1+(hour-5)/24,M=(134.963+13.064993*D)*RAD,F=(93.272+13.22935*D)*RAD,l=(218.316+13.176396*D)*RAD+6.289*RAD*Math.sin(M),b=5.128*RAD*Math.sin(F),e=23.439*RAD;
  return eqToWorld(Math.atan2(Math.sin(l)*Math.cos(e)-Math.tan(b)*Math.sin(e),Math.cos(l)),Math.asin(Math.sin(b)*Math.cos(e)+Math.cos(b)*Math.sin(e)*Math.sin(l)),D,out)}

// ---------- seeds of the clouds: where cells are and how strong. the same numbers go to the card (map) and serve rainAt() and wind() here
const rnd=(s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296));
export function seeds(){const r=rnd(11),cu=new Float32Array(CN*CN*4),tw=new Float32Array(TN*TN*4),base=new Float32Array(CN*CN);
  // smooth noise that repeats after n cells
  const field=(n,s)=>{const q=rnd(s),g=Float32Array.from({length:n*n},q),f=t=>t*t*(3-2*t);return(u,v)=>{u=mod(u,1)*n;v=mod(v,1)*n;const i=Math.floor(u),j=Math.floor(v),a=f(u-i),b=f(v-j),G=(p,q)=>g[mod(q,n)*n+mod(p,n)];return mix(mix(G(i,j),G(i+1,j),a),mix(G(i,j+1),G(i+1,j+1),a),b)}};
  const A=field(7,3),B=field(15,5),C=field(31,9);
  for(let j=0;j<CN;j++)for(let i=0;i<CN;i++){const o=(j*CN+i)*4,jx=.12+.76*r(),jz=.12+.76*r(),u=(i+jx)/CN,v=(j+jz)/CN;
    // clusters 10 to 20 km wide, and streets along the monsoon winds (65 to 245 degrees), 6 km apart, bent a little
    const patch=(A(u,v)*.55+B(u,v)*.45-.5)*2.1,street=Math.cos(TAU*(9*u+20*v)+5*C(u,v)),x=r();
    base[j*CN+i]=-.08+.62*patch+.2*street+(x-.5)*.72+(x>.95?.45:0);cu[o]=jx;cu[o+1]=jz;cu[o+3]=r()*TAU}
  for(let j=0;j<TN;j++)for(let i=0;i<TN;i++){const o=(j*TN+i)*4;tw[o]=.14+.72*r();tw[o+1]=.14+.72*r();tw[o+2]=[.4,1.3,2.4,.8,1.9,.6,4.6,2.9][Math.floor(r()*8)]+r()*.5;tw[o+3]=r()*TAU}
  return{cu,tw,base,live(t){for(let k=0;k<CN*CN;k++){const f=cu[k*4+3];cu[k*4+2]=base[k]+.17*Math.sin(t*TAU/(1300+260*f)+f*7)}}}}

export async function make(ctx){
  const LITE=!!ctx.lightSky;   // clouds as pictures (glsl/puffs.js) in place of the walk through a volume: no 3D noise, no cloud passes
  const {renderer,U,wx,view}=ctx,gl=renderer.getContext(),HF=THREE.HalfFloatType,LIN=THREE.LinearFilter,NEAR=THREE.NearestFilter;
  // ---------- numbers and pictures that every material sees (glsl/sky.js)
  const S=ctx.skyU={uSkyT:val(null),uEnvT:val(null),uShdT:val(null),uSkS:v4(1,0,.5,.6),uAir:v4(1e-4,1/1200,1,0),uSunS:v3(0,1,0),uFog:v3(.5,.55,.6),uNight:v3(0,0,0),uShdC:val([new V4(0,0,1,0),new V4(0,0,1,0)]),uShdP:v4(600,1800,.8,0),uSH:val(Array.from({length:9},()=>new V3())),uSeaL:v3(.1,.2,.28)};
  const SD=seeds();
  // ---------- pictures
  const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:HF,depthBuffer:false,generateMipmaps:false,minFilter:LIN,magFilter:LIN,...o});
  const tTrans=rt(256,64),tMulti=rt(32,32),tSky=rt(128,256),tMap=rt(1024,1024,{format:THREE.RGFormat,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping}),tTall=rt(256,256,{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping}),tShd=[0,1].map(()=>rt(1024,512,{type:THREE.UnsignedByteType})),tSH=rt(27,1,{type:THREE.UnsignedByteType,minFilter:NEAR,magFilter:NEAR});
  const data=(a,w,h)=>{const t=new THREE.DataTexture(a,w,h,THREE.RGBAFormat,THREE.FloatType);t.minFilter=t.magFilter=NEAR;t.needsUpdate=true;return t},dCu=data(SD.cu,CN,CN),dTw=data(SD.tw,TN,TN);
  const blue=new THREE.DataTexture(new Uint8Array(await ctx.bin('assets/sky/blue.bin')),64,64,THREE.RedFormat);blue.wrapS=blue.wrapT=THREE.RepeatWrapping;blue.needsUpdate=true;
  const n3=(n)=>{const t=new THREE.WebGL3DRenderTarget(n,n,n,{format:THREE.RGFormat,type:THREE.UnsignedByteType,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:LIN});t.texture.mipmapsAutoUpdate=false;t.texture.wrapS=t.texture.wrapT=t.texture.wrapR=THREE.RepeatWrapping;return t};
  const tN=n3(LITE?1:128),tD=n3(LITE?1:32);
  // ---------- numbers only the passes here need
  const C=ctx.cloudU={uTrT:val(tTrans.texture),uMsT:val(tMulti.texture),uAtm:v4(.11,1/1.2,.03,0),uE0:v3(...SUN0),uWm:val(tMap.texture),uWt:val(tTall.texture),uN3:val(tN.texture),uN3d:val(tD.texture),uBlue:val(blue),
    uWo:v4(0,0,1/MAPW,0),uNo:v3(),uNdo:v3(),uCu:v4(0,600,1500,.05),uTw:v4(-9999,10000,5000,0),uSt:v4(0,500,500,0),uSq:v4(0,-1,0,0),uSq2:v4(9000,300,1,0),uCi:v4(.3,10000,0,0),uSo:v2(),uLean:v2(),uShell:v4(0,2500,9e4,0),
    uEa:val([new V3(),new V3(),new V3()]),uAt:v3(),uAs:v3(),uFl:v4(0,0,0,0),uMinK:val(.01),uShC:v4(),uFrame:v4()};
  const mk=(fs,u={},D={},o={})=>new THREE.ShaderMaterial({uniforms:{...U,...S,...C,...u},defines:{...(ctx.rev?{REVZ:1}:{}),...D},vertexShader:o.vs||ctx.passVS,fragmentShader:DECL+NOISE+SKY+ATMO.lib+(o.lib||'')+'varying vec2 vUv;\n'+fs,depthTest:false,depthWrite:false,...(o.mrt?{glslVersion:THREE.GLSL3}:{})});
  // ---------- 3D noise, once
  if(!LITE){const m=mk(NOISE3.big,{uZs:val(0)},{},{lib:NOISE3.lib}),d=mk(NOISE3.fine,{uZs:val(0)},{},{lib:NOISE3.lib}),g=new THREE.BufferGeometry(),q=new THREE.Mesh(g),sc=new THREE.Scene(),oc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));q.frustumCulled=false;sc.add(q);
    const ac=renderer.autoClear;renderer.autoClear=false;for(const[t,k,n]of[[tN,m,128],[tD,d,32]]){q.material=k;for(let z=0;z<n;z++){k.uniforms.uZs.value=(z+.5)/n;t.texture.mipmapsAutoUpdate=z===n-1;renderer.setRenderTarget(t,z);renderer.render(sc,oc)}}
    renderer.autoClear=ac;renderer.setRenderTarget(null);m.dispose();d.dispose();g.dispose()}
  // ---------- the passes
  const pTrans=mk(ATMO.trans,{},{NOSKY:1}),pMulti=mk(ATMO.multi),pSky=mk(ATMO.view,{uCamH:val(.1),uSunMu:val(.5)}),pMap=mk(MAP.small,{uSCu:val(dCu)}),pTall=mk(MAP.tall,{uSTw:val(dTw),uDown:v2(1,0)});
  let pTrace,pEnv,pShade,Q=TIERS[2],tEnv=null,tEnvS=null;
  const pPoke=mk(`uniform sampler2D uSmall;uniform ivec2 uSub;void main(){ivec2 p=ivec2(gl_FragCoord.xy);if(any(notEqual(p&3,uSub)))discard;gl_FragColor=texelFetch(uSmall,p>>2,0);}`,{uSmall:val(null),uSub:val(new V2())});
  const pSH=mk(CLOUD.sh),pRes=mk(CLOUD.resolve,{uTr:val(null),uHi:val(null),uJit:v2(),uTs:v2(1,1),uHs:v2(1,1),uPX:v3(),uPY:v3(),uPF:v3(),uPD:v3(),uMixK:v4(.2,.05,1,1)}),ray={uRX:v3(),uRY:v3(),uRF:v3()};Object.assign(pRes.uniforms,ray);
  let tTr=null,tHi=[],hi=0,frame=0,cut=2;
  const size=()=>{if(LITE)return;const w=Math.max(8,Math.round(ctx.main.width*Q.R/2)*2),h=Math.max(8,Math.round(ctx.main.height*Q.R/2)*2);if(tHi[0]?.width===w&&tHi[0].height===h)return;tTr?.dispose();tHi.forEach(t=>t.dispose());tTr=rt(w/2,h/2,{count:2,minFilter:LIN});tHi=[rt(w,h),rt(w,h)];pRes.uniforms.uTs.value.set(w/2,h/2);pRes.uniforms.uHs.value.set(w,h);cut=2};
  const build=()=>{Q=TIERS[ctx.q.tier];pTrace?.dispose();pEnv?.dispose();pShade?.dispose();const D={STEPS:Q.N,LT:Q.L};
    if(LITE){pEnv=mk(PUFF.env,{uEnvN:v4()},{},{lib:PUFF.lib});pShade=mk(PUFF.shade,{uCas:v4()},{},{lib:PUFF.lib})}else{pTrace=mk(CLOUD.trace,{...ray,uJit:v2(),uTs:v2(1,1),uHs:v2(1,1)},ctx.q.tier>0?{...D,SHAFTS:1}:D,{lib:CLOUD.lib,mrt:true});pEnv=mk(CLOUD.env,{uEnvN:v4()},{STEPS:Math.min(30,Q.N),LT:2,ENV:1},{lib:CLOUD.lib});pShade=mk(CLOUD.shade,{uCas:v4()},{STEPS:8,LT:1,ENV:1},{lib:CLOUD.lib})}
    if(tEnv?.width!==Q.env){tEnv?.dispose();tEnvS?.dispose();tEnv=rt(Q.env,Q.env,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});tEnvS=rt(Q.env/4,Q.env/4,{minFilter:NEAR,magFilter:NEAR});S.uEnvT.value=tEnv.texture}
    C.uMinK.value=Q.k;cut=2;size()};
  build();ctx.on('quality',build);ctx.on('resize',size);
  // ---------- what is seen: the dome behind everything, the sheet of clouds in front of the sea
  const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const seen={uHist:val(null),uHs:pRes.uniforms.uHs,uSheet:val(0),uMoon:v4(0,-1,0,0),...ray},shown=(fs,o)=>{const m=new THREE.ShaderMaterial({uniforms:{...U,...S,...C,...seen},defines:ctx.rev?{REVZ:1}:{},vertexShader:`varying vec2 vUv;uniform float uSheet;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,${o.z},1.);}`,fragmentShader:DECL+NOISE+SKY+ATMO.lib+CLOUD.seen+(LITE?PUFF.lib:'')+'varying vec2 vUv;\n'+fs,depthWrite:false,...o.m}),q=new THREE.Mesh(tri,m);q.frustumCulled=false;q.renderOrder=o.order;ctx.scene.add(q);return q};
  shown(LITE?PUFF.dome:CLOUD.dome,{z:ctx.rev?'0.':'1.',order:900,m:{}});
  // the water is drawn at -8 to -6 (sea.js), all else that is transparent from 0 on: the clouds go between
  const sheet=LITE?{visible:false}:shown(CLOUD.sheet,{z:'uSheet',order:-5,m:{transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}});

  // ---------- the light sky's clouds: two sets of cards at the same places, upright ones and flat ones for clouds overhead or below
  const puffs=LITE&&(()=>{const MAX=260,FAR=36000,iP=new THREE.InstancedBufferAttribute(new Float32Array(MAX*3),3),iQ=new THREE.InstancedBufferAttribute(new Float32Array(MAX*4),4),off=v2(),pic=ctx.tex('assets/sky/puffs.webp',{srgb:false,repeat:false,flipY:false,aniso:2}),g=new THREE.InstancedBufferGeometry();
    iP.setUsage(THREE.DynamicDrawUsage);iQ.setUsage(THREE.DynamicDrawUsage);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('iP',iP);g.setAttribute('iQ',iQ);g.instanceCount=0;
    for(const flat of[1,0]){const m=new THREE.ShaderMaterial({uniforms:{...U,...S,...C,uPuff:val(pic),uOff:off,uFlat:val(flat),uFar:val(FAR)},defines:ctx.rev?{REVZ:1}:{},vertexShader:DECL+PUFF.vs,fragmentShader:DECL+NOISE+SKY+ATMO.lib+PUFF.lib+PUFF.fs,side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}),o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=-5;ctx.scene.add(o)}
    let at=[1e12,0],t=-99,cu=0,bx=0,bz=0;
    return{update(now){const x=view.X-drift.X,z=view.Z-drift.Z;
      if(now||Math.hypot(x-at[0],z-at[1])>500||ctx.time-t>5||Math.abs(W.cu-cu)>12){at=[x,z];cu=W.cu;t=ctx.time;bx=x;bz=z;const L=[],i0=Math.floor(x/CELL),j0=Math.floor(z/CELL),N=Math.ceil(FAR/CELL);
        for(let j=-N;j<=N;j++)for(let i=-N;i<=N;i++){const k=(mod(j0+j,CN)*CN+mod(i0+i,CN))*4,R=SD.cu[k+2]*1000+W.cu;if(R<75)continue;const X=(i0+i+SD.cu[k])*CELL-x,Z=(j0+j+SD.cu[k+1])*CELL-z,d=Math.hypot(X,Z);if(d>FAR||(d>9000&&R<210)||(d>18000&&R<330))continue;L.push([d,X,Z,R,k])}
        L.sort((a,b)=>a[0]-b[0]);if(L.length>MAX)L.length=MAX;L.reverse();
        L.forEach((e,n)=>{const f=SD.cu[e[4]+3]/TAU,R=e[3];iP.setXYZ(n,e[1],W.base,e[2]);iQ.setXYZW(n,R*1.12,W.top*(1-Math.exp(-R*1.75/W.top))*1.05,f,(f*37)%1)});g.instanceCount=L.length;iP.needsUpdate=iQ.needsUpdate=true}
      off.value.set(bx+drift.X-ctx.org.X,bz+drift.Z-ctx.org.Z)},get count(){return g.instanceCount}}})();
  // ---------- light that is left of the sun after the air, here in JavaScript (the same air as on the card)
  const sunT=(mu,h,out)=>{const Rg=6371,r=Rg+h,a=C.uAtm.value;let tR=0,tM=0,tO=0;const N=24,end=-r*mu+Math.sqrt(Math.max(0,r*r*(mu*mu-1)+6451*6451));for(let i=0;i<N;i++){const t0=end*(i/N)**2,t1=end*((i+1)/N)**2,t=(t0+t1)/2,y=Math.sqrt(r*r+t*t+2*r*t*mu)-Rg,d=t1-t0;tR+=Math.exp(-Math.max(y,0)/8)*d;tM+=(Math.exp(-Math.max(y,0)*a.y)*a.x+.004*Math.exp(-Math.max(y,0)/8))*d;tO+=Math.max(0,1-Math.abs(y-25)/15)*d}
    const dip=-Math.sqrt(2*h/Rg),e=smooth(dip-.0052,dip+.0052,mu);return out.set(SUN0[0]*Math.exp(-tR*.005802-tM-tO*.00065),SUN0[1]*Math.exp(-tR*.013558-tM-tO*.001881),SUN0[2]*Math.exp(-tR*.0331-tM-tO*.000085)).multiplyScalar(e)};

  // ---------- weather
  const W={...PRESETS.fair},from={...W},to={...W};let mixT=1,mixS=1;const drift={X:0,Z:0},front={on:0,pos:0};let boil=0;
  const cw=(X,Z)=>{ // signed distance (metres, inside +) of small clouds and of towers at a place of the world
    const x=mod(X-drift.X,MAPW),z=mod(Z-drift.Z,MAPW);let i0=Math.floor(x/CELL),j0=Math.floor(z/CELL),s=-1600;
    for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const k=(mod(j0+j,CN)*CN+mod(i0+i,CN))*4,dx=(i0+i+SD.cu[k])*CELL-x,dz=(j0+j+SD.cu[k+1])*CELL-z,a=(dx*.906-dz*.423)*.86,b=(dx*.423+dz*.906)*1.12;s=Math.max(s,SD.cu[k+2]*1000-Math.hypot(a,b))}return s+W.cu};
  const tws=(X,Z)=>{if(W.tw<-5000)return -20000;const x=mod(X-drift.X,MAPW),z=mod(Z-drift.Z,MAPW);let i0=Math.floor(x/TCELL),j0=Math.floor(z/TCELL),s=-20000;
    for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const k=(mod(j0+j,TN)*TN+mod(i0+i,TN))*4;s=Math.max(s,SD.tw[k+2]*1000-Math.hypot((i0+i+SD.tw[k])*TCELL-x,(j0+j+SD.tw[k+1])*TCELL-z))}return s+W.tw};
  const sq=(X,Z)=>W.sq<.01?-20000:(X*Math.sin(W.from+Math.PI)-Z*Math.cos(W.from+Math.PI)-front.pos)*-1;   // metres behind the front of the squall line
  const rainAt=(X,Z)=>{let r=W.rain*(.75+.25*Math.sin(X/2300+Z/3100+ctx.time*.01));if(W.twr>0)r=Math.max(r,W.twr*smooth(300,1500,tws(X,Z)));if(W.sq>.01){const b=sq(X,Z);r=Math.max(r,W.sq*smooth(300,1800,b)*(1-smooth(9000,14000,b)))}return clamp(r)};
  // the wind at a place, m/s, x east y up z south. cheap: called at every physics step
  const g2=(x,z,s)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,a=f*f*(3-2*f),b=g*g*(3-2*g),h=(p,q)=>{let n=Math.imul(p,374761393)+Math.imul(q,668265263)+Math.imul(s,1274126177);n=Math.imul(n^n>>>13,1103515245);return((n^n>>>16)&65535)/32767.5-1};return mix(mix(h(i,j),h(i+1,j),a),mix(h(i,j+1),h(i+1,j+1),a),b)};
  const wind=(X,Y,Z,out=new V3())=>{const t=ctx.time,sx=-Math.sin(W.from),sz=Math.cos(W.from),low=clamp(.72+.28*Math.log(1+Math.max(Y,0)/4)/3.2,.72,1.12),gx=X-drift.gx,gz=Z-drift.gz;
    // gusts 600 m and 150 m across that travel with the wind, swirls of 60 m
    let g=(g2(gx/620,gz/620,1)*.65+g2(gx/170,gz/170+t*.02,2)*.35)*W.gust,q=g2(gx/900,gz/900,3)*W.gust*.3,sp=W.spd*low*(1+g*1.1);let up=(g2(gx/95,gz/95+Y/60,4)*.6+g2(gx/38,gz/38+Y/25+t*.1,5)*.4)*W.turb*clamp(Y/60,.05,1);
    const s=cw(X,Z),y=Y-W.base;if(s>-500&&y<W.top&&Y>60){const k=smooth(-500,350,s),in_=smooth(-350,250,y)*(1-smooth(W.top*.6,W.top,y));up+=k*(.35+2.1*in_)*smooth(60,500,Y)+g2(gx/120,gz/120+Y/90+t*.05,6)*1.6*in_*k}else if(s<=-500&&Y>150)up-=.25;
    const r=rainAt(X,Z);let ox=0,oz=0;if(r>.02){up-=r*1.8*clamp(Y/250)*(Y<W.base+400?1:0);sp*=1+.1*r;up+=g2(gx/70,gz/70+Y/40,7)*1.5*r*clamp(Y/60,.1,1)}
    if(W.sq>.01){const b=sq(X,Z),f=smooth(-1800,200,b)*(1-smooth(7000,12000,b));sp=mix(sp*.55,sp*(1+.12*f),smooth(-2500,0,b));up+=W.sq*smooth(-900,100,b)*(1-smooth(100,900,b))*3*clamp(Y/400)}
    const c=Math.cos(q),n=Math.sin(q);return out.set((sx*c-sz*n)*sp+ox,up,(sx*n+sz*c)*sp+oz)};
  drift.gx=drift.gz=0;
  const set=(p='fair',o={})=>{if(typeof p==='object'){o=p;p=o.preset||wx.preset}if(p==='golden'){o={hour:17.58,...o};p=wx.preset==='golden'?'fair':wx.preset}if(!PRESETS[p])p='fair';wx.preset=p;if(o.hour!==undefined)wx.hour=o.hour;if(o.day!==undefined)wx.day=o.day;
    Object.assign(from,W);Object.assign(to,PRESETS[p]);for(const k in to)if(o[k]!==undefined)to[k]=o[k];if(o.windFrom!==undefined)to.from=o.windFrom;if(o.windSpd!==undefined)to.spd=o.windSpd;
    // turn the short way round
    while(to.from-from.from>Math.PI)from.from+=TAU;while(to.from-from.from<-Math.PI)from.from-=TAU;
    // a squall comes up from where its wind comes from
    if(to.sq>0){const d=o.dist??(o.now?-1500:9000),X=view.X,Z=view.Z,a=to.from+Math.PI;front.pos=X*Math.sin(a)-Z*Math.cos(a)-d;front.on=1}
    mixT=0;mixS=o.now?0:o.secs??40;if(mixS<=0){Object.assign(W,to);mixT=1;cut=2}};
  // ---------- state that follows the camera
  const sun=new V3(),moon=new V3(),tmp=new V3(),tmp2=new V3(),E=new V3(),last={mapS:8,mu:9,h:-9,a:0,hy:0,mapT:-99,az:0};let rainC=0,wet=0,night=0,phase=0,flash=0,flashWait=6,bounce=0,lightDir=0;const flashes=[],fl=new V3();
  let shStep=0,shNow=0,shBack=1,shC=[new V4(),new V4()],envStep=0,shBusy=false,shWait=0;const SHB=new Uint8Array(27*4);
  const HALF=[9000,52000];
  const update=dt=>{
    // transition
    if(mixT<1){mixT=Math.min(1,mixT+dt/mixS);const t=mixT*mixT*(3-2*mixT);for(const k in to)W[k]=mix(from[k],to[k],t)}
    wx.hour=mod(wx.hour+dt/3600*(wx.rate??1),24);
    const wx_=-Math.sin(W.from),wz_=Math.cos(W.from),cs=W.spd*1.15+1;drift.X+=wx_*cs*dt;drift.Z+=wz_*cs*dt;drift.gx+=wx_*W.spd*dt;drift.gz+=wz_*W.spd*dt;boil+=dt*.9;front.pos+=(W.spd+4)*dt;
    // sun, moon
    sunAt(wx.day,wx.hour,sun);moonAt(wx.day,wx.hour,moon);night=1-smooth(-.12,.02,sun.y);wx.night=night;wx.sun.copy(sun);S.uSunS.value.copy(sun);
    const hz=Math.hypot(sun.x,sun.z)||1;S.uSkS.value.set(sun.x/hz,sun.z/hz,sun.y,W.fwd);
    const useMoon=sun.y<-.13;U.uSun.value.copy(useMoon?moon:sun);
    phase=.5-.5*moon.dot(sun);   // 1 full
    // air
    const ha=W.ha;C.uAtm.value.set(3.9/W.vis*.88,1/ha,W.alb,0);
    if(useMoon)U.uSunE.value.set(.012,.014,.018).multiplyScalar(phase*smooth(-.13,-.2,sun.y)*smooth(-.02,.1,moon.y));else sunT(sun.y,.02,U.uSunE.value);
    const Ea=C.uEa.value;sunT(sun.y,W.base/1000,Ea[0]);sunT(sun.y,3,Ea[1]);sunT(sun.y,10,Ea[2]);if(useMoon)for(const e of Ea)e.copy(U.uSunE.value);
    // rain at the camera, wetness, sight
    const r=view.Y<W.base+300?rainAt(view.X,view.Z):0;rainC+=(r-rainC)*Math.min(1,dt/2.5);if(cut)rainC=r;wx.rain=rainC;wet=rainC>.03?Math.min(1,wet+dt*rainC*.12):Math.max(0,wet-dt/240);if(cut&&r>.05)wet=1;
    const vr=mix(W.vis,Math.min(W.visr,W.vis),smooth(0,.55,rainC));wx.vis=vr;S.uAir.value.set(3.9/W.vis*.88e-3,1/(ha*1000),W.under,rainC>.004?Math.max(0,3.9/vr-3.9/W.vis)*1e-3:0);
    // lightning
    flash*=Math.exp(-dt*9);if(W.flash>0){flashWait-=dt*W.flash/60;if(flashWait<0){flashWait=.3+Math.random()*1.4;const a=Math.random()*TAU,far=W.sq>.3&&sq(view.X,view.Z)>-2000?800+Math.random()*9000:9000+Math.random()*22000;let bx=view.X+Math.cos(a)*far,bz=view.Z+Math.sin(a)*far,best=-1e9;for(let i=0;i<24;i++){const x=view.X+(Math.random()-.5)*2*far,z=view.Z+(Math.random()-.5)*2*far,s=Math.max(tws(x,z),W.sq>.01?Math.min(sq(x,z),9000-sq(x,z)):-1e9);if(s>best){best=s;bx=x;bz=z}}strike(bx,bz)}}
    for(let i=flashes.length;i--;){const f=flashes[i];f.t-=dt;if(f.t<0){flash=Math.max(flash,f.k);flashes.splice(i,1)}}
    const fd=Math.hypot(fl.x-view.X,fl.z-view.Z);U.uWx.value.set(rainC,wet,vr,wx.flash=flash*clamp(1.2-fd/16000,.05,1));C.uFl.value.set(fl.x-ctx.org.X,fl.y,fl.z-ctx.org.Z,flash*13);bolt.o.visible=flash>.05;bolt.m.uniforms.uGlow.value=flash*220;
    // the rest of wx and the shared numbers
    wx.windFrom=mod(W.from,TAU);wx.windSpd=W.spd;wx.gust=W.gust;wx.hs=W.hs;wx.cover=clamp(.27+W.cu/900+W.st*.7);wx.base=W.base;wx.top=W.base+(W.tw>-4000||W.sq>.01?W.twt:W.top);
    U.uWind.value.set(wx_,wz_,W.spd,W.gust);U.uSea.value.set(W.hs,W.chop,W.from+Math.PI+W.swell,W.foam);if(ctx.P)ctx.P.drops=Math.max(0,smooth(.05,.7,rainC));
    // mean light from the sea below: dark over the deep, bright over sand
    const c=ctx.chart?.at?.(view.X,view.Z,tmpC);let b=.0;if(c)b=c.sd>0?.7:clamp(1-c.depth/12)*.9;bounce+=(b-bounce)*Math.min(1,dt*.5);if(cut)bounce=b};
  const tmpC={};
  // the stroke itself: 26 steps down to the sea, two branches. its points are kept in metres from where it strikes
  const BN=26,bolt=(()=>{const g=new THREE.BufferGeometry(),n=(BN+2*9)*4,A=(k,s)=>{const a=new THREE.BufferAttribute(new Float32Array(n*s),s);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a},P=A('position',3),N=A('aNext',3),K=A('aK',2),ix=[];for(let i=0;i<BN+18;i++){const o=i*4;ix.push(o,o+1,o+2,o+1,o+3,o+2)}g.setIndex(ix);
    const m=ctx.mat({vs:CLOUD.boltV,fs:CLOUD.boltF,uniforms:{uGlow:val(0)},transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}),o=new THREE.Mesh(g,m);o.frustumCulled=false;o.visible=false;o.renderOrder=-4;const at=ctx.anchor(0,0);at.add(o);
    return{o,m,at,make(X,Z){let i=0;const seg=(a,b,k)=>{for(let e=0;e<2;e++)for(let q=0;q<2;q++){const v=i++,p=e?b:a,d=e?[2*b[0]-a[0],2*b[1]-a[1],2*b[2]-a[2]]:b;P.setXYZ(v,...p);N.setXYZ(v,...d);K.setXY(v,q?1:-1,k)}},walk=(p,n,dy,s,k)=>{const out=[p];for(let j=0;j<n;j++){const q=[p[0]+(Math.random()-.5)*s,p[1]-dy*(.6+.8*Math.random()),p[2]+(Math.random()-.5)*s];if(k===1&&j===n-1)q[1]=0;seg(p,q,k);out.push(p=q)}return out};
      const H=W.base+250,L=walk([0,H,0],BN,H/BN,H/BN*1.5,1);for(const j of[7+Math.floor(Math.random()*4),13+Math.floor(Math.random()*5)])walk(L[j],9,H/BN*.55,H/BN*1.9,.45);for(const a of[P,N,K])a.needsUpdate=true;at.userData.at=[X,Z];at.position.set(X-ctx.org.X,0,Z-ctx.org.Z)}}})();
  const strike=(X,Z,k=1)=>{bolt.make(X,Z);fl.set(X,W.base+300,Z);const n=2+Math.floor(Math.random()*3);let t=0;for(let i=0;i<n;i++){flashes.push({t,k:k*(.45+Math.random()*.55)});t+=.05+Math.random()*.12}ctx.emit('thunder',Math.hypot(X-view.X,Z-view.Z,400))};

  // ---------- before the main picture: air, map, shade, reflected sky, clouds
  const prev={X:0,Y:0,Z:0,x:new V3(),y:new V3(),f:new V3(),tx:1,ty:1,dX:0,dZ:0},RX=ray.uRX.value,RY=ray.uRY.value,RF=ray.uRF.value,row=(p,k)=>{const e=ctx.cam.matrixWorld.elements;return p.set(e[k],e[k+1],e[k+2])};
  const shadeSlice=(k,n)=>{const t=tShd[shBack],y0=Math.floor(512*k/n),y1=Math.floor(512*(k+1)/n);t.scissorTest=true;for(let c=0;c<2;c++){t.viewport.set(c*512,0,512,512);t.scissor.set(c*512,y0,512,y1-y0);pShade.uniforms.uCas.value.copy(shC[c]);ctx.pass(pShade,t)}t.scissorTest=false};
  const readSH=now=>{if(shBusy&&!now)return;ctx.pass(pSH,tSH);const use=()=>{const H=S.uSH.value,k=[1,2/3,2/3,2/3,.25,.25,.25,.25,.25],n=[.282095,.488603,.488603,.488603,1.092548,1.092548,.315392,1.092548,.546274],get=i=>{const o=i*4;return((SHB[o]+SHB[o+1]/255+SHB[o+2]/65025)/255)*64-32};
      // a read that failed comes back as zeros, which would mean minus 32: everything in the shade would turn black. The light we have stays
      for(let c=0;c<3;c++){const v=get(c);if(!(v>-.02&&v<31))return}
      const w=now?1:.3;for(let i=0;i<9;i++)for(let c=0;c<3;c++){const v=get(i*3+c)*k[i]*n[i],a='xyz'[c];H[i][a]=mix(H[i][a],v,w)}
      // a hemisphere of even light from below: the sea
      };
    if(now){SHB.fill(0);renderer.readRenderTargetPixels(tSH,0,0,27,1,SHB);use()}else{shBusy=true;renderer.readRenderTargetPixelsAsync(tSH,0,0,27,1,SHB).then(use,()=>{}).finally(()=>shBusy=false)}};
  // light for the clouds from the sky above and the sea below, and the colour of rain and fog
  const light=()=>{const H=S.uSH.value;C.uAt.value.set(Math.max(H[0].x+H[1].x*.6,1e-4),Math.max(H[0].y+H[1].y*.6,1e-4),Math.max(H[0].z+H[1].z*.6,1e-4));
    const Es=U.uSunE.value,uy=Math.max(U.uSun.value.y,0),sh=S.uShdP.value.z,al=[mix(.030,.24,bounce),mix(.052,.42,bounce),mix(.085,.45,bounce)],AT=C.uAt.value;S.uSeaL.value.set(al[0]*(Es.x*uy*sh/Math.PI+AT.x)+AT.x*.03,al[1]*(Es.y*uy*sh/Math.PI+AT.y)+AT.y*.03,al[2]*(Es.z*uy*sh/Math.PI+AT.z)+AT.z*.03);C.uAs.value.set(...[[.030,.24,'x'],[.052,.42,'y'],[.085,.45,'z']].map(([d,l,k])=>mix(d,l,bounce*.2)*(Es[k]*uy*sh/Math.PI+AT[k])+AT[k]*.03));
    // fog in rain and cloud: what light gets through
    const lit=mix(1,W.dim,smooth(.0,.5,rainC));{const F=S.uFog.value.set(AT.x*.55+Es.x*uy*.05,AT.y*.55+Es.y*uy*.05,AT.z*.55+Es.z*uy*.05),g=F.x*.21+F.y*.72+F.z*.07;F.set(mix(g*.97,F.x,.45),mix(g,F.y,.45),mix(g*1.05,F.z,.45)).multiplyScalar(lit).addScalar(U.uWx.value.w*.3)}   // nearly grey: rain and cloud have no colour of their own
  };
  const before=dt=>{const V=view,org=ctx.org,sy=sun.y,camh=clamp(V.Y,2,12000)/1000;
    // air
    const a=C.uAtm.value.x,airNew=Math.abs(a-last.a)>a*.012||Math.abs(ha()-last.hy)>.02;if(airNew){last.a=a;last.hy=ha();ctx.pass(pTrans,tTrans);ctx.pass(pMulti,tMulti)}
    const mu=Math.max(sy,-.35);if(airNew||Math.abs(mu-last.mu)>.0006||Math.abs(camh-last.h)>.012+last.h*.02){last.mu=mu;last.h=camh;pSky.uniforms.uCamH.value=camh;pSky.uniforms.uSunMu.value=mu;S.uSkyT.value=null;ctx.pass(pSky,tSky);S.uSkyT.value=tSky.texture}
    const nk=smooth(.02,-.25,sy);S.uNight.value.set(.0011,.0017,.0032).multiplyScalar(nk);
    // where the pattern of the clouds lies under the floating origin
    C.uWo.value.set(mod(org.X-drift.X,MAPW),mod(org.Z-drift.Z,MAPW),1/MAPW,0);C.uSo.value.set(mod(org.X-drift.X,32768)/32768,mod(org.Z-drift.Z,32768)/32768);
    const nx=org.X-drift.X,nz=org.Z-drift.Z,c=.8,s=.6;for(const[o,w]of[[C.uNo.value,N3W],[C.uNdo.value,N3D]])o.set(mod((nx*c-nz*s)/w,1),mod(-boil/w,1),mod((nx*s+nz*c)/w,1));
    C.uCu.value.set(W.cu,W.base,W.top,0);C.uTw.value.set(W.tw,W.twt,W.anvil,W.twr);C.uSt.value.set(W.st,W.stb,W.stt,W.rain);C.uCi.value.set(W.ci,9500,mod(org.X-drift.X*1.8,65536)/65536,mod(org.Z-drift.Z*1.8,65536)/65536);
    C.uLean.value.set(-Math.sin(W.from+2.6)*.16,Math.cos(W.from+2.6)*.16);{const A=W.from+Math.PI,dx=Math.sin(A),dz=-Math.cos(A);C.uSq.value.set(dx,dz,front.pos-(org.X*dx+org.Z*dz),W.sq)}
    const top=Math.max(W.base+W.top+350,W.tw>-4000?W.base+W.twt+200:0,W.st>.05?W.stb+W.stt+200:0,W.sq>.01?W.base+W.twt+200:0),bot=W.twr>.02||W.rain>.02||W.sq>.01?0:Math.min(W.base-20,W.st>.05?W.stb-W.stt*.25-60:1e9);const floor=Math.min(W.base-20,W.st>.05?W.stb-W.stt*.25-60:1e9,W.sq>.01?W.base-265:1e9);C.uShell.value.set(bot||0,top,W.reach,floor);
    light();
    // map of the clouds: cells grow and shrink slowly
    if(cut>1||ctx.time-last.mapT>8){last.mapT=ctx.time;last.mapS=0;SD.live(ctx.time);dCu.needsUpdate=true;const n=W.from+2.6;pTall.uniforms.uDown.value.set(-Math.sin(n),Math.cos(n));if(!LITE)ctx.pass(pTall,tTall)}
    if(last.mapS<8){const n=cut>1?8:1;tMap.scissorTest=n<8;tMap.scissor.set(0,last.mapS*128,1024,128);ctx.pass(pMap,tMap);last.mapS+=n}   // an eighth of the map a frame
    // camera
    const th=Math.tan(ctx.cam.fov*RAD/2),tw=th*ctx.cam.aspect;row(RX,0).multiplyScalar(tw);row(RY,4).multiplyScalar(th);row(RF,8).negate();
    const jump=Math.hypot(V.X-prev.X,V.Y-prev.Y,V.Z-prev.Z),turn=RF.dot(prev.f);if(jump>120||turn<.9)cut=Math.max(cut,1);if(Math.abs(th-prev.ty)>.12)cut=Math.max(cut,1);
    // shade
    const hasShade=U.uSun.value.y>.0;S.uShdP.value.x=W.base*.6;S.uShdP.value.y=W.base+W.top*.8;S.uShdP.value.w=hasShade?1:0;const SN=cut>1?1:8;
    if(hasShade)for(let k=0;k<SN;k++){if(shStep===0||SN===1){for(let c=0;c<2;c++){const g=HALF[c]/256*8,cx=Math.round(V.X/g)*g,cz=Math.round(V.Z/g)*g;shC[c].set(cx-org.X,cz-org.Z,HALF[c],0);shC[c].ox=org.X;shC[c].oz=org.Z}}
      for(let c=0;c<2;c++){const q=shC[c];q.x+=q.ox-org.X;q.y+=q.oz-org.Z;q.ox=org.X;q.oz=org.Z}
      shadeSlice(SN===1?0:shStep,SN);shStep=SN===1?0:(shStep+1)%8;if(shStep===0){S.uShdT.value=tShd[shBack].texture;shNow=shBack;shBack=1-shBack;live.length=0;for(let c=0;c<2;c++)live.push({X:shC[c].x+org.X,Z:shC[c].y+org.Z,r:shC[c].z})}if(SN===8)break}
    for(let c=0;c<2;c++)if(live[c])S.uShdC.value[c].set(live[c].X-org.X,live[c].Z-org.Z,live[c].r,0);
    S.uShdP.value.z=clamp(1-wx.cover*.75-W.st*.2,.12,1);
    // reflected sky: a sixteenth of it a frame
    const doEnv=i=>{const x=[0,2,0,2,1,3,1,3,1,3,1,3,0,2,0,2][i],y=[0,2,2,0,1,3,3,1,0,2,2,0,1,3,3,1][i];pEnv.uniforms.uEnvN.value.set(x,y,Q.env,frame);S.uEnvT.value=null;ctx.pass(pEnv,tEnvS);pPoke.uniforms.uSmall.value=tEnvS.texture;pPoke.uniforms.uSub.value.set(x,y);tEnv.texture.mipmapsAutoUpdate=i===last15;ctx.pass(pPoke,tEnv);S.uEnvT.value=tEnv.texture};
    let last15=15;if(cut>1){   // after a jump nothing may be left of the old light: start in the dark, and twice, since clouds are lit by the sky and the sky has clouds in it
      const had=S.uSH.value.map(v=>v.clone());for(const v of S.uSH.value)v.set(0,0,0);for(let k=0;k<2;k++){light();for(let i=0;i<16;i++)doEnv(i);readSH(true)}const H0=S.uSH.value[0];if(!(H0.x+H0.y+H0.z>0))S.uSH.value.forEach((v,i)=>v.copy(had[i]));light()}else{last15=envStep;doEnv(envStep);envStep=(envStep+1)%16;if(++shWait>11){shWait=0;readSH(false)}}
    // clouds
    if(LITE)puffs.update(cut);else{const u=pTrace.uniforms,r=pRes.uniforms;C.uFrame.value.set(frame%64*.61803399%1,frame,0,0);u.uTs.value.copy(r.uTs.value);u.uHs.value.copy(r.uHs.value);
    r.uPX.value.copy(prev.x).divideScalar(prev.tx**2||1);r.uPY.value.copy(prev.y).divideScalar(prev.ty**2||1);r.uPF.value.copy(prev.f);r.uPD.value.set(V.X-prev.X-(drift.X-prev.dX),V.Y-prev.Y,V.Z-prev.Z-(drift.Z-prev.dZ));
    const O=[[0,0],[1,1],[1,0],[0,1]],n=cut?4:1;for(let i=0;i<n;i++){const j=O[(cut?i:frame)%4];u.uJit.value.set(j[0],j[1]);r.uJit.value.set(j[0],j[1]);ctx.pass(pTrace,tTr);
      r.uTr.value=tTr.textures[0];r.uTd&&(r.uTd.value=tTr.textures[1]);r.uHi.value=tHi[hi].texture;if(cut){r.uMixK.value.set(1,0,i?1:0,0);r.uPX.value.copy(RX).divideScalar(tw*tw);r.uPY.value.copy(RY).divideScalar(th*th);r.uPF.value.copy(RF);r.uPD.value.set(0,0,0)}else r.uMixK.value.set(.17,.04,1,1);ctx.pass(pRes,tHi[1-hi]);hi=1-hi}
    seen.uHist.value=tHi[hi].texture}
    // the sheet lies behind the aircraft and before everything else
    const ac=ctx.ac,d=ac?Math.hypot(ac.X-V.X,ac.Y-V.Y,ac.Z-V.Z):0,D=clamp((d<1500?d:0)+16,30,1500),e=ctx.cam.projectionMatrix.elements;seen.uSheet.value=(e[10]*-D+e[14])/D;sheet.visible=!LITE&&(bot===0||V.Y>bot-200);
    seen.uMoon.value.set(moon.x,moon.y,moon.z,phase);
    prev.X=V.X;prev.Y=V.Y;prev.Z=V.Z;prev.dX=drift.X;prev.dZ=drift.Z;prev.x.copy(RX);prev.y.copy(RY);prev.f.copy(RF);prev.tx=tw;prev.ty=th;cut=0;frame++};
  const live=[],ha=()=>W.ha;pRes.uniforms.uTd=val(null);
  ctx.on('before',before);
  // ---------- after the main picture: rain that falls near the camera, the aircraft inside a cloud
  const pComp=mk(CLOUD.near,{uSrc:val(null),uDep:val(null),uHist:seen.uHist,uHs:pRes.uniforms.uHs,uVel:v3(),...ray},{STEPS:1,LT:1,ENV:1},{lib:CLOUD.lib+CLOUD.seen});
  const need=()=>rainC>.01||!LITE&&(view.Y>Math.min(W.base,W.st>.05?W.stb:1e9)-150&&view.Y<C.uShell.value.y+50);
  const comp=(src,dst)=>{const u=pComp.uniforms;u.uSrc.value=src.texture;u.uDep.value=ctx.main.depthTexture;const v=ctx.ac?.v;u.uVel.value.set(v?.x||0,v?.y||0,v?.z||0);ctx.pass(pComp,dst)};

  // ---------- the traditional calendar
  const nakaiy=(day=wx.day)=>{day=mod(Math.floor(day)-1,365)+1;return NAKAIY.find(n=>n.a<=n.b?day>=n.a&&day<=n.b:day>=n.a||day<=n.b)};
  const forDay=(day=wx.day)=>{const n=nakaiy(day);if(!n)return 'fair';let x=rnd(Math.floor(day)*7919+5)();for(const[p,w]of n.wx){x-=w;if(x<0)return p}return n.wx[0][0]};
  set(wx.preset,{now:true});
  return{update,set,rainAt,cloudIn:cw,towerIn:tws,squallIn:sq,wind,nakaiy,forDay,presets:Object.keys(PRESETS).concat('golden'),list:NAKAIY,state:W,strike,sunAt,cut(){cut=2},get trace(){return pTrace},get composite(){return need()?comp:undefined}}}
