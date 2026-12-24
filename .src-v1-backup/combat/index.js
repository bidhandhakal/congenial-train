// MEGACLONK combat module: weapons, items, progression, pickups and all VFX.
import { WEAPONS, TOMES, ITEMS } from '../data/ids.js';
import { createFx } from './fx.js';
import { createNumbers } from './numbers.js';
import { createDamage } from './damage.js';
import { createWeapons, newWeapon, rollMods, applyMods } from './weapons.js';
import { createPickups } from './pickups.js';
import { createItems, rollRarity } from './items.js';
import { createProgression } from './progression.js';
import { DROPS, MAX_PICKUPS } from './balance.js';
import { createSim } from './sim.js';

export function createCombat(game) {
  const R = Math.random, fx = createFx(game); game.fx = fx;
  const C = { weapons: [], tomes: [], items: new Map(), fx, mult: 1, rage: 0 };
  const numbers = createNumbers(game, fx), D = createDamage(game, C, fx, numbers), W = createWeapons(game, C, fx, D), PK = createPickups(game, C, fx), IT = createItems(game, C, fx, D), PR = createProgression(game, C, fx);

  // every permanent stat gain goes through here so max HP also heals
  C.addStat = (k, v) => { const p = game.actors?.player, b = k === 'maxHp' ? game.stats.get(k) : 0; game.stats.addFlat(k, v); if (k === 'maxHp' && p && !p.dead) { const d = game.stats.get(k) - b; if (d > 0) p.hp += d; else p.hp = Math.min(p.hp, game.stats.get(k)); } };
  C.addXp = (n) => PR.addXp(n);
  C.addGold = (n) => { const r = game.run; if (!r) return 0; const g = n * game.stats.get('goldGain'); r.gold += g; game.events.emit('gold', { amount: g }); return g; };
  C.spendGold = (n) => { const r = game.run; if (!r || r.gold < n) return false; r.gold -= n; game.events.emit('gold', { amount: -n }); return true; };
  C.addSilver = (n) => { if (game.run) game.run.silver += Math.max(1, Math.round(n * game.stats.get('silverGain'))); };
  C.offerLevelUp = () => PR.offerLevelUp(); C.offerShrine = (b) => PR.offerShrine(b);
  C.rollItem = IT.rollItem; C.grantItem = IT.grantItem; C.removeItem = IT.removeItem; C.tryRevive = IT.revive;
  C.drop = PK.drop; C.magnetAll = PK.magnetAll; C.dps = D.dps; C.pickups = PK.list; C.hit = D.hit; C.projectiles = W.live;
  // flat area damage (not scaled by stats). color => also shows an explosion
  C.areaDamage = (pos, radius, amount, { source = 'explosion', kb = 6, color = null, ky = 4 } = {}) => { if (color) fx.explosion(pos, radius, color); return D.aoe(pos.x, pos.y, pos.z, radius, amount, source, kb, ky, 0, 0, null, true); };

  const say = (t, c) => { const p = game.actors.player.pos; fx.text({ x: p.x, y: p.y + 2.3, z: p.z }, t, { color: c, size: 2, style: 1, rise: 60, life: 1.3, spread: 0 }); };
  C.power = (type) => {
    const p = game.actors.player.pos, en = game.actors.enemies;
    if (type === 'magnet') { PK.magnetAll(); fx.ring(p, 20, '#ff5a5a', 0.7); fx.ring(p, 12, '#ffffff', 0.5); say('YOINK', '#ff7a7a'); }
    else if (type === 'rage') { C.rage = 8; fx.ring(p, 6, '#ff3b1f', 0.6); say('RAGE', '#ff4a2a'); game.shake(0.2); }
    else if (type === 'clock') { en.freezeAll?.(5); fx.ring(p, 34, '#7fe9ff', 1); fx.ring(p, 18, '#c8f6ff', 0.8); say('TIME OUT', '#9ff0ff'); }
    else if (type === 'nuke') {
      const x = p.x, z = p.z; fx.explosion({ x, y: p.y + 0.5, z }, 8, '#9dff3a'); fx.ring(p, 42, '#c8ff6a', 1); fx.ring(p, 30, '#ffffff', 0.7); say('KABONK', '#b8ff4a'); game.shake(0.8); game.hitstop(0.1);
      for (const e of [...en.list]) { if (!e.alive) continue; const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.hypot(dx, dz) || 1; if (d > 45) continue; D.raw(e, e.boss ? e.maxHp * 0.04 : e.elite ? e.maxHp * 0.4 : Math.max(e.hp + 1, 50), 'nuke', dx / d, dz / d, 16, 8, 0); }
    }
  };

  // ------------------------------------------------------------------ loot
  const offs = game.events.on('enemy:killed', ({ enemy: e, pos }) => {
    const run = game.run; if (!run) return; const luck = game.stats.get('luck'), xp = e.def.xp || 0; const P = { x: pos.x, y: pos.y, z: pos.z };
    if (e.boss) {
      const s = 1 + (run.stageIndex || 0), curse = run.bossCurses || 0; for (let i = 0; i < 26; i++) PK.drop('xp', P, 8 * s, 2.6); for (let i = 0; i < 26; i++) PK.drop('gold', P, 4 * s, 2.8); for (let i = 0; i < 8 + curse * 4; i++) PK.drop('silver', P, 2 * s, 2.4); for (let i = 0; i < 3; i++) PK.drop('heart', P, 1, 2);
      PK.drop('magnet', P, 1, 2); fx.explosion(P, 7, '#ffd23a'); fx.ring(P, 16, '#ffd23a', 0.9); for (let i = 0; i < 40; i++) { const a = R() * 6.283, v = 4 + R() * 9; fx.p(P.x, P.y + 3, P.z, Math.cos(a) * v, 6 + R() * 9, Math.sin(a) * v, 1.6, ['#ffe14d', '#ff5a8a', '#4de1ff', '#8aff5a'][i & 3], null, i & 1 ? 9 : 0, 0.3, 0.12, 14, 0.7, 1, R() * 6, 9, 0, 1); }
      for (let i = 0; i < 1 + curse; i++) C.grantItem(C.rollItem({ minRarity: 'rare', luck: luck + 0.25 * s }), { reveal: true, source: 'boss' }); return;
    }
    fx.smoke(P.x, P.y + e.height * 0.4, P.z, Math.max(0.5, e.radius), '#d8d2e0', 3, 0.45, 1.4);
    if (e.elite) {
      fx.explosion({ x: P.x, y: P.y + 0.6, z: P.z }, 3, '#ffc02e'); for (let i = 0; i < 6; i++) PK.drop('xp', P, Math.max(2, xp * 3), 1.6); for (let i = 0; i < 9; i++) PK.drop('gold', P, 2 + (run.stageIndex || 0), 1.8); PK.drop('silver', P, 1, 1.4); if (R() < 0.35) PK.drop('heart', P, 1, 1.2);
      if (R() < DROPS.eliteItem + luck * 0.15) C.grantItem(C.rollItem({ minRarity: 'uncommon' }), { reveal: true, source: 'elite' }); return;
    }
    if (xp) PK.drop('xp', P, xp); if (R() < DROPS.gold) PK.drop('gold', P, 1 + (R() * 2 | 0) + (run.stageIndex || 0)); if (R() < DROPS.silver) PK.drop('silver', P, 1);
    if (R() < DROPS.heart * (1 + luck)) PK.drop('heart', P, 1); if (R() < DROPS.special * (1 + luck)) PK.drop(['magnet', 'nuke', 'rage', 'clock'][R() * 4 | 0], P, 1);
  });

  // ------------------------------------------------------------------ lifecycle
  C.startRun = () => { C.weapons = [newWeapon(game.run.char.weapon)]; C.tomes = []; C.items = new Map(); C.rage = 0; C.mult = 1; PR.start(); C.clearStage(); };
  C.enterStage = () => { fx.setGround(game.world); PK.prewarm(); W.prewarm(); };
  C.clearStage = () => { W.clear(); PK.clear(); IT.clear(); numbers.clear(); D.clear(); fx.clear(); };
  C.update = (dt) => {
    if (!game.run) return; D.grid.rebuild(); D.step(dt);
    if (C.rage > 0) { C.rage -= dt; const p = game.actors.player.pos; fx.groundIm(fx.G.aura, p.x, p.y, p.z, 1.5, '#ff2a10', 0.9 * Math.min(1, C.rage), fx.time * 3, 0.6); if (R() < dt * 26) { const a = R() * 6.283; fx.p(p.x + Math.cos(a) * 0.6, p.y + 0.1, p.z + Math.sin(a) * 0.6, 0, 3, 0, 0.5, '#ffb01f', '#e0200a', fx.SPR.flame, 0.42, 0.1, 0, 0, 0.5); } }
    W.update(dt); IT.update(dt); PK.update(dt); numbers.update(dt); fx.update(dt);
  };
  // ------------------------------------------------------------------ debug helpers
  C.debug = {
    give(id, level = 1) {
      if (WEAPONS[id]) { const i = C.weapons.findIndex(w => w.id === id), w = newWeapon(id, 1); while (w.level < level) applyMods(w, rollMods(w, rollRarity(0))); if (i >= 0) C.weapons[i] = w; else C.weapons.push(w); return w; }
      if (TOMES[id]) { for (let i = 0; i < level; i++) { const t = C.tomes.find(x => x.id === id); if (t) { t.level++; for (const k in TOMES[id].stat) C.addStat(k, TOMES[id].stat[k]); } else { C.tomes.push({ id, level: 1 }); for (const k in TOMES[id].stat) C.addStat(k, TOMES[id].stat[k]); } } return true; }
      if (ITEMS[id]) { for (let i = 0; i < level; i++) C.grantItem(id); return true; } return false;
    },
    all(level = 8) { for (const id in WEAPONS) C.debug.give(id, level); },
    PR, D, W, PK, IT, numbers, rollRarity, MAX_PICKUPS,
  };
  Object.assign(C.debug, createSim(game, C)); C.dispose = () => { offs(); D.dispose(); };
  return C;
}
