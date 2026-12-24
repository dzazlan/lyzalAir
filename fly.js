// Puts the flying together: physics and trip (fly-sim.js), input, cameras; writes ctx.ac, ctx.view, ctx.game. How to use it: API-fly.md.
import * as THREE from './lib/three.module.js';
import {flight,DT} from './fly-sim.js';import {obstacles} from './fly-obst.js';import {input} from './fly-input.js';import {cameras,CAMS} from './fly-cameras.js';import {berth} from './fly-nav.js';
import {KT,DEG,AC} from './fly-physics.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t;

export async function make(ctx){
  const F=flight(ctx,null),{S,cmd}=F,M=F.mission,A=F.auto,g=ctx.game,ac=ctx.ac,fade={a:0,white:true,to:0,rate:1};
  const obstP=ctx.wait(obstacles(ctx).then(o=>{F.obst=o;ctx.home=o.home;o.park(ctx.m.velana?.occupied)}).catch(e=>console.warn('obstacles',e)));
  F.slow=true;let warp=1,busy=0,take=0,crashT=0,menuTrip=false,flapT=0;
  const act=a=>{if(a==='flapDown')I.flapStep(1);else if(a==='flapUp')I.flapStep(-1);else if(a==='cam')C.next(1);else if(a==='camPrev')C.next(-1);else if(/^cam\d$/.test(a))C.set(CAMS[+a[3]-1]);else if(a==='centre')I.centre();else if(a==='skip')api.skip();else if(a==='auto')api.auto=!A.on;else if(a==='warp')api.warp=warp>=4?1:warp*2;else if(a==='waterRudder')I.wrud=I.wrud==='auto'?!S.wrudDown:!I.wrud;else if(a==='undock')api.undock()};
  const I=ctx.input=F.input=input(ctx,act),C=cameras(ctx,F,I);
  // ---------- white (or black) dips: something is put elsewhere while nothing can be seen. done through the exposure, so nobody has to draw it
  const setFade=()=>{if(ctx.P)ctx.P.exposure=fade.a<.002?1:Math.pow(2,(fade.white?9:-12)*fade.a*fade.a)};
  const ramp=(to,sec)=>new Promise(f=>{fade.to=to;fade.rate=Math.abs(to-fade.a)/Math.max(sec,.01)||9;fade.f=f;if(ctx.opt?.dev||!ctx.running||Math.abs(to-fade.a)<.001){fade.a=to;setFade();fade.f=null;f()}});
  const near=async(sec=6)=>{await Promise.race([Promise.resolve(ctx.chart.fill?.(S.X,S.Z)),new Promise(f=>setTimeout(f,sec*1000))])};
  const dip=async(fn,{white=true,out=.45,back=.8}={})=>{if(busy)return false;busy=1;ctx.emit('fade',true);fade.white=white;try{await ramp(1,out);M.hold=true;await fn();copy();C.cut();C.update(1/60);await near()}catch(e){console.error('fly',e)}M.hold=false;busy=0;ctx.emit('fade',false);await ramp(0,back);return true};
  // ---------- what the others read
  const Qa=new THREE.Quaternion(),Qb=new THREE.Quaternion(),fl=new THREE.Vector3();
  const copy=()=>{const a=F.prev,b=F.now,t=F.a??1;ac.X=mix(a[0],b[0],t);ac.Y=mix(a[1],b[1],t);ac.Z=mix(a[2],b[2],t);Qa.set(a[3],a[4],a[5],a[6]);Qb.set(b[3],b[4],b[5],b[6]);ac.q.slerpQuaternions(Qa,Qb,t);
    ac.v.set(S.vx,S.vy,S.vz);ac.w.set(S.wx,S.wy,S.wz);ac.ias=Math.max(0,S.ias);ac.alt=ac.Y-AC.cg;ac.agl=S.agl;ac.vs=S.vy;ac.hdg=S.hdg;ac.pitch=S.pitch;ac.bank=S.bank;ac.thr=clamp(F.ctl.thr,0,1);ac.rpm=(S.ng[0]+S.ng[1])/2;ac.np[0]=S.np[0];ac.np[1]=S.np[1];ac.prop[0]=S.prop[0];ac.prop[1]=S.prop[1];ac.engine[0]=S.pw[0];ac.engine[1]=S.pw[1];ac.reverse=S.beta;
    if(Math.abs(ac.flaps-S.flaps)>1e-4)ac.flaps=S.flaps;ac.ail=S.ail;ac.ele=S.ele;ac.rud=S.rud;ac.wrud=S.wrud;ac.wrudDown=S.wrudDown;ac.onWater=S.onWater;ac.plane=S.plane;ac.stall=S.stall;ac.moored=!!S.tie&&S.tie.k>=1;ac.nz=S.nz;ac.gs=S.gs;ac.fs=S.fs;ac.aoa=S.al;ac.beta=S.be;ac.trk=S.trk;ac.ax=S.ax+Math.sin(S.pitch)*-9.81;ac.comfort=M.comfort;ac.aloft=M.aloft;ac.grounded=!!S.land;
    ac.lights.land=ac.alt<260&&(ctx.wx.night>.15||!S.onWater||S.gs>9);
    for(let i=0;i<2;i++){fl.set(i?AC.fx:-AC.fx,-2.9,.3).applyQuaternion(ac.q);const o=ac.floats[i];o.X=ac.X+fl.x;o.Z=ac.Z+fl.z;const was=o.wet;o.wet=S.wet[i];o.spd=S.wet[i]>0?S.spd[i]:0;if(was<.015&&o.wet>.03&&S.gs>9&&ctx.time-(o.t||-1)>.25&&!C.menu){o.t=ctx.time;ctx.emit('splash',o.X,o.Z,clamp(.12+Math.max(0,-S.vy)*.2,.1,.5))}}};   // skipping from crest to crest
  ctx.on('touchdown',e=>{ac.slam=clamp(-e.vs/3,.05,2);for(const o of ac.floats)ctx.emit('splash',o.X,o.Z,clamp(.25-e.vs*.28,.2,1.6))});ctx.on('crash',w=>{ac.slam=1.4;crashT=0;if(S.Y<8)ctx.emit('splash',S.X,S.Z,1.6)});ctx.on('phase',()=>{I.manualFlaps=false});
  // tied up: the picture goes over to the people on the platform, and back when the ropes are off
  let shore=0;ctx.on('docked',()=>{if(C.name==='chase'&&!menuTrip)shore=1.4});ctx.on('undocked',()=>{shore=0;if(C.name==='dock'&&C.auto){C.set('chase')}C.auto=false});
  // ---------- flaps that move by themselves in easy mode until the pilot touches the lever
  const flapHelp=dt=>{if(F.level!=='easy'||!F.opt.flapHelp||A.on||I.manualFlaps)return;flapT-=dt;if(flapT>0)return;flapT=.4;const kt=S.ias/KT,p=g.phase,n=M.nav.lane,al=n?.along??1e9;let f=I.flaps;
    if(p==='board'||p==='taxi'||(p==='takeoff'&&S.agl<40))f=.54;else if(S.vy>-1.2&&S.agl>40&&p!=='approach'&&p!=='landing')f=kt>84&&S.agl>95?0:kt>76&&S.agl>45?.27:f;else if(p==='approach'||p==='landing'){if(M.lesson.on&&M.lesson.key==='flaps'&&M.phT<25)return;if(al<5200&&kt<108)f=Math.max(f,.27);if(al<3400&&kt<98)f=Math.max(f,.54);if(al<2100&&kt<90)f=1}else if((p==='docking'||p==='done')&&S.gs<11)f=0;
    if(f!==I.flaps)I.setFlaps(f,false)};
  // ---------- the trip
  const S4=o=>typeof o==='string'?ctx.site(o):o;
  const api={sim:F,berth:s=>berth(ctx,S4(s)),fade,nav:M.nav,score:M.score,lesson:M.lesson,opt:F.opt,cams:CAMS,
    get auto(){return A.on},set auto(v){v=!!v;if(v===A.on)return;if(v)A.engage();else{A.off();I.sync(cmd);F.L.phi=S.bank;F.L.gam=S.gam;if(cmd.rev)cmd.rev=0}g.auto=v;ctx.emit('auto',v)},
    get level(){return F.level},set level(v){F.level=v==='real'?'real':'easy';cmd.direct=false;F.L.trim=S.ele},
    get canWarp(){return M.aloft&&S.agl>280&&g.phase==='cruise'&&(!M.to||M.togo()>9500)&&!M.crashed},
    get warp(){return warp},set warp(n){n=n>=4?4:n>=2?2:1;if(n>1&&!api.canWarp)n=1;if(n!==warp){warp=n;F.warp=n;ctx.emit('warp',n)}},
    get cam(){return C.name},set cam(n){C.set(n)},nextCam:d=>C.next(d),cameras:C,
    get canSkip(){return busy?'':M.canSkip()},
    // puts everything in place and loads the chart there. at: dock, lane, air, final
    async start(o={}){while(busy)await new Promise(f=>setTimeout(f,60));const from=S4(o.from)||(o.kind!=='free'||!S4(o.to)?ctx.site('VRMM'):null)||ctx.sites[0],to=S4(o.to)||null;menuTrip=false;
      return dip(async()=>{A.off();S.run=[1,1];api.warp=1;S.tie=null;if(ctx.m.sky?.set){if(o.weather!==undefined||o.hour!==undefined)ctx.m.sky.set(o.weather??ctx.wx.preset,{...(o.hour!==undefined?{hour:o.hour}:{}),now:true})}else{if(o.hour!==undefined)ctx.wx.hour=o.hour;if(o.weather!==undefined)ctx.wx.preset=o.weather}
        await Promise.race([Promise.all([obstP,from&&ctx.chart.need(from.X,from.Z,3200),to&&ctx.chart.need(to.X,to.Z,3200)]),new Promise(f=>setTimeout(f,9000))]);C.orbit(null);   // the view leaves the start screen only now: before that it would send the chart to wherever the aircraft last stood
        A.on=!!o.auto;g.auto=A.on;g.kind=o.kind||(to?'charter':'free');A.wait=o.auto?3:0;I.manualFlaps=false;I.wrud='auto';M.setup({...o,from,to});I.sync(cmd);C.set(o.cam||(CAMS.includes(g.cam)&&g.cam!=='dock'&&g.cam!=='fly-by'?g.cam:'chase'))},{out:o.fast?.01:.45})},
    skip(){const w=api.canSkip;if(!w)return false;api.warp=1;dip(()=>{M.doSkip(w);I.sync(cmd);ctx.emit('skip',w)});return true},
    retry(){if(!busy)dip(()=>{M.recover();I.sync(cmd)});return true},
    undock(){if(g.phase==='board'){M.go=true;if(A.on)M.undock()}},
    // the picture behind the start screen
    async menu(o={}){while(busy)await new Promise(f=>setTimeout(f,60));const s=S4(o.site),c=s?{X:s.lanes?.[0]&&o.on==='lane'?s.lanes[0].X:s.X,Z:s.X===undefined?0:s.Z}:{X:o.X??420,Z:o.Z??-360};
      if(o.style==='trip'){await api.start({from:o.from||'VRMM',to:o.to,auto:true,at:o.at||'dock',kind:'charter',hour:o.hour,weather:o.weather,fast:o.fast});menuTrip=true;phaseMenu();return}
      const go=async()=>{A.off();g.auto=true;menuTrip=false;M.lesson.on=false;{const v=ctx.site('VRMM')||ctx.sites[0],b=v&&M.berth(v);if(b){S.reset({X:b.X,Z:b.Z,hdg:b.hdg});S.run=[0,0];S.np=[0,0];S.pw=[0,0];S.ng=[0,0];S.tie={...b,k:1};F.snap();copy()}}C.orbit({...o,...c,style:o.style||'orbit'});phaseMenu();const m=C.menu;if(s&&s.kind!=='hub'&&o.on!=='lane')await ctx.wait(Promise.race([Promise.resolve(ctx.chart.need?.(s.X,s.Z,900)),new Promise(f=>setTimeout(f,6000))]).then(()=>{if(C.menu===m)[m.X,m.Z]=heart(s.X,s.Z)}));C.update(1/60)};if(o.fast||g.phase==='menu'&&!C.menu)await go();else await dip(async()=>{await go();await Promise.race([Promise.resolve(ctx.chart.fill?.(ctx.view.X,ctx.view.Z)),new Promise(f=>setTimeout(f,6000))])},{white:false})},   // dark, for the words of the start screen are white
    // runs the flight for some seconds without drawing (pictures and tests)
    run(sec,cb){for(let t=0;t<sec;t+=1/30){tickFly(1/30);copy();C.update(1/30);cb?.(t)}copy();return{phase:g.phase,mode:A.mode,X:ac.X,Y:ac.Y,Z:ac.Z,kt:ac.ias/KT}},
    // the shape of the ground under a flight, for tests
    get state(){return{phase:g.phase,mode:A.mode,crashed:M.crashed,why:M.why,busy,agl:S.agl,kt:S.ias/KT}}};
  // the middle of the green near a place: that is what one wants to look at (the listed point may lie on a sandbank)
  const at={},heart=(X,Z)=>{let x=X,z=Z;for(let n=0;n<4;n++){let w=0,a=0,b=0;const r=n?460:820;for(let j=-r;j<=r;j+=46)for(let i=-r;i<=r;i+=46){if(i*i+j*j>r*r)continue;ctx.chart.at(x+i,z+j,at);if(at.sd>0&&at.veg>.3){const k=1/(1+Math.hypot(x+i-X,z+j-Z)/400);w+=k;a+=(x+i)*k;b+=(z+j)*k}}if(!w)break;x=a/w;z=b/w}return[x,z]};
  const phaseMenu=()=>{if(!menuTrip){const b=g.phase;g.phase='menu';if(b!=='menu')ctx.emit('phase','menu',b)}};
  const tickFly=dt=>{const o=I.update(dt);if(C.menu)return;
    if(A.on){if(o.on&&!menuTrip&&I.enabled){take+=dt;if(take>.15)api.auto=false}else take=0;I.sync(cmd)}
    if(!A.on){F.stick=o;cmd.thr=Math.max(0,I.thr);cmd.rev=Math.max(0,-I.thr);cmd.flaps=I.flaps;cmd.wrud=I.wrud;if(I.trim)F.L.trim=clamp(F.L.trim+I.trim*dt*.25,-.9,.9);flapHelp(dt)}
    if(warp>1&&!api.canWarp)api.warp=1;
    // after a crash the clock runs slower, then the picture goes white and the trip goes on from a good place
    let k=1;if(M.crashed){M.crashed+=dt;k=mix(1,.25,ss(0,.8,M.crashed));if(M.crashed>2.5&&!busy)dip(()=>{M.recover();I.sync(cmd)},{out:.6})}
    if(!M.hold){F.work(3);F.run(dt*k);ctx.wx.hour=(ctx.wx.hour+dt*k*(warp-(ctx.m.sky?1:0))/3600)%24}
    ac.slam*=Math.exp(-dt*3);if(F.bump){ac.slam=Math.max(ac.slam,F.bump);F.bump=0}};
  const update=dt=>{if(shore>0&&(shore-=dt)<=0&&g.phase==='done'&&C.name==='chase'){C.set('dock');C.auto=true}if(fade.a!==fade.to){const d=fade.to-fade.a,s=fade.rate*dt;fade.a=Math.abs(d)<=s?fade.to:fade.a+Math.sign(d)*s;if(fade.a===fade.to){const f=fade.f;fade.f=null;f?.()}}setFade();
    tickFly(dt);copy();if(menuTrip)C.direct(dt);C.update(dt);const f=ctx.focus;if(ctx.m.plane);else if(C.menu){f.X=ctx.view.X;f.Y=0;f.Z=ctx.view.Z}else{f.X=ac.X;f.Y=Math.max(0,ac.Y-1);f.Z=ac.Z}};
  ctx.fly=Object.assign(api,{update});
  // first picture: round Velana, or whatever the address asks for (?fly=FROM,TO,dock|lane|air|final,auto)
  const u=new URLSearchParams(globalThis.location?.search||''),w=u.get('fly')?.split(',');copy();
  if(ctx.sites.length){if(w)ctx.wait(api.start({from:w[0]||'VRMM',to:w[1]||undefined,at:w[2]||'dock',auto:w[3]==='auto',fast:true}));else await api.menu({fast:true})}
  return api}
