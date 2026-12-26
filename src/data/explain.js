// Plain words for the cards: what a thing does, and when it is worth taking. No jokes in here; those live in the small print.
export const WEAPON_DOES = {
  bat: ['Swings a wide arc that hits everything close and knocks it back.', 'Crowds up close'],
  sword: ['Throws a blade that cuts through everything in its path.', 'Enemies in a line'],
  toaster: ['Shoots fast embers at the nearest enemy.', 'One enemy at a time'],
  firestaff: ['Throws fireballs that explode and set enemies on fire.', 'Groups further away'],
  bone: ['Flies out and bounces from enemy to enemy.', 'Scattered groups'],
  aura: ['A ring of light around you. Everything inside it keeps getting hurt.', 'Being surrounded'],
  katana: ['Instantly slashes the nearest enemies. Lands critical hits often.', 'Whatever is closest'],
  lightning: ['Lightning strikes random enemies and hits those beside them.', 'Hitting anywhere'],
  frost: ['Sends out a ring of cold that hurts enemies and freezes them.', 'Getting away'],
  croissant: ['Flies out and comes back, cutting through enemies both ways.', 'Enemies in a line'],
  axe: ['Axes circle around you and hit whatever they touch.', 'Being surrounded'],
  bees: ['Releases wasps that chase enemies and keep stinging.', 'Hands-off damage'],
  mines: ['Drops charges nearby that explode when enemies step on them.', 'Being chased'],
  flamewalk: ['The ground burns behind you as you run.', 'Being chased'],
  railgun: ['Charges up, then fires a beam through everything in line.', 'Long lines, bosses'],
  blackhole: ['Pulls enemies into one spot and crushes them there.', 'Big crowds'],
  dice: ['Throws a die. A higher roll hits harder, and a six is always critical.', 'Lucky big hits'],
  tornado: ['Sends out whirlwinds that throw enemies into the air.', 'Breaking up crowds'],
};
export const STAT_DOES = {
  damage: 'All your weapons hit harder.', attackSpeed: 'All your weapons attack more often.', projectiles: 'Every weapon gets extra shots, swings or strikes. 0.5 means one extra, half the time.', size: 'Bigger swings, blasts and rings.',
  critChance: 'More of your hits are critical hits, which do extra damage.', critDamage: 'Your critical hits do even more damage.', projectileSpeed: 'Your shots fly faster.', duration: 'Fire, ice, wasps and other lasting effects stay longer.', knockback: 'Your hits push enemies further away.',
  moveSpeed: 'You run faster.', jumpHeight: 'You jump higher.', extraJumps: 'You can jump again in mid-air.', maxHp: 'More health, so you survive more hits.', regen: 'You slowly heal all the time.', armor: 'Every hit hurts you less.', evasion: 'Some hits miss you completely.',
  shield: 'Takes damage before your health does. Refills after 6 seconds without a hit.', thorns: 'Enemies that hit you up close get hurt back.', lifesteal: 'Your hits heal you a little.', luck: 'Better cards and better treasure.', xpGain: 'You level up faster.', goldGain: 'You earn more gold.', silverGain: 'You earn more silver to keep.',
  pickupRange: 'Gems and coins fly to you from further away.', difficulty: 'Enemies get tougher, but you level up faster.', eliteDamage: 'You hurt elites and bosses more.',
};
// one sentence for tomes that move two things at once
export const TOME_DOES = { agility: 'You run faster and jump higher.', cursed: STAT_DOES.difficulty };
export const LABEL = { damage: 'Damage', attackSpeed: 'Attack speed', projectiles: 'Extra shots', size: 'Size', critChance: 'Crit chance', critDamage: 'Crit damage', projectileSpeed: 'Shot speed', duration: 'Duration', knockback: 'Knockback', moveSpeed: 'Run speed', jumpHeight: 'Jump height', extraJumps: 'Extra jumps', maxHp: 'Max health', regen: 'Healing per second', armor: 'Damage blocked', evasion: 'Dodge chance', shield: 'Shield', thorns: 'Damage returned', lifesteal: 'Life steal', luck: 'Luck', xpGain: 'Experience', goldGain: 'Gold', silverGain: 'Silver', pickupRange: 'Pickup range', difficulty: 'Enemies', eliteDamage: 'Vs. elites' };
