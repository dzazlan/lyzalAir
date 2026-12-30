// Original low-cost colour and edge pass for the Lyzal Air graphics preview.
// No bloom pyramid, motion-blur framebuffer, grain, or vignette. The world
// retains its native MSAA and the existing adaptive internal resolution.
import * as THREE from './lib/three.module.js';

export const COLOUR_STYLE=Object.freeze({sat:1.15,sharp:.20,exposure:1,bias:0,daylight:.80,area:1.18e6});

// The daytime camera is referenced to actual incident light, not to the
// proportion of ocean, runway or dark cockpit visible in the current shot.
// Keep a minimum reference so a dark scene cannot cause overexposure.
export function daylightCamera(sunY,sunEnergy,skyLight,cloudShade,night,brightness=.80){
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const t=clamp((sunY-.08)/.44,0,1);
  const weight=t*t*(3-2*t)*(1-clamp(night,0,1));
  const white=Math.max(1.5,Math.max(0,sunEnergy)*Math.max(0,sunY)*clamp(cloudShade,.70,1)/Math.PI+Math.max(0,skyLight));
  return {weight,gain:clamp(brightness,.45,1.25)/white,white};
}
export function post(ctx){
  const U=ctx.U, VS=ctx.passVS;
  const t=()=>({value:null}), f=value=>({value});
  const V='varying vec2 vUv;precision highp float;\n';
  const shader=(fs,uniforms)=>new THREE.ShaderMaterial({
    vertexShader:VS,fragmentShader:V+fs,uniforms,depthTest:false,depthWrite:false
  });
  // Preserve the API used by the sky/weather and renderer, but make the
  // costly photographic effects explicitly inactive in this style.
  const P=ctx.P={...COLOUR_STYLE,blur:0,bloom:0,grain:0,vignette:0,contrast:1,drops:0};
  const meter=shader(`uniform sampler2D tC,tP;uniform float uA;
  void main(){
    float s=0.,w=0.;
    for(int y=0;y<12;y++)for(int x=0;x<12;x++){
      vec2 u=(vec2(float(x),float(y))+.5)/12.;
      float k=1.-.5*length(u-.5);
      vec3 c=texture2D(tC,u).rgb;if(any(greaterThanEqual(floatBitsToUint(c)&uvec3(0x7fffffffu),uvec3(0x7f800000u))))continue;
      float l=clamp(dot(c,vec3(.2126,.7152,.0722)),.008,64.);
      s+=k*log2(l);w+=k;
    }
    float e=s/max(w,.001),p=texture2D(tP,vec2(.5)).r;if(!(p>-8.&&p<8.)||(floatBitsToUint(p)&0x7fffffffu)>=0x7f800000u)p=e;   // one bad picture must not darken all that follow
    gl_FragColor=vec4(uA>=.999?e:mix(p,e,uA),0.,0.,1.);
  }`,{tC:t(),tP:t(),uA:f(1)});
  const fin=shader(`uniform sampler2D tC,tE;uniform vec2 uRes;uniform float uSat,uSharp,uExposure,uBias,uDay,uDayWeight,uDayGain,uDayBrightness;
  const vec3 L=vec3(.2126,.7152,.0722);
  // Looked at as bits: isnan() may be left out by a graphics chip that calculates fast (Apple's does)
  bool bad(vec3 c){return any(greaterThanEqual(floatBitsToUint(c)&uvec3(0x7fffffffu),uvec3(0x7f800000u)));}
  vec3 safe(vec3 c){return bad(c)?vec3(0.):clamp(c,vec3(0.),vec3(60000.));}
  // a broken dot takes the colour of the good ones round it instead of black
  vec3 whole(vec2 u,vec2 q){vec3 c=texture2D(tC,u).rgb;if(!bad(c))return clamp(c,vec3(0.),vec3(60000.));vec3 s=vec3(0.);float w=0.;
    for(int r=1;r<4&&w==0.;r++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 k=texture2D(tC,u+vec2(float(x),float(y))*float(r)*q).rgb;if(!bad(k)){s+=clamp(k,vec3(0.),vec3(60000.));w+=1.;}}
    return s/max(w,1.);}
  vec3 srgb(vec3 c){
    return mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
  }
  void main(){
    vec2 u=vUv,q=1./max(uRes,vec2(2.));
    vec3 c=whole(u,q);
    if(uSharp>.001){
      vec3 n=safe(texture2D(tC,u+vec2(0.,q.y)).rgb);
      vec3 s=safe(texture2D(tC,u-vec2(0.,q.y)).rgb);
      vec3 e=safe(texture2D(tC,u+vec2(q.x,0.)).rgb);
      vec3 w=safe(texture2D(tC,u-vec2(q.x,0.)).rgb);
      vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));
      // Reduce sharpening on high-contrast silhouettes. The original MSAA
      // coverage survives, and nearby min/max prevents bright/dark halos.
      float spread=dot(hi-lo,L)/max(.06,dot(hi,L));
      float k=uSharp*(1.-.7*smoothstep(.18,.85,spread));
      c=clamp(c+(c-(n+s+e+w)*.25)*k,lo,hi);
    }
    float eye=texture2D(tE,vec2(.5)).r;
    // Use the previous adaptive exposure at night, but lock the daytime
    // exposure to the sun/sky irradiance. Looking at dark ground or the
    // cabin no longer raises the brightness of the entire image.
    float k=exp2(clamp(-eye-2.05,-7.,5.)*.72+.76+uBias-.55*(1.-uDay))*mix(1.,.67,uDay);
    // The old exposure is only a ceiling, never a source of extra daylight gain.
    // Brightness setting scales both limits, so the slider works in every scene.
    k=mix(k,min(uDayGain,k*.76*uDayBrightness/.80),uDayWeight)*uExposure;
    c*=k;
    // Map brightness without the film curve's white/grey colour wash;
    // compress highlights and scale chroma into the display gamut.
    float l=max(dot(c,L),1e-6);
    // Daylight contrast: deep but readable shadows, saturated midtones
    // and a gentle white shoulder instead of an overall pale grey lift.
    float base=mix(l/(l+.68),pow(l/(l+.77),1.11)*.985,uDay);
    float daylight=pow(l/(l+.79),1.24)*.965;
    float y=mix(base,daylight,uDayWeight);
    vec3 ch=(c/l-1.)*y*mix(1.,uSat,uDay);
    float p=max(max(ch.r,ch.g),ch.b),m=max(max(-ch.r,-ch.g),-ch.b);
    float g=min(1.,min((1.-y)/max(p,1e-5),y/max(m,1e-5)));
    vec3 rgb=clamp(vec3(y)+ch*g,0.,1.);
    gl_FragColor=vec4(clamp(srgb(rgb),0.,1.),1.);
  }`,{tC:t(),tE:t(),uRes:U.uRes,uSat:f(P.sat),uSharp:f(P.sharp),uExposure:f(1),uBias:f(0),uDay:f(1),uDayWeight:f(0),uDayGain:f(.25),uDayBrightness:f(.80)});
  // These are the only intermediate targets owned by this post module.
  const eye=[0,1].map(()=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,format:THREE.RGBAFormat,depthBuffer:false}));
  let flip=0,cut=true;
  return {cut(){cut=true},draw(src,depth,dt){
    meter.uniforms.tC.value=src.texture;meter.uniforms.tP.value=eye[flip].texture;
    meter.uniforms.uA.value=cut?1:1-Math.exp(-Math.min(.1,Math.max(0,dt||0))*.85);
    ctx.pass(meter,eye[1-flip]);flip=1-flip;
    const u=fin.uniforms;u.tC.value=src.texture;u.tE.value=eye[flip].texture;
    u.uSat.value=P.sat;u.uSharp.value=P.sharp;u.uExposure.value=P.exposure;u.uBias.value=P.bias;
    const night=Math.min(1,Math.max(0,ctx.wx?.night||0));
    u.uDay.value=1-night;
    const lum=v=>v?v.x*.2126+v.y*.7152+v.z*.0722:0;
    const h=ctx.skyU?.uSH?.value;
    const sky=lum(h?.[0])+.6*lum(h?.[1]);
    const day=daylightCamera(ctx.wx?.sun?.y??U.uSun?.value?.y??0,lum(U.uSunE?.value),sky,ctx.skyU?.uShdP?.value?.z??1,night,P.daylight);
    u.uDayWeight.value=day.weight;u.uDayGain.value=day.gain;u.uDayBrightness.value=Math.min(1.25,Math.max(.45,P.daylight));
    ctx.pass(fin,null);cut=false;
  },stats(){return {postTargets:2,postPixels:2,bloom:false,grain:false,blur:false};}};
}
