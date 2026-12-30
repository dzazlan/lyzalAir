// Grass one can see the blades of: low tufts on the ground nearest to the eye, where the map says something green grows. One drawing; nothing is made while flying high or fast.
import * as THREE from '../lib/three.module.js';
import {COMMON} from './shaders.js';
const TOWNLOOK='varying vec3 P,vN;varying vec4 vC;varying vec2 vU;';
const {floor,sin,hypot,min,cos}=Math,fr=x=>x-floor(x),h1=(i,j)=>fr(sin(i*127.1+j*311.7)*43758.5453),N=72,STEP=1.05,R=N*STEP/2;
export function createGrass({U,scene,at,origin,free=()=>true}){
  // a tuft: ten slivers leaning outward, the four in the middle bent once
  const p=[],u=[],ix=[];for(let b=0;b<11;b++){const mid=b<4,a=b*2.4+.4,l=(mid?.80:.50)+.30*fr(b*.618),r=mid?.06:.12+.22*fr(b*.37),c=cos(a),s=sin(a),w=.034+.016*fr(b*.77),k=p.length/3,o=(mid?.12:.22)+.22*fr(b*.53);
    for(const[t,e]of mid?[[0,1],[.55,.75],[1,0]]:[[0,1],[1,0]])for(const g of e?[-1,1]:[0]){const d=r+o*t*t;p.push(c*d-s*w*e*g,l*(t-.16*t*t),s*d+c*w*e*g);u.push(t,fr(b*.41))}if(mid)ix.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);else ix.push(k,k+1,k+2)}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);
  const A=new Float32Array(N*N*4),K=new Int32Array(N*N*2).fill(1<<30),I=new THREE.InstancedBufferAttribute(A,4);I.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iG',I);g.instanceCount=N*N;
  const mat=new THREE.ShaderMaterial({uniforms:U,side:THREE.DoubleSide,vertexShader:COMMON+TOWNLOOK+`attribute vec4 iG;void main(){vec3 q=vec3(iG.x,iG.y,iG.z)+modelMatrix[3].xyz;float d=distance(q.xz,uCam.xz),s=fract(iG.w)*smoothstep(${(R-1).toFixed(1)},${(R*.55).toFixed(1)},d),t=uv.x,a=fract(iG.w*91.7)*6.283,c=cos(a),n=sin(a);vec3 o=vec3(c*position.x-n*position.z,position.y,n*position.x+c*position.z)*s;
    float w=sin(uTime*2.1+dot(q.xz,vec2(.31,.23)))*.5+sin(uTime*3.7+q.x*.9+uv.y*5.)*.25+.6;o.xz+=uWdir*w*t*t*.11*uWind*s;P=q+o;vN=normalize(vec3(o.x*.5,1.,o.z*.5));float gr=floor(iG.w)/8.;vC=vec4(mix(mix(vec3(.115,.115,.038),vec3(.050,.080,.018),gr),mix(mix(vec3(.27,.26,.085),vec3(.36,.31,.14),step(.55,uv.y)),mix(vec3(.12,.19,.040),vec3(.22,.25,.070),step(.7,uv.y)),gr),t)*(.75+.5*fract(iG.w*37.3)),0.);vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(P,s<.03?-1e9:1.);if(s<.03)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader:'#define FRAG\n'+COMMON+TOWNLOOK+`void main(){vec3 a=vC.rgb;float s=cloudShade(P.xz);vec3 c=a*(uSunC*(.35+.65*uSun.y)*s+uAmb*1.15);c+=a*uDusk*vec3(.98,.47,.15)*.6;gl_FragColor=vec4(finish(haze(c,P)),1.);}`});
  const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.visible=false;m.renderOrder=1.1;scene.add(m);let ox=origin.X,oz=origin.Z,open=0,lx=0,lz=0,fast=0;
  return{mesh:m,update(cam,dt=.02){const X=cam.x+origin.X,Z=cam.z+origin.Z,m_=hypot(X-lx,Z-lz),v=m_>150?0:Math.min(140,m_/Math.max(dt,.008));/* a jump is a new place, not speed */lx=X;lz=Z;fast+=(v-fast)*.1;
    const near=cam.y<26&&fast<70;if(!near){m.visible=false;return}
    if(ox!==origin.X||oz!==origin.Z){ox=origin.X;oz=origin.Z;K.fill(1<<30)}
    const ci=floor(X/STEP),cj=floor(Z/STEP);let left=700,ch=false;
    for(let a=0;a<N;a++){const i=ci-N/2+((a-(ci-N/2))%N+N)%N;for(let b=0;b<N;b++){const j=cj-N/2+((b-(cj-N/2))%N+N)%N,k=a*N+b;if(K[k*2]===i&&K[k*2+1]===j)continue;if(left--<0){a=N;open=1;break}
      K[k*2]=i;K[k*2+1]=j;ch=true;const r=h1(i,j),x=(i+.1+.8*r)*STEP,z=(j+.1+.8*fr(r*57.3))*STEP,q=at(x,z);let s=0;if(q.y>.3&&q.sd>5&&(q.turf||0)>.12&&fr(r*913.7)<.30+q.turf&&free(x,z))s=min(.95,(.26+.42*fr(r*331.1))*(.62+.5*q.turf))+floor(q.turf*7.9);A[k*4]=x-ox;A[k*4+1]=q.y;A[k*4+2]=z-oz;A[k*4+3]=s}}
    if(ch)I.needsUpdate=true;m.visible=true},free(){scene.remove(m);g.dispose();mat.dispose()}}}
