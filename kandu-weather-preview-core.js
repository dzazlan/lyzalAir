// The engine: renderer, floating origin, shared uniforms, the material everything solid is made of, shadow maps, the mirror picture for the water, loading, quality.
// Modules get all of it as ctx. What is where is told in PLAN.md, section 4.
import * as THREE from './lib/three.module.js';
import {DECL,NOISE} from './glsl/common.js';import {CHART} from './glsl/chart.js';import {SKY} from './glsl/sky.js';import {LIGHT as BASE_LIGHT} from './glsl/light.js';
import {PUDDLES_GLSL,wetGroundSource} from './weather-preview-puddles.js?v=10.1.1';
const LIGHT=BASE_LIGHT.replace('vec3 shade(Surf s){','uniform float uSnow;\nvec3 shade(Surf s){\n float snow=uSnow*smoothstep(.35,.90,s.N.y)*step(.05,s.P.y)*(1.-s.metal); s.alb=mix(s.alb,vec3(.82,.87,.92),snow*.72);')+PUDDLES_GLSL;
import {file,early} from './pack.js';import {slim} from './lean.js';import {chart} from './chart.js';import {post,COLOUR_STYLE} from './kandu-colour-preview-post.js?v=11.1.0';
const V3=THREE.Vector3,V4=THREE.Vector4,M4=THREE.Matrix4,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const LAYER={SHADOW:1,MIRROR:2};

