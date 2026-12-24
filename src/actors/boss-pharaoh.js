// Pharaoh Phil teaches: positioning. Safe ground keeps moving, shots have gaps, beams must be hopped.
const SAND = 0x9a7a52, SANDD = 0x7c6040;
const pillarFx = (b) => (h) => { b.boom(h.x, h.z, h.y - 2, h.r, undefined, 0.1); b.hz.spike(h.x, h.z, h.y, 5.2, 3.1, SAND, 0.3); for (let i = 0; i < 4; i++) b.hz.spike(h.x + Math.sin(i * 1.57) * 1.5, h.z + Math.cos(i * 1.57) * 1.5, h.y, b.R(1.6, 2.8), 1.2, SANDD, 0.3); };
export const pharaoh = {
  cfg: { hp: 30000, speed: 5.4, near: 10.5, gap: 0.65, L: 24, H: 40, float: 0.7 },
  choose(b) {
    if (b.hug > 0.9) return [['crook', 5], ['nova', 5]]; if (b.far > 1.6) return [['blink', 6], ['fans', 2], ['pillars', 2]];
    return [['beams', 3], ['judgment', 3], ['pillars', 3], ['fans', 4], ['crook', b.dist() < 10 ? 4 : 1], ['blink', 1.5], ...(b.cp() >= 1 ? [['litany', 3]] : []), ...(b.cp() >= 2 ? [['eclipse', 3]] : [])];
  },
  *onPhase(b) { b.attack('pylons'); b.play('summon'); const n = 2 + b.phase; for (let i = 0; i < n; i++) b.pylons_(b, i / n * 6.283 + 0.4); b.game.toast('Break the pillars. He hides behind them.', '#e9dfc8'); yield 0.8; },
  moves: {
    // hop them; from the second phase on they stop and come back
    *beams(b) {
      b.attack('beams'); b.play('windup'); b.stop(); const n = 2 + Math.min(2, b.cp()), s = (Math.random() < 0.5 ? 1 : -1) * (0.62 + b.cp() * 0.07), h = b.hz.beams({ origin: b.e.pos, n, yaw: b.yaw() + Math.PI / n, spin: s, len: 40, r0: 1.5, h: 0.92, warn: 1.1, dur: 5.4, dmg: b.L, src: b.e, tag: 'beams' }); yield 1.1; b.play('roar'); yield 2.2;
      if (b.cp() >= 1) { b.play('feint'); h.spin = 0; yield 0.5; h.spin = -s * 1.1; b.play('roar'); } if (b.cp() >= 2) { yield 0.5; b.fan('skull', 7, 0.3, 9, b.L * 0.7); yield 2.3; } else yield 2.6; yield b.rest(0.7);
    },
    *judgment(b) {
      b.attack('judgment'); b.play('summon'); b.stop(); const n = 2 + Math.min(2, b.cp()); let o = b.spot(0, 6), a = Math.random() * 6.283;
      for (let i = 0; i < n; i++) { const q = { x: o.x + Math.sin(a) * (i ? 8 : 6), z: o.z + Math.cos(a) * (i ? 8 : 6) }; b.arena.inside(q, 6); const d = b.tell(i ? 1.35 : 1.75); b.judgment(q.x, q.z, 4.8, d, b.H); yield d; b.play('slam'); o = q; a += 1.9 + Math.random() * 2; yield 0.12; } yield b.rest(0.9);
    },
    *pillars(b) {
      b.attack('pillars'); b.play('summon'); b.chase(); const n = 10 + b.cp() * 3; for (let i = 0; i < n; i++) { const o = b.spot(i % 4 === 3 ? 0 : b.R(0.35, 0.7)); b.disc(o.x, o.z, 2.6, b.tell(0.75), b.L, { tag: 'pillars', onHit: pillarFx(b) }); yield 0.26; } yield b.rest(0.8);
    },
    // even volleys have a gap where you stand, odd ones do not
    *fans(b) {
      b.stop(); const vol = 3 + b.cp(); for (let k = 0; k < vol; k++) { b.attack('fans'); b.play(k % 2 ? 'combo1' : 'shoot'); yield b.tell(k ? 0.38 : 0.6); const y = b.yaw(k % 2 ? 0 : 0.3); if (k % 2) b.fan('needle', 10, 0.26, 15, b.L * 0.75, { yaw: y }); else b.fan('skull', 7, 0.3, 11, b.L * 0.75, { yaw: y }); yield k === 1 ? 0.55 : 0.28; } yield b.rest(0.9);
    },
    *crook(b) {
      yield* b.approach(8.5, 0.9); b.attack('crook'); b.stop(); b.play('sweep'); let d = b.tell(0.72); b.sweep(b.yaw(0.1), 11, 1.45, d, b.H, 'crook'); yield d + 0.05; if (Math.random() < 0.45) { b.play('feint'); yield 0.4; } b.play('combo1'); d = b.tell(0.48); b.sweep(b.yaw(), 11, 1.45, d, b.L, 'crook'); yield d + 0.05; if (b.cp() >= 1) { b.play('combo2'); d = b.tell(0.78); const e = b.e; b.disc(e.pos.x, e.pos.z, 6.5, d / 2, 0); b.sweep(b.yaw(), 13, Math.PI, d, b.L, 'crook'); yield d / 2; b.disc(e.pos.x, e.pos.z, 13, d / 2, 0, { rIn: 11.4 }); b.game.fx?.ring({ x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z }, 13, 0xff3a08, d / 2); yield d / 2; } yield b.rest(0.9);
    },
    *nova(b) { b.attack('nova'); b.stop(); b.play('windup'); const d = b.tell(0.6), e = b.e; b.disc(e.pos.x, e.pos.z, 7, d, b.H, { tag: 'nova', onHit: pillarFx(b) }); yield d; b.fan('needle', 14, 0.4488, 12, b.L * 0.7, { yaw: 0.2 }); yield 0.35; b.wave({ speed: 12 }); yield b.rest(0.9); },
    *blink(b) {
      const n = 1 + Math.min(2, b.cp()); for (let i = 0; i < n; i++) { b.attack('blink'); b.play('jump'); b.stop(); const o = b.spot(0.4, 3), d = b.tell(i ? 0.65 : 0.8); b.disc(o.x, o.z, 6, d, b.H, { tag: 'blink', onHit: (h) => { b.boom(h.x, h.z, h.y - 2, h.r); b.spikes(h, 7, SAND, 2.5); } }); yield d; b.e.pos.x = o.x; b.e.pos.z = o.z; b.play('slam'); yield 0.15; } b.fan('needle', 12, 0.5236, 11, b.L * 0.7); yield b.rest(0.95);
    },
    *litany(b) { b.attack('litany'); b.stop(); b.play('combo1'); let d = b.tell(0.6); yield d; b.fan('skull', 7, 0.3, 11, b.L * 0.75); const o = b.spot(0.4); b.disc(o.x, o.z, 3.4, b.tell(0.7), b.L, { tag: 'pillars', onHit: pillarFx(b) }); yield 0.5; b.wave(); b.play('slam'); yield 0.75; d = b.tell(0.5); const y = b.yaw(0.25); b.face = y; b.play('combo2'); for (let i = -2; i <= 2; i++) b.lane(y + i * 0.42, 2, 30, 2.6, d, b.L, { tag: 'lanes' }); yield d; yield b.rest(1.1); },
    // judgment with beams turning inside it
    *eclipse(b) { b.attack('eclipse'); b.play('enrage'); b.stop(); b.hz.beams({ origin: b.e.pos, n: 2, yaw: b.yaw() + 1.5, spin: 0.55, len: 40, r0: 1.5, h: 0.92, warn: 1.1, dur: 4.2, dmg: b.L, src: b.e, tag: 'beams' }); yield 0.9; let o = b.spot(0, 6); for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, q = { x: o.x + Math.sin(a) * 6, z: o.z + Math.cos(a) * 6 }; b.arena.inside(q, 6); b.judgment(q.x, q.z, 5.4, 1.8, b.H); yield 1.95; o = q; } yield b.rest(1.1); },
  },
};
