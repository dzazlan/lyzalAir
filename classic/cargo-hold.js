// Driving into planes that have a ramp at the back, and flying with the vehicle on board. Nothing new is drawn and no shape is tested:
// the floor of the hold and the ramp are a few numbers per plane (metres, in the plane's own frame: nose +z, left +x).
const D2R=Math.PI/180,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** floor: its height; width: half of it; front, hinge: where the floor ends; len, slope: the open ramp; high: room above the floor; time: how long the ramp takes */
export const HOLDS={
 An22:{floor:-2.34,width:2.23,front:10.3,hinge:-9.72,len:6.89,slope:14.4,high:3.95,time:3.5},
 A400M:{floor:-1.72,width:1.95,front:11.2,hinge:-5,len:5.48,slope:14,high:3.75,time:3},
 Tiltrotor:{floor:-.98,width:.83,front:2.8,hinge:-3.7,len:2.13,slope:14.7,high:1.85,time:2.5}};
/** Height of the way in at z: hold floor, then the ramp; null before the foot of the ramp and beyond the front wall. */
export function way(H,z){if(z>H.front)return null;if(z>=H.hinge)return H.floor;const d=H.hinge-z,foot=H.len*Math.cos(H.slope*D2R);return d>foot?null:H.floor-d*Math.tan(H.slope*D2R)}
export const fits=(H,wid,high)=>wid<=H.width*2-.1&&high<=H.high;
/** Where a vehicle of this length is made fast: as it stands, but off the ramp and clear of the others. Places are [middle, length]. null: no room. */
export function stow(H,z,len,taken){
 const lo=H.hinge+len/2+.15,hi=H.front-len/2-.1;if(hi<lo)return null;const ok=q=>q>=lo-1e-6&&q<=hi+1e-6&&taken.every(([m,l])=>Math.abs(m-q)>=(l+len)/2+.3-1e-6);
 const at=clamp(z,lo,hi),all=[at,...taken.flatMap(([m,l])=>[m-(l+len)/2-.3,m+(l+len)/2+.3])].filter(ok);return all.length?all.sort((a,b)=>Math.abs(a-z)-Math.abs(b-z))[0]:null}
