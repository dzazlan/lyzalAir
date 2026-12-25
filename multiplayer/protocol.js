// Shared room protocol. No account, chat, personal names or coordinates outside the game.
export const MAX_PLAYERS=4, MIN_INTERVAL=85, MAX_PACKET=512;
export const CODE=/^[A-HJ-NP-Z2-9]{16}$/;
const KINDS=new Set(['walk','car','van','sport','heavy','speedboat','dhoni','safari','boat','away']);
const bounded=(x,n)=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=n;
export function snapshot(v){
 if(!v||v.t!=='state'||!KINDS.has(v.kind))return null;
 if(v.kind==='away')return {kind:'away'};
 if(!Array.isArray(v.p)||v.p.length!==3||!bounded(v.p[0],1e6)||!bounded(v.p[1],3e4)||!bounded(v.p[2],1e6)||!bounded(v.yaw,1000)||!bounded(v.speed,200))return null;
 // Values are approximate, non-authoritative visual state. No collision or commands.
 return {kind:v.kind,p:v.p.map(x=>Math.round(x*100)/100),yaw:Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw)),speed:Math.abs(v.speed)};
}
export function nextSlot(peers){const used=new Set(peers.map(p=>p.slot));for(let i=1;i<=MAX_PLAYERS;i++)if(!used.has(i))return i;return null;}
export function decode(text){
 if(typeof text!=='string'||text.length>MAX_PACKET)return null;
 try{return snapshot(JSON.parse(text));}catch{return null;}
}
