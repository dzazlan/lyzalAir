// The world of the game: the owner's own islands (own/, from his kite game, for the whole country), drawn in one picture with the simulator.
import * as T from '../lib/three.module.js';
import {createWorld} from '../own/world.js';
import {createPlaces} from '../own/places.js';import {createCity} from '../own/city.js';import {seaOf} from '../own/wind.js';import {createGrass} from '../own/grass.js';import {createRain} from '../own/rain.js';import {createStage} from '../own/stage.js';import {kitesurfers} from '../kitesurfers.js';
import {lampMat,dots} from '../own/lamps.js';
import {runwayDatum,toWorld,regionalAirports,claimed,worldSites} from './geography.js?v=11.0.0';
const cap=(v,a,b)=>Math.min(b,Math.max(a,v));
// the simulator's materials get the haze and the tone curve of that world (finish() in own/shaders.js). Before anything is compiled
Object.assign(T.ShaderChunk,{fog_fragment:'',
 tonemapping_fragment:`#ifdef USE_FOG
 { float fogFactor=1.-exp(-vFogDepth*fogDensity);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogFactor); }
#endif
#if defined( TONE_MAPPING )
 gl_FragColor.rgb=toneMapping(gl_FragColor.rgb);
#endif`,
 tonemapping_pars_fragment:T.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/,`vec3 CustomToneMapping(vec3 c){float l=dot(c,vec3(.25,.65,.10));c=max(mix(vec3(l),c,1.16),0.)*toneMappingExposure*1.28;
 c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
 c=clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));}`)});
