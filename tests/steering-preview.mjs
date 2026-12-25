import assert from 'node:assert/strict';
import {steerInput,steerLock} from '../classic/aircraft-preview-steering.js';
let v=0;for(let i=0;i<90;i++)v=steerInput(v,.1,1/30);assert.equal(v,0);
for(let i=0;i<60;i++)v=steerInput(v,.4,1/30);assert(v<0&&v>-.2);
for(let i=0;i<30;i++)v=steerInput(v,1,1/30);assert(v<-.99);
for(let i=0;i<12;i++)v=steerInput(v,0,1/30);assert.equal(v,0);
assert(steerLock(0)>steerLock(10)&&steerLock(10)>steerLock(26));assert.equal(steerLock(-20),steerLock(20));
let a=0,b=0;for(let i=0;i<30;i++)a=steerInput(a,.8,1/30);for(let i=0;i<60;i++)b=steerInput(b,.8,1/60);assert(Math.abs(a-b)<1e-8);
console.log('Steering deadzone, progressive turns, return to centre and 30/60fps consistency passed');
