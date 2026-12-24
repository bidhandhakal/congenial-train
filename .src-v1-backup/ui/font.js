// "Bonk Slab": a chunky two-pixel-stroke typeface drawn by hand as bitmaps, traced into bevelled
// contours and packed into a real TrueType binary at boot, so the DOM can use it like any font.
const G = {
  A: '.####./######/##..##/##..##/######/######/##..##/##..##', B: '#####./######/##..##/#####./#####./##..##/######/#####.',
  C: '.#####/######/##..../##..../##..../##..../######/.#####', D: '#####./######/##..##/##..##/##..##/##..##/######/#####.',
  E: '######/######/##..../#####./#####./##..../######/######', F: '######/######/##..../#####./#####./##..../##..../##....',
  G: '.#####/######/##..../##.###/##.###/##..##/######/.#####', H: '##..##/##..##/##..##/######/######/##..##/##..##/##..##',
  I: '####/####/.##./.##./.##./.##./####/####', J: '...###/...###/....##/....##/##..##/##..##/######/.####.',
  K: '##..##/##..##/##.##./####../####../##.##./##..##/##..##', L: '##..../##..../##..../##..../##..../##..../######/######',
  M: '##....##/###..###/########/########/##.##.##/##....##/##....##/##....##', N: '##...##/###..##/####.##/#######/##.####/##..###/##...##/##...##',
  O: '.####./######/##..##/##..##/##..##/##..##/######/.####.', P: '#####./######/##..##/##..##/######/#####./##..../##....',
  Q: '.####./######/##..##/##..##/##..##/##.###/######/.####./....##/', R: '#####./######/##..##/##..##/#####./#####./##.##./##..##',
  S: '.#####/######/##..../#####./.#####/....##/######/#####.', T: '######/######/..##../..##../..##../..##../..##../..##..',
  U: '##..##/##..##/##..##/##..##/##..##/##..##/######/.####.', V: '##..##/##..##/##..##/##..##/##..##/######/.####./..##..',
  W: '##....##/##....##/##....##/##.##.##/########/########/###..###/##....##', X: '##..##/##..##/######/.####./.####./######/##..##/##..##',
  Y: '##..##/##..##/##..##/######/.####./..##../..##../..##..', Z: '######/######/...###/..###./.###../###.../######/######',
  0: '.####./######/##..##/##..##/##..##/##..##/######/.####.', 1: '..##../.###../####../..##../..##../..##../######/######',
  2: '#####./######/....##/..####/.####./###.../######/######', 3: '#####./######/....##/..###./..###./....##/######/#####.',
  4: '...###/..####/.##.##/##..##/######/######/....##/....##', 5: '######/######/##..../#####./######/....##/######/#####.',
  6: '.####./#####./##..../#####./######/##..##/######/.####.', 7: '######/######/....##/...##./...##./..##../..##../..##..',
  8: '.####./######/##..##/.####./######/##..##/######/.####.', 9: '.####./######/##..##/######/.#####/....##/.#####/.####.',
  '.': '../../../../../../##/##', ',': '../../../../../../##/##/##/#.', '!': '##/##/##/##/##/../##/##', '?': '#####./######/....##/..####/..##../....../..##../..##..',
  ':': '../##/##/../../##/##/..', ';': '../##/##/../../##/##/##/#.', "'": '##/##/##/../../../../..', '"': '##.##/##.##/##.##/...../...../...../...../.....',
  '-': '..../..../..../####/####/..../..../....', '+': '....../..##../..##../######/######/..##../..##../......', '/': '....##/....##/...##./..##../..##../.##.../##..../##....',
  '%': '##...##/##..##./...##../..##.../..##.../.##..##/##...##/#....##', '(': '.###/###./##../##../##../##../###./.###', ')': '###./.###/..##/..##/..##/..##/.###/###.',
  '&': '.###.../##.##../##.##../.###.../####.##/##.###./##.####/.###.##', '#': '.##.##./.##.##./#######/.##.##./.##.##./#######/.##.##./.##.##.', '*': '....../##..##/.####./######/######/.####./##..##/......',
  '=': '...../#####/#####/...../...../#####/#####/.....', '<': '...##/..##./.##../##.../##.../.##../..##./...##', '>': '##.../.##../..##./...##/...##/..##./.##../##...',
  '$': '..##../.#####/######/####../.#####/######/#####./..##..', '\u00d7': '...../...../##.##/#####/.###./#####/##.##/.....', '\u2192': '....../...##./...###/#######/#######/...###/...##./......',
  '_': '....../....../....../....../....../....../######/######', '\u2605': '...##.../...##.../########/.######./..####../.######./###..###/##....##', '\u2191': '..##../.####./######/######/..##../..##../..##../..##..',
};
const ALIAS = { '\u2019': "'", '\u2018': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '[': '(', ']': ')', '`': "'", '\u2265': '>', '\u00b7': '.' };
const PX = 100, CAP = 8;
const rowsOf = (ch) => { const k = G[ch] ? ch : G[ch.toUpperCase()] ? ch.toUpperCase() : ALIAS[ch]; return k ? G[k].split('/') : null; };
export function glyphWidth(ch) { if (ch === ' ') return 3.4; const r = rowsOf(ch); return r ? Math.max(...r.map(x => x.length)) + 1 : 4; }

