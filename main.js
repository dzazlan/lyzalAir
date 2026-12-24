// Puts the game together: engine, then every module, then the loop.
import * as THREE from './lib/three.module.js';
import {core} from './core.js';import {code} from './code.js';import {before,watch} from './lz-stable.js';
const Q=new URLSearchParams(location.search),dev=Q.has('dev'),num=k=>Q.has(k)?+Q.get(k):undefined,RAD=Math.PI/180;
const cv=document.getElementById('c'),fail=e=>{console.error(e);const m=document.getElementById('msg');if(m){m.textContent=String(e?.message||e);m.className='bad';m.hidden=false}};
// sky before sea (its uniforms), fly before the camera is used, ui last
const MODS=['sky','sea','isles','velana','plane','fly','sound','ui'];
async function boot(){
  before();
  const ctx=window.CTX=await core(cv,{dev,w:num('w'),h:num('h'),tier:num('tier')});
  // ---------- what everybody shares (PLAN.md 4.3). modules change it, nobody replaces the objects
  ctx.wx={preset:Q.get('wx')||'fair',hour:num('hour')??9.5,day:num('day')??356,windFrom:60*RAD,windSpd:5,gust:.2,hs:.35,cover:.3,base:650,top:2200,rain:0,vis:35,sun:new THREE.Vector3(.4,.75,.5).normalize(),night:0,flash:0};
  ctx.ac={X:0,Y:300,Z:3000,q:new THREE.Quaternion(),v:new THREE.Vector3(0,0,-60),w:new THREE.Vector3(),ias:60,alt:300,agl:300,vs:0,hdg:0,pitch:0,bank:0,thr:.6,rpm:.9,np:[.9,.9],prop:[0,0],reverse:0,flaps:0,ail:0,ele:0,rud:0,wrud:0,wrudDown:false,onWater:false,plane:0,floats:[{X:0,Z:0,wet:0,spd:0},{X:0,Z:0,wet:0,spd:0}],slam:0,stall:0,moored:false,engine:[1,1],lights:{nav:true,strobe:true,land:false}};
  ctx.game={phase:'menu',from:null,to:null,auto:true,paused:false,cam:'chase',units:'metric'};
  ctx.sites=await ctx.json('data/sites.json').catch(()=>[]);ctx.site=c=>ctx.sites.find(s=>s.code===c||s.id===c||s.codes?.includes(c));
  const only=Q.get('mods')?.split(',');ctx.code=code(ctx);
  for(const n of MODS){if(only&&!only.includes(n))continue;if(dev&&n==='ui'&&!only)continue;const t=performance.now();
    try{const m=await import(`./${n}.js`);ctx.m[n]=await m.make(ctx)||{};if(dev)console.log('made',n,Math.round(performance.now()-t))}catch(e){if(/Failed to fetch dynamically|error loading dynamically|Importing a module script failed/i.test(e.message)&&dev)console.log('no',n,e.message);else{console.error('module '+n,e);if(!dev)throw e}}}
  if(ctx.skyU)for(const k in ctx.skyU)ctx.U[k]??=ctx.skyU[k];
  // ---------- one step of everything
  const tick=ctx.tick=dt=>{ctx.time+=dt;ctx.U.uTime.value=ctx.time%3600;for(const n of MODS)if(ctx.m[n]?.update&&(n==='fly'||n==='sky'))ctx.m[n].update(dt);ctx.place();ctx.chart.update();for(const n of MODS)if(ctx.m[n]?.update&&n!=='fly'&&n!=='sky')ctx.m[n].update(dt)};
  if(dev)return devTools(ctx,tick);
  await Promise.race([Promise.allSettled(ctx.load.list),new Promise(f=>setTimeout(f,6e4))]);await ctx.chart.fill(ctx.view.X,ctx.view.Z);ctx.place();ctx.running=true;   // running: from here on update() is called, and fades can end
  // ---------- the loop. an even beat matters more than a high one: on fast screens every second (or fourth) refresh is drawn, some 60 a second, and the clock runs in whole refreshes
  let last=0,beat=1/60,carry=0,raw=[],frames=0,late=0,span=0,bad=0,good=0,rest=2,at=0,L=[],shut={},even=0,half=1;
  // sizes and qualities to fall back to, from the best down. with a quality chosen by hand only the size gives way
  const KEEP='kandu.step',ladder=()=>{const q=ctx.q,t=q.fixed??(q.coarse?1:2);L=[];for(const s of[1,.85,.72])L.push([t,s]);if(q.fixed===undefined){for(let k=t-1;k>=0;k--)for(const s of[.85,.72])L.push([k,s]);L.push([0,.6])}at=0;half=1;shut={};rest=3;bad=good=0};
  const go=n=>{at=n;const[t,s]=L[n];ctx.q.scale=s;if(ctx.q.tier!==t)ctx.q.set(t);else ctx.resize();rest=2;bad=good=0;if(ctx.q.fixed===undefined)try{localStorage.setItem(KEEP,JSON.stringify([n,Date.now()]))}catch{}};
  ladder();if(ctx.q.fixed===undefined&&ctx.q.coarse)try{const k=JSON.parse(localStorage.getItem(KEEP));if(k&&k[0]>0&&k[0]<L.length&&Date.now()-k[1]<6e8){shut[k[0]-1]=[performance.now()+18e4,18e4];go(k[0])}}catch{}   // a phone starts where it ran evenly last time
  ctx.on('quality',()=>{if(ctx.q.tier!==L[at]?.[0])ladder()});ctx.on('ladder',ladder);
  const loop=now=>{if(ctx.lost)return;requestAnimationFrame(loop);const gap=(now-last)/1000;if(gap<=0)return;
    const every=Math.max(1,Math.floor(beat>0?(1/57)/beat:1))*half,want=beat*every;if(gap<want-beat*.5)return;last=now;
    if(document.hidden){carry=0;rest=2;return}if(gap>.4&&at===L.length-1){carry=0;rest=2}
    let dt=Math.min(gap,.1);{const k=Math.max(1,Math.round(dt/beat)),e=dt-k*beat;if(Math.abs(e)<beat*.3+.0012){carry+=e;const c=Math.max(-.0012,Math.min(.0012,carry));carry-=c;dt=k*beat+c}}dt=Math.min(dt,.05);
    if(!ctx.game.paused)tick(dt);else ctx.m.ui?.update?.(0);ctx.render(dt);
    // once a second: how many came late?
    frames++;span+=gap;if(gap>want*1.4)late++;if(span<1)return;const r=late/frames,slow=span/frames>want*1.18;ctx.perf={fps:frames/span,late:r,step:at,of:L.length,want};frames=late=span=0;if(rest>0){rest--;return}if(ctx.game.paused||q0())return;
    if(slow||r>.06){good=0;if(even>beat*1.5&&at>1&&half===1){beat=even;go(0);return}   // smaller pictures did not help and the beat is perfectly even: the phone saves power and shows 30 a second
      bad+=slow||r>.18?2:1;if(bad>2&&at<L.length-1){const w=(shut[at]?.[1]||9e4)*2;shut[at]=[performance.now()+w,w];go(at+1)}   // what was too much once is not tried again for three minutes, then six
      else if(bad>5&&half===1){half=2;rest=2;bad=0}}   // still too much at the smallest: a steady 30 is calmer than anything between
    else{bad=0;if(r<.02&&++good>24&&half===1&&at>0&&performance.now()>(shut[at-1]?.[0]||0))go(at-1)}};
  // the beat of the screen: the shortest regular gap between two refreshes, looked at on its own so that drawing does not disturb it
  let t0=0;const listen=t=>{const g=(t-t0)/1000;t0=t;if(g>.003&&g<.05)raw.push(g);if(raw.length>=90){raw.sort((a,b)=>a-b);const m=raw[raw.length*.25|0];const lo=raw[raw.length*.1|0],hi=raw[raw.length*.9|0];even=lo>m*.95&&hi<m*1.05?m:0;if(m<beat*.93||even&&m>beat*1.07&&m<beat*1.4)beat=m;raw=[]}requestAnimationFrame(listen)};
  const q0=()=>ctx.game.phase==='menu'&&!ctx.time;
  try{ctx.lyzal=(await import('./lyzal.js')).make(ctx)}catch(e){console.error('lyzal',e)}   // the Lyzal Air fleet; the game goes on without it
  watch(cv,ctx);ctx.emit('ready');requestAnimationFrame(t=>{last=t0=t;listen(t);loop(t)})}

