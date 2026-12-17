// Walkable, original Velana-inspired departures hall. New architectural shell;
// apron, gates and coordinates remain intact; physical floor/fixtures are batched.
import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';
export const TERMINAL_BOUNDS=Object.freeze({x0:-499,x1:-392,z0:1178,z1:1629});
export function terminalVegetationExcluded(x,z){
 return x>=-515&&x<=-368&&z>=1162&&z<=1645;
}
export function buildTerminal({scene,airportWalk,blockMeshes=[],airport=null}){
 const oldShell=[];const legacy=new Set(['Terminal_Glass','Building_Wall','T1_Roof','T1_Arch_White']);
 airport?.traverse(o=>{if(o.isMesh&&legacy.has(o.material?.name)){let n=o;while(n){if(n.name.startsWith('Terminal_1')){oldShell.push(o);break;}n=n.parent;}}});
 const root=new T.Group(), inside=new T.Group(), outside=new T.Group();
 root.name='Velana_Departures_Detail';inside.name='Terminal_Interior';outside.name='Terminal_Exterior';root.add(inside,outside);scene.add(root);
 const palette={
  floor:{color:0xc9d2d4,roughness:.24,metalness:.12}, sand:{color:0xe6ddd0,roughness:.52}, tile:{color:0x738f91,roughness:.34},
  wall:{color:0xeae8e0,roughness:.58}, dark:{color:0x193a45,roughness:.65}, teal:{color:0x107b84,roughness:.49}, blue:{color:0x315b75,roughness:.48},
  silver:{color:0x8d9b9f,metalness:.66,roughness:.4}, glass:{color:0x9dd7df,transparent:true,opacity:.43,metalness:.22,roughness:.14,depthWrite:false},
  glassDark:{color:0x284b5b,metalness:.45,roughness:.22}, wood:{color:0xa17b53,roughness:.62},
  light:{color:0xfff4d9,emissive:0xfff0cf,emissiveIntensity:1.2,roughness:.4}, screen:{color:0x183945,emissive:0x16727b,emissiveIntensity:.7},
  black:{color:0x232c32,roughness:.85}, plant:{color:0x426c3d,roughness:.92}, leaf:{color:0x719346,roughness:.87}, soil:{color:0x5a4837,roughness:1}, roof:{color:0xb8c5c9,roughness:.46,metalness:.28}, paving:{color:0xc1b9ac,roughness:.88}
 };
 const mats=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,new T.MeshStandardMaterial({...v,name:'Terminal_V5_'+k})]));
 const batches=new Map();
 function shape(parent,mat,g,collision=false){
  const k=parent.name+':'+mat+':'+collision;if(!batches.has(k))batches.set(k,{parent,mat,collision,geo:[]});
  batches.get(k).geo.push(g);
 }
 function box(parent,mat,x,y,z,w,h,d,collision=false){shape(parent,mat,new T.BoxGeometry(w,h,d).translate(x,y,z),collision);}
 function cyl(parent,mat,x,y,z,r,h,rTop=r,collision=false){shape(parent,mat,new T.CylinderGeometry(rTop,r,h,10).translate(x,y,z),collision);}
 // Existing main shell sits at x -499..-392 and z 1178..1629.
 const {x0,x1,z0,z1}=TERMINAL_BOUNDS, floor=.18;
 const W=x1-x0,D=z1-z0,midX=(x0+x1)/2,midZ=(z0+z1)/2;
 box(inside,'floor',midX,floor-.1,midZ,W,.2,D,true);
 for(let z=z0+4;z<z1;z+=8){box(inside,'tile',midX,floor+.008,z,W,.012,.045);}
 for(let x=x0+4;x<x1;x+=8)box(inside,'tile',x,floor+.009,midZ,.045,.012,D);
 box(inside,'teal',-467,floor+.015,midZ,2,.02,D-8);
 
 // Inner glass partitions / columns and a large daylight atrium.
 for(let z=z0+5;z<z1-3;z+=12){
  cyl(inside,'wall',-473,5.1,z,.48,10.1,.42,true);cyl(inside,'wall',-426,5.1,z,.48,10.1,.42,true);
  box(inside,'light',-453,9.7,z,19,.055,.10);
  box(inside,'wood',-453,10.1,z,36,.34,.62);
  box(inside,'wood',-453,10.55,z+4,38,.18,.38);
  
 }
 for(const x of [-485,-465,-445,-425])box(inside,'light',x,9.85,midZ,.10,.07,D-10);
 // 47 check-in positions, grouped into banks along the hall. Seats and counters
 // are deliberately geometric and collision-enabled, not pictures on planes.
 for(let i=0;i<47;i++){
  const bank=Math.floor(i/12),slot=i%12,z=1204+slot*4.6+bank*53.5,x=-480;
  box(inside,'wall',x,0.74,z,1.35,1.1,3.0,true);
  box(inside,'teal',x+.62,.78,z,.11,.85,2.9);
  box(inside,'silver',x,1.32,z,1.6,.12,3.2);
  box(inside,'black',x-.2,1.52,z,.12,.4,.58);
  box(inside,'screen',x-.12,1.55,z,.026,.33,.50);
  box(inside,'black',x+2.1,.36,z,2,.35,1.9,true);
  if(slot%2===0){cyl(inside,'silver',x+5,.64,z,.045,1.20);cyl(inside,'silver',x+8,.64,z,.045,1.20);box(inside,'dark',x+6.5,1.12,z,3,.045,.08);}
 }
 // Waiting zones / six simulated gate lounges along the airside concourse.
 for(let g=0;g<6;g++){
  const z=1252+g*66;
  box(inside,'teal',-425,1.0,z,2.2,1.7,4.4,true);
  box(inside,'silver',-425,1.91,z,2.5,.13,4.6);
  box(inside,'glass',-421,3.2,z,.20,5.4,7);
  for(let row=0;row<5;row++)for(let seat=0;seat<6;seat++){
    const xx=-441-row*2.2,zz=z-8+seat*1.1;
    box(inside,'blue',xx,.51,zz,.74,.15,.82,true);
    box(inside,'blue',xx-.34,.86,zz,.13,.64,.82);
    box(inside,'silver',xx,.27,zz,.6,.46,.09);
  }
 }
 // Compact, deliberately contained tropical plants; never random trees indoors.
 function planter(parent,x,z,w,d){
  box(parent,'sand',x,.38,z,w,.55,d,true);
  box(parent,'soil',x,.666,z,w-.15,.022,d-.15);
  for(let a=-w/2+.45;a<w/2-.15;a+=.66)for(let b=-d/2+.4;b<d/2-.1;b+=.65){
   for(let i=0;i<5;i++){const t=i*2.399+a+b;
    shape(parent,i%2?'leaf':'plant',new T.SphereGeometry(1,5,4).scale(.14,.39,.09).rotateZ(.65).rotateY(t).translate(x+a+.14*Math.cos(t),.89+.07*Math.sin(t),z+b+.14*Math.sin(t)));
   }
  }
 }
 for(let z=1204;z<z1-5;z+=29)planter(inside,-460,z,1.7,2.5);
 // Coastal contemporary architecture: full envelope, tall glazed bays, clerestory,
 // shallow pitched roof and shelter over the two pedestrian portals.
 const portals=[1212,1235],doorW=7;
 function facadeBay(x,zA,zB){
  if(zB-zA<.02)return;
  const n=Math.ceil((zB-zA)/7.5);
  for(let i=0;i<n;i++){
   const a=zA+(zB-zA)*i/n,b=zA+(zB-zA)*(i+1)/n,z=(a+b)/2,d=b-a;
   box(outside,'wall',x,.48,z,.38,.85,d,true);
   box(outside,'glass',x,4.3,z,.22,6.85,d,true);
   box(outside,'dark',x,7.9,z,.45,.46,d);
   box(outside,'glass',x,11.5,z,.22,6.7,d,true);
   box(outside,'wall',x,7.8,a,.49,15.6,.2,true);
   box(outside,'wall',x,15.25,z,.38,1.05,d,true);
  }
 }
 facadeBay(x0,z0,z1);
 let cursor=z0;
 for(const z of portals){
  facadeBay(x1,cursor,z-doorW/2);
  box(outside,'dark',x1,4.5,z,.55,.7,doorW);
  box(outside,'glass',x1,10,z,.22,10.2,doorW,true);
  for(const a of [-1,1])box(outside,'wall',x1,2.25,z+a*doorW/2,.6,4.5,.25,true);
  cursor=z+doorW/2;
 }
 facadeBay(x1,cursor,z1);
 for(const z of [z0,z1]){
  box(outside,'wall',midX,.48,z,W,.85,.42,true);
  box(outside,'glass',midX,7.95,z,W,14.1,.25,true);
  for(let x=x0;x<=x1;x+=7.5)box(outside,'wall',x,8,z,.27,16,.5,true);
  // End parapet matches the roof ridge.
  const gable=new T.Shape();gable.moveTo(x0,15);gable.lineTo(x0,16);gable.lineTo(midX,20.3);gable.lineTo(x1,16);gable.lineTo(x1,15);gable.closePath();
  const geometry=new T.ExtrudeGeometry(gable,{depth:.42,bevelEnabled:false}).translate(0,0,z-.21);
  geometry.computeBoundsTree?.();const m=new T.Mesh(geometry,mats.roof);m.name='Terminal_Gable';outside.add(m);airportWalk.push(m);blockMeshes.push(m);
 }
 for(const side of [-1,1]){
  shape(outside,'roof',new T.BoxGeometry(W/2+4,.58,D+5).rotateZ(-side*.085).translate(midX+side*W/4,18,midZ),true);
  box(outside,'wall',midX+side*(W/2+1),15.8,midZ,.54,.85,D+5);
 }
 box(outside,'roof',midX,20.5,midZ,3,.5,D+4);
 // Clear front apron: contrasting pedestrian pavement, short canopy, bollards,
 // paired planter beds and benches, never in the door path.
 for(const z of portals){
  box(inside,'paving',-385,.10,z,14,.15,12,true);
  box(outside,'roof',-386,5.3,z,14,.40,13);
  box(outside,'wood',-386,5.04,z,13,.13,12);
  for(const q of [-1,1]){
   cyl(outside,'wall',-380,2.68,z+q*5.7,.24,5.25,.22,true);
   cyl(outside,'silver',-378,.58,z+q*4.7,.10,1.13,.10,true);
  }
 }
 for(const z of [1198,1223,1248]){
  planter(outside,-385,z,3.1,3.8);
  box(outside,'wood',-380,.58,z,1.2,.16,2.6,true);
  for(const dz of [-.9,.9])box(outside,'dark',-380,.3,z+dz,.8,.48,.16);
 }
 for(let z=1187;z<1625;z+=10){
  box(outside,'sand',-499.6,7.7,z,.7,15,.42);
  box(outside,'wood',-500.1,11.0,z,.18,2.1,3.1);
 }
 const doors=[];
 function doorMesh(g,mat,w,h,d,y,z,collision=false){
  const m=new T.Mesh(new T.BoxGeometry(w,h,d),mats[mat]);m.position.set(0,y,z);g.add(m);
  if(collision){m.geometry.computeBoundsTree?.();airportWalk.push(m);}return m;
 }
 for(const z of portals){
  const leaves=[];
  for(const side of [-1,1]){
   const g=new T.Group();g.name='SlidingDoor';g.position.set(x1+.3,0,z+side*1.75);outside.add(g);
   doorMesh(g,'glass',.13,3.9,3.54,2.13,0,true);
   for(const y of [.21,4.12])doorMesh(g,'silver',.2,.10,3.5,y,0);
   for(const dz of [-1.70,1.70])doorMesh(g,'silver',.2,3.9,.085,2.13,dz);
   doorMesh(g,'dark',.18,.06,3.46,1.05,0);
   leaves.push({g,side});
  }
  doors.push({z,leaves,open:0});
 }
 // Canvas labels are shared through small atlases; no external textures required.
 const signs=[];
 function sign(text,x,y,z,w,h,rot=0){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#0d5664';g.fillRect(0,0,512,128);g.fillStyle='#effafb';g.font='bold 52px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,64,478);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));m.position.set(x,y,z);m.rotation.y=rot;inside.add(m);signs.push(m);
 }
 sign('VELANA INTERNATIONAL AIRPORT',-466,5.5,1201,23,4);
 for(const z of portals)sign('TERMINAL  •  ENTRANCE',-391.55,6.4,z,10,1.6,Math.PI/2);
 sign('DEPARTURES  •  CHECK-IN',-467,4.4,1270,16,3,Math.PI/2);
 sign('BOARDING GATES',-451,4.4,1380,12,3,Math.PI/2);
 for(let i=0;i<6;i++)sign('GATE '+(i+1),-425,3.7,1252+i*66,4,1.2,-Math.PI/2);
 for(const b of batches.values()){
  const geometry=mergeGeometries(b.geo);b.geo.forEach(g=>g.dispose());if(!geometry)continue;
  const mesh=new T.Mesh(geometry,mats[b.mat]);mesh.name=b.parent.name+'_'+b.mat;mesh.receiveShadow=true;mesh.castShadow=b.parent===outside&&!mats[b.mat].transparent; b.parent.add(mesh);
  if(b.collision){geometry.computeBoundsTree?.();airportWalk.push(mesh);if(b.parent===outside)blockMeshes.push(mesh);}
 }
 // Only replace obsolete shell materials: retain existing jet bridges and supports.
 for(const m of oldShell){m.removeFromParent();for(const list of [airportWalk,blockMeshes]){let i;while((i=list.indexOf(m))!==-1)list.splice(i,1);}}
 root.updateMatrixWorld(true);
 const anchor=new T.Vector3(-490,4,1400);
 function updateDoors(p,dt=1/60){
  for(const d of doors){
   const target=p&&Math.hypot(p.x-x1,p.z-d.z)<9&&p.y<5?1:0;
   const step=Math.max(0,Math.min(1,dt*3));
   d.open+=T.MathUtils.clamp(target-d.open,-step,step);
   if(Math.abs(target-d.open)<.003)d.open=target;
   for(const l of d.leaves){l.g.position.z=d.z+l.side*(1.75+3.65*d.open);l.g.updateMatrixWorld(true);}
  }
 }
 return {root,inside,outside,doors,entry:new T.Vector3(-398,floor+.04,1212),exit:new T.Vector3(-378,.18,1212),
  contains(p){return p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1;},
  updateDoors,
  update(cam){inside.visible=cam.x>-525&&cam.x<-365&&cam.z>1150&&cam.z<1655&&cam.y<55;outside.visible=cam.distanceToSquared(anchor)<6500**2;},
  stats(){return {meshes:inside.children.length+outside.children.length,signs:signs.length,doors:doors.length,legacyShellRemoved:oldShell.length,checkIn:47,gates:6};}};
}
