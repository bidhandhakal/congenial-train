// All sound effects are synthesised: skins, bowed and struck metal, grit, one dark hall. Two noise-fed voices and oscillators, no samples. Works on any BaseAudioContext (tests render offline).
const R = (a, b) => a + Math.random() * (b - a), semi = (n) => 2 ** (n / 12);
export class Synth {
  constructor(ctx) {
    this.ctx = ctx; this.voices = 0; this.last = new Map(); this.live = new Map(); this.dropped = 0;
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.sfx = g(0.7); this.music = g(0.5); this.duck = g(1); this.sum = g(0.8);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
    const clip = ctx.createWaveShaper(), N = 2049, c = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); } clip.curve = c; clip.oversample = 'none';
    this.sfx.connect(this.sum); this.music.connect(this.duck).connect(this.sum); this.sum.connect(comp).connect(clip).connect(ctx.destination);
    // the hall: 2.4 s of filtered noise decaying unevenly, everything sends a little into it
    const L = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(1, L, ctx.sampleRate), q = ir.getChannelData(0); let lp = 0, sd = 7; for (let i = 0; i < L; i++) { sd = (sd * 16807) % 2147483647; const k = i / L, w = sd / 1073741823.5 - 1; lp += (w - lp) * (0.42 - 0.34 * k); q[i] = lp * (1 - k) ** 3.2 * (i < ctx.sampleRate * 0.012 ? 0.2 : 1); }
    this.hall = ctx.createConvolver(); this.hall.buffer = ir; const sSend = g(0.16), mSend = g(0.34), wet = g(0.9); this.sfx.connect(sSend).connect(this.hall); this.duck.connect(mSend).connect(this.hall); this.hall.connect(wet).connect(this.sum);
    const len = ctx.sampleRate * 2, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); let s = 1; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; } this.noise = b;
    const pulse = (duty) => { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) re[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * duty); return ctx.createPeriodicWave(re, im); }; this.waves = { p25: pulse(0.25), p12: pulse(0.125) };
  }
  osc(type, f, t) { const o = this.ctx.createOscillator(); if (this.waves[type]) o.setPeriodicWave(this.waves[type]); else o.type = type; o.frequency.setValueAtTime(Math.max(10, f), t); return o; }
  // percussive tone with pitch slide
  tone(out, t, { type = 'square', f = 440, f2 = 0, d = 0.12, v = 0.3, a = 0.003, at = 0, lp = 0, vib = 0, vf = 18, hold = 0 }) {
    const c = this.ctx; t += at; const o = this.osc(type, f, t), g = c.createGain(); if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(10, f2), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); if (hold) g.gain.setValueAtTime(v, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(d, a + hold + 0.01));
    if (vib) { const l = this.osc('sine', vf, t), lg = c.createGain(); lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d + 0.02); }
    let n = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; n.connect(q); n = q; } n.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02); return this.track(o, t + d);
  }
  nz(out, t, { ft = 'bandpass', f = 1000, f2 = 0, q = 1, d = 0.1, v = 0.3, a = 0.002, at = 0, am = 0 }) {
    const c = this.ctx; t += at; const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; b.type = ft; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(d, a + 0.01));
    if (am) { const l = this.osc('square', am, t), lg = c.createGain(); lg.gain.value = v * 0.5; l.connect(lg).connect(g.gain); l.start(t); l.stop(t + d); }
    s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + d + 0.02); return this.track(s, t + d);
  }
  // skin drum: pitch drop, body and stick
  drum(out, t, { f = 70, d = 0.5, v = 0.7, at = 0, stick = 0.3, snap = 1200 }) { this.tone(out, t, { type: 'sine', f: f * 2.6, f2: f, d: 0.07, v: v * 0.6, at }); this.tone(out, t, { type: 'sine', f: f * 1.15, f2: f * 0.8, d, v, at, a: 0.004 }); this.nz(out, t, { ft: 'lowpass', f: snap, f2: 180, q: 0.5, d: 0.09, v: v * stick * 1.6, at }); }
  // struck bell or plate, partials picked to sour
  bell(out, t, { f = 440, d = 1.4, v = 0.25, at = 0, sour = 1 }) { [[0.5, 0.5, 1], [1, 1, 0.8], [1.19, 0.5 * sour, 0.62], [1.51, 0.35, 0.5], [2.02, 0.4, 0.42], [2.74, 0.22 * sour, 0.26], [4.1, 0.12, 0.14]].forEach(([r, a, k]) => this.tone(out, t, { type: 'sine', f: f * r, d: Math.max(0.05, d * k), v: v * a, at, a: 0.002 })); }
  // bow dragged over a cymbal edge
  bow(out, t, { f = 300, f2 = 0, d = 1, v = 0.2, at = 0, a = 0.3 }) { for (const r of [1, 1.012, 1.504, 2.37]) this.tone(out, t, { type: 'sawtooth', f: f * r, f2: f2 ? f2 * r : 0, d, v: v * (r > 1.1 ? 0.3 : 0.5), at, a, lp: 1500, vib: f * 0.012, vf: 5.3 }); this.nz(out, t, { f: f * 5, q: 9, d, v: v * 0.8, a, at }); }
  track(node, end) { if (end > this._end) { this._end = end; this._lastNode = node; } return node; }
  play(name, { vol = 1, pitch = 1, force = false, at = 0 } = {}) {
    const def = SFX[name]; if (!def) return false; const [prio, gap, max, fn] = def, t = this.ctx.currentTime + at, l = this.last.get(name) ?? -9;
    if (!force) { if (t - l < gap || this.voices >= (prio > 1 ? 34 : prio ? 24 : 15) || (this.live.get(name) || 0) >= max) { this.dropped++; return false; } }
    this.last.set(name, t); const g = this.ctx.createGain(); g.gain.value = vol * (TRIM[name] || 1); g.connect(this.sfx); this._end = 0; this._lastNode = null; fn(this, g, t, pitch); this.voices++; this.live.set(name, (this.live.get(name) || 0) + 1);
    const done = () => { this.voices--; this.live.set(name, this.live.get(name) - 1); g.disconnect(); }; if (this._lastNode) this._lastNode.onended = done; else done(); return true;
  }
}
const TRIM = { step: 1.2, hover: 1.5, click: 1.3, back: 1.4, tick: 1.4, toast: 1.3, count: 1.4, enemyshoot: 1.3, roar: 0.8, bossdie: 0.75, form2: 0.75, swarm: 0.8, win: 0.8, perfect: 0.9, w_sword: 1.3, w_katana: 1.3, w_bees: 1.2 };
const bells = (s, g, t, base, notes, step, d, v) => notes.forEach((n, i) => s.bell(g, t, { f: base * semi(n), d, v, at: i * step, sour: 0.5 }));
// name: [priority 0-2, min gap s, max simultaneous, build(synth, out, time, pitch)]
export const SFX = {
  hit: [0, 0.045, 4, (s, g, t, p) => { p *= R(0.82, 1.18); s.tone(g, t, { type: 'sine', f: 210 * p, f2: 78 * p, d: 0.08, v: 0.42 }); s.nz(g, t, { ft: 'lowpass', f: 2200 * p, f2: 500, q: 0.6, d: 0.05, v: 0.34 }); }],
  crit: [1, 0.07, 3, (s, g, t, p) => { p *= R(0.92, 1.1); s.tone(g, t, { type: 'sine', f: 260 * p, f2: 52, d: 0.16, v: 0.6 }); s.nz(g, t, { f: 2600 * p, f2: 900, q: 0.8, d: 0.07, v: 0.4 }); s.tone(g, t, { type: 'triangle', f: 1240 * p, f2: 1190 * p, d: 0.14, v: 0.09 }); }],
  mega: [2, 0.2, 2, (s, g, t) => { s.drum(g, t, { f: 38, d: 0.7, v: 0.85, stick: 0.5 }); s.nz(g, t, { f: 1400, f2: 160, q: 0.5, d: 0.35, v: 0.45 }); s.bell(g, t, { f: 311, d: 0.9, v: 0.2 }); }],
  kill: [0, 0.05, 4, (s, g, t, p) => { p *= R(0.8, 1.25); s.nz(g, t, { ft: 'lowpass', f: 1500 * p, f2: 200, q: 2, d: 0.11, v: 0.4 }); s.tone(g, t, { type: 'triangle', f: 150 * p, f2: 60 * p, d: 0.1, v: 0.3 }); s.nz(g, t, { f: 3400 * p, q: 5, d: 0.02, v: 0.3, at: 0.02 }); }],
  killbig: [1, 0.12, 2, (s, g, t) => { s.drum(g, t, { f: 44, d: 0.45, v: 0.7, stick: 0.5 }); s.nz(g, t, { ft: 'lowpass', f: 1100, f2: 110, d: 0.45, v: 0.45 }); }],
  hurt: [2, 0.16, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 120, f2: 40, d: 0.24, v: 0.75 }); s.nz(g, t, { f: 900, f2: 260, q: 0.7, d: 0.14, v: 0.5 }); s.tone(g, t, { type: 'sawtooth', f: 233, f2: 139, d: 0.22, v: 0.16, lp: 900 }); s.tone(g, t, { type: 'sawtooth', f: 247, f2: 148, d: 0.22, v: 0.16, lp: 900 }); }],
  shieldhit: [2, 0.12, 2, (s, g, t) => { s.bell(g, t, { f: 520, d: 0.4, v: 0.3 }); s.nz(g, t, { f: 1800, d: 0.05, v: 0.3 }); }],
  heal: [1, 0.25, 1, (s, g, t) => bells(s, g, t, 440, [0, 7], 0.07, 0.6, 0.13)],
  evade: [1, 0.12, 2, (s, g, t) => { s.nz(g, t, { f: 600, f2: 2400, q: 1.6, d: 0.18, v: 0.4, a: 0.05 }); }],
  // the reward: air sucked in, sub drop, one clean bell
  perfect: [2, 0.12, 2, (s, g, t) => { s.nz(g, t, { f: 5200, f2: 700, q: 1.2, d: 0.16, v: 0.34, a: 0.01 }); s.tone(g, t, { type: 'sine', f: 118, f2: 27, d: 0.75, v: 0.85, at: 0.03 }); s.bell(g, t, { f: 932, d: 1.6, v: 0.3, sour: 0.4, at: 0.03 }); s.bell(g, t, { f: 1397, d: 1.1, v: 0.11, sour: 0, at: 0.06 }); }],
  clean: [1, 0.2, 1, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 90, f2: 190, d: 0.16, v: 0.3 }); s.nz(g, t, { f: 1500, f2: 3800, q: 1.4, d: 0.2, v: 0.28, a: 0.05 }); }],
  kick: [1, 0.06, 3, (s, g, t, p) => { p *= R(0.9, 1.1); s.tone(g, t, { type: 'sine', f: 170 * p, f2: 48, d: 0.16, v: 0.75 }); s.nz(g, t, { ft: 'lowpass', f: 1900, f2: 300, d: 0.08, v: 0.5 }); s.nz(g, t, { f: 2900, q: 4, d: 0.025, v: 0.4, at: 0.012 }); }],
  jump: [1, 0.08, 2, (s, g, t, p) => { s.nz(g, t, { f: 420 * p, f2: 1200 * p, q: 1, d: 0.13, v: 0.26, a: 0.02 }); s.tone(g, t, { type: 'sine', f: 95 * p, f2: 150, d: 0.09, v: 0.22 }); }],
  // wood giving up, then arriving
  creak: [1, 0.09, 3, (s, g, t, p) => { for (let i = 0; i < 7; i++) s.nz(g, t, { f: (620 + i * 90) * p, f2: 340 * p, q: 9, d: 0.05 + i * 0.012, v: 0.34, at: i * i * 0.013 }); s.tone(g, t, { type: 'sawtooth', f: 92 * p, f2: 61 * p, d: 0.55, v: 0.12, lp: 700, vib: 9, vf: 23 }); }],
  timber: [1, 0.07, 4, (s, g, t, p) => { s.tone(g, t, { type: 'sine', f: 88 * p, f2: 30, d: 0.5, v: 0.85 }); s.nz(g, t, { ft: 'lowpass', f: 1500 * p, f2: 110, d: 0.6, v: 0.62 }); for (let i = 0; i < 6; i++) s.nz(g, t, { f: 900 + i * 420, q: 4, d: 0.05, v: 0.3, at: 0.02 + i * 0.035 }); }],
  dig: [1, 0.06, 4, (s, g, t, p) => { s.nz(g, t, { ft: 'lowpass', f: 900 * p, f2: 160, d: 0.22, v: 0.6 }); s.nz(g, t, { f: 2100 * p, f2: 700, q: 1.2, d: 0.12, v: 0.22, at: 0.03 }); }],
  drag: [2, 0.2, 1, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: 260, f2: 1100, q: 2, d: 1.1, v: 0.5, a: 0.35, am: 9 }); s.tone(g, t, { type: 'sawtooth', f: 74, f2: 33, d: 1.3, v: 0.3, a: 0.2, lp: 420, vib: 6, vf: 5 }); }],
  tomb: [2, 0.2, 1, (s, g, t) => { s.drum(g, t, { f: 38, d: 0.7, v: 0.95, stick: 0.7, snap: 900 }); s.nz(g, t, { ft: 'lowpass', f: 1300, f2: 120, d: 0.5, v: 0.55 }); s.bell(g, t, { f: 98, d: 2.4, v: 0.34, at: 0.1 }); }],
  land: [0, 0.1, 2, (s, g, t, p) => { s.tone(g, t, { type: 'sine', f: 105 * p, f2: 40, d: 0.13, v: 0.55 }); s.nz(g, t, { ft: 'lowpass', f: 1200, f2: 180, d: 0.13, v: 0.34 }); }],
  slide: [1, 0.12, 2, (s, g, t) => { s.nz(g, t, { f: 480, f2: 2600, q: 0.8, d: 0.16, v: 0.5, a: 0.03 }); s.nz(g, t, { ft: 'lowpass', f: 1700, f2: 420, q: 0.6, d: 0.46, v: 0.3, a: 0.05, am: 43, at: 0.05 }); s.tone(g, t, { type: 'sine', f: 82, f2: 46, d: 0.22, v: 0.4 }); }],
  slideready: [1, 0.1, 1, (s, g, t, p) => { s.nz(g, t, { f: 3200, q: 7, d: 0.025, v: 0.5 }); s.tone(g, t, { type: 'triangle', f: 370 * p, d: 0.09, v: 0.17, at: 0.01 }); }],
  slidedry: [1, 0.15, 1, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: 700, f2: 200, d: 0.16, v: 0.34 }); s.tone(g, t, { type: 'triangle', f: 104, f2: 82, d: 0.1, v: 0.3 }); }],
  warn: [1, 0.09, 2, (s, g, t, p) => { s.tone(g, t, { type: 'sawtooth', f: 311 * p, f2: 294 * p, d: 0.13, v: 0.16, lp: 1700 }); s.tone(g, t, { type: 'sawtooth', f: 330 * p, f2: 311 * p, d: 0.13, v: 0.16, lp: 1700 }); }],
  step: [0, 0.12, 2, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: R(700, 1300), f2: 220, d: 0.06, v: 0.2 }); s.tone(g, t, { type: 'sine', f: R(75, 95), f2: 48, d: 0.05, v: 0.16 }); }],
  xp: [0, 0.035, 4, (s, g, t, p) => { s.tone(g, t, { type: 'sine', f: 740 * p, d: 0.16, v: 0.17 }); s.tone(g, t, { type: 'sine', f: 740 * 2.76 * p, d: 0.05, v: 0.07 }); }],
  coin: [0, 0.05, 3, (s, g, t, p) => { s.tone(g, t, { type: 'triangle', f: 1310 * p, d: 0.09, v: 0.11 }); s.tone(g, t, { type: 'sine', f: 3550 * p, d: 0.05, v: 0.06, at: 0.015 }); }],
  silver: [1, 0.06, 3, (s, g, t, p) => s.bell(g, t, { f: 1175 * p, d: 0.5, v: 0.2, sour: 0.3 })],
  heart: [1, 0.1, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 66, f2: 48, d: 0.12, v: 0.7 }); s.tone(g, t, { type: 'sine', f: 60, f2: 44, d: 0.16, v: 0.6, at: 0.15 }); s.bell(g, t, { f: 587, d: 0.6, v: 0.13, sour: 0, at: 0.05 }); }],
  powerup: [2, 0.1, 2, (s, g, t) => { s.bow(g, t, { f: 98, f2: 196, d: 0.55, v: 0.26, a: 0.2 }); s.drum(g, t, { f: 52, d: 0.4, v: 0.5, at: 0.42 }); }],
  magnet: [2, 0.2, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 55, f2: 220, d: 0.6, v: 0.24, lp: 1100, vib: 9, vf: 21 }); s.nz(g, t, { f: 300, f2: 2600, q: 2.5, d: 0.6, v: 0.26, a: 0.3 }); }],
  freezeall: [2, 0.2, 1, (s, g, t) => { s.nz(g, t, { ft: 'highpass', f: 4200, f2: 9000, d: 0.6, v: 0.16 }); bells(s, g, t, 1244, [0, -1, -6], 0.09, 0.8, 0.12); s.nz(g, t, { f: 2400, q: 6, d: 0.04, v: 0.6 }); }],
  levelup: [2, 0.2, 1, (s, g, t) => { s.drum(g, t, { f: 48, d: 0.6, v: 0.55 }); for (const n of [0, 7, 12, 15]) for (const w of [1, 1.006]) s.tone(g, t, { type: 'sawtooth', f: 146.8 * semi(n) * w, d: 0.9, v: 0.045, a: 0.05, lp: 1500 }); s.bell(g, t, { f: 587, d: 1.3, v: 0.2, sour: 0.4, at: 0.06 }); }],
  card: [1, 0.02, 4, (s, g, t, p) => { s.nz(g, t, { f: 1700 * p, f2: 3600, q: 0.9, d: 0.06, v: 0.34, a: 0.012 }); s.nz(g, t, { ft: 'lowpass', f: 900, d: 0.035, v: 0.4, at: 0.05 }); }],
  pick: [2, 0.05, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 140, f2: 46, d: 0.22, v: 0.7 }); s.nz(g, t, { f: 1500, d: 0.05, v: 0.5 }); s.bell(g, t, { f: 440, d: 0.7, v: 0.14, sour: 0.3 }); }],
  begin: [2, 0.1, 1, (s, g, t) => { s.drum(g, t, { f: 41, d: 0.9, v: 0.85 }); s.drum(g, t, { f: 41, d: 0.7, v: 0.6, at: 0.16 }); s.bow(g, t, { f: 73, d: 0.9, v: 0.18, a: 0.05 }); }],
  banish: [2, 0.05, 2, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: 700, f2: 5200, d: 0.5, v: 0.36, a: 0.12, am: 31 }); s.nz(g, t, { f: 3800, q: 5, d: 0.03, v: 0.5, at: 0.02 }); }],
  refresh: [1, 0.05, 2, (s, g, t) => { for (let i = 0; i < 5; i++) s.nz(g, t, { f: 1500 + i * 420, f2: 3000 + i * 300, q: 1.2, d: 0.05, v: 0.3, a: 0.01, at: i * 0.036 }); }],
  tick: [1, 0.02, 3, (s, g, t, p) => { s.nz(g, t, { f: 2100 * p, q: 6, d: 0.022, v: 0.6 }); s.tone(g, t, { type: 'triangle', f: 310 * p, d: 0.03, v: 0.16 }); }],
  chestopen: [2, 0.2, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 62, f2: 128, d: 0.5, v: 0.24, lp: 900, vib: 14, vf: 27 }); s.nz(g, t, { f: 700, f2: 1500, q: 7, d: 0.45, v: 0.4, am: 24 }); s.drum(g, t, { f: 56, d: 0.35, v: 0.55, at: 0.46 }); }],
  ...Object.fromEntries([0, 1, 2, 3, 4].map(k => ['reveal' + k, [2, 0.1, 1, (s, g, t) => { s.drum(g, t, { f: 58 - k * 5, d: 0.35 + k * 0.12, v: 0.5 + k * 0.08 }); bells(s, g, t, 392, [[0], [0, 3], [0, 3, 7], [0, 3, 7, 11], [0, 3, 7, 11, 14]][k], 0.075, 0.6 + k * 0.3, 0.16); if (k > 2) for (const w of [1, 1.005, 1.5]) s.tone(g, t, { type: 'sawtooth', f: 98 * w, d: 1.3, v: 0.07, a: 0.1, lp: 1300 }); }]])),
  click: [1, 0.03, 3, (s, g, t) => { s.nz(g, t, { f: 1500, q: 2, d: 0.028, v: 0.5 }); s.tone(g, t, { type: 'sine', f: 190, f2: 110, d: 0.05, v: 0.3 }); }],
  hover: [0, 0.04, 2, (s, g, t) => s.nz(g, t, { f: 3100, f2: 2000, q: 1.4, d: 0.035, v: 0.22, a: 0.006 })],
  page: [1, 0.05, 2, (s, g, t) => { s.nz(g, t, { f: 1100, f2: 4200, q: 0.8, d: 0.2, v: 0.3, a: 0.07 }); s.nz(g, t, { ft: 'lowpass', f: 1000, d: 0.05, v: 0.4, at: 0.17 }); }],
  back: [1, 0.05, 2, (s, g, t) => { s.nz(g, t, { f: 3200, f2: 900, q: 0.8, d: 0.12, v: 0.3, a: 0.02 }); s.tone(g, t, { type: 'sine', f: 120, f2: 80, d: 0.07, v: 0.3 }); }],
  error: [1, 0.12, 1, (s, g, t) => { for (const f of [116, 123]) s.tone(g, t, { type: 'sawtooth', f, d: 0.2, v: 0.22, lp: 700 }); s.nz(g, t, { ft: 'lowpass', f: 600, d: 0.06, v: 0.5 }); }],
  buy: [2, 0.05, 2, (s, g, t) => { for (let i = 0; i < 4; i++) s.tone(g, t, { type: 'triangle', f: R(1500, 2300), d: 0.07, v: 0.16, at: i * 0.04 + R(0, 0.015) }); s.drum(g, t, { f: 80, d: 0.18, v: 0.5, at: 0.15 }); }],
  unlock: [2, 0.2, 1, (s, g, t) => { s.nz(g, t, { f: 2600, q: 5, d: 0.04, v: 0.6 }); s.nz(g, t, { ft: 'lowpass', f: 500, f2: 3400, d: 0.45, v: 0.4, a: 0.2, at: 0.08 }); s.drum(g, t, { f: 46, d: 0.7, v: 0.6, at: 0.1 }); bells(s, g, t, 349, [0, 7, 10], 0.14, 1.2, 0.16); }],
  quest: [2, 0.2, 1, (s, g, t) => { s.bell(g, t, { f: 523, d: 1.2, v: 0.2, sour: 0.4 }); s.bell(g, t, { f: 392, d: 1.4, v: 0.18, sour: 0.4, at: 0.2 }); }],
  toast: [0, 0.1, 1, (s, g, t) => { s.nz(g, t, { f: 1900, f2: 2900, q: 1.2, d: 0.08, v: 0.2, a: 0.03 }); }],
  banner: [2, 0.4, 1, (s, g, t) => { s.drum(g, t, { f: 40, d: 0.9, v: 0.65 }); s.bow(g, t, { f: 110, d: 1.1, v: 0.14 }); }],
  streak: [1, 0.3, 1, (s, g, t) => s.drum(g, t, { f: 90, d: 0.2, v: 0.5 })],
  interact: [1, 0.08, 2, (s, g, t) => { s.nz(g, t, { f: 1100, q: 3, d: 0.05, v: 0.5 }); s.tone(g, t, { type: 'triangle', f: 165, f2: 120, d: 0.1, v: 0.36 }); }],
  pot: [1, 0.06, 2, (s, g, t) => { for (let i = 0; i < 6; i++) s.nz(g, t, { f: R(1800, 5200), q: 7, d: R(0.03, 0.1), v: 0.42, at: i * 0.018 + R(0, 0.02) }); s.nz(g, t, { ft: 'lowpass', f: 1200, d: 0.07, v: 0.4 }); }],
  shrine: [2, 0.3, 1, (s, g, t) => { s.drum(g, t, { f: 36, d: 1, v: 0.6 }); for (const n of [0, 7, 12, 14]) s.tone(g, t, { type: 'triangle', f: 130.8 * semi(n), d: 1.4, v: 0.09, a: 0.12, vib: 1.2, vf: 5 }); }],
  charge: [1, 0.2, 1, (s, g, t, p) => s.tone(g, t, { type: 'triangle', f: 110 * p, d: 0.3, v: 0.22, a: 0.06, vib: 2, vf: 7 })],
  greed: [2, 0.3, 1, (s, g, t) => { s.bow(g, t, { f: 185, f2: 174, d: 1.1, v: 0.24 }); s.bow(g, t, { f: 196, f2: 207, d: 1.1, v: 0.18 }); s.drum(g, t, { f: 38, d: 0.9, v: 0.5 }); }],
  explosion: [1, 0.06, 3, (s, g, t, p) => { s.nz(g, t, { ft: 'lowpass', f: 3000 * p, f2: 90, q: 0.4, d: 0.55, v: 0.7 }); s.tone(g, t, { type: 'sine', f: 105 * p, f2: 27, d: 0.45, v: 0.75 }); s.nz(g, t, { f: 1300, f2: 500, q: 0.6, d: 0.3, v: 0.2, am: 37, at: 0.08 }); }],
  roar: [2, 0.4, 1, (s, g, t, p) => { for (const r of [1, 1.06, 1.49]) s.tone(g, t, { type: 'sawtooth', f: 74 * r * p, f2: 41 * r * p, d: 1.5, v: 0.22, lp: 820, vib: 17, vf: 31, a: 0.12 }); s.nz(g, t, { f: 520 * p, f2: 210, q: 1.1, d: 1.4, v: 0.55, a: 0.12, am: 29 }); s.tone(g, t, { type: 'sine', f: 52, f2: 28, d: 1.2, v: 0.5 }); }],
  slam: [2, 0.12, 2, (s, g, t, p) => { s.drum(g, t, { f: 34 * p, d: 0.8, v: 0.9, stick: 0.6, snap: 1800 }); s.nz(g, t, { ft: 'lowpass', f: 1600, f2: 90, d: 0.6, v: 0.5, am: 19 }); }],
  windup: [2, 0.12, 2, (s, g, t, p) => { s.bow(g, t, { f: 139 * p, f2: 262 * p, d: 0.55, v: 0.3, a: 0.35 }); }],
  sweep: [2, 0.12, 2, (s, g, t) => { s.nz(g, t, { f: 260, f2: 1500, q: 1.1, d: 0.4, v: 0.75, a: 0.18 }); s.tone(g, t, { type: 'sine', f: 70, f2: 44, d: 0.4, v: 0.4, a: 0.1 }); }],
  bossshoot: [1, 0.09, 2, (s, g, t, p) => { s.tone(g, t, { type: 'sawtooth', f: 280 * p, f2: 84, d: 0.2, v: 0.22, lp: 1300 }); s.nz(g, t, { f: 900, f2: 300, d: 0.16, v: 0.4 }); }],
  summon: [2, 0.3, 1, (s, g, t) => { [0, 1, 6, 7].forEach((n, i) => s.tone(g, t, { type: 'triangle', f: 110 * semi(n), d: 1, v: 0.12, a: 0.25, at: i * 0.07, vib: 2.4, vf: 6 })); s.nz(g, t, { ft: 'lowpass', f: 300, f2: 1500, d: 0.9, v: 0.3, a: 0.6 }); }],
  bossdie: [2, 1, 1, (s, g, t) => { for (let i = 0; i < 6; i++) s.drum(g, t, { f: 46 - i * 3, d: 0.5 + i * 0.1, v: 0.45 + i * 0.05, at: [0, 0.16, 0.3, 0.6, 0.95, 1.4][i] }); s.bow(g, t, { f: 147, f2: 49, d: 1.9, v: 0.24, a: 0.1 }); s.bell(g, t, { f: 196, d: 2.4, v: 0.3, at: 1.4 }); }],
  // wood and bone giving way, then the ring of an opening
  stagger: [2, 0.3, 1, (s, g, t) => { s.nz(g, t, { f: 2700, f2: 700, q: 1.2, d: 0.07, v: 0.95 }); for (let i = 0; i < 6; i++) s.nz(g, t, { f: R(900, 3400), q: 5, d: 0.04, v: 0.7, at: 0.03 + i * i * 0.011 }); s.drum(g, t, { f: 36, d: 1, v: 0.8 }); s.bell(g, t, { f: 208, d: 1.8, v: 0.26, at: 0.05 }); }],
  staggerend: [2, 0.3, 1, (s, g, t) => { s.bow(g, t, { f: 82, f2: 165, d: 0.6, v: 0.34, a: 0.4 }); }],
  enrage: [2, 0.5, 1, (s, g, t) => { for (let i = 0; i < 4; i++) s.drum(g, t, { f: 50, d: 0.3, v: 0.5 + i * 0.1, at: i * 0.11 }); s.bow(g, t, { f: 208, f2: 415, d: 1.1, v: 0.3, a: 0.6 }); s.bow(g, t, { f: 220, f2: 440, d: 1.1, v: 0.24, a: 0.6 }); }],
  form2: [2, 1, 1, (s, g, t) => { s.bell(g, t, { f: 98, d: 3, v: 0.55 }); s.bow(g, t, { f: 55, f2: 110, d: 1.9, v: 0.32, a: 1.2 }); s.nz(g, t, { ft: 'lowpass', f: 160, f2: 2600, d: 1.8, v: 0.42, a: 1.4 }); s.drum(g, t, { f: 30, d: 1, v: 0.75, at: 1.75 }); }],
  arena: [2, 0.5, 1, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: 500, f2: 130, d: 1.2, v: 0.6, a: 0.2, am: 17 }); s.drum(g, t, { f: 32, d: 1, v: 0.7, at: 0.4 }); }],
  rise: [1, 0.2, 1, (s, g, t) => s.bow(g, t, { f: 98, f2: 147, d: 0.7, v: 0.18, a: 0.5 })],
  elite: [2, 0.5, 1, (s, g, t) => { s.bow(g, t, { f: 156, f2: 147, d: 0.9, v: 0.28, a: 0.08 }); s.bow(g, t, { f: 220, f2: 208, d: 0.9, v: 0.2, a: 0.12 }); s.drum(g, t, { f: 44, d: 0.5, v: 0.5 }); }],
  swarm: [2, 1, 1, (s, g, t) => { for (let i = 0; i < 3; i++) { s.bell(g, t, { f: 147, d: 1.8, v: 0.42, at: i * 0.6 }); s.drum(g, t, { f: 34, d: 0.7, v: 0.6, at: i * 0.6 }); } s.bow(g, t, { f: 73, f2: 147, d: 1.9, v: 0.2, a: 1.4 }); }],
  enemyshoot: [0, 0.09, 2, (s, g, t, p) => { s.nz(g, t, { f: 1300 * p, f2: 480, q: 1.6, d: 0.12, v: 0.3 }); s.tone(g, t, { type: 'triangle', f: 330 * p, f2: 150, d: 0.09, v: 0.14 }); }],
  die: [2, 0.5, 1, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 92, f2: 24, d: 1.6, v: 0.85 }); s.nz(g, t, { ft: 'lowpass', f: 2200, f2: 90, d: 1.1, v: 0.45 }); s.bow(g, t, { f: 147, f2: 69, d: 1.5, v: 0.22, a: 0.05 }); s.bell(g, t, { f: 131, d: 2.4, v: 0.3, at: 0.35 }); }],
  revive: [2, 0.5, 1, (s, g, t) => { for (let i = 0; i < 3; i++) s.tone(g, t, { type: 'sine', f: 64, f2: 44, d: 0.14, v: 0.7, at: [0, 0.16, 0.5][i] }); s.nz(g, t, { ft: 'lowpass', f: 300, f2: 4200, d: 0.8, v: 0.36, a: 0.6 }); bells(s, g, t, 294, [0, 7, 12], 0.12, 1.3, 0.16); }],
  win: [2, 0.5, 1, (s, g, t) => { [[0, 0], [7, 0.4], [3, 0.8], [12, 1.2]].forEach(([n, a], i) => { s.bell(g, t, { f: 220 * semi(n), d: 1.8, v: 0.24, sour: 0.3, at: a }); s.drum(g, t, { f: 44, d: 0.6, v: 0.4 + i * 0.06, at: a }); }); for (const n of [0, 4, 7, 12]) s.tone(g, t, { type: 'triangle', f: 110 * semi(n), d: 1.6, v: 0.08, a: 0.3, at: 1.2 }); }],
  lose: [2, 0.5, 1, (s, g, t) => { s.bell(g, t, { f: 98, d: 3, v: 0.5 }); for (const f of [73.4, 77.8, 110]) s.tone(g, t, { type: 'sawtooth', f, d: 2, v: 0.09, a: 0.4, lp: 600 }); }],
  count: [1, 0.03, 2, (s, g, t, p) => s.tone(g, t, { type: 'triangle', f: 1050 * p, d: 0.035, v: 0.16 })],
  stamp: [2, 0.1, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 130, f2: 42, d: 0.2, v: 0.7 }); s.nz(g, t, { ft: 'lowpass', f: 1500, d: 0.07, v: 0.6 }); }],
  whoosh: [1, 0.08, 1, (s, g, t) => s.nz(g, t, { f: 400, f2: 1700, q: 1.1, d: 0.22, v: 0.4, a: 0.09 })],
  // --- weapons ---
  w_bat: [0, 0.1, 2, (s, g, t) => { s.nz(g, t, { f: 320, f2: 1200, q: 1.2, d: 0.14, v: 0.44, a: 0.05 }); s.tone(g, t, { type: 'sine', f: 150, f2: 70, d: 0.09, v: 0.3, at: 0.07 }); }],
  w_sword: [0, 0.1, 2, (s, g, t, p) => { s.nz(g, t, { f: 1500, f2: 4200, q: 1.6, d: 0.14, v: 0.28, a: 0.03 }); s.tone(g, t, { type: 'sine', f: 2130 * p, d: 0.2, v: 0.06, at: 0.03 }); }],
  w_toaster: [0, 0.07, 2, (s, g, t) => { s.nz(g, t, { f: 1500, q: 3, d: 0.03, v: 0.6 }); s.tone(g, t, { type: 'triangle', f: R(170, 200), f2: 300, d: 0.05, v: 0.24, at: 0.015 }); }],
  w_firestaff: [0, 0.1, 2, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: 400, f2: 2000, d: 0.28, v: 0.46, a: 0.06, am: 33 }); s.tone(g, t, { type: 'sine', f: 120, f2: 60, d: 0.2, v: 0.32 }); }],
  w_bone: [0, 0.09, 2, (s, g, t) => { for (const [f, a] of [[610, 0], [880, 0.045]]) { s.tone(g, t, { type: 'triangle', f, f2: f * 0.93, d: 0.05, v: 0.28, at: a }); s.nz(g, t, { f: f * 3, q: 6, d: 0.02, v: 0.3, at: a }); } }],
  w_aura: [0, 0.5, 1, (s, g, t) => { s.tone(g, t, { type: 'triangle', f: 98, d: 0.45, v: 0.13, a: 0.16 }); s.tone(g, t, { type: 'triangle', f: 104, d: 0.45, v: 0.1, a: 0.16 }); }],
  w_katana: [0, 0.09, 2, (s, g, t) => { s.nz(g, t, { ft: 'highpass', f: 2600, f2: 7000, d: 0.1, v: 0.28 }); s.tone(g, t, { type: 'sine', f: 1840, f2: 1700, d: 0.18, v: 0.07 }); }],
  w_lightning: [0, 0.12, 2, (s, g, t) => { s.nz(g, t, { ft: 'highpass', f: 1300, d: 0.05, v: 0.6 }); s.nz(g, t, { ft: 'lowpass', f: 1800, f2: 120, d: 0.4, v: 0.42, am: 41, at: 0.02 }); }],
  w_frost: [0, 0.15, 1, (s, g, t) => { s.nz(g, t, { f: 5200, f2: 2600, q: 5, d: 0.2, v: 0.36, am: 61 }); s.bell(g, t, { f: 1480, d: 0.35, v: 0.1 }); }],
  w_croissant: [0, 0.1, 2, (s, g, t) => s.nz(g, t, { f: 620, f2: 1300, q: 2.4, d: 0.28, v: 0.42, a: 0.06, am: 19 })],
  w_axe: [0, 0.16, 1, (s, g, t) => { s.nz(g, t, { f: 210, f2: 560, q: 1.6, d: 0.26, v: 0.55, a: 0.12 }); s.tone(g, t, { type: 'sine', f: 62, d: 0.2, v: 0.24, a: 0.08 }); }],
  w_bees: [0, 0.18, 1, (s, g, t) => { for (const r of [1, 1.07]) s.tone(g, t, { type: 'sawtooth', f: R(150, 175) * r, d: 0.32, v: 0.1, a: 0.06, vib: 21, vf: 39, lp: 1500 }); }],
  w_mines: [0, 0.12, 2, (s, g, t) => { s.nz(g, t, { f: 900, q: 4, d: 0.04, v: 0.5 }); s.tone(g, t, { type: 'sine', f: 110, f2: 60, d: 0.18, v: 0.36 }); }],
  w_flamewalk: [0, 0.4, 1, (s, g, t) => s.nz(g, t, { ft: 'lowpass', f: 1100, f2: 500, q: 0.7, d: 0.3, v: 0.16, a: 0.1, am: 27 })],
  w_railgun: [1, 0.15, 1, (s, g, t) => { s.nz(g, t, { f: 3000, f2: 300, q: 0.6, d: 0.4, v: 0.6 }); s.tone(g, t, { type: 'sine', f: 180, f2: 30, d: 0.4, v: 0.75 }); s.tone(g, t, { type: 'sawtooth', f: 900, f2: 70, d: 0.25, v: 0.16, lp: 2400 }); }],
  w_blackhole: [1, 0.2, 1, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 130, f2: 26, d: 0.9, v: 0.6, vib: 6, vf: 9 }); s.nz(g, t, { f: 1600, f2: 90, q: 2, d: 0.8, v: 0.34, a: 0.2 }); }],
  w_dice: [0, 0.12, 1, (s, g, t) => { for (let i = 0; i < 4; i++) { s.nz(g, t, { f: R(1400, 2600), q: 5, d: 0.028, v: 0.6, at: i * 0.045 + R(0, 0.012) }); } }],
  w_tornado: [0, 0.2, 1, (s, g, t) => s.nz(g, t, { f: 240, f2: 760, q: 2, d: 0.55, v: 0.46, a: 0.25, am: 9 })],
};
