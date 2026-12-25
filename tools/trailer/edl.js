// The cut, on the beat of the boss theme (138 bpm). Shared by titles, sound and the final edit.
export const D = 12.41, B = 60 / 138, at = (bar, beat = 0) => D + (bar * 4 + beat) * B, END = 73.4;
const E1 = at(29);
// [shot, start in film, start in shot]
export const CUTS = [
  ['a1', 0, 0], ['a2', 6.2, 0.02], ['a3', 9.3, 0.05],
  ['s1', at(0), 0], ['s2', at(1), 0], ['s3', at(2), 0], ['c1', at(4), 0.02],
  ['w1', at(6), 0], ['w2', at(7), 0], ['w3', at(8), 0], ['w4', at(9), 0],
  ['h1', at(10), 0], ['p1', at(13), 0], ['p2', at(14), 0], ['p3', at(15), 0],
  ['k1', at(16), 0.05], ['k2', at(18), 0.05], ['k3', at(20), 0.05],
  ['k1', at(22), 6.85], ['k2', at(22, 2), 4.75], ['k3', at(23), 4.55], ['k1', at(23, 2), 11.28],
  ['f1', at(24), 0.25], ['d1', E1, 0.1], ['d1', E1 + 1.3, 2.05], ['z1', E1 + 4.3, 0],
];
export const LOGO = E1 + 4.3;
// [kind, from, to, text, small text]
const names = [['Grubb', 'Gravedigger Gnome'], ['Cappo', 'Caffeinated Capybara'], ['T0-A5TY', 'Weaponised Toaster'], ['Wizzo', 'Frog of Questionable Magic'], ['Mr. Jangles', 'Disco Skeleton'], ['Shrimpu', 'Crustacean Assassin'], ['Duke Quackington', 'Aristocratic Waterfowl'], ['Granny Gertrude', 'Retired. Not Tired.'], ['Sir Loin', 'Knight of the Rare Table']];
export const TITLES = [
  ['low', 1.3, 3.3, 'Something is waiting.'], ['low', 3.8, 5.9, 'It has all night.'], ['low', 6.9, 9.0, 'Nobody asked you to come.'],
  ['slam', at(0), at(1, 3.6), 'Slide through it'],
  ['slam', at(6), at(7, 3.6), 'Build something terrible'], ['slam', at(8), at(9, 3.6), 'It will not be enough'],
  ...names.map(([n, s], i) => ['hero', at(10, i), at(10, i + 1), n, s]), ['hero', at(12, 1), at(13), 'Ten heroes', 'Loosely speaking.'],
  ['slam', at(13), at(14), 'The Drowned Wood'], ['slam', at(14), at(15), 'The Scorchlands'], ['slam', at(15), at(16), 'Grimspire'],
  ['king', at(16, 0.5), at(17, 3.5), 'The Hollow King', 'Crowned in Thorns, Rotten to the Root'], ['king', at(18, 0.5), at(19, 3.5), 'Pharaoh of Ash', 'Buried Alive, Still Angry'], ['king', at(20, 0.5), at(21, 3.5), 'The Undying', 'Every Hero Before You Tried'],
  ['low', at(24, 1.2), at(25, 1.6), 'You killed it.'], ['slam', at(26), at(27, 2), 'It gets back up'],
  ['logo', LOGO + 0.35, END + 1, ''],
];
