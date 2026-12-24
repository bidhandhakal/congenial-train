// Meta progression: persistent save, permanent shop, quests, codex. Survives blocked localStorage.
import { CHARACTERS, STAGES, ITEMS, WEAPONS, TOMES, ENEMIES, BOSSES } from '../data/ids.js';
const KEY = 'megaclonk.save.v1';
const fresh = () => ({ v: 1, silver: 0, silverTotal: 0, unlocked: Object.keys(CHARACTERS).filter(k => !CHARACTERS[k].cost), tier: 1, shop: {}, quests: {}, seen: { weapon: {}, tome: {}, item: {}, enemy: {}, boss: {} }, tot: {}, best: {}, wins: {}, lastChar: 'grubb', lastTier: 1, settings: {}, rec: { stage: 0, boss: {} } });

// Permanent upgrades (ids and prices are save-compatible with v1). add: applied through stats.addFlat on run start
export const SHOP = {
  damage: { name: 'Whetstone', stat: 'damage', add: 0.05, cost: 60, unit: '+5% Damage', joke: 'You will not live to wear it out.' },
  maxHp: { name: 'Second Stomach', stat: 'maxHp', add: 10, cost: 40, unit: '+10 Max HP', joke: 'It belonged to someone braver.' },
  regen: { name: 'Clean Bandages', stat: 'regen', add: 0.2, cost: 45, unit: '+0.2 HP/s', joke: 'Clean is a strong word.' },
  armor: { name: 'Coffin Lid', stat: 'armor', add: 0.02, cost: 55, unit: '+2% Armor', joke: 'Worn early, for practice.' },
  moveSpeed: { name: 'Dead Man\u2019s Shoes', stat: 'moveSpeed', add: 0.03, cost: 45, unit: '+3% Move Speed', joke: 'He was not using them. Clearly.' },
  attackSpeed: { name: 'Bad Dreams', stat: 'attackSpeed', add: 0.03, cost: 65, unit: '+3% Attack Speed', joke: 'You sleep less. You swing more.' },
  critChance: { name: 'Glass Eye', stat: 'critChance', add: 0.02, cost: 55, unit: '+2% Crit Chance', joke: 'It sees where things are soft.' },
  pickupRange: { name: 'Long Fingers', stat: 'pickupRange', add: 0.5, cost: 30, unit: '+0.5 Pickup Range', joke: 'They are not all yours.' },
  xpGain: { name: 'Last Words', stat: 'xpGain', add: 0.04, cost: 60, unit: '+4% XP', joke: 'Everyone teaches you something, once.' },
  luck: { name: 'Coffin Nail', stat: 'luck', add: 0.04, cost: 70, unit: '+4% Luck', joke: 'Lucky, for whoever is outside.' },
  silverGain: { name: 'Coins for the Eyes', stat: 'silverGain', add: 0.08, cost: 50, unit: '+8% Silver', joke: 'You took them back.' },
  refreshes: { name: 'Marked Deck', icon: 'refresh', add: 1, cost: 120, unit: '+1 Refresh per run', joke: 'One more redeal per run.' },
};
export const SHOP_RANKS = 5, RANK_COST = [1, 2, 3.5, 6, 10];
export const shopCost = (id, rank) => Math.round(SHOP[id].cost * RANK_COST[rank] / 5) * 5;

