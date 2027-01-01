// Sound: engines from the sim's own recordings, sea and rain made from noise, the tower's radio by the device's voice.
import {SET} from './settings.js';
const at=p=>new URL('../classic/audio/engines/'+p+'.mp3',import.meta.url).href;
const ABC=['Alpha','Bravo','Charlie','Delta','Echo','Foxtrot','Golf','Hotel','India','Juliett','Kilo','Lima','Mike','November','Oscar','Papa','Quebec','Romeo','Sierra','Tango','Uniform','Victor','Whiskey','X-ray','Yankee','Zulu'],NUM=['zero','one','two','three','four','five','six','seven','eight','niner'];
const digits=s=>[...String(s)].map(c=>NUM[c]??c).join(' ');
export const spoken=num=>{const[a,b]=num.split(' ');return[...a].map(c=>ABC[c.charCodeAt(0)-65]||NUM[c]||c).join(' ')+' '+digits(b)};
export class Sound{
  constructor(){this.ctx=null;this.L={};this.said=0;const go=()=>{try{this.start()}catch{}};addEventListener('pointerdown',go,true);addEventListener('keydown',go,true);document.addEventListener('visibilitychange',()=>{if(!this.ctx)return;document.hidden?this.ctx.suspend():this.ctx.resume();if(document.hidden)speechSynthesis?.cancel()})}
  start(){if(this.ctx){if(this.ctx.state==='suspended'&&!document.hidden)this.ctx.resume();return}const C=this.ctx=new (window.AudioContext||webkitAudioContext)(),bus=to=>{const g=C.createGain();g.connect(to);return g};this.master=bus(C.destination);for(const k of['atc','sea','eng','ui'])this[k]=bus(this.master);this.levels();
    const b=C.createBuffer(1,C.sampleRate*4,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.noise=b;
    const hiss=(type,f,g)=>{const s=C.createBufferSource(),q=C.createBiquadFilter(),v=C.createGain();s.buffer=b;s.loop=true;q.type=type;q.frequency.value=f;v.gain.value=g;s.connect(q).connect(v).connect(this.sea);s.start();return v};
    const w=hiss('lowpass',420,.1),o=C.createOscillator(),og=C.createGain();o.frequency.value=.11;og.gain.value=.05;o.connect(og).connect(w.gain);o.start();this.wet=hiss('highpass',2600,0);
    for(const[k,n,loop]of[['ji','jet-idle',7],['pi','prop-idle',5.05],['jr','jet-roar',0],['ph','prop-high',0]])fetch(at(n)).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(a=>C.decodeAudioData(a)).then(buf=>{const s=C.createBufferSource(),g=C.createGain();s.buffer=buf;s.loop=true;s.loopStart=.05;s.loopEnd=loop?Math.min(loop,buf.duration-.05):buf.duration-.08;g.gain.value=0;s.connect(g).connect(this.eng);s.start();this.L[k]=g}).catch(()=>{})}
  levels(){if(!this.ctx)return;const t=this.ctx.currentTime,s=(g,v)=>g.gain.setTargetAtTime(v,t,.05);s(this.master,SET.master);s(this.atc,SET.atc);s(this.sea,SET.sea);s(this.eng,SET.eng);s(this.ui,SET.ui)}
  tone(F,bus=this.ui,v=.07){if(!this.ctx)return;const C=this.ctx,t=C.currentTime;F.forEach((f,i)=>{const o=C.createOscillator(),g=C.createGain();o.frequency.value=f;g.gain.setValueAtTime(0,t+i*.08);g.gain.linearRampToValueAtTime(v,t+i*.08+.012);g.gain.exponentialRampToValueAtTime(.0005,t+i*.08+.28);o.connect(g).connect(bus);o.start(t+i*.08);o.stop(t+i*.08+.3)})}
  tap(){this.tone([720],this.ui,.03)}ok(){this.tone([660,880])}call(){if(this.ctx)this.tone([520],this.atc,.07)}
  // a radio call, kept short; when calls pile up the older ones are dropped
  say(text,pilot){if(!this.ctx||SET.atc*SET.master<=.01||document.hidden)return;const C=this.ctx,t=C.currentTime,s=C.createBufferSource(),q=C.createBiquadFilter(),g=C.createGain();s.buffer=this.noise;q.type='bandpass';q.frequency.value=1800;g.gain.setValueAtTime(.12,t);g.gain.linearRampToValueAtTime(0,t+.11);s.connect(q).connect(g).connect(this.atc);s.start(t);s.stop(t+.12);
    const S=window.speechSynthesis;if(!S||!window.SpeechSynthesisUtterance)return;if(S.pending)S.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-GB';u.rate=1.12;u.pitch=pilot?.8:1.1;u.volume=Math.min(1,SET.atc*SET.master);S.speak(u)}
  // engines heard from where the camera is
  engines(G,cam,run){if(!this.ctx)return;const v={ji:0,pi:0,jr:0,ph:0};if(run)for(const f of G.flights){if(!f.vis)continue;const d=Math.hypot(f.x-cam.x,f.y-cam.y,f.z-cam.z),k=Math.min(1,(150/Math.max(60,d))**1.3),on=!['stand','service','ready','pushq'].includes(f.st),hard=f.st==='takeoff'||f.st==='climb'||f.st==='roll'&&f.v>40;if(!on)continue;if(f.jet){v.ji+=k*(hard?.2:.5);v.jr+=hard?k*.9:0}else{v.pi+=k*(hard?.15:.45);v.ph+=hard||f.st==='final'?k*.7:0}}
    const t=this.ctx.currentTime;for(const k in v)this.L[k]?.gain.setTargetAtTime(Math.min(.9,v[k]),t,.35)}
  spray(on){if(!this.ctx)return;if(!this.sp){const C=this.ctx,s=C.createBufferSource(),q=C.createBiquadFilter();this.sp=C.createGain();s.buffer=this.noise;s.loop=true;q.type='bandpass';q.frequency.value=3200;this.sp.gain.value=0;s.connect(q).connect(this.sp).connect(this.ui);s.start()}this.sp.gain.setTargetAtTime(on?.22:0,this.ctx.currentTime,.05)}
  rain(on){if(this.wet)this.wet.gain.setTargetAtTime(on?.05:0,this.ctx.currentTime,1.5)}
}
