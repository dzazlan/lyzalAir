// Lyzal Air's ground vehicles (models/GroundCrew.glb, models/RampCars.glb): the tug that hooks on to a nose wheel and moves the plane, and the loader's deck.
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a)),cap=(v,a,b)=>Math.min(b,Math.max(a,v));
export const HOOK=2.86,LEAD=2.75,TOW_TOP=5;   // tug middle to its hook, length of the bar as modelled, m/s with a plane
// Where they wait: [vehicle, x east, z south, heading]. Heading 90 looks east, -90 west (to the terminal).
export const SPOTS=[
 ['VEH_Pushback_Tug',-391,1399,90],['VEH_Pushback_Tug',-391,1471,90],['VEH_Pushback_Tug',-366,870,90],['VEH_Pushback_Tug',-366,960,90],
 ['VEH_Fuel_Truck',-338,1435,-90],['VEH_Fuel_Truck',-326,892.5,-90],['VEH_Fuel_Truck',-352,1782,-90],
 ['VEH_Cargo_Loader',-350,1361,-90],['VEH_Cargo_Loader',-340,1507,-90],['VEH_Cargo_Loader',-326,1027.5,-90],
 ['VEH_Catering_Truck',-352,1296,-90],['VEH_Catering_Truck',-344,1578,-90],['VEH_Catering_Truck',-326,937.5,-90],['VEH_Baggage_Tractor',-364,1430,90]];
export const ROUNDS=[
 ['VEH_Fuel_Truck',[[-304,1590],[-304,1595,10],[-294,1595],[-294,1215],[-304,1215],[-304,1361,14]]],
 ['VEH_Pushback_Tug',[[-291,1180],[-291,712],[-300,712],[-300,870,8],[-300,1190]]],
 ['VEH_Baggage_Tractor',[[-304,1215],[-304,1345],[-311,1354],[-330,1354,14],[-337,1361],[-330,1368],[-311,1368],[-304,1377],[-304,1520],[-304,1570],[-294,1575],[-294,1210]]]];