// Trace the outline of a bitmap. Returns contours of [x,y] in pixel units, y up, baseline 0. Outer contours clockwise.
export function traceGlyph(ch, bevel = 0.34) {
  const rows = rowsOf(ch); if (!rows) return [];
  const on = (x, y) => rows[y]?.[x] === '#', E = new Map(), add = (x0, y0, x1, y1) => { const k = x0 + ',' + y0; (E.get(k) || E.set(k, []).get(k)).push([x0, y0, x1, y1]); };
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (on(x, y)) { if (!on(x, y - 1)) add(x, y, x + 1, y); if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1); if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1); if (!on(x - 1, y)) add(x, y + 1, x, y); } });
  const out = [];
  for (;;) {
    let first = null; for (const l of E.values()) if (l.length) { first = l.pop(); break; } if (!first) break;
    const pts = [[first[0], first[1]]]; let e = first;
    while (e[2] !== pts[0][0] || e[3] !== pts[0][1]) {
      const l = E.get(e[2] + ',' + e[3]), dx = e[2] - e[0], dy = e[3] - e[1]; let bi = 0;
      if (l.length > 1) bi = l.findIndex(n => (n[2] - n[0]) === -dy && (n[3] - n[1]) === dx); // tightest right turn keeps diagonal cells apart
      pts.push([e[2], e[3]]); e = l.splice(Math.max(0, bi), 1)[0];
    }
    const c = pts.filter((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; return !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1])); }), r = [];
    c.forEach((p, i) => {
      const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length], la = Math.abs(a[0] - p[0]) + Math.abs(a[1] - p[1]), lb = Math.abs(b[0] - p[0]) + Math.abs(b[1] - p[1]);
      const k = Math.min(bevel, la / 2, lb / 2); if (!bevel) return r.push([p[0], CAP - p[1]]);
      r.push([p[0] + (a[0] - p[0]) / la * k, CAP - (p[1] + (a[1] - p[1]) / la * k)], [p[0] + (b[0] - p[0]) / lb * k, CAP - (p[1] + (b[1] - p[1]) / lb * k)]);
    });
    out.push(r);
  }
  return out;
}

function buildTTF(family) {
  const chars = [' ', ...Object.keys(G), ...Object.keys(ALIAS)]; for (const c of 'abcdefghijklmnopqrstuvwxyz') chars.push(c);
  const cps = [...new Set(chars.map(c => c.codePointAt(0)))].sort((a, b) => a - b), glyphs = [{ w: 5, c: [] }, ...cps.map(cp => { const ch = String.fromCodePoint(cp); return { w: glyphWidth(ch), c: traceGlyph(ch) }; })];
  const W = () => { const a = []; const o = { a, u8: v => (a.push(v & 255), o), u16: v => (a.push((v >> 8) & 255, v & 255), o), u32: v => (a.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255), o), tag: s => { for (const c of s) a.push(c.charCodeAt(0)); return o; } }; return o; };
  const glyf = W(), loca = W(), hmtx = W(); let maxP = 0, maxC = 0, xMax = 0;
  for (const g of glyphs) {
    loca.u32(glyf.a.length); let lsb = 0;
    if (g.c.length) {
      const P = g.c.map(c => c.map(p => [Math.round(p[0] * PX), Math.round(p[1] * PX)])), all = P.flat(), xs = all.map(p => p[0]), ys = all.map(p => p[1]); lsb = Math.min(...xs); xMax = Math.max(xMax, ...xs);
      glyf.u16(P.length).u16(lsb).u16(Math.min(...ys)).u16(Math.max(...xs)).u16(Math.max(...ys)); let n = -1; for (const c of P) glyf.u16(n += c.length); glyf.u16(0);
      for (const _ of all) glyf.u8(1); let q = 0; for (const p of all) { glyf.u16(p[0] - q); q = p[0]; } q = 0; for (const p of all) { glyf.u16(p[1] - q); q = p[1]; }
      while (glyf.a.length % 4) glyf.u8(0); maxP = Math.max(maxP, all.length); maxC = Math.max(maxC, P.length);
    }
    hmtx.u16(Math.round(g.w * PX)).u16(lsb);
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
export async function installFont() {
  try { const f = new FontFace('Bonk Slab', buildTTF('Bonk Slab').buffer); document.fonts.add(f); await f.load(); return true; } catch (e) { console.warn('[ui] Bonk Slab failed, using system type', e?.message || e); return false; }
}
