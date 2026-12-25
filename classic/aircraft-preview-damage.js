import * as THREE from './lib/three.module.min.js';

const strength = {nose:20,body:38,wingL:20,wingR:20,engineL:15,engineR:15,gear:15,tail:20};
export function impactDamage(key,energy,mass) {
  const speed2 = 2*energy/mass;
  return Math.min(1,Math.max(0,(speed2-9)/(strength[key]**2-9)));
}

export function meshComponent(P,mesh) {
  for(let node=mesh;node && node!==P.root;node=node.parent){
    if(node.userData.section) return node.userData.section;
    const name=node.name;
    if(/^Gear|Wheel/i.test(name)) return 'gear';
    if(/^(Rudder|Elevator|Stabilizer|Fin_|Dorsal_Fin|Nav_Tail|APU)/i.test(name)) return 'tail';
    const side=name.match(/_([LR])\d*(?:_|$)/)?.[1];
    if(!side) continue;
    if(/^(Prop|Nacelle|Fan|Engine|Pylon)/i.test(name)) return 'engine'+side;
    if(/^(Wing|Flap|Aileron|Nav_|Slat|Spoiler)/i.test(name)) return 'wing'+side;
  }
}

// Partition indexed triangles once, before BVHs, paint and animation are set up.
export function prepareAirframe(root,span) {
  root.updateMatrixWorld(true);
  const jobs=[]; const fbox=new THREE.Box3();
  root.traverse(node=>{if(node.name==='Fuselage')fbox.union(new THREE.Box3().setFromObject(node).applyMatrix4(root.matrixWorld.clone().invert()));});
  const fLen=fbox.max.z-fbox.min.z;
  root.traverse(node=>{
    if(!['Wing','Wing_Struts','Airframe','Fuselage'].includes(node.name)) return;
    node.traverse(mesh=>{if(mesh.isMesh) jobs.push([mesh,node.name]);});
  });
  for(const [mesh,name] of jobs){
    const g=mesh.geometry, pos=g.attributes.position, indices=g.index;
    const buckets=new Map(), v=new THREE.Vector3(), p=new THREE.Vector3();
    const transform=root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    for(let i=0;i<(indices?.count??pos.count);i+=3){
      const a=indices?indices.getX(i):i,b=indices?indices.getX(i+1):i+1,c=indices?indices.getX(i+2):i+2;
      p.fromBufferAttribute(pos,a).add(v.fromBufferAttribute(pos,b)).add(v.fromBufferAttribute(pos,c)).multiplyScalar(1/3).applyMatrix4(transform);
      let key;
      if(name==='Fuselage')key=p.z>fbox.max.z-fLen*.13?'nose':p.z<fbox.min.z+fLen*.14?'tail':'body';
      else if(name==='Airframe' && (Math.abs(p.x)<span*.12 || p.z < -span*.22))key='body';
      else key=p.x>0?'wingL':'wingR';
      if(!buckets.has(key)) buckets.set(key,[]);
      buckets.get(key).push(a,b,c);
    }
    for(const [section,ids] of buckets){
      const part=mesh.clone(false);
      part.geometry=new THREE.BufferGeometry();
      for(const [k,attr] of Object.entries(g.attributes)) part.geometry.setAttribute(k,attr);
      part.geometry.setIndex(ids);
      part.userData.section=section;
      part.name=mesh.name+'_'+section;
      mesh.parent.add(part);
    }
    mesh.removeFromParent();
  }
}

// Keep a failed assembly together, with its rotation origin on the part itself.
export function breakAway(P,key,scene,filter=null){
  P.root.updateMatrixWorld(true);
  const group=new THREE.Group(), box=new THREE.Box3(), point=new THREE.Vector3();
  // Six actual surface extrema, not a sphere or an inflated shared geometry box.
  const extrema=Array.from({length:6},()=>new THREE.Vector3());
  const scores=Array(6).fill(-Infinity);
  for(const m of P.meshes){
    if(!m.visible || m.userData.damageOriginal || !(filter?filter(m):meshComponent(P,m)===key)) continue;
    const piece=new THREE.Mesh(m.geometry,m.material);
    m.matrixWorld.decompose(piece.position,piece.quaternion,piece.scale);
    piece.castShadow=true;
    const g=m.geometry;
    for(let i=0;i<(g.index?.count??g.attributes.position.count);i++){
      box.expandByPoint(point.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(m.matrixWorld));
      for(let a=0;a<3;a++){const value=point.getComponent(a);for(let sign=0;sign<2;sign++){
        const k=a*2+sign, score=sign?-value:value;
        if(score>scores[k]){scores[k]=score;extrema[k].copy(point);}
      }}
    }
    group.add(piece);
    m.userData.damageOriginal={visible:true};m.userData.replayKey=key;
    m.visible=false;
  }
  if(!group.children.length) return null;
  box.getCenter(group.position);
  for(const child of group.children) child.position.sub(group.position);
  group.userData.contactPoints=extrema.map(p=>p.sub(group.position)).filter((p,i,a)=>a.findIndex(q=>q.distanceToSquared(p)<1e-8)===i);
  group.userData.radius=Math.max(.2,box.getSize(new THREE.Vector3()).length()*.5);
  scene.add(group);
  return group;
}

