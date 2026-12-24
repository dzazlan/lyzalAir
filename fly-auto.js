// The autopilot. Flies through the same easy control law as the player, only with other thumbs: what it does is always something the aeroplane can do.
import {AC,G,KT,DEG,vStall} from './fly-physics.js';
import {locate,ahead,headAt,approach,wayOut,wayIn,wayTo,GLIDE} from './fly-nav.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),hyp=Math.hypot,mix=(a,b,t)=>a+(b-a)*t;

// cruising height for a trip of d metres
export const cruiseAlt=(d,wx)=>{let h=d<14e3?300:d<30e3?610:d<60e3?920:d<120e3?1220:1650;if(wx&&(wx.cover>.55||wx.rain>.15))h=Math.min(h,Math.max(300,(wx.base||600)-90));return h};

export function pilot(F){const{S,L,ctx}=F,M=()=>F.mission,q={X:0,Z:0,i:0},A={on:false,mode:'',t:0,way:null,air:null,vs:0,acc:0,gsOld:0,tries:0};
  const go=m=>{if(A.mode!==m){A.mode=m;A.t=0}};A.go=go;
  // on the water: hold a ground speed with power and, if need be, reverse
  const lever=T=>{const vi=Math.max(1,(S.vi[0]+S.vi[1])*.5),P=T*(Math.max(0,S.ub)+vi)/1.66/462300;return Math.pow(Math.pow(clamp((P-.034)/.966,0,1),1/1.45),1/.8)};
  const pace=(c,v,dt)=>{const e=v-S.fs,idle=2200;let to,r=0;
    if(v>9){if(S.fs<v-3){c.thr=Math.min(1,c.thr+dt*.5);c.rev=0;return}to=lever(S.thrust+AC.m*(clamp(e*1.1,-1.1,3.2)-A.acc)*.8)}
    // slow: what the water takes at that speed, and a push for what is missing
    else{A.pi=clamp((A.pi||0)+e*dt*260,-1800,5000);const T=150*v*Math.abs(v)+A.pi+AC.m*.45*clamp(e,-4,2.5);if(T>idle)to=Math.min(lever(T),.62);else{to=0;r=T>0?.31*(1-T/idle):clamp(.33-T/9000,0,.7)}if(S.fs<.2&&r>.31)r=.31}
    if(r>0)c.thr=Math.max(0,c.thr-dt);else c.thr+=clamp(to-c.thr,-dt*.6,dt*.3);c.rev+=clamp((c.thr>.03?0:r)-c.rev,-dt*1.5,dt)};
  // along a water track
  const follow=(c,t,dt,vmax=99)=>{const i=locate(t,S.X,S.Z,120),v=Math.min(t.v[i],vmax),L1=clamp(S.gs*2.1,9,55);ahead(t,L1,q);const left=t.len-t.s[i];if(left<L1){const e=headAt(t,t.x.length-2);q.X=t.x[t.x.length-1]+Math.sin(e)*(L1-left);q.Z=t.z[t.z.length-1]-Math.cos(e)*(L1-left)}const h=Math.atan2(q.X-S.X,-(q.Z-S.Z));
    const turn=Math.abs(wrap(h-S.hdg));c.hdg=h;c.pull=S.gs<13?0:.02;pace(c,Math.min(v,turn>1?1.8:turn>.5?3:turn>.16||t.off>18?5:99),dt);return{i,left}};
  const bankTo=(crs,lim=25*DEG,k=1.5)=>clamp(k*wrap(crs-S.trk),-lim,lim);
  // speed held with the nose (climb) and with the levers
  const climbAt=(c,v)=>{c.gam=clamp(L.ge+(S.ias-v)*.035,.02,.17)};
  A.engage=()=>{A.on=true;A.t=0;A.way=null;A.air=null;const m=M();
    if(S.tie&&S.tie.k>=1)go('board');else if(S.onWater){const l=m.lane;if(l&&S.gs>18){const on=Math.abs(wrap(S.hdg-l.hdg))<.4;go(on&&!m.arrived?'roll':'rollout')}else go(m.arrived?'in':'out')}else go(S.agl<90&&!m.arrived&&S.vy>-1&&m.flown<4000?'climb':'cruise')};
  A.off=()=>{A.on=false;A.mode=''};
  const lane=()=>M().lane;
  A.step=(c,dt)=>{A.t+=dt;const m=M(),l=lane();A.acc+=(clamp((S.fs-A.gsOld)/dt,-6,6)-A.acc)*Math.min(1,dt*3);A.gsOld=S.fs;c.direct=false;c.flare=true;c.align=true;c.slip=0;c.steer=0;c.hdg=null;c.wrud='auto';c.pull=0;c.track=undefined;c.nzMax=1.7;c.nzMin=.6;c.phi=0;
    const kt=S.ias/KT;
    switch(A.mode){
      case'board':c.thr=0;c.rev=0;c.flaps=.54;if(A.t>(A.wait??2.5)&&m.undock())go('out');break;
      case'out':{if(!l){c.thr=0;break}if(!A.way)A.way=m.way||F.job('way',()=>m.berthNow?wayOut(ctx,F.obst,m.berthNow,l):wayTo(ctx,F.obst,S,l));if(!A.way){c.thr=0;c.hdg=S.hdg;break}m.way=A.way;c.flaps=.54;const f=follow(c,A.way,dt);
        const dv=(S.X-l.X)*-l.dz+(S.Z-l.Z)*l.dx,al=(S.X-l.X)*l.dx+(S.Z-l.Z)*l.dz;if(f.left<62&&Math.abs(wrap(S.hdg-l.hdg))<.22&&Math.abs(dv)<l.wid*.4){A.way=m.way=null;go('roll')}
        else if(f.left<6&&Math.abs(wrap(S.hdg-l.hdg))>=.22){c.hdg=l.hdg;pace(c,2.2,dt)}
        if(A.way&&A.way.off>70&&A.t>5){A.way=m.way=null;m.berthNow=null;A.t=0}break}
      case'roll':{const dv=(S.X-l.X)*-l.dz+(S.Z-l.Z)*l.dx;c.rev=0;c.thr=Math.min(1,c.thr+dt*.42);c.flaps=.54;c.hdg=l.hdg-clamp(dv*.012,-.09,.09);c.pull=S.ias>65*KT?.5:0;c.phi=0;c.gam=clamp(L.ge+(S.ias-78*KT)*.03,.03,.13);if(!S.onWater&&S.agl>4)go('climb');
        // it does not come off, or the lane ends: stop
        break}
      case'climb':{c.thr=S.agl<330?1:.92;c.flaps=S.agl<45||kt<76?.54:S.agl<110||kt<84?.27:0;climbAt(c,(c.flaps>.4?80:c.flaps>.1?86:92)*KT);const to=m.target();c.phi=S.agl>90?bankTo(Math.atan2(to.X-S.X,-(to.Z-S.Z)),mix(12,24,clamp((S.agl-90)/90,0,1))*DEG):l?bankTo(l.hdg,8*DEG):0;if(S.agl<12)c.phi*=.3;if(S.Y>m.cruise-40||(S.agl>150&&m.togo()<9000))go('cruise');break}
      case'cruise':{const to=m.target(),D=m.togo();c.flaps=S.agl>100?0:c.flaps;c.phi=bankTo(Math.atan2(to.X-S.X,-(to.Z-S.Z)));const hc=mix(230,m.cruise,clamp((D-9500)/(m.cruise*17),0,1)),e=hc-S.Y;c.gam=clamp(e*.0022,-4.2*DEG,L.ge>0?Math.max(.02,L.ge+(S.ias-95*KT)*.03):.03);c.gam=Math.min(c.gam,.09);c.thr=L.speed((D<14e3?112:125)*KT,dt);if((m.to||m.near)&&D<9000&&l&&m.arrivedLane){A.air=null;go('approach')}break}
      case'approach':{if(!A.air){A.air=m.air=approach(S,l);A.air.R=640}const t=A.air,i=locate(t,S.X,S.Z,500),left=t.aimS-t.s[i],fin=left<t.aimS-t.finalS+60;
        let h=left<t.aimS-t.finalS+900?Math.max(0,left)*GLIDE:230;h=Math.min(h,230);if(!fin)h=Math.max(Math.min(h,230),150);
        const V=Math.max(S.gs,25),L1=clamp(V*(fin?4.2:4.6),130,330);ahead(t,L1,q);const eta=wrap(Math.atan2(q.X-S.X,-(q.Z-S.Z))-S.trk),d=Math.max(60,hyp(q.X-S.X,q.Z-S.Z));c.phi=clamp(Math.atan(2*V*V/d*Math.sin(clamp(eta,-1.4,1.4))/G),-28*DEG,28*DEG);if(S.agl<22)c.phi=clamp(c.phi,-9*DEG,9*DEG);
        const on=left<(t.aimS-t.finalS)+700&&h<229,vt=left>7000?110:left>4600?98:left>3300?88:fin&&left<1900?77:82;c.flaps=left>6400?0:left>4300?.27:left>2350||l.head>8||F.env.turb>1?.54:kt<92?1:.54;c.thr=L.speed((vt+clamp(l.head*.35+(F.env.turb-.4)*4,0,9))*KT,dt);
        c.gam=clamp((on?-Math.atan(GLIDE*V/Math.max(20,V)):0)+(h-S.Y+AC.cg)*(fin?.0055:.0028),-6.5*DEG,.06);if(!fin)c.gam=Math.max(c.gam,-5*DEG);if(S.agl<6)c.track=l.hdg;
        if(fin&&S.agl<7.5){A.cut=true;c.gam=-3.2*DEG}else if(!fin||S.agl>30)A.cut=false;if(A.cut){c.thr=Math.max(0,(A.lev??.3)*(S.agl-1)/7);c.phi=bankTo(l.hdg-clamp(((S.X-l.X)*-l.dz+(S.Z-l.Z)*l.dx)*.006,-.05,.05),8*DEG)}else A.lev=c.thr;
        // not good enough: once more round
        const dv=(S.X-l.X)*-l.dz+(S.Z-l.Z)*l.dx;if(fin&&S.agl<60&&S.agl>12&&left<800&&(Math.abs(dv)>l.wid*.6||S.Y>left*GLIDE+32)&&A.tries<3){A.tries++;A.air=null;go('around')}
        if(S.onWater)go('rollout');break}
      case'around':c.thr=1;c.flaps=S.agl<60?.54:.27;climbAt(c,82*KT);c.phi=bankTo(l.hdg,10*DEG);if(S.agl>190){A.air=null;go('approach')}break;
      case'rollout':{c.thr=0;c.rev=0;if(!S.onWater&&S.agl>.6){c.gam=-2*DEG;c.track=l?.hdg;if(S.agl>12&&l)go('approach');break}c.hdg=l?l.hdg-(S.gs>11?clamp(((S.X-l.X)*-l.dz+(S.Z-l.Z)*l.dx)*.014,-.17,.17):0):S.hdg;c.pull=S.gs>16?.12:0;c.flaps=S.gs<14?0:c.flaps;if(S.gs<9.5){A.way=null;go(m.berthTo?'in':'stop')}break}
      case'in':{const b=m.berthTo;if(!b){go('stop');break}if(!A.way){A.way=F.job('way',()=>wayIn(ctx,F.obst,{X:S.X,Z:S.Z},S.hdg,b,{lead:Math.min(45,S.gs*5)}));if(!A.way){c.hdg??=S.hdg;pace(c,3,dt);break}A.way.i=0}m.way=A.way;c.flaps=0;const f=follow(c,A.way,dt);if(A.way.off>60&&A.t>6){A.way=null;A.t=0}if(f.left<4&&A.t>20&&!S.tie){A.way=null;A.t=0}break}
      case'stop':c.flaps=0;pace(c,0,dt);break}
    if(S.land&&S.onWater&&S.gs<1){A.stuck=(A.stuck||0)+dt}else A.stuck=0};
  return A}
