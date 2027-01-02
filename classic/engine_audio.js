/* EngineSound: aircraft engines (Web Audio): real recordings turned with the engine, over a synthesized body, mixed for comfortable long listening.

   Layers (all smoothed, none of them a bare sine whistle):
   - core: a mellow harmonic tone at the propeller blade-pass (or fan) frequency; harmonics roll off steeply,
     several detuned voices (one per engine) drift slowly so it never sounds like an electronic alarm
   - rumble: low brown noise for weight and vibration
   - air: band-passed pink noise for exhaust and airflow
   - turbine: a narrow band of filtered noise (with only a faint tonal edge) well below the main sound; follows RPM slowly
   - throb: a gentle amplitude wobble from the propellers (a few per cent, not a pulse)

   Mix chain: layers -> high shelf (-8 dB above 4.5 kHz) -> dip at 3 kHz (where ears are most sensitive) -> low-pass 9 kHz
   -> gentle compressor -> peak limiter -> loudness trim (each profile is normalised to the same level) -> out.
   setThrottle(0..1) moves RPM; pitch and level glide (about half a second) so throttle changes never spike. */
const ENGINE_PRESETS = {
  // ---- one profile per aircraft (the default for each plane)
  'a320':      { name: 'Airbus A320 (CFM jet)', desc: 'Smooth jet roar with a soft fan hum.', jet: true,
                 core: [62, 132], roll: 1.9, coreCut: [240, 620], coreGain: [0.10, 0.17], rumble: [0.20, 0.42], air: [520, 1500], airQ: 0.55, airGain: [0.16, 0.46],
                 turbine: { f: [900, 1500], q: 7, gain: [0.012, 0.028] }, throb: null, voices: 2, level: 1.0 },
  'a330':      { name: 'Airbus A330 (big jet)', desc: 'Deeper, fuller jet sound; restrained whine.', jet: true,
                 core: [44, 96], roll: 2.0, coreCut: [180, 460], coreGain: [0.12, 0.19], rumble: [0.26, 0.52], air: [380, 1150], airQ: 0.5, airGain: [0.14, 0.42],
                 turbine: { f: [620, 1050], q: 7, gain: [0.010, 0.022] }, throb: null, voices: 2, level: 1.0 },
  'atr':       { name: 'ATR 72 / 42 (6-blade props)', desc: 'Steady turboprop drone with soft prop harmonics.',
                 core: [70, 118], roll: 1.6, coreCut: [300, 820], coreGain: [0.20, 0.34], rumble: [0.12, 0.24], air: [460, 1300], airQ: 0.7, airGain: [0.08, 0.24],
                 turbine: { f: [1400, 2100], q: 8, gain: [0.008, 0.016] }, throb: { f: [3.2, 5.5], depth: 0.07 }, voices: 2, level: 1.0 },
  'dash8':     { name: 'Dash 8 (4-blade props)', desc: 'Balanced prop and turbine sound.',
                 core: [56, 82], roll: 1.55, coreCut: [280, 760], coreGain: [0.21, 0.34], rumble: [0.12, 0.24], air: [440, 1250], airQ: 0.7, airGain: [0.08, 0.24],
                 turbine: { f: [1300, 2000], q: 8, gain: [0.008, 0.016] }, throb: { f: [2.6, 4.6], depth: 0.07 }, voices: 2, level: 1.0 },
  'kingair':   { name: 'King Air (PT6)', desc: 'Smaller, smooth turboprop.',
                 core: [80, 114], roll: 1.7, coreCut: [340, 900], coreGain: [0.17, 0.29], rumble: [0.09, 0.18], air: [560, 1500], airQ: 0.75, airGain: [0.08, 0.22],
                 turbine: { f: [1700, 2400], q: 9, gain: [0.007, 0.014] }, throb: { f: [3.5, 6.0], depth: 0.06 }, voices: 2, level: 1.0 },
  'twinotter': { name: 'Twin Otter (PT6, 3-blade)', desc: 'Distinctive buzzy prop, kept comfortable.',
                 core: [84, 112], roll: 1.35, coreCut: [380, 1050], coreGain: [0.17, 0.29], rumble: [0.08, 0.17], air: [620, 1600], airQ: 0.8, airGain: [0.07, 0.21],
                 turbine: { f: [1800, 2500], q: 9, gain: [0.006, 0.012] }, throb: { f: [4.0, 7.0], depth: 0.09 }, voices: 2, level: 1.0 },
  'c130':      { name: 'Four big propellers', desc: 'Powerful, full four-engine drone.',
                 core: [64, 102], roll: 1.65, coreCut: [260, 700], coreGain: [0.21, 0.34], rumble: [0.18, 0.34], air: [420, 1200], airQ: 0.65, airGain: [0.08, 0.24],
                 turbine: { f: [1300, 1900], q: 8, gain: [0.007, 0.014] }, throb: { f: [1.4, 2.6], depth: 0.08 }, voices: 4, level: 1.0 },
  'c295':      { name: 'Firm turboprop', desc: 'Firm turboprop drone without harsh edges.',
                 core: [70, 118], roll: 1.6, coreCut: [290, 780], coreGain: [0.21, 0.34], rumble: [0.14, 0.27], air: [460, 1300], airQ: 0.7, airGain: [0.08, 0.24],
                 turbine: { f: [1350, 2000], q: 8, gain: [0.008, 0.015] }, throb: { f: [3.0, 5.2], depth: 0.07 }, voices: 2, level: 1.0 },
  'do228':     { name: 'Dornier 228 (TPE331)', desc: 'Utility turboprop; its famous whine kept in check.',
                 core: [74, 106], roll: 1.55, coreCut: [330, 880], coreGain: [0.18, 0.30], rumble: [0.10, 0.19], air: [520, 1450], airQ: 0.75, airGain: [0.08, 0.22],
                 turbine: { f: [1500, 2200], q: 9, gain: [0.010, 0.019] }, throb: { f: [3.4, 5.8], depth: 0.07 }, voices: 2, level: 1.0 },
  // ---- the older choices in the menu, retuned the same comfortable way
  'turboprop-hum':  { name: 'Turboprop Hum', desc: 'Deep, steady prop drone.', core: [50, 100], roll: 1.6, coreCut: [260, 760], coreGain: [0.22, 0.36], rumble: [0.12, 0.24], air: [420, 1200], airQ: 0.7, airGain: [0.08, 0.24], turbine: null, throb: { f: [3, 5], depth: 0.07 }, voices: 2, level: 1.0 },
  'turboprop-whine':{ name: 'Turbine Whine', desc: 'Hum with a soft turbine whistle (ramp sound).', core: [54, 104], roll: 1.6, coreCut: [280, 800], coreGain: [0.20, 0.33], rumble: [0.12, 0.22], air: [500, 1400], airQ: 0.75, airGain: [0.08, 0.24], turbine: { f: [1600, 2400], q: 9, gain: [0.014, 0.026] }, throb: { f: [3, 5], depth: 0.06 }, voices: 2, level: 1.0 },
  'pt6-growl':      { name: 'PT6 Growl', desc: 'Buzzy prop growl, gentle on the ears.', core: [80, 118], roll: 1.3, coreCut: [360, 1050], coreGain: [0.17, 0.29], rumble: [0.08, 0.17], air: [600, 1600], airQ: 0.85, airGain: [0.07, 0.21], turbine: { f: [1800, 2500], q: 9, gain: [0.006, 0.012] }, throb: { f: [4, 7], depth: 0.09 }, voices: 2, level: 1.0 },
  'jet-roar':       { name: 'Jet Roar', desc: 'Wide rushing roar with a fan hum.', jet: true, core: [60, 128], roll: 1.9, coreCut: [220, 600], coreGain: [0.10, 0.17], rumble: [0.22, 0.45], air: [500, 1450], airQ: 0.55, airGain: [0.16, 0.46], turbine: { f: [850, 1450], q: 7, gain: [0.012, 0.026] }, throb: null, voices: 2, level: 1.0 },
  'jet-fan':        { name: 'Fan Buzz', desc: 'Jet with a soft fan buzz at high power.', jet: true, core: [90, 190], roll: 1.6, coreCut: [380, 1100], coreGain: [0.10, 0.2], rumble: [0.18, 0.38], air: [560, 1600], airQ: 0.6, airGain: [0.14, 0.42], turbine: { f: [950, 1600], q: 7, gain: [0.010, 0.022] }, throb: null, voices: 2, level: 1.0 },
  'cabin':          { name: 'Inside the Cabin', desc: 'Muffled hum, like sitting behind the wing.', core: [44, 90], roll: 1.9, coreCut: [160, 360], coreGain: [0.24, 0.38], rumble: [0.16, 0.32], air: [220, 520], airQ: 0.6, airGain: [0.10, 0.26], turbine: null, throb: { f: [2.5, 4], depth: 0.05 }, voices: 2, level: 1.0 },
  'cute':           { name: 'Soft & Cute', desc: 'Gentle toy-plane purr. Easy on little ears.', core: [90, 170], roll: 2.2, coreCut: [420, 1000], coreGain: [0.12, 0.22], rumble: [0.05, 0.1], air: [800, 1600], airQ: 0.9, airGain: [0.03, 0.09], turbine: null, throb: { f: [3, 5], depth: 0.1 }, voices: 1, level: 1.0 },
};
// loudness trims measured offline (each profile rendered and measured at take-off power): every profile plays at the same loudness at cruise power
const ENGINE_TRIM = { 'a320': 0.501, 'a330': 0.447, 'atr': 0.302, 'dash8': 0.305, 'kingair': 0.351, 'twinotter': 0.359, 'c130': 0.292, 'c295': 0.299, 'do228': 0.351, 'turboprop-hum': 0.279, 'turboprop-whine': 0.299, 'pt6-growl': 0.363, 'jet-roar': 0.484, 'jet-fan': 0.457, 'cabin': 0.266, 'cute': 0.479 };

