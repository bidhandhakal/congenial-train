// All tunable numbers live here.
// base: level 1 values. up: [stat, common-rarity gain, weight, label, format]. Gains scale with rarity.
// rate = activations per second at 1.0 attack speed. count = projectiles / targets / pulses.
export const FMT = { n: (v) => String(Math.round(v * 10) / 10), pct: (v) => Math.round(v * 100) + '%', m: (v) => (Math.round(v * 10) / 10) + 'm', s: (v) => (Math.round(v * 10) / 10) + 's', r: (v) => (Math.round(v * 100) / 100) + '/s', x: (v) => (Math.round(v * 100) / 100) + 'x' };
const D = (g, w = 10) => ['damage', g, w, 'Damage', 'n'], A = (g, w = 6) => ['rate', g, w, 'Fire Rate', 'r'], C = (g = 1, w = 3.2, l = 'Projectiles') => ['count', g, w, l, 'n'],
  Z = (g, w = 5, l = 'Size') => ['size', g, w, l, 'm'], V = (g, w = 2.5) => ['speed', g, w, 'Speed', 'n'], K = (g, w = 2) => ['kb', g, w, 'Knockback', 'n'], X = (g = 0.05, w = 3) => ['crit', g, w, 'Crit Chance', 'pct'],
  T = (g, w = 4, l = 'Duration') => ['dur', g, w, l, 's'], P = (g = 1, w = 3, l = 'Pierce') => ['pierce', g, w, l, 'n'];