const T = (k) => (s) => s.tot[k] || 0, B = (k) => (s) => s.best[k] || 0;
export const QUESTS = [
  { id: 'first', name: 'First Blood', desc: 'Kill something. Anything.', goal: 1, val: T('kills'), silver: 10, icon: 'enemy' },
  { id: 'die', name: 'Proof of Concept', desc: 'Die.', goal: 1, val: T('deaths'), silver: 15, icon: 'kills' },
  { id: 'kill500', name: 'Gravedigger\u2019s Boy', desc: 'Kill 500 in total.', goal: 500, val: T('kills'), silver: 40, icon: 'kills' },
  { id: 'kill5k', name: 'Gravedigger', desc: 'Kill 5,000 in total.', goal: 5000, val: T('kills'), silver: 150, icon: 'kills' },
  { id: 'kill25k', name: 'Landscape Gardener', desc: 'Kill 25,000 in total.', goal: 25000, val: T('kills'), silver: 500, icon: 'boss' },
  { id: 'run400', name: 'Busy Evening', desc: 'Kill 400 in one run.', goal: 400, val: B('kills'), silver: 60, icon: 'challenge' },
  { id: 'run1500', name: 'Overtime, Unpaid', desc: 'Kill 1,500 in one run.', goal: 1500, val: B('kills'), silver: 200, icon: 'challenge' },
  { id: 'lv10', name: 'Not Dead Yet', desc: 'Reach level 10.', goal: 10, val: B('level'), silver: 25, icon: 'xp' },
  { id: 'lv25', name: 'Still Not Dead', desc: 'Reach level 25.', goal: 25, val: B('level'), silver: 90, icon: 'xp' },
  { id: 'lv40', name: 'Now You Are Showing Off', desc: 'Reach level 40.', goal: 40, val: B('level'), silver: 220, icon: 'xp' },
  { id: 'chest15', name: 'Grave Goods', desc: 'Open 15 chests.', goal: 15, val: T('chests'), silver: 40, icon: 'chest' },
  { id: 'chest100', name: 'Tomb Raider, Lowercase', desc: 'Open 100 chests.', goal: 100, val: T('chests'), silver: 180, icon: 'freechest' },
  { id: 'pots', name: 'Bad Guest', desc: 'Smash 40 pots.', goal: 40, val: T('pots'), silver: 35, icon: 'pot' },
  { id: 'jump', name: 'Restless Legs', desc: 'Jump 500 times.', goal: 500, val: T('jumps'), silver: 40, icon: 'stat:extraJumps' },
  { id: 'slide', name: 'Low Company', desc: 'Slide 100 times.', goal: 100, val: T('slides'), silver: 40, icon: 'skateboard' },
  { id: 'gold400', name: 'Cannot Take It With You', desc: 'Hold 400 gold at once.', goal: 400, val: B('gold'), silver: 70, icon: 'gold' },
  { id: 'legend', name: 'Gilded', desc: 'Find a Legendary relic.', goal: 1, val: T('legendary'), silver: 80, icon: 'goldtoilet' },
  { id: 'weap4', name: 'No Hands Left', desc: 'Carry 4 weapons at once.', goal: 4, val: B('weapons'), silver: 40, icon: 'weapon' },
  { id: 'untouch', name: 'Personal Space', desc: 'Go 120 seconds without being hit.', goal: 120, val: B('noHit'), silver: 80, icon: 'stat:evasion' },
  { id: 'swarm60', name: 'Past Closing Time', desc: 'Last 60 seconds in a Final Swarm.', goal: 60, val: B('swarm'), silver: 110, icon: 'clock' },
  { id: 'boss1', name: 'Regicide, Botanical', desc: 'Kill the Hollow King.', goal: 1, val: (s) => s.seen.boss.stumpking || 0, silver: 80, icon: 'boss' },
  { id: 'boss2', name: 'Pyramid Scheme', desc: 'Kill the Pharaoh of Ash.', goal: 1, val: (s) => s.seen.boss.pharaoh || 0, silver: 160, icon: 'boss' },
  { id: 'boss3', name: 'He Has Now', desc: 'Kill the Undying.', goal: 1, val: (s) => s.seen.boss.unbonkable || 0, silver: 350, icon: 'trophy' },
  { id: 'perfect25', name: 'Thread the Needle', desc: 'Perfect-dodge 25 attacks.', goal: 25, val: T('perfects'), silver: 60, icon: 'perfect' },
  { id: 'perfect8', name: 'Untouchable, Briefly', desc: 'Perfect-dodge 8 attacks in one run.', goal: 8, val: B('perfects'), silver: 90, icon: 'perfect' },
  { id: 'stagger3', name: 'Timber', desc: 'Stagger bosses 3 times.', goal: 3, val: T('staggers'), silver: 70, icon: 'stagger' },
  { id: 'kick100', name: 'Footwork', desc: 'Kick 100 bodies while sliding.', goal: 100, val: T('kicks'), silver: 50, icon: 'slide' },
  { id: 'win3', name: 'Three Coffins, Empty', desc: 'Finish with 3 different fools.', goal: 3, val: (s) => Object.keys(s.wins).length, silver: 400, icon: 'trophy' },
];

