// Side projection of the complete painted skin, including centerline control surfaces.
export const FIN_NODE=/^(Stabilizer_V|Rudder|Dorsal_Fin|Vertical_Stabilizer|Tail_Fin)/i;
export const BODY_NODE=/^(Fuselage|Airframe)/i;
export const under=(o,root,re)=>{for(let n=o;n&&n!==root;n=n.parent)if(re.test(n.name))return true;return false;};

export function skinAttribute(T,mesh,box,maskX=Infinity){
 const L=box.zmax-box.zmin,H=box.ymax-box.ymin,pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
 const a=new Float32Array(pos.count*4),v=new T.Vector3(),n=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(mesh.matrixWorld);
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
  const u=(box.zmax-v.z)/L,t=(box.ymax-v.y)/H;
  let side=v.x>=0?1:-1;
  // A very thin rudder can have the entire leading/trailing edge on the same
  // side of zero after Draco quantization. The outward-facing normal still
  // identifies the correct surface, including the fixed fin in a body mesh.
  if(norm&&Math.abs(v.x)<.55){n.fromBufferAttribute(norm,i).applyMatrix3(nm).normalize();if(Math.abs(n.x)>.22)side=n.x>=0?1:-1;}
  a.set([u,t,side,Math.abs(v.x)>maskX?0:1],i*4);
 }
 return new T.BufferAttribute(a,4);
}

export function liveryLandmarks(meshes,root){
 const g={ftop:1,fbot:0,finU:1,finTop:1};
 for(const o of meshes){
  const a=o.geometry.attributes.liv;if(!a||!under(o,root,BODY_NODE))continue;
  for(let i=0;i<a.count;i++)if(a.getW(i)>.5&&a.getX(i)>.3&&a.getX(i)<.55){g.ftop=Math.min(g.ftop,a.getY(i));g.fbot=Math.max(g.fbot,a.getY(i));}
 }
 if(g.ftop>=g.fbot){g.ftop=.45;g.fbot=.85;}
 for(const o of meshes){
  const a=o.geometry.attributes.liv;if(!a)continue;const fin=under(o,root,FIN_NODE);
  for(let i=0;i<a.count;i++){
   const u=a.getX(i),v=a.getY(i);
   // The original ATR/King Air models have the fixed vertical stabilizer
   // integrated into their fuselage. Use the aft upper silhouette too.
   if(a.getW(i)>.5&&u>.52&&(v<g.ftop-.012||(fin&&v<g.ftop+.025))){
    g.finU=Math.min(g.finU,u);g.finTop=Math.min(g.finTop,v);
   }
  }
 }
 if(g.finU>.97){g.finU=.8;g.finTop=Math.max(.02,g.ftop-.35);}
 g.finTop=Math.max(0,g.finTop);return g;
}

export function silhouetteTriangles(meshes,side,W,H,emit){
 for(const o of meshes){
  const a=o.geometry.attributes.liv;if(!a)continue;
  const idx=o.geometry.index,n=idx?idx.count:a.count;
  for(let i=0;i<n;i+=3){
   const verts=[0,1,2].map(k=>{const j=idx?idx.getX(i+k):i+k;return [a.getX(j),a.getY(j),a.getW(j)];});
   // Orthographic silhouette is the union of the painted surface, not a
   // selection of only triangles wholly on one side of the centerline.
   const poly=[];
   for(let j=0;j<3;j++){
    const p=verts[j],q=verts[(j+1)%3],inside=p[2]>=.5;
    if(inside)poly.push(p);
    if(inside!==(q[2]>=.5)){const t=(.5-p[2])/(q[2]-p[2]);poly.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,.5]);}
   }
   if(poly.length<3)continue;
   const points=poly.map(p=>[(side?1-p[0]:p[0])*W,Math.max(0,Math.min(1,p[1]))*H]);
   // Consistent winding makes nonzero Canvas fill a union instead of
   // cancelling overlapping front and back projected faces.
   let area=0;for(let k=0;k<points.length;k++){const p=points[k],q=points[(k+1)%points.length];area+=p[0]*q[1]-q[0]*p[1];}
   if(Math.abs(area)<1e-6)continue;if(area<0)points.reverse();emit(points);
  }
 }
}
export function drawSkinSilhouette(ctx,meshes,side,W,H){
 ctx.fillStyle='#fff';ctx.beginPath();
 silhouetteTriangles(meshes,side,W,H,points=>{points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();});
 ctx.fill();
}
