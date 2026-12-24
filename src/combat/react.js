// The skill verbs drawn in ink: focus, perfect dodge, clean landing, slide kick, stagger. Also runs the item hooks tied to them.
import { PAL } from './palette.js';
const R = Math.random, FOCUS = 3.5;

export function createReact(game, C, fx, D) {
  let broken = null, brokenT = 0, full = FOCUS, unhurt = 0, kicks = 0;
  const on = (n, f) => game.events.on(n, f), V = { x: 0, y: 0, z: 0 }, at = (x, y, z) => { V.x = x; V.y = y; V.z = z; return V; };
  const offs = [
    on('player:perfect', () => {
      const pl = game.actors.player, p = pl.pos, n = C.eff.get('lastbreath') || 0, d = C.eff.get('gravedirt') || 0; full = FOCUS + 1.5 * n; game.focusT = Math.max(game.focusT || 0, full); if (n) pl.heal(4);
      fx.lines(p, 5, PAL.cyan, 16, 0.42, 0.9); fx.ring(p, 5.5, PAL.cyan, 0.5); fx.arc(p.x, p.y + 0.9, p.z, pl.yaw + Math.PI, 0.25, 3, 5.6, PAL.cyan, 0.42, 0.34, 1); fx.arc(p.x, p.y + 0.6, p.z, pl.yaw, -0.2, 2.2, 5, PAL.bone, 0.36, 0.3, -1, 0.05);
      fx.text(at(p.x, p.y + 2.4, p.z), 'PERFECT', { color: PAL.cyan, size: 1.25, style: 1, rise: 34, life: 0.9, spread: 0 });
      if (d) { const lv = game.run.level, r = 5.5 + d * 0.5; fx.explosion(at(p.x, p.y + 0.3, p.z), r * 0.8, PAL.bone, { quiet: true }); fx.ring(p, r, PAL.gold, 0.45); game.shake(0.25); D.aoe(p.x, p.y, p.z, r, (45 + 9 * lv) * d, 'gravedirt', 18, 8, 0, 0); }
    }),
    on('player:clean', () => { const pl = game.actors.player, p = pl.pos; fx.ring(p, 2.4, PAL.bone, 0.32); fx.arc(p.x, p.y + 0.25, p.z, pl.yaw + Math.PI, 0, 1.9, 3.4, PAL.bone, 0.3, 0.32, 1); fx.lines(p, 2.4, PAL.bone, 7, 0.24, 0.2); }),
    on('enemy:damaged', ({ enemy: e, source }) => {
      if (source !== 'slide') return; const n = C.eff.get('thinblade'); if (n) { e._mark = game.time + 3; e._markId = e.id; }
      if (kicks > 5) return; kicks++; const v = game.actors.player.vel, l = Math.hypot(v?.x || 0, v?.z || 0) || 1, dx = (v?.x || 0) / l, dz = (v?.z || 0) / l, x = e.pos.x, z = e.pos.z, y = e.pos.y + Math.min(e.height * 0.5, 1.4), L = 1.5 + Math.min(2, e.radius);
      fx.slash({ x: x - dx * L, y: y - 0.5, z: z - dz * L }, { x: x + dx * L * 1.3, y: y + 0.7, z: z + dz * L * 1.3 }, PAL.bone, 0.44, 0.28); fx.splatter(x, y, z, 0.85, dx, dz); fx.hit(x, y, z, dx, dz, PAL.gold, 1.5, 4);
      if (n) { fx.slash({ x: x - 0.7, y: y + 1, z }, { x: x + 0.7, y: y - 0.6, z }, PAL.gold, 0.22, 0.6, 0.12); }
    }),
    on('boss:stagger', ({ boss, on: up }) => {
      if (!up) { broken = null; return; } broken = boss; brokenT = 6; const p = boss.pos, r = boss.radius || 2, h = boss.height || 5;
      fx.lines(p, r * 4, PAL.gold, 22, 0.55, h * 0.45); fx.lines(p, r * 2.6, PAL.bone, 12, 0.45, h * 0.3); fx.ring(p, r * 5, PAL.gold, 0.7); fx.splatter(p.x, p.y + h * 0.5, p.z, 2.6);
      for (let i = 0; i < 16; i++) { const a = R() * 6.283, s = 4 + R() * 7; fx.p(p.x, p.y + h * 0.6, p.z, Math.cos(a) * s, 3 + R() * 7, Math.sin(a) * s, 0.9, i & 1 ? PAL.bone : PAL.gold, PAL.ink, i & 1 ? fx.SPR.scrap : fx.SPR.shard, 0.5, 0.12, 14, 0.8, 1, R() * 6, 8, 0, 1); }
      fx.text(at(p.x, p.y + h + 0.6, p.z), 'BROKEN', { color: PAL.gold, size: 1.7, style: 2, rise: 30, life: 1.4, spread: 0 }); game.hitstop(0.08); game.shake(0.45); if (C.eff.get('saltcircle')) game.actors.player.heal(12);
    }),
    on('boss:dead', () => { broken = null; }), on('player:damaged', () => { unhurt = 0; }),
  ];
  return {
    get broken() { return broken; }, get unhurt() { return unhurt; },
    // keep the slide charge bonus in step with the item count, whoever reset it
    charges() { const p = game.actors.player, n = Math.min(3, C.items.get('inkboots') || 0), want = 2 + n; if (typeof p.slideMax === 'number' && p.slideMax !== want) { const d = want - p.slideMax; p.slideMax = want; if (d > 0) p.slideCharges = Math.min(want, p.slideCharges + d); else p.slideCharges = Math.min(want, p.slideCharges); } },
    update(dt) {
      unhurt += dt; kicks = 0; const p = game.actors.player.pos, f = game.focusT || 0;
      if (f > 0) { if (f > full) full = f; fx.groundIm(fx.G.focus, p.x, p.y, p.z, 1.55, PAL.cyan, Math.min(1, f * 3), fx.time, 0.5, f / full); if (R() < dt * 9) { const a = R() * 6.283; fx.p(p.x + Math.cos(a) * 0.9, p.y + 0.1, p.z + Math.sin(a) * 0.9, 0, 2.6 + R() * 1.6, 0, 0.5, PAL.cyan, null, fx.SPR.streak, 0.1, 0.03, 0, 0, 1, 0, 0, 0.16); } } else full = FOCUS;
      if (broken) { if (!broken.alive || (brokenT -= dt) <= 0) broken = null; else { const b = broken.pos; fx.groundIm(fx.G.warn, b.x, b.y, b.z, (broken.radius || 2) * 1.9, PAL.gold, 0.95, fx.time * 3, 0.3); if (R() < dt * 14) { const a = R() * 6.283, q = (broken.radius || 2) * 1.3; fx.p(b.x + Math.cos(a) * q, b.y + 0.4, b.z + Math.sin(a) * q, 0, 3 + R() * 2, 0, 0.8, PAL.gold, PAL.bone, fx.SPR.star, 0.34, 0.06, 0, 0, 1, 0, 2); } } }
      this.charges();
    },
    clear() { broken = null; full = FOCUS; unhurt = 0; }, dispose() { offs.forEach(f => f()); },
  };
}
