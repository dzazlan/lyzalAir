// Flying online: the panel with the names, the names in the sky, and coming in and going out. The rules are in online.js, the planes are drawn by aircraft-preview-traffic.js.
import {createOnline,cleanName} from './online.js?v=12.1.0';
const DOES={walk:'On foot',car:'Driving',boat:'In a boat',kite:'Kitesurfing',menu:'In the menu'};
/** ctx: {THREE, camera, store, toast, FLEET, models, here() → what to tell, plane() → numbers while flying or null, near(X,Y) → name of a place, visit(person), draw(list, dt) → puts the planes, cars and boats there, ride(kind, name) → its name if there is such a one here, resume(): back to the flight, playing(): not in a menu} */
export function initOnline(ctx){
  const{THREE,camera,store,toast}=ctx,$=id=>document.getElementById(id),marks=new Map(),v=new THREE.Vector3();let live=null,net=null,people=[],turn=0,leaving=null,sent=0,slept=0;
  const box=document.createElement('div');box.id='online';box.hidden=true;box.innerHTML=`<div class="on-card" role="dialog" aria-modal="true" aria-labelledby="onTitle"><div class="on-top"><h1 id="onTitle">Fly online</h1><button id="onClose" type="button" aria-label="Close"></button></div>
   <form id="onIdle"><label for="onName">Your name</label><div><input id="onName" type="text" autocomplete="off" autocorrect="off" spellcheck="false" maxlength="14" placeholder="Pilot"><button class="on-go" type="submit">Go online</button></div><p>Everyone online sees this name and where you are. Use a nickname, not your full name.</p></form>
   <div id="onRoom" hidden><p id="onCount"></p><ul id="onList"></ul><div class="on-acts"><button class="on-go" id="onBack" type="button"></button><button id="onLeave" type="button">Go offline</button></div></div><p id="onSay" role="status"></p></div>`;
  const chip=document.createElement('button');chip.id='onChip';chip.type='button';chip.hidden=true;const sky=document.createElement('div');sky.id='onMarks';document.body.append(sky,chip,box);
  const say=t=>{$('onSay').textContent=t},far=m=>m<995?Math.round(m/10)*10+' m':(m/1000).toFixed(m<9950?1:0)+' km',feet=m=>Math.max(0,Math.round((m+1.8)*3.28084/100)*100).toLocaleString('en');
  const what=p=>{const r=p.ride&&ctx.ride(p.kind,p.ride.label),L=p.kind==='plane'?(ctx.FLEET[p.plane]?.label||'Plane').replace(' twin turboprop floatplane',' seaplane'):r?(p.kind==='boat'?'In a':'Driving a')+(/^[aeio]|^SUV/.test(r)?'n ':' ')+r:DOES[p.kind];return[L,p.kind==='menu'?'':ctx.near(p.X,p.Y),p.kind==='plane'&&p.alt>60?feet(p.alt)+' ft':''].filter(Boolean).join(', ')};
  const view=()=>{const n=people.length+1;chip.hidden=!live||!ctx.playing();if(chip.textContent!==n+' online')chip.textContent=n+' online';if(box.hidden)return;$('onIdle').hidden=!!live;$('onRoom').hidden=!live;if(!live)return;
    const h=ctx.here(),mine=h.k==='menu';$('onCount').textContent=n===1?'Only you are here now':n+' players online';$('onBack').textContent=mine?'Choose a flight':'Back to the game';
    $('onList').replaceChildren(...[{name:live.name+' (you)',kind:h.k,plane:h.p,ride:{label:h.p},X:h.X,Y:h.Y,alt:h.A},...people].map(p=>{const li=document.createElement('li'),t=document.createElement('span'),b=document.createElement('b'),i=document.createElement('small');b.textContent=p.name;i.textContent=what(p)+(p.id&&p.kind!=='menu'&&!mine?', '+far(p.away)+' away':'');t.append(b,i);li.append(t);
      if(p.id){const bt=(text,f)=>{const e=document.createElement('button');e.type='button';e.textContent=text;e.setAttribute('aria-label',text+': '+p.name);e.onclick=f;li.append(e)};if(p.kind!=='menu')bt('Fly there',async()=>{box.hidden=true;try{await ctx.visit(p)}catch(e){console.warn('Online',e);toast('Could not go there: '+e.message,2600)}});bt('Hide',()=>{live?.hide(p.id);refresh();view()})}return li}))};
  const refresh=()=>{const h=ctx.here();people=live?live.people(h.X,h.Y):[]};
  const connect=async(name,room,quiet)=>{const me=++turn;try{net??=await import('../lib/trystero.min.js');await leaving}catch{say('That did not load. Check your connection.');return}
    if(me!==turn)return;let hush=quiet;setTimeout(()=>hush=false,8000);live=createOnline({join:net.joinRoom,name,sky:room,models:ctx.models,relays:globalThis.LZ_RELAYS,on:{people(){},came(n){if(!hush)toast(n+' is online',2000)},left:n=>toast(n+' went offline',2000),
      full(){if(room<4){leaving=live?.leave();live=null;connect(name,room+1,quiet)}else{offline();say('Everything is full just now. Try again later.')}},trouble:say}});
    say(room>1?`The first sky is full. You are in sky ${room}.`:'');refresh();view()};
  const offline=()=>{turn++;leaving=live?.leave();live=null;people=[];ctx.draw([],0);for(const e of marks.values())e.remove();marks.clear();say('');view()};
  $('onName').value=store.get('onlineName','');$('onIdle').onsubmit=e=>{e.preventDefault();const n=cleanName($('onName').value);$('onName').blur();if(!n)return say('Type a name first.');store.set('onlineName',n);say('Going online…');connect(n,1,false)};
  $('onLeave').onclick=offline;$('onClose').onclick=()=>box.hidden=true;$('onBack').onclick=()=>{box.hidden=true;ctx.resume()};chip.onclick=()=>open();
  for(const n of['keydown','keyup'])box.addEventListener(n,e=>{e.stopPropagation();if(n==='keydown'&&e.key==='Escape')box.hidden=true});
  const open=()=>{box.hidden=false;refresh();view()};
  // a tablet that slept has lost the others: come in again under the same name. Closing the page says goodbye
  document.addEventListener('visibilitychange',()=>{if(document.hidden)slept=Date.now();else if(live&&Date.now()-slept>15000){const{name,sky}=live;leaving=live.leave();live=null;connect(name,sky,true)}});addEventListener('pagehide',()=>live?.leave());
  // in the menus nothing is drawn, but the others still want to know
  setInterval(()=>{if(!live)return;if(!ctx.playing())live.step(1,ctx.here(),ctx.plane());refresh();view()},1000);
  return{open,offline,get live(){return live},get people(){return people},
    /** one picture of the game */
    step(dt){if(!live)return;const t=performance.now();live.step(Math.min(2,(t-sent)/1000),ctx.here(),ctx.plane());sent=t;refresh();ctx.draw(people,dt)},
    /** the names, once the camera stands */
    marks(on){if(!live&&!marks.size)return;const W=innerWidth,H=innerHeight,l=on?people.filter(p=>p.kind!=='menu'&&p.away<(p.kind==='plane'?15000:2500)).slice(0,8):[],ids=new Set(l.map(p=>p.id)),put=[];for(const[id,e]of marks)if(!ids.has(id)){e.remove();marks.delete(id)}
      for(const p of l){let e=marks.get(p.id);if(!e){e=document.createElement('div');e.innerHTML='<b></b><i></i>';sky.append(e);marks.set(p.id,e)}v.set(p.X,p.alt+(p.kind==='plane'?6:3),-p.Y).applyMatrix4(camera.matrixWorldInverse);const back=v.z>0;v.applyMatrix4(camera.projectionMatrix);
        const x=back?(v.x>0?0:W):(v.x+1)/2*W,y=back?H*.45:(1-v.y)/2*H,ex=Math.min(W-34,Math.max(34,x));let ey=Math.min(H*.7,Math.max(H*.16,y));e.dataset.to=x<34?'left':x>W-34?'right':'';if(e.dataset.to)ey=Math.min(H*.6,Math.max(H*.42,ey));
        while(put.some(q=>Math.abs(q[0]-ex)<110&&Math.abs(q[1]-ey)<20))ey-=21;put.push([ex,ey]);e.style.transform=`translate(${ex.toFixed(1)}px,${ey.toFixed(1)}px)`;const t=p.name+' · '+far(p.away);if(e.firstChild.firstChild?.data!==t)e.firstChild.textContent=t}}}}
