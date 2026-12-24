// All tunable numbers live here.
// base: level 1 values. up: [stat, common-rarity gain, weight, label, format]. Gains scale with rarity.
// rate = activations per second at 1.0 attack speed. count = projectiles / targets / pulses.
export const FMT = { n: (v) => String(Math.round(v * 10) / 10), pct: (v) => Math.round(v * 100) + '%', m: (v) => (Math.round(v * 10) / 10) + 'm', s: (v) => (Math.round(v * 10) / 10) + 's', r: (v) => (Math.round(v * 100) / 100) + '/s', x: (v) => (Math.round(v * 100) / 100) + 'x' };
const D = (g, w = 10) => ['damage', g, w, 'Damage', 'n'], A = (g, w = 6) => ['rate', g, w, 'Fire Rate', 'r'], C = (g = 1, w = 3.2, l = 'Projectiles') => ['count', g, w, l, 'n'],
  Z = (g, w = 5, l = 'Size') => ['size', g, w, l, 'm'], V = (g, w = 2.5) => ['speed', g, w, 'Speed', 'n'], K = (g, w = 2) => ['kb', g, w, 'Knockback', 'n'], X = (g = 0.05, w = 3) => ['crit', g, w, 'Crit Chance', 'pct'],
  T = (g, w = 4, l = 'Duration') => ['dur', g, w, l, 's'], P = (g = 1, w = 3, l = 'Pierce') => ['pierce', g, w, l, 'n'];
