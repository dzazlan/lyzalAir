// What world/kitesurfers.js needs from a world, given to it by ours: materials in this world's light, shadows, the wind at a place, the water's height, wakes, and things to run into.
import {slim} from '../lean.js';
import * as THREE from '../lib/three.module.js';
import {COMMON} from './shaders.js';
import {ENV} from './sky.js';import {createWash} from './chop.js';
const {sin,cos,abs,hypot}=Math,DATA=name=>new URL('data/'+name.split('/').pop(),import.meta.url);
const WIDE=[3.7,2.7,5,6.6],LONG=[13,9,19,27];   // the moored boats of town.js

const FIGURE=/*glsl*/`varying vec3 P,vN,vO;struct Stuff{vec3 alb;float ao,rough,spec;vec3 trans,bend;};`;
// a body in the sun, with light from the sky and the lagoon under him. trans: light that comes through cloth; bend: turns the surface a little, for folds and seams
const LIT=/*glsl*/`
  vec3 N=normalize(vN),V=normalize(uCam-P);if(dot(N,V)<0.)N=-N;N=normalize(N+s.bend);float sh_=cloudShade(P.xz),d=dot(N,uSun);
  vec3 c_=s.alb*(uSunC*sh_*max(d,0.)+uAmb*(.60+.40*N.y)*s.ao+vec3(.03,.11,.12)*uSunC*max(.35-N.y*.5,0.)*s.ao)+s.trans*uSunC*sh_*max(-d,0.);
  float gl=1.-s.rough,nh=max(dot(N,normalize(V+uSun)),0.),fr=pow(1.-max(dot(N,V),0.),5.);c_+=uSunC*sh_*pow(nh,mix(8.,160.,gl*gl))*mix(.02,.9,gl*gl)*step(0.,d)+shine(reflect(-V,N),clamp(s.rough,.05,1.))*(s.spec+(1.-s.spec)*fr*gl)*.8;
  gl_FragColor=vec4(finish(haze(c_,P)),1.);`;

