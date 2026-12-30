// Lightweight original ocean shading for tablet browsers. Two scrolling,
// mipmapped spectral textures replace repetitive per-pixel analytic sine bands.
export const OCEAN_VERT = `
varying vec3 vWaterWorld;
uniform float uTime,uOverlay,uWaveGeom;
#include <fog_pars_vertex>
void main(){
  vec4 world=modelMatrix*vec4(position,1.);
  // Height and phase match the float/sea-contact model. Keep the distant
  // mesh flat and lagoon overlays underneath the shore-surf detail.
  float w=.105*sin(world.x*.055+world.z*.021+uTime*.9)+.064*sin(-world.x*.028+world.z*.066+uTime*1.25)+.031*sin(world.x*.1-world.z*.047+uTime*1.8);
  world.y+=w*uWaveGeom*(1.-uOverlay)*(1.-smoothstep(280.,1200.,length(world.xz-cameraPosition.xz)));
  vWaterWorld=world.xyz;
  vec4 mvPosition=viewMatrix*world;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}
`;
export const OCEAN_FRAG = `
varying vec3 vWaterWorld;
uniform sampler2D uWave,uMap,uKanduBed,uKanduFoam;
uniform float uKanduVisual;
uniform vec4 uBox;
uniform float uTime,uOverlay,uReal,uNight,uWaveGeom;
uniform vec3 uSun,uSunColor,uDeep,uReef,uShallow,uSky;
#include <fog_pars_fragment>
void main(){
  vec2 p=vWaterWorld.xz;
  vec3 eye=cameraPosition-vWaterWorld;
  float dist=length(eye);
  vec3 v=eye/max(dist,.01);
  vec3 mask=vec3(0.);
  if(uOverlay>.5){
    vec2 uv=vec2((p.x-uBox.x)/uBox.z,(uBox.y+p.y)/uBox.w);
    if(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))<=0.)discard;
    mask=texture2D(uMap,uv).rgb;
    if(max(max(mask.r,mask.g),mask.b)<.006)discard;
  }
  float lagoon=smoothstep(.025,.94,mask.b);
  float shelf=smoothstep(.015,.93,mask.r);
  float reef=smoothstep(.04,.52,mask.g);
  float shallows=max(shelf,reef*.4);
  // Nonparallel scrolling layers at different scales. Mipmap filtering and
  // continuous distance fading remove the hard grid/striping at the horizon.
  vec3 a=texture2D(uWave,p*.035+vec2(uTime*.005,uTime*.0027)).rgb;
  vec3 b=texture2D(uWave,vec2(p.x*.006+p.y*.014,p.y*.007-p.x*.013)+vec2(-uTime*.003,uTime*.004)).rgb;
  float nearWave=1.-smoothstep(180.,2200.,dist);
  vec2 slope=((a.rg-.5)*.42+(b.rg-.5)*.22)*nearWave*mix(1.,.38,lagoon);
  if(uWaveGeom>.5 && dist<850.){
    vec2 roll=vec2(.055,.021)*.105*cos(dot(p,vec2(.055,.021))+uTime*.9)
      +vec2(-.028,.066)*.064*cos(dot(p,vec2(-.028,.066))+uTime*1.25)
      +vec2(.1,-.047)*.031*cos(dot(p,vec2(.1,-.047))+uTime*1.8);
    slope-=roll*3.*(1.-smoothstep(160.,850.,dist));
  }
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  float macro=(a.b*.38+b.b*.62)-.5;
  vec3 col=mix(uDeep,uReef,lagoon);
  col=mix(col,uShallow,shallows*.86);
  // Broad underwater sand and reef mottling; no expensive procedural FBM.
  float seabed=texture2D(uWave,p*.0025+vec2(.24,.67)).b-.5;
  col*=1.+macro*.34*nearWave+seabed*.42*lagoon;
  if(uKanduVisual>.5){
    vec3 bed=texture2D(uKanduBed,p*.043).rgb;
    float grain=dot(bed,vec3(.333));
    float shallow=max(lagoon,shallows);
    float detail=(1.-smoothstep(160.,2400.,dist))*shallow;
    col*=mix(1.,.77+.46*grain,detail);
    float caustic=pow(max(0.,1.-abs(a.r-b.g)*7.),3.);
    col+=vec3(.07,.19,.15)*caustic*detail*(1.-uNight)*.65;
  }
  float fresnel=pow(1.-clamp(dot(n,v),0.,1.),4.);
  vec3 reflection=mix(uSky,vec3(.035,.16,.30),.30);
  col=mix(col,reflection,(.11+fresnel*.62));
  vec3 halfVector=normalize(v+uSun);
  float gloss=pow(max(dot(n,halfVector),0.),mix(40.,110.,nearWave));
  col+=uSunColor*gloss*(.09+nearWave*.40)*(1.-uNight*.9);
  float crest=.5+.5*sin(mask.r*32.+b.b*3.8-uTime*2.1);
  float foam=smoothstep(.60,.82,mask.r)*(1.-smoothstep(.92,1.,mask.r))*.60*smoothstep(.72,.98,crest)*smoothstep(.28,.65,a.b);
  if(uKanduVisual>.5){float lace=texture2D(uKanduFoam,p*.052+vec2(uTime*.012,-uTime*.006)).r;foam*=mix(.23,1.55,smoothstep(.25,.72,lace));}
  float breaks=reef*smoothstep(.64,.83,a.b)*nearWave*.12;
  col=mix(col,vec3(.69,.86,.83),clamp(foam+breaks,0.,.48));
  col*=mix(1.,.16,uNight);
  // Match the far sea to the sky and retain cloud whiteout. Unlike a hard
  // horizon stripe this is a broad, continuous distance transition.
  float haze=smoothstep(4100.,30000.,dist);
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      haze=max(haze,clamp(fogDensity*75.-.025,0.,1.)*(1.-exp(-dist*.003)));
    #endif
    col=mix(col,fogColor,haze);
  #else
    col=mix(col,uSky,haze);
  #endif
  float alpha=1.;
  if(uOverlay>.5)alpha=smoothstep(.006,.38,max(max(mask.r,mask.g),mask.b));
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
// Tileable multi-directional spectral slopes. Generated once, no asset fetch
// and no per-frame allocations; all lagoon materials share the same texture.
export function waveTexture(T,size=128){
  let seed=943;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const waves=[];
  for(let i=0;i<19;i++){
    const x=Math.floor(rand()*15)-7,y=Math.floor(rand()*15)-7;
    if(!x&&!y)continue;const mag=Math.hypot(x,y);
    waves.push([x,y,rand()*Math.PI*2,1/Math.sqrt(mag),x/mag,y/mag]);
  }
  const data=new Uint8Array(size*size*4);
  const byte=x=>Math.round(Math.max(0,Math.min(1,x))*255);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let sx=0,sy=0,ht=0;
    for(const [kx,ky,ph,amp,dx,dy] of waves){
      const a=(kx*x+ky*y)*Math.PI*2/size+ph,c=Math.cos(a)*amp;
      sx+=c*dx;sy+=c*dy;ht+=Math.sin(a)*amp;
    }
    const i=(y*size+x)*4;data[i]=byte(.5+sx*.16);data[i+1]=byte(.5+sy*.16);data[i+2]=byte(.5+ht*.13);data[i+3]=255;
  }
  const tex=new T.DataTexture(data,size,size);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
export function createOceanFactory(T,state){
  const wave=waveTexture(T);
  const visual={uKanduVisual:{value:0},uKanduBed:{value:wave},uKanduFoam:{value:wave},uKanduGround:{value:wave}};
  function material(map){
    const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),uWaveGeom:{value:1},...state,...visual,uWave:{value:wave},uMap:{value:map.tex},uBox:{value:new T.Vector4(map.x0,map.y1,map.W,map.H)},
      uOverlay:{value:map.overlay?1:0},uDeep:{value:new T.Color('#064e86')},uReef:{value:new T.Color('#02aeb5')},uShallow:{value:new T.Color('#9cf5d9') }};
    return new T.ShaderMaterial({name:'LyzalOcean52',uniforms,vertexShader:OCEAN_VERT,fragmentShader:OCEAN_FRAG,fog:true,toneMapped:false,transparent:!!map.overlay,depthWrite:!map.overlay});
  }
  return {material,wave,visual};
}

// A camera-following, nonuniform grid. Close vertices are eight metres apart;
// the ocean reaches the horizon with only a few thousand triangles.
export function oceanGrid(T,compact=false){
 const positive=[];const step=compact?16:8;
 for(let v=step;v<=240;v+=step)positive.push(v);
 for(let v=300;v<=1200;v+=compact?90:60)positive.push(v);
 positive.push(1500,2100,3200,5200,8500,15000,25000,35000);
 const axis=[...positive.map(x=>-x).reverse(),0,...positive],n=axis.length,p=[],idx=[];
 for(const z of axis)for(const x of axis)p.push(x,0,z);
 for(let z=0;z<n-1;z++)for(let x=0;x<n-1;x++){const a=z*n+x;idx.push(a,a+n,a+1,a+1,a+n,a+n+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeBoundingSphere();return g;
}
