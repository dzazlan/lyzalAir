import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from './lib/three.module.min.js';
import {skidStep,propStrikes} from './belly.js';
function roll(dt){let v=45,x=0,wear=0,t=0;while(v>0&&t<60){const s=skidStep(v,9,dt);x+=(v+s.speed)*.5*dt;wear+=s.wear;v=s.speed;t+=dt;}return {v,x,wear,t};}
const a=roll(1/120),b=roll(1/30);
assert.equal(a.v,0);assert.ok(a.t>4&&a.t<15);assert.ok(a.x>100&&a.x<350);assert.ok(a.wear>.03&&a.wear<.4);assert.ok(Math.abs(a.x-b.x)<1);
assert.equal(skidStep(0,9,1/30).wear,0);assert.equal(skidStep(0,9,1/30).speed,0);
const p={props:[{center:new T.Vector3(3,-.2,1),radius:1.3,key:'engineL'},{center:new T.Vector3(-3,1,1),radius:1,key:'engineR'}]};
assert.deepEqual(propStrikes(p,new T.Vector3(0,1,0),1).map(p=>p.key),['engineL']);
assert.equal(propStrikes(p,new T.Vector3(0,1,0),2).length,0);
const html=fs.readFileSync('index.html','utf8'),fx=fs.readFileSync('fx.js','utf8'),sc=fs.readFileSync('scenery-v51.js','utf8');
assert.match(html,/if\(belly&&!water\)/);assert.match(html,/strikePropellers\(ac/);assert.match(html,/st\.bellySlide\)return toast/);
assert.doesNotMatch(fx,/discMat|discTex|fx\.discs/);assert.match(fx,/scrapeAcc/);assert.match(sc,/mask\.b/);
assert.match(JSON.parse(fs.readFileSync('release.json')).version,/^5\.(?:3|4|5)\.[01]$/);
console.log('Gear-up rollout 45 m/s:',a,'; 30/120 Hz consistent, no reversal, zero stationary wear, correct prop contacts, no synthetic discs.');
