import * as T from './lib/three.module.min.js';
import {meshComponent} from './damage.js';

// Component-local plastic deformation. Positions are computed from the intact
// mesh, not repeatedly bent; UVs, indices and paint attributes remain intact.
// A bounded number of severity bands avoids per-physics-step geometry uploads.
export function bendPoint(p,key,s,span,length,gear){
 const half=Math.max(1,span*.5),len=Math.max(1,length),x=p.x,y=p.y,z=p.z;
 const f=Math.min(1,Math.max(0,Math.abs(x)/half)),sign=x<0?-1:1;
 if(key.startsWith('wing')){
   const k=s*f*f;
   p.y+=half*.21*k; p.z-=half*.12*k; p.x-=sign*half*.06*k;
   p.y+=(z/len)*half*.07*s*f;
 }else if(key==='gear'){
   const k=Math.min(1,Math.max(0,-y/Math.max(.5,gear)));
   p.y+=gear*.8*s*k; p.z-=gear*.56*s*k; p.x+=sign*gear*.22*s*k;
 }else if(key==='nose'){
   const k=s*Math.max(0,Math.min(1,(z/len-.55)/.45));
   p.z-=len*.19*k; p.y+=len*.06*k*Math.cos(x*2.7); p.x*=1-.16*k;
 }else if(key==='tail'){
   const k=s*Math.max(.2,Math.min(1,-z/len));
   p.x+=len*.09*k*Math.max(.25,Math.abs(y)/Math.max(1,gear*2));
   p.y-=len*.04*k; p.z+=len*.045*k;
 }else if(key.startsWith('engine')){
   p.y-=gear*.35*s; p.z-=gear*.62*s; p.x+=sign*gear*.18*s;
 }else if(key==='body'){
   const k=s*(.5+.5*Math.sin(z*1.25+.3));
   p.x*=1-.18*k; p.y*=1-.22*k; p.y-=len*.035*s*Math.sin(z*.52);
 }
 return p;
}
export function deformStructure(P,key,severity,compact=false){
 if(severity<.12)return 0;
 const steps=compact?4:6,band=Math.min(steps,Math.ceil(severity*steps));
 P.structuralBands??={};
 if((P.structuralBands[key]||0)>=band)return 0;
 P.structuralBands[key]=band;
 P.root.updateMatrixWorld(true);
 const inv=P.root.matrixWorld.clone().invert(),v=new T.Vector3();let count=0;
 for(const m of P.meshes){
   if(!m.isMesh||m.userData.trim||m.userData.damageOriginal||meshComponent(P,m)!==key)continue;
   const source=m.structuralOriginal||m.geometry,attr=source.attributes.position;
   if(!attr||attr.isInterleavedBufferAttribute)continue;
   // The section partitions may share attributes. Never modify shared source.
   if(!m.structuralOriginal){
     const g=new T.BufferGeometry();
     for(const [name,a] of Object.entries(source.attributes))g.setAttribute(name,name==='position'||name==='normal'?a.clone():a);
     g.setIndex(source.index?.clone()||null);
     for(const groups of source.groups)g.addGroup(groups.start,groups.count,groups.materialIndex);
     g.setDrawRange(source.drawRange.start,source.drawRange.count);
     m.structuralOriginal=source;m.geometry=g;
   }
   const g=m.geometry,p=g.attributes.position,toLocal=inv.clone().multiply(m.matrixWorld),back=toLocal.clone().invert();
   // Only modify vertices referenced by this partition; all other geometry stays intact.
   const used=g.index?(m.structuralVertices??=new Uint32Array([...new Set(g.index.array)])):null;
   const modify=i=>{v.fromBufferAttribute(attr,i).applyMatrix4(toLocal);bendPoint(v,key,band/steps,P.spec.span,P.noseZ,P.gearH);v.applyMatrix4(back);p.setXYZ(i,v.x,v.y,v.z);count++;};
   if(used)for(const i of used)modify(i);else for(let i=0;i<p.count;i++)modify(i);
   p.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
   // Rebuild acceleration only for the actual damaged geometry.
   if(g.boundsTree)g.boundsTree.refit();else g.computeBoundsTree?.();
 }
 return count;
}
export function restoreStructure(P){
 for(const m of P.meshes){const g=m.structuralOriginal;if(!g)continue;
   if(m.geometry!==g){m.geometry.disposeBoundsTree?.();m.geometry.dispose();}
   m.geometry=g;delete m.structuralOriginal;delete m.structuralVertices;
 }
 P.structuralBands=null;
}
