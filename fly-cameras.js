// Where one looks from. Writes ctx.view every picture, in world metres (doubles): everything is worked out as an offset from the aircraft, so nothing trembles far from the origin.
import * as THREE from './lib/three.module.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),V3=THREE.Vector3,Q4=THREE.Quaternion;
export const CAMS=['chase','cockpit','float','wing','window','fly-by','dock'];
export function cameras(ctx,F,I){
  const V=ctx.view,ac=ctx.ac,L=I.look,C={name:'chase',menu:null,t:0},s={yaw:0,pit:0,rol:0,dist:22,h:5,vy:0,side:0,ax:0,lift:0,fov:50},o=new V3(),t=new V3(),u=new V3(),f=new V3(),q=new Q4(),q2=new Q4(),e=new THREE.Euler(0,0,0,'YXZ'),m=new THREE.Matrix4(),UP=new V3(0,1,0),by={on:false,X:0,Y:0,Z:0},bob={x:0,y:0,vx:0,vy:0};let cut=true,sh=0,pn=1;
  const ease=(k,dt)=>1-Math.exp(-dt*k),sea=(X,Z)=>ctx.m.sea?.height?ctx.m.sea.height(X,Z):0,at={},floor=(X,Z)=>{ctx.chart.at(X,Z,at);return Math.max(sea(X,Z),at.sd>0?at.y+(at.veg>.3?0:0):0)};
  // upright screens see more height, less width: stand further back
  const asp=()=>ctx.cam.aspect||1.7,tall=()=>clamp((1.35-asp())/.8,0,1);
  // look from offset o (render axes) to offset t, both from the aircraft; roll in rad
  const put=(X,Y,Z,tx,ty,tz,roll,fov)=>{V.X=X;V.Y=Y;V.Z=Z;f.set(tx-X,ty-Y,tz-Z).normalize();u.copy(UP);if(Math.abs(f.y)>.995)u.set(0,0,-1);m.lookAt(o.set(0,0,0),f,u);V.q.setFromRotationMatrix(m);if(roll){q.setFromAxisAngle(t.set(0,0,1),-roll);V.q.multiply(q)}V.fov=clamp(fov/Math.pow(L.zoom,.8),12,96)};
  // fixed to the aircraft: p in body metres, looking yaw/pitch away from the nose
  const rigid=(p,yaw,pit,fov,dt,shake=1)=>{o.set(p.x??p[0],p.y??p[1],p.z??p[2]);o.x+=bob.x*shake;o.y+=bob.y*shake;o.applyQuaternion(ac.q);V.X=ac.X+o.x;V.Y=ac.Y+o.y;V.Z=ac.Z+o.z;e.set(clamp(pit+L.pitch,-1.45,1.45),yaw+L.yaw,0);q2.setFromEuler(e);V.q.copy(ac.q).multiply(q2);V.fov=clamp(fov/Math.pow(L.zoom,.8),12,96)};
  C.set=n=>{if(!CAMS.includes(n))return;if(n!==C.name)ctx.emit('cam',n);C.name=n;ctx.game.cam=n;by.on=false;cut=true;C.t=0;L.yaw=L.pitch=0};
  C.next=(d=1)=>C.set(CAMS[(CAMS.indexOf(C.name)+d+6)%6]);C.cut=()=>{cut=true;by.on=false};
  const wa=[-9.5,2.4,3.2],wingAt=P=>{const w=P.wingCam;if(w){wa[0]=(w.x??w[0])-.2;wa[1]=(w.y??w[1])+.42;wa[2]=(w.z??w[2])+.5}return wa};
  // ---------- how the head and the frame move with the knocks: springs, small, off with opt.shake=0
  const feel=dt=>{const k=F.opt.shake??1,a=clamp(ac.nz-1,-1.5,2.5),n=Math.max(1,Math.ceil(dt*120)),h=dt/n;for(let i=0;i<n;i++){bob.vy+=(-260*bob.y-24*bob.vy-a*2.2*k)*h;bob.y+=bob.vy*h;bob.vx+=(-220*bob.x-22*bob.vx-ac.w.z*1.1*k)*h;bob.x+=bob.vx*h}bob.y=clamp(bob.y,-.045,.045);bob.x=clamp(bob.x,-.03,.03);pn+=(ac.nz-pn)*ease(5,dt);sh=(ac.nz-pn)*k};
  const chase=dt=>{const gs=ac.gs||0,tl=tall(),air=ac.onWater?0:1,near=1-ss(12,60,ac.agl);if(cut){s.yaw=ac.hdg;s.pit=ac.pitch;s.rol=ac.bank;s.dist=24.5;s.h=5.2;s.lift=0;s.side=0;s.ax=0}
    // behind the way it goes more than behind the nose, a little late in turns, so that one sees it bank
    const slip=gs>12?clamp(wrap(ac.trk-ac.hdg),-.25,.25)*.5:0;s.yaw+=wrap(ac.hdg+slip-s.yaw)*ease(2.6+air*.5,dt);s.pit+=(clamp(ac.pitch,-.5,.5)*.45+clamp(ac.vs/Math.max(gs,20),-.4,.4)*.35-s.pit)*ease(2.2,dt);s.rol+=(ac.bank-s.rol)*ease(3,dt);s.ax+=(clamp(ac.ax||0,-6,6)-s.ax)*ease(1.6,dt);
    const spray=ac.onWater?ss(6,12,gs)*(1-ss(30,38,gs)):0;s.lift+=(spray-s.lift)*ease(1.2,dt);const D=(24+3*ss(20,70,gs)+s.ax*.55+tl*7+s.lift*3),H=(5.1+s.lift*2.3+tl*1.5+near*air*.6);s.dist+=(D-s.dist)*ease(2.2,dt);s.h+=(H-s.h)*ease(1.8,dt);
    const yw=s.yaw+L.yaw*-1,pt=clamp(-s.pit*.8+Math.atan2(s.h,s.dist)-L.pitch,-.35,1.45),cy=Math.cos(pt),d=Math.hypot(s.dist,s.h);let X=ac.X-Math.sin(yw)*cy*d,Z=ac.Z+Math.cos(yw)*cy*d,Y=ac.Y+Math.sin(pt)*d+bob.y*3;ctx.chart.at(X,Z,at);
    // palms and roofs behind the aircraft: the camera climbs over them in good time
    let up=0;if(ac.agl<25){if(at.sd>3&&at.veg>.25)up=16;const O=F.obst;if(O){const b=O.near(X,Z,5,2.4)||O.near((X+ac.X)/2,(Z+ac.Z)/2,3,3.2);if(b)up=Math.max(up,Math.min(b.h,24)+2.2)}up=Math.max(0,up-Y)}s.over=(s.over||0)+(up-(s.over||0))*(cut?1:ease(up>(s.over||0)?2.6:.9,dt));Y+=s.over;
    const fl=floor(X,Z)+1.15;if(Y<fl+1.2)Y=fl+1.2*Math.exp((Y-fl-1.2)/1.2);   // never under water, and no hard stop there
    const free=1-ss(.15,.7,Math.abs(L.yaw)+Math.abs(L.pitch)),a=(11+gs*.13)*free;put(X,Y,Z,ac.X+Math.sin(yw)*a,ac.Y+1.1+clamp(s.pit,-.3,.3)*a*.55+free*.8,ac.Z-Math.cos(yw)*a,s.rol*.16*free+sh*.004,s.fov+=((49+tl*13+9*ss(15,75,gs))-s.fov)*(cut?1:ease(1.5,dt)))};
  const flyby=dt=>{const gs=Math.max(ac.gs||0,3),h=ac.trk??ac.hdg,dx=ac.X-by.X,dz=ac.Z-by.Z,d=Math.hypot(dx,dz);if(!by.on||(d>by.r&&dx*Math.sin(by.h)-dz*Math.cos(by.h)>0)||d>by.r*3.2){by.on=true;const w=ac.onWater,a=w?clamp(gs*4,38,110):clamp(gs*3.6,90,260);by.h=h;by.r=w?a+30:a*1.15;by.n=(by.n||0)+1;const sd=(by.n%2?1:-1)*(w?17+gs*.35:14+gs*.45),cx=Math.sin(h),cz=-Math.cos(h);by.X=ac.X+cx*a-cz*sd;by.Z=ac.Z+cz*a+cx*sd;ctx.chart.at(by.X,by.Z,at);const g=at.sd>0?at.y+(at.veg>.25?19:2.2):1.9;by.Y=Math.max(g,w?1.9+gs*.03:ac.Y+ac.vs*a/gs+(by.n%3?-7:6));cut=true;ctx.post?.cut?.()}
    const y=Math.max(by.Y,sea(by.X,by.Z)+.9),r=Math.hypot(ac.X-by.X,ac.Y-y,ac.Z-by.Z);put(by.X,y,by.Z,ac.X,ac.Y+.6,ac.Z,0,clamp(2*Math.atan((17+tall()*14)/r)*57.3,9,58))};
  const dockCam=dt=>{const M=F.mission,b=[M.berthTo,M.berthNow].find(b=>b&&Math.hypot(b.X-ac.X,b.Z-ac.Z)<500);if(!b){chase(dt);return}const lx=-Math.cos(b.hdg),lz=-Math.sin(b.hdg),fx=Math.sin(b.hdg),fz=-Math.cos(b.hdg),a=5+Math.sin(C.t*.13)*1.2,X=b.X+lx*8.6+fx*a,Z=b.Z+lz*8.6+fz*a,Y=2.75+sea(X,Z)*.5;put(X,Y,Z,ac.X+fx*.5,ac.Y+.35,ac.Z+fz*.5,0,clamp(2*Math.atan((8.5+tall()*5)/Math.max(6,Math.hypot(ac.X-X,ac.Z-Z)))*57.3,14,68))};
  // ---------- behind the start screen
  C.orbit=o=>{C.menu=o?{style:'orbit',R:1250,H:330,rate:.011,a:.9,t:0,fov:42,...o}:null;cut=true};
  const menu=dt=>{const M=C.menu;M.t+=dt;const tl=tall();
    if(M.style==='low'){const h=(M.hdg??.9)+Math.sin(M.t*.021)*.35,v=13;M.px??=M.X;M.pz??=M.Z;M.px+=Math.sin(h)*v*dt;M.pz-=Math.cos(h)*v*dt;if(Math.hypot(M.px-M.X,M.pz-M.Z)>(M.span||2200)){M.px=M.X-Math.sin(h)*(M.span||2200)*.95;M.pz=M.Z+Math.cos(h)*(M.span||2200)*.95;ctx.post?.cut?.()}
      ctx.chart.at(M.px+Math.sin(h)*60,M.pz-Math.cos(h)*60,at);const want=(at.sd>-25?34:M.H<100?M.H:22)+5*Math.sin(M.t*.09);M.y=(M.y??want)+(want-(M.y??want))*ease(.35,dt);put(M.px,M.y,M.pz,M.px+Math.sin(h+.12*Math.sin(M.t*.05))*200,M.y-26+6*Math.sin(M.t*.06),M.pz-Math.cos(h+.12*Math.sin(M.t*.05))*200,Math.sin(M.t*.07)*.02,(M.fov||48)+tl*14);return}
    const a=M.a+M.t*M.rate,R=M.R*(1+.10*Math.sin(M.t*.037))*(1+tl*.35),H=M.H*(1+.22*Math.sin(M.t*.029+1));put(M.X+Math.sin(a)*R,H,M.Z-Math.cos(a)*R,M.X-Math.cos(a)*R*.10,R*.02,M.Z-Math.sin(a)*R*.10,0,M.fov+tl*16+3*Math.sin(M.t*.041))};
  C.update=dt=>{C.t+=dt;if(C.menu){menu(dt);if(cut)ctx.post?.cut?.();cut=false;return}feel(dt);const was=cut,P=ctx.m.plane||{};
    switch(C.name){
      case'cockpit':rigid(P.eye||[-.47,.92,-3.75],clamp(ac.bank,-.6,.6)*-.10,-.06+(ac.onWater?0:.0),60+tall()*14,dt);break;
      case'float':{rigid(P.floatCam||[-4.15,-1.95,3.7],-.06,.03,60+tall()*12,dt,.5);const y=sea(V.X,V.Z)+.42;if(V.Y<y+.3)V.Y=y+.3*Math.exp((V.Y-y-.3)/.3);break}
      case'wing':rigid(wingAt(P),-.70,-.17,58+tall()*14,dt,.5);break;
      case'window':rigid(P.seat||[-.52,.62,1.35],1.28,-.16,54+tall()*14,dt);break;
      case'fly-by':flyby(dt);break;case'dock':dockCam(dt);break;default:chase(dt)}
    if(was)ctx.post?.cut?.();cut=false;
    if(!Number.isFinite(V.X+V.Y+V.Z+V.q.w)){V.X=ac.X;V.Y=ac.Y+6;V.Z=ac.Z+20;V.q.identity();cut=true}};
  // for a trip that flies itself: which one fits now, and for how long
  let nextT=0,k=0;C.direct=dt=>{nextT-=dt;const p=ctx.game.phase;if(nextT>0&&C.lp===p)return;C.lp=p;nextT=9+((k*7)%6);k++;const set=p==='board'||p==='docking'||p==='done'?['dock','chase','fly-by']:p==='taxi'?['fly-by','float','chase','window']:p==='takeoff'||p==='landing'?['float','fly-by','chase']:['chase','window','fly-by','wing','chase','cockpit'];C.set(set[k%set.length])};
  return C}
