// Touchdown, runway, spray, thunder and cockpit warning sounds. Tyres, splash and thunder are recordings (CC0, see the credits); the rest, and
// anything whose recording has not arrived yet, is worked out here in code. Each short made sound is made the first time it is heard, in mono at 22 kHz, so all of them together take well under 2 MB.
const SR=22050,TAU=Math.PI*2;
let seed=20261225;const rnd=()=>((seed=Math.imul(seed^seed>>>15,seed|1),seed^=seed+Math.imul(seed^seed>>>7,seed|61),(seed^seed>>>14)>>>0)/4294967296);
const noise=()=>rnd()*2-1;
// a two-pole filter that can move while it runs: [low, band]
function svf(){let l=0,b=0;return(x,f,q)=>{const g=2*Math.sin(Math.PI*Math.min(f,SR*.16)/SR),h=x-l-q*b;b+=g*h;l+=g*b;return[l,b]}}
function level(a,peak){let m=0;for(const v of a)m=Math.max(m,Math.abs(v));const k=m?peak/m:0;for(let i=0;i<a.length;i++)a[i]*=k;return a}
const edge=(a,s=.004)=>{const n=Math.round(s*SR);for(let i=0;i<n;i++){a[i]*=i/n;a[a.length-1-i]*=i/n}return a};
const make=(sec,f)=>{const a=new Float32Array(Math.round(sec*SR));for(let i=0;i<a.length;i++)a[i]=f(i/SR,i);return a};
export const SYNTH={
 // one wheel meets the runway: the tyre squeals for a moment while it spins up, over a soft thump of the leg
 chirp(){const A=svf(),B=svf(),C=svf(),f0=1050+rnd()*250;let ph=0;return edge(level(make(.42,t=>{const e=Math.min(1,t/.008)*Math.exp(-t/.075),f=f0*(1-.42*Math.min(1,t/.2)),w=noise();ph+=TAU*f*(1+.05*w)/SR;
   const squeal=(Math.sin(ph)*.35+Math.sin(ph*2.02)*.12)*(.6+.4*Math.sin(TAU*61*t)),rub=A(w,f,.22)[1]*.9+B(w,f*2.1,.4)[1]*.35,low=C(noise(),170,1.1)[0]*1.6*Math.exp(-t/.09);return (squeal+rub)*e+low}),.9))},
 // the whole aircraft settles on its legs
 thump(){const A=svf(),B=svf();return edge(level(make(.75,t=>{const f=58-16*Math.min(1,t/.3);return Math.sin(TAU*f*t)*Math.exp(-t/.13)*Math.min(1,t/.006)+A(noise(),240,1)[0]*Math.exp(-t/.10)*1.5+B(noise(),1500,.8)[1]*.12*(Math.exp(-((t-.13)**2)/.0009)+.7*Math.exp(-((t-.22)**2)/.002))}),.95))},
 // floats meet the water: a slap, then falling spray
 splash(){const A=svf(),B=svf(),C=svf();return edge(level(make(1.7,t=>{const n=noise();return A(n,420,1)[0]*Math.exp(-t/.11)*2.2+B(n,2600-1300*Math.min(1,t),.9)[1]*(1-Math.exp(-t/.03))*Math.exp(-t/.42)*.8+C(noise(),4200,.9)[1]*.35*Math.exp(-((t-.5)**2)/.12)}),.8))},
 // the wheels rolling: rumble with the joints of the concrete and grit; loops, and is played faster at speed
 roll(){const A=svf(),B=svf(),n=SR*3,a=make(3.2,t=>{const k=t%.375;return A(noise(),150,.9)[0]*1.7+B(noise(),820,.7)[1]*.14+Math.sin(TAU*74*k)*Math.exp(-k/.03)*.10*(1+.6*Math.sin(t*2.1))});
   const o=a.slice(0,n),x=a.length-n;for(let i=0;i<x;i++){const k=i/x;o[i]=a[i]*Math.sqrt(k)+a[n+i]*Math.sqrt(1-k)}return level(o,.8)},
 // thunder: near = a crack that tears, then rolls; far = only the long low rumble
 thunder(near){const len=near?6.5:8.5,A=svf(),B=svf(),C=svf(),hits=[];let T=near?.0:.25;for(let i=0;i<(near?16:13)&&T<len-2;i++){hits.push([T,(near&&i<5?1:.35+.65*rnd())*Math.exp(-T/(near?2.4:3.6)),near&&i<5?.05+.08*rnd():.25+.5*rnd()]);T+=near&&i<5?.03+rnd()*.10:.2+rnd()*.6}
   const tab=new Float32Array(Math.ceil(len*200));for(let i=0;i<tab.length;i++){const t=i/200;let e=0;for(const[h,k,d]of hits)if(t>=h){const u=t-h,r=near&&d<.14?.004:.09;e+=k*(1-Math.exp(-u/r))*Math.exp(-u/d/1.6)}tab[i]=e}
   const out=level(make(len,t=>{const i=Math.min(tab.length-2,t*200),k=i|0,e=tab[k]+(tab[k+1]-tab[k])*(i-k),n=noise(),dark=Math.exp(-t/(near?1.1:4)),low=A(n,near?70+330*dark:55+75*dark,.75)[0]*(near?2:3.2);
     return e*(low+C(noise(),46,.35)[0]*1.6+(near?B(n,900+2600*Math.exp(-t/.16),.8)[1]*(1.5*Math.exp(-t/.28)+.10*dark):0))}),1);for(let i=0;i<out.length;i++){out[i]=Math.tanh(out[i]*(near?4:2))*.93*Math.min(1,(out.length-i)/(SR*.8))}return near?out:edge(out,.2)},
 // stick shaker: the motor that rattles the stick just before a stall
 shaker(){const A=svf(),B=svf();return level(make(1,t=>{const k=(t*24)%1/24;return A(noise(),1500,.35)[1]*Math.exp(-k/.006)+B(noise(),260,.5)[1]*1.3*Math.exp(-k/.014)+Math.sin(TAU*118*k)*Math.exp(-k/.012)*.8}),.8)},
 // the reed horn of a small aircraft
 reed(){let p=0;return level(make(1,t=>{p+=TAU*440*(1+.004*Math.sin(TAU*6*t))/SR;let v=0;for(let h=1;h<9;h++)v+=Math.sin(p*h)/h**.8*(h%2?1:.55);return v*(.9+.1*Math.sin(TAU*31*t))}),.6)},
 // overspeed clacker
 clacker(){return level(make(1,t=>{const n=t*7%1/7,m=(n<.055?n:n-.055);return (Math.sin(TAU*1650*m)+.6*Math.sin(TAU*2480*m)+.4*Math.sin(TAU*930*m))*Math.exp(-m/.006)*(n<.055?1:.7)}),.7)},
 // landing gear horn: on, off
 horn(){let p=0;return level(make(1,t=>{const on=t<.55?Math.min(1,t/.01,(.55-t)/.02):0;p+=TAU*370/SR;return (Math.sin(p)+.45*Math.sin(3*p)+.22*Math.sin(5*p)+.3*Math.sin(p*1.255))*on}),.5)},
 // soft bell, three bells, and the falling notes when the autopilot lets go
 ding(){return edge(level(make(1.3,t=>Math.exp(-t/.33)*(Math.sin(TAU*784*t)+.35*Math.sin(TAU*1568*t)*Math.exp(-t/.12)+.15*Math.sin(TAU*2357*t)*Math.exp(-t/.05))),.6))},
 triple(){return edge(level(make(1.5,t=>{let v=0;for(let i=0;i<3;i++){const u=t-i*.24;if(u>0)v+=Math.exp(-u/.17)*Math.min(1,u/.003)*(Math.sin(TAU*988*u)+.3*Math.sin(TAU*1976*u))}return v}),.55))},
 release(){let p=0;return edge(level(make(1.05,t=>{const u=t%.35,f=620-150*(u/.35);p+=TAU*f/SR;return (Math.sin(p)+.3*Math.sin(2*p)+.12*Math.sin(3*p))*Math.min(1,u/.01,(.35-u)/.05)}),.5))}
};
/** Which steady warning sounds now, most urgent first. */
export function warningOf(s){return s.off||s.ground?'':s.stall?(s.heavy?'shaker':'reed'):/OVERSPEED/.test(s.speed||'')?'clacker':/SPEED/.test(s.speed||'')?'triple':s.gear?'horn':''}
const LOUD={shaker:.42,reed:.16,clacker:.30,horn:.17,triple:.24};
const RECORDED={chirp:'tyre-skid.mp3',splash:'splash.mp3',near:'thunder-near.mp3',far:'thunder-far.mp3'};
export function createFlightSounds({audio,store}){
 const bufs={},real={};let asked=false;
 function fetchReal(c){asked=true;for(const [k,f] of Object.entries(RECORDED))fetch('audio/'+f).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).then(b=>{real[k]=b}).catch(()=>{})}
 let loop=null,roll=null,was={ap:false,fuel:1},wait=0,on=store?.get('cockpitSounds',true)!==false;
 const buffer=(c,k,f)=>bufs[k]??=(()=>{const a=f(),b=c.createBuffer(1,a.length,SR);b.getChannelData(0).set(a);return b})();
 function play(k,f,{v=1,rate=1,at=0,low=0,pan=0,loops=false}={}){const {ctx:c,out}=audio();if(!c||!out)return null;const s=c.createBufferSource(),g=c.createGain();s.buffer=real[k.replace(/\d$/,'')]||buffer(c,k,f);s.playbackRate.value=rate;s.loop=loops;let n=s;const chain=[s,g];
  if(low){const l=c.createBiquadFilter();l.type='lowpass';l.frequency.value=low;n.connect(l);n=l;chain.push(l)}n.connect(g);let last=g;if(pan&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=pan;g.connect(p);last=p;chain.push(p)}last.connect(out);
  g.gain.value=v;s.start(c.currentTime+at);const h={s,g,l:chain[2],stop(t=.05){g.gain.setTargetAtTime(0,c.currentTime,t/3);try{s.stop(c.currentTime+t)}catch{}}};s.onended=()=>chain.forEach(x=>x.disconnect());return h}
 const api={
  get warnings(){return on},setWarnings(v){on=!!v;store?.set('cockpitSounds',on);if(!on)hush()},
  /** sink and speed in m/s; size 0 (small) .. 1 (big jet) */
  touchdown(sink,speed,{water=false,size=.4,inside=false}={}){const hard=Math.min(1,Math.max(0,sink)/5),low=inside?1500:0;
   if(water){play('splash',SYNTH.splash,{v:.22+.55*Math.min(1,speed/45)*(.5+.5*hard),rate:1.12-.25*size,low});return}
   const v=Math.min(1,speed/55)*(.16+.30*hard),r=1.22-.42*size;
   if(speed>12)for(const [i,at] of [[0,0],[1,.05+rnd()*.09],[2,.55+(1-hard)*.75]])play('chirp'+i,SYNTH.chirp,{v:v*(i===2?.5:1),rate:r*(.95+rnd()*.1),at,low,pan:i===0?-.3:i===1?.3:0});
   play('thump',SYNTH.thump,{v:.14+.62*hard,rate:1.25-.45*size,low})},
  /** the flash was d metres away: sound needs about three seconds for a kilometre */
  thunder(d,{inside=false}={}){const far=Math.min(1,Math.max(0,(d-1200)/11000)),near=d<3500;if(d>26000)return null;return play(near?'near':'far',()=>SYNTH.thunder(near),{v:(near?.75-.35*d/3500:.52*(1-far)+.10)*(inside?.55:1),at:Math.min(14,d/343),rate:(.92+rnd()*.16)*(1-.12*far),low:(inside?600:near?7000:1500)*(1-.45*far),pan:rnd()*.8-.4})},
  bell(k='ding',v=.3){if(on)play(k,SYNTH[k],{v})},
  hush(){hush()},
  /** once a picture. s: flying, ground, water, speed, stall, speedWarning, gearWarning, ap, fuel, heavy, inside */
  step(dt,s){const {ctx:c}=audio();if(!c)return;if(!asked)fetchReal(c);
   const rolling=s.flying&&s.ground&&s.speed>1.5&&!s.slide;
   if(rolling&&!roll)roll={kind:s.water?'spray':'roll',...play(s.water?'spray':'roll',s.water?()=>{const A=svf(),B=svf();const a=make(2,()=>{const n=noise();return A(n,1400,.9)[1]+B(n,300,1)[0]*.8});return level(a,.7)}:SYNTH.roll,{v:0,loops:true,low:900})};
   if(roll){const T=c.currentTime,k=Math.min(1,s.speed/75);if(!rolling||roll.kind!==(s.water?'spray':'roll')){roll.stop?.(.5);roll=null}else{roll.g.gain.setTargetAtTime((s.water?.30:.26)*k**.8*(s.inside?1:.7),T,.12);roll.s.playbackRate.setTargetAtTime(.55+.95*k,T,.15);roll.l.frequency.setTargetAtTime((s.inside?420:650)+1500*k*(s.inside?.4:1),T,.2)}}
   const want=on&&s.flying?warningOf({off:s.crashed,ground:s.ground,stall:s.stall,speed:s.speedWarning,gear:s.gearWarning,heavy:s.heavy}):'';
   wait-=dt;if(loop&&loop.k!==want){loop.stop?.(.06);loop=null}
   if(want&&!loop){loop={k:want};if(want!=='triple')Object.assign(loop,play(want,SYNTH[want],{v:LOUD[want]*(s.inside?1:.6),loops:true}))}
   if(want==='triple'&&wait<=0){wait=3.2;api.bell('triple',LOUD.triple*(s.inside?1:.6))}
   if(s.flying&&!s.crashed){if(was.ap&&!s.ap&&!s.ground)api.bell('release',.22);for(const q of [.2,.1])if(was.fuel>q&&s.fuel<=q&&was.fuel-s.fuel<.05)api.bell('ding',.34);was.fuel=s.fuel??1}
   was.ap=!!s.ap&&s.flying}
 };
 function hush(){loop?.stop?.(.05);loop=null;roll?.stop?.(.1);roll=null}
 return api;
}
