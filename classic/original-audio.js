// Synthesized original-aircraft audio. One shared context, live oscillators,
// no large buffers. Pitch and gain follow the reference brief.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;

export const ORIGINAL_SOUND = {
  Hauler4: {propVol: 0.8, propPitch: [0.7, 0.75], propIdle: 0.8, tones: [191, 384], turbVol: 0.3, turbPitch: [0.8, 0.9], turbHz: 2000, throb: 5.2},
  Reefliner: {propVol: 0.65, propPitch: [0.95, 1.15], propIdle: 0.8, tones: [190, 381], turbVol: 0.6, turbPitch: [1.0, 1.1], turbHz: 528, throb: 6.0},
  Skipper2: {propVol: 0.6, propPitch: [0.65, 0.81], propIdle: 0.8, tones: [610, 765], turbVol: 0.45, turbPitch: [0.8, 0.9], turbHz: 2000, throb: 7.4},
  Tiltwing: {propVol: 0.8, propPitch: [0.9, 1.1], propIdle: 0.85, tones: [134, 191, 385], turbVol: 0.6, turbPitch: [0.9, 1.0], turbHz: 528, throb: 4.6},
  Heavy4: {propVol: 1.0, propPitch: [0.7, 1.1], propIdle: 0.8, tones: [88, 175], turbVol: 0.6, turbPitch: [1.0, 1.1], turbHz: 528, throb: 4.0}
};

