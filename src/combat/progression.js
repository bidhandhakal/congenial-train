// XP, level-ups, offers (weapons / tomes / stat boons).
import { PAL } from './palette.js';
import { WEAPONS, TOMES, RARITIES, RARITY_ORDER, MAX_WEAPONS, MAX_TOMES } from '../data/ids.js';
import { STAT_DEFS, formatStat } from '../core/stats.js';
import { WEAPON_DOES, STAT_DOES, TOME_DOES, LABEL } from '../data/explain.js';
import { WEAPON_BASE, FMT, BOONS, BOON_NAMES, TOKENS, xpNeed } from './balance.js';
import { newWeapon, rollMods, applyMods } from './weapons.js';
import { rollRarity } from './items.js';
const R = Math.random;
const TOME_DESC = { damage: 'Hit harder. Science.', cooldown: 'Everything, but sooner.', quantity: 'More of whatever you have.', size: 'Bigger is better. Peer reviewed.', precision: 'Try aiming. Just once.', brutality: 'Crits become a legal issue.', velocity: 'Projectiles that skipped breakfast.', duration: 'Effects refuse to leave.', knockback: 'Get off my lawn.', agility: 'Two of them. Use them.', hp: 'More you to love.', regen: 'Heals like a houseplant.', armor: 'Recycled soup cans.', evasion: 'Simply decline to be hit.', shield: 'Do not pop.', thorns: 'Hurt people hurt people.', bloody: 'Through a straw, politely.', luck: 'The universe owes you one.', xp: 'Due tomorrow.', gold: 'Shiny makes happy.', magnet: 'Mine. That too.', cursed: 'Harder enemies, more XP. You were warned.' };
const statLine = (k, add, d) => { const S = STATS(), a = S.get(k); S.flat[k] += d; const b = S.get(k); S.flat[k] -= d; return `${STAT_DEFS[k].name} ${formatStat(k, a)} -> ${formatStat(k, b)}`; };
// one line of numbers for a card: { label, from, to, gain, bad }
const pct = (v) => Math.round(v * 100) + '%', say = (k, v) => STAT_DEFS[k].fmt === 'x' ? pct(v) : formatStat(k, v), sign = (s) => (s[0] === '-' ? '' : '+') + s;
const statRow = (k, d) => { const S = STATS(), a = S.get(k); S.flat[k] += d; const b = S.get(k); S.flat[k] -= d; const f = STAT_DEFS[k].fmt; return { label: LABEL[k] || STAT_DEFS[k].name, from: say(k, a), to: say(k, b), gain: sign(f === 'x' || f === '%' ? pct(b - a) : f === 'n' ? String(Math.round(b) - Math.round(a)) : String(Math.round((b - a) * 10) / 10)), bad: k === 'difficulty' }; };
const upOf = (id, k) => WEAPON_BASE[id].up.find(u => u[0] === k), wLabel = (u, id) => u[3] === 'Fire Rate' ? 'Attacks / sec' : id === 'dice' && u[0] === 'damage' ? 'Damage per dot' : u[3], wNum = (u, v) => FMT[u[4]](v).replace('/s', '');
const modGain = (m) => m.k === 'count' || m.k === 'pierce' ? '+' + (m.to - m.from) : m.k === 'crit' ? '+' + pct(m.to - m.from) : '+' + pct((m.to - m.from) / (m.from || 1));
const weaponRows = (id, mods, isNew) => { if (!isNew) return mods.map(m => { const u = upOf(id, m.k); return { label: wLabel(u, id), from: wNum(u, m.from), to: wNum(u, m.to), gain: modGain(m) }; });
  const ks = ['damage', 'rate', ...mods.map(m => m.k)].filter((k, i, a) => a.indexOf(k) === i && upOf(id, k)); return ks.slice(0, 3).map(k => { const u = upOf(id, k), m = mods.find(x => x.k === k); return { label: wLabel(u, id), to: wNum(u, m ? m.to : WEAPON_BASE[id].base[k]), gain: m ? modGain(m) : '' }; }); };
let STATS = null;

