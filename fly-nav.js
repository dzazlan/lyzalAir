// Ways: which lane, how to get there over the water, and the curve through the air that ends on final. Pure geometry over the chart.
import {DEG,G} from './fly-physics.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),hyp=Math.hypot;
export const GLIDE=Math.tan(3.5*DEG);

// where the aircraft lies when moored. dock.X,Z is the platform: it lies on the left, where the door is
export function berth(ctx,s){if(!s)return null;if(s.kind==='hub'){const h=ctx.m?.velana?.home||ctx.home;if(h)return{X:h.X,Z:h.Z,hdg:h.hdg}}if(s.dock?.berth)return s.dock.berth;const d=s.dock||{X:s.X,Z:s.Z,hdg:0},off=d.type==='jetty'?5.2:d.type==='terminal'?0:8.2;return{X:d.X+Math.cos(d.hdg)*off,Z:d.Z+Math.sin(d.hdg)*off,hdg:d.hdg}}

// all lanes of a site in both directions, best first. wind is where it blows to (world m/s)
export function lanes(ctx,s,W,o={}){const out=[],at={};for(const[n,l]of(s.lanes||[]).entries())for(const f of[0,1]){const h=(l.hdg+f*Math.PI)%(2*Math.PI),dx=Math.sin(h),dz=-Math.cos(h),head=-(W[0]*dx+W[2]*dz),cross=-(W[0]*-dz+W[2]*dx),aim=Math.min(180,l.len*.22);   // cross + : from the right
    let bad=0;
    // what stands under the last 1500 m of the way in, and after the far end
    for(const e of o.takeoff?[1]:[-1,1])for(let d=60;d<(e<0?1500:900);d+=60)for(const k of[-25,0,25]){const c=e*(l.len/2+d-(e<0?0:0)),X=l.X+dx*c-dz*k,Z=l.Z+dz*c+dx*k;ctx.chart.at(X,Z,at);if(at.sd>0){const top=(at.veg>.15?16:7)+8,y=e<0?(d+aim)*GLIDE:(o.takeoff?d*.07:25+d*.08);if(y<top)bad+=(top-y)/top*(e<0?1:.7)}}
    let sh=0;for(let c=-l.len/2+20;c<l.len/2;c+=60){ctx.chart.at(l.X+dx*c,l.Z+dz*c,at);if(at.sd>-20||at.depth<.9)sh++}
    const sc=head*(head<0?1.9:1)-Math.abs(cross)*.25-Math.min(bad,9)*.55-sh*.5-n*.35+Math.min(l.len-900,300)*.002-(o.from?hyp(l.X-dx*l.len/2-o.from.X,l.Z-dz*l.len/2-o.from.Z)*.0012:0);
    out.push({site:s,X:l.X,Z:l.Z,hdg:h,len:l.len,wid:l.wid||60,head,cross,aim,aimX:l.X-dx*(l.len/2-aim),aimZ:l.Z-dz*(l.len/2-aim),x0:l.X-dx*l.len/2,z0:l.Z-dz*l.len/2,dx,dz,bad,sh,score:sc,n})}
  return out.sort((a,b)=>b.score-a.score)}

