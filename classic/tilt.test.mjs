import assert from 'node:assert/strict';import {stepTilt,leverRate,wingSpeed,toSpot} from './tilt.js';import {profile} from './handling.js';
const s=profile({vs0:90,vr:92,span:14,roll:55,m:18000},'Tiltrotor'),dt=1/60;
const M=()=>({tilt:1,goal:1,u:0,w:0,vy:0,heading:0,bank:0,pitch:0,agl:0,grounded:true}),I=o=>({roll:0,pull:0,yaw:0,lever:.5,power:1,...o});
const run=(m,i,sec,each)=>{let r;for(let t=0;t<sec;t+=dt){r=stepTilt(m,typeof i==='function'?i(m):i,s,dt);m.agl=m.grounded?0:Math.max(0,m.agl+m.vy*dt);each?.(m,t);if(r.plane)return t}return null};
const m=M();run(m,I(),3);assert.ok(m.grounded,'the middle of the lever does not lift');run(m,I({lever:.9}),8);assert.ok(!m.grounded&&m.agl>20);
run(m,I(),4);const h=m.agl;run(m,I(),20);assert.ok(Math.abs(m.agl-h)<.3&&Math.hypot(m.u,m.w)<.05,'stands still when let go');
run(m,I({pull:-1}),12);assert.ok(m.u>16&&m.u<19);run(m,I(),12);assert.ok(Math.abs(m.u)<.3,'stops by itself');
const h0=m.agl;m.goal=0;let low=1e9;const t=run(m,I({lever:.5}),60,m=>low=Math.min(low,m.agl));assert.ok(t>8&&t<25,'becomes a plane in '+t);assert.ok(low>=h0-.5,'does not sink on the way');assert.ok(m.u>=wingSpeed(s)*.95&&m.u>s.stall*1.2);
m.goal=1;m.u=110;m.tilt=0;const h1=m.agl;run(m,I(),60);assert.ok(m.tilt>.95&&Math.abs(m.u)<.5&&Math.abs(m.agl-h1)<8,'comes back to a hover');
run(m,I({lever:0}),200,q=>{if(q.agl<=.01&&!q.hit)q.hit=q.vy});assert.ok(m.hit>-1.3,'soft at the bottom: '+m.hit);
const e=M();e.grounded=false;e.agl=300;let v=0;run(e,I({power:0}),120,q=>{if(q.agl<=.01&&!v)v=q.vy});assert.ok(v>-3.2&&v<0,'engines out: '+v);
// lands on a spot from two kilometres away
const a=M();a.grounded=false;a.agl=140;a.u=60;a.tilt=0;let x=-2200,y=60,T=0;for(;T<200&&a.agl>.05;T+=dt){stepTilt(a,I({auto:toSpot(-x,y,wrapTo(0,a.heading),a.agl)}),s,dt);a.agl=Math.max(0,a.agl+a.vy*dt);x+=a.u*dt;y+=a.w*dt}
function wrapTo(g,h){return Math.atan2(Math.sin(g-h),Math.cos(g-h))}
assert.ok(Math.hypot(x,y)<6&&a.vy>-1.6,'on the spot: '+[x.toFixed(1),y.toFixed(1),a.vy.toFixed(1),T.toFixed(0)]);
assert.equal(leverRate(.5),0);console.log('tilt ok: plane after',t.toFixed(0)+' s, spot missed by',Math.hypot(x,y).toFixed(1)+' m in',T.toFixed(0)+' s');
