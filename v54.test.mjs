import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from './lib/three.module.min.js';
import {obstacleIndex,tabletLimits} from './stability.js';
import {PROFILES,pixelRatio} from './graphics.js';
const scene=new T.Scene(),meshes=[];
for(let i=0;i<300;i++){const m=new T.Mesh(new T.BoxGeometry(10,20,10));m.position.set(i*100,10,0);scene.add(m);meshes.push(m);}
scene.updateMatrixWorld(true);const ix=obstacleIndex(T,meshes);
for(let i=0;i<300;i+=3){const a=new T.Vector3(i*100-40,10,0),b=new T.Vector3(i*100+40,10,0),r=20;
const expected=meshes.filter(m=>new T.Box3().setFromObject(m).intersectsBox(new T.Box3(a.clone().min(b).addScalar(-r),a.clone().max(b).addScalar(r))));
assert.deepEqual([...ix.query(a,b,r)].sort((a,b)=>a.id-b.id),expected.sort((a,b)=>a.id-b.id));}
assert.equal(ix.query(new T.Vector3(50,100,0),new T.Vector3(50,100,0),4).length,0);
for(const p of Object.values(PROFILES)){const r=pixelRatio(p,1180,820,2,1,true);assert.equal(pixelRatio(p,1180,820,2,.55,true),r);assert.ok(r*r*1180*820<=1800001);}
assert.ok(tabletLimits(.55).planes<tabletLimits(1).planes);assert.ok(tabletLimits(.55).detail<tabletLimits(1).detail);
const html=fs.readFileSync('index.html','utf8');
assert.match(html,/renderer.shadowMap.enabled = !TOUCH/);assert.match(html,/OBSTACLES.query/);assert.match(html,/contextLost=false;renderFailed=false;hideRecovery/);
assert.match(html,/const STEP = 1 \/ \(TOUCH\?60:120\)/);
assert.ok(html.includes('v'+JSON.parse(fs.readFileSync('release.json')).version));
console.log('v5.4 fixed tablet resolution; obstacle index matches full bounds; tiered scenery; recovery handler and soft shadows.');