// The searches below can be spread over several pictures: they are generators. now() runs one to its end at once
export const now=g=>{for(;;){const r=g.next();if(r.done)return r.value}};
// ---------- over the water: A* on squares of the chart that are looked up only when the search gets there. always finds something: shallow and narrow places cost, they do not forbid
export function* waterWay(ctx,obst,A,B,o={}){
  const D0=hyp(A.X-B.X,A.Z-B.Z),g=o.cell||(D0>2500?18:12),m=Math.min(1500,500+D0*.35),x0=Math.min(A.X,B.X)-m,z0=Math.min(A.Z,B.Z)-m,w=Math.ceil((Math.max(A.X,B.X)+m-x0)/g),h=Math.ceil((Math.max(A.Z,B.Z)+m-z0)/g),n=w*h,cost=new Float32Array(n),G0=new Float32Array(n).fill(1e9),from=new Int32Array(n).fill(-1),at={};
  const price=(X,Z)=>{ctx.chart.at(X,Z,at);let c=1;const s=-at.sd;if(s<4)return 400;if(s<17)c+=60;else if(s<45)c+=3*(1-(s-17)/28);if(at.depth<.8)c+=45;else if(at.depth<1.6)c+=4*(1.6-at.depth);if(at.surf>.3)c+=8*at.surf;
    if(obst){let q=obst.near(X,Z,12);if(q)c+=obst.near.d<6?300:70*(12-obst.near.d)/6;else for(let k=0;k<8;k++){const a=k*Math.PI/4;if(obst.near(X+Math.cos(a)*16,Z+Math.sin(a)*16,9)){c+=5;break}}}return c};
  const id=(X,Z)=>clamp(Math.floor((Z-z0)/g),0,h-1)*w+clamp(Math.floor((X-x0)/g),0,w-1),s=id(A.X,A.Z),e=id(B.X,B.Z),ex=e%w,ez=(e/w)|0,cx=i=>x0+((i%w)+.5)*g,cz=i=>z0+(((i/w)|0)+.5)*g;
  // a binary heap of [priority, square]
  const hp=[],hk=[],push=(k,v)=>{let i=hk.length;hk.push(k);hp.push(v);while(i){const p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hp[i]=hp[p];i=p}hk[i]=k;hp[i]=v},pop=()=>{const v=hp[0],k=hk.pop(),u=hp.pop(),N=hk.length;if(N){let i=0;for(;;){let c=2*i+1;if(c>=N)break;if(c+1<N&&hk[c+1]<hk[c])c++;if(hk[c]>=k)break;hk[i]=hk[c];hp[i]=hp[c];i=c}hk[i]=k;hp[i]=u}return v};
  G0[s]=0;push(0,s);const done=new Uint8Array(n);let it=0;
  while(hk.length&&it++<220000){if(it%160===0)yield;const i=pop();if(done[i])continue;done[i]=1;if(i===e)break;const ix=i%w,iz=(i/w)|0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){if(!a&&!b)continue;const jx=ix+a,jz=iz+b;if(jx<0||jz<0||jx>=w||jz>=h)continue;const j=jz*w+jx;if(done[j])continue;let c=cost[j];if(!c)c=cost[j]=price(cx(j),cz(j));const d=G0[i]+c*(a&&b?1.4142:1);if(d<G0[j]){G0[j]=d;from[j]=i;const dx=Math.abs(jx-ex),dz=Math.abs(jz-ez);push(d+Math.max(dx,dz)+.4142*Math.min(dx,dz),j)}}}
  const pts=[[B.X,B.Z]];let worst=0,i=from[e];while(i>=0&&i!==s){pts.push([cx(i),cz(i)]);worst=Math.max(worst,cost[i]);i=from[i]}pts.push([A.X,A.Z]);pts.reverse();
  // pull the string tight where the straight line costs no more than the bends
  const line=(a,b)=>{const L=hyp(a[0]-b[0],a[1]-b[1]),k=Math.ceil(L/(g*.6));let c=0;for(let q=0;q<=k;q++){const t=q/k,j=id(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);const v=(cost[j]||=price(cx(j),cz(j)));if(v>30&&q>1&&q<k-1)return 1e9;c+=v}return c/(k+1)*L/g};
  const out=[pts[0]];let a=0;while(a<pts.length-1){yield;let b=Math.min(pts.length-1,a+60);for(;b>a+1;b--){const c=G0[id(...pts[b])]-G0[id(...pts[a])];if(line(pts[a],pts[b])<=c*1.03+.5)break}out.push(pts[b]);a=b}
  return{pts:out,worst,cost:G0[e]}}

// corners cut round, points every few metres, with the way so far and the sharpest bend to come
export function track(pts,step=6,round=3){let p=pts.filter((q,i)=>!i||hyp(q[0]-pts[i-1][0],q[1]-pts[i-1][1])>.5);for(let r=0;r<round&&p.length>2;r++){const q=[p[0]];for(let i=0;i<p.length-1;i++){const[a,b]=[p[i],p[i+1]],L=hyp(b[0]-a[0],b[1]-a[1]),k=Math.min(.25,(r?1e9:32)/L);if(i)q.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);if(i<p.length-2)q.push([b[0]-(b[0]-a[0])*k,b[1]-(b[1]-a[1])*k])}q.push(p[p.length-1]);p=q}
  const x=[],z=[],s=[];let d=0;for(let i=0;i<p.length-1;i++){const[a,b]=[p[i],p[i+1]],L=hyp(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/step));for(let k=0;k<n;k++){x.push(a[0]+(b[0]-a[0])*k/n);z.push(a[1]+(b[1]-a[1])*k/n);s.push(d+L*k/n)}d+=L}const l=p[p.length-1];x.push(l[0]);z.push(l[1]);s.push(d);return{x,z,s,len:d,i:0}}