export async function createRealm(canvas,LOAD=null){
 LOAD?.stage('Starting the graphics',.01,.04);await LOAD?.breathe();
 const json=p=>fetch(new URL('../'+p,import.meta.url)).then(r=>r.json()),[runways,sea1,seats]=await Promise.all([json('data/runways.json'),json('own/data/sea.json'),json('classic/regional-seats.json').catch(()=>({}))]);
 LOAD?.stage('Drawing your own islands',.04,.2);const HUB={X:211,Z:-600};let city=null;
 // where seaplanes go: Velana first, then the resorts and islands (own/data/sea.json: worked out from our own map)
 const sites=[{id:'velana',name:'Velana International Airport',atoll:'Kaafu',kind:'hub',X:0,Z:0,dock:{X:565,Z:-187.5,hdg:0,berth:{X:581,Z:-187.5,hdg:0}},lanes:[{X:1096.8,Z:-423.2,hdg:.4335,len:855,wid:60},{X:578.2,Z:-833.2,hdg:.0123,len:953,wid:60}]},...sea1];
 const velana={claims:()=>false,basin:(X,Z)=>X>385&&X<1010&&Z>-330&&Z<340&&W.at(X,Z).sd<0,hit:()=>null,occupied:[],show:[],get roomsOpen(){return false;},set roomsOpen(v){city?.rooms(v);}};
 const W=await createWorld(canvas,{on:()=>LOAD?.alive(),lite:matchMedia('(pointer:coarse)').matches,start:HUB,furnishing:{male:async o=>{city=await createCity({R:W.renderer,U:W.U,at:W.at,...o});velana.occupied=city.berths;return()=>{city?.free();city=null;}}}}),R=W.renderer,U=W.U,O=W.origin,datum=runwayDatum(runways);
 // sea and spray first among what is seen through, then the simulator's own glass and propellers
 const early=o=>{o.traverse(c=>{if(!c.userData.early){c.userData.early=1;c.renderOrder-=20;}});};for(const o of W.scene.children)early(o);const add=W.scene.add;W.scene.add=function(...a){if(!W.free)a.forEach(early);return add.apply(this,a);};
 for(const r of runways)if(r.icao!=='VRMM'&&r.icao!=='VRCF'){const l=Math.hypot(r.X1-r.X0,r.Z1-r.Z0);W.map.flats.push({X:(r.X0+r.X1)/2,Z:(r.Z0+r.Z1)/2,ux:(r.X1-r.X0)/l,uz:(r.Z1-r.Z0)/l,hl:l/2+35,hw:r.wid/2+9,y:1.76});}
 {const r=runways.find(r=>r.icao==='VRCF'),l=Math.hypot(r.X1-r.X0,r.Z1-r.Z0);W.map.flats.push({X:(r.X0+r.X1)/2,Z:(r.Z0+r.Z1)/2,ux:(r.X1-r.X0)/l,uz:(r.Z1-r.Z0)/l,hl:l/2+60,hw:88,tint:1});}
 for(const m of claimed(seats,runways.filter(r=>r.icao!=='VRMM'&&r.icao!=='VRCF')).mown)W.map.flats.push({...m,y:1.76,soft:1});
 W.look({X:HUB.X,Y:120,Z:HUB.Z,yaw:Math.PI,pitch:-.2});W.setBasin(5);W.setSun(10.5);
 const places=createPlaces({R,U,scene:W.scene,at:W.at,map:W.map,origin:O,rocks:W.rocks});
 // tufts of grass near the eye: not on a runway, an apron, a street or in a house
 const strips=runways.map(r=>{const l=Math.hypot(r.X1-r.X0,r.Z1-r.Z0);return{X:r.X0,Z:r.Z0,ux:(r.X1-r.X0)/l,uz:(r.Z1-r.Z0)/l,l,w:(r.icao==='VRMM'?30:r.wid/2)+1};}),near_=claimed(seats,runways.filter(r=>r.icao!=='VRMM'));let seatBox=null,seatAt=[1e9,1e9];
 const grass=createGrass({U,scene:W.scene,at:W.at,origin:O,free:(X,Z)=>{if(Math.hypot(X-seatAt[0],Z-seatAt[1])>1500){seatAt=[X,Z];seatBox=near_.near(X-2000,Z-2000,4000);}for(const q of strips){const x=X-q.X,z=Z-q.Z,u=x*q.ux+z*q.uz;if(u>-3&&u<q.l+3&&Math.abs(-x*q.uz+z*q.ux)<q.w)return false;}return seatBox?.(X,Z)!==1&&!city?.paved(X,Z)&&!city?.hit(X,3,Z)&&!places.paved(X,Z);}});
 let arriving=false,seen=[HUB.X,HUB.Z];const settled=W.arrive(k=>LOAD?.at?.(.06+.34*k));await Promise.race([settled,new Promise(r=>setTimeout(r,60000))]);
 const fun=runways.find(r=>r.icao==='VRCF'),strip=(X,Z)=>{const l=Math.hypot(fun.X1-fun.X0,fun.Z1-fun.Z0),ux=(fun.X1-fun.X0)/l,uz=(fun.Z1-fun.Z0)/l,x=X-fun.X0,z=Z-fun.Z0,u=x*ux+z*uz;return u>-10&&u<l+10&&Math.abs(-x*uz+z*ux)<fun.wid/2+4;};
 // riders and animals live on the stage of the kite game: its light, its gusts, its wakes
 const stage=createStage(W),life={kites:null,herd:null,t:0,busy:false},A=p=>new URL('../'+p,import.meta.url),heard=new Map();
 const scratch={},chart={at(X,Z,o={}){const g=W.at(X,Z);o.sd=g.sd;o.y=g.y;o.depth=g.depth;o.veg=g.veg;o.lvl=g.sd<=-128?3:0;return o;},fill:async()=>{},need:async(X,Z)=>{if(Math.hypot(X-W.view.X,Z-W.view.Z)>9000){W.look({X,Z});await W.arrive();}}};
 // what one stands on there: a deck, a jetty, the bridge, or the ground
 const stand=(X,Z,Y=1e9)=>{const d=city?.deck(X,Z,Y)??places.deck(X,Z);return d!==null&&d!==undefined&&d<=Y?d:null;},paved=(X,Z)=>strip(X,Z)||strips.some(q=>{const x=X-q.X,z=Z-q.Z,u=x*q.ux+z*q.uz;return u>-3&&u<q.l+3&&Math.abs(-x*q.uz+z*q.ux)<q.w+2;})||!!city?.paved(X,Z);
 const world={own:()=>false,street:t=>({male:{x:-2221-datum.X,z:1650-datum.Z,yaw:0},hulhumale:{x:1396-datum.X,z:-1673-datum.Z,yaw:0}})[t]||null,
  surface(x,z,y,step=.6){const X=x+datum.X,Z=z+datum.Z,g=W.at(X,Z),d=stand(X,Z,y+datum.Y+step),land=g.sd>0&&g.y>.05;if(d!==null&&(!land||d>g.y))return{y:d-datum.Y,water:false,surface:'Paved'};return land?{y:g.y-datum.Y,water:false,surface:paved(X,Z)?'Paved':'Terrain'}:{y:-datum.Y,water:true};},
  solid(x,z,y){const X=x+datum.X,Y=y+datum.Y,Z=z+datum.Z;return !!city?.hit(X,Y,Z)||places.hit(X,Y,Z)||W.solids.hit(X,Y,Z)==='house';},
  trunk(x,z,r){let b=null;for(const p of W.trees.plants(x+datum.X-O.X,z+datum.Z-O.Z,r+1)){const dx=p.x+datum.X-datum.X-(x+datum.X-O.X),dz=p.z-(z+datum.Z-O.Z),d=Math.hypot(dx,dz);if(d<r&&(!b||d<b[2]))b=[dx,dz,d];}return b;}};
 // Funadhoo's own street lamps, first lit when somebody comes near on an evening
 let lit=0;const evening=()=>{const on=U.uNight.value>.02;if(lit&&lit!==1){lit.visible=on;return;}if(!on||lit||Math.hypot(W.view.X+26750,W.view.Z+217200)>16000)return;lit=1;json('own/data/home/town.json').then(j=>{const m=new T.Points(dots(j.lamps,O,(x,z)=>W.at(x,z).y),lampMat(U));m.renderOrder=1.7;m.userData.at=1;W.scene.add(m);lit=m;}).catch(()=>{lit=0;});};
 // wakes of whatever moves on the water: each says where it is, and is forgotten when it no longer does
 const trails=new Map(),sea={height:(X,Z)=>W.height(X,Z),wake({X,Z,hdg,spd,width=2,id}){let m=trails.get(id);if(!m){trails.set(id,m={});W.movers.add(m);}Object.assign(m,{X,Z,hdg,vx:Math.sin(hdg)*spd,vz:-Math.cos(hdg)*spd,len:width*2.6,wid:width,t:performance.now()});},splash(){},tidy(){const t=performance.now();for(const [k,m] of trails)if(t-m.t>400){W.movers.delete(m);trails.delete(k);}}};
 const wx={preset:'fair',hour:10.5,windFrom:Math.PI/3,windSpd:5,hs:.35,rain:0,night:0},ctx={get city(){return city;},places,W,THREE:T,renderer:R,scene:W.scene,cam:W.cam,U,org:O,P:{},wx,chart,sites,site:c=>sites.find(s=>s.id===c),focus:{},ac:{},view:{},resize:()=>W.size(),on(k,f){(heard.get(k)||heard.set(k,[]).get(k)).push(f);},emit(k,v){for(const f of heard.get(k)||[])f(v);},load:{asked:0,done:0,bytes:0,list:[]},game:{phase:'menu'},
  moored:(X,Z,r)=>[...places.moored(X,Z,r),...city?.moored(X,Z,r)||[]],m:{sky:{set(){},wind:(X,Y,Z,v)=>v.set(-Math.sin(wx.windFrom)*wx.windSpd,0,Math.cos(wx.windFrom)*wx.windSpd)},sea,velana,isles:{life}},q:{tier:0}};
 {const c=Object.create(stage.ctx,{json:{value:p=>fetch(A(p)).then(r=>r.json())},bin:{value:p=>fetch(A(p)).then(r=>r.arrayBuffer())},on:{value:(k,f)=>k==='org'&&W.moved.push(f)},wx:{value:wx},chart:{value:{at:(X,Z,q)=>{chart.at(X,Z,q);return q;},need:chart.need}},m:{value:{...stage.ctx.m,sky:ctx.m.sky}}});life.kites=kitesurfers(c);}
 const rain=createRain({U,scene:W.scene,cam:W.cam,emit:ctx.emit});let wetting=0;
 const alive=dt=>{stage.wind.from=wx.windFrom;stage.wind.ms=wx.windSpd;stage.before(dt);life.kites(dt);if(!life.busy&&!life.herd&&W.view.Y<160&&ctx.game.phase==='flight'){life.busy=true;import('../own/sealife.js').then(m=>m.createSeaDrawing(stage.ctx,W)).then(l=>{life.herd=l;l.life.setMonth(new Date().getMonth());}).catch(e=>console.warn('No animals',e));}if(life.herd&&W.view.Y<420)life.herd.step(dt,stage.others());stage.after(life.kites);};
 // ---------- light
 W.scene.fog=new T.FogExp2(0xffffff,1/26000);const lum=v=>v.x*.2126+v.y*.7152+v.z*.0722,flat=new Map();let scan=0,saved=[];
 const isFlat=m=>m&&m.color&&(m.isMeshBasicMaterial||m.isSpriteMaterial||m.isPointsMaterial||m.isLineBasicMaterial)&&m.blending!==T.AdditiveBlending;
 const before=scene=>{saved=[];const s=U.uSunC.value,a=U.uAmb.value,day=Math.max(U.uSun.value.y,0);
  for(const o of scene.children){if(o.isHemisphereLight){saved.push([o,o.intensity,o.color.clone(),null,o.groundColor.clone()]);o.color.setRGB(0,0,0);o.groundColor.setRGB(s.x*.14,s.y*.21,s.z*.20);o.intensity=Math.PI;}
   else if(o.isAmbientLight){saved.push([o,o.intensity]);o.intensity=0;}
   else if(o.isDirectionalLight){saved.push([o,o.intensity,o.color.clone(),o.position.clone()]);o.color.setRGB(s.x*.84,s.y*.84,s.z*.84);o.intensity=Math.PI;o.position.copy(o.target.position).addScaledVector(U.uSun.value,300);o.updateMatrixWorld();}}
  if(!(scan++%90)){flat.clear();scene.traverse(o=>{for(const m of [].concat(o.material||[]))if(isFlat(m)&&!flat.has(m))flat.set(m,new T.Color());});}
  const white=Math.min(6,lum(s)*day*.62+lum(a)+.1);for(const [m,c] of flat){c.copy(m.color);m.color.multiplyScalar(white);}
  W.scene.environment=U.tEnv.value;W.scene.environmentIntensity=1.1;W.scene.fog.color.setRGB(U.uHor.value.x,U.uHor.value.y,U.uHor.value.z);W.scene.fog.density=(1+U.uMist.value*9)/(26000+26*W.view.Y);R.toneMappingExposure=U.uExpo.value;};
 const after=()=>{for(const [o,i,c,p,g] of saved){o.intensity=i;if(c)o.color.copy(c);if(g)o.groundColor.copy(g);if(p){o.position.copy(p);o.updateMatrixWorld();}}for(const [m,c] of flat)m.color.copy(c);};
 // ---------- the shadow of the plane, laid flat on ground or water
 const uG={value:0},uK={value:1},dark=new T.ShaderMaterial({uniforms:{uSun:U.uSun,uG,uK},side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-4,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,stencilWrite:true,stencilRef:4,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp,
  vertexShader:'uniform vec3 uSun;uniform float uG;void main(){vec4 w=modelMatrix*vec4(position,1.);float up=max(w.y-uG,0.);w.xz-=uSun.xz/max(uSun.y,.2)*up;w.y=uG+.075+distance(cameraPosition,w.xyz)*.0016;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:'precision highp float;uniform vec3 uSun;uniform float uK;void main(){gl_FragColor=vec4(mix(vec3(1.),vec3(.5,.58,.64),smoothstep(.05,.2,uSun.y)*uK),1.);}'}),shadowScene=new T.Scene();shadowScene.overrideMaterial=dark;shadowScene.matrixWorldAutoUpdate=false;
 // only what is solid throws it: no light beams, glass, propeller discs or soft contact shades
 const SOLID=9,marked=new WeakSet(),mark=root=>{root.traverse(o=>{if(!o.isMesh||marked.has(o))return;marked.add(o);const m=[].concat(o.material)[0];if(m&&m.visible!==false&&!m.transparent&&!m.isMeshBasicMaterial&&!m.isShaderMaterial&&m.blending!==T.AdditiveBlending)o.layers.enable(SOLID);});};let marking=0;
 // the map one flies by: the whole country at 320 m a dot, and squares of 5 km at 10 m a dot where one is close
 const atlas=async()=>{const all=await createImageBitmap(await fetch(new URL('../own/data/mv/whole.webp',import.meta.url)).then(r=>r.blob())),c={X0:-122880,Z0:-368640,mpp:320,nx:all.width,nz:all.height},paint=(d,w,h)=>{const q=Object.assign(document.createElement('canvas'),{width:w,height:h});q.getContext('2d').putImageData(new ImageData(d,w,h),0,0);return q;},A={on:new Set(),tiles:new Map(),sea:'rgb(12,62,92)',release(){for(const t of A.tiles.values())t.width=0;A.tiles.clear();},
   draw(x,w,h,X0,Z0,s,k){x.setTransform(k,0,0,k,0,0);x.fillStyle=A.sea;x.fillRect(0,0,w,h);x.imageSmoothingEnabled=true;x.drawImage(all,(c.X0-X0)*s,(c.Z0-Z0)*s,c.nx*c.mpp*s,c.nz*c.mpp*s);let more=false;
    if(s*k>1/60){const S=5120;for(let j=Math.floor(Z0/S);j<=Math.floor((Z0+h/s)/S);j++)for(let i=Math.floor(X0/S);i<=Math.floor((X0+w/s)/S);i++){const id=i+'_'+j;let t=A.tiles.get(id);if(!t){const q=W.sheet(i,j);if(q===undefined){more=true;continue;}if(!q)continue;t=paint(q.data,q.n,q.n);A.tiles.set(id,t);if(A.tiles.size>8){const o=A.tiles.keys().next().value;A.tiles.get(o).width=0;A.tiles.delete(o);}}x.drawImage(t,(i*S-X0)*s,(j*S-Z0)*s,S*s+.6,S*s+.6);}}return more;}};return A;};
 const e=new T.Euler(),v=new T.Vector3();let day='',calls=0,drawn=0;
 const move=async()=>{arriving=true;try{await Promise.race([W.arrive(),new Promise(r=>setTimeout(r,20000))]);}finally{arriving=false;}};
 const frame=(scene,camera)=>{const p=toWorld(camera.position.x,camera.position.y,camera.position.z,datum);e.setFromQuaternion(camera.quaternion,'YXZ');W.look({X:p.X,Y:p.Y,Z:p.Z,yaw:-e.y,pitch:e.x,roll:e.z,fov:camera.fov});return p;};
 return {settled,world,picture:async()=>atlas(),ctx,renderer:R,datum,waterStart:{x:578-datum.X,y:datum.Z+833},waterDock:{x:581-datum.X,y:datum.Z+187},get arriving(){return arriving;},lanes:()=>sites.flatMap(t=>t.lanes.map(l=>({name:t.name,X:l.X-datum.X,Y:datum.Z-l.Z,hdg:l.hdg*180/Math.PI,len:l.len}))),trial:true,own:W,
  airports:regionalAirports(runways,datum,seats),places:worldSites(sites,datum),
  ground(x,z){const X=x+datum.X,Z=z+datum.Z,g=W.at(X,Z);if(g.sd<=-128&&g.y<-59)return null;return g.sd>0&&g.y>.05?{y:g.y-datum.Y,water:false,surface:paved(X,Z)?'Paved':'Terrain'}:{y:-datum.Y,water:true};},
  quality(scale){W.sharpness(cap(scale,.55,1.15)**2*(LEANPX/1.75e6));},
  render({scene,camera,dt,flight,env,aircraft=null,hide=[],started=false}){
   const p=frame(scene,camera);if(started&&Math.hypot(p.X-seen[0],p.Z-seen[1])>2500&&!arriving)move();if(started||!arriving)seen=[p.X,p.Z];
   if(env){wx.hour=env.hour;wx.windSpd=(env.windKt||0)*.514444;wx.windFrom=(env.windFrom||0)*Math.PI/180;wx.night=env.night||0;const k=[Math.round(env.hour*20),env.clouds,env.weather?.mode,env.windKt,env.windFrom].join();if(k!==day){day=k;const west=cap(.5-Math.sin(wx.windFrom)*.7,0,1),wet=/rain|storm/.test(env.weather?.mode||''),ms=Math.max(1,wx.windSpd);W.setWind({from:wx.windFrom,ms});
    // clouds and swell as in the kite game: the month's, with the wind's share
    W.setClouds(cap(wet?(env.weather.mode==='storm'?1:.86):({clear:.05,few:.27,scattered:.42+.2*west,broken:.72})[env.clouds]??.42,0,1));W.setSwell(seaOf(new Date().getMonth(),{knots:env.windKt||0,from:wx.windFrom}));W.setSun(env.hour);if(wet)U.uDusk.value*=.25;}}
   {const s=flight?.vel?Math.hypot(flight.vel.x,flight.vel.z):0,k=started&&s>28?Math.min(960,s*13):0,q=1-Math.exp(-(dt||0)*.8),V=W.view;V.ax=(V.ax||0)+((k?flight.vel.x/s*k:0)-(V.ax||0))*q;V.az=(V.az||0)+((k?flight.vel.z/s*k:0)-(V.az||0))*q;}
   // near as far out as the plane allows: there is no reversed depth in this world
   let near=cap(p.Y*.12,.12,20);if(aircraft){v.copy(camera.position).sub(aircraft.position);near=Math.min(near,cap((v.length()-22)*.5,.1,20));}else near=Math.min(near,.25);W.view.near=near;
   R.outputColorSpace=T.LinearSRGBColorSpace;R.toneMapping=T.CustomToneMapping;
   const kept=[],airport=hide[1];for(const o of hide)if(o&&o!==airport){kept.push([o,o.visible]);o.visible=false;}const at=scene.position.clone(),parent=scene.parent;
   try{scene.position.set(datum.X-O.X,datum.Y,datum.Z-O.Z);W.free=true;W.scene.add(scene);W.free=false;scene.updateMatrixWorld(true);before(scene);places.update(W.cam.position);city?.update(W.cam.position);grass.update(W.cam.position,dt||.02);evening();sea.tidy();alive(cap(dt||0,0,.05));{const m=env?.weather?.mode,d=cap(dt||0,0,.05);rain.update(d,m==='storm'?1:m==='rain'?.7:0,m==='storm'&&started,wx.windSpd,wx.windFrom);U.uMist.value=rain.rain*(m==='storm'?.62:.4);wetting=cap(wetting+(rain.rain>.1?d/9:-d/70),0,1);U.uWet.value=wetting;}const ex=U.uExpo.value;U.uExpo.value=ex*(1+rain.flash*1.5);ctx.game.phase=started?'flight':'menu';R.autoClear=false;W.render(cap(dt||0,0,.05));calls=R.info.render.calls;U.uExpo.value=ex;
    if(aircraft&&U.uSun.value.y>.05){const X=aircraft.position.x+datum.X,Z=aircraft.position.z+datum.Z,g=W.at(X,Z);uG.value=Math.max(g.y,0);const up=aircraft.position.y+datum.Y-uG.value;uK.value=cap(1-(up-25)/150,0,1);if(uK.value>.02){if(!(marking++%60)||marked.last!==aircraft){mark(aircraft);marked.last=aircraft;}const l=W.cam.layers.mask;W.cam.layers.set(SOLID);shadowScene.children=[aircraft];R.render(shadowScene,W.cam);shadowScene.children=[];W.cam.layers.mask=l;}}drawn++;
   }finally{after();W.scene.remove(scene);if(parent)parent.add(scene);scene.position.copy(at);scene.updateMatrixWorld(true);for(const [o,q] of kept)o.visible=q;R.setRenderTarget(null);}},
  async prepare({scene,camera,hide=[]}){if(!R.compileAsync)return;const kept=[];for(const o of hide)if(o){kept.push([o,o.visible]);o.visible=false;}const parent=scene.parent;let ready;R.outputColorSpace=T.LinearSRGBColorSpace;R.toneMapping=T.CustomToneMapping;
   try{W.free=true;W.scene.add(scene);W.free=false;before(scene);const seen=[];W.scene.traverseVisible(o=>{if(o.material)seen.push(o);});ready=R.compileAsync({traverse:f=>seen.forEach(f),traverseVisible(){}},W.cam,W.scene);}finally{after();W.scene.remove(scene);if(parent)parent.add(scene);for(const [o,q] of kept)o.visible=q;}
   await Promise.race([ready,new Promise(r=>setTimeout(r,15000))]);},
  shade(){},stats:()=>({drawn,calls,...W.stats()})};
}
const LEANPX=1.18e6;
