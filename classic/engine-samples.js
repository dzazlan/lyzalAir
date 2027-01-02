/* Engine sounds from real recordings, blended live. Settings at the top, the player below.

   HOW IT FITS IN
   - engine_audio.js makes the engine sound in code (EngineSound). When EngineSound is created it asks EngineLayers for the recordings of its engine.
     Until they have arrived, and whenever a file is missing, the made sound plays alone, just as before. With them it stays as a soft bed underneath.
   - index.html (updateSound) already gives every picture: setThrottle(0..1), setSpool(0..1: engines off, starting, running) and setFlightState({reverse, speed, ground, damage}).
     EngineSound hands these on to EngineLayers.update(), so nothing else has to be connected.

   ADDING A PLANE
   1. engine_audio.js: AIRCRAFT_SOUND says which engine a plane has ('A320': 'a320-cfm56').
   2. Below, in ENGINE_LAYERS: a line for that engine: a family and what differs from it, for example  'my-engine': like(JET, { pitch: 1.1, bright: 1.2 }).
   Trying values while the game runs: in the browser's console  ENGINE_LAYERS['a320-cfm56'].bright = 1.4  and then pick the sound again in the settings.

   All recordings are CC0; who made them is in data/credits.json. They are cut by tools/cut-engine-sounds.py. */
'use strict';

/* ---------------------------------------------------------------- the recordings
   loop: length in seconds of the part that repeats. note: the main tone (Hz) it was recorded at, the blades or the fan; 0 = plain noise.
   Without a loop it is played once (start and stop). */
const ENGINE_FILES_VERSION = '10.26.1';   // change it whenever a recording changes
const ENGINE_FILES = {
  'jet-idle':    { loop: 7.0000, note: 0 },       // F-16 standing with its engine idling, outside
  'jet-mid':     { loop: 7.0000, note: 81.6 },    // Boeing 737-800 in the climb: the "buzz saw" of its CFM56 fans
  'jet-high':    { loop: 7.0000, note: 79.1 },    // the same at take-off
  'jet-roar':    { loop: 7.0627, note: 0 },       // F-80 at full power, outside: roar and hiss
  'jet-start':   {},                              // J79: the whine rises, the burner lights
  'jet-stop':    {},                              // the same one running down
  'prop-idle':   { loop: 5.0558, note: 61.5 },    // Dash 8 on the apron, outside
  'prop-mid':    { loop: 5.8091, note: 89.9 },    // Dash 8 Q400 in the climb
  'prop-high':   { loop: 6.3421, note: 101.6 },   // the same at take-off
  'pt6':         { loop: 6.3007, note: 94.7 },    // Kodiak 100: a PT6, as in the Twin Otter and the King Air
  'prop-start':  {},                              // Eurocopter AS350: a small turbine starts
  'prop-stop':   {},                              // Dash 8: propellers feathered, turbine runs down
  'rotor':       { loop: 6.9842, note: 20 },      // Eurocopter AS350 lifting: three blades at 400 a minute
  'piston-idle': { loop: 6.8712, note: 0 },       // Cessna 172
  'piston-high': { loop: 6.4359, note: 0 },
};

/* ---------------------------------------------------------------- the families
   layers: which recording is heard at which power. at: [fades in from, full from, full to, fades out by], power 0..1 (beyond 0 or 1 = it stays).
           gain: how loud. turn: how the pitch follows: 'blade' = the real blade note of this plane, or [at no power, at full power] as playing speed.
           side: true = one player for each side of the plane, a hair apart, as two engines are. open: [Hz at no power, at full power] how bright it is.
   lag:    seconds the engine needs to follow: [speeding up, slowing down]. The sound follows the lever as a real engine does, not at once.
   surge:  how much brighter and higher it gets while it speeds up (and duller while it slows down).
   pitch, bright, level: for the whole engine, 1 = as recorded.   bed: how much of the made sound stays underneath.
   start, stop: played once when the engines are switched on or off; once: how loud. */
const JET = {
  lag: [1.25, 1.7], surge: .5, pitch: 1, bright: 1, level: 1.15, bed: .22, start: 'jet-start', stop: 'jet-stop', once: .42,
  layers: [
    { file: 'jet-idle', at: [-1, 0, .22, .62], gain: .62, turn: [.90, 1.45], side: true, open: [5200, 9000] },
    { file: 'jet-mid',  at: [.10, .38, .56, .86], gain: .74, turn: [.66, 1.10], open: [3000, 9000] },
    { file: 'jet-high', at: [.50, .86, 2, 2], gain: 1.0, turn: [.62, 1.04], open: [3000, 9500] },
    { file: 'jet-roar', at: [.16, .95, 2, 2], gain: .60, turn: [.70, 1.0], side: true, open: [2200, 9000] },
  ] };
