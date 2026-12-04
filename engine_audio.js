/* EngineSound: synthesized aircraft engine (Web Audio, no sound files).
   Layers: a low tone (oscillators through a low-pass), filtered noise (rumble/whoosh),
   an optional turbine whine, and an optional propeller beat (amplitude wobble).
   setThrottle(0..1) makes every layer louder and higher. */
const ENGINE_PRESETS = {
  'turboprop-hum':  { name: 'Turboprop Hum',   desc: 'Deep, steady prop drone. ATR / Dash 8 cruise.', tone: ['sawtooth', 48, 112], toneCut: [260, 900], toneGain: [0.20, 0.42], harm: 2, noise: 'pink', noiseF: [420, 1500], noiseQ: 0.7, noiseGain: [0.10, 0.36], whine: null, beat: [11, 26, 0.22] },
  'turboprop-whine':{ name: 'Turbine Whine',   desc: 'Hum plus the high turbine whistle you hear on the ramp.', tone: ['sawtooth', 52, 120], toneCut: [280, 950], toneGain: [0.16, 0.36], harm: 2, noise: 'pink', noiseF: [600, 2200], noiseQ: 0.8, noiseGain: [0.08, 0.30], whine: [2600, 5200, 0.025, 0.075], beat: [12, 28, 0.18] },
  'pt6-growl':      { name: 'PT6 Growl',       desc: 'Raspy, buzzy prop growl. Twin Otter and King Air.', tone: ['square', 58, 135], toneCut: [320, 1300], toneGain: [0.12, 0.30], harm: 3, noise: 'pink', noiseF: [700, 2600], noiseQ: 1.1, noiseGain: [0.08, 0.30], whine: [3400, 6000, 0.015, 0.05], beat: [16, 34, 0.32] },
  'jet-roar':       { name: 'Jet Roar',        desc: 'Wide rushing roar with a fan hum. A320 / A330.', tone: ['sawtooth', 70, 150], toneCut: [200, 600], toneGain: [0.08, 0.18], harm: 2, noise: 'brown', noiseF: [500, 2400], noiseQ: 0.5, noiseGain: [0.22, 0.65], whine: [1800, 4200, 0.03, 0.08], beat: null },
  'jet-fan':        { name: 'Fan Buzz',        desc: 'Jet with a strong fan "buzz-saw" tone at high power.', tone: ['sawtooth', 110, 260], toneCut: [500, 1800], toneGain: [0.06, 0.22], harm: 3, noise: 'brown', noiseF: [700, 3000], noiseQ: 0.6, noiseGain: [0.18, 0.55], whine: [2200, 5000, 0.02, 0.07], beat: null },
  'cabin':          { name: 'Inside the Cabin',desc: 'Muffled hum, like sitting in a seat behind the wing.', tone: ['sawtooth', 44, 96], toneCut: [160, 380], toneGain: [0.22, 0.42], harm: 2, noise: 'brown', noiseF: [220, 520], noiseQ: 0.6, noiseGain: [0.16, 0.40], whine: null, beat: [9, 20, 0.14] },
  'cute':           { name: 'Soft & Cute',     desc: 'Gentle toy-plane purr. Easy on little ears.', tone: ['triangle', 90, 190], toneCut: [500, 1200], toneGain: [0.10, 0.22], harm: 1, noise: 'pink', noiseF: [900, 1800], noiseQ: 0.9, noiseGain: [0.03, 0.10], whine: null, beat: [6, 12, 0.35] },
};
class EngineSound {
  constructor(ctx, presetId, out) {
    this.ctx = ctx; this.p = ENGINE_PRESETS[presetId] || ENGINE_PRESETS['turboprop-hum']; this.t = 0; this.nodes = [];
    const p = this.p, c = ctx;
    this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(out || c.destination);
    // propeller beat: amplitude wobble on everything
    this.amp = c.createGain(); this.amp.gain.value = 1; this.amp.connect(this.out);
    if (p.beat) {
      this.lfo = c.createOscillator(); this.lfo.frequency.value = p.beat[0];
      this.lfoGain = c.createGain(); this.lfoGain.gain.value = p.beat[2] * 0.5;
      this.lfo.connect(this.lfoGain); this.lfoGain.connect(this.amp.gain); this.nodes.push(this.lfo);
    }
    // low tone
    this.toneLP = c.createBiquadFilter(); this.toneLP.type = 'lowpass'; this.toneLP.Q.value = 0.8;
    this.toneG = c.createGain(); this.toneLP.connect(this.toneG); this.toneG.connect(this.amp);
    this.oscs = [];
    for (let h = 1; h <= p.harm; h++) {
      const o = c.createOscillator(); o.type = p.tone[0]; o.detune.value = (h - 1) * 7;
      const g = c.createGain(); g.gain.value = 1 / h; o.connect(g); g.connect(this.toneLP); this.oscs.push([o, h]); this.nodes.push(o);
    }
    // noise
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (p.noise === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6; }
    }
    this.noise = c.createBufferSource(); this.noise.buffer = buf; this.noise.loop = true;
    this.noiseBP = c.createBiquadFilter(); this.noiseBP.type = 'bandpass'; this.noiseBP.Q.value = p.noiseQ;
    this.noiseLP = c.createBiquadFilter(); this.noiseLP.type = 'lowpass';
    this.noiseG = c.createGain();
    this.noise.connect(this.noiseBP); this.noiseBP.connect(this.noiseLP); this.noiseLP.connect(this.noiseG); this.noiseG.connect(this.amp); this.nodes.push(this.noise);
    // turbine whine
    if (p.whine) {
      this.wh = c.createOscillator(); this.wh.type = 'sine'; this.whG = c.createGain();
      this.wh.connect(this.whG); this.whG.connect(this.out); this.nodes.push(this.wh);
    }
    this.setThrottle(0, true);
  }
  start(fade = 0.6) { this.nodes.forEach(n => { try { n.start(); } catch (e) {} }); this.out.gain.setTargetAtTime(1, this.ctx.currentTime, fade / 3); this.running = true; }
  stop(fade = 0.5) {
    const c = this.ctx; this.out.gain.setTargetAtTime(0, c.currentTime, fade / 4); this.running = false;
    setTimeout(() => { this.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); this.out.disconnect(); }, fade * 1000 + 200);
  }
  setThrottle(t, now) {
    t = Math.max(0, Math.min(1, t)); this.t = t;
    const p = this.p, c = this.ctx, k = now ? 0.001 : 0.25, T = c.currentTime, L = (a) => a[0] + (a[1] - a[0]) * Math.pow(t, 0.8);
    const f = p.tone[1] + (p.tone[2] - p.tone[1]) * Math.pow(t, 0.8);
    this.oscs.forEach(([o, h]) => o.frequency.setTargetAtTime(f * h, T, k));
    this.toneLP.frequency.setTargetAtTime(L(p.toneCut), T, k);
    this.toneG.gain.setTargetAtTime(L(p.toneGain), T, k);
    this.noiseBP.frequency.setTargetAtTime(L(p.noiseF), T, k);
    this.noiseLP.frequency.setTargetAtTime(L(p.noiseF) * 2.2, T, k);
    this.noiseG.gain.setTargetAtTime(L(p.noiseGain), T, k);
    if (this.wh) { this.wh.frequency.setTargetAtTime(p.whine[0] + (p.whine[1] - p.whine[0]) * t, T, k); this.whG.gain.setTargetAtTime(p.whine[2] + (p.whine[3] - p.whine[2]) * t, T, k); }
    if (this.lfo) this.lfo.frequency.setTargetAtTime(p.beat[0] + (p.beat[1] - p.beat[0]) * t, T, k);
  }
}
