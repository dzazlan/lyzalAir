import assert from 'node:assert/strict';import {stepBack,BACK_TOP} from './handling.js';
// backwards: the speed never jumps and never turns round by itself (a plane at 8 m/s backwards used to shoot off forwards)
const s={reverse:1.2,brake:2.8,acceleration:3},dt=1/60;
const go=(u,input,thr,t,top=0)=>{for(let k=0;k<t/dt;k++){const n=stepBack(u,input,thr,s,dt);assert.ok(Math.abs(n-u)<.1,`jump ${u} -> ${n}`);assert.ok(n<=0&&n>=-BACK_TOP-1e-6,String(n));u=n;}return u;};
for(const thr of [.1,.6,1])assert.ok(go(0,{reverse:true},thr,200)<=-BACK_TOP+1e-6);
assert.equal(go(-8,{reverse:true},0,60),0,'lever closed: rolls to a stop');
assert.equal(go(-8,{reverse:true,brake:1},.6,5),0,'the brake stops it');
assert.equal(go(-8,{reverse:false},0,60),0,'reverse off: rolls to a stop');
assert.equal(go(-8,{reverse:false},1,10),0,'power forwards slows it first');
console.log('backwards ok');
