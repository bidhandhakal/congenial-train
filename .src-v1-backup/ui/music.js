// Step-sequenced generative soundtrack. Tunes are hand-written motifs in scale degrees; the arranger mutates,
// orchestrates and layers them according to how much trouble the player is in.
const SC = { major: [0, 2, 4, 5, 7, 9, 11], phryg: [0, 1, 4, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
// lead: 0-9 a-e scale degree, - hold, . rest, Z Y X = -1 -2 -3. Bars of 16 steps.
const THEMES = {
  menu: { bpm: 98, swing: 0.16, root: 53, scale: 'major', chords: [0, 3, 1, 4, 0, 5, 3, 4], bass: 'r.....r.5.....5.', stab: '....x.x.....x.x.', arp: 'low', lead: ['4---7---6-4-2---', '5---4-2-4-------', '3---5---4-3-1---', '2-1-2-3-4-------', '4---7---9-7-6-7-', '5---7---4-------', '3-5-7-5-3-1-3---', '4---1-2-0-------'], leadB: ['9---7-9-b---9---', '7---5-7-5-------', '8---6-8-a-8-6-5-', '4-------........', '9---7-9-b---c---', 'b---9---7-------', '5-7-9-7-5-3-5---', '6---4-6-7-------'], inst: ['whistle', 'marimba'], k: 'x.........x.....', s: '........o.......', h: '..x...x...x...x.', lazy: true },
  biome0: { bpm: 128, swing: 0.1, root: 48, scale: 'major', chords: [0, 5, 3, 4, 0, 5, 1, 4], bass: 'r...5...r...5.4.', stab: '..x...x...x...xx', arp: 'mid', lead: ['4-2-4-7-6-7-4---', '5-4-2-0-2-----2-', '3-3-5-7-9-7-5---', '8-6-4-6-8-------', '4-2-4-7-6-7-9---', '7-5-4-2-4-----4-', '5-3-1-3-5-7-8---', '6-7-8-6-7-------'], leadB: ['5---5-7-9---7-5-', '6---6-8-a---8-6-', '4---4-6-7-6-4-2-', '5-----4-2-------', '3-5-7-5-3-5-7-9-', '4-6-8-6-4-6-8-a-', '9-7-4-7-9---b---', '7-----7-7-7-....'], chordsB: [3, 4, 2, 5, 3, 4, 0, 0], inst: ['marimba', 'square'], k: 'x...x...x...x.x.', s: '....o.......o...', h: '..x...x...x...x.', perc: 'w..w..w.w..w..w.' },
  biome1: { bpm: 120, swing: 0.06, root: 50, scale: 'phryg', chords: [0, 0, 1, 0, 0, 6, 1, 0], bass: 'r..r..5.r..r5.6.', stab: '....x.....x.x...', arp: 'mid', lead: ['0-1-2-3-4---3-2-', '1---2-1-0-------', '5-4-5-6-5-4-3-2-', '1-2-1---0-------', '7---6-5-4---5-4-', '3---4-3-2-3-1---', '1-1-2-3-3-2-1-2-', '0---0-0-0-------'], leadB: ['7-7-8-7-6-5-4---', '5-5-6-5-4-3-2---', '3-4-5-3-2-3-4-2-', '1---2---1-------', '7-8-9-8-7-6-5-6-', '7---4---5---6---', '8-7-6-5-6-5-4-3-', '2---1---0-------'], inst: ['surf', 'reed'], k: 'x.....x...x.....', s: '....o.......o..o', h: 'x.xxx.xxx.xxx.xx', perc: 'd..dd.d.d..dd.dt' },
  biome2: { bpm: 132, swing: 0, root: 45, scale: 'harm', chords: [0, 0, 3, 0, 5, 3, 4, 4], bass: 'r.R.r.R.r.R.r.R5', stab: '..x...x...x..x..', arp: 'high', lead: ['0-2-4---4-5-4-2-', '0---Z---0-------', '3-5-7---7-8-7-5-', '4---2---0-------', '5-5-7-9-7-5-7---', '3-3-5-7-5-3-5---', '4-6-8-6-4-6-8-a-', 'b---8---6---4---'], leadB: ['7---9---8-7-6-7-', '4---7-----------', 'a---9---8-7-8-9-', '7---------......', '9-b-9-7-9-7-5-7-', 'a-8-7-5-7-5-3-5-', '6-8-a-8-b-a-8-6-', '8---6---4-------'], inst: ['organ', 'theremin'], k: 'x...x...x...x...', s: '....o.......o...', h: '..X...X...X...Xx', perc: '..c....c..c....c' },
  boss: { bpm: 150, swing: 0, root: 40, scale: 'minor', chords: [0, 0, 5, 6, 0, 0, 3, 4], bass: 'rrRrrrRrrrRr5r6r', stab: 'x..x..x.....x.x.', arp: 'high', lead: ['7-7-.-7-9-7-6-4-', '7---4---5-4-2-0-', '5-5-7-9-a-9-7-5-', '6-6-8-a-b---a-8-', '7-7-.-7-9-7-6-4-', 'b---9---7-9-7-4-', '3-5-7-a-9-7-5-7-', '8---6---4-4-4-4-'], leadB: ['b-----a-9---7---', '9-----7-6---4---', 'c---b---9---7---', '8-a-d-a-8-6-8-a-', 'b-----a-9---7---', '7-9-b-9-7-9-b-e-', 'a---7---a---c---', 'b-a-8-6-8-6-4-6-'], inst: ['brass', 'square'], k: 'x..x..x.x..x..x.', s: '....o.......o.oo', h: 'x.x.x.x.x.x.x.x.', perc: '..t..t....t..tt.', full: true },
};
const DEG = '0123456789abcde', deg = (c) => c >= 'X' && c <= 'Z' ? c.charCodeAt(0) - 91 : DEG.indexOf(c), F = (m) => 440 * 2 ** ((m - 69) / 12);
export class Music {
  constructor(synth) { this.s = synth; this.ctx = synth.ctx; this.theme = null; this.step = 0; this.next = 0; this.intensity = 0.3; this.target = 0.3; this.swarm = false; this.bus = null; this.notes = 0; }
  play(name, { swarm = false } = {}) {
    const key = name + (swarm ? '!' : ''); if (this.key === key) return; this.key = key; const t = this.ctx.currentTime;
    if (this.bus) { const b = this.bus; b.gain.cancelScheduledValues(t); b.gain.setValueAtTime(b.gain.value, t); b.gain.linearRampToValueAtTime(0, t + 0.6); this.bus = null; if (this.ctx.startRendering) ; else setTimeout(() => b.disconnect(), 1500); }
    this.theme = THEMES[name]; this.swarm = swarm; if (!this.theme) return; this.bus = this.ctx.createGain(); this.bus.gain.setValueAtTime(0.0001, t); this.bus.gain.linearRampToValueAtTime(1, t + 0.35); this.bus.connect(this.s.music); this.step = 0; this.next = t + 0.12;
  }
  stop() { this.play('none'); }
  // call often; schedules everything up to `ahead` seconds from now
  update(ahead = 0.22) {
    const th = this.theme; if (!th || !this.bus) return; const now = this.ctx.currentTime, bpm = th.bpm * (this.swarm ? 1.18 : 1), sp = 60 / bpm / 4; this.intensity += (this.target - this.intensity) * 0.02;
    if (this.next < now - 0.05) { const n = Math.ceil((now - this.next) / sp); this.step += n; this.next += n * sp; }
    while (this.next < now + ahead) { this.tick(this.step, this.next + (this.step & 1 ? sp * th.swing * 2 : 0), sp); this.step++; this.next += sp; }
  }
  tick(step, t, sp) {
    const th = this.theme, s = step & 15, bar = step >> 4, sec = (bar >> 3) % 5, b8 = bar & 7, I = this.swarm || th.full ? 1 : this.intensity; // sections: A A B A' break
    const B = sec === 2, brk = sec === 4, bars = B ? th.leadB : th.lead, ch = (B && th.chordsB || th.chords)[b8], root = th.root + (this.swarm ? 2 : 0), sc = SC[th.scale], N = (d, o = 0) => root + sc[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + o);
    const fill = b8 === 7 && s >= 12, o = this.bus;
    // drums
    const kick = this.swarm ? s % 4 === 0 || s === 14 : th.k[s] === 'x'; if (kick && !(brk && b8 < 4 && !th.lazy)) this.kick(o, t, th.lazy ? 0.45 : 0.7);
    if (I > 0.12 || th.lazy) { const sn = th.s[s]; if (sn === 'o' || (fill && s % 2 === 0 && !th.lazy)) this.snare(o, t, th.lazy ? 0.16 : 0.34 + 0.1 * I); }
    if (I > 0.25 || th.lazy) { const h = this.swarm ? 'x' : th.h[s]; if (h === 'x') this.hat(o, t, (s % 4 === 2 ? 0.13 : 0.08) * (th.lazy ? 0.7 : 1)); else if (h === 'X') this.hat(o, t, 0.14, 0.13); }
    if (th.perc && I > 0.5) this.perc(o, t, th.perc[s], 0.2 + 0.12 * I);
    if (step % 128 === 0 && step) this.crash(o, t, th.lazy ? 0.05 : 0.14);
    // bass
    const bc = th.bass[s]; if (bc !== '.') { const d = bc === 'r' || bc === 'R' ? ch : ch + (+bc - 1); this.bass(o, t, F(N(d, bc === 'R' ? 0 : -1) + (root > 47 ? -12 : 0)), sp * (th.lazy ? 3.2 : 1.7), th.lazy ? 0.36 : 0.42, th === THEMES.boss || this.swarm); }
    // offbeat chord stabs: the bounce
    if (th.stab[s] === 'x' && !(brk && b8 < 2)) for (const d of [0, 2, 4]) this.stab(o, t, F(N(ch + d, 1)), sp * 1.1, 0.055, th);
    // arpeggio, appears with pressure
    if ((I > 0.4 || th.lazy) && !brk) { const pat = [0, 2, 4, 7, 4, 2, 4, 2], on = th.lazy ? s % 4 === 0 : th.arp === 'high' || I > 0.75 ? true : s % 2 === 0; if (on) { const d = ch + pat[(s >> (th.arp === 'high' || I > 0.75 ? 0 : 1)) & 7]; this.pluck(o, t, F(N(d, th.arp === 'low' ? 1 : 2)), sp * 1.4, 0.045 + 0.02 * I); } }
    // lead
    const bs = bars[b8], c = bs[s], restSec = !th.full && !this.swarm && I < 0.18 && sec === 1; if (c !== '-' && c !== '.' && !brk && !restSec) {
      let len = 1; while (s + len < 16 && bs[s + len] === '-') len++; let d = deg(c); if (sec === 3 && s === 8 && len <= 2 && ((bar * 7 + b8) % 3 === 0)) d += 1; // A' gets small variations
      const m = N(d, 1), inst = th.inst[B || sec === 3 && b8 >= 4 ? 1 : 0]; this.lead(o, t, F(m), len * sp, inst); if (I > 0.85 && len >= 2) this.lead(o, t, F(N(d - 2, 1)), len * sp, 'soft');
    }
    if (brk && b8 >= 4 && s % 4 === 0) this.lead(o, t, F(N(ch + [0, 2, 4, 7][s >> 2], 1)), sp * 2, th.inst[0]);
    if (this.swarm && b8 === 6 && s === 0) this.riser(o, t, sp * 32);
    this.notes++;
  }
  env(o, t, v, d, a = 0.004) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0006, t + Math.max(d, a + 0.01)); g.connect(o); return g; }
  os(type, f, t, d, out) { const x = this.s.osc(type, f, t); x.connect(out); x.start(t); x.stop(t + d + 0.03); return x; }
  n(t, d, type, f, q, out) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = this.s.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(out); s.start(t, (t * 7.3) % 1.5); s.stop(t + d + 0.02); return b; }
  kick(o, t, v) { const x = this.os('sine', 150, t, 0.2, this.env(o, t, v, 0.2, 0.002)); x.frequency.exponentialRampToValueAtTime(44, t + 0.11); }
  snare(o, t, v) { this.n(t, 0.13, 'bandpass', 1900, 0.6, this.env(o, t, v, 0.13, 0.001)); const x = this.os('triangle', 230, t, 0.08, this.env(o, t, v * 0.7, 0.08, 0.001)); x.frequency.exponentialRampToValueAtTime(130, t + 0.07); }
  hat(o, t, v, d = 0.035) { this.n(t, d, 'highpass', 7000, 0.7, this.env(o, t, v, d, 0.001)); }
  crash(o, t, v) { this.n(t, 1.1, 'highpass', 4500, 0.5, this.env(o, t, v, 1.1, 0.002)); }
  riser(o, t, d) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + d * 0.95); g.gain.linearRampToValueAtTime(0, t + d); g.connect(o); this.n(t, d, 'bandpass', 800, 2, g).frequency.exponentialRampToValueAtTime(5000, t + d); }
  perc(o, t, c, v) { if (!c || c === '.') return; const f = { w: 880, d: 190, t: 120, c: 560 }[c], d = { w: 0.05, d: 0.14, t: 0.2, c: 0.12 }[c]; const x = this.os(c === 'c' ? 'square' : 'sine', f, t, d, this.env(o, t, c === 'c' ? v * 0.25 : v, d, 0.001)); if (c === 'c') this.os('square', 845, t, d, this.env(o, t, v * 0.2, d, 0.001)); else x.frequency.exponentialRampToValueAtTime(f * (c === 'w' ? 0.92 : 0.55), t + d); }
  bass(o, t, f, d, v, hard) { const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(hard ? 1400 : 700, t); lp.frequency.exponentialRampToValueAtTime(160, t + d); lp.connect(this.env(o, t, v, d, 0.006)); this.os(hard ? 'sawtooth' : 'square', f, t, d, lp); this.os('sine', f, t, d, this.env(o, t, v * 0.8, d, 0.006)); }
  stab(o, t, f, d, v, th) { const soft = th.lazy; this.os(soft ? 'triangle' : 'p25', f, t, d, this.env(o, t, soft ? v * 1.6 : v * 0.8, d * (soft ? 2.2 : 1))); }
  pluck(o, t, f, d, v) { this.os('triangle', f, t, d, this.env(o, t, v * 1.4, d, 0.002)); }
  lead(o, t, f, len, inst) {
    const d = len * 0.95; if (inst === 'marimba') { this.os('sine', f, t, 0.4, this.env(o, t, 0.25, 0.4, 0.002)); this.os('sine', f * 3.98, t, 0.09, this.env(o, t, 0.08, 0.09, 0.001)); this.os('triangle', f * 2, t, 0.16, this.env(o, t, 0.05, 0.16, 0.002)); return; }
    const P = { whistle: ['sine', 0.15, 0.03, 5], square: ['p25', 0.085, 0.006, 6], surf: ['sawtooth', 0.1, 0.003, 7], reed: ['p12', 0.11, 0.015, 6], organ: ['triangle', 0.13, 0.008, 0], theremin: ['sine', 0.16, 0.05, 6], brass: ['sawtooth', 0.085, 0.02, 5], soft: ['triangle', 0.07, 0.01, 0] }[inst], c = this.ctx;
    const g = c.createGain(), v = P[1]; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + P[2]); if (inst === 'surf') g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(d, 0.25)); else { g.gain.setValueAtTime(v, t + Math.max(P[2], d * 0.6)); g.gain.linearRampToValueAtTime(0.0001, t + Math.max(d, P[2] + 0.02)); } g.connect(o);
    let out = g; if (P[0] === 'sawtooth') { out = c.createBiquadFilter(); out.type = 'lowpass'; out.frequency.setValueAtTime(3200, t); out.frequency.exponentialRampToValueAtTime(inst === 'surf' ? 900 : 1800, t + d); out.connect(g); }
    const D = Math.max(d, 0.26), x = this.os(P[0], f, t, D, out); if (inst === 'organ') { this.os('sine', f * 2, t, D, this.env(o, t, 0.06, d)); this.os('sine', f * 3, t, D, this.env(o, t, 0.03, d)); } if (inst === 'brass' || inst === 'square') this.os(P[0], f * 1.006, t, D, out);
    if (P[3] && len > 0.24) { const l = this.s.osc('sine', P[3], t), lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * (inst === 'theremin' ? 0.018 : 0.009), t + d); l.connect(lg).connect(x.frequency); l.start(t); l.stop(t + D); }
  }
}
export const THEME_NAMES = Object.keys(THEMES);
