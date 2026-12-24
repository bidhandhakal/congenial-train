// "Gallows": condensed knife-cut capitals. Every letter is a handful of straight cuts (thick stems, thin bars, spurred
// ends), jittered so no two are alike, then packed into a real TTF at load. Lowercase gives a shorter, differently cut capital.
const G = {}, ALIAS = { '\u2019': "'", '\u2018': "'", '\u2013': '-', '\u2014': '-', '\u2212': '-' };
const T = 98, t = 46;
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
const solid = (...p) => ({ p: area(p) > 0 ? p.reverse() : p }), hole = (...p) => ({ p: area(p) < 0 ? p.reverse() : p, h: 1 });
const stem = (x, y0, y1, w = T, f = 17) => solid([x - w / 2 - f, y1 + 6], [x + w / 2 + f * 0.7, y1 - 4], [x + w / 2 - 2, y1 - 58], [x + w / 2 - 7, (y0 + y1) / 2], [x + w / 2, y0 + 52], [x + w / 2 + f, y0 - 5], [x - w / 2 - f * 0.8, y0 + 4], [x - w / 2 + 3, y0 + 62], [x - w / 2 + 8, (y0 + y1) / 2 + 20], [x - w / 2, y1 - 48]);
const bar = (x0, x1, y, up = 30, dn = 30, w = t) => solid([x0, y + w / 2], [x1 - 48, y + w / 2 - 3], [x1 - 4, y + w / 2 + up], [x1 + 8, y - w / 2 - dn], [x1 - 44, y - w / 2 + 3], [x0, y - w / 2]);
const diag = (x0, y0, x1, y1, a = T, b = a) => solid([x0 - a / 2, y0], [x0 + a / 2, y0], [(x0 + x1) / 2 + (a + b) / 4 - 5, (y0 + y1) / 2], [x1 + b / 2, y1], [x1 - b / 2, y1], [(x0 + x1) / 2 - (a + b) / 4 + 4, (y0 + y1) / 2]);
const spur = (x, y, w, d) => solid([x - w / 2, y], [x + w / 2, y + 5 * d], [x + w / 5, y + 34 * d], [x - w / 5, y + 30 * d]);
const bowl = (x0, x1, y0, y1) => [solid([x0, y1], [x1 - 95, y1 + 5], [x1 - 12, y1 - 88], [x1 + 4, (y0 + y1) / 2 + 10], [x1 - 16, y0 + 92], [x1 - 100, y0 - 5], [x0, y0]), hole([x0, y1 - t], [x1 - 138, y1 - t - 6], [x1 - T - 4, y1 - 116], [x1 - T + 2, (y0 + y1) / 2], [x1 - T - 8, y0 + 118], [x1 - 142, y0 + t + 5], [x0, y0 + t])];
const ring = (x0, x1, y0, y1) => { const c = (x0 + x1) / 2, h = y1 - y0, m = (y0 + y1) / 2; return [solid([c - 18, y1 + 10], [x1 - 58, y1 - h * 0.09], [x1 - 6, y1 - h * 0.26], [x1 + 4, m], [x1 - 14, y0 + h * 0.2], [c + 22, y0 - 10], [x0 + 52, y0 + h * 0.1], [x0 + 4, y0 + h * 0.28], [x0 - 4, m + 10], [x0 + 18, y1 - h * 0.18]), hole([c + 4, y1 - t - 14], [x1 - T - 10, y1 - h * 0.26], [x1 - T - 2, m], [x1 - T - 14, y0 + h * 0.28], [c - 2, y0 + t + 12], [x0 + T + 8, y0 + h * 0.26], [x0 + T, m], [x0 + T + 14, y1 - h * 0.28])]; };
const rot = (ps, cx, cy) => ps.flat().map(q => ({ ...q, p: q.p.map(([x, y]) => [2 * cx - x, 2 * cy - y]) }));
const def = (c, w, ...ps) => { G[c] = { w, c: ps.flat() }; };
const dot = (x, y, r = 52) => solid([x, y + r], [x + r * 0.9, y + 4], [x + 6, y - r], [x - r * 0.95, y - 3]);
const hookTop = solid([26, 520], [40, 640], [150, 712], [262, 672], [306, 540], [276, 512], [216, 628], [160, 646], [122, 604], [118, 505]);
const crescent = solid([306, 600], [296, 684], [196, 712], [84, 660], [16, 500], [12, 210], [82, 44], [190, -12], [288, 26], [318, 132], [286, 168], [222, 62], [158, 78], [116, 200], [114, 510], [152, 624], [218, 642], [276, 536]);
def('A', 356, diag(36, 0, 176, 706, 58, 46), diag(306, 0, 182, 712, 112, 70), bar(92, 262, 206, 0, 0, 42), spur(40, 0, 118, 1), spur(308, -4, 150, 1));
def('B', 338, stem(70, 0, 700), bowl(70, 292, 352, 700), bowl(70, 318, 0, 398)); def('C', 336, crescent); def('D', 350, stem(70, 0, 700), bowl(70, 334, 0, 700));
def('E', 318, stem(70, 0, 700), bar(70, 288, 676, 4, 66), bar(70, 236, 366, 34, 38), bar(70, 306, 24, 74, 4)); def('F', 300, stem(70, 0, 700), bar(70, 292, 676, 4, 78), bar(70, 236, 356, 36, 44));
def('G', 352, crescent, stem(286, -4, 292, 84, 10), bar(196, 330, 286, 6, 10, 44)); def('H', 372, stem(70, 0, 700), stem(302, 0, 700), bar(70, 306, 372, 0, 0, 44)); def('I', 144, stem(72, 0, 700));
def('J', 254, stem(180, 130, 700), solid([229, 170], [204, 20], [98, -28], [6, 58], [16, 168], [62, 152], [84, 62], [124, 74], [132, 170])); def('K', 344, stem(70, 0, 700), diag(110, 318, 292, 704, 54, 50), diag(306, 0, 156, 420, 116, 70), spur(294, 700, 116, -1), spur(306, -4, 150, 1));
def('L', 304, stem(70, 0, 700), bar(70, 298, 24, 104, 4)); def('M', 478, stem(58, 0, 700, 54), stem(412, 0, 700), diag(82, 704, 230, 120, 106, 60), diag(400, 704, 236, 120, 52, 44)); def('N', 366, stem(54, 0, 700, 52), stem(314, 0, 700, 52), diag(66, 706, 304, -8, 108, 96));
def('O', 344, ring(14, 330, 0, 700)); def('P', 322, stem(70, 0, 700), bowl(70, 312, 296, 700)); def('Q', 356, ring(14, 330, 0, 700), solid([150, 150], [214, 170], [296, 20], [372, -60], [318, -104], [226, -30]));
def('R', 346, stem(70, 0, 700), bowl(70, 306, 330, 700), diag(310, 0, 168, 366, 118, 84), spur(312, -4, 150, 1)); def('S', 324, hookTop, rot([hookTop], 162, 350), solid([28, 536], [118, 516], [178, 424], [288, 330], [304, 176], [206, 190], [156, 282], [42, 376]));
def('T', 326, stem(164, 0, 690), bar(164, 314, 674, 4, 86), rot([bar(164, 314, 674, 86, 4)], 163, 674)); def('U', 360, stem(70, 150, 700), stem(302, 150, 700, 52), solid([21, 190], [72, 34], [176, -14], [276, 30], [328, 190], [277, 190], [236, 84], [176, 62], [119, 190]));
def('V', 342, diag(62, 700, 172, -14, 112, 58), diag(296, 700, 180, -14, 50, 40), spur(58, 702, 150, -1), spur(296, 702, 110, -1)); def('W', 508, diag(60, 700, 158, -14, 108, 58), diag(262, 700, 166, -14, 48, 40), diag(262, 700, 352, -14, 104, 56), diag(462, 700, 360, -14, 50, 40), spur(56, 702, 146, -1), spur(462, 702, 110, -1));
def('X', 346, diag(62, 700, 288, 0, 116), diag(286, 700, 58, 0, 48), spur(56, 702, 146, -1), spur(292, -4, 146, 1), spur(290, 702, 106, -1), spur(54, -4, 106, 1)); def('Y', 336, diag(58, 700, 170, 300, 112, 88), diag(290, 700, 180, 300, 48, 44), stem(170, 0, 330), spur(54, 702, 146, -1), spur(292, 702, 106, -1)); def('Z', 322, rot([bar(60, 300, 26, 80, 4)], 162, 350), bar(26, 304, 26, 84, 4), diag(258, 688, 62, 12, 116));
def('0', 322, ring(16, 306, 0, 700)); def('1', 208, stem(126, 0, 700), solid([128, 700], [126, 600], [24, 540], [16, 578])); def('2', 318, hookTop, solid([210, 540], [306, 548], [270, 392], [140, 150], [96, 40], [18, 30], [54, 150], [176, 380]), bar(24, 300, 26, 88, 4)); def('3', 308, bowl(34, 278, 356, 700), bowl(26, 296, 0, 398), dot(56, 610, 44), dot(52, 92, 48));
def('4', 334, diag(214, 704, 40, 200, 52, 60), bar(12, 326, 200, 30, 30), stem(226, 0, 480)); def('5', 312, bar(62, 288, 676, 4, 66), stem(82, 372, 690, 48, 4), bowl(62, 302, 0, 436), dot(54, 92, 50)); def('6', 320, ring(16, 306, 0, 430), solid([18, 230], [116, 262], [168, 470], [276, 690], [214, 712], [70, 500])); def('7', 296, bar(24, 280, 672, 10, 40, 58), diag(238, 690, 108, -4, 104, 96), dot(38, 624, 40));
def('8', 322, ring(38, 288, 344, 700), ring(14, 308, 0, 392)); def('9', 320, rot([...ring(16, 306, 0, 430), solid([18, 230], [116, 262], [168, 470], [276, 690], [214, 712], [70, 500])], 160, 350));
def('.', 130, dot(64, 44)); def(',', 130, solid([20, 60], [70, 100], [116, 44], [44, -110], [58, 6])); def(':', 134, dot(66, 110), dot(66, 430)); def(';', 134, solid([20, 60], [70, 100], [116, 44], [44, -110], [58, 6]), dot(66, 430)); def('!', 156, solid([22, 700], [132, 716], [96, 210], [64, 204]), dot(78, 44)); def('?', 296, hookTop, solid([212, 540], [304, 540], [262, 400], [190, 330], [178, 214], [128, 214], [122, 360]), dot(154, 44));
def("'", 120, solid([24, 712], [100, 700], [64, 480], [44, 484])); def('"', 206, solid([24, 712], [92, 700], [62, 500], [44, 504]), solid([116, 706], [184, 712], [150, 500], [134, 502])); def('-', 230, solid([18, 338], [120, 352], [214, 378], [206, 316], [110, 304], [22, 284])); def('+', 296, solid([16, 326], [150, 338], [280, 330], [278, 278], [150, 270], [20, 282]), stem(148, 160, 446, 54, 4));
def('\u00d7', 296, diag(50, 450, 246, 160, 72), diag(246, 450, 50, 160, 56)); def('/', 270, diag(224, 740, 44, -50, 60)); def('%', 420, ring(8, 170, 380, 700), ring(250, 412, 0, 320), diag(330, 706, 92, -6, 44)); def('&', 388, ring(40, 266, 380, 700), ring(12, 296, 0, 400), diag(100, 440, 360, -8, 92), diag(372, 270, 300, 90, 48)); def('(', 190, solid([170, 740], [60, 600], [14, 350], [58, 110], [168, -40], [126, 140], [108, 350], [128, 570])); def(')', 190, solid([20, 740], [130, 600], [176, 350], [132, 110], [22, -40], [64, 140], [82, 350], [62, 570])); def('\u00b7', 150, dot(75, 320, 44)); def('#', 380, diag(150, 700, 90, 0, 50), diag(300, 700, 240, 0, 50), bar(20, 360, 460, 0, 0), bar(20, 360, 230, 0, 0));

