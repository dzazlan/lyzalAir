// All that is heard. Recorded loops (tools/sound/build.py) bent by what the aircraft does, plus a few synthesised voices: turbine whine, stall horn, thumps, the small clicks of the interface.
// Nothing starts before the first touch, click or key: browsers want it so. Everything runs through one compressor and one limiter, so a phone speaker never clips.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)},DIR='assets/sound/',PAD=.1;
const BPF=110;   // blade passes a second at full propeller speed: 3 blades, 2200 turns a minute
export async function make(ctx){
  let ac=null,muted=false,scene='home',info=null,ready=false,trying=false;const buf={},S={},A=ctx.ac,W=ctx.wx,G=ctx.game,files=new Map;
  // ---------- files: fetched after the first picture, decoded once there is sound
  const names=['prop','idle','cabin','cabin-idle','beta','wind','bow','lap','surf','isle','rain','splash','slaps','koel','waterhen','terns','thunder1','thunder2','thunder3'];
  const fetchAll=async()=>{try{info=await(await fetch(DIR+'sounds.json')).json()}catch(e){return}for(const n of names)if(!files.has(n))files.set(n,ctx.blob(`${DIR}${n}.mp3`).then(b=>b.arrayBuffer()).catch(()=>null));if(ac)decode()};
  if(!ctx.opt?.dev)ctx.on('ready',()=>setTimeout(fetchAll,1200));
  const decode=async()=>{if(trying||!info)return;trying=true;for(const n of names){const b=await files.get(n);if(!b||buf[n])continue;try{buf[n]=await new Promise((ok,no)=>{const p=ac.decodeAudioData(b.slice(0),ok,no);p?.then?.(ok,no)})}catch(e){console.warn('sound',n,e)}files.set(n,Promise.resolve(null));begin(n)}ready=true;trying=false};
  // ---------- the desk
  const gain=(v,to)=>{const g=ac.createGain();g.gain.value=v;if(to)g.connect(to);return g},fil=(type,f,q,to)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(to);return b},pan=to=>{if(!ac.createStereoPanner)return gain(1,to);const p=ac.createStereoPanner();p.connect(to);return p};
  // moves a parameter without a click. k: seconds it takes, about
  const mv=(p,v,k=.08)=>{if(!isFinite(v))return;const t=ac.currentTime;if(Math.abs((p._v??1e9)-v)<Math.max(1e-5,Math.abs(v)*.002))return;p._v=v;p.setTargetAtTime(v,t,k)};
  const build=()=>{const D=S.D={};D.out=gain(.95,ac.destination);const lim=ac.createDynamicsCompressor();lim.threshold.value=-4;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.001;lim.release.value=.09;lim.connect(D.out);
    const cmp=ac.createDynamicsCompressor();cmp.threshold.value=-12;cmp.knee.value=10;cmp.ratio.value=2.5;cmp.attack.value=.008;cmp.release.value=.25;cmp.connect(lim);
    D.master=gain(0,cmp);D.tone=fil('lowpass',20000,.3,D.master);D.ui=gain(.8,D.master);D.fx=gain(1,D.tone);
    // engines: a bus for the outside, through air (far away is dull) or through the cabin wall; what is recorded inside goes past it
    D.air=fil('lowpass',18000,.3,D.tone);D.ext=gain(1,D.air);D.int=gain(0,D.tone);
    D.eng=[0,1].map(i=>{const p=pan(D.ext),g=gain(0,p);return{p,g,gi:gain(0,p),i}});D.beta=gain(0,D.ext);D.cab=gain(0,D.int);D.cabI=gain(0,D.int);
    // turbines: a thin high note each, a hair apart, and a little hiss round it
    D.wh=[0,1].map(i=>{const o=ac.createOscillator(),o2=ac.createOscillator(),g=gain(0,D.eng[i].p);o.type='sine';o2.type='sine';o.connect(g);const h=gain(.35,g);o2.connect(h);o.frequency.value=o2.frequency.value=3000;o.start();o2.start();return{o,o2,g}});
    // the fundamental of the propellers, felt more than heard
    D.sub=[0,1].map(i=>{const o=ac.createOscillator(),g=gain(0,D.tone);o.type='triangle';o.frequency.value=80;o.connect(g);o.start();return{o,g}});
    D.windF=fil('bandpass',500,.35,D.tone);D.wind=gain(0,D.windF);D.windL=gain(0,D.tone);D.bufF=fil('lowpass',130,.8,D.tone);D.buf=gain(0,D.bufF);const lfo=ac.createOscillator(),lg=gain(0,D.buf.gain);lfo.frequency.value=9;lfo.type='triangle';lfo.connect(lg);lfo.start();D.lfo=lfo;D.lg=lg;
    D.bow=gain(0,D.tone);D.hissF=fil('highpass',900,.4,D.tone);D.hiss=gain(0,D.hissF);D.lap=gain(0,D.tone);D.surf=gain(0,D.tone);D.isle=gain(0,D.tone);D.rainF=fil('peaking',1900,.8,D.tone);D.rainF.gain.value=5;D.rain=gain(0,D.rainF);
    // stall horn: a reed, two notes that quarrel
    {const f=fil('bandpass',1450,1.1,D.tone),g=D.horn=gain(0,f);for(const q of[482,489.5]){const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=q;o.connect(g);o.start()}}
    const n=ac.sampleRate*1.5|0,b=S.noise=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1};
  // a loop that never ends. from: seconds into it, so that two copies are not in step
  const loop=(n,to,from=0)=>{const s=ac.createBufferSource();s.buffer=buf[n];s.loop=true;s.loopStart=PAD;s.loopEnd=PAD+info[n].l;s.connect(to);s.start(0,PAD+from%info[n].l);return s};
  const begin=n=>{const D=S.D,L=S.L??={};if(!info[n]?.l)return;const f={prop:()=>L.prop=D.eng.map((e,i)=>loop(n,e.g,i*3.317)),idle:()=>L.idle=D.eng.map((e,i)=>loop(n,e.gi,i*3.7)),cabin:()=>L.cabin=[loop(n,D.cab),loop(n,D.cab,4.13)],'cabin-idle':()=>L.cabI=loop(n,D.cabI),beta:()=>L.beta=loop(n,D.beta),wind:()=>{L.wind=loop(n,D.wind);loop(n,D.windL,4);loop(n,D.buf,7)},bow:()=>{L.bow=loop(n,D.bow);L.hiss=loop(n,D.hiss,5)},lap:()=>loop(n,D.lap),surf:()=>loop(n,D.surf),isle:()=>loop(n,D.isle),rain:()=>loop(n,D.rain)}[n];f?.()};
  // once: a recording, how loud, how fast, which side, how dull, when, which part
  const once=(n,{v=1,rate=1,side=0,low=20000,at=0,from=0,dur,to}={})=>{if(!buf[n]||!ac||muted)return;const t=ac.currentTime+at,s=ac.createBufferSource(),p=pan(to||S.D.fx);if(p.pan)p.pan.value=clamp(side,-1,1);const f=fil('lowpass',low,.4,p),g=gain(v,f);s.buffer=buf[n];s.playbackRate.value=rate;s.connect(g);dur?s.start(t,from,dur):s.start(t,from);s.onended=()=>p.disconnect()};
  const puff=({f=300,f2=f,q=.7,v=.3,a=.002,d=.1,type='lowpass',to,at=0})=>{if(!ac||muted)return;const t=ac.currentTime+at,s=ac.createBufferSource(),b=ac.createBiquadFilter(),g=ac.createGain();s.buffer=S.noise;b.type=type;b.frequency.setValueAtTime(f,t);b.frequency.exponentialRampToValueAtTime(f2,t+d);b.Q.value=q;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(1e-4,t+a+d);s.connect(b);b.connect(g);g.connect(to||S.D.fx);s.start(t,Math.random(),a+d+.05);s.onended=()=>g.disconnect()};
  const thud=({f=90,f2=42,v=.5,d=.28,to,at=0})=>{if(!ac||muted)return;const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(1e-4,t+d);o.connect(g);g.connect(to||S.D.fx);o.start(t);o.stop(t+d+.05);o.onended=()=>g.disconnect()};
  // ---------- waking up
  const wake=()=>{try{if(!ac){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{if(navigator.audioSession)navigator.audioSession.type='ambient'}catch(e){}ac=new C({latencyHint:'interactive'});build();if(files.size)decode();else fetchAll()}if(ac.state!=='running'&&!document.hidden)ac.resume?.().catch?.(()=>{})}catch(e){console.warn('sound',e)}};
  for(const n of['pointerup','touchend','click','keydown'])addEventListener(n,wake,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{if(!ac)return;if(document.hidden)ac.suspend?.();else ac.resume?.().catch?.(()=>{})});

  // ---------- where the camera is, and what lies around it
  const near={surf:0,isle:0,t:0,land:1e9},o={},town=(X,Z)=>X>-3500&&X<2950&&Z>-6100&&Z<3000||ctx.m.velana?.claims?.(X,Z),   // no birds and no rustling palms from Male, Hulhumale, Vilimale and the airport
    look=()=>{const V=ctx.view,ch=ctx.chart;if(!ch?.at)return;let su=0,la=0,min=1e9;for(let i=0;i<8;i++){const a=i*.785;for(const d of[60,220,600]){ch.at(V.X+Math.sin(a)*d,V.Z-Math.cos(a)*d,o);if(o.surf)su+=o.surf*(d<100?1:d<300?.7:.35);if(o.sd>0&&!town(V.X+Math.sin(a)*d,V.Z-Math.cos(a)*d)){la+=(d<100?1:d<300?.45:.1)*(.4+.6*o.veg);min=Math.min(min,d)}}}near.surf=clamp(su/6,0,1);near.isle=clamp(la/6,0,1);near.land=min};
  let dPrev=0,dop=1,bird=8,slap=0,horn=0;const right=new ctx.THREE.Vector3;
  function update(dt){if(!ac||!(S.test||ac.state==='running')||!S.D)return;const D=S.D,L=S.L||{},V=ctx.view,cam=G.cam,air=scene==='flight'||scene==='map'||scene==='pause'||scene==='photo'||scene==='arr',live=air||(G.phase!=='menu'&&!A.moored)||(A.ias>20&&!A.onWater),stop=dt<=0;
    const quiet=muted?0:scene==='pause'||scene==='map'||scene==='photo'?.22:scene==='home'||scene==='log'||scene==='credits'||scene==='set'?.62:1;mv(D.master.gain,quiet*.9,.15);mv(D.tone.frequency,scene==='pause'||scene==='map'||scene==='photo'?900:20000,.15);if(stop)return;
    const X=A.X-V.X,Y=A.Y-V.Y,Z=A.Z-V.Z,d=Math.hypot(X,Y,Z),inside=air&&(cam==='cockpit'||cam==='window'),on=live?1:0,k=1/(1+Math.max(0,d-14)/26);
    // the aircraft comes nearer or goes away: its pitch follows, as when it flies past
    const vr=clamp((d-dPrev)/dt,-140,140);dPrev=d;dop+=((inside||d<60?1:343/(343+vr))-dop)*Math.min(1,dt*8);
    const thr=A.thr||0,rev=A.reverse||0,rpm=A.rpm||0,np=A.np||[0,0],pw=[0,1].map(i=>(A.engine?.[i]??1)*thr);right.set(1,0,0).applyQuaternion(V.q);const side=d>1?(X*right.x+Z*right.z)/d:0;
    for(let i=0;i<2;i++){const n=np[i]||0,e=D.eng[i],off=1+(i?.0031:-.0031)+Math.sin(ctx.time*(.31+.12*i)+i)*.0011,hz=BPF*n*off*dop,load=ss(.08,.75,pw[i]);mv(e.g.gain,on*(.1+1.25*load)*n**1.4*(1-.6*rev),.12);mv(e.gi.gain,on*.17*ss(.05,.5,rpm)*(1-.55*load),.2);if(L.prop)mv(L.prop[i].playbackRate,Math.max(.05,hz/100),.05);if(L.idle)mv(L.idle[i].playbackRate,clamp(.62+.5*rpm*off,.3,1.3)*dop,.1);
      if(e.p.pan)mv(e.p.pan,inside?(i?.3:-.3):clamp(side*.85+(i?1:-1)*.32*clamp(18/(d+6),0,1)*(cam==='chase'?1:.5),-.9,.9),.1);
      const f=(2350+3150*rpm)*(i?1.004:1)*dop;mv(D.wh[i].o.frequency,f,.15);mv(D.wh[i].o2.frequency,f*1.52,.15);mv(D.wh[i].g.gain,on*.011*ss(.2,.7,rpm)*(1.25-.7*load),.2);
      mv(D.sub[i].o.frequency,Math.max(20,hz),.05);mv(D.sub[i].g.gain,on*(inside?.05:.035*k)*load*n,.12)}
    mv(D.ext.gain,k*(inside?.34:.92),.1);mv(D.air.frequency,inside?620:clamp(17000/(1+d/170),700,17000),.1);mv(D.int.gain,inside?1:0,.1);
    const n=(np[0]+np[1])/2,ld=ss(.05,.8,(pw[0]+pw[1])/2);mv(D.cab.gain,on*(.12+.4*ld)*n*n,.15);mv(D.cabI.gain,on*.3*ss(.1,.5,rpm)*(1-.6*ld),.2);if(L.cabin)L.cabin.forEach((s,i)=>mv(s.playbackRate,clamp(BPF*n*(i?1.0031:.9969)/125,.1,1.4),.06));mv(D.beta.gain,on*rev*rpm*(inside?.4:1.05),.1);if(L.beta)mv(L.beta.playbackRate,clamp(.7+.4*n,.4,1.2)*dop,.1);
    // wind over the airframe: louder with the square of the speed, higher too. flaps and stall shake it
    const q=clamp(A.ias/75,0,1.5),w=on*(inside?.26:.2*k+.04)*q*q*(1+.4*Math.abs(A.beta||0)*6);mv(D.wind.gain,w*1.5,.15);mv(D.windF.frequency,260+900*q,.2);mv(D.windL.gain,w*(inside?.34:.3),.15);
    const st=A.stall||0,bf=on*q*q*(.9*(A.flaps||0)+.25*(A.reverse||0))+on*st*1.1;mv(D.buf.gain,(inside?.48:.3)*bf,.1);mv(D.lg.gain,(inside?.36:.2)*bf,.1);mv(D.lfo.frequency,st>.05?7:11+q*3,.2);horn=on&&st>.04&&!A.onWater?1:0;mv(D.horn.gain,horn*(inside?.09:.034*k),.012);
    // water: gurgling at rest, cutting through it, then hissing under the step
    let wet=0,sp=0;for(const f of A.floats||[])if(f){wet=Math.max(wet,f.wet||0);sp=Math.max(sp,f.spd||0)}const run=on*wet*(inside?.45:k);mv(D.bow.gain,run*.6*ss(.8,9,sp)*(1-.35*ss(18,34,sp)),.12);mv(D.hiss.gain,run*1*ss(7,26,sp),.12);if(L.bow)mv(L.bow.playbackRate,clamp(.72+sp/42,.7,1.35),.2);if(L.hiss)mv(L.hiss.playbackRate,clamp(.8+sp/36,.8,1.6),.2);
    if(run>.05&&sp>4){slap-=dt*(.35+sp/9)*(.4+2.4*(W.hs||.2));if(slap<0){slap=.5+Math.random();const h=(W.hs||.2);once('slaps',{v:clamp(run*(.1+.5*h)*ss(3,22,sp),0,.6),rate:.6+Math.random()*.35,from:(Math.random()*(info?.slaps?.n||5)|0)*(info?.slaps?.s||.7),dur:.62,low:inside?900:7000,side:Math.random()-.5})}}
    // what one hears from the water's edge
    near.t-=dt;if(near.t<0){near.t=.4;look()}const low=1-ss(12,260,V.Y),calm=1-.75*on*clamp((pw[0]+rev)*1.4,0,1),ins=inside?.22:1;mv(D.lap.gain,ins*(1-ss(4,40,V.Y))*(1-ss(1,7,air?sp:0))*.38*calm,.4);mv(D.surf.gain,ins*near.surf*low*.24*calm*clamp(.45+(W.hs||.3),.4,1.3),.5);mv(D.isle.gain,ins*near.isle*(1-ss(8,120,V.Y))*.45*calm*(W.night>.6?.4:1),.6);
    bird-=dt;if(bird<0){bird=9+Math.random()*22;if(near.land<700&&V.Y<90&&!inside&&!(W.night>.5)&&!(W.rain>.3)&&(!air||A.gs<20||V.Y<40)){const r=Math.random(),far=near.land>150,v=calm*(far?.16:.34)*(1-ss(20,90,V.Y));once(r<.42?'koel':r<.72?'terns':'waterhen',{v,rate:.95+Math.random()*.1,side:Math.random()*1.6-.8,low:far?3200:9000})}}
    const rn=clamp(W.rain||0,0,1);mv(D.rain.gain,Math.sqrt(rn)*(inside?.23:.2),.4);mv(D.rainF.frequency,inside?1300:3400,.5)}
  // ---------- events
  let td=-9;const E={touchdown(t){td=ctx.time;const v=clamp(Math.abs(t.vs||0)/2.2,.12,1.3),i=clamp((t.ias||30)/36,.3,1.2),c=G.cam==='cockpit'||G.cam==='window';thud({f:112,f2:44,v:.16+.5*v,d:.26});puff({f:c?420:1500,f2:140,v:.14+.4*v,a:.004,d:.3});once('splash',{v:(.12+.55*v)*i,rate:.86+.2*Math.random(),low:c?1100:9000});once('splash',{v:.3*i,rate:1.35,low:c?900:8000,at:.13,side:.4})},
    splash(X,Z,s=1){if(ctx.time-td<.35)return;const V=ctx.view,d=Math.hypot(X-V.X,Z-V.Z,V.Y);once('splash',{v:clamp(s*.35/(1+d/40),0,.7),rate:.8+Math.random()*.4,low:clamp(12000/(1+d/120),600,12000)})},
    crash(){thud({f:80,f2:30,v:.9,d:.6});once('splash',{v:.9,rate:.7});once('splash',{v:.6,rate:1,at:.12,side:-.5})},
    crashed(w){thud({f:70,f2:26,v:1,d:.9});puff({f:900,f2:120,v:.5,d:.9});if(w==='sea')once('splash',{v:.9,rate:.7})},
    docked(){thud({f:150,f2:80,v:.22,d:.14});puff({f:700,f2:260,v:.12,d:.09});thud({f:130,f2:70,v:.12,d:.12,at:.42})},
    undocked(){puff({f:900,f2:300,v:.09,d:.08});once('slaps',{v:.12,rate:.7,dur:.6})},
    flaps(){if(scene==='flight')motor()},
    thunder(d=3000){const far=ss(900,9000,d),n=d<1800?'thunder1':Math.random()<.5?'thunder2':'thunder3',c=G.cam==='cockpit'||G.cam==='window';once(n,{v:clamp(1.05/(1+d/2400),.1,.8)*(c?.6:1),rate:1.04-.22*far,low:(c?.4:1)*(5200-4600*far),at:clamp(d/343,0,14),side:Math.random()*1.2-.6})}};
  // the flap motor: a short electric hum
  const motor=()=>{if(!ac||muted||!S.D)return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter(),c=G.cam==='cockpit'||G.cam==='window';o.type='sawtooth';o.frequency.setValueAtTime(140,t);o.frequency.linearRampToValueAtTime(212,t+.12);o.frequency.setValueAtTime(212,t+.8);o.frequency.linearRampToValueAtTime(120,t+.95);f.type='bandpass';f.frequency.value=760;f.Q.value=1.2;const v=c?.05:.014;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.08);g.gain.setValueAtTime(v,t+.8);g.gain.linearRampToValueAtTime(0,t+.96);o.connect(f);f.connect(g);g.connect(S.D.fx);o.start(t);o.stop(t+1);o.onended=()=>g.disconnect()};
  for(const n in E)ctx.on(n,(...a)=>{if(ac&&S.D&&(S.test||ac.state==='running'))try{E[n](...a)}catch(e){console.warn('sound',n,e)}});
  const U={ring(){for(const[f,at]of[[659,0],[988,.09]]){const t=ac.currentTime+at,o=ac.createOscillator(),g=gain(0,S.D.ui);o.frequency.value=f;o.connect(g);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.07,t+.012);g.gain.exponentialRampToValueAtTime(1e-4,t+.7);o.start(t);o.stop(t+.75);o.onended=()=>g.disconnect()}},tap(){puff({f:2600,f2:1200,q:1.2,v:.05,a:.001,d:.028,type:'bandpass',to:S.D.ui})},pick(){puff({f:1700,f2:900,q:1.5,v:.09,a:.001,d:.05,type:'bandpass',to:S.D.ui});thud({f:260,f2:190,v:.05,d:.07,to:S.D.ui})},stamp(){thud({f:130,f2:62,v:.55,d:.16,to:S.D.ui});puff({f:1100,f2:260,v:.3,a:.001,d:.07,to:S.D.ui});puff({f:3800,f2:1800,v:.03,d:.05,type:'bandpass',to:S.D.ui,at:.2})},shutter(){puff({f:4200,f2:2600,q:.8,v:.16,a:.001,d:.03,type:'bandpass',to:S.D.ui});puff({f:3000,f2:1700,q:.8,v:.12,a:.001,d:.04,type:'bandpass',to:S.D.ui,at:.09})}};
  return{wake,update,scene(n){scene=n;if(ac&&S.D)update(0)},mute(v=true){muted=!!v;if(ac&&S.D)mv(S.D.master.gain,muted?0:.9,.05)},get muted(){return muted},ui(n){if(ac&&S.D&&ac.state==='running'&&!muted)U[n]?.()},
    // for tests: everything as it would play, into a buffer. see tools/sound/hear.py
    get context(){return ac},desk:S,buffers:buf,_use(c){ac=c;build()},_load:async()=>{await fetchAll();trying=false;await decode()}}}
