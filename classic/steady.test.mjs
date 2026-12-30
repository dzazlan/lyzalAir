import assert from 'node:assert/strict';import fs from 'node:fs';import {SteadyBudget} from './steady.js';
const run=(b,ms,dt)=>{for(let t=0;t<ms;t+=dt)b.sample(b.t=(b.t||1)+dt,30);};
let b=new SteadyBudget();run(b,7000,33.3);for(let i=0;i<20;i++){b.sample(b.t+=900,30);run(b,400,33.3);}assert.ok(b.scale>=1,'hitches must not blur the picture');
run(b,40000,33.3);assert.equal(b.scale,1.15);run(b,60000,60);assert.equal(b.scale,.72);run(b,70000,33.3);assert.ok(b.scale>1,'comes back');
// cabins: every cabin has one connected floor, and none of it lies on a seat
const C=JSON.parse(fs.readFileSync(new URL('cabin-paths.json',import.meta.url))),S=JSON.parse(fs.readFileSync(new URL('seats.json',import.meta.url)));
for(const [id,m] of Object.entries(C.planes)){const a=[];for(let n=0;n<m.m.length;n+=2)for(let k=0;k<m.m[n+1];k++)a.push(m.m[n]);assert.equal(a.length,m.w*m.h,id);
 const first=a.findIndex(Boolean),seen=new Set([first]),q=[first];while(q.length){const n=q.pop(),i=n%m.w;for(const o of [i?n-1:-1,i<m.w-1?n+1:-1,n-m.w,n+m.w])if(a[o]&&!seen.has(o)){seen.add(o);q.push(o);}}assert.equal(seen.size,a.filter(Boolean).length,id+' floor is one piece');
 for(const [x,,z] of S[id]||[]){const i=Math.round(x/C.R)-m.i,k=Math.round(z/C.R)-m.k;assert.ok(!(i>=0&&k>=0&&i<m.w&&k<m.h&&a[k*m.w+i]),id+' floor on a seat');}}
console.log('9.4: picture size stays steady; cabin floors are connected and free of seats.');
