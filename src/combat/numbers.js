// Damage numbers: hits are pooled per enemy and flushed at a readable rate, so a screen full of
// ticking auras becomes a few bigger merged numbers instead of confetti.
import { PAL } from './palette.js';
const DOT = { burn: '#c9b48c', poison: '#b9b79a', frost: PAL.ice, thorns: '#c9b48c' };
export const short = (n) => n < 1000 ? String(Math.max(1, Math.round(n))) : n < 1e4 ? (n / 1e3).toFixed(1) + 'K' : n < 1e6 ? Math.round(n / 1e3) + 'K' : n < 1e9 ? (n / 1e6).toFixed(1) + 'M' : (n / 1e9).toFixed(1) + 'B';

export function createNumbers(game, fx) {
  const map = new Map(), pool = []; let clock = 0, recent = 0, avg = 10; // recent ~ numbers per second right now
  const pos = { x: 0, y: 0, z: 0 };
  function show(r) {
    const e = r.e, mega = r.tier >= 3, crit = r.tier > 0; pos.x = e.pos.x; pos.y = e.pos.y + (e.boss ? 2.2 + Math.random() * 1.6 : Math.min(e.height, 3.2) + 0.15); pos.z = e.pos.z; // a boss is taller than the frame: write on its chest
    if (e.boss) { pos.x += (Math.random() - 0.5) * e.radius * 1.6; pos.z += (Math.random() - 0.5) * e.radius * 1.6; }
    const str = short(r.amount) + (mega ? '!' : ''); const big = recent < 7 || r.amount > avg * 1.7; avg += (r.amount - avg) * 0.05; const boost = big ? Math.min(0.5, Math.log10(1 + r.amount / 60) * 0.3) : 0;
    if (mega) fx.text(pos, str, { color: '#ffe9b0', size: 1.4 + boost, style: 2, life: 1, rise: 46, spread: 8 });
    else if (crit) fx.text(pos, str, { color: PAL.gold, size: big ? 1 + boost : 0.8, style: 1, life: 0.75, rise: 36, spread: 24 });
    else fx.text(pos, str, { color: DOT[r.src] || PAL.bone, size: 0.84 + (boost > 0.35 ? 0.3 : 0), style: 0, life: 0.55, rise: 25, spread: 18 });
    recent += 1; r.amount = 0; r.tier = 0; r.next = clock + (recent > 16 ? 1.1 : recent > 9 ? 0.6 : 0.25);
  }
  return {
    // tier: 0 normal, 1 crit, 2 double crit, 3+ mega
    add(e, amount, tier, src) {
      if (!game.settings.damageNumbers || !(amount > 0)) return; let r = map.get(e);
      if (!r) { r = pool.pop() || {}; r.e = e; r.amount = 0; r.tier = 0; r.next = 0; r.src = src; r.idle = 0; map.set(e, r); }
      r.amount += amount; if (tier > r.tier) r.tier = tier; r.src = src; r.idle = 0;
      if (tier >= 3 || !e.alive) { if (recent < 16 || (tier >= 3 && recent < 28)) show(r); else r.amount = 0; }
    },
    update(dt) {
      clock += dt; recent *= Math.exp(-dt * 2.2); let quota = recent > 18 ? 0 : recent > 10 ? 1 : 4;
      for (const [e, r] of map) {
        if (r.amount > 0 && clock >= r.next && quota > 0) { show(r); quota--; }
        r.idle += dt; if (r.idle > 0.8 || !e.alive) { map.delete(e); r.e = null; if (pool.length < 200) pool.push(r); }
      }
    },
    clear() { map.clear(); recent = 0; },
  };
}
