import assert from 'node:assert/strict';
import {planLanding,follow,shortestWay} from './autoland.js';
const D=Math.PI/180,R=(n=>()=>(n=(n*16807)%2147483647)/2147483647)(7);
// a point that follows the path exactly must come out on the centreline at the touchdown point
let worst=0,longest=0,n=0;
for(let i=0;i<4000;i++){
 const o={X:(R()-.5)*40000,Y:(R()-.5)*40000,trk:R()*6.283,v:60+R()*70,alt:150+R()*1500,vref:45+R()*28,ends:[{aimX:0,aimY:-1200,hdg:0},{aimX:0,aimY:1200,hdg:180}]};
 const P=planLanding(o);assert(P,'always a way '+JSON.stringify(o));n++;longest=Math.max(longest,P.total-Math.hypot(o.X,o.Y));
 let x=o.X,y=o.Y,last=1e9;for(let k=0;k<4000;k++){const s=follow(P,x,y);assert(s.left<last+30,`goes back ${i} ${k} ${s.left} ${last} ${s.leg}`);last=s.left;worst=Math.max(worst,Math.abs(s.side));if(s.left<20)break;const c=s.crs+s.bend*10;x+=Math.sin(c)*20;y+=Math.cos(c)*20;}
 const s=follow(P,x,y);assert(s.left<21&&s.leg==='final'&&Math.abs(s.side)<8,`${i} ends at ${s.left} ${s.side} ${s.leg}`);
}
console.log('ways',n,'worst side',worst.toFixed(1),'longest detour',Math.round(longest));
