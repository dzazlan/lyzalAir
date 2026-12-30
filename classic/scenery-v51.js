import {surfaceUniforms} from './kandu-visuals.js?v=10.29.0';
// v5.1: stable landscape composition, spatial broad phase and bounded vegetation tasks.
export function flightNear(mode, distance=40, altitude=0) {
  if(mode==='wing'||mode==='tail') return .3;
  if(mode==='flyby'||mode==='tower') return 2;
  if(mode==='chase') return Math.max(.3, Math.min(altitude>200?12:2.5, distance*.12));
  return .05;
}
// Ground geometry is static. Index world-space bounds instead of testing every
// island and runway at every 120-Hz physics step. Oversized bounds go in a spill list.
export function groundIndex(THREE, meshes, cell=1024) {
  const bins=new Map(), spill=[], box=new THREE.Box3(), bounds=new Map(); let indexed=0;
  function refresh(){
    if(indexed>meshes.length){bins.clear();spill.length=0;bounds.clear();indexed=0;}
    for(;indexed<meshes.length;indexed++){
      const m=meshes[indexed];m.updateWorldMatrix(true,false);
      box.setFromObject(m);if(box.isEmpty())continue;
      const b=box.clone();bounds.set(m,b);
      const x0=Math.floor(b.min.x/cell),x1=Math.floor(b.max.x/cell),z0=Math.floor(b.min.z/cell),z1=Math.floor(b.max.z/cell);
      if((x1-x0+1)*(z1-z0+1)>512){spill.push(m);continue;}
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const key=x+','+z;let a=bins.get(key);if(!a)bins.set(key,a=[]);a.push(m);
      }
    }
  }
  function at(x,z){refresh();const result=[];for(const list of [bins.get(Math.floor(x/cell)+','+Math.floor(z/cell))||[],spill])for(const m of list){
    const b=bounds.get(m);if(x>=b.min.x-1e-3&&x<=b.max.x+1e-3&&z>=b.min.z-1e-3&&z<=b.max.z+1e-3)result.push(m);
  }return result;}
  return {at,refresh};
}
// Both masks are baked into one non-colour texture: red forest, green town.
// This replaces centimetre-separated planes with one actual ground surface.
export function airportMask(THREE,F){
  const pts=F.island, xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]), x0=Math.min(...xs)-5,y0=Math.min(...ys)-5;
  const w=Math.max(...xs)-x0+5,h=Math.max(...ys)-y0+5;
  const S=Math.max(128,Math.min(512,2**Math.ceil(Math.log2(Math.max(w,h)/5))));
  const cv=document.createElement('canvas');cv.width=cv.height=S;const c=cv.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,S,S);
  function fill(r,color){if(!r?.length)return;c.beginPath();r.forEach(([x,y],i)=>c[i?'lineTo':'moveTo']((x-x0)/w*S,(y-y0)/h*S));c.closePath();c.fillStyle=color;c.fill();}
  // Interior sand/grass transition, painted into the existing mask channel.
  // Clear runway strips remain mown grass, rather than featureless beige sand.
  fill(F.island,'#0000ff');
  c.save();c.scale(S/w,S/h);c.translate(-x0,-y0);c.beginPath();
  F.island.forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.closePath();
  c.strokeStyle='#000000';c.lineWidth=30;c.lineJoin='round';c.stroke();c.restore();
  for(const r of F.veg||[])fill(r,'#ff0000');
  fill(F.town,'#00ff00');
  const tex=new THREE.CanvasTexture(cv);tex.flipY=false;tex.colorSpace=THREE.NoColorSpace;
  return {tex,box:new THREE.Vector4(x0+F.origin_X,y0+F.origin_Y,w,h)};
}
// A reusable seamless aerial foliage tile, generated once; mottled rounded tree
// crowns with sunlit tops and shaded gaps. Not a satellite image.
export function canopyTile(THREE){
  const S=256,cv=document.createElement('canvas');cv.width=cv.height=S;const c=cv.getContext('2d');
  c.fillStyle='#35482b';c.fillRect(0,0,S,S);
  let seed=1471;const r=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<1350;i++){
    const x=r()*S,y=r()*S,rad=2.4+r()*5.8,t=r(),g=55+Math.floor(t*40),rr=28+Math.floor(t*25),b=20+Math.floor(t*15);
    for(const dx of [-S,0,S])for(const dy of [-S,0,S]){
      const px=x+dx,py=y+dy;if(px+rad<0||px-rad>S||py+rad<0||py-rad>S)continue;
      const gr=c.createRadialGradient(px-rad*.35,py-rad*.35,rad*.12,px,py,rad);
      gr.addColorStop(0,'rgb('+(rr+26)+','+(g+32)+','+(b+15)+')');gr.addColorStop(.55,'rgb('+rr+','+g+','+b+')');gr.addColorStop(1,'rgba(16,31,14,0)');
      c.fillStyle=gr;c.beginPath();c.arc(px,py,rad,0,Math.PI*2);c.fill();
    }
  }
  const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=2;return t;
}
export function paintAirportGround(THREE,m,mask,grass,sand,canopy){
  m.color.set('#ffffff');m.roughness=.96;
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,{uLandMask:{value:mask.tex},uLandBox:{value:mask.box},uLandGrass:{value:grass},uLandSand:{value:sand},uLandCanopy:{value:canopy},uKanduGround:surfaceUniforms?.uKanduGround||{value:grass},uKanduVisual:surfaceUniforms?.uKanduVisual||{value:0}});
    sh.vertexShader='varying vec3 vLandWorld;\n'+sh.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n vLandWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader=`varying vec3 vLandWorld; uniform vec4 uLandBox; uniform sampler2D uLandMask,uLandGrass,uLandSand,uLandCanopy,uKanduGround;uniform float uKanduVisual;
`+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 mapUV=(vec2(vLandWorld.x,-vLandWorld.z)-uLandBox.xy)/uLandBox.zw;
      vec3 mask=texture2D(uLandMask,mapUV).rgb;
      vec2 p=vLandWorld.xz;
      float forest=smoothstep(.08,.92,mask.r)*(1.-mask.g);
      float aerial=smoothstep(65.,320.,cameraPosition.y-vLandWorld.y);
      vec3 sand=texture2D(uLandSand,p*.34).rgb;
      vec3 grass=texture2D(uLandGrass,p*.28).rgb;
      vec3 crowns=texture2D(uLandCanopy,p*.018).rgb;
      vec3 ground=mix(grass*vec3(.8,1.24,.75),crowns*1.35,aerial*.86);
      float interior=smoothstep(.12,.85,mask.b);
      vec3 turf=mix(grass*vec3(.79,1.27,.65),vec3(.14,.36,.09),.32);
      float mowing=.95+.05*smoothstep(-.18,.18,sin(p.x*.095+p.y*.018));
      turf*=mowing*(.87+.26*texture2D(uLandCanopy,p*.003).g);
      diffuseColor.rgb=mix(mix(sand,turf,interior),ground,forest);
      diffuseColor.rgb=mix(diffuseColor.rgb,sand*vec3(.74,.75,.72),mask.g*.8);
      if(uKanduVisual>.5)diffuseColor.rgb*=mix(1.,.80+.40*texture2D(uKanduGround,p*.12).r,(1.-smoothstep(100.,1500.,length(vLandWorld-cameraPosition)))*.6);
    `);
  };m.customProgramCacheKey=()=> 'airport-ground-mask-v82';m.needsUpdate=true;
}
