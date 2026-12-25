// "The ten": 120 bpm, two bars of quiet cards first. A hero gets three seconds: one to arrive, one and a half stopped, half to finish the job.
export const END = 63.4, H0 = 8, HL = 3, F = 1.0, FL = 1.5, KF = 0.75;
export const SEQ = ['grubb', 'cappo', 'toasty', 'wizzo', 'jangles', 'shrimpu', 'quack', 'gertrude', 'sirloin', 'chonk'], K0 = 42, KL = 2.5, ALL = 49.5, OUT = 59.8;
const hs = (i) => H0 + i * HL;
// [shot, start in film, start in shot]
export const CUTS = [['gate', 0, 0], ['deck', 2.5, 0], ...SEQ.map((id, i) => [id, hs(i), 0]), ['march', 38, 0], ['kstump', K0, 0], ['kpharaoh', K0 + KL, 0], ['kundying', K0 + KL * 2, 0], ['all', ALL, 0]];
// stopped moments: [shot, from, to, words, pigment, which side the words go, caption, exposure]
const N = { grubb: [['Grubb'], '#a3271c', 'Gravedigger Gnome'], cappo: [['Cappo'], '#b5742f', 'Caffeinated Capybara'], toasty: [['T0-A5TY'], '#c25a22', 'Weaponised Toaster'], wizzo: [['Wizzo'], '#6c479f', 'Frog of Questionable Magic'], jangles: [['Mr. Jangles'], '#c4508c', 'Disco Skeleton'], shrimpu: [['Shrimpu'], '#cf5a49', 'Crustacean Assassin'], quack: [['Duke', 'Quackington'], '#3a62a8', 'Aristocratic Waterfowl'], gertrude: [['Granny', 'Gertrude'], '#4f8f7b', 'Retired. Not Tired.'], sirloin: [['Sir Loin'], '#96303c', 'Knight of the Rare Table'], chonk: [['Gigachonk'], '#c9862a', 'Absolute Unit'] };
const RIGHT = new Set(['cappo', 'wizzo', 'shrimpu', 'gertrude', 'chonk']), GAIN = { grubb: 1.35, cappo: 1.35, gertrude: 1.35, chonk: 1.35, toasty: 1.7, wizzo: 1.7, shrimpu: 1.6, sirloin: 1.7, jangles: 1.9, quack: 1.9 };
export const STOPS = [...SEQ.map((id, i) => ({ shot: id, a: hs(i) + F, z: hs(i) + F + FL, words: N[id][0], col: N[id][1], cap: N[id][2], side: RIGHT.has(id) ? -1 : 1, gain: GAIN[id] })),
  { shot: 'kstump', a: K0 + KF, z: K0 + KF + FL, words: ['The Hollow', 'King'], col: '#a81b10', cap: 'Crowned in Thorns, Rotten to the Root', side: 1, gain: 1.4 }, { shot: 'kpharaoh', a: K0 + KL + KF, z: K0 + KL + KF + FL, words: ['Pharaoh', 'of Ash'], col: '#b3761c', cap: 'Buried Alive, Still Angry', side: -1, gain: 1.6 }, { shot: 'kundying', a: K0 + KL * 2 + KF, z: K0 + KL * 2 + KF + FL, words: ['The', 'Undying'], col: '#4358ac', cap: 'Every Hero Before You Tried', side: 1, gain: 1.9 },
  { shot: 'all', a: ALL + 4, z: ALL + 8.4, words: null, col: '#a3271c', cap: 'Ten heroes. No refunds.', side: 0, gain: 2.0 }];
export const WIPES = [...SEQ.slice(1).map((_, i) => hs(i + 1)), 38, K0, K0 + KL, K0 + KL * 2, ALL];
// [kind, from, to, text]
export const TITLES = [['low', 0.35, 2.4, 'The gate is open.'], ['low', 2.95, 5.2, 'They asked for ten heroes.'], ['low', 5.75, 7.35, 'They got these.'], ['slam', 38.15, 41.9, 'Fifteen kinds of neighbour'], ['end', OUT + 0.45, END + 1, 'Play free in your browser']];
