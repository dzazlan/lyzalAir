// Puddles reuse Kandu's existing noise and sky environment. No extra textures,
// geometry, render targets, reflection cameras or animation loops.
export const PUDDLES_GLSL=/*glsl*/`
uniform float uPuddle;
void wetPaving(inout Surf s,vec3 geomN,float paved){
  float level=uPuddle*paved*smoothstep(.72,.98,geomN.y)
    *smoothstep(.10,.35,s.P.y)*(1.-smoothstep(3.6,5.8,s.P.y));
  if(level<.008 || uPass!=0 || length(s.P-uCam)>260.)return;
  float close=1.-smoothstep(100.,260.,length(s.P-uCam));
  // World-anchored power-of-two texture periods survive floating-origin shifts.
  vec2 p=absXZ(s.P);
  float a=textureLod(uNoise,p/32.,0.).b;
  float b=textureLod(uNoise,p/16.,0.).r;
  float field=.80*a+.20*b;
  float edge=mix(.76,.53,level);
  float pool=smoothstep(edge,edge+.09,field)*level*close;
  // Wet asphalt has a satin sheen. Pools have a flatter surface and reflect
  // more of the existing sky; no extra environment lookup in this shader.
  float film=level*close;
  s.alb*=1.-.10*film-.23*pool;
  s.rough=mix(s.rough,min(s.rough,.24),film*.65);
  s.rough=mix(s.rough,.045,pool);
  s.N=normalize(mix(s.N,geomN,pool*.85));
  s.spec=mix(s.spec,.068,film*.65);
  s.spec=mix(s.spec,.145,pool);
}
`;

// Only inject into the two existing paved ground material families. Road/strip
// shaders contain their own scoped material layer variable, so insert within it.
export function wetGroundSource(source='',offset=0){
  if(source.includes('int L=int(vM.x+.5)') &&
     (source.includes('float px=fwidth(vO.x)+fwidth(vO.z)') || ([-1,-2,-.5].includes(offset)&&source.includes('s.emi+=L==9?')))){
    return source+'\nif(L==1||L==2||L==3){float pavement=step(vT.g*.84,vT.r)*step(abs(vT.r-vT.g),.16);wetPaving(s,N,pavement);}';
  }
  if(source.includes('float L=floor(vM.x+.5)') &&
     (source.includes('1100.,1900.,dd')||source.includes('4500.,6500.,dd'))){
    const i=source.lastIndexOf('}');
    if(i>=0)return source.slice(0,i)+'\nif(L>7.5&&L<8.5)wetPaving(s,N,1.);'+source.slice(i);
  }
  return source;
}
export function puddleStrength(weather){
  if(!weather||weather.mode==='snow')return 0;
  return Math.min(1,Math.max(0,Number(weather.wet)||0));
}
