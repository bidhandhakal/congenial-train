// The soundtrack: the game's own generative score and sound effects, rendered offline and locked to the cut.
import { Synth } from '../../src/ui/synth.js'; import { Music, THEMES } from '../../src/ui/music.js'; import { CUTS, TITLES, D, B, at, END, LOGO } from './edl.js';
export const SR = 48000, wav = (b) => { const n = b.length, o = new DataView(new ArrayBuffer(44 + n * 4)), L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : L, s = (p, x) => [...x].forEach((c, i) => o.setUint8(p + i, c.charCodeAt(0))); s(0, 'RIFF'); o.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, 2, true); o.setUint32(24, SR, true); o.setUint32(28, SR * 4, true); o.setUint16(32, 4, true); o.setUint16(34, 16, true); s(36, 'data'); o.setUint32(40, n * 4, true); for (let i = 0; i < n; i++) { o.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); o.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); } let q = '', u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) q += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(q); };
export const seed = () => { let s = 11; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; };
window.renderMusic = async () => {
  seed(); const ctx = new OfflineAudioContext(2, END * SR, SR), y = new Synth(ctx), m = new Music(y); y.music.gain.value = 0.62; const bus = (a, z, f) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, Math.max(0, a - 0.01)); g.gain.linearRampToValueAtTime(1, a + 0.01); g.gain.setValueAtTime(1, z); g.gain.linearRampToValueAtTime(0.0001, z + f); g.connect(y.music); return g; };
  // lullaby, four bars, then the floor drops out just before the drop
  m.theme = THEMES.menu; m.bus = bus(0.02, D - 0.62, 0.1); const sp = D / 48; for (let s = 0; s < 48; s++) m.tick(s, s * sp + 0.02, sp);
  // the boss theme, a bar at a time: [phase, form, hush]
  m.theme = THEMES.boss; m.bus = bus(D, at(29), 0.05); const q = B / 4; for (let s = 0; s < 29 * 16; s++) { const bar = s >> 4; m.hush = bar === 4 || bar === 5 || bar === 24 || bar === 25; m.phase = m.hush ? 0 : bar < 4 ? 1 : bar < 10 ? 2 : bar < 16 ? 1 : 2; m.form = bar >= 26 ? 2 : 1; if ((bar === 23 && (s & 15) >= 14)) continue; m.tick(s, D + s * q, q); }
  // a last lullaby phrase under the title
  m.hush = false; m.form = 1; m.phase = 0; m.theme = THEMES.menu; m.bus = bus(LOGO + 0.3, END - 1.3, 1.2); m.lead(m.bus, LOGO + 0.35, 73.4, 4, 'toll', 1.5); m.lead(m.bus, LOGO + 0.35, 146.8, 4, 'toll', 1.2); for (let s = 0; s < 24; s++) m.tick(s, LOGO + 0.35 + s * sp, sp);
  const G = y.duck.gain; const env = [[0, 0.3], [D - 0.05, 0.36], [D, 1], [at(4) - 0.05, 1], [at(4), 0.5], [at(6) - 0.05, 0.62], [at(6), 1], [at(10) - 0.02, 1], [at(10), 0.85], [at(16) - 0.05, 0.85], [at(16), 1], [at(24) - 0.02, 1], [at(24), 0.4], [at(26) - 0.05, 0.4], [at(26), 1.15], [at(29), 1.15], [LOGO, 0.6], [END, 0.6]]; for (const [t, v] of env) t ? G.linearRampToValueAtTime(v, t) : G.setValueAtTime(v, 0);
  return wav(await ctx.startRendering());
};
window.renderSfx = async (logs) => {
  seed(); const ctx = new OfflineAudioContext(2, END * SR, SR), y = new Synth(ctx), ev = []; y.sfx.gain.value = 0.7;
  // music carries the busy parts, the game is up front in the quiet ones
  const lv = { a1: 0.6, a2: 1.6, a3: 1.3, w1: 0.55, w2: 0.55, w3: 0.55, w4: 0.55, h1: 0, p1: 0, p2: 0, p3: 0, z1: 0, c1: 1.2, f1: 1.0, d1: 1.2 }, skip = new Set(['quest', 'toast', 'xp', 'coin', 'silver', 'warn', 'slideready', 'banner', 'title', 'count', 'heal']);
  CUTS.forEach(([n, t, off], i) => { const z = CUTS[i + 1]?.[1] ?? END; for (const [at0, name, o] of logs[n] || []) { const T = t + at0 - off; if (at0 < off || T >= z || skip.has(name)) continue; const v = lv[n] ?? 0.85; if (v) ev.push([T, name, { ...o, vol: (o.vol ?? 1) * v }]); } });
  const X = (T, name, vol = 1, pitch = 1) => ev.push([T, name, { vol, pitch, force: true }]);
  X(D - 0.55, 'whoosh', 0.9, 0.6); X(D, 'slam', 1.1); X(D, 'explosion', 0.6, 0.6); X(at(4), 'slam', 0.7); X(at(6), 'slam', 1); X(at(10), 'slam', 0.9); X(at(13), 'arena', 0.8); X(at(14), 'arena', 0.8, 0.9); X(at(15), 'arena', 0.8, 0.8); X(at(16), 'roar', 1.1); X(at(18), 'roar', 1, 1.15); X(at(20), 'roar', 1.2, 0.8); X(at(24), 'slam', 1.1, 0.8); X(at(26), 'form2', 1.1);
  for (let i = 0; i < 10; i++) X(at(10, i), 'stamp', 1); for (const [k, a] of TITLES) if (k === 'slam') X(a, 'sweep', 0.5, 0.8); X(LOGO - 0.12, 'begin', 1); X(LOGO + 0.35, 'slam', 0.8, 0.6);
  ev.sort((a, b) => a[0] - b[0]); let w = -1, n = 0; for (const [T, name, o] of ev) { if (T - w > 0.12) { w = T; y.voices = 0; y.live.clear(); } if (T >= 0 && y.play(name, { ...o, at: T })) n++; } return [n, ev.length, wav(await ctx.startRendering())];
};
window.__ready = true;