export async function core(canvas,opt={}){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance',reversedDepthBuffer:true,preserveDrawingBuffer:!!opt.dev});
  renderer.toneMapping=THREE.NoToneMapping;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.autoClear=true;renderer.info.autoReset=false;renderer.setPixelRatio(1);
  const rev=renderer.capabilities.reversedDepthBuffer,gl=renderer.getContext();
  const coarse=matchMedia('(pointer:coarse)').matches,scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,16/9,rev?.08:.6,rev?4e5:1.6e5);scene.matrixWorldAutoUpdate=true;
  // ---------- quality. tier 0 to 3, area: pixels drawn at most. q.scale is moved by the frame rate (main.js)
  const TIERS=[{area:COLOUR_STYLE.area,samples:2,shadow:1024,casc:1,mirror:0},{area:1.9e6,samples:4,shadow:1536,casc:2,mirror:.35},{area:2.6e6,samples:4,shadow:2048,casc:2,mirror:.5},{area:4.2e6,samples:4,shadow:3072,casc:2,mirror:.75}];
  const q={tier:0,scale:1,coarse,set(t){t=clamp(t,0,3);Object.assign(q,TIERS[t],{tier:t});if(coarse&&(globalThis.devicePixelRatio||1)>=2.4&&t<3)q.area*=[.8,.68,.7][t],q.samples=Math.min(q.samples,2);   // three dots of a phone are as wide as one on a desk: fewer are enough, and the picture runs evenly
    if(coarse)q.samples=Math.min(q.samples,2);   // a tablet has little memory to spare, and its dots are fine enough
    ctx.emit('quality',t);resize()}};
  // ---------- uniforms shared by reference: setting U.x.value changes every material
  const one=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);one.needsUpdate=true;const v=(...a)=>({value:a.length===2?new THREE.Vector2(...a):a.length===3?new V3(...a):new V4(...a)});
  const U={uTime:{value:0},uRes:v(1,1),uCam:v(0,0,0),uOrg:v(0,0),uPass:{value:0},uSun:v(.5,.7,.5),uSunE:v(10,9.4,8.4),uWind:v(1,0,5,.2),uSea:v(.4,.5,0,.2),uWx:v(0,0,35,0),uSnow:{value:0},uPuddle:{value:0},uNoise:{value:null},uShadow:{value:null},uShM:{value:[new M4(),new M4()]},uShP:v(1/1024,1/1024,0,1),
    uMirror:{value:one},uMirM:{value:new M4()},uMirrorOn:{value:0},uInvVP:{value:new M4()},uVP:{value:new M4()},uZ:v(.1,1e5),uFlashLight:{value:0},uChC:{value:null},uChG:{value:null},uChW:{value:[0,1,2].map(()=>new V4(0,0,1,1))},uChO:{value:[0,1,2].map(()=>new V4())}};
  const hear={},ctx={THREE,renderer,scene,cam,U,q,rev,opt,m:{},org:{X:0,Z:0},time:0,frame:0,
    // where the camera is: world metres (doubles), its orientation, field of view in degrees (vertical). fly.js moves it
    view:{X:0,Y:60,Z:0,q:new THREE.Quaternion(),fov:55},
    on(n,f){(hear[n]??=[]).push(f);return()=>hear[n]=hear[n].filter(g=>g!==f)},emit(n,...a){for(const f of hear[n]||[])f(...a)}};
  // ---------- loading, with retries. ctx.wait: whatever has to be there before the first picture
  const load=ctx.load={asked:0,done:0,bytes:0,list:[]};
  const assetBase=new URL('./',import.meta.url).href;
  ctx.wait=p=>{load.list.push(p);return p};
  ctx.blob=async path=>{load.asked++;const k=await file(path,assetBase,n=>load.bytes+=n);if(k){load.done++;return k}for(let t=1;;t++)try{const r=(t===1&&await early(new URL(path,assetBase).href))||await fetch(new URL(path,assetBase),{cache:t>2?'reload':'default'});if(!r.ok)throw new Error(path+' answered '+r.status);const b=await r.blob();load.done++;load.bytes+=b.size;return b}catch(e){if(t>3){load.done++;throw e}await new Promise(f=>setTimeout(f,500*t))}};
  ctx.json=async p=>JSON.parse(await(await ctx.blob(p)).text());ctx.bin=async p=>(await ctx.blob(p)).arrayBuffer();
  // a picture as a texture. srgb: colours (decoded by the card), else plain numbers. the texture is usable at once and fills when the file is there
  ctx.tex=(path,{srgb=true,repeat=true,flipY=true,aniso=8,mip=true}={})=>{const t=new THREE.Texture();t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=repeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.anisotropy=Math.min(aniso,renderer.capabilities.getMaxAnisotropy());t.generateMipmaps=mip;if(!mip)t.minFilter=THREE.LinearFilter;t.flipY=false;
    t.ready=(async()=>{const b=await createImageBitmap(await ctx.blob(path),{colorSpaceConversion:'none',premultiplyAlpha:'none',imageOrientation:flipY?'flipY':'from-image'});t.image=b;t.needsUpdate=true;return slim(t)})();ctx.wait(t.ready.catch(e=>console.warn(path,e)));return t};
  // ---------- floating origin: things that stand still live in a group that remembers its place in the world
  const anchors=new Set();ctx.anchor=(X,Z,parent=scene)=>{const g=new THREE.Group();g.userData.at=[X,Z];g.position.set(X-ctx.org.X,0,Z-ctx.org.Z);anchors.add(g);parent.add(g);return g};
  ctx.free=g=>{anchors.delete(g);g.removeFromParent();g.traverse(o=>{if(!o.userData.shared)o.geometry?.dispose()})};
  const rebase=()=>{const w=ctx.view;if(Math.hypot(w.X-ctx.org.X,w.Z-ctx.org.Z)<1500)return;ctx.org.X=Math.round(w.X/512)*512;ctx.org.Z=Math.round(w.Z/512)*512;for(const g of anchors)g.position.set(g.userData.at[0]-ctx.org.X,0,g.userData.at[1]-ctx.org.Z);U.uOrg.value.set(((ctx.org.X%8192)+8192)%8192,((ctx.org.Z%8192)+8192)%8192);ctx.chart.place();ctx.emit('org')};
  ctx.local=(X,Z,out=new V3(),Y=0)=>out.set(X-ctx.org.X,Y,Z-ctx.org.Z);
  // cast: throws shade, mirror: is seen in the water close by
  ctx.flag=(o,{cast=false,mirror=false}={})=>{o.traverse(c=>{if(cast)c.layers.enable(LAYER.SHADOW);if(mirror)c.layers.enable(LAYER.MIRROR)});return o};
  // ---------- materials
  const DEFS=rev?{REVZ:1}:{},VL=DECL+NOISE+CHART+SKY,GL=VL+LIGHT;ctx.GLSL=GL;
  // a free material: your own main(), with all of the shared GLSL (in the vertex shader all but LIGHT)
  ctx.mat=({vs,fs,uniforms={},defines={},vlib=true,flib=true,...o})=>new THREE.ShaderMaterial({uniforms:{...U,...(ctx.skyU||{}),...uniforms},defines:{...DEFS,...defines},vertexShader:(vlib?VL:'')+vs,fragmentShader:(flib?GL:'')+fs,...o});
  // the standard solid material. all of it is optional:
  // map, normalMap, orm (r ambient occlusion, g roughness, b metal) textures; color, rough, metal, spec, nscale numbers; coat 0..1 lacquer; trans [r,g,b] light through leaves; cut alpha threshold; double; vcol vertex colours;
  // uv: 'vec2 expression' instead of uv; still: moves with the camera (no motion blur: the aircraft); fade [from,to] metres: dithers out with distance;
  // vhead/vtx: GLSL before main and inside it: change vec3 p (object space, after instancing it is in the parent's space as vec3 w), vec3 n. fhead/srf: change Surf s before it is lit (vUv, vO object position, vCol, vP=s.P, tx = map texel are there)
  ctx.std=(o={})=>{if(o.srf){const srf=wetGroundSource(o.srf,o.offset);if(srf!==o.srf)o={...o,srf};}const u={},D={...DEFS,...(o.defines||{})},T=(n,k,d)=>{if(o[n]){u[k]={value:o[n]};D[d]=1}};T('map','uMap','MAP');T('normalMap','uNor','NOR');T('orm','uOrm','ORM');
    const c=new THREE.Color(o.color??0xffffff);u.uColor={value:c};u.uPar=v(o.rough??.7,o.metal??0,o.spec??.04,o.nscale??1);u.uCoat={value:o.coat||0};u.uTrans={value:new V3(...(o.trans||[0,0,0]))};if(o.fade){D.FADE=1;u.uFade=v(...o.fade)}
    if(o.cut!==undefined){D.CUT=1;u.uCut={value:o.cut}}if(o.vcol)D.VCOL=1;if(o.double)D.DOUBLE=1;if(o.still)D.STILL=1;
    const m=ctx.mat({uniforms:{...u,...(o.uniforms||{})},defines:D,side:o.double?THREE.DoubleSide:o.side??THREE.FrontSide,vertexColors:!!o.vcol,transparent:!!o.transparent,depthWrite:o.depthWrite??!o.transparent,polygonOffset:!!o.offset,polygonOffsetFactor:o.offset||0,polygonOffsetUnits:o.offset||0,alphaToCoverage:o.cut!==undefined,
      vs:`varying vec3 vP,vN,vO;varying vec2 vUv;varying vec4 vCol;\n${o.vhead||''}\nvoid main(){vec3 p=position,n=normal;vUv=uv;vO=position;vCol=vec4(1.);
#ifdef VCOL
 vCol.rgb=color.rgb;
#endif
#ifdef USE_INSTANCING_COLOR
 vCol.rgb*=instanceColor.rgb;
#endif
${o.vobj||''}
#ifdef USE_INSTANCING
 vec4 h=instanceMatrix*vec4(p,1.);vec3 w=h.xyz;n=mat3(instanceMatrix)*n;
#else
 vec3 w=p;
#endif
${o.vtx||''}
 vec4 W=modelMatrix*vec4(w,1.);vP=W.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*W;}`,
      fs:`varying vec3 vP,vN,vO;varying vec2 vUv;varying vec4 vCol;uniform vec3 uColor,uTrans;uniform vec4 uPar;uniform float uCoat;
#ifdef MAP
uniform sampler2D uMap;
#endif
#ifdef NOR
uniform sampler2D uNor;
#endif
#ifdef ORM
uniform sampler2D uOrm;
#endif
#ifdef CUT
uniform float uCut;
#endif
#ifdef FADE
uniform vec2 uFade;
#endif
${o.fhead||''}
void main(){if(uPass==2&&vP.y<-.03)discard;
#ifdef FADE
 if(uPass==0&&smoothstep(uFade.x,uFade.y,distance(vP,uCam))>ign(gl_FragCoord.xy))discard;
#endif
 vec2 uv=${o.uv||'vUv'};vec4 tx=vec4(1.);
#ifdef MAP
 tx=texture(uMap,uv);
#endif
 float cov=1.;
#ifdef CUT
 cov=sat((tx.a-uCut)/max(fwidth(tx.a),1e-3)+.5);if(uPass!=0){if(tx.a<uCut)discard;}else if(cov<.02)discard;
#endif
 if(uPass==1){gl_FragColor=vec4(1.);return;}
 vec3 N=normalize(vN);
#ifdef DOUBLE
 if(!gl_FrontFacing)N=-N;
#endif
#ifdef NOR
 {vec3 t=texture(uNor,uv).xyz*2.-1.;t.xy*=uPar.w;N=bump(N,vP,uv,t);}
#endif
 Surf s=surf(vP,N,tx.rgb*uColor*vCol.rgb,uPar.x);s.metal=uPar.y;s.spec=uPar.z;s.coat=uCoat;s.trans=uTrans*tx.rgb*vCol.rgb;
#ifdef ORM
 {vec3 q=texture(uOrm,uv).rgb;s.ao=q.r;s.rough=sat(q.g*uPar.x);s.metal=q.b*max(uPar.y,step(uPar.y,0.));}
#endif
 float alpha=1.;
 ${o.srf||''}
 vec3 c=finish(shade(s),s.P);
#ifdef CUT
 gl_FragColor=vec4(c,cov);
#else
 gl_FragColor=vec4(c,${o.transparent?'alpha':`uPass==2?1.:${o.still?'0.':'1.'}`});
#endif
}`});m.blending=o.additive?THREE.AdditiveBlending:THREE.NormalBlending;
    if(o.transparent){m.blending=THREE.CustomBlending;m.blendSrc=o.additive?THREE.SrcAlphaFactor:THREE.SrcAlphaFactor;m.blendDst=o.additive?THREE.OneFactor:THREE.OneMinusSrcAlphaFactor;m.blendSrcAlpha=THREE.ZeroFactor;m.blendDstAlpha=THREE.OneFactor}
    return m};
  // ---------- noise picture: tiles, 256 px
  {const n=256,d=new Uint8Array(n*n*4),r=(s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296))(7),grid=k=>Float32Array.from({length:k*k},r),fade=t=>t*t*t*(t*(t*6-15)+10);
    const val=(k,g)=>(x,y)=>{const u=x/n*k,w=y/n*k,i=Math.floor(u),j=Math.floor(w),a=fade(u-i),b=fade(w-j),G=(p,q)=>g[((q%k+k)%k)*k+(p%k+k)%k];return (G(i,j)*(1-a)+G(i+1,j)*a)*(1-b)+(G(i,j+1)*(1-a)+G(i+1,j+1)*a)*b};
    const grad=(k,g)=>(x,y)=>{const u=x/n*k,w=y/n*k,i=Math.floor(u),j=Math.floor(w),fx=u-i,fy=w-j,a=fade(fx),b=fade(fy),G=(p,q,dx,dy)=>{const t=g[((q%k+k)%k)*k+(p%k+k)%k]*6.2832;return Math.cos(t)*dx+Math.sin(t)*dy};return (G(i,j,fx,fy)*(1-a)+G(i+1,j,fx-1,fy)*a)*(1-b)+(G(i,j+1,fx,fy-1)*(1-a)+G(i+1,j+1,fx-1,fy-1)*a)*b};
    const P=[4,8,16,32,64].map(k=>grad(k,grid(k))),S=[8,16].map(k=>val(k,grid(k))),wk=16,wp=Float32Array.from({length:wk*wk*2},r);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){const o=(y*n+x)*4;let f=0,a=.62;for(const p of P){f+=a*p(x,y);a*=.52}const u=x/n*wk,w=y/n*wk,i=Math.floor(u),j=Math.floor(w);let m=9;for(let b=-1;b<2;b++)for(let c=-1;c<2;c++){const t=(((j+b)%wk+wk)%wk*wk+((i+c)%wk+wk)%wk)*2,dx=i+c+wp[t]-u,dy=j+b+wp[t+1]-w;m=Math.min(m,dx*dx+dy*dy)}
      d[o]=clamp((f*.95+.5)*255,0,255);d[o+1]=clamp(Math.sqrt(m)*230,0,255);d[o+2]=(S[0](x,y)*.65+S[1](x,y)*.35)*255;d[o+3]=r()*255}
    const t=new THREE.DataTexture(d,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;U.uNoise.value=t}
  // ---------- pictures drawn into: main (many samples, resolved with its depth), work (one sample, after clouds)
  const HF=THREE.HalfFloatType,rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:HF,depthBuffer:false,generateMipmaps:false,...o});let W=2,H=2;
  const depthTex=(w,h)=>{const d=new THREE.DepthTexture(w,h,rev?THREE.FloatType:THREE.UnsignedIntType);d.minFilter=d.magFilter=THREE.NearestFilter;return d};
  const resize=ctx.resize=()=>{const cw=opt.w||innerWidth,ch=opt.h||innerHeight,dpr=opt.dev?1:Math.min(devicePixelRatio||1,3),k=Math.min(dpr,Math.sqrt(q.area/(cw*ch)))*q.scale,w=Math.max(2,Math.round(cw*k)&~1),h=Math.max(2,Math.round(ch*k)&~1);if(w===W&&h===H&&ctx.main?.samples===q.samples)return;W=w;H=h;renderer.setSize(W,H,false);U.uRes.value.set(W,H);
    ctx.main?.dispose();ctx.work?.dispose();ctx.main=rt(W,H,{depthBuffer:true,samples:q.samples,depthTexture:depthTex(W,H)});ctx.work=rt(W,H);cam.aspect=W/H;ctx.emit('resize',W,H)};
  // ---------- shadow maps: 0 sharp, 60 m round the aircraft (or whatever ctx.focus says), 1 wide, 500 m
  const sh={cam:[new THREE.OrthographicCamera(),new THREE.OrthographicCamera()],rt:null,half:[26,260]},bias=new M4().set(.5,0,0,.5,0,.5,0,.5,0,0,rev?1:.5,rev?0:.5,0,0,0,1);
  // a picture must not be read while it is drawn: these stand in for it meanwhile
  const noSh=(()=>{const d=new THREE.DepthTexture(1,1,rev?THREE.FloatType:THREE.UnsignedIntType);d.compareFunction=rev?THREE.GreaterEqualCompare:THREE.LessEqualCompare;const r=new THREE.WebGLRenderTarget(1,1,{depthBuffer:true,depthTexture:d});renderer.setRenderTarget(r);renderer.clear();return d})();U.uShadow.value=noSh;
  ctx.focus={X:0,Y:0,Z:0,r:26};   // middle and radius of the sharp shadow map
  const shadows=()=>{const n=U.uSunE.value.x>.02&&U.uSun.value.y>.02?q.casc:0;U.uShP.value.z=0;if(!n)return;const S=q.shadow;if(!sh.rt||sh.rt.height!==S){sh.rt?.dispose();const d=new THREE.DepthTexture(S*2,S,rev?THREE.FloatType:THREE.UnsignedIntType);d.compareFunction=rev?THREE.GreaterEqualCompare:THREE.LessEqualCompare;d.minFilter=d.magFilter=THREE.LinearFilter;sh.rt=new THREE.WebGLRenderTarget(S*2,S,{depthBuffer:true,depthTexture:d,type:THREE.UnsignedByteType,format:THREE.RedFormat});sh.d=d;sh.done=false}
    U.uShadow.value=noSh;
    U.uShP.value.set(.5/S,1/S,n,1);U.uPass.value=1;const L=U.uSun.value,f=ctx.focus;
    for(let c=0;c<n;c++){const C=sh.cam[c],r=c?sh.half[1]:f.r,cx=c?ctx.view.X:f.X,cz=c?ctx.view.Z:f.Z,cy=c?0:f.Y;C.left=C.bottom=-r;C.right=C.top=r;C.near=1;C.far=c?1400:r*6+120;C._reversedDepth=rev;C.updateProjectionMatrix();
      const P=new V3(cx-ctx.org.X,cy,cz-ctx.org.Z);C.up.set(0,1,0);C.position.copy(P).addScaledVector(L,c?700:r*3+60);C.lookAt(P);C.updateMatrixWorld();
      // hold the grid still in the world, or edges crawl
      const t=2*r/S,o=new V3(-ctx.org.X,0,-ctx.org.Z).applyMatrix4(C.matrixWorldInverse),e=C.projectionMatrix.elements;e[12]-=(o.x-Math.round(o.x/t)*t)/r;e[13]-=(o.y-Math.round(o.y/t)*t)/r;C.projectionMatrixInverse.copy(C.projectionMatrix).invert();
      U.uShM.value[c].multiplyMatrices(bias,C.projectionMatrix).multiply(C.matrixWorldInverse);C.layers.set(LAYER.SHADOW);sh.rt.viewport.set(c*S,0,S,S);sh.rt.scissor.set(c*S,0,S,S);sh.rt.scissorTest=true;renderer.setRenderTarget(sh.rt);renderer.clear(false,true,false);renderer.render(scene,C)}
    sh.done=true;U.uShadow.value=sh.d;U.uPass.value=0;U.uShP.value.z=n};
  // ---------- the mirror: what stands above the water near the camera, seen from as far below it. only while low
  const mc=new THREE.PerspectiveCamera();let mrt=null;
  const mirror=()=>{const on=q.mirror>0&&ctx.view.Y<90&&ctx.view.Y>.2;U.uMirrorOn.value=0;if(!on)return;const w=Math.max(2,Math.round(W*q.mirror)),h=Math.max(2,Math.round(H*q.mirror));if(!mrt||mrt.width!==w||mrt.height!==h){mrt?.dispose();mrt=rt(w,h,{depthBuffer:true,samples:q.tier>1?2:0})}
    U.uMirror.value=one;
    const e=new THREE.Matrix4().extractRotation(cam.matrixWorld),t=new V3(0,0,-1).applyMatrix4(e),u=new V3(0,1,0).applyMatrix4(e);mc.fov=Math.min(150,cam.fov*1.12);mc.aspect=cam.aspect;mc.near=cam.near;mc.far=3000;mc._reversedDepth=rev;mc.updateProjectionMatrix();mc.position.set(cam.position.x,-cam.position.y,cam.position.z);mc.up.set(u.x,-u.y,u.z).negate();mc.up.set(-u.x,u.y,-u.z);mc.lookAt(mc.position.x+t.x,mc.position.y-t.y,mc.position.z+t.z);mc.updateMatrixWorld();mc.layers.set(LAYER.MIRROR);
    U.uMirM.value.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);U.uPass.value=2;U.uCam.value.copy(mc.position);renderer.setRenderTarget(mrt);renderer.setClearColor(0,0);renderer.clear(true,true,false);renderer.render(scene,mc);U.uPass.value=0;U.uMirror.value=mrt.texture;U.uCam.value.copy(cam.position);U.uMirrorOn.value=1};
  // ---------- one picture
  const vp=new M4();ctx.place=()=>{rebase();const w=ctx.view;cam.position.set(w.X-ctx.org.X,w.Y,w.Z-ctx.org.Z);cam.quaternion.copy(w.q);cam.fov=w.fov;cam._reversedDepth=rev;if(w.off){const o=w.off;cam.setViewOffset(o.fullWidth,o.fullHeight,o.offsetX,o.offsetY,o.width,o.height)}else if(cam.view?.enabled){cam.clearViewOffset();cam.aspect=W/H}cam.updateProjectionMatrix();cam.updateMatrixWorld();U.uCam.value.copy(cam.position);vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);U.uVP.value.copy(vp);U.uInvVP.value.copy(vp).invert();U.uZ.value.set(cam.near,cam.far)};
  ctx.render=dt=>{renderer.info.reset();shadows();mirror();ctx.emit('before',dt);
    renderer.setRenderTarget(ctx.main);renderer.setClearColor(0,1);cam.layers.set(0);renderer.clear(true,true,false);renderer.autoClear=false;renderer.render(scene,cam);
    let src=ctx.main;if(ctx.m.sky?.composite){ctx.m.sky.composite(ctx.main,ctx.work,dt);src=ctx.work}
    ctx.post.draw(src,ctx.main.depthTexture,dt);renderer.autoClear=true;ctx.frame++};
  // a full-screen step for whoever needs one: ctx.pass(material, target)
  const tri=new THREE.BufferGeometry();tri.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const fs=new THREE.Mesh(tri),fsS=new THREE.Scene(),fsC=new THREE.OrthographicCamera(-1,1,1,-1,0,1);fs.frustumCulled=false;fsS.add(fs);
  ctx.pass=(m,target)=>{fs.material=m;renderer.setRenderTarget(target);const a=renderer.autoClear;renderer.autoClear=false;renderer.render(fsS,fsC);renderer.autoClear=a};ctx.passVS='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';ctx.rt=rt;
  q.set(opt.tier??(coarse?1:2));ctx.chart=await chart(ctx);ctx.post=post(ctx);addEventListener('resize',()=>resize());
  return ctx}

