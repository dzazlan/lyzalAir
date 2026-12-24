// Aircraft, laws, autopilot and trip in one clock of 1/120 s. No browser in here: tools/fly/*.mjs run the same thing as the game.
import {body,AC,KT,DEG} from './fly-physics.js';import {laws,cmdNew,ctlNew} from './fly-law.js';import {pilot} from './fly-auto.js';import {mission} from './fly-mission.js';import {now} from './fly-nav.js';
export const DT=1/120;const clamp=(x,a,b)=>x<a?a:x>b?b:x;
export function flight(ctx,obst){
  const S=body(),L=laws(S),F={S,L,ctx,obst,cmd:cmdNew(),ctl:ctlNew(),level:'easy',opt:{flapHelp:true,flareHelp:true,trimHelp:true,dockHelp:true,laneHelp:true,shake:1},warp:1,acc:0,bump:0,input:null,prev:new Float64Array(7),now:new Float64Array(7)};
  const at={},wx=ctx.wx,wv={x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;return this}};
  F.env={turb:0,
    wind(X,Y,Z,o){const w=ctx.m.sky?.wind;if(w){wv.x=wv.y=wv.z=0;const r=ctx.m.sky.wind(X,Y,Z,wv)||wv;o[0]=r.x??r[0]??0;o[1]=r.y??r[1]??0;o[2]=r.z??r[2]??0;return}const v=wx.windSpd*(.78+.22*Math.min(1,Y/40))*(1+.25*Math.min(1,Y/1200));o[0]=-Math.sin(wx.windFrom)*v;o[1]=0;o[2]=Math.cos(wx.windFrom)*v},
    sea:(X,Z)=>ctx.m.sea?.height?ctx.m.sea.height(X,Z):0,
    ground(X,Z,o){ctx.chart.at(X,Z,at);o.sd=at.sd;o.depth=at.depth;o.veg=at.veg;o.y=at.sd>0?at.y:Math.min(at.y,-.02)}};
  F.air=()=>{const h=S.Y;F.env.turb=clamp((.10+wx.windSpd*.045*(1+1.6*wx.gust))*(h<700?1:h<2000?.55:.35)+wx.rain*1.1+(/storm|squall/.test(wx.preset)?.7:0),0,2.1)*(ctx.m.sky?.wind?.7:1)};
  // long searches: at once when nobody is looking (tests), else a few milliseconds a picture. gives the result once, null until then
  let jobs={};F.slow=false;F.job=(k,make)=>{let j=jobs[k];if(!j){if(!F.slow)return now(make());j=jobs[k]={g:make()}}if(j.done){delete jobs[k];return j.v}return null};F.work=ms=>{const t=performance.now();for(const k in jobs){const j=jobs[k];while(!j.done&&performance.now()-t<ms){const r=j.g.next();if(r.done){j.done=true;j.v=r.value}}}};F.drop=()=>{jobs={}};
  const keep=a=>{a[0]=S.X;a[1]=S.Y;a[2]=S.Z;a[3]=S.qx;a[4]=S.qy;a[5]=S.qz;a[6]=S.qw};F.snap=()=>{keep(F.now);keep(F.prev);F.acc=0;F.cut=true};
  F.auto=pilot(F);F.mission=mission(F);const M=F.mission,I0={x:0,y:0,rud:0};
  F.stick=I0;
  F.step=()=>{const c=F.cmd;if(F.auto.on&&!M.crashed&&!M.hold)F.auto.step(c,DT);else if(F.level==='real'){c.direct=true;c.x=F.stick.x;c.y=F.stick.y;c.rud=F.stick.rud;c.mix=F.stick.mix??0;c.trimHelp=F.opt.trimHelp!==false}else L.easy(F.stick,c,F.opt,DT,M.help);
    L.run(c,F.ctl,DT);if(S.tie){const u=F.ctl;if(c.thr<.6)u.thr=0;u.rev=u.diff=u.rud=0;u.wrud=false}   // the crew has a line on the platform
    if(M.crashed){F.ctl.thr=0;F.ctl.rev=0}S.step(DT,F.ctl,F.env);M.step(DT)};
  // dt seconds of the picture. the state in between two steps is what gets drawn
  F.run=dt=>{F.air();F.acc+=dt*F.warp;let n=0;while(F.acc>=DT&&n++<60){F.acc-=DT;keep(F.prev);F.step();if(F.cut){F.cut=false}keep(F.now)}if(F.acc>DT)F.acc=0;const e=dt*F.warp;M.look(e);M.update(e);F.a=clamp(F.acc/DT,0,1)};
  F.snap();return F}

// A whole trip without a picture, flown by the autopilot. chart: {at(X,Z,out)}. Gives back what happened and when.
export async function simulateTrip(from,to,{wx={},chart,sites,obst=null,max=9000,skip=true,log=null,level='easy',sea=null}={}){
  const ev=[],hear={},ctx={sites,chart,m:sea?{sea:{height:sea}}:{},wx:{preset:'fair',hour:9.5,day:356,windFrom:60*DEG,windSpd:5,gust:.2,hs:.35,cover:.3,base:650,top:2200,rain:0,vis:35,...wx},game:{phase:'menu',auto:true},site:c=>sites.find(s=>s.code===c||s.id===c||s.codes?.includes(c)),emit(n,...a){ev.push([+F.mission.t.toFixed(1),n,n==='touchdown'?{...a[0]}:typeof a[0]==='object'?a[0]?.id:a[0]]);log?.(F,n,...a)}};
  ctx.home=obst?.home;const F=flight(ctx,obst),M=F.mission,S=F.S;F.level=level;await chart.need?.(ctx.site(from).X,ctx.site(from).Z,3000);await chart.need?.(ctx.site(to).X,ctx.site(to).Z,3000);
  F.auto.on=true;M.setup({from,to});F.auto.wait=.5;F.auto.engage();const R={ok:false,t:0,events:ev,F,maxG:0,maxBank:0,minDepth:99,phases:{}};let crashT=0;
  while(M.t<max){F.run(1/30);R.maxG=Math.max(R.maxG,Math.abs(S.nz));R.maxBank=Math.max(R.maxBank,Math.abs(S.bank)/DEG);if(S.onWater)R.minDepth=Math.min(R.minDepth,S.depth);R.phases[ctx.game.phase]=(R.phases[ctx.game.phase]||0)+1/30;if(S.broke){R.crash='NaN '+S.broke;break}if(M.crashed){M.crashed+=1/30;R.crash=M.why;break}if(skip&&ctx.game.phase==='cruise'&&S.Y>Math.min(M.cruise-60,skip>1?320:1e9)&&M.togo()>22000){M.arrLane();M.place.air(skip>1?10500:14000,skip>1?420:M.cruise);F.auto.engage()}if(ctx.game.phase==='done'){R.ok=true;break}log?.(F,'')}
  R.t=M.t;R.score={...M.score,parts:{...M.score.parts}};R.lane=M.lane;R.phase=ctx.game.phase;R.mode=F.auto.mode;return R}
