// The trip: where from, where to, which lane, what phase, what to tell the pilot, how well it went, and what happens when it goes wrong.
import {AC,G,KT,DEG,vStall} from './fly-physics.js';
import {berth,berthWay,lanes,approach,locate,headAt,wayOut,wayIn,wayTo,now,sun,GLIDE} from './fly-nav.js';
import {cruiseAlt} from './fly-auto.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,sat=x=>clamp(x,0,1),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),hyp=Math.hypot,TAU=2*Math.PI;
export const LESSON=['power','step','pull','climb','level','turn','ring','descend','flaps','final','flare','taxi','dock','end'];

export function mission(F){const{S,L,ctx}=F,g=ctx.game,wx=ctx.wx;
  const nav={dist:0,bearing:0,rel:0,eta:Infinity,alt:0,spd:0,lane:null,rings:[],path:null,leg:'',hint:'',warn:'',sunset:18,light:999,total:0,flown:0},score={total:0,parts:{},vsFpm:0,iasKt:0,crabDeg:0,bankDeg:0,taxi:0,light:true,stars:0,bounce:0};
  const lesson={on:false,i:0,n:LESSON.length,key:'',done:[],progress:0};
  const M={nav,score,lesson,from:null,to:null,kind:'free',lane:null,dep:null,arr:null,berthNow:null,berthTo:null,way:null,air:null,cruise:900,flown:0,arrived:false,aloft:false,offT:0,comfort:100,crashed:0,why:'',t:0,phT:0,taxiT:0,stuck:0,safe:null,hold:false,help:{on:false,gam:0,phi:0,hdg:null}};
  const W=[0,0,0],wind=(X=S.X,Z=S.Z)=>{F.env.wind(X,20,Z,W);return W};
  const phase=n=>{if(g.phase===n)return;const b=g.phase;g.phase=n;M.phT=0;ctx.emit('phase',n,b)};M.phase=phase;
  const site=s=>typeof s==='string'?ctx.site(s):s;
  M.target=()=>M.lane&&M.arrivedLane?{X:M.lane.aimX,Z:M.lane.aimZ}:M.to?(M.arr?{X:M.arr.aimX,Z:M.arr.aimZ}:{X:M.to.X,Z:M.to.Z}):{X:S.X+Math.sin(M.freeHdg??S.hdg)*2e4,Z:S.Z-Math.cos(M.freeHdg??S.hdg)*2e4};
  M.togo=()=>{const t=M.target();return hyp(t.X-S.X,t.Z-S.Z)};
  M.berth=s=>berth(ctx,s);
  // ---------- putting the aircraft somewhere
  const place=o=>{M.clr=0;M.cold=0;M.then=null;g.clear=false;F.drop();S.reset(o);S.run[0]=S.run[1]=1;L.reset();S.sea=0;F.snap();M.way=M.air=null;F.auto.way=F.auto.air=null;M.aloft=S.Y>6;M.offT=M.aloft?9:0;M.stuck=0;M.reefT=0;M.crashed=0;F.cmd.rev=0;F.cmd.thr=o.power?clamp(o.power,0,1):0;F.cmd.flaps=o.flaps||0;F.input?.sync?.(F.cmd);if(F.auto.on)F.auto.engage();ctx.emit('reset',o.why||'')};
  // the engine on the platform's side stands still whenever people are beside it: it is cut as the line goes over and started again after casting off
  const port=(on,now)=>{S.run[0]=on;if(now&&!on)S.np[0]=S.pw[0]=S.ng[0]=S.T[0]=0;else if(on&&S.ng[0]<.3)S.ng[0]=.3};
  // at the start of a flight both engines are off and the propellers stand still. the first touch of the power starts them, the right one first, as it lies away from the platform
  const cold=()=>{for(const i of[0,1])S.run[i]=S.np[i]=S.pw[i]=S.ng[i]=S.T[i]=0},right=()=>{S.run[1]=1;if(S.ng[1]<.18)S.ng[1]=.18};
  M.place={
    dock(b=M.berthNow){place({X:b.X,Z:b.Z,hdg:b.hdg,Y:AC.cg});S.tie={X:b.X,Z:b.Z,hdg:b.hdg,k:1};cold();M.arrived=false;M.berthNow=b;if(F.auto.on)F.auto.engage();phase('board')},
    lane(l=M.dep){place({X:l.x0+l.dx*28,Z:l.z0+l.dz*28,hdg:l.hdg,Y:AC.cg,flaps:.54});M.arrived=false;M.arrivedLane=false;M.lane=l;phase('taxi');if(F.auto.on)F.auto.go('roll')},
    air(D=8300,Y=457){const t=M.arr||{aimX:M.to.X,aimZ:M.to.Z},a=M.from&&hyp(M.from.X-t.aimX,M.from.Z-t.aimZ)>D+1500?Math.atan2(M.from.X-t.aimX,-(M.from.Z-t.aimZ)):Math.atan2(S.X-t.aimX,-(S.Z-t.aimZ));place({X:t.aimX+Math.sin(a)*D,Z:t.aimZ-Math.cos(a)*D,Y,hdg:(a+Math.PI)%TAU,speed:112*KT,power:.6,pitch:.03});M.arrived=false;M.arrivedLane=true;M.lane=M.arr;phase(D<9e3?'approach':'cruise')},
    final(l=M.arr,D=4200){place({X:l.aimX-l.dx*D,Z:l.aimZ-l.dz*D,Y:D*GLIDE+AC.cg,hdg:l.hdg,speed:86*KT,power:.35,flaps:.54,gam:-.04});M.arrived=false;M.arrivedLane=true;M.lane=l;phase('approach')},
    near(b=M.berthTo,left=130){const P=M.lane||M.arr,t=M.way?.v?M.way:now(wayIn(ctx,F.obst,{X:P?P.X:S.X,Z:P?P.Z:S.Z},S.hdg,b));let i=t.x.length-1;while(i>0&&t.len-t.s[i]<left)i--;M.arrived=true;place({X:t.x[i],Z:t.z[i],hdg:(headAt(t,i)+TAU)%TAU,Y:AC.cg,speed:2.5});M.way=t;t.i=i;if(F.auto.on)F.auto.way=t;M.lane=P;phase('docking')}};
  // ---------- a new trip. everything it needs of the chart has been loaded by fly.js
  M.setup=o=>{M.from=site(o.from)||null;M.to=site(o.to)||null;M.kind=o.kind||(M.to?'charter':'free');g.from=M.from;g.to=M.to;M.flown=0;M.comfort=100;M.finT=M.handT=0;M.arrived=false;M.arrivedLane=false;M.taxiT=0;M.t=0;lt=M.airT=M.wayT=0;nav.hint='';   // the clock starts again, and with it everything that was timed by it: else the hints of the last flight stay up
    Object.assign(score,{total:0,parts:{},stars:0,bounce:0,light:true});nav.rings=[];nav.warn='';M.duskT=0;M.freeHdg=undefined;M.near=null;
    M.berthNow=M.from?M.berth(M.from):null;M.berthTo=M.to?M.berth(M.to):null;const w=wind(M.from?.X??0,M.from?.Z??0);M.dep=M.from?lanes(ctx,M.from,w,{takeoff:true,from:M.berthNow})[0]:null;M.arr=M.to?lanes(ctx,M.to,wind(M.to.X,M.to.Z))[0]:null;M.lane=M.dep;
    M.total=M.from&&M.to?hyp(M.from.X-M.to.X,M.from.Z-M.to.Z):0;M.cruise=o.alt||cruiseAlt(M.total||3e4,wx);nav.total=M.total;nav.sunset=sun(wx.day).set;
    lesson.on=!!o.lesson;lesson.i=0;lesson.done=[];lesson.key=o.lesson?LESSON[0]:'';lesson.progress=0;
    const at=o.at||(o.lesson&&M.dep?'lane':'dock');if(at==='dock'&&M.berthNow)M.place.dock();else if(at==='lane'&&M.dep){M.place.lane();cold();M.cold=1}else if(at==='final'&&M.arr)M.place.final();else if(at==='air'&&M.to)M.place.air(Math.min(M.total*.6||8300,o.dist||8300),o.alt||457);else M.place.dock(M.berthNow||{X:S.X,Z:S.Z,hdg:S.hdg});if(lesson.on)ctx.emit('lesson',lesson.key,0,LESSON.length)};
  M.arrLane=()=>{if(!M.to)return;const a=lanes(ctx,M.to,wind(M.to.X,M.to.Z));M.arr=a[0];if(M.arrivedLane)M.lane=M.arr};
  // casting off. where the free water is not ahead the crew pushes the aircraft off and swings it round first
  const letGo=()=>{const b=M.berthNow,l=M.dep;S.tie=null;S.run[1]=1;port(1);if(!b||!l)return;const q=berthWay(ctx,F.obst,b,[l.x0,l.z0],true);if(Math.abs(q.a)>.6)S.tie={X:b.X+Math.cos(b.hdg)*5+Math.sin(q.h)*4,Z:b.Z+Math.sin(b.hdg)*5-Math.cos(q.h)*4,hdg:q.h,k:.5,swing:14}};
  // first everybody on the platform walks back (isles-dock.js), only then the line is let go and the engine on their side started. true once that has happened
  const CLEAR=2.4,stand=f=>{if(M.clr>0)return;M.clr=CLEAR;M.then=f;g.clear=true;right();ctx.emit('clear')};
  M.undock=()=>{if(!S.tie||g.phase!=='board')return true;stand(()=>{letGo();phase('taxi');M.taxiT=0;ctx.emit('undocked',M.from||M.dockedAt||null)});return false};
  // ---------- jumps
  M.canSkip=()=>M.crashed||M.hold?'':g.phase==='board'||g.phase==='taxi'?(M.dep&&!M.arrived?'lane':''):(g.phase==='cruise'&&M.to&&M.togo()>10500)?'cruise':g.phase==='docking'&&M.berthTo&&hyp(S.X-M.berthTo.X,S.Z-M.berthTo.Z)>220?'dock':'';
  M.doSkip=w=>{const h=w==='cruise'?Math.max(0,M.togo()-8300)/64:w==='lane'?150:200;wx.hour=(wx.hour+h/3600)%24;if(w==='lane')M.place.lane();else if(w==='cruise'){M.flown=Math.max(M.flown,M.total-8300);M.arrLane();M.place.air(8300,457)}else M.place.near()};
  // ---------- something went wrong
  M.crash=why=>{if(M.crashed||M.hold||g.phase==='menu'&&!F.auto.on)return;M.crashed=.001;M.why=why;M.crashes=(M.crashes||0)+1;ctx.emit('crash',why)};
  M.recover=()=>{const p=g.phase,why=M.why;M.crashed=0;if(M.arrived&&M.berthTo&&(p==='docking'||p==='taxi'||p==='landing'))M.place.near(M.berthTo,240);else if((p==='approach'||p==='landing'||p==='cruise')&&M.arr&&M.togo()<2e4)M.place.final();else if(p==='cruise'&&M.to)M.place.air(Math.max(8300,Math.min(M.togo(),6e4)),M.cruise);else if(M.dep)M.place.lane();else M.place.dock(M.berthNow||{X:S.X,Z:S.Z,hdg:S.hdg});ctx.emit('reset',why)};
  // ---------- every step of the physics: has it touched, has it hit
  const at={};let hitT=0;
  M.step=dt=>{if(M.hold||S.tie&&S.tie.k>=1)return;const v=S.gs,easy=F.level==='easy';
    if(S.onWater){if(M.aloft){const vs=S.touch?.vs??S.vy;M.aloft=false;M.touchdown(vs)}M.offT=0}else{M.offT+=dt;if(!M.aloft&&(S.agl>2.5||M.offT>1.2)&&S.agl>.6){M.aloft=true;if(g.phase==='takeoff'||g.phase==='taxi'){ctx.emit('liftoff');M.liftoff()}else if(S.agl<9)score.bounce++}}
    if(M.crashed)return;
    if(S.onWater&&Math.abs(S.bank)>1.1)M.crash('capsize');else if(S.nose>19&&S.pitch<-.04)M.crash('nose');else if(S.tip>(F.auto.on?30:17)&&Math.abs(S.bank)>.3)M.crash('wing');else if(S.land&&v>13)M.crash(S.sd>0?'land':'reef');
    if(S.onWater&&S.depth<.6&&S.sd<=0&&v>9){M.reefT=(M.reefT||0)+dt;if(M.reefT>.35)M.crash('reef')}else M.reefT=0;
    if(S.sd>3&&S.veg>.25&&S.Y-2.6<5+10*S.veg)M.crash('trees');
    hitT-=dt;if(hitT<0&&S.Y<130){hitT=.05;const h=S.hdg,sx=Math.sin(h),sz=-Math.cos(h),b=M.berthTo,b2=M.berthNow,own=b&&hyp(S.X-b.X,S.Z-b.Z)<26||b2&&hyp(S.X-b2.X,S.Z-b2.Z)<26;let o=null;
      const lo=Math.max(0,S.Y-3),hi=S.Y+1.1;if(S.Y<32&&F.obst&&!own){o=F.obst.near(S.X+sx*5,S.Z+sz*5,2.3,lo)||F.obst.near(S.X-sx*3,S.Z-sz*3,2.3,lo)||F.obst.near(S.X+sx*1.5-sz*8.6,S.Z+sz*1.5+sx*8.6,1,hi)||F.obst.near(S.X+sx*1.5+sz*8.6,S.Z+sz*1.5-sx*8.6,1,hi)}
      if(!o&&!own){const m=ctx.m.velana?.hit||ctx.m.isles?.hit;if(m){o=(ctx.m.velana?.hit?.(S.X,S.Y-2,S.Z)||ctx.m.isles?.hit?.(S.X,S.Y-2,S.Z))||null}}
      if(o){if(v>5)M.crash(o.b===0?'pier':'building');else if(v>.4){const k=.5;S.vx=-S.vx*k;S.vz=-S.vz*k;F.bump=.4;hitT=.6}}}};
  M.liftoff=()=>{M.arrived=false;M.near=null;M.arrivedLane=!!M.to;M.air=null;M.way=null;if(!M.to)M.berthTo=null;if(M.to){M.lane=M.arr}else M.lane=null;M.berthNow=null;M.dockedAt=null};
  // ---------- the landing, in numbers
  M.touchdown=vs=>{const l=M.nearLane(),c=S.gs>8?Math.abs(wrap(S.hdg-S.trk)):0,k=S.ias/KT,p=score.parts,bank=Math.abs(S.bank)/DEG,crab=c/DEG,f=-vs/.00508;
    if(vs<-(F.level==='easy'?5.2:4.4)){M.crash('hard');return}
    let dv=1e9,in_=0,cen=0,tail=0,spot=0;if(l){const x=S.X-l.X,z=S.Z-l.Z,a=x*l.dx+z*l.dz;dv=x*-l.dz+z*l.dx;const out=Math.max(0,Math.abs(a)-l.len/2,Math.abs(dv)-l.wid/2);in_=sat(1-out/90);cen=sat(1.12-Math.abs(dv)/(l.wid*.45));spot=sat(1.25-Math.abs(a+l.len/2-l.aim-40)/260);tail=sat(-l.head/6)}
    Object.assign(p,{vs:sat(1.25-f/560),speed:sat(1.2-Math.abs(k-63)/18),align:sat(1.15-crab/13),bank:sat(1.15-bank/10),lane:in_*(1-.6*tail),centre:cen,spot,hands:F.level==='real'?1:sat(M.handT/Math.max(8,M.finT)*1.6),comfort:sat(M.comfort/100)});delete p.dock;Object.assign(score,{vsFpm:f,iasKt:k,crabDeg:crab,bankDeg:bank,light:wx.hour<sun(wx.day).set+.02&&wx.hour>5});sum();M.taxiT=0;
    ctx.emit('touchdown',{vs,ias:S.ias,bank:S.bank,crab:c,lane:!!l&&in_>.99,score:score.total,bounce:score.bounce});const e=M.to||M.near;if(e&&hyp(S.X-e.X,S.Z-e.Z)<5000)M.arrived=true};
  const WT={vs:22,speed:9,align:8,bank:6,lane:10,centre:10,spot:10,hands:7,comfort:10,dock:8};
  const sum=()=>{let a=0,b=0;for(const k in score.parts){a+=score.parts[k]*WT[k];b+=WT[k]}score.total=Math.round(clamp(b?a/b*100-(score.light?0:15)-Math.min(4,score.bounce)*4:0,0,100));score.stars=score.total>=90?3:score.total>=72?2:score.total>=45?1:0};
  M.nearLane=()=>{const s=M.to&&hyp(S.X-M.to.X,S.Z-M.to.Z)<6000?M.to:M.nearest(6000);if(!s)return null;let b=null,bd=1e9;for(const l of lanesOf(s)){const x=S.X-l.X,z=S.Z-l.Z,d=Math.max(0,Math.abs(x*l.dx+z*l.dz)-l.len/2)+Math.max(0,Math.abs(x*-l.dz+z*l.dx)-l.wid/2)+Math.abs(wrap(l.hdg-S.trk))*200;if(d<bd){bd=d;b=l}}return b};
  const lc=new Map(),lanesOf=s=>{const k=s.id;let l=lc.get(k);if(!l||Math.abs(l.t-M.t)>60){l=lanes(ctx,s,wind(s.X,s.Z));l.t=M.t;lc.set(k,l)}return l};
  M.nearest=(r=1e9)=>{let b=null,bd=r;for(const s of ctx.sites){const d=hyp(s.X-S.X,s.Z-S.Z);if(d<bd){bd=d;b=s}}return b};
  const loaded=(s,f)=>{const r=ctx.chart.need?.(s.X,s.Z,3500);if(r?.then)r.then(f);else f()};   // the fine chart round a site first
  // ---------- once a picture
  let nt=0,lt=0,needT=0;
  M.update=dt=>{M.t+=dt;M.phT+=dt;const p=g.phase,D=M.togo(),c=F.cmd;M.flown+=M.aloft?S.gs*dt:0;if(M.clr>0){M.clr-=dt;if(M.clr<=0){const f=M.then;M.clr=0;M.then=null;g.clear=false;if(S.tie?.k>=1)f?.();return}}
    const an=Math.abs(S.nz-1),rough=(an>.22?(an-.22)*9:0)+Math.max(0,Math.abs(S.bank)-.56)*7+Math.max(0,Math.abs(S.pitch)-.28)*6+(S.stall>.4?3:0);if(M.aloft&&!M.crashed)M.comfort=clamp(M.comfort-rough*dt+(rough?0:.02*dt),0,100);
    if(p==='board'){if(!F.auto.on&&(c.thr>.04||M.go)){M.go=false;M.undock()}}
    else if(p==='taxi'){M.taxiT+=dt;if(M.cold===1&&(c.thr>.04||c.rev>.04)){M.cold=2;right()}else if(M.cold===2&&S.ng[1]>.28){M.cold=0;port(1)}if(S.onWater&&S.gs>11&&c.thr>.55&&(!F.auto.on||F.auto.mode==='roll'))phase('takeoff')}
    else if(p==='takeoff'){if(S.onWater&&S.gs<6&&c.thr<.35)phase(M.arrived?'docking':'taxi');if(M.aloft&&S.agl>45)phase('cruise')}
    else if(p==='cruise'){if((M.to&&D<8800)||(M.near&&M.lane&&D<7000&&S.agl<420))phase('approach');if(!M.aloft&&S.gs<9)phase('taxi')}
    else if(p==='approach'){if(D>13000)phase('cruise');const l=M.lane;if(l&&S.agl<75&&D<1500)phase('landing');if(!M.aloft&&S.gs<11)phase(M.arrived?'docking':'taxi')}
    else if(p==='landing'){if(M.aloft&&S.agl>130)phase('approach');if(!M.aloft&&S.gs<9.5)phase(M.arrived?'docking':'taxi')}
    else if(p==='docking'){M.taxiT+=dt;if(S.gs>13&&c.thr>.6&&!M.aloft&&!F.auto.on)phase('takeoff')}
    else if(p==='done'){S.run[0]=0;if(M.phT>3.5&&c.thr<.1&&!(M.clr>0))S.run[1]=0;else if(c.thr>=.1)S.run[1]=1;   // props stop, doors open
      if(!F.auto.on&&c.thr>.2&&M.phT>1&&!(M.clr>0))stand(()=>{M.arrived=false;M.from=M.dockedAt||M.to;M.to=M.near=null;M.berthNow=M.berthTo;M.berthTo=null;M.dep=M.from?lanes(ctx,M.from,wind(),{takeoff:true,from:M.berthNow})[0]:null;M.lane=M.dep;letGo();g.from=M.from;g.to=null;phase('taxi');ctx.emit('undocked',M.from)})}
    if(S.tie&&S.tie.swing){S.tie.swing-=dt;if(S.tie.swing<0||c.thr>.6||Math.abs(wrap(S.tie.hdg-S.hdg))<.22)S.tie=null}
    // tying up: near the platform and slow, the crew does the rest
    const b=M.berthTo;if(b&&M.arrived&&S.onWater&&F.opt.dockHelp!==false&&!M.crashed){// (with the power at idle and the wind behind it still makes 3 m/s, so in easy mode the line is thrown further and faster, but never across the platform, which lies on the left)
      const dx=b.X-S.X,dz=b.Z-S.Z,d=hyp(dx,dz),e=Math.abs(wrap(b.hdg-S.hdg)),ez=F.level==='easy'&&!F.auto.on,side=-dx*Math.cos(b.hdg)-dz*Math.sin(b.hdg);if(!S.tie&&d<(F.auto.on?9:ez?28:20)&&S.gs<(ez?4.6:2.7)&&c.thr<(ez?.3:.5)&&(e<1.9&&side>-5||d<9)){S.tie={X:b.X,Z:b.Z,hdg:b.hdg,k:.12};port(0)}
      if(S.tie&&S.tie.k<1){S.tie.k=Math.min(.96,S.tie.k+dt*.05);if(c.thr>.6){S.tie=null;port(1)}else if(d<1&&e<.17&&S.gs<.35){S.tie.k=1;M.docked()}}}
    if(S.land&&S.gs<1&&!M.crashed&&!S.tie){M.stuck+=dt;if(M.stuck>4)M.crash('aground')}else M.stuck=Math.max(0,M.stuck-dt);
    // once lined up, an easy aeroplane follows the way down by itself while the stick is let go
    const l=M.lane,hp=M.help;hp.on=false;hp.hdg=null;
    // the same on the take-off run: hands off, it stays on the lane it was more or less lined up with, instead of running onto the reef beside it
    if(l&&l===M.dep&&!M.aloft&&S.onWater&&c.thr>.45&&!F.auto.on&&F.level==='easy'&&F.opt.laneHelp!==false&&(p==='taxi'||p==='takeoff')){const x=S.X-l.X,z=S.Z-l.Z,dv=x*-l.dz+z*l.dx;if(Math.abs(wrap(S.hdg-l.hdg))<.6&&Math.abs(dv)<l.wid&&Math.abs(x*l.dx+z*l.dz)<l.len*.6)hp.hdg=l.hdg-clamp(dv*.013,-.2,.2)}
    if(l&&M.aloft&&!F.auto.on&&F.level==='easy'&&F.opt.laneHelp!==false&&(p==='approach'||p==='landing')){const x=S.X-l.aimX,z=S.Z-l.aimZ,al=-(x*l.dx+z*l.dz),dv=x*-l.dz+z*l.dx,gl=S.Y-AC.cg-Math.max(0,al)*GLIDE,dh=wrap(S.trk-l.hdg);if(al>-l.len*.6&&al<3800&&Math.abs(dh)<.5&&Math.abs(dv)<40+al*.12&&Math.abs(gl)<18+Math.max(0,al)*.035){hp.on=true;hp.gam=-3.5*DEG-clamp(gl*.0032,-3*DEG,3*DEG);hp.phi=clamp(1.3*wrap(l.hdg-clamp(dv*.0026,-.28,.28)-S.trk),-13*DEG,13*DEG)}}
    if(M.aloft&&(p==='approach'||p==='landing')&&S.agl<160){M.finT=(M.finT||0)+dt;if(!hp.on)M.handT=(M.handT||0)+dt;else{const i=F.stick;if(Math.abs(i.x)+Math.abs(i.y)>.05)M.handT=(M.handT||0)+dt}}else if(S.agl>260)M.finT=M.handT=0;   // how much of the way down was flown by hand
    needT-=dt;if(needT<0){needT=3;
      // without a destination: whatever site one comes down near takes its place
      if(!M.to&&M.aloft&&!M.crashed){const n=M.nearest(F.auto.on?1e9:S.agl<700?7500:4000);if(n!==M.near&&(M.offT>25||M.flown>2500)){M.near=n;if(n){loaded(n,()=>{if(M.near!==n)return;M.arr=M.lane=lanes(ctx,n,wind(n.X,n.Z))[0]||null;M.arrivedLane=!!M.lane;M.berthTo=M.berth(n)})}else{M.lane=M.arr=null;M.arrivedLane=false;M.berthTo=null;if(p==='approach')phase('cruise')}}}if(M.to&&D<26e3&&!M.arrLoaded){M.arrLoaded=true;loaded(M.to,()=>M.arrLane())}if(D>3e4)M.arrLoaded=false}
    nt-=dt;if(nt<0){nt=.1;navigate(D);lessonStep(.1)}};
  M.docked=()=>{const exp=Math.max(60,(M.way?.len||500)/3.6);score.taxi=M.taxiT;score.parts.dock=sat(1.35-.5*M.taxiT/exp);sum();M.dockedAt=M.to||M.near;phase('done');ctx.emit('docked',M.dockedAt,score)};
  // ---------- what the instruments and the hints say
  const navigate=D=>{const p=g.phase,l=M.lane,t=M.target(),onW=!M.aloft;nav.flown=M.flown;
    const T=onW&&M.arrived&&M.berthTo?M.berthTo:onW&&l&&p!=='landing'?{X:l.x0+l.dx*28,Z:l.z0+l.dz*28}:t;nav.dist=hyp(T.X-S.X,T.Z-S.Z);nav.bearing=(Math.atan2(T.X-S.X,-(T.Z-S.Z))+TAU)%TAU;nav.rel=wrap(nav.bearing-S.hdg);nav.eta=S.gs>2?nav.dist/S.gs:Infinity;nav.sunset=sun(wx.day).set;nav.dark=wx.hour>nav.sunset;nav.light=(nav.sunset-wx.hour)*60-(M.aloft&&Number.isFinite(nav.eta)?nav.eta/60:M.total/64/60);
    if(l){const w=wind(l.X,l.Z),n=nav.lane?.src===l?nav.lane:(nav.lane={src:l,site:l.site,X:l.X,Z:l.Z,hdg:l.hdg,len:l.len,wid:l.wid,aimX:l.aimX,aimZ:l.aimZ});n.head=-(w[0]*l.dx+w[2]*l.dz);n.cross=-(w[0]*-l.dz+w[2]*l.dx);const x=S.X-l.aimX,z=S.Z-l.aimZ;n.along=-(x*l.dx+z*l.dz);n.dev=x*-l.dz+z*l.dx;n.glide=S.Y-AC.cg-Math.max(0,n.along)*GLIDE;n.glideDev=clamp(n.glide/(12+Math.max(0,n.along)*.028),-1,1);n.devN=clamp(n.dev/(l.wid*.5+Math.max(0,n.along)*.06),-1,1);n.inside=Math.abs(n.dev)<l.wid/2&&Math.abs((S.X-l.X)*l.dx+(S.Z-l.Z)*l.dz)<l.len/2}else nav.lane=null;
    // the taxi route, found once and again when it is left
    if(onW&&!F.auto.on&&!S.tie&&(p==='taxi'||p==='docking')&&S.gs<9){if(M.way)locate(M.way,S.X,S.Z,150);if(!M.way||(M.way.off>90&&M.t-(M.wayT||0)>6)){const P={X:S.X,Z:S.Z},w=M.arrived&&M.berthTo?F.job('way',()=>wayIn(ctx,F.obst,P,S.hdg,M.berthTo)):l?F.job('way',()=>M.berthNow&&hyp(S.X-M.berthNow.X,S.Z-M.berthNow.Z)<30?wayOut(ctx,F.obst,M.berthNow,l):wayTo(ctx,F.obst,P,l)):null;if(w||!l){M.wayT=M.t;M.way=w}}}
    const w=onW&&(p==='taxi'||p==='docking'||p==='board')?M.way||F.auto.way:null;if(w!==M.wayOld){M.wayOld=w;nav.path=w?w.x.flatMap((x,i)=>i%3&&i<w.x.length-1?[]:[x,w.z[i]]):null}
    // gates on the way in
    if(M.aloft&&l&&M.arrivedLane&&(p==='approach'||p==='landing')){let a=F.auto.on?F.auto.air:M.air;if(!a||(!F.auto.on&&a.off>800&&M.t-(M.airT||0)>6&&D>2500)){if(!F.auto.on){a=M.air=approach(S,l);M.airT=M.t}}if(a){locate(a,S.X,S.Z,700);if(M.ringsOf!==a){M.ringsOf=a;nav.rings=[];for(let s=350;s<Math.min(a.aimS-a.s[a.i]-250,6500);s+=s<2300?480:760){const q=a.aimS-s;let i=0;while(i<a.s.length-1&&a.s[i]<q)i++;nav.rings.unshift({X:a.x[i],Z:a.z[i],Y:Math.min(230,Math.max(s*GLIDE,s>3200?150:0))+AC.cg,hdg:(headAt(a,i)+TAU)%TAU,r:s<2300?28:45,on:true})}}}}else if(nav.rings.length&&!lesson.on){nav.rings=[];M.ringsOf=null}
    // the lesson asks for a ring long before the gates begin: one at a time, on the way to where it goes
    const turnTo=r=>wrap(Math.atan2(r.X-S.X,-(r.Z-S.Z))-S.trk);if(lesson.on&&lesson.key==='ring'&&p==='cruise'&&M.aloft&&!nav.rings.some(r=>r.on&&(!r.met||Math.abs(turnTo(r))<1.4)&&hyp(r.X-S.X,r.Z-S.Z)<5000)){const a=S.trk+clamp(wrap(nav.bearing-S.trk),-1.2,1.2);nav.rings=[{X:S.X+Math.sin(a)*2600,Z:S.Z-Math.cos(a)*2600,Y:Math.max(S.Y,150),hdg:(a+TAU)%TAU,r:60,on:true}]}
    // the next gate is behind us even when it was missed by far, or the hints would send the pilot round and round to it
    const nx=nav.rings.find(r=>r.on);for(const r of nav.rings)if(r.on){if(Math.abs(turnTo(r))<.4)r.met=true;if((S.X-r.X)*Math.sin(r.hdg)-(S.Z-r.Z)*Math.cos(r.hdg)>0&&hyp(S.X-r.X,S.Z-r.Z)<(r===nx?1200:400)){r.on=false;r.hit=hyp(S.X-r.X,S.Y-r.Y,S.Z-r.Z)<r.r*1.35;ctx.emit('ring',r)}}{const r=nav.rings.find(r=>r.on);nav.ringRel=r?turnTo(r):null}
    const along=nav.lane?.along??1e9;nav.alt=p==='approach'||p==='landing'?Math.min(230,Math.max(0,along*GLIDE)):p==='cruise'||p==='takeoff'?(M.to?Math.min(M.cruise,230+Math.max(0,D-9500)/17):M.cruise):0;nav.spd=(p==='approach'||p==='landing'?(along>6500?105:along>3500?90:78):p==='cruise'?125:p==='takeoff'?70:0)*KT;
    nav.leg=p;hints(D,along)};
  const say=k=>{if(nav.hint!==k&&M.t-lt>.8||!nav.hint){nav.hint=k;lt=M.t}};
  const hints=(D,along)=>{const p=g.phase,c=F.cmd,kt=S.ias/KT,l=nav.lane,thr=c.thr;nav.warn=M.crashed?'':S.stall>.45?'stall':S.vy<-7&&S.agl<120?'sink':M.aloft&&S.agl<70&&M.landAhead?'land_ahead':S.onWater&&S.gs>4&&S.depth<1&&S.sd<=0?'shallow':Math.abs(S.bank)>.96?'bank':S.ias>87?'overspeed':S.onWater&&S.wingClear<.5&&S.gs>6?'wing':M.kind==='charter'&&nav.light<0&&p!=='done'&&(M.duskT+=.1)<9?'sunset':p==='landing'&&S.agl>15&&along<-l?.len*.5?'go_around':'';
    if(p==='board')return say(M.clr>0?'clear':'undock');
    if(p==='taxi'){if(!l)return say('free');if(nav.dist>2500&&S.depth>1.2&&S.sd<-60)return say('full_power');   // came down out at sea: up again from here
      const was=nav.hint==='full_power'||nav.hint==='line_up',room=l.len/2-(S.X-l.X)*Math.sin(l.hdg)+(S.Z-l.Z)*Math.cos(l.hdg),in_=l.inside&&room>l.len*(was?.45:.58),on=in_&&Math.abs(wrap(S.hdg-l.hdg))<(nav.hint==='full_power'?.26:.14);return say(on?'full_power':nav.dist<55||in_?'line_up':'taxi_lane')}
    if(p==='takeoff')return say(M.aloft?'climb':l&&kt<50&&Math.abs(wrap(S.hdg-l.hdg))>.6?'line_up':kt>66?'pull':'full_power');
    if(p==='cruise'){if(M.aloft&&thr<.5&&kt<86)return say('speed_up');if(c.flaps>.1&&S.agl>90)return say('flaps_up');if(!M.to&&!M.near)return say('free');if(!M.to)return say('on_course');if(S.Y<nav.alt-120&&D>12e3)return say('climb_to');if(S.Y>nav.alt+150)return say('descend');const r=nav.rel;nav.turn=nav.bearing;return say(Math.abs(r)<.17?'on_course':r<0?'turn_left':'turn_right')}
    if(p==='approach'||p==='landing'){if(!M.aloft)return say('cut_power');if(S.agl<9)return say(thr>.12?'cut_power':'hold_off');if(kt>(D<2600&&along>300?96:112)&&D<6000)return say('slow_down');if(kt<66+8*(1-c.flaps))return say('speed_up');if(c.flaps<.5&&D<5500)return say('flaps_down');const r=nav.rings.find(r=>r.on);if(r){const a=wrap(Math.atan2(r.X-S.X,-(r.Z-S.Z))-S.trk);nav.turn=(S.trk+a+TAU)%TAU;if(Math.abs(a)>.16&&hyp(r.X-S.X,r.Z-S.Z)>200)return say(a<0?'turn_left':'turn_right');if(S.Y>r.Y+45)return say('too_high');if(S.Y<r.Y-35&&S.vy<1.2)return say('too_low')}if(l&&l.along>0&&l.along<2600&&c.flaps<.9&&kt<90&&S.agl>40)return say('flaps_down');return say(l&&Math.abs(l.devN)>.6?'line_up_final':l&&l.glideDev>.8?'too_high':l&&l.glideDev<-.8?'too_low':l&&Math.abs(l.devN)<.4&&Math.abs(l.glideDev)<.7?'on_course':'line_up_final')}
    if(p==='docking')return say(nav.dist<90&&S.gs>3?'slow_dock':'taxi_dock');say('docked')};
  // ---------- the first flight: one thing after the other, each done by doing it
  const lessonStep=dt=>{if(!lesson.on)return;const k=lesson.key,c=F.cmd,kt=S.ias/KT,p=g.phase;let q=0;switch(k){case'power':q=c.thr/.9;break;case'step':q=kt/64;break;case'pull':q=M.aloft?1:sat((kt-62)/12)*.8;break;case'climb':q=S.agl/180;break;case'level':lesson.a=Math.abs(S.gam)<.03&&S.agl>120?(lesson.a||0)+dt:0;q=lesson.a/3;break;case'turn':lesson.h??=S.hdg;q=M.to&&Math.abs(nav.rel)<.2&&M.phT>2?1:Math.abs(wrap(S.hdg-lesson.h))/1.2;break;
        case'ring':q=p==='approach'&&nav.rings.some(r=>!r.on&&r.hit)||p==='landing'?1:0;break;case'descend':q=S.agl<200&&S.vy<-.6||p==='landing'?1:sat((350-S.agl)/200)*.9;break;case'flaps':q=c.flaps/.54;break;case'final':q=nav.lane?sat(1-(nav.lane.along-900)/3500):0;break;case'flare':q=!M.aloft&&S.onWater?1:sat(1-S.agl/60)*.9;break;case'taxi':q=nav.dist<60?1:sat(1-nav.dist/900)*.95;break;case'dock':q=p==='done'?1:0;break;case'end':q=0}
    lesson.progress=sat(q||0);if(q>=1||(p==='done'&&k!=='end')){lesson.done.push(k);lesson.i=Math.min(LESSON.length-1,lesson.i+1);lesson.key=LESSON[lesson.i];lesson.progress=0;lesson.h=undefined;ctx.emit('lesson',lesson.key,lesson.i,LESSON.length)}};
  // is there an island where the next eight seconds lead
  let la=0;M.look=dt=>{la-=dt;if(la>0)return;la=.3;M.landAhead=false;if(M.aloft&&S.agl<90)for(let t=1.5;t<8;t+=1){ctx.chart.at(S.X+S.vx*t,S.Z+S.vz*t,at);if(at.sd>4&&S.Y-3+S.vy*t<(at.veg>.2?17:5))M.landAhead=true}};
  return M}
