// The printmaker's bench: turns grey drawings and 3D portraits into ink engravings, and makes paper, torn edges and ornament.
export const INK = '#15110f', BONE = '#ddd2ba', BLOOD = '#a01a10', GILT = '#a8833a';
export const PIGMENT = { common: '#4a4238', uncommon: '#3f5a49', rare: '#2f4b66', epic: '#8c1a14', legendary: '#80590f' }; // iron gall, verdigris, indigo, madder, gilt
const mk = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
let seed = 7; export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
// src canvas -> engraving. period: distance between burin lines in px; tint: how much of the source colour washes over the paper
export function engrave(src, { period = 6, tint = 0, levels = false, edge = 0, flat = false, gamma = 1 } = {}) {
  const w = src.width, h = src.height, out = mk(w, h), g = src.getContext('2d', { willReadFrequently: true }), a = g.getImageData(0, 0, w, h).data, og = out.getContext('2d'), im = og.createImageData(w, h), o = im.data, n = w * h, L = new Float32Array(n);
  let lo = 0, hi = 1; for (let i = 0; i < n; i++) L[i] = (a[i * 4] * 0.3 + a[i * 4 + 1] * 0.59 + a[i * 4 + 2] * 0.11) / 255;
  if (levels) { const H = new Uint32Array(64); let t = 0; for (let i = 0; i < n; i++) if (a[i * 4 + 3] > 128) { H[Math.min(63, L[i] * 64 | 0)]++; t++; } let s = 0; for (let i = 0; i < 64; i++) { s += H[i]; if (s < t * 0.04) lo = i / 64; if (s < t * 0.93) hi = (i + 1) / 64; } if (hi - lo < 0.2) hi = lo + 0.2; }
  const P = [221, 210, 186], K = [21, 17, 15];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = i * 4, al = a[j + 3]; if (!al) continue; let v = Math.min(1, Math.max(0, (L[i] - lo) / (hi - lo))); if (gamma !== 1) v = v ** gamma;
    let ink;
    if (flat) ink = 1 - sm(0.3, 0.46, v);
    else {
      const wob = Math.sin(x * 0.021 + y * 0.013) * 1.6 + Math.sin(y * 0.05 - x * 0.017) * 0.9, q = Math.abs((((x + y * 0.62 + wob * period * 0.35) / period) % 1 + 1) % 1 - 0.5) * 2, q2 = Math.abs((((x * 0.55 - y + wob * 2) / period) % 1 + 1) % 1 - 0.5) * 2, aa = 1.5 / period;
      const t1 = (0.86 - v) * 1.05, t2 = (0.42 - v) * 1.7; ink = Math.max(v < 0.86 ? sm(q - aa, q + aa, t1 > 0 ? t1 : 0) * sm(0, 0.12, t1) : 0, t2 > 0 ? sm(q2 - aa, q2 + aa, t2) : 0, 1 - sm(0.07, 0.15, v));
    }
    if (edge && x && y && x < w - 1 && y < h - 1) { const e = Math.abs(L[i - 1] - L[i + 1]) + Math.abs(L[i - w] - L[i + w]) + (Math.abs(a[j - 1] - a[j + 7]) + Math.abs(a[j + 3 - w * 4] - a[j + 3 + w * 4])) / 255; const c = (Math.abs(a[j - 4] - a[j + 4]) + Math.abs(a[j - 2] - a[j + 6])) / 255; ink = Math.max(ink, sm(edge, edge * 2.2, e + c * 0.5)); }
    for (let k = 0; k < 3; k++) { let p = P[k]; if (tint) { const m = (a[j] + a[j + 1] + a[j + 2]) / 3 || 1; p = p * (1 - tint + tint * Math.min(1.5, a[j + k] / m)); } o[j + k] = p + (K[k] - p) * ink; } o[j + 3] = al;
  }
  og.putImageData(im, 0, 0); return out;
}
// aged paper tile, seamless enough at page size
export function paper(w, h, base = [216, 204, 178], dark = 1) {
  const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, N = 512, V = new Float32Array(N * 64).map(rnd);
  const n = (x, y, sx, sy, o) => { const cx = Math.round(w / sx), cy = Math.round(h / sy); x = x / w * cx; y = y / h * cy; const X = Math.floor(x), Y = Math.floor(y), f = x - X, e = y - Y, q = (i, j) => V[((j % cy) * 37 + (i % cx) + o * 4111 + (j % cy) * (j % cy) * 11) % V.length], u = f * f * (3 - 2 * f), v = e * e * (3 - 2 * e); return (q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v; }; // wraps at the tile edge
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = n(x, y, 90, 90, 1), b = n(x, y, 23, 23, 2), f = n(x, y, 2.2, 9, 3) - 0.5, s = n(x, y, 1.3, 1.3, 4) - 0.5, st = Math.max(0, n(x, y, 46, 46, 5) - 0.78) * 0.8; let k = 1 + ((a - 0.5) * 0.12 + (b - 0.5) * 0.05 + f * 0.05 + s * 0.05 - st * 0.35) * dark; const i = (y * w + x) * 4; d[i] = base[0] * k; d[i + 1] = base[1] * k * (1 - st * 0.12); d[i + 2] = base[2] * k * (1 - st * 0.3); d[i + 3] = 255; }
  g.putImageData(im, 0, 0); g.globalAlpha = 0.16; g.strokeStyle = '#5b4a30'; g.lineWidth = 0.7; for (let i = 0; i < w * h / 9000; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8 + 3, x + Math.cos(a) * 16, y + Math.sin(a) * 16); g.stroke(); }
  return c;
}
// CSS polygon with irregular torn sides; r = tear depth in rem
export function torn(nx, ny, r, s) {
  seed = s * 7919; const p = [], j = () => { const q = rnd(); return (q * q * r + (rnd() < 0.12 ? r * 0.7 : 0)).toFixed(3); };
  for (let i = 0; i < nx; i++) p.push(`${((i + rnd() * 0.7) / nx * 100).toFixed(2)}% ${j()}rem`); for (let i = 0; i < ny; i++) p.push(`calc(100% - ${j()}rem) ${((i + rnd() * 0.7) / ny * 100).toFixed(2)}%`);
  for (let i = nx; i > 0; i--) p.push(`${((i - rnd() * 0.7) / nx * 100).toFixed(2)}% calc(100% - ${j()}rem)`); for (let i = ny; i > 0; i--) p.push(`${j()}rem ${((i - rnd() * 0.7) / ny * 100).toFixed(2)}%`);
  return `polygon(${p.join(',')})`;
}
// one dragged brush stroke, white on transparent, used as a mask for bars
export function brush(w, h, s = 3) {
  const c = mk(w, h), g = c.getContext('2d'); seed = s * 104729; g.fillStyle = '#fff'; const top = [], bot = []; for (let i = 0; i <= 60; i++) { const k = i / 60, tp = Math.min(1, k * 14) * Math.min(1, (1 - k) * 7 + 0.35), m = h / 2 + Math.sin(k * 5 + s) * h * 0.05; top.push([k * w, m - h * 0.4 * tp - rnd() * h * 0.07]); bot.unshift([k * w, m + h * 0.4 * tp + rnd() * h * 0.08]); }
  g.beginPath(); [...top, ...bot].forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { const y = rnd() * h, x = w * (0.3 + rnd() * 0.7), l = w * (0.05 + rnd() * 0.3); g.globalAlpha = 0.25 + rnd() * 0.6; g.lineWidth = 0.6 + rnd() * h * 0.05; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd() - 0.5) * 3); g.stroke(); }
  g.globalAlpha = 1; for (let i = 0; i < 9; i++) { g.lineWidth = h * (0.03 + rnd() * 0.06); g.beginPath(); const y = rnd() * h; g.moveTo(w * (0.94 + rnd() * 0.05), y); g.lineTo(w + 4, y); g.stroke(); }
  return c;
}
export const url = (c) => `url(${c.toDataURL()})`;
const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}'>${body}</svg>`)}")`;
// etched ornaments as CSS images
export function ornaments(c = INK, c2 = c) {
  const leaf = (x, y, a, s) => `<path transform='translate(${x} ${y}) rotate(${a}) scale(${s})' d='M0 0C3 -7 12 -9 19 -2C12 3 5 4 0 0ZM3 -1L15 -2' fill='${c}' stroke='${c}' stroke-width='.4'/>`;
  const vine = (m) => `<g transform='${m}'><path d='M4 4L42 4M4 4L4 42M4 9C16 9 24 14 26 26M9 4C9 16 14 24 26 26M26 26C32 30 38 26 36 20C35 16 30 17 31 21' fill='none' stroke='${c}' stroke-width='1.5'/>${leaf(16, 9, 20, 0.7)}${leaf(9, 18, 60, 0.7)}<circle cx='26' cy='26' r='2.6' fill='${c2}'/></g>`;
  let rule = `<path d='M0 9L78 8M122 8L200 9' stroke='${c}' stroke-width='1.3'/><path d='M30 11.5L80 11M120 11L170 11.5' stroke='${c}' stroke-width='.6'/><path d='M100 1L108 9L100 17L92 9Z' fill='${c2}'/><path d='M84 9L90 5L88 9L90 13ZM116 9L110 5L112 9L110 13Z' fill='${c}'/>`;
  let back = ''; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283, r = i % 2 ? 34 : 44; back += `<path d='M${60 + Math.cos(a) * 19} ${100 + Math.sin(a) * 19}L${60 + Math.cos(a) * r} ${100 + Math.sin(a) * r}' stroke='${c}' stroke-width='${i % 2 ? 1 : 2.2}'/>`; }
  back += `<circle cx='60' cy='100' r='17' fill='none' stroke='${c}' stroke-width='1.4'/><path d='M44 100Q60 86 76 100Q60 114 44 100Z' fill='none' stroke='${c}' stroke-width='1.6'/><circle cx='60' cy='100' r='5' fill='${c2}'/>`; for (const y of [22, 178]) back += `<path d='M60 ${y - 14}L66 ${y}L60 ${y + 14}L54 ${y}Z' fill='${c}'/>`; for (let i = 0; i < 14; i++) back += `<path d='M${8 + i * 8} 8L${4 + i * 8} 16M${8 + i * 8} 184L${4 + i * 8} 192' stroke='${c}' stroke-width='.8'/>`;
  return { corners: svg(120, 120, vine('') + vine('translate(120 0) scale(-1 1)') + vine('translate(0 120) scale(1 -1)') + vine('translate(120 120) scale(-1 -1)')), rule: svg(200, 18, rule), back: svg(120, 200, `<rect x='3' y='3' width='114' height='194' fill='none' stroke='${c}' stroke-width='2'/><rect x='7' y='7' width='106' height='186' fill='none' stroke='${c}' stroke-width='.7'/>` + back) };
}
