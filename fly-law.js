// Between the pilot (or the autopilot) and the control surfaces. easy: the stick asks for a bank and a climb angle, everything else is looked after. real: the stick is the surfaces.
import {AC,G,DEG,vStall,alphaFor} from './fly-physics.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,sat=x=>x<0?0:x>1?1:x,ss=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x)},wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),W=AC.m*G;
export const cmdNew=()=>({phi:0,gam:0,pull:0,steer:0,hdg:null,slip:0,thr:0,rev:0,flaps:0,wrud:'auto',flare:true,align:false,direct:false,x:0,y:0,rud:0,maxPull:1,mix:0,trimHelp:true});
export const ctlNew=()=>({ail:0,ele:0,rud:0,thr:0,rev:0,flaps:0,wrud:false,diff:0});

export function laws(S){
  const L={mx:0,my:0,mz:0,ge:0,ci:0,ti:0,yi:0,hRef:null,hdg:null,phi:0,gam:0,air:0,trim:0,slow:0,flare:0,up:9,prot:0,hw:0,hwT:9};
  L.reset=()=>{L.mx=S.Mx0;L.my=S.My0;L.mz=0;L.rd=0;L.ge=0;L.ci=0;L.ti=0;L.yi=0;L.hRef=null;L.hdg=null;L.phi=S.bank;L.gam=S.gam;L.air=S.onWater?0:1;L.trim=0;L.up=9;L.prot=0;L.hwT=9};   // hw: the heading held on the water, kept while it skips from crest to crest
  // the throttle that gives a speed: what push is missing, and which lever position makes it
  L.speed=(v,dt,lim=.12)=>{const ac=clamp(.045*(v-S.ias),-lim,lim),T=S.thrust+(Math.sin(S.gam)+ac-S.fv)*W,u=Math.max(0,S.ub),vi=(S.vi[0]+S.vi[1])*.5,P=Math.max(0,T)*Math.max(2.5,u+vi)/1.66/(462300*Math.min(1,Math.pow(S.rho/1.176,.75)*1.08)),g=Math.pow(sat((P-.034)/.966),1/1.45);return sat(Math.pow(g,1/.8))};
  // ---------- what the stick means in easy mode
  L.easy=(I,c,o,dt,hp)=>{const ex=v=>v*(.45+.55*Math.abs(v)),V=Math.max(S.gs,12),h=S.agl;
    c.direct=false;const phm=Math.min(45*DEG,(S.onWater?0:9*DEG)+Math.max(0,h)*2.4*DEG);let ph=ex(I.x)*44*DEG;if(hp&&hp.on&&Math.abs(I.x)<.04)ph=hp.phi;   // lined up for the lane and hands off: it stays on the way down (fly-mission.js works out the way)
      ph=clamp(ph,-phm,phm);L.phi+=clamp(ph-L.phi,-dt*1.1,dt*1.1);c.phi=L.phi;c.slip=I.rud;c.steer=clamp(I.x*(S.gs<9?1:.8)+I.rud,-1,1);c.hdg=S.onWater&&hp&&hp.hdg!==null&&Math.abs(I.x)<.04&&!I.rud?hp.hdg:null;c.pull=I.y;c.maxPull=1;
    const on=Math.abs(I.y)>.04;let g=I.y>0?ex(I.y)*12*DEG:ex(I.y)*14*DEG;L.up+=dt;if(S.onWater)L.up=0;
    // let go of the stick: the aeroplane keeps its height. just off the water with power on it climbs away by itself
    if(on||S.onWater)L.hRef=null;else if(hp&&hp.on){L.hRef=null;g=hp.gam}else{if(L.hRef===null&&Math.abs(S.gam)<.02)L.hRef=S.Y;if(L.hRef!==null)g=clamp((L.hRef-S.Y)/(V*4.5),-4*DEG,4*DEG);if(L.up<40&&h<70&&c.thr>.7){g=Math.max(g,3.2*DEG);L.hRef=null}}
    L.gam+=clamp(g-L.gam,-dt*.22,dt*.22);c.gam=L.gam;c.flare=o.flareHelp!==false&&I.y>-.75;c.align=true};
  // ---------- inner loops: from bank, climb angle and steering to surfaces
  L.run=(c,ctl,dt)=>{
    ctl.thr=clamp(c.thr,0,1);ctl.rev=S.onWater&&S.gs<32?clamp(c.rev,0,1)*sat((S.fs+2)/1.2):0;ctl.flaps=clamp(c.flaps,0,1);ctl.wrud=c.wrud==='auto'?S.onWater&&S.gs<8.5&&S.plane<.3:!!c.wrud;ctl.diff=0;
    const k=Math.min(1,dt/.09);L.mx+=(S.Mx0-L.mx)*k;L.my+=(S.My0-L.my)*k;L.rd=.25*S.rho*S.V*AC.S*AC.b*AC.b*.62*-S.wz;L.mz+=(S.Mz0-L.rd-L.mz)*(S.agl<25?k:Math.min(1,dt/.5));   // gusts may rock it a little, less so close to the water
    L.ge+=(S.fv-L.ge)*Math.min(1,dt/.6);L.air+=((S.onWater?0:1)-L.air)*Math.min(1,dt*(S.onWater?7:4));
    if(c.direct){real(c,ctl,dt);return}
    const V=Math.max(S.V,16),h=S.agl,q=S.wx,p=-S.wz,r=-S.wy,vs=vStall(S.flaps),Q=.5*S.rho*V*V;let ea=0,ew=0;
    // ----- in the air
    if(L.air>.02){let g=c.gam;const near=1-ss(5,40,h),vmin=vs*1.12*Math.sqrt(1/Math.max(.6,Math.cos(S.bank)));L.prot=0;
      // too slow: the nose goes where the speed can be kept. too fast: it comes up a little
      if(S.ias<vmin*1.12){const cap=Math.max(L.ge+(S.ias-vmin)*.045,-13*DEG);if(cap<g){g=cap;L.prot=1}}
      if(S.ias>80)g=Math.max(g,Math.min(L.ge-(S.ias-84)*.03,6*DEG));
      // the last metres: sink slower the closer the water
      L.flare=0;if(c.flare&&h<26&&S.vy<.5){const v=-(.5+Math.max(0,h)*.27),f=v/Math.max(S.gs,18);if(f>g){g=f;L.flare=1}}
      const nz=clamp(Math.cos(S.gam)/Math.max(.62,Math.cos(S.bank))+V/G*(near>.5?1.5:1.05)*(g-S.gam),c.nzMin??.5,Math.min(c.nzMax??2.2,1.16+Math.max(0,h)*.035+(L.flare?.12:0)));
      L.ci=clamp(L.ci+(nz-S.nz)*dt*.05*L.air,-.05,.05);const as=AC.as-.012*S.flaps,ar=Math.min(alphaFor(nz*W/(Q*AC.S)/(1+.05*S.ge),S.flaps)+L.ci,as-.045),qc=2.7*(ar-S.al)+G/V*(S.nz-Math.cos(S.gam)*Math.cos(S.bank));
      ea=(AC.Iy*5.5*(clamp(qc,-.35,.35)-q)-L.mx)/S.MxE;if(ea<0)ea/=.62}
    // ----- on the water: stick back while slow, let the nose down onto the step, then fly off
    if(L.air<.98){const v=S.gs,rot=vs*.98;let th=v<5?.05:8.5*DEG*ss(4,10,v);th+=(4.6*DEG-th)*ss(13,23,v);if(c.pull>0)th+=c.pull*(c.maxPull||1)*(2*DEG+3.6*DEG*ss(rot*.75,rot,S.ias));else th+=c.pull*2.5*DEG;
      th=Math.min(th,11*DEG);L.ti=clamp(L.ti+(th-S.pitch)*dt*2,-.5,.5);if(v<4)L.ti=0;ew=v<4?.3:5*(th-S.pitch)-1.7*q+L.ti}
    ctl.ele=clamp(ea*L.air+ew*(1-L.air),-1,1);
    // ----- roll
    const phc=S.onWater?0:c.phi,pc=clamp(2.1*(phc-S.bank),-.6,.6);ctl.ail=S.ias<12?clamp(-3*S.bank,-1,1)*.4:clamp((AC.Ix*4.6*(pc-p)+(L.mz+L.rd)*L.air)/S.MzA,-1,1);
    // ----- yaw: no slipping in the air, in the flare the nose turns the way we go, on the water it is the steering
    if(S.onWater){const v=Math.max(S.gs,1),rm=v<6?.32:.32+(.085-.32)*ss(6,22,v),st=Math.abs(c.steer)>.03;let rc=c.steer*rm;if(c.hdg!==null&&c.hdg!==undefined){rc=clamp(wrap(c.hdg-S.hdg)*(v<8?.75:.9),-rm,rm);L.hdg=null}else if(!st){L.hdg??=S.hdg;rc=clamp(wrap(L.hdg-S.hdg)*.8,-rm*.7,rm*.7)}else L.hdg=null;
      L.hw=c.hdg??L.hdg??S.hdg;L.hwT=0;const e=rc-r;L.yi=clamp(L.yi+e*dt*1.6,-.7,.7);const gn=v<8?5:7;ctl.rud=clamp(gn*e+L.yi+rc*1.2,-1,1);if(v<7)ctl.diff=clamp(e*3+L.yi*.5,-1,1)*(1-ss(4,7,v))}
    else{L.hwT+=dt;if(L.hwT>.8)L.hdg=null;L.yi*=1-dt*2;const al=c.align&&h<9&&S.vy<.3?1-ss(3,9,h):0,rc=G/V*Math.sin(S.bank)*Math.cos(S.pitch)+al*clamp(wrap((L.hwT<2.5&&h<1.6?L.hw:c.track??S.trk)-S.hdg)*1.1,-.25,.25)+c.slip*.10;
      ctl.rud=clamp((AC.Iz*(3.2*(rc-r)+2.2*S.be*(1-al)*(1-Math.min(1,Math.abs(c.slip))))+L.my)/S.MyR,-1,1)}};
  // ---------- real: stick and pedals move the surfaces, the trim holds what is asked for long enough
  const real=(c,ctl,dt)=>{const ex=v=>v*(.55+.45*v*v);if(c.trimHelp&&!S.onWater)L.trim=clamp(L.trim+c.y*dt*.075,-.7,.8);if(S.onWater)L.trim+=(.12-L.trim)*Math.min(1,dt*.4);ctl.ele=clamp(ex(c.y)*.95+L.trim,-1,1);ctl.ail=clamp(ex(c.x),-1,1);ctl.rud=clamp(c.rud+(S.onWater?c.x*c.mix:c.x*c.mix*.22),-1,1);if(S.onWater&&S.gs<7)ctl.diff=ctl.rud*(1-ss(4,7,S.gs))*.8};
  return L}
