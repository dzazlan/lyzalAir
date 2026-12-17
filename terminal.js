// Walkable, original Velana-inspired departures hall. Existing terminal shell,
// apron, gates and coordinates remain intact; physical floor/fixtures are batched.
import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';
export function buildTerminal({scene,airportWalk}){
 const root=new T.Group(), inside=new T.Group(), outside=new T.Group();
 root.name='Velana_Departures_Detail';inside.name='Terminal_Interior';outside.name='Terminal_Exterior';root.add(inside,outside);scene.add(root);
 const palette={
  floor:{color:0xc9d2d4,roughness:.24,metalness:.12}, sand:{color:0xe6ddd0,roughness:.52}, tile:{color:0x738f91,roughness:.34},
  wall:{color:0xeae8e0,roughness:.58}, dark:{color:0x193a45,roughness:.65}, teal:{color:0x107b84,roughness:.49}, blue:{color:0x315b75,roughness:.48},
  silver:{color:0x8d9b9f,metalness:.66,roughness:.4}, glass:{color:0x9dd7df,transparent:true,opacity:.32,metalness:.1,roughness:.16,depthWrite:false},
  glassDark:{color:0x284b5b,metalness:.45,roughness:.22}, wood:{color:0xa17b53,roughness:.62},
  light:{color:0xfff4d9,emissive:0xfff0cf,emissiveIntensity:1.2,roughness:.4}, screen:{color:0x183945,emissive:0x16727b,emissiveIntensity:.7},
  black:{color:0x232c32,roughness:.85}, plant:{color:0x446a43,roughness:.92}
 };
 const mats=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,new T.MeshStandardMaterial(v)]));
 const batches=new Map();
 function shape(parent,mat,g,collision=false){
  const k=parent.name+':'+mat+':'+collision;if(!batches.has(k))batches.set(k,{parent,mat,collision,geo:[]});
  batches.get(k).geo.push(g);
 }
 function box(parent,mat,x,y,z,w,h,d,collision=false){shape(parent,mat,new T.BoxGeometry(w,h,d).translate(x,y,z),collision);}
 function cyl(parent,mat,x,y,z,r,h,rTop=r,collision=false){shape(parent,mat,new T.CylinderGeometry(rTop,r,h,10).translate(x,y,z),collision);}
 // Existing main shell sits at x -499..-392 and z 1178..1629.
 const x0=-490,x1=-420,z0=1192,z1=1607, floor=.18;
 const W=x1-x0,D=z1-z0,midX=(x0+x1)/2,midZ=(z0+z1)/2;
 box(inside,'floor',midX,floor-.1,midZ,W,.2,D,true);
 for(let z=z0+4;z<z1;z+=8){box(inside,'tile',midX,floor+.008,z,W,.012,.045);}
 for(let x=x0+4;x<x1;x+=8)box(inside,'tile',x,floor+.009,midZ,.045,.012,D);
 box(inside,'teal',-467,floor+.015,midZ,2,.02,D-8);
 box(inside,'sand',-489.5,3.8,midZ,.24,7.3,D,true);
 // Inner glass partitions / columns and a large daylight atrium.
 for(let z=z0+5;z<z1-3;z+=12){
  cyl(inside,'wall',-473,5.1,z,.48,10.1,.42,true);cyl(inside,'wall',-426,5.1,z,.48,10.1,.42,true);
  box(inside,'light',-453,9.7,z,19,.055,.10);
  box(inside,'wood',-453,10.1,z,36,.34,.62);
  box(inside,'wall',-453,10.55,z+4,38,.24,5);
  box(inside,'glassDark',-420.2,4.5,z,.16,7.2,1.1);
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
 // Planters and islands of seating give the large terminal scale.
 for(let z=1204;z<z1;z+=29){
  cyl(inside,'sand',-460,.45,z,.74,.65,.66,true);
  cyl(inside,'plant',-460,1.18,z,.57,1.3,.3);
 }
 // Warm patterned coral-inspired facade screen (not a scan of the actual terminal).
 for(let z=1185;z<1625;z+=5.6){
  box(outside,'sand',-499.2,5.6,z,.44,10.5,.74);
  box(outside,'wall',-500.5,3.3,z,.20,.4,3.6);
  box(outside,'wall',-500.5,8.1,z,.20,.40,3.6);
 }
 for(let z=1190;z<1620;z+=22){
  cyl(outside,'wall',-503,4.25,z+.5,.40,8.4,.33,true);
  box(outside,'silver',-499,8.9,z,10,.35,22);
  box(outside,'light',-503,8.65,z,6,.08,.18);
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
 sign('DEPARTURES  •  CHECK-IN',-467,4.4,1270,16,3,Math.PI/2);
 sign('BOARDING GATES',-451,4.4,1380,12,3,Math.PI/2);
 for(let i=0;i<6;i++)sign('GATE '+(i+1),-425,3.7,1252+i*66,4,1.2,-Math.PI/2);
 for(const b of batches.values()){
  const geometry=mergeGeometries(b.geo);b.geo.forEach(g=>g.dispose());if(!geometry)continue;
  const mesh=new T.Mesh(geometry,mats[b.mat]);mesh.name=b.parent.name+'_'+b.mat;mesh.receiveShadow=true;mesh.castShadow=b.parent===outside&&!mats[b.mat].transparent; b.parent.add(mesh);
  if(b.collision){geometry.computeBoundsTree?.();airportWalk.push(mesh);}
 }
 root.updateMatrixWorld(true);
 // Entrance is an explicit transition to avoid walking through the solid legacy shell.
 return {root,inside,outside,entry:new T.Vector3(-455,floor+.04,1208),exit:new T.Vector3(-380,.18,1212),
  contains(p){return p.x>x0&&p.x<x1&&p.z>z0&&p.z<z1;},
  update(cam){inside.visible=cam.x>-520&&cam.x<-390&&cam.z>1160&&cam.z<1650&&cam.y<45;outside.visible=cam.distanceToSquared(new T.Vector3(-490,4,1400))<2200**2;},
  stats(){return {meshes:inside.children.length+outside.children.length,signs:signs.length,checkIn:47,gates:6};}};
}
