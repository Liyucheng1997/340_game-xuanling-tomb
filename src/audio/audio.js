// Fully procedural Web Audio: HRTF-positioned effects, a synthetic tomb reverb,
// layered ambience and an adaptive score (guqin plucks, drones, taiko).
const PENTA = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.volume = { master: 0.8, music: 0.6, sfx: 0.9 };
    this.loops = new Set();
    this.musicMode = 'none';
    this.ambProfile = null;
    this.nextAmbient = 0;
    this.listener = { x: 0, y: 0, z: 0 };
  }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.lowpass = ctx.createBiquadFilter(); this.lowpass.type = 'lowpass'; this.lowpass.frequency.value = 20000;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(this.lowpass); this.lowpass.connect(comp); comp.connect(ctx.destination);
    this.sfx = ctx.createGain(); this.music = ctx.createGain(); this.amb = ctx.createGain();
    for (const b of [this.sfx, this.music, this.amb]) b.connect(this.master);
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this.impulse(3.4, 2.1);
    this.reverbOut = ctx.createGain(); this.reverbOut.gain.value = 0.9;
    this.reverb.connect(this.reverbOut); this.reverbOut.connect(this.master);
    this.white = this.noiseBuffer('white'); this.brown = this.noiseBuffer('brown'); this.crackle = this.crackleBuffer();
    this.applyVolume();
    this.schedTimer = setInterval(() => this.schedule(), 60);
  }

  applyVolume() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.volume.master, t, 0.05);
    this.sfx.gain.setTargetAtTime(this.volume.sfx, t, 0.05);
    this.amb.gain.setTargetAtTime(this.volume.sfx * 0.9, t, 0.05);
    this.music.gain.setTargetAtTime(this.volume.music * 0.7, t, 0.05);
  }

  suspend(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }

  impulse(seconds, decay) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * seconds), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate;
        const early = t < 0.09 && Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.8 : 0;
        d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * 0.5 + early) * (t < 0.01 ? t / 0.01 : 1);
      }
    }
    return buf;
  }

  noiseBuffer(kind) {
    const ctx = this.ctx, len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }

  crackleBuffer() {
    const ctx = this.ctx, len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      if (Math.random() < 0.004) { const n = 30 + Math.random() * 120, a = Math.random(); for (let k = 0; k < n && i + k < len; k++) d[i + k] += (Math.random() * 2 - 1) * a * (1 - k / n); }
    }
    return buf;
  }

  setListener(pos, fwd) {
    this.listener = pos;
    if (!this.ctx) return;
    const L = this.ctx.listener, t = this.ctx.currentTime;
    if (L.positionX) {
      L.positionX.setTargetAtTime(pos.x, t, 0.02); L.positionY.setTargetAtTime(pos.y, t, 0.02); L.positionZ.setTargetAtTime(pos.z, t, 0.02);
      L.forwardX.setTargetAtTime(fwd.x, t, 0.02); L.forwardY.setTargetAtTime(fwd.y, t, 0.02); L.forwardZ.setTargetAtTime(fwd.z, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
  }

  // Output chain for one sound: gain -> (panner) -> bus, plus reverb send.
  out(opts = {}, bus = this.sfx) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.value = opts.volume ?? 1;
    let tail = g;
    if (opts.pos) {
      const p = ctx.createPanner();
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = opts.ref ?? 1.6; p.rolloffFactor = opts.rolloff ?? 1.3; p.maxDistance = 60;
      p.positionX.value = opts.pos.x; p.positionY.value = opts.pos.y ?? 1; p.positionZ.value = opts.pos.z;
      g.connect(p); tail = p; g.panner = p;
    }
    tail.connect(bus);
    const send = ctx.createGain(); send.gain.value = opts.reverb ?? 0.35; tail.connect(send); send.connect(this.reverb);
    return g;
  }

  src(buffer, loop = false, rate = 1) {
    const s = this.ctx.createBufferSource();
    s.buffer = buffer; s.loop = loop; s.playbackRate.value = rate;
    if (!loop) s.loopStart = 0;
    return s;
  }

  filter(type, freq, q = 1) { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; }

  env(g, t, a, peak, d, sustain = 0) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
  }

  noiseHit(o, t, { type = 'bandpass', freq = 1000, q = 1, dur = 0.1, vol = 0.5, buf = this.white, attack = 0.003, sweep = 0, rate = 1 }) {
    const s = this.src(buf, false, rate), f = this.filter(type, freq, q), g = this.ctx.createGain();
    s.connect(f); f.connect(g); g.connect(o);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    this.env(g, t, attack, vol, dur);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
  }

  osc(o, t, { type = 'sine', freq = 440, to = 0, dur = 0.3, vol = 0.3, attack = 0.005, detune = 0 }) {
    const s = this.ctx.createOscillator(), g = this.ctx.createGain();
    s.type = type; s.frequency.setValueAtTime(freq, t); s.detune.value = detune;
    if (to) s.frequency.exponentialRampToValueAtTime(to, t + dur);
    s.connect(g); g.connect(o);
    this.env(g, t, attack, vol, dur);
    s.start(t); s.stop(t + attack + dur + 0.05);
  }

  metal(o, t, base, dur, vol) {
    for (const [k, a] of [[1, 1], [2.76, 0.6], [5.4, 0.4], [8.93, 0.25]]) this.osc(o, t, { freq: base * k, dur: dur / Math.sqrt(k), vol: vol * a * 0.4 });
  }

  play(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + (opts.delay || 0), r = Math.random;
    const o = this.out(opts, opts.bus === 'music' ? this.music : this.sfx);
    const v = opts.volume ?? 1;
    o.gain.value = 1;
    const V = (x) => x * v;
    switch (name) {
      case 'step-stone': this.noiseHit(o, t, { freq: 700 + r() * 500, q: 0.8, dur: 0.07, vol: V(0.35) }); this.osc(o, t, { freq: 90, to: 50, dur: 0.06, vol: V(0.25) }); break;
      case 'step-earth': this.noiseHit(o, t, { type: 'lowpass', freq: 420 + r() * 200, dur: 0.12, vol: V(0.6), buf: this.brown }); this.noiseHit(o, t + 0.02, { freq: 2500, dur: 0.05, vol: V(0.05) }); break;
      case 'step-sand': this.noiseHit(o, t, { type: 'highpass', freq: 1800, dur: 0.18, vol: V(0.18), attack: 0.03 }); break;
      case 'land': this.osc(o, t, { freq: 80, to: 40, dur: 0.15, vol: V(0.6) }); this.noiseHit(o, t, { type: 'lowpass', freq: 500, dur: 0.15, vol: V(0.5) }); break;
      case 'pickup': this.noiseHit(o, t, { type: 'highpass', freq: 2500, dur: 0.12, vol: V(0.12), attack: 0.02 }); this.osc(o, t + 0.05, { freq: 880, dur: 0.5, vol: V(0.08) }); break;
      case 'treasure': [0, 2, 4, 7].forEach((k, i) => this.pluck(o, t + i * 0.09, PENTA[k] * 2, 1.6, V(0.18))); break;
      case 'chime': [0, 2, 5].forEach((k, i) => this.pluck(o, t + i * 0.12, PENTA[k] * 2, 2.2, V(0.2))); break;
      case 'note': this.noiseHit(o, t, { type: 'bandpass', freq: 3000, q: 0.6, dur: 0.25, vol: V(0.15), attack: 0.05, sweep: 1500 }); break;
      case 'ui': this.osc(o, t, { freq: 660, dur: 0.06, vol: V(0.05) }); break;
      case 'click': this.noiseHit(o, t, { type: 'highpass', freq: 3000, dur: 0.02, vol: V(0.3) }); break;
      case 'lamp': this.noiseHit(o, t, { type: 'highpass', freq: 2500, dur: 0.02, vol: V(0.25) }); this.osc(o, t, { freq: 1800, dur: 0.02, vol: V(0.05) }); break;
      case 'battery': [0, 0.12].forEach((d) => this.noiseHit(o, t + d, { type: 'highpass', freq: 2000, dur: 0.03, vol: V(0.35) })); break;
      case 'grind': {
        const dur = opts.dur || 2.5, s = this.src(this.brown, true), f = this.filter('lowpass', 260, 2), g = this.ctx.createGain(), lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
        s.connect(f); f.connect(g); g.connect(o); lfo.frequency.value = 7; lg.gain.value = V(0.25); lfo.connect(lg); lg.connect(g.gain);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(V(0.6), t + 0.2); g.gain.linearRampToValueAtTime(V(0.5), t + dur - 0.3); g.gain.linearRampToValueAtTime(0, t + dur);
        s.start(t); s.stop(t + dur + 0.1); lfo.start(t); lfo.stop(t + dur + 0.1);
        this.osc(o, t + dur - 0.1, { freq: 60, to: 35, dur: 0.5, vol: V(0.5) });
        break;
      }
      case 'lever': this.metal(o, t, 220, 0.6, V(0.4)); this.noiseHit(o, t, { freq: 1500, dur: 0.04, vol: V(0.4) }); this.osc(o, t + 0.08, { freq: 70, to: 40, dur: 0.3, vol: V(0.4) }); break;
      case 'rattle': for (let i = 0; i < 6; i++) this.noiseHit(o, t + i * 0.05 + r() * 0.02, { freq: 2200, q: 3, dur: 0.02, vol: V(0.2) }); break;
      case 'spike': this.noiseHit(o, t, { type: 'highpass', freq: 3500, dur: 0.18, vol: V(0.35) }); this.metal(o, t, 520, 0.4, V(0.35)); break;
      case 'whoosh': this.noiseHit(o, t, { freq: 700, q: 1.2, dur: 0.22, vol: V(0.35), attack: 0.06, sweep: 2600 }); break;
      case 'arrow-fire': this.noiseHit(o, t, { type: 'highpass', freq: 1200, dur: 0.04, vol: V(0.3) }); this.osc(o, t, { freq: 180, to: 90, dur: 0.1, vol: V(0.2), type: 'triangle' }); break;
      case 'thunk': this.noiseHit(o, t, { type: 'lowpass', freq: 600, dur: 0.1, vol: V(0.6) }); this.osc(o, t, { freq: 140, to: 80, dur: 0.12, vol: V(0.3) }); break;
      case 'hit-flesh': this.noiseHit(o, t, { type: 'lowpass', freq: 700, dur: 0.12, vol: V(0.7), buf: this.brown }); this.osc(o, t, { freq: 110, to: 55, dur: 0.12, vol: V(0.5) }); break;
      case 'clang': this.metal(o, t, 640 + r() * 100, 0.5, V(0.4)); this.noiseHit(o, t, { type: 'highpass', freq: 3000, dur: 0.05, vol: V(0.4) }); break;
      case 'tap-hollow': this.noiseHit(o, t, { freq: 180, q: 12, dur: 0.5, vol: V(0.9) }); this.osc(o, t, { freq: 150, to: 120, dur: 0.4, vol: V(0.3) }); break;
      case 'tap-solid': this.noiseHit(o, t, { freq: 900, q: 1.5, dur: 0.05, vol: V(0.4) }); this.osc(o, t, { freq: 300, to: 200, dur: 0.04, vol: V(0.1) }); break;
      case 'crack': for (let i = 0; i < 5; i++) this.noiseHit(o, t + i * 0.04 * r(), { freq: 1500 + r() * 2000, q: 2, dur: 0.05, vol: V(0.4) }); this.osc(o, t, { freq: 90, to: 40, dur: 0.4, vol: V(0.4) }); break;
      case 'creak': { const s = this.ctx.createOscillator(), f = this.filter('bandpass', 600, 6), g = this.ctx.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(60, t); for (let i = 0; i < 12; i++) s.frequency.setValueAtTime(55 + r() * 60, t + i * 0.06); s.connect(f); f.connect(g); g.connect(o); this.env(g, t, 0.1, V(0.3), 0.8); s.start(t); s.stop(t + 1); break; }
      case 'swing': this.noiseHit(o, t, { freq: 500, q: 1, dur: 0.18, vol: V(0.3), attack: 0.04, sweep: 1800 }); break;
      case 'beetle': for (let i = 0; i < 8; i++) this.noiseHit(o, t + i * (0.015 + r() * 0.02), { type: 'highpass', freq: 4000 + r() * 2000, dur: 0.008, vol: V(0.25) }); break;
      case 'squish': this.noiseHit(o, t, { type: 'lowpass', freq: 1200, dur: 0.08, vol: V(0.4) }); this.noiseHit(o, t, { type: 'highpass', freq: 4000, dur: 0.03, vol: V(0.3) }); break;
      case 'growl': this.voice(o, t, 62 + r() * 12, 1.4, V(0.5), 0.2); break;
      case 'shriek': this.voice(o, t, 140 + r() * 30, 0.9, V(0.6), 1); break;
      case 'roar': this.voice(o, t, 42, 2.6, V(0.9), 0.6); this.voice(o, t, 63, 2.4, V(0.5), 0.4); this.noiseHit(o, t, { type: 'lowpass', freq: 300, dur: 2.2, vol: V(0.5), buf: this.brown, attack: 0.2 }); break;
      case 'slam': this.osc(o, t, { freq: 55, to: 28, dur: 1.2, vol: V(1) }); this.noiseHit(o, t, { type: 'lowpass', freq: 400, dur: 1.2, vol: V(0.9), buf: this.brown }); for (let i = 0; i < 10; i++) this.noiseHit(o, t + 0.1 + r() * 0.8, { freq: 1200 + r() * 2000, q: 2, dur: 0.04, vol: V(0.2) }); break;
      case 'hurt': this.osc(o, t, { freq: 70, to: 40, dur: 0.25, vol: V(0.8) }); this.noiseHit(o, t + 0.02, { freq: 700, q: 2, dur: 0.25, vol: V(0.35), attack: 0.02, sweep: 400 }); break;
      case 'heartbeat': this.osc(o, t, { freq: 58, to: 40, dur: 0.14, vol: V(0.8) }); this.osc(o, t + 0.22, { freq: 52, to: 36, dur: 0.16, vol: V(0.6) }); break;
      case 'gasp': this.noiseHit(o, t, { freq: 1100, q: 1.5, dur: 0.5, vol: V(0.35), attack: 0.08, sweep: 700 }); break;
      case 'exhale': this.noiseHit(o, t, { freq: 900, q: 1.2, dur: 0.8, vol: V(0.18), attack: 0.1, sweep: 500 }); break;
      case 'cough': for (let i = 0; i < 3; i++) this.noiseHit(o, t + i * 0.28, { freq: 550, q: 2, dur: 0.16, vol: V(0.5), attack: 0.005 }); break;
      case 'ignite': this.noiseHit(o, t, { type: 'highpass', freq: 1500, dur: 0.6, vol: V(0.5), attack: 0.01 }); this.osc(o, t, { freq: 90, to: 60, dur: 0.2, vol: V(0.3) }); break;
      case 'poof': this.noiseHit(o, t, { type: 'lowpass', freq: 600, dur: 0.3, vol: V(0.5), attack: 0.01 }); break;
      case 'whisper': for (let i = 0; i < 4; i++) this.noiseHit(o, t + i * 0.35 + r() * 0.2, { freq: 900 + r() * 900, q: 9, dur: 0.4, vol: V(0.4), attack: 0.12, sweep: 600 + r() * 1400 }); break;
      case 'drip': this.osc(o, t, { freq: 1400 + r() * 900, to: 500, dur: 0.12, vol: V(0.2) }); break;
      case 'pebbles': for (let i = 0; i < 7; i++) this.noiseHit(o, t + i * 0.07 + r() * 0.05, { freq: 2000 + r() * 2000, q: 3, dur: 0.03, vol: V(0.2) }); break;
      case 'eat': this.noiseHit(o, t, { type: 'highpass', freq: 3000, dur: 0.4, vol: V(0.15), attack: 0.1 }); break;
      case 'stone-turn': this.noiseHit(o, t, { type: 'bandpass', freq: 340 + r() * 120, q: 3, dur: 0.55, vol: V(0.8), buf: this.brown, attack: 0.08 }); this.noiseHit(o, t + 0.1, { freq: 1900, q: 5, dur: 0.3, vol: V(0.08), attack: 0.05 }); break;
      case 'knock': this.osc(o, t, { freq: 118, to: 74, dur: 0.16, vol: V(0.9) }); this.noiseHit(o, t, { type: 'lowpass', freq: 900, dur: 0.05, vol: V(0.7) }); break;
      case 'drag': for (let i = 0; i < 3; i++) this.noiseHit(o, t + i * 1.05, { type: 'bandpass', freq: 520 + r() * 160, q: 1.4, dur: 0.75, vol: V(0.55), buf: this.brown, attack: 0.25, sweep: 300 }); break;
      case 'breath-near': for (let i = 0; i < 2; i++) { this.noiseHit(o, t + i * 1.7, { freq: 760, q: 1.6, dur: 0.75, vol: V(0.42), attack: 0.35, sweep: 1300 }); this.noiseHit(o, t + 0.85 + i * 1.7, { freq: 980, q: 1.4, dur: 0.8, vol: V(0.34), attack: 0.1, sweep: 420 }); this.osc(o, t + 0.9 + i * 1.7, { type: 'sawtooth', freq: 46 + r() * 8, dur: 0.6, vol: V(0.05), attack: 0.1 }); } break;
      case 'buzz': for (let i = 0; i < 7; i++) this.osc(o, t + i * 0.07 * (0.6 + r()), { type: 'square', freq: 100, dur: 0.03, vol: V(0.09) }); break;
      case 'dread': for (const f of [55, 58.6, 82.7, 87.2, 392, 415, 440]) this.osc(o, t, { type: f > 300 ? 'sine' : 'sawtooth', freq: f, to: f * (f > 300 ? 1.09 : 0.94), dur: 2.6, vol: V(f > 300 ? 0.035 : 0.06), attack: 0.5 }); this.noiseHit(o, t, { freq: 2200, q: 0.8, dur: 1.8, vol: V(0.08), attack: 0.7, sweep: 5200 }); break;
      case 'scream': this.voice(o, t, 210 + r() * 30, 1.3, V(0.95), 1.6); this.voice(o, t + 0.02, 318, 1.1, V(0.5), 2); this.noiseHit(o, t, { freq: 2600, q: 0.9, dur: 1.1, vol: V(0.5), attack: 0.01, sweep: 900 }); this.osc(o, t, { freq: 48, to: 26, dur: 1, vol: V(1) }); break;
      case 'bell': this.metal(o, t, 520 + r() * 160, 2.6, V(0.3)); break;
      case 'stinger': this.stinger(o, t, V(1)); break;
      case 'taiko': this.taiko(o, t, V(1)); break;
      case 'gong': this.metal(o, t, 110, 5, V(0.6)); this.osc(o, t, { freq: 55, dur: 4, vol: V(0.3) }); break;
      case 'rumble': this.noiseHit(o, t, { type: 'lowpass', freq: 160, dur: opts.dur || 2, vol: V(0.9), buf: this.brown, attack: 0.3 }); break;
      default: break;
    }
  }

  // Throaty undead voice: detuned saws through a moving formant + breath noise.
  voice(o, t, f0, dur, vol, rasp) {
    const ctx = this.ctx, g = ctx.createGain(), f = this.filter('bandpass', 420, 2.5), shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 3); } shaper.curve = curve;
    shaper.connect(f); f.connect(g); g.connect(o);
    f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(700 + rasp * 400, t + dur * 0.3); f.frequency.linearRampToValueAtTime(260, t + dur);
    for (const k of [1, 1.01, 1.5]) {
      const s = ctx.createOscillator(); s.type = 'sawtooth';
      s.frequency.setValueAtTime(f0 * k, t); s.frequency.linearRampToValueAtTime(f0 * k * 1.15, t + dur * 0.3); s.frequency.linearRampToValueAtTime(f0 * k * 0.8, t + dur);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 9 + Math.random() * 6; lg.gain.value = f0 * 0.08; lfo.connect(lg); lg.connect(s.frequency);
      s.connect(shaper); s.start(t); s.stop(t + dur + 0.1); lfo.start(t); lfo.stop(t + dur + 0.1);
    }
    this.env(g, t, 0.08, vol * 0.5, dur);
    this.noiseHit(o, t, { freq: 600 + rasp * 800, q: 1.5, dur, vol: vol * 0.25, attack: 0.1 });
  }

  pluck(o, t, f, dur, vol) {
    for (const [k, a] of [[1, 1], [2, 0.45], [3, 0.22], [4.02, 0.12], [5.1, 0.05]]) {
      const s = this.ctx.createOscillator(), g = this.ctx.createGain();
      s.frequency.setValueAtTime(f * k * 1.02, t); s.frequency.exponentialRampToValueAtTime(f * k, t + 0.05);
      s.connect(g); g.connect(o); this.env(g, t, 0.004, vol * a, dur / Math.sqrt(k));
      s.start(t); s.stop(t + dur + 0.1);
    }
    this.noiseHit(o, t, { freq: f * 4, q: 2, dur: 0.02, vol: vol * 0.3 });
  }

  taiko(o, t, vol) {
    this.osc(o, t, { freq: 75, to: 42, dur: 0.45, vol: vol * 0.9 });
    this.noiseHit(o, t, { type: 'lowpass', freq: 260, dur: 0.18, vol: vol * 0.6, buf: this.brown });
  }

  stinger(o, t, vol) {
    for (const f of [98, 103.8, 146.8, 207.6, 311]) this.osc(o, t, { type: 'sawtooth', freq: f, dur: 3, vol: vol * 0.05, attack: 0.02 });
    this.taiko(o, t, vol);
    this.noiseHit(o, t, { freq: 3000, q: 0.7, dur: 1.2, vol: vol * 0.12, attack: 0.01, sweep: 800 });
  }

  // Continuous positional loop; returns a handle to move/fade/stop it.
  loop(name, opts = {}) {
    if (!this.ctx) return { setPos() {}, setVolume() {}, stop() {} };
    const ctx = this.ctx, t = ctx.currentTime, o = this.out(opts, opts.bus === 'amb' ? this.amb : this.sfx), g = ctx.createGain();
    g.connect(o); g.gain.value = 0;
    const nodes = [];
    const noise = (buf, type, freq, q = 1, gain = 1, rate = 1) => { const s = this.src(buf, true, rate), f = this.filter(type, freq, q), gg = ctx.createGain(); gg.gain.value = gain; s.connect(f); f.connect(gg); gg.connect(g); s.start(t, Math.random() * 2); nodes.push(s); return { s, f, gg }; };
    const lfoTo = (param, freq, depth) => { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = freq; lg.gain.value = depth; l.connect(lg); lg.connect(param); l.start(t); nodes.push(l); };
    switch (name) {
      case 'hiss': noise(this.white, 'bandpass', 2600, 0.8, 0.4); break;
      case 'fire': noise(this.crackle, 'highpass', 800, 0.7, 0.8); noise(this.brown, 'lowpass', 300, 1, 0.5); break;
      case 'gas': { const n = noise(this.white, 'lowpass', 900, 1, 0.25); lfoTo(n.f.frequency, 0.2, 300); break; }
      case 'sand': { const n = noise(this.white, 'bandpass', 1600, 0.6, 0.5); lfoTo(n.gg.gain, 3, 0.15); noise(this.brown, 'lowpass', 120, 1, 0.8); break; }
      case 'rumble': noise(this.brown, 'lowpass', 140, 1, 1.4); noise(this.crackle, 'bandpass', 900, 1, 0.6, 0.5); break;
      case 'swarm': noise(this.crackle, 'highpass', 3000, 0.7, 1.2, 1.6); break;
      case 'wind': { const n = noise(this.white, 'bandpass', 420, 2, 0.35); lfoTo(n.f.frequency, 0.07, 180); lfoTo(n.gg.gain, 0.11, 0.15); break; }
      case 'drone': {
        for (const [f, a] of [[43.65, 0.22], [44.1, 0.22], [65.4, 0.1], [87.3, 0.05]]) { const s = ctx.createOscillator(); s.frequency.value = f; const gg = ctx.createGain(); gg.gain.value = a; s.connect(gg); gg.connect(g); s.start(t); nodes.push(s); }
        noise(this.brown, 'lowpass', 180, 1, 0.3);
        break;
      }
      case 'breath-zombie': { const n = noise(this.white, 'bandpass', 500, 3, 0.4); lfoTo(n.gg.gain, 0.4, 0.35); break; }
      case 'hum': { const s = ctx.createOscillator(); s.type = 'triangle'; s.frequency.value = 55; s.connect(g); s.start(t); nodes.push(s); const n = noise(this.white, 'bandpass', 1800, 6, 0.15); lfoTo(n.gg.gain, 0.3, 0.1); break; }
      default: break;
    }
    const target = opts.volume ?? 1;
    g.gain.setTargetAtTime(target, t, opts.fadeIn ?? 0.3);
    const handle = {
      setPos: (p) => { if (o.panner) { const tt = ctx.currentTime; o.panner.positionX.setTargetAtTime(p.x, tt, 0.05); o.panner.positionY.setTargetAtTime(p.y ?? 1, tt, 0.05); o.panner.positionZ.setTargetAtTime(p.z, tt, 0.05); } },
      setVolume: (v, tc = 0.2) => g.gain.setTargetAtTime(v, ctx.currentTime, tc),
      stop: (fade = 0.4) => {
        if (handle.stopped) return; handle.stopped = true;
        const tt = ctx.currentTime; g.gain.setTargetAtTime(0, tt, fade / 3);
        for (const n of nodes) try { n.stop(tt + fade + 0.2); } catch { /* already stopped */ }
        this.loops.delete(handle);
      },
    };
    this.loops.add(handle);
    return handle;
  }

  stopAll() { for (const l of [...this.loops]) l.stop(0.2); this.ambHandles = null; }

  ambience(profile) {
    if (!this.ctx || this.ambProfile === profile) return;
    this.ambProfile = profile;
    for (const h of this.ambHandles || []) h.stop(1.5);
    this.ambHandles = [];
    if (!profile) return;
    this.ambHandles.push(this.loop('drone', { bus: 'amb', volume: profile === 'hall' ? 0.5 : 0.35, fadeIn: 1.5, reverb: 0.2 }));
    if (profile === 'tunnel') this.ambHandles.push(this.loop('wind', { bus: 'amb', volume: 0.5, fadeIn: 2 }));
  }

  music_(mode) { this.musicMode = mode; this.beat = 0; this.nextBeat = this.ctx ? this.ctx.currentTime + 0.1 : 0; }
  setMusic(mode) {
    if (this.musicMode === mode) return;
    this.music_(mode);
    for (const h of this.musicHandles || []) h.stop(2);
    this.musicHandles = [];
    if (!this.ctx) return;
    if (mode === 'tension' || mode === 'chase' || mode === 'boss') {
      this.musicHandles.push(this.pad(mode === 'tension' ? [73.4, 77.8, 110] : [55, 58.3, 82.4, 116.5], mode === 'tension' ? 0.05 : 0.07));
    }
  }

  pad(freqs, vol) {
    const ctx = this.ctx, t = ctx.currentTime, g = ctx.createGain(), f = this.filter('lowpass', 700, 1);
    g.connect(this.music); f.connect(g);
    const send = ctx.createGain(); send.gain.value = 0.5; g.connect(send); send.connect(this.reverb);
    const nodes = freqs.flatMap((fr) => [0, 7].map((d) => { const s = ctx.createOscillator(); s.type = 'sawtooth'; s.frequency.value = fr; s.detune.value = d; s.connect(f); s.start(t); return s; }));
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.15; lg.gain.value = 300; lfo.connect(lg); lg.connect(f.frequency); lfo.start(t); nodes.push(lfo);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 3);
    return { stop: (fade = 2) => { const tt = ctx.currentTime; g.gain.setTargetAtTime(0, tt, fade / 3); nodes.forEach((n) => n.stop(tt + fade + 0.5)); } };
  }

  // Look-ahead scheduler for music and random ambient one-shots.
  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime, r = Math.random;
    if (this.ambProfile && now > this.nextAmbient) {
      this.nextAmbient = now + 3 + r() * 8;
      const a = r() * Math.PI * 2, d = 5 + r() * 14, pos = { x: this.listener.x + Math.cos(a) * d, y: 1 + r() * 3, z: this.listener.z + Math.sin(a) * d };
      const pick = r();
      if (this.ambProfile === 'tunnel') this.play(pick < 0.6 ? 'pebbles' : 'drip', { pos, volume: 0.5 });
      else this.play(pick < 0.55 ? 'drip' : pick < 0.8 ? 'creak' : pick < 0.93 ? 'pebbles' : 'whisper', { pos, volume: pick < 0.93 ? 0.6 : 0.25, reverb: 0.7 });
    }
    const mode = this.musicMode;
    if (mode === 'none') return;
    const bpm = { menu: 40, explore: 30, tension: 64, chase: 132, boss: 120, ending: 44 }[mode] || 60;
    const spb = 60 / bpm;
    while (this.nextBeat < now + 0.25) {
      const t = this.nextBeat, b = this.beat++, o = this.music;
      if (mode === 'menu' || mode === 'ending' || mode === 'explore') {
        const chance = mode === 'explore' ? 0.18 : 0.7;
        if (r() < chance) {
          const out = this.out({ reverb: 0.8, volume: 1 }, this.music);
          const note = PENTA[Math.floor(r() * (mode === 'explore' ? 5 : PENTA.length))];
          this.pluck(out, t + r() * 0.1, note * (r() < 0.2 ? 0.5 : 1), 3.5, mode === 'explore' ? 0.07 : 0.14);
          if (r() < 0.3) this.pluck(out, t + spb * 0.5, note * 1.5, 2.5, 0.06);
        }
      } else if (mode === 'tension') {
        if (b % 4 === 0 || b % 4 === 1) this.play('heartbeat', { bus: 'music', volume: 0.5, reverb: 0.2 });
      } else {
        const out = this.out({ reverb: 0.3 }, this.music);
        const pattern = mode === 'boss' ? [1, 0, 0.5, 0, 1, 0.5, 0, 0.7] : [1, 0, 0.6, 0, 0.8, 0, 0.6, 0.4];
        const a = pattern[b % pattern.length];
        if (a) this.taiko(out, t, a * 0.5);
        if (b % 8 === 0) this.osc(out, t, { type: 'sawtooth', freq: mode === 'boss' ? 55 : 73.4, dur: spb * 7, vol: 0.05, attack: 0.3 });
      }
      this.nextBeat += spb;
    }
  }

  setMuffle(amount) {
    if (!this.ctx) return;
    this.lowpass.frequency.setTargetAtTime(20000 - amount * 18500, this.ctx.currentTime, 0.2);
  }
}

export const audio = new AudioEngine();