export function restoreRigidParts(P){
  for(const mesh of P.meshes){if(mesh.userData.damageOriginal){
    mesh.visible=mesh.userData.damageOriginal.visible;delete mesh.userData.damageOriginal;delete mesh.userData.replayKey;
  }}
}

export function landingLoads(sink,up,pitch,belly,groundSpeed=0){
  sink=Math.max(0,sink);
  const badAttitude=Math.max(0,.85-up)*Math.min(1,groundSpeed/25);
  const noseFirst=Math.max(0,-pitch-.10);
  return {
    gear:belly?0:sink>=10?1:sink>=6?.25+.65*(sink-6)/4:0,
    nose:Math.min(1,noseFirst*(2+Math.min(2,groundSpeed/25))),
    body:sink>=20?1:Math.min(.95,(belly?.12:0)+Math.max(0,sink-10)/18+badAttitude*.7)
  };
}
export function touchdownResult(sink){
  return sink>=20?'breakup':sink>=10?'gear failure':sink>=6?'gear damage':sink>=3?'hard':sink>=1.5?'firm':'smooth';
}

// Game-tuned structural limits, not certified airframe failure data.
// The energy available for deformation in a two-body collision is
// 1/2 * reducedMass * normalClosingSpeed^2. The smaller plane receives
// the greater velocity change and usually the greater specific damage.
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
function localContact(part,m,other,closing,span){
 const relativeSize=limit((Math.max(3,span)/27)**.18*(m/21000)**.07,.65,1.45);
 const threshold=(strength[part]??strength.body)*relativeSize;
 // Equal masses retain the original threshold; a very heavy opponent
 // exposes a light plane to almost twice the equivalent specific energy.
 const eqSpeed=closing*Math.sqrt(2*other/(m+other));
 const ratio=eqSpeed/threshold;
 const damage=limit((eqSpeed**2-9)/(Math.max(4,threshold)**2-9),0,1);
 // Core, nose or overwhelming outboard impact: propagate to the fuselage.
 // A lower-energy wing/engine collision remains a local assembly failure.
 const breakup=part==='body'?ratio>=1:part==='nose'?ratio>=1.05:
   part==='gear'?ratio>=2.8:part.startsWith('engine')?ratio>=2.35:ratio>=1.85;
 const collapseGear=part==='gear'&&damage>=1;
 return {damage,ratio,eqSpeed,breakup,collapseGear};
}
export function contactLoads(a,b,m1,m2,closing,span1=27,span2=27){
 m1=Math.max(100,Number.isFinite(m1)?m1:21000);m2=Math.max(100,Number.isFinite(m2)?m2:21000);
 closing=Math.max(0,Number.isFinite(closing)?closing:0);
 const reduced=m1*m2/(m1+m2);
 const firstPlan=localContact(a,m1,m2,closing,span1),secondPlan=localContact(b,m2,m1,closing,span2);
 return {first:firstPlan.damage,second:secondPlan.damage,firstPlan,secondPlan,
  energy:.5*reduced*closing**2,impulse:1.12*reduced*closing};
}

// Sample the outer surfaces once in aircraft coordinates, including high
// wings and outboard engines. Keep only the leading point of each station.
export function airframeProbes(P){
 if(P.probes)return P.probes;
 const stations=new Map(),v=new THREE.Vector3();
 P.root.updateMatrixWorld(true);
 const inv=P.root.matrixWorld.clone().invert();
 for(const m of P.meshes){
  if(m.userData.trim||!m.geometry||m===P.stairs)continue;
  const key=meshComponent(P,m);
  if(!key||key==='body'||key==='gear')continue;
  const g=m.geometry,mat=inv.clone().multiply(m.matrixWorld);
  for(let i=0;i<(g.index?.count??g.attributes.position.count);i++){
   v.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(mat);
   const bin=key+Math.round(v.x*24/P.spec.span);
   const prev=stations.get(bin);
   if(!prev||prev[3]<v.z)stations.set(bin,[key,v.x,v.y,v.z]);
  }
 }
 const r=Math.min(P.spec.span*.035,P.gearH*.55);
 P.probes=[['nose',0,0,P.noseZ*.98],['nose',0,-r*.5,P.noseZ*.9],['nose',0,r*.5,P.noseZ*.9],
  ['body',0,0,0],['tail',0,0,-P.noseZ*.82],...stations.values()];
 return P.probes;
}
