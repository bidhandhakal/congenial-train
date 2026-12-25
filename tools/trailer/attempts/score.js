// Soundtrack for "Attempt 47". The forest waltz starts over with every attempt and is cut dead by every death.
import { Synth } from '../../../src/ui/synth.js'; import { Music, THEMES } from '../../../src/ui/music.js'; import { wav, seed, SR } from '../score.js'; import { CUTS, TITLES, D, B, Q, at, END, LOGO, DEATHS, PAGES, WALTZ } from './edl.js';
window.renderMusic = async () => {
  seed(); const ctx = new OfflineAudioContext(2, END * SR, SR), y = new Synth(ctx), m = new Music(y); y.music.gain.value = 0.62; const bus = (a, z, f, v = 1) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, Math.max(0, a - 0.01)); g.gain.linearRampToValueAtTime(v, a + 0.01); g.gain.setValueAtTime(v, z); g.gain.linearRampToValueAtTime(0.0001, z + f); g.connect(y.music); return g; };
  const w = Q / 6; WALTZ.forEach(([a, z], i) => { m.theme = THEMES.biome0; m.intensity = i < 3 ? 0.45 : 0.8; m.bus = bus(a + 0.01, z, 0.04, i < 3 ? 0.75 : 0.95); for (let s = 0; a + s * w < z - 0.02; s++) m.tick(s, a + 0.02 + s * w, w); });
  // the king, holding its breath: once at the gate, once at 1%, once in the desert
  const q = B / 4, hush = (a, z, v) => { m.theme = THEMES.boss; m.hush = true; m.phase = 0; m.form = 1; m.bus = bus(a, z, 0.04, v); for (let s = 0; a + s * q < z - 0.02; s++) m.tick(s, a + 0.02 + s * q, q); }; hush(17.96, DEATHS[3], 0.6); hush(26.92, DEATHS[4], 0.75); hush(50.7, DEATHS[5], 0.6);
  // 47: seven bars, stopping on the blow that kills it
  m.hush = false; m.bus = bus(D, at(7), 0.05); for (let s = 0; s < 112; s++) { const bar = s >> 4; m.phase = bar < 2 ? 1 : 2; m.form = 1; m.tick(s, D + s * q, q); }
  m.theme = THEMES.menu; const sp = 60 / 58 / 4; m.bus = bus(at(7) + 1.2, 50.55, 0.1, 0.8); for (let s = 0; at(7) + 1.3 + s * sp < 50.5; s++) m.tick(s, at(7) + 1.3 + s * sp, sp);
  m.bus = bus(LOGO + 0.25, END - 1.2, 1.1, 0.85); m.lead(m.bus, LOGO + 0.3, 73.4, 4, 'toll', 1.5); for (let s = 0; s < 22; s++) m.tick(s, LOGO + 0.3 + s * sp, sp);
  return wav(await ctx.startRendering());
};
window.renderSfx = async (logs) => {
  seed(); const ctx = new OfflineAudioContext(2, END * SR, SR), y = new Synth(ctx), ev = []; y.sfx.gain.value = 0.7; const lv = { z2: 0, v3: 0.7, v4: 0.6, v2: 0.95, v5: 1.1 }, skip = new Set(['quest', 'toast', 'xp', 'coin', 'silver', 'warn', 'slideready', 'banner', 'title', 'heal']);
  CUTS.forEach(([n, t, off], i) => { const z = CUTS[i + 1]?.[1] ?? END; for (const [a, name, o] of logs[n] || []) { const T = t + a - off, v = lv[n] ?? 1; if (a >= off && T < z && v && !skip.has(name)) ev.push([T, name, { ...o, vol: (o.vol ?? 1) * v }]); } });
  const X = (T, name, vol = 1, pitch = 1) => ev.push([T, name, { vol, pitch, force: true }]);
  for (const t of DEATHS) X(t, 'slam', 0.9, 0.8); for (const t of PAGES) { X(t, 'stamp', 1.1); } for (const t of [5.25, 9.95, 13.2, 24.06, 26.92]) X(t - 0.1, 'begin', 0.6);
  for (const [k, a] of TITLES) if (k === 'slam') X(a, 'stamp', 0.8, 1.1); X(D - 0.4, 'whoosh', 0.9, 0.6); X(D, 'slam', 1.1); X(D, 'explosion', 0.5, 0.6); X(at(1), 'slam', 0.7); X(at(7), 'explosion', 0.9, 0.7); X(18.6, 'roar', 1); X(51.4, 'roar', 1, 1.15); X(LOGO + 0.3, 'slam', 0.8, 0.6);
  ev.sort((a, b) => a[0] - b[0]); let w = -1, n = 0; for (const [T, name, o] of ev) { if (T - w > 0.12) { w = T; y.voices = 0; y.live.clear(); } if (T >= 0 && y.play(name, { ...o, at: T })) n++; } return [n, ev.length, wav(await ctx.startRendering())];
};
