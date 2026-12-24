// Items: rolling, granting/removing and the kill/death hooks. (On-hit hooks live in damage.js, next to crits.)
import { PAL } from './palette.js';
import './extra.js';
import { stackValue, stacks } from './balance.js';
import { ITEMS, RARITIES, RARITY_ORDER } from '../data/ids.js';
const byRarity = {}; for (const id in ITEMS) (byRarity[ITEMS[id].rarity] ??= []).push(id);
const R = Math.random;
// luck shifts weight up the ladder: each tier is worth (1+luck)^tier more
export function rollRarity(luck = 0, min = 0, rng = R) { const w = RARITY_ORDER.map((r, i) => i < min ? 0 : RARITIES[r].weight * Math.pow(1 + Math.max(0, luck), i)); let k = rng() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { k -= w[i]; if (w[i] > 0 && k <= 0) return RARITY_ORDER[i]; } return 'legendary'; }

export function createItems(game, C, fx, D) {
  const blasts = []; // delayed dynamite pops, so chains ripple outwards
  // n = which copy this is; later copies are worth less, and removing gives back exactly what that copy gave
  const st = (id, sign, n) => { const d = ITEMS[id].stat, v = stackValue(n); if (d) for (const k in d) C.addStat(k, d[k] * sign * (k === 'extraJumps' ? 1 : v)); if (id === 'crackedmirror') { const b = game.stats.get('maxHp'), p = game.actors.player; game.stats.addPct('maxHp', sign * (0.7 ** n - 0.7 ** (n - 1))); const a = game.stats.get('maxHp'); p.hp = a > b ? p.hp + a - b : Math.min(p.hp, a); } };
  const sync = (id) => { const n = C.items.get(id) || 0; if (n) C.eff.set(id, stacks(n)); else C.eff.delete(id); if (id === 'inkboots') C.react?.charges(); };
  const offs = [
    game.events.on('enemy:killed', ({ enemy, pos }) => {
      if (!game.run) return; const I = C.eff; let n;
      if ((n = I.get('soulvac'))) C.addStat('damage', 0.0005 * n);
      if ((n = I.get('burger')) && R() < 0.02 * n) C.drop('heart', pos, 1);
      if ((n = I.get('dynamite')) && R() < 0.1 * n && blasts.length < 40) blasts.push({ t: 0.09 + R() * 0.08, x: pos.x, y: pos.y, z: pos.z, n, hp: enemy.maxHp });
    }),
    // cheating death: works whether the actors module checks hp after the event or lets it hit 0
    game.events.on('player:damaged', () => { const p = game.actors.player; if (p.hp <= 0 && !p.dead) revive(); }),
  ];
  function revive() {
    const n = C.items.get('phoenix'), p = game.actors.player; if (!n || !game.run) return false;
    removeItem('phoenix'); if (p.hp < 0) p.hp = 0; p.revive?.(0.6); p.dead = false; p.hp = Math.max(p.hp, game.stats.get('maxHp') * 0.6); if (typeof p.invuln === 'number') p.invuln = Math.max(p.invuln, 2.5);
    const pos = { x: p.pos.x, y: p.pos.y + 0.5, z: p.pos.z }; fx.explosion(pos, 9, PAL.gold); fx.ring(p.pos, 13, PAL.gold, 0.7); fx.burst(pos, { color: PAL.gold, color2: PAL.deep, count: 40, speed: 13, size: 0.42, life: 0.9, gravity: -2, sprite: fx.SPR.flame }); fx.text(pos, 'NOT TODAY', { color: PAL.gold, size: 1.3, style: 2, rise: 56, life: 1.5 });
    game.shake(0.6); game.hitstop(0.1); D.aoe(pos.x, pos.y, pos.z, 13, 120 + 12 * game.run.level, 'phoenix', 22, 9, 0, 0); game.events.emit('player:revive', {}); game.toast('Rotisserie Phoenix: back from the bread.', PAL.gold); return true;
  }
  function grantItem(id, { reveal = false, source = '' } = {}) {
    if (!ITEMS[id] || !game.run) return null; const c = (C.items.get(id) || 0) + 1; C.items.set(id, c); sync(id); st(id, 1, c); game.events.emit('item:gained', { id });
    if (reveal) game.pushModal(() => game.ui.showItem(id, { source })); return id;
  }
  function removeItem(id) { const n = C.items.get(id) || 0; if (!n) return false; if (n === 1) C.items.delete(id); else C.items.set(id, n - 1); sync(id); st(id, -1, n); game.events.emit('item:lost', { id }); return true; }
  return {
    grantItem, removeItem, revive, blasts,
    // luck: total luck to roll with (defaults to the player's)
    rollItem({ minRarity = 'common', luck = game.stats.get('luck') } = {}) { const min = Math.max(0, typeof minRarity === 'number' ? minRarity : RARITY_ORDER.indexOf(minRarity)); const pool = byRarity[rollRarity(luck, min)]; return pool[R() * pool.length | 0]; },
    update(dt) { for (let i = blasts.length - 1; i >= 0; i--) { const b = blasts[i]; if ((b.t -= dt) > 0) continue; blasts[i] = blasts[blasts.length - 1]; blasts.pop(); fx.explosion({ x: b.x, y: b.y + 0.4, z: b.z }, 2.6, PAL.bone); for (let k = 0; k < 7; k++) fx.p(b.x, b.y + 0.6, b.z, (R() - 0.5) * 11, 4 + R() * 5, (R() - 0.5) * 11, 0.9, k & 1 ? PAL.gold : PAL.bone, null, 0, 0.17, 0.08, 9, 1.5, 1, R() * 6, 12, 0, 1); D.aoe(b.x, b.y + 0.4, b.z, 2.6, 16 + 1.6 * game.run.level + b.hp * 0.1, 'dynamite', 7, 4, 0, 0); } },
    clear() { blasts.length = 0; },
  };
}