// the place on a track nearest to X,Z, only looking a little back and some way on from the last answer
export function locate(t,X,Z,ahead=260){let b=t.i,bd=1e18;for(let i=Math.max(0,t.i-6);i<t.x.length&&(t.s[i]-t.s[t.i]<ahead);i++){const d=(t.x[i]-X)**2+(t.z[i]-Z)**2;if(d<bd){bd=d;b=i}}t.i=b;t.off=Math.sqrt(bd);return b}
export function ahead(t,d,out){const s=t.s[t.i]+d;let i=t.i;while(i<t.s.length-1&&t.s[i]<s)i++;out.X=t.x[i];out.Z=t.z[i];out.i=i;return out}
export const headAt=(t,i)=>{const a=clamp(i,0,t.x.length-2);return Math.atan2(t.x[a+1]-t.x[a],-(t.z[a+1]-t.z[a]))};

// ---------- through the air: the shortest curve of arcs (radius R) and a straight between two places with headings (Dubins)
export function dubins(X0,Z0,h0,X1,Z1,h1,R,prefer=0){let best=null;const c=(X,Z,h,s)=>[X+Math.cos(h)*R*s,Z+Math.sin(h)*R*s],m2=a=>((a%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
  for(const a of[1,-1])for(const b of[1,-1]){const[ax,az]=c(X0,Z0,h0,a),[bx,bz]=c(X1,Z1,h1,b),dx=bx-ax,dz=bz-az,D=hyp(dx,dz);let th=Math.atan2(dx,-dz),L=D;if(a!==b){if(D<2*R)continue;L=Math.sqrt(D*D-4*R*R);th+=a*Math.asin(2*R/D)}   // heading along the straight
    let t0=m2(a*(th-h0)),t1=m2(b*(h1-th));if(t0>2*Math.PI-.02)t0=0;if(t1>2*Math.PI-.02)t1=0;const len=R*(t0+t1)+L+(prefer&&b!==prefer?900:0);if(!best||len<best.len)best={len,a,b,t0,t1,L,ax,az,bx,bz,th}}
  if(!best)return null;const p=[],q=best,arc=(cx,cz,s,h,t)=>{const n=Math.max(1,Math.ceil(t*R/40));for(let i=0;i<=n;i++){const g=h+s*t*i/n;p.push([cx-Math.cos(g)*R*s,cz-Math.sin(g)*R*s])}};
  if(q.t0>0)arc(q.ax,q.az,q.a,h0,q.t0);else p.push([X0,Z0]);if(q.t1>0)arc(q.bx,q.bz,q.b,q.th,q.t1);p.push([X1,Z1]);p.turn=q.b;p.t1=q.t1;return p}
// the whole way in: from here to final, down the glide path to the aim point
export function approach(S,l,o={}){const R=o.R||640,F=o.final||2300,fx=l.aimX-l.dx*F,fz=l.aimZ-l.dz*F,p=dubins(S.X,S.Z,o.hdg??S.trk,fx,fz,l.hdg,R,o.side||0)||[[S.X,S.Z],[fx,fz]];p.push([l.aimX,l.aimZ]);p.push([l.aimX+l.dx*600,l.aimZ+l.dz*600]);const t=track(p,30,0);t.aimS=t.len-600;t.finalS=t.aimS-F;return t}
// sunrise and sunset, local time (UTC+5), for a day of the year
export function sun(day,lat=4.19,lon=73.5){const d=-23.44*DEG*Math.cos(2*Math.PI*(day+10)/365),b=2*Math.PI*(day-81)/364,eq=(9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b))/60,noon=12+(75-lon)/15-eq,H=Math.acos(clamp((Math.sin(-.833*DEG)-Math.sin(lat*DEG)*Math.sin(d))/(Math.cos(lat*DEG)*Math.cos(d)),-1,1))/DEG/15;return{rise:noon-H,set:noon+H,noon}}

// the way from a berth to a lane, or back: a straight piece at the berth, the search in between. rate: how fast the aircraft can turn at a speed
export const turnRate=v=>v<6?.26:.26+(.07-.26)*clamp((v-6)/16,0,1);
const free=(ctx,obst,X,Z,own)=>{const a={};ctx.chart.at(X,Z,a);let c=0;if(a.sd>-14)c+=6;if(a.depth<.9)c+=3;if(obst&&obst.near(X,Z,7)&&hyp(X-own.X,Z-own.Z)>16)c+=5;return c};
export function berthWay(ctx,obst,b,P,out){let best=null;for(const a of[0,.35,-.35,.75,-.75,1.2,-1.2,1.7,-1.7,2.3,-2.3,Math.PI]){if(Math.abs(a)>1.5&&best.c<11)break;   // from the front only where there is no other way: the crew then swings it round
    const h=b.hdg+a,e=out?1:-1;let c=Math.abs(a)*3;for(let d=8;d<=62;d+=9)c+=free(ctx,obst,b.X+Math.sin(h)*d*e,b.Z-Math.cos(h)*d*e,b);const X=b.X+Math.sin(h)*55*e,Z=b.Z-Math.cos(h)*55*e;c+=hyp(X-P[0],Z-P[1])*.012;if(!best||c<best.c)best={c,X,Z,h,a}}return best}
export function* wayOut(ctx,obst,b,l,o={}){const inx=30,L=[l.x0+l.dx*inx,l.z0+l.dz*inx],q=berthWay(ctx,obst,b,L,true),pre=[L[0]-l.dx*0,L[1]-l.dz*0],w=yield* waterWay(ctx,obst,{X:q.X,Z:q.Z},{X:pre[0],Z:pre[1]},o),t=track([[b.X,b.Z],[b.X+(q.X-b.X)*.5,b.Z+(q.Z-b.Z)*.5],...w.pts,[L[0]+l.dx*45,L[1]+l.dz*45]]);t.worst=w.worst;return speeds(t,{v0:2.5,end:3.5})}
export function* wayIn(ctx,obst,P,h,b,o={}){const q=berthWay(ctx,obst,b,[P.X,P.Z],false),d=o.lead??0,A={X:P.X+Math.sin(h)*d,Z:P.Z-Math.cos(h)*d},w=yield* waterWay(ctx,obst,A,{X:q.X,Z:q.Z},o),t=track([...(d?[[P.X,P.Z]]:[]),...w.pts,[b.X+(q.X-b.X)*.4,b.Z+(q.Z-b.Z)*.4],[b.X,b.Z]]);t.worst=w.worst;return speeds(t,{end:.7,slow:40})}
export function* wayTo(ctx,obst,P,l,o={}){const L=[l.x0+l.dx*30,l.z0+l.dz*30],w=yield* waterWay(ctx,obst,P,{X:L[0],Z:L[1]},o),t=track([...w.pts,[L[0]+l.dx*45,L[1]+l.dz*45]]);t.worst=w.worst;return speeds(t,{end:3.5})}
// how fast each piece of a water track may be taken: bends, the end, and on long straights up on the step
function speeds(t,o){const n=t.x.length,v=t.v=new Float32Array(n),SLOW=6,STEP=15.5;for(let i=0;i<n;i++){const a=Math.max(0,i-3),b=Math.min(n-1,i+3),k=Math.abs(wrap(headAt(t,b)-headAt(t,a)))/Math.max(1,t.s[b]-t.s[a]);let u=STEP;while(u>1.8&&k*u>turnRate(u)*.7)u-=.5;v[i]=u>SLOW&&u<STEP?SLOW:u}
  v[n-1]=o.end??1;const left=i=>t.len-t.s[i];for(let i=0;i<n;i++){if(o.slow&&left(i)<o.slow)v[i]=Math.min(v[i],.8+left(i)*.045);if(o.v0&&t.s[i]<60)v[i]=Math.min(v[i],o.v0+t.s[i]*.05)}
  // the step only where it pays
  for(let i=0;i<n;){if(v[i]<STEP){i++;continue}let j=i;while(j<n&&v[j]>=STEP)j++;if(t.s[j-1]-t.s[i]<600)for(let k=i;k<j;k++)v[k]=SLOW;i=j}
  for(let i=n-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]*v[i+1]+2*(v[i+1]>7?.8:.34)*(t.s[i+1]-t.s[i])));return t}
