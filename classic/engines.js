// Every engine of a plane on its own: its switch, its start-up, its lever, its propeller or fan. Used in flight and while walking round a plane.
// The rest of the game goes on speaking of all engines together: st.engOff (none is on) and st.engStart (seconds until the first one runs).
// Whoever sets those two switches all engines at once; step() notices it.
export const START=5;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
/** What an engine gives now: 0 off or starting, 1 running. */
export const gives=e=>e.on&&e.start<=0?1:0;
/** Share of the full thrust (1 = all run with the lever), and how much more the right side pulls than the left (-1 to 1: the nose goes to the weak side). */
export function thrust(es,thr=1,split=false){
 if(!es.length)return {share:1,pull:0};
 let sum=0,L=0,R=0;for(const e of es){const p=gives(e)*(split?clamp(e.lever/Math.max(thr,.02)):1);sum+=p;if(e.side==='L')L+=p;else R+=p;}
 return {share:sum/es.length,pull:clamp((R-L)/(es.length/2),-1,1)};
}
/** Brings the engines and the two common switches together. seen: what the common switches said after the last step. */
export function together(es,st,seen){
 if(st.engOff!==seen.off||st.engStart>seen.start+.01)for(const e of es){e.on=!st.engOff;e.start=e.on?st.engStart:0;}
 settle(es,st,seen);
}
export function settle(es,st,seen){
 const on=es.filter(e=>e.on),run=on.some(e=>e.start<=0);
 st.engOff=!on.length;st.engStart=on.length&&!run?Math.min(...on.map(e=>e.start)):0;seen.off=st.engOff;seen.start=st.engStart;
}
export function createEngines({THREE:T,st,plane,flying,planes,fuel,toast,split=()=>false}){
 const seen={off:false,start:0,thr:0};let changed=0;
 function list(P){
  if(P.engs)return P.engs;const act=P.actions[P.spec.spin];if(!act)return P.engs=[];
  const clip=act.getClip(),v=new T.Vector3(),es=[];P.root.updateMatrixWorld(true);act.stop();
  clip.tracks.forEach((t,i)=>{const node=P.root.getObjectByName(t.name.split('.')[0]);if(!node)return;
   const box=new T.Box3().setFromObject(node),at=P.root.worldToLocal(box.isEmpty()?node.getWorldPosition(v).clone():box.getCenter(v).clone()),s=box.getSize(new T.Vector3());
   const a=P.mixer.clipAction(new T.AnimationClip(clip.name+'#'+i,clip.duration,[t]));a.setLoop(T.LoopRepeat).play();a.timeScale=0;
   es.push({act:a,at,r:Math.max(.6,Math.min(3,Math.max(s.x,s.y)/2||1)),side:at.x>0?'L':'R',on:false,start:0,run:0,ts:0,lever:0});});
  es.sort((a,b)=>b.at.x-a.at.x).forEach((e,i)=>{e.n=i+1;e.label=es.length===2?(e.side==='L'?'Left engine':'Right engine'):'Engine '+e.n;});
  return P.engs=es;
 }
 const mine=P=>P===plane()&&flying();
 const api={list,seen,
  /** a new flight or a new pilot: all engines do what the common switches say */
  reset(P){if(!P)return;for(const e of list(P)){e.on=!st.engOff;e.start=e.on?st.engStart:0;e.lever=st.thr;}seen.off=st.engOff;seen.start=st.engStart;P.byHand=false;changed++;},
  /** somebody started or stopped engines on foot and now flies this plane: they stay as they are */
  keep(P){settle(list(P),st,seen);changed++;},
  toggle(P,e){
   const f=mine(P);if(f&&st.bellySlide)return toast('Engines secured after belly landing');
   if(e.on){e.on=false;e.start=0;toast(e.label+' off',1100);}
   else{if(fuel(P)<=0)return toast('The tank is empty. Refuel first',2200);if(f)st.fuelOut=false;e.on=true;e.start=START;toast('Starting the '+(e.label[0]==='E'?e.label.toLowerCase():e.label.toLowerCase())+'…',1300);api.onStart?.(P,e);}
   if(f){settle(list(P),st,seen);if(st.engOff)st.thr=0;}else P.byHand=true;changed++;
  },
  all(P,on){for(const e of list(P)){e.on=on;e.start=0;}},
  step(dt){
   const A=flying()?plane():null;if(A){const es=list(A);together(es,st,seen);if(!split()||Math.abs(st.thr-seen.thr)>1e-4)for(const e of es)e.lever=st.thr;seen.thr=st.thr;}
   for(const P of planes()){if(!P.engs)continue;let n=0;const es=P.engs;
    for(const e of es){if(e.on&&e.start>0&&(e.start-=dt)<=0){e.start=0;n++;changed++;if(P===A||P.byHand)toast(es.every(q=>q.on&&q.start<=0)&&es.length>1?'Engines running':e.label+' running',1200);}
     const w=e.on?1-e.start/START:0;e.run=w>e.run?w:Math.max(w,e.run-dt*.45);}
    if(P===A)settle(es,st,seen);}
  },
  /** one lever for each engine: the common lever is the highest of them */
  lever(P,e,v){e.lever=clamp(v);st.thr=seen.thr=Math.max(...list(P).map(q=>q.lever));},
  thrust:P=>P.spec.tilt?{share:list(P).some(gives)?1:0,pull:0}:thrust(list(P),st.thr,split()),   // the tiltrotor's rotors are joined by a shaft: one engine turns both
  sideOff:(P,k)=>list(P).filter(e=>'engine'+e.side===k).every(e=>!e.on),
  any:P=>!!P.engs?.some(e=>e.on||e.run>.02),
  spin(P,dt){
   if(!P.engs&&!mine(P))return;const f=mine(P),es=list(P),n=st.eng?st.eng.n:st.thr;let top=0;
   for(const e of es){e.go=f&&st.crashed||!e.on?0:e.start>0?.7*(1-e.start/START):.6+(f?n*(split()?clamp(e.lever/Math.max(st.thr,.02)):1):0)*2.2;top=Math.max(top,e.go);}
   for(const e of es){const g=P.spec.tilt?top:e.go;e.ts+=(g-e.ts)*Math.min(1,dt*(g>e.ts?1.5:.6));e.act.timeScale=e.ts<.01?0:e.ts;}
   P.spinTS=Math.max(0,...es.map(e=>e.ts));
  },
  /** for engine_audio.js: how far the engines turn, and what is missing on each side */
  sound(P){const es=list(P),spool=Math.max(0,...es.map(e=>e.run)),out={spool,engineL:0,engineR:0};if(spool>0)for(const k of ['L','R']){const s=es.filter(e=>e.side===k);if(s.length)out['engine'+k]=1-s.reduce((a,e)=>a+e.run,0)/s.length/spool;}
   const d=P.damage||{};for(const k of ['engineL','engineR'])out[k]=1-(1-out[k])*(1-clamp(d[k]||0));return out;},
  get changed(){return changed;}};
 return api;
}
