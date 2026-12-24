// The Unbonkable teaches: rhythm. Nothing lands on the beat you expect, and he stands up again.
const BONE = 0xb8b19c;
const handFx = (b) => (h) => { b.boom(h.x, h.z, h.y - 2, h.r, undefined, 0.35); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.hz.spike(h.x + Math.sin(a) * h.r * 0.8, h.z + Math.cos(a) * h.r * 0.8, h.y, b.R(1.2, 2.2), 0.9, BONE, 0.3); } };
const meteorFx = (b) => (h) => { b.boom(h.x, h.z, h.y - 1.5, h.r, undefined, 0.22); };
export const unbonkable = {
  cfg: { hp: 72000, speed: 5.6, near: 5, gap: 0.6, L: 31, H: 49, float: 0.4 }, second: true,
  choose(b) {
    if (b.form === 2) { if (b.hug > 0.9) return [['scythe', 4], ['rupture', 4]]; if (b.far > 0.8) return [['flurry', 6], ['leap', 2]]; return [['flurry', 4], ['scythe', 3], ['grid', 3], ['spiral', 3], ['hands', 2], ['cataclysm', 3]]; }
    if (b.hug > 0.9) return [['rupture', 5], ['scythe', 4]]; if (b.far > 1) return [['leap', 5], ['skulls', 3], ['meteors', 2]];
    return [['hands', 4], ['rings', 3], ['scythe', 3], ['skulls', 2.5], ['meteors', 2.5], ['leap', 1.5], ...(b.cp() >= 1 ? [['grid', 3]] : []), ...(b.cp() >= 2 ? [['spiral', 2.5]] : [])];
  },
  moves: {
    // the drum: long, short, short, held, short...
    *hands(b) { b.attack('hands'); b.chase(); const n = 4 + b.cp() + (b.form === 2 ? 1 : 0), beat = [0.66, 0.4, 0.4, 0.85, 0.4, 0.4, 0.7]; for (let i = 0; i < n; i++) { b.play(i % 2 ? 'combo2' : 'combo1'); const o = b.spot(i % 3 === 1 ? 0.05 : 0.32); b.disc(o.x, o.z, 4.1, b.tell(i ? 0.6 : 0.75), i === n - 1 ? b.H : b.L, { tag: 'hands', onHit: handFx(b) }); yield beat[i % beat.length]; } yield 0.4; yield b.rest(0.95); },
    *rings(b) { b.attack('rings'); b.play('windup'); b.stop(); const e = b.e, d = b.tell(0.75); b.disc(e.pos.x, e.pos.z, 5, d, b.H, { tag: 'rings' }); yield d; const n = 3 + b.cp(), gaps = [0.95, 0.68, 1.15, 0.68, 0.95]; for (let i = 0; i < n; i++) { b.play('slam'); b.boom(e.pos.x, e.pos.z, e.pos.y, 4, undefined, 0.4); b.wave({ speed: i % 2 ? 15 : 13 }); yield gaps[i % 5]; } yield b.rest(1); },
    // three cuts. One of them is a lie
    *scythe(b) {
      yield* b.approach(9, 1.3); b.attack('scythe'); b.stop(); const lie = 1 + (Math.random() * 2 | 0), n = 3 + (b.form === 2 ? 1 : 0);
      for (let i = 0; i < n; i++) { if (i === lie) { b.play('feint'); b.face = b.yaw(); yield 0.38; } b.play(i % 2 ? 'combo1' : 'sweep'); const d = b.tell(i ? 0.5 : 0.7); b.sweep(b.yaw(0.08), 11.5, 1.4, d, i === n - 1 ? b.H : b.L); yield d + 0.06; } yield b.rest(1);
    },
    *meteors(b) { b.attack('meteors'); b.play('summon'); b.chase(); const n = 13 + b.cp() * 4, p = b.game.actors.player; for (let i = 0; i < n; i++) { const o = i % 2 ? b.spot(b.R(0.4, 0.95)) : { x: p.pos.x + b.R(-11, 11), z: p.pos.z + b.R(-11, 11) }; b.arena.inside(o, 1); const y = b.ground(o.x, o.z, p.pos.y + 2), d = b.tell(1.05), mx = p.aim.x * 13 + p.aim.z * 5, mz = p.aim.z * 13 - p.aim.x * 5; b.disc(o.x, o.z, 3, d, b.L, { tag: 'meteors', onHit: meteorFx(b) }); b.shots.fire('rock', o.x + mx, y + 28, o.z + mz, -mx / d, -28 / d, -mz / d, { life: d, scale: 2.6, harmless: true, src: b.e }); yield 0.25; } yield b.rest(1); },
    // out-turn them or slide through the pack
    *skulls(b) { b.attack('skulls'); b.play('shoot'); b.stop(); yield b.tell(0.6); const n = 4 + b.cp(), e = b.e; for (let i = 0; i < n; i++) { const a = e.yaw + (i - (n - 1) / 2) * 0.55; b.shots.fire('skull', e.pos.x + Math.sin(a) * 3, e.pos.y + 2.4, e.pos.z + Math.cos(a) * 3, Math.sin(a) * 10.5, 0, Math.cos(a) * 10.5, { dmg: b.L * 0.8, src: e, life: 4.4, home: 1.25, scale: 1.6, tag: 'skulls' }); yield 0.12; } b.chase(); yield 1.1; if (b.cp() >= 1) { const o = b.spot(0.35); b.play('slam'); b.disc(o.x, o.z, 4.2, b.tell(0.65), b.H, { tag: 'hands', onHit: handFx(b) }); yield 0.7; } yield b.rest(1); },
    *leap(b) { b.attack('leap'); const o = b.spot(0.4), e = b.e; yield* b.leap(o.x, o.z, 6, b.H, { h: 14, dur: 0.85 }); const d = b.tell(0.72); b.disc(e.pos.x, e.pos.z, 15, d, b.L, { rIn: 5.6, tag: 'ring', onHit: () => b.game.shake(0.3) }); yield d; if (b.cp() >= 1) b.wave(); yield b.rest(1); },
    *rupture(b) { b.attack('rupture'); b.stop(); b.play('windup'); const e = b.e; let d = b.tell(0.6); b.disc(e.pos.x, e.pos.z, 7.5, d, b.H, { tag: 'rupture', onHit: handFx(b) }); yield d; b.play('slam'); d = b.tell(0.68); b.disc(e.pos.x, e.pos.z, 16, d, b.L, { rIn: 7, tag: 'ring' }); yield d + 0.05; b.wave(); yield b.rest(0.95); },
    // stripes, crossed stripes, then the other stripes
    *grid(b) {
      b.attack('grid'); b.play('summon'); b.stop(); const A = b.arena, a0 = Math.random() * 3.1, w = 3.1, step = 6.6; const lay = (yaw, off, d) => { const fx = Math.sin(yaw), fz = Math.cos(yaw), P = b.game.actors.player.pos, s0 = (P.x - A.x) * fz - (P.z - A.z) * fx + off; for (let i = -4; i <= 4; i++) { const s = s0 + i * step; if (Math.abs(s) > A.r - 2) continue; const half = Math.sqrt(A.r * A.r - s * s); b.hz.line({ x: A.x + fz * s - fx * half, z: A.z - fx * s - fz * half, y: b.e.pos.y + 4, yaw, len: half * 2, w, delay: d, dmg: b.L, src: b.e, tag: 'grid', onHit: (h) => { for (let k = 0; k < h.len; k += 3.2) b.hz.spike(h.x + fx * k, h.z + fz * k, h.y, b.R(1.4, 2.4), 0.9, BONE, 0.25); } }); } };
      let d = b.tell(0.95); lay(a0, 0, d); yield d + 0.05; b.play('combo1'); d = b.tell(0.72); lay(a0 + 1.571, 0, d); yield d + 0.05; if (b.cp() >= 2 || b.form === 2) { b.play('combo2'); d = b.tell(0.66); lay(a0 + 0.785, 0, d); yield d; } yield b.rest(0.9);
    },
    *spiral(b) { b.attack('spiral'); b.play('roar'); b.stop(); const s = Math.random() < 0.5 ? 0.6 : -0.6; b.hz.beams({ origin: b.e.pos, n: 3, yaw: b.yaw() + 1, spin: s, len: 40, r0: 2, h: 0.92, warn: 1.1, dur: 4.6, dmg: b.L, src: b.e, tag: 'beams' }); yield 2.6; const o = b.spot(0.3); b.disc(o.x, o.z, 3.8, 0.85, b.L, { tag: 'hands', onHit: handFx(b) }); yield 1.6; b.play('slam'); yield 1.6; yield b.rest(0.8); },
    // form two
    *flurry(b) { b.stop(); const n = 3 + Math.min(2, b.phase + 1); for (let i = 0; i < n; i++) { b.attack('flurry'); if (i === n - 1) { b.play('feint'); b.face = b.yaw(); yield 0.4; } b.play(i % 2 ? 'combo2' : 'combo1'); yield* b.charge(b.yaw(0.18), { len: Math.max(10, b.dist() + 6), w: 3.4, v: 42, delay: b.tell(i ? 0.5 : 0.65), dmg: i === n - 1 ? b.H : b.L, tag: 'flurry', edge: 2 }); yield 0.08; } yield b.rest(1.1); },
    *cataclysm(b) { b.attack('cataclysm'); b.play('enrage'); b.stop(); let o = b.spot(0, 5); for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, q = { x: o.x + Math.sin(a) * 7, z: o.z + Math.cos(a) * 7 }; b.arena.inside(q, 5); const d = b.tell(i ? 1.3 : 1.7); b.judgment(q.x, q.z, 4.8, d, b.H); yield d; b.play('slam'); o = q; if (i === 1) b.wave({ speed: 14 }); yield 0.1; } yield b.rest(1.1); },
  },
};
