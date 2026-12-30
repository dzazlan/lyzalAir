// Paint for the crew vans, which are built differently from the rest of the fleet.
// They take the same side pictures as every other plane; their own skin (seams, handles, worn edges) shows through the new colours.
import {skinAttribute} from './livery-geometry.js?v=6.2.0';
const chain=(m,key,f)=>{const before=m.onBeforeCompile,k0=m.customProgramCacheKey?.()||'';m.onBeforeCompile=function(sh,r){before?.call(this,sh,r);f(sh);};m.customProgramCacheKey=()=>k0+key;m.needsUpdate=true;};
const HEAD='attribute vec4 liv;\nvarying vec4 vLiv;\n';
const vert=sh=>{sh.vertexShader=HEAD+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLiv=liv;');};
const SIDE='bool lft=vLiv.z>=0.;vec2 lu=vec2(lft?vLiv.x:1.-vLiv.x,clamp(vLiv.y,.003,.997)*.5+(lft?0.:.5));vec4 lc=texture2D(livTex,lu);';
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
