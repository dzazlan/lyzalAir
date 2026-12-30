import assert from 'node:assert';
import {towPose,HOOK} from './ground-crew.js';
for(const s of [1,-1]){const t={s,yaw:.4,delta:0,L:12,zn:10,bar:4,nx:0,nz:0};
 // straight: the plane keeps its heading, and goes back when pushed from the front
 let o=towPose(t,1,1);assert(Math.abs(o.yaw-.4)<1e-9);const f=Math.sin(.4)*o.nx+Math.cos(.4)*o.nz;assert(Math.abs(f+s)<1e-9);
 // turning, both ways: the bar keeps its length
 t.delta=.6;for(let i=0;i<900;i++){o=towPose(t,i<450?3:-3,1/30);t.yaw=o.yaw;t.nx=o.nx;t.nz=o.nz;assert(Math.abs(Math.hypot(o.nx-o.tx,o.nz-o.tz)-HOOK-4)<1e-9);}
 assert(Math.abs(t.nx)<2&&Math.abs(t.nz)<2,'and comes back to where it began');}
console.log('ground crew ok');
