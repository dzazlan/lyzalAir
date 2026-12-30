// Street lamps after dark, as one sees them from the air: one soft dot each, all of a place in one drawing. Nothing is built before the first evening.
import * as THREE from '../lib/three.module.js';
import {COMMON} from './shaders.js';
export const dots=(list,{X:ox,Z:oz},at,up=5.8)=>{const g=new THREE.BufferGeometry(),p=[];for(const[x,z]of list)p.push(x-ox,at(x,z)+up,z-oz);g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aS',new THREE.Float32BufferAttribute(new Float32Array(list.length).fill(1),1));return g};
const {hypot,floor}=Math;
export const lampMat=U=>new THREE.ShaderMaterial({uniforms:{...U,uPx:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:COMMON+`attribute float aS;uniform float uPx;varying vec3 vL;void main(){vec3 p=position+modelMatrix[3].xyz;float d=distance(p,uCam),h=fract(sin(dot(position.xz,vec2(12.98,78.2)))*43758.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);float s=aS*340./d;gl_PointSize=uPx*clamp(s,1.7,26.);
    vL=mix(vec3(1.,.66,.30),vec3(1.,.90,.72),step(.45,h))*uNight*clamp(s/1.7,.25,1.)*exp(-d*(1.+uMist*6.)/16000.)*(.75+.25*h);}`,
  fragmentShader:`precision highp float;varying vec3 vL;void main(){float r=length(gl_PointCoord-.5)*2.,g=exp(-r*r*7.)+.35*exp(-r*r*60.);if(r>1.)discard;gl_FragColor=vec4(vL*g,1.);}`});
/** lines: lists of x,z,x,z… in world metres; step: metres from lamp to lamp; up: how high over the ground */
export function lamps(lines,step,{X:ox,Z:oz},at,up=5.5,size=1){const p=[],s=[];for(const q of lines){let left=step*.5;for(let e=0;e+3<q.length;e+=2){const x=q[e],z=q[e+1],dx=q[e+2]-x,dz=q[e+3]-z,l=hypot(dx,dz);if(l<.5)continue;let a=left;for(;a<l;a+=step){const X=x+dx*a/l,Z=z+dz*a/l,k=floor(X*.7+Z*.3)%2?1:-1;p.push(X-dz/l*2.6*k-ox,at(X,Z)+up,Z+dx/l*2.6*k-oz);s.push(size)}left=a-l}}
  if(!s.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('aS',new THREE.Float32BufferAttribute(s,1));return g}
