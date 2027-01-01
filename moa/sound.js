// Sound: engines from the sim's own recordings, sea and rain made from noise, tower and pilots from recorded lines through a radio, and quiet music. How they were made: audio/README.md.
import {SET} from './settings.js?v=4';
const at=p=>new URL('../classic/audio/engines/'+p+'.mp3',import.meta.url).href;
const here=p=>new URL('./audio/'+p,import.meta.url).href,TUNES=['lagoon','evening','crossing'];
// the same voice always flies for the same airline
const pilot=a=>'p'+[...a].reduce((n,c)=>n+c.charCodeAt(0),0)%4,pick=a=>a[Math.floor(Math.random()*a.length)];
export class Sound{
  constructor(){this.ctx=null;this.L={};this.said=0;const go=()=>{try{this.start()}catch{}};for(const n of['pointerdown','pointerup','click','keydown'])addEventListener(n,go,true);document.addEventListener('visibilitychange',()=>{if(!this.ctx)return;if(document.hidden){this.ctx.suspend();this.tune?.pause();this.Q=[]}else{this.ctx.resume();this.music()}});this.Q=[];this.clips=new Map()}
  start(){if(this.ctx){if(this.ctx.state!=='running'&&!document.hidden)this.ctx.resume();if(this.tune?.paused)this.music();return}const C=this.ctx=new (window.AudioContext||webkitAudioContext)(),bus=to=>{const g=C.createGain();g.connect(to);return g};this.master=bus(C.destination);for(const k of['atc','sea','eng','ui','mus'])this[k]=bus(this.master);this.set();this.levels();this.music();
    const b=C.createBuffer(1,C.sampleRate*4,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.noise=b;
    const hiss=(type,f,g)=>{const s=C.createBufferSource(),q=C.createBiquadFilter(),v=C.createGain();s.buffer=b;s.loop=true;q.type=type;q.frequency.value=f;v.gain.value=g;s.connect(q).connect(v).connect(this.sea);s.start();return v};
    const w=hiss('lowpass',420,.1),o=C.createOscillator(),og=C.createGain();o.frequency.value=.11;og.gain.value=.05;o.connect(og).connect(w.gain);o.start();this.wet=hiss('highpass',2600,0);
    for(const[k,n,loop]of[['ji','jet-idle',7],['pi','prop-idle',5.05],['jr','jet-roar',0],['ph','prop-high',0]])fetch(at(n)).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>C.decodeAudioData(a)).then(buf=>{const s=C.createBufferSource(),g=C.createGain();s.buffer=buf;s.loop=true;s.loopStart=.05;s.loopEnd=loop?Math.min(loop,buf.duration-.05):buf.duration-.08;g.gain.value=0;s.connect(g).connect(this.eng);s.start();this.L[k]=g}).catch(()=>{})}
  levels(){if(!this.ctx)return;const t=this.ctx.currentTime,s=(g,v)=>g.gain.setTargetAtTime(v,t,.05);s(this.master,SET.master);s(this.atc,SET.atc);s(this.sea,SET.sea);s(this.eng,SET.eng);s(this.ui,SET.ui);s(this.mus,SET.music*(this.busy?.45:1));this.music()}
  tone(F,bus=this.ui,v=.07){if(!this.ctx)return;const C=this.ctx,t=C.currentTime;F.forEach((f,i)=>{const o=C.createOscillator(),g=C.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t+i*.08);g.gain.linearRampToValueAtTime(v,t+i*.08+.012);g.gain.exponentialRampToValueAtTime(.0005,t+i*.08+.28);o.connect(g).connect(bus);o.start(t+i*.08);o.stop(t+i*.08+.3)})}
  tap(){this.tone([720],this.ui,.03)}ok(){this.tone([660,880])}call(){if(this.ctx)this.tone([520],this.atc,.07)}
  // ---------- music: three long pieces one after another, with a pause between them
  music(){if(!this.ctx)return;const on=SET.music*SET.master>.005&&!document.hidden;if(!this.tune){if(!on)return;const a=this.tune=new Audio();a.preload='none';this.ti=Math.floor(Math.random()*TUNES.length);a.src=here(TUNES[this.ti]+'.m4a');this.ctx.createMediaElementSource(a).connect(this.mus);a.onended=()=>{this.ti=(this.ti+1)%TUNES.length;a.src=here(TUNES[this.ti]+'.m4a');this.rest=1;setTimeout(()=>{this.rest=0;this.music()},9000)}}
    if(!on)this.tune.pause();else if(this.tune.paused&&!this.rest)this.tune.play().catch(()=>{})}
  // ---------- radio. What a small airband set does to a voice: a narrow band, some bite, steady loudness
  set(){const C=this.ctx,f=(type,hz,q=.7,g=0)=>{const n=C.createBiquadFilter();n.type=type;n.frequency.value=hz;n.Q.value=q;n.gain.value=g;return n},d=C.createWaveShaper(),k=C.createDynamicsCompressor(),c=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1;c[i]=Math.tanh(x*2.6)*.72}d.curve=c;k.threshold.value=-24;k.ratio.value=6;k.attack.value=.004;k.release.value=.12;
    const a=this.air=f('highpass',330);a.connect(f('highpass',330)).connect(f('peaking',1750,.8,6)).connect(d).connect(f('lowpass',3000)).connect(f('lowpass',3300)).connect(k).connect(this.atc);
    fetch(here('voices-1.json')).then(r=>r.ok?r.json():Promise.reject()).then(async ix=>{const r=await fetch(here('voices-1.bin'));if(!r.ok)throw 0;this.bin=await r.arrayBuffer();this.ix=ix}).catch(()=>{})}
  async clip(k){let c=this.clips.get(k);if(!c){const[a,n]=this.ix[k];c=this.ctx.decodeAudioData(this.bin.slice(a,a+n));this.clips.set(k,c);if(this.clips.size>70)this.clips.delete(this.clips.keys().next().value)}return c}
  // what is said, tower first: callsign then order; pilots end with their callsign
  words(kind,f,id,rw){const[a,n]=f.num.split(' '),p=pilot(a),tw=this.ix['t|'+f.num]?['t|'+f.num]:['t|'+a,...[...n].map(c=>'t|d'+c)],me=this.ix['p|'+f.num]?['p|'+f.num]:['p|'+a,...[...n].map(c=>p+'|d'+c)],w=f.water,ab=pick(['a','b']);
    const T=x=>({who:0,k:[...tw,'t|'+x]}),P=x=>({who:1,k:[p+'|'+x,...me]});
    return{inbound:[P('hi'+id)],hold:[P('ready')],land:[T((w?'wland':'land'+rw)+ab),P(w?'wland':'land'+rw)],push:[T((w?'cast':'push')+ab),P(w?'cast':'push')],off:[T((w?'woff':'off'+rw)+ab),P(w?'woff':'off'+rw)],welcome:[T('wel'+id)]}[kind]}
  // calls wait their turn. When it gets busy, greetings are left out first, then the read-backs
  radio(kind,f,id,rw){if(!this.ctx||!this.ix||SET.atc*SET.master<=.01||document.hidden)return;const L=this.words(kind,f,id,rw),n=this.Q.length;if(n>4||n>1&&['inbound','hold','welcome'].includes(kind))return;this.Q.push(...(n>1?L.slice(0,1):L));this.talk()}
  check(){if(this.ix){this.Q.push({who:0,k:['t|check']});this.talk()}}
  async talk(){if(this.busy)return;this.busy=1;this.levels();const C=this.ctx;try{while(this.Q.length){const m=this.Q.shift(),B=await Promise.all(m.k.filter(k=>this.ix[k]).map(k=>this.clip(k)));if(C.state!=='running')break;let t=C.currentTime+.05;const t0=t,g=C.createGain();g.gain.value=m.who?.92:1;g.connect(this.air);t+=.1;B.forEach((b,i)=>{const s=C.createBufferSource();s.buffer=b;s.connect(g);s.start(t);t+=b.duration+(i<B.length-1?(b.duration<.6?.0:.07):0)});
      // the open carrier under the voice, the key click and the squelch tail; pilots also have their engines behind them
      const h=(a,b,v,type,hz)=>{const s=C.createBufferSource(),q=C.createBiquadFilter(),e=C.createGain();s.buffer=this.noise;s.loop=true;q.type=type;q.frequency.value=hz;e.gain.setValueAtTime(0,a);e.gain.linearRampToValueAtTime(v,a+.008);e.gain.setValueAtTime(v,b-.012);e.gain.linearRampToValueAtTime(0,b);s.connect(q).connect(e).connect(this.air);s.start(a,Math.random()*3);s.stop(b+.02)};
      h(t0,t+.05,m.who?.02:.008,'bandpass',1900);if(m.who)h(t0,t+.05,.07,'lowpass',520);h(t+.05,t+.05+(m.who?.13:.07),.13,'bandpass',2100);
      await new Promise(r=>setTimeout(r,(t-C.currentTime+.35+Math.random()*.35)*1000))}}catch{}this.busy=0;this.levels()}
  hush(){this.Q=[]}
  // engines heard from where the camera is
  engines(G,cam,run){if(!this.ctx)return;const v={ji:0,pi:0,jr:0,ph:0};if(run)for(const f of G.flights){if(!f.vis)continue;const d=Math.hypot(f.x-cam.x,f.y-cam.y,f.z-cam.z),k=Math.min(1,(150/Math.max(60,d))**1.3),on=!['stand','service','ready','pushq'].includes(f.st),hard=f.st==='takeoff'||f.st==='climb'||f.st==='roll'&&f.v>40;if(!on)continue;if(f.jet){v.ji+=k*(hard?.2:.5);v.jr+=hard?k*.9:0}else{v.pi+=k*(hard?.15:.45);v.ph+=hard||f.st==='final'?k*.7:0}}
    const t=this.ctx.currentTime;for(const k in v)this.L[k]?.gain.setTargetAtTime(Math.min(.9,v[k]),t,.35)}
  touch(wet){if(!this.ctx||document.hidden)return;const C=this.ctx;(this.skid??=fetch(new URL('../classic/audio/'+(wet?'splash':'tyre-skid')+'.mp3',import.meta.url)).then(r=>r.arrayBuffer()).then(a=>C.decodeAudioData(a)).catch(()=>null)).then(b=>{this.skid=null;if(!b)return;const s=C.createBufferSource(),g=C.createGain();g.gain.value=.5;s.buffer=b;s.connect(g).connect(this.eng);s.start()})}
  spray(on){if(!this.ctx)return;if(!this.sp){const C=this.ctx,s=C.createBufferSource(),q=C.createBiquadFilter();this.sp=C.createGain();s.buffer=this.noise;s.loop=true;q.type='bandpass';q.frequency.value=3200;this.sp.gain.value=0;s.connect(q).connect(this.sp).connect(this.ui);s.start()}this.sp.gain.setTargetAtTime(on?.22:0,this.ctx.currentTime,.05)}
  rain(on){if(this.wet)this.wet.gain.setTargetAtTime(on?.05:0,this.ctx.currentTime,1.5)}
}
