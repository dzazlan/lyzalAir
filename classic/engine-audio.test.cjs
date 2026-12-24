const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/engine_audio.js','utf8');
const scope={Math,Float32Array,WeakMap,setTimeout:(f)=>f()};
vm.runInNewContext(source+'\nthis.api={EngineSound,ENGINE_PRESETS,AIRCRAFT_SOUND,REAL_ENGINE_SPECS}',scope);
const {EngineSound,ENGINE_PRESETS,AIRCRAFT_SOUND,REAL_ENGINE_SPECS}=scope.api;
assert.equal(Object.keys(AIRCRAFT_SOUND).length,12);assert.equal(new Set(Object.values(AIRCRAFT_SOUND)).size,12);
function param(value=0){return {value,setTargetAtTime(v){assert.ok(Number.isFinite(v));this.value=v;},cancelScheduledValues(){}}}
function node(){return {gain:param(),frequency:param(),detune:param(),Q:param(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),playbackRate:param(),connect(){},disconnect(){},start(){},stop(){},setPeriodicWave(){}};}
let buffers=0;
const ctx={sampleRate:8000,currentTime:0,destination:node(),createGain:node,createOscillator:node,createDynamicsCompressor:node,createBiquadFilter:node,createBufferSource:node,createPeriodicWave(){return{}},createBuffer(ch,len){buffers++;return {getChannelData(){return new Float32Array(len)}}}};
for(const [aircraft,id] of Object.entries(AIRCRAFT_SOUND)){
 const spec=REAL_ENGINE_SPECS[id],eng=new EngineSound(ctx,id,ctx.destination);
 assert.equal(eng.voices.length,spec.engines);assert.ok(ENGINE_PRESETS[id].name.includes('·'));
 eng.start();eng.setSpool(1);eng.setFlightState({ground:true,speed:0});eng.setThrottle(1);
 assert.ok(Math.abs(eng.bladeFrequency-spec.blades*spec.rpm[1]/60)<1e-6);
 const full=eng.bladeFrequency;eng.setSpool(.3);eng.setThrottle(.2);assert.ok(eng.bladeFrequency<full*.5);
 eng.setSpool(1);eng.setFlightState({ground:false,reverse:true,speed:50,damage:{engineL:1,engineR:0}});eng.setThrottle(.6);
 assert.equal(eng.voiceGains[0].gain.value,0);assert.ok(eng.voiceGains.at(-1).gain.value>0);
 eng.setFlightState({ground:false,reverse:false,speed:50,damage:{}});eng.setThrottle(0);const idle=eng.coreG.gain.value,idleHz=eng.bladeFrequency;
 eng.setThrottle(1);assert.ok(eng.coreG.gain.value>idle*4);assert.ok(eng.bladeFrequency>idleHz);
 eng.stop(.01);console.log(aircraft,id,'max blade/fan pass',full.toFixed(1),'Hz');
}
assert.equal(buffers,2,'noise buffers reused across all engines');
