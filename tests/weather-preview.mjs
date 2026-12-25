import assert from 'node:assert/strict';
import {createWeather,stepWeather,weatherGrip,fleetTracker,WEATHER} from '../classic/weather-preview-state.js';
const w=createWeather('invalid');assert.equal(w.mode,'dry');assert.equal(weatherGrip(w),1);
for(const mode of ['rain','storm','snow','dry']){
 w.mode=mode;for(let i=0;i<2400;i++)stepWeather(w,1/30);
 assert(Math.abs(w.wet-WEATHER[mode].wet)<.001);
 assert(Math.abs(w.snow-WEATHER[mode].snow)<.001);
 assert.equal(weatherGrip(w,true),1);assert(weatherGrip(w)>=.45&&weatherGrip(w)<=1);
 if(mode==='rain')assert(weatherGrip(w)<.85);
 if(mode==='snow')assert(weatherGrip(w)<.55);
}
assert(weatherGrip(w)>.999);
let saves=[];const tracker=fleetTracker([null,{id:'bad',X:NaN}],x=>saves.push(x));
tracker.update({id:'A320',X:400,Y:-100,hdg:90,status:'parked'});tracker.save();tracker.save();
assert.equal(saves.length,1);assert.equal(tracker.get('A320').X,400);
tracker.update({id:'A320',X:400.1,Y:-100,hdg:90,status:'parked'});tracker.save();assert.equal(saves.length,1);
tracker.update({id:'A320',X:500,Y:200,hdg:100,status:'airborne'});tracker.save();assert.equal(saves.length,2);
const reloaded=fleetTracker(saves.at(-1),()=>{});assert.equal(reloaded.get('A320').status,'airborne');
tracker.prune(new Set());tracker.save();assert.equal(saves.at(-1).length,0);
console.log('Weather: dry/rain/storm/snow transitions, bounded grip, water unaffected. Fleet: invalid input, throttled persistence, parked and airborne data, removal.');