export class Save {
  constructor() {
    this.mem = null; this.dirty = false; this.d = fresh();
    let raw = null; try { raw = localStorage.getItem(KEY); this.persistent = true; } catch { this.persistent = false; }
    if (raw) try { this.merge(JSON.parse(raw)); } catch (e) { console.warn('[save] unreadable, starting fresh'); }
  }
  merge(o) {
    if (!o || typeof o !== 'object') return; const f = this.d, num = (v, d, lo = 0, hi = 1e9) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d, obj = (v) => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    f.silver = Math.floor(num(o.silver, 0)); f.silverTotal = Math.floor(num(o.silverTotal, 0)); f.tier = num(o.tier, 1, 1, 3) | 0; if (Array.isArray(o.unlocked)) f.unlocked = [...new Set([...f.unlocked, ...o.unlocked.filter(k => CHARACTERS[k])])];
    for (const k in SHOP) { const r = num(obj(o.shop)[k], 0, 0, SHOP_RANKS) | 0; if (r) f.shop[k] = r; }
    for (const q of QUESTS) if (obj(o.quests)[q.id]) f.quests[q.id] = o.quests[q.id] === 2 ? 2 : 1;
    for (const [k, src] of [['weapon', WEAPONS], ['tome', TOMES], ['item', ITEMS], ['enemy', ENEMIES], ['boss', BOSSES]]) for (const id in obj(obj(o.seen)[k])) if (src[id]) f.seen[k][id] = num(o.seen[k][id], 1);
    for (const k of ['tot', 'best']) for (const id in obj(o[k])) f[k][id] = num(o[k][id], 0); for (const id in obj(o.wins)) if (CHARACTERS[id]) f.wins[id] = num(o.wins[id], 1);
    if (f.unlocked.includes(o.lastChar)) f.lastChar = o.lastChar; f.lastTier = num(o.lastTier, 1, 1, f.tier) | 0; f.settings = obj(o.settings);
    f.rec.stage = num(obj(o.rec).stage, 0, 0, 3) | 0; for (const id in obj(obj(o.rec).boss)) if (BOSSES[id]) f.rec.boss[id] = num(o.rec.boss[id], 1, 0, 2); // absent in v1 saves
  }
  mark() { this.dirty = true; }
  flush(force) { if (!this.dirty && !force) return; this.dirty = false; const s = JSON.stringify(this.d); this.mem = s; try { localStorage.setItem(KEY, s); this.persistent = true; } catch { this.persistent = false; } }
  reset() { const st = this.d.settings; this.d = fresh(); this.d.settings = st; this.flush(true); }
  spend(n) { if (this.d.silver < n) return false; this.d.silver -= n; this.flush(true); return true; }
  earn(n) { n = Math.floor(n); if (n > 0) { this.d.silver += n; this.d.silverTotal += n; } this.dirty = true; }
}

