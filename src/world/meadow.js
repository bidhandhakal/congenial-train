// Short ground cover close to the player: thick grass, dry stalks or pebbles. Purely for looks: its own random numbers, no collisions,
// kept ankle-high, off the paths and out of the boss arena so warnings on the ground stay readable.
import * as THREE from 'three';
import { EXT, CELL, W } from './terrain.js';
import { propMaterial } from './materials.js';
const S = 6, VIEW = 30, PER = 230, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const rnd = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export class Meadow {
  constructor(game, T, B, biome, U, root, keep, geos) {
    this.game = game; this.T = T; this.biome = biome; this.keep = keep; this.cells = new Map(); this.k = -1; this.cx = this.cz = 1e9; this.cols = [...B.ground, ...B.ground].map(c => new THREE.Color(c)); this.alt = B.alt.map(c => new THREE.Color(c)); this.rock = B.path.map((c, i) => new THREE.Color(c).lerp(new THREE.Color(B.rock[i]), 0.45));
    this.mat = propMaterial(U, { grass: true, fade: [VIEW * 0.62, VIEW * 0.95], see: false }); this.root = root;
    this.sets = geos.map((g, i) => { const cap = [15000, 1600][i], m = new THREE.InstancedMesh(g, this.mat, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; root.add(m); return m; });
  }
  cell(i, j) {
    const key = i * 4096 + j; let c = this.cells.get(key); if (c) return c; const T = this.T, r = rnd(i * 7919 + j * 104729 + T.seed * 31), dry = this.biome === 1, L = T.B.liquid.level, out = [[[], []], [[], []]];
    for (let n = 0; n < PER; n++) {
      const x = (i + r()) * S, z = (j + r()) * S, a = r(), b = r(), d = r(), e = r(), stone = n % 9 === 0; if (Math.abs(x) > 108 || Math.abs(z) > 108) continue;
      const g = Math.round((z + EXT) / CELL) * W + Math.round((x + EXT) / CELL), path = T.path[g]; if (!stone && path > 0.12 + a * 0.4) continue; const y = T.at(x, z); if (y < L + 0.3) continue;
      const sl = T.slopeAt(x, z); if (sl > (stone ? 0.8 : 0.62)) continue; if (Math.hypot(x - T.arena.x, z - T.arena.z) < T.arena.r + 1) continue; if (!this.keep(x, z, 0.1, false)) continue;
      const alt = T.splat[g * 4], thick = dry ? 0.1 + alt * 0.12 : 0.55 + alt * 0.45; if (!stone && b > thick) continue; if (stone && b > 0.4) continue;
      const s = stone ? 0.05 + d * d * 0.13 : 0.75 + d * 0.6; _m.compose(_p.set(x, y - (stone ? s * 0.1 : 0.015), z), _q.setFromEuler(_e.set((e - 0.5) * 0.25, a * 40, (b - 0.5) * 0.25)), _s.set(s, s * (stone ? 0.95 : 0.8 + e * 0.5), s));
      const pal = stone ? this.rock : alt > 0.5 ? this.alt : this.cols; _c.copy(pal[(e * 4) | 0]).multiplyScalar((stone ? 1.7 : 1.02) + (d - 0.5) * 0.22); const o = out[stone ? 1 : 0]; o[0].push(..._m.elements); o[1].push(_c.r, _c.g, _c.b);
    }
    c = out.map(([m, k]) => [new Float32Array(m), new Float32Array(k)]); this.cells.set(key, c); return c;
  }
  update(x, z) {
    const k = this.game.gfx?.meadow ?? 0; if (k === this.k && (x - this.cx) ** 2 + (z - this.cz) ** 2 < 9) return; this.k = k; this.cx = x; this.cz = z; if (!k) { for (const m of this.sets) m.visible = false; return; }
    const R = Math.ceil(VIEW / S), ci = Math.floor(x / S), cj = Math.floor(z / S), at = [0, 0]; if (this.cells.size > 700) this.cells.clear();
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const dx = Math.max(0, Math.abs((ci + i + 0.5) * S - x) - S / 2), dz = Math.max(0, Math.abs((cj + j + 0.5) * S - z) - S / 2), dd = Math.hypot(dx, dz); if (dd > VIEW) continue; const c = this.cell(ci + i, cj + j);
      this.sets.forEach((m, q) => { const [M, C] = c[q], n = Math.min(Math.floor(M.length / 16 * Math.min(1, k * (dd > 16 ? 0.62 : 1))), m.instanceMatrix.count - at[q]); if (n <= 0) return; m.instanceMatrix.array.set(M.subarray(0, n * 16), at[q] * 16); m.instanceColor.array.set(C.subarray(0, n * 3), at[q] * 3); at[q] += n; }); }
    this.sets.forEach((m, q) => { m.count = at[q]; m.visible = at[q] > 0; for (const [a, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, at[q] * w); a.needsUpdate = true; } });
  }
  dispose() { for (const m of this.sets) { m.geometry.dispose(); m.dispose(); } this.mat.dispose(); this.cells.clear(); }
}
