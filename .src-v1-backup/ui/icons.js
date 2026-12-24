// Every 2D icon in the game, drawn with a few pixel strokes on a 24x24 grid, then auto-shaded and ink-outlined.
import { TOMES, RARITIES } from '../data/ids.js';
export const INK = '#1a1222';
const P = { k: INK, w: '#fff8e4', r: '#f2402c', R: '#a81f2c', o: '#ff8a1f', y: '#ffd02b', Y: '#d8930f', g: '#58cf3a', G: '#23853a', b: '#2f9bff', B: '#1c56b8', c: '#5fe6f0', p: '#ff7fb0', P: '#d13d7e', v: '#a457f0', V: '#5f2aa8', n: '#a8632c', N: '#6b3a1c', s: '#c9d3dc', S: '#7b8794', t: '#f0c27c', T: '#c98d45', d: '#3a3346', e: '#ff5a4a' };
const hex = (c) => { c = P[c] || c; return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; };
class Pen {
  constructor(n = 24) { this.n = n; this.d = new Array(n * n).fill(null); }
  px(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.n && y < this.n) this.d[y * this.n + x] = c === '.' ? null : hex(c); return this; }
  r(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c); return this; }
  e(cx, cy, rx, ry, c) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.02) this.px(x, y, c); return this; }
  c(cx, cy, r, c) { return this.e(cx, cy, r, r, c); }
  l(x0, y0, x1, y1, c, th = 1) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); this.r(x, y, th, th, c); } return this; }
  g(pts, c) { for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) { let s = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [p, q] = pts[j]; if ((b > y + .5) !== (q > y + .5) && x + .5 < (p - a) * (y + .5 - b) / (q - b) + a) s = !s; } if (s) this.px(x, y, c); } return this; }
  t(rows, x, y, k = 1, tint) { rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') this.r(x + i * k, y + j * k, k, k, tint || ch); })); return this; }
  finish(shade = true) {
    const n = this.n, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), at = (x, y) => x < 0 || y < 0 || x >= n || y >= n ? null : this.d[y * n + x], ink = hex('k');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4; let v = at(x, y);
      if (!v) { if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) v = ink; else continue; }
      else if (shade && v[0] + v[1] + v[2] > 120) { let f = 0; if (!at(x, y - 1) || !at(x - 1, y)) f = 34; if (!at(x, y + 1) || !at(x + 1, y)) f = -38; if (!at(x, y + 2) && at(x, y + 1)) f = -16; v = v.map(q => Math.max(0, Math.min(255, q + f))); }
      im.data[o] = v[0]; im.data[o + 1] = v[1]; im.data[o + 2] = v[2]; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  }
}
// 11x11 emblems, reused big (stats) and small (on tome covers)
const EM = {
  damage: ['.........ww', '........wws', '.......wws.', '......wws..', '.....wws...', 'y...wws....', 'yy.wws.....', '.yyys......', '..yyy......', '.nn.yy.....', 'nn.........'],
  maxHp: ['..rr...rr..', '.rrrr.rrrr.', 'rrwwrrrrrrr', 'rrwrrrrrrrr', 'rrrrrrrrrrr', 'rrrrrrrrrrr', '.rrrrrrrrr.', '..rrrrrrr..', '...rrrrr...', '....rrr....', '.....r.....'],
  regen: ['...gggg....', '...gggg....', '...gggg....', 'gggggggggg.', 'gwwggggggg.', 'gggggggggg.', 'gggggggggg.', '...gggg....', '...gggg....', '...gggg....'],
  armor: ['sssssssssss', 'swwssssSSSs', 'swwssssSSSs', 'swwssssSSSs', 'swsssssSSSs', 'swsssssSSSs', '.sssssSSSs.', '.sssssSSSs.', '..ssssSSs..', '...sssSs...', '....sss....'],
  evasion: ['....ccccc..', '..ccccccccc', '.cc.....ccc', '.........cc', '.cccccccc..', 'cccccccccc.', '..........c', '.ccccccc.cc', '......ccccc', '......cccc.'],
  shield: ['...bbbbb...', '.bbccccbbb.', '.bccwwcccb.', 'bccwccccccb', 'bccwccccccb', 'bcccccccccb', 'bccccccccwb', 'bcccccccwcb', '.bccccwwcb.', '.bbcccccbb.', '...bbbbb...'],
  lifesteal: ['.....r.....', '.....r.....', '....rrr....', '...rrrrr...', '...rrrrr...', '..rrrrrrr..', '.rrwrrrrrr.', '.rrwrrrrrr.', '.rrwwrrrrr.', '..rrrrrrr..', '...rrrrr...'],
  thorns: ['.....G.....', '.G...g...G.', '..ggggggg..', '..ggggggg..', '..gggwggg..', 'Ggggwwggggg', '..gggggggg.', '..ggggggg..', '..ggggggg..', '.G...g...G.', '.....G.....'],
  critChance: ['....eee....', '..ee.e.ee..', '.e...e...e.', '.e.......e.', 'e...www...e', 'eee.wew.eee', 'e...www...e', '.e.......e.', '.e...e...e.', '..ee.e.ee..', '....eee....'],
  critDamage: ['.....o.....', '.o...o...o.', '..oooyooo..', '..ooyyyoo..', '..oyywyyo..', 'oooywwwyooo', '..oyywyyo..', '..ooyyyoo..', '..oooyooo..', '.o...o...o.', '.....o.....'],
  attackSpeed: ['......yyyy.', '.....yyyy..', '....yyyy...', '...yyyy....', '..yyyyyyyy.', '..yyyyyyy..', '.....yyy...', '....yyy....', '...yyy.....', '..yyy......', '..yy.......'],
  projectiles: ['....ooo....', '...oyyoo...', '...oyooo...', '...ooooo...', '....ooo....', '.ooo...ooo.', 'oyyoo.oyyoo', 'oyooo.oyooo', 'ooooo.ooooo', '.ooo...ooo.'],
  projectileSpeed: ['......b....', '......bb...', '.ccc..bbb..', '......bbbb.', 'cccccbbbbbb', 'cccccbbbbbb', '......bbbb.', '.ccc..bbb..', '......bb...', '......b....'],
  size: ['gggg...gggg', 'ggg.....ggg', 'gggg...gggg', 'g.ggg.ggg.g', '...ggggg...', '....ggg....', '...ggggg...', 'g.ggg.ggg.g', 'gggg...gggg', 'ggg.....ggg', 'gggg...gggg'],
  duration: ['nnnnnnnnn..', '.wwwwwww...', '.wtttttw...', '.wtttttw...', '..wtttw....', '...wtw.....', '..wwtww....', '.wwwtwww...', '.wwtttww...', '.wtttttw...', 'nnnnnnnnn..'],
  knockback: ['..tttt...o.', '.tTtTtT.o..', '.tTtTtTt...', 'ttTtTtTt.oo', 'ttTtTtTt.oo', 'tttttttt...', '.tttttttt..', '..tttttt.o.', '..NNNN....o', '..NNNN.....'],
  moveSpeed: ['...rrrrr...', '...rrrrr...', 'w..rRRrr...', '...rrrrr...', 'ww.rRRrr...', '...rrrrrr..', 'w..rrrrrrrr', '...rrrrrrrr', '...wwwwwwww', '...N.NN.NN.'],
  jumpHeight: ['.....g.....', '....ggg....', '...ggggg...', '..ggggggg..', '....ggg....', '....ggg....', '...........', '..sssssss..', '...SSSSS...', '..sssssss..', '...SSSSS...'],
  extraJumps: ['.....c.....', '....ccc....', '...ccccc...', '..ccc.ccc..', '.ccc...ccc.', '.....c.....', '....ccc....', '...ccccc...', '..ccc.ccc..', '.ccc...ccc.'],
  luck: ['..gg...gg..', '.gggg.gggg.', '.gGgggggGg.', '.ggGggGggg.', '..ggGgGgg..', '....gGg....', '..ggGgGgg..', '.ggGgGgGgg.', '.gGgg.GgGg.', '..gg..G.gg.', '.....G.....'],
  xpGain: ['....ccc....', '...ccccc...', '..cwcccbb..', '..cwcccbb..', '.cwccccbbb.', '.cwccccbbb.', '..cccccbb..', '..cccccbb..', '...cccbb...', '....cbb....', '.....b.....'],
  goldGain: ['...yyyyy...', '..yyyyyyyy.', '.yyyYYYyyy.', 'yywyYyyyyYy', 'yywyYyyyyYy', 'yywyyYYyyYy', 'yywyyyyYyYy', '.yywyyyYyy.', '.yyyYYYyyy.', '..yyyyyyy..', '...yyyyy...'],
  silverGain: ['...sssss...', '..ssssssss.', '.sssSSSsss.', 'sswsSssssSs', 'sswsSssssSs', 'sswssSSssSs', 'sswssssSsSs', '.sswsssSss.', '.sssSSSsss.', '..sssssss..', '...sssss...'],
  pickupRange: ['.www...www.', '.www...www.', '.rrr...rrr.', '.rrr...rrr.', '.rrr...rrr.', '.rrr...rrr.', '.rrr...rrr.', '.rrrr.rrrr.', '..rrrrrrr..', '...rrrrr...'],
  difficulty: ['..wwwwwww..', '.wwwwwwwww.', '.wwwwwwwww.', '.wkkwwwkkw.', '.wkkwwwkkw.', '.wwwwkwwww.', '..wwwkwww..', '...wwwww...', '...wkwkw...', '...wkwkw...'],
  eliteDamage: ['y....y....y', 'yy...y...yy', 'yy..yyy..yy', 'yyy.yyy.yyy', 'yyyyyyyyyyy', 'yyyyyyyyyyy', 'yryyybyyyry', 'yyyyyyyyyyy', 'YYYYYYYYYYY'],
};
const TOME_LOOK = { damage: ['r'], cooldown: ['o', 'attackSpeed'], quantity: ['B', 'projectiles'], size: ['V'], precision: ['d', 'critChance'], brutality: ['R', 'critDamage'], velocity: ['T', 'projectileSpeed'], duration: ['G'], knockback: ['B'], agility: ['G', 'moveSpeed'], hp: ['p', 'maxHp'], regen: ['P'], armor: ['B'], evasion: ['V'], shield: ['P'], thorns: ['n'], bloody: ['s', 'lifesteal'], luck: ['T'], xp: ['R', 'xpGain'], gold: ['R', 'goldGain'], magnet: ['B', 'pickupRange'], cursed: ['V', 'difficulty'] };