// Original real-engine-informed acoustics, not recordings. Propeller pitch
// follows blade-pass rate (blade count × RPM / 60); throttle mainly changes load.
// Variants with identical powerplants intentionally share the same frequency
// reference, with small differences in airframe/exhaust and cabin resonance.
const AIRCRAFT_SOUND={
 'A320':'a320-cfm56','A321':'a320-cfm56','Legacy650':'legacy-ae3007','B737-10':'b737-leap1b','A330-200':'a330-trent700','A350-1000':'a350-trentxwb','ATR42-600':'atr42-pw127','ATR72-600':'atr72-pw127',
 'Dash8-200':'dash200-pw123','Dash8-300':'dash300-pw123','Dash8-Amb':'dashamb-pw123',
 'KingAir350':'king350-pt6','TwinOtter':'twinotter-pt6','A400M':'a400m-tp400','An22':'an22-nk12','Tiltrotor':'tilt-ae1107','Do228-MPA':'do228-tpe331'
};
const REAL_ENGINE_SPECS={
 'a320-cfm56':{base:'a320',name:'A320 · CFM56-5B',engines:2,blades:36,rpm:[1100,5000],fan:true,roll:1.75,scale:1},
 'b737-leap1b':{base:'a320',name:'737 MAX · LEAP-1B',engines:2,blades:18,rpm:[1000,4586],fan:true,roll:1.7,scale:1.04},
 'legacy-ae3007':{base:'a320',name:'Legacy 650 · AE 3007',engines:2,blades:24,rpm:[1700,7200],fan:true,roll:1.7,scale:.8},
 'a350-trentxwb':{base:'a330',name:'A350-1000 · Trent XWB',engines:2,blades:22,rpm:[700,2700],fan:true,roll:2.1,scale:1.2},
 'a330-trent700':{base:'a330',name:'A330-200 · Trent 700',engines:2,blades:26,rpm:[850,3900],fan:true,roll:1.9,scale:1.12},
 'atr42-pw127':{base:'atr',name:'ATR 42-600 · PW127M',engines:2,blades:6,rpm:[720,1200],roll:1.17,scale:.93},
 'atr72-pw127':{base:'atr',name:'ATR 72-600 · PW127M',engines:2,blades:6,rpm:[720,1200],roll:1.14,scale:1.05},
 'dash200-pw123':{base:'dash8',name:'Dash 8-200 · PW123',engines:2,blades:4,rpm:[790,1212],roll:1.08,scale:.98},
 'dash300-pw123':{base:'dash8',name:'Dash 8-300 · PW123',engines:2,blades:4,rpm:[790,1212],roll:1.13,scale:1.04},
 'dashamb-pw123':{base:'dash8',name:'Dash 8 ambulance · PW123',engines:2,blades:4,rpm:[790,1212],roll:1.08,scale:.98},
 'king350-pt6':{base:'kingair',name:'King Air 350 · PT6A-60A',engines:2,blades:4,rpm:[1050,1700],roll:1.30,scale:.92},
 'twinotter-pt6':{base:'twinotter',name:'Twin Otter · PT6A-27',engines:2,blades:3,rpm:[1000,2110],roll:1.0,scale:.94},
 'c130j-ae2100':{base:'c130',name:'Four propellers · AE 2100D3',engines:4,blades:6,rpm:[650,1021],roll:1.12,scale:1.15},
 'an22-nk12':{base:'c130',name:'An-22 · NK-12MA',engines:4,blades:8,rpm:[500,735],roll:1.15,scale:1.24},
 'a400m-tp400':{base:'c130',name:'A400M · TP400-D6',engines:4,blades:8,rpm:[560,860],roll:1.1,scale:1.18},
 'tilt-ae1107':{rotor:true,base:'c130',name:'Tiltrotor · two AE 1107C',engines:2,blades:3,rpm:[330,412],roll:.72,scale:1.45},
 'c295-pw127g':{base:'c295',name:'Twin turboprop · PW127G',engines:2,blades:6,rpm:[720,1200],roll:1.19,scale:1.06},
 'do228-tpe331':{base:'do228',name:'Dornier 228 · TPE331',engines:2,blades:4,rpm:[1050,1590],roll:1.08,scale:.97},
 'piston':{base:'twinotter',name:'Piston engine · Cessna 172',engines:1,blades:2,rpm:[700,2500],roll:1.2,scale:.9}
};
for(const [id,s] of Object.entries(REAL_ENGINE_SPECS)){
 const b=ENGINE_PRESETS[s.base];
 ENGINE_PRESETS[id]={...b,name:s.name,model:s,voices:s.engines,roll:s.roll,level:s.scale,
  coreGain:b.coreGain.map(g=>g*(s.fan?.83:1.15)),airGain:b.airGain.map(g=>g*(s.fan?1.1:1.15))};
 ENGINE_TRIM[id]=ENGINE_TRIM[s.base]*.95;
}
// Real engines, recorded, under every aircraft's own profile: [file, length of the loop in seconds, the note (Hz) it was recorded at].
// prop: a Dash 8 Q400 at take-off power, six blades at 1020 rpm; rotor: a helicopter; jet: a turbine on a test stand. All CC0 (see the credits).
const RECORDED={prop:['prop-loop.mp3',5.971,102],rotor:['rotor-loop.mp3',4.3433,17.9],jet:['jet-loop.mp3',5.9551,0]},REC_PAD=.25,REC_BUF={};
function recorded(c,kind){return REC_BUF[kind]??=fetch('audio/'+RECORDED[kind][0]).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).catch(()=>{delete REC_BUF[kind];return null;});}
const NOISE_CACHE=new WeakMap();
function propWave(c,blades,roll){
 const n=blades*12+2,re=new Float32Array(n),im=new Float32Array(n);let q=7;const r=()=>(q=q*16807%2147483647)/2147483647;
 for(let h=1;h<n;h++){const a=r()*6.283,k=h/blades,note=h%blades===0;const v=note?1/Math.pow(k,roll):(h<blades?.030:.055)/Math.pow(Math.max(1,k),roll*.8)*(.4+r());re[h]=v*(note?Math.sin(k*k*.7):Math.cos(a));im[h]=v*(note?Math.cos(k*k*.7):Math.sin(a));}
 return c.createPeriodicWave(re,im);
}
function beatWave(c,blades){const n=blades*5+1,re=new Float32Array(n),im=new Float32Array(n);for(let k=1;k<=5;k++)re[k*blades]=1/Math.pow(k,.6);re[1]=.10;re[2]=.05;return c.createPeriodicWave(re,im);}

