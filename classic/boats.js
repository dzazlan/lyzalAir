// Boats one can drive. They are the boats that lie at the piers and harbours of the world: getting on one takes it out of the crowd and
// gives it a body of its own (the same model, nothing new to load). They ride the waves that are drawn, stop at land, piers and other boats, and leave a wake.
import {solid} from '../isles-geo.js';
import {OBJ,ID,PAINT,TILE} from '../isles-data.js';
const cap=(x,a,b)=>Math.min(b,Math.max(a,x));
// top speed m/s, acceleration, seconds for a full turn at speed, water needed (m), how much it leans
const KIND={dhoni:{top:8.5,acc:1.3,turn:17,draft:.55,lean:.05},speedboat:{top:23,acc:4.2,turn:9,draft:.45,lean:.2},'safari boat':{top:7.5,acc:.8,turn:34,draft:1.1,lean:.03},'safari plain':{top:7.5,acc:.8,turn:34,draft:1.1,lean:.03,name:'safari boat'},
 'fishing boat':{top:8,acc:1,turn:24,draft:.9,lean:.04},ferry:{top:10,acc:1.1,turn:22,draft:.7,lean:.04},cargo:{top:6.5,acc:.7,turn:28,draft:1,lean:.03,name:'cargo boat'},landing:{top:6.5,acc:.6,turn:32,draft:.8,lean:.02,name:'landing craft'}};
