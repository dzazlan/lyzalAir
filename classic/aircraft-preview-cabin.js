// Aircraft-local cabin movement. Reuses the existing decoded model floor grid.
// No world colliders, extra models, particle systems or per-frame pathfinding.
export function cabinStart(api, plane, spacing) {
  const map = api?.map(plane.modelId);
  if (!map || !(spacing > 0)) return null;
  const pilot = plane.seats.find(s => s.pilot)?.p;
  let best = null, score = Infinity;
  const passengers = plane.seats.filter(s => !s.pilot);
  const target = passengers.length ? passengers.reduce((a,b)=>a.p.z>b.p.z?a:b).p.z : pilot?.z ?? 0;
  for (let k = 0; k < map.h; k++) for (let i = 0; i < map.w; i++) {
    if (!map.a[k * map.w + i]) continue;
    const x = (i + map.i) * spacing, z = (k + map.k) * spacing;
    const y = api.floor(map,x,z);
    if (y === null) continue;
    // Enter beside the front of the passenger aisle rather than inside a seat.
    const d = (z-target)**2 + x*x*2;
    if (d < score) { score=d; best={x,y,z}; }
  }
  return best && {plane,map,feet:best,seat:null};
}
export function cabinMove(api, cabin, input, yaw, dt, spacing) {
  if (!cabin || cabin.seat) return;
  const p=cabin.feet, m=cabin.map;
  const mag=Math.hypot(input.x,input.y);
  if (mag<.07) return;
  const scale=1.65/Math.max(1,mag), c=Math.cos(yaw), s=Math.sin(yaw);
  const dx=(input.x*c+input.y*s)*scale, dz=(-input.x*s+input.y*c)*scale;
  const t=Math.min(.1,Math.max(0,dt));
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)*t/Math.min(.045,spacing*.35)));
  const x=dx*t/steps,z=dz*t/steps;
  const tryStep=(a,b)=>{
    const y=api.floor(m,p.x+a,p.z+b);
    if(y===null||Math.abs(y-p.y)>.28)return false;
    if(a&&b&&(api.floor(m,p.x+a,p.z)===null||api.floor(m,p.x,p.z+b)===null))return false;
    p.x+=a;p.z+=b;p.y=y;return true;
  };
  for(let n=0;n<steps;n++) if(!tryStep(x,z)) { if(!tryStep(x,0))tryStep(0,z); }
}
export function cabinNearby(cabin) {
  const p=cabin.feet,P=cabin.plane;
  let seat=null,door=null,sd=1.4,dd=2.5;
  for(const s of P.seats){
    if(s.pilot||Math.abs(s.p.y-p.y)>1.05)continue;
    const d=Math.hypot(s.p.x-p.x,s.p.z-p.z);
    if(d<sd){sd=d;seat=s;}
  }
  for(const [name,v] of Object.entries(P.doorInfo)){
    if(!/Exit|Emergency/i.test(name)&&(!v.entry||/Ramp|Cargo|Gear|Bag/i.test(name)))continue;
    if(Math.abs(v.c.z-p.z)>1.5||Math.abs(v.sill-p.y)>1.5)continue;
    const d=Math.hypot(v.c.x-p.x,v.c.z-p.z);
    if(d<dd || (d<2.5&&/Exit|Emergency/i.test(name)&&!(/Exit|Emergency/i.test(door||'')))){dd=d;door=name;}
  }
  return {seat,door};
}
