import assert from 'node:assert/strict';import {swing,strain} from './winch.js';import {stepTilt,haul,CARRY} from './tilt.js';import {profile} from './handling.js';
const dt=1/60,p={x:0,y:-8,z:0},v={x:0,y:0,z:0},a={x:0,y:0,z:0},av={x:0,y:0,z:0};let far=0;
for(let i=0;i<60*20;i++){av.x=Math.min(18,av.x+2.6*dt);a.x+=av.x*dt;swing(p,v,a,av,8,-99,dt);const d=Math.hypot(p.x-a.x,p.y,p.z);assert.ok(d<8.01);far=Math.max(far,Math.abs(p.x-a.x))}
assert.ok(far>.8&&far<6,'swings a little: '+far);assert.ok(Math.abs(p.x-a.x)<.6,'and calms down: '+(p.x-a.x));
av.x=0;for(let i=0;i<60*4;i++){a.y=Math.max(-6,a.y-2*dt);av.y=a.y>-6?-2:0;var s=swing(p,v,a,av,8,-12,dt)}assert.ok(s.ground&&!s.tight&&p.y===-12,'rests on the ground with a slack cable');
assert.equal(strain(5000),1);assert.ok(strain(180000)>=.35);
const H=profile({vs0:90,vr:92,span:14,roll:55,m:18000},'Tiltrotor'),m={tilt:1,goal:0,u:0,w:0,vy:0,heading:0,bank:0,pitch:0,agl:30,grounded:false};
let D=6000,t=0;for(;t<400&&D>10;t+=dt){stepTilt(m,{roll:0,pull:0,yaw:0,lever:.5,power:1,loaded:true,strain:.6,minAgl:8,auto:haul(D,-m.heading,m.agl,30)},H,dt);m.agl+=m.vy*dt;D-=m.u*dt;assert.ok(m.tilt>=.29&&m.u<=CARRY+1)}
assert.ok(D<10&&m.u<5&&Math.abs(m.agl-30)<12,'arrives: '+[D|0,m.u.toFixed(1),m.agl|0]);console.log('winch ok: swings',far.toFixed(1)+' m, 6 km in',t|0,'s');
