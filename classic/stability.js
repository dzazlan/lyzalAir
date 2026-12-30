// Static collision broad phase. Match the swept volume against world-space
// bounds before any aircraft probe raycasts, especially on low approaches.
export function obstacleIndex(T,meshes,cell=256){
 const bins=new Map(),spill=[],bounds=new Map(),box=new T.Box3();let count=-1;
 function refresh(){
  if(count===meshes.length)return;
  bins.clear();spill.length=0;bounds.clear();count=meshes.length;
  for(const m of meshes){
   m.updateWorldMatrix(true,false);box.setFromObject(m);
   if(box.isEmpty())continue;
   const b=box.clone();bounds.set(m,b);
   const x0=Math.floor(b.min.x/cell),x1=Math.floor(b.max.x/cell),z0=Math.floor(b.min.z/cell),z1=Math.floor(b.max.z/cell);
   if((x1-x0+1)*(z1-z0+1)>128){spill.push(m);continue;}
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const key=x+','+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(m);
   }
  }
 }
 const swept=new T.Box3(),seen=new Set(),result=[];
 function query(a,b,radius){
  refresh();swept.min.copy(a).min(b).addScalar(-radius);swept.max.copy(a).max(b).addScalar(radius);
  seen.clear();result.length=0;
  const add=m=>{if(!seen.has(m)){seen.add(m);if(bounds.get(m).intersectsBox(swept))result.push(m);}};
  for(let x=Math.floor(swept.min.x/cell);x<=Math.floor(swept.max.x/cell);x++)
   for(let z=Math.floor(swept.min.z/cell);z<=Math.floor(swept.max.z/cell);z++)
    for(const m of bins.get(x+','+z)||[])add(m);
  spill.forEach(add);return result;
 }
 return {query,refresh};
}
export function tabletLimits(scale=1){
 return scale<.73?{cloud:.35,veg:'low',apt:2600,detail:2300,group:15500,planes:0,boats:2}:
 scale<.95?{cloud:.40,veg:'low',apt:4000,detail:3300,group:18500,planes:1,boats:3}:
 {cloud:.50,veg:'medium',apt:5200,detail:4500,group:22000,planes:2,boats:4};
}