const cuts = new Map();
// final contours for one character: knife chatter + jitter, seeded by the character so it is stable
export function glyph(ch) {
  let g = cuts.get(ch); if (g) return g; const up = ALIAS[ch] || ch.toUpperCase(), src = G[up], low = ch !== ch.toUpperCase(); if (!src) return { w: 210, c: [] };
  let s = ch.codePointAt(0) * 2654435761 >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 - 0.5; }, sy = low ? 0.8 + r() * 0.03 : 1, sx = low ? 0.86 : 1, sk = r() * 0.05, lift = low ? r() * 14 : r() * 8;
  const c = src.c.map(({ p }) => { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); o.push([a[0] + r() * 13, a[1] + r() * 13]); const n = Math.floor(L / 150); for (let k = 1; k <= n; k++) { const q = (k + r() * 0.5) / (n + 1); o.push([a[0] + (b[0] - a[0]) * q + r() * 9, a[1] + (b[1] - a[1]) * q + r() * 9]); } }); return o.map(([x, y]) => [(x + y * sk) * sx + 12, y * sy + lift]); });
  g = { w: src.w * sx + 26, c }; cuts.set(ch, g); return g;
}

function buildTTF(family) {
  const chars = [' ', ...Object.keys(G), ...Object.keys(ALIAS), ...'abcdefghijklmnopqrstuvwxyz'];
  const cps = [...new Set(chars.map(c => c.codePointAt(0)))].sort((a, b) => a - b), glyphs = [{ w: 300, c: [] }, ...cps.map(cp => glyph(String.fromCodePoint(cp)))];
  const W = () => { const a = []; const o = { a, u8: v => (a.push(v & 255), o), u16: v => (a.push((v >> 8) & 255, v & 255), o), u32: v => (a.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255), o), tag: s => { for (const c of s) a.push(c.charCodeAt(0)); return o; } }; return o; };
  const glyf = W(), loca = W(), hmtx = W(); let maxP = 0, maxC = 0, xMax = 0;
  for (const g of glyphs) {
    loca.u32(glyf.a.length); let lsb = 0;
    if (g.c.length) {
      const P = g.c.map(c => c.map(p => [Math.round(p[0]), Math.round(p[1])])), all = P.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]); lsb = Math.min(...xs); xMax = Math.max(xMax, ...xs);
      glyf.u16(P.length).u16(lsb).u16(Math.min(...ys)).u16(Math.max(...xs)).u16(Math.max(...ys)); let n = -1; for (const c of P) glyf.u16(n += c.length); glyf.u16(0);
      for (const _ of all) glyf.u8(1); let q = 0; for (const p of all) { glyf.u16(p[0] - q); q = p[0]; } q = 0; for (const p of all) { glyf.u16(p[1] - q); q = p[1]; }
      while (glyf.a.length % 4) glyf.u8(0); maxP = Math.max(maxP, all.length); maxC = Math.max(maxC, P.length);
    }
    hmtx.u16(Math.round(g.w)).u16(lsb);
  }
  loca.u32(glyf.a.length);
  const n = cps.length + 1, sr = 2 * 2 ** Math.floor(Math.log2(n)), sub = W(); sub.u16(4).u16(16 + 8 * n).u16(0).u16(n * 2).u16(sr).u16(Math.log2(sr / 2)).u16(n * 2 - sr);
  cps.forEach(c => sub.u16(c)); sub.u16(0xffff).u16(0); cps.forEach(c => sub.u16(c)); sub.u16(0xffff); cps.forEach((c, i) => sub.u16(i + 1 - c)); sub.u16(1); for (let i = 0; i < n; i++) sub.u16(0);
  const cmap = W().u16(0).u16(1).u16(3).u16(1).u32(12); cmap.a.push(...sub.a);
  const head = W().u32(0x10000).u32(0x10000).u32(0).u32(0x5f0f3cf5).u16(11).u16(1000).u32(0).u32(0).u32(0).u32(0).u16(0).u16(-200).u16(xMax).u16(800).u16(1).u16(8).u16(2).u16(1).u16(0);
  const hhea = W().u32(0x10000).u16(850).u16(-200).u16(0).u16(900).u16(0).u16(0).u16(xMax).u16(1).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(glyphs.length);
  const maxp = W().u32(0x10000).u16(glyphs.length).u16(maxP).u16(maxC).u16(0).u16(0).u16(1).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0);
  const names = [[1, family], [2, 'Regular'], [4, family], [6, family.replace(/ /g, '')]], str = W(), name = W().u16(0).u16(names.length).u16(6 + 12 * names.length); for (const [id, s] of names) { name.u16(3).u16(1).u16(0x409).u16(id).u16(s.length * 2).u16(str.a.length); for (const c of s) str.u16(c.charCodeAt(0)); } name.a.push(...str.a);
  const os2 = W().u16(4).u16(600).u16(900).u16(5).u16(0); for (const v of [650, 600, 0, 75, 650, 600, 0, 350, 50, 300]) os2.u16(v); os2.u16(0); for (let i = 0; i < 10; i++) os2.u8(0); os2.u32(1).u32(0).u32(0).u32(0).tag('CLNK').u16(0x40).u16(32).u16(0xfffd).u16(800).u16(-200).u16(100).u16(850).u16(200).u32(1).u32(0).u16(500).u16(800).u16(0).u16(32).u16(2);
  const post = W().u32(0x30000).u32(0).u16(-100).u16(50).u32(0).u32(0).u32(0).u32(0).u32(0);
  const T = { 'OS/2': os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post }, tags = Object.keys(T), out = W().u32(0x10000).u16(tags.length).u16(128).u16(3).u16(tags.length * 16 - 128); let off = 12 + 16 * tags.length;
  const sum = (a) => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + (((a[i] << 24) | ((a[i + 1] || 0) << 16) | ((a[i + 2] || 0) << 8) | (a[i + 3] || 0)) >>> 0)) >>> 0; return s; }, pad = (a) => { while (a.length % 4) a.push(0); return a; };
  for (const t of tags) { const a = T[t].a, len = a.length; out.tag(t).u32(sum(a)).u32(off).u32(len); off += pad(a).length; }
  const headAt = 12 + 16 * tags.length + tags.slice(0, 3).reduce((s, t) => s + T[t].a.length, 0); for (const t of tags) for (let i = 0; i < T[t].a.length; i++) out.a.push(T[t].a[i]);
  const adj = (0xb1b0afba - sum(out.a)) >>> 0; for (let i = 0; i < 4; i++) out.a[headAt + 8 + i] = (adj >>> (24 - i * 8)) & 255;
  return new Uint8Array(out.a);
}
export const FACE = 'Gallows';
export async function installFont() {
  try { const f = new FontFace(FACE, buildTTF(FACE).buffer); document.fonts.add(f); await f.load(); return true; } catch (e) { console.warn('[ui] lettering failed, using system type', e?.message || e); return false; }
}
