// How a vehicle moves over the drawn world.
const cap=(x,a,b)=>Math.min(b,Math.max(a,x));
/** Moves a vehicle over that world: slides along walls, goes round trunks, stops at the water, leans with the ground. */
export function createDriver({THREE,world,blocked,trees=true}){
 const outline=(p,yaw,L,W,f)=>{const s=Math.sin(yaw),k=Math.cos(yaw);let n=0;for(const a of [-.5,-.17,.17,.5])for(const b of [-.5,.5])if(f(p.x+s*L*a+k*W*b,p.z+k*L*a-s*W*b))n++;for(const a of [-.5,.5])if(f(p.x+s*L*a,p.z+k*L*a))n++;return n;};
 return function move(c,yaw,dt,hit){
  const g=c.g,p=g.position,L=c.len*.96,W=c.wid*.94,y=p.y+.9,wall=(x,z)=>world.solid(x,z,y),out={bump:0,water:false};
  if(c.vy===undefined){c.vy=0;c.pitch=c.roll=0;}
  const now=outline(p,c.yaw,L,W,wall);
  if(Math.abs(yaw-c.yaw)>1e-6){if(outline(p,yaw,L,W,wall)<=now)c.yaw=yaw;}
  let left=c.speed*dt,q=p.clone();const n=Math.max(1,Math.ceil(Math.abs(left)/.6)),st=left/n;
  for(let i=0;i<n&&c.speed;i++){
   const dx=Math.sin(c.yaw)*st,dz=Math.cos(c.yaw)*st,had=outline(p,c.yaw,L,W,wall);let done=false;
   for(const [a,b,keep] of [[dx,dz,1],[dx,0,.97],[0,dz,.97]]){if(Math.hypot(a,b)<Math.abs(st)*.25)continue;q.set(p.x+a,p.y,p.z+b);
    if(outline(q,c.yaw,L,W,wall)>had)continue;if(blocked?.(p,a,b,L))continue;
    const s=world.surface(q.x+Math.sin(c.yaw)*Math.sign(st)*L*.42,q.z+Math.cos(c.yaw)*Math.sign(st)*L*.42,p.y),m=world.surface(q.x,q.z,p.y);
    if(s.water||m.water||m.y<p.y-1.6&&c.vy===0&&s.y<p.y-1.6){out.water=s.water||m.water;continue;}
    p.x=q.x;p.z=q.z;if(keep<1)c.speed*=Math.pow(keep,Math.abs(st)/.1);done=true;break;}
   if(!done){out.bump=Math.abs(c.speed);c.speed=Math.abs(c.speed)>4?-c.speed*.12:0;break;}
   if(trees){for(const e of [.32,-.32]){const x=p.x+Math.sin(c.yaw)*L*e,z=p.z+Math.cos(c.yaw)*L*e,t=world.trunk(x,z,W*.5+.32);if(t){const d=Math.max(t[2],.05),o=W*.5+.32-d,ux=-t[0]/d,uz=-t[1]/d;q.set(p.x+ux*o,p.y,p.z+uz*o);if(outline(q,c.yaw,L,W,wall)<=had){p.x=q.x;p.z=q.z;}
     const into=-(ux*Math.sin(c.yaw)+uz*Math.cos(c.yaw))*Math.sign(st);if(into>.75){out.bump=Math.abs(c.speed);c.speed=Math.abs(c.speed)>3?-c.speed*.15:0;break;}c.speed*=.96;}}}
  }
  // height and lean from the ground under each end
  const s=Math.sin(c.yaw),k=Math.cos(c.yaw),h=(a,b)=>{const r=world.surface(p.x+s*a+k*b,p.z+k*a-s*b,p.y);return r.water?null:r.y;},f=h(L*.36,0),r=h(-L*.36,0),lf=h(0,W*.42),rt=h(0,-W*.42),m=h(0,0),all=[f,r,lf,rt,m].filter(v=>v!==null);
  if(all.length){const base=(f!==null&&r!==null)?Math.max((f+r)/2,m??-1e9):Math.max(...all);
   if(p.y>base+.25){c.vy-=9.81*dt;p.y=Math.max(base,p.y+c.vy*dt);if(p.y===base)c.vy=0;}else{c.vy=0;p.y+=(base-p.y)*(1-Math.exp(-16*dt));}
   const e=1-Math.exp(-9*dt),lim=(a,b)=>a===null||b===null?0:cap(a-b,-3,3);c.pitch+=(Math.atan2(lim(r,f),L*.72)-c.pitch)*e;c.roll+=(Math.atan2(lim(lf,rt),W*.84)-c.roll)*e;}
  else out.water=true;
  g.rotation.set(c.pitch,c.yaw,c.roll,'YXZ');return out;
 };
}
