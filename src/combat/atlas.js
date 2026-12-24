// Ink atlases painted in code: brushed particle sprites and a hand-lettered number/word face.
// Sprites are white = effect colour, black = ink, so every scrap carries its own drawn outline.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d') }; };
const tex = (c) => { const t = new THREE.CanvasTexture(c); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace; return t; };
const TAU = Math.PI * 2, INK = '#000';

export const SPR = { square: 0, dot: 1, puff: 2, spark: 3, flame: 4, shard: 5, ring: 6, heart: 7, flake: 8, star: 9, stink: 10, coin: 11, bolt: 12, plus: 13, streak: 14, skull: 15, splat: 16, splat2: 17, splat3: 18, scrap: 19, stroke: 20, crack: 21 };
const S = 64; // cell size, 8 x 4 cells
export function particleAtlas() {
  const { c, g } = canvas(S * 8, S * 4), rng = makeRng(77), r = () => (rng.next ? rng.next() : rng()), rr = (a, b) => a + (b - a) * r();
  const cell = (i, f) => { g.save(); g.beginPath(); g.rect((i % 8) * S, (i >> 3) * S, S, S); g.clip(); g.translate((i % 8) * S + S / 2, (i >> 3) * S + S / 2); g.lineJoin = g.lineCap = 'round'; f(); g.restore(); };
  const poly = (pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); };
  const inked = (w = 5, l = '#fff') => { g.lineWidth = w; g.strokeStyle = INK; g.stroke(); g.fillStyle = l; g.fill(); };
  // irregular outline around an ellipse
  const blob = (x, y, R, rough = 0.12, n = 22, sy = 1) => poly(Array.from({ length: n }, (_, i) => { const a = i / n * TAU, q = R * (1 + rr(-rough, rough)); return [x + Math.cos(a) * q, y + Math.sin(a) * q * sy]; }));
  // tapered pen line
  const pen = (x0, y0, x1, y1, w0, w1, col = '#fff') => { const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d; poly([[x0 + nx * w0, y0 + ny * w0], [x1 + nx * w1, y1 + ny * w1], [x1 - nx * w1, y1 - ny * w1], [x0 - nx * w0, y0 - ny * w0]]); g.fillStyle = col; g.fill(); };
  const bristle = (R, n, col) => { g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < n; i++) pen(rr(-R, R), rr(-R, R), rr(-R, R), rr(-R, R), rr(0.4, 1.6), 0.2, col); g.globalCompositeOperation = 'source-over'; };
  cell(0, () => { poly([[-19, -15], [-3, -19], [18, -14], [20, 6], [14, 17], [-9, 19], [-20, 8]]); inked(6); g.fillStyle = '#c8c8c8'; poly([[14, 17], [-9, 19], [-20, 8], [-4, 9], [12, 3], [20, 6]]); g.fill(); });
  cell(1, () => { blob(0, 0, 22, 0.09); g.fillStyle = '#fff'; g.fill(); });
  cell(2, () => { for (const [x, y, q] of [[0, 4, 20], [-12, 6, 12], [13, 5, 13], [-6, -9, 13], [8, -8, 12]]) { blob(x, y, q, 0.08); g.fillStyle = '#d8d8d8'; g.fill(); } g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(rr(-14, 14), rr(-10, 14), rr(5, 12), rr(0, TAU), rr(1, 3) + 3); g.lineWidth = rr(1.2, 2.6); g.strokeStyle = i & 1 ? '#fff' : '#6e6e6e'; g.stroke(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) pen(rr(-28, 28), rr(-28, 28), rr(-28, 28), rr(-28, 28), rr(0.5, 1.4), 0.3); g.globalCompositeOperation = 'source-over'; });
  cell(3, () => { const n = 9; for (let i = 0; i < n; i++) { const a = i / n * TAU + rr(-0.2, 0.2), l = i % 2 ? rr(15, 21) : rr(25, 30); pen(0, 0, Math.cos(a) * l, Math.sin(a) * l, 5.5, 0.6, INK); } for (let i = 0; i < n; i++) { const a = i / n * TAU + rr(-0.1, 0.1), l = i % 2 ? 12 : 23; pen(0, 0, Math.cos(a) * l, Math.sin(a) * l, 3.6, 0.3); } });
  cell(4, () => { g.beginPath(); g.moveTo(2, -29); g.bezierCurveTo(-3, -12, -19, -4, -15, 12); g.bezierCurveTo(-12, 27, 13, 28, 16, 11); g.bezierCurveTo(18, 0, 7, -3, 9, -14); g.bezierCurveTo(4, -12, 1, -20, 2, -29); inked(4); g.beginPath(); g.ellipse(1, 11, 6, 9, 0.2, 0, TAU); g.fillStyle = '#d0d0d0'; g.fill(); });
  cell(5, () => { poly([[-14, -20], [2, -25], [17, -9], [9, 4], [13, 22], [-7, 14], [-19, 3]]); inked(6); g.fillStyle = '#b5b5b5'; poly([[17, -9], [9, 4], [13, 22], [2, 2]]); g.fill(); });
  cell(6, () => { for (let i = 0; i < 60; i++) { const a = i / 60 * 5.7 + 0.4, w = 1.2 + 4.2 * Math.sin(i / 60 * 3.0 + 0.15); g.beginPath(); g.arc(Math.cos(a) * (22 + rr(-0.6, 0.6)), Math.sin(a) * 22, w, 0, TAU); g.fillStyle = '#fff'; g.fill(); } });
  cell(7, () => { g.beginPath(); g.moveTo(0, 23); g.bezierCurveTo(-32, 0, -23, -25, -8, -20); g.bezierCurveTo(-2, -18, 0, -12, 0, -9); g.bezierCurveTo(1, -14, 6, -21, 13, -20); g.bezierCurveTo(28, -17, 26, 4, 0, 23); inked(6); });
  cell(8, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.1, x = Math.cos(a), y = Math.sin(a), l = rr(22, 28); pen(0, 0, x * l, y * l, 2.6, 0.9); for (const s of [-1, 1]) pen(x * l * 0.55, y * l * 0.55, Math.cos(a + s * 0.45) * l * 0.88, Math.sin(a + s * 0.45) * l * 0.88, 1.8, 0.6); } });
  cell(9, () => { for (const [a, l] of [[0, 17], [Math.PI, 15], [Math.PI / 2, 28], [-Math.PI / 2, 28]]) pen(0, 0, Math.cos(a) * l, Math.sin(a) * l, 5, 0.3); blob(0, 0, 6, 0.05); g.fillStyle = '#fff'; g.fill(); });
  cell(10, () => { g.beginPath(); g.moveTo(-4, 26); g.bezierCurveTo(-24, 10, 18, 4, 2, -8); g.bezierCurveTo(-12, -18, 12, -20, 6, -28); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); });
  cell(11, () => { blob(0, 0, 22, 0.04); inked(6); g.lineWidth = 2.5; g.strokeStyle = '#8a8a8a'; g.beginPath(); g.arc(0, 0, 14, 0.4, 5.6); g.stroke(); });
  cell(12, () => { poly([[6, -28], [-15, 3], [-2, 2], [-9, 28], [16, -6], [2, -5]]); inked(5); });
  cell(13, () => { pen(0, -24, 1, 24, 5, 4); pen(-23, 1, 23, -1, 4, 5); });
  cell(14, () => { poly([[-2, -30], [4, -20], [6, 0], [3, 18], [0, 30], [-3, 17], [-5, -2]]); g.fillStyle = '#fff'; g.fill(); });
  cell(15, () => { blob(0, -5, 20, 0.05, 20, 0.95); inked(5); poly([[-10, 10], [10, 10], [8, 23], [-8, 23]]); inked(4); g.fillStyle = INK; for (const x of [-8, 8]) { blob(x, -3, 5.5, 0.12); g.fillStyle = INK; g.fill(); } poly([[0, 4], [-3, 10], [3, 10]]); g.fill(); for (const x of [-4, 0, 4]) pen(x, 13, x, 23, 0.9, 0.9, INK); });
  // ink splatters: a wet body, thrown fingers and satellite drops
  for (const [i, seedR, arms] of [[16, 11, 11], [17, 9, 14], [18, 13, 8]]) cell(i, () => { g.fillStyle = '#fff'; blob(0, 0, seedR, 0.25, 26); g.fill(); for (let k = 0; k < arms; k++) { const a = rr(0, TAU), l = rr(12, 25), x = Math.cos(a), y = Math.sin(a); pen(0, 0, x * l, y * l, rr(2.5, 4.5), rr(0.5, 1.2)); blob(x * (l + rr(1, 4)), y * (l + rr(1, 4)), rr(0.8, 2.8), 0.2, 9); g.fill(); } });
  cell(19, () => { const pts = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = (i % 2 ? 1 : 0.86) * rr(18, 26); pts.push([Math.cos(a) * q * 1.05, Math.sin(a) * q * 0.72]); } poly(pts); inked(5); bristle(24, 6, '#bdbdbd'); });
  cell(20, () => { for (let i = 0; i < 26; i++) { const y = -13 + i, l = 30 * Math.sqrt(Math.max(0, 1 - (y / 14) ** 2)) * rr(0.72, 1); pen(-l * rr(0.8, 1), y, l * rr(0.5, 1), y + rr(-1, 1), rr(0.5, 1.1), rr(0.2, 0.7)); } });
  cell(21, () => { for (let k = 0; k < 6; k++) { let a = k / 6 * TAU + rr(-0.3, 0.3), x = 0, y = 0, w = 2.8; for (let j = 0; j < 4; j++) { const nx = x + Math.cos(a) * 7, ny = y + Math.sin(a) * 7; pen(x, y, nx, ny, w, w * 0.65); x = nx; y = ny; w *= 0.65; a += rr(-0.8, 0.8); } } });
  return tex(c);
}