class EngineSound {
  constructor(ctx, presetId, out) {
    this.ctx = ctx; this.id = presetId in ENGINE_PRESETS ? presetId : 'turboprop-hum'; this.p = ENGINE_PRESETS[this.id]; this.t = 0; this.nodes = [];
    const p = this.p, c = ctx;
    // ---- mix chain: tame the harsh band, compress gently, limit peaks, normalise loudness
    this.out = c.createGain(); this.out.gain.value = 1; this.out.connect(out || c.destination);   // distance / listener level (set by the game)
    this.env = c.createGain(); this.env.gain.value = 0; this.env.connect(this.out);                // start-up / shutdown envelope
    const trim = c.createGain(); trim.gain.value = (ENGINE_TRIM[this.id] || 1) * (p.level || 1);
    const limiter = c.createDynamicsCompressor(); limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.003; limiter.release.value = 0.12;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -24; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.03; comp.release.value = 0.3;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; lp.Q.value = 0.5;
    const dip = c.createBiquadFilter(); dip.type = 'peaking'; dip.frequency.value = 3000; dip.Q.value = 0.9; dip.gain.value = -5;
    const shelf = c.createBiquadFilter(); shelf.type = 'highshelf'; shelf.frequency.value = 4500; shelf.gain.value = -8;
    this.bus = c.createGain(); this.bus.gain.value = 1;
    this.bus.connect(shelf); shelf.connect(dip); dip.connect(lp); lp.connect(trim); trim.connect(comp); comp.connect(limiter); limiter.connect(this.env);
    this.amp = c.createGain(); this.amp.gain.value = 1; this.amp.connect(this.bus);
    // ---- gentle propeller throb
    if (p.throb) {
      this.lfo = c.createOscillator(); this.lfo.type = 'sine'; this.lfo.frequency.value = p.throb.f[0];
      this.lfoG = c.createGain(); this.lfoG.gain.value = p.throb.depth * 0.5; this.lfo.connect(this.lfoG); this.lfoG.connect(this.amp.gain); this.nodes.push(this.lfo);
    }
    // ---- core tone: a custom waveform with steeply falling harmonics (mellow, not buzzy), one voice per engine, slightly detuned
    const N = 24, re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (let h = 1; h <= N; h++) im[h] = 1 / Math.pow(h, p.roll) * (h % 2 ? 1 : 0.8);
    // A propeller repeats once a turn, not once a blade: the blades are never quite alike. So its tone is built on the turning speed, strong at
    // the blade notes and with a little of the notes between them, which gives the uneven growl of a real one.
    const prop = p.model && !p.model.fan; this.prop = prop;
    const wave = prop ? propWave(c, p.model.blades, p.roll) : c.createPeriodicWave(re, im);
    this.coreLP = c.createBiquadFilter(); this.coreLP.type = 'lowpass'; this.coreLP.Q.value = 0.6;
    this.coreG = c.createGain(); this.coreLP.connect(this.coreG); this.coreG.connect(this.amp);
    this.voices = []; this.voiceGains=[]; this.spool=1; this.flight={reverse:false,speed:0,ground:true,damage:{}};
    const nv = p.voices || 2;
    for (let v = 0; v < nv; v++) {
      const o = c.createOscillator(); o.setPeriodicWave(wave); o.detune.value = (v - (nv - 1) / 2) * 6;
      const g = c.createGain(); g.gain.value = p.model ? 1.05/Math.sqrt(nv) : v === 0 ? 0.9 : 0.16 / Math.max(1,nv - 1); o.connect(g); g.connect(this.coreLP);   // other engines sit lower: their slow beating is a soft sway, not a wah-wah
      this.voices.push(o); this.voiceGains.push(g); this.nodes.push(o);
    }
    // ---- noise sources (brown for rumble, pink for air)
    const noiseBuf = (kind) => {
      const cache=NOISE_CACHE.get(c)||{}; NOISE_CACHE.set(c,cache);
      const len = c.sampleRate * 8; let buf=cache[kind];
      if(!buf){buf = c.createBuffer(1, len, c.sampleRate);const d=buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
        else { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.04) * 1.5; } }
      // Smooth the periodic boundary without a repeated volume dip.
      const seam=Math.floor(c.sampleRate*.045);
      for(let i=0;i<seam;i++){
        const k=i/Math.max(1,seam-1), end=len-seam+i;
        d[end]=d[end]*(1-k)+d[0]*k;
      }
      cache[kind]=buf;} const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = 0.91 + Math.random() * 0.18; return s;
    };
    this.rum = noiseBuf('brown'); this.rumLP = c.createBiquadFilter(); this.rumLP.type = 'lowpass'; this.rumLP.frequency.value = 220; this.rumLP.Q.value = 0.5;
    this.rumG = c.createGain(); this.rum.connect(this.rumLP); this.rumLP.connect(this.rumG); this.rumG.connect(this.amp); this.nodes.push(this.rum);
    this.air = noiseBuf('pink'); this.airBP = c.createBiquadFilter(); this.airBP.type = 'bandpass'; this.airBP.Q.value = p.airQ;
    this.airLP = c.createBiquadFilter(); this.airLP.type = 'lowpass'; this.airLP.Q.value = 0.5;
    this.airG = c.createGain(); this.air.connect(this.airBP); this.airBP.connect(this.airLP); this.airLP.connect(this.airG); this.airG.connect(this.amp); this.nodes.push(this.air);
    // ---- turbine: narrow noise band plus a very faint, wobbling tonal edge; well under the rest; outside the throb
    if (p.turbine) {
      this.tur = noiseBuf('pink'); this.turBP = c.createBiquadFilter(); this.turBP.type = 'bandpass'; this.turBP.Q.value = p.turbine.q;
      this.turBP2 = c.createBiquadFilter(); this.turBP2.type = 'bandpass'; this.turBP2.Q.value = p.turbine.q * 0.6;
      this.turLP = c.createBiquadFilter(); this.turLP.type = 'lowpass'; this.turLP.frequency.value = 3600; this.turLP.Q.value = 0.5;
      this.turG = c.createGain(); this.tur.connect(this.turBP); this.turBP.connect(this.turBP2); this.turBP2.connect(this.turLP); this.turLP.connect(this.turG); this.turG.connect(this.bus); this.nodes.push(this.tur);
      this.tone = c.createOscillator(); this.tone.type = 'triangle'; this.toneG = c.createGain(); this.toneG.gain.value = 0;
      this.vib = c.createOscillator(); this.vib.frequency.value = 0.37; this.vibG = c.createGain(); this.vibG.gain.value = 9; this.vib.connect(this.vibG); this.vibG.connect(this.tone.detune);
      this.tone.connect(this.toneG); this.toneG.connect(this.turLP); this.nodes.push(this.tone, this.vib);
    }
    if(p.model?.fan){
      this.fan=c.createOscillator();this.fan.type='triangle';
      this.fanG=c.createGain();this.fanG.gain.value=0;
      this.fan.connect(this.fanG);this.fanG.connect(this.bus);this.nodes.push(this.fan);
    }
    if (prop) {   // the air is cut by every blade: a rush of noise that beats in time with them
      this.chopBP = c.createBiquadFilter(); this.chopBP.type = 'bandpass'; this.chopBP.Q.value = 0.55; this.chopG = c.createGain(); this.chopG.gain.value = 0; this.chopL = c.createGain(); this.chopL.gain.value = 0;
      this.air.connect(this.chopBP); this.chopBP.connect(this.chopG); this.chopG.connect(this.chopL); this.chopL.connect(this.amp);
      this.beat = c.createOscillator(); this.beat.setPeriodicWave(beatWave(c, p.model.blades)); this.beat.connect(this.chopG.gain); this.nodes.push(this.beat);
      this.turn = c.createOscillator(); this.turnG = c.createGain(); this.turnG.gain.value = 0.05; this.turn.connect(this.turnG); this.turnG.connect(this.amp.gain); this.nodes.push(this.turn);
    }
    this.synth = c.createGain(); this.amp.disconnect(); this.amp.connect(this.synth); this.synth.connect(this.bus); this.recs = [];   // the made sound; it steps back when the recording has loaded
    // The blended recordings of this engine (engine-samples.js). Is there none, or does a file not arrive: one single loop, as before; without that the made sound alone.
    const single = () => { if (p.model && !this.gone) for (const kind of p.model.fan ? ['jet'] : p.model.rotor ? ['prop', 'rotor'] : ['prop']) recorded(c, kind).then(b => { if (b && !this.gone) this.addRecording(kind, b); }); };
    this.layers = typeof window !== 'undefined' && window.EngineLayers?.for(this) || null;
    if (this.layers) this.layers.done.then(ok => { if (ok) this.synth.gain.setTargetAtTime(this.layers.set.bed, c.currentTime, .4); else { this.layers = null; single(); } }).catch(() => { this.layers = null; single(); }); else single();
    this.drift = 0; this.setThrottle(0, true);
  }
  // one player for each engine up to two, a hair apart in speed and place, so they beat against each other as two engines do
  addRecording(kind, buffer) {
    const c = this.ctx, [, len, note] = RECORDED[kind], n = kind === 'rotor' ? 1 : 2;
    for (let i = 0; i < n; i++) { const s = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter(); s.buffer = buffer; s.loop = true; s.loopStart = REC_PAD; s.loopEnd = REC_PAD + len; lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = .4; g.gain.value = 0;
      s.connect(lp); lp.connect(g); g.connect(this.bus); const r = { s, g, lp, kind, note, side: i ? 'engineR' : 'engineL', off: i ? 1.0023 : 1, share: n === 1 ? .85 : .82 }; this.recs.push(r); this.nodes.push(s); s.start(0, REC_PAD + (i ? len * .43 : 0)); }
    this.synth.gain.setTargetAtTime(this.p.model.fan ? .55 : .42, c.currentTime, .3); this.setThrottle(this.t || 0);
  }
  start(fade = 1.2) {   // engines spool up: level rises over a second or so, never a jump
    this.nodes.forEach(n => { try { if(n.buffer)n.start(0,Math.random()*n.buffer.duration);else n.start(); } catch (e) {} });
    this.env.gain.setTargetAtTime(1, this.ctx.currentTime, Math.max(0.25, fade / 3)); this.running = true;
  }
  stop(fade = 1.5) {   // shutdown: level falls smoothly, pitch sags a little
    this.gone = true; const c = this.ctx, T = c.currentTime; this.env.gain.cancelScheduledValues(T); this.env.gain.setTargetAtTime(0, T, fade / 4); this.running = false;
    this.voices.forEach(o => o.frequency.setTargetAtTime(o.frequency.value * 0.6, T, fade / 2));
    if (this.tur) this.turBP.frequency.setTargetAtTime(this.turBP.frequency.value * 0.6, T, fade / 2);
    setTimeout(() => { this.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); this.layers?.stop(); try { this.out.disconnect(); } catch (e) {} }, fade * 1000 + 400);
  }
  // engines switched off / starting: 0 = stopped, 1 = running. Level and pitch glide (spool-down takes a few seconds)
  setSpool(s) {
    s = Math.max(0, Math.min(1, s)); if (this.spool === s) return; const up = s > (this.spool ?? 1); this.spool = s;
    this.env.gain.setTargetAtTime(Math.pow(s, this.layers?.ready ? 1.5 : 0.7), this.ctx.currentTime, up ? 0.5 : 1.1);   // with a recorded start the running engine comes in behind it
  }
  setFlightState(state){this.flight=state||this.flight;}
  setThrottle(t, now) {
    t = Math.max(0, Math.min(1, t)); this.t = t;
    const p = this.p, c = this.ctx, T = c.currentTime, kf = now ? 0.001 : 0.48, kg = now ? 0.001 : 0.36;
    const L = (a, e = 0.85) => a[0] + (a[1] - a[0]) * Math.pow(t, e);
    // slow random drift so the engines never sound perfectly static
    this.drift += (Math.random() - 0.5) * 0.4; this.drift *= 0.96;
    const sp=this.spool??1, model=p.model, flight=this.flight||{};
    // Constant-speed props retain their governed RPM in flight even as thrust falls.
    const governor=model&&!model.fan&&!flight.ground ? .30+.70*t : t;
    const rpm=model?(model.rpm[0]+(model.rpm[1]-model.rpm[0])*Math.pow(governor,.70))*Math.max(.10,sp):0;
    const f=model?rpm/60:L(p.core,0.8);
    this.bladeFrequency=model?rpm*model.blades/60:f;
    if(this.fan){this.fan.frequency.setTargetAtTime(this.bladeFrequency,T,kf);this.fanG.gain.setTargetAtTime((.002+.024*t*t)*sp,T,kg);}
    const rev=flight.reverse?1:0,airflow=Math.min(1,(flight.speed||0)/105);
    this.voices.forEach((o, i) => o.frequency.setTargetAtTime(f * (1 + (i % 2 ? 1 : -1) * 0.0015 * (i + 1) + this.drift * 0.0008), T, kf));
    if(this.prop){const pull=Math.pow(t,1.2),hz=Math.max(2,f);this.beat.frequency.setTargetAtTime(hz,T,kf);this.turn.frequency.setTargetAtTime(hz,T,kf);this.chopBP.frequency.setTargetAtTime(520+900*pull,T,kf);this.chopL.gain.setTargetAtTime((.09+.59*pull)*(1+.8*rev)*Math.min(1,sp*1.4),T,kg);this.turnG.gain.setTargetAtTime(.09-.05*t,T,kg);}
    this.coreLP.frequency.setTargetAtTime(L(p.coreCut)*(this.prop?1.35:1), T, kf);
    const load=.13+.87*Math.pow(t,1.5);
    this.coreG.gain.setTargetAtTime(L(p.coreGain)*load*(1+.18*rev), T, kg);
    if(model)this.voiceGains.forEach((g,i)=>{const side=i<Math.ceil(model.engines/2)?'engineL':'engineR';const health=1-Math.min(1,Math.max(0,flight.damage?.[side]||0));g.gain.setTargetAtTime(1.05/Math.sqrt(model.engines)*health,T,kg);});
    this.rumG.gain.setTargetAtTime(L(p.rumble)*load, T, kg);
    this.airBP.frequency.setTargetAtTime(L(p.air), T, kf);
    this.airLP.frequency.setTargetAtTime(L(p.air) * 2.4, T, kf);
    this.airG.gain.setTargetAtTime(L(p.airGain, 1.1)*load*(1+.38*rev)+.045*airflow, T, kg);
    if (this.tur) {   // turbine follows RPM slowly and stays quiet; louder only a little at high power
      const tf = L(p.turbine.f, 0.9)*(model?Math.max(.22,sp):1), tg = L(p.turbine.gain, 1.3)*(model?1.3:1);
      this.turBP.frequency.setTargetAtTime(tf, T, now ? 0.001 : 1.2); this.turBP2.frequency.setTargetAtTime(tf * 1.01, T, now ? 0.001 : 1.2);
      this.turG.gain.setTargetAtTime(tg * 3.2 * load, T, now ? 0.001 : 1.4);
      this.tone.frequency.setTargetAtTime(tf * 0.5, T, now ? 0.001 : 1.2); this.toneG.gain.setTargetAtTime(tg * 0.18 * load, T, now ? 0.001 : 1.4);
    }
    if (this.lfo) this.lfo.frequency.setTargetAtTime(L(p.throb.f), T, kf);
    this.layers?.update(t, sp, flight, now);
    for (const r of this.recs) {   // the recording turns with the propeller, and opens up and gets louder with the load on it
      const rate = r.kind === 'jet' ? .62 + .42 * t : this.bladeFrequency / r.note, health = 1 - Math.min(1, Math.max(0, flight.damage?.[r.side] || 0));
      r.s.playbackRate.setTargetAtTime(Math.max(.12, rate * r.off * (r.kind === 'jet' ? Math.max(.3, sp) : 1)), T, kf);
      r.lp.frequency.setTargetAtTime(r.kind === 'jet' ? 700 + 5200 * t : 1300 + 5200 * t * (1 + .4 * rev), T, kf);
      r.g.gain.setTargetAtTime((r.kind === 'jet' ? .10 + .62 * Math.pow(t, 1.3) : .22 + .72 * Math.pow(t, 1.2)) * r.share * health * (r.kind === 'rotor' ? .9 : this.p.model.rotor ? .55 : 1) * (1 + .25 * rev), T, kg);
    }
  }
}
