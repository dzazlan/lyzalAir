// Fuel: how much each plane has, how fast it goes, and the hose of the fuel truck.
export const TANK_HOURS=4;        // a full tank at cruise power; the longest flight in the Maldives takes about two
export const START=.5;            // a new flight never begins with less
export const RESERVE=.1;          // with "Never run out" on, the gauge stops here and the engines keep going
export const FILL_SECONDS=25;     // from empty to full
/** Part of a full tank used per second. Cruise power is about .65. */
export const burnRate=n=>(.12+.88*Math.pow(Math.min(1,Math.max(0,n))/.65,1.2))/(TANK_HOURS*3600);
/** One step of flying. Returns the new level and what to tell the pilot: 'low', 'verylow' or 'empty'. */
export function burn(level,n,dt,never=true){
 const floor=never?Math.min(level,RESERVE):0,now=Math.max(floor,level-burnRate(n)*dt),past=v=>level>v&&now<=v;
 return {level:now,say:now<=0&&level>0?'empty':past(.1)?(never?'':'verylow'):past(.2)?'low':''};
}
/** Distance from a point beside the plane (in the plane's own directions) to its body or wings. */
export function besidePlane(x,z,P){
 const seg=(ax,az,bx,bz)=>{const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-ax-dx*t,z-az-dz*t);};
 return Math.min(seg(0,P.noseZ*.8,0,-P.noseZ*.8),seg(P.spec.span*.4,-1,-P.spec.span*.4,-1));
}
export function createFuel({THREE:T,scene,planes,store,toast,shade}){
 const levels=store.get('fuelLevels',{})||{},ray=new T.Raycaster(),v=new T.Vector3(),w=new T.Vector3();let never=store.get('fuelNever',true),pump=null,saveT=0,mats=null;
 const get=P=>{const l=levels[P.id];return Number.isFinite(l)?Math.min(1,Math.max(0,l)):1;},set=(P,l)=>{levels[P.id]=Math.min(1,Math.max(0,l));};
 const save=()=>store.set('fuelLevels',Object.fromEntries(Object.entries(levels).map(([k,l])=>[k,Math.round(l*1e4)/1e4])));
 /** The plane that the truck's hose can reach, or null. */
 function reach(c){let best=null,bd=9;for(const P of Object.values(planes)){if(P.wrecked||P.water||!P.root.visible||Math.abs(P.root.position.y-P.gearH-c.g.position.y)>2.5||P.root.position.distanceTo(c.g.position)>70)continue;
  P.root.updateMatrixWorld(true);P.root.worldToLocal(v.copy(c.g.position));const d=besidePlane(v.x,v.z,P)-c.wid/2;if(d<bd){bd=d;best=P;}}return best;}
 function hoseTo(c,P){   // from the cabinet on the near side of the truck, along the ground, up to the underside of the wing
  c.g.updateMatrixWorld(true);P.root.updateMatrixWorld(true);P.root.worldToLocal(v.copy(c.g.position));const side=v.x>=0?1:-1,x=side*Math.min(P.spec.span*.22,Math.max(2.2,Math.abs(v.x)-2)),z=-1.2;
  const low=P.root.localToWorld(new T.Vector3(x,-P.gearH+.05,z));let top=null;ray.set(low,new T.Vector3(0,1,0));ray.far=P.gearH+8;
  for(const h of ray.intersectObjects(P.meshes,false))if(!h.object.userData.damageOriginal&&h.object.name!=='Airstairs'&&h.distance>.5){top=h.point;break;}
  top??=low.clone().setY(low.y+P.gearH);c.g.worldToLocal(w.copy(low));const s=w.x>=0?1:-1,A=c.g.localToWorld(new T.Vector3(s*1.2,.92,1.1)),B=c.g.localToWorld(new T.Vector3(s*1.75,.06,1.0)),y=A.y-.80;
  const mid=B.clone().lerp(low,.5);mid.y=y;mid.x+=(low.z-B.z)*.12;mid.z-=(low.x-B.x)*.12;low.y=y;const near=low.clone().lerp(mid,.25);near.y=y;
  const path=new T.CatmullRomCurve3([A,B,mid,near,low.clone().setY(y+.5),top],false,'centripetal'),g=new T.Group();mats??=[new T.MeshStandardMaterial({color:0x17181a,roughness:.75}),new T.MeshStandardMaterial({color:0xf2b414,roughness:.45})];
  g.add(new T.Mesh(new T.TubeGeometry(path,44,.055,7),mats[0]));const n=new T.Mesh(new T.CylinderGeometry(.09,.13,.42,12),mats[1]);n.position.copy(top).y-=.2;g.add(n);for(const m of g.children)m.castShadow=true;shade?.(g);scene.add(g);return g;}
 function stop(say){if(!pump)return;const p=pump;pump=null;if(p.hose){p.hose.removeFromParent();p.hose.children.forEach(m=>m.geometry.dispose());}save();if(say)toast(say,2400);}
 function start(P,c=null){if(!P)return false;if(get(P)>=.995){toast(P.spec.label+': the tank is full',1800);return false;}stop();pump={P,c,hose:c?hoseTo(c,P):null,at:P.root.position.clone(),from:c?.g.position.clone()};toast('Refuelling '+P.spec.label+'…',1600);return true;}
 return {get,set,save,reach,start,stop,get pump(){return pump;},get never(){return never;},setNever(on){never=on;store.set('fuelNever',on);},
  /** A new flight starts with at least half a tank. */
  ready(P){if(get(P)<START)set(P,START);},
  use(P,n,dt){const r=burn(get(P),n,dt,never);set(P,r.level);return r.say;},
  /** where: the plane's place now (the one being flown keeps its own) */
  step(dt,where){if((saveT+=dt)>10){saveT=0;if(Object.keys(levels).length)save();}if(!pump)return;const {P,c}=pump,p=where(P);
   if(!planes[P.id]||P.wrecked||p.distanceTo(pump.at)>(c?.4:12)||c&&c.g.position.distanceTo(pump.from)>.6)return stop('Hose off · tank '+Math.round(get(P)*100)+'%');
   set(P,get(P)+dt/FILL_SECONDS);if(get(P)>=1)stop(P.spec.label+' is full. Ready to fly!');}};
}
