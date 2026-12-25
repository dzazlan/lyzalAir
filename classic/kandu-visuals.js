// Visual-only adapter for the authorised Kandu assets already in this repository.
// No Kandu controller, audio, UI, simulation loop, or renderer is imported.
import {file} from '../pack.js';
import {slim} from '../lean.js';
const BASE=new URL('../',import.meta.url).href, textures=new Map();
export function packedTexture(T,path,{repeat=false,color=true,max=512}={}){
 const key=path+':'+repeat+':'+color+':'+max;
 if(textures.has(key))return textures.get(key);
 const result=(async()=>{
  const blob=await file(path,BASE);if(!blob)throw Error('Missing packed visual asset: '+path);
  const url=URL.createObjectURL(blob);
  try{
    const img=await new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=url;});
    const f=Math.min(1,max/Math.max(img.width,img.height)),cv=document.createElement('canvas');
    cv.width=Math.max(1,Math.round(img.width*f));cv.height=Math.max(1,Math.round(img.height*f));
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;
    if(color)t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;t.needsUpdate=true;return slim(t);
  }finally{URL.revokeObjectURL(url);}
 })();
 textures.set(key,result);result.catch(()=>textures.delete(key));return result;
}
export let surfaceUniforms=null;
export async function loadSurfaceTextures(T,uniforms){
 surfaceUniforms=uniforms;
 const entries=[['uKanduBed','bed'],['uKanduFoam','foam'],['uKanduGround','ground']];
 await Promise.all(entries.map(async ([k,n])=>{
  const t=await packedTexture(T,'assets/sea/'+n+'.webp',{repeat:true,color:false,max:512});
  uniforms[k].value=t;
 }));
 uniforms.uKanduVisual.value=1;
}
// The packed exterior is authored nose -Z. Classic's aircraft are nose +Z;
// rotate the actual geometry and hinge vectors by 180 degrees about Y.
const transform=(x,y,z)=>[-x,y,-z];
export function decodePart(T,metadata,buffer,part,bone){
 const n=part.nv,view=new DataView(buffer,part.v,n*24),scale=metadata.scale/32767;
 const idx=part.wide?new Uint32Array(buffer,part.i,part.ni):new Uint16Array(buffer,part.i,part.ni);
 const centre=metadata.piv?.[metadata.bones[bone]]?.[0]||[0,0,0],map=new Map(),P=[],N=[],UV=[],C=[],I=[];
 const lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
 const add=i=>{
   if(map.has(i))return map.get(i);
   const k=i*24,j=P.length/3;map.set(i,j);
   P.push(...transform(view.getInt16(k,true)*scale-centre[0],view.getInt16(k+2,true)*scale-centre[1],view.getInt16(k+4,true)*scale-centre[2]));
   N.push(...transform(view.getInt8(k+8)/127,view.getInt8(k+9)/127,view.getInt8(k+10)/127));
   UV.push(view.getUint16(k+12,true)/65535,view.getUint16(k+14,true)/65535);
   C.push(lin(view.getUint8(k+16)),lin(view.getUint8(k+17)),lin(view.getUint8(k+18)));return j;
 };
 for(let j=0;j<idx.length;j+=3){
   const a=idx[j],b=idx[j+1],c=idx[j+2];
   if(view.getUint8(a*24+19)!==bone)continue;I.push(add(a),add(b),add(c));
 }
 if(!I.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.computeBoundingSphere();return g;
}
const PIVOTS={ailL:'Aileron_L_Pivot',ailR:'Aileron_R_Pivot',flapL:'Flap_L_Pivot',flapR:'Flap_R_Pivot',vaneL:'FlapVane_L_Pivot',vaneR:'FlapVane_R_Pivot',elev:'Elevator_Pivot',etab:'ElevatorTab_Pivot',rud:'Rudder_Pivot',rtab:'RudderTab_Pivot',wrL:'WaterRudder_L_Pivot',wrR:'WaterRudder_R_Pivot',propL:'Prop_L_Pivot',propR:'Prop_R_Pivot'};
export async function loadKanduSeaplane(T,onProgress=()=>{}){
 onProgress(.05);
 const [meta,blob,a,b,liv]=await Promise.all([
  fetch(new URL('assets/plane/plane.json',BASE)).then(r=>{if(!r.ok)throw Error('Kandu metadata');return r.json();}),
  file('assets/plane/plane.bin',BASE),
  packedTexture(T,'assets/plane/a_col1.webp',{max:1024}),
  packedTexture(T,'assets/plane/b_col1.webp',{max:1024}),
  packedTexture(T,'assets/plane/livery1.webp',{color:false,max:1024})
 ]);
 if(!blob)throw Error('Kandu geometry missing');
 const buffer=await blob.arrayBuffer();onProgress(.6);
 const skin=new T.MeshStandardMaterial({name:'KanduPaint',map:a,roughness:.48,metalness:.06});
 skin.onBeforeCompile=sh=>{
  sh.uniforms.kanduLivery={value:liv};
  sh.fragmentShader='uniform sampler2D kanduLivery;\n'+sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   vec3 mask=texture2D(kanduLivery,vMapUv).rgb;
   float edge=smoothstep(.48,.52,mask.r);vec3 col=mix(vec3(.88,.91,.87),vec3(.018,.19,.24),edge);
   col=mix(col,vec3(.85,.21,.055),smoothstep(.03,.06,.5-mask.r)*(1.-smoothstep(.09,.12,.5-mask.r)));
   col=mix(col,vec3(.95),smoothstep(.50,.55,mask.b));diffuseColor.rgb*=col;`);
 };skin.customProgramCacheKey=()=> 'kandu-livery-classic-1';
 const mats={skA:skin,skB:new T.MeshStandardMaterial({name:'KanduFloatSkin',map:b,color:0xe1e6e5,roughness:.56}),det:new T.MeshStandardMaterial({name:'KanduDetails',vertexColors:true,roughness:.65}),gls:new T.MeshStandardMaterial({name:'KanduGlass',color:0x284c60,roughness:.24,metalness:.15,transparent:true,opacity:.63,depthWrite:false,side:T.DoubleSide}),cpt:new T.MeshStandardMaterial({name:'KanduCockpit',vertexColors:true,roughness:.74})};
 const scene=new T.Group(),body=new T.Group();scene.add(body);body.name='KanduBody';body.userData={water_offset_m:2.55,ground_offset_m:2.55};
 const fixed=new T.Group();fixed.name='Airframe';body.add(fixed);
 const groups=new Map([[0,fixed]]);
 const pivotFor=i=>{
  if(groups.has(i))return groups.get(i);
  const name=meta.bones[i],prop=/^b([LR])\d$/.exec(name);
  const parent=prop?pivotFor(meta.bones.indexOf('prop'+prop[1])):body;
  const g=new T.Group();g.name=PIVOTS[name]||name;
  const centre=meta.piv[name]?.[0]||[0,0,0],p=transform(...centre);
  if(prop)g.position.set(0,0,0);else g.position.set(...p);
  parent.add(g);groups.set(i,g);return g;
 };
 for(const m of meta.mesh.filter(m=>m.lod===1||m.lod===9)){
  const isCockpit=m.lod===9,metadata=isCockpit?{...meta,bones:m.bones,piv:m.piv}:meta;
  if(isCockpit){
   const cabin=new T.Group();cabin.name='Cockpit_Kandu';body.add(cabin);
   for(let i=0;i<metadata.bones.length;i++){
    const g=decodePart(T,metadata,buffer,m,i);if(!g)continue;
    const mesh=new T.Mesh(g,mats.cpt);mesh.position.set(...transform(...(metadata.piv[metadata.bones[i]]?.[0]||[0,0,0])));cabin.add(mesh);
   }
  }else for(let i=0;i<meta.bones.length;i++){
   const g=decodePart(T,meta,buffer,m,i);if(!g)continue;
   const mesh=new T.Mesh(g,mats[m.mat]);mesh.name=(meta.bones[i]==='body'?'Skin':meta.bones[i])+'_'+m.mat;
   pivotFor(i).add(mesh);
  }
 }
 const tracks=['Prop_L_Pivot','Prop_R_Pivot'].filter(n=>scene.getObjectByName(n)).map(n=>new T.NumberKeyframeTrack(n+'.rotation[z]',[0,.25,.5,.75,1],[0,Math.PI*.5,Math.PI,Math.PI*1.5,Math.PI*2]));
 onProgress(1);
 return {scene,animations:[new T.AnimationClip('PropSpin',1,tracks)],seats:[]};
}
