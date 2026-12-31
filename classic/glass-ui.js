// The controls on the glass: engines on a picture of the plane, the drawer with the parts of the plane, trims, levers for each engine, steering by
// tilting the tablet, and the card that comes up when one looks at a part of a plane on foot. The buttons that were there before keep their ids and
// their work; glass.css only gives them a new place and look. Nothing here is a picture file, and nothing blurs the 3D view behind it (that costs an iPad dearly).
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),el=(tag,id,html='')=>{const e=document.createElement(tag);if(id)e.id=id;e.innerHTML=html;return e;};
/** Which way is up on the screen, from what the sensor feels: turn (right is +) and lean (upright 0, flat on its back 90), in degrees. */
export function attitude(x,y,z,angle=0,ios=false){
 const k=ios?-1:1,a=angle*Math.PI/180,X=k*(x*Math.cos(a)-y*Math.sin(a)),Y=k*(x*Math.sin(a)+y*Math.cos(a)),Z=k*z,g=Math.hypot(X,Y,Z)||1;
 return {turn:-Math.asin(clamp(X/g,-1,1))*180/Math.PI,lean:Math.atan2(Z,Math.hypot(X,Y)*Math.sign(Y||1))*180/Math.PI};
}
/** degrees to -1..1 with a quiet middle */
export const deflect=(d,dead,full)=>Math.abs(d)<=dead?0:Math.sign(d)*Math.min(1,(Math.abs(d)-dead)/(full-dead));
/** the names of doors in plain words */
export const doorWords=n=>{const s=n.replace(/^Door_/,'').replace(/_/g,' ');let m;if(m=/^(\d)([LR])$/.exec(s))return 'Door '+m[1]+(m[2]==='L'?' left':' right');
 return s.replace(/\bPax L\b|\bPassenger L\b|\bMain L\b|^Main$/,'Main door').replace(/\bCrew ([LR])\b/,'Crew $1').replace(/\bPara\b/,'Jump door').replace(/\bCargo (Fwd|Aft|Bulk|Upper|L)\b/,(_,k)=>'Cargo '+({Fwd:'front',Aft:'back',Bulk:'rear',Upper:'top',L:''}[k])).replace(/^Baggage L$/,'Bag door').replace(/\bService\b/,'Service').replace(/\bL\b/,'left').replace(/\bR\b/,'right').replace(/^./,c=>c.toUpperCase()).trim();};
