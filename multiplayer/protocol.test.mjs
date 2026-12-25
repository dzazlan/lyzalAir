import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CODE,decode,nextSlot,MAX_PLAYERS} from './protocol.js';
import {newRoomCode,socketURL,vehicleKind} from '../classic/party-client.js';
for(let i=0;i<20;i++)assert.ok(CODE.test(newRoomCode()));
const code=newRoomCode();assert.equal(socketURL('https://example.com',code),'wss://example.com/room/'+code);
assert.throws(()=>socketURL('http://example.com',code));assert.throws(()=>socketURL('https://example.com','12'));
assert.equal(vehicleKind({boat:true,label:'Speedboat'}),'speedboat');assert.equal(vehicleKind({label:'Crew van'}),'van');assert.equal(vehicleKind({label:'Bus'}),'heavy');
const state={t:'state',kind:'van',p:[153.123,0,-234.123],yaw:7,speed:13};
assert.deepEqual(decode(JSON.stringify(state)).p,[153.12,0,-234.12]);
assert.equal(decode(JSON.stringify({...state,p:[1e8,0,0]})),null);assert.equal(decode(JSON.stringify({...state,kind:'chat'})),null);assert.equal(decode('x'.repeat(513)),null);
assert.equal(nextSlot([{slot:1},{slot:3}]),2);assert.equal(nextSlot(Array.from({length:MAX_PLAYERS},(_,i)=>({slot:i+1}))),null);
// Exercise the real room handlers with an in-memory runtime adapter. This
// verifies routing, slot limit, validation and departure without a hosted worker.
const source=fs.readFileSync(new URL('./worker.js',import.meta.url),'utf8').replace("import {DurableObject} from 'cloudflare:workers';","class DurableObject{constructor(ctx){this.ctx=ctx;}}").replace("'./protocol.js'",JSON.stringify(new URL('./protocol.js',import.meta.url).href));
const originalResponse=globalThis.Response;
class Socket{constructor(){this.incoming=[];this.closed=false;}send(x){this.incoming.push(JSON.parse(x));}serializeAttachment(v){this.a=structuredClone(v);}deserializeAttachment(){return structuredClone(this.a);}close(){this.closed=true;}}
globalThis.WebSocketPair=class{constructor(){this[0]=new Socket;this[1]=new Socket;}};
globalThis.Response=class{constructor(_,options){Object.assign(this,options);}};
try{
 const {PartyRoom}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const accepted=[],ctx={getWebSockets:()=>accepted.filter(s=>!s.closed),acceptWebSocket:s=>accepted.push(s)};
 const room=new PartyRoom(ctx);
 for(let i=0;i<5;i++)await room.fetch({});
 assert.equal(accepted.filter(s=>!s.closed).length,4);assert.equal(accepted[4].incoming[0].t,'error');
 const [a,b]=accepted;assert.equal(a.incoming[0].t,'welcome');
 room.webSocketMessage(a,JSON.stringify(state));assert.equal(b.incoming.at(-1).t,'state');assert.equal(b.incoming.at(-1).state.kind,'van');
 const n=b.incoming.length;room.webSocketMessage(a,JSON.stringify(state));assert.equal(b.incoming.length,n);
 room.webSocketClose(a);a.close();assert.equal(b.incoming.at(-1).t,'leave');await room.fetch({});assert.equal(accepted.at(-1).a.slot,1);
}finally{globalThis.Response=originalResponse;delete globalThis.WebSocketPair;}
console.log('Passed: private room tokens, secure URL, vehicle types, input validation, 4-player room limit, snapshot broadcasts, rate limiting, slot reuse.');
