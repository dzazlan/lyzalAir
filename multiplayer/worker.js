import {DurableObject} from 'cloudflare:workers';
import {CODE,nextSlot,decode,MIN_INTERVAL} from './protocol.js';
const send=(socket,p)=>{try{socket.send(JSON.stringify(p));}catch{}};
export default {
 async fetch(req,env){
  const u=new URL(req.url);
  if(u.pathname==='/health')return new Response('Lyzal Air party relay v1');
  const m=/^\/room\/([A-Z0-9]+)$/.exec(u.pathname);
  if(!m||!CODE.test(m[1])||req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Not found',{status:404});
  const origin=req.headers.get('Origin');
  if(origin!==(env.GAME_ORIGIN||'https://dzazlan.github.io'))return new Response('Origin not allowed',{status:403});
  return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
 }
};
export class PartyRoom extends DurableObject {
 async fetch(req){
  const all=this.ctx.getWebSockets(),slot=nextSlot(all.map(s=>s.deserializeAttachment()||{}));
  const [client,server]=Object.values(new WebSocketPair());
  this.ctx.acceptWebSocket(server);
  const response=new Response(null,{status:101,webSocket:client});
  if(!slot){send(server,{t:'error',reason:'Room is full (4 players)'});server.close(1008,'Room full');return response;}
  const id=crypto.randomUUID();server.serializeAttachment({id,slot,last:0,state:null});
  send(server,{t:'welcome',id,slot,others:all.map(s=>s.deserializeAttachment()).filter(p=>p?.id).map(({id,slot,state})=>({id,slot,state}))});
  for(const s of all)send(s,{t:'join',id,slot});
  return response;
 }
 webSocketMessage(ws,message){
  const p=ws.deserializeAttachment();if(!p?.id)return;
  const now=Date.now();if(now-p.last<MIN_INTERVAL)return;
  const state=decode(message);if(!state)return;
  p.last=now;p.state=state;ws.serializeAttachment(p);
  for(const peer of this.ctx.getWebSockets())if(peer!==ws)send(peer,{t:'state',id:p.id,slot:p.slot,state});
 }
 webSocketClose(ws){
  const p=ws.deserializeAttachment();if(!p?.id)return;
  for(const peer of this.ctx.getWebSockets())if(peer!==ws)send(peer,{t:'leave',id:p.id});
 }
 webSocketError(ws){try{ws.close(1011,'Connection lost');}catch{}}
}
