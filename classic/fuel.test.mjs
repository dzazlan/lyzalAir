import assert from 'node:assert';
import {burn,burnRate,besidePlane,TANK_HOURS,RESERVE} from './fuel.js';
const last=(n,never)=>{let l=1,t=0,said=[];while(l>(never?RESERVE:0)&&t<1e6){const r=burn(l,n,1,never);l=r.level;t++;if(r.say)said.push(r.say);}return [t/3600,said];};
let [h,s]=last(.65,false);assert(Math.abs(h-TANK_HOURS)<.05);assert.deepEqual(s,['low','verylow','empty']);
[h]=last(1,false);assert(h>2.3,'more than two hours at full power');[h]=last(0,false);assert(h>30,'waiting costs next to nothing');
[h,s]=last(.65,true);assert.deepEqual(s,['low']);let l=1;for(let i=0;i<50000;i++)l=burn(l,1,5,true).level;assert(l===RESERVE,'never empty when that is chosen');
assert(burn(.04,1,60,true).level===.04);   // an almost empty tank does not fill itself
const P={noseZ:16,spec:{span:36}};assert(besidePlane(8,8,P)===8);assert(besidePlane(10,-1,P)===0);assert(besidePlane(0,30,P)>15);
console.log('fuel ok: '+burnRate(.65)*3600*100+'% an hour at cruise');
