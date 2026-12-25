// Oriented boxes / cylinders in a uniform grid. Two CSR tables: walkable tops and solids.
const G = 4, OFF = 132, N = 66;
export class Colliders {
  constructor(terrain) { this.T = terrain; this.list = []; this.g = { x: 0, z: 0 }; this.last = -1; this.dy = new Array(N * N); }
  add(c) { c.cs = Math.cos(c.ry || 0); c.sn = Math.sin(c.ry || 0); this.list.push(c); return c; }
  // struct-local collider placed at x,y,z rotated by yaw
  place(cols, x, y, z, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); for (const q of cols) this.add({ ...q, x: x + q.x * c + q.z * s, z: z - q.x * s + q.z * c, ry: q.ry + yaw, top: y + q.top, bot: y + q.bot }); }
  bake() {
    const L = this.list, n = L.length, F = (k) => Float32Array.from(L, c => c[k]); this.n = n; this.K = Uint8Array.from(L, c => c.k); this.X = F('x'); this.Z = F('z'); this.CS = F('cs'); this.SN = F('sn'); this.HX = F('hx'); this.HZ = F('hz'); this.TOP = F('top'); this.BOT = F('bot'); this.SL = F('sl'); this.CAM = Uint8Array.from(L, c => c.cam ? 1 : 0);
    const table = (flag, pad) => { const cells = Array.from({ length: N * N }, () => null); let tot = 0; L.forEach((c, i) => { if (!c[flag]) return; const ex = (c.k ? Math.abs(c.cs) * c.hx + Math.abs(c.sn) * c.hz : c.hx) + pad, ez = (c.k ? Math.abs(c.sn) * c.hx + Math.abs(c.cs) * c.hz : c.hx) + pad; const x0 = Math.max(0, Math.floor((c.x - ex + OFF) / G)), x1 = Math.min(N - 1, Math.floor((c.x + ex + OFF) / G)), z0 = Math.max(0, Math.floor((c.z - ez + OFF) / G)), z1 = Math.min(N - 1, Math.floor((c.z + ez + OFF) / G)); for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { (cells[z * N + x] ??= []).push(i); tot++; } }); const S = new Int32Array(N * N + 1), I = new Uint16Array(tot); let k = 0; for (let i = 0; i < N * N; i++) { S[i] = k; if (cells[i]) for (const v of cells[i]) I[k++] = v; } S[N * N] = k; return [S, I]; };
    [this.WS, this.WI] = table('walk', 0); [this.SS, this.SI] = table('solid', 1.2);
  }
  // collider k stops existing
  drop(k) { if (!(k >= 0)) return; this.HX[k] = this.HZ[k] = 0; this.TOP[k] = -1e9; this.CAM[k] = 0; }
  // a fallen trunk: a low oriented step that follows the ground
  log(o) { const e = Math.abs(o.cs) * o.hz + Math.abs(o.sn) * o.hz + o.hx, c0 = (v) => Math.max(0, Math.min(N - 1, Math.floor((v + OFF) / G))); for (let z = c0(o.z - e); z <= c0(o.z + e); z++) for (let x = c0(o.x - e); x <= c0(o.x + e); x++) (this.dy[z * N + x] ??= []).push(o); }
  // best walkable top at x,z with top <= lim, or -Infinity
  top(x, z, lim) {
    const c = ((z + OFF) / G | 0) * N + ((x + OFF) / G | 0), S = this.WS, e = S[c + 1]; let best = -Infinity; for (let i = S[c]; i < e; i++) { const k = this.WI[i], dx = x - this.X[k], dz = z - this.Z[k], hx = this.HX[k]; let t; if (this.K[k]) { const lx = dx * this.CS[k] - dz * this.SN[k]; if (lx > hx || lx < -hx) continue; const lz = dx * this.SN[k] + dz * this.CS[k], hz = this.HZ[k]; if (lz > hz || lz < -hz) continue; t = this.TOP[k] + this.SL[k] * lz; } else { if (dx * dx + dz * dz > hx * hx) continue; t = this.TOP[k]; } if (t > best && t <= lim) best = t; }
    const D = this.dy[c]; if (D) for (const o of D) { const dx = x - o.x, dz = z - o.z, lx = dx * o.cs - dz * o.sn, lz = dx * o.sn + dz * o.cs; if (lx > o.hx || lx < -o.hx || lz > o.hz || lz < -o.hz) continue; const t = this.T.at(x, z) + o.h * (1 - (lx / o.hx) ** 2 * 0.7); if (t > best && t <= lim) best = t; } return best;
  }
  slope(x, z, y, out) { const c = ((z + OFF) / G | 0) * N + ((x + OFF) / G | 0), S = this.WS, e = S[c + 1]; for (let i = S[c]; i < e; i++) { const k = this.WI[i]; if (!this.K[k]) { const dx = x - this.X[k], dz = z - this.Z[k]; if (dx * dx + dz * dz <= this.HX[k] ** 2 && Math.abs(this.TOP[k] - y) < 0.05) { out.x = out.z = 0; return true; } continue; } const dx = x - this.X[k], dz = z - this.Z[k], lx = dx * this.CS[k] - dz * this.SN[k], lz = dx * this.SN[k] + dz * this.CS[k]; if (Math.abs(lx) <= this.HX[k] && Math.abs(lz) <= this.HZ[k] && Math.abs(this.TOP[k] + this.SL[k] * lz - y) < 0.05) { out.x = this.SL[k] * this.SN[k]; out.z = this.SL[k] * this.CS[k]; return true; } } return false; }
  push(pos, r, h) { this.last = -1;
    if (r > 1.2) { let hit = false; const cx = (pos.x + OFF) / G | 0, cz = (pos.z + OFF) / G | 0; for (let z = Math.max(0, cz - 1); z <= Math.min(N - 1, cz + 1); z++) for (let x = Math.max(0, cx - 1); x <= Math.min(N - 1, cx + 1); x++) hit = this.cell(z * N + x, pos, r, h) || hit; return hit; }
    return this.cell(((pos.z + OFF) / G | 0) * N + ((pos.x + OFF) / G | 0), pos, r, h);
  }
  cell(c, pos, r, h) {
    const S = this.SS, e = S[c + 1]; let hit = false; const lo = pos.y + 0.5, hi = pos.y + h * 0.6;
    for (let i = S[c]; i < e; i++) { const k = this.SI[i]; if (this.BOT[k] > hi) continue; const sl = this.SL[k]; if (sl === 0 && this.TOP[k] <= lo) continue; const dx = pos.x - this.X[k], dz = pos.z - this.Z[k], hx = this.HX[k];
      if (!this.K[k]) { const R = hx + r, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; const d = Math.sqrt(d2) || 1e-4, p = R / d; pos.x = this.X[k] + (d2 ? dx : 1e-4) * p; pos.z = this.Z[k] + dz * p; hit = true; this.last = k; continue; }
      const cs = this.CS[k], sn = this.SN[k], hz = this.HZ[k]; let lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (lx > hx + r || lx < -hx - r || lz > hz + r || lz < -hz - r) continue; const qx = lx < -hx ? -hx : lx > hx ? hx : lx, qz = lz < -hz ? -hz : lz > hz ? hz : lz; if (sl !== 0 && this.TOP[k] + sl * qz <= lo) continue; const ox = lx - qx, oz = lz - qz, d2 = ox * ox + oz * oz;
      if (d2 > 0) { if (d2 >= r * r) continue; const d = Math.sqrt(d2); lx = qx + ox / d * r; lz = qz + oz / d * r; } else { const px = hx - Math.abs(lx), pz = hz - Math.abs(lz); if (px < pz) lx = (lx < 0 ? -1 : 1) * (hx + r); else lz = (lz < 0 ? -1 : 1) * (hz + r); }
      pos.x = this.X[k] + lx * cs + lz * sn; pos.z = this.Z[k] - lx * sn + lz * cs; hit = true; } return hit;
  }
  // point inside a camera-blocking solid?
  inside(x, y, z) { const c = ((z + OFF) / G | 0) * N + ((x + OFF) / G | 0), S = this.SS, e = S[c + 1]; for (let i = S[c]; i < e; i++) { const k = this.SI[i]; if (!this.CAM[k] || y < this.BOT[k]) continue; const dx = x - this.X[k], dz = z - this.Z[k]; if (this.K[k]) { const lx = dx * this.CS[k] - dz * this.SN[k], lz = dx * this.SN[k] + dz * this.CS[k]; if (Math.abs(lx) < this.HX[k] && Math.abs(lz) < this.HZ[k] && y < this.TOP[k] + this.SL[k] * lz) return true; } else if (dx * dx + dz * dz < this.HX[k] ** 2 && y < this.TOP[k]) return true; } return false; }
  // free disc for placement
  free(x, z, r) { for (const c of this.list) { const d = Math.hypot(c.x - x, c.z - z); if (d < r + (c.k ? Math.hypot(c.hx, c.hz) : c.hx)) { if (!c.k) return false; const dx = x - c.x, dz = z - c.z, lx = Math.abs(dx * c.cs - dz * c.sn) - c.hx, lz = Math.abs(dx * c.sn + dz * c.cs) - c.hz; if (Math.hypot(Math.max(0, lx), Math.max(0, lz)) < r) return false; } } return true; }
}
