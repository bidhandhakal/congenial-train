// Soundtrack for "The ten": the graveyard bells at 120 bpm, a hit for every arrival, silence when something bigger arrives.
import { Synth } from '../../../src/ui/synth.js'; import { Music, THEMES } from '../../../src/ui/music.js'; import { wav, seed, SR } from '../score.js'; import { CUTS, TITLES, STOPS, WIPES, END, H0, K0, ALL, OUT, FL } from './edl.js';
window.renderMusic = async () => {
  seed(); const ctx = new OfflineAudioContext(2, END * SR, SR), y = new Synth(ctx), m = new Music(y); y.music.gain.value = 0.62; const bus = (a, z, f, v = 1) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, Math.max(0, a - 0.01)); g.gain.linearRampToValueAtTime(v, a + 0.01); g.gain.setValueAtTime(v, z); g.gain.linearRampToValueAtTime(0.0001, z + f); g.connect(y.music); return g; };
  m.theme = THEMES.menu; m.bus = bus(0.02, H0 - 0.3, 0.12, 0.5); const sp = 0.25; for (let s = 0; s * sp < H0 - 0.35; s++) m.tick(s, 0.02 + s * sp, sp);
  const run = (theme, a, z, o = {}) => { m.theme = THEMES[theme]; m.swarm = !!o.swarm; m.intensity = o.i ?? 0.9; m.phase = o.phase ?? 2; m.form = o.form ?? 1; m.hush = !!o.hush; m.bus = bus(a, z, o.f ?? 0.05, o.v ?? 1); for (let s = 0; a + s * 0.125 < z - 0.01; s++) m.tick(s + (o.from || 0), a + s * 0.125, 0.125); };
  run('biome2', H0, 23, { i: 0.92 }); run('biome2', 23, 38, { swarm: true, from: 128 }); run('biome1', 38, K0, { i: 0.85 }); run('boss', K0, ALL, { phase: 2, form: 2 });
  run('biome2', ALL, ALL + 4, { i: 0.95 }); m.swarm = false; m.bus = bus(ALL + 4, ALL + 8.38, 0.03, 1); for (const [f, i, l] of [[65.4, 'toll', 4], [130.8, 'toll', 4], [261.6, 'choir', 4.2], [311.1, 'choir', 4.2], [392, 'choir', 4.2], [130.8, 'brass', 4.2]]) m.lead(m.bus, ALL + 4, f, l, i, 1.3); m.theme = THEMES.biome2; m.intensity = 0.5; for (let s = 0; s < 35; s++) m.tick(s, ALL + 4 + s * 0.125, 0.125);
  m.theme = THEMES.menu; m.bus = bus(OUT + 0.4, END - 1, 0.95, 0.8); m.lead(m.bus, OUT + 0.45, 73.4, 3, 'toll', 1.4); for (let s = 0; s < 12; s++) m.tick(s, OUT + 0.45 + s * sp, sp);
  const G = y.duck.gain; G.setValueAtTime(1, 0); for (const s of STOPS) { if (!s.words) continue; G.setValueAtTime(1, s.a - 0.02); G.linearRampToValueAtTime(0.62, s.a); G.setValueAtTime(0.62, s.z - 0.05); G.linearRampToValueAtTime(1, s.z); }
  return wav(await ctx.startRendering());
};
window.renderSfx = async (logs) => {
  seed(); const ctx = new OfflineAudioContext(2, END * SR, SR), y = new Synth(ctx), ev = []; y.sfx.gain.value = 0.7; const lv = { gate: 0, march: 0.7, deck: 1.1, all: 1.2 }, skip = new Set(['quest', 'toast', 'xp', 'coin', 'silver', 'warn', 'slideready', 'banner', 'title', 'heal', 'hurt']);
  CUTS.forEach(([n, t, off], i) => { const z = CUTS[i + 1]?.[1] ?? OUT + 0.6; for (const [a, name, o] of logs[n] || []) { const T = t + a - off, v = lv[n] ?? 0.8; if (a >= off && T < z && v && !skip.has(name)) ev.push([T, name, { ...o, vol: (o.vol ?? 1) * v }]); } });
  const X = (T, name, vol = 1, pitch = 1) => ev.push([T, name, { vol, pitch, force: true }]);
  for (const s of STOPS) { const k = s.shot[0] === 'k'; X(s.a, 'slam', 1.15, k ? 0.8 : 1); X(s.a + 0.07, 'stamp', 1.1, k ? 0.8 : 1); if (s.words) { X(s.a - 0.22, 'whoosh', 0.7, 0.9); X(s.z - 0.12, 'whoosh', 0.55, 1.4); } if (k) X(s.a - 0.35, 'roar', 1.1, s.shot === 'kpharaoh' ? 1.15 : s.shot === 'kundying' ? 0.8 : 1); }
  for (const w of WIPES) X(w - 0.12, 'sweep', 0.6, 0.8); X(H0 - 0.55, 'whoosh', 0.9, 0.6); X(H0, 'slam', 1.1); X(H0, 'explosion', 0.5, 0.6); X(38, 'arena', 0.8); X(ALL + 8.4, 'explosion', 1, 0.6); X(ALL + 8.4, 'roar', 1.3, 0.65); X(OUT, 'slam', 1.1, 0.7); X(2.5, 'sweep', 0.5, 0.7);
  ev.sort((a, b) => a[0] - b[0]); let w = -1, n = 0; for (const [T, name, o] of ev) { if (T - w > 0.12) { w = T; y.voices = 0; y.live.clear(); } if (T >= 0 && y.play(name, { ...o, at: T })) n++; } return [n, ev.length, wav(await ctx.startRendering())];
};
