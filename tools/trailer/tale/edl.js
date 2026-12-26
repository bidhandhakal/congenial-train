// "The Night Is Long": a storybook. Times in seconds of film. The book scene draws everything between the dives; CUTS fills the screen in between.
export const B = 60 / 138, BAR = B * 4;                       // boss theme
export const DROP = 21.4, at = (bar, beat = 0) => DROP + bar * BAR + beat * B;
export const KING = at(13), kat = (bar, beat = 0) => KING + bar * BAR + beat * B; // the kings
export const LAST = kat(9), END = 79.86;
const W0 = 6.9;
// each spread: the turn that brings it (a, dur), its picture (shot, frozen until `live`, starting at s0), the dive into it, the way back out, the words
export const SPREADS = [
  { a: 3.5, d: 1.7, shot: 'wake', s0: 0, live: W0, dive: [7.5, 8.7], back: [W0 + 4.55, W0 + 5.45], end: ['wake', 4.9], text: [['Once upon a time', 0, 5.2, 0.9], ['there was a gnome.', 1, 6.05, 0.8]] },
  { a: 12.35, d: 0.95, shot: 'come', s0: 0, live: 14.9, dive: [15.1, 16.1], back: [18.6, 19.25], end: ['come', 4.3], text: [['One night, the wood', 0, 13.15, 0.8], ['came looking for him.', 1, 13.95, 0.8]] },
  { a: 19.1, d: 0.8, shot: 'weave', s0: 0, live: DROP, dive: [DROP - 0.62, DROP], back: null, end: ['dodge2', 2.33], text: [['He had a club,', 0, 19.65, 0.45], ['and good reflexes.', 1, 20.15, 0.5]] },
  { a: at(4) - 0.28, d: 0.56, shot: 'bees', s0: 0.3, live: at(4), text: [['He found bees.', 0, at(4) + 0.1, 0.35]] },
  { a: at(5) - 0.28, d: 0.56, shot: 'bread', s0: 0.2, live: at(5), text: [['He found bread.', 0, at(5) + 0.1, 0.35]] },
  { a: at(6) - 0.28, d: 0.56, shot: 'hole', s0: 0, live: at(6), dive: [at(7) - 0.55, at(7)], back: [at(9) - 0.1, at(9) + 0.5], end: ['hole', 5.75], text: [['He found a hole', 0, at(6) + 0.1, 0.35], ['in the sky.', 1, at(6) + 0.5, 0.3]] },
  { a: at(9) + 0.45, d: 0.7, shot: 'timber', s0: 0, live: at(9) + 1.25, text: [['The trees fell down.', 0, at(9) + 0.85, 0.5], ['Nobody asked them.', 1, at(9) + 1.7, 0.45]] },
  { a: at(11) - 0.35, d: 0.7, shot: 'pile', s0: 0, live: at(11) + 0.1, dive: [at(11) + 1.15, at(11) + 1.85], back: null, end: ['pile', 3.3], text: [['The dead stood on', 0, at(11) + 0.1, 0.5], ['each other to see.', 1, at(11) + 0.6, 0.5]] },
  { a: KING - 0.1, d: 0.75, cut: 1, shot: 'land0', s0: 0, live: KING, pop: 'pop0', trees: 0, text: [['There were three kings.', 0, KING + 0.6, 0.6], ['One in the wood.', 1, kat(1) + 0.5, 0.4]] },
  { a: kat(3) - 0.35, d: 0.7, shot: 'land1', s0: 0, live: kat(3), pop: 'pop1', trees: 1, text: [['One in the sand.', 1, kat(3) + 0.5, 0.4]] },
  { a: kat(5) - 0.35, d: 0.7, shot: 'land2', s0: 0, live: kat(5), pop: 'pop2', trees: 2, text: [['One who was already', 0, kat(5) + 0.4, 0.45], ['dead.', 1, kat(5) + 1.0, 0.2]] },
  { a: LAST, d: 1.1, cut: 1, shot: 'after', s0: 0.35, live: LAST + 4.6, dive: [LAST + 4.55, LAST + 5.5], back: [LAST + 10.4, LAST + 11.3], end: ['after', 6.9], text: [['And he lived', 0, LAST + 1.2, 0.7], ['happily ever after.', 1, LAST + 2.1, 0.8]], strike: [[1, 0, 1, LAST + 3.7, 0.35]], scrawl: ['for eleven minutes.', LAST + 11.5, 0.9] },
];
export const SHUT = LAST + 13.6;                               // the book slams
// full screen between the dives: [shot, start in film, start in shot]
export const CUTS = [
  ['wake', 0, 0], ['wake', 8.7, 8.7 - W0], ['come', 16.1, 16.1 - 14.9],
  ['weave', DROP, 0], ['dodge', at(1), 4.95 - BAR], ['dodge2', at(2, 2), 0], ['hole', at(4), 0], ['hole', at(7), BAR],
  ['pile', at(11) + 1.85, 1.75], ['duel', kat(7), 0], ['after', LAST, 0], ['after', LAST + 5.5, 1.25],
];
// when the book is on screen
export const BOOK = [[0, 8.7], [W0 + 4.55, 16.1], [18.6, DROP], [at(4) - 0.28, at(7)], [at(9) - 0.1, at(11) + 1.85], [KING - 0.1, kat(7)], [LAST, LAST + 5.5], [LAST + 10.4, END]];
export const TITLES = [];
