// Generative score, step sequenced. Low skins, cello ostinato, organ, bowed strings, bells. Layers arrive with pressure;
// the boss theme adds a layer per phase and climbs a minor third for the second form.
const SC = { min: [0, 2, 3, 5, 7, 8, 11], phr: [0, 1, 4, 5, 7, 8, 10], dor: [0, 2, 3, 5, 7, 9, 10], aeo: [0, 2, 3, 5, 7, 8, 10] }, F = (n) => 440 * 2 ** ((n - 69) / 12), deg = (c) => c === '.' || c === '-' ? null : parseInt(c, 16) - 1;
// st = steps per bar. taiko: X big, o low, t mid tom, k rim. ost: cello degrees relative to the chord. Lead: hex scale degrees, '-' holds.
export const THEMES = {
  // a lullaby for something that is not asleep
  menu: { bpm: 58, st: 12, root: 50, sc: 'min', lazy: true, chords: [0, 0, 5, 4, 0, 3, 5, 4], taiko: ['X...........', '............', 'o.....t.....', '............'], ost: '............', inst: ['bell', 'violin'],
    lead: ['5-----3-----', '1-----7-----', '6-----5-4---', '5-----------', '8-----7-5---', '6-----4-----', '3-----2-1---', '7-----------'] },
  // a lurching waltz through a wood that leans in
  biome0: { bpm: 126, st: 12, root: 45, sc: 'min', chords: [0, 0, 3, 0, 5, 3, 4, 4], chordsB: [5, 5, 2, 2, 3, 3, 4, 4], taiko: ['X..o..X..t..', 'X..o..t.oX..', 'X..o..X..t..', 'X..o..ttoXoX'], rim: 'k.kk.kk.kk.k', ost: '1.1315.1.315', inst: ['fiddle', 'reed'],
    lead: ['8--7--8--5--', '3-4-5-3-----', '6--5--6--4--', '5-----......', 'A--9--8--7--', '8-7-6-4-----', '5--6--7--9--', '8-----......'], leadB: ['A-----8-----', '6-8-A-9-8---', '7-----5-----', '3-5-7-6-5---', '4--5--6--8--', 'A-----9-8---', '7-----8-----', '9-----7-----'] },
  // heat, distance, frame drums
  biome1: { bpm: 104, st: 16, root: 40, sc: 'phr', chords: [0, 0, 1, 0, 0, 6, 1, 0], chordsB: [3, 3, 1, 1, 6, 6, 0, 0], taiko: ['X..t..X.o.t.....', 'X..t..X.o.t.t.tt', 'X..t..X.o.t.....', 'X..tX.X.t.toX.X.'], rim: 'k.kkk.kkk.kkk.kk', ost: '1..1..2.1..1.7.1', inst: ['reed', 'violin'],
    lead: ['5---6-5-4-3-2---', '3-------........', '5---6-5-8---7-6-', '5-------........', '8---9-8-7-6-5---', '6---5-4-3---....', '4-3-2---3-2-1---', '1-------........'], leadB: ['8-------B---A-9-', '8---............', '9---8-7-6---5---', '6-------........', '7-------9---8-7-', '5---............', '5-4-3-2-3-4-5---', '8-------........'] },
  // the bells play themselves
  biome2: { bpm: 118, st: 16, root: 48, sc: 'min', chords: [0, 5, 3, 4, 0, 5, 1, 4], chordsB: [2, 2, 5, 5, 3, 3, 4, 4], taiko: ['X.......o.....o.', 'X..o....X.....t.', 'X.......o.....o.', 'X..o..X.t.t.tttt'], rim: '....k..k....k...', ost: '1.531.531.531.53', inst: ['bell', 'choir'],
    lead: ['8-----7-8---5---', '6-----5-6---3---', '4---6---8---6---', '5-------7-------', 'A-----9-A---8---', '6---8---A---9-8-', '9---6---4---2---', '7-------........'], leadB: ['7-------9-------', 'A---9---7---5---', '8-------A-------', 'C---A---8---6---', '6-------8-------', 'A-------9---8---', '7-------9-------', 'B-------........'] },
  boss: { bpm: 138, st: 16, root: 38, sc: 'min', boss: true, chords: [0, 0, 5, 4, 0, 0, 1, 4], chordsB: [3, 3, 0, 0, 5, 5, 4, 4], taiko: ['X..X..X.o.X.t.t.', 'X..X..X.o.X.tttt', 'X..X..X.o.X.t.t.', 'X.XX.XX.XtXtXXXX'], rim: 'k..k..k.k..k..kk', ost: '11.11.1311.11.65', inst: ['brass', 'choir'],
    lead: ['8-----------7---', '8-------9-8-7---', '6-----------5---', '7---------------', '8-----------A---', 'C-------B-A-9---', '9-------6-------', '7-----------....'], leadB: ['6---8---B-------', 'A---9-8-6-------', '8---A---C-------', 'B---A-9-8-------', 'A-------C-------', 'D-------C-B-A---', '9-------B-------', 'E-------........'] },
};
export class Music {
  constructor(synth) { this.s = synth; this.ctx = synth.ctx; this.theme = null; this.step = 0; this.next = 0; this.intensity = this.target = 0.3; this.swarm = false; this.phase = 0; this.form = 1; this.hush = false; this.bus = null; this.notes = 0; }
  play(name, { swarm = false } = {}) {
    const key = name + (swarm ? '!' : ''); if (this.key === key) return; this.key = key; const t = this.ctx.currentTime;
    if (this.bus) { const b = this.bus; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + 0.6); this.bus = null; if (!this.ctx.startRendering) setTimeout(() => b.disconnect(), 1500); }
    this.theme = THEMES[name]; this.swarm = swarm; if (!this.theme) return; this.bus = this.ctx.createGain(); this.bus.gain.setValueAtTime(0.0001, t); this.bus.gain.linearRampToValueAtTime(1, t + (name === 'menu' ? 1.6 : 0.2)); this.bus.connect(this.s.music); this.step = 0; this.next = t + 0.12;
  }
  stop() { this.play('none'); }
  // call often; schedules everything up to `ahead` seconds from now
  update(ahead = 0.22) {
    const th = this.theme; if (!th || !this.bus) return; const now = this.ctx.currentTime, bpm = th.bpm * (this.swarm ? 1.16 : th.boss && this.form > 1 ? 1.1 : 1), sp = 60 / bpm / (th.st === 12 && !th.lazy ? 3 : 4); this.intensity += (this.target - this.intensity) * 0.02;
    if (this.next < now - 0.05) { const n = Math.ceil((now - this.next) / sp); this.step += n; this.next += n * sp; } while (this.next < now + ahead) { this.tick(this.step, this.next, sp); this.step++; this.next += sp; }
  }
  tick(step, t, sp) {
    const th = this.theme, S = th.st, s = step % S, bar = Math.floor(step / S), sec = (bar >> 3) % 5, b8 = bar & 7, bt = bar & 3, ph = th.boss ? this.phase + (this.form > 1 ? 1 : 0) : 0, I = this.swarm ? 1 : th.boss ? 0.55 + ph * 0.2 : this.intensity, o = this.bus; // sections A A B A' break
    const B = sec === 2, brk = sec === 4 && !th.lazy && !this.swarm && !th.boss, ch = (B && th.chordsB || th.chords)[b8], root = th.root + (this.swarm ? 1 : th.boss && this.form > 1 ? 3 : 0), sc = SC[th.sc], N = (d, oct = 0) => root + sc[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct), q = this.hush ? 0.35 : 1, vary = 1 - ((step * 7) % 5) * 0.05;
    // skins
    const dr = th.taiko[bt][s], dv = (th.lazy ? 0.5 : 0.52 + 0.3 * I) * vary; if (dr !== '.' && !(brk && b8 < 4 && s)) { if (dr === 'X') this.taiko(o, t, 52, dv); else if (I > 0.18 || th.lazy) this.taiko(o, t, dr === 'o' ? 70 : 104, dv * (dr === 'o' ? 0.6 : 0.42)); }
    if (this.swarm && s % (S / 4) === 0 && dr !== 'X') this.taiko(o, t, 52, 0.55); if (ph > 1 && s % 2 === 0 && dr === '.') this.taiko(o, t, 92, 0.26);
    if (th.rim && I > 0.42 && th.rim[s] === 'k') this.rim(o, t, (0.1 + 0.12 * I) * vary * (s % (S / 4) ? 0.7 : 1)); if (step % (S * 16) === 0 && step) this.scrape(o, t, sp * S);
    // cello ostinato: the engine
    const c = th.ost[s]; if (c !== '.' && !this.hush && (I > 0.08 || s % (S / 4) === 0)) { const d = c === '7' ? ch - 1 : ch + (+c - 1), n = N(d, th.root > 44 ? -1 : 0); this.cello(o, t, F(n), sp * 1.5, (0.2 + 0.1 * I) * (s % (S / 4) ? 0.75 : 1.15), I); }
    if (s === 0) { const len = sp * S; this.pedal(o, t, F(N(ch, th.root > 44 ? -2 : -1)), len, th.lazy ? 0.3 : 0.26); // organ breathes in with pressure
      if (th.lazy || brk || I > 0.3) for (const d of [0, 2, 4]) this.organ(o, t, F(N(ch + d, 1)), len, (th.lazy ? 0.04 : 0.018 + 0.03 * I) * q); }
    if ((I > 0.62 || this.swarm) && !brk && !th.lazy) { const pat = [0, 2, 4, 2, 7, 4, 2, 4]; if (S === 12 ? s % 3 !== 1 : s % 2 === 0 || I > 0.88) this.trem(o, t, F(N(ch + pat[s & 7], 2)), sp * 1.1, 0.026 + 0.026 * I); }
    // melody
    const bars = B && th.leadB || th.lead, bs = bars[b8], m = bs[s], quiet = !th.boss && !this.swarm && !th.lazy && I < 0.16 && sec === 1; if (deg(m) !== null && !brk && !quiet && !(th.boss && ph === 0 && bar < 4)) { let len = 1; while (s + len < S && bs[s + len] === '-') len++; const d = deg(m), n = N(d, th.root < 42 ? 1 : 0) + (th.root > 47 || th.lazy ? 12 : th.root > 44 ? 12 : 0), inst = th.inst[B || (sec === 3 && b8 >= 4) ? 1 : 0]; this.lead(o, t, F(n), len * sp, inst, q); if ((I > 0.8 || ph > 1) && len > 1) this.lead(o, t, F(N(d - 2, th.root < 42 ? 1 : 0) + (th.root > 44 ? 12 : 0)), len * sp, 'choir', 0.6 * q); }
    if (brk && s === 0) this.lead(o, t, F(N(ch + [0, 2, 4, 2][bt], th.root < 42 ? 2 : 1)), sp * S, 'bell', 1); if ((this.form > 1 && th.boss || this.swarm) && bt === 0 && s === 0) this.lead(o, t, F(N(0, th.root > 44 ? 0 : 1)), 2, 'toll', 1); this.notes++;
  }
  env(o, t, v, d, a = 0.004) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0006, t + Math.max(d, a + 0.01)); g.connect(o); return g; }
  swell(o, t, v, d, a, r) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - r)); g.gain.linearRampToValueAtTime(0.0001, t + Math.max(d, a + 0.02)); g.connect(o); return g; }
  os(type, f, t, d, out) { const x = this.s.osc(type, f, t); x.connect(out); x.start(t); x.stop(t + d + 0.03); return x; }
  lp(f, out, f2, t, d, q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.connect(out); return b; }
  n(t, d, type, f, q, out) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = this.s.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(out); s.start(t, (t * 7.3) % 1.5); s.stop(t + d + 0.02); return b; }
  taiko(o, t, f, v) { const d = f < 60 ? 0.42 : f < 80 ? 0.3 : 0.2, x = this.os('sine', f * 2.4, t, d, this.env(o, t, v, d, 0.003)); x.frequency.exponentialRampToValueAtTime(f, t + 0.06); this.n(t, 0.06, 'lowpass', f * 16, 0.5, this.env(o, t, v * 0.55, 0.06, 0.001)); if (f < 60) this.os('triangle', f * 1.58, t, 0.16, this.env(o, t, v * 0.3, 0.16, 0.003)); }
  rim(o, t, v) { this.n(t, 0.03, 'bandpass', 2300, 5, this.env(o, t, v * 2.4, 0.03, 0.001)); this.os('triangle', 420, t, 0.025, this.env(o, t, v * 0.6, 0.025, 0.001)); }
  scrape(o, t, d) { const g = this.swell(o, t, 0.05, d, d * 0.7, d * 0.25); for (const r of [1, 1.503, 2.37]) this.os('sawtooth', 311 * r, t, d, this.lp(1900, g, 0, t, d)); this.n(t, d, 'bandpass', 3400, 8, g); }
  cello(o, t, f, d, v, I) { const g = this.env(o, t, v, d, 0.012), b = this.lp(520 + 1300 * I, g, 240, t, d, 1.6); this.os('sawtooth', f, t, d, b); this.os('sawtooth', f * 1.008, t, d, b); this.n(t, 0.03, 'bandpass', 1500, 1.4, this.env(o, t, v * 0.3, 0.03, 0.002)); }
  pedal(o, t, f, d, v) { while (f < 34) f *= 2; const g = this.swell(o, t, v, d, 0.08, 0.12); this.os('sine', f, t, d, g); this.os('triangle', f * 2.004, t, d, this.swell(o, t, v * 0.22, d, 0.1, 0.12)); }
  organ(o, t, f, d, v) { const g = this.swell(o, t, v, d, 0.16, 0.22); for (const [r, a] of [[1, 1], [2.003, 0.5], [3, 0.26], [0.5, 0.6]]) { const k = this.ctx.createGain(); k.gain.value = a; k.connect(g); this.os('sine', f * r, t, d, k); } }
  trem(o, t, f, d, v) { const g = this.env(o, t, v, d, 0.01), b = this.lp(2600, g, 1200, t, d); this.os('sawtooth', f, t, d, b); this.os('sawtooth', f * 0.994, t, d, b); }
  lead(o, t, f, len, inst, q = 1) {
    if (inst === 'bell' || inst === 'toll') { const T = inst === 'toll', d = T ? 2.6 : Math.max(1.1, len * 1.4), v = (T ? 0.16 : 0.13) * q; for (const [r, a, k] of [[0.5, 0.5, 1], [1, 1, 0.8], [1.19, 0.3, 0.5], [2.02, 0.35, 0.4], [2.74, 0.13, 0.22]]) this.os('sine', f * r, t, d * k, this.env(o, t, v * a, d * k, 0.002)); return; }
    // [wave, level, attack, vibrato Hz, filter, detune]
    const P = { fiddle: ['sawtooth', 0.075, 0.035, 5.6, 2300, 1.005], violin: ['sawtooth', 0.06, 0.14, 5.1, 1700, 1.006], reed: ['p25', 0.1, 0.03, 4.6, 1300, 1.003], choir: ['sawtooth', 0.07, 0.12, 4.4, 900, 1.009], brass: ['sawtooth', 0.09, 0.05, 4.2, 1250, 0.996] }[inst], d = len * 0.97, D = Math.max(d, 0.18), c = this.ctx, g = this.swell(o, t, P[1] * q, D, Math.min(P[2], D * 0.5), Math.min(0.09, D * 0.3));
    let out = this.lp(P[4], g, inst === 'brass' ? P[4] * 0.6 : 0, t, D, inst === 'reed' ? 3 : 0.8); if (inst === 'choir') for (const [ff, gn] of [[650, 9], [1080, 7]]) { const b = c.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = ff; b.Q.value = 5; b.gain.value = gn; b.connect(out); out = b; }
    const xs = [this.os(P[0], f, t, D, out), this.os(P[0], f * P[5], t, D, out)]; if (inst === 'brass') xs.push(this.os(P[0], f / 2, t, D, out)); if (len > 0.2) { const l = this.s.osc('sine', P[3], t), lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.009, t + d); l.connect(lg); for (const x of xs) lg.connect(x.frequency); l.start(t); l.stop(t + D); }
  }
}
export const THEME_NAMES = Object.keys(THEMES);
