import * as THREE from './lib/three.module.min.js';

const strength = {nose:18,body:25,wingL:10,wingR:10,engineL:13,engineR:13,gear:9,tail:11};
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
  const jobs=[];
  root.traverse(node=>{
    if(!['Wing','Wing_Struts','Airframe'].includes(node.name)) return;
    node.traverse(mesh=>{if(mesh.isMesh) jobs.push([mesh,node.name]);});
  });
  for(const [mesh,name] of jobs){
    const g=mesh.geometry, pos=g.attributes.position, indices=g.index;
    const buckets=new Map(), v=new THREE.Vector3(), p=new THREE.Vector3();
    const transform=root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    for(let i=0;i<(indices?.count??pos.count);i+=3){
      const a=indices?indices.getX(i):i,b=indices?indices.getX(i+1):i+1,c=indices?indices.getX(i+2):i+2;
      p.fromBufferAttribute(pos,a).add(v.fromBufferAttribute(pos,b)).add(v.fromBufferAttribute(pos,c)).multiplyScalar(1/3).applyMatrix4(transform);
      const key=name==='Airframe' && (Math.abs(p.x)<span*.12 || p.z < -span*.22) ? 'body' : p.x>0?'wingL':'wingR';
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
export function breakAway(P,key,scene){
  P.root.updateMatrixWorld(true);
  const group=new THREE.Group(), box=new THREE.Box3(), point=new THREE.Vector3();
  for(const m of P.meshes){
    if(!m.visible || m.userData.damageOriginal || meshComponent(P,m)!==key) continue;
    const piece=new THREE.Mesh(m.geometry,m.material);
    m.matrixWorld.decompose(piece.position,piece.quaternion,piece.scale);
    piece.castShadow=true;
    const g=m.geometry;
    for(let i=0;i<(g.index?.count??g.attributes.position.count);i++)
      box.expandByPoint(point.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(m.matrixWorld));
    group.add(piece);
    m.userData.damageOriginal={visible:true};
    m.visible=false;
  }
  if(!group.children.length) return null;
  box.getCenter(group.position);
  for(const child of group.children) child.position.sub(group.position);
  scene.add(group);
  return group;
}

export function landingLoads(sink,up,pitch,belly){
  const hard=Math.max(0,sink-3.5);
  return {
    gear:belly?0:Math.min(1,(hard/6)**2),
    nose:Math.max(0,-pitch-.12)*2,
    body:Math.min(1,(belly?.24:0)+(Math.max(0,sink-(belly?3:7))/6)**2+Math.max(0,.8-up)*2)
  };
}