export function createProgression(game, C, fx) {
  STATS = () => game.stats; let banned = new Set(), queued = 0;
  const tok = () => { const r = game.run; for (const k in TOKENS) r[k] ??= TOKENS[k]; return r; };
  const own = (l, id) => l.find(x => x.id === id);

  function candidates(exclude) {
    const out = [], add = (kind, id, w) => { if (!banned.has(kind + id) && !exclude.has(kind + id)) out.push({ kind, id, w }); };
    const wf = C.weapons.length >= MAX_WEAPONS, tf = C.tomes.length >= MAX_TOMES;
    // owned things carry most of the weight; fresh weapons get a push while slots are empty
    for (const id in WEAPONS) { const o = own(C.weapons, id); if (o) add('weapon', id, 4.2); else if (!wf) add('weapon', id, 0.62 + (C.weapons.length < 2 ? 0.25 : 0)); }
    for (const id in TOMES) { const o = own(C.tomes, id); if (o) add('tome', id, 3.4); else if (!tf) add('tome', id, 0.42); }
    return out;
  }
  function makeOffer(c) {
    const rarity = rollRarity(game.stats.get('luck')), m = RARITIES[rarity].mult;
    if (c.kind === 'weapon') {
      const d = WEAPONS[c.id], w = own(C.weapons, c.id); if (w) { const mods = rollMods(w, rarity); return { kind: 'weapon', id: c.id, name: d.name, desc: d.desc, level: w.level + 1, isNew: false, rarity, does: WEAPON_DOES[c.id][0], best: WEAPON_DOES[c.id][1], rows: weaponRows(c.id, mods, false), lines: mods.map(x => x.line), mods }; }
      const f = newWeapon(c.id), mods = rarity === 'common' ? [] : rollMods(f, rarity).slice(0, 2), B = WEAPON_BASE[c.id], show = B.up.filter(u => u[0] === 'damage' || u[0] === 'rate').map(u => `${u[3]} ${FMT[u[4]](B.base[u[0]])}`);
      return { kind: 'weapon', id: c.id, name: d.name, desc: d.desc, level: 1, isNew: true, rarity, slot: [C.weapons.length + 1, MAX_WEAPONS], does: WEAPON_DOES[c.id][0], best: WEAPON_DOES[c.id][1], rows: weaponRows(c.id, mods, true), lines: mods.length ? mods.map(x => x.line) : show, mods };
    }
    const d = TOMES[c.id], t = own(C.tomes, c.id), add = {}; for (const k in d.stat) add[k] = round(d.stat[k] * m);
    return { kind: 'tome', id: c.id, name: d.name, desc: TOME_DESC[c.id], level: (t?.level || 0) + 1, isNew: !t, rarity, slot: [C.tomes.length + 1, MAX_TOMES], does: TOME_DOES[c.id] || STAT_DOES[Object.keys(add)[0]], rows: Object.keys(add).map(k => statRow(k, C.statDelta(k, add[k]))), lines: Object.keys(add).map(k => statLine(k, add[k], C.statDelta(k, add[k]))), add };
  }
  const round = (v) => Math.round(v * 1000) / 1000;
  const FALL = [{ id: 'goldGain', name: 'Bag of Coins', desc: 'You own everything. Have some money.', line: '+60 Gold', what: 'Gold', does: 'You get 60 gold right now.', f: () => C.addGold(60) }, { id: 'regen', name: 'Stale Bread', desc: 'Restores a quarter of your health.', line: 'Heal 25%', what: 'Healed', does: 'Heals a quarter of your health right now.', f: () => game.actors.player.heal(game.stats.get('maxHp') * 0.25) }, { id: 'silverGain', name: 'Grave Silver', desc: 'Silver, technically.', line: '+5 Silver', what: 'Silver', does: 'You get 5 silver to keep after this run.', f: () => C.addSilver(5) }];
  const fallback = (i) => { const f = FALL[i % 3]; return { kind: 'stat', id: f.id, name: f.name, desc: f.desc, level: 1, isNew: false, rarity: 'common', does: f.does, rows: [{ label: f.what, to: f.line.replace(/[^\d+%]/g, '') }], lines: [f.line], apply: f.f }; };
  function rollSet(n = 3) { const ex = new Set(), out = []; for (let i = 0; i < n; i++) { const c = candidates(ex); if (!c.length) { out.push(fallback(i)); continue; } let k = R() * c.reduce((a, b) => a + b.w, 0), pick = c[c.length - 1]; for (const x of c) { k -= x.w; if (k <= 0) { pick = x; break; } } ex.add(pick.kind + pick.id); out.push(makeOffer(pick)); } return out; }
  function boonSet(boost) { const keys = Object.keys(BOONS), out = []; while (out.length < 3) { const k = keys.splice(R() * keys.length | 0, 1)[0], rarity = rollRarity(game.stats.get('luck') + boost * 0.8, Math.min(2, Math.floor(boost))), v = round(BOONS[k] * RARITIES[rarity].mult); out.push({ kind: 'stat', id: k, name: BOON_NAMES[k], desc: 'Lasts for the rest of this run.', level: 1, isNew: false, rarity, does: STAT_DOES[k], rows: [statRow(k, C.statDelta(k, v))], lines: [statLine(k, v, C.statDelta(k, v))], apply: () => C.addStat(k, v) }); } return out; }

  function gainWeapon(id, mods) { let w = own(C.weapons, id); if (!w) { if (C.weapons.length >= MAX_WEAPONS) return null; w = newWeapon(id); for (const m of mods || []) w.s[m.k] += m.to - m.from; C.weapons.push(w); game.events.emit('weapon:added', { id }); } else { applyMods(w, mods || rollMods(w, 'common')); game.events.emit('weapon:upgraded', { id, level: w.level }); } return w; }
  function gainTome(id, add) { let t = own(C.tomes, id); if (!t) { if (C.tomes.length >= MAX_TOMES) return null; t = { id, level: 0 }; C.tomes.push(t); } t.level++; for (const k in add || TOMES[id].stat) C.addStat(k, (add || TOMES[id].stat)[k]); game.events.emit('tome:added', { id, level: t.level }); return t; }

  function makeSet(title, kind, roll) {
    const run = tok(); let done = false;
    const s = { title, kind, offers: roll(3), refreshes: run.refreshes, banishes: kind === 'levelup' ? run.banishes : 0, skips: run.skips,
      refresh() { if (done || s.refreshes < 1) return false; s.refreshes--; if (run.refreshes > 0) run.refreshes--; /* the UI may have added bonus refreshes on top */ s.offers = roll(3); return true; },
      banish(i) { const o = s.offers[i]; if (done || kind !== 'levelup' || run.banishes < 1 || !o || o.kind === 'stat') return false; if (own(o.kind === 'weapon' ? C.weapons : C.tomes, o.id)) return false; s.banishes = --run.banishes; banned.add(o.kind + o.id); const ex = new Set(s.offers.filter((_, j) => j !== i).map(x => x.kind + x.id)), c = candidates(ex); if (c.length) { let k = R() * c.reduce((a, b) => a + b.w, 0), pick = c[c.length - 1]; for (const x of c) { k -= x.w; if (k <= 0) { pick = x; break; } } s.offers[i] = makeOffer(pick); } else s.offers[i] = fallback(i); return true; },
      choose(i) { const o = s.offers[i]; if (done || !o || game.run !== run) return false; done = true; if (o.kind === 'weapon') gainWeapon(o.id, o.mods); else if (o.kind === 'tome') gainTome(o.id, o.add); else o.apply?.(); const p = game.actors.player.pos, c = RARITIES[o.rarity].color; fx.ring(p, 3.2, c, 0.5); fx.burst({ x: p.x, y: p.y + 1, z: p.z }, { color: c, color2: PAL.bone, count: 16, speed: 6, size: 0.22, sprite: fx.SPR.star, gravity: 3 }); return true; },
      skip() { if (done || run.skips < 1) return false; done = true; s.skips = --run.skips; C.addGold(10 + run.level); return true; } };
    return s;
  }
  return {
    gainWeapon, gainTome, makeSet, rollSet, get banned() { return banned; },
    start() { banned = new Set(); queued = 0; const r = game.run; r.xpNext = xpNeed(1); tok(); },
    offerLevelUp() { game.pushModal(() => { const set = makeSet('LEVEL UP', 'levelup', rollSet); return game.ui.showOffers(set); }); },
    offerShrine(boost = 0) { game.pushModal(() => game.ui.showOffers(makeSet('SHRINE BOON', 'shrine', () => boonSet(+boost || 0)))); },
    addXp(n) {
      const r = game.run; if (!r || r.over || !(n > 0)) return; r.xp += n * game.stats.get('xpGain'); let up = 0;
      while (r.xp >= r.xpNext && up < 40) { r.xp -= r.xpNext; r.level++; up++; r.xpNext = xpNeed(r.level); const pl = r.char.perLevel || {}; for (const k in pl) C.addStat(k, pl[k]); game.events.emit('levelup', { level: r.level }); this.offerLevelUp(); }
      if (up) { const p = game.actors.player.pos; fx.ring(p, 4, PAL.cyan, 0.5); fx.lines(p, 2.4, PAL.cyan, 8, 0.35, 0.3); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; fx.p(p.x + Math.cos(a) * 0.9, p.y + 0.1, p.z + Math.sin(a) * 0.9, Math.cos(a) * 0.8, 3 + R() * 4, Math.sin(a) * 0.8, 0.8, PAL.cyan, PAL.bone, fx.SPR.streak, 0.12, 0.04, 0, 1, 1, 0, 4); } fx.text({ x: p.x, y: p.y + 2.2, z: p.z }, 'LEVEL UP', { color: PAL.cyan, size: 1.15, style: 1, rise: 42, life: 1.2, spread: 0 }); }
    },
  };
}
