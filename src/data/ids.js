// Canonical ids shared by every module. Everything here is original to MEGACLONK.
export const RARITIES = {
  common: { name: 'Common', color: '#9fb0a8', weight: 60, mult: 1 }, uncommon: { name: 'Uncommon', color: '#4fd05a', weight: 25, mult: 1.35 },
  rare: { name: 'Rare', color: '#3aa0ff', weight: 10, mult: 1.8 }, epic: { name: 'Epic', color: '#c04dff', weight: 4, mult: 2.4 },
  legendary: { name: 'Legendary', color: '#ffc02e', weight: 1, mult: 3.2 },
};
export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
// perLevel: stat gained automatically every character level (the passive). cost: silver to unlock (0 = starter)
export const CHARACTERS = {
  grubb: { name: 'Grubb', title: "Gravedigger Gnome", weapon: 'bat', cost: 0, base: {}, passive: "Old Grudges", passiveDesc: '+1.5% Damage per level', perLevel: { damage: 0.015 }, look: 'stout gnome, tall crooked red hat, huge white beard, green tunic, bare feet' },
  cappo: { name: 'Cappo', title: 'Caffeinated Capybara', weapon: 'croissant', cost: 0, base: { moveSpeed: 1.12, maxHp: 90 }, passive: 'Double Shot', passiveDesc: '+1% Move Speed & +0.5% Attack Speed per level', perLevel: { moveSpeed: 0.01, attackSpeed: 0.005 }, look: 'upright chunky brown capybara, coffee mug worn as a helmet with a steam wisp, sleepy eyes, orange scarf' },
  toasty: { name: 'T0-A5TY', title: 'Weaponised Toaster', weapon: 'toaster', cost: 150, base: { armor: 0.08, moveSpeed: 0.95 }, passive: 'Crispy Precision', passiveDesc: '+1% Crit Chance per level', perLevel: { critChance: 0.01 }, look: 'chrome toaster body with glowing orange slots, LED eyes, spindly robot legs, toast popping out of head' },
  wizzo: { name: 'Wizzo', title: 'Frog of Questionable Magic', weapon: 'firestaff', cost: 200, base: { maxHp: 80, size: 1.1, jumpHeight: 1.25 }, passive: 'Overcast', passiveDesc: '+1.2% Size per level', perLevel: { size: 0.012 }, look: 'plump green frog, oversized purple starry wizard hat and robe, bulging eyes' },
  jangles: { name: 'Mr. Jangles', title: 'Disco Skeleton', weapon: 'bone', cost: 300, base: { maxHp: 75, attackSpeed: 1.1 }, passive: 'Loose Bones', passiveDesc: '+1% Attack Speed per level, +1 projectile every 20 levels', perLevel: { attackSpeed: 0.01, projectiles: 0.05 }, look: 'skeleton with big afro, star sunglasses, open flared pink disco suit' },
  chonk: { name: 'Gigachonk', title: 'Absolute Unit', weapon: 'aura', cost: 400, base: { maxHp: 150, moveSpeed: 0.92 }, passive: "Immovable", passiveDesc: '+3 Max HP per level', perLevel: { maxHp: 3 }, look: 'absurdly muscular orange tabby cat, tiny head, huge chest, gold chain, wrestling shorts' },
  shrimpu: { name: 'Shrimpu', title: 'Crustacean Assassin', weapon: 'katana', cost: 500, base: { maxHp: 85, evasion: 0.1, critChance: 0.1 }, passive: 'Tempura Edge', passiveDesc: '+2% Crit Damage & +0.3% Evasion per level', perLevel: { critDamage: 0.02, evasion: 0.003 }, look: 'pink curled shrimp standing upright in black ninja wraps, long antennae, red headband' },
  quack: { name: 'Duke Quackington', title: 'Aristocratic Waterfowl', weapon: 'lightning', cost: 600, base: { luck: 0.1, extraJumps: 1 }, passive: 'Old Money', passiveDesc: '+1% Luck & +1% Gold per level', perLevel: { luck: 0.01, goldGain: 0.01 }, look: 'white duck, tall black top hat, monocle, navy tailcoat, small cane' },
  gertrude: { name: 'Granny Gertrude', title: 'Retired. Not Tired.', weapon: 'frost', cost: 800, base: { maxHp: 110, regen: 1 }, passive: 'Chicken Soup', passiveDesc: '+0.08 HP Regen & +0.5% Armor per level', perLevel: { regen: 0.08, armor: 0.005 }, look: 'hunched tiny granny, grey bun, thick round glasses, lilac knitted cardigan, fluffy slippers' },
  sirloin: { name: 'Sir Loin', title: 'Knight of the Rare Table', weapon: 'sword', cost: 1000, base: { armor: 0.12, thorns: 5 }, passive: 'Well Done', passiveDesc: '+1 Thorns & +1% Damage per level', perLevel: { thorns: 1, damage: 0.01 }, look: 'raw T-bone steak with a face wearing knight helmet and pauldrons, blue cape' },
};
// behaviour text is binding for combat; look is binding for art
export const WEAPONS = {
  bat: { name: "Gravewarden's Club", desc: 'A wide, crushing arc that throws enemies back.', look: 'nail-studded wooden baseball bat' },
  sword: { name: "Pale Crescent", desc: 'Throws piercing crescent slashes forward.', look: 'broad knightly sword shaped like a butter knife, golden' },
  toaster: { name: "Cinder Spitter", desc: 'Rapid embers at the nearest enemy.', look: 'hand-held toaster gun; projectile = slice of toast' },
  firestaff: { name: 'Ember Staff', desc: 'Lobs fireballs that explode and ignite.', look: 'gnarled staff with ember; projectile = blocky fireball' },
  bone: { name: "Restless Femur", desc: 'Bouncing bone that ricochets between enemies.', look: 'cartoon femur' },
  aura: { name: "Saint's Halo", desc: 'Constantly damages everything near you.', look: 'glowing gold ring' },
  katana: { name: "Widow's Edge", desc: 'Instantly slices the nearest enemies.', look: 'slim katana, pink wrap' },
  lightning: { name: "Stormcaller", desc: 'Calls lightning on random enemies.', look: 'umbrella with lightning finial' },
  frost: { name: "Winter's Breath", desc: 'Frost nova bursts out, chilling and freezing.', look: 'bag of frozen peas' },
  croissant: { name: "Hooked Moon", desc: 'A piercing hook that returns to you.', look: 'golden croissant' },
  axe: { name: "Headsman's Orbit", desc: 'Axes orbit you, chopping whatever is in the way.', look: 'double-headed axe' },
  bees: { name: "Jar of Wasps", desc: 'Releases homing bees.', look: 'jar with bees; projectile = chunky bee' },
  mines: { name: "Buried Grudges", desc: 'Leaves charges that burst when stepped on.', look: 'pink whoopee cushion' },
  flamewalk: { name: "Ashen Footsteps", desc: 'Leaves a burning trail while you move.', look: 'red boots with flames' },
  railgun: { name: "The Long Whisper", desc: 'Charges a piercing beam through everything.', look: 'sci-fi leaf blower' },
  blackhole: { name: "Pocket Abyss", desc: 'Throws a singularity that sucks enemies in.', look: 'black sphere with violet ring' },
  dice: { name: "Devil's Dice", desc: 'Rolls 1-6. A six always strikes deep.', look: 'red d6' },
  tornado: { name: "Caged Gale", desc: 'Sends wandering tornadoes that toss enemies.', look: 'desk fan; projectile = swirling cone' },
};
// tome: stat(s) raised per level (value at common rarity; multiplied by RARITIES[r].mult)
export const TOMES = {
  damage: { name: "Tome of Ruin", stat: { damage: 0.08 } }, cooldown: { name: 'Tome of Haste', stat: { attackSpeed: 0.07 } }, quantity: { name: "Tome of Many", stat: { projectiles: 0.5 } },
  size: { name: "Tome of Giants", stat: { size: 0.08 } }, precision: { name: "Tome of the Eye", stat: { critChance: 0.05 } }, brutality: { name: "Tome of Cruelty", stat: { critDamage: 0.15 } },
  velocity: { name: "Tome of Flight", stat: { projectileSpeed: 0.12 } }, duration: { name: 'Tome of Lingering', stat: { duration: 0.1 } }, knockback: { name: "Tome of Force", stat: { knockback: 0.15 } },
  agility: { name: "Tome of the Hare", stat: { moveSpeed: 0.05, jumpHeight: 0.03 } }, hp: { name: "Tome of Flesh", stat: { maxHp: 18 } }, regen: { name: "Tome of Slumber", stat: { regen: 0.5 } },
  armor: { name: "Tome of Iron", stat: { armor: 0.04 } }, evasion: { name: "Tome of Smoke", stat: { evasion: 0.035 } }, shield: { name: "Tome of Wards", stat: { shield: 14 } },
  thorns: { name: 'Tome of Spite', stat: { thorns: 8 } }, bloody: { name: "Tome of Leeches", stat: { lifesteal: 0.02 } }, luck: { name: "Tome of Fortune", stat: { luck: 0.07 } },
  xp: { name: "Tome of Lessons", stat: { xpGain: 0.08 } }, gold: { name: "Tome of Coin", stat: { goldGain: 0.12 } }, magnet: { name: "Tome of Hunger", stat: { pickupRange: 0.8 } },
  cursed: { name: 'Tome of Bad Ideas', stat: { difficulty: 0.05, xpGain: 0.06 } },
};
// items stack. `stat` applied per stack via addFlat; `hook` describes special behaviour implemented by combat
export const ITEMS = {
  gymsock: { name: 'Gym Sock', rarity: 'common', stat: { damage: 0.06 }, desc: '+6% Damage for all weapons.' },
  energydrink: { name: 'Bonk Cola', rarity: 'common', stat: { attackSpeed: 0.06 }, desc: '+6% Attack Speed.' },
  sneakers: { name: 'Turbo Crocs', rarity: 'common', stat: { moveSpeed: 0.07 }, desc: '+7% Run Speed.' },
  sandwich: { name: 'Old Sandwich', rarity: 'common', stat: { maxHp: 15 }, desc: '+15 Max Health.' },
  bandage: { name: 'Sticky Plaster', rarity: 'common', stat: { regen: 0.4 }, desc: 'Heals 0.4 health every second.' },
  luckysock: { name: 'Lucky Penny', rarity: 'common', stat: { luck: 0.05 }, desc: '+5% Luck: better cards and treasure.' },
  pothelmet: { name: 'Pot Helmet', rarity: 'common', stat: { armor: 0.04 }, desc: 'Blocks 4% of every hit.' },
  fridgemagnet: { name: 'Fridge Magnet', rarity: 'common', stat: { pickupRange: 1 }, desc: 'Gems and coins fly to you from 1m further away.' },
  spectacles: { name: 'Nerd Glasses', rarity: 'common', stat: { critChance: 0.05 }, desc: '+5% chance to land a critical hit.' },
  piggybank: { name: 'Piggy Bank', rarity: 'uncommon', stat: { goldGain: 0.15 }, desc: '+15% Gold.' },
  springs: { name: 'Mattress Spring', rarity: 'uncommon', stat: { extraJumps: 1 }, desc: '+1 extra jump in mid-air.' },
  hotsauce: { name: 'Ghost Pepper', rarity: 'uncommon', hook: 'hits have 12% chance (per stack) to burn', desc: 'Every hit has a 12% chance to set the enemy on fire.' },
  icecube: { name: 'Ice Lolly', rarity: 'uncommon', hook: 'hits have 7% chance per stack to freeze 1.2s', desc: 'Every hit has a 7% chance to freeze the enemy. Not bosses.' },
  burger: { name: 'Mystery Burger', rarity: 'uncommon', hook: 'kills have 2% chance per stack to drop a heart', desc: 'Every kill has a 2% chance to drop a healing heart.' },
  cactusvest: { name: 'Cactus Vest', rarity: 'uncommon', stat: { thorns: 14 }, desc: 'Enemies that hit you up close take 14 damage back.' },
  bubblewrap: { name: 'Bubble Wrap', rarity: 'uncommon', stat: { shield: 22 }, desc: '+22 Shield. It refills after 6 seconds without a hit.' },
  diploma: { name: 'Fake Diploma', rarity: 'uncommon', stat: { xpGain: 0.12 }, desc: '+12% Experience, so you level up faster.' },
  rubberduck: { name: 'Rubber Duck', rarity: 'uncommon', hook: '+20% damage while airborne per stack', desc: '+20% Damage while you are in the air.' },
  gluestick: { name: 'Glue Stick', rarity: 'uncommon', hook: 'hits slow enemies 25% for 1.5s', desc: 'Your hits slow enemies by 25% for 1.5 seconds.' },
  dynamite: { name: 'Party Popper', rarity: 'rare', hook: 'kills have 10% chance per stack to explode for area damage', desc: 'Every kill has a 10% chance to make the enemy explode.' },
  teslacoil: { name: 'Balloon Static', rarity: 'rare', hook: 'crits chain lightning to 2 (+1 per stack) nearby enemies', desc: 'Critical hits send lightning into 2 more enemies.' },
  vampfangs: { name: 'Plastic Fangs', rarity: 'rare', stat: { lifesteal: 0.04 }, desc: '+4% Life Steal: your hits heal you a little.' },
  bossmug: { name: "World's Best Mug", rarity: 'rare', stat: { eliteDamage: 0.25 }, desc: '+25% Damage to elites and bosses.' },
  clover: { name: 'Five-Leaf Clover', rarity: 'rare', stat: { luck: 0.15 }, desc: '+15% Luck: better cards and treasure.' },
  scope: { name: 'Toilet-Roll Scope', rarity: 'rare', stat: { critDamage: 0.35 }, desc: 'Critical hits do 35% more damage.' },
  skateboard: { name: 'Tiny Skateboard', rarity: 'rare', hook: '+30% damage while sliding or moving very fast, per stack', desc: '+30% Damage while you slide or run very fast.' },
  angrynote: { name: 'Passive-Aggressive Note', rarity: 'rare', hook: 'below 40% hp gain +40% damage per stack', desc: '+40% Damage while you are below 40% health.' },
  secondgun: { name: 'Second Opinion', rarity: 'epic', stat: { projectiles: 1 }, desc: '+1 extra shot, swing or strike for every weapon.' },
  executioner: { name: 'Clown Hammer', rarity: 'epic', hook: 'non-boss enemies under 12% hp (+6% per stack) are executed', desc: 'Hitting an enemy below 12% health kills it. Not bosses.' },
  growthserum: { name: 'Big Pill', rarity: 'epic', stat: { size: 0.25, maxHp: 20 }, desc: '+25% Size for swings and blasts, and +20 Max Health.' },
  soulvac: { name: 'Soul Vacuum', rarity: 'epic', hook: 'every kill permanently adds +0.05% damage per stack', desc: 'Every kill adds 0.05% Damage for the rest of the run.' },
  phoenix: { name: 'Rotisserie Phoenix', rarity: 'legendary', hook: 'revive once per stack at 60% hp with a huge explosion (consumes stack)', desc: 'When you die, come back once with 60% health and a huge explosion.' },
  goldtoilet: { name: 'Golden Throne', rarity: 'legendary', hook: '+1% damage per 25 gold held, per stack', desc: '+1% Damage for every 25 gold you are holding.' },
  megabat: { name: "The Last Word", rarity: 'legendary', hook: '3% chance per stack for a hit to deal 15x damage', desc: 'Every hit has a 3% chance to do 15 times the damage.' },
};
export const ENEMIES = {
  // hp/dmg/speed are bases; actors scales them. traits: melee, fast, tank, flying, ranged, phase
  goblin: { name: "Gallows Imp", biome: 0, hp: 14, dmg: 8, speed: 3.6, radius: 0.45, height: 1.2, xp: 1, trait: 'melee', look: 'green big-eared goblin with loincloth and club' },
  shroom: { name: "Rotcap", biome: 0, hp: 22, dmg: 10, speed: 2.8, radius: 0.55, height: 1.3, xp: 1, trait: 'melee', look: 'angry walking red toadstool with stubby legs' },
  wolfling: { name: "Starveling Wolf", biome: 0, hp: 12, dmg: 9, speed: 5.6, radius: 0.5, height: 0.9, xp: 1, trait: 'fast', look: 'low-poly grey wolf, glowing yellow eyes' },
  peeper: { name: "Watcher", biome: 0, hp: 16, dmg: 9, speed: 4.2, radius: 0.5, height: 1.0, xp: 2, trait: 'flying', look: 'flying eyeball with bat wings' },
  ent: { name: "Hollow Stump", biome: 0, hp: 110, dmg: 18, speed: 2.0, radius: 0.95, height: 2.6, xp: 6, trait: 'tank', look: 'walking tree stump with branch arms and glowing hollow face' },
  scarab: { name: 'Scarab', biome: 1, hp: 26, dmg: 11, speed: 5.4, radius: 0.5, height: 0.7, xp: 2, trait: 'fast', look: 'teal-gold beetle' },
  mummy: { name: "Unwrapped", biome: 1, hp: 48, dmg: 14, speed: 3.0, radius: 0.5, height: 1.7, xp: 2, trait: 'melee', look: 'mummy with loose bandages, arms out' },
  cactus: { name: "Thorn Walker", biome: 1, hp: 40, dmg: 12, speed: 2.2, radius: 0.55, height: 1.6, xp: 3, trait: 'ranged', look: 'walking saguaro with sombrero, spits needles' },
  djinnie: { name: "Smoke Wraith", biome: 1, hp: 36, dmg: 13, speed: 4.4, radius: 0.55, height: 1.6, xp: 3, trait: 'flying', look: 'blue genie torso over smoke tail, turban' },
  golem: { name: 'Sand Golem', biome: 1, hp: 260, dmg: 26, speed: 2.1, radius: 1.1, height: 2.8, xp: 10, trait: 'tank', look: 'sandstone block golem, cyan runes' },
  skeleton: { name: "Rattlebones", biome: 2, hp: 70, dmg: 16, speed: 3.8, radius: 0.45, height: 1.6, xp: 3, trait: 'melee', look: 'skeleton with rusty sword' },
  ghost: { name: "Mourner", biome: 2, hp: 55, dmg: 16, speed: 4.6, radius: 0.5, height: 1.4, xp: 3, trait: 'flying', look: 'crying sheet ghost, translucent looking' },
  imp: { name: "Cinder Imp", biome: 2, hp: 45, dmg: 17, speed: 6.0, radius: 0.4, height: 1.0, xp: 3, trait: 'fast', look: 'red imp with trident and tail' },
  warlock: { name: 'Hexer', biome: 2, hp: 75, dmg: 18, speed: 2.6, radius: 0.5, height: 1.8, xp: 5, trait: 'ranged', look: 'hooded purple cultist with glowing hands' },
  deathknight: { name: 'Doom Knight', biome: 2, hp: 480, dmg: 34, speed: 2.4, radius: 1.0, height: 2.7, xp: 16, trait: 'tank', look: 'huge black armor knight, horned helm, purple flame eyes, greatsword' },
};
export const BOSSES = {
  stumpking: { name: "The Hollow King", title: "Crowned in Thorns, Rotten to the Root", hp: 4000, dmg: 24, radius: 2.4, height: 6.5, look: 'giant tree-stump body with a carved glowing pumpkin head, thorn crown, root arms' },
  pharaoh: { name: "Pharaoh of Ash", title: "Buried Alive, Still Angry", hp: 14000, dmg: 32, radius: 2.2, height: 6.5, look: 'giant floating mummy king, gold/blue nemes headdress, crook, sarcophagus shoulders, floating pylons' },
  unbonkable: { name: "The Undying", title: "Every Hero Before You Tried", hp: 60000, dmg: 42, radius: 2.8, height: 8, look: 'colossal skeletal demon lich with bucket helmet, ribcage furnace glowing green, floating hands, ragged cape' },
};
export const STAGES = [
  { biome: 0, name: "The Drowned Wood", boss: 'stumpking', time: 420, sky: 'bright noon' },
  { biome: 1, name: 'The Scorchlands', boss: 'pharaoh', time: 420, sky: 'orange sunset' },
  { biome: 2, name: 'Grimspire', boss: 'unbonkable', time: 420, sky: 'violet night, green moon' },
];
export const PICKUPS = ['xp1', 'xp2', 'xp3', 'gold', 'silver', 'heart', 'magnet', 'nuke', 'rage', 'clock']; // rage=2x dmg 8s, clock=freeze all 5s
export const INTERACTABLES = {
  chest: { name: 'Chest', prompt: 'Open' }, freechest: { name: 'Free Chest', prompt: 'Open' }, charge: { name: 'Charge Shrine', prompt: 'Stand in the circle' }, greed: { name: 'Greed Skull', prompt: 'Embrace greed' },
  magnet: { name: 'Magnet Shrine', prompt: 'Pull everything' }, well: { name: 'The Well', prompt: 'Drink' }, moai: { name: 'The Old Idol', prompt: 'Seek wisdom' }, merchant: { name: "The Ferryman", prompt: 'Browse wares' }, microwave: { name: 'The Black Oven', prompt: 'Duplicate an item' },
  challenge: { name: 'Challenge Shrine', prompt: 'Accept challenge' }, bosscurse: { name: 'Boss Curse', prompt: 'Curse the boss (+1 reward)' }, pot: { name: 'Pot', prompt: 'Smash' }, portal: { name: 'Boss Gate', prompt: 'Summon the boss' },
};
export const MAX_WEAPONS = 4, MAX_TOMES = 4;
