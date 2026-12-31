// The cars, airport vehicles and boats that other players drive (online.js). Everybody has the same vehicles in the same places, so nothing is loaded for them:
// a copy of the one that is here already shares its shape and paint. The one that stands here is put aside meanwhile, so that it is not there twice. Nothing collides with the copies.
const ASIDE=1e6,FAR={car:2500,boat:3000};
/** ctx: {THREE, scene, cars, boats(): the boats or null, busy(c): it is in use here, fit(c, data): gives the copy its moving parts, unfit(c), decks(list,dt), touch} */
export function createRides({THREE,scene,cars,boats,busy,fit,unfit,decks,touch}){
  const guests=new Map(),f=new THREE.Vector3(),q=new THREE.Quaternion();
  const find=(label,i)=>{let one=null;for(const c of cars){if(c.boat||c.label!==label)continue;one??=c;if(i--===0)return c}return one};
  /** which one it is, for the others: its name and the how manieth of that name */
  const which=c=>{let i=0;for(const o of cars){if(o===c)break;if(!o.boat&&o.label===c.label)i++}return i};
  function copy(src){if(!src.model)return null;const g=new THREE.Group();let model=null;const flash=[],own=[],mats=new Map();
    for(const o of src.g.children){if(o!==src.model&&!src.flash.includes(o))continue;const n=o.clone(true);g.add(n);if(o===src.model)model=n;else{n.visible=false;flash.push(n)}}
    const c={g,model,flash,flashMats:own,wheels:[],steers:[],label:src.label,len:src.len,wid:src.wid,wheelR:src.wheelR,emergency:src.emergency,speed:0,steer:0,spin:0,yaw:0,t:0};
    model.traverse(n=>{if(/^Wheel_/.test(n.name))c.wheels.push(n);if(/^Steer_/.test(n.name))c.steers.push(n);if(/_Hinge/.test(n.name))n.rotation.y=0;if(n.isMesh&&src.flashMats.includes(n.material)){let m=mats.get(n.material);if(!m){m=n.material.clone();mats.set(n.material,m);own.push(m)}n.material=m}});
    fit(c,src.model.userData);if(c.lift){c.lift.h=c.lift.max;c.lift.go=-1;decks([c],60);c.lift.go=0}scene.add(g);return c}
  function lend(c){if(c.lent||busy(c))return null;const p=c.g.position;c.home??={p:p.clone(),yaw:c.yaw};c.lent={p:p.clone(),yaw:c.yaw,at:null};p.x+=ASIDE;c.speed=0;c.g.updateMatrixWorld(true);return c}
  /** the one that was put aside stands here again: where it was left, or on its round */
  function back(c){const l=c?.lent;if(!l)return;c.lent=null;if(c.g.position.x<ASIDE/2)return;const a=!c.ai&&l.at;c.g.position.copy(a?a.p:l.p);c.yaw=a?a.yaw:l.yaw;c.speed=0;c.vy=0;c.last=null;c.g.rotation.set(0,c.yaw,0,'YXZ');c.g.updateMatrixWorld(true)}
  function drop(id){const g=guests.get(id);if(!g)return;guests.delete(id);if(g.kind==='boat')return boats()?.guestAway(g.c);g.c.g.removeFromParent();g.c.g.traverse(o=>{if(o.isInstancedMesh)o.dispose()});for(const m of g.c.flashMats)m.dispose();unfit(g.c);back(g.from)}
  function make(p){const r=p.ride;if(p.kind==='boat'){const c=boats()?.guest(r,'on'+p.id);return c&&{c,kind:'boat'}}
    const src=find(r.label,r.i),c=src&&copy(src);return c&&{c,kind:'car',from:find(r.label,r.i)===src&&which(src)===r.i?lend(src):null}}
  function step(g,p,dt,cam){const{c}=g,s=p.body;q.set(...s.q);f.set(0,0,1).applyQuaternion(q);const yaw=Math.atan2(f.x,f.z),speed=s.v[0]*f.x+s.v[2]*f.z,steer=Math.max(-1,Math.min(1,s.n*2-1));c.g.visible=Math.hypot(s.x-cam.x,s.y-cam.y,s.z-cam.z)<(g.kind==='car'&&touch?650:FAR[g.kind]);
    if(g.kind==='boat')return boats()?.guestStep(c,s.x,s.z,yaw,speed,steer,dt);
    c.g.position.set(s.x,s.y,s.z);c.g.quaternion.copy(q);c.yaw=yaw;c.speed=speed;c.steer=steer;if(g.from?.lent)g.from.lent.at={p:c.g.position.clone(),yaw};if(!c.g.visible)return;
    c.t+=dt;c.spin+=speed*dt/c.wheelR;for(const w of c.wheels)w.rotation.x=c.spin;for(const w of c.steers)w.rotation.y=steer*.45;
    let t=dt;if(c.lift){const d=Math.min(c.lift.max,p.ride.lift)-c.lift.h;c.lift.go=Math.abs(d)<.03?0:Math.sign(d);if(c.lift.go)t=Math.min(dt,Math.abs(d)/.62)}if(c.lift||c.train)decks([c],t);
    const on=c.emergency,ph=Math.floor(c.t*6)%4;c.flash.forEach((o,i)=>o.visible=on&&(i===0?ph<2:ph>=2)&&(ph%2===0||c.t%.33<.2));for(const m of c.flashMats)m.emissiveIntensity=on?(/red/.test(m.name)?ph<2:ph>=2)?4:.2:.6;
    c.g.updateMatrixWorld(true)}
  return{which,back,unfit,get guests(){return[...guests.values()]},
    name(kind,p){return kind==='boat'?boats()?.KIND[p]&&(boats().KIND[p].name||p)||'':cars.some(c=>!c.boat&&c.label===p)?p.replace(/\bsuv\b/,'SUV'):''},
    /** list: the people who drive something and are near enough, nearest first; most: how many are drawn */
    draw(list,most,dt,cam){const keep=new Set();for(const p of list.slice(0,most)){const r=p.ride,key=[p.kind,r.label,r.i,r.hull,r.trim,r.scale].join();let g=guests.get(p.id);if(g&&g.key!==key){drop(p.id);g=null}if(!g){g=make(p);if(!g)continue;g.key=key;guests.set(p.id,g)}keep.add(p.id);step(g,p,dt,cam)}
      for(const id of[...guests.keys()])if(!keep.has(id))drop(id)}}}
