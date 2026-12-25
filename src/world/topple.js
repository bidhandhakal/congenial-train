// Things that fall over. Nothing is destroyed: whatever is big enough to shoulder a tree aside leaves it lying there.
import * as THREE from 'three';
const _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Matrix4(), _t = new THREE.Matrix4(), _m = new THREE.Matrix4(), MAX = 22;
const smooth = (k) => (k = Math.max(0, Math.min(1, k)), k * k * (3 - 2 * k));
export class Topple {
  constructor(game, T, col, props, beacons) { this.game = game; this.T = T; this.col = col; this.props = props; this.beacons = beacons; this.items = props.falls; this.live = []; this.queue = []; this.t = 0; this.felled = 0; }
  // a body leaning on collider ci, moving along dx,dz. Small things add up.
  shove(ci, dx, dz, power) {
    const it = this.col.list[ci]?.prop; if (!it || it.down) return; it.strain = Math.max(0, (it.strain || 0) - (this.t - (it.st || 0)) * 0.05) + power; it.st = this.t; const need = it.k.fall * it.s;
    if (it.strain >= need) this.fell(it, dx, dz); else if (it.strain > need * 0.3 && !it.creak) { it.creak = true; this.game.events.emit('timber', { pos: it, size: it.len, stage: 'creak' }); }
  }
  // everything standing within r of a blow goes down, outward, the near ones first
  quake(x, z, r, power, rate = 0.03) { for (const it of this.items) { if (it.down) continue; const dx = it.x - x, dz = it.z - z, d = Math.hypot(dx, dz); if (d > r + it.r || it.k.fall * it.s > power * (1.15 - 0.6 * d / (r + it.r))) continue; this.queue.push([this.t + d * rate, it, dx / (d || 1), dz / (d || 1)]); } }
  fell(it, dx, dz) {
    if (it.down) return; if (this.live.length >= MAX) { this.queue.push([this.t + 0.25, it, dx, dz]); return; } it.down = true; this.felled++; const l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx / l, dz / l) + (Math.abs(it.x * 7.3 + it.z * 3.1) % 1 - 0.5) * 0.5; dx = Math.sin(a); dz = Math.cos(a);
    for (const c of it.cols) this.col.drop(c.i); if (it.halo?.id !== undefined) this.beacons.alpha(it.halo.id, 0);
    const T = this.T, L = it.len, q = L * 0.72, tip = T.at(it.x + dx * q, it.z + dz * q) - T.at(it.x, it.z), end = Math.max(0.95, Math.min(2.1, Math.PI / 2 - Math.atan2(tip, q) - (it.k.rest ?? 0.06))), dur = 0.62 + 0.085 * L, f = { it, dx, dz, a, end, dur, t: 0, hit: false, M: Float32Array.from(it.layer.M.subarray(it.i * 16, it.i * 16 + 16)) };
    this.live.push(f); this.game.events.emit('timber', { pos: it, size: L, stage: 'fall' });
    const P = this.game.actors?.player.pos, G = this.game; const ax = P ? P.x - it.x : 0, az = P ? P.z - it.z : 0, al = Math.max(0, Math.min(L, ax * dx + az * dz)); if (P && L > 2.2 && Math.hypot(ax - dx * al, az - dz * al) < 7) G.actors.hazards.line({ x: it.x, z: it.z, y: it.y + 3, yaw: a, r0: it.r, len: L * 0.95 - it.r, w: Math.min(2.6, 1.1 + it.s * 0.5), delay: dur, dmg: 11 * G.actors.director.scale.dmg, src: { name: it.k.name || 'tree' }, top: 1.5, kb: 6, tag: 'timber' });
  }
  land(f) {
    const { it, dx, dz } = f, L = it.len, G = this.game, T = this.T, fx = G.fx, P = G.actors.player.pos, d = Math.hypot(P.x - it.x, P.z - it.z), stone = it.k.stone;
    for (let i = 1; i <= 4; i++) { const q = L * i / 4.4, x = it.x + dx * q, z = it.z + dz * q, y = T.at(x, z); if (d < 45) { fx?.smoke?.(x, y + 0.2, z, 0.7 + L * 0.1, stone ? '#8a8478' : '#6d655c', 3, 0.8, 1.2); fx?.burst(_a.set(x, y + 0.4, z), { color: stone ? 0xa8a294 : i > 2 ? 0x56684c : 0x6e5c48, count: 5, speed: 5, size: 0.24, life: 0.7, gravity: 11 }); } }
    if (d < 34) G.shake(Math.min(0.5, 0.06 * L) * (1 - d / 34)); G.events.emit('timber', { pos: { x: it.x + dx * L * 0.5, y: it.y, z: it.z + dz * L * 0.5 }, size: L, stage: 'land' });
    // it lands on whoever is there; the big ones only shrug
    if (L > 1.6) { const E = G.actors.enemies, seen = new Set(), out = []; for (let q = it.r + 0.4; q < L; q += 1.3) for (const e of E.query(it.x + dx * q, it.z + dz * q, 0.55, out)) if (!e.boss && !seen.has(e) && e.pos.y < it.y + 4) seen.add(e); for (const e of seen) { const s = Math.sign((e.pos.x - it.x) * dz - (e.pos.z - it.z) * dx) || 1; E.damage(e, e.elite || e.mass >= 4 ? e.maxHp * 0.12 : Math.max(20, e.maxHp * 0.75), { source: 'timber', kx: dz * s * 8, kz: -dx * s * 8, ky: 4 }); } }
    if (it.k.log !== 0 && L > 2.2) this.col.log({ x: it.x + dx * L * 0.42, z: it.z + dz * L * 0.42, cs: dz, sn: dx, hx: it.r * (it.k.log || 0.62), hz: L * 0.4, h: Math.min(0.5, it.r * 0.9) });
  }
  pose(f, th) { const { it, dx, dz } = f, px = it.x + dx * it.r * 0.55, pz = it.z + dz * it.r * 0.55, py = it.y; _r.makeRotationAxis(_a.set(dz, 0, -dx), th); _t.makeTranslation(-px, -py, -pz); _r.multiply(_t); _t.makeTranslation(px, py, pz); _m.fromArray(f.M); _r.premultiply(_t).multiply(_m); _r.toArray(it.layer.M, it.i * 16); it.layer.dirty = true; }
  update(dt) {
    this.t += dt; if (this.queue.length) for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; if (q[0] > this.t || this.live.length >= MAX) continue; this.queue[i] = this.queue[this.queue.length - 1]; this.queue.pop(); this.fell(q[1], q[2], q[3]); }
    for (let i = this.live.length - 1; i >= 0; i--) { const f = this.live[i]; f.t += dt; const u = f.t / f.dur; if (u < 1) { this.pose(f, f.end * (0.07 * smooth(u * 3.2) + 0.93 * u * u * u)); continue; }
      if (!f.hit) { f.hit = true; this.land(f); } const s = f.t - f.dur, b = 0.075 * Math.exp(-5.5 * s) * Math.abs(Math.sin(s * 13)); this.pose(f, f.end - (s < 0.8 ? b : 0)); if (s >= 0.8) { this.live[i] = this.live[this.live.length - 1]; this.live.pop(); } }
  }
}