const TURBOPROP = {
  lag: [.55, .8], surge: .28, pitch: 1, bright: 1, level: 1, bed: .26, start: 'prop-start', stop: 'prop-stop', once: .30,
  layers: [
    { file: 'prop-idle', at: [-1, 0, .18, .55], gain: 1.0, turn: [.94, 1.22], side: true, open: [5200, 8500] },
    { file: 'prop-mid',  at: [.06, .34, .64, .78], gain: 1.10, turn: 'blade', side: true, open: [2400, 9000] },
    { file: 'prop-high', at: [.64, .78, 2, 2], gain: 1.22, turn: 'blade', side: true, open: [3400, 9500] },
    { file: 'prop-idle', at: [.20, .80, 2, 2], gain: .60, turn: [1.0, 1.32], open: [3000, 10000] },     // the rush of air outside stays in it at full power
  ] };
const PT6 = {
  ...TURBOPROP, lag: [.5, .7], bed: .24,
  layers: [
    { file: 'prop-idle', at: [-1, 0, .16, .50], gain: .95, turn: [1.08, 1.40], side: true, open: [5600, 9000] },
    { file: 'pt6',       at: [.04, .38, 2, 2], gain: 1.12, turn: 'blade', side: true, open: [2200, 9500] },
    { file: 'prop-idle', at: [.15, .80, 2, 2], gain: .62, turn: [1.12, 1.50], open: [3000, 10000] },
  ] };
const PISTON = {
  lag: [.22, .35], surge: .2, pitch: 1, bright: 1, level: 1, bed: .10, start: null, stop: null,
  layers: [
    { file: 'piston-idle', at: [-1, 0, .25, .62], gain: .85, turn: [.72, 1.55], open: [3200, 8000] },
    { file: 'piston-high', at: [.22, .66, 2, 2], gain: 1.0, turn: [.60, 1.0], open: [2600, 9000] },
  ] };
const TILTROTOR = {
  ...TURBOPROP, lag: [.6, .9], surge: .3, bed: .24,
  layers: [
    { file: 'prop-idle', at: [-1, 0, .22, .70], gain: .70, turn: [.80, 1.0], side: true, open: [5000, 8000] },
    { file: 'rotor',     at: [-.2, .5, 2, 2], gain: 1.05, turn: 'blade', side: true, open: [1500, 9000] },
  ] };

/* ---------------------------------------------------------------- one line for every engine of the game (the names are those of AIRCRAFT_SOUND in engine_audio.js) */
const like = (family, own = {}) => ({ ...family, ...own, layers: (own.layers || family.layers).map(l => ({ ...l })) });
const ENGINE_LAYERS = {
  'a320-cfm56':     like(JET),                                                                   // A320, A321
  'b737-leap1b':    like(JET, { pitch: .93, bright: .85, level: 1.1 }),                          // 737 MAX: a bigger, slower and quieter fan
  'a350-trentxwb':  like(JET, { pitch: .72, bright: .74, level: 1.18, lag: [1.9, 2.4] }),        // A350: the largest fan, deeper still and softer on top
  'a330-trent700':  like(JET, { pitch: .80, bright: .85, level: 1.22, lag: [1.7, 2.2] }),        // A330: deep, takes its time
  'legacy-ae3007':  like(JET, { pitch: 1.20, bright: 1.15, level: 1.0, lag: [.95, 1.3] }),       // Legacy 650: small fans, at the back
  'atr42-pw127':    like(TURBOPROP, { level: .95 }),
  'atr72-pw127':    like(TURBOPROP),
  'dash200-pw123':  like(TURBOPROP, { level: 1.2, bright: 1.15 }),
  'dash300-pw123':  like(TURBOPROP, { level: 1.2, bright: 1.15 }),
  'dashamb-pw123':  like(TURBOPROP, { level: 1.2, bright: 1.15 }),
  'c295-pw127g':    like(TURBOPROP),
  'a400m-tp400':    like(TURBOPROP, { pitch: .92, bright: .9, level: 1.12, lag: [.8, 1.1], engines: 4 }),   // four engines: twice the players, slowly beating
  'an22-nk12':      like(TURBOPROP, { pitch: .8, bright: 1.05, level: 1.18, lag: [1, 1.3], engines: 4 }),   // pairs of propellers turning against each other: deep and loud
  'c130j-ae2100':   like(TURBOPROP, { level: 1.1, engines: 4 }),
  'king350-pt6':    like(PT6, { bright: 1.05, level: .94 }),
  'twinotter-pt6':  like(PT6),                                                                   // the Twin Otter and the floatplane: turbines too, not pistons
  'do228-tpe331':   like(PT6, { bright: 1.25, level: .97, lag: [.28, .4] }),                     // TPE331: turns fast all the time, answers at once
  'tilt-ae1107':    like(TILTROTOR),
  'piston':         like(PISTON),                                                                // no plane of the game has pistons yet: pick it in the settings, or name it in AIRCRAFT_SOUND
};

