// Visual-only integration. The Kandu renderer drives graphics, not simulation.
// No Kandu UI, flight engine, audio, or animation loop is imported.
import {core} from '../kandu-preview-core.js';
import {runwayDatum,toKandu,fromKandu,regionalAirports,worldSites} from './kandu-geography.js';
const cap=(v,a,b)=>Math.min(b,Math.max(a,v));
export async function createKanduRenderer(canvas){
 const ctx=await core(canvas,{tier:0,classicFleet:true});
 const T=ctx.THREE;
 ctx.game={phase:'menu',paused:false,stunt:false};
 ctx.wx={preset:'fair',hour:10.5,day:356,windFrom:Math.PI/3,windSpd:5,gust:.2,hs:.35,cover:.3,base:650,top:2200,rain:0,vis:35,sun:new T.Vector3(.4,.75,.5).normalize(),night:0,flash:0};
 ctx.ac={X:0,Y:5,Z:0,q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),onWater:false,floats:[],hdg:0};
 const [runways,sites]=await Promise.all([ctx.json('data/runways.json'),ctx.json('data/sites.json')]);
 const datum=runwayDatum(runways);
 const hub=sites.find(s=>s.code==="VRMM");
 const waterStart={x:(hub?.lanes?.[1]?.X??578)-datum.X,y:datum.Z-(hub?.lanes?.[1]?.Z??-833)},waterDock={x:(hub?.dock?.berth?.X??581)-datum.X,y:datum.Z-(hub?.dock?.berth?.Z??-187)};
 ctx.sites=sites;ctx.site=c=>sites.find(s=>s.code===c||s.id===c||s.codes?.includes(c));
 Object.assign(ctx.view,{X:datum.X,Y:50,Z:datum.Z+640});
 ctx.view.q.setFromEuler(new T.Euler(-.12,0,0));
 ctx.tick=()=>{}; // isles startup can settle without a second game loop
 for(const name of ['sky','sea','isles','velana']){
  const module=await import('../'+(name==='velana'?'kandu-preview-velana':name)+'.js');
  ctx.m[name]=await module.make(ctx)||{};
 }
 if(ctx.skyU)for(const k in ctx.skyU)ctx.U[k]??=ctx.skyU[k];
 ctx.place();ctx.running=true;
 // Do not wait forever for the streamed tiles. Their normal update continues.
 const pending=Promise.allSettled(ctx.load.list);
 await Promise.race([pending,new Promise(r=>setTimeout(r,18000))]);
 // Tile streaming advances in the single render loop, not concurrently with classic aircraft loading.
 const renderer=ctx.renderer;
 let cloud=null,lastTier=0,lastScale=1,drawn=0;
 const scratch={};
 return {
  ctx,renderer,datum,waterStart,waterDock,airports:regionalAirports(runways,datum),places:worldSites(sites,datum),
  ground(x,z){const p=toKandu(x,0,z,datum);ctx.chart.at(p.X,p.Z,scratch);if(scratch.lvl>=3)return null;
    return scratch.sd>0?{y:scratch.y-datum.Y,water:false,surface:'Terrain'}:{y:-datum.Y,water:true};},
  quality(scale,tier=0){scale=cap(Math.round(scale*10)/10,.7,1);tier=cap(tier,0,ctx.q.coarse?1:2);if(tier!==lastTier){lastTier=tier;ctx.q.set(tier);}if(scale!==lastScale){lastScale=scale;ctx.q.scale=scale;ctx.resize();}},
  render({scene,camera,dt,flight,env,hide=[],started=false}){
   const p=toKandu(camera.position.x,camera.position.y,camera.position.z,datum);
   Object.assign(ctx.view,{X:p.X,Y:p.Y,Z:p.Z,fov:camera.fov});ctx.view.q.copy(camera.quaternion);
   ctx.game.phase=started?'flight':'menu';
   if(flight){const a=toKandu(flight.pos.x,flight.pos.y,flight.pos.z,datum);Object.assign(ctx.ac,a);ctx.ac.v.copy(flight.vel);ctx.ac.q.copy(flight.q);ctx.ac.hdg=flight.yaw||0;ctx.ac.onWater=false;ctx.focus.X=a.X;ctx.focus.Y=a.Y;ctx.focus.Z=a.Z;}
   else {ctx.focus.X=p.X;ctx.focus.Y=p.Y;ctx.focus.Z=p.Z;}
   if(env){ctx.wx.hour=env.hour;ctx.wx.windSpd=(env.windKt||0)*.514444;ctx.wx.windFrom=(env.windFrom||0)*Math.PI/180;const next={clear:'clear',few:'fair',scattered:'fair',broken:'cloudy'}[env.clouds]||'fair';if(next!==cloud){cloud=next;if(typeof ctx.m.sky.set==='function' && (Array.isArray(ctx.m.sky.presets)?ctx.m.sky.presets.includes(next):!!ctx.m.sky.presets?.[next]))ctx.m.sky.set(next);}}
   renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
   ctx.time+=Math.min(.05,Math.max(0,dt||0));ctx.U.uTime.value=ctx.time%3600;
   const stage=(name,fn)=>{try{return fn();}catch(e){throw new Error('Kandu '+name+': '+(e?.message||String(e)),{cause:e});}};
   stage('sky',()=>ctx.m.sky.update(dt));stage('camera',()=>ctx.place());stage('terrain',()=>ctx.chart.update());stage('sea',()=>ctx.m.sea.update(dt));stage('islands',()=>ctx.m.isles.update(dt));stage('airport',()=>ctx.m.velana.update(dt));
   if(ctx.m.velana.hall)ctx.m.velana.hall.visible=false;
   // Reparent for this draw only; restore classic world matrices before any
   // flight physics, raycasts, input, terminal animation or camera calculations.
   const saved=[];for(const o of hide)if(o){saved.push([o,o.visible]);o.visible=false;}
   const oldPosition=scene.position.clone();const oldParent=scene.parent;
   try{
    scene.position.set(datum.X-ctx.org.X,datum.Y,datum.Z-ctx.org.Z);
    ctx.scene.add(scene);scene.updateMatrixWorld(true);
    renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
    stage('draw',()=>ctx.render(dt));drawn++;
   }finally{
    ctx.scene.remove(scene);if(oldParent)oldParent.add(scene);scene.position.copy(oldPosition);scene.updateMatrixWorld(true);
    for(const [o,v]of saved)o.visible=v;
    renderer.setRenderTarget(null);
   }
  },
  stats(){return {drawn,tier:ctx.q.tier,scale:ctx.q.scale,origin:{...ctx.org}}}
 };
}