const EYE=2.47,AXLE=-1,TAIL=1.63;   // of a baggage cart, from its middle: the eye of the towbar, the back axle, the hook for the next one
/** One step of plane and tug: the tug holds the nose wheel, the main wheels roll without slipping. s=1: hooked at the front of the tug. */
export function towPose(t,v,dt){
 const ty=t.yaw+(t.s>0?Math.PI:0)+t.delta,dx=Math.sin(ty)*v*dt,dz=Math.cos(ty)*v*dt,yaw=t.yaw+(dx*Math.cos(t.yaw)-dz*Math.sin(t.yaw))/t.L,nx=t.nx+dx,nz=t.nz+dz;
 const head=yaw+(t.s>0?Math.PI:0)+t.delta,far=t.s*(HOOK+t.bar);
 return {nx,nz,yaw,x:nx-Math.sin(yaw)*t.zn,z:nz-Math.cos(yaw)*t.zn,head,tx:nx-Math.sin(head)*far,tz:nz-Math.cos(head)*far};
}
export function createGroundCrew({THREE:T,planes,under,solid,inTerminal,others,toggleDoor,setPose,toast}){
 const v=new T.Vector3(),q=new T.Quaternion(),UP=new T.Vector3(0,1,0),yawOf=P=>{v.set(0,0,1).applyQuaternion(P.root.quaternion);return Math.atan2(v.x,v.z);};
 const gear=P=>{if(P.gearZ)return P.gearZ;const z=re=>{const l=[];P.root.traverse(o=>{if(re.test(o.name)&&/_Pivot$/.test(o.name)){let y=0,n=o;while(n&&n!==P.root){y+=n.position.z;n=n.parent;}l.push(y);}});return l.length?l.reduce((a,b)=>a+b)/l.length:null;};
  const n=z(/^Gear_Nose/),m=z(/^Gear_Main/);return P.gearZ={n:n??P.noseZ*.68,m:m??-1};};
 const barFor=P=>Math.max(LEAD,P.noseZ-gear(P).n+.5);
 /** The plane this tug can take hold of from where it stands, or null. */
 function reach(c){
  if(c.tow||!c.hook)return null;const p=c.g.position,dx=Math.sin(c.yaw),dz=Math.cos(c.yaw);let best=null,bd=5;
  for(const P of Object.values(planes)){if(P.wrecked||P.water||P.spec.fixedFloat||!P.root.visible||P.root.position.distanceTo(p)>60||Math.abs(P.root.position.y-P.gearH-p.y)>2.5)continue;
   const y=yawOf(P),fx=Math.sin(y),fz=Math.cos(y),n=gear(P).n,nx=P.root.position.x+fx*n,nz=P.root.position.z+fz*n,far=HOOK+barFor(P),al=dx*fx+dz*fz;
   for(const s of [1,-1]){if(al*s>-.35)continue;const d=Math.hypot(p.x+dx*far*s-nx,p.z+dz*far*s-nz);if(d<bd){bd=d;best={P,s};}}}
  return best;}
 function hook(c){
  const r=reach(c);if(!r)return false;const P=r.P,yaw=yawOf(P),g=gear(P),R=P.root;
  for(const n in P.doors)if(P.doors[n]&&!/Cockpit|Lav|Inner/.test(n))toggleDoor(n,P);
  c.tow={P,s:r.s,yaw,delta:cap(angle(c.yaw-yaw-(r.s>0?Math.PI:0)),-1.05,1.05),L:Math.max(2,g.n-g.m),zn:g.n,bar:barFor(P),nx:R.position.x+Math.sin(yaw)*g.n,nz:R.position.z+Math.cos(yaw)*g.n,
   lean:q.setFromAxisAngle(UP,-yaw).multiply(R.quaternion).clone(),up:R.position.y-under(R.position.x,R.position.z,R.position.y-P.gearH+.5).y,stairs:!!P.stairs?.visible,ease:0,from:c.g.position.clone()};
  if(P.stairs)P.stairs.visible=false;c.speed=0;c.thr=0;
  if(c.bar){c.bar.visible=true;c.bar.position.z=r.s*HOOK;c.bar.rotation.y=r.s>0?0:Math.PI;c.bar.scale.z=c.tow.bar/LEAD;}
  toast(P.spec.label+' hooked up\n'+(r.s>0?'Drive forward to push it back':'Drive forward to pull it'),2600);return true;}
 function release(c){const t=c.tow;if(!t)return;c.tow=null;c.speed=0;c.thr=0;if(c.bar)c.bar.visible=false;if(t.stairs&&t.P.stairs)t.P.stairs.visible=true;}
 // places of a plane that must stay clear: nose, tail, wing tips and half way along
 const marks=P=>P.towMarks??=(()=>{const w=P.spec.span/2,z=P.noseZ;return [[0,z],[0,-z*1.05],[0,z*.5],[0,-z*.55],[w,-2.5],[-w,-2.5],[w*.55,-.5],[-w*.55,-.5]];})();
 function trouble(P,x,z,yaw,y){let n=0;const s=Math.sin(yaw),k=Math.cos(yaw);
  for(const [a,b] of marks(P)){const X=x+k*a+s*b,Z=z-s*a+k*b;if(solid(X,Z,y+2)||inTerminal(X,Z))n++;
   for(const o of others(P)){const p=o.root.position,dx=X-p.x,dz=Z-p.z,R=Math.max(o.spec.span/2,o.noseZ*1.2);if(dx*dx+dz*dz>R*R)continue;const h=yawOf(o),lx=Math.abs(dx*Math.cos(h)-dz*Math.sin(h)),lz=dx*Math.sin(h)+dz*Math.cos(h);if(lx<3&&lz<o.noseZ+.5&&lz>-o.noseZ*1.1||lx<o.spec.span/2&&lz<3&&lz>-6)n++;}}
  return n;}
 function tow(c,dt){
  const t=c.tow,P=t.P,R=P.root;c.speed=cap(c.speed,-TOW_TOP,TOW_TOP);
  t.delta+=cap(cap(c.steer,-1,1)*1.05-t.delta,-1,1)*Math.min(1,Math.abs(c.speed)/1.2)*Math.min(1,dt*1.6);
  let o=towPose(t,c.speed,dt),out={bump:0};
  if(Math.abs(c.speed)>.01){
   const y=R.position.y-P.gearH,g=under(o.x,o.z,y+.5),n=under(o.nx,o.nz,y+.5),k=under(o.tx,o.tz,y+.5);
   if(g.water||n.water||k.water||Math.abs(g.y-y)>1||Math.abs(n.y-y)>1||solid(o.tx,o.tz,y+1)||trouble(P,o.x,o.z,o.yaw,y)>trouble(P,R.position.x,R.position.z,t.yaw,y)){out.bump=Math.abs(c.speed);out.stop=true;c.speed=0;o=towPose(t,0,dt);}}
  t.yaw=o.yaw;t.nx=o.nx;t.nz=o.nz;
  const y=under(o.x,o.z,R.position.y-P.gearH+.5);if(!y.water)R.position.y+=(y.y+t.up-R.position.y)*Math.min(1,dt*10);
  R.position.x=o.x;R.position.z=o.z;R.quaternion.setFromAxisAngle(UP,t.yaw).multiply(t.lean);R.updateMatrixWorld(true);setPose(P);
  t.ease=Math.min(1,t.ease+dt*1.6);const e=t.ease*t.ease*(3-2*t.ease),p=c.g.position,u=under(o.tx,o.tz,p.y+.5);
  p.x=t.from.x+(o.tx-t.from.x)*e;p.z=t.from.z+(o.tz-t.from.z)*e;if(!u.water)p.y+=(u.y-p.y)*Math.min(1,dt*12);
  c.yaw+=angle(o.head-c.yaw)*(t.ease<1?Math.min(1,dt*6):1);c.pitch=c.roll=0;c.vy=0;c.g.rotation.set(0,c.yaw,0,'YXZ');return out;}
 /** Fits the moving parts to a vehicle made by the game. */
 function fit(c,e){
  if(e.hook){c.hook=e.hook;c.model.traverse(o=>{if(o.name==='Towbar')c.bar=o;});if(c.bar)c.bar.visible=false;}
  if(e.lift){const n={};c.model.traverse(o=>{if(/^(Deck|Arm_A|Arm_B|Gangway)$/.test(o.name))n[o.name]=o;});c.lift={h:0,go:0,max:e.lift,arm:e.arm,base:e.base,drop:e.drop||0,n};}
  if(e.hitch){c.hitch=e.hitch;c.train=[];c.model.traverse(o=>{if(/^Cart_\d$/.test(o.name))c.train.push({o,x:0,z:0,yaw:0});});c.train.sort((a,b)=>a.o.name<b.o.name?-1:1);}
  return c;}
 /** The carts behind a baggage tractor: each back axle rolls after the hook in front of it. */
 function train(c){
  const p=c.g.position,far=!c.last||Math.hypot(p.x-c.last.x,p.z-c.last.z)>4,moved=far||p.x!==c.last.x||p.z!==c.last.z||c.yaw!==c.last.yaw;if(!moved)return;c.last={x:p.x,z:p.z,yaw:c.yaw};
  let x=p.x-Math.sin(c.yaw)*c.hitch,z=p.z-Math.cos(c.yaw)*c.hitch,before=c.yaw;const s=Math.sin(c.yaw),k=Math.cos(c.yaw),len=EYE-AXLE;
  for(const t of c.train){
   if(far){t.x=x-Math.sin(before)*len;t.z=z-Math.cos(before)*len;}
   let yaw=Math.atan2(x-t.x,z-t.z);yaw=before+cap(angle(yaw-before),-1.35,1.35);t.yaw=yaw;t.x=x-Math.sin(yaw)*len;t.z=z-Math.cos(yaw)*len;
   const X=x-Math.sin(yaw)*EYE-p.x,Z=z-Math.cos(yaw)*EYE-p.z;t.o.position.set(X*k-Z*s,0,X*s+Z*k);t.o.rotation.y=yaw-c.yaw;
   x-=Math.sin(yaw)*(EYE+TAIL);z-=Math.cos(yaw)*(EYE+TAIL);before=yaw;}}
 function decks(list,dt){for(const c of list){if(c.train)train(c);const l=c.lift;if(!l||!l.go)continue;const h=cap(l.h+l.go*.62*dt,0,l.max);if(h===l.h)continue;l.h=h;if(l.set){l.set(h);continue;}l.n.Deck.position.y=h;if(l.n.Gangway)l.n.Gangway.position.y=-Math.min(h,l.drop);const a=Math.asin(Math.min(1,h/l.arm));for(const [k,s] of [['Arm_A',1],['Arm_B',-1]]){l.n[k].position.y=l.base+h/2;l.n[k].rotation.x=s*a;}}}
 return {reach,hook,release,tow,fit,decks,gear};
}
