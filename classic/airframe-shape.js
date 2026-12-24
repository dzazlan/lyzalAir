/* Local, original exterior corrections. Keep source GLBs, doors, interiors,
   paint, pivot names and animations intact; operate before damage and BVHs. */
import * as T from './lib/three.module.min.js';
const profiles={
 'ATR42-600':{start:3.4, tipLift:.045, tipWidth:.045, brow:.035},
 'ATR72-600':{start:3.4, tipLift:.045, tipWidth:.045, brow:.035},
 'Dash8-200':{start:3.2,tipLift:.085,tipWidth:.055,brow:.035},
 'Dash8-300':{start:3.2,tipLift:.085,tipWidth:.055,brow:.035},
 'Dash8-Amb':{start:3.2,tipLift:.085,tipWidth:.055,brow:.035},
 'A320':{start:4.2,tipLift:.065,tipWidth:.045,brow:.115},
 'A330-200':{start:4.8,tipLift:.085,tipWidth:.065,brow:.235},
 'KingAir350':{start:2.3,tipLift:.045,tipWidth:.035,brow:.035},
 'TwinOtter':{start:2.5,tipLift:.025,tipWidth:-.035,brow:.025},
 'C-130J':{start:4.7,tipLift:.075,tipWidth:.045,brow:.070},
 'C-295':{start:3.7,tipLift:.05,tipWidth:.04,brow:.055},
 'Do228-MPA':{start:3.6,tipLift:.025,tipWidth:-.035,brow:.04}
};
export const AIRFRAME_SHAPES=profiles;
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const fixed=/^(Fuselage|Airframe|Window_Glass|Windshield|Cockpit_Window_Frames|Cabin_Window_Bezels)/;
const glassName=/^(Window_Glass|Windshield)/;
function leader(node,root){for(let n=node;n&&n!==root;n=n.parent)if(fixed.test(n.name))return n.name;return '';}
function deform(v,nose,p){
 const d=nose-v.z;if(d<-.1||d>=p.start)return v;
 const tip=smooth(1-d/(p.start*.64)),brow=Math.sin(Math.PI*smooth(1-d/p.start))**2;
 v.x*=1+p.tipWidth*tip;
 v.y+=p.tipLift*tip+p.brow*brow*smooth((v.y+.12)/.86);
 return v;
}
function cockpitMaterial(){return new T.MeshStandardMaterial({name:'Cockpit_Glass',color:0x29434e,metalness:.10,roughness:.16,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide});}
function skinMesh(root){let skin=null;root.traverse(o=>{if(o.isMesh&&!skin&&/^Fuselage/.test(leader(o,root))&&/Livery_White/.test(o.material?.name))skin=o;});return skin;}
// Weld coincident vertices for finding the ORIGINAL six ATR windshield holes.
// Each new pane is triangulated from its exact boundary, not a projected decal.
function atrGlazing(root,skin,nose){
 if(!skin)return null;
 const g=skin.geometry,attr=g.attributes.position,idx=g.index;if(!idx)return null;
 const mat=root.matrixWorld.clone().invert().multiply(skin.matrixWorld);
 const v=new T.Vector3(),vertices=[],lookup=new Map(),ids=[];
 for(let i=0;i<attr.count;i++){
   v.fromBufferAttribute(attr,i).applyMatrix4(mat);
   const key=[v.x,v.y,v.z].map(x=>Math.round(x*1000)).join(':');
   if(!lookup.has(key)){lookup.set(key,vertices.length);vertices.push(v.clone());}
   ids[i]=lookup.get(key);
 }
 const edges=new Map();
 for(let i=0;i<idx.count;i+=3){
  const tri=[ids[idx.getX(i)],ids[idx.getX(i+1)],ids[idx.getX(i+2)]];
  for(let k=0;k<3;k++){let a=tri[k],b=tri[(k+1)%3];if(a===b)continue;if(a>b)[a,b]=[b,a];const key=a+':'+b;const e=edges.get(key)||{a,b,n:0};e.n++;edges.set(key,e);}
 }
 const links=new Map();function link(a,b){if(!links.has(a))links.set(a,[]);links.get(a).push(b);}
 for(const {a,b,n} of edges.values())if(n===1){link(a,b);link(b,a);}
 const seen=new Set(),panes=[];
 for(const first of links.keys()){
  if(seen.has(first))continue;const todo=[first],comp=[];
  while(todo.length){const j=todo.pop();if(seen.has(j))continue;seen.add(j);comp.push(j);todo.push(...(links.get(j)||[]));}
  if(comp.length<5||comp.length>40||comp.some(i=>links.get(i).length!==2))continue;
  const box=new T.Box3().setFromPoints(comp.map(i=>vertices[i]));
  if(box.min.y<.14||box.max.y>.90||box.min.z<nose-3.15||box.max.z>nose-.6||box.max.x-box.min.x>.95)continue;
  const order=[comp[0]];let prev=-1,cur=comp[0];
  do{const next=links.get(cur).find(j=>j!==prev);if(next===undefined||next===order[0])break;order.push(next);prev=cur;cur=next;}while(order.length<=comp.length);
  if(order.length!==comp.length)continue;
  panes.push(order.map(i=>vertices[i]));
 }
 if(panes.length!==6)return null;
 const pos=[],nrm=[],ind=[],uv=[];
 for(const pane of panes){
   const center=pane.reduce((s,p)=>s.add(p),new T.Vector3()).multiplyScalar(1/pane.length);
   // Exact edge positions, center gently follows curvature; no disconnected geometry.
   const normal=new T.Vector3(center.x,Math.max(.15,center.y),Math.max(.3,center.z-(nose-3))).normalize();
   const base=pos.length/3;pos.push(...center.toArray());nrm.push(...normal.toArray());uv.push(.5,.5);
   for(const p of pane){pos.push(...p.toArray());nrm.push(...normal.toArray());uv.push(.5,.5);}
   for(let i=0;i<pane.length;i++)ind.push(base,base+1+i,base+1+(i+1)%pane.length);
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(ind);
 const mesh=new T.Mesh(geom,cockpitMaterial());mesh.name='Cockpit_Glass_Fitted';mesh.userData.section='nose';mesh.userData.panes=6;mesh.castShadow=false;root.add(mesh);return mesh;
}
export function correctAirframe(root,id){
 const p=profiles[id];if(!p)return {changed:0,panes:0};
 root.updateMatrixWorld(true);
 const skin=skinMesh(root);
 const nose=new T.Box3().setFromObject(root).applyMatrix4(root.matrixWorld.clone().invert()).max.z;
 // Fill the missing glazing before reshaping so the aperture and pane move together.
 const fitted=id.startsWith('ATR')?atrGlazing(root,skin,nose):null;
 let changed=0;const inv=root.matrixWorld.clone().invert(),p0=new T.Vector3(),base=new T.Vector3(),norm=new T.Vector3();
 const target=new T.Vector3(),moved=new T.Vector3(),e=.001;
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(!o.isMesh||(!leader(o,root)&&o!==fitted))return;
  const geo=o.geometry,a=geo.attributes.position,n=geo.attributes.normal;
  const to=inv.clone().multiply(o.matrixWorld),back=to.clone().invert();
  const toN=new T.Matrix3().getNormalMatrix(to),backN=new T.Matrix3().getNormalMatrix(back);
  const jac=new T.Matrix3(),cols=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  for(let i=0;i<a.count;i++){
   p0.fromBufferAttribute(a,i).applyMatrix4(to);
   if(nose-p0.z>=p.start||nose-p0.z<-.1)continue;
   base.copy(p0);deform(base,nose,p);
   if(base.distanceToSquared(p0)<1e-12)continue;
   if(n){
    for(let k=0;k<3;k++){target.copy(p0);target.setComponent(k,target.getComponent(k)+e);deform(target,nose,p);cols[k].copy(target).sub(base).multiplyScalar(1/e);}
    const [x,y,z]=cols;jac.set(x.x,y.x,z.x,x.y,y.y,z.y,x.z,y.z,z.z).invert().transpose();
    norm.fromBufferAttribute(n,i).applyMatrix3(toN).applyMatrix3(jac).applyMatrix3(backN).normalize();n.setXYZ(i,norm.x,norm.y,norm.z);
   }
   moved.copy(base).applyMatrix4(back);a.setXYZ(i,moved.x,moved.y,moved.z);changed++;
  }
  a.needsUpdate=true;if(n)n.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();
  // The cockpit glazing remains clear from the pilot seat; no opaque painted-on windows.
  if(glassName.test(leader(o,root))){const m=o.material;if(m?.isMeshStandardMaterial){m.roughness=.16;m.metalness=.12;m.depthWrite=false;}}
 });
 root.updateMatrixWorld(true);return {changed,panes:fitted?.userData.panes||0};
}
