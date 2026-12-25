import {PARTY_RELAY} from './party-config.js';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',codeRE=/^[A-HJ-NP-Z2-9]{16}$/;
export function newRoomCode(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>alphabet[n&31]).join('');}
export function vehicleKind(c={}){
 const n=(String(c.kind||'')+' '+String(c.label||'')).toLowerCase();
 if(c.boat){if(/speedboat|outboard/.test(n))return 'speedboat';if(/dhoni/.test(n))return 'dhoni';if(/safari/.test(n))return 'safari';return 'boat';}
 if(/bus|truck|lorry|fire engine/.test(n)||c.len>7.5)return 'heavy';
 if(/van|crew|ambulance|pickup|suv/.test(n))return 'van';
 if(/sport|roadster|muscle/.test(n))return 'sport';return 'car';
}
export function socketURL(base,code){
 if(!codeRE.test(code))throw Error('Enter the full 16-character room code.');
 const u=new URL(base);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('The relay must be an HTTPS origin.');
 u.protocol='wss:';u.pathname='/room/'+code;return u.href;
}
export function createParty({THREE,scene,sample,camera,getVehicles,button}){
 const root=new THREE.Group();root.name='Multiplayer visual-only players';
 let ws=null,connected=false,code='',myId='',last=0,connectTimer=null;
 const peers=new Map();let resources=null;
 const badge=document.createElement('button');badge.type='button';badge.hidden=true;
 badge.style.cssText='position:fixed;left:max(10px,env(safe-area-inset-left));top:calc(max(10px,env(safe-area-inset-top)) + 112px);z-index:9;border-radius:10px;padding:7px 11px;background:#143d48e8;color:white;font:600 13px system-ui';
 document.body.append(badge);
 const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='position:fixed;inset:0;z-index:10050;background:#12313de8;align-items:center;justify-content:center;color:#163741;font:500 16px system-ui;touch-action:auto';
 panel.innerHTML='<section style="width:min(440px,92vw);padding:22px;border-radius:20px;background:#f5fbfc;box-shadow:0 12px 40px #0005"><h2 style="margin:0 0 8px">Play with friends</h2><p style="margin:0 0 15px">Private rooms for walking, driving and boating. Up to 4 players.</p><label style="display:block;font-weight:700">Room code<input id="partyCode" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="19" placeholder="XXXXXXXXXXXXXXXX" style="display:block;width:100%;margin:6px 0 12px;padding:12px;border:1px solid #a9c3cb;border-radius:8px;color:#123;font:600 17px monospace;letter-spacing:1px;user-select:text"></label><div style="display:flex;flex-wrap:wrap;gap:8px"><button data-create style="background:#137b80;color:white;border-radius:10px;padding:12px">Create room</button><button data-join style="background:#236487;color:white;border-radius:10px;padding:12px">Join room</button><button data-copy style="background:#e0edef;color:#234;border-radius:10px;padding:12px" hidden>Copy code</button><button data-leave style="background:#b63f44;color:white;border-radius:10px;padding:12px" hidden>Leave</button><button data-close style="background:#e0edef;color:#234;border-radius:10px;padding:12px;margin-left:auto">Close</button></div><p data-status aria-live="polite" style="margin:15px 0 0;min-height:22px;color:#31565e"></p></section>';
 document.body.append(panel);
 const input=panel.querySelector('input'),status=panel.querySelector('[data-status]'),create=panel.querySelector('[data-create]'),join=panel.querySelector('[data-join]'),copy=panel.querySelector('[data-copy]'),leave=panel.querySelector('[data-leave]');
 const say=t=>{status.textContent=t;};
 function updateUI(){badge.hidden=!connected;badge.textContent='Room · '+(peers.size+1)+'/4';create.disabled=join.disabled=!!ws;leave.hidden=!ws;copy.hidden=!connected;input.readOnly=!!ws;}
 function open(){panel.hidden=false;panel.style.display='flex';if(!PARTY_RELAY)say('Online relay is not configured yet. Single player remains available.');}
 function close(){panel.hidden=true;panel.style.display='none';}
 button.onclick=badge.onclick=open;panel.querySelector('[data-close]').onclick=close;
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(code);say('Room code copied. Share it only with friends.');}catch{input.select();say('Select and copy the room code.');}};
 create.onclick=()=>{input.value=newRoomCode();connect(input.value);};
 join.onclick=()=>connect(input.value.trim().replace(/[ -]/g,'').toUpperCase());
 leave.onclick=()=>disconnect('You left the room.');input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&!ws)join.click();};
 panel.addEventListener('pointerdown',e=>e.stopPropagation());panel.addEventListener('keydown',e=>e.stopPropagation());
 function resourcesFor(){
  if(resources)return resources;
  const colors=[0x43a3e1,0xf3a544,0x59bd85,0xe36b70],geo={box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.SphereGeometry(1,8,6),wheel:new THREE.CylinderGeometry(.35,.35,.22,8),bow:new THREE.ConeGeometry(.7,1.3,4)};
  const materials={colors:colors.map(color=>new THREE.MeshStandardMaterial({color,roughness:.78})),glass:new THREE.MeshStandardMaterial({color:0x27485b,roughness:.3}),tire:new THREE.MeshStandardMaterial({color:0x19202a,roughness:.9}),skin:new THREE.MeshStandardMaterial({color:0xc8a17b,roughness:.8}),white:new THREE.MeshStandardMaterial({color:0xe9f2f5,roughness:.75})};
  root.visible=true;scene.add(root);return resources={geo,materials};
 }
 function makeVisual(p,kind){
  const {geo:g,materials:m}=resourcesFor(),a=new THREE.Group(),color=m.colors[(p.slot-1)%4];
  const mesh=(geometry,material,xyz,scale)=>{const v=new THREE.Mesh(geometry,material);v.position.set(...xyz);v.scale.set(...scale);a.add(v);return v;};
  if(kind==='walk'){
   mesh(g.box,color,[0,1.04,0],[.45,.62,.25]);mesh(g.sphere,m.skin,[0,1.56,0],[.20,.22,.20]);p.legs=[-1,1].map(s=>mesh(g.box,m.tire,[s*.12,.37,0],[.17,.72,.17]));
   for(const s of [-1,1])mesh(g.box,color,[s*.30,.99,0],[.14,.54,.15]);
  }else if(['speedboat','dhoni','safari','boat'].includes(kind)){
   const l=kind==='speedboat'?5:kind==='dhoni'?8:kind==='safari'?12:6,w=l*.32;
   mesh(g.box,color,[0,.24,0],[w,.75,l]);mesh(g.box,m.white,[0,.7,-l*.1],[w*.88,.12,l*.77]);
   mesh(g.box,m.glass,[0,1.0,0],[w*.7,.63,l*.34]);if(kind==='dhoni'||kind==='safari')mesh(g.box,m.white,[0,1.42,0],[w*.94,.15,l*.66]);
  }else{
   // For the first preview, reuse a local fleet model if available. Never
   // attach its collision proxies, physics, or network-controlled materials.
   const local=getVehicles().find(c=>c.model&&!c.boat&&vehicleKind(c)===kind);
   if(local){const model=local.model.clone(true);model.traverse(o=>{o.castShadow=false;o.receiveShadow=false;});a.add(model);}
   else {const l=kind==='heavy'?8:kind==='van'?5.1:4.3,w=kind==='heavy'?2.5:1.8,h=kind==='heavy'?2.7:kind==='van'?1.9:1.25;
    mesh(g.box,color,[0,h*.5+.3,0],[w,h,l]);mesh(g.box,m.glass,[0,h*.73+.3,l*.14],[w*.90,h*.36,l*.43]);
    for(const x of [-1,1])for(const z of [-1,1]){const w0=mesh(g.wheel,m.tire,[x*w*.48,.35,z*l*.33],[1,1,1]);w0.rotation.z=Math.PI/2;}
   }
  }
  root.add(a);return a;
 }
 function remove(p){if(p?.visual){root.remove(p.visual);p.visual=null;p.legs=null;}}
 function destroyPeers(){for(const p of peers.values())remove(p);peers.clear();root.removeFromParent();if(resources){for(const g of Object.values(resources.geo))g.dispose();for(const m of [...resources.materials.colors,resources.materials.glass,resources.materials.tire,resources.materials.skin,resources.materials.white])m.dispose();resources=null;}}
 function updatePeer(id,slot,s){
  if(!id||id===myId||!Number.isInteger(slot)||slot<1||slot>4)return;
  let p=peers.get(id);if(!p){if(peers.size>=3)return;p={slot,visual:null,kind:null,target:null};peers.set(id,p);}
  if(!s||s.kind==='away'){remove(p);p.kind=null;p.target=null;return;}
  if(!Array.isArray(s.p)||s.p.length!==3||!s.p.every(Number.isFinite)||!Number.isFinite(s.yaw))return;
  if(!p.visual||p.kind!==s.kind){remove(p);p.kind=s.kind;p.visual=makeVisual(p,s.kind);p.visual.position.set(...s.p);p.visual.rotation.y=s.yaw;}
  p.target=s;p.time=performance.now();
 }
 function disconnect(message='Disconnected. You can keep playing locally.'){
  clearTimeout(connectTimer);const old=ws;ws=null;connected=false;myId='';if(old){try{old.close();}catch{}}destroyPeers();updateUI();say(message);
 }
 function connect(k){
  if(ws)return;
  if(!PARTY_RELAY){say('The internet relay still needs deployment and configuration.');return;}
  try{const url=socketURL(PARTY_RELAY,k);code=k;input.value=k;const sock=new WebSocket(url);ws=sock;updateUI();say('Connecting…');
   connectTimer=setTimeout(()=>{if(ws===sock&&!connected)disconnect('Connection timed out. Check the internet.');},10000);
   sock.onmessage=e=>{if(ws!==sock)return;try{const m=JSON.parse(e.data);
    if(m.t==='welcome'){clearTimeout(connectTimer);myId=m.id;connected=true;for(const q of m.others||[])updatePeer(q.id,q.slot,q.state);updateUI();say('Connected. Share the private room code and start exploring.');}
    else if(m.t==='error'){disconnect(m.reason||'Room unavailable');}
    else if(m.t==='join'||m.t==='state'){updatePeer(m.id,m.slot,m.state);updateUI();}
    else if(m.t==='leave'){remove(peers.get(m.id));peers.delete(m.id);updateUI();}
   }catch{}};
   sock.onerror=()=>{if(ws===sock)disconnect('Could not connect. Single player still works.');};sock.onclose=e=>{if(ws===sock)disconnect(e.reason||'Connection lost. Continue playing locally.');};
  }catch(e){disconnect(e.message);}
 }
 function tick(dt,active){
  if(!connected)return;
  const now=performance.now();
  if(now-last>=120&&ws?.readyState===WebSocket.OPEN&&ws.bufferedAmount<1024){
   last=now;const state=active?sample():{kind:'away'};
   try{ws.send(JSON.stringify({t:'state',...state}));}catch{disconnect();return;}
  }
  if(!active){for(const p of peers.values())if(p.visual)p.visual.visible=false;return;}
  const here=camera.position;
  for(const p of peers.values())if(p.visual&&p.target){
   const [x,y,z]=p.target.p,v=p.visual,dist=Math.hypot(x-here.x,z-here.z);
   v.visible=dist<250&&now-p.time<2500;if(!v.visible)continue;
   const w=1-Math.exp(-Math.min(.15,Math.max(0,dt))*12),d=Math.hypot(x-v.position.x,y-v.position.y,z-v.position.z);
   if(d>20)v.position.set(x,y,z);else{v.position.x+=(x-v.position.x)*w;v.position.y+=(y-v.position.y)*w;v.position.z+=(z-v.position.z)*w;}
   v.rotation.y+=Math.atan2(Math.sin(p.target.yaw-v.rotation.y),Math.cos(p.target.yaw-v.rotation.y))*w;
   if(p.legs)for(let i=0;i<2;i++)p.legs[i].rotation.x=Math.sin(now*.01+i*Math.PI)*Math.min(.6,p.target.speed*.22);
  }
 }
 // An inactive page never sends stale positions or holds a room slot.
 addEventListener('pagehide',()=>disconnect());
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&ws)disconnect('Room disconnected while the game was in the background.');});
 updateUI();return {tick,open,disconnect,get connected(){return connected;}};
}
