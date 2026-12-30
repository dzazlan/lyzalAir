import {VehicleLayers} from './vehicle-samples.js?v=10.28.0';
// Real recordings are laid over this (vehicle-samples.js); the made sound below is heard if they are missing, and gives the wind and tyres.
// Original, compact Web Audio engine model for Lyzal Air. One active vehicle voice,
// no audio worklet or frame-sized allocation. Frequencies reflect
// approximate engine firing rates, not recordings or model-specific measurements.
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,Number.isFinite(v)?v:min));
const mix=(a,b,t)=>a+(b-a)*t;
const profiles={
  car:      {hz:[38,132],tone:[1,.46,.27,.12,.06],body:[135,405],cut:[620,1320],rumble:.19,voice:.14,level:.24,wash:.09},
  sport:    {hz:[39,166],tone:[1,.52,.29,.17,.08],body:[155,470],cut:[680,1500],rumble:.18,voice:.16,level:.26,wash:.09},
  van:      {hz:[31,104],tone:[1,.53,.27,.10,.04],body:[120,340],cut:[520,1050],rumble:.23,voice:.13,level:.23,wash:.08},
  heavy:    {hz:[27,83],tone:[1,.58,.25,.11,.04],body:[100,290],cut:[470,900],rumble:.25,voice:.15,level:.24,wash:.075},
  outboard: {hz:[40,155],tone:[1,.40,.19,.10,.04],body:[150,460],cut:[580,1400],rumble:.19,voice:.13,level:.25,wash:.18},
  dhoni:    {hz:[25,80],tone:[1,.61,.29,.12,.055],body:[105,310],cut:[470,930],rumble:.25,voice:.15,level:.24,wash:.15},
  marine:   {hz:[29,94],tone:[1,.52,.24,.10,.04],body:[115,330],cut:[500,1010],rumble:.24,voice:.14,level:.23,wash:.16},
};
export function vehicleSoundProfile(c={}){
 const name=(String(c.kind||'')+' '+String(c.label||'')).toLowerCase();
 if(c.boat){if(/speedboat|outboard|jet ski|jetski/.test(name))return 'outboard';if(/dhoni/.test(name))return 'dhoni';return 'marine';}
 if(/bus|lorry|truck|tanker|pushback|loader|fire engine|fire truck|fire tender/.test(name)||c.len>7.5)return 'heavy';
 if(/van|crew|ambulance|pickup|suv|limousine/.test(name))return 'van';
 if(/sport|roadster|muscle/.test(name))return 'sport';return 'car';
}
export function vehicleSoundState(c,gas){
 const profile=vehicleSoundProfile(c),p=profiles[profile],load=clamp(gas);
 // The game reports 0.12-0.14 at idle. Add a little free rev under
 // power and keep the engine audible while rolling off throttle.
 const idle=c.boat?.14:.12, rpm=clamp((clamp(c.rpm,0,1.1)-idle)/.9);
 const rev=clamp(rpm*.88+load*.12), speed=clamp(Math.abs(Number(c.speed)||0)/Math.max(1,Number(c.gb?.top)||15));
 return {profile,rev,hz:mix(...p.hz,rev),body:mix(...p.body,rev*.75+load*.25),cut:mix(...p.cut,rev*.65+load*.35),
  tone:p.voice*(.58+.40*load+.18*rev),rumble:p.rumble*(.38+.45*load+.18*rev),wash:p.wash*speed**1.25,
  washCut:mix(c.boat?480:350,c.boat?1300:1000,speed),level:p.level*(.42+.40*load+.18*rev)};
}
const noiseCache=new WeakMap(),waves=new WeakMap();
function noise(A){
 let b=noiseCache.get(A);if(b)return b;
 const n=Math.round(A.sampleRate*2.5);b=A.createBuffer(1,n,A.sampleRate);const d=b.getChannelData(0);
 let seed=0x1d29c7e5,slow=0;
 for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const w=seed/2147483648-1;slow=.91*slow+.09*w;d[i]=(.58*w+.42*slow);}
 // The same raised-cosine fade at both ends removes loop clicks. The tone
 // is continuous and masks the short, irregular noise envelope.
 const seam=Math.min(Math.floor(A.sampleRate*.012),Math.floor(n/2));
 for(let i=0;i<seam;i++){const a=.5-.5*Math.cos(Math.PI*i/seam);d[i]*=a;d[n-1-i]*=a;}
 noiseCache.set(A,b);return b;
}
function waveform(A,key){
 let m=waves.get(A);if(!m){m=new Map();waves.set(A,m);}
 if(!m.has(key)){const a=profiles[key].tone;m.set(key,A.createPeriodicWave(new Float32Array(a.length+1),Float32Array.from([0,...a])));}
 return m.get(key);
}
function ramp(param,v,t,d=.11){param.cancelScheduledValues(t);param.setTargetAtTime(v,t,d);}
export class VehicleAudio {
 constructor(A,destination,c){
  this.A=A;this.car=c;this.key=vehicleSoundProfile(c);this.last=-Infinity;this.silent=true;this.dead=false;
  const gain=()=>A.createGain(),filter=(type,f,q=.707)=>{const n=A.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;return n;};
  this.out=gain();this.out.gain.value=0;
  this.tone=gain();this.tone.gain.value=0;this.exhaust=gain();this.exhaust.gain.value=0;this.wash=gain();this.wash.gain.value=0;
  this.body=filter('bandpass',160,.8);this.washLow=filter('lowpass',650,.65);const washHigh=filter('highpass',140,.7),low=filter('highpass',34,.7);this.cut=filter('lowpass',850,.65);
  this.osc=A.createOscillator();this.osc.setPeriodicWave(waveform(A,this.key));this.osc.frequency.value=profiles[this.key].hz[0];
  this.noise=A.createBufferSource();this.noise.buffer=noise(A);this.noise.loop=true;
  this.osc.connect(this.tone);this.tone.connect(low);this.noise.connect(this.body);this.body.connect(this.exhaust);this.exhaust.connect(low);
  this.noise.connect(washHigh);washHigh.connect(this.washLow);this.washLow.connect(this.wash);this.wash.connect(low);
  low.connect(this.cut);this.cut.connect(this.out);this.out.connect(destination);
  this.nodes=[this.osc,this.noise,this.tone,this.exhaust,this.wash,this.body,this.washLow,washHigh,low,this.cut,this.out];
  this.osc.onended=()=>{for(const n of this.nodes)n.disconnect();};
  this.osc.start();this.noise.start(0,Math.random()*1.5);
  this.bed=1;this.hold=-1;
  if(typeof fetch==='function'&&A.decodeAudioData){this.hold=A.currentTime+1.6;this.real=new VehicleLayers(A,destination,c,ok=>{if(ok)this.bed=.06;else{this.real?.dispose();this.real=null;}this.hold=-1;});}   // silent for a moment, so that the first thing heard is the starter
 }
 update(c,gas){
  if(this.dead)return;
  const t=this.A.currentTime;if(!this.silent&&t-this.last<.045)return;
  const s=vehicleSoundState(c,gas);this.last=t;this.silent=false;
  // A small nonrepeating drift gives combustion character without a high
  // electronic whine. All throttle, gear and speed changes glide.
  const wobble=1+.012*Math.sin(t*8.7)+.006*Math.sin(t*13.1);
  ramp(this.osc.frequency,s.hz*wobble,t,.13);ramp(this.body.frequency,s.body,t,.12);
  ramp(this.cut.frequency,s.cut,t,.18);ramp(this.washLow.frequency,s.washCut,t,.18);
  this.real?.update(s.rev,clamp(gas),c.speed);
  ramp(this.tone.gain,s.tone*this.bed,t);ramp(this.exhaust.gain,s.rumble*this.bed,t);ramp(this.wash.gain,s.wash,t,.20);
  ramp(this.out.gain,t<this.hold?0:s.level,t,.13);
 }
 silence(){if(this.dead||this.silent)return;this.silent=true;ramp(this.out.gain,0,this.A.currentTime,.055);this.real?.silence();}
 /** off: the driver got out and switched the engine off. */
 dispose(off=false){
  if(this.dead)return;this.real?.dispose(off&&!this.silent);this.real=null;this.silence();this.dead=true;const t=this.A.currentTime+.24;try{this.noise.stop(t);}catch{}try{this.osc.stop(t);}catch{}
 }
}