export function createMeta(game, save) {
  const ev = game.events, on = (n, f) => ev.on(n, f), D = () => save.d; let noHit = 0, swarmT = 0, checkT = 0, flushT = 0, onDone = () => {};
  const tot = (k, n = 1) => { D().tot[k] = (D().tot[k] || 0) + n; save.mark(); }, best = (k, v) => { if (v > (D().best[k] || 0)) { D().best[k] = v; save.mark(); } };
  const seen = (kind, id, n = 0) => { const m = D().seen[kind]; if (!m) return; if (m[id] === undefined) { m[id] = 0; save.mark(); } if (n) { m[id] += n; save.mark(); } };
  on('enemy:killed', ({ enemy }) => { tot('kills'); if (enemy?.type) seen(enemy.boss ? 'boss' : 'enemy', enemy.type, 1); if (enemy?.elite) tot('elites'); });
  on('weapon:added', ({ id }) => seen('weapon', id, 1)); on('tome:added', ({ id }) => seen('tome', id, 1));
  on('item:gained', ({ id }) => { seen('item', id, 1); if (ITEMS[id]?.rarity === 'legendary') tot('legendary'); });
  on('player:jump', () => tot('jumps')); on('player:slide', ({ on: o }) => { if (o !== false) tot('slides'); });
  on('interact', ({ type }) => { if (type === 'pot') tot('pots'); }); on('chest:open', () => tot('chests'));
  on('player:damaged', () => { noHit = 0; }); on('player:died', () => tot('deaths')); on('boss:spawn', ({ boss }) => seen('boss', boss.type)); on('boss:dead', ({ boss }) => { D().rec.boss[boss.type] = 0; save.mark(); });
  on('player:perfect', () => { tot('perfects'); if (game.run) best('perfects', game.run._perfects = (game.run._perfects || 0) + 1); }); on('boss:stagger', ({ on: o }) => { if (o) tot('staggers'); }); on('player:kick', ({ count = 1 }) => tot('kicks', count));
  on('run:start', () => {
    noHit = swarmT = 0; const st = game.stats, sh = D().shop;
    for (const k in sh) { const u = SHOP[k]; if (u?.stat && sh[k]) st.addFlat(u.stat, u.add * sh[k]); }
    const n = sh.refreshes || 0, c = game.combat; if (n) { game.run.bonusRefreshes = n; if (typeof c?.addRefreshes === 'function') c.addRefreshes(n); else if (typeof c?.refreshes === 'number') c.refreshes += n; else if (typeof game.run.refreshes === 'number') game.run.refreshes += n; else game.run._uiRefreshes = n; }
    const p = game.actors?.player; if (p) { p.hp = st.get('maxHp'); p.shield = Math.max(p.shield || 0, st.get('shield')); }
    tot('runs'); for (const w of c?.weapons || []) seen('weapon', w.id, 1);
  });
  const bank = (run) => { // exactly once per run, whichever way it ends
    if (!run || run._banked) return 0; run._banked = true; const n = Math.floor(run.silver || 0); save.earn(n);
    run._prev = { stage: D().rec.stage, boss: { ...D().rec.boss }, time: D().best.time || 0 }; const bl = run._bossLeft; if (bl) { const v = bl.left + (bl.form === 2 ? 0 : 1); D().rec.boss[bl.id] = Math.min(D().rec.boss[bl.id] ?? 2, v); } D().rec.stage = Math.max(D().rec.stage, run.stageIndex + 1);
    best('level', run.level); best('kills', run.kills); best('time', Math.floor(run.time)); tot('time', run.time);
    if (run.victory) { D().wins[run.charId] = (D().wins[run.charId] || 0) + 1; if (run.tier >= D().tier && D().tier < 3) { D().tier = run.tier + 1; run._newTier = D().tier; } }
    check(); save.flush(true); return n;
  };
  on('run:end', ({ run }) => bank(run));
  function check() { for (const q of QUESTS) if (!D().quests[q.id] && q.val(D()) >= q.goal) { D().quests[q.id] = 1; save.mark(); onDone(q); } }
  addEventListener('pagehide', () => save.flush());
  return {
    save, bank, check, set onQuest(f) { onDone = f; },
    claim(q) { if (D().quests[q.id] !== 1) return false; D().quests[q.id] = 2; save.earn(q.silver); save.flush(true); return true; },
    claimable: () => QUESTS.filter(q => D().quests[q.id] === 1).length,
    buyRank(id) { const r = D().shop[id] || 0; if (r >= SHOP_RANKS || !save.spend(shopCost(id, r))) return false; D().shop[id] = r + 1; save.flush(true); return true; },
    refundAll() { let n = 0; for (const id in D().shop) for (let i = 0; i < D().shop[id]; i++) n += shopCost(id, i); D().shop = {}; D().silver += n; save.flush(true); return n; },
    unlock(id) { const c = CHARACTERS[id]; if (!c || D().unlocked.includes(id) || !save.spend(c.cost)) return false; D().unlocked.push(id); save.flush(true); return true; },
    owns: (id) => D().unlocked.includes(id),
    update(dt) {
      const r = game.run; if (r && game.state === 'playing' && !game.modalOpen && !r.over) { noHit += dt; if (r.swarm) swarmT += dt; }
      if ((checkT -= dt) < 0 && r) { checkT = 0.5; best('kills', r.kills); best('level', r.level); best('gold', Math.floor(r.gold)); best('noHit', Math.floor(noHit)); if (r.swarm) best('swarm', Math.floor(swarmT)); best('weapons', game.combat?.weapons?.length || 0); check(); }
      if ((flushT -= dt) < 0) { flushT = 8; save.flush(); }
    },
  };
}
