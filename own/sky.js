// The sky as things mirror it: a picture the game makes for itself when it starts.
import * as THREE from '../lib/three.module.js';

// ---------- a small picture of the sky all round: air, sun and clouds. The sea mirrors it; a softened copy (three's PMREM) lights what shines on the rider, his bar and his kite
// right, up and back of each side of a cube, as the graphics card counts them
const SIDES=[[[0,0,-1],[0,-1,0]],[[0,0,1],[0,-1,0]],[[1,0,0],[0,0,1]],[[1,0,0],[0,0,-1]],[[1,0,0],[0,-1,0]],[[-1,0,0],[0,-1,0]]],SIZE=128;
export function createMirror({R,U,clouds}){
  const cube=new THREE.WebGLCubeRenderTarget(SIZE,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,depthBuffer:false}),back=new THREE.WebGLRenderTarget(SIZE,SIZE,{type:THREE.HalfFloatType,depthBuffer:false});
  const cam=new THREE.PerspectiveCamera(90,1,1,90000),m=new THREE.Matrix4(),v=a=>new THREE.Vector3(...a),pm=new THREE.PMREMGenerator(R);let soft=null,next=0,wait=0;cam.matrixAutoUpdate=false;U.tSky.value=cube.texture;
  const side=(n,sky,eye)=>{const[r,u]=SIDES[n].map(v),b=r.clone().cross(u);cam.position.copy(eye);cam.matrix.makeBasis(r,u,b);cam.matrix.setPosition(eye);cam.matrixWorld.copy(cam.matrix);cam.matrixWorldInverse.copy(cam.matrix).invert();cam.matrixWorldAutoUpdate=false;
    const inv=U.uInv.value.clone(),was=U.tBack.value,on=U.uBack.value,old=R.getRenderTarget(),a=R.getClearAlpha(),c=R.getClearColor(new THREE.Color());R.setClearColor(0,0);
    U.uInv.value.multiplyMatrices(m.makeBasis(r,u,b),cam.projectionMatrixInverse);U.uBack.value=1;R.setRenderTarget(back);R.clear();clouds(cam);
    U.tBack.value=back.texture;U.uRaw.value=1;R.setRenderTarget(cube,n);R.render(sky,cam);
    U.uRaw.value=0;U.uInv.value.copy(inv);U.tBack.value=was;U.uBack.value=on;R.setRenderTarget(old);R.setClearColor(c,a)};
  const soften=()=>{const t=pm.fromCubemap(cube.texture,soft||undefined);if(!soft){soft=t;U.tEnv.value=t.texture}};
  return{/** all at once: a new day, new clouds */all(sky,eye){for(let n=0;n<6;n++)side(n,sky,eye);soften();next=wait=0},
    /** the clouds drift slowly: one side every half second is enough */step(sky,eye){if(++wait<30)return;wait=0;side(next,sky,eye);next=(next+1)%6}}}
/** what a shader needs to read the softened copy */
export const ENV={defines:{},glsl:`uniform samplerCube tEnv;vec3 shine(vec3 d,float rough){return textureLod(tEnv,d,rough*5.).rgb;}`};