/* ---------------------------------------------------------------- the player */
class EngineLayers {
  static PAD = .25;              // seconds of itself before and after every loop in the files
  static cache = new Map();      // decoded recordings: only those of the engine that is running are kept
  /** The recordings of one engine, or null if there are none for it. */
  static for(engine) { const set = ENGINE_LAYERS[engine.id]; return set ? new EngineLayers(engine, set) : null; }
  static load(ctx, name, keep = true) {
    if (EngineLayers.cache.has(name)) return EngineLayers.cache.get(name);
    const p = fetch('audio/engines/' + name + '.mp3?v=' + ENGINE_FILES_VERSION).then(r => { if (!r.ok) throw Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(e => { console.warn('Engine recording', e.message || e); EngineLayers.cache.delete(name); return null; });
    if (keep) EngineLayers.cache.set(name, p); return p;
  }
  constructor(engine, set) {
    const c = this.ctx = engine.ctx; this.engine = engine; this.set = set; this.players = []; this.ready = false; this.n = null; this.dn = 0; this.when = 0; this.spool = 1; this.once = null;
    this.mix = c.createGain(); this.mix.gain.value = 0; this.mix.connect(engine.bus);              // the loops go through the same soft mixing desk as the made sound
    const names = set.layers.map(l => l.file), all = new Set(names);
    for (const k of EngineLayers.cache.keys()) if (!all.has(k)) EngineLayers.cache.delete(k);        // the engine before this one: its memory is given back
    this.done = Promise.all(names.map(n => EngineLayers.load(c, n))).then(bufs => {
      if (engine.gone) return false;
      if (!bufs[0] || !bufs[bufs.length - 1]) return false;                                           // the ends of the range are missing: the made sound plays on
      set.layers.forEach((l, i) => { if (bufs[i]) this.addLayer(l, bufs[i]); }); this.ready = true;
      this.mix.gain.setTargetAtTime(1, c.currentTime, .35); this.update(engine.t || 0, engine.spool ?? 1, engine.flight, true); return true;
    });
  }
  addLayer(l, buffer) {
    const c = this.ctx, file = ENGINE_FILES[l.file], count = l.side ? this.set.engines || 2 : 1;
    // a clear note twice as loud as itself comes and goes as the two drift past each other: the first engine leads, the others only colour it. Plain noise shares alike
    const parts = l.turn === 'blade' ? [1, .34, .24, .18].slice(0, count) : Array(count).fill(1), sum = Math.hypot(...parts);
    // each player: recording -> brightness -> loudness -> place. A hair apart in speed and at another spot of the loop, so that they beat like real engines and never fall together
    for (let i = 0; i < count; i++) {
      const s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(); s.buffer = buffer; s.loop = true; s.loopStart = EngineLayers.PAD; s.loopEnd = Math.min(buffer.duration, EngineLayers.PAD + file.loop);
      lp.type = 'lowpass'; lp.Q.value = .5; lp.frequency.value = 2000; g.gain.value = 0; s.connect(lp); lp.connect(g); let last = g;
      if (count > 1 && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = (i % 2 ? 1 : -1) * (i > 1 ? .5 : .3); g.connect(p); last = p; }
      last.connect(this.mix); s.start(0, EngineLayers.PAD + file.loop * ((i * .37 + this.players.length * .11) % 1));
      this.players.push({ l, s, lp, g, file, side: count === 1 ? '' : i % 2 ? 'engineR' : 'engineL', off: 1 + [0, .0024, -.0031, .0047][i], share: parts[i] / sum });
    }
  }
  static fade(at, x) { const [a, b, c, d] = at, k = x <= a || x >= d ? 0 : x < b ? (x - a) / (b - a) : x > c ? (d - x) / (d - c) : 1; return Math.sin(k * Math.PI / 2); }   // equal loudness while one goes over into the next
  /** Every picture. power 0..1 is the lever as the engine feels it, spool 0..1 is off, starting, running. */
  update(power, spool, flight = {}, now = false) {
    const c = this.ctx, T = c.currentTime, set = this.set, dt = Math.min(.25, Math.max(0, T - this.when)); this.when = T;
    if (this.n === null || now || this.fresh) { this.n = power; this.spool = spool; }
    this.fresh = !!now;   // right after it was made it takes over what the lever and the switches say, without a sound
    this.switched(spool);
    const rate = 1 - Math.exp(-dt / set.lag[power > this.n ? 0 : 1]), before = this.n; this.n += (power - this.n) * rate;               // the engine follows the lever
    if (dt > 0) this.dn += ((this.n - before) / dt - this.dn) * Math.min(1, dt * 5);                                                 // how fast it speeds up (+) or slows down (-)
    if (!this.ready) return;
    const n = this.n, surge = Math.max(-1, Math.min(1, this.dn * 1.6)) * set.surge, rev = flight.reverse ? 1 : 0, k = now ? .001 : .09, up = Math.max(.12, Math.pow(spool, .8));
    const bladeHz = this.engine.bladeFrequency || 0, load = .72 + .28 * n;
    // with one engine off the other takes over its place in the blend, or a quiet follower would be left alone
    for (const l of this.set.layers) { let H = 0, S = 0, h = 0, m = 0; for (const p of this.players) if (p.l === l && p.side) { const w = 1 - Math.min(1, Math.max(0, flight.damage?.[p.side] || 0)); H += (p.share * w) ** 2; S += p.share ** 2; h += w; m++; } l.fill = m && H > 1e-4 && h < m ? Math.min(3, Math.sqrt(S / H) * (.7 + .3 * h / m)) : 1; }
    for (const p of this.players) {
      const l = p.l, turn = l.turn === 'blade' ? bladeHz / p.file.note * (1 + surge * .03) : (l.turn[0] + (l.turn[1] - l.turn[0]) * n) * (1 + surge * .10) * up;
      const health = p.side ? 1 - Math.min(1, Math.max(0, flight.damage?.[p.side] || 0)) : 1 - .5 * Math.min(2, (flight.damage?.engineL || 0) + (flight.damage?.engineR || 0));
      p.s.playbackRate.setTargetAtTime(Math.max(.08, Math.min(3, turn * set.pitch * p.off)), T, l.turn === 'blade' ? (now ? .001 : .35) : k);
      p.lp.frequency.setTargetAtTime(Math.max(400, Math.min(16000, (l.open[0] + (l.open[1] - l.open[0]) * n) * set.bright * (1 + surge * .7 + rev * .35) * (.35 + .65 * spool))), T, k);
      p.g.gain.setTargetAtTime(l.gain * p.share * EngineLayers.fade(l.at, Math.min(1, n + rev * .12)) * load * set.level * health * (l.fill || 1) * (1 + Math.max(0, surge) * .22 + rev * .18), T, k);
    }
  }
  /** Notices the moment the engines are switched on or off and plays the recording of it, past the level of the running sound. */
  switched(spool) {
    const was = this.spool; this.spool = spool; if (was === spool) return;
    if (was <= 0 && spool > 0) this.play(this.set.start, .95); else if (spool <= 0 && was > .2) this.play(this.set.stop, .5 + .5 * was);
  }
  play(name, gain) {
    this.hush(.4); if (!name || this.engine.gone) return; const mine = this.once = {}, c = this.ctx;
    EngineLayers.load(c, name, false).then(b => { if (!b || this.once !== mine || this.engine.gone) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = Math.sqrt(this.set.pitch); g.gain.value = gain * (this.set.once ?? .4) * this.set.level; s.connect(g); g.connect(this.engine.out);
      s.onended = () => { s.disconnect(); g.disconnect(); if (this.once === mine) this.once = null; }; mine.s = s; mine.g = g; s.start(); });
  }
  hush(t = .1) { const o = this.once; this.once = null; if (o?.s) { o.g.gain.setTargetAtTime(0, this.ctx.currentTime, t / 3); try { o.s.stop(this.ctx.currentTime + t); } catch {} } }
  stop() { this.hush(.15); for (const p of this.players) try { p.s.stop(); } catch {} this.mix.disconnect(); this.players = []; this.ready = false; }
}
window.ENGINE_LAYERS = ENGINE_LAYERS; window.EngineLayers = EngineLayers;
