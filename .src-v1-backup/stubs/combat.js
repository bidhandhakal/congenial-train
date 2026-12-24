import * as THREE from 'three';
import { ITEMS, WEAPONS, TOMES } from '../data/ids.js';
export function createCombat(game) {
  let t = 0; const pick = (o) => { const k = Object.keys(o); return k[Math.random() * k.length | 0]; };
  const fx = { burst() {}, text() {}, ring() {}, beam() {}, explosion() {}, update() {} }; game.fx = fx;
  const c = { weapons: [], tomes: [], items: new Map(), fx,
    startRun(ch) { c.weapons = [{ id: game.run.char.weapon, level: 1 }]; c.tomes = []; c.items = new Map(); }, clearStage() {}, enterStage() {},
    addXp(n) { const r = game.run; r.xp += n * game.stats.get('xpGain'); while (r.xp >= r.xpNext) { r.xp -= r.xpNext; r.level++; r.xpNext = Math.round(r.xpNext * 1.12 + 3); game.events.emit('levelup', { level: r.level }); c.offerLevelUp(); } },
    addGold(n) { game.run.gold += n; }, spendGold(n) { if (game.run.gold < n) return false; game.run.gold -= n; return true; }, addSilver(n) { game.run.silver += n; },
    offerLevelUp() { const mk = () => { const w = Math.random() < .5, id = pick(w ? WEAPONS : TOMES), d = (w ? WEAPONS : TOMES)[id]; return { kind: w ? 'weapon' : 'tome', id, name: d.name, desc: d.desc || 'Stats go up.', level: 1, isNew: true, rarity: 'common', lines: ['Damage +10%'] }; };
      const s = { title: 'LEVEL UP', kind: 'levelup', offers: [mk(), mk(), mk()], refreshes: 2, banishes: 1, skips: 1, refresh() { if (s.refreshes < 1) return false; s.refreshes--; s.offers = [mk(), mk(), mk()]; return true; }, banish(i) { if (s.banishes < 1) return false; s.banishes--; s.offers[i] = mk(); return true; }, choose(i) { const o = s.offers[i]; (o.kind === 'weapon' ? c.weapons : c.tomes).push({ id: o.id, level: 1 }); }, skip() {} }; game.pushModal(() => game.ui.showOffers(s)); },
    offerShrine() { c.offerLevelUp(); }, rollItem() { return pick(ITEMS); }, grantItem(id, { reveal = false, source = '' } = {}) { c.items.set(id, (c.items.get(id) || 0) + 1); const d = ITEMS[id]; for (const k in d.stat || {}) game.stats.addFlat(k, d.stat[k]); game.events.emit('item:gained', { id }); if (reveal) game.pushModal(() => game.ui.showItem(id, { source })); }, removeItem(id) {},
    drop() {}, magnetAll() {}, areaDamage() {}, dps: () => 0,
    update(dt) { t -= dt; if (t < 0) { t = .4; const e = game.actors.enemies.nearest(game.actors.player.pos, 14); if (e) game.actors.enemies.damage(e, 15, { source: 'bat' }); } } };
  game.events.on('enemy:killed', ({ enemy }) => { if (!game.run) return; c.addXp(enemy.def.xp || 50); c.addGold(1); }); return c;
}