export const WEAPON_BASE = {
  bat: { base: { damage: 15, rate: 1.15, count: 1, size: 4.1, kb: 15, crit: 0.05 }, up: [D(4), A(0.09), C(1, 2.4, 'Swings'), Z(0.32, 5, 'Reach'), K(2.5, 3), X()] },
  sword: { base: { damage: 15, rate: 1.05, count: 1, size: 1.35, speed: 17, dur: 0.85, kb: 4, crit: 0.05 }, up: [D(4), A(0.09), C(), Z(0.14), V(1.6), T(0.1), X()] },
  toaster: { base: { damage: 9, rate: 3, count: 1, size: 0.34, speed: 25, pierce: 0, kb: 3, crit: 0.05 }, up: [D(2.6), A(0.26), C(1, 2.6), P(1, 3), V(2.5), X()] },
  firestaff: { base: { damage: 17, rate: 0.85, count: 1, size: 2.4, speed: 15, dur: 3, kb: 6, crit: 0.03 }, up: [D(4.4), A(0.07), C(1, 2.6), Z(0.24, 5, 'Blast Radius'), T(0.4, 3, 'Burn Time'), X()] },
  bone: { base: { damage: 14, rate: 1.05, count: 1, size: 0.5, speed: 17, pierce: 3, kb: 4, crit: 0.05 }, up: [D(3), A(0.08), C(1, 2.8), P(1, 4, 'Bounces'), V(1.8), X()] },
  aura: { base: { damage: 8, rate: 2.2, size: 3.8, kb: 1.6, crit: 0.05, count: 0 }, up: [D(2.1), A(0.17), Z(0.3, 6, 'Radius'), K(0.5), X()] },
  katana: { base: { damage: 14, rate: 1.25, count: 2, size: 7.5, kb: 3, crit: 0.18 }, up: [D(4.2), A(0.11), C(1, 3, 'Targets'), Z(0.7, 3, 'Range'), X(0.06, 5)] },
  lightning: { base: { damage: 18, rate: 0.95, count: 2, size: 1.5, kb: 2, crit: 0.05 }, up: [D(4.5), A(0.08), C(1, 3.6, 'Strikes'), Z(0.2, 4, 'Blast Radius'), X()] },
  frost: { base: { damage: 15, rate: 0.5, count: 1, size: 5.4, dur: 1.1, kb: 3, crit: 0.03 }, up: [D(3.6), A(0.045), C(1, 1.8, 'Pulses'), Z(0.45, 5, 'Radius'), T(0.15, 4, 'Freeze Time'), X()] },
  croissant: { base: { damage: 14, rate: 1, count: 1, size: 0.65, speed: 16, dur: 0.75, kb: 3, crit: 0.05 }, up: [D(3.4), A(0.08), C(), Z(0.09), V(1.6), T(0.08, 2.5, 'Flight Time'), X()] },
  axe: { base: { damage: 11, rate: 1, count: 3, size: 2.7, speed: 3.1, dur: 6, kb: 6, crit: 0.05 }, up: [D(4), C(1, 3, 'Axes'), Z(0.24, 3, 'Orbit'), V(0.42, 5), T(0.8, 3), X()] },
  bees: { base: { damage: 6, rate: 0.6, count: 3, size: 0.34, speed: 11, dur: 5, pierce: 3, kb: 1, crit: 0.05 }, up: [D(1.7), A(0.06), C(1, 4.5, 'Bees'), V(1, 2), T(0.6, 3), P(1, 3, 'Stings'), X()] },
  mines: { base: { damage: 27, rate: 0.7, count: 1, size: 2.9, dur: 14, kb: 13, crit: 0.05 }, up: [D(6.8), A(0.06), C(1, 3, 'Cushions'), Z(0.26, 5, 'Blast Radius'), K(2, 2), X()] },
  flamewalk: { base: { damage: 6.5, rate: 2.6, size: 1.25, dur: 3, kb: 0, crit: 0.02, count: 0 }, up: [D(2.6), A(0.22), Z(0.13, 5, 'Patch Size'), T(0.4, 5), X()] },
  railgun: { base: { damage: 44, rate: 0.42, count: 1, size: 0.75, dur: 34, kb: 9, crit: 0.1 }, up: [D(12), A(0.035), C(1, 2.4, 'Beams'), Z(0.09, 4, 'Width'), K(1.5), X(0.06, 4)] },
  blackhole: { base: { damage: 4, rate: 0.22, count: 1, size: 4.6, speed: 12, dur: 2.6, kb: 8, crit: 0.03 }, up: [D(1.15), A(0.018), C(1, 1.1, 'Voids'), Z(0.3, 5, 'Radius'), T(0.3, 4), X()] },
  dice: { base: { damage: 4.6, rate: 1.15, count: 1, size: 0.42, speed: 14, pierce: 2, kb: 7, crit: 0 }, up: [D(0.8), A(0.07), C(1, 2.1, 'Dice'), P(1, 2.4, 'Bounces'), X(0.05, 4)] },
  tornado: { base: { damage: 10, rate: 0.34, count: 1, size: 1.6, speed: 5.5, dur: 5, kb: 8, crit: 0.05 }, up: [D(2.7), A(0.03), C(1, 2.6, 'Tornadoes'), Z(0.17, 5, 'Radius'), V(0.6, 2), T(0.6, 4), X()] },
};
export const xpNeed = (level) => Math.round(5 + 2.8 * (level - 1) + 0.095 * (level - 1) ** 2);
export const TOKENS = { refreshes: 3, banishes: 3, skips: 3 };
export const DROPS = { gold: 0.24, heart: 0.007, silver: 0.02, special: 0.0045, eliteItem: 0.4 };
export const MAX_PICKUPS = 600;
// stat boons from Charge Shrines (value at common)
export const BOONS = {
  damage: 0.08, attackSpeed: 0.07, critChance: 0.05, critDamage: 0.15, size: 0.07, maxHp: 15, regen: 0.4, armor: 0.03, evasion: 0.03, shield: 12, moveSpeed: 0.05, luck: 0.06,
  xpGain: 0.07, goldGain: 0.12, pickupRange: 0.8, projectileSpeed: 0.12, duration: 0.09, knockback: 0.15, lifesteal: 0.02, thorns: 8, eliteDamage: 0.1, projectiles: 0.4,
};
export const BOON_NAMES = {
  damage: 'Extra Bonk', attackSpeed: 'Twitchy Fingers', critChance: 'Lucky Elbow', critDamage: 'Rude Elbow', size: 'Big Everything', maxHp: 'Second Breakfast', regen: 'Power Nap', armor: 'Tin Trousers', evasion: 'Slippery Socks',
  shield: 'Personal Bubble', moveSpeed: 'Zoomies', luck: 'Found a Coin', xpGain: 'Big Brain', goldGain: 'Deep Pockets', pickupRange: 'Long Arms', projectileSpeed: 'Whoosh', duration: 'Overstay', knockback: 'Personal Space', lifesteal: 'Slurpy Straw', thorns: 'Bad Attitude', eliteDamage: 'Anti-Boss Policy', projectiles: 'One More Thing',
};
