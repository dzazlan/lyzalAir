// Original, lightweight Boeing-inspired geometry for AI visitors and takeover.
// No downloaded aircraft models; the same scale, controls and door conventions
// as the existing fleet. The interiors are simplified and batched.
import * as T from './lib/three.module.min.js';
import {mergeGeometries} from './lib/jsm/utils/BufferGeometryUtils.js';
export const BOEING = {
 'B737-800':{label:'Boeing 737-800',note:'International narrow-body jet',m:65000,S:124.6,span:35.8,jet:true,T:240e3,vs1:140,vs0:108,vr:140,cd0:.023,eye:[.47,.65,2.9],stairs:'Door_1L',sound:'a320',spin:'FanSpin',roll:38,cam:45,minRunway:1750,model:'B737-800',length:39.5,radius:1.88,gearH:3.35,tail:7.9},
 'B787-9':{label:'Boeing 787-9',note:'International wide-body jet',m:192000,S:377,span:60.1,jet:true,T:640e3,vs1:150,vs0:116,vr:148,cd0:.021,eye:[.61,.85,3.55],stairs:'Door_1L',sound:'a330',spin:'FanSpin',roll:30,cam:66,minRunway:2450,model:'B787-9',length:62.8,radius:2.79,gearH:4.8,tail:12.1}
};
export function buildBoeing(id){
 const s=BOEING[id];if(!s)throw Error('Unknown jet '+id);
 const {length:L,radius:R,span,gearH,tail}=s, nose=L/2, floor=-R*.30, dZ=nose-(id==='B787-9'?7:5.1), front=dZ+.52,back=dZ-.52;
 const root=new T.Group(), body=new T.Group();root.add(body);body.userData.ground_offset_m=gearH;
 const white=new T.MeshStandardMaterial({name:'Livery_White',color:0xffffff,roughness:.45,metalness:.15,side:T.DoubleSide});
 const cabin=new T.MeshStandardMaterial({name:'Cabin_Panel',color:0xcbd7db,roughness:.7,side:T.DoubleSide});
 const dark=new T.MeshStandardMaterial({name:'Cockpit_Panel',color:0x22333e,roughness:.38,metalness:.25});
 const metal=new T.MeshStandardMaterial({name:'Metal_Brushed',color:0x8898a4,roughness:.32,metalness:.72});
 const tire=new T.MeshStandardMaterial({name:'Rubber_Tire',color:0x21272b,roughness:.92});
 const seatMat=new T.MeshStandardMaterial({name:'Seat_Fabric',color:0x365d78,roughness:.9});
 const clips=[],seats=[];
 function mesh(p,name,g,m,x=0,y=0,z=0){const v=new T.Mesh(g,m);v.name=name;v.position.set(x,y,z);p.add(v);return v;}
 function box(p,name,m,x,y,z,w,h,d){return mesh(p,name,new T.BoxGeometry(w,h,d),m,x,y,z);}
 const taper=z=>z>nose-R*3?Math.sqrt(Math.max(.00005,1-((z-(nose-R*3))/(R*3))**2)):z<-nose+R*4.4?Math.max(.018,Math.pow((z+nose)/(R*4.4),.63)):1;
 const center=z=>z<-nose+R*4.4?R*.25*(1-taper(z)):0;
 // Curved skin with an actual forward-left door aperture (not a sticker).
 const lower=Math.asin(floor/R),upper=Math.asin(Math.min(.94,(floor+1.92)/R));
 const zs=[-nose,...Array.from({length:55},(_,i)=>-nose+L*(i+1)/56),back,front,nose].sort((a,b)=>a-b);
 const as=[-Math.PI,...Array.from({length:40},(_,i)=>-Math.PI+(i+1)*2*Math.PI/41),lower,upper,Math.PI].sort((a,b)=>a-b);
 const point=(z,a)=>[R*taper(z)*Math.cos(a),center(z)+R*taper(z)*Math.sin(a),z];
 function patch(zvals,avals,cut=false){
  const pos=[],idx=[];for(const z of zvals)for(const a of avals)pos.push(...point(z,a));
  for(let i=0;i<zvals.length-1;i++)for(let j=0;j<avals.length-1;j++){
   const z=(zvals[i]+zvals[i+1])/2,a=(avals[j]+avals[j+1])/2;
   if(cut&&z>back&&z<front&&a>lower&&a<upper)continue;
   const v=i*avals.length+j,w=v+avals.length;idx.push(v,v+1,w+1,v,w+1,w);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 mesh(body,'Fuselage',patch(zs,as,true),white);
 const pivot=new T.Group();pivot.name='Door_1L_Pivot';pivot.position.set(R,0,front);body.add(pivot);
 const door=patch([back,back+.26,dZ,front-.26,front],as.filter(a=>a>=lower&&a<=upper));
 door.translate(-R,0,-front);mesh(pivot,'Door_1L',door,white);
 const track=(name,values)=>new T.NumberKeyframeTrack(name,[0,1.3],values);
 clips.push(new T.AnimationClip('Door_1L_Open',1.3,[track('Door_1L_Pivot.rotation[y]',[0,-1.6])]),new T.AnimationClip('Door_1L_Close',1.3,[track('Door_1L_Pivot.rotation[y]',[-1.6,0])]));
 // Tapered, swept three-dimensional wings, stabilizers and distinct tips.
 function foil(name,points,thick,mat=white){
  const sh=new T.Shape();points.forEach(([x,z],i)=>(i?sh.lineTo(x,-z):sh.moveTo(x,-z)));sh.closePath();
  const g=new T.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:thick*.16,bevelThickness:thick*.20});g.rotateX(-Math.PI/2);g.translate(0,-R*.48,0);return mesh(body,name,g,mat);
 }
 for(const side of [-1,1]){
  const label=side>0?'L':'R',half=span/2;
  foil('Wing_'+label,[[side*R, L*.14],[side*half,-L*.14],[side*half,-L*.20],[side*R,-L*.19]],R*.19);
  if(id==='B737-800'){const w=box(body,'Winglet_'+label,white,side*(half-.15),.5,-L*.17,.18,2.3,1.35);w.rotation.z=-side*.17;}
  else foil('Winglet_'+label,[[side*(half-3),-L*.12],[side*half,-L*.14],[side*half,-L*.21],[side*(half-3),-L*.18]],.16);
  const stabilizer=foil('Stabilizer_H_'+label,[[side*.5,-L*.31],[side*span*.20,-L*.43],[side*span*.20,-L*.47],[side*.5,-L*.45]],.17);stabilizer.position.y=R*.48;
  const ex=side*span*.155,ey=-R*.9,ez=L*.01,er=R*(id==='B787-9'?.67:.63),el=R*2.55;
  box(body,'Pylon_'+label,white,ex,ey+er,ez,.38,er*1.6,el*.53);
  const ng=new T.CylinderGeometry(er*.92,er,el,24,4,true);ng.rotateX(Math.PI/2);
  mesh(body,'Nacelle_'+label,ng,white,ex,ey,ez);
  const rim=new T.TorusGeometry(er*.94,er*.075,8,24);mesh(body,'Inlet_'+label,rim,metal,ex,ey,ez+el/2);
  mesh(body,'Engine_core_'+label,new T.CircleGeometry(er*.86,24),dark,ex,ey,ez+el*.42);
  const fp=new T.Group();fp.name='Fan_'+label;fp.position.set(ex,ey,ez+el*.43);body.add(fp);const blades=[];
  for(let i=0;i<15;i++)blades.push(new T.BoxGeometry(er*.11,er*.7,.045).translate(0,er*.36,0).rotateZ(i*Math.PI*2/15));
  mesh(fp,'Fan_blades',mergeGeometries(blades),metal);blades.forEach(g=>g.dispose());
  clips.push(new T.AnimationClip('_spin_'+label,1,[new T.NumberKeyframeTrack(fp.name+'.rotation[z]',[0,1],[0,Math.PI*2])]));
 }
 const fs=new T.Shape();fs.moveTo(-L*.25,R*.60);fs.lineTo(-L*.43,tail);fs.lineTo(-L*.48,tail);fs.lineTo(-L*.46,R*.60);fs.closePath();
 const fg=new T.ExtrudeGeometry(fs,{depth:.30,bevelEnabled:true,bevelSize:.22,bevelThickness:.12,bevelSegments:1});fg.rotateY(-Math.PI/2);fg.translate(.15,0,0); // local shape X is longitudinal z
 mesh(body,'Stabilizer_V',fg,white);
 const spinTracks=clips.filter(c=>c.name.startsWith('_spin')).flatMap(c=>c.tracks);clips.push(new T.AnimationClip('FanSpin',1,spinTracks));
 const gear=new T.Group();gear.name='Gear_Pivot';body.add(gear);
 for(const [x,z,w] of [[0,L*.32,.36],[-R*.83,-L*.08,.48],[R*.83,-L*.08,.48]]){
  box(gear,'Gear_Strut',metal,x,(-gearH-R*.6)/2,z,.16,gearH-R*.6,.17);
  const chrome=new T.CylinderGeometry(.072,.072,(gearH-R*.6)*.42,10);
  mesh(gear,'Gear_Oleo',chrome,metal,x,-gearH+w+(gearH-R*.6)*.28,z);
  const torsion=new T.BoxGeometry(.115,.28,.12);const link=mesh(gear,'Gear_TorqueLink',torsion,metal,x,-gearH+w+.32,z+.14);link.rotation.x=.48;
  for(const sign of [-1,1]){
   const g=new T.CylinderGeometry(w,w,.32,14).rotateZ(Math.PI/2);mesh(gear,'Wheel',g,tire,x+sign*.25,-gearH+w,z);
   const hub=new T.CylinderGeometry(w*.46,w*.46,.035,12).rotateZ(Math.PI/2);mesh(gear,'Wheel_Hub',hub,metal,x+sign*.42,-gearH+w,z);
  }
 }
 clips.push(new T.AnimationClip('GearRetract',4,[new T.NumberKeyframeTrack('Gear_Pivot.position[y]',[0,4],[0,gearH*.72])]));
 // Batches avoid one mesh per window or seat on mobile.
 const win=[];
 for(const side of [-1,1])for(let z=-nose+R*4.5;z<nose-R*3.8;z+=.8){
  if(side>0&&Math.abs(z-dZ)<.8)continue;
  win.push(new T.SphereGeometry(1,8,6).scale(.035,.20,.145).translate(side*(R+.006),.2,z));
 }
 for(const side of [-1,1])for(let j=0;j<3;j++){
  const z=nose-R*(.95+j*.30),x=side*R*taper(z)*.76;
  win.push(new T.SphereGeometry(1,10,6).scale(.15,.35,.42).translate(x,.57,z));
 }
 mesh(body,'Window_Glass',mergeGeometries(win),dark);win.forEach(g=>g.dispose());
 const interior=new T.Group();interior.name='Cabin_Interior';body.add(interior);
 box(interior,'Cabin_Floor',cabin,0,floor-.08,R*.4,R*1.87,.16,L-R*5.6);
 const rows=[],armrests=[],headrests=[],width=id==='B787-9'?3:2;
 for(let z=nose-R*4.7;z>-nose+R*5;z-=.91){
  if(Math.abs(z-dZ)<1.2)continue;
  for(const sign of [-1,1])for(let j=0;j<width;j++){
   const x=sign*(.62+j*.48);if(Math.abs(x)>.85*R)continue;
   rows.push(new T.BoxGeometry(.43,.14,.48).translate(x,floor+.48,z),new T.BoxGeometry(.43,.82,.12).translate(x,floor+.88,z-.24));
   headrests.push(new T.BoxGeometry(.34,.21,.065).translate(x,floor+1.19,z-.157));
   armrests.push(new T.BoxGeometry(.05,.075,.34).translate(x-sign*.225,floor+.70,z-.015));
   seats.push([x,floor+.55,z]);
  }
 }
 mesh(interior,'Cabin_Seats',mergeGeometries(rows),seatMat);rows.forEach(g=>g.dispose());
 mesh(interior,'Cabin_SeatHeadrests',mergeGeometries(headrests),cabin);headrests.forEach(g=>g.dispose());
 mesh(interior,'Cabin_Armrests',mergeGeometries(armrests),dark);armrests.forEach(g=>g.dispose());
 // Bins, ceiling coves and baseboards are batched, keeping the original
 // walkable center aisle, doors and seat locations.
 const cabinLength=L-R*8.7,midZ=-R*.15,bins=[],trim=[];
 for(const side of [-1,1]){
   bins.push(new T.BoxGeometry(R*.31,.36,cabinLength).translate(side*R*.58,floor+(R<2?1.64:1.88),midZ));
   trim.push(new T.BoxGeometry(R*.24,.045,cabinLength).translate(side*R*.52,floor+(R<2?1.44:1.67),midZ));
   trim.push(new T.BoxGeometry(.035,.11,cabinLength).translate(side*R*.82,floor+.10,midZ));
 }
 mesh(interior,'Cabin_OverheadBins',mergeGeometries(bins),cabin);bins.forEach(g=>g.dispose());
 const strip=new T.MeshStandardMaterial({name:'Cabin_LightStrip',color:0xd8e4f1,emissive:0x8ea5ba,emissiveIntensity:.48,roughness:.62});
 mesh(interior,'Cabin_TrimAndLighting',mergeGeometries(trim),strip);trim.forEach(g=>g.dispose());
 box(interior,'Cabin_Ceiling',cabin,0,floor+2.10,midZ,R*1.12,.065,cabinLength);
 box(interior,'Cockpit_Floor',cabin,0,floor-.08,nose-R*1.9,R*1.35,.16,R*2.2);
 box(interior,'Cockpit_Panel',dark,0,floor+.8,nose-R*1.1,R*1.1,.45,.52);
 const cockpitScreens=new T.MeshStandardMaterial({name:'Cockpit_Display',color:0x173957,emissive:0x235a81,emissiveIntensity:.75,roughness:.22});
 const pc=[],controls=[],seatsG=[];
 for(const side of [-1,1]){
   const x=side*R*.29,z=nose-R*1.75;
   seatsG.push(new T.BoxGeometry(.46,.14,.45).translate(x,floor+.49,z),new T.BoxGeometry(.46,.86,.13).translate(x,floor+.91,z-.25));
   for(let j=0;j<2;j++)pc.push(new T.BoxGeometry(R*.19,.24,.018).translate(x+(j-.5)*R*.21,floor+.91,nose-R*1.1-.273));
   controls.push(new T.CylinderGeometry(.035,.035,.35,8).rotateX(.38).translate(x,floor+.67,nose-R*1.45));
 }
 mesh(interior,'Cockpit_PilotSeats',mergeGeometries(seatsG),seatMat);seatsG.forEach(g=>g.dispose());
 mesh(interior,'Cockpit_Displays',mergeGeometries(pc),cockpitScreens);pc.forEach(g=>g.dispose());
 mesh(interior,'Cockpit_Controls',mergeGeometries(controls),metal);controls.forEach(g=>g.dispose());
 box(interior,'Cockpit_CenterConsole',dark,0,floor+.46,nose-R*1.80,.28,.75,R*.60);
 return {scene:root,animations:clips,seats,livBox:{zmin:-nose,zmax:nose,ymin:-R,ymax:tail+.25}};
}
