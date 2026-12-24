// Thumbs, keys, mouse and pads, all at once. ui.js draws what stands in ctx.input; an element with [data-ui] keeps its own pointers.
const clamp=(x,a,b)=>x<a?a:x>b?b:x,FLAPS=[0,.27,.54,1];
// the one table: what a key (KeyboardEvent.code) does
export const BINDS={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'push',KeyW:'push',ArrowDown:'pull',KeyS:'pull',ShiftLeft:'more',ShiftRight:'more',Equal:'more',NumpadAdd:'more',PageUp:'more',ControlLeft:'less',ControlRight:'less',Minus:'less',NumpadSubtract:'less',PageDown:'less',KeyZ:'less',
  KeyF:'flapDown',KeyV:'flapUp',KeyQ:'rudL',KeyE:'rudR',KeyR:'reverse',KeyB:'waterRudder',KeyC:'cam',KeyM:'map',KeyP:'pause',Escape:'pause',Space:'skip',KeyT:'skip',KeyH:'hints',Slash:'help',KeyX:'auto',KeyG:'warp',BracketLeft:'trimDn',BracketRight:'trimUp',Digit1:'cam1',Digit2:'cam2',Digit3:'cam3',Digit4:'cam4',Digit5:'cam5',Digit6:'cam6',Digit7:'cam7',Home:'centre',KeyU:'undock'};
export const PAD={0:'skip',1:'reverse',2:'flapDown',3:'flapUp',4:'rudL',5:'rudR',6:'less',7:'more',8:'map',9:'pause',10:'centre',12:'cam',13:'centre',14:'camPrev',15:'cam'};
const HOLD=new Set(['left','right','push','pull','more','less','rudL','rudR','reverse','trimDn','trimUp']);

