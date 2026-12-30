// Boats one can drive. They are the boats that lie at the jetties and harbours of the world: getting on one takes it out of the crowd and
// gives it a body of its own. They ride the waves that are drawn, stop at land, jetties and other boats, and leave a wake.
import {boat as hull} from '../own/town.js';
import {TOWN} from '../own/shaders.js';
const cap=(x,a,b)=>Math.min(b,Math.max(a,x));
// top speed m/s, acceleration, seconds for a full turn at speed, water needed (m), how much it leans; its shape, length, width and height
const KIND={dhoni:{top:8.5,acc:1.3,turn:17,draft:.55,lean:.05,s:0,l:13,w:3.7,h:3.2},speedboat:{top:23,acc:4.2,turn:9,draft:.45,lean:.2,s:1,l:9,w:2.7,h:2.6},'safari boat':{top:7.5,acc:.8,turn:34,draft:1.1,lean:.03,s:3,l:27,w:6.6,h:8},
 'fishing boat':{top:8,acc:1,turn:24,draft:.9,lean:.04,s:2,l:19,w:5,h:5.6},ferry:{top:10,acc:1.1,turn:22,draft:.7,lean:.04,s:3,l:27,w:6.6,h:8}},NAMES=['dhoni','speedboat','fishing boat','safari boat'];
