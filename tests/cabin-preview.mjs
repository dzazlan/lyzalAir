import assert from 'node:assert/strict';
import { cabinStart,cabinMove,cabinNearby } from '../classic/aircraft-preview-cabin.js';
import {readFileSync} from 'node:fs';
const R=.1, map={w:11,h:61,i:-5,k:-30,a:new Uint8Array(11*61),y:0};
// Aisle on longitudinal axis, side access to seats beside it. End wall and central obstacles.
for(let k=1;k<60;k++)for(let i=3;i<=7;i++)map.a[k*11+i]=100;
const api={map:id=>id==='test'?map:null,floor(m,x,z){const i=Math.round(x/R)-m.i,k=Math.round(z/R)-m.k;return i>=0&&i<m.w&&k>=0&&k<m.h&&m.a[k*m.w+i]?0:null;}};
const plane={modelId:'test',seats:[{pilot:true,p:{x:.2,y:.7,z:2.9}},{pilot:false,p:{x:.8,y:.45,z:1.8}},{pilot:false,p:{x:.8,y:.45,z:-1}}],doorInfo:{Door_Emergency_R:{c:{x:1.4,y:1,z:1.8},sill:0,entry:true}},doors:{}};
const c=cabinStart(api,plane,R);assert(c);assert.equal(c.feet.x,0);assert.equal(c.feet.z,1.8);
assert.equal(cabinNearby(c).seat,plane.seats[1]);assert.equal(cabinNearby(c).door,'Door_Emergency_R');
c.seat=plane.seats[1];const p={...c.feet};cabinMove(api,c,{x:0,y:1},Math.PI,1,R);assert.deepEqual(c.feet,p);
c.seat=null;for(let n=0;n<240;n++)cabinMove(api,c,{x:0,y:1},Math.PI,1/60,R);assert(c.feet.z < -2.8 || c.feet.z > 2.8);
for(let n=0;n<300;n++)cabinMove(api,c,{x:1,y:1},Math.PI,1/30,R);assert(api.floor(map,c.feet.x,c.feet.z)!==null);assert(Math.abs(c.feet.x)<.26);
assert.equal(cabinStart(api,{...plane,modelId:'unknown'},R),null);
const html=readFileSync(new URL('../graphics-style-preview.html',import.meta.url),'utf8');
assert(html.includes('CAMS.includes(view.mode) || inCabin()'));
assert(html.includes('flying()&&!inCabin() ? smoothFlightInput(inp, dt) : { x: 0, y: 0, rud: 0, brake: !flying() }'));
assert(html.includes('st.crashed||!st.ap||st.ground'));assert(html.includes('if(inCabin())returnToCockpit();'));
assert(html.includes('camera.position.applyMatrix4(root.matrixWorld)'));
console.log('Cabin navigation, seat, exit, boundaries, input isolation and recovery checks passed.');
// A jogged aisle requires sideways route-following rather than pushing into the seat.
for(let k=25;k<=28;k++){for(let i=3;i<=7;i++)map.a[k*map.w+i]=0;map.a[k*map.w+7]=100;}
const jog=cabinStart(api,plane,R);for(let n=0;n<400;n++)cabinMove(api,jog,{x:0,y:1},Math.PI,1/60,R);
assert(jog.feet.z<-2.7,'walk around aisle obstacle');assert(api.floor(map,jog.feet.x,jog.feet.z)!==null);
console.log('Jogged aisle traversal passed');