export function createCargoHolds({THREE:T,cars,planes,toast,toggleDoor,flyingPlane=()=>null}){
 const v=new T.Vector3(),w=new T.Vector3(),q=new T.Quaternion(),UP=new T.Vector3(0,1,0),f=new T.Vector3();
 let on=null,say=0;   // on: the way in that the driven vehicle is using now
 const hold=P=>HOLDS[P.modelId],local=(P,p)=>P.root.worldToLocal(v.copy(p)),yawOf=P=>{f.set(0,0,1).applyQuaternion(P.root.quaternion);return Math.atan2(f.x,f.z)};
 const ready=P=>hold(P)&&!P.wrecked&&!P.carried&&!P.water&&P.root.visible&&w.set(0,1,0).applyQuaternion(P.root.quaternion).y>.97;
 const high=c=>c.high||(c.proxy?c.proxy.position.y*2+.15:2.5),inside=P=>cars().filter(c=>c.hold?.P===P);
 const open=P=>(P.rampT||0)>=1;
 const onRamp=P=>{const H=hold(P);return cars().find(c=>!c.hold&&!c.boat&&c.g.position.distanceToSquared(P.root.position)<2500&&(local(P,c.g.position),Math.abs(v.x)<H.width+.8&&v.z-c.len/2<H.hinge-.1&&v.z+c.len/2>H.hinge-H.len*.97&&v.y>H.floor-H.len))};
 const api={
  inside,open,hold,get on(){return on},
  /** Opens or shuts ramp and upper door together; not while something stands on the ramp. */
  ramp(P,want=!P.doors.Door_Ramp){if(!want&&P.doors.Door_Ramp&&onRamp(P)){toast('Something is on the ramp. Drive it in or out first',2000);return false}
   for(const n of ['Door_Ramp','Door_Cargo_Upper'])if(n in P.doors&&P.doors[n]!==want)toggleDoor(n,P);return true},
  /** The plane whose ramp is near and ahead of (or behind) a vehicle, or that it stands in. */
  near(c){if(on?.c===c)return on.P;let b=null,bd=16;for(const P of Object.values(planes)){if(!ready(P))continue;const H=hold(P);local(P,c.g.position);const d=Math.hypot(v.x,v.z-(H.hinge-H.len));if(v.z<H.front&&Math.abs(v.x)<9&&d-c.len/2<bd){bd=d-c.len/2;b=P}}return b},
  /** Before each step of the driven vehicle: is it on its way in or out? */
  begin(c){on=null;if(c.boat||c.tow||c.train||c.dock)return null;
   for(const P of Object.values(planes)){if(!ready(P)||P.root.position.distanceToSquared(c.g.position)>3600)continue;const H=hold(P);local(P,c.g.position);const foot=H.hinge-H.len*Math.cos(H.slope*D2R);
    if(Math.abs(v.x)>H.width+.5||v.z>H.front||v.z<foot-c.len/2-2.5)continue;const y=way(H,v.z);if(y!==null&&Math.abs(v.y-y)>1.3)continue;
    const a=turn(c.yaw-yawOf(P));if(Math.abs(Math.sin(a))>.55)continue;
    if(!fits(H,c.wid,high(c))){if(v.z+c.len/2>foot-1.5&&performance.now()>say){say=performance.now()+5000;toast(H.width<1?'This hold is too small for it. Lift it with the winch':'The '+c.label+' is too big for this hold',2600)}return null}
    if(y===null&&!open(P))return null;
    return on={P,H,c,foot,back:Math.cos(a)<0}}
   return null},
  /** The floor under a point for the vehicle that is on its way, in the world; null elsewhere. */
  surface(x,z){if(!on)return null;local(on.P,w.set(x,on.P.root.position.y,z));if(Math.abs(v.x)>on.H.width+.9)return null;const y=way(on.H,v.z);if(y===null||v.z<on.H.hinge&&!open(on.P))return null;const X=v.x,Z=v.z;return on.P.root.localToWorld(v.set(X,y,Z)).y},
  /** Walls of the hold and a shut ramp; undefined where the hold has no say. */
  solid(x,z){if(!on)return undefined;local(on.P,w.set(x,on.P.root.position.y,z));const H=on.H;if(Math.abs(v.x)>H.width+2.4||v.z<on.foot-1)return undefined;if(v.z>H.front)return true;if(v.z>H.hinge)return Math.abs(v.x)>H.width;return !open(on.P)},
  /** After the step: guides it gently to the middle, so that nobody has to aim. */
  guide(c,dt){if(!on||Math.abs(c.speed)<.15)return;const P=on.P,H=on.H;local(P,c.g.position);if(v.z<on.foot-c.len*.5-1)return;
   const k=Math.min(1,Math.abs(c.speed)*dt*.55),to=yawOf(P)+(on.back?Math.PI:0);c.yaw+=turn(to-c.yaw)*k;if(v.z>on.foot-c.len*.3){f.set(1,0,0).applyQuaternion(P.root.quaternion);c.g.position.addScaledVector(f,-v.x*k)}},
  /** Somebody gets out: made fast if it is in the hold. Returns the plane. */
  leave(c){if(api.begin(c)===null||!on)return null;const {P,H,back}=on;on=null;local(P,c.g.position);const z=v.z;if(z+c.len/2<H.hinge+.6)return null;
   const at=stow(H,z,c.len,inside(P).map(o=>[o.hold.z,o.len]));if(at===null){toast('No more room in here',1800);return null}
   c.hold={P,z:at,from:z,x:v.x,t:0,back,home:c.home?{p:c.home.p.clone(),yaw:c.home.yaw}:null};c.carried=true;c.ai=null;c.called=null;c.speed=0;c.thr=0;c.vy=0;if(c.siren)c.siren=false;return P},
  /** Somebody takes the wheel of a vehicle in the hold. */
  enter(c){if(!c.hold)return null;const P=c.hold.P;c.hold=null;c.carried=false;c.g.visible=true;c.speed=c.thr=c.vy=0;c.pitch=c.roll=0;return P},
  /** Once a picture, after the planes have moved. */
  step(dt,eye){
   for(const P of Object.values(planes)){const H=hold(P);if(H)P.rampT=clamp((P.rampT||0)+(P.doors.Door_Ramp?dt/H.time:-dt/H.time),0,1)}
   for(const c of cars()){const h=c.hold;if(!h)continue;const P=h.P;
    if(planes[P.id]!==P){c.hold=null;c.carried=false;c.g.visible=true;if(h.home){c.g.position.copy(h.home.p);c.yaw=h.home.yaw;c.g.rotation.set(0,c.yaw,0,'YXZ');c.g.updateMatrixWorld(true)}continue}   // the plane was put away
    h.t=Math.min(1,h.t+dt*.8);const e=h.t*h.t*(3-2*h.t);P.root.updateMatrixWorld(true);P.root.localToWorld(c.g.position.set(h.x*(1-e),hold(P).floor,h.from+(h.z-h.from)*e));
    c.g.quaternion.copy(P.root.quaternion).multiply(q.setFromAxisAngle(UP,h.back?Math.PI:0));c.yaw=yawOf(P)+(h.back?Math.PI:0);c.speed=0;
    c.g.visible=P.rampT>0||P!==flyingPlane()&&eye.distanceToSquared(P.root.position)<3600||eye.distanceToSquared(c.g.position)<500;c.g.updateMatrixWorld(true)}},
 };
 return api;
}
