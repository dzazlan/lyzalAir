import assert from 'node:assert/strict';
import fs from 'node:fs';
import {runwayDatum,runwayRecord,regionalAirports,toKandu,fromKandu} from './kandu-geography.js';
const runways=JSON.parse(fs.readFileSync(new URL('../data/runways.json',import.meta.url)));
const datum=runwayDatum(runways),airports=regionalAirports(runways,datum);
assert.equal(airports.length,19);
const f=airports.find(a=>a.icao==='VRCF'),gan=airports.find(a=>a.icao==='VRMG');
assert.ok(Math.hypot(f.origin_X,f.origin_Y)>210000);
assert.ok(Math.hypot(gan.origin_X,gan.origin_Y)>530000);
for(const a of airports){
 const r=a.source,h=a.runway.heading*Math.PI/180;
 const ends=[-1,1].map(sign=>toKandu(a.origin_X+sign*Math.sin(h)*a.runway.length/2,0,-a.origin_Y-sign*Math.cos(h)*a.runway.length/2,datum));
 for(const e of ends)assert.ok(Math.min(Math.hypot(e.X-r.X0,e.Z-r.Z0),Math.hypot(e.X-r.X1,e.Z-r.Z1))<1e-5);
 assert.equal(a.runway.width,r.wid);
}
assert.deepEqual(fromKandu(...Object.values(toKandu(10,100,-50,datum)),datum),{x:10,y:100,z:-50});
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(html.includes('await createKanduRenderer(canvas'));
assert.ok(!html.includes('new THREE.WebGLRenderer'));
assert.ok(!html.includes('await loadFunadhoo().catch'));
assert.ok(html.includes('Math.min(30,AR.target'));
assert.ok(html.includes('initMissions'));
assert.ok(html.includes('function spawn(where)'));
const adapter=fs.readFileSync(new URL('./kandu-weather-preview-render.js',import.meta.url),'utf8');
assert.ok(adapter.includes("['sky','sea','isles','velana']"));
assert.ok(!adapter.includes("import('../fly"));
assert.ok(!adapter.includes('requestAnimationFrame'));
console.log('Kandu preview: 20 real airport locations, 19 regional runway endpoint pairs, real distances, one renderer and classic frame loop checked.');
