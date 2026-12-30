// Walkable, original Velana-inspired departures hall. New architectural shell;
// apron, gates and coordinates remain intact; physical floor/fixtures are batched.
import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';
import {UPPER_FLOOR,gatePortal,dockTarget,isTerminalGate} from './airport-gates.js';
import {createInterior,DOORS,OUTLINE,LEVEL,inside as within} from './terminal-one.js?v=10.15.0';
export const TERMINAL_BOUNDS=Object.freeze({x0:-499,x1:-392,z0:1178,z1:1626});
export function terminalVegetationExcluded(x,z){
 return x>=-515&&x<=-368&&z>=1162&&z<=1645;
}
export const carryOn=(moves,p,dt)=>{for(const m of moves)if(p.x>m.x0-(m.alongX?.05:0)&&p.x<m.x1+(m.alongX?.05:0)&&p.z>m.z0-(m.alongX?0:.05)&&p.z<m.z1+(m.alongX?0:.05)){const k=m.alongX?'x':'z',t=(p[k]-m.a)/(m.b-m.a),y=m.ya+(m.yb-m.ya)*t;if(Math.abs(p.y-y)<.75){p[k]+=m.v*dt;return true;}}return false;};
export function buildTerminal({scene,airportWalk,blockMeshes=[],airport=null,layout=null}){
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
 const mats=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,new T.MeshStandardMaterial({...v,name:'Terminal_V5_'+k})]));
 mats.ceiling=new T.MeshBasicMaterial({color:0xffffff,name:'T1_ceiling'});mats.band=new T.MeshBasicMaterial({color:0xfffdf4,name:'T1_band'});
 if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=128;c.height=16;const g=c.getContext('2d');for(let i=0;i<8;i++){g.fillStyle='#6b4a2d';g.fillRect(i*16,0,16,16);g.fillStyle=['#c08d57','#b8854f','#c79660','#bd8a55'][i%4];g.fillRect(i*16+4,0,9,16);g.fillStyle='#d3a673';g.fillRect(i*16+4,0,2,16);}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;mats.ceiling.map=t;}
 const batches=new Map();
 function shape(parent,mat,g,collision=false){
  const k=parent.name+':'+mat+':'+collision;if(!batches.has(k))batches.set(k,{parent,mat,collision,geo:[]});
  batches.get(k).geo.push(g);
 }
 function box(parent,mat,x,y,z,w,h,d,collision=false){shape(parent,mat,new T.BoxGeometry(w,h,d).translate(x,y,z),collision);}
 function cyl(parent,mat,x,y,z,r,h,rTop=r,collision=false){shape(parent,mat,new T.CylinderGeometry(rTop,r,h,10).translate(x,y,z),collision);}
 // The shell follows the outline of the airport's map; the roof also covers the drop-off on the land side, as the real one does.
 const {x0,x1,z0,z1}=TERMINAL_BOUNDS,upper=UPPER_FLOOR,gates=(layout?.stands||[]).filter(s=>isTerminalGate(s.id)).map(gatePortal);
 const lerp=(a,b,t)=>a+(b-a)*t,west=z=>z<1466?-499:z<1490?lerp(-499,-460,(z-1466)/24):z<1526?lerp(-460,-418,(z-1490)/36):-418;
 const roofY=(x,z)=>{const w=west(z),t=Math.min(1,Math.max(0,(x-w)/(-388.5-w))),big=Math.min(1,(-388.5-w)/110);return 14.6+Math.sin(Math.PI*Math.pow(t,.85))*(1.6+3.4*big)+.35*Math.sin((z-z0)/451*Math.PI*12)*Math.sin(Math.PI*t);};
 for(const [mat,dy,flip] of [['roof',.55,false],['ceiling',0,true]]){   // the top, and the wooden ceiling below it
  const nz=60,nx=14,p=[],ix=[];for(let a=0;a<=nz;a++){const z=lerp(z0-3,z1+1,a/nz),w=west(z);for(let b=0;b<=nx;b++){const x=lerp(w,-388.5,b/nx);p.push(x,roofY(x,z)+dy,z);}}
  for(let a=0;a<nz;a++)for(let b=0;b<nx;b++){const i=a*(nx+1)+b,q=[i,i+nx+1,i+1,i+1,i+nx+1,i+nx+2];ix.push(...(flip?[q[0],q[2],q[1],q[3],q[5],q[4]]:q));}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(p.length/3*2,2));for(let q=0;q<p.length/3;q++)g.attributes.uv.setXY(q,p[q*3+2]/4.8,p[q*3]/4.8);g.setIndex(ix);g.computeVertexNormals();shape(outside,mat,g,!flip);}
 // curved bands of light below the wooden ceiling
 for(const [xm,amp,len,ph,za,zb] of [[-444,7,46,0,1181,1280],[-436,6,38,2,1181,1280],[-452,3,60,1,1181,1470],[-402,1.6,70,0,1181,1622],[-437,4,52,1,1300,1486],[-423,5,44,3,1300,1500],[-478,6,70,2,1184,1450]]){const p=[],ix=[];let n=0;for(let z=za;z<=zb;z+=2){const x=xm+amp*Math.sin(z/len*6.283+ph),y=roofY(x,z)-.22;p.push(x-.45,y,z,x+.45,y,z);if(n)ix.push(n-2,n-1,n,n-1,n+1,n);n+=2;}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2));g.setIndex(ix);g.computeVertexNormals();shape(outside,'band',g);}
 const edge=(ax,az,bx,bz)=>{const n=Math.max(1,Math.round(Math.hypot(bx-ax,bz-az)/7.5));for(let q=0;q<n;q++){const a=[lerp(ax,bx,q/n),lerp(az,bz,q/n)],b=[lerp(ax,bx,(q+1)/n),lerp(az,bz,(q+1)/n)],l=Math.hypot(b[0]-a[0],b[1]-a[1])+.1,r=-Math.atan2(b[1]-a[1],b[0]-a[0]),g=new T.BoxGeometry(l,1.4,.4),v=g.attributes.position,ya=roofY(a[0],a[1]),yb=roofY(b[0],b[1]);for(let e=0;e<v.count;e++)v.setY(e,v.getY(e)+(v.getX(e)<0?ya:yb));shape(outside,'wall',g.rotateY(r).translate((a[0]+b[0])/2,.05,(a[1]+b[1])/2));}};
 const rim=[];for(let q=0;q<=40;q++){const z=lerp(z0-3,z1+1,q/40);rim.push([west(z),z]);}for(let q=0;q<40;q++)edge(...rim[q],...rim[q+1]);edge(west(z0-3),z0-3,-388.5,z0-3);edge(west(z1+1),z1+1,-388.5,z1+1);edge(-388.5,z0-3,-388.5,z1+1);
 // walls: glass bays with white posts; closed panels where the plan has baggage halls behind
 const wallAt=(ax,az,bx,bz,lo,hi,kind)=>{const l=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(l/7.5-.01));for(let q=0;q<n;q++){const a=[lerp(ax,bx,q/n),lerp(az,bz,q/n)],b=[lerp(ax,bx,(q+1)/n),lerp(az,bz,(q+1)/n)],mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,r=-Math.atan2(b[1]-a[1],b[0]-a[0]),d=l/n,top=hi??Math.min(roofY(a[0],a[1]),roofY(b[0],b[1]))+.15,put=(m,w,h,t,y,c)=>shape(outside,m,new T.BoxGeometry(w,h,t).rotateY(r).translate(mx,y,mz),c);
   if(kind==='panel')put('wall',d,top-lo,.3,(top+lo)/2,true);else{put('glass',d,top-lo,.18,(top+lo)/2,true);if(lo<1)put('wall',d,.5,.34,lo+.25,false);}
   shape(outside,'wall',new T.BoxGeometry(.24,top-lo,.5).rotateY(r).translate(a[0],(top+lo)/2,a[1]));}};
 const DW=4.4,DH=3.3,G=LEVEL.g;
 function side(x,za,zb,lo,hi,openings,w,h,kindOf){let c=za;for(const o of openings){const k=kindOf(c,o-w/2);for(const [p,q,kk] of k)wallAt(x,p,x,q,lo,hi,kk);wallAt(x,o-w/2,x,o+w/2,lo+h,hi,'glass');for(const e of [-1,1])box(outside,'wall',x,lo+h/2,o+e*w/2,.55,h,.25,true);c=o+w/2;}for(const [p,q,kk] of kindOf(c,zb))wallAt(x,p,x,q,lo,hi,kk);}
 const land=DOORS.filter(d=>d.x<-400).map(d=>d.z).sort((a,b)=>a-b),air=DOORS.filter(d=>d.x>-400).map(d=>d.z).sort((a,b)=>a-b);
 side(-458,1178,1466,0,null,land,DW,DH,(a,b)=>[[a,b,'glass']]);
 for(const [a,b] of [[[-458,1466],[-451,1490]],[[-451,1490],[-448,1490]],[[-448,1490],[-412,1526]]])wallAt(...a,...b,0,null,'glass');
 wallAt(-412,1526,-412,1626,0,upper-.3,'panel');wallAt(-412,1526,-412,1626,upper-.3,null,'glass');
 for(const [z,xa] of [[1178,-458],[1626,-412]]){wallAt(xa,z,-392,z,0,upper-.3,z<1200?'glass':'panel');wallAt(xa,z,-392,z,upper-.3,null,'glass');}
 side(x1,1178,1626,0,upper-.3,air,DW,DH,(a,b)=>{const r=[];for(const [p,q,k] of [[1178,1459.7,'panel'],[1459.7,1521,'glass'],[1521,1626,'panel']]){const c=Math.max(a,p),d=Math.min(b,q);if(d-c>.05)r.push([c,d,k]);}return r;});
 side(x1,1178,1626,upper-.3,9.9,gates.map(g=>g.z),3.4,3.2,(a,b)=>[[a,b,'glass']]);wallAt(x1,1178,x1,1626,9.9,null,'glass');
 box(outside,'dark',x1+.12,upper-.15,1402,.3,.5,448);box(outside,'dark',x1+.12,9.95,1402,.3,.4,448);
 // the drop-off below the roof: paving, slender columns in lens-shaped planters
 box(outside,'paving',-462.5,.16,1322,9,.28,288,true);
 for(let i=0;i<10;i++){const z=1199+i*30.6;for(const x of [-468,-494]){if(x<west(z)+3)continue;cyl(outside,'wall',x,roofY(x,z)/2,z,.42,roofY(x,z),.6,true);if(x>-480){shape(outside,'sand',new T.CylinderGeometry(1,1,.7,14).scale(2.2,1,7).translate(x,.35,z),true);for(let k=-2;k<3;k++)shape(outside,k%2?'plant':'leaf',new T.SphereGeometry(.9,7,5).scale(1.1,.75,1.4).translate(x,.95,z+k*2.2));}}}
 for(const z of land)box(outside,'roof',-463.5,4.1,z,11,.35,11);
 for(const z of air)box(outside,'roof',-389.6,3.95,z,4.6,.22,6.4);
 const doors=[];
 const leaf={};if(true){const part=l=>{const g=mergeGeometries(l);l.forEach(q=>q.dispose());g.computeBoundsTree?.();return g;};leaf.glass=part([new T.BoxGeometry(.08,DH-.1,DW/2)]);leaf.frame=part([[0,.06,.12,DW/2],[0,DH-.14,.12,DW/2]].map(([x,y,h,w])=>new T.BoxGeometry(.14,h,w).translate(0,y-DH/2,0)).concat([-1,1].map(e=>new T.BoxGeometry(.14,DH-.1,.08).translate(0,0,e*(DW/4-.04)))));}
 for(const d of DOORS){const leaves=[],sx=d.x<-400?-1:1;for(const e of [-1,1]){const g=new T.Group();g.name='SlidingDoor';g.position.set(d.x+sx*.28,G+DH/2,d.z+e*DW/4);const a=new T.Mesh(leaf.glass,mats.glass),b=new T.Mesh(leaf.frame,mats.silver);g.add(a,b);outside.add(g);airportWalk.push(a);leaves.push({g,side:e});}doors.push({...d,leaves,open:0});}
 const interior=createInterior({group:inside,airportWalk});
 // Walkable jetways: fixed rotunda, adjustable sloping bridge and docking head.
 // All moving elements share unit geometry. Collision lists only contain open paths.
 const bridgeGeometry=new T.BoxGeometry(1,1,1);bridgeGeometry.computeBoundsTree?.();
 function unit(mat,parent){const m=new T.Mesh(bridgeGeometry,mats[mat]);m.receiveShadow=true;parent.add(m);return m;}
 function setBox(m,x,y,z,w,h,d){m.position.set(x,y,z);m.scale.set(w,h,d);m.updateMatrixWorld(true);}
 // the arm at rest: straight out beside the nose, never across it, until an aircraft stands at the gate
 const rest=(()=>{const arm=(ax,az,bx,bz,w,y0,y1)=>{const l=Math.hypot(bx-ax,bz-az);return new T.BoxGeometry(l,y1-y0,w).rotateY(-Math.atan2(bz-az,bx-ax)).translate((ax+bx)/2,(y0+y1)/2,(az+bz)/2);},m=l=>{const g=mergeGeometries(l);l.forEach(q=>q.dispose());return g;};
  return {wall:m([arm(-.6,0,7,2,3,-.25,2.85),arm(5.6,1.6,10.6,3,2.6,-.1,2.7),new T.CylinderGeometry(1.8,1.8,2.9,14).translate(10.9,1.3,3.1),arm(8.91,1.72,8.49,3.22,.5,-upper+.9,-.1)]),glassDark:m([arm(.2,.21,6.4,1.84,3.05,.95,2.05),arm(7.3,2.08,10,2.83,2.65,.95,2.05),arm(9.05,1.3,8.35,3.64,.5,-upper+.05,-upper+1)])};})();
 const bridges=gates.map(g=>{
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
  const caps=['glass','glass','floor','roof'].map(k=>{const m=unit(k,group);m.visible=false;return m;});   // the far corner of the docking head
  const idle=new T.Group();idle.position.set(x1+5,upper,g.z);for(const k in rest){const m=new T.Mesh(rest[k],mats[k]);m.castShadow=k==='wall';idle.add(m);}group.add(idle);
  const status=unit('screen',fixed);setBox(status,x1-.08,upper+2.55,g.z,.15,.26,1.1);
  let board=null;
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=96;const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const display=new T.Mesh(new T.PlaneGeometry(4.6,1.15),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));display.position.set(x1-.32,upper+2.1,g.z-4.2);display.rotation.y=-Math.PI/2;outside.add(display);
    board={canvas,texture,last:''};
  }
  return {...g,group,idle,start,front,barrier,segments,caps,status,board,progress:0,target:null,plane:null,collision:false};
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
   if(old!==dock){for(const s of b.segments)for(const m of s.all)(dock?addWalk:removeWalk)(m);for(const m of b.caps)(dock?addWalk:removeWalk)(m);if(dock)removeWalk(b.barrier);else addWalk(b.barrier);}
   b.barrier.visible=!dock;b.idle.visible=b.progress<=.015;
   if(!b.target){for(const s of b.segments)s.gr.visible=false;for(const m of b.caps)m.visible=false;continue;}
   const retract=new T.Vector3(b.start.x+3,upper,b.z);
   const t=retract.clone().lerp(b.target,b.progress);
   // Final section approaches the left door perpendicular to the fuselage.
   const elbow=new T.Vector3(t.x,t.y,t.z+Math.max(.6,3.1*b.progress));
   segment(b.segments[0],b.start,elbow);
   segment(b.segments[1],elbow,t,1.65);
   {const len=elbow.distanceTo(t),s=Math.sign(b.start.x-elbow.x)||1,g=b.segments[1];for(const [m,z] of [[g.left,.825],[g.right,-.825]])setBox(m,.2,1.28,z,Math.max(.15,len-1),2.56,.09);
    setBox(b.caps[0],elbow.x+s*.2,elbow.y+1.28,elbow.z+1.33,2.3,2.56,.09);setBox(b.caps[1],elbow.x-s*.9,elbow.y+1.28,elbow.z+.2,.09,2.56,2.3);setBox(b.caps[2],elbow.x-s*.2,elbow.y-.095,elbow.z,1.5,.18,2.66);setBox(b.caps[3],elbow.x-s*.2,elbow.y+2.655,elbow.z,1.6,.16,2.75);for(const m of b.caps)m.visible=b.progress>.015;}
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
   const c=b.board.canvas.getContext('2d');c.setTransform(.75,0,0,.75,0,0);c.fillStyle='#102d3b';c.fillRect(0,0,512,128);c.fillStyle='#6de1ce';c.font='bold 26px sans-serif';c.fillText(b.id+'  /  '+state,18,35,475);c.fillStyle='#ffffff';c.font='bold 37px sans-serif';c.fillText(flight,18,92,475);b.board.texture.needsUpdate=true;
  }
 }
 function bridgeFor(P){return bridges.find(b=>b.plane===P&&b.collision)||null;}
 for(const b of batches.values()){
  const geometry=mergeGeometries(b.geo);b.geo.forEach(g=>g.dispose());if(!geometry)continue;
  const mesh=new T.Mesh(geometry,mats[b.mat]);mesh.name=b.parent.name+'_'+b.mat;mesh.receiveShadow=true;mesh.castShadow=b.parent===outside&&!mats[b.mat].transparent&&!mats[b.mat].isMeshBasicMaterial; b.parent.add(mesh);
  if(b.collision){geometry.computeBoundsTree?.();airportWalk.push(mesh);if(b.parent===outside)blockMeshes.push(mesh);}
 }
 // Remove the old non-walkable jetways and shell, replacing them as one system.
 for(const m of oldShell){m.removeFromParent();for(const list of [airportWalk,blockMeshes]){let i;while((i=list.indexOf(m))!==-1)list.splice(i,1);}}
 root.updateMatrixWorld(true);
 const anchor=new T.Vector3(-440,4,1400);
 function updateDoors(p,dt=1/60){
  for(const d of doors){
   const target=p&&Math.hypot(p.x-d.x,p.z-d.z)<6.5&&p.y<4.5?1:0;if(target===d.open)continue;
   d.open+=T.MathUtils.clamp(target-d.open,-Math.min(1,dt*3),Math.min(1,dt*3));if(Math.abs(target-d.open)<.003)d.open=target;
   for(const l of d.leaves){l.g.position.z=d.z+l.side*(DW/4+DW/2*.97*d.open);l.g.updateMatrixWorld(true);}
  }
 }
 /** moving stairs and walkways carry whoever stands on them */
 function carry(p,dt){return carryOn(interior.moves,p,dt);}
 const near=(cam,x,y)=>cam.x>-499-x&&cam.x<-392+x&&cam.z>z0-x&&cam.z<z1+x&&cam.y<y;
 return {root,inside,outside,doors,bridges,updateBridges,updateGateBoards,bridgeFor,carry,interior,entry:new T.Vector3(-455.6,G+.04,1229),entryYaw:-Math.PI/2,exit:new T.Vector3(-378,.18,1289),hall:new T.Box3(new T.Vector3(-500,-1,z0-1),new T.Vector3(x1+1,20,z1+1)),
  load(){interior.load();},get actions(){return interior.actions;},
  contains(p){return p.x>-459&&p.x<x1&&p.z>z0&&p.z<z1&&within(OUTLINE,p.x,p.z);},
  updateDoors,
  update(cam){if(near(cam,90,60))interior.tick();else if(!near(cam,420,260))interior.drop();inside.visible=near(cam,120,70);interior.detail(cam.x>-485&&cam.x<-355&&cam.z>z0-35&&cam.z<z1+35&&cam.y<22);outside.visible=cam.distanceToSquared(anchor)<6500**2;},
  stats(){return {meshes:inside.children.length+outside.children.length,doors:doors.length,legacyShellRemoved:oldShell.length,checkIn:47,gates:bridges.length,levels:4,...interior.stats()};}};
}
