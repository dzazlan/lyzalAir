// Puts the classic aircraft, terminal and vehicles in the same light as the world round them:
// its sun, its sky, its haze, and their shadows on its ground. Everything classic is handed back afterwards.
export function createSceneLight(ctx){
 const T=ctx.THREE,R=ctx.renderer,S=ctx.skyU,U=ctx.U,SHADOW=1;
 // the sky as reflections and soft light. The colours come from the sky's own light, so clouds, evening and night follow by themselves.
 const sh=Array.from({length:4},()=>({value:new T.Vector3()})),sea={value:new T.Vector3()};
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,uniforms:{a:sh[0],b:sh[1],c:sh[2],d:sh[3],uSeaL:sea},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 v;uniform vec3 a,b,c,d,uSeaL;void main(){vec3 n=normalize(v);vec3 s=max(a+(b*n.y+c*n.z+d*n.x)*1.25,vec3(0.));s*=1.+.35*exp(-abs(n.y)*7.);gl_FragColor=vec4(n.y>0.?s:mix(s*.75,uSeaL,.45*min(1.,-n.y*3.)),1.);}'});
 const env=new T.Scene();env.add(new T.Mesh(new T.SphereGeometry(10,24,16),mat));
 const pm=new T.PMREMGenerator(R);let target=null,last=-1,next=0;
 const lum=v=>v.x*.2126+v.y*.7152+v.z*.0722;
 const refresh=now=>{
  const H=S.uSH.value,l=lum(H[0]);if(!(l>0))return;if(target&&(now<next||Math.abs(l-last)<last*.08+1e-4))return;next=now+4000;last=l;
  for(let i=0;i<4;i++)sh[i].value.copy(H[i]);sea.value.copy(S.uSeaL.value);
  const ac=R.autoClear,t=pm.fromScene(env,.03,.1,50);R.autoClear=ac;target?.dispose();target=t;ctx.scene.environment=t.texture;ctx.scene.environmentIntensity=1;
 };
 ctx.scene.fog=new T.FogExp2(0xffffff,.00005);
 // plain unlit pictures (signs, screens, name boards) were painted for a scene where white is 1
 const flat=new Map();let scan=0,white=1;
 const isFlat=m=>m&&m.color&&(m.isMeshBasicMaterial||m.isSpriteMaterial||m.isPointsMaterial||m.isLineBasicMaterial)&&m.blending!==T.AdditiveBlending;
 const collect=scene=>{flat.clear();scene.traverse(o=>{const m=o.material;if(!m)return;for(const x of Array.isArray(m)?m:[m])if(isFlat(x)&&!flat.has(x))flat.set(x,new T.Color());});};
 const cast=new WeakSet(),shade=root=>{if(!root||cast.has(root))return;cast.add(root);root.traverse(o=>{if(!o.isMesh)return;const m=Array.isArray(o.material)?o.material[0]:o.material;if(m&&!m.transparent&&m.visible!==false&&!m.isMeshBasicMaterial&&!m.isShaderMaterial)o.layers.enable(SHADOW);});};
 let saved=[],size=new T.Box3(),dim=new T.Vector3(),span=26,shaped=null;
 return {
  before(scene,camera,aircraft){
   const now=performance.now();refresh(now);
   const E=U.uSunE.value,H=S.uSH.value,e=Math.max(E.x,E.y,E.z,1e-6);saved=[];
   for(const o of scene.children){
    if(o.isLight&&o.layers.mask!==-1)o.layers.enableAll();   // the same lights in every pass, or each material is built once more for the shadows
    if(o.isHemisphereLight||o.isAmbientLight){saved.push([o,o.intensity]);o.intensity=0;}
    else if(o.isDirectionalLight){saved.push([o,o.intensity,o.color.clone(),o.position.clone()]);o.color.setRGB(E.x/e,E.y/e,E.z/e);o.intensity=e*Math.max(.25,S.uShdP.value.z);
     o.position.copy(o.target.position).addScaledVector(U.uSun.value,300);o.updateMatrixWorld();}
   }
   white=Math.min(6,(lum(E)*Math.max(U.uSun.value.y,0)*.8)/Math.PI+lum(H[0])+.12);
   if(!(scan++%90))collect(scene);
   for(const [m,c] of flat){c.copy(m.color);m.color.multiplyScalar(white);}
   const f=ctx.scene.fog,F=S.uFog.value;f.density=Math.min(.004,S.uAir.value.x*.55+S.uAir.value.w);f.color.setRGB(F.x,F.y,F.z);
   if(aircraft){shade(aircraft);if(shaped!==aircraft){shaped=aircraft;size.setFromObject(aircraft).getSize(dim);span=Math.min(48,Math.max(14,Math.max(dim.x,dim.z)*.56));}ctx.focus.r=span;}else ctx.focus.r=26;
  },
  shade,
  after(){for(const [o,i,c,p] of saved){o.intensity=i;if(c)o.color.copy(c);if(p){o.position.copy(p);o.updateMatrixWorld();}}saved=[];for(const [m,c] of flat)m.color.copy(c);},
  get white(){return white;}
 };
}
