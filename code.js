// Something for those who still know the old code. Listens on keys, pad and swipes, and fetches the rest only when it is needed.
const SEQ='uuddlrlrba',KEY={ArrowUp:'u',ArrowDown:'d',ArrowLeft:'l',ArrowRight:'r',KeyB:'b',KeyA:'a'},PADS={12:'u',13:'d',14:'l',15:'r',1:'b',0:'a'};
export function code(ctx){
  let s='',t=0,busy=false,p=null,was={};
  const open=async()=>{if(busy)return;busy=true;try{ctx.stunt??=await(await import('./stunt.js')).make(ctx);await ctx.stunt.enter()}catch(e){console.error('stunt',e)}busy=false};
  const put=(c,n=performance.now())=>{if(n-t>5000)s='';t=n;s=(s+c).slice(-SEQ.length);if(s===SEQ){s='';open()}};
  addEventListener('keydown',e=>{if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||''))return;const c=KEY[e.code];if(c)put(c,e.timeStamp);else if(!/^(Shift|Control|Alt|Meta)/.test(e.code))s=''},true);
  // a finger: eight swipes anywhere on the screen, then two taps in place of the letters. touch events, because pointers are taken away as soon as a browser thinks of scrolling
  const near=()=>s.endsWith('uuddlrlr')||s.endsWith('uuddlrlrb');
  addEventListener('touchstart',e=>{const q=e.changedTouches[0];p=e.touches.length===1?{id:q.identifier,x:q.clientX,y:q.clientY,t:performance.now()}:null},{capture:true,passive:true});
  addEventListener('touchend',e=>{const q=p,f=[...e.changedTouches].find(v=>v.identifier===q?.id);p=null;if(!q||!f)return;const x=f.clientX-q.x,y=f.clientY-q.y,l=Math.hypot(x,y),ax=Math.abs(x),ay=Math.abs(y);if(performance.now()-q.t>1200)return;
    if(l<16){if(near()){if(e.cancelable)e.preventDefault();e.stopPropagation();put(s.endsWith('b')?'a':'b')}}else if(l>30){put(ax>ay?(x>0?'r':'l'):y>0?'d':'u');if([4,5,6,7,8].some(n=>s.endsWith(SEQ.slice(0,n))))ctx.m.sound?.ui?.('tap')}},{capture:true,passive:false});   // from the fourth on each right one is heard
  if(navigator.getGamepads)setInterval(()=>{if(document.hidden)return;for(const g of navigator.getGamepads()||[])if(g?.connected){for(const i in PADS){const on=!!g.buttons[i]?.pressed;if(on&&!was[i])put(PADS[i]);was[i]=on}break}},50);
  return{open}}
