import * as T from './lib/three.module.min.js';

// Keep the float draft within the Twin Otter's 40 cm immersion at rest.
export const waterHeight=(x,z,t)=>.105*Math.sin(x*.055+z*.021+t*.9)
 +.064*Math.sin(-x*.028+z*.066+t*1.25)+.031*Math.sin(x*.1-z*.047+t*1.8);
export function floatStep(state,pose,speed,dt){
 const blend=-Math.expm1(-dt*5);
 const rise=.12*Math.min(1,(speed/26)**2);
 const accel=32*(pose.heave+rise-state.y)-9*state.v;
 state.v+=accel*dt;
 state.y+=state.v*dt;
 state.roll+=(pose.roll-state.roll)*blend;
 state.pitch+=(pose.pitch-state.pitch)*blend;
 return state;
}
export function onFloats(st,ac){
 return !!(ac?.spec.sea&&st.ground&&st.surfWater&&!st.crashed);
}

// Two prop-wash trails and two diverging wave fronts. Samples stay in world
// space after emission, so the ribbons preserve turns and fade after lift-off.
export function createWake(scene,level){
 const rows=130,tracks=4;
 const geo=new T.BufferGeometry(),data=new Float32Array(rows*tracks*2*3);
 const uv=new Float32Array(rows*tracks*2*2),alpha=new Float32Array(rows*tracks*2);
 const pos=new T.BufferAttribute(data,3),tex=new T.BufferAttribute(uv,2),opacity=new T.BufferAttribute(alpha,1);
 for(const a of [pos,tex,opacity])a.setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('uv',tex);geo.setAttribute('strength',opacity);
 const indices=[];
 for(let i=0;i<rows-1;i++)for(let j=0;j<tracks;j++){
  const a=(i*tracks+j)*2,b=a+2*tracks;
  indices.push(a,b,a+1,a+1,b,b+1);
 }
 geo.setIndex(indices);
 const material=new T.ShaderMaterial({
  uniforms:{clock:{value:0}},transparent:true,side:T.DoubleSide,depthWrite:false,
  vertexShader:`attribute float strength;varying vec2 v;varying float a;
   void main(){v=uv;a=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;varying float a;uniform float clock;
   float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
    vec2 p=vec2(v.x*5.,v.y*1.25+clock*.4);
    float foam=.55*noise(p)+.3*noise(p*3.1-clock*.6)+.15*noise(p*9.);
    float edge=1.-smoothstep(.12,.99,abs(2.*v.x-1.+(foam-.5)*.62));
    float bubbles=smoothstep(.29,.75,foam);
    gl_FragColor=vec4(mix(vec3(.25,.79,.83),vec3(.98,1.,1.),bubbles),a*edge*(.15+.85*bubbles));
    #include <colorspace_fragment>
   }`
 });
 material.forceSinglePass=true;
 const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;scene.add(mesh);
 const path=[];let time=0,last=null,arc=0,segment=0;
 function clear(){path.length=0;mesh.visible=false;last=null;arc=0;segment=0}
 function update(dt,active,root,velocity){
  time+=dt;material.uniforms.clock.value=time;
  const speed=Math.hypot(velocity.x,velocity.z);
  while(path.length&&time-path.at(-1).t>5)path.pop();
  let head=null;
  if(active&&speed>1.1){
   const f=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);
   f.y=0;f.normalize();
   const p=root.position;
   const dist=last?Math.hypot(p.x-last.x,p.z-last.z):0;
   if(dist>15)clear();
   if(!last)segment++;
   head={x:p.x,z:p.z,dx:f.x,dz:f.z,speed,t:time,arc:arc+(last?dist:0),segment};
   if(!last||dist>Math.max(.32,speed*.045)){
    path.unshift(head);last=head;arc=head.arc;
    if(path.length>=rows)path.pop();
   }
  }else last=null;
  const samples=head&&last!==head?[head,...path]:path;
  mesh.visible=samples.length>1;
  if(!mesh.visible)return;
  for(let i=0;i<samples.length;i++){
   const s=samples[i],age=time-s.t,fast=Math.min(1,(s.speed-1.1)/15);
   const gap=(i&&samples[i-1].segment!==s.segment)||(samples[i+1]&&samples[i+1].segment!==s.segment);
   for(let j=0;j<tracks;j++){
    const outer=j>1,sign=j%2?1:-1;
    const spread=outer?Math.min(s.speed*.23,5.8)*age:.19*age;
    const width=outer?.26+.27*age+.32*fast:.47+.47*age+.36*fast;
    const aft=outer?.45:4.25;
    for(let k=0;k<2;k++){
     const idx=(i*tracks+j)*2+k;
     const side=sign*((outer?2.32:1.95)+spread+(k*2-1)*width);
     const x=s.x+s.dz*side-s.dx*aft,z=s.z-s.dx*side-s.dz*aft;
     pos.setXYZ(idx,x,level+.037+.012*Math.sin(time*3+s.arc),z);
     tex.setXY(idx,k,s.arc+j*27);
     opacity.setX(idx,gap?0:Math.min(1,fast*3.5)*Math.pow(1-age/5,1.6)*(outer?.85:1));
    }
   }
  }
  geo.setDrawRange(0,(samples.length-1)*tracks*6);
  pos.needsUpdate=tex.needsUpdate=opacity.needsUpdate=true;
 }
 return {update,clear,mesh};
}
