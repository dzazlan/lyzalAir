/* EngineSound: synthesized aircraft engines (Web Audio, no sound files), mixed for comfortable long listening.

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
  'c130':      { name: 'C-130J (4 engines)', desc: 'Powerful, full four-engine drone.',
                 core: [64, 102], roll: 1.65, coreCut: [260, 700], coreGain: [0.21, 0.34], rumble: [0.18, 0.34], air: [420, 1200], airQ: 0.65, airGain: [0.08, 0.24],
                 turbine: { f: [1300, 1900], q: 8, gain: [0.007, 0.014] }, throb: { f: [1.4, 2.6], depth: 0.08 }, voices: 4, level: 1.0 },
  'c295':      { name: 'C-295 (military turboprop)', desc: 'Firm turboprop drone without harsh edges.',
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
    const wave = c.createPeriodicWave(re, im);
    this.coreLP = c.createBiquadFilter(); this.coreLP.type = 'lowpass'; this.coreLP.Q.value = 0.6;
    this.coreG = c.createGain(); this.coreLP.connect(this.coreG); this.coreG.connect(this.amp);
    this.voices = [];
    const nv = p.voices || 2;
    for (let v = 0; v < nv; v++) {
      const o = c.createOscillator(); o.setPeriodicWave(wave); o.detune.value = (v - (nv - 1) / 2) * 6;
      const g = c.createGain(); g.gain.value = v === 0 ? 0.9 : 0.16 / (nv - 1); o.connect(g); g.connect(this.coreLP);   // other engines sit lower: their slow beating is a soft sway, not a wah-wah
      this.voices.push(o); this.nodes.push(o);
    }
    // ---- noise sources (brown for rumble, pink for air)
    const noiseBuf = (kind) => {
      const len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
        else { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.04) * 1.5; } }
      // fade the loop seam
      for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] *= k; d[len - 1 - i] *= k; }
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = 0.97 + Math.random() * 0.06; return s;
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
    this.drift = 0; this.setThrottle(0, true);
  }
  start(fade = 1.2) {   // engines spool up: level rises over a second or so, never a jump
    this.nodes.forEach(n => { try { n.start(); } catch (e) {} });
    this.env.gain.setTargetAtTime(1, this.ctx.currentTime, Math.max(0.25, fade / 3)); this.running = true;
  }
  stop(fade = 1.5) {   // shutdown: level falls smoothly, pitch sags a little
    const c = this.ctx, T = c.currentTime; this.env.gain.cancelScheduledValues(T); this.env.gain.setTargetAtTime(0, T, fade / 4); this.running = false;
    this.voices.forEach(o => o.frequency.setTargetAtTime(o.frequency.value * 0.6, T, fade / 2));
    if (this.tur) this.turBP.frequency.setTargetAtTime(this.turBP.frequency.value * 0.6, T, fade / 2);
    setTimeout(() => { this.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { this.out.disconnect(); } catch (e) {} }, fade * 1000 + 400);
  }
  // engines switched off / starting: 0 = stopped, 1 = running. Level and pitch glide (spool-down takes a few seconds)
  setSpool(s) {
    s = Math.max(0, Math.min(1, s)); if (this.spool === s) return; const up = s > (this.spool ?? 1); this.spool = s;
    this.env.gain.setTargetAtTime(Math.pow(s, 0.7), this.ctx.currentTime, up ? 0.6 : 1.1);
  }
  setThrottle(t, now) {
    t = Math.max(0, Math.min(1, t)); this.t = t;
    const p = this.p, c = this.ctx, T = c.currentTime, kf = now ? 0.001 : 0.7, kg = now ? 0.001 : 0.7;
    const L = (a, e = 0.85) => a[0] + (a[1] - a[0]) * Math.pow(t, e);
    // slow random drift so the engines never sound perfectly static
    this.drift += (Math.random() - 0.5) * 0.4; this.drift *= 0.96;
    const f = L(p.core, 0.8);
    this.voices.forEach((o, i) => o.frequency.setTargetAtTime(f * (1 + (i % 2 ? 1 : -1) * 0.0015 * (i + 1) + this.drift * 0.0008), T, kf));
    this.coreLP.frequency.setTargetAtTime(L(p.coreCut), T, kf);
    this.coreG.gain.setTargetAtTime(L(p.coreGain), T, kg);
    this.rumG.gain.setTargetAtTime(L(p.rumble), T, kg);
    this.airBP.frequency.setTargetAtTime(L(p.air), T, kf);
    this.airLP.frequency.setTargetAtTime(L(p.air) * 2.4, T, kf);
    this.airG.gain.setTargetAtTime(L(p.airGain, 1.1), T, kg);
    if (this.tur) {   // turbine follows RPM slowly and stays quiet; louder only a little at high power
      const tf = L(p.turbine.f, 0.9), tg = L(p.turbine.gain, 1.3);
      this.turBP.frequency.setTargetAtTime(tf, T, now ? 0.001 : 1.2); this.turBP2.frequency.setTargetAtTime(tf * 1.01, T, now ? 0.001 : 1.2);
      this.turG.gain.setTargetAtTime(tg * 3.2, T, now ? 0.001 : 1.4);
      this.tone.frequency.setTargetAtTime(tf * 0.5, T, now ? 0.001 : 1.2); this.toneG.gain.setTargetAtTime(tg * 0.18, T, now ? 0.001 : 1.4);
    }
    if (this.lfo) this.lfo.frequency.setTargetAtTime(L(p.throb.f), T, kf);
  }
}
