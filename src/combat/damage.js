// Targeting grid + the one function every weapon hit goes through (crit, multipliers, item procs).
import { PAL } from './palette.js';
import { FOCUS_MULT, SOLO } from './balance.js';
const CELL = 4, W = 64, OFF = 128; // 64x64 cells covering +-128 m

export function createDamage(game, C, fx, numbers) {
  const head = new Int32Array(W * W), next = new Int32Array(2048); let list = [], big = 1;
  const ci = (v) => { const i = (v + OFF) / CELL | 0; return i < 0 ? 0 : i >= W ? W - 1 : i; };
  const grid = {
    rebuild() {
      list = game.actors.enemies.list; head.fill(-1); big = 1; const n = Math.min(list.length, 2048);
      for (let i = 0; i < n; i++) { const e = list[i]; if (!e.alive) continue; if (e.radius > big) big = e.radius; const c = ci(e.pos.z) * W + ci(e.pos.x); next[i] = head[c]; head[c] = i; }
    },
    // fills buf with living enemies whose body circle touches the circle; returns the count
    query(x, z, r, buf) {
      let n = 0; const R = r + big, x0 = ci(x - R), x1 = ci(x + R), z0 = ci(z - R), z1 = ci(z + R);
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) for (let k = head[j * W + i]; k >= 0; k = next[k]) { const e = list[k]; if (!e || !e.alive) continue; const dx = e.pos.x - x, dz = e.pos.z - z, q = r + e.radius; if (dx * dx + dz * dz < q * q) buf[n++] = e; }
      return n;
    },
    nearest(x, z, max, skip) { let b = null, bd = max * max; for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.alive || (skip && skip.includes(e.id))) continue; const dx = e.pos.x - x, dz = e.pos.z - z; let d = dx * dx + dz * dz; if (e.boss) d = Math.max(0, Math.sqrt(d) - e.radius) ** 2; if (d < bd) { bd = d; b = e; } } return b; }, // bosses count from their edge
    // up to n nearest enemies, sorted, into buf
    closest(x, z, max, n, buf) {
      let c = 0; const m2 = max * max;
      for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.alive) continue; const dx = e.pos.x - x, dz = e.pos.z - z; let d = dx * dx + dz * dz; if (e.boss) d = Math.max(0, Math.sqrt(d) - e.radius) ** 2; if (d > m2 || (c === n && d >= buf[c - 1]._d)) continue; e._d = d; let k = c < n ? c++ : c - 1; while (k > 0 && buf[k - 1]._d > d) { buf[k] = buf[k - 1]; k--; } buf[k] = e; }
      return c;
    },
  };
  const O = { crit: false, mega: false, kx: 0, kz: 0, ky: 0, source: '' }, chain = [], aoeBufs = [[], [], [], []]; let depth = 0; const solo = {};
  let tier = 0, zaps = 0, leech = 0, leechCap = 0; const window5 = new Float32Array(5); let wi = 0, wt = 0;

  // deal `amount` with no scaling or procs
  function raw(e, amount, src, dx = 0, dz = 0, kb = 0, ky = 0, t = 0) {
    if (!e.alive || !(amount > 0)) return 0;
    tier = t; O.crit = t > 0; O.mega = t >= 3; O.source = src; O.kx = dx * kb; O.kz = dz * kb; O.ky = ky; const d = game.actors.enemies.damage(e, amount, O); tier = 0; return d || 0;
  }
  // full weapon hit. (dx,dz) unit push direction, proc = chance multiplier for on-hit effects (fast tickers < 1)
  function hit(e, base, src, dx = 0, dz = 0, kb = 0, ky = 0, critBonus = 0, proc = 1, sure = false) {
    if (!e.alive) return 0; const S = game.stats, I = C.eff;
    let amt = base * C.mult * (e.elite || e.boss ? S.get('eliteDamage') : 1); if (e.boss || C.few) amt *= solo[src] || 1; const cc = S.get('critChance') + critBonus; let t = Math.floor(cc); if (Math.random() < cc - t) t++;
    let show = Math.min(t, 2); if (sure) { t++; show = 3; }
    if (t > 0) amt *= S.get('critDamage') * t * (sure ? 1.5 : 1);
    if (e._mark > game.time && e._markId === e.id) amt *= 1 + 0.4 * (I.get('thinblade') || 0);
    const kb1 = I.get('bonedice'); if (kb1) { const r = Math.random() * 6; if (r < 1) return 0; if (r > 5) { amt *= 2 + kb1; show = Math.max(show, 2); } }
    if (e.boss && C.react?.broken === e) amt *= 1 + 0.5 * (I.get('saltcircle') || 0);
    const mb = I.get('megabat'); if (mb && Math.random() < 0.03 * mb * proc) { amt *= 15; show = 3; game.hitstop(0.07); game.shake(0.3); fx.text(e.pos, 'THE LAST WORD', { color: PAL.gold, size: 1.1, style: 2, rise: 74, life: 1.1 }); }
    const k = S.get('knockback'); const dealt = raw(e, amt, src, dx, dz, kb * k, ky * Math.min(2, k), show);
    // --- on-hit items
    if (proc > 0) {
      const ls = S.get('lifesteal'); if (ls > 0) leech += ls * proc * (t > 0 ? 2 : 1);
      if (e.alive) {
        let n; const en = game.actors.enemies;
        if ((n = I.get('hotsauce')) && Math.random() < 0.12 * n * proc) en.applyStatus(e, 'burn', 3, Math.max(2, base * 0.35 * C.mult));
        if ((n = I.get('icecube')) && !e.boss && Math.random() < 0.07 * n * proc) { en.applyStatus(e, 'freeze', 1.2, 1); fx.p(e.pos.x, e.pos.y + e.height, e.pos.z, 0, 1, 0, 0.5, PAL.bone, PAL.ice, fx.SPR.flake, 0.5, 0.3, 0, 0, 0.8, 0, 3); }
        if ((n = I.get('gluestick'))) en.applyStatus(e, 'slow', 1.5, Math.min(0.6, 0.17 + 0.08 * n));
        if ((n = I.get('executioner')) && !e.boss && e.hp / e.maxHp < Math.min(0.3, 0.06 + 0.06 * n)) { const hp = e.hp; fx.hit(e.pos.x, e.pos.y + e.height * 0.6, e.pos.z, dx, dz, PAL.gold, 1.4, 6); raw(e, hp + 1, 'executioner', dx, dz, 8, 4, 0); }
      }
      let n; if (t > 0 && (n = I.get('teslacoil')) && zaps < 5) { zaps++; zap(e, amt * 0.4, 1 + Math.round(n)); }
    }
    return dealt;
  }
  function zap(from, amount, n) {
    const m = grid.query(from.pos.x, from.pos.z, 7, chain); let c = 0, a = from;
    for (let i = 0; i < m && c < n; i++) { const e = chain[i]; if (e === from || !e.alive) continue; c++; P1.x = a.pos.x; P1.y = a.pos.y + a.height * 0.6; P1.z = a.pos.z; P2.x = e.pos.x; P2.y = e.pos.y + e.height * 0.6; P2.z = e.pos.z; fx.bolt(P1, P2, PAL.gold, 0.13, 0.18, 0); raw(e, amount, 'teslacoil', 0, 0, 0, 0, 0); a = e; }
  }
  const P1 = { x: 0, y: 0, z: 0 }, P2 = { x: 0, y: 0, z: 0 };
  // everything in a cylinder-ish blast. onHit(e) runs for survivors
  function aoe(x, y, z, r, base, src, kb = 0, ky = 0, crit = 0, proc = 1, onHit = null, noScale = false, skip = null) {
    if (depth > 3) return 0; const aoeBuf = aoeBufs[depth++], n = grid.query(x, z, r, aoeBuf); let c = 0; 
    for (let i = 0; i < n; i++) { const e = aoeBuf[i]; if (e === skip || !e.alive || e.pos.y > y + r + 1.2 || e.pos.y + e.height < y - r - 1.2) continue; let dx = e.pos.x - x, dz = e.pos.z - z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; c++;
      if (noScale) raw(e, base, src, dx, dz, kb, ky); else hit(e, base, src, dx, dz, kb, ky, crit, proc); if (onHit && e.alive) onHit(e, dx, dz); }
    depth--; return c;
  }
  const offs = [
    game.events.on('enemy:damaged', ({ enemy, amount, source, mega, crit }) => {
      const run = game.run; if (!run) return; const amt = Math.min(amount, Math.max(0, enemy.hp) + amount); window5[wi] += amt; if (!C.actorsTrackDamage) run.damageBy[source] = (run.damageBy[source] || 0) + amt;
      numbers.add(enemy, amount, mega ? 3 : tier || (crit ? 1 : 0), source);
    }),
  ];
  return {
    grid, hit, raw, aoe, dispose() { offs.forEach(f => f()); },
    // conditional damage multipliers, recomputed once per step
    step(dt) {
      zaps = 0; depth = 0; const S = game.stats, I = C.eff, pl = game.actors.player; let m = S.get('damage'), n;
      // C.prey: the boss, or whoever is left when hardly anyone is. Weapons that live off crowds change their habits for it.
      let c = 0, near = null, nd = 1e9, boss = null; for (const e of list) { if (!e.alive) continue; const dx = e.pos.x - pl.pos.x, dz = e.pos.z - pl.pos.z, d = dx * dx + dz * dz; if (d > 784) continue; if (e.boss) boss = e; if (d < 256) c++; if (d < nd) { nd = d; near = e; } }
      for (const w of C.weapons) { const q = SOLO[w.id]; solo[w.id] = q ? q[0] * w.level ** q[1] : 1; } C.few = c <= 2 && !!near; C.prey = boss || (C.few ? near : null);
      if ((n = I.get('rubberduck')) && !pl.grounded) m *= 1 + 0.2 * n;
      if ((n = I.get('skateboard')) && (pl.sliding || pl.speed > 12.5)) m *= 1 + 0.3 * n;
      if ((n = I.get('angrynote')) && pl.hp < S.get('maxHp') * 0.4) m *= 1 + 0.4 * n;
      if ((n = I.get('goldtoilet'))) m *= 1 + 0.01 * n * Math.min(150, Math.floor(game.run.gold / 25));
      if ((n = I.get('redthread'))) m *= 1 + n * Math.min(0.32, 0.04 * Math.floor((C.react?.unhurt || 0) / 5));
      if (C.rage > 0) m *= 2; if (game.focusT > 0) m *= FOCUS_MULT; C.mult = m;
      leechCap = Math.min(2, leechCap + dt * (0.4 + 8 * S.get('lifesteal'))); // hp per second lifesteal may give back
      if (leech >= 1) { const h = Math.min(Math.floor(leech), Math.floor(leechCap)); if (h > 0) { pl.heal(h); leechCap -= h; } leech = Math.min(leech - h, 3); }
      wt += dt; if (wt >= 1) { wt -= 1; wi = (wi + 1) % 5; window5[wi] = 0; }
    },
    dps: () => (window5.reduce((a, b) => a + b, 0) - window5[wi]) / 4,
    clear() { head.fill(-1); list = []; C.prey = null; C.few = false; leech = 0; window5.fill(0); },
  };
}