export function createGlass(G){
 const {T,$,st,ENG,store,toast,input,camera}=G,body=document.body;
 // two sets of buttons for the same work: the classic ones of index.html, or the round ones on the glass (glass.css)
 let skin=store.get('buttons','classic');body.classList.toggle('glass',skin==='glass');
 let mode=store.get('uiMode','pilot'),steer=store.get('steerBy','stick'),noStick=store.get('hideStick',false),left=store.get('stickLeft',true),open=false;
 // ---------- flying: new parts
 const park=el('button','gPark','PARK');$('btns').append(park);
 const flp=el('div','gFlaps','<span>0</span><span>1</span><span>2</span><span>3</span><u></u><b>Flaps</b>'),trim=el('div','gTrim','<i>▲</i><i>▼</i><u></u><b>Trim</b>'),levers=el('div','gLevers');
 const pic=el('div','gPlane',`<svg viewBox="0 0 176 150" aria-hidden="true"><path class="str" d="M88 8c6 6 8 16 8 26v10h56c5 0 8 4 8 9l-64 8v42l24 8v9l-32-4-32 4v-9l24-8V61l-64-8c0-5 3-9 8-9h56V34c0-10 2-20 8-26z"/><path class="swp" d="M88 6c5 6 7 15 7 25v14l64 38v9L95 73v36l25 17v8l-32-7-32 7v-8l25-17V73L17 92v-9l64-38V31c0-10 2-19 7-25z"/></svg><div class="es"></div><span></span>`);
 const tab=el('button','gParts','PARTS'),drawer=el('div','gDrawer','<button class="hd">Parts of the plane</button><div class="gr"></div>'),hide=el('button','gHide','Hide');
 const wrap=el('div','gFly');wrap.hidden=true;wrap.append(flp,trim,levers,pic,tab,drawer,hide);body.append(wrap);drawer.hidden=true;
 const slide=(e,f)=>{let id=null;const at=v=>{const r=e.getBoundingClientRect(),h=e.querySelector('u')?.offsetHeight||30;f(clamp((v.clientY-r.top-h/2)/Math.max(1,r.height-h),0,1));};
  e.addEventListener('pointerdown',v=>{id=v.pointerId;e.setPointerCapture(id);at(v);});e.addEventListener('pointermove',v=>{if(v.pointerId===id)at(v);});for(const k of ['pointerup','pointercancel'])e.addEventListener(k,()=>id=null);};
 slide(flp,v=>{if(!G.plane()?.spec.tilt)G.flaps(Math.round(v*3));tick();});
 slide(trim,v=>{const d=(.5-v)*12;st.trim=Math.abs(d)<.5?0:Math.round(d*2)/2;tick();});
 park.onclick=()=>{G.sw('park');tick();};
 hide.onclick=()=>{noStick=!noStick;store.set('hideStick',noStick);look();};
 const flip=v=>{open=v??!open;drawer.hidden=!open;tab.hidden=open;if(open){key='';tick();}};tab.onclick=()=>flip(true);drawer.querySelector('.hd').onclick=()=>flip(false);
 // ---------- panels that only tell something slide away like drawers, one by one; the tab stays at the edge
 const folded=new Set(store.get('smallPanels',[])),says=[];
 for(const [k,at,name] of [['hud',$('hud'),'Speed'],['map',wrap,'Map'],['pic',pic,'Engines'],['ap',$('ap'),'Autopilot']]){const b=el('button','','<i></i>'+(k==='hud'||k==='ap'?'<b>'+name+'</b>':''));b.className='gFold '+k;const say=()=>{const f=folded.has(k);body.classList.toggle('min-'+k,f&&skin==='glass');b.setAttribute('aria-label',(f?'Slide out: ':'Slide away: ')+name);b.setAttribute('aria-expanded',!f);};says.push(say);b.onclick=e=>{e.stopPropagation();folded.has(k)?folded.delete(k):folded.add(k);store.set('smallPanels',[...folded]);say();};at.append(b);say();}
 let forP=null,key='',es=[];
 function plane(P){   // another plane: its own picture and levers
  forP=P;es=ENG.list(P);key='';const jet=!!P.spec.jet;pic.classList.toggle('jet',jet);const box=pic.querySelector('.es'),wide=Math.max(...es.map(e=>Math.abs(e.at.x)),1);
  const back=jet&&es.every(e=>e.at.z<0&&Math.abs(e.at.x)<P.spec.span*.2);
  box.innerHTML=es.map((e,i)=>{const w=es.length>2?33:43,half=es.length>2?66:back?24:40,x=88-e.at.x/wide*half,y=back?88:jet?54+Math.abs(e.at.x/wide)*14:44;return `<button data-e="${i}" style="--x:${x};--y:${y};--w:${w}" aria-label="${e.label}"><i></i><s>${e.n}</s></button>`;}).join('');
  levers.innerHTML=es.map((e,i)=>`<div data-l="${i}"><i></i><u>${e.n}</u></div>`).join('');levers.dataset.n=es.length;
  levers.querySelectorAll('[data-l]').forEach(d=>slide(d,v=>{ENG.lever(P,es[+d.dataset.l],1-v);G.leverMoved?.();tick();}));
 }
 pic.addEventListener('click',e=>{const b=e.target.closest('[data-e]');if(b){ENG.toggle(forP,es[+b.dataset.e]);tick();}});
 // ---------- the drawer
 const LIGHTS=[['landing','Landing light'],['nav','Nav lights'],['beacon','Beacon'],['strobe','Strobes']],CABIN=[['belt','Seatbelts'],['wipers','Wipers'],['dome','Cabin light'],['speedbrake','Spoilers']];
 function tiles(P){
  const o=es.map((e,i)=>({k:'e'+i,ic:P.spec.jet?'fan':'prop',t:es.length===2?e.label:e.label,s:e.on?e.start>0?'hot':'ok':''})),easy=mode==='easy';
  if(!easy)o.push({k:'all',ic:'power',t:es.every(e=>e.on)?'All engines off':'Start all'});
  for(const [k,t] of LIGHTS)if(!easy||k==='landing')o.push({k:'s'+k,ic:'lamp',t,s:G.swState(k)?'ok':''});
  for(const [k,t] of CABIN)if((!easy||k==='belt')&&!(k==='speedbrake'&&P.spec.tilt))o.push({k:'s'+k,ic:{belt:'belt',wipers:'wipe',dome:'lamp',speedbrake:'spoil'}[k],t,s:G.swState(k)?'ok':''});
  if(!$('bCall').hidden)o.push({k:'call',ic:'call',t:'Call a vehicle'});
  if(!easy)for(const [k,t] of [['trimRoll','Roll trim'],['trimYaw','Rudder trim']])o.push({k:'t'+k,trim:k,t});
  const D=Object.keys(P.doors).filter(n=>!/Cockpit|Lav|Inner|Cabin|Exit/.test(n));for(const n of easy?D.slice(0,4):D)o.push({k:'d'+n,ic:/ramp|cargo|baggage/i.test(n)?'ramp':'door',t:doorWords(n),s:P.doors[n]?'ok':''});
  return o;
 }
 const word=(k,v)=>v?(k==='trim'?(v>0?'Up ':'Down '):(v>0?'Right ':'Left '))+Math.abs(v).toFixed(1):'0';
 function draw(){
  const o=tiles(forP),k2=o.map(q=>q.k+q.t+(q.s||'')+(q.trim?st[q.trim]:'')).join('|');if(k2===key)return;key=k2;const g=drawer.querySelector('.gr'),y=g.scrollTop;
  g.innerHTML=o.map(q=>q.trim?`<div class="tl tr"><span>${q.t}</span><p><button data-t="${q.trim},-.5">◀</button><b>${word(q.trim,st[q.trim]||0)}</b><button data-t="${q.trim},.5">▶</button></p></div>`:`<button class="tl ${q.s||''}" data-k="${q.k}"><i class="ic-${q.ic}"></i><span>${q.t}</span></button>`).join('');g.scrollTop=y;
 }
 drawer.querySelector('.gr').addEventListener('click',e=>{const t=e.target.closest('[data-t]');if(t){const [k,v]=t.dataset.t.split(',');st[k]=clamp((st[k]||0)+ +v,-6,6);return tick();}
  const b=e.target.closest('[data-k]');if(!b)return;const k=b.dataset.k;
  if(k==='all'){const on=!es.every(e=>e.on);for(const q of es)if(q.on!==on)ENG.toggle(forP,q);}else if(k==='call')$('bCall').click();
  else if(k[0]==='e')ENG.toggle(forP,es[+k.slice(1)]);else if(k[0]==='s')G.sw(k.slice(1));else G.door(k.slice(1),forP);tick();});
 // ---------- ten times a second while flying
 function tick(){
  const P=G.plane();if(!P||wrap.hidden)return;if(P!==forP)plane(P);
  const T=!!P.spec.tilt;wrap.classList.toggle('tilt',T);
  flp.querySelector('u').textContent=st.flaps;flp.style.setProperty('--v',st.flaps/3);trim.style.setProperty('--v',.5-(st.trim||0)/12);trim.classList.toggle('set',!!st.trim);
  park.classList.toggle('on',!!st.parkBrake);
  let run=0,go=0;pic.querySelectorAll('[data-e]').forEach((b,i)=>{const e=es[i],c=e.on?e.start>0?'hot':'ok':'';if(c==='ok')run++;if(c==='hot')go++;if(b.className!==c)b.className=c;});
  const say=go?(go===1?es.find(e=>e.on&&e.start>0).label+' starting':'Engines starting'):run===es.length?(run>1?'Engines running':'Engine running'):run?es.filter(e=>!e.on).map(e=>e.label).join(', ')+' off':'Tap an engine to start it',sp=pic.querySelector('span');if(sp.textContent!==say)sp.textContent=say;
  if(body.classList.contains('split'))levers.querySelectorAll('[data-l]').forEach((d,i)=>d.style.setProperty('--v',es[i].lever));
  if(open)draw();
 }
 /** which controls are there: called when the way of playing or a setting changes */
 function look(){
  const m=body.dataset.playMode,fly=m==='fly',on=skin==='glass';wrap.hidden=!fly||!on;body.classList.toggle('easy',on&&mode==='easy');body.classList.toggle('split',on&&fly&&G.split()&&mode!=='easy'&&!G.plane()?.spec.tilt);
  body.classList.toggle('no-stick',on&&noStick);body.classList.toggle('stick-left',on&&left);hide.textContent=noStick?'Show stick':'Hide';body.classList.toggle('tilting',fly&&steer!=='stick');if(!fly&&open)flip(false);if(m!=='walk')card(null);dots.hidden=m!=='walk'||!on;if(fly)tick();
 }
 // ---------- steering by tilting the tablet
 const tilt={x:0,y:0,on:false};let level=null,asked=false,felt=0;const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
 const feel=e=>{const a=e.accelerationIncludingGravity;if(!a||a.x===null)return;felt=performance.now();const q=attitude(a.x,a.y,a.z,screen.orientation?.angle??window.orientation??0,ios);
  if(level===null)level=q.lean;const tx=deflect(q.turn,2,26),ty=steer==='tilt'?deflect(q.lean-level,3,24):0;tilt.x+=(tx-tilt.x)*.25;tilt.y+=(ty-tilt.y)*.25;tilt.on=true;};
 async function sensor(on){
  removeEventListener('devicemotion',feel);tilt.x=tilt.y=0;tilt.on=false;if(!on)return true;
  try{const D=window.DeviceMotionEvent;if(!D)throw 0;if(D.requestPermission&&await D.requestPermission()!=='granted')throw 1;}catch(e){toast(e===1?'The iPad did not allow the tilt sensor':'This device has no tilt sensor',2600);return false;}
  asked=true;level=null;addEventListener('devicemotion',feel);const t=performance.now();setTimeout(()=>{if(steer!=='stick'&&felt<t)toast('No tilt is felt. Check Motion access in Safari’s settings',3200);},1800);return true;
 }
 async function setSteer(k){if(k!=='stick'&&!await sensor(true))k='stick';else if(k==='stick')sensor(false);steer=k;store.set('steerBy',k);look();G.settings?.();}
 // the sensor may only be asked for right after a touch: the first one of a flight
 addEventListener('click',()=>{if(steer!=='stick'&&!asked&&body.dataset.playMode==='fly'){asked=true;sensor(true).then(ok=>{if(!ok){steer='stick';look();}});}},true);
 // ---------- on foot: the part of the plane one looks at
 const dots=el('div','gDots'),info=el('div','gLook');info.hidden=true;dots.hidden=true;body.append(dots,info);const aim=el('i','gAim');dots.append(aim);const pool=Array.from({length:7},()=>{const d=el('button');dots.append(d);return d;});
 const v=new T.Vector3(),w=new T.Vector3(),q=new T.Vector3(),dir=new T.Vector3();let spots=[],cur=null,held=0,scan=0,shown='';
 const mid=(P,names)=>{const b=new T.Box3();for(const n of names)if(P.pivots[n])b.expandByObject(P.pivots[n]);if(b.isEmpty())return null;return {at:P.root.worldToLocal(b.getCenter(new T.Vector3())),r:clamp(b.getSize(v).length()/4,.4,2.2)};};
 function find(P){   // once for each plane
  if(P.spots)return P.spots;P.root.updateMatrixWorld(true);const o=[],add=(k,label,m,far=9+P.spec.span*.11)=>{if(m)o.push({k,label,P,at:m.at,r:m.r,far});},N=Object.keys(P.pivots);
  ENG.list(P).forEach((e,i)=>add('engine',e.label,{at:e.at,r:e.r},10+P.spec.span*.13));o.forEach((s,i)=>{s.e=ENG.list(P)[i];});
  for(const s of ['L','R']){if(!P.spec.tilt)add('flaps','Flaps',mid(P,N.filter(n=>/^Flap/.test(n)&&n.includes('_'+s+'_'))));add('trimRoll','Roll trim',mid(P,N.filter(n=>n==='Aileron_'+s+'_Pivot')));}
  add('trim','Nose trim',mid(P,N.filter(n=>/^Elevator/.test(n))),12+P.spec.span*.32);add('trimYaw','Rudder trim',mid(P,N.filter(n=>/^Rudder_Pivot/.test(n))),12+P.spec.span*.3);
  const g=P.actions.GearRetract?.getClip().tracks.map(t=>P.root.getObjectByName(t.name.split('.')[0])).filter(Boolean).map(n=>new T.Box3().setFromObject(n)).filter(b=>!b.isEmpty()).map(b=>({at:P.root.worldToLocal(b.getCenter(new T.Vector3())),r:.7})).filter(m=>Math.abs(m.at.x)>.6)||[];
  for(const s of [1,-1]){const m=g.filter(m=>m.at.x*s>0).sort((a,b)=>Math.abs(b.at.x)-Math.abs(a.at.x))[0];if(m){m.at.y=-P.gearH+.6;add('park','Parking brake',m,9);}}
  for(const [n,d] of Object.entries(P.doorInfo))if(!/Cockpit|Lav|Inner|Cabin|Exit/.test(n)){const s=o.length;add('door',doorWords(n),{at:d.c.clone(),r:.8},11);o[s].door=n;}
  return P.spots=o;
 }
 const state=s=>{const P=s.P,A=G.settingsOf(P);return s.k==='engine'?s.e.on?s.e.start>0?'starting':'on':'off':s.k==='flaps'?A.flaps:s.k==='park'?A.park:s.k==='door'?!!P.doors[s.door]:A[s.k]||0;};
 function card(s){
  if(!s){if(!info.hidden){info.hidden=true;shown='';}cur=null;return;}
  cur=s;const x=state(s),id=s.P.id+s.k+(s.door||'')+(s.e?.n||'')+x;if(id===shown)return;shown=id;info.hidden=false;const b=(d,t,c='')=>`<button data-d="${d}" class="${c}">${t}</button>`;
  info.innerHTML=`<h3>${s.label}</h3><p>`+(s.k==='engine'?(x==='off'?b('go','Start','ok'):b('go',x==='starting'?'Starting…':'Stop',x==='starting'?'hot':'')):s.k==='flaps'?b(-1,'Up')+`<b>${['Up',1,2,'Full'][x]}</b>`+b(1,'Down'):s.k==='park'?b('go',x?'Release':'Set',x?'hot':'ok'):s.k==='door'?b('go',x?'Close':'Open',x?'':'ok')
   :s.k==='trim'?b(-1,'Nose down')+`<b>${word('trim',x)}</b>`+b(1,'Nose up'):b(-1,'Left')+`<b>${word(s.k,x)}</b>`+b(1,'Right'))+'</p>';
 }
 info.addEventListener('click',e=>{const b=e.target.closest('[data-d]'),s=cur;if(!b||!s)return;held=performance.now()+4000;const d=+b.dataset.d,A=G.settingsOf(s.P);
  if(s.k==='engine')ENG.toggle(s.P,s.e);else if(s.k==='door')G.door(s.door,s.P);else if(s.k==='park'){A.park=!A.park;toast(A.park?'Parking brake set':'Parking brake released',1100);}else if(s.k==='flaps')A.flaps=clamp(A.flaps+d,0,3);else A[s.k]=clamp((A[s.k]||0)+d*.5,-6,6);card(s);});
 dots.addEventListener('click',e=>{const s=e.target.spot;if(s){held=performance.now()+5000;card(s);}});
 /** every picture on foot */
 function walk(p,inside,now=performance.now()){
  if(inside||skin!=='glass'){if(spots.length||cur){spots=[];card(null);pool.forEach(d=>d.hidden=true);}aim.hidden=true;return;}
  camera.getWorldDirection(dir);
  if(now-scan>200){scan=now;spots=[];for(const P of G.near(p,16)){if(P.wrecked||P===G.flown())continue;v.copy(p);P.root.worldToLocal(v);for(const s of find(P)){if(Math.abs(v.x)>1.6&&Math.abs(s.at.x)>1.2&&v.x*s.at.x<0)continue;const d=w.copy(s.at).applyMatrix4(P.root.matrixWorld).distanceTo(camera.position);if(d<s.far)spots.push({s,d});}}spots.sort((a,b)=>a.d-b.d);}
  let best=null,ba=.1,n=0;
  for(const o of spots){w.copy(o.s.at).applyMatrix4(o.s.P.root.matrixWorld);q.copy(w).sub(camera.position);const d=q.length(),a=Math.acos(clamp(q.dot(dir)/d,-1,1))-Math.atan(o.s.r*.3/d)-(o.s===cur?.05:0);if(a<ba){ba=a;best=o.s;}
   if(n<pool.length){w.project(camera);const e=pool[n];if(w.z>1||Math.abs(w.x)>.97||Math.abs(w.y)>.94)continue;n++;e.hidden=false;e.spot=o.s;e.className=o.s===cur?'at':'';e.style.transform=`translate(${((w.x+1)/2*innerWidth).toFixed(1)}px,${((1-w.y)/2*innerHeight).toFixed(1)}px)`;}}
  for(;n<pool.length;n++)pool[n].hidden=true;aim.hidden=!spots.length;
  if(now<held&&cur&&spots.some(o=>o.s===cur))card(cur);else card(best);
 }
 return {tick,look,walk,tilt,get skin(){return skin;},setSkin(k){skin=k;store.set('buttons',k);body.classList.toggle('glass',k==='glass');says.forEach(f=>f());look();G.settings?.();},get mode(){return mode;},setMode(k){mode=k;store.set('uiMode',k);key='';look();G.settings?.();},get left(){return left;},setLeft(v){left=v;store.set('stickLeft',v);look();G.settings?.();},get steer(){return steer;},setSteer,recentre(){level=null;toast('This is level now',1200);},pic,find,get card(){return cur;}};
}