const IDS=new Map(Object.keys(KIND).map(n=>[ID[n],n]));
export function createBoats({kandu,THREE,scene}){
 const ctx=kandu.ctx,T=THREE,D=kandu.datum,out=[],taken=[],ch={},shapes=new Map();let mat=null;
 const world=(x,z)=>[x+D.X,z+D.Z],isles=()=>ctx.m.isles;
 const unpk=c=>[Math.floor(c/65536),Math.floor(c/256)%256,c%256];
 // the paint is written into the corners: 1 is the hull, 2 the trim
 const shape=(id,hull,trim)=>{const key=id+':'+hull+':'+trim;if(shapes.has(key))return shapes.get(key);const g0=isles().B.pools[id][0].g0,g=new T.BufferGeometry();for(const k in g0.attributes)g.setAttribute(k,k==='aT'||k==='aM'||k==='uv'?g0.attributes[k].clone():g0.attributes[k]);g.setIndex(g0.index);
  const t=g.attributes.aT.array,m=g.attributes.aM.array,u=g.attributes.uv.array,c=[null,unpk(hull),unpk(trim)];for(let i=0;i<m.length/4;i++){const p=m[i*4+2];if(p!==1&&p!==2)continue;t.set(c[p],i*4);if(p===1&&m[i*4]===10){if(c[1][1]>176){m[i*4]=4;m[i*4+1]=205;}else{m[i*4]=3;u[i*2]*=2.4;u[i*2+1]*=2.4;}}}
  g.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),OBJ[id].l*.62);shapes.set(key,g);return g;};
 const body=(id,hull,trim,s=1)=>{if(!mat){mat=solid(ctx,isles().S,{inst:'none'});mat.defines.STILL=1;}
  const name=IDS.get(id),k=KIND[name],o=OBJ[id],g=new T.Group(),tilt=new T.Group(),mesh=new T.Mesh(shape(id,hull,trim),mat);mesh.rotation.y=Math.PI;mesh.scale.setScalar(s);ctx.flag(mesh,{cast:true,mirror:true});tilt.add(mesh);g.add(tilt);scene.add(g);
  const c={g,tilt,model:mesh,boat:true,kind:name,k,id,hull,trim,label:k.name||name,len:o.l*s,wid:o.w*s,high:(o.hw+o.hr)*s,speed:0,yaw:0,steer:0,turn:0,spin:0,t:0,gear:1,auto:true,thr:0,rpm:0,wheels:[],steers:[],doors:[],flash:[],flashMats:[],wheelR:1,siren:false,emergency:false,pitch:0,roll:0,heave:0,n:'mine'+out.length,gb:{top:k.top,n:1,tops:[k.top],acc:[k.acc],rev:Math.min(3,k.top*.3),revAcc:k.acc*.7}};
  out.push(c);return c;};
 // the boats that lie within r metres of a place
 const each=(x,z,r,f)=>{const [X,Z]=world(x,z);for(const t of isles().tiles.values()){const d=t.data?.objs;if(!d)continue;const lx=X-t.X,lz=Z-t.Z;if(lx<-r||lz<-r||lx>TILE+r||lz>TILE+r)continue;const a=d.a,c=d.c;
   for(let q=0;q<c.length;q+=5){if(Math.abs(c[q]-lx)>230+r||Math.abs(c[q+1]-lz)>230+r)continue;for(let i=c[q+2],e=i+c[q+3];i<e;i++){const o=i*16,id=Math.floor(a[o+3]/64);if(IDS.has(id))f(t,a,o,id,lx,lz);}}}};
 const gap=(lx,lz,x,z,yaw,w,l)=>{const dx=lx-x,dz=lz-z,k=Math.cos(yaw),s=Math.sin(yaw);return Math.hypot(Math.max(0,Math.abs(dx*k+dz*s)-w/2),Math.max(0,Math.abs(-dx*s+dz*k)-l/2));};
 const near=(x,z,r=5)=>{let b=null,bd=r;each(x,z,Math.max(40,r),(t,a,o,id,lx,lz)=>{const d=gap(lx,lz,a[o],a[o+1],a[o+4],a[o+12],a[o+13]);if(d<bd){bd=d;b={t,a,o,id,label:KIND[IDS.get(id)].name||IDS.get(id),d};}});return b;};
 const hide=(t,a,o)=>{const k=[a[o],a[o+1]];a[o]=-1e6;a[o+1]=-1e6;isles().touch();return k;};
 const take=b=>{const a=b.a,o=b.o,x=a[o],z=a[o+1],c=body(b.id,a[o+8],a[o+9],a[o+5]);c.g.position.set(b.t.X+x-D.X,-D.Y,b.t.Z+z-D.Z);c.yaw=Math.PI-a[o+4];c.home={tile:b.t.k,x,z,id:b.id,data:b.t.data,at:b.t.data,o};taken.push(c.home);hide(b.t,a,o);place(c);return c;};
 const depth=(x,z)=>{const [X,Z]=world(x,z);ctx.chart.at(X,Z,ch);return ch.lvl>=3?40:ch.sd>0?-1:-ch.y;};
 const sea=(x,z)=>{const [X,Z]=world(x,z);return (ctx.m.sea?.height?.(X,Z)||0)-D.Y;};
 const inside=(c,x,z)=>gap(x,z,c.g.position.x,c.g.position.z,Math.PI-c.yaw,c.wid,c.len)<=0;
 let planes=[];
 // 0 free, 1 shallow, 2 something solid
 const bar=(c,x,z)=>{for(const o of out)if(o!==c&&inside(o,x,z))return 2;for(const p of planes)if(Math.hypot(p.x-x,p.z-z)<p.r)return 2;
  const y=-D.Y,s=kandu.world?.surface(x,z,y,2.6);if(s&&!s.water)return s.surface==='Paved'?2:1;if(kandu.world?.solid(x,z,y+1.2))return 2;return depth(x,z)<c.k.draft?1:0;};
 const outline=(c,p,yaw)=>{const s=Math.sin(yaw),k=Math.cos(yaw),L=c.len*.47,W=c.wid*.46;let n=0,kind=0;for(const [a,b] of [[1,0],[.72,.8],[.72,-.8],[.2,1],[.2,-1],[-.4,1],[-.4,-1],[-1,.85],[-1,-.85]]){const v=bar(c,p.x+s*L*a+k*W*b,p.z+k*L*a-s*W*b);if(v){n++;kind=Math.max(kind,v);}}return [n,kind];};
 const q=new T.Vector3();
 /** the water under a boat: height, pitch and roll, softly */
 function place(c,dt=1){const p=c.g.position,s=Math.sin(c.yaw),k=Math.cos(c.yaw),L=c.len*.36,W=c.wid*.4,f=sea(p.x+s*L,p.z+k*L),b=sea(p.x-s*L,p.z-k*L),r=sea(p.x-k*W,p.z+s*W),l=sea(p.x+k*W,p.z-s*W),e=1-Math.exp(-dt*(c.len>14?2.2:4)),v=Math.abs(c.speed)/c.k.top,plan=c.kind==='speedboat';
  c.heave+=((f+b+l+r)/4+(plan?v*.28:0)-c.heave)*(dt===1?1:e);c.pitch+=(Math.atan2(f-b,2*L)*.9+(plan?.07*Math.sin(Math.min(1,v*1.5)*Math.PI)+.025*v:.012*v)-c.pitch)*e;c.roll+=(Math.atan2(l-r,2*W)*.7+c.turn*c.k.lean*v-c.roll)*e;
  p.y=c.heave;c.g.rotation.set(0,c.yaw,0,'YXZ');c.tilt.rotation.set(-c.pitch,0,c.roll,'YXZ');c.g.updateMatrixWorld(true);}
 const foam=c=>{const v=Math.abs(c.speed);if(v<.6)return;const p=c.g.position,[X,Z]=world(p.x-Math.sin(c.yaw)*c.len*.42*Math.sign(c.speed),p.z-Math.cos(c.yaw)*c.len*.42*Math.sign(c.speed));ctx.m.sea?.wake?.({X,Z,hdg:Math.PI-c.yaw,spd:v,width:c.wid*.62,id:c.n});};
 const release=c=>{c.g.removeFromParent();if(c.home){const k=taken.indexOf(c.home);if(k>=0)taken.splice(k,1);const t=isles().tiles.get(c.home.tile);if(t?.data===c.home.data&&c.home.o!==undefined){t.data.objs.a[c.home.o]=c.home.x;t.data.objs.a[c.home.o+1]=c.home.z;isles().touch();}}};
 const api={
  list:out,near,take,depth,sea,KIND,hits:(x,z)=>out.some(c=>inside(c,x,z)),
  /** a boat of that kind at a place */
  make(kind,x,z,yaw){const p=PAINT[kind]||PAINT.dhoni,pk=v=>v.reduce((a,b)=>a*256+Math.round(Math.sqrt(cap(b,0,1))*255),0),[h,t]=p[0],c=body(ID[kind],pk(h),pk(t));c.g.position.set(x,-D.Y,z);c.yaw=yaw;c.own=true;place(c);return c;},
  remove(c){const i=out.indexOf(c);if(i<0)return;out.splice(i,1);release(c);},
  /** a boat that another player drives (online-rides.js): the same model, in the colours he sees; the one that lies here at that pier is away meanwhile. It is in nobody's way */
  guest({label,hull,trim,scale,home},n){if(!KIND[label]||!isles()?.B?.pools[ID[label]]?.[0])return null;if(shapes.size>40&&!shapes.has(ID[label]+':'+hull+':'+trim))[hull,trim]=[0xffffff,0x336699];const c=body(ID[label],hull,trim,scale);out.pop();c.n=n;c.fresh=true;
   if(home){c.home={...home,id:ID[label],data:null,at:null};taken.push(c.home);api.tidy();}return c;},
  guestStep(c,x,z,yaw,speed,steer,dt){const p=c.g.position;p.x=x;p.z=z;c.yaw=yaw;c.speed=speed;c.turn=-steer;if(!c.g.visible)return;place(c,c.fresh?1:dt);c.fresh=false;foam(c);},
  guestAway(c){release(c);},
  /** one step at the wheel. lever: speed wanted (m/s, minus is back), rudder -1..1 */
  step(c,want,rudder,dt,near=[]){planes=near;const k=c.k,p=c.g.position,v0=c.speed,a=(Math.abs(want)>Math.abs(v0)&&want*v0>=0?k.acc*(1-.45*Math.abs(v0)/k.top):k.acc*.9)*dt;c.speed+=cap(want-c.speed,-a*(want===0?1.15:1),a);if(Math.abs(c.speed)<.02&&want===0)c.speed=0;
   const v=Math.abs(c.speed)/k.top,full=Math.PI*2/k.turn,aim=rudder*full*Math.min(1,v*3.2)*(1-.25*v)*Math.sign(c.speed||1)+(v<.12?rudder*full*.28:0);c.turn+=(rudder*Math.sign(c.speed||1)-c.turn)*Math.min(1,dt*2.4);c.rate=(c.rate||0)+(aim-(c.rate||0))*Math.min(1,dt*1.8);
   const res={bump:0,kind:0},now=outline(c,p,c.yaw)[0],yaw=c.yaw+c.rate*dt;if(Math.abs(c.rate)>1e-4){if(outline(c,p,yaw)[0]<=now)c.yaw=yaw;else c.rate=0;}
   const d=c.speed*dt,n=Math.max(1,Math.ceil(Math.abs(d)/.8));for(let i=0;i<n&&c.speed;i++){let ok=false;for(const [f,keep] of [[0,1],[.6,.985],[-.6,.985]]){q.set(p.x+Math.sin(c.yaw+f)*d/n*(f?.7:1),p.y,p.z+Math.cos(c.yaw+f)*d/n*(f?.7:1));const [m,kind]=outline(c,q,c.yaw);if(m<=now){p.x=q.x;p.z=q.z;if(f)c.speed*=Math.pow(keep,Math.abs(d/n)/.1);ok=true;break;}res.kind=Math.max(res.kind,kind);}
    if(!ok){res.bump=Math.abs(c.speed);c.speed=res.kind===2&&Math.abs(c.speed)>3?-c.speed*.15:0;break;}}
   place(c,dt);foam(c);return res;},
  /** the ones nobody steers drift to a stop and go on riding the waves */
  idle(me,cam,dt){for(const c of out){if(c===me)continue;if(c.speed)c.speed*=Math.exp(-dt*1.2);if(c.g.position.distanceTo(cam)<500)place(c,dt);}},
  /** a tile that came back from the net has its boats again: the taken ones are away */
  tidy(){for(const h of taken){const t=isles().tiles.get(h.tile);if(!t?.data)continue;if(h.at===t.data)continue;const a=t.data.objs.a;for(let o=0;o<a.length;o+=16)if(Math.abs(a[o]-h.x)<.05&&Math.abs(a[o+1]-h.z)<.05&&Math.floor(a[o+3]/64)===h.id){hide(t,a,o);h.o=o;h.data=t.data;h.at=t.data;break;}}},
  /** open water near a place, with a clear way out: [x,z,yaw] */
  async harbour(x,z,{from=40,to=5200,deep=1.6}={}){const [X,Z]=world(x,z);await ctx.chart.need(X,Z,3200);const B=ctx.m.velana?.basin,ok=(a,b,d)=>depth(a,b)>d&&!B?.(...world(a,b));
   for(let r=from;r<to;r+=35)for(let i=0;i<32;i++){const h=i/32*Math.PI*2,s=Math.sin(h),k=Math.cos(h),a=x+s*r,b=z+k*r;if(!ok(a,b,deep))continue;let free=true;for(let j=0;j<8&&free;j++)free=ok(a+Math.sin(j*.785)*26,b+Math.cos(j*.785)*26,deep*.8);for(let d=40;d<=640&&free;d+=40)free=ok(a+s*d,b+k*d,1.1);if(free)return [a,b,h];}return null;},
 };
 return api;
}