export function createStage(world){
  const U=world.U,wind={from:Math.PI/3,ms:7,gust:.24},time={now:0},movers=new Map(),wash=createWash(),deck=new THREE.Vector2();let turn=0;
  const std=({double,uniforms={},vhead='',vobj='',vtx='',fhead='',srf=''})=>{const all={...U,...uniforms,uSea:{value:0}},side=double?THREE.DoubleSide:THREE.FrontSide,
      vert=end=>`${COMMON}${vhead}${end?'uniform float uSea;varying float vHigh;':FIGURE}void main(){vec3 p=position,n=normal;${end?'':'vO=p;'}${vobj}${end?'':vtx}vec4 w=modelMatrix*vec4(p,1.);${end||'P=w.xyz;vN=mat3(modelMatrix)*n;'}gl_Position=projectionMatrix*viewMatrix*w;}`;
    const m=new THREE.ShaderMaterial({uniforms:all,side,defines:ENV.defines,vertexShader:vert(''),fragmentShader:'#define FRAG\n'+COMMON+ENV.glsl+fhead+FIGURE+`void main(){Stuff s;s.alb=vec3(.5);s.ao=1.;s.rough=.5;s.spec=.04;s.trans=s.bend=vec3(0.);${srf}${LIT}}`});
    // his shadow: the same figure laid flat on the water along the sun's rays, once for every dot of the picture
    m.userData.shade=new THREE.ShaderMaterial({uniforms:all,side:THREE.DoubleSide,vertexShader:vert('float up=max(w.y-uSea,0.);vHigh=up;w.xz-=uSun.xz/max(uSun.y,.2)*up;w.y=uSea+.05;'),
      fragmentShader:`precision highp float;uniform vec3 uSun;varying float vHigh;void main(){gl_FragColor=vec4(mix(vec3(1.),mix(vec3(.56,.64,.70),vec3(.84,.88,.90),smoothstep(4.,18.,vHigh)),smoothstep(.05,.2,uSun.y)),1.);}`,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,stencilWrite:true,stencilRef:2,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp});return m};
  const words=/uSunE|cloudShadow|ambient\(/,more='\n#define uSunE (uSunC*PI)\n#define uNoise tClouds\nfloat cloudShadow(vec3 p){return cloudShade(p.xz);}vec3 ambient(vec3 n){return uAmb*(.6+.4*n.y);}\n',mat=({uniforms={},vs,fs,...o})=>words.test(fs)?new THREE.ShaderMaterial({uniforms:{...U,...uniforms},vertexShader:COMMON+vs.replace(/uWind\.x/g,'(uWdir.x*uWind)').replace(/uWind\.y/g,'(uWdir.y*uWind)'),fragmentShader:'#define FRAG\n'+COMMON+more+fs.replace(/void main\(\)\{/,'void main_(){')+'void main(){main_();gl_FragColor.rgb=finish(gl_FragColor.rgb);}',...o}):new THREE.ShaderMaterial({uniforms:{...U,...uniforms},vertexShader:COMMON+vs,fragmentShader:'#define FRAG\n'+COMMON+fs,...o});
  const flag=(o,{cast})=>{if(!cast||!o.material.userData.shade)return;const s=new THREE.Mesh(o.geometry,o.material.userData.shade);s.frustumCulled=false;s.matrixAutoUpdate=false;s.renderOrder=3;o.add(s)};
  const ctx={day:U,view:world.view,org:world.origin,scene:world.scene,cam:world.cam,wx:{get hour(){return world.hour??10.5},rain:0},U:{uRes:{value:deck}},get time(){return time.now},std,mat,flag,on(){},tex:async n=>{const t=new THREE.Texture(await createImageBitmap(await(await fetch(DATA(n))).blob(),{colorSpaceConversion:'none'}));t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.needsUpdate=true;return slim(t)},
    json:async n=>{const r=await fetch(DATA(n));if(!r.ok)throw Error(n+': '+r.status);return r.json()},bin:async n=>{const r=await fetch(DATA(n));if(!r.ok)throw Error(n+': '+r.status);return r.arrayBuffer()},
    /** the height of land or water at a place, whichever is higher */ground:(X,Z)=>Math.max(world.at(X,Z).y,world.height(X,Z)),
    chart:{at:(X,Z,q={})=>{const g=world.at(X,Z);q.sd=g.sd;q.depth=g.depth;q.calm=calm(g);q.y=g.y;q.veg=g.veg;return q},need:async()=>{}},
    m:{sky:{wind:(X,Y,Z,v)=>{const w=windAt(X,Z);return v.set(-sin(w.from)*w.ms,0,cos(w.from)*w.ms)}},
      sea:{height:(X,Z)=>world.height(X,Z),
        /** all that a board feels: swell, short waves, and the wakes of others. id: his own, as for wake() */
        feel:(X,Z,id)=>world.height(X,Z)+world.chop(X,Z)+wash.at(X,Z,time.now,movers.get(id)),
        wake:({X,Z,hdg,spd,id,push=.8,len,wid})=>{const k=id.split('_')[0];let m=movers.get(k);if(!m)movers.set(k,m={len:2.2,wid:.85,push:.2});Object.assign(m,{X,Z,push:.25*push,len:len||2.2,wid:wid||.8+.2*push,hdg,vx:sin(hdg)*spd,vz:-cos(hdg)*spd,turn});world.movers.add(m)}},
      isles:{hit:(X,Y,Z)=>Y<4&&world.boats.some(([x,z,a,k,size])=>{const dx=X-x,dz=Z-z;if(abs(dx)>18||abs(dz)>18)return false;const c=cos(a),s=sin(a);return abs(c*dx+s*dz)<WIDE[k]*size/2+.5&&abs(c*dz-s*dx)<LONG[k]*size/2+.4})}}};
  // Inside the ring of the atoll, or well behind the reef, one can ride; out where the ocean breaks one cannot
  function calm(g){return g.open<.5||g.e>150}
  // gusts drift down the wind and pass over one after the other, some 10 to 25 seconds apart
  function windAt(X,Z){const t=time.now,a=(X*-sin(wind.from)+Z*cos(wind.from))/90,b=(X*cos(wind.from)+Z*sin(wind.from))/140,n=.50*sin(t*.27-a+b*.7)+.32*sin(t*.61-a*1.7-b+2)+.18*sin(t*1.37-a*2.9+b*1.9+4);return{from:wind.from+.07*sin(t*.11+b)+.04*sin(t*.43-a),ms:wind.ms*(1+wind.gust*n)}}
  /** the same gusts for the sea's shader: the phases of the three waves at (X,Z), and how strong they are */
  const gusts=(X,Z)=>{const t=time.now,T=2*Math.PI,a=(X*-sin(wind.from)+Z*cos(wind.from))/90,b=(X*cos(wind.from)+Z*sin(wind.from))/140;return[(t*.27-a+b*.7)%T,(t*.61-a*1.7-b+2)%T,(t*1.37-a*2.9+b*1.9+4)%T,Math.min(1,wind.gust*7)]};
  return{ctx,wind,calm,windAt,gusts,
    /** whoever moves on the water, but for the animals themselves */
    others:()=>[...movers].filter(([k])=>!k.startsWith('life')).map(([,m])=>m),
    before(dt){time.now+=dt;turn++;world.renderer.getDrawingBufferSize(deck)},
    after(kites){for(const[k,m]of movers)if(m.turn<turn-1){world.movers.delete(m);movers.delete(k)}for(const m of world.movers)wash.leave(m,m.X,m.Z,hypot(m.vx,m.vz),m.push??1,time.now);kites.meshes?.forEach(q=>{for(const o of[q.m,q.k])o.material.uniforms.uSea.value=q.sea??0})}}}
