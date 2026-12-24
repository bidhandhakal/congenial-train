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
    this.sites = []; this.river = []; this.plateaus = []; this.chunks = [];
    [this.genForest, this.genDesert, this.genGrim][biome].call(this); this.border();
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
  makeRiver(offset, amp) { const g = this.rng, a = g() * 6.283, ca = Math.cos(a), sa = Math.sin(a), side = offset * (g.chance(0.5) ? 1 : -1), ph = g() * 9; for (let s = -150; s <= 150; s += 6) { const o = side + Math.sin(s * 0.035 + ph) * amp + (noise2(s * 0.05, ph, 3) - 0.5) * amp; this.river.push({ x: ca * s - sa * o, z: sa * s + ca * o }); } }
  carveRiver(half, bank, level, depth, steep = 1) { this.each(-EXT, -EXT, EXT, EXT, (k, x, z) => { const d = this.riverDist(x, z); if (d > half + bank) return; const t = sm((d - half) / bank); this.H[k] = lerp(level - depth, this.H[k], steep === 1 ? t : Math.pow(t, steep)); }); }
  spiral(x, z, R, turns, dr, dh, phase = 0) { const base = this.at(x, z); const h0 = (r, th) => { const s = ((th - phase) / 6.28318 % 1 + 1) % 1, q = (R - r) / dr - s; if (q < -1) return 0; const nn = Math.floor(q), f = q - nn, m = turns; if (q >= m) return m * dh; const lvl = Math.max(0, nn + s) * dh, nx = Math.min(m, nn + 1 + s) * dh; return lvl + (nx - lvl) * sm((f - 0.74) / 0.24); };
    this.each(x - R - 9, z - R - 9, x + R + 9, z + R + 9, (k, X, Z) => { const d = Math.hypot(X - x, Z - z); if (d > R + 8) return; const blend = 1 - sm((d - R) / 8); this.H[k] = lerp(this.H[k], base, blend) + (d < R + 1 ? h0(d, Math.atan2(Z - z, X - x)) : 0); }); return base + turns * dh; }
  genForest() {
    const s = this.seed, g = this.rng; this.fill((x, z) => (fbm(x / 62 + 5, z / 62 + 5, s, 3) - 0.45) * 17 + (fbm(x / 17, z / 17, s + 3, 2) - 0.5) * 1.6 + 1.5);
    this.each(-EXT, -EXT, EXT, EXT, (k) => { if (this.H[k] < -0.4) this.H[k] = -0.4 + (this.H[k] + 0.4) * 0.25; });
    this.sites.push({ x: 0, z: 0, r: 17, tag: 'spawn' }); this.makeRiver(48, 13); this.flatten(0, 0, 11, 14); this.carveRiver(3.2, 9, -2.2, 0.9);
    const lake = this.river[Math.floor(this.river.length * g.range(0.4, 0.6))]; this.lake = { x: lake.x, z: lake.z, r: 11 }; this.flatten(lake.x, lake.z, 9, 11, -3.4);
    // the big hill: long grassy slopes, landmark on top
    const hill = this.claim(this.spot(27, { min: 44, gap: 0 }), 'hill'); if (hill) { const b = this.at(hill.x, hill.z); this.each(hill.x - 30, hill.z - 30, hill.x + 30, hill.z + 30, (k, x, z) => { const d = Math.hypot(x - hill.x, z - hill.z) / 29; if (d < 1) this.H[k] = lerp(this.H[k], b + 12.5, sm(1 - (d - 0.24) / 0.76)); }); hill.top = b + 12.5; }
    for (let i = 0; i < 8; i++) { const r = g.range(8.5, 15), p = this.claim(this.spot(r + 6, { min: 24, gap: i < 5 ? 2 : -4 }), 'plateau'); if (!p) continue; const h = g.range(3.4, 5.6), a = g() * 6.283; this.plateau(p.x, p.z, r, h, [{ a, slope: 0.42, w: 6 }, ...(r > 11 ? [{ a: a + g.range(2, 4), slope: 0.27, w: 7 }] : [])]); if (r > 11.5) { const c = a + 3.14, q = 3.5; this.plateau(p.x + Math.cos(c) * q, p.z + Math.sin(c) * q, r * 0.42, g.range(2.8, 3.8), [{ a: a + g.range(-0.5, 0.5), slope: 0.55, w: 4.2 }]); } }
  }
  genDesert() {
    const s = this.seed, g = this.rng, da = g() * 3.14, ca = Math.cos(da), sa = Math.sin(da);
    this.fill((x, z) => { const u = x * ca + z * sa, v = -x * sa + z * ca, w = u / 30 + fbm(x / 55, z / 55, s, 2) * 2.4, f = w - Math.floor(w), prof = f < 0.7 ? sm(f / 0.7) : sm((1 - f) / 0.3), amp = 1.3 + 5.2 * noise2(Math.floor(w) * 3.1 + 7, v / 45, s + 5); return prof * amp + (fbm(x / 80, z / 80, s + 9, 2) - 0.5) * 6 + 0.6; });
    this.each(-EXT, -EXT, EXT, EXT, (k) => { if (this.H[k] < -1) this.H[k] = -1 + (this.H[k] + 1) * 0.2; });
    this.sites.push({ x: 0, z: 0, r: 17, tag: 'spawn' }); this.makeRiver(40, 12); this.flatten(0, 0, 12, 13);
    // dry canyon with a sheer drop, oasis at one bulge
    this.carveRiver(5.5, 3.6, -2.6, 0.3); const o = this.river[Math.floor(this.river.length * g.range(0.42, 0.58))]; this.lake = { x: o.x, z: o.z, r: 12 }; this.flatten(o.x, o.z, 14, 5, -2.8); this.flatten(o.x, o.z, 7, 6, -4.4);
    for (const t of [0.18, 0.3, 0.68, 0.82]) { const i = Math.floor(this.river.length * t), p = this.river[i], q = this.river[i + 1], L = Math.hypot(q.x - p.x, q.z - p.z), nx = -(q.z - p.z) / L, nz = (q.x - p.x) / L, k = g.chance(0.5) ? 1 : -1; const ex = p.x + nx * 17 * k, ez = p.z + nz * 17 * k; if (Math.max(Math.abs(ex), Math.abs(ez)) < 98) this.carve(p.x + nx * 2 * k, p.z + nz * 2 * k, -2.9, ex, ez, this.at(ex, ez), 7, 2.5); }
    const mega = this.claim(this.spot(21, { min: 46, gap: 0 }), 'pyramid'); if (mega) this.flatten(mega.x, mega.z, 17, 8);
    for (let i = 0; i < 6; i++) { const r = g.range(9, 16), p = this.claim(this.spot(r + 8, { min: 26, gap: i < 4 ? 1 : -5 }), 'plateau'); if (!p) continue; const a = g() * 6.283, h = g.range(5.5, 8.5); this.plateau(p.x, p.z, r, h, [{ a, slope: 0.4, w: 6.5 }, ...(r > 13 ? [{ a: a + 2.6, slope: 0.36, w: 6 }] : [])], { rough: 0.35, edge: 1.5 }); if (r > 12) this.plateau(p.x - Math.cos(a) * 3.5, p.z - Math.sin(a) * 3.5, r * 0.4, 4, [{ a: a + 0.4, slope: 0.6, w: 4 }], { edge: 1.4 }); }
  }
  genGrim() {
    const s = this.seed, g = this.rng, q = 3.3;
    this.fill((x, z) => { const raw = fbm(x / 58 + 3, z / 58 + 3, s, 3) * 23 - 6.2 + (1 - Math.abs(fbm(x / 34, z / 34, s + 8, 2) * 2 - 1)) * 2.4, f = raw / q, i = Math.floor(f), t = f - i; return (i + sm((t - 0.7) / 0.3)) * q * 0.96 + (fbm(x / 12, z / 12, s + 4, 2) - 0.5) * 0.9; });
    this.each(-EXT, -EXT, EXT, EXT, (k) => { if (this.H[k] < -0.6) this.H[k] = -0.6 + (this.H[k] + 0.6) * 0.15; });
    this.sites.push({ x: 0, z: 0, r: 16, tag: 'spawn' }); this.flatten(0, 0, 12, 12);
    const sp = this.claim(this.spot(33, { min: 52, max: 66, gap: 0 }), 'spire') || this.claim({ x: 58, z: -30, r: 30 }, 'spire'); this.makeRiverAvoid(sp); this.carveRiver(4.2, 6, -2.6, 0.8, 0.8);
    sp.top = this.spiral(sp.x, sp.z, 29, 3, 7.2, 4.4, g() * 6.28);
    for (let i = 0; i < 4; i++) { const r = g.range(7, 11), p = this.claim(this.spot(r + 5, { min: 26, gap: 1 }), 'plateau'); if (p) this.plateau(p.x, p.z, r, g.range(3, 5), [{ a: g() * 6.28, slope: 0.45, w: 5 }], { rough: 0.45, edge: 1 }); }
  }
  makeRiverAvoid(sp) { for (let i = 0; i < 30; i++) { this.river = []; this.makeRiver(34 + this.rng() * 14, 12); if (this.riverDist(sp.x, sp.z) > 36 && this.riverDist(0, 0) > 22) return; } this.river = []; }
  border() {
    const s = this.seed, b = this.biome; this.each(-EXT, -EXT, EXT, EXT, (k, x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)), c = Math.hypot(x, z) * 0.78, d = Math.max(m, c) + (fbm(x / 13, z / 13, s + 21, 3) - 0.5) * 11; if (d < 98) return; const t = sm((d - 99) / 4.5);
      if (b === 2) { const spike = noise2(x / 3.1, z / 3.1, s + 5); const rim = 4 + spike * spike * 10, drop = sm((m - 113) / 6); this.H[k] = lerp(lerp(this.H[k], Math.max(this.H[k], 1) + rim, t), -34, drop); return; }
      const hi = b ? 13 + Math.round(noise2(x / 22, z / 22, s) * 3) * 3 : 11 + fbm(x / 18, z / 18, s + 2, 2) * 9, t2 = sm((d - 106) / 5); this.H[k] = lerp(this.H[k], Math.max(this.H[k] * 0.4, 0) + hi * 0.6, t) + t2 * hi * 0.55 + t * (noise2(x / 4, z / 4, s) - 0.5) * 2; });
  }
  // ---- after sculpting
  finish() { const H = this.H; for (let z = 0; z < CELLS; z++) for (let x = 0; x < CELLS; x++) { const i = z * W + x; this.diag[z * CELLS + x] = Math.abs(H[i] - H[i + W + 1]) < Math.abs(H[i + 1] - H[i + W]) ? 1 : 0; } }
  slopeAt(x, z) { const e = 0.9; return Math.hypot(this.at(x + e, z) - this.at(x - e, z), this.at(x, z + e) - this.at(x, z - e)) / (2 * e); }
  // relief within r (max-min on 12 samples)
  relief(x, z, r) { let lo = this.at(x, z), hi = lo; for (let i = 0; i < 12; i++) { const a = i * 0.5236, R = i % 2 ? r : r * 0.6, h = this.at(x + Math.cos(a) * R, z + Math.sin(a) * R); if (h < lo) lo = h; if (h > hi) hi = h; } return hi - lo; }
  // Dijkstra from spawn over walkable slopes. blocked(k)->bool
  flow(blocked) {
    const N = W * W, D = this.dist = new Float32Array(N).fill(1e9), P = this.prev = new Int32Array(N).fill(-1), H = this.H, L = this.B.liquid.level; const heap = [], hk = new Float32Array(N * 3); let n = 0; const hv = new Int32Array(N * 3);
    const push = (k, v) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; }, pop = () => { const v = hv[0], k = hk[--n], w = hv[n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; return v; };
    const c0 = Math.round(EXT * INV), start = c0 * W + c0; D[start] = 0; push(0, start); const lim = Math.floor((EXT - EDGE) * INV) + 1, dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], done = new Uint8Array(N), G = this.steep = new Float32Array(N); for (let z = 1; z < W - 1; z++) for (let x = 1; x < W - 1; x++) { const k = z * W + x; G[k] = Math.hypot(H[k + 1] - H[k - 1], H[k + W] - H[k - W]) / (2 * CELL); }
    while (n) { const k = pop(); if (done[k]) continue; done[k] = 1; const x = k % W, z = (k / W) | 0; for (let q = 0; q < 8; q++) { const X = x + dirs[q][0], Z = z + dirs[q][1]; if (X < lim || Z < lim || X >= W - lim || Z >= W - lim) continue; const j = Z * W + X; const A = this.deck[k], Bk = this.deck[j], dk = A && Bk; if (done[j] || (blocked[j] && !dk) || (!dk && (A === 1 || Bk === 1))) continue; if (q > 3 && !dk && (blocked[z * W + X] || blocked[Z * W + x])) continue; const run = q < 4 ? CELL : CELL * 1.4142, sl = Math.abs(H[j] - H[k]) / run, gs = G[j]; if (gs > 0.98 && !dk) continue; if (sl > 0.82 && !dk) continue; const c = D[k] + run * (dk ? 1 : (1 + sl * 4 + gs * gs * 5) * (H[j] < L ? 9 : 1)); if (c < D[j]) { D[j] = c; P[j] = k; push(c, j); } } }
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
    const H = this.H, N = W * W, L = this.B.liquid.level, s = this.seed, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), spl = this.splat = new Float32Array(N * 4), g = (i, j) => H[Math.max(0, Math.min(W - 1, j)) * W + Math.max(0, Math.min(W - 1, i))], tint = [[0.93, 1.03, 0.9], [1.04, 0.97, 0.94], [0.95, 0.97, 1.08]][this.biome];
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = j * W + i, x = wx(i), z = wx(j), h = H[k], dx = (g(i + 1, j) - g(i - 1, j)) / (2 * CELL), dz = (g(i, j + 1) - g(i, j - 1)) / (2 * CELL), l = 1 / Math.sqrt(dx * dx + dz * dz + 1); nor[k * 3] = -dx * l; nor[k * 3 + 1] = l; nor[k * 3 + 2] = -dz * l;
      const m1 = (g(i + 2, j) + g(i - 2, j) + g(i, j + 2) + g(i, j - 2)) / 4 - h, m2 = (g(i + 5, j) + g(i - 5, j) + g(i, j + 5) + g(i, j - 5) + g(i + 4, j + 4) + g(i - 4, j - 4) + g(i + 4, j - 4) + g(i - 4, j + 4)) / 8 - h; const ao = Math.max(0.5, Math.min(1.14, 1 - m1 * 0.1 - m2 * 0.045)), mac = 0.86 + fbm(x / 23, z / 23, s + 40, 2) * 0.28, hv = noise2(x / 41, z / 41, s + 60);
      for (let q = 0; q < 3; q++) col[k * 3 + q] = Math.min(1.25, ao * mac * (1 + (tint[q] - 1) * hv * 2)); const sl = Math.sqrt(dx * dx + dz * dz);
      spl[k * 4] = sm((fbm(x / 19, z / 19, s + 50, 3) - 0.44) * 6); spl[k * 4 + 1] = this.path[k] * (sl > 0.95 ? 0.4 : 1); spl[k * 4 + 2] = sm((sl - 0.72) / 0.6); spl[k * 4 + 3] = this.biome === 1 ? (this.lake ? sm(1 - (Math.hypot(x - this.lake.x, z - this.lake.z) - 13) / 5) * (h < -1 ? 1 : 0.2) : 0) : sm(1 - (h - L - 0.35) / 0.9); }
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
