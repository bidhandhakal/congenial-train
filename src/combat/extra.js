// Items built around the slide, focus and staggering. Merged into ITEMS before anything indexes it.
import { ITEMS } from '../data/ids.js';
export const EXTRA = {
  gravedirt: { name: 'Grave Dirt', rarity: 'uncommon', hook: 'perfect dodge: shockwave for heavy damage and knockback', desc: 'A perfect dodge throws up a shockwave of earth.' },
  redthread: { name: 'Red Thread', rarity: 'uncommon', hook: '+4% damage per 5s without being hit, up to +32%, per stack. Being hit resets it', desc: '+4% Damage for every 5s unhurt, up to 32%. One hit cuts it.' },
  inkboots: { name: 'Ink-Soaked Boots', rarity: 'rare', hook: '+1 slide charge per stack (max +3)', desc: '+1 Slide Charge.' },
  thinblade: { name: 'The Thin Blade', rarity: 'rare', hook: 'slide-kicked enemies take +40% damage per stack for 3s', desc: 'Slide kicks mark enemies: +40% Damage taken for 3s.' },
  bonedice: { name: 'Knucklebones', rarity: 'rare', hook: '1 in 6 hits deals triple damage (+1x per stack), 1 in 6 deals none', desc: '1 in 6 hits lands threefold. 1 in 6 lands not at all.' },
  saltcircle: { name: 'Circle of Salt', rarity: 'rare', hook: '+50% damage per stack to staggered bosses; breaking one heals 12 hp', desc: '+50% Damage to staggered bosses. Breaking one heals 12.' },
  lastbreath: { name: 'Last Breath', rarity: 'epic', hook: 'focus lasts 1.5s longer per stack; a perfect dodge heals 4 hp', desc: 'Focus lasts 1.5s longer. Perfect dodges heal 4.' },
  crackedmirror: { name: 'Cracked Mirror', rarity: 'legendary', stat: { damage: 0.7 }, hook: 'max hp x0.7 per stack', desc: '+70% Damage. Max HP cut by 30%.' },
};
Object.assign(ITEMS, EXTRA);
