// The departures hall of Lyzal Air (terminal.js there), built with this game's materials.
// Walkable, original Velana-inspired departures hall. New architectural shell;
// apron, gates and coordinates remain intact; physical floor/fixtures are batched.
import * as T from './lib/three.module.js';
// joins shapes of one material into one mesh
function mergeGeometries(l){let n=0,m=0;for(const g of l){n+=g.attributes.position.count;m+=g.index?g.index.count:g.attributes.position.count}const p=new Float32Array(n*3),q=new Float32Array(n*3),u=new Float32Array(n*2),x=new Uint32Array(m);let a=0,b=0;
 for(const g of l){const c=g.attributes.position.count;p.set(g.attributes.position.array,a*3);q.set(g.attributes.normal.array,a*3);if(g.attributes.uv)u.set(g.attributes.uv.array,a*2);const k=g.index?g.index.count:c;for(let i=0;i<k;i++)x[b+i]=a+(g.index?g.index.getX(i):i);a+=c;b+=k}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(p,3));o.setAttribute('normal',new T.BufferAttribute(q,3));o.setAttribute('uv',new T.BufferAttribute(u,2));o.setIndex(new T.BufferAttribute(x,1));return o}
import {UPPER_FLOOR,gatePortal,dockTarget,isTerminalGate} from './lz-gates.js';
export const TERMINAL_BOUNDS=Object.freeze({x0:-499,x1:-392,z0:1178,z1:1629});
export function terminalVegetationExcluded(x,z){
 return x>=-515&&x<=-368&&z>=1162&&z<=1645;
}
export function buildTerminal({scene,airportWalk,blockMeshes=[],airport=null,layout=null,material,picture}){
 const oldShell=[];const legacy=new Set(['Terminal_Glass','Building_Wall','T1_Roof','T1_Arch_White','Jet_Bridge','Jet_Bridge_Dark','Steel']);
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
 const mats=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,material(k,v)]));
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
 const upper=UPPER_FLOOR, stairZ=[1240,1380,1520], gates=(layout?.stands||[]).filter(s=>isTerminalGate(s.id)).map(gatePortal);
 // Level 2 occupies the entire airside concourse, leaving a daylight atrium on the landside.
 box(inside,'floor',-421,upper-.18,midZ,58,.36,D,true);
 box(outside,'dark',x1+.05,upper-.16,midZ,.70,.48,D);
 for(let z=z0+4;z<z1;z+=8)box(inside,'tile',-421,upper+.009,z,58,.015,.04);
 let railingCursor=z0;
 for(const z of stairZ){
  box(inside,'glass',-450,upper+.62,(railingCursor+z-2)/2,.12,1.24,z-2-railingCursor,true);
  box(inside,'silver',-450,upper+1.25,(railingCursor+z-2)/2,.16,.08,z-2-railingCursor);
  railingCursor=z+2;
  const steps=29,run=.43,rise=(upper-floor)/steps;
  for(let i=0;i<steps;i++){
   const x=-450-(steps-i-.5)*run,top=floor+(i+1)*rise;
   box(inside,'sand',x,top-.09,z,run+.02,.18,3.6,true);
   box(inside,'dark',x,top-.18,z,run+.02,.09,3.6);
  }
  // Sloping rails run continuously alongside the walkable stair treads.
  for(const side of [-1,1]){
   const len=Math.hypot(steps*run,upper-floor), ang=Math.atan2(upper-floor,steps*run);
   shape(inside,'glass',new T.BoxGeometry(len,1.1,.12).rotateZ(ang).translate(-450-steps*run/2,(upper+floor)/2+.56,z+side*1.83),true);
   shape(inside,'silver',new T.BoxGeometry(len,.08,.14).rotateZ(ang).translate(-450-steps*run/2,(upper+floor)/2+1.12,z+side*1.83));
  }
 }
 box(inside,'glass',-450,upper+.62,(railingCursor+z1)/2,.12,1.24,z1-railingCursor,true);
 box(inside,'silver',-450,upper+1.25,(railingCursor+z1)/2,.16,.08,z1-railingCursor);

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
 for(const gate of gates){
  const z=gate.z;
  box(inside,'teal',-416,upper+1,z-7,2.2,1.7,4.4,true);
  box(inside,'silver',-416,upper+1.91,z-7,2.5,.13,4.6);
  for(let row=0;row<4;row++)for(let seat=0;seat<6;seat++){
   const xx=-431-row*2.2,zz=z-9+seat*1.1;
   box(inside,'blue',xx,upper+.51,zz,.74,.15,.82,true);
   box(inside,'blue',xx-.34,upper+.86,zz,.13,.64,.82);
   box(inside,'silver',xx,upper+.27,zz,.6,.46,.09);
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
 function facadeBay(x,zA,zB,lo,hi){
  if(zB-zA<.02)return;
  const n=Math.ceil((zB-zA)/7.5);
  for(let i=0;i<n;i++){
   const a=zA+(zB-zA)*i/n,b=zA+(zB-zA)*(i+1)/n,z=(a+b)/2,d=b-a;
   box(outside,'wall',x,lo+.30,z,.38,.60,d,true);
   box(outside,'glass',x,(lo+hi)/2+.1,z,.22,hi-lo-.8,d,true);
   box(outside,'wall',x,(lo+hi)/2,a,.49,hi-lo,.20,true);
   box(outside,'dark',x,hi-.12,z,.45,.24,d);
  }
 }
 function wallWithOpenings(x,lo,hi,openings,width,openingHeight){
  let cur=z0;
  for(const z of openings){
   facadeBay(x,cur,z-width/2,lo,hi);
   const above=hi-lo-openingHeight;
   if(above>.05)box(outside,'glass',x,lo+openingHeight+above/2,z,.22,above,width,true);
   for(const side of [-1,1])box(outside,'wall',x,lo+openingHeight/2,z+side*width/2,.55,openingHeight,.25,true);
   cur=z+width/2;
  }
  facadeBay(x,cur,z1,lo,hi);
 }
 facadeBay(x0,z0,z1,0,upper);facadeBay(x0,z0,z1,upper,15.8);
 wallWithOpenings(x1,0,upper,portals,doorW,4.25);
 wallWithOpenings(x1,upper,15.8,gates.map(g=>g.z),3.4,3.1);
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
  const m=new T.Mesh(new T.PlaneGeometry(w,h),picture(tex));m.position.set(x,y,z);m.rotation.y=rot;inside.add(m);signs.push(m);
 }
 sign('VELANA INTERNATIONAL AIRPORT',-466,5.5,1201,23,4);
 for(const z of portals)sign('TERMINAL  •  ENTRANCE',-391.55,6.4,z,10,1.6,Math.PI/2);
 sign('DEPARTURES  •  CHECK-IN',-467,4.4,1270,16,3,Math.PI/2);
 sign('LEVEL 1  •  CHECK-IN',-452,3.9,1226,13,1.6,Math.PI/2);
 for(const z of stairZ)sign('LEVEL 2  •  BOARDING ↑',-463,3.6,z,7,1.3,Math.PI/2);
 sign('INTERNATIONAL DEPARTURES',-440,upper+3.0,1190,18,1.6);
 for(const g of gates)sign('GATE '+g.id.replace('T1-',''),-395,upper+3.25,g.z,4,1.25,-Math.PI/2);
 // Walkable jetways: fixed rotunda, adjustable sloping bridge and docking head.
 // All moving elements share unit geometry. Collision lists only contain open paths.
 const bridgeGeometry=new T.BoxGeometry(1,1,1);bridgeGeometry.computeBoundsTree?.();
 function unit(mat,parent){const m=new T.Mesh(bridgeGeometry,mats[mat]);m.receiveShadow=true;parent.add(m);return m;}
 function setBox(m,x,y,z,w,h,d){m.position.set(x,y,z);m.scale.set(w,h,d);m.updateMatrixWorld(true);}
 for(const g of gates)box(outside,'dark',x1,upper+1.55,g.z,.3,3.1,3.4,true);
 const bridges=[].map(g=>{
  const group=new T.Group();group.name='Gate_Bridge_'+g.id;outside.add(group);
  const fixed= new T.Group();fixed.name='Gate_Rotunda_'+g.id;group.add(fixed);
  const start=new T.Vector3(x1+5,upper,g.z),front=new T.Vector3(x1,upper,g.z);
  const addFixed=(mat,x,y,z,w,h,d)=>{const m=unit(mat,fixed);setBox(m,x,y,z,w,h,d);airportWalk.push(m);return m;};
  addFixed('floor',x1+2.5,upper-.1,g.z,5,.2,3.2);
  addFixed('roof',x1+2.5,upper+2.9,g.z,5,.2,3.4);
  for(const side of [-1,1])addFixed('glass',x1+2.5,upper+1.4,g.z+side*1.6,5,2.8,.12);
  const support=unit('silver',fixed);setBox(support,x1+3,upper/2,g.z,0.8,upper,0.8);blockMeshes.push(support);
  const barrier=unit('dark',fixed);setBox(barrier,start.x-.1,upper+1.15,g.z,.18,2.3,3.2);airportWalk.push(barrier);
  const segments=[0,1].map(()=>{const gr=new T.Group();group.add(gr);
   const floor=unit('floor',gr),roof=unit('roof',gr),left=unit('glass',gr),right=unit('glass',gr),rim=unit('silver',gr);
   return {gr,floor,roof,left,right,rim,all:[floor,roof,left,right]};
  });
  const status=unit('screen',fixed);setBox(status,x1-.08,upper+2.55,g.z,.15,.26,1.1);
  let board=null;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const display=new T.Mesh(new T.PlaneGeometry(4.6,1.15),picture(texture));display.position.set(x1-.32,upper+2.1,g.z-4.2);display.rotation.y=-Math.PI/2;inside.add(display);
    board={canvas,texture,last:''};
  }
  return {...g,group,start,front,barrier,segments,status,board,progress:0,target:null,plane:null,collision:false};
 });
 function addWalk(m){if(!airportWalk.includes(m))airportWalk.push(m);}
 function removeWalk(m){const i=airportWalk.indexOf(m);if(i>=0)airportWalk.splice(i,1);}
 function segment(b,a,c,width=2.65){
  const d=c.clone().sub(a),len=d.length();
  b.gr.position.copy(a.clone().lerp(c,.5));b.gr.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d.normalize());
  setBox(b.floor,0,-.09,0,len+.05,.18,width);
  setBox(b.roof,0,2.66,0,len+.05,.16,width+.15);
  setBox(b.left,0,1.28,width/2,Math.max(.15,len-1.4),2.56,.09);
  setBox(b.right,0,1.28,-width/2,Math.max(.15,len-1.4),2.56,.09);
  setBox(b.rim,0,.05,0,len,.08,width);b.rim.visible=false;
  b.gr.updateMatrixWorld(true);
 }
 function updateBridges(candidates,dt=1/60,walker=null){
  for(const b of bridges){
   let P=null,end=null;
   if(b.plane&&candidates.includes(b.plane)){end=dockTarget(T,b.plane,b.stand);if(end)P=b.plane;}
   if(!P)for(const p of candidates){const point=dockTarget(T,p,b.stand);if(point){P=p;end=point;break;}}
   const occupied=walker&&b.progress>.98&&walker.x>x1+3&&walker.x<-350&&Math.abs(walker.z-b.z)<12&&walker.y>1.4;
   if(!P&&occupied&&b.target)end=b.target; // don't pull the floor from a pedestrian
   if(end)b.target=end.clone();
   const valid=!!end;const goal=valid?1:0;
   b.progress+=T.MathUtils.clamp(goal-b.progress,-dt*.6,dt*.6);
   if(Math.abs(goal-b.progress)<.002)b.progress=goal;
   b.plane=P; const dock=b.progress===1&&valid;
   const old=b.collision;b.collision=dock;
   if(old!==dock){for(const s of b.segments)for(const m of s.all)(dock?addWalk:removeWalk)(m);if(dock)removeWalk(b.barrier);else addWalk(b.barrier);}
   b.barrier.visible=!dock;
   if(!b.target){for(const s of b.segments)s.gr.visible=false;continue;}
   const retract=new T.Vector3(b.start.x+3,upper,b.z);
   const t=retract.clone().lerp(b.target,b.progress);
   // Final section approaches the left door perpendicular to the fuselage.
   const elbow=new T.Vector3(t.x,t.y,t.z+Math.max(.6,3.1*b.progress));
   segment(b.segments[0],b.start,elbow);
   segment(b.segments[1],elbow,t,1.65);
   for(const s of b.segments)s.gr.visible=b.progress>.015;
  }
 }
 function updateGateBoards(aircraft,traffic){
  for(const b of bridges){
   if(!b.board)continue;
   const arriving=traffic.find(a=>a.international&&a.stand===b.id),parked=aircraft.find(p=>p.spec.stand===b.id&&b.plane===p);
   const flight=arriving?arriving.flightNo+'  •  '+arriving.origin:parked?parked.spec.label:'AVAILABLE';
   const state=arriving?(arriving.mode==='parked'?'AT GATE · '+arriving.c.spec.label:arriving.mode==='arrive'?'ARRIVING':'TAXIING'):parked?'BOARDING':'GATE OPEN';
   const key=flight+'|'+state;if(b.board.last===key)continue;b.board.last=key;
   const c=b.board.canvas.getContext('2d');c.fillStyle='#102d3b';c.fillRect(0,0,512,128);c.fillStyle='#6de1ce';c.font='bold 26px sans-serif';c.fillText(b.id+'  /  '+state,18,35,475);c.fillStyle='#ffffff';c.font='bold 37px sans-serif';c.fillText(flight,18,92,475);b.board.texture.needsUpdate=true;
  }
 }
 function bridgeFor(P){return bridges.find(b=>b.plane===P&&b.collision)||null;}
 for(const b of batches.values()){
  const geometry=mergeGeometries(b.geo);b.geo.forEach(g=>g.dispose());if(!geometry)continue;
  const mesh=new T.Mesh(geometry,mats[b.mat]);mesh.name=b.parent.name+'_'+b.mat;mesh.receiveShadow=true;mesh.castShadow=b.parent===outside&&!palette[b.mat].transparent; b.parent.add(mesh);
  if(b.collision){geometry.computeBoundsTree?.();airportWalk.push(mesh);if(b.parent===outside)blockMeshes.push(mesh);}
 }
 // Remove the old non-walkable jetways and shell, replacing them as one system.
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
 return {root,inside,outside,doors,bridges,updateBridges,updateGateBoards,bridgeFor,entry:new T.Vector3(-398,floor+.04,1212),exit:new T.Vector3(-378,.18,1212),
  contains(p){return p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1;},
  updateDoors,
  update(cam){inside.visible=cam.x>-525&&cam.x<-365&&cam.z>1150&&cam.z<1655&&cam.y<55;outside.visible=cam.distanceToSquared(anchor)<6500**2;},
  stats(){return {meshes:inside.children.length+outside.children.length,signs:signs.length,doors:doors.length,legacyShellRemoved:oldShell.length,checkIn:47,gates:bridges.length,levels:2};}};
}
