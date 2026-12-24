// King Stumpkin teaches: slide through swings, jump the ripples, bait the charge into the thorns.
const ROOT = 0x4a382a, MOSS = 0x4d5236;
const rootFx = (b) => (h) => { const n = Math.round(h.len / 1.3); for (let i = 0; i < n; i++) { const d = h.r0 + i * 1.3, s = (i % 2 ? 1 : -1) * b.R(0.1, 0.6); b.hz.spike(h.x + Math.sin(h.yaw) * d + Math.cos(h.yaw) * s, h.z + Math.cos(h.yaw) * d - Math.sin(h.yaw) * s, h.y, b.R(1.7, 2.7), b.R(0.8, 1.2), i % 3 ? ROOT : MOSS, 0.4, i * 0.008); } };
export const stumpking = {
  cfg: { hp: 8500, speed: 5, near: 3.4, gap: 0.65, L: 19, H: 34 },
  choose(b) {
    if (b.hug > 1.1) return [['pound', 6], ['reaper', 2]]; if (b.far > 1) return [['leap', 4], ['charge', 5], ['roots', 1.5]];
    return [['reaper', 4], ['roots', 3], ['charge', 3], ['leap', 2], ['pound', b.dist() < 7 ? 2 : 0], ...(b.cp() >= 1 ? [['harvest', 3]] : []), ...(b.cp() >= 2 ? [['thornfall', 3]] : [])];
  },
  *onPhase(b) { b.play('summon'); b.minions(['goblin', 'wolfling'], 2 + b.phase, 4); yield 0.4; },
  moves: {
    // swing, backswing, then an overhead that hangs in the air for a beat longer than you want
    *reaper(b) {
      yield* b.approach(6.5); b.attack('reaper'); b.stop(); b.play('sweep'); let y = b.yaw(0.1), d = b.tell(0.7); b.sweep(y, 9, 1.35, d, b.L); yield d + 0.05;
      if (b.cp() >= 1) { b.play('combo1'); d = b.tell(0.5); y = b.yaw(); b.sweep(y, 9, 1.35, d, b.L); yield d + 0.05; }
      b.play('windup'); const hang = Math.random() < 0.5 ? 0.6 : 1.05; if (hang > 1) { b.play('feint'); yield 0.45; } const o = b.spot(0.3); d = b.tell(0.58); b.face = b.yaw(); b.disc(o.x, o.z, 4.3, d, b.H, { tag: 'overhead', onHit: (h) => { b.boom(h.x, h.z, h.y - 2, h.r); b.spikes(h, 7, ROOT, 2); } }); yield d - 0.12; b.play('slam'); yield 0.12;
      if (b.cp() >= 1) b.wave(); yield b.rest(0.95);
    },
    // the second volley fills the gaps the first one left
    *roots(b) {
      b.attack('roots'); b.stop(); const n = b.cp() >= 1 ? 7 : 5, vol = 2 + (b.cp() >= 2 ? 1 : 0), base = b.yaw(0.15), gap = 0.42; b.face = base;
      for (let k = 0; k < vol; k++) { const d = b.tell(k ? 0.62 : 0.8); b.play(k ? 'combo2' : 'slam'); for (let i = 0; i < n; i++) b.lane(base + (i - (n - 1) / 2 + (k % 2 ? 0.5 : 0)) * gap, 2, 25, 2.3, d, b.L, { tag: 'roots', onHit: rootFx(b) }); yield d + 0.05; b.game.shake(0.25); }
      yield b.rest(0.8);
    },
    // hits the thorns if you made him miss at the edge: big stagger
    *charge(b) {
      const n = 1 + b.cp();
      for (let i = 0; i < n; i++) {
        b.attack('charge'); b.play('windup'); b.stop(); if (b.cp() >= 1 && i === n - 1) { b.play('feint'); b.face = b.yaw(); yield 0.42; }
        const h = yield* b.charge(b.yaw(0.28), { delay: b.tell(i ? 0.55 : 0.85) });
        if (h.wall && !h.hit) { b.boom(b.e.pos.x, b.e.pos.z, b.e.pos.y, 5, 0xe9dfc8, 0.7); b.game.actors.bosses.addStagger(0.3, 'wall'); b.play('stagger'); yield 1.5; b.play('rise'); yield 0.3; return; } yield 0.12;
      }
      yield b.rest(0.9);
    },
    *leap(b) {
      b.attack('leap'); const o = b.spot(0.45); yield* b.leap(o.x, o.z, 5.4, b.H); const w = 1 + Math.min(2, b.cp()); for (let i = 0; i < w; i++) { b.wave(); if (i < w - 1) yield [0.62, 0.95][i % 2]; } yield b.rest(0.95);
    },
    // for people who live under his feet: get out, then get back in
    *pound(b) {
      b.attack('pound'); b.stop(); b.play('windup'); const e = b.e, d = b.tell(0.62); b.disc(e.pos.x, e.pos.z, 6.4, d, b.H, { tag: 'pound', onHit: (h) => b.spikes(h, 10, ROOT, 2) }); yield d - 0.1; b.play('slam'); yield 0.1; const d2 = b.tell(0.75); b.disc(e.pos.x, e.pos.z, 14, d2, b.L, { rIn: 6, tag: 'ring', onHit: (h) => { for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, r = b.R(6.5, 13); b.hz.spike(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, h.y, b.R(1.5, 2.6), 1, ROOT, 0.35); } } }); yield d2;
      if (b.cp() >= 2) { const d3 = b.tell(0.6); b.disc(e.pos.x, e.pos.z, 6.4, d3, b.H, { tag: 'pound' }); yield d3; } yield b.rest(0.85);
    },
    // sweep in, lane out, leap: closes on you whichever way you run
    *harvest(b) {
      yield* b.approach(8, 1.2); b.attack('harvest'); b.stop(); let d = b.tell(0.6), y = b.yaw(); b.play('combo1'); b.sweep(y, 9.5, 1.5, d, b.L); yield d + 0.1; d = b.tell(0.5); y = b.yaw(0.2); b.face = y; b.play('combo2'); for (let i = -1; i <= 1; i++) b.lane(y + i * 0.5, 2, 26, 2.6, d, b.L, { tag: 'roots', onHit: rootFx(b) }); yield d + 0.08; const o = b.spot(0.35); yield* b.leap(o.x, o.z, 5.2, b.H, { pre: 0.2, dur: 0.7 }); b.wave(); yield b.rest(1.1);
    },
    *thornfall(b) {
      b.attack('thornfall'); b.play('summon'); b.chase(); for (let i = 0; i < 12; i++) { const o = b.spot(i % 3 === 2 ? 0 : 0.35 + b.R(0, 0.3)); b.disc(o.x, o.z, 2.8, b.tell(0.72), b.L, { tag: 'thornfall', onHit: (h) => { b.boom(h.x, h.z, h.y - 2, h.r, undefined, 0.12); b.spikes(h, 6, ROOT, 3.4); } }); if (i === 6) b.wave({ speed: 11 }); yield 0.3; } yield b.rest(0.9);
    },
  },
};