function noiseBuffer(ctx) {
  const n = ctx.sampleRate * 1.2 | 0, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export class OriginalEngineSound {
  constructor(ctx, id, out) {
    this.ctx = ctx;
    this.id = ORIGINAL_SOUND[id] ? id : 'Hauler4';
    this.p = ORIGINAL_SOUND[this.id];
    this.t = 0;
    this.spool = 1;
    this.flight = {reverse: false, speed: 0, ground: true, damage: {}, gear: 1, brake: 0, stall: 0, crashed: false};
    this.out = ctx.createGain();
    this.out.gain.value = 1;
    this.out.connect(out || ctx.destination);
    this.env = ctx.createGain();
    this.env.gain.value = 0;
    this.env.connect(this.out);
    this.nodes = [];
    this.propG = ctx.createGain(); this.propG.gain.value = 0; this.propG.connect(this.env);
    this.turbG = ctx.createGain(); this.turbG.gain.value = 0; this.turbG.connect(this.env);
    this.windG = ctx.createGain(); this.windG.gain.value = 0; this.windG.connect(this.env);
    this.rollG = ctx.createGain(); this.rollG.gain.value = 0; this.rollG.connect(this.env);
    this.skidG = ctx.createGain(); this.skidG.gain.value = 0; this.skidG.connect(this.env);
    this.gearG = ctx.createGain(); this.gearG.gain.value = 0; this.gearG.connect(this.env);
    this.warnG = ctx.createGain(); this.warnG.gain.value = 0; this.warnG.connect(this.env);

    this.oscs = this.p.tones.map((hz, i) => {
      const o = ctx.createOscillator();
      o.type = i ? 'triangle' : 'sine';
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = Math.pow(0.5, i);
      o.connect(g); g.connect(this.propG);
      this.nodes.push(o);
      return o;
    });
    this.throb = ctx.createOscillator(); this.throb.type = 'sine'; this.throb.frequency.value = this.p.throb;
    this.throbG = ctx.createGain(); this.throbG.gain.value = 0.12;
    this.throb.connect(this.throbG); this.throbG.connect(this.propG.gain); this.nodes.push(this.throb);

    const noise = noiseBuffer(ctx);
    const mkNoise = (type, f, q, dest) => {
      const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
      const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
      s.connect(b); b.connect(dest); this.nodes.push(s); return b;
    };
    this.propN = mkNoise('bandpass', 1400, 1.1, this.propG);
    this.windF = mkNoise('bandpass', 540, 0.7, this.windG);
    this.rollF = mkNoise('lowpass', 55, 0.7, this.rollG);
    this.skidF = mkNoise('bandpass', 600, 4, this.skidG);
    this.gearF = mkNoise('lowpass', 40, 0.8, this.gearG);

    this.turb = ctx.createOscillator(); this.turb.type = 'sine'; this.turb.frequency.value = this.p.turbHz;
    this.turb2 = ctx.createOscillator(); this.turb2.type = 'sine'; this.turb2.frequency.value = this.p.turbHz * 2;
    const t2g = ctx.createGain(); t2g.gain.value = 0.28;
    this.turb.connect(this.turbG); this.turb2.connect(t2g); t2g.connect(this.turbG);
    this.nodes.push(this.turb, this.turb2);

    this.warn = ctx.createOscillator(); this.warn.type = 'square'; this.warn.frequency.value = 740;
    this.warn.connect(this.warnG); this.nodes.push(this.warn);
    this.running = false;
  }
  start(fade = 1.1) {
    this.nodes.forEach(n => { try { n.start(); } catch (e) {} });
    this.env.gain.setTargetAtTime(1, this.ctx.currentTime, Math.max(0.2, fade / 3));
    this.running = true;
  }
  stop(fade = 1.2) {
    const T = this.ctx.currentTime;
    this.env.gain.cancelScheduledValues(T);
    this.env.gain.setTargetAtTime(0, T, fade / 4);
    this.running = false;
    setTimeout(() => { this.nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { this.out.disconnect(); } catch (e) {} }, fade * 1000 + 300);
  }
  setSpool(s) {
    s = clamp(s, 0, 1);
    this.spool = s;
    this.env.gain.setTargetAtTime(Math.pow(s, 0.7), this.ctx.currentTime, s > 0.5 ? 0.5 : 1);
  }
  setFlightState(state) { this.flight = state || this.flight; }
  setThrottle(t, now) {
    t = clamp(t, 0, 1); this.t = t;
    const p = this.p, T = this.ctx.currentTime, k = now ? 0.001 : 0.12;
    const tf = t * t, engines = 1;
    const pitch = lerp(p.propPitch[0], p.propPitch[1], tf);
    const gain = p.propVol * (0.5 + 0.5 * engines) * lerp(p.propIdle, 1, t) * this.spool;
    this.oscs.forEach((o, i) => o.frequency.setTargetAtTime(p.tones[i] * pitch, T, k));
    this.propG.gain.setTargetAtTime(gain * 0.22, T, k);
    const tp = lerp(p.turbPitch[0], p.turbPitch[1], tf);
    this.turb.frequency.setTargetAtTime(p.turbHz * tp, T, k);
    this.turb2.frequency.setTargetAtTime(p.turbHz * 2 * tp, T, k);
    this.turbG.gain.setTargetAtTime(p.turbVol * lerp(0.6, 1, t) * 0.045 * this.spool, T, k);
    this.throb.frequency.setTargetAtTime(p.throb * (0.7 + 0.6 * t), T, k);
    const f = this.flight, spd = f.speed || 0;
    this.windG.gain.setTargetAtTime(0.12 * clamp(spd / 90, 0, 1.3) * (f.ground ? 0.35 : 1), T, 0.15);
    this.windF.frequency.setTargetAtTime(470 + 180 * clamp(spd / 120, 0, 1), T, 0.2);
    this.rollG.gain.setTargetAtTime(f.ground ? 0.85 * clamp(spd / 40, 0, 1) * 0.08 : 0, T, 0.12);
    this.skidG.gain.setTargetAtTime((f.brake || 0) > 0.2 && f.ground && spd > 8 ? 0.7 * 0.05 : 0, T, 0.08);
    this.gearG.gain.setTargetAtTime(f.gearMoving ? 0.7 * 0.04 : 0, T, 0.1);
    this.warnG.gain.setTargetAtTime(f.stall ? 0.035 : 0, T, 0.04);
  }
  crash() {
    if (!this.running) return;
    const T = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(140, T); o.frequency.exponentialRampToValueAtTime(42, T + 0.45);
    g.gain.setValueAtTime(0.0001, T); g.gain.exponentialRampToValueAtTime(0.28, T + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, T + 0.55);
    o.connect(g); g.connect(this.out); o.start(T); o.stop(T + 0.6);
    const boom = this.ctx.createOscillator(), bg = this.ctx.createGain();
    boom.frequency.setValueAtTime(48, T); boom.frequency.exponentialRampToValueAtTime(24, T + 0.8);
    bg.gain.setValueAtTime(0.0001, T); bg.gain.exponentialRampToValueAtTime(0.22, T + 0.03); bg.gain.exponentialRampToValueAtTime(0.0001, T + 0.9);
    boom.connect(bg); bg.connect(this.out); boom.start(T); boom.stop(T + 0.95);
  }
}