export function input(ctx,act,el=globalThis.window){
  const I={enabled:true,device:matchMedia('(pointer:coarse)').matches?'touch':'keys',stick:{x:0,y:0,on:false,cx:0,cy:0,r:64},thr:0,thrOn:false,flaps:0,rudder:0,wrud:'auto',trim:0,look:{yaw:0,pitch:0,on:false,zoom:1,t:0},invertY:false,sens:1,binds:BINDS,pad:PAD,manualFlaps:false},
    P=new Map(),down=new Set(),key={x:0,y:0,r:0},padDown={},st=I.stick,L=I.look;let rev=0,tap=0,tapX=0,tapY=0,pinch=0;
  const W=()=>innerWidth,H=()=>innerHeight,dev=d=>{if(I.device!==d){I.device=d;ctx.emit('input',d)}};
  // a tablet: the same limits as ipad.css. the strip of the lever and the reach of the stick are made for thumbs at its edges
  const tab=()=>Math.min(W(),H())>=600,rad=()=>{const m=Math.min(W(),H());return tab()?clamp(m*.12,84,104):clamp(m*.17,46,86)};
  I.zones=()=>{const w=W(),h=H();if(tab()){const t=clamp(w*.13,112,150),b=h-56;return{stick:[0,h*.3,w*.42,h],thr:[w-t,b-Math.min(h*.52,430),w,b]}}const t=Math.max(84,w*.16);return{stick:[0,h*.25,w*.45,h],thr:[w-t,h*(w<h?.25:.3),w,h*.87]}};
  I.home=()=>{const w=W(),h=H(),r=rad();if(tab())return[r+48,h-r-92,r];return[Math.max(r+22,w*.07+r),h-Math.max(r+74,h*.15+r),r]};   // where the stick rests until a thumb takes it
  I.thrPos=v=>v>.001?.2+.8*v:v<-.001?.14*(1+v):.17;
  const thrAt=p=>p>.2?Math.min(1,(p-.2)/.8):p<.14?-Math.min(1,(.14-p)/.14):0;
  I.setThr=v=>{I.thr=clamp(v,-1,1)};I.setFlaps=(v,own=true)=>{v=clamp(v,0,1);if(own)I.manualFlaps=true;if(Math.abs(v-I.flaps)>.01){I.flaps=v;ctx.emit('flaps',v)}};
  I.flapStep=d=>{let i=0;FLAPS.forEach((f,k)=>{if(Math.abs(f-I.flaps)<Math.abs(FLAPS[i]-I.flaps))i=k});I.setFlaps(FLAPS[clamp(i+Math.sign(d),0,3)])};
  I.sync=c=>{I.thr=c.rev>0?-c.rev:c.thr;if(I.flaps!==c.flaps){I.flaps=c.flaps;ctx.emit('flaps',c.flaps)}};
  I.press=(a,on)=>{if(!on)down.delete(a);else if(I.enabled){dev('touch');down.add(a)}};   // buttons on the glass that are held, such as the rudder
  I.centre=()=>{L.back=true;L.zoom=1};
  I.clear=()=>{P.clear();down.clear();st.on=false;st.x=st.y=0;I.thrOn=false;L.on=false;rev=0;key.x=key.y=key.r=0;pinch=0};
  // ---------- fingers and mouse. each finger keeps the job it had when it came down
  const inZ=(z,x,y)=>x>=z[0]&&x<=z[2]&&y>=z[1]&&y<=z[3],mine=e=>I.enabled&&!e.target?.closest?.('[data-ui]'),job=j=>[...P.values()].filter(p=>p.job===j);
  const downF=e=>{if(!mine(e))return;const x=e.clientX,y=e.clientY,p={id:e.pointerId,x0:x,y0:y,x,y,t:performance.now(),far:0,job:'look'};
    if(e.pointerType!=='mouse'){dev('touch');const z=I.zones();if(inZ(z.stick,x,y)&&!job('stick').length){p.job='stick';st.on=true;st.r=rad()/I.sens;st.cx=x;st.cy=y;st.x=st.y=0}else if(inZ(z.thr,x,y)&&!job('thr').length){p.job='thr';p.h=z.thr[3]-z.thr[1];p.p0=I.thrPos(I.thr);const at=(z.thr[3]-y)/p.h;p.near=Math.abs(at-p.p0)*p.h<38;p.low=I.thr<=.02&&p.near;if(!p.near)p.go=clamp(at,.17,1);I.thrOn=true}}   // beside the knob the lever comes to the finger, on it the lever stays where it is
    P.set(e.pointerId,p);if(p.job==='look'){L.on=true;L.back=false}};
  const moveF=e=>{const p=P.get(e.pointerId);if(!p)return;const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;p.far+=Math.abs(dx)+Math.abs(dy);p.x=x;p.y=y;
    if(p.job==='stick'){let ax=x-st.cx,ay=y-st.cy;const d=Math.hypot(ax,ay),r=st.r;if(d>r*1.12){const k=(d-r*1.12)/d;st.cx+=ax*k;st.cy+=ay*k;ax=x-st.cx;ay=y-st.cy}   // the pad comes along when the thumb goes far
      const f=v=>{const a=Math.abs(v)/r;return Math.sign(v)*clamp((a-.07)/.93,0,1)};st.x=f(ax);st.y=f(ay)*(I.invertY?-1:1)}
    else if(p.job==='thr'){if(p.go!==undefined){p.go=clamp(p.go-dy/p.h,.17,1);return}let v=thrAt(p.p0+(p.y0-y)/p.h);if(v<0&&(!p.low||!ctx.ac.onWater))v=0;I.thr=v}
    else{const l=job('look');if(l.length>1){const d=Math.hypot(l[0].x-l[1].x,l[0].y-l[1].y);if(pinch)L.zoom=clamp(L.zoom*d/pinch,.6,4);pinch=d;turn(dx*.5,dy*.5)}else{pinch=0;turn(dx,dy)}}};
  const turn=(dx,dy)=>{const k=2.6/Math.max(500,Math.min(W(),H()*1.6))/Math.sqrt(L.zoom);L.yaw=Math.atan2(Math.sin(L.yaw+dx*k),Math.cos(L.yaw+dx*k));L.pitch=clamp(L.pitch+dy*k,-1.35,1.2);L.t=0};
  const upF=e=>{const p=P.get(e.pointerId);if(!p)return;P.delete(e.pointerId);if(p.job==='stick'){st.on=false;st.x=st.y=0}else if(p.job==='thr')I.thrOn=job('thr').length>0;else{L.on=job('look').length>0;pinch=0;const n=performance.now();if(p.far<14&&n-p.t<280){if(n-tap<380&&Math.hypot(p.x-tapX,p.y-tapY)<50){I.centre();tap=0}else{tap=n;tapX=p.x;tapY=p.y}}}};
  el.addEventListener('pointerdown',downF);el.addEventListener('pointermove',moveF);el.addEventListener('pointerup',upF);el.addEventListener('pointercancel',upF);
  // no scrolling, no magnifier, no late clicks on the picture
  document.addEventListener('touchstart',e=>{if(!e.target?.closest?.('[data-ui]')&&e.cancelable)e.preventDefault()},{passive:false});document.addEventListener('touchmove',e=>{if(!e.target?.closest?.('[data-ui]')&&e.cancelable)e.preventDefault()},{passive:false});
  for(const n of['gesturestart','gesturechange'])document.addEventListener(n,e=>e.preventDefault(),{passive:false});   // Safari on the iPad would zoom the whole page
  el.addEventListener('contextmenu',e=>{if(!e.target?.closest?.('[data-ui]'))e.preventDefault()});el.addEventListener('wheel',e=>{if(!mine(e))return;L.zoom=clamp(L.zoom*Math.exp(-e.deltaY*.0012),.6,4);L.t=0},{passive:true});
  // ---------- keys
  const text=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||'')||e.target?.isContentEditable;
  el.addEventListener('keydown',e=>{if(text(e)||e.metaKey||e.altKey)return;const a=I.binds[e.code];if(!a)return;if(a==='pause'||a==='map'||a==='hints'||a==='help'){if(!e.repeat)ctx.emit('key',a);return}if(!I.enabled)return;if(!/^(Shift|Control)/.test(e.code))e.preventDefault();dev('keys');if(HOLD.has(a)){down.add(a);if(!e.repeat&&(a==='more'||a==='less'))I.nudge=0}else if(!e.repeat)act(a)});
  el.addEventListener('keyup',e=>{const a=I.binds[e.code];if(a){down.delete(a);if(a==='reverse')rev=0}});
  for(const n of['blur','orientationchange'])el.addEventListener(n,I.clear);let rw=innerWidth;el.addEventListener('resize',()=>{if(Math.abs(innerWidth-rw)>2){rw=innerWidth;I.clear()}});   // bars of the browser that slide away must not take the stick out of the hand
  document.addEventListener('visibilitychange',()=>{if(document.hidden)I.clear()});
  // ---------- once a picture
  const dz=(v,d=.12)=>{const a=Math.abs(v);return a<d?0:Math.sign(v)*(a-d)/(1-d)},go=(v,to,up,dn,dt)=>{const r=(Math.sign(to)!==Math.sign(v)||Math.abs(to)<Math.abs(v)?dn:up)*dt;return v+clamp(to-v,-r,r)};
  const O={x:0,y:0,rud:0,mix:0,on:false};I.out=O;
  I.update=dt=>{const pd={};let px=0,py=0;for(const g of navigator.getGamepads?.()||[]){if(!g||!g.connected||g.mapping&&g.mapping!=='standard')continue;px=dz(g.axes[0]||0);py=dz(g.axes[1]||0);const lx=dz(g.axes[2]||0,.15),ly=dz(g.axes[3]||0,.15);if(lx||ly){L.yaw-=lx*dt*2.6;L.pitch=clamp(L.pitch-ly*dt*1.8,-1.35,1.2);L.t=0;L.back=false}
        g.buttons.forEach((b,i)=>{const a=I.pad[i];if(!a)return;if(b.pressed||b.value>.15){dev('pad');pd[a]=Math.max(pd[a]||0,b.value||1);if(!padDown[i]){padDown[i]=true;if(!HOLD.has(a)){if(a==='pause'||a==='map')ctx.emit('key',a);else if(I.enabled)act(a)}}}else padDown[i]=false});if(px||py)dev('pad');break}
    if(!I.enabled){O.x=O.y=O.rud=0;O.on=false;return O}
    for(const p of P.values())if(p.go!==undefined){const a=I.thrPos(I.thr),b=a+clamp(p.go-a,-2.4*dt,2.4*dt);I.thr=Math.max(0,thrAt(b));if(Math.abs(p.go-I.thrPos(I.thr))<.012){p.p0=I.thrPos(I.thr);p.y0=p.y;p.go=undefined}}
    const h=a=>down.has(a)?1:pd[a]||0,iy=I.invertY?-1:1;key.x=go(key.x,h('right')-h('left'),2.4,5,dt);key.y=go(key.y,(h('pull')-h('push'))*iy,1.9,4.5,dt);key.r=go(key.r,h('rudR')-h('rudL'),3,5,dt);
    const m=h('more')-h('less');if(m){let v=I.thr+m*dt*(I.thr<0?1.4:.5);if(I.thr>=0&&v<0)v=0;if(I.thr<0&&v>0)v=0;I.thr=clamp(v,-1,1)}
    if(h('reverse')){if(ctx.ac.onWater){I.thr=Math.min(I.thr,0);I.thr=Math.max(-.75,I.thr-dt*1.6);rev=1}else I.thr=Math.max(0,I.thr-dt*1.5)}else if(rev){rev=0;I.thr=0}
    if(!ctx.ac.onWater&&I.thr<0)I.thr=0;I.trim=(h('trimUp')-h('trimDn'));
    if(st.on){O.x=st.x;O.y=st.y}else if(px||py){O.x=px;O.y=py*iy}else{O.x=key.x;O.y=key.y}if(!st.on&&I.device!=='touch'){st.x=O.x;st.y=O.y}
    O.rud=I.rudder=clamp(key.r,-1,1);O.mix=I.device==='touch'?1:.8;O.on=Math.abs(O.x)+Math.abs(O.y)>.3;
    // the view goes back by itself once the pilot is busy flying again
    L.t+=dt;if(!L.on&&(L.back||L.t>6&&O.on)){const k=Math.exp(-dt*5);L.yaw*=k;L.pitch*=k;if(Math.abs(L.yaw)+Math.abs(L.pitch)<.002){L.yaw=L.pitch=0;L.back=false}}
    return O};
  return I}
