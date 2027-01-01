// Lyzal Air's world (satellite islands, sea, sky, Velana) drawn for the tower camera. After classic/kandu-weather-preview-render.js, without a flight.
import {core} from '../kandu-weather-preview-core.js?v=11.1.0';
import {runwayDatum} from '../classic/kandu-geography.js?v=9.9.0';
import {createSceneLight} from '../classic/kandu-light.js?v=9.9.0';
export async function createWorld(canvas,reg,start,say=()=>{}){
 const ctx=await core(canvas,{tier:0,classicFleet:true}),T=ctx.THREE;ctx.lightSky=true;ctx.game={phase:'menu',paused:false,stunt:false};
 ctx.wx={preset:'fair',hour:10.5,day:356,windFrom:Math.PI/3,windSpd:4,gust:.2,hs:.3,cover:.3,base:650,top:2200,rain:0,vis:35,sun:new T.Vector3(.4,.75,.5).normalize(),night:0,flash:0};
 ctx.ac={X:0,Y:5,Z:0,q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),onWater:false,floats:[],hdg:0};
 const[runways,sites]=await Promise.all([ctx.json('data/runways.json'),ctx.json('data/sites.json')]),datum=runwayDatum(runways);
 // ground the game builds on: no trees, no houses. Rectangles in each airport's own frame
 const own=[];ctx.mown=[];for(const k in reg){const g=reg[k],c=Math.cos(g.th),s=Math.sin(g.th),add=(x0,x1,z0,z1,kind)=>own.push({g,c,s,x0,x1,z0,z1,kind});add(-g.W/2-60,g.W/2+60,-g.L/2-70,g.L/2+70,2);add(g.lane-22,0,g.zN-24,g.zS+24,2);add(g.back-10,0,g.zN+55,Math.max(g.zE,g.term.z1)+30,1);
  ctx.mown.push({X:g.cx,Z:g.cz,ux:s,uz:c,hl:g.L/2+70,hw:g.W/2+62});const zm=(g.zN+g.zS)/2,xm=(g.lane-20)/2;ctx.mown.push({X:g.cx+xm*c+zm*s,Z:g.cz-xm*s+zm*c,ux:s,uz:c,hl:(g.zS-g.zN)/2+20,hw:-xm+4})}
 const at=(L,X,Z)=>{let r=0;for(const q of L){const dx=X-q.g.cx,dz=Z-q.g.cz,x=dx*q.c-dz*q.s,z=dx*q.s+dz*q.c;if(x>q.x0&&x<q.x1&&z>q.z0&&z<q.z1){if(q.kind===1)return 1;r=2}}return r};
 ctx.claims={near(X,Z,S){const L=own.filter(q=>q.g.cx>X-2500&&q.g.cx<X+S+2500&&q.g.cz>Z-2500&&q.g.cz<Z+S+2500);return L.length?(x,z)=>at(L,x,z):null},mown:ctx.mown};
 let velanaIsIn;ctx.velanaReady=new Promise(r=>velanaIsIn=r);ctx.sites=sites;ctx.site=c=>sites.find(s=>s.code===c||s.id===c||s.codes?.includes(c));
 Object.assign(ctx.view,{X:start[0],Y:400,Z:start[1]});ctx.view.q.setFromEuler(new T.Euler(-1,0,0));ctx.tick=()=>{};
 const names={sky:'Painting the sky',sea:'Filling the sea and lagoons',isles:'Growing the islands',velana:'Drawing Velana and Malé'};let n=0;
 for(const name of['sky','sea','isles','velana']){say(names[name],.1+.15*n++);await new Promise(r=>setTimeout(r));const m=await import('../'+(name==='velana'?'kandu-preview-velana':name)+'.js');ctx.m[name]=await m.make(ctx)||{};if(name==='sky')ctx.m.sky.set('fair',{vis:108,fwd:.58,now:true})}
 velanaIsIn();if(ctx.skyU)for(const k in ctx.skyU)ctx.U[k]??=ctx.skyU[k];ctx.place();ctx.running=true;ctx.P.blur=0;ctx.P.sharp=.2;ctx.U.uSnow.value=0;ctx.U.uPuddle.value=0;
 const light=createSceneLight(ctx),renderer=ctx.renderer;let set=false;
 const fill=async on=>{let most=1;await Promise.race([ctx.chart.fill(l=>{most=Math.max(most,l);on?.(1-l/most)}),new Promise(r=>setTimeout(r,25000))])};
 return{ctx,renderer,datum,shade:o=>light.shade(o),fill,
  // quality steps, shadows, mirror. The step is only rebuilt when it changes
  look(name,shadows,mirror){const q=ctx.q,T=name==='high'?1:0;if(q.tier!==T)q.set(T);q.scale=name==='low'?.72:1;q.casc=shadows?(T?2:1):0;q.mirror=mirror?(T?.5:.35):0;this.top=q.scale;ctx.resize()},
  weather(w,now){ctx.wx.windFrom=w.from*Math.PI/180;const o={windFrom:ctx.wx.windFrom,windSpd:w.kt*.514,secs:now||!set?0:9,now:!!now||!set};set=true;ctx.m.sky.set(w.rain?'rain':'fair',w.rain?{vis:26,visr:9,rain:.5,st:1.1,stb:1500,stt:900,cu:-900,base:1450,top:1350,under:.8,...o}:{base:1450,top:1350,cu:-900,ci:.06,vis:115,fwd:.58,...o})},
  quality(scale){scale*=this.top||1;ctx.q.scale=scale;ctx.resize()},
  render({scene,camera,dt,hour,focus,span}){const X=camera.position.x+datum.X,Y=camera.position.y+datum.Y,Z=camera.position.z+datum.Z;Object.assign(ctx.view,{X,Y,Z,fov:camera.fov});ctx.view.q.copy(camera.quaternion);ctx.view.off=null;
   ctx.wx.hour=hour;if(!set){set=true;ctx.m.sky.set('fair',{base:1450,top:1350,cu:-900,ci:.06,vis:115,fwd:.58,windFrom:ctx.wx.windFrom,windSpd:4,secs:5,now:true})}
   ctx.time+=Math.min(.05,Math.max(0,dt||0));ctx.U.uTime.value=ctx.time%3600;ctx.m.sky.update(dt);ctx.place();ctx.chart.update();ctx.m.sea.update(dt);ctx.m.isles.update(dt);ctx.m.velana.update(dt);
   const p=scene.position.clone();try{scene.position.set(datum.X-ctx.org.X,datum.Y,datum.Z-ctx.org.Z);ctx.scene.add(scene);scene.updateMatrixWorld(true);renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.toneMapping=T.NoToneMapping;light.before(scene,camera,null);
    // the sharp shadows cover what the tower looks at
    ctx.focus.X=focus.x+datum.X;ctx.focus.Y=2;ctx.focus.Z=focus.z+datum.Z;ctx.focus.r=span;ctx.render(dt)}finally{light.after();ctx.scene.remove(scene);scene.position.copy(p);scene.updateMatrixWorld(true);renderer.setRenderTarget(null)}}}}
