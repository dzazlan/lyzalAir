// Aircraft-local cabin movement. Reuses the existing decoded model floor grid.
// No world colliders or extra models. Two small navigation fields, built lazily for the current cabin.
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
// Distances from the reachable front/rear rows of the current floor component.
// Four-neighbour search keeps routes out of seats, walls and disconnected rooms.
function aisleField(cabin,R,sign){
  const m=cabin.map,N=m.w*m.h,w=m.w,dist=new Uint16Array(N),q=new Int32Array(N);
  const idx=(x,z)=>(Math.round(z/R)-m.k)*w+Math.round(x/R)-m.i;
  const start=idx(cabin.feet.x,cabin.feet.z);
  if(start<0||start>=N||!m.a[start])return null;
  let end=1,extreme=Math.floor(start/w);q[0]=start;dist[start]=1;
  const visit=(i,n,fn)=>{
    if(n>=0&&n<N&&m.a[n]&&Math.abs(m.a[n]-m.a[i])<=14)fn(n);
  };
  const each=(i,fn)=>{
    if(i%w>0)visit(i,i-1,fn);
    if(i%w<w-1)visit(i,i+1,fn);
    visit(i,i-w,fn);visit(i,i+w,fn);
  };
  for(let j=0;j<end;j++){
    const i=q[j],k=Math.floor(i/w);if(sign*k>sign*extreme)extreme=k;
    each(i,n=>{if(!dist[n]){dist[n]=1;q[end++]=n;}});
  }
  const goals=[];for(let j=0;j<end;j++)if(Math.floor(q[j]/w)===extreme)goals.push(q[j]);
  dist.fill(0);end=goals.length;for(let j=0;j<end;j++){q[j]=goals[j];dist[q[j]]=1;}
  for(let j=0;j<end;j++){
    const i=q[j];each(i,n=>{if(!dist[n]){dist[n]=dist[i]+1;q[end++]=n;}});
  }
  return {dist,idx};
}
function aisleStep(api,cabin,R,sign,distance,tryStep){
  const p=cabin.feet,m=cabin.map,w=m.w,key=sign>0?'front':'rear';
  let field=cabin[key]??=aisleField(cabin,R,sign);
  if(field&&!field.dist[field.idx(p.x,p.z)])field=cabin[key]=aisleField(cabin,R,sign);
  if(!field)return false;
  const i=field.idx(p.x,p.z),d=field.dist[i];
  if(!d)return false;
  let wp=cabin.waypoint;
  // Finish a safe cell-centre waypoint before selecting the next one. This
  // prevents oscillation where a narrow aisle turns between two seat rows.
  if(wp?.sign!==sign||Math.hypot(wp.x-p.x,wp.z-p.z)>R*1.6||Math.hypot(wp.x-p.x,wp.z-p.z)<1e-5)wp=cabin.waypoint=null;
  if(!wp){
    if(d<=1)return false;
    let n=-1,score=-Infinity;
    for(const v of [i+sign*w,i-1,i+1,i-sign*w]){
      if(v<0||v>=field.dist.length||!field.dist[v]||field.dist[v]>=d||Math.abs(m.a[v]-m.a[i])>14)continue;
      if(Math.abs(v-i)===1&&Math.floor(v/w)!==Math.floor(i/w))continue;
      const x=(v%w+m.i)*R;
      const rank=(d-field.dist[v])*2+(Math.floor(v/w)-Math.floor(i/w))*sign-Math.abs(x-p.x)*.2;
      if(rank>score){score=rank;n=v;}
    }
    if(n<0)return false;
    wp=cabin.waypoint={sign,x:(n%w+m.i)*R,z:(Math.floor(n/w)+m.k)*R};
  }
  const dx=wp.x-p.x,dz=wp.z-p.z,mag=Math.hypot(dx,dz);
  if(mag<1e-6){cabin.waypoint=null;return false;}
  const a=dx*Math.min(1,distance/mag),b=dz*Math.min(1,distance/mag);
  return tryStep(a,b)||tryStep(a,0)||tryStep(0,b);
}
export function cabinMove(api,cabin,input,yaw,dt,spacing,speed=1.65){
  if(!cabin||cabin.seat)return false;
  const p=cabin.feet,m=cabin.map,mag=Math.hypot(input.x,input.y);
  if(mag<.07)return false;
  const scale=speed/Math.max(1,mag),c=Math.cos(yaw),s=Math.sin(yaw);
  const dx=(input.x*c+input.y*s)*scale,dz=(-input.x*s+input.y*c)*scale;
  const t=Math.min(.1,Math.max(0,dt)),length=Math.hypot(dx,dz)*t;
  const steps=Math.max(1,Math.ceil(length/Math.min(.04,spacing*.30)));
  const x=dx*t/steps,z=dz*t/steps,step=length/steps;
  const tryStep=(a,b)=>{
    if(Math.abs(a)+Math.abs(b)<1e-8)return false;
    const y=api.floor(m,p.x+a,p.z+b);
    if(y===null||Math.abs(y-p.y)>.2801)return false;
    if(a&&b&&(api.floor(m,p.x+a,p.z)===null||api.floor(m,p.x,p.z+b)===null))return false;
    p.x+=a;p.z+=b;p.y=y;return true;
  };
  let moved=false;
  const guided=Math.abs(dz)>Math.abs(dx)*1.12;
  if(!guided)cabin.waypoint=null;
  for(let n=0;n<steps;n++){
    // Longitudinal intent follows the aisle; a deliberate side step stays manual.
    if(guided&&aisleStep(api,cabin,spacing,Math.sign(dz),step,tryStep)){moved=true;continue;}
    if(tryStep(x,z)||tryStep(0,z)||tryStep(x,0))moved=true;
  }
  return moved;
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
