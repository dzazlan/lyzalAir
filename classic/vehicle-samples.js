// Engine sounds of the cars, airport vehicles and boats from real recordings, blended live like those of the planes (engine-samples.js).
// vehicle-audio.js makes a sound in code; VehicleLayers puts the recordings over it. Until they have arrived, and if a file is missing, the made sound plays alone.
// All recordings are CC0; who made them is in data/credits.json. They are cut by tools/cut-vehicle-sounds.py.
export const VEHICLE_FILES_VERSION='10.28.0';   // change it whenever a recording changes
// loop: seconds that repeat. note: the firing note (Hz) of the engine in that recording. Without a loop it is played once.
export const VEHICLE_FILES={
  'car-idle':{loop:5.4907,note:28.4},
  'car-mid':{loop:4.8271,note:67.1},
  'car-high':{loop:4.3353,note:97.8},
  'sport-high':{loop:5.4512,note:132.8},
  'v8-low':{loop:4.3197,note:49.8},
  'v8-high':{loop:4.8382,note:81.8},
  'van-idle':{loop:5.0679,note:26.1},
  'van-mid':{loop:2.9147,note:59.6},
  'van-high':{loop:3.8527,note:72.6},
  'truck-idle':{loop:5.8988,note:31.5},
  'truck-high':{loop:3.9762,note:84.0},
  'bus-idle':{loop:4.4997,note:40.0},
  'tug-idle':{loop:5.6607,note:28.3},
  'tug-high':{loop:5.1653,note:54.2},
  'outboard-low':{loop:5.5145,note:55.1},
  'outboard-high':{loop:4.9858,note:98.3},
  'dhoni-low':{loop:5.6601,note:30.4},
  'dhoni-high':{loop:5.4298,note:40.5},
  'fishing-low':{loop:5.0831,note:41.8},
  'fishing-high':{loop:4.8297,note:57.9},
  'ship-low':{loop:4.8523,note:30.5},
  'ship-high':{loop:5.6825,note:57.3},
  'car-start':{},
  'car-stop':{},
  'truck-start':{},
  'truck-stop':{},
  'outboard-start':{},
  'outboard-stop':{},
  'air-brake':{},
};
// hz: firing note standing still with the engine running, and at full speed of a gear. The recordings are turned so that they always agree on it.
// layers: which recording at which engine speed. at: [fades in from, full from, full to, out by], 0 idle .. 1 full. gain: how loud.
// start, stop: played when getting in and out. brake: played when it comes to a stop.
export const VEHICLE_SETS={
  car:     {hz:[28,128],level:1,start:'car-start',stop:'car-stop',layers:[{file:'car-idle',at:[-1,0,.10,.36],gain:.9},{file:'car-mid',at:[.08,.34,.48,.74],gain:.95},{file:'car-high',at:[.46,.74,2,2],gain:1}]},
  sport:   {hz:[33,178],level:1.08,start:'car-start',stop:'car-stop',layers:[{file:'car-idle',at:[-1,0,.08,.28],gain:.95},{file:'car-mid',at:[.06,.26,.36,.60],gain:.95},{file:'sport-high',at:[.32,.62,2,2],gain:.95},{file:'car-high',at:[.40,.80,2,2],gain:.6}]},
  v8:      {hz:[36,124],level:1.12,start:'car-start',stop:'car-stop',layers:[{file:'v8-low',at:[-1,0,.36,.72],gain:1.05},{file:'v8-high',at:[.34,.72,2,2],gain:1.05}]},
  van:     {hz:[27,92],level:1,start:'truck-start',stop:'car-stop',layers:[{file:'van-idle',at:[-1,0,.18,.46],gain:.9},{file:'van-mid',at:[.16,.44,.58,.86],gain:.95},{file:'van-high',at:[.56,.86,2,2],gain:1}]},
  truck:   {hz:[30,92],level:1.12,start:'truck-start',stop:'truck-stop',brake:'air-brake',layers:[{file:'truck-idle',at:[-1,0,.24,.66],gain:1},{file:'truck-high',at:[.22,.66,2,2],gain:1.05}]},
  bus:     {hz:[37,92],level:1.05,start:'truck-start',stop:'truck-stop',brake:'air-brake',layers:[{file:'bus-idle',at:[-1,0,.24,.66],gain:1},{file:'truck-high',at:[.22,.66,2,2],gain:1}]},
  tug:     {hz:[28,68],level:1.05,start:'truck-start',stop:'car-stop',layers:[{file:'tug-idle',at:[-1,0,.24,.66],gain:1},{file:'tug-high',at:[.22,.66,2,2],gain:1.05}]},
  outboard:{hz:[33,118],level:1.05,start:'outboard-start',stop:'outboard-stop',layers:[{file:'outboard-low',at:[-1,0,.36,.76],gain:1},{file:'outboard-high',at:[.34,.76,2,2],gain:1.05}]},
  dhoni:   {hz:[24,46],level:1.05,start:'truck-start',stop:'car-stop',layers:[{file:'dhoni-low',at:[-1,0,.28,.70],gain:1},{file:'dhoni-high',at:[.26,.70,2,2],gain:1.05}]},
  fishing: {hz:[34,64],level:1.05,start:'truck-start',stop:'car-stop',layers:[{file:'fishing-low',at:[-1,0,.28,.70],gain:1},{file:'fishing-high',at:[.26,.70,2,2],gain:1.05}]},
  ship:    {hz:[26,62],level:1.05,start:'truck-start',stop:'car-stop',layers:[{file:'ship-low',at:[-1,0,.28,.72],gain:1},{file:'ship-high',at:[.26,.72,2,2],gain:1.05}]},
};
/** Which set a vehicle has, and how much higher or lower its own engine turns. The first line that fits counts. */
export function vehicleSet(c={}){
 const n=(String(c.kind||'')+' '+String(c.label||'')).toLowerCase();
 if(c.boat)return /speedboat|outboard|jet ?ski/.test(n)?['outboard',1]:/dhoni/.test(n)?['dhoni',1]:/fishing/.test(n)?['fishing',1]:/safari/.test(n)?['ship',1.06]:/cargo|landing/.test(n)?['ship',.88]:['ship',1];
 if(/baggage/.test(n))return ['tug',1.22];if(/pushback/.test(n))return ['tug',.92];if(/loader/.test(n))return ['tug',1.05];
 if(/monster/.test(n))return ['v8',.88];if(/bus/.test(n))return ['bus',1];
 if(/fire/.test(n))return ['truck',1.06];if(/catering|stair/.test(n))return ['truck',1.10];if(/lorry|truck|tanker|trailer/.test(n))return ['truck',/trailer/.test(n)?.92:1];
 if(/ambulance|van|crew/.test(n))return ['van',/ambulance/.test(n)?.94:1];
 if(/muscle/.test(n))return ['v8',1.06];if(/limousine/.test(n))return ['v8',.92];if(/sport|roadster/.test(n))return ['sport',/roadster/.test(n)?.94:1];
 if(/suv|pickup/.test(n))return ['car',.9];if(/hatchback/.test(n))return ['car',1.08];return ['car',1];
}
const PAD=.25,cache=new Map(),cap=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));   // PAD: seconds of itself before and after every loop in the files
function load(A,name,keep=true){
 if(cache.has(name))return cache.get(name);
 const p=fetch('audio/vehicles/'+name+'.mp3?v='+VEHICLE_FILES_VERSION).then(r=>{if(!r.ok)throw Error(name+' '+r.status);return r.arrayBuffer();}).then(b=>A.decodeAudioData(b)).catch(e=>{console.warn('Vehicle recording',e.message||e);cache.delete(name);return null;});
 if(keep)cache.set(name,p);return p;
}
export const loadedVehicleRecordings=()=>cache.size;
const fade=([a,b,c,d],x)=>Math.sin((x<=a||x>=d?0:x<b?(x-a)/(b-a):x>c?(d-x)/(d-c):1)*Math.PI/2);   // equal loudness while one goes over into the next
export class VehicleLayers {
 /** ready() is called when the engine is heard running; it gets false if there are no recordings. */
 constructor(A,destination,c,ready){
  const [key,pitch]=vehicleSet(c),set=VEHICLE_SETS[key];this.A=A;this.dest=destination;this.key=key;this.set=set;this.pitch=pitch;this.players=[];this.ready=false;this.dead=false;this.n=0;this.fast=false;this.hiss=-9;
  this.out=A.createGain();this.out.gain.value=0;this.out.connect(destination);
  const names=set.layers.map(l=>l.file),mine=new Set(names);for(const k of cache.keys())if(!mine.has(k))cache.delete(k);   // the vehicle before this one: its memory is given back
  const start=load(A,set.start,false);
  Promise.all([start,...names.map(n=>load(A,n))]).then(([first,...bufs])=>{
   if(this.dead)return;if(bufs.some(b=>!b)){ready(false);return;}
   set.layers.forEach((l,i)=>this.add(l,bufs[i]));this.ready=true;const t=A.currentTime,wait=first?Math.min(1.1,first.duration*.3):0;
   if(first)this.once(first,.42);this.out.gain.setValueAtTime(0,t);this.out.gain.setTargetAtTime(1,t+wait,first?.28:.1);this.on=t+wait;ready(true);
  });
 }
 add(l,buffer){
  const A=this.A,f=VEHICLE_FILES[l.file],s=A.createBufferSource(),lp=A.createBiquadFilter(),g=A.createGain();s.buffer=buffer;s.loop=true;s.loopStart=PAD;s.loopEnd=Math.min(buffer.duration,PAD+f.loop);
  lp.type='lowpass';lp.Q.value=.5;lp.frequency.value=2500;g.gain.value=0;s.connect(lp);lp.connect(g);g.connect(this.out);s.start(0,PAD+f.loop*Math.random()*.9);this.players.push({l,f,s,lp,g});
 }
 once(buffer,gain){const A=this.A,s=A.createBufferSource(),g=A.createGain();s.buffer=buffer;s.playbackRate.value=Math.sqrt(this.pitch);g.gain.value=gain*this.set.level;s.connect(g);g.connect(this.dest);s.onended=()=>{s.disconnect();g.disconnect();if(this.shot?.s===s)this.shot=null;};s.start();this.shot={s,g};}
 /** rev 0 idle .. 1 full, gas 0..1, speed in m/s. */
 update(rev,gas,speed){
  if(!this.ready||this.dead)return;const t=this.A.currentTime,v=Math.abs(speed)||0,hz=(this.set.hz[0]+(this.set.hz[1]-this.set.hz[0])*rev)*this.pitch*(1+.004*Math.sin(t*5.3)+.003*Math.sin(t*8.9));
  if(v>3)this.fast=true;else if(this.fast&&v<.3){this.fast=false;if(this.set.brake&&t-this.hiss>5){this.hiss=t;load(this.A,this.set.brake,false).then(b=>{if(b&&!this.dead&&!this.quiet)this.once(b,.26);});}}
  this.quiet=false;if(t>=this.on)this.out.gain.setTargetAtTime(1,t,.1);
  const load_=.50+.42*gas+.16*rev,open=1800+3800*rev+5200*gas;
  for(const p of this.players){
   p.s.playbackRate.setTargetAtTime(cap(hz/p.f.note,.3,3),t,.10);p.lp.frequency.setTargetAtTime(cap(open,900,12000),t,.12);
   p.g.gain.setTargetAtTime(p.l.gain*fade(p.l.at,rev)*load_*this.set.level*VEHICLE_LEVEL,t,.09);
  }
 }
 silence(){if(this.dead)return;this.quiet=true;const t=this.A.currentTime;this.out.gain.cancelScheduledValues(t);this.out.gain.setTargetAtTime(0,t,.055);if(this.shot){this.shot.g.gain.setTargetAtTime(0,t,.05);}}
 /** off: the engine is switched off, and one hears it stop. */
 dispose(off){
  if(this.dead)return;const t=this.A.currentTime,heard=off&&this.ready&&!this.quiet;this.silence();this.dead=true;
  if(heard&&this.set.stop)load(this.A,this.set.stop,false).then(b=>b&&this.once(b,.35));
  for(const p of this.players)try{p.s.stop(t+.4);}catch{}
  if(this.players[0])this.players[0].s.onended=()=>{for(const p of this.players){p.s.disconnect();p.lp.disconnect();p.g.disconnect();}this.out.disconnect();};else this.out.disconnect();
 }
}
export const VEHICLE_LEVEL=.9;   // full power sits a little under that of the planes
