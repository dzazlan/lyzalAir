// Exercise the actual flight integrator from index.html with a flat runway and
// deterministic weather (no renderer or DOM necessary), plus shared tuning.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from './lib/three.module.min.js';
import * as H from './handling.js';
import {ORIGINAL} from './original-fleet.js';
import * as F from './flight.js';
import * as T from './ground-roll.js';
import * as W from './water.js';
import * as B from './belly.js';
import * as D from './damage.js';
import {impulseAt} from './wreck.js';
const src=fs.readFileSync('index.html','utf8');
const block=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const fleet={...Function('ORIGINAL','return ('+block('const FLEET = {','const FLEET_MODELS').replace('const FLEET = ','').trim().replace(/;$/,'')+')')(ORIGINAL)};
const s={...fleet['ATR72-600']},G=9.81,RHO=1.225,KT=1.94384,D2R=Math.PI/180,dt=1/H.STEP_HZ;
s.handling=H.profile(s,'ATR72-600');
const vec=()=>new THREE.Vector3(),quat=()=>new THREE.Quaternion();
const st={},ac={spec:s,noseZ:13.5,gearH:2.4,bellyProfile:{height:1.2,engineContacts:[],props:[]},root:new THREE.Group()};
let touchdown=null;
const ctx={THREE,G,RHO,KT,D2R,FT:3.28084,WATER_Y:-1.78,st,ac,
 fwd:vec(),up:vec(),left:vec(),tmp:vec(),tmp2:vec(),qi:quat(),WIND:vec(),fx:null,SEA:{uTime:{value:0}},MISSIONS:null,
 assist:true,invert:false,landingCompression:0,weather:{wind:0},...H,...F,...T,...W,...B,...D,impulseAt,
 weatherGrip:()=>1,enginePower:()=>1,fireLiftLoss:()=>0,onFloats:()=>false,
 freshOriginal:()=>({}),stepOriginal:()=>({lift:1,lifted:false,stall:40,grip:1,flat:0,vertical:0}),originalLanding:()=>({gear:0,wing:0,tip:0,full:0,healthLoss:0}),
 groundAt:()=>({y:0,water:false,surface:'Runway'}),toast:()=>{},strikePropellers:()=>{},
 damagePart:(p,k,a)=>{if(a>0)p.damage[k]=Math.min(1,p.damage[k]+a);},
 startImpact:()=>{},crash:msg=>{st.crashed=true;touchdown={msg,sink:-st.vel.y,speed:st.vel.length(),pitch:Math.asin(ctx.fwd.y),gear:st.gear};},
 setGear:down=>{st.gear=down;},apApproach:()=>null,navInfo:()=>({brg:0})};
const code=block('function damageState(','function componentAt(')+'\n'+block('function physics(','function animateSurfaces(');
const run=Function('ctx','with(ctx){'+code+';return physics;}')(ctx);
const input={x:0,y:0,rud:0,brake:false};
function reset({speed=0,height=ac.gearH,ground=true,pitch=0,bank=0,thr=0,gear=true,flaps=0}={}){
 Object.assign(st,{pos:new THREE.Vector3(0,height,0),vel:new THREE.Vector3(0,0,speed),q:quat().setFromEuler(new THREE.Euler(-pitch,0,bank,'YXZ')),w:vec(),thr,flaps,gear,ground,yaw:0,pitch,eng:{n:0,rev:0},engOff:false,vs:0,agl:height-ac.gearH,ap:false,crashed:false,rev:false,overspeed:0,speedBuffet:0,thHold:undefined,stall:false,water:false,buffet:0,separation:0,bellySlide:false,speedbrake:false,t:0,skid:0,rollout:null,app:null,abActive:false});
 ac.damage={nose:0,wingL:0,wingR:0,engineL:0,engineR:0,gear:0,tail:0,body:0};touchdown=null;
}
function step(seconds,fn=()=>input){for(let i=0;i<seconds*H.STEP_HZ&&!st.crashed;i++)run(dt,fn(i*dt));}
reset({thr:1,flaps:1});let t=0;
while(st.ground&&!st.crashed&&t<40){run(dt,{...input,y:1});t+=dt;}
const takeoff={seconds:t,metres:st.pos.z,kmh:st.vel.length()*3.6};console.log('takeoff',takeoff);assert.ok(!st.ground&&!st.crashed);assert.ok(takeoff.kmh>=193&&takeoff.kmh<=236);assert.ok(t>=15&&t<=30);assert.ok(takeoff.metres>=400&&takeoff.metres<=950);
reset({speed:140,height:3000,ground:false,thr:1,gear:false});
st.eng.n=1;st.ap=true;st.apAlt=st.pos.y*3.28084+1.78*3.28084;st.apSpd=600/1.852;st.apHdg=180;
step(180);console.log('cruise',st.vel.length()*3.6,st.pos.y,st.thr,st.crashed);assert.ok(!st.crashed);assert.ok(Math.abs(st.vel.length()*3.6-570)<18);
reset({speed:90,height:2000,ground:false,thr:.65,gear:false,bank:15*D2R});
step(6);const bank=Math.asin(new THREE.Vector3(1,0,0).applyQuaternion(st.q).y)/D2R;console.log('bank after release',bank);assert.ok(Math.abs(bank)<3);
reset({speed:65,height:3500,ground:false,thr:0,gear:false,pitch:12*D2R});
let sawStall=false;for(let i=0;i<35*H.STEP_HZ&&!st.crashed;i++){run(dt,{...input,y:1});if(st.stall){sawStall=true;break;}}console.log('stall held',st.ias,st.stall,st.vs,st.pos.y,st.q.toArray());assert.ok(sawStall);
st.thr=0;step(25);console.log('recovery',st.ias,st.stall,st.vs,st.pos.y);assert.ok(!st.crashed&&!st.stall&&st.ias>50);
reset({speed:75,height:80,ground:false,pitch:-35*D2R,gear:true,thr:0});st.vel.set(0,-45,62);
step(4,()=>({...input,y:-1}));console.log('impact',touchdown);assert.ok(st.crashed&&touchdown&&touchdown.sink>10&&Number.isFinite(touchdown.pitch));
assert.ok(H.controlCurve(.25,.9)<.1);assert.equal(H.controlCurve(1,.9),1);
for(const hz of [30,60,120]){const f={x:0,y:0,rud:0};for(let i=0;i<hz;i++)H.filterControls(f,{x:.5,y:.5,rud:0},'smooth',1/hz);assert.ok(Math.abs(f.x-H.controlCurve(.5,.9))<.001);}
const failed={speed:85,alt:3000,heading:0,track:0,pitch:0,bank:0,climb:0,rollV:0,pitchV:0,throttle:.8,grounded:false};for(let i=0;i<300;i++)H.stepFlight(failed,{roll:0,pitch:0,yaw:0,assist:true,throttle:.8,lostWing:true,wingBias:-1},s.handling,dt);assert.ok(failed.climb<-.8&&Math.abs(failed.bank)>.1);
const hp=s.handling;assert.equal(H.speedState(hp,hp.breakSpeed+10,false,0,2,.02).fail,true);
assert.equal(H.speedState(hp,hp.top*.65,true,0,0,dt).warning,'GEAR SPEED');
assert.ok(src.includes('flightStickZone')&&src.includes("['chase','fixed','cockpit','wing','tail','belly','orbit','flyby','tower']"));
console.log('Phase 1 actual-integrator scenarios and input/overspeed cases passed.');
