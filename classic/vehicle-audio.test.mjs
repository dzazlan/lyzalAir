import assert from 'node:assert/strict';
import {VehicleAudio,vehicleSoundState,vehicleSoundProfile} from './vehicle-audio.js';
const rides=[
 ['car',{label:'Sedan'}],['sport',{label:'Roadster'}],['van',{label:'Crew Van'}],
 ['heavy',{label:'Bus',len:12}],['outboard',{boat:true,label:'Speedboat'}],
 ['dhoni',{boat:true,label:'Dhoni'}],['marine',{boat:true,label:'Safari boat'}]
];
for(const [key,c] of rides){
 assert.equal(vehicleSoundProfile(c),key);
 const v={...c,gb:{top:20}},idle=vehicleSoundState({...v,rpm:.12,speed:0},0),cruise=vehicleSoundState({...v,rpm:.7,speed:12},.4),full=vehicleSoundState({...v,rpm:1,speed:20},1),coast=vehicleSoundState({...v,rpm:1,speed:20},0);
 assert.ok(idle.hz<cruise.hz&&cruise.hz<full.hz);
 assert.ok(idle.level<cruise.level&&cruise.level<full.level);
 assert.ok(coast.level<full.level&&coast.level>0);
 assert.ok(idle.wash===0&&cruise.wash>0&&cruise.wash<full.wash);
 assert.ok(full.level<=.26&&full.cut<=1500);
 for(const n of Object.values(vehicleSoundState({...v,rpm:NaN,speed:NaN},NaN)))if(typeof n==='number')assert.ok(Number.isFinite(n));
}
class Param{constructor(){this.value=0;this.calls=0;}cancelScheduledValues(){}setTargetAtTime(x){assert.ok(Number.isFinite(x));this.value=x;this.calls++;}}
class Node{constructor(){this.gain=new Param;this.frequency=new Param;this.Q=new Param;}connect(){}disconnect(){this.disconnected=true;}start(){this.running=true;}stop(){this.running=false;if(this.onended)this.onended();}setPeriodicWave(w){assert.ok(w);}}
class Context{constructor(){this.sampleRate=44100;this.currentTime=0;this.buffers=0;}
 createGain(){return new Node}createOscillator(){return new Node}createBiquadFilter(){return new Node}createBufferSource(){return new Node}
 createBuffer(_,n){this.buffers++;const d=new Float32Array(n);return {getChannelData:()=>d};}
 createPeriodicWave(a,b){assert.equal(a.length,b.length);return {a,b};}}
const A=new Context(),dest=new Node,c={label:'Crew Van',rpm:.2};
const voice=new VehicleAudio(A,dest,c);voice.update(c,.4);assert.ok(voice.out.gain.value>0);
const old=voice.out.gain.calls;A.currentTime=.01;voice.update(c,1);assert.equal(voice.out.gain.calls,old);
A.currentTime=.06;voice.update({...c,rpm:1,speed:20},1);assert.ok(voice.out.gain.calls>old);
voice.silence();assert.equal(voice.out.gain.value,0);voice.update(c,.3);assert.ok(voice.out.gain.value>0);
voice.dispose();assert.ok(voice.dead&&voice.osc.disconnected&&!voice.noise.running);voice.update(c,1);assert.equal(voice.out.gain.value,0);
const next=new VehicleAudio(A,dest,{boat:true,label:'Dhoni'});assert.equal(A.buffers,1);next.dispose();
console.log('Passed: 7 vehicle profiles, throttle/RPM/speed response, NaN safety, update rate limit, mute/resume, disposal, shared noise buffer.');
