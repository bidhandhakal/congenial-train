// Items built around the slide, focus and staggering. Merged into ITEMS before anything indexes it.
import { ITEMS } from '../data/ids.js';
export const EXTRA = {
  gravedirt: { name: 'Grave Dirt', rarity: 'uncommon', hook: 'perfect dodge: shockwave for heavy damage and knockback', desc: 'A perfect dodge sets off a shockwave that hurts everything near you.' },
  redthread: { name: 'Red Thread', rarity: 'uncommon', hook: '+4% damage per 5s without being hit, up to +32%, per stack. Being hit resets it', desc: '+4% Damage for every 5 seconds without being hit, up to 32%. One hit resets it.' },
  inkboots: { name: 'Ink-Soaked Boots', rarity: 'rare', hook: '+1 slide charge per stack (max +3)', desc: '+1 slide, so you can dodge more often.' },
  thinblade: { name: 'The Thin Blade', rarity: 'rare', hook: 'slide-kicked enemies take +40% damage per stack for 3s', desc: 'Enemies you slide into take 40% more damage for 3 seconds.' },
  bonedice: { name: 'Knucklebones', rarity: 'rare', hook: '1 in 6 hits deals triple damage (+1x per stack), 1 in 6 deals none', desc: '1 in 6 hits does triple damage. 1 in 6 does nothing.' },
  saltcircle: { name: 'Circle of Salt', rarity: 'rare', hook: '+50% damage per stack to staggered bosses; breaking one heals 12 hp', desc: '+50% Damage to a boss whose guard is broken. Breaking it heals 12.' },
  lastbreath: { name: 'Last Breath', rarity: 'epic', hook: 'focus lasts 1.5s longer per stack; a perfect dodge heals 4 hp', desc: 'The bonus after a perfect dodge lasts 1.5 seconds longer, and each one heals 4.' },
  crackedmirror: { name: 'Cracked Mirror', rarity: 'legendary', stat: { damage: 0.7 }, hook: 'max hp x0.7 per stack', desc: '+70% Damage, but 30% less Max Health.' },
};
Object.assign(ITEMS, EXTRA);
