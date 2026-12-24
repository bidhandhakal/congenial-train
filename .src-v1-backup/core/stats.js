// value = (base + flat) * (1 + pct), then clamped
export const STAT_DEFS = {
  maxHp: { base: 100, name: 'Max HP', fmt: 'n' }, regen: { base: 0.3, name: 'HP Regen /s', fmt: 'd' }, armor: { base: 0, name: 'Armor', fmt: '%', max: 0.8 },
  evasion: { base: 0, name: 'Evasion', fmt: '%', max: 0.7 }, shield: { base: 0, name: 'Shield', fmt: 'n' }, lifesteal: { base: 0, name: 'Lifesteal', fmt: '%' },
  thorns: { base: 0, name: 'Thorns', fmt: 'n' }, damage: { base: 1, name: 'Damage', fmt: 'x' }, critChance: { base: 0.05, name: 'Crit Chance', fmt: '%' },
  critDamage: { base: 2, name: 'Crit Damage', fmt: 'x' }, attackSpeed: { base: 1, name: 'Attack Speed', fmt: 'x' }, projectiles: { base: 0, name: 'Extra Projectiles', fmt: 'd' },
  projectileSpeed: { base: 1, name: 'Projectile Speed', fmt: 'x' }, size: { base: 1, name: 'Size', fmt: 'x', max: 5 }, duration: { base: 1, name: 'Duration', fmt: 'x' },
  knockback: { base: 1, name: 'Knockback', fmt: 'x' }, moveSpeed: { base: 1, name: 'Move Speed', fmt: 'x', max: 3 }, jumpHeight: { base: 1, name: 'Jump Height', fmt: 'x', max: 3 },
  extraJumps: { base: 0, name: 'Extra Jumps', fmt: 'd' }, luck: { base: 0, name: 'Luck', fmt: '%' }, xpGain: { base: 1, name: 'XP Gain', fmt: 'x' },
  goldGain: { base: 1, name: 'Gold Gain', fmt: 'x' }, silverGain: { base: 1, name: 'Silver Gain', fmt: 'x' }, pickupRange: { base: 3, name: 'Pickup Range', fmt: 'd' },
  difficulty: { base: 1, name: 'Difficulty', fmt: 'x' }, eliteDamage: { base: 1, name: 'Damage to Elites', fmt: 'x' },
};
export class Stats {
  constructor(bases = {}) { this.base = {}; this.flat = {}; this.pct = {}; for (const k in STAT_DEFS) { this.base[k] = bases[k] ?? STAT_DEFS[k].base; this.flat[k] = 0; this.pct[k] = 0; } this.version = 0; }
  get(k) { const v = (this.base[k] + this.flat[k]) * (1 + this.pct[k]); const m = STAT_DEFS[k].max; return Math.max(0, m !== undefined ? Math.min(m, v) : v); }
  addFlat(k, v) { this.flat[k] += v; this.version++; }
  addPct(k, v) { this.pct[k] += v; this.version++; }
}
export function formatStat(k, v) { const f = STAT_DEFS[k].fmt; return f === '%' ? Math.round(v * 100) + '%' : f === 'x' ? v.toFixed(2) + 'x' : f === 'd' ? (Math.round(v * 10) / 10).toString() : Math.round(v).toString(); }
