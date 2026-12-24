// What each creature does once it has permission (a token) to hurt you. Everything winds up first.
// kinds: lunge (straight commit), leap (marked landing), dive (flyers), slam (disc), sweep (cone), shoot (burst), blink (appear + burst)
export const ATTACKS = {
  goblin: { dmg: 16, kind: 'lunge', range: 3.3, wind: 0.44, v: 11.5, dur: 0.32, rec: 0.6, cd: 1.3 },
  shroom: { dmg: 16, kind: 'leap', range: 6.5, min: 1.5, wind: 0.5, dur: 0.6, r: 2.0, rec: 1.0, cd: 2.8 },
  wolfling: { dmg: 15, kind: 'lunge', range: 8, min: 2.5, wind: 0.42, v: 16.5, dur: 0.5, rec: 0.7, cd: 1.7, hop: 4.5, lead: 0.8 },
  peeper: { dmg: 16, kind: 'dive', range: 9, wind: 0.48, v: 14, dur: 0.7, rec: 0.5, cd: 2.4, lead: 0.7 },
  ent: { dmg: 32, kind: 'slam', range: 4, wind: 0.85, r: 4, rec: 0.9, cd: 2, heavy: 2 },
  scarab: { dmg: 18, kind: 'lunge', range: 9, min: 2.5, wind: 0.42, v: 17.5, dur: 0.55, rec: 0.7, cd: 1.7, lead: 0.8 },
  mummy: { dmg: 20, kind: 'lunge', range: 3.9, wind: 0.5, v: 10.5, dur: 0.36, rec: 0.7, cd: 1.6, hits: 2, gap: 0.36 },
  cactus: { dmg: 13, kind: 'shoot', shot: 'needle', range: 22, wind: 0.55, n: 3, every: 0.15, v: 18, rec: 0.6, cd: 2.6 },
  djinnie: { dmg: 19, kind: 'dive', range: 10, wind: 0.45, v: 15, dur: 0.7, rec: 0.5, cd: 2.2, lead: 0.8 },
  golem: { dmg: 40, kind: 'slam', range: 4.6, wind: 0.9, r: 4.4, rec: 1, cd: 2.2, heavy: 2, wave: 9 },
  skeleton: { dmg: 20, kind: 'lunge', range: 3.6, wind: 0.42, v: 12.5, dur: 0.3, rec: 0.6, cd: 1.4, hits: 2, gap: 0.36 },
  ghost: { dmg: 22, kind: 'blink', range: 13, wind: 0.62, r: 2.7, rec: 0.9, cd: 3 },
  imp: { dmg: 19, kind: 'lunge', range: 8, min: 2, wind: 0.38, v: 17.5, dur: 0.45, rec: 0.55, cd: 1.5, hop: 5, lead: 0.8 },
  warlock: { dmg: 14, kind: 'shoot', shot: 'hex', range: 22, wind: 0.62, n: 3, every: 0.16, v: 13.5, rec: 0.8, cd: 3.6, home: 0.35 },
  deathknight: { dmg: 46, kind: 'sweep', range: 5.4, wind: 0.72, r: 5.4, arc: 1.25, rec: 1, cd: 2, heavy: 2, then: { wind: 0.55, r: 4.4 } },
};
export const AFFIXES = ['swift', 'volatile', 'splitting', 'warded', 'vampiric', 'summoner'];
