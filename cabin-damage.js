import * as T from './lib/three.module.min.js';

// Operates on the actual cabin and cockpit glTF surfaces, including batched
// seat rows and panels. The undamaged surfaces remain independently restorable.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function zoneWeight(z,L,key){
 const u=z/Math.max(1,L);
 return key==='nose'?clamp((u-.26)*1.5,0,1):key==='tail'?clamp((-u-.24)*1.55,0,1):Math.max(.24,1-Math.abs(u)*.68);
}
export function cabinWarp(v,key,severity,L,gear,isCockpit=false){
 const z=v.z,x=v.x,y=v.y,w=zoneWeight(z,L,key)*severity;
 if(w<.015)return v;
 const row=Math.sin(Math.floor(z*1.25+.5)*5.37),side=x<0?-1:1;
 // Crush, buckle and shear pieces of rows differently. Instrument surfaces
 // deform with the forward pressure shell instead of floating through it.
 v.z-=w*(key==='nose'?L*.105:key==='tail'?-L*.075:row*.24);
 v.x+=w*(side*.14*Math.sin(z*.72)+row*.13);v.y-=w*Math.max(.08,gear*.17)*(isCockpit?1.2:1+.26*row);
 v.x*=1-.15*w;v.y+=w*.16*Math.sin(x*4+z*2);return v;
}
export function damageCabin(P,key,severity,compact=false){
 if(!['body','nose','tail','gear'].includes(key)||severity<.18||!P.interior?.length)return 0;
 if(key==='gear'){if(severity<.72)return 0;key='body';severity*=.36;}
 const bands=P.cabinBands??={},stage=Math.min(4,Math.ceil(severity*4));
 if((bands[key]||0)>=stage)return 0;bands[key]=stage;
 P.root.updateMatrixWorld(true);const inv=P.root.matrixWorld.clone().invert(),v=new T.Vector3();let n=0,budget=compact?100000:280000;
 for(const m of P.interior){
  if(!m.isMesh||m.userData.trim||!m.geometry?.attributes.position)continue;
  const source=m.cabinSource||m.geometry,attr=source.attributes.position;
  if(attr.isInterleavedBufferAttribute||attr.count>budget)continue;
  const to=inv.clone().multiply(m.matrixWorld),back=to.clone().invert();
  let parent=m,cockpit=false;while(parent&&parent!==P.root){if(/^Cockpit/i.test(parent.name))cockpit=true;parent=parent.parent;}
  if(!m.cabinSource){
   const g=new T.BufferGeometry();for(const [k,a] of Object.entries(source.attributes))g.setAttribute(k,k==='position'||k==='normal'?a.clone():a);
   g.setIndex(source.index?.clone()||null);for(const group of source.groups)g.addGroup(group.start,group.count,group.materialIndex);
   m.cabinSource=source;m.geometry=g;
  }
  const g=m.geometry,p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(attr,i).applyMatrix4(to);
   for(const [zone,stage] of Object.entries(bands))cabinWarp(v,zone,stage/4,P.noseZ,P.gearH,cockpit);
   v.applyMatrix4(back);p.setXYZ(i,v.x,v.y,v.z);n++;
  }
  p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  if(g.boundsTree)g.boundsTree.refit();else g.computeBoundsTree?.();budget-=attr.count;
 }
 // A few actual panel/seat-surface slivers are dislodged into the cabin
 // after a severe failure. Keep them local to the aircraft and bounded.
 if(severity>.67&&!P.cabinFragments){
  const group=new T.Group();group.name='Loose interior panels';group.userData.fx=true;P.root.add(group);
  const pieces=[];let limit=compact?10:24;
  for(const m of P.interior){
   if(limit<=0||!m.cabinSource||!m.material?.isMaterial||/Livery_White|DefaultWhite/.test(m.material.name))continue;
   const geo=m.geometry,pos=geo.attributes.position,idx=geo.index,mat=inv.clone().multiply(m.matrixWorld);const count=idx?.count||pos.count;
   for(let j=0;j<count-2&&limit>0;j+=Math.max(3,Math.floor(count/9/3)*3)){
    const a=v.fromBufferAttribute(pos,idx?idx.getX(j):j).applyMatrix4(mat).clone(),b=v.fromBufferAttribute(pos,idx?idx.getX(j+1):j+1).applyMatrix4(mat).clone(),c=v.fromBufferAttribute(pos,idx?idx.getX(j+2):j+2).applyMatrix4(mat).clone();
    const center=a.clone().add(b).add(c).multiplyScalar(1/3);
    if(zoneWeight(center.z,P.noseZ,key)<.5||a.distanceTo(b)>1.2||a.distanceTo(b)<.035||center.y<-.65*P.gearH)continue;
    const pg=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([...a.sub(center).toArray(),...b.sub(center).toArray(),...c.sub(center).toArray()],3));pg.computeVertexNormals();
    const pm=new T.Mesh(pg,m.material);pm.position.copy(center);group.add(pm);
    pieces.push({mesh:pm,v:new T.Vector3(Math.sin(j)*.35,-.5,Math.cos(j)*.4),floor:center.y-Math.min(.75,P.gearH*.38),phase:j});limit--;
   }
  }
  P.cabinFragments={group,pieces};
 }
 return n;
}
export function updateCabin(P,dt,visible){
 const f=P.cabinFragments;if(!f)return;f.group.visible=visible;
 for(const e of f.pieces){if(e.v.lengthSq()<.01)continue;e.v.y-=6*dt;e.mesh.position.addScaledVector(e.v,dt);e.mesh.rotation.z+=dt*(.6+Math.sin(e.phase));
  if(e.mesh.position.y<e.floor){e.mesh.position.y=e.floor;e.v.set(0,0,0);}}
}
export function repairCabin(P){
 for(const m of P.interior||[])if(m.cabinSource){m.geometry.disposeBoundsTree?.();m.geometry.dispose();m.geometry=m.cabinSource;delete m.cabinSource;}
 if(P.cabinFragments){for(const e of P.cabinFragments.pieces)e.mesh.geometry.dispose();P.cabinFragments.group.removeFromParent();delete P.cabinFragments;}
 delete P.cabinBands;
}
