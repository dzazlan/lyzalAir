// What is under the wheels and in the way, taken from the world that is drawn: streets, bridges and piers from their own meshes,
// sand and soil with the same bumps as on screen, houses from their outlines, trunks from the list of trees.
const cap=(x,a,b)=>Math.min(b,Math.max(a,x)),mod=(a,n)=>((a%n)+n)%n;
export async function createDriveWorld({ctx,THREE,datum}){
 const [{obstacles},V]=await Promise.all([import('../fly-obst.js'),ctx.json('data/velana.json').catch(()=>({streets:[]}))]);
 const obst=await obstacles({json:p=>ctx.json(p),bin:p=>ctx.bin(p)}).catch(()=>null);
 const T=THREE,ray=new T.Raycaster(),from=new T.Vector3(),down=new T.Vector3(0,-1,0),ch={},c=new T.Vector3();ray.layers.enableAll();ray.firstHitOnly=true;
 const own=(X,Z)=>!!ctx.m.velana?.claims?.(X,Z);
 // the bumps of the ground, as in sea-glsl.js: 0.7 m of the noise picture's blue, bilinear
 const img=ctx.U.uNoise.value?.image,N=img?.width||0;
 const bump=(X,Z)=>{if(!N||!img.data)return 0;const u=X*48/8192*N-.5,v=Z*48/8192*N-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,g=(p,q)=>img.data[(mod(j+q,N)*N+mod(i+p,N))*4+2]/255;return (g(0,0)*(1-a)+g(1,0)*a)*(1-b)+(g(0,1)*(1-a)+g(1,1)*a)*b-.5;};
 const soft=(a,b,x)=>{x=cap((x-a)/(b-a),0,1);return x*x*(3-2*x);};
 // meshes one can stand on, near a place. Each gets its search tree when somebody first comes near
 let list=[],at=[1e12,0],when=0;
 const meshes=(X,Z)=>{const now=performance.now();if(Math.hypot(X-at[0],Z-at[1])<45&&now-when<4000)return list;at=[X,Z];when=now;list=[];const x=X-ctx.org.X,z=Z-ctx.org.Z;
  const hall=ctx.m.velana?.hall,add=o=>{if(!o?.isMesh||o.isInstancedMesh||o===hall||!o.geometry.attributes.position)return;const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);if(Math.hypot(c.x-x,c.z-z)>g.boundingSphere.radius+62)return;list.push(o);};
  if(own(X,Z))for(const s of ctx.m.velana.show||[])add(s[0]);for(const o of ctx.m.isles?.decks?.(X,Z)||[])add(o);return list;};
 // asked for with corners and faces only: the rest of a shape is on the graphics card alone
 const probe=new T.Mesh();probe.matrixAutoUpdate=false;const bare=o=>{const g=o.geometry;let b=g.userData.bare;if(!b){b=g.userData.bare=new T.BufferGeometry();b.setAttribute('position',g.attributes.position);b.setIndex(g.index);b.boundingSphere=g.boundingSphere;if((g.index?.count||0)>=900)b.computeBoundsTree({indirect:true});}
  probe.geometry=b;probe.material=o.material;probe.matrixWorld.copy(o.matrixWorld);return probe;};
 const K=(x,z)=>[x+datum.X,z+datum.Z];
 const api={
  own:(x,z)=>own(...K(x,z)),
  /** The ground at x,z for somebody at height y: the highest surface that can be reached with one step up. Heights as in the simulator. */
  surface(x,z,y,step=.6){const [X,Z]=K(x,z),Y=y+datum.Y;let best=-1e9,kind='';ctx.chart.at(X,Z,ch);
   if(ch.lvl<3&&ch.sd>0){best=ch.y+bump(X,Z)*.7*soft(4,18,ch.sd);kind='Terrain';}
   ray.set(from.set(X-ctx.org.X,Y+step,Z-ctx.org.Z),down);ray.far=Math.max(1,Y+step+2);   // what lies deeper than two metres under the sea is no ground
   
   for(const o of meshes(X,Z)){const h=ray.intersectObject(bare(o),false)[0];if(h&&h.point.y>best){best=h.point.y;kind='Paved';}}
   return best<-1e8||best<.12&&ch.sd<=0?{y:-datum.Y,water:true}:{y:best-datum.Y,water:false,surface:kind};},
  /** Is there a wall at this point? */
  solid(x,z,y){const [X,Z]=K(x,z),Y=y+datum.Y;
   if(own(X,Z)){const h=ctx.m.velana.hit?.(X,Y,Z);return !!(h&&h.pt&&!h.bridge);}
   if(ctx.claims?.near&&claims(X,Z)===1)return false;   // the simulator's own terminal stands there
   const o=obst?.near(X,Z,0,Y);return !!(o&&o.b);},
  /** The nearest trunk within r metres: [dx,dz,distance] or null. */
  trunk(x,z,r){const [X,Z]=K(x,z);return ctx.m.isles?.trunk?.(X,Z,r)||null;},
  // where a drive can begin in the cities: on a street, along it
  street(town){const box=town==='male'?[-2900,-1450,1500,2500]:[700,2600,-4400,-1500];let b=null,bl=0;for(const s of V.streets||[]){const X=s[0],Z=s[1],U=s[2],W=s[3],l=Math.hypot(U-X,W-Z);if(X>box[0]&&X<box[1]&&Z>box[2]&&Z<box[3]&&l>bl){bl=l;b=[X,Z,U,W];}}
   if(!b)return null;const t=.35,X=b[0]+(b[2]-b[0])*t,Z=b[1]+(b[3]-b[1])*t;return {x:X-datum.X,z:Z-datum.Z,yaw:Math.atan2(b[2]-b[0],b[3]-b[1])};},
 };
 let near=null,cell='';const claims=(X,Z)=>{const S=10240,k=Math.floor(X/S)+'_'+Math.floor(Z/S);if(k!==cell){cell=k;near=ctx.claims.near(Math.floor(X/S)*S,Math.floor(Z/S)*S,S);}return near?near(X,Z):0;};
 return api;
}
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
