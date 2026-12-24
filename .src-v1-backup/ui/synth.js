// All sound effects are synthesised from oscillators and one noise buffer. Works on any BaseAudioContext (tests render offline).
const R = (a, b) => a + Math.random() * (b - a), semi = (n) => 2 ** (n / 12);
export class Synth {
  constructor(ctx) {
    this.ctx = ctx; this.voices = 0; this.last = new Map(); this.live = new Map(); this.dropped = 0;
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.sfx = g(0.7); this.music = g(0.5); this.duck = g(1); this.sum = g(0.8);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
    const clip = ctx.createWaveShaper(), N = 2049, c = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); } clip.curve = c; clip.oversample = 'none';
    this.sfx.connect(this.sum); this.music.connect(this.duck).connect(this.sum); this.sum.connect(comp).connect(clip).connect(ctx.destination);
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
  track(node, end) { if (end > this._end) { this._end = end; this._lastNode = node; } return node; }
  play(name, { vol = 1, pitch = 1, force = false, at = 0 } = {}) {
    const def = SFX[name]; if (!def) return false; const [prio, gap, max, fn] = def, t = this.ctx.currentTime + at, l = this.last.get(name) ?? -9;
    if (!force) { if (t - l < gap || this.voices >= (prio > 1 ? 34 : prio ? 24 : 15) || (this.live.get(name) || 0) >= max) { this.dropped++; return false; } }
    this.last.set(name, t); const g = this.ctx.createGain(); g.gain.value = vol * (TRIM[name] || 1); g.connect(this.sfx); this._end = 0; this._lastNode = null; fn(this, g, t, pitch); this.voices++; this.live.set(name, (this.live.get(name) || 0) + 1);
    const done = () => { this.voices--; this.live.set(name, this.live.get(name) - 1); g.disconnect(); }; if (this._lastNode) this._lastNode.onended = done; else done(); return true;
  }
}
const chord = (s, g, t, p, notes, o) => notes.forEach((n, i) => s.tone(g, t, { ...o, f: 261.6 * semi(n) * p, at: (o.at || 0) + (o.step || 0) * i }));
const TRIM = { levelup: 0.6, banner: 0.7, roar: 0.75, bossdie: 0.75, chestopen: 0.7, swarm: 0.75, reveal4: 0.8, unlock: 0.7, win: 0.8, step: 1.3, hover: 1.4, back: 1.8, click: 1.5, tick: 1.4, enemyshoot: 1.4, toast: 1.4, w_toaster: 1.6, w_sword: 1.4, w_aura: 0.6, crit: 0.8, w_lightning: 0.7, w_bat: 0.8 };
// name: [priority 0-2, min gap s, max simultaneous, build(synth, out, time, pitch)]
export const SFX = {
  hit: [0, 0.045, 4, (s, g, t, p) => { p *= R(0.85, 1.2); s.tone(g, t, { type: 'triangle', f: 330 * p, f2: 110 * p, d: 0.07, v: 0.3 }); s.nz(g, t, { f: 1700 * p, q: 0.8, d: 0.04, v: 0.22 }); }],
  crit: [1, 0.07, 3, (s, g, t, p) => { p *= R(0.92, 1.12); s.tone(g, t, { type: 'square', f: 760 * p, f2: 240 * p, d: 0.1, v: 0.14 }); s.tone(g, t, { type: 'triangle', f: 210 * p, f2: 70, d: 0.13, v: 0.4 }); s.nz(g, t, { ft: 'highpass', f: 3000, d: 0.06, v: 0.16 }); }],
  mega: [2, 0.2, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 190, f2: 36, d: 0.5, v: 0.85 }); s.tone(g, t, { type: 'square', f: 988, f2: 180, d: 0.24, v: 0.2 }); s.nz(g, t, { f: 900, f2: 180, q: 0.6, d: 0.3, v: 0.4 }); chord(s, g, t, 1, [12, 16, 19, 24], { type: 'p25', d: 0.18, v: 0.1, step: 0.045, at: 0.08 }); }],
  kill: [0, 0.05, 4, (s, g, t, p) => { p *= R(0.8, 1.25); s.tone(g, t, { type: 'sine', f: 480 * p, f2: 900 * p, d: 0.06, v: 0.26 }); s.nz(g, t, { f: 700 * p, f2: 250, d: 0.09, v: 0.22 }); }],
  killbig: [1, 0.12, 2, (s, g, t) => { s.tone(g, t, { type: 'triangle', f: 160, f2: 42, d: 0.35, v: 0.6 }); s.nz(g, t, { ft: 'lowpass', f: 1200, f2: 160, d: 0.35, v: 0.4 }); }],
  hurt: [2, 0.16, 2, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 300, f2: 95, d: 0.2, v: 0.3, lp: 1500 }); s.tone(g, t, { type: 'sine', f: 130, f2: 50, d: 0.18, v: 0.5 }); s.nz(g, t, { f: 500, d: 0.08, v: 0.3 }); }],
  shieldhit: [2, 0.12, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 1250, f2: 620, d: 0.22, v: 0.26 }); s.tone(g, t, { type: 'triangle', f: 1880, f2: 900, d: 0.14, v: 0.14 }); }],
  heal: [1, 0.25, 1, (s, g, t) => chord(s, g, t, 1, [12, 16, 19], { type: 'sine', d: 0.22, v: 0.17, step: 0.05 })],
  evade: [1, 0.12, 2, (s, g, t) => { s.nz(g, t, { f: 900, f2: 4200, q: 2, d: 0.16, v: 0.3, a: 0.03 }); s.tone(g, t, { type: 'sine', f: 700, f2: 1300, d: 0.12, v: 0.1 }); }],
  jump: [1, 0.08, 2, (s, g, t, p) => { s.tone(g, t, { type: 'p25', f: 210 * p, f2: 540 * p, d: 0.14, v: 0.15 }); s.nz(g, t, { f: 1400, d: 0.05, v: 0.08 }); }],
  land: [0, 0.1, 2, (s, g, t, p) => { s.tone(g, t, { type: 'sine', f: 125 * p, f2: 48, d: 0.1, v: 0.4 }); s.nz(g, t, { ft: 'lowpass', f: 800, f2: 200, d: 0.09, v: 0.25 }); }],
  slide: [1, 0.2, 1, (s, g, t) => { s.nz(g, t, { f: 2400, f2: 600, q: 0.9, d: 0.42, v: 0.3, a: 0.03 }); s.tone(g, t, { type: 'sine', f: 280, f2: 130, d: 0.25, v: 0.12 }); }],
  step: [0, 0.12, 2, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: R(500, 900), f2: 180, d: 0.05, v: 0.16 }); s.tone(g, t, { type: 'sine', f: R(95, 125), f2: 60, d: 0.05, v: 0.12 }); }],
  xp: [0, 0.035, 4, (s, g, t, p) => { s.tone(g, t, { type: 'triangle', f: 880 * p, d: 0.08, v: 0.15 }); s.tone(g, t, { type: 'sine', f: 1760 * p, d: 0.12, v: 0.09, at: 0.02 }); }],
  coin: [0, 0.05, 3, (s, g, t, p) => { s.tone(g, t, { type: 'p25', f: 988 * p, d: 0.05, v: 0.09 }); s.tone(g, t, { type: 'p25', f: 1319 * p, d: 0.16, v: 0.1, at: 0.05 }); }],
  silver: [1, 0.06, 3, (s, g, t, p) => { s.tone(g, t, { type: 'sine', f: 1568 * p, d: 0.2, v: 0.16 }); s.tone(g, t, { type: 'sine', f: 2349 * p, d: 0.26, v: 0.12, at: 0.05 }); }],
  heart: [1, 0.1, 2, (s, g, t) => chord(s, g, t, 1, [7, 12, 16], { type: 'triangle', d: 0.16, v: 0.2, step: 0.06 })],
  powerup: [2, 0.1, 2, (s, g, t) => { chord(s, g, t, 1, [0, 7, 12, 16, 19, 24], { type: 'p25', d: 0.12, v: 0.11, step: 0.04 }); s.tone(g, t, { type: 'sawtooth', f: 110, f2: 880, d: 0.3, v: 0.12, lp: 2200 }); }],
  magnet: [2, 0.2, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 90, f2: 720, d: 0.5, v: 0.2, lp: 1600, vib: 24, vf: 26 }); s.nz(g, t, { f: 500, f2: 3800, q: 2.5, d: 0.5, v: 0.18, a: 0.2 }); }],
  freezeall: [2, 0.2, 1, (s, g, t) => { chord(s, g, t, 1, [36, 31, 28, 24, 19], { type: 'sine', d: 0.3, v: 0.12, step: 0.05 }); s.nz(g, t, { ft: 'highpass', f: 5000, d: 0.5, v: 0.12 }); }],
  levelup: [2, 0.2, 1, (s, g, t) => { [[0, 0], [4, .08], [7, .16], [12, .24], [16, .36], [19, .36], [24, .36]].forEach(([n, a], i) => s.tone(g, t, { type: i > 3 ? 'triangle' : 'p25', f: 392 * semi(n), d: i > 2 ? 0.5 : 0.12, v: 0.15, at: a })); s.nz(g, t, { ft: 'highpass', f: 6000, d: 0.5, v: 0.1, at: 0.36 }); s.tone(g, t, { type: 'sine', f: 98, f2: 60, d: 0.3, v: 0.35, at: 0.36 }); }],
  card: [1, 0.03, 4, (s, g, t, p) => { s.nz(g, t, { f: 2600 * p, f2: 900, q: 1.2, d: 0.08, v: 0.3 }); s.tone(g, t, { type: 'triangle', f: 220 * p, f2: 140, d: 0.07, v: 0.22 }); }],
  pick: [2, 0.05, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 160, f2: 60, d: 0.14, v: 0.5 }); chord(s, g, t, 1, [12, 19, 24], { type: 'p25', d: 0.14, v: 0.12, step: 0.05 }); }],
  banish: [2, 0.05, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 520, f2: 60, d: 0.35, v: 0.22, lp: 1800 }); s.nz(g, t, { f: 1800, f2: 200, d: 0.3, v: 0.25 }); }],
  refresh: [2, 0.05, 1, (s, g, t) => { for (let i = 0; i < 6; i++) s.nz(g, t, { f: 1800 + i * 260, q: 3, d: 0.045, v: 0.3, at: i * 0.035 }); s.tone(g, t, { type: 'triangle', f: 300, f2: 720, d: 0.24, v: 0.15 }); }],
  tick: [1, 0.02, 3, (s, g, t, p) => { s.tone(g, t, { type: 'square', f: 1150 * p, d: 0.025, v: 0.13 }); s.nz(g, t, { f: 3200, d: 0.02, v: 0.14 }); }],
  chestopen: [2, 0.1, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 85, f2: 170, d: 0.26, v: 0.2, lp: 700, vib: 14, vf: 30 }); s.nz(g, t, { ft: 'lowpass', f: 700, d: 0.12, v: 0.4, at: 0.24 }); s.tone(g, t, { type: 'sine', f: 140, f2: 55, d: 0.18, v: 0.5, at: 0.24 }); }],
  reveal0: [2, 0, 1, (s, g, t) => chord(s, g, t, 1, [7, 12], { type: 'p25', d: 0.2, v: 0.14, step: 0.07 })],
  reveal1: [2, 0, 1, (s, g, t) => chord(s, g, t, 1, [4, 9, 16], { type: 'p25', d: 0.26, v: 0.14, step: 0.07 })],
  reveal2: [2, 0, 1, (s, g, t) => chord(s, g, t, 1, [0, 7, 12, 19], { type: 'p25', d: 0.35, v: 0.14, step: 0.07 })],
  reveal3: [2, 0, 1, (s, g, t) => { chord(s, g, t, 1, [0, 4, 7, 12, 16, 19], { type: 'sawtooth', d: 0.6, v: 0.09, step: 0.06, lp: 3000 }); s.tone(g, t, { type: 'sine', f: 110, f2: 45, d: 0.5, v: 0.5 }); }],
  reveal4: [2, 0, 1, (s, g, t) => { chord(s, g, t, 1, [0, 7, 12, 16, 19, 24, 28, 31], { type: 'sawtooth', d: 1.1, v: 0.09, step: 0.07, lp: 3600 }); chord(s, g, t, 1, [-12, 0, 7], { type: 'triangle', d: 1.4, v: 0.2, at: 0.3 }); s.nz(g, t, { ft: 'highpass', f: 5000, d: 1.2, v: 0.12, at: 0.2 }); s.tone(g, t, { type: 'sine', f: 120, f2: 38, d: 0.8, v: 0.6 }); }],
  click: [2, 0.03, 2, (s, g, t, p) => { s.tone(g, t, { type: 'square', f: 420 * p, f2: 240 * p, d: 0.05, v: 0.13 }); s.nz(g, t, { f: 1500, d: 0.03, v: 0.22 }); }],
  hover: [1, 0.035, 2, (s, g, t, p) => s.tone(g, t, { type: 'triangle', f: 620 * p, d: 0.03, v: 0.1 })],
  back: [2, 0.03, 1, (s, g, t) => s.tone(g, t, { type: 'square', f: 380, f2: 190, d: 0.09, v: 0.12 })],
  error: [2, 0.08, 1, (s, g, t) => { s.tone(g, t, { type: 'square', f: 155, d: 0.09, v: 0.15 }); s.tone(g, t, { type: 'square', f: 116, d: 0.16, v: 0.15, at: 0.1 }); }],
  buy: [2, 0.05, 2, (s, g, t) => { s.nz(g, t, { f: 3000, d: 0.04, v: 0.25 }); s.tone(g, t, { type: 'p25', f: 1047, d: 0.07, v: 0.13, at: 0.04 }); s.tone(g, t, { type: 'p25', f: 1568, d: 0.35, v: 0.13, at: 0.11 }); }],
  unlock: [2, 0.1, 1, (s, g, t) => { s.nz(g, t, { f: 1800, d: 0.05, v: 0.4 }); chord(s, g, t, 1, [0, 5, 9, 12, 17, 21], { type: 'p25', d: 0.3, v: 0.12, step: 0.07, at: 0.1 }); s.tone(g, t, { type: 'sine', f: 130, f2: 50, d: 0.3, v: 0.45, at: 0.1 }); }],
  quest: [2, 0.2, 1, (s, g, t) => chord(s, g, t, 1, [12, 12, 19, 24], { type: 'triangle', d: 0.24, v: 0.2, step: 0.09 })],
  toast: [1, 0.08, 1, (s, g, t) => s.tone(g, t, { type: 'triangle', f: 700, f2: 930, d: 0.08, v: 0.13 })],
  banner: [2, 0.2, 1, (s, g, t) => { s.nz(g, t, { f: 400, f2: 2600, q: 1.4, d: 0.24, v: 0.3, a: 0.15 }); s.tone(g, t, { type: 'sine', f: 150, f2: 42, d: 0.5, v: 0.65, at: 0.22 }); s.nz(g, t, { ft: 'lowpass', f: 900, f2: 120, d: 0.3, v: 0.4, at: 0.22 }); }],
  streak: [2, 0.1, 1, (s, g, t, p) => chord(s, g, t, p, [0, 7, 12], { type: 'p25', d: 0.14, v: 0.14, step: 0.05 })],
  interact: [1, 0.08, 1, (s, g, t) => { s.tone(g, t, { type: 'triangle', f: 440, f2: 660, d: 0.1, v: 0.2 }); s.nz(g, t, { f: 1200, d: 0.05, v: 0.15 }); }],
  pot: [1, 0.05, 3, (s, g, t) => { s.nz(g, t, { ft: 'highpass', f: 2200, d: 0.16, v: 0.36 }); for (let i = 0; i < 4; i++) s.tone(g, t, { type: 'triangle', f: R(900, 2600), d: 0.06, v: 0.13, at: i * 0.025 }); }],
  shrine: [2, 0.2, 1, (s, g, t) => { chord(s, g, t, 1, [0, 4, 7, 11, 14], { type: 'sine', d: 0.9, v: 0.13, step: 0.05 }); s.nz(g, t, { f: 800, f2: 5000, q: 3, d: 0.6, v: 0.12, a: 0.2 }); }],
  charge: [1, 0.2, 1, (s, g, t, p) => s.tone(g, t, { type: 'triangle', f: 220 * p, f2: 330 * p, d: 0.16, v: 0.13 })],
  greed: [2, 0.2, 1, (s, g, t) => { chord(s, g, t, 0.5, [0, 1, 6], { type: 'sawtooth', d: 0.9, v: 0.13, lp: 1300 }); s.tone(g, t, { type: 'sine', f: 90, f2: 40, d: 0.8, v: 0.4 }); }],
  explosion: [1, 0.07, 3, (s, g, t, p) => { p *= R(0.85, 1.15); s.tone(g, t, { type: 'sine', f: 150 * p, f2: 34, d: 0.36, v: 0.62 }); s.nz(g, t, { ft: 'lowpass', f: 2200 * p, f2: 130, d: 0.42, v: 0.46 }); }],
  roar: [2, 0.4, 2, (s, g, t, p) => { s.tone(g, t, { type: 'sawtooth', f: 78 * p, f2: 48 * p, d: 1.2, v: 0.5, a: 0.12, lp: 900, vib: 22, vf: 31, hold: 0.5 }); s.tone(g, t, { type: 'sawtooth', f: 117 * p, f2: 62 * p, d: 1.1, v: 0.3, a: 0.12, lp: 1300, vib: 30, vf: 23, hold: 0.4 }); s.nz(g, t, { f: 420 * p, f2: 170, q: 1.5, d: 1.2, v: 0.42, a: 0.12, am: 27 }); }],
  slam: [2, 0.12, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 115, f2: 28, d: 0.6, v: 0.9 }); s.nz(g, t, { ft: 'lowpass', f: 700, f2: 90, d: 0.45, v: 0.55 }); }],
  windup: [1, 0.2, 1, (s, g, t) => s.tone(g, t, { type: 'sawtooth', f: 70, f2: 260, d: 0.5, v: 0.22, a: 0.3, lp: 900 })],
  sweep: [1, 0.15, 1, (s, g, t) => s.nz(g, t, { f: 260, f2: 1300, q: 1.2, d: 0.42, v: 0.5, a: 0.16 })],
  bossshoot: [1, 0.09, 2, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 620, f2: 140, d: 0.2, v: 0.2, lp: 2000 }); s.tone(g, t, { type: 'sine', f: 240, f2: 80, d: 0.18, v: 0.3 }); }],
  summon: [1, 0.2, 1, (s, g, t) => chord(s, g, t, 0.5, [0, 3, 6, 9, 12], { type: 'sawtooth', d: 0.4, v: 0.12, step: 0.07, lp: 1500 })],
  bossdie: [2, 0.5, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 160, f2: 28, d: 1.6, v: 0.45, lp: 1000, vib: 18, vf: 12 }); for (let i = 0; i < 5; i++) { s.tone(g, t, { type: 'sine', f: 130 - i * 10, f2: 32, d: 0.3, v: 0.5, at: i * 0.2 }); s.nz(g, t, { ft: 'lowpass', f: 1600, f2: 150, d: 0.3, v: 0.32, at: i * 0.2 }); } chord(s, g, t, 1, [0, 4, 7, 12, 16, 19, 24], { type: 'p25', d: 0.6, v: 0.12, step: 0.08, at: 1.1 }); }],
  elite: [2, 0.5, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 233, d: 0.4, v: 0.16, lp: 1400, hold: 0.2 }); s.tone(g, t, { type: 'sawtooth', f: 220, d: 0.55, v: 0.16, lp: 1400, hold: 0.3, at: 0.2 }); }],
  swarm: [2, 1, 1, (s, g, t) => { for (let i = 0; i < 3; i++) s.tone(g, t, { type: 'sawtooth', f: 220, f2: 466, d: 0.5, v: 0.24, at: i * 0.52, lp: 2000, hold: 0.3 }); s.tone(g, t, { type: 'sine', f: 60, f2: 30, d: 1.6, v: 0.6 }); }],
  enemyshoot: [0, 0.09, 2, (s, g, t, p) => s.tone(g, t, { type: 'p25', f: 520 * p, f2: 230 * p, d: 0.1, v: 0.09 })],
  die: [2, 0.5, 1, (s, g, t) => { [12, 11, 10, 9, 4, 0].forEach((n, i) => s.tone(g, t, { type: 'p25', f: 262 * semi(n), d: i > 4 ? 0.6 : 0.16, v: 0.18, at: i * 0.14 })); s.tone(g, t, { type: 'sine', f: 130, f2: 35, d: 0.8, v: 0.5 }); }],
  revive: [2, 0.5, 1, (s, g, t) => { chord(s, g, t, 0.5, [0, 7, 12, 16, 19, 24, 28], { type: 'sawtooth', d: 0.6, v: 0.11, step: 0.06, lp: 3000 }); s.nz(g, t, { ft: 'lowpass', f: 3000, f2: 200, d: 0.8, v: 0.4 }); }],
  win: [2, 0.5, 1, (s, g, t) => [[0, 0], [0, .13], [0, .26], [5, .4], [9, .66], [7, .8], [9, .94], [12, 1.1], [16, 1.1], [21, 1.1]].forEach(([n, a], i) => { s.tone(g, t, { type: 'p25', f: 349 * semi(n), d: i > 6 ? 0.9 : 0.16, v: 0.14, at: a }); s.tone(g, t, { type: 'triangle', f: 174.5 * semi(n), d: i > 6 ? 0.9 : 0.16, v: 0.16, at: a }); })],
  lose: [2, 0.5, 1, (s, g, t) => [[7, 0], [6, .28], [5, .56], [4, .84]].forEach(([n, a], i) => s.tone(g, t, { type: 'sawtooth', f: 196 * semi(n), f2: i === 3 ? 196 * semi(3) : 0, d: i === 3 ? 1 : 0.26, v: 0.2, at: a, lp: 1100, vib: i === 3 ? 9 : 0, vf: 6, hold: 0.12 }))],
  count: [1, 0.03, 2, (s, g, t, p) => s.tone(g, t, { type: 'sine', f: 900 * p, d: 0.04, v: 0.14 })],
  stamp: [2, 0.1, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 170, f2: 50, d: 0.2, v: 0.6 }); s.nz(g, t, { f: 800, d: 0.07, v: 0.4 }); }],
  whoosh: [1, 0.08, 1, (s, g, t) => s.nz(g, t, { f: 500, f2: 2200, q: 1.3, d: 0.2, v: 0.24, a: 0.08 })],
  // --- weapons ---
  w_bat: [0, 0.1, 2, (s, g, t) => { s.nz(g, t, { f: 420, f2: 1500, q: 1.4, d: 0.13, v: 0.34, a: 0.04 }); s.tone(g, t, { type: 'triangle', f: 240, f2: 120, d: 0.08, v: 0.2, at: 0.08 }); }],
  w_sword: [0, 0.1, 2, (s, g, t, p) => { s.nz(g, t, { f: 2200, f2: 5200, q: 2, d: 0.14, v: 0.2, a: 0.02 }); s.tone(g, t, { type: 'triangle', f: 1480 * p, f2: 1240, d: 0.16, v: 0.09 }); }],
  w_toaster: [0, 0.07, 2, (s, g, t) => { s.nz(g, t, { f: 1300, d: 0.03, v: 0.28 }); s.tone(g, t, { type: 'square', f: R(300, 350), f2: 620, d: 0.06, v: 0.08, at: 0.02 }); }],
  w_firestaff: [0, 0.1, 2, (s, g, t) => { s.nz(g, t, { ft: 'lowpass', f: 500, f2: 2200, d: 0.24, v: 0.34, a: 0.05 }); s.tone(g, t, { type: 'sine', f: 180, f2: 90, d: 0.18, v: 0.22 }); }],
  w_bone: [0, 0.09, 2, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 760, f2: 700, d: 0.06, v: 0.24 }); s.tone(g, t, { type: 'sine', f: 1010, f2: 940, d: 0.06, v: 0.17, at: 0.05 }); }],
  w_aura: [0, 0.5, 1, (s, g, t) => s.tone(g, t, { type: 'sine', f: 196, f2: 220, d: 0.4, v: 0.08, a: 0.14 })],
  w_katana: [0, 0.09, 2, (s, g, t) => { s.nz(g, t, { ft: 'highpass', f: 3500, f2: 8000, d: 0.09, v: 0.24 }); s.tone(g, t, { type: 'sine', f: 2600, f2: 2300, d: 0.14, v: 0.07 }); }],
  w_lightning: [0, 0.12, 2, (s, g, t) => { s.nz(g, t, { ft: 'highpass', f: 1800, d: 0.2, v: 0.3, am: 55 }); s.tone(g, t, { type: 'sawtooth', f: 1400, f2: 70, d: 0.18, v: 0.17, lp: 3200 }); }],
  w_frost: [0, 0.15, 1, (s, g, t) => { [0, 5, 10].forEach((n, i) => s.tone(g, t, { type: 'sine', f: 1568 * semi(n), d: 0.22, v: 0.09, at: i * 0.03 })); s.nz(g, t, { ft: 'highpass', f: 4500, d: 0.25, v: 0.12 }); }],
  w_croissant: [0, 0.1, 2, (s, g, t) => s.nz(g, t, { f: 900, f2: 1700, q: 3, d: 0.26, v: 0.32, a: 0.05, am: 22 })],
  w_axe: [0, 0.16, 1, (s, g, t) => s.nz(g, t, { f: 260, f2: 620, q: 2, d: 0.24, v: 0.36, a: 0.1 })],
  w_bees: [0, 0.18, 1, (s, g, t) => s.tone(g, t, { type: 'sawtooth', f: R(205, 240), d: 0.3, v: 0.1, a: 0.05, vib: 26, vf: 42, lp: 1500 })],
  w_mines: [0, 0.12, 2, (s, g, t) => s.tone(g, t, { type: 'sawtooth', f: R(105, 135), f2: 68, d: 0.22, v: 0.18, vib: 30, vf: 34, lp: 850 })],
  w_flamewalk: [0, 0.4, 1, (s, g, t) => s.nz(g, t, { f: 1500, f2: 700, q: 0.7, d: 0.26, v: 0.1, a: 0.08 })],
  w_railgun: [1, 0.15, 1, (s, g, t) => { s.tone(g, t, { type: 'sawtooth', f: 1900, f2: 110, d: 0.32, v: 0.2, lp: 4000 }); s.nz(g, t, { f: 2600, f2: 400, q: 0.8, d: 0.36, v: 0.36 }); s.tone(g, t, { type: 'sine', f: 110, f2: 40, d: 0.25, v: 0.4 }); }],
  w_blackhole: [1, 0.2, 1, (s, g, t) => { s.tone(g, t, { type: 'sine', f: 320, f2: 32, d: 0.7, v: 0.4, vib: 12, vf: 9 }); s.nz(g, t, { f: 1800, f2: 120, q: 3, d: 0.6, v: 0.2, a: 0.1 }); }],
  w_dice: [0, 0.12, 1, (s, g, t) => { for (let i = 0; i < 4; i++) s.nz(g, t, { f: R(1500, 2800), q: 4, d: 0.03, v: 0.5, at: i * 0.045 + R(0, 0.012) }); }],
  w_tornado: [0, 0.2, 1, (s, g, t) => s.nz(g, t, { f: 320, f2: 1000, q: 2.4, d: 0.5, v: 0.34, a: 0.2, am: 11 })],
};
