// Fixed-size instanced decals: no growing mesh list and no water marks.
export function createImpactTrails(T,scene,groundAt,compact=false){
 const capacity=compact?180:500,dim=32,data=new Uint8Array(dim*dim*4);
 for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
   const u=(x+.5)/dim*2-1,v=(y+.5)/dim*2-1;
   const edge=Math.max(0,1-Math.pow(Math.abs(u),3))*Math.max(0,1-Math.pow(Math.abs(v),6));
   const i=(y*dim+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(190*edge*(.60+.4*Math.abs(Math.sin(x*43.1+y*17.3))));
 }
 const tex=new T.DataTexture(data,dim,dim);tex.needsUpdate=true;tex.magFilter=T.LinearFilter;
 const geo=new T.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
 const mat=new T.MeshBasicMaterial({map:tex,color:0x292722,transparent:true,opacity:.7,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
 const mesh=new T.InstancedMesh(geo,mat,capacity);mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=3;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
 let next=0,previous=null,previousP=null,acc=0;
 const v=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(0,1,0),matrix=new T.Matrix4(),scale=new T.Vector3();
 function stamp(x,z,heading,width,length,color=0x292722){
   const ground=groundAt(x,z);if(ground.water)return false;
   v.set(x,ground.y+.045,z);q.setFromAxisAngle(axis,heading);scale.set(width,1,length);
   mesh.setMatrixAt(next,matrix.compose(v,q,scale));mesh.setColorAt(next,new T.Color(color));
   mesh.count=Math.min(capacity,mesh.count+1);next=(next+1)%capacity;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;return true;
 }
 function update(P,st,dt){
   if(!P||!st.ground||st.surfWater||st.crashed||(!st.bellySlide&&Math.abs(st.skid||0)<1.6&&!st.brake)){previous=null;acc=0;return;}
   const speed=Math.hypot(st.vel.x,st.vel.z);if(speed<4){previous=null;return;}
   acc+=dt;if(acc<.09)return;acc=0;
   const pos=P.root.position;if(previousP!==P){previous=null;previousP=P;}
   if(previous&&pos.distanceToSquared(previous)>1&&pos.distanceToSquared(previous)<400){
     const dx=pos.x-previous.x,dz=pos.z-previous.z,heading=Math.atan2(dx,dz),len=Math.hypot(dx,dz)+.4;
     const sx=Math.cos(heading),sz=-Math.sin(heading),track=st.bellySlide?0:P.spec.span*.11;
     for(const side of track?[-1,1]:[0])stamp((pos.x+previous.x)*.5+sx*track*side,(pos.z+previous.z)*.5+sz*track*side,heading,track?.46:Math.max(.65,P.spec.span*.038),len,track?0x999999:0xc3b19a);
   }
   previous=pos.clone();
 }
 function impact(P,st){
   if(st.surfWater||P.markedImpact)return;
   const g=groundAt(st.pos.x,st.pos.z);if(g.water||st.pos.y-g.y>P.gearH+5)return;
   P.markedImpact=stamp(st.pos.x,st.pos.z,st.yaw||0,Math.max(3,P.spec.span*.23),Math.max(5,P.noseZ*.95),0x766655);
 }
 return {mesh,capacity,stamp,update,impact,clear(){mesh.count=0;next=0;previous=null;}};
}