export function createBoats({realm,THREE,scene}){
 const ctx=realm.ctx,T=THREE,D=realm.datum,out=[],ch={},shapes=new Map();let mat=null;
 const world=(x,z)=>[x+D.X,z+D.Z];
 const shape=k=>{let g=shapes.get(k);if(!g){g=hull(k);g.boundingSphere=new T.Sphere(new T.Vector3(0,2,0),18);shapes.set(k,g);}return g;};
 const body=(name,s=1)=>{mat??=new T.ShaderMaterial({uniforms:ctx.U,side:T.DoubleSide,fragmentShader:TOWN.frag,vertexShader:TOWN.vert.replace('P=position+modelMatrix[3].xyz;vN=normal;','P=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;')});
  const k=KIND[name],g=new T.Group(),tilt=new T.Group(),mesh=new T.Mesh(shape(k.s),mat);mesh.rotation.y=Math.PI;mesh.scale.setScalar(s);tilt.add(mesh);g.add(tilt);scene.add(g);
  const c={g,tilt,model:mesh,boat:true,kind:name,k,id:name,label:name,len:k.l*s,wid:k.w*s,high:k.h*s,speed:0,yaw:0,steer:0,turn:0,spin:0,t:0,gear:1,auto:true,thr:0,rpm:0,wheels:[],steers:[],doors:[],flash:[],flashMats:[],wheelR:1,siren:false,emergency:false,pitch:0,roll:0,heave:0,n:'mine'+out.length,gb:{top:k.top,n:1,tops:[k.top],acc:[k.acc],rev:Math.min(3,k.top*.3),revAcc:k.acc*.7}};
  out.push(c);return c;};
 const gap=(lx,lz,x,z,yaw,w,l)=>{const dx=lx-x,dz=lz-z,k=Math.cos(yaw),s=Math.sin(yaw);return Math.hypot(Math.max(0,Math.abs(dx*k+dz*s)-w/2),Math.max(0,Math.abs(-dx*s+dz*k)-l/2));};
 // the boats that lie near a place. m: {X, Z, h (heading), k (shape), s (size), hide(on)}
 const near=(x,z,r=5)=>{let b=null,bd=r;const [X,Z]=world(x,z);for(const m of ctx.moored(X,Z,r+20)){const k=KIND[NAMES[m.k]],d=gap(X,Z,m.X,m.Z,m.h,k.w*m.s,k.l*m.s);if(d<bd){bd=d;b={m,label:NAMES[m.k],d};}}return b;};
 const take=b=>{const m=b.m,c=body(NAMES[m.k],m.s);c.g.position.set(m.X-D.X,-D.Y,m.Z-D.Z);c.yaw=Math.PI-m.h;c.home=m;m.hide(true);place(c);return c;};
 const depth=(x,z)=>{const [X,Z]=world(x,z);ctx.chart.at(X,Z,ch);return ch.lvl>=3?40:ch.sd>0?-1:-ch.y;};
 const sea=(x,z)=>{const [X,Z]=world(x,z);return (ctx.m.sea?.height?.(X,Z)||0)-D.Y;};
 const inside=(c,x,z)=>gap(x,z,c.g.position.x,c.g.position.z,Math.PI-c.yaw,c.wid,c.len)<=0;
 let planes=[];
 // 0 free, 1 shallow, 2 something solid
 const bar=(c,x,z)=>{for(const o of out)if(o!==c&&inside(o,x,z))return 2;for(const p of planes)if(Math.hypot(p.x-x,p.z-z)<p.r)return 2;
  const y=-D.Y,s=realm.world?.surface(x,z,y,2.6);if(s&&!s.water)return s.surface==='Paved'?2:1;if(realm.world?.solid(x,z,y+1.2))return 2;return depth(x,z)<c.k.draft?1:0;};
 const outline=(c,p,yaw)=>{const s=Math.sin(yaw),k=Math.cos(yaw),L=c.len*.47,W=c.wid*.46;let n=0,kind=0;for(const [a,b] of [[1,0],[.72,.8],[.72,-.8],[.2,1],[.2,-1],[-.4,1],[-.4,-1],[-1,.85],[-1,-.85]]){const v=bar(c,p.x+s*L*a+k*W*b,p.z+k*L*a-s*W*b);if(v){n++;kind=Math.max(kind,v);}}return [n,kind];};
 const q=new T.Vector3();
 /** the water under a boat: height, pitch and roll, softly */
 function place(c,dt=1){const p=c.g.position,s=Math.sin(c.yaw),k=Math.cos(c.yaw),L=c.len*.36,W=c.wid*.4,f=sea(p.x+s*L,p.z+k*L),b=sea(p.x-s*L,p.z-k*L),r=sea(p.x-k*W,p.z+s*W),l=sea(p.x+k*W,p.z-s*W),e=1-Math.exp(-dt*(c.len>14?2.2:4)),v=Math.abs(c.speed)/c.k.top,plan=c.kind==='speedboat';
  c.heave+=((f+b+l+r)/4+(plan?v*.28:0)-c.heave)*(dt===1?1:e);c.pitch+=(Math.atan2(f-b,2*L)*.9+(plan?.07*Math.sin(Math.min(1,v*1.5)*Math.PI)+.025*v:.012*v)-c.pitch)*e;c.roll+=(Math.atan2(l-r,2*W)*.7+c.turn*c.k.lean*v-c.roll)*e;
  p.y=c.heave;c.g.rotation.set(0,c.yaw,0,'YXZ');c.tilt.rotation.set(-c.pitch,0,c.roll,'YXZ');c.g.updateMatrixWorld(true);}
 const foam=c=>{const v=Math.abs(c.speed);if(v<.6)return;const p=c.g.position,[X,Z]=world(p.x-Math.sin(c.yaw)*c.len*.42*Math.sign(c.speed),p.z-Math.cos(c.yaw)*c.len*.42*Math.sign(c.speed));ctx.m.sea?.wake?.({X,Z,hdg:Math.PI-c.yaw,spd:v,width:c.wid*.62,id:c.n});};
 return {
  list:out,near,take,depth,sea,KIND,hits:(x,z)=>out.some(c=>inside(c,x,z)),
  /** a boat of that kind at a place */
  make(kind,x,z,yaw){const c=body(KIND[kind]?kind:'dhoni');c.g.position.set(x,-D.Y,z);c.yaw=yaw;c.own=true;place(c);return c;},
  remove(c){const i=out.indexOf(c);if(i<0)return;out.splice(i,1);c.g.removeFromParent();c.home?.hide(false);},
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
tidy(){},
  /** open water near a place, with a clear way out: [x,z,yaw] */
  async harbour(x,z,{from=40,to=5200,deep=1.6}={}){const [X,Z]=world(x,z);await ctx.chart.need(X,Z,3200);const B=ctx.m.velana?.basin,ok=(a,b,d)=>depth(a,b)>d&&!B?.(...world(a,b));
   for(let r=from;r<to;r+=35)for(let i=0;i<32;i++){const h=i/32*Math.PI*2,s=Math.sin(h),k=Math.cos(h),a=x+s*r,b=z+k*r;if(!ok(a,b,deep))continue;let free=true;for(let j=0;j<8&&free;j++)free=ok(a+Math.sin(j*.785)*26,b+Math.cos(j*.785)*26,deep*.8);for(let d=40;d<=640&&free;d+=40)free=ok(a+s*d,b+k*d,1.1);if(free)return [a,b,h];}return null;},
 };
}
