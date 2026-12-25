// Graphics tiers and the Auto governor. game.gfx is the tier in use; other modules read it when they draw.
// dpr/mpx: sharpness caps. msaa: edge samples. ao/bloom/rays: post effects. shadow: map size. meadow: short grass density (0 = off).
export const TIERS = {
  low: { dpr: 1, mpx: 1.3e6, msaa: 0, ao: 0, bloom: 0, rays: 0, shadow: 1024, meadow: 0, fine: 0 },
  medium: { dpr: 1.25, mpx: 2.4e6, msaa: 0, ao: 8, bloom: 1, rays: 0, shadow: 2048, meadow: 0.45, fine: 1 },
  high: { dpr: 1.6, mpx: 3.9e6, msaa: 4, ao: 12, bloom: 1, rays: 1, shadow: 4096, meadow: 1, fine: 1 },
  ultra: { dpr: 2, mpx: 8.3e6, msaa: 4, ao: 18, bloom: 1, rays: 1, shadow: 4096, meadow: 1.5, fine: 1 },
};
const LADDER = ['low', 'medium', 'high'];
export function createQuality(game, touch, apply) {
  let auto = touch ? 1 : 2, t = 0, n = 0, slow = 0, before = 0, locked = false, wait = 4;
  const Q = {
    pick() { const s = game.settings.quality; game.gfx = TIERS[s] || TIERS[LADDER[auto]]; game.gfxName = TIERS[s] ? s : LADDER[auto]; },
    // Auto: average the frame time over 3 s of play; two slow windows in a row drop one tier. If that did not help, the GPU was not the problem: go back and stay.
    watch(raw) {
      if (TIERS[game.settings.quality] || locked || raw > 0.09) return; if (wait > 0) { wait -= raw; return; }
      t += raw; n++; if (t < 3) return; const ms = t / n * 1000; t = n = 0;
      if (before) { if (ms > before * 0.92) { auto++; locked = true; Q.pick(); apply(); return; } before = 0; }
      slow = ms > 20.5 ? slow + 1 : 0; if (slow < 2 || !auto) return; slow = 0; before = ms; auto--; wait = 1.5; Q.pick(); apply();
    },
  };
  Q.pick(); return Q;
}
