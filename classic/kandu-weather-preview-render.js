// Visual-only integration. The Kandu renderer drives graphics, not simulation.
// No Kandu UI, flight engine, audio, or animation loop is imported.
import {puddleStrength} from '../weather-preview-puddles.js?v=10.1.1';
import {core} from '../kandu-weather-preview-core.js?v=11.1.0';
import {runwayDatum,toKandu,fromKandu,regionalAirports,worldSites,claimed} from './kandu-geography.js?v=9.9.0';
import {createDriveWorld} from './drive-world.js?v=10.20.0';
import {atlas} from '../ui-map.js';
import {createSceneLight} from './kandu-light.js?v=9.9.0';
const cap=(v,a,b)=>Math.min(b,Math.max(a,v));
export async function createKanduRenderer(canvas,LOAD=null){
 LOAD?.stage('Starting the graphics',.01,.04);await LOAD?.breathe();
 const ctx=await core(canvas,{tier:0,classicFleet:true});
 ctx.lightSky=true;   // clouds as pictures: see glsl/puffs.js
 const T=ctx.THREE;
 // the small line under the bar: what has really arrived so far
 let bytes=0,done=0;if(LOAD)LOAD.waiting=()=>ctx.load.done<ctx.load.asked;const eye=setInterval(()=>{if(ctx.load.bytes!==bytes||ctx.load.done!==done){bytes=ctx.load.bytes;done=ctx.load.done;LOAD?.alive();}},300),got=()=>`${(ctx.load.bytes/1e6).toFixed(1)} MB downloaded`;
 ctx.game={phase:'menu',paused:false,stunt:false};
 ctx.wx={preset:'fair',hour:10.5,day:356,windFrom:Math.PI/3,windSpd:5,gust:.2,hs:.35,cover:.3,base:650,top:2200,rain:0,vis:35,sun:new T.Vector3(.4,.75,.5).normalize(),night:0,flash:0};
 ctx.ac={X:0,Y:5,Z:0,q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),onWater:false,floats:[],hdg:0};
 const [runways,sites,seats]=await Promise.all([ctx.json('data/runways.json'),ctx.json('data/sites.json'),fetch(new URL('regional-seats.json',import.meta.url)).then(r=>r.json()).catch(()=>({}))]);
 ctx.claims=claimed(seats,runways);ctx.mown=ctx.claims.mown;
 let velanaIsIn;ctx.velanaReady=new Promise(r=>velanaIsIn=r);
 const datum=runwayDatum(runways);
 const hub=sites.find(s=>s.code==="VRMM");
 const waterStart={x:(hub?.lanes?.[1]?.X??578)-datum.X,y:datum.Z-(hub?.lanes?.[1]?.Z??-833)},waterDock={x:(hub?.dock?.berth?.X??581)-datum.X,y:datum.Z-(hub?.dock?.berth?.Z??-187)};
 ctx.sites=sites;ctx.site=c=>sites.find(s=>s.code===c||s.id===c||s.codes?.includes(c));
 Object.assign(ctx.view,{X:datum.X,Y:50,Z:datum.Z+640});
 ctx.view.q.setFromEuler(new T.Euler(-.12,0,0));
 ctx.tick=()=>{}; // isles startup can settle without a second game loop
 const names={sky:'Painting the sky and clouds',sea:'Filling the sea and lagoons',isles:'Growing the islands',velana:'Drawing Velana and Malé'};let nth=0;
 for(const name of ['sky','sea','isles','velana']){
  LOAD?.stage(names[name],.04+nth*.045,.04+(++nth)*.045,got);await LOAD?.breathe();
  const module=await import('../'+(name==='velana'?'kandu-preview-velana':name)+'.js');
  ctx.m[name]=await module.make(ctx)||{};
  if(name==='sky')ctx.m.sky.set('fair',{vis:108,fwd:.58,now:true});
 }
 velanaIsIn();
 if(ctx.skyU)for(const k in ctx.skyU)ctx.U[k]??=ctx.skyU[k];
 ctx.place();ctx.running=true;
 LOAD?.stage('Fetching the scenery',.22,.28,()=>`${ctx.load.done} of ${ctx.load.asked} files · ${got()}`);
 // Do not wait forever for the streamed tiles. Their normal update continues.
 const pending=Promise.allSettled(ctx.load.list);
 // The whole chart round Velana, before anyone looks: without this the reefs, lagoons and grass arrive one square at a time. It travels beside the rest.
 let most=1,mapping=false,left=0;const map=ctx.chart.fill(n=>{most=Math.max(most,left=n);if(mapping)LOAD?.at(.28+.13*(1-left/most));});map.catch(()=>{});
 await Promise.race([pending,new Promise(r=>setTimeout(r,18000))]);
 mapping=true;LOAD?.stage('Drawing the satellite map of the Maldives',.28,.42,got);
 await map;clearInterval(eye);
 const settled=Promise.race([ctx.settled,new Promise(r=>setTimeout(r,18000))]);
 const light=createSceneLight(ctx);ctx.P.blur=0;ctx.P.sharp=.20; // gentle detail, with original MSAA preserved
 let arriving=false,seen=null;
 const arrive=async()=>{arriving=true;try{await Promise.race([ctx.chart.fill(),new Promise(r=>setTimeout(r,12000))]);}finally{arriving=false;}};
 const renderer=ctx.renderer;
 let lit=false,cloud=null,lastTier=0,lastScale=1,drawn=0;
 const scratch={},world=await createDriveWorld({ctx,THREE:T,datum}).catch(e=>{console.warn('Driving',e);return null;});
 return {
  settled,   // the islands round the first picture have their trees, houses and people
  world,picture:()=>atlas(ctx),   // the satellite picture for the map screen
  ctx,renderer,datum,waterStart,waterDock,get arriving(){return arriving;},lanes:()=>sites.flatMap(t=>(t.lanes||[]).map(l=>({name:t.name,X:l.X-datum.X,Y:datum.Z-l.Z,hdg:l.hdg*180/Math.PI,len:l.len}))),airports:regionalAirports(runways,datum,seats),places:worldSites(sites,datum),
  ground(x,z){const p=toKandu(x,0,z,datum);ctx.chart.at(p.X,p.Z,scratch);if(scratch.lvl>=3)return null;
    return scratch.sd>0?{y:scratch.y-datum.Y,water:false,surface:'Terrain'}:{y:-datum.Y,water:true};},
  quality(scale,tier=0){scale=cap(Math.round(scale*20)/20,.55,1.15);tier=cap(tier,0,ctx.q.coarse?1:2);if(tier!==lastTier){lastTier=tier;ctx.q.set(tier);}if(scale!==lastScale){lastScale=scale;ctx.q.scale=scale;ctx.resize();}},
  render({scene,camera,dt,flight,env,aircraft=null,hide=[],started=false}){
   const p=toKandu(camera.position.x,camera.position.y,camera.position.z,datum);
   Object.assign(ctx.view,{X:p.X,Y:p.Y,Z:p.Z,fov:camera.fov});ctx.view.q.copy(camera.quaternion);ctx.view.off=camera.view?.enabled?camera.view:null;   // the paint shop moves the plane beside its panel
   // a jump to another place: fill the map there first, behind a curtain (index.html)
   if(started&&(!seen||Math.hypot(p.X-seen[0],p.Z-seen[1])>2500)&&(seen||Math.hypot(p.X-datum.X,p.Z-datum.Z)>4000)&&!arriving)arrive();
   if(started)seen=[p.X,p.Z];
   ctx.game.phase=started?'flight':'menu';
   if(flight){const a=toKandu(flight.pos.x,flight.pos.y,flight.pos.z,datum);Object.assign(ctx.ac,a);ctx.ac.v.copy(flight.vel);ctx.ac.q.copy(flight.q);ctx.ac.hdg=flight.yaw||0;ctx.ac.onWater=false;ctx.focus.X=a.X;ctx.focus.Y=a.Y;ctx.focus.Z=a.Z;}
   else {ctx.focus.X=p.X;ctx.focus.Y=p.Y;ctx.focus.Z=p.Z;}
   if(env){
    ctx.wx.hour=env.hour;ctx.wx.windSpd=(env.windKt||0)*.514444;ctx.wx.windFrom=(env.windFrom||0)*Math.PI/180;
    const mode=env.weather?.mode||'dry',key=env.clouds+'|'+mode+'|'+env.windKt+'|'+env.windFrom;   // the sea, the windsocks and the kites follow the wind that was chosen
    ctx.U.uSnow.value=env.weather?.snow||0;ctx.U.uPuddle.value=puddleStrength(env.weather);
    if(key!==cloud){
      const o={clear:{cu:-900,ci:.06,vis:115},few:{cu:-400,ci:.18,vis:108},scattered:{cu:-270,ci:.24,vis:96},broken:{cu:-60,ci:.34,vis:82}}[env.clouds]||{};
      const wet=mode==='rain'||mode==='storm',storm=mode==='storm';
      const w=wet?{rain:storm?.94:.68,vis:storm?30:55,visr:storm?7:13,base:900,top:1200,cu:40,st:.75,stb:900,dim:storm?.72:.9,under:.86,flash:storm?3:0,hs:storm?1.2:.65,foam:storm?.4:.15}:mode==='snow'?{cu:-65,ci:.4,vis:48,base:1100,top:1400,st:.55,under:.94}:{};
      ctx.m.sky.set(wet?'rain':'fair',{base:1450,top:1350,vis:108,fwd:.58,...o,...w,windFrom:ctx.wx.windFrom,windSpd:Math.max(2,ctx.wx.windSpd+(storm?4.1:0)),secs:5,now:cloud===null});cloud=key;
    }
   }
   renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
   ctx.time+=Math.min(.05,Math.max(0,dt||0));ctx.U.uTime.value=ctx.time%3600;
   const stage=(name,fn)=>{try{return fn();}catch(e){throw new Error('Kandu '+name+': '+(e?.message||String(e)),{cause:e});}};
   stage('sky',()=>ctx.m.sky.update(dt));stage('camera',()=>ctx.place());stage('terrain',()=>ctx.chart.update());stage('sea',()=>ctx.m.sea.update(dt));stage('islands',()=>ctx.m.isles.update(dt));stage('airport',()=>ctx.m.velana.update(dt));
   if(ctx.m.velana.hall)ctx.m.velana.hall.visible=false;if(ctx.m.velana.roomsOpen&&ctx.m.velana.rooms)ctx.m.velana.rooms.visible=false;   // the real rooms of the seaplane terminal are there
   // Reparent for this draw only; restore classic world matrices before any
   // flight physics, raycasts, input, terminal animation or camera calculations.
   const saved=[];for(const o of hide)if(o){saved.push([o,o.visible]);o.visible=false;}
   const oldPosition=scene.position.clone();const oldParent=scene.parent;
   try{
    scene.position.set(datum.X-ctx.org.X,datum.Y,datum.Z-ctx.org.Z);
    ctx.scene.add(scene);scene.updateMatrixWorld(true);
    renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
    stage('light',()=>light.before(scene,camera,aircraft,env));
    stage('draw',()=>ctx.render(dt));drawn++;
   }finally{
    light.after();
    ctx.scene.remove(scene);if(oldParent)oldParent.add(scene);scene.position.copy(oldPosition);scene.updateMatrixWorld(true);
    for(const [o,v]of saved)o.visible=v;
    renderer.setRenderTarget(null);
   }
  },
  /** Has the graphics card build every shader of both scenes side by side, while the page goes on; without this the first picture builds them one by one and everything stands still. */
  async prepare({scene,camera,env,hide=[]}){
   if(!renderer.compileAsync)return;const saved=[];for(const o of hide)if(o){saved.push([o,o.visible]);o.visible=false;}
   const parent=scene.parent;let ready=null;
   if(!drawn&&!lit){lit=true;ctx.m.sky.update(1/60);ctx.place();ctx.emit('before',1/60);}   // the light of the sky first: planes that mirror it are other programs than planes that do not
   try{ctx.place();ctx.scene.add(scene);renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;light.before(scene,camera,null,env);renderer.setRenderTarget(ctx.main);ctx.cam.layers.set(0);
    const seen=[];ctx.scene.traverseVisible(o=>{if(o.material)seen.push(o);});   // only what can be seen: the rest is built when it appears
    ready=renderer.compileAsync({traverse:f=>seen.forEach(f),traverseVisible(){}},ctx.cam,ctx.scene);
   }finally{light.after();ctx.scene.remove(scene);if(parent)parent.add(scene);for(const [o,v]of saved)o.visible=v;renderer.setRenderTarget(null);}
   await Promise.race([ready,new Promise(r=>setTimeout(r,15000))]);
  },
  shade:o=>light.shade(o),
  stats(){return {drawn,tier:ctx.q.tier,scale:ctx.q.scale,origin:{...ctx.org},post:ctx.post.stats?.(),pixels:ctx.main.width*ctx.main.height,msaa:ctx.main.samples}}
 };
}
