// Everybody who is online, in one open sky: names, planes, places, and what goes from one game to the other. No drawing in it; aircraft-preview-traffic.js draws the planes that are near, online-rides.js the cars and boats.
// The games talk directly to each other (WebRTC, ../lib/trystero.min.js). Public relays only bring them together. Nothing that comes in is trusted: every number and every name is checked.
export const PROTOCOL=1,MOST=16,DELAY=.2,CLOSE=3000,NEAR=15000,TELL=1.5,GONE=60;
const KINDS=['plane','walk','car','boat','kite','menu'],EDGE=6e5;
/** a name as it may be shown: letters and numbers of any script, at most 14 signs; null if nothing is left */
export const cleanName=t=>{const n=String(t??'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu,'').replace(/\s+/g,' ').trim(),c=[...n].slice(0,14).join('').trim();return /[\p{L}\p{N}]/u.test(c)?c:null};

// ---------- one plane as numbers: time, place, how it lies, speed, engine, and four switches
const N=13,LIMIT=[1e9,EDGE,2e4,EDGE,1.01,1.01,1.01,1.01,600,600,600,1.5,15];
/** s, a plane or something that is driven (then n is the steering, 0 to 1): {x,y,z, q:[x,y,z,w], v:[x,y,z], n: engine 0 to 1, gear, ground, water, crashed} */
export const pack=(s,t)=>Float64Array.of(t,s.x,s.y,s.z,...s.q,...s.v,s.n,(s.gear?1:0)|(s.ground?2:0)|(s.water?4:0)|(s.crashed?8:0));
/** the numbers back, or null if they are not a plane */
export function unpack(b){if(!(b instanceof Uint8Array)||b.byteLength!==N*8)return null;const a=new Float64Array(b.slice().buffer);for(let i=0;i<N;i++)if(!Number.isFinite(a[i])||Math.abs(a[i])>LIMIT[i])return null;
  const l=Math.hypot(a[4],a[5],a[6],a[7]);if(l<.5)return null;const f=a[12]&15;return{t:a[0],x:a[1],y:a[2],z:a[3],q:[a[4]/l,a[5]/l,a[6]/l,a[7]/l],v:[a[8],a[9],a[10]],n:Math.max(0,a[11]),gear:!!(f&1),ground:!!(f&2),water:!!(f&4),crashed:!!(f&8)}}
/** between two of them, f from 0 to 1: a curve that leaves the first and reaches the second with the speed each had */
export function between(a,b,f){const h=b.t-a.t,g=f*f,c=g*f,k0=2*c-3*g+1,k1=(c-2*g+f)*h,k2=3*g-2*c,k3=(c-g)*h,at=(k,i)=>k0*a[k]+k1*a.v[i]+k2*b[k]+k3*b.v[i],s=a.q.reduce((n,v,i)=>n+v*b.q[i],0)<0?-1:1,q=a.q.map((v,i)=>v+(b.q[i]*s-v)*f),l=Math.hypot(...q)||1,near=f<.5?a:b;
  // somebody who started again somewhere else jumps, he does not fly there
  const jump=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)>Math.max(80,700*h);
  return{...near,t:a.t+h*f,...jump?{}:{x:at('x',0),y:at('y',1),z:at('z',2)},q:q.map(v=>v/l),v:a.v.map((v,i)=>v+(b.v[i]-v)*f),n:a.n+(b.n-a.n)*f}}
/** What came from one of them. The net is uneven, so he is shown a moment late, between the last two that are there. Clocks differ: the quickest one that came says by how much */
export function createTrack(){let list=[],lag=null,last=-1e9;return{
  push(o,now){const e=list[list.length-1];if(e&&o.t<=e.t){if(o.t>e.t-60)return;list=[];lag=null}   // late. Much older: he loaded the page again
    const d=now-o.t;lag=lag===null||Math.abs(d-lag)>3?d:Math.min(d,lag+.0005);list.push(o);if(list.length>40)list.shift();last=now},
  age:now=>now-last,
  at(now){if(!list.length)return null;const t=now-lag-DELAY;let i=list.length-1;while(i>0&&list[i].t>t)i--;const a=list[i],b=list[i+1];if(i>4)list.splice(0,i-2);
    if(b)return between(a,b,Math.min(1,Math.max(0,(t-a.t)/(b.t-a.t))));
    // nothing newer: he flies on straight for a second, then he waits
    const e=Math.min(1,Math.max(0,t-a.t));return{...a,x:a.x+a.v[0]*e,y:a.y+a.v[1]*e,z:a.z+a.v[2]*e}}}}

// ---------- who is there
/** the car or boat somebody drives, or null. label: its name; car: i, the how manieth of that name, and how high its deck is; boat: colours, size, and the place at the pier it was taken from */
export function cleanRide(m){const num=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b,int=(v,b)=>Number.isInteger(v)&&v>=0&&v<=b;if(m.k!=='car'&&m.k!=='boat'||typeof m.p!=='string'||!/^[a-z][a-z0-9 .,()-]{1,30}$/.test(m.p))return null;
  if(m.k==='car')return int(m.i,99)?{label:m.p,i:m.i,lift:num(m.l,0,9)?m.l:0}:null;
  return int(m.i,0xffffff)&&int(m.j,0xffffff)&&num(m.z,.5,2)?{label:m.p,hull:m.i,trim:m.j,scale:m.z,home:typeof m.t==='string'&&/^[\d_,:-]{1,24}$/.test(m.t)&&num(m.a,-EDGE,EDGE)&&num(m.b,-EDGE,EDGE)?{tile:m.t,x:m.a,z:m.b}:null}:null}
/** what somebody told of himself, or null */
export function cleanWho(m,models){if(!m||typeof m!=='object'||m.v!==PROTOCOL)return null;const n=cleanName(m.n),ok=(v,a)=>typeof v==='number'&&Math.abs(v)<=a;if(!n||!KINDS.includes(m.k)||!ok(m.X,EDGE)||!ok(m.Y,EDGE)||!ok(m.A,2e4)||!ok(m.h,720)||!ok(m.s,1000))return null;
  return{name:n,kind:m.k,voice:m.c===1||m.c===2?m.c:0,tie:typeof m.w==='number'&&m.w>=0&&m.w<1?m.w:0,plane:m.k==='plane'&&typeof m.p==='string'&&models.includes(m.p)?m.p:'',ride:cleanRide(m),X:m.X,Y:m.Y,alt:m.A,hdg:(m.h%360+360)%360,speed:Math.max(0,m.s)}}

/** Where two networks let no direct way through (mobile data, two islands), everything goes by way of a relay. Its addresses, user name and password stand in relay.txt as the relay's own page shows them (any layout).
    Everybody can read that file, so nothing else belongs there. What goes through the relay stays encrypted from one device to the other. Empty or missing: only the direct way is left */
export function readRelay(text){const t=String(text??'').slice(0,9000),urls=[...new Set(t.match(/\bturns?:[\w.-]+(?::\d+)?(?:\?transport=(?:udp|tcp))?/g)||[])].slice(0,5),one=k=>t.match(new RegExp('\\b'+k+'["\']?\\s*[:=]\\s*["\']?([^"\'\\s,;}]+)','i'))?.[1],username=one('username'),credential=one('(?:credential|password)');return urls.length&&username&&credential?[{urls,username,credential}]:[]}
export async function detour(text){if(text===undefined){const r=await fetch(new URL('relay.txt?o='+Date.now(),import.meta.url),{cache:'no-store',signal:AbortSignal.timeout?.(6000)});text=r.ok?await r.text():''}return readRelay(text)}
const STUN=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
/** join: joinRoom of Trystero. turn: from detour(). sky: 1, or the next one when that is full. models: the planes there are. on: {people(), came(name), left(name), full(), trouble(text)} */
export function createOnline({join,name,models,relays,turn=[],on,sky=1,clock=()=>performance.now()/1000}){
  const room=join({appId:'dzazlan.github.io/lyzalAir/online',identity:'none',maxUsers:MOST,rtcConfig:{iceServers:STUN},turnConfig:turn,relayConfig:{warnOnRelayFailure:false,...relays&&{urls:relays}}},'sky-'+sky);
  const move=room.makeAction('move'),say=room.makeAction('who'),all=new Map(),hidden=new Set();let wait=0,told=0,mine=null,shut=false;
  const tell=target=>{if(mine)say.send({v:PROTOCOL,n:name,...mine},target&&{target}).catch(()=>{})},shown=()=>[...all].filter(([id,p])=>p.name&&!hidden.has(id)&&clock()-p.heard<GONE);
  room.onPeerJoin(({peerId})=>{if(shut)return;all.set(peerId,{track:createTrack(),heard:clock()});tell(peerId)});
  room.onPeerLeave(({peerId})=>{if(shut)return;const p=all.get(peerId);all.delete(peerId);if(p?.name&&!hidden.has(peerId))on.left(p.name);on.people()});
  room.onError(e=>{if(shut)return;if(e.code==='room-full'&&!all.size)on.full();else if(e.code==='relay-failed')on.trouble('No connection to the meeting point. Check the internet and try again.');else if(e.code==='peer-connect-failed'&&!shown().length)on.trouble('Somebody else is online, but your two networks do not let you connect. Try other internet on one side: mobile data instead of Wi-Fi, or the other way round.')});
  move.onMessage((b,{peerId})=>{const o=unpack(b);if(o)all.get(peerId)?.track.push(o,clock())});
  say.onMessage((m,{peerId})=>{const p=all.get(peerId),w=cleanWho(m,models);if(!p||!w)return;const first=!p.name;if(p.kind!==w.kind)p.track=createTrack();Object.assign(p,w,first?{}:{name:p.name},{heard:clock()});if(first&&!hidden.has(peerId))on.came(p.name);on.people()});
  return{name,sky,room,get count(){return shown().length},
    /** one picture. here: {k,p,X,Y,A,h,s, c: 0 no voice, 1 with those who are near, 2 with everybody, w: his lot (voice.js)}. plane: as pack() wants it, while one flies. How often it goes out depends on how near the nearest is */
    step(dt,here,plane){const was=mine;mine=here;if((told-=dt)<=0||was?.k!==here.k||was?.p!==here.p||was?.i!==here.i||was?.c!==here.c){told=TELL;tell()}
      if((wait-=dt)>0||!plane)return;let least=1e9;const near=[];for(const[id,p]of all){if(!p.name)continue;const d=Math.hypot(p.X-here.X,p.Y-here.Y);if(d<NEAR){near.push(id);least=Math.min(least,d)}}
      if(!near.length)return;wait=Math.max(0,wait+(least<CLOSE?1/15:1/6));move.send(pack(plane,clock()+1),{target:near}).catch(()=>{})},
    /** everybody, nearest to (X,Y) first: {id, name, kind, plane, X, Y, alt, hdg, speed, away, body}. body: the plane, car or boat just now, when it is near enough to be drawn */
    people(X,Y){const now=clock();return shown().map(([id,p])=>{const body=(p.kind==='plane'||p.ride)&&p.track.age(now)<8?p.track.at(now):null,x=body?body.x:p.X,y=body?-body.z:p.Y;return{id,name:p.name,kind:p.kind,voice:p.voice,tie:p.tie,plane:p.plane,ride:p.ride,X:x,Y:y,alt:body?body.y:p.alt,hdg:p.hdg,speed:p.speed,body,away:Math.hypot(x-X,y-Y)}}).sort((a,b)=>a.away-b.away)},
    hide(id){hidden.add(id);on.people()},
    leave(){shut=true;all.clear();return room.leave()?.catch?.(()=>{})}}}