export const WEAPON_BASE = {
  bat: { base: { damage: 15, rate: 1.15, count: 1, size: 4.1, kb: 15, crit: 0.05 }, up: [D(3.9), A(0.08), C(1, 1.9, 'Swings'), Z(0.26, 5, 'Reach'), K(2.5, 3), X()] },
  sword: { base: { damage: 18, rate: 1.1, count: 1, size: 1.4, speed: 17, dur: 0.85, kb: 4, crit: 0.05 }, up: [D(4.8), A(0.09), C(1, 3.4), Z(0.15), V(1.6), T(0.1), X()] },
  toaster: { base: { damage: 13, rate: 3, count: 1, size: 0.34, speed: 25, pierce: 1, kb: 3, crit: 0.05 }, up: [D(3), A(0.24), C(1, 2.3), P(1, 3.4), V(2.5), X()] },
  firestaff: { base: { damage: 18, rate: 0.85, count: 1, size: 2.4, speed: 15, dur: 3, kb: 6, crit: 0.03 }, up: [D(3.9), A(0.06), C(1, 1.7), Z(0.16, 5, 'Blast Radius'), T(0.4, 4, 'Burn Time'), X()] },
  bone: { base: { damage: 15, rate: 1.05, count: 1, size: 0.5, speed: 17, pierce: 3, kb: 4, crit: 0.05 }, up: [D(3), A(0.07), C(1, 2.1), P(1, 3, 'Bounces'), V(1.8), X()] },
  aura: { base: { damage: 6.5, rate: 2.2, size: 3.8, kb: 1.6, crit: 0.05, count: 0 }, up: [D(2.3), A(0.17), Z(0.24, 6, 'Radius'), K(0.5), X()] },
  katana: { base: { damage: 18, rate: 1.25, count: 2, size: 7.5, kb: 3, crit: 0.18 }, up: [D(5), A(0.11), C(1, 3.3, 'Targets'), Z(0.7, 2.5, 'Range'), X(0.06, 5)] },
  lightning: { base: { damage: 19, rate: 0.95, count: 2, size: 1.5, kb: 2, crit: 0.05 }, up: [D(4.4), A(0.075), C(1, 3.4, 'Strikes'), Z(0.17, 4, 'Blast Radius'), X()] },
  frost: { base: { damage: 15, rate: 0.5, count: 1, size: 5.4, dur: 1.1, kb: 3, crit: 0.03 }, up: [D(3.6), A(0.04), C(1, 1.5, 'Pulses'), Z(0.4, 5, 'Radius'), T(0.15, 4, 'Freeze Time'), X()] },
  croissant: { base: { damage: 15, rate: 1, count: 1, size: 0.65, speed: 16, dur: 0.75, kb: 3, crit: 0.05 }, up: [D(3.5), A(0.08), C(1, 3), Z(0.09), V(1.6), T(0.08, 2.5, 'Flight Time'), X()] },
  axe: { base: { damage: 11, rate: 1, count: 3, size: 2.7, speed: 3.1, dur: 6, kb: 6, crit: 0.05 }, up: [D(5), C(1, 3.6, 'Axes'), Z(0.24, 2.5, 'Orbit'), V(0.45, 5), T(0.8, 2.5), X()] },
  bees: { base: { damage: 10, rate: 0.6, count: 3, size: 0.34, speed: 11, dur: 5, pierce: 3, kb: 1, crit: 0.05 }, up: [D(2.1), A(0.055), C(1, 4, 'Bees'), V(1, 2), T(0.6, 3), P(1, 3, 'Stings'), X()] },
  mines: { base: { damage: 25, rate: 0.7, count: 1, size: 2.9, dur: 14, kb: 13, crit: 0.05 }, up: [D(5.2), A(0.05), C(1, 1.9, 'Cushions'), Z(0.17, 5, 'Blast Radius'), K(2, 3), X()] },
  flamewalk: { base: { damage: 8.5, rate: 2.6, size: 1.3, dur: 3, kb: 0, crit: 0.02, count: 0 }, up: [D(3.8), A(0.24), Z(0.17, 5, 'Patch Size'), T(0.45, 5), X()] },
  railgun: { base: { damage: 44, rate: 0.42, count: 1, size: 0.75, dur: 34, kb: 9, crit: 0.1 }, up: [D(12), A(0.032), C(1, 2.2, 'Beams'), Z(0.09, 4, 'Width'), K(1.5), X(0.06, 4)] },
  blackhole: { base: { damage: 3.6, rate: 0.22, count: 1, size: 4.6, speed: 12, dur: 2.6, kb: 8, crit: 0.03 }, up: [D(1), A(0.012), C(1, 0.55, 'Voids'), Z(0.19, 5, 'Radius'), T(0.22, 4), X()] },
  dice: { base: { damage: 4.4, rate: 1.1, count: 1, size: 0.42, speed: 14, pierce: 2, kb: 7, crit: 0 }, up: [D(0.75), A(0.055), C(1, 1.4, 'Dice'), P(1, 1.5, 'Bounces'), K(1, 2), X(0.05, 4)] },
  tornado: { base: { damage: 10, rate: 0.34, count: 1, size: 1.6, speed: 5.5, dur: 5, kb: 8, crit: 0.05 }, up: [D(2.7), A(0.027), C(1, 2.2, 'Tornadoes'), Z(0.15, 5, 'Radius'), V(0.6, 2), T(0.5, 4), X()] },
};
export const xpNeed = (level) => Math.round(5 + 3.6 * (level - 1) + 0.33 * (level - 1) ** 2);
export const TOKENS = { refreshes: 3, banishes: 3, skips: 3 };
export const DROPS = { gold: 0.24, heart: 0.002, silver: 0.01, special: 0.0035, eliteItem: 0.6, eliteHeart: 0.2 };
// focus (perfect dodge) damage bonus
export const FOCUS_MULT = 1.6;
// nth copy of an item is worth 1/(1+0.3(n-1)) of the first
export const stackValue = (n) => 1 / (1 + 0.3 * (n - 1));
export const stacks = (n) => { let s = 0; for (let i = 1; i <= n; i++) s += stackValue(i); return s; };
// Every permanent gain bends towards these totals, so no build outgrows the game. Defence is meant to buy mistakes, not immortality.
export const SOFT = {
  armor: 0.55, evasion: 0.32, lifesteal: 0.12, regen: 1.8, shield: 45, maxHp: 280, damage: 7, attackSpeed: 3, critChance: 1.5, critDamage: 5, projectiles: 5, size: 2.4, projectileSpeed: 2.5, duration: 2.6, knockback: 3,
  moveSpeed: 1.6, jumpHeight: 1.6, luck: 1.2, xpGain: 2, goldGain: 3, silverGain: 2.5, pickupRange: 12, eliteDamage: 3, thorns: 400,
};
export const MAX_PICKUPS = 600;
// stat boons from Charge Shrines (value at common)
export const BOONS = {
  damage: 0.08, attackSpeed: 0.07, critChance: 0.05, critDamage: 0.15, size: 0.07, maxHp: 12, regen: 0.25, armor: 0.03, evasion: 0.025, shield: 8, moveSpeed: 0.05, luck: 0.06,
  xpGain: 0.07, goldGain: 0.12, pickupRange: 0.8, projectileSpeed: 0.12, duration: 0.09, knockback: 0.15, lifesteal: 0.015, thorns: 8, eliteDamage: 0.1, projectiles: 0.4,
};
export const BOON_NAMES = {
  damage: 'Heavier Hand', attackSpeed: 'Restless Fingers', critChance: 'Keen Eye', critDamage: 'Cruel Streak', size: 'Longer Shadow', maxHp: 'Thicker Blood', regen: 'Slow Mending', armor: 'Rusted Plate', evasion: 'Smoke Step',
  shield: 'Salt Ward', moveSpeed: 'Fleet Foot', luck: 'Found a Coin', xpGain: 'Old Lessons', goldGain: 'Deep Pockets', pickupRange: 'Long Arms', projectileSpeed: 'Straight Flight', duration: 'Overstay', knockback: 'Shove', lifesteal: 'Leech Kiss', thorns: 'Barbed Skin', eliteDamage: 'Kingslayer', projectiles: 'One More',
};

// Damage multiplier against a boss, or when at most two enemies are around: a * level^b. Fitted with sim.js so every weapon can carry a boss fight.
export const SOLO = {
  bat: [2.45, 0.03], sword: [1.56, -0.06], toaster: [1.03, -0.09], firestaff: [1.87, 0.08], bone: [0.71, -0.3], aura: [2.8, 0.05],
  katana: [0.88, 0.05], lightning: [1.02, -0.03], frost: [2.21, -0.03], croissant: [0.95, -0.1], axe: [1.6, -0.03], bees: [0.67, -0.07],
  mines: [2.1, 0.05], flamewalk: [1.4, 0.07], railgun: [1.6, -0.13], blackhole: [2.9, 0.05], dice: [0.73, -0.05], tornado: [1.75, -0.13],
};
