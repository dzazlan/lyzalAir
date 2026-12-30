// Paint for two that are built differently from the rest of the fleet: the Kandu seaplane and the crew vans.
// Both take the same side pictures as every other plane; their own skin (seams, handles, worn edges) shows through the new colours.
import {skinAttribute,liveryLandmarks} from './livery-geometry.js?v=6.2.0';
const hex=c=>c||null;
const chain=(m,key,f)=>{const before=m.onBeforeCompile,k0=m.customProgramCacheKey?.()||'';m.onBeforeCompile=function(sh,r){before?.call(this,sh,r);f(sh);};m.customProgramCacheKey=()=>k0+key;m.needsUpdate=true;};
const HEAD='attribute vec4 liv;\nvarying vec4 vLiv;\n';
const vert=sh=>{sh.vertexShader=HEAD+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLiv=liv;');};
const SIDE='bool lft=vLiv.z>=0.;vec2 lu=vec2(lft?vLiv.x:1.-vLiv.x,clamp(vLiv.y,.003,.997)*.5+(lft?0.:.5));vec4 lc=texture2D(livTex,lu);';
/** The Kandu: body and fin take the side picture, wings, tail stabiliser and engines a colour each. */
export function kanduPaint(T,P,blank,picture){
 const U={tex:{value:blank},wings:{value:new T.Vector4(1,1,1,0)},hstab:{value:new T.Vector4(1,1,1,0)},engines:{value:new T.Vector4(1,1,1,0)}},skin=[],mats=new Set();P.root.updateMatrixWorld(true);
 const box={zmin:-9.85,zmax:5.95,ymin:-1.1,ymax:3.86},v=new T.Vector3();
 P.root.traverse(o=>{if(!o.isMesh||!/^Kandu(Paint|FloatSkin)$/.test(o.material?.name))return;const a=skinAttribute(T,o,box),p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);const x=Math.abs(v.x);a.setW(i,o.material.name==='KanduPaint'?(x>1.6?-.3:1):v.z<-7?-.2:v.y>.35?.4:0);}
  o.geometry.setAttribute('liv',a);mats.add(o.material);if(o.material.name==='KanduPaint'){o.userData.livMat=o.userData.plainMat=o.material;skin.push(o);}});
 for(const m of mats)chain(m,'+paint',sh=>{Object.assign(sh.uniforms,{livTex:U.tex,uWings:U.wings,uStab:U.hstab,uEng:U.engines});vert(sh);
  sh.fragmentShader='uniform sampler2D livTex;uniform vec4 uWings,uStab,uEng;\nvarying vec4 vLiv;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   {vec3 own=texture2D(map,vMapUv).rgb;float d=clamp(dot(own,vec3(.299,.587,.114))*1.12,0.,1.);
    if(vLiv.w>.5){${SIDE}diffuseColor.rgb=mix(diffuseColor.rgb,lc.rgb*d,lc.a);}
    else{vec4 c=vLiv.w>.35?uWings:vLiv.w<-.25?uEng:vLiv.w<-.1?uStab:vec4(0.);diffuseColor.rgb=mix(diffuseColor.rgb,c.rgb*d,c.a);}}`);});
 P.livU=U.tex;P.livTexOrig=blank;P.livMeshes=skin;P.livBox=box;P.livInfo=liveryLandmarks(skin,P.root);P.livInfo.low=.27; /* its windows sit high: names and stripes go below them */P.livBaseImg=null;
 P.paintParts=d=>{const c=new T.Color();for(const k of ['wings','hstab','engines']){const h=hex(d?.[k]);if(h)c.set(h);U[k].value.set(c.r,c.g,c.b,h?1:0);}};
 // what "Lyzal Air" looks like on it: the picture of the Twin Otter, which has the same shape. Fetched when somebody paints
 P.paintReady=async()=>{P.livBaseImg??=await picture('livery/TwinOtter.png').catch(()=>null);};
}
/** The crew vans: one paint for all of them. It behaves like a plane in the paint shop. */
export function vanPaint(T,van,blank,picture){
 let mesh=null,mat=null;van.model.traverse(o=>{if(o.isMesh&&o.material?.name==='Van_Livery'){mesh=o;mat=o.material;}});if(!mesh)return null;
 van.g.updateMatrixWorld(true);const inv=van.g.matrixWorld.clone().invert(),b=new T.Box3(),v=new T.Vector3(),p=mesh.geometry.attributes.position,m=new T.Matrix4().multiplyMatrices(inv,mesh.matrixWorld);for(let i=0;i<p.count;i++)b.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m));
 const box={zmin:b.min.z,zmax:b.max.z,ymin:b.min.y,ymax:b.max.y},stand={geometry:mesh.geometry,matrixWorld:m};mesh.geometry.setAttribute('liv',skinAttribute(T,stand,box));
 const U={value:blank},shade={value:blank},on={value:0};
 chain(mat,'+paint',sh=>{Object.assign(sh.uniforms,{livTex:U,uShade:shade,uOn:on});vert(sh);sh.fragmentShader='uniform sampler2D livTex,uShade;uniform float uOn;\nvarying vec4 vLiv;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  if(uOn>.5){${SIDE}float d=texture2D(uShade,vMapUv).r*1.12;diffuseColor.rgb=mix(diffuseColor.rgb,lc.rgb*d*d,lc.a);}`);});
 mesh.userData.livMat=mesh.userData.plainMat=mat;let ready=null;
 return {id:'CrewVan',modelId:'CrewVan',prop:true,van,get root(){return this.van.g;},spec:{label:'Crew van',model:'CrewVan',span:6.4,stand:'all crew vans'},livU:U,livTexOrig:blank,livMeshes:[mesh],livBox:box,livInfo:{ftop:.4,fbot:.97,finU:1.25,finTop:0},livBaseImg:null,
  paintParts(d){on.value=d?1:0;},
  paintReady(){return ready??=(async()=>{const [a,s]=await Promise.all([picture('livery/van-side.webp').catch(()=>null),new T.TextureLoader().loadAsync('livery/van-shade.webp')]);this.livBaseImg=a;s.flipY=false;s.anisotropy=4;shade.value=s;})().catch(e=>{ready=null;throw e;});}};
}
