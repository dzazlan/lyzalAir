// Low-cost local contact occlusion: replaces a full-screen SSAO/depth buffer
// on tablet GPUs. The real directional shadow remains independent.
import * as T from './lib/three.module.min.js';
export function contactOpacity(clearance,distance,night=0){
 if(clearance>12||distance>180||clearance< -1)return 0;
 return .52*(1-T.MathUtils.smoothstep(Math.max(0,clearance),1,12))*(1-T.MathUtils.smoothstep(distance,65,180))*(1-.68*night);
}
function texture(){
 const n=128,data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x+.5)/n*2-1,v=(y+.5)/n*2-1;
  // Broad, soft fuselage + underwing obscurance; disappears at the texture edges.
  const fus=Math.exp(-u*u*30-v*v*3.7),wing=Math.exp(-u*u*4.3-(v+.10)*(v+.10)*60);
  const tail=Math.exp(-u*u*21-(v+.59)*(v+.59)*80)*.35;
  const edge=(1-T.MathUtils.smoothstep(Math.abs(u),.73,1))*(1-T.MathUtils.smoothstep(Math.abs(v),.75,1));
  const i=(y*n+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*Math.min(1,(fus*.72+wing*.40+tail))*edge);
 }
 const t=new T.DataTexture(data,n,n);t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function initContactShadows({scene,groundAt}){
 const map=texture(),geometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),cache=new Map(),f=new T.Vector3();
 let enabled=true,clock=0;
 function update(dt,planes,camera,night=0){
  clock+=dt;
  for(const P of planes){
   const p=P.root.position,d=camera.position.distanceTo(p);let v=cache.get(P);
   if(!enabled||d>180||p.y>70||!P.root.visible){if(v)v.mesh.visible=false;continue;}
   if(!v){
    const material=new T.MeshBasicMaterial({color:0x171d20,map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,toneMapped:false});
    const mesh=new T.Mesh(geometry,material);mesh.name='LocalContactOcclusion';mesh.renderOrder=2;mesh.visible=false;
    scene.add(mesh);v={mesh,ground:null,x:Infinity,z:Infinity,stamp:-Infinity};cache.set(P,v);
   }
   if(clock-v.stamp>.22||Math.hypot(p.x-v.x,p.z-v.z)>2){
    v.ground=groundAt(p.x,p.z);v.stamp=clock;v.x=p.x;v.z=p.z;
   }
   const g=v.ground,clearance=p.y-(P.bellySlide?P.bellyProfile?.height||P.gearH:P.gearH||0)-g.y,alpha=g.water?0:contactOpacity(clearance,d,night);
   v.mesh.visible=alpha>.01;
   if(!v.mesh.visible)continue;
   const span=P.spec.span,length=Math.max(3,(P.noseZ||span*.5)*2);
   v.mesh.scale.set(span*1.05,1,length*1.14);
   f.set(0,0,1).applyQuaternion(P.root.quaternion);
   v.mesh.rotation.y=Math.atan2(f.x,f.z);
   v.mesh.position.set(p.x,g.y+.10,p.z);v.mesh.material.opacity=alpha;
  }
 }
 return {update,remove(P){const v=cache.get(P);if(v){v.mesh.removeFromParent();v.mesh.material.dispose();cache.delete(P);}},setEnabled(on){enabled=on;for(const v of cache.values())if(!on)v.mesh.visible=false;},dispose(){for(const v of cache.values()){v.mesh.removeFromParent();v.mesh.material.dispose();}geometry.dispose();map.dispose();cache.clear();},stats(){return {allocated:cache.size,visible:[...cache.values()].filter(v=>v.mesh.visible).length};}};
}