const D = {
  // --- items ---
  gymsock: p => p.r(8, 2, 8, 12, 'w').g([[8, 13], [16, 13], [16, 18], [10, 21], [3, 21], [2, 17]], 'w').r(8, 3, 8, 2, 'r').r(8, 7, 8, 2, 'b').r(2, 18, 4, 3, 's').px(19, 6, 'g').px(20, 4, 'g').px(19, 12, 'g').px(20, 10, 'g'),
  energydrink: p => p.r(7, 3, 10, 18, 'r').r(8, 2, 8, 1, 's').r(8, 21, 8, 1, 's').r(7, 8, 10, 7, 'w').g([[13, 7], [8, 13], [12, 13], [10, 17], [16, 11], [12, 11]], 'y').r(8, 4, 1, 15, 'p'),
  sneakers: p => p.g([[2, 9], [8, 7], [16, 10], [22, 14], [22, 18], [2, 18]], 'g').r(2, 18, 20, 3, 'G').r(3, 9, 5, 3, 'd').c(13, 13, 1, 'G').c(17, 14, 1, 'G').c(10, 12, 1, 'G').r(3, 14, 3, 1, 'y'),
  sandwich: p => p.g([[2, 9], [12, 3], [22, 9], [22, 12], [2, 12]], 't').r(2, 12, 20, 2, 'g').r(3, 14, 18, 2, 'r').r(2, 16, 20, 1, 'y').r(2, 17, 20, 4, 'T').px(6, 15, 'g').px(15, 15, 'g').px(9, 7, 'g').px(15, 8, 'g').px(16, 8, 'G'),
  bandage: p => p.l(4, 15, 15, 4, 't', 5).r(9, 9, 6, 6, 'w').px(6, 17, 'T').px(17, 6, 'T').px(8, 17, 'T').px(15, 6, 'T').r(11, 10, 2, 4, 'r').r(10, 11, 4, 2, 'r'),
  luckysock: p => p.c(11.5, 11.5, 10, 'o').c(11.5, 11.5, 8, 'n').c(11.5, 11.5, 7, 'o').t(['.gg.gg.', 'ggggggg', '.gg.gg.', '...G...', '.gg.gg.', 'ggggggg', '.gg.gg.'], 8, 8),
  pothelmet: p => p.r(4, 7, 14, 11, 'S').r(3, 6, 16, 2, 's').r(19, 9, 4, 2, 'N').r(6, 9, 2, 6, 's').r(5, 18, 12, 1, 'd').r(9, 4, 4, 2, 'd').r(4, 18, 1, 3, 'n').r(17, 18, 1, 3, 'n'),
  fridgemagnet: p => p.g([[3, 3], [9, 3], [9, 13], [12, 16], [15, 13], [15, 3], [21, 3], [21, 14], [15, 21], [9, 21], [3, 14]], 'r').r(3, 2, 6, 5, 's').r(15, 2, 6, 5, 's').c(8, 14, 1, 'w').c(16, 14, 1, 'w').r(10, 18, 4, 1, 'k'),
  spectacles: p => p.c(6.5, 12, 5, 'd').c(17, 12, 5, 'd').c(6.5, 12, 3.4, 'c').c(17, 12, 3.4, 'c').r(10, 10, 4, 4, 'w').r(11, 9, 1, 6, 's').l(5, 13, 7, 10, 'w').l(16, 13, 18, 10, 'w').r(1, 8, 2, 2, 'd').r(21, 8, 2, 2, 'd'),
  piggybank: p => p.e(11, 13, 8, 6, 'p').r(5, 18, 3, 3, 'P').r(14, 18, 3, 3, 'P').r(18, 11, 4, 5, 'P').px(19, 13, 'k').px(20, 13, 'k').g([[12, 8], [17, 4], [17, 10]], 'P').px(16, 11, 'k').r(8, 8, 5, 1, 'k').c(10, 4, 2.4, 'y').r(1, 11, 2, 2, 'P'),
  springs: p => { p.r(4, 2, 15, 3, 's').r(4, 19, 15, 3, 's'); for (let i = 0; i < 4; i++) p.l(5, 6 + i * 3.5, 17, 7.5 + i * 3.5, i & 1 ? 'b' : 'c', 2); return p; },
  hotsauce: p => p.g([[7, 7], [16, 7], [16, 13], [12, 19], [4, 22], [9, 16]], 'r').r(8, 5, 7, 3, 'g').l(12, 5, 15, 1, 'G', 2).l(9, 9, 9, 13, 'w').px(12, 11, 'k').px(14, 11, 'k').r(12, 13, 3, 2, 'k').px(19, 9, 'o').px(20, 7, 'y').px(18, 5, 'o'),
  icecube: p => p.r(6, 2, 11, 14, 'b').r(6, 2, 11, 5, 'c').r(6, 7, 11, 4, 'p').r(8, 4, 2, 9, 'w').r(10, 16, 4, 6, 't').r(14, 2, 3, 3, '.').px(14, 5, 'w'),
  burger: p => p.e(11.5, 9, 9, 6, 'T').r(2, 10, 20, 2, 'g').r(3, 12, 18, 3, 'N').r(3, 15, 18, 1, 'y').r(3, 16, 18, 5, 'T').px(7, 6, 'w').px(11, 5, 'w').px(15, 6, 'w').px(9, 8, 'w').px(14, 8, 'w').c(7, 13, 1, 'w').c(16, 13, 1, 'w').px(7, 13, 'k').px(16, 13, 'k'),
  cactusvest: p => { p.g([[3, 4], [8, 2], [12, 7], [15, 2], [21, 4], [20, 11], [19, 21], [5, 21], [4, 11]], 'g').r(11, 8, 2, 13, 'G'); for (const [x, y] of [[6, 8], [9, 12], [6, 16], [16, 8], [15, 13], [18, 17], [9, 18]]) p.px(x, y, 'w').px(x + 1, y - 1, 'w'); return p.c(17, 4, 1.6, 'p'); },
  bubblewrap: p => { p.g([[3, 3], [21, 2], [21, 20], [16, 21], [3, 21]], 'b'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) p.c(5.5 + x * 4.4, 5.5 + y * 4.4, 1.6, 'c').px(5 + x * 4.4, 5 + y * 4.4, 'w'); return p.g([[21, 15], [21, 21], [15, 21]], 'w'); },
  diploma: p => p.r(3, 5, 18, 12, 'w').r(2, 4, 3, 14, 't').r(19, 4, 3, 14, 't').r(7, 7, 10, 1, 'k').r(8, 10, 8, 1, 'S').r(7, 12, 6, 1, 'S').c(15, 15, 2.6, 'r').r(14, 17, 1, 5, 'r').r(16, 17, 1, 5, 'r'),
  rubberduck: p => p.e(11, 16, 9, 5, 'y').c(15, 8, 5, 'y').g([[19, 8], [23, 9], [19, 12]], 'o').r(15, 6, 2, 3, 'k').px(15, 6, 'w').g([[4, 14], [12, 13], [9, 18]], 'Y').g([[2, 9], [6, 13], [2, 15]], 'y'),
  gluestick: p => p.r(7, 8, 10, 14, 'v').r(8, 3, 8, 5, 'w').r(7, 12, 10, 5, 'y').r(9, 14, 6, 1, 'k').r(7, 20, 10, 2, 'V').r(16, 4, 2, 2, 'w').r(17, 6, 1, 3, 'w'),
  dynamite: p => p.g([[2, 22], [8, 9], [15, 16]], 'y').l(5, 15, 9, 19, 'r', 2).l(8, 11, 13, 16, 'b', 2).c(14, 5, 1, 'r').c(20, 9, 1, 'g').c(18, 3, 1, 'y').c(20, 15, 1, 'p').l(12, 10, 15, 7, 'c').l(15, 13, 18, 12, 'o').px(11, 4, 'b').px(17, 8, 'w'),
  teslacoil: p => p.e(10, 9, 7, 8, 'e').g([[8, 17], [12, 17], [13, 19], [7, 19]], 'R').l(10, 20, 12, 22, 'w').e(7.5, 6, 1.2, 2, 'w').g([[20, 8], [15, 14], [18, 14], [16, 20], [22, 12], [19, 12]], 'y'),
  vampfangs: p => p.g([[2, 7], [6, 4], [11, 6], [13, 6], [18, 4], [22, 7], [20, 12], [4, 12]], 'P').r(5, 9, 14, 4, 'w').g([[5, 12], [9, 12], [7, 20]], 'w').g([[15, 12], [19, 12], [17, 20]], 'w').r(9, 10, 1, 3, 's').r(12, 10, 1, 3, 's').r(14, 10, 1, 3, 's').px(7, 20, 'r').px(7, 21, 'r'),
  bossmug: p => p.r(4, 6, 12, 15, 'w').r(16, 9, 4, 2, 'w').r(19, 11, 2, 4, 'w').r(16, 15, 4, 2, 'w').r(5, 6, 10, 2, 'N').t(['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yyyyyyy'], 6, 11).l(8, 1, 7, 4, 's').l(12, 1, 11, 4, 's'),
  clover: p => { for (let i = 0; i < 5; i++) { const a = -1.57 + i * 1.257; p.c(11.5 + Math.cos(a) * 5.4, 9.5 + Math.sin(a) * 5.4, 3.3, i & 1 ? 'g' : '#45b52f'); } return p.c(11.5, 9.5, 2, 'G').l(12, 13, 15, 21, 'G', 2).px(8, 8, 'w'); },
  scope: p => p.g([[2, 15], [14, 4], [20, 10], [8, 21]], 't').c(17, 7, 4.6, 'T').c(17, 7, 2.8, 'c').r(16, 3, 2, 9, 'r').r(13, 6, 9, 2, 'r').l(5, 16, 12, 9, 'w').l(7, 18, 9, 20, 'T'),
  skateboard: p => p.g([[1, 7], [4, 7], [6, 10], [18, 10], [20, 7], [23, 7], [20, 13], [4, 13]], 'o').r(5, 13, 3, 2, 's').r(16, 13, 3, 2, 's').c(6, 17, 2.4, 'w').c(18, 17, 2.4, 'w').px(6, 17, 'r').px(18, 17, 'r').r(9, 11, 6, 1, 'y'),
  angrynote: p => p.g([[3, 3], [21, 3], [21, 17], [17, 21], [3, 21]], 'y').g([[21, 17], [17, 17], [17, 21]], 'Y').l(6, 7, 9, 9, 'r', 2).l(16, 7, 14, 9, 'r', 2).r(7, 11, 2, 2, 'k').r(15, 11, 2, 2, 'k').r(8, 16, 7, 1, 'k').px(7, 17, 'k').px(15, 17, 'k').r(10, 1, 4, 3, 'b'),
  secondgun: p => p.g([[2, 3], [15, 3], [15, 12], [8, 12], [4, 16], [5, 12], [2, 12]], 'w').g([[9, 10], [22, 10], [22, 18], [19, 18], [20, 22], [15, 18], [9, 18]], 'b').r(5, 6, 7, 1, 'k').r(5, 8, 5, 1, 'k').t(['w.w.w'], 13, 14, 1).px(13, 14, 'w').px(15, 14, 'w').px(17, 14, 'w'),
  executioner: p => p.l(4, 20, 11, 12, 'y', 3).g([[7, 6], [14, 1], [22, 11], [15, 16]], 'r').g([[14, 1], [16, 0], [23, 10], [22, 11]], 'w').g([[7, 6], [9, 4], [17, 14], [15, 16]], 'w').c(15, 8, 1.6, 'y'),
  growthserum: p => p.g([[3, 14], [10, 6], [17, 14], [10, 21]], 'w').c(6.5, 16.5, 5, 'w').c(16.5, 7, 5.4, 'v').g([[8, 9], [13, 3], [21, 11], [15, 17]], 'v').g([[7, 9], [15, 17], [10, 21], [3, 14]], 'w').l(16, 4, 19, 6, 'p').c(6.5, 16.5, 4.4, 'w'),
  soulvac: p => p.r(9, 9, 11, 11, 'B').c(14, 12, 4, 'c').c(14, 12, 2.4, 'w').px(13, 12, 'k').px(15, 12, 'k').r(10, 18, 3, 3, 'd').r(17, 18, 3, 3, 'd').l(9, 13, 4, 10, 'S', 2).l(4, 10, 4, 5, 'S', 2).g([[1, 1], [9, 1], [7, 5], [3, 5]], 'r').r(12, 6, 6, 3, 'd'),
  phoenix: p => p.g([[4, 9], [2, 3], [7, 6], [10, 1], [13, 6], [18, 2], [18, 9]], 'o').g([[7, 9], [8, 5], [11, 7], [14, 5], [15, 9]], 'y').e(11, 14, 8, 5.5, 'T').e(14, 17, 4, 2.6, 'n').l(18, 17, 21, 19, 'w', 2).l(3, 15, 1, 18, 'w', 2).e(8, 12, 2, 1.4, 't').r(3, 20, 17, 2, 's'),
  goldtoilet: p => p.r(5, 2, 13, 8, 'y').r(8, 4, 7, 1, 'Y').e(11.5, 12, 8, 3, 'y').e(11.5, 12, 6, 1.6, 'c').g([[5, 14], [18, 14], [15, 19], [8, 19]], 'y').r(6, 19, 11, 3, 'Y').r(16, 4, 2, 1, 'w').px(3, 4, 'w').px(20, 7, 'w'),
  megabat: p => p.l(4, 18, 9, 13, 'N', 3).g([[8, 13], [15, 3], [20, 1], [22, 4], [20, 8], [11, 16]], 'y').l(14, 7, 18, 4, 'w', 1).r(2, 19, 4, 3, 'r').px(6, 5, 'c').r(5, 7, 1, 3, 'c').r(4, 8, 3, 1, 'c').px(18, 15, 'c').r(17, 17, 1, 3, 'c').r(16, 18, 3, 1, 'c'),
  // --- interactables ---
  chest: p => p.r(3, 6, 18, 6, 'n').r(3, 12, 18, 8, 'T').r(3, 11, 18, 2, 'Y').r(6, 6, 2, 14, 'Y').r(16, 6, 2, 14, 'Y').r(10, 10, 4, 5, 'y').r(11, 12, 2, 2, 'k'),
  freechest: p => p.r(3, 6, 18, 6, 'g').r(3, 12, 18, 8, 'G').r(3, 11, 18, 2, 'w').r(6, 6, 2, 14, 'w').r(16, 6, 2, 14, 'w').r(10, 10, 4, 5, 'y').r(11, 12, 2, 2, 'k'),
  charge: p => p.e(11.5, 18, 9, 3.4, 'b').e(11.5, 18, 6, 1.8, 'c').g([[14, 2], [6, 11], [11, 11], [9, 18], [18, 8], [13, 8]], 'y'),
  greed: p => p.e(11.5, 10, 8, 7, 'y').r(7, 15, 9, 5, 'y').r(6, 9, 4, 4, 'r').r(13, 9, 4, 4, 'r').px(11, 14, 'k').px(12, 14, 'k').r(8, 17, 1, 3, 'k').r(11, 17, 1, 3, 'k').r(14, 17, 1, 3, 'k'),
  magnet: p => p.t(EM.pickupRange, 1, 1, 2),
  moai: p => p.g([[6, 2], [18, 2], [19, 8], [18, 13], [20, 21], [4, 21], [6, 13], [5, 8]], 'S').r(6, 2, 12, 4, 's').r(6, 7, 13, 2, 'd').r(7, 9, 3, 2, 'w').r(14, 9, 3, 2, 'w').px(9, 9, 'k').px(16, 9, 'k').g([[10, 8], [14, 8], [16, 15], [8, 15]], 's').r(8, 17, 9, 2, 'd').px(16, 16, 'd').r(3, 9, 2, 6, 's').r(19, 9, 2, 6, 's'),
  merchant: p => p.g([[2, 9], [4, 3], [20, 3], [22, 9]], 'r').r(6, 3, 3, 6, 'w').r(14, 3, 3, 6, 'w').r(3, 9, 2, 13, 'n').r(19, 9, 2, 13, 'n').r(3, 16, 18, 6, 'T').c(9, 14, 2, 'y').c(14, 14, 2, 'c'),
  microwave: p => p.r(2, 5, 20, 14, 's').r(4, 7, 12, 10, 'd').r(5, 8, 10, 8, 'o').c(10, 12, 2.6, 'y').r(17, 7, 4, 2, 'g').r(18, 11, 2, 2, 'r').r(18, 14, 2, 2, 'S').r(4, 19, 3, 2, 'd').r(17, 19, 3, 2, 'd'),
  challenge: p => p.l(4, 3, 18, 18, 's', 2).l(18, 3, 4, 18, 's', 2).l(3, 14, 8, 20, 'y', 2).l(20, 14, 15, 20, 'y', 2).r(2, 20, 3, 2, 'n').r(19, 20, 3, 2, 'n'),
  bosscurse: p => p.t(EM.difficulty, 1, 3, 2, 'v').r(5, 9, 4, 4, 'g').r(15, 9, 4, 4, 'g'),
  pot: p => p.e(11.5, 14, 8, 7, 'o').r(7, 4, 9, 4, 'o').r(6, 3, 11, 2, 'n').r(5, 12, 14, 2, 'n').px(8, 10, 'w').px(7, 11, 'w'),
  portal: p => p.c(11.5, 11.5, 10, 'v').c(11.5, 11.5, 7, 'k').c(11.5, 11.5, 6, 'P').c(13, 10, 3, 'p').px(12, 9, 'w').px(3, 6, 'w').px(20, 17, 'w'),
  portalopen: p => p.c(11.5, 11.5, 10, 'g').c(11.5, 11.5, 7, 'k').c(11.5, 11.5, 6, 'G').c(13, 10, 3, 'y').px(12, 9, 'w'),
  boss: p => p.t(EM.difficulty, 1, 4, 2, 'e').r(5, 10, 4, 4, 'k').r(15, 10, 4, 4, 'k').g([[2, 1], [6, 6], [2, 8]], 'y').g([[22, 1], [18, 6], [22, 8]], 'y'),
  // --- status / misc ---
  burn: p => p.g([[12, 1], [18, 9], [19, 16], [15, 22], [8, 22], [4, 16], [6, 9], [9, 12]], 'o').g([[12, 10], [15, 16], [13, 21], [10, 21], [8, 16]], 'y'),
  freeze: p => { for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.52; p.l(11.5 - Math.cos(a) * 9, 11.5 - Math.sin(a) * 9, 11.5 + Math.cos(a) * 9, 11.5 + Math.sin(a) * 9, 'c', 2); } return p.c(12, 12, 2, 'w'); },
  poison: p => p.t(EM.lifesteal, 1, 1, 2, 'g').c(9, 14, 1.5, 'w'),
  rage: p => p.c(11.5, 12, 9, 'r').l(5, 7, 9, 10, 'k', 2).l(17, 7, 13, 10, 'k', 2).r(7, 11, 3, 2, 'w').r(14, 11, 3, 2, 'w').r(7, 16, 10, 3, 'w').r(9, 16, 1, 3, 'k').r(12, 16, 1, 3, 'k').r(15, 16, 1, 3, 'k'),
  clock: p => p.c(11.5, 12, 9.4, 's').c(11.5, 12, 7, 'w').r(11, 6, 2, 7, 'k').r(11, 11, 5, 2, 'r').r(10, 1, 4, 2, 'S'),
  nuke: p => p.c(11.5, 13, 8, 'd').l(16, 6, 19, 3, 'n', 2).px(20, 2, 'y').px(21, 3, 'o').px(21, 1, 'o').px(8, 9, 'w').px(7, 10, 'w').px(8, 10, 'w'),
  kills: p => p.t(EM.difficulty, 1, 2, 2), gold: p => p.t(EM.goldGain, 1, 1, 2), silver: p => p.t(EM.silverGain, 1, 1, 2), heart: p => p.t(EM.maxHp, 1, 1, 2), xp: p => p.t(EM.xpGain, 1, 1, 2),
  lock: p => p.r(5, 10, 14, 12, 'y').r(7, 3, 3, 8, 's').r(14, 3, 3, 8, 's').r(7, 2, 10, 3, 's').r(11, 13, 2, 3, 'k').r(10, 13, 4, 2, 'k').r(11, 16, 2, 3, 'k'),
  refresh: p => p.t(['...bbbbb..b', '..bbbbbbbbb', '.bb....bbbb', 'bb....bbbbb', 'bb.........', '...........', '.........bb', 'bbbbb....bb', 'bbbb....bb.', 'bbbbbbbbb..', 'b..bbbbb...'], 1, 1, 2),
  banish: p => p.t(['rr.......rr', 'rrr.....rrr', '.rrr...rrr.', '..rrr.rrr..', '...rrrrr...', '....rrr....', '...rrrrr...', '..rrr.rrr..', '.rrr...rrr.', 'rrr.....rrr', 'rr.......rr'], 1, 1, 2),
  skip: p => p.g([[2, 4], [11, 12], [2, 20]], 'y').g([[11, 4], [20, 12], [11, 20]], 'y').r(20, 4, 2, 16, 'y'),
  check: p => p.l(3, 12, 8, 17, 'g', 4).l(8, 17, 18, 5, 'g', 4),
  shop: p => D.merchant(p), quests: p => p.r(4, 3, 15, 19, 'w').r(8, 1, 7, 4, 's').r(7, 8, 2, 2, 'g').r(11, 8, 6, 2, 'S').r(7, 12, 2, 2, 'g').r(11, 12, 6, 2, 'S').r(7, 16, 2, 2, 'r').r(11, 16, 6, 2, 'S'),
  codex: p => p.r(3, 3, 17, 18, 'B').r(5, 18, 15, 3, 'w').r(3, 3, 3, 18, 'b').c(13, 10, 4, 'w').r(11, 9, 1, 2, 'k').r(14, 9, 1, 2, 'k').r(11, 13, 4, 1, 'k'),
  settings: p => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.r(Math.round(10.5 + Math.cos(a) * 8), Math.round(10.5 + Math.sin(a) * 8), 3, 3, 's'); } return p.c(11.5, 11.5, 7.4, 's').c(11.5, 11.5, 3, 'd'); },
  help: p => p.c(11.5, 11.5, 10, 'b').t(['.www.', 'ww.ww', '...ww', '..ww.', '..w..', '.....', '..w..'], 9, 6, 1).r(11, 16, 2, 2, 'w').r(9, 6, 6, 2, 'w').r(13, 7, 2, 4, 'w').r(11, 10, 3, 2, 'w').r(11, 11, 2, 3, 'w'),
  weapon: p => p.t(EM.damage, 1, 1, 2), character: p => p.c(11.5, 8, 6, 't').g([[3, 22], [6, 15], [17, 15], [20, 22]], 'b').r(8, 7, 2, 2, 'k').r(13, 7, 2, 2, 'k'), enemy: p => p.e(11.5, 13, 9, 8, 'g').r(6, 10, 4, 4, 'w').r(13, 10, 4, 4, 'w').r(8, 11, 2, 2, 'k').r(13, 11, 2, 2, 'k').r(8, 17, 7, 2, 'k'),
  arrow: p => p.g([[12, 1], [22, 21], [12, 16], [2, 21]], 'y'), unknown: p => p.r(9, 3, 7, 3, 'S').r(14, 5, 3, 6, 'S').r(10, 9, 5, 3, 'S').r(10, 11, 3, 4, 'S').r(10, 18, 3, 3, 'S'),
  mouse: p => p.e(11.5, 12, 7, 10, 'w').r(11, 2, 1, 9, 'k').r(4, 11, 15, 1, 'k').r(11, 5, 2, 4, 'r'), trophy: p => p.r(6, 2, 12, 10, 'y').r(3, 4, 3, 5, 'Y').r(18, 4, 3, 5, 'Y').r(9, 12, 6, 3, 'y').r(11, 15, 2, 3, 'Y').r(7, 18, 10, 3, 'n').r(8, 4, 2, 5, 'w'),
};
const cv = new Map(), urls = new Map();
export function iconCanvas(key) {
  let c = cv.get(key); if (c) return c; const p = new Pen(24), [kind, id] = key.includes(':') ? key.split(':') : ['', key];
  try {
    if (kind === 'tome') { const [col, em] = TOME_LOOK[id] || ['r', 'damage']; p.r(3, 2, 18, 20, col).r(3, 2, 3, 20, 'd').r(5, 19, 16, 2, 'w').r(6, 2, 1, 17, 'y'); const e = EM[em || id] || EM.damage, o = new Pen(24); o.t(e, 8, 5 + (11 - e.length >> 1)); const n = o.d.slice(); for (let y = 1; y < 23; y++) for (let x = 1; x < 23; x++) if (!n[y * 24 + x] && (n[y * 24 + x - 1] || n[y * 24 + x + 1] || n[(y - 1) * 24 + x] || n[(y + 1) * 24 + x]) && x > 6 && x < 21 && y > 2 && y < 19) p.px(x, y, 'k'); n.forEach((v, i) => { if (v) p.d[i] = v; }); }
    else if (kind === 'stat') { const e = EM[id] || EM.damage; p.t(e, 1 + (11 - Math.max(...e.map(r => r.length))), 1 + (11 - e.length), 2); }
    else (D[id] || D.unknown)(p);
  } catch (e) { console.warn('[icon]', key, e); }
  c = p.finish(); cv.set(key, c); return c;
}
export function iconURL(key) { let u = urls.get(key); if (!u) { u = iconCanvas(key).toDataURL(); urls.set(key, u); } return u; }
export const hasIcon = (id) => !!D[id];
export const ALL_ICONS = () => [...Object.keys(D), ...Object.keys(EM).map(k => 'stat:' + k), ...Object.keys(TOMES).map(k => 'tome:' + k)];
export function icon(key, cls = '') { const i = new Image(); i.src = iconURL(key); i.className = 'ic ' + cls; i.alt = ''; i.draggable = false; return i; }
// 3D portraits come from the art module; they are requested a few per frame so big grids never hitch.
const queue = [], FALL = { character: 'character', weapon: 'weapon', enemy: 'enemy', boss: 'boss', pickup: 'gold' };
let art = null; export const bindArt = (a) => { art = a; };
const load = (img, kind, id) => { try { const u = art?.portrait(kind, id); if (typeof u === 'string' && u.length > 40) { img.onerror = () => { img.onerror = null; img.src = iconURL(FALL[kind]); }; img.src = u; img.classList.add('p3'); return; } } catch (e) { console.warn('[portrait]', kind, id, e?.message || e); } img.src = iconURL(FALL[kind]); };
export function portrait(kind, id, cls = '', now = false) { const i = new Image(); i.className = 'ic ' + cls; i.alt = ''; i.draggable = false; if (now) load(i, kind, id); else { i.src = iconURL('unknown'); queue.push([i, kind, id]); } return i; }
export function pumpPortraits(n = 3) { while (n-- > 0 && queue.length) { const [i, k, id] = queue.shift(); if (!i.isConnected) { if ((i._try = (i._try || 0) + 1) < 60) queue.push([i, k, id]); continue; } load(i, k, id); } }
export function thing(kind, id, cls, now) { return kind === 'weapon' ? portrait('weapon', id, cls, now) : kind === 'tome' ? icon('tome:' + id, cls) : kind === 'stat' ? icon(EM[id] ? 'stat:' + id : id.startsWith('xp') ? 'silver' : id, cls) : icon(id, cls); }
export const rarityColor = (r) => RARITIES[r]?.color || '#9fb0a8';
