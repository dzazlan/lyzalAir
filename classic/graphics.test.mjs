import assert from 'node:assert/strict';
import {PROFILES,pixelRatio,RenderBudget,targetFPS} from './graphics.js';
for(const p of Object.values(PROFILES)){
 for(const [w,h] of [[1180,820],[820,1180],[1366,1024],[1920,1080]]){
   const r=pixelRatio(p,w,h,2,1,true);
   assert.ok(r<=2);
   assert.ok(w*h*r*r<=Math.min(p.pixels,1800000)+1);
   assert.ok(pixelRatio(p,w,h,2,.55,true)<=r);
   assert.ok(pixelRatio(p,w,h,2,.55,true)>=Math.min(1,r)-1e-9);
 }
}
for(const hz of [60,90,120]){
 const b=new RenderBudget(); let frames=0;
 for(let i=1;i<=hz*10;i++)if(b.due(i*1000/hz,30))frames++;
 assert.ok(Math.abs(frames-300)<=1, hz+': '+frames);
}
const b=new RenderBudget();
for(let t=50;t<16000;t+=50)b.sample(t,30);
assert.equal(b.scale,.55);
for(let t=16000;t<230000;t+=1000/30)b.sample(t,30);
assert.equal(b.scale,1);
b.sample(300000,30);
assert.equal(b.scale,1);
b.reset();assert.equal(b.frames,0);assert.equal(b.scale,1);
assert.equal(targetFPS(PROFILES.high,true),30);
assert.equal(targetFPS(PROFILES.ultra,true),30);
assert.equal(targetFPS(PROFILES.low,true),30);
assert.equal(targetFPS(PROFILES.high,false),60);
for(let t=50;t<17000;t+=50){b.sample(t,60);b.observeCadence(50,60,true);}
assert.equal(b.target(60,true),30,'sustained tablet overload falls back to 30 FPS');
b.reset();assert.equal(b.target(60,true),60);
console.log('Graphics: pixel budgets, 30 FPS cadence, sustained overload, recovery, and background gap passed.');