// ---- lettering. Strokes on a 6 x 9 grid; 's' = smooth curve through the points, 'l' = straight segments
const F = {
  0: 's3,0 .8,1.6 .3,4.5 .9,7.6 3,9 5.2,7.4 5.7,4.4 5.1,1.5 3,.1', 1: 'l1.4,1.9 3.3,0 3.1,9', 2: 's.7,2.3 1.6,.5 3.6,0 5.1,1.3 4.8,3.4 3,5.9 .5,8.7|l.5,8.7 5.8,8.4', 3: 's.8,1.2 2.6,0 4.7,.8 4.7,2.9 2.4,4.1|s2.4,4.1 4.9,4.8 5.4,6.8 3.6,8.9 .5,8.2',
  4: 'l4.3,9 4.2,0 .3,6.1 5.9,5.9', 5: 'l5.3,.1 1.3,.3 1,3.9|s1,3.9 3.2,3.3 5.3,4.7 5.2,7.3 3.2,9 .5,8.2', 6: 's4.8,.2 2.2,1.8 .6,5 .9,8 3,9 5.2,7.7 5.2,5.4 3.3,4.4 .8,6', 7: 'l.4,.4 5.7,.1 2.2,9',
  8: 's4.9,1.2 3,0 1.1,1.2 1.7,3.3 4.6,5.4 5.3,7.5 3,9 .6,7.4 1.3,5.2 4.3,3.2 4.9,1.2', 9: 's5.2,2.8 3.6,.1 1.2,.9 .8,3.2 2.6,4.9 5,3.4 5.2,2.6 5,6 3.6,9',
  '!': 'l1.2,0 1,5.8|l1,8.5 1,8.8', '%': 's1.4,.5 .3,1.8 1.4,3.2 2.5,1.8 1.4,.5|s4.6,5.8 3.5,7.2 4.6,8.6 5.7,7.2 4.6,5.8|l5.2,.4 .8,8.8', '+': 'l3,2 3,7.4|l.5,4.8 5.5,4.6', '-': 'l.8,4.8 4.8,4.6', '.': 'l.8,8.5 .9,8.8', ',': 'l1,8.2 .5,9.6', "'": 'l1,0 .8,2', '?': 's.7,1.8 2,.1 4.6,.8 4.6,3 2.7,4.6 2.6,6.2|l2.6,8.5 2.6,8.8', '/': 'l4.6,0 .6,9', ':': 'l1,3 1,3.3|l1,7.4 1,7.7', '*': 'l3,2 3,7|l.8,3.2 5.2,5.8|l5.2,3.2 .8,5.8',
  A: 'l.2,9 3,0 5.8,9|l1.3,5.9 4.7,5.7', B: 'l.8,0 .8,9|s.8,.1 4.2,.3 4.6,2.6 .9,4.2|s.9,4.2 4.8,4.6 5.2,7.4 .8,8.9', C: 's5.3,1.5 3.2,0 .9,1.8 .4,5 1.4,8.2 3.6,9 5.5,7.6', D: 'l.8,0 .8,9|s.6,.1 3.8,.6 5.6,3.4 5.1,7 3,8.7 .7,8.9', E: 'l5.2,.2 .9,.2 .8,8.9 5.3,8.7|l.8,4.3 4.4,4.1', F: 'l5.3,.2 .9,.2 .8,9|l.8,4.4 4.4,4.2',
  G: 's5.2,1.5 3.1,0 .9,1.8 .4,5 1.5,8.3 3.6,9 5.3,7.6|l3.3,5.2 5.5,5.1 5.4,9', H: 'l.8,0 .8,9|l5.2,0 5.2,9|l.8,4.5 5.2,4.3', I: 'l1.2,0 1.1,9', J: 's4.6,0 4.6,6.4 3.4,8.9 .8,7.6', K: 'l.8,0 .8,9|l5.2,.1 1,4.8 5.5,9', L: 'l.9,0 .8,8.8 5.2,8.6', M: 'l.3,9 .9,0 3,5.6 5.1,0 5.7,9', N: 'l.7,9 .8,0 5.2,9 5.3,0', O: 's3,0 .7,1.8 .2,4.6 1,7.8 3,9 5.3,7.5 5.8,4.4 5,1.4 3,.1',
  P: 'l.8,0 .8,9|s.8,.1 4.6,.4 5.2,2.7 3.6,4.7 .8,4.9', Q: 's3,0 .7,1.8 .2,4.6 1,7.8 3,9 5.3,7.5 5.8,4.4 5,1.4 3,.1|l3.6,6.6 5.8,9.4', R: 'l.8,0 .8,9|s.8,.1 4.6,.4 5.2,2.7 3.6,4.7 .8,4.9|l2.6,4.9 5.5,9', S: 's5,1.3 3,0 1,1.2 1.2,3.4 4.5,5.2 5.2,7.2 3.2,9 .6,7.9', T: 'l.2,.3 5.8,.1|l3,.2 3,9', U: 's.7,0 .8,6 1.6,8.6 3.4,9 5,7.6 5.3,4 5.3,0', V: 'l.3,0 3,9 5.7,0', W: 'l.1,0 1.6,9 3,3.4 4.4,9 5.9,0', X: 'l.5,0 5.5,9|l5.4,0 .5,9', Y: 'l.4,0 3,4.6 5.6,0|l3,4.6 2.9,9', Z: 'l.6,.2 5.5,.1 .5,8.8 5.6,8.6',
};
export const GLYPH = new Map(); // char -> {i, w (advance), l (left bearing)} in 1/8 cell units
export function fontAtlas() {
  const U = 8, W = 8 * U, H = 10 * U, { c, g } = canvas(W * 16, H * 4), rng = makeRng(5), r = () => (rng.next ? rng.next() : rng()); let i = 0;
  const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  for (const ch in F) {
    const dabs = [], tilt = (r() - 0.5) * 0.05; let lo = 9, hi = 0;
    for (const st of F[ch].split('|')) {
      const pts = st.slice(1).split(' ').map(q => q.split(',').map(Number)), line = [], n = pts.length;
      for (let k = 0; k < n - 1; k++) { const a = pts[Math.max(0, k - 1)], b = pts[k], d = pts[k + 1], e = pts[Math.min(n - 1, k + 2)]; for (let s = 0; s < 26; s++) { const t = s / 26; line.push(st[0] === 's' ? [cr(a[0], b[0], d[0], e[0], t), cr(a[1], b[1], d[1], e[1], t)] : [b[0] + (d[0] - b[0]) * t, b[1] + (d[1] - b[1]) * t]); } } line.push(pts[n - 1]);
      line.forEach(([x, y], k) => { const q = line[Math.min(line.length - 1, k + 1)], o = line[Math.max(0, k - 1)], an = Math.atan2(q[1] - o[1], q[0] - o[0]), k1 = k / (line.length - 1); // broad nib held at ~40 degrees
        const w = (0.62 + 0.42 * Math.abs(Math.sin(an + 0.7))) * (0.82 + 0.18 * Math.sin(k1 * 3.1)) * (k1 > 0.86 ? 1 - (k1 - 0.86) * 2.6 : 1); dabs.push([x + (4.5 - y) * tilt, y, w]); lo = Math.min(lo, x); hi = Math.max(hi, x); });
    }
    g.save(); g.beginPath(); g.rect((i % 16) * W, (i >> 4) * H, W, H); g.clip(); g.translate((i % 16) * W + U * 1.15, (i >> 4) * H + U * 1.25);
    for (const [grow, col] of [[0.62, '#000'], [0, '#fff']]) { g.fillStyle = col; for (const [x, y, w] of dabs) { g.beginPath(); g.arc(x * 0.95 * U, y * 0.83 * U, (w * 0.92 + grow) * U, 0, TAU); g.fill(); } }
    g.restore(); GLYPH.set(ch, { i, w: (hi - lo) * 0.95 + 1.75, l: lo * 0.95 + 1.15 - 0.85 }); i++;
  }
  return tex(c);
}