// ---------- for tools/shot.py: ?dev=1 and a place to look from. nothing runs by itself, DEV.shoot() draws
async function devTools(ctx,tick){
  const V=ctx.view,look=(X,Y,Z,h,p,f)=>{Object.assign(V,{X,Y,Z});if(f)V.fov=f;V.q.setFromEuler(new THREE.Euler(p*RAD,-h*RAD,0,'YXZ'))};
  const at=Q.get('cam')?.split(',').map(Number);   // cam=X,Y,Z,heading,pitch,fov
  // orbit=CODE,distance,azimuth it is seen from (compass),height,fov[,dock|isle|lane]: looks at a landing site
  const o=Q.get('orbit')?.split(',');let hold=null;
  if(at)hold=()=>look(at[0],at[1],at[2],at[3]||0,at[4]||0,at[5]||55);
  else if(o){const s=ctx.site(o[0]);if(!s)throw new Error('no site '+o[0]);const w=o[5]||'dock',c=w==='isle'?[s.X,s.Z]:w==='lane'?[s.lanes[0].X,s.lanes[0].Z]:[s.dock.X,s.dock.Z],d=+o[1],a=+o[2]*RAD,h=+o[3];hold=()=>look(c[0]+Math.sin(a)*d,h,c[1]-Math.cos(a)*d,(+o[2]+180)%360,-Math.atan2(h-2,d)/RAD,+o[4]||50)}
  // hold: the camera stays where the address says although fly.js moves it. ac=follow leaves it to fly.js
  if(hold&&Q.get('ac')!=='follow'){hold();const p=ctx.place;ctx.place=()=>{hold();p()}}
  if(!hold&&!ctx.m.fly)look(0,350,4200,0,-6,55);
  await Promise.allSettled(ctx.load.list);await ctx.chart.fill(V.X,V.Z);
  if(Q.get('js'))await(0,eval)(`(async(ctx,THREE)=>{${Q.get('js')}})`)(ctx,THREE);
  await Promise.allSettled(ctx.load.list);
  window.DEV={ctx,tick,look,shoot(n=3,dt=1/30){for(let i=0;i<n;i++){tick(dt);if(i>=n-(+Q.get('draw')||2))ctx.render(dt)}const g=ctx.renderer.info;return{tris:g.render.triangles,calls:g.render.calls,tex:g.memory.textures,geo:g.memory.geometries,org:ctx.org,view:[V.X,V.Y,V.Z]}}};
  document.title='ready'}
boot().catch(fail);
