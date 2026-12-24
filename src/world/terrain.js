// Heightfield: biome layouts, ramps, reachability, exact ground queries, chunked mesh.
import * as THREE from 'three';
import { fbm, noise2 } from '../core/rng.js';
export const CELL = 1.5, CELLS = 172, W = CELLS + 1, EXT = CELL * CELLS / 2, INV = 1 / CELL; // +-129 m
export const EDGE = 107; // hard playable limit
const sm = (t) => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const wx = (i) => i * CELL - EXT;
export class Terrain {
  constructor(B, biome, seed, rng) {
    this.B = B; this.biome = biome; this.seed = seed & 0xffff; this.rng = rng; this.H = new Float32Array(W * W); this.path = new Float32Array(W * W); this.alt = new Float32Array(W * W); this.diag = new Uint8Array(CELLS * CELLS); this.deck = new Uint8Array(W * W);
    this.sites = []; this.river = []; this.plateaus = []; this.chunks = []; this.runs = []; this.hills = [];
    { const g = rng, sx = g.chance(0.5) ? 1 : -1, sz = g.chance(0.5) ? 1 : -1; this.arena = { x: sx * g.range(52, 57), z: sz * g.range(52, 57), r: 31 }; } this.sites.push({ x: 0, z: 0, r: 17, tag: 'spawn' }, { ...this.arena, r: 38, tag: 'arena' });
    [this.genForest, this.genDesert, this.genGrim][biome].call(this); this.border(); this.setArena(); this.flatten(0, 0, 10, 12);
  }
  // ---- raw height access
  at(x, z) { const H = this.H; let fx = (x + EXT) * INV, fz = (z + EXT) * INV; if (fx < 0) fx = 0; else if (fx > CELLS - 0.001) fx = CELLS - 0.001; if (fz < 0) fz = 0; else if (fz > CELLS - 0.001) fz = CELLS - 0.001;
    const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * W + ix, a = H[i], b = H[i + 1], c = H[i + W], d = H[i + W + 1];
    if (this.diag[iz * CELLS + ix]) return u >= v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); }
  // gradient of the triangle under x,z -> out.x=dh/dx, out.z=dh/dz
  grad(x, z, out) { const H = this.H; let fx = (x + EXT) * INV, fz = (z + EXT) * INV; if (fx < 0) fx = 0; else if (fx > CELLS - 0.001) fx = CELLS - 0.001; if (fz < 0) fz = 0; else if (fz > CELLS - 0.001) fz = CELLS - 0.001;
    const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, i = iz * W + ix, a = H[i], b = H[i + 1], c = H[i + W], d = H[i + W + 1];
    if (this.diag[iz * CELLS + ix]) { if (u >= v) { out.x = (b - a) * INV; out.z = (d - b) * INV; } else { out.x = (d - c) * INV; out.z = (c - a) * INV; } } else if (u + v <= 1) { out.x = (b - a) * INV; out.z = (c - a) * INV; } else { out.x = (d - c) * INV; out.z = (d - b) * INV; } return out; }
  each(x0, z0, x1, z1, f) { const a = Math.max(0, Math.floor((x0 + EXT) * INV)), b = Math.min(W - 1, Math.ceil((x1 + EXT) * INV)), c = Math.max(0, Math.floor((z0 + EXT) * INV)), d = Math.min(W - 1, Math.ceil((z1 + EXT) * INV)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * W + i, wx(i), wx(j)); }
  fill(f) { this.each(-EXT, -EXT, EXT, EXT, (k, x, z) => { this.H[k] = f(x, z); }); }
  // ---- sculpting ops
  flatten(x, z, r, fall = r * 0.6, h = this.at(x, z)) { const R = r + fall; this.each(x - R, z - R, x + R, z + R, (k, X, Z) => { const d = Math.hypot(X - x, Z - z); if (d < R) this.H[k] = lerp(this.H[k], h, sm(1 - (d - r) / fall)); }); return h; }
  carve(ax, az, ha, bx, bz, hb, w, fall = 1.8) { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, m = w + fall; this.each(Math.min(ax, bx) - m, Math.min(az, bz) - m, Math.max(ax, bx) + m, Math.max(az, bz) + m, (k, X, Z) => { const s = (X - ax) * ux + (Z - az) * uz, t = Math.abs((X - ax) * -uz + (Z - az) * ux); if (s < -1.5 || s > L + 1.5 || t > w / 2 + fall) return; const e = sm(Math.min(1, (s + 1.5) / 1.5)) * sm(Math.min(1, (L + 1.5 - s) / 1.5)); this.H[k] = lerp(this.H[k], lerp(ha, hb, Math.max(0, Math.min(1, s / L))), e * (1 - sm((t - w / 2) / fall))); }); }
  // ramps: [{a, slope, w}]
  plateau(x, z, r, h, ramps, { rough = 0.25, edge = 1.3 } = {}) {
    const top = this.at(x, z) + h, sd = this.seed + this.plateaus.length * 31, rr = (a) => r * (1 + rough * 2 * (fbm(Math.cos(a) * 1.6 + 9, Math.sin(a) * 1.6 + 9, sd, 3) - 0.5)), R = r * (1 + rough) + 3, old = this.H.slice();
    this.each(x - R, z - R, x + R, z + R, (k, X, Z) => { const dx = X - x, dz = Z - z, d = Math.hypot(dx, dz) - rr(Math.atan2(dz, dx)); if (d > edge) return; const t = top + (noise2(X * 0.12, Z * 0.12, sd) - 0.5) * 0.7; this.H[k] = lerp(this.H[k], Math.max(this.H[k], t), 1 - sm(d / edge)); });
    const now = this.H; for (const q of ramps) { const ca = Math.cos(q.a), sa = Math.sin(q.a), s0 = rr(q.a) - 2.5, atOld = (X, Z) => { this.H = old; const v = this.at(X, Z); this.H = now; return v; }; let L = 5; while (L < 46) { const e = atOld(x + ca * (s0 + L), z + sa * (s0 + L)); if ((top - e) / L <= q.slope) break; L += 1; } const ex = x + ca * (s0 + L), ez = z + sa * (s0 + L); this.carve(x + ca * s0, z + sa * s0, top, ex, ez, atOld(ex, ez), q.w); }
    const p = { x, z, r, top, h }; this.plateaus.push(p); return p;
  }
  // free spot for a feature of radius r away from others
  spot(r, { min = 0, max = 92 - r, gap = 4, tries = 200 } = {}) { const g = this.rng; for (let i = 0; i < tries; i++) { const a = g() * 6.283, d = Math.sqrt(g.range((min / max) ** 2, 1)) * max, x = Math.cos(a) * d * 1.05, z = Math.sin(a) * d * 1.05; if (this.sites.every(s => Math.hypot(s.x - x, s.z - z) > s.r + r + gap) && this.riverDist(x, z) > r + 8) return { x, z, r }; } return null; }
  claim(s, tag) { if (s) { s.tag = tag; this.sites.push(s); } return s; }
  riverDist(x, z) { let m = 1e9; const R = this.river; for (let i = 0; i + 1 < R.length; i++) { const a = R[i], b = R[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < m) m = d; } return m; }
  // winding polyline across the map that keeps clear of spawn
  makeRiver(lo, hi, amp) { const g = this.rng, A = this.arena; for (let i = 0; i < 160; i++) { this.river = []; const a = g() * 6.283, ca = Math.cos(a), sa = Math.sin(a), side = g.range(lo, hi) * (g.chance(0.5) ? 1 : -1), ph = g() * 9; for (let s = -150; s <= 150; s += 6) { const o = side + Math.sin(s * 0.035 + ph) * amp + (noise2(s * 0.05, ph, 3) - 0.5) * amp; this.river.push({ x: ca * s - sa * o, z: sa * s + ca * o }); } if (this.riverDist(A.x, A.z) > 45 && this.riverDist(0, 0) > 21) return true; } this.river = []; return false; }
  carveRiver(half, bank, level, depth, steep = 1) { this.each(-EXT, -EXT, EXT, EXT, (k, x, z) => { const d = this.riverDist(x, z); if (d > half + bank) return; const t = sm((d - half) / bank); this.H[k] = lerp(level - depth, this.H[k], steep === 1 ? t : Math.pow(t, steep)); }); }
  // long-sloped hill: mostly linear flanks so a slide keeps accelerating
  hill(s, h, topR) { if (!s) return null; const b = this.at(s.x, s.z), R = s.r; this.each(s.x - R, s.z - R, s.x + R, s.z + R, (k, x, z) => { const d = Math.hypot(x - s.x, z - s.z); if (d >= R) return; const t = Math.min(1, (R - d) / (R - topR)), w = 0.55 * t + 0.45 * sm(t); this.H[k] = lerp(this.H[k], b + h, w); }); s.top = b + h; this.hills.push(s); return s; }
  // one-sided ramp: cliff at the back, long launch slope running out along angle a
  cuesta(x, z, r, h, a) { const ca = Math.cos(a), sa = Math.sin(a), R = r * 2.2, back = -r * 0.7; this.each(x - R, z - R, x + R, z + R, (k, X, Z) => { const u = (X - x) * ca + (Z - z) * sa, v = Math.abs(-(X - x) * sa + (Z - z) * ca), lat = 1 - sm((v - r * 0.55) / (r * 0.55)); if (lat <= 0 || u < back - 2.2) return; const e = u < back ? sm((u - back + 2.2) / 2.2) : 1, t = Math.max(0, 1 - Math.max(0, u - back - 2) / (r * 2.5)), k2 = t < 0.25 ? t * t * 2 : t - 0.125; this.H[k] += h * lat * e * k2 * 1.14; }); this.plateaus.push({ x, z, r, h }); }
  // banked half-pipe lane from A down to B, curving by `bend` metres sideways
  run(ax, az, bx, bz, { w = 8, bank = 3.2, bend = 0, sink = 1.4 } = {}) {
    const L = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2 - (bz - az) / L * bend * 2, mz = (az + bz) / 2 + (bx - ax) / L * bend * 2, n = 26, P = []; for (let i = 0; i <= n; i++) { const t = i / n, q = 1 - t; P.push({ x: q * q * ax + 2 * q * t * mx + t * t * bx, z: q * q * az + 2 * q * t * mz + t * t * bz }); }
    if (P.some((p, i) => Math.max(Math.abs(p.x), Math.abs(p.z)) > 88 || (i > 6 && i < n - 6 && (this.runDist(p.x, p.z) < 19 || Math.hypot(p.x, p.z) < 20 || Math.hypot(p.x - this.arena.x, p.z - this.arena.z) < this.arena.r + 8)) || (this.wet && this.riverDist(p.x, p.z) < w + 8))) return false; const ha = this.at(ax, az), hb = this.at(bx, bz), old = this.H.slice(), M = w + 16; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    this.each(x0 - M, z0 - M, x1 + M, z1 + M, (k, X, Z) => { let m = 1e9, T = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((X - a.x) * dx + (Z - a.z) * dz) / (dx * dx + dz * dz))), d = (X - a.x - dx * t) ** 2 + (Z - a.z - dz * t) ** 2; if (d < m) { m = d; T = (i + t) / n; } } m = Math.sqrt(m); if (m > M) return; const e = sm(T / 0.14) * sm((1 - T) / 0.14); if (e <= 0) return;
      const hc = lerp(ha, hb, T * 0.75 + sm(T) * 0.25) - sink * e, q = Math.min(1, m / w), tgt = hc + bank * q * q, f = Math.max(5, Math.min(15.9, Math.abs(old[k] - hc - bank) * 1.9)); this.H[k] = lerp(this.H[k], tgt, e * (1 - sm((m - w) / f))); });
    this.runs.push(P); return true;
  }
  runDist(x, z) { let m = 1e9; for (const P of this.runs) for (let i = 0; i < P.length; i++) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); }
  // flat bowl for the boss ring; everything drains gently towards it
  setArena() { const A = this.arena, L = this.B.liquid.level; let s = 0; for (let i = 0; i < 24; i++) s += this.at(A.x + Math.cos(i * 0.2618) * 40, A.z + Math.sin(i * 0.2618) * 40); A.y = Math.max(L + 1.6, Math.min(5, s / 24 - 1.4)); this.flatten(A.x, A.z, A.r, 11, A.y); }
  // hill tops -> spawn / arena / each other
  lanes(w, bank, crossOk) {
    this.wet = !crossOk; const A = this.arena, toward = (p, q, d) => { const l = Math.hypot(q.x - p.x, q.z - p.z); return { x: p.x + (q.x - p.x) / l * d, z: p.z + (q.z - p.z) / l * d }; }, O = { x: 0, z: 0 }, g = this.rng, go = (p, dp, q, dq, bend) => { const a = toward(p, q, dp), b = toward(q, p, dq); if (Math.hypot(a.x - b.x, a.z - b.z) < 20) return false; if (!crossOk) for (let i = 0; i <= 12; i++) if (this.riverDist(a.x + (b.x - a.x) * i / 12, a.z + (b.z - a.z) * i / 12) < w + 9) return false; for (const k of [1, -1, 0.4, -0.4, 1.7, -1.7]) if (this.run(a.x, a.z, b.x, b.z, { w, bank, bend: bend * k })) return true; return false; };
    for (const h of this.hills) { go(h, h.topR || 6, O, 13, g.range(4, 9)); go(h, h.topR || 6, A, A.r + 5, g.range(4, 10)); } go(O, 12, A, A.r + 4, g.range(3, 7)); if (this.hills.length > 1) go(this.hills[0], 9, this.hills[1], 9, g.range(5, 10));
  }
  genForest() {
    const s = this.seed, g = this.rng; this.fill((x, z) => (fbm(x / 70 + 5, z / 70 + 5, s, 3) - 0.45) * 21 + (fbm(x / 21, z / 21, s + 3, 2) - 0.5) * 1.1 + 1.5);
    this.each(-EXT, -EXT, EXT, EXT, (k) => { if (this.H[k] < -0.6) this.H[k] = -0.6 + (this.H[k] + 0.6) * 0.3; }); this.makeRiver(30, 52, 12); this.flatten(0, 0, 11, 14);
    const h1 = this.claim(this.spot(34, { min: 40, max: 66, gap: -8 }), 'hill'); if (h1) { h1.topR = 8; this.hill(h1, 13.5, 8); } const h2 = this.claim(this.spot(27, { min: 36, max: 72, gap: -7 }), 'hill2'); if (h2) { h2.topR = 6; this.hill(h2, 9.5, 6); }
    for (let i = 0; i < 5; i++) { const r = g.range(8, 12), p = this.claim(this.spot(r + 5, { min: 24, gap: i < 3 ? 1 : -5 }), 'cuesta'); if (p) this.cuesta(p.x, p.z, r, g.range(4.2, 6.2), g() * 6.283); }
    this.lanes(8, 3.6, false); this.carveRiver(3.4, 10, -2.2, 0.8); if (this.river.length) { const l = this.river[Math.floor(this.river.length * g.range(0.4, 0.6))]; this.lake = { x: l.x, z: l.z, r: 12 }; this.flatten(l.x, l.z, 9, 13, -3.2); }
    // drowned hollows: shin-deep black water between the roots
    for (let i = 0; i < 4; i++) { const p = this.spot(8, { min: 26, gap: -3 }); if (p && this.at(p.x, p.z) < 1 && this.runDist(p.x, p.z) > 15) { this.flatten(p.x, p.z, 4.5, 7, -2.75); this.sites.push({ ...p, r: 8 }); } }
  }
  genDesert() {
    const s = this.seed, g = this.rng, da = g() * 3.14, ca = Math.cos(da), sa = Math.sin(da);
    this.fill((x, z) => { const u = x * ca + z * sa, v = -x * sa + z * ca, w = u / 38 + fbm(x / 60, z / 60, s, 2) * 2.2, f = w - Math.floor(w), prof = f < 0.68 ? sm(f / 0.68) : sm((1 - f) / 0.32), amp = 2 + 6 * noise2(Math.floor(w) * 3.1 + 7, v / 50, s + 5); return prof * amp + (fbm(x / 80, z / 80, s + 9, 2) - 0.5) * 7 + 0.6; });
    this.each(-EXT, -EXT, EXT, EXT, (k) => { if (this.H[k] < -1) this.H[k] = -1 + (this.H[k] + 1) * 0.2; }); this.makeRiver(30, 50, 11); this.flatten(0, 0, 12, 13);
    const mega = this.claim(this.spot(24, { min: 42, max: 70, gap: -6 }), 'pyramid'); const h1 = this.claim(this.spot(30, { min: 38, max: 70, gap: -8 }), 'hill'); if (h1) { h1.topR = 7; this.hill(h1, 12, 7); }
    for (let i = 0; i < 5; i++) { const r = g.range(8, 13), p = this.claim(this.spot(r + 6, { min: 25, gap: i < 3 ? 0 : -6 }), 'cuesta'); if (p) this.cuesta(p.x, p.z, r, g.range(5, 7.5), g() * 6.283); }
    // the dry riverbed is one giant half-pipe across the map, with a black spring in its deepest bend
    this.lanes(8.5, 3.6, true); this.carveRiver(2.5, 15, -2.4, 0.4); if (this.river.length) { const o = this.river[Math.floor(this.river.length * g.range(0.42, 0.58))]; this.lake = { x: o.x, z: o.z, r: 12 }; this.flatten(o.x, o.z, 12, 8, -2.8); this.flatten(o.x, o.z, 7, 6, -4.4); this.runs.push(this.river.filter(p => Math.max(Math.abs(p.x), Math.abs(p.z)) < 92 && Math.hypot(p.x - o.x, p.z - o.z) > 18)); }
    if (mega) { this.flatten(mega.x, mega.z, 17, 9); }
  }
  genGrim() {
    const s = this.seed, g = this.rng, q = 3.4;
    this.fill((x, z) => { const raw = fbm(x / 64 + 3, z / 64 + 3, s, 3) * 24 - 7 + (1 - Math.abs(fbm(x / 40, z / 40, s + 8, 2) * 2 - 1)) * 2.2, f = raw / q, i = Math.floor(f), t = f - i, st = (i + sm((t - 0.62) / 0.38)) * q; return lerp(st, raw, 0.55) + (fbm(x / 14, z / 14, s + 4, 2) - 0.5) * 0.6; });
    this.each(-EXT, -EXT, EXT, EXT, (k) => { if (this.H[k] < -0.7) this.H[k] = -0.7 + (this.H[k] + 0.7) * 0.15; }); this.flatten(0, 0, 12, 12);
    const sp = this.claim(this.spot(34, { min: 44, max: 68, gap: -8 }), 'spire') || this.claim({ x: -this.arena.x, z: -this.arena.z, r: 33 }, 'spire'); sp.topR = 8; this.hill(sp, 14.5, 8); for (let i = 0; i < 12; i++) { this.makeRiver(28, 50, 11); if (this.riverDist(sp.x, sp.z) > 27) break; }
    const h2 = this.claim(this.spot(25, { min: 34, max: 72, gap: -7 }), 'hill2'); if (h2) { h2.topR = 6; this.hill(h2, 8.5, 6); }
    for (let i = 0; i < 4; i++) { const r = g.range(7, 11), p = this.claim(this.spot(r + 5, { min: 25, gap: i < 2 ? 1 : -5 }), 'cuesta'); if (p) this.cuesta(p.x, p.z, r, g.range(4, 6), g() * 6.283); }
    this.lanes(7.5, 3.6, false); this.carveRiver(4.2, 8, -2.6, 0.8);
    // sunken courts filled with the same green rot
    for (let i = 0, n = 0; i < 40 && n < 5; i++) { const p = this.spot(8, { min: 24, gap: -4 }); if (!p || this.at(p.x, p.z) > 3.4 || this.runDist(p.x, p.z) < 14) continue; this.flatten(p.x, p.z, g.range(3.4, 5.4), 5.5, -3.3); this.sites.push({ ...p, r: 9, tag: 'pool' }); n++; }
  }
  // the map rim starts as a quarter-pipe you can ride, then becomes a wall you cannot
  border() {
    const s = this.seed, b = this.biome; this.each(-EXT, -EXT, EXT, EXT, (k, x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)), c = Math.hypot(x, z) * 0.78, d = Math.max(m, c) + (fbm(x / 16, z / 16, s + 21, 2) - 0.5) * 6; if (d < 93) return; const q = Math.min(1, (d - 93) / 13), t = sm((d - 93) / 8);
      const jag = noise2(x / 3.4, z / 3.4, s + 5), hi = b === 1 ? 9 + Math.round(noise2(x / 22, z / 22, s) * 3) * 2.6 : b === 2 ? 7 + jag * jag * 13 : 8 + fbm(x / 15, z / 15, s + 2, 2) * 12; const base = lerp(this.H[k], Math.max(this.H[k] * 0.4, 0.4), t); this.H[k] = base + 6.5 * q * q * q + sm((d - 104) / 6) * hi + sm((d - 101) / 5) * (jag - 0.5) * 1.6; });
  }
  // ---- after sculpting
  finish() { const H = this.H; for (let z = 0; z < CELLS; z++) for (let x = 0; x < CELLS; x++) { const i = z * W + x; this.diag[z * CELLS + x] = Math.abs(H[i] - H[i + W + 1]) < Math.abs(H[i + 1] - H[i + W]) ? 1 : 0; } }
  slopeAt(x, z) { const e = 0.9; return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e); }
  // relief within r (max-min on 12 samples)
  relief(x, z, r) { let lo = this.at(x, z), hi = lo; for (let i = 0; i < 12; i++) { const a = i * 0.5236, R = i % 2 ? r : r * 0.6, h = this.at(x + Math.cos(a) * R, z + Math.sin(a) * R); if (h < lo) lo = h; if (h > hi) hi = h; } return hi - lo; }
  // Dijkstra from spawn over walkable slopes. blocked(k)->bool
  flow(blocked) {
    const goo = this.biome === 2, N = W * W, D = this.dist = new Float32Array(N).fill(1e9), P = this.prev = new Int32Array(N).fill(-1), H = this.H, L = this.B.liquid.level; const heap = [], hk = new Float32Array(N * 3); let n = 0; const hv = new Int32Array(N * 3);
    const push = (k, v) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; }, pop = () => { const v = hv[0], k = hk[--n], w = hv[n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; return v; };
    const c0 = Math.round(EXT * INV), start = c0 * W + c0; D[start] = 0; push(0, start); const lim = Math.floor((EXT - EDGE) * INV) + 1, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], done = new Uint8Array(N), G = this.steep = new Float32Array(N); for (let z = 1; z < W - 1; z++) for (let x = 1; x < W - 1; x++) { const k = z * W + x; G[k] = Math.hypot(H[k + 1] - H[k - 1], H[k + W] - H[k - W]) / (2 * CELL); }
    while (n) { const k = pop(); if (done[k]) continue; done[k] = 1; const x = k % W, z = (k / W) | 0; for (let q = 0; q < 8; q++) { const X = x + dirs[q][0], Z = z + dirs[q][1]; if (X < lim || Z < lim || X >= W - lim || Z >= W - lim) continue; const j = Z * W + X; const A = this.deck[k], Bk = this.deck[j], dk = A && Bk; if (done[j] || (blocked[j] && !dk) || (!dk && (A === 1 || Bk === 1))) continue; if (q > 3 && !dk && (blocked[z * W + X] || blocked[Z * W + x])) continue; const run = q < 4 ? CELL : CELL * 1.4142, sl = Math.abs(H[j] - H[k]) / run, gs = G[j]; if (gs > 0.98 && !dk) continue; if (goo && !dk && H[j] < L + 0.05) continue; if (sl > 0.82 && !dk) continue; const c = D[k] + run * (dk ? 1 : (1 + sl * 4 + gs * gs * 5) * (H[j] < L ? 9 : 1)); if (c < D[j]) { D[j] = c; P[j] = k; push(c, j); } } }
  }
  reach(x, z) { const i = Math.round((x + EXT) * INV), j = Math.round((z + EXT) * INV); return i >= 0 && j >= 0 && i < W && j < W && this.dist[j * W + i] < 1e8; }
  // carve ramps to any sizeable flat area the player could not walk to
  connect(blocked) {
    let made = 0; const seen = new Uint8Array(W * W), H = this.H, g = this.rng; for (let j = 0; j < W; j += 2) for (let i = 0; i < W; i += 2) { const k0 = j * W + i; if (seen[k0] || this.dist[k0] < 1e8 || blocked[k0] || Math.max(Math.abs(wx(i)), Math.abs(wx(j))) > 95) continue; const st = [k0], comp = []; seen[k0] = 1; while (st.length) { const k = st.pop(); comp.push(k); const x = k % W, z = (k / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Z = z + b; if (Math.max(Math.abs(wx(X)), Math.abs(wx(Z))) > 97) continue; const q = Z * W + X; if (seen[q] || this.dist[q] < 1e8 || blocked[q] || this.steep[q] > 0.98 || Math.abs(H[q] - H[k]) / CELL > 0.82) continue; seen[q] = 1; st.push(q); } }
      if (comp.length < 26) continue; let best = null; for (let t = 0; t < 90; t++) { const k = comp[(g() * comp.length) | 0], x = wx(k % W), z = wx((k / W) | 0), h = H[k]; for (let a = 0; a < 6.2; a += 0.52) for (let L = 4; L < 26; L += 2) { const X = x + Math.cos(a) * L, Z = z + Math.sin(a) * L; if (Math.max(Math.abs(X), Math.abs(Z)) > 98) break; const h2 = this.at(X, Z); if (Math.abs(h2 - h) / L > 0.5 || !this.reach(X, Z)) continue; if (!best || L < best.L) best = { L, x, z, h, X, Z, h2 }; break; } } if (best) { this.carve(best.x, best.z, best.h, best.X, best.Z, best.h2, 4.5, 2); made++; } }
    return made;
  }
  tracePath(x, z, w = 1.7) { const i = Math.round((x + EXT) * INV), j = Math.round((z + EXT) * INV); let k = j * W + i, c = 0; if (this.dist[k] > 1e8) return; while (k >= 0 && c++ < 900) { const X = wx(k % W), Z = wx((k / W) | 0), n = noise2(X / 7, Z / 7, this.seed + 77), R = w * (0.75 + n * 0.7); if (this.path[k] < 0.96 || c < 4) this.each(X - 3, Z - 3, X + 3, Z + 3, (q, a, b) => { const v = 1.05 - sm((Math.hypot(a - X, b - Z) - R * 0.55) / R) * 1.05; if (v > this.path[q]) this.path[q] = v; }); k = this.prev[k]; } }
  build(material) {
    const H = this.H, N = W * W, L = this.B.liquid.level, s = this.seed, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), spl = this.splat = new Float32Array(N * 4), g = (i, j) => H[Math.max(0, Math.min(W - 1, j)) * W + Math.max(0, Math.min(W - 1, i))], tint = [[0.96, 1.01, 0.95], [1.03, 0.98, 0.95], [0.97, 0.98, 1.04]][this.biome]; this.lane = new Float32Array(N); for (const P of this.runs) for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; for (let t = 0; t < 1; t += 0.25) { const X = a.x + (b.x - a.x) * t, Z = a.z + (b.z - a.z) * t; this.each(X - 5, Z - 5, X + 5, Z + 5, (k, x, z) => { const v = 0.62 - Math.hypot(x - X, z - Z) / 5 * 0.62 + (noise2(x / 5, z / 5, s) - 0.5) * 0.3; if (v > this.lane[k]) this.lane[k] = v; }); } }
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = j * W + i, x = wx(i), z = wx(j), h = H[k], dx = (g(i + 1, j) - g(i - 1, j)) / (2 * CELL), dz = (g(i, j + 1) - g(i, j - 1)) / (2 * CELL), l = 1 / Math.sqrt(dx * dx + dz * dz + 1); nor[k * 3] = -dx * l; nor[k * 3 + 1] = l; nor[k * 3 + 2] = -dz * l;
      const m1 = (g(i + 2, j) + g(i - 2, j) + g(i, j + 2) + g(i, j - 2)) / 4 - h, m2 = (g(i + 5, j) + g(i - 5, j) + g(i, j + 5) + g(i, j - 5) + g(i + 4, j + 4) + g(i - 4, j - 4) + g(i + 4, j - 4) + g(i - 4, j + 4)) / 8 - h; const ao = Math.max(0.5, Math.min(1.14, 1 - m1 * 0.1 - m2 * 0.045)), mac = 0.86 + fbm(x / 23, z / 23, s + 40, 2) * 0.28, hv = noise2(x / 41, z / 41, s + 60);
      for (let q = 0; q < 3; q++) col[k * 3 + q] = Math.min(1.25, ao * mac * (1 + (tint[q] - 1) * hv * 2)); const sl = Math.sqrt(dx * dx + dz * dz);
      spl[k * 4] = sm((fbm(x / 19, z / 19, s + 50, 3) - 0.44) * 6); spl[k * 4 + 1] = Math.max(this.path[k], this.lane ? this.lane[k] : 0) * (sl > 0.95 ? 0.4 : 1); spl[k * 4 + 2] = sm((sl - 0.72) / 0.6); spl[k * 4 + 3] = this.biome === 1 ? (this.lake ? sm(1 - (Math.hypot(x - this.lake.x, z - this.lake.z) - 9) / 5) * (h < -1 ? 1 : 0.2) : 0) : sm(1 - (h - L - 0.35) / 0.9); }
    this.nor = nor; this.col = col; const Q = 4, S = CELLS / Q; this.group = new THREE.Group();
    for (let cz = 0; cz < Q; cz++) for (let cx = 0; cx < Q; cx++) { const n = S + 1, P = new Float32Array(n * n * 3), NN = new Float32Array(n * n * 3), CC = new Float32Array(n * n * 3), SS = new Float32Array(n * n * 4), I = new Uint16Array(S * S * 6); let q = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const K = (cz * S + j) * W + cx * S + i, o = j * n + i; P[o * 3] = wx(cx * S + i); P[o * 3 + 1] = H[K]; P[o * 3 + 2] = wx(cz * S + j); for (let t = 0; t < 3; t++) { NN[o * 3 + t] = nor[K * 3 + t]; CC[o * 3 + t] = col[K * 3 + t]; } for (let t = 0; t < 4; t++) SS[o * 4 + t] = spl[K * 4 + t]; }
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (this.diag[(cz * S + j) * CELLS + cx * S + i]) { I[q++] = a; I[q++] = d; I[q++] = b; I[q++] = a; I[q++] = c; I[q++] = d; } else { I[q++] = a; I[q++] = c; I[q++] = b; I[q++] = b; I[q++] = c; I[q++] = d; } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(NN, 3)); geo.setAttribute('color', new THREE.BufferAttribute(CC, 3)); geo.setAttribute('aSplat', new THREE.BufferAttribute(SS, 4)); geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.computeBoundingSphere(); const m = new THREE.Mesh(geo, material); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false; this.group.add(m); this.chunks.push(m); }
    return this.group;
  }
  // water/goo: only cells whose ground dips below the level
  liquidGeo() { const H = this.H, L = this.B.liquid.level, P = [], D = [], I = [], map = new Map(), vid = (i, j) => { const k = j * W + i; let v = map.get(k); if (v === undefined) { v = P.length / 3; map.set(k, v); P.push(wx(i), L, wx(j)); D.push(L - H[k]); } return v; };
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { if (Math.max(Math.abs(wx(i)), Math.abs(wx(j))) > 112) continue; const k = j * W + i; if (Math.min(H[k], H[k + 1], H[k + W], H[k + W + 1]) >= L || H[k] < L - 8) continue; const a = vid(i, j), b = vid(i + 1, j), c = vid(i, j + 1), d = vid(i + 1, j + 1); I.push(a, c, b, b, c, d); }
    if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); return g; }
}
