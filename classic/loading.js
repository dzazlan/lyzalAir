// The loading line of the menu. It always says what is being fetched right now, moves in small steps, and tells the truth when the
// internet is slow. Everything that moves is a transform, so it keeps moving while the page itself is busy building something.
const css=`
#start #prog{overflow:visible}
#start #prog div{position:absolute;inset:0;width:100%!important;transform-origin:0 50%;transform:scaleX(var(--p,0));transition:transform .6s cubic-bezier(.3,.7,.3,1)}
#start #prog div::after{content:none}
#start #prog .ld-shine{position:absolute;inset:0;overflow:hidden;border-radius:6px;pointer-events:none}
#start #prog .ld-shine::after{content:'';position:absolute;top:0;bottom:0;left:0;width:22%;background:linear-gradient(90deg,transparent,#fffc,transparent);animation:ldShine 1.7s linear infinite}
#start #prog .ld-run{position:absolute;left:0;top:-14px;width:100%;transform:translateX(calc(var(--p,0)*100%));transition:transform .6s cubic-bezier(.3,.7,.3,1);pointer-events:none}
#start #prog .ld-run i{display:block;margin-left:-14px;width:28px;font:normal 25px/1 system-ui;color:#12394a;animation:ldBob 1.3s ease-in-out infinite}
#loadStage::before{content:'';display:inline-block;width:12px;height:12px;margin-right:8px;vertical-align:-2px;border-radius:50%;border:2.5px solid #16858f44;border-top-color:#16858f;animation:ldSpin .8s linear infinite}
#loadCard[data-ready=true] #loadStage::before{content:'✓';border:0;animation:none;color:#117b63;font-weight:900;width:auto;height:auto}
#loadCard[data-ready=true] .ld-shine{display:none}#loadCard[data-ready=true] .ld-run i{animation:none;color:#117b63}
#loadDetail{font:600 12px/1.35 system-ui,sans-serif;color:#41616a;margin:5px 0 0;min-height:16px}
#loadDetail button{margin-left:8px;border:0;border-radius:8px;padding:7px 12px;background:#f8c744;color:#152d3d;font:800 12px system-ui}
.ld-sky{position:fixed;inset:0;z-index:5;display:grid;place-content:center;justify-items:center;gap:16px;overflow:hidden;background:linear-gradient(#0b3550,#1d7f9b);color:#fff;font:700 24px system-ui;text-align:center}
.ld-sky[hidden]{display:none}.ld-sky small{font:600 15px system-ui;opacity:.85}
.ld-sky b{display:block;font-size:64px;line-height:1;animation:ldBob 1.6s ease-in-out infinite}
.ld-sky i{position:absolute;left:0;width:34vw;height:26px;border-radius:20px;background:#ffffff26;animation:ldCloud 5s linear infinite}
.ld-sky i:nth-of-type(1){top:22%}.ld-sky i:nth-of-type(2){top:64%;animation-duration:3.6s;animation-delay:-1.5s;width:22vw}.ld-sky i:nth-of-type(3){top:80%;animation-duration:6.5s;animation-delay:-4s}
.ld-sky u{display:block;width:min(300px,70vw);height:8px;border-radius:6px;background:#ffffff30;overflow:hidden;position:relative}
.ld-sky u::after{content:'';position:absolute;top:0;bottom:0;left:0;width:35%;border-radius:6px;background:#f8c744;animation:ldShine 1.3s ease-in-out infinite}
@keyframes ldShine{from{transform:translateX(-110%)}to{transform:translateX(480%)}}
@keyframes ldBob{0%,100%{transform:translateY(1px) rotate(-8deg)}50%{transform:translateY(-5px) rotate(-3deg)}}
@keyframes ldSpin{to{transform:rotate(1turn)}}
@keyframes ldCloud{from{transform:translateX(105vw)}to{transform:translateX(-60vw)}}`;
const tips=['Use the rudder to stay straight on the runway.','Explore the cabin and sit in a pilot seat to fly.','Flaps help you fly more slowly during landing.','Try Gentle controls in the game menu.','Fly between the islands of the Maldives.','Tap CAMERA in flight to see the plane from other sides.','The seaplane can land on any calm lagoon.','Tap an airport on the map to fly there.'];
export function createLoading(){
 const $=id=>document.getElementById(id),style=document.createElement('style');style.textContent=css;document.head.append(style);
 const bar=$('prog'),card=$('loadCard'),run=document.createElement('div'),shine=document.createElement('div');
 // #prog's own rules style every div in it: the extra parts are spans
 const span=(c,h='')=>{const s=document.createElement('span');s.className=c;s.innerHTML=h;bar.append(s);return s;};span('ld-shine');span('ld-run','<i>✈</i>');
 const detail=document.createElement('p');detail.id='loadDetail';detail.setAttribute('role','status');bar.after(detail);
 let goal=0,cap=.02,shown=0,ready=false,live=performance.now(),text='',info=()=>'',mark='',tip=0,tipAt=0,held=null,stopped=false;
 const start=performance.now();
 const paint=()=>{const n=ready?100:Math.min(99,Math.floor(shown*100));bar.style.setProperty('--p',ready?1:shown);bar.setAttribute('aria-valuenow',n);$('loadPercent').textContent=n+'%';card.dataset.ready=String(ready);
  const now=performance.now();$('loadStage').textContent=ready?'Ready for departure':text;
  if(ready){$('loadTip').textContent='Choose a plane and take to the skies!';detail.textContent='';return;}
  if(now-tipAt>6000){tipAt=now;$('loadTip').textContent='Pilot tip: '+tips[tip++%tips.length];}
  const quiet=(now-live)/1000,d=info();let line=d;
  if(navigator.onLine===false)line='No internet. The game carries on by itself when it is back.';
  else if(quiet>45)line='This is taking long. You can wait, or ';
  else if(quiet>12)line=api.waiting?.()?'Slow internet: still downloading, please wait…':'Still working on it, nearly there…';
  else if(now-start>40000&&!d)line='Still working. The first time takes the longest.';
  const key=line+(quiet>45);if(key!==mark){mark=key;detail.textContent=line;if(quiet>45&&navigator.onLine!==false){const b=document.createElement('button');b.textContent='Try again';b.onclick=()=>location.reload();detail.append(b);}}
 };
 const beat=setInterval(()=>{if(ready||stopped)return;
  // towards what is really done, and then slowly on towards the end of the running step, never past it
  shown=shown<goal?Math.min(goal,shown+Math.max(.004,(goal-shown)*.35)):shown+Math.max(0,cap-shown)*.012;paint();},250);
 const api={
  /** what is happening now; from and to are parts of the whole (0 to 1). say() gives the small line below. */
  stage(t,from,to,say){text=t;goal=Math.max(goal,from);cap=Math.max(goal,to);info=say||(()=>'');api.alive();paint();},
  at(v){v=Math.max(0,Math.min(1,v));if(v>goal+.0005){goal=v;cap=Math.max(cap,v);api.alive();}},
  alive(){live=performance.now();},
  done(){ready=true;clearInterval(beat);paint();},
  fail(){stopped=true;clearInterval(beat);},
  // lets the page draw what was just said before something heavy begins
  breathe:()=>new Promise(r=>{let f=false;const go=()=>{if(!f){f=true;setTimeout(r,0);}};requestAnimationFrame(go);setTimeout(go,80);}),
  /** the travelling screen, while another place is drawn */
  sky(on,title='Flying you there…',sub='Drawing the islands from the satellite map'){if(!held){if(!on)return;held=document.createElement('div');held.className='ld-sky';held.innerHTML='<i></i><i></i><i></i><b>✈</b><span></span><u></u><small></small>';document.body.append(held);}
   if(on){held.children[4].textContent=title;held.children[6].textContent=sub;}if(held.hidden===!!on)held.hidden=!on;},
 };
 shown=.01;paint();return api;
}
