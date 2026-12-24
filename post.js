// The camera: motion blur, glow, an eye that adapts, film-like tones, grain. Works on linear light.
import * as THREE from './lib/three.module.js';
export function post(ctx){
  const VS=ctx.passVS,HF=THREE.HalfFloatType,U=ctx.U,mk=(fs,u)=>new THREE.ShaderMaterial({uniforms:{uRes:U.uRes,uTime:U.uTime,...u},defines:ctx.rev?{REVZ:1}:{},vertexShader:VS,fragmentShader:'varying vec2 vUv;precision highp float;vec4 ok(vec4 c){return any(isnan(c))||any(isinf(c))?vec4(0.,0.,0.,1.):clamp(c,0.,6e4);}\n'+fs,depthTest:false,depthWrite:false}),t=()=>({value:null}),f=x=>({value:x});
  const P=ctx.P={exposure:1,bias:0,bloom:.055,blur:.5,grain:.014,vignette:.22,sat:1.06,contrast:1.0,drops:0};   // what others may turn: bias in stops, drops 0..1 water on the lens
  // motion of the picture through the camera alone. alpha of the picture is 0 where something travels with the camera
  const mb=mk(`uniform sampler2D tC,tD;uniform mat4 uInvVP,uPrev;uniform float uK;
void main(){vec4 c=ok(texture2D(tC,vUv));float d=texture2D(tD,vUv).r;
#ifdef REVZ
 vec4 h=uInvVP*vec4(vUv*2.-1.,max(d,1e-7),1.);
#else
 vec4 h=uInvVP*vec4(vUv*2.-1.,min(d,.999999)*2.-1.,1.);
#endif
 vec4 p=uPrev*(h/h.w);vec2 v=(vUv-(p.xy/p.w*.5+.5))*uK*c.a;float l=length(v);v*=min(1.,.03/max(l,1e-6));if(l<.0006){gl_FragColor=c;return;}
 float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));vec4 s=vec4(c.rgb,1.);for(int i=0;i<6;i++){vec2 q=vUv+v*((float(i)+j)/6.-.5);vec4 k=ok(texture2D(tC,q));s+=vec4(k.rgb,1.)*step(.5,k.a);}gl_FragColor=vec4(s.rgb/s.a,c.a);}`,{tC:t(),tD:t(),uInvVP:U.uInvVP,uPrev:{value:new THREE.Matrix4()},uK:f(.5)});
  const down=mk(`uniform sampler2D tC;uniform vec2 uT;uniform float uF;void main(){vec3 s=vec3(0.);float w=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 c=min(ok(texture2D(tC,vUv+vec2(x,y)*uT)).rgb,vec3(400.));float k=(x==0?2.:1.)*(y==0?2.:1.);if(uF>.5)k/=1.+max(c.r,max(c.g,c.b));s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,{tC:t(),uT:{value:new THREE.Vector2()},uF:f(0)});
  const up=mk(`uniform sampler2D tC,tB;uniform vec2 uT;void main(){vec3 s=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=texture2D(tC,vUv+vec2(x,y)*uT).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(mix(texture2D(tB,vUv).rgb,s/16.,.62),1.);}`,{tC:t(),tB:t(),uT:{value:new THREE.Vector2()}});
  // the eye: mean of the logarithm over the picture, the middle counts more, followed slowly
  const meter=mk(`uniform sampler2D tC,tP;uniform float uA;void main(){float s=0.,w=0.;for(int y=0;y<8;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/8.;float k=1.-.6*length(u-.5);vec3 c=texture2D(tC,u).rgb;s+=k*log2(max(dot(c,vec3(.2126,.7152,.0722)),1e-4));w+=k;}float e=s/w;float p=texture2D(tP,vec2(.5)).r;gl_FragColor=vec4(uA>=1.?e:mix(p,e,uA),0.,0.,1.);}`,{tC:t(),tP:t(),uA:f(1)});
  const fin=mk(`uniform sampler2D tC,tB,tE;uniform vec4 uA,uB;uniform float uTime,uDrops,uBias;uniform vec2 uRes;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// AgX tones (Troy Sobotka's curve in Benjamin Wrensch's short form): bright colours fade to white as on film, no neon
vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=m*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;return v;}
vec3 agxOut(vec3 v){const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return m*v;}
void main(){vec2 u=vUv;
 // rain on the glass
 if(uDrops>.01){for(int i=0;i<2;i++){float g=i==0?14.:26.;vec2 q=u*vec2(uRes.x/uRes.y,1.)*g;q.y+=uTime*(.25+float(i)*.12);vec2 id=floor(q);float r=h12(id+float(i)*17.);vec2 c=fract(q)-.5-.3*(vec2(h12(id+3.1),h12(id+7.7))-.5);float s=.10+.16*h12(id+1.7);float a=smoothstep(s,s*.35,length(c*vec2(1.,.8)))*step(1.-.5*uDrops,r)*(1.-fract(uTime*.13+r*7.));u-=c*a*.10;}}
 vec3 c=ok(texture2D(tC,u)).rgb,b=texture2D(tB,u).rgb;if(uB.y>0.){vec2 q=1./uRes;vec3 n=ok(texture2D(tC,u+vec2(0.,q.y))).rgb,s=ok(texture2D(tC,u-vec2(0.,q.y))).rgb,o=ok(texture2D(tC,u+vec2(q.x,0.))).rgb,w=ok(texture2D(tC,u-vec2(q.x,0.))).rgb;c=clamp(c+(c-(n+s+o+w)*.25)*uB.y,min(c,min(min(n,s),min(o,w))),max(c,max(max(n,s),max(o,w))));}   // finer edges on a picture with few dots, never brighter or darker than what is round them
 c=mix(c,b,uA.x);float e=texture2D(tE,vec2(.5)).r;float k=exp2(clamp(-e-2.05,-7.,5.)*.80+uBias+.62);c*=k;
 vec2 d=(vUv-.5)*vec2(1.,uRes.y/uRes.x*1.2);c*=1.-uA.z*smoothstep(.12,.62,dot(d,d)*2.2);
 {float m=max(c.b,1e-5),b=smoothstep(.35,.85,(c.b-c.r)/m);c.r*=1.-.32*b;c.g*=1.+.05*b;float v=smoothstep(0.,.16,(c.b-max(c.r,c.g))/m);c.r=min(c.r,mix(c.r,c.g*.97,.75*v));}   // these tones turn deep blue towards violet: the sea has to stay ink blue, and water is never redder than green
 c=agx(max(c,0.));float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.46*uA.w));l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*uB.x*1.30;c=agxOut(c);
 c+=(h12(gl_FragCoord.xy+fract(uTime)*91.)-.5)*uA.y;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`,{tC:t(),tB:t(),tE:t(),uA:{value:new THREE.Vector4()},uB:{value:new THREE.Vector4()},uDrops:f(0),uBias:f(0)});
  let mrt=null,dn=[],un=[],eye=[0,1].map(()=>new THREE.WebGLRenderTarget(1,1,{type:HF,format:THREE.RGBAFormat,depthBuffer:false})),flip=0,cut=true,fresh=true;const old=new THREE.Matrix4();let ox=0,oz=0;
  const size=(W,H)=>{mrt?.dispose();[...dn,...un].forEach(r=>r.dispose());mrt=ctx.rt(W,H);dn=[];un=[];let w=W,h=H;for(let i=0;i<6;i++){w=Math.max(2,w>>1);h=Math.max(2,h>>1);dn.push(ctx.rt(w,h));un.push(ctx.rt(w,h))}fresh=true};   // a new size is no new scene: the eye stays as it is
  ctx.on('resize',size);size(ctx.main.width,ctx.main.height);
  return{cut(){cut=true},draw(src,depth,dt){
    const mv=mb.uniforms.uPrev.value;   // the origin may have moved since the last picture
    mv.copy(old);if(ox!==ctx.org.X||oz!==ctx.org.Z){mv.multiply(new THREE.Matrix4().makeTranslation(ctx.org.X-ox,0,ctx.org.Z-oz));ox=ctx.org.X;oz=ctx.org.Z}
    let s=src;if(ctx.q.tier>0&&P.blur>0&&!cut&&!fresh){mb.uniforms.tC.value=src.texture;mb.uniforms.tD.value=depth;mb.uniforms.uK.value=P.blur*Math.min(1.5,(1/60)/Math.max(dt,1/240));ctx.pass(mb,mrt);s=mrt}old.copy(U.uVP.value);
    let a=s;dn.forEach((r,i)=>{down.uniforms.tC.value=a.texture;down.uniforms.uT.value.set(1/a.width,1/a.height);down.uniforms.uF.value=i?0:1;ctx.pass(down,r);a=r});
    for(let i=dn.length-2;i>=0;i--){up.uniforms.tC.value=(i===dn.length-2?dn[i+1]:un[i+1]).texture;up.uniforms.tB.value=dn[i].texture;const r=i===dn.length-2?dn[i+1]:un[i+1];up.uniforms.uT.value.set(1/r.width,1/r.height);ctx.pass(up,un[i])}
    meter.uniforms.tC.value=dn[3].texture;meter.uniforms.tP.value=eye[flip].texture;meter.uniforms.uA.value=cut?1:1-Math.exp(-dt*1.4);ctx.pass(meter,eye[1-flip]);flip=1-flip;
    const u=fin.uniforms;u.tC.value=s.texture;u.tB.value=un[0].texture;u.tE.value=eye[flip].texture;u.uA.value.set(P.bloom,P.grain,P.vignette,P.contrast);u.uB.value.set(P.sat,P.sharp||0,0,0);u.uDrops.value=P.drops;u.uBias.value=P.bias+Math.log2(P.exposure);ctx.pass(fin,null);cut=fresh=false}}}
