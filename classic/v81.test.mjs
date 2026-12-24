import assert from 'node:assert/strict';
import {runwayAhead,landingAdvice} from './landing-help.js';
import {damageLines,crashTip} from './crash-card.js';
import {ilsDev} from './flight.js';
const D=Math.PI/180,north={name:'N',hdg:0,aimX:0,aimY:0,aimY3:0},south={name:'S',hdg:180,aimX:0,aimY:2000,aimY3:0};
const f=o=>({along:3000,cross:0,turn:0,above:0,agl:157,kt:130,vref:130,gear:true,flaps:3,sink:3,...o});
assert.equal(runwayAhead([north,south],0,-5000,0,ilsDev).ils.name,'N');
assert.equal(runwayAhead([north,south],0,7000,Math.PI,ilsDev).ils.name,'S');
assert.equal(runwayAhead([north,south],0,-5000,Math.PI,ilsDev),null); // flying away
assert.equal(runwayAhead([north,south],9000,-3000,0,ilsDev),null);    // far to the side
assert.match(landingAdvice(f({cross:400})).text,/left/);assert.match(landingAdvice(f({cross:-400})).text,/right/);
assert.ok(landingAdvice(f({cross:400})).x<0);                          // needle points to the runway
assert.match(landingAdvice(f({cross:250,turn:-20*D})).text,/right path|Steer right/); // already turning back
assert.match(landingAdvice(f({above:200})).text,/high/);assert.match(landingAdvice(f({above:-120})).text,/low/);
assert.equal(landingAdvice(f({gear:false})).level,'warn');assert.match(landingAdvice(f({kt:180})).text,/fast/);assert.match(landingAdvice(f({kt:100})).text,/slow/);
assert.match(landingAdvice(f({agl:5,along:0})).text,/Throttle to zero/);assert.equal(landingAdvice(f()).level,'good');
const l=damageLines({nose:.3,wingL:1,tail:.01});assert.deepEqual(l.map(x=>x.text),['Left wing broken','Nose damaged 30%']);
assert.match(crashTip({water:true,sea:false,msg:''})[1],/runway/);assert.match(crashTip({gearUp:true,msg:''})[1],/GEAR/);
console.log('8.1: runway choice, landing advice, damage list and crash tips passed.');
