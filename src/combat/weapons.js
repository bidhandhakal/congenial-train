// The 18 weapons. Each entry: (w, E, dt) => void, called every step. E = effective stats this step.
import { PAL } from './palette.js';
import * as THREE from 'three';
import { WEAPON_BASE, FMT } from './balance.js';
import { RARITIES } from '../data/ids.js';

const TAU = Math.PI * 2, R = Math.random, rr = (a, b) => a + (b - a) * R(), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };

// ------------------------------------------------------------------ stats & upgrades
export function newWeapon(id, level = 1) { const w = { id, level: 1, s: { ...WEAPON_BASE[id].base }, t: 0.25 }; while (w.level < level) applyMods(w, rollMods(w, 'common')); return w; }
const INT = { count: 1, pierce: 1 };
// choose 1-3 stats and how much they grow. Returns [{k, from, to, line}]
export function rollMods(w, rarity, rng = R) {
  const B = WEAPON_BASE[w.id], m = RARITIES[rarity].mult, ri = ['common', 'uncommon', 'rare', 'epic', 'legendary'].indexOf(rarity);
  const n = ri === 0 ? (rng() < 0.45 ? 2 : 1) : ri < 3 ? 2 : 3, pool = B.up.filter(u => !(u[0] === 'count' && ri === 0 && rng() < 0.6)), out = [];
  while (out.length < n && pool.length) {
    let tot = 0; for (const u of pool) tot += u[2]; let r = rng() * tot, i = 0; for (; i < pool.length - 1; i++) { r -= pool[i][2]; if (r <= 0) break; }
    const [k, g, , label, f] = pool.splice(i, 1)[0], from = w.s[k]; let add = g * m; if (INT[k]) add = k === 'count' ? (ri >= 4 ? 2 : 1) * (w.id === 'bees' ? (ri >= 2 ? 2 : 1) : 1) : Math.max(1, Math.round(m)); else if (k === 'damage') add = Math.max(1, Math.round(add * 2) / 2);
    out.push({ k, from, to: from + add, line: `${label} ${FMT[f](from)} -> ${FMT[f](from + add)}` });
  }
  const order = B.up.map(u => u[0]); return out.sort((a, b) => order.indexOf(a.k) - order.indexOf(b.k));
}
export function applyMods(w, mods) { for (const m of mods) w.s[m.k] += m.to - m.from; w.level++; }

export function createWeapons(game, C, fx, D) {
  const { grid, hit, aoe } = D, SPR = fx.SPR, G = fx.G, ORB = fx.ORB;
  const buf = [], near = [], sbuf = [], later = [];
  const Pl = () => game.actors.player;
  const ground = (x, z, y) => game.world.groundAt(x, z, y);
  const mid = (e) => e.pos.y + Math.min(e.height * 0.55, 2.2);
  const V1 = { x: 0, y: 0, z: 0 }, V2 = { x: 0, y: 0, z: 0 }; const set = (v, x, y, z) => { v.x = x; v.y = y; v.z = z; return v; };
  const after = (t, f) => later.push({ t, f });
  const fired = (id) => game.events.emit('weapon:fire', { id });

  // ------------------------------------------------------------------ projectiles: pooled objects, one InstancedMesh per look
  let sixT = 0; const live = [], pool = [], batches = {}, counts = {};
  const mat4 = new THREE.Matrix4(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), scl = new THREE.Vector3();
  function spawn(kind, x, y, z, vx, vy, vz, E) {
    if (live.length >= 420) return null; if ((counts[kind] || 0) >= 140) return null; counts[kind] = (counts[kind] || 0) + 1;
    const p = pool.pop() || { hits: [] }; p.hits.length = 0; p.kind = kind; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.life = E.dur || 2; p.dmg = E.dmg; p.kb = E.kb; p.crit = E.crit; p.r = E.size; p.speed = E.speed; p.pierce = E.pierce; p.seed = R() * 10; p.state = 0; p.tgt = null; p.a = R() * TAU; p.b = 0; p.tick = 0; p.k = 1; p.src = kind; live.push(p); return p;
  }
  function batch(id) {
    let b = batches[id]; if (b) return b; let art; try { art = game.art.projectile(id); } catch (e) { art = null; }
    if (!art?.geometry) art = { geometry: new THREE.IcosahedronGeometry(0.3, 0), material: new THREE.MeshLambertMaterial({ color: 0xffcc44, flatShading: true }) };
    if (!art.geometry.boundingSphere) art.geometry.computeBoundingSphere(); const s = art.geometry.boundingSphere;
    const m = new THREE.InstancedMesh(art.geometry, art.material, 150); m.frustumCulled = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fx.root.add(m);
    return batches[id] = { m, n: 0, norm: 1 / Math.max(0.05, s.radius) };
  }
  // draw with world-space bounding radius `r`
  function put(id, x, y, z, yaw, pitch, roll, r) {
    const b = batch(id); if (b.n >= 150) return; const c = game.camera.position, q = (c.x - x) ** 2 + (c.y - y) ** 2 + (c.z - z) ** 2; if (q < 36) { if (q < 4) return; r *= Math.sqrt(q) / 6; } // don't plaster the lens with toast
    const P = Pl().pos, lx = P.x - c.x, ly = P.y + 1 - c.y, lz = P.z - c.z, L2 = lx * lx + ly * ly + lz * lz, t = ((x - c.x) * lx + (y - c.y) * ly + (z - c.z) * lz) / L2; // nor the view of the hero
    if (t > 0 && t < 0.92) { const a = x - c.x - lx * t, b2 = y - c.y - ly * t, e = z - c.z - lz * t, d = Math.sqrt(a * a + b2 * b2 + e * e); if (d < 1.7) r *= 0.4 + 0.6 * d / 1.7; }
    eul.set(pitch, yaw, roll); mat4.makeRotationFromEuler(eul); r *= b.norm; mat4.scale(scl.set(r, r, r)); mat4.setPosition(x, y, z); mat4.toArray(b.m.instanceMatrix.array, b.n++ * 16);
  }
  // keep a flat-flying projectile above the terrain. false = slammed into a cliff
  function hug(p, clear) { const g = ground(p.x, p.z, p.y); if (g + clear > p.y) { if (g - p.y > 1.6) return false; p.y = g + clear; if (p.vy < 0) p.vy = 0; } return true; }
  // enemies touched while moving from (ox,oy,oz) to p. fn(p,e) returns true to stop
  function sweep(p, ox, oy, oz, r, fn) {
    const dx = p.x - ox, dz = p.z - oz, l2 = dx * dx + dz * dz, n = grid.query((p.x + ox) / 2, (p.z + oz) / 2, r + Math.sqrt(l2) / 2, sbuf);
    for (let i = 0; i < n; i++) {
      const e = sbuf[i]; if (!e.alive || p.hits.includes(e.id)) continue; const t = l2 > 1e-6 ? clamp(((e.pos.x - ox) * dx + (e.pos.z - oz) * dz) / l2, 0, 1) : 1, ex = e.pos.x - ox - dx * t, ez = e.pos.z - oz - dz * t, q = r + e.radius;
      if (ex * ex + ez * ez > q * q) continue; const y = oy + (p.y - oy) * t; if (y < e.pos.y - r - 0.5 || y > e.pos.y + e.height + r + 0.5) continue;
      p.hits.push(e.id); if (fn(p, e)) return true;
    } return false;
  }
  // unit direction from the muzzle to a (slightly led) target
  const dir = { x: 0, y: 0, z: 1, d: 1 };
  function aimAt(e, speed = 0, my = 1.05) {
    const p = Pl().pos; let tx, ty, tz; if (e) { const l = speed ? Math.min(0.6, Math.hypot(e.pos.x - p.x, e.pos.z - p.z) / speed) * 0.7 : 0; tx = e.pos.x + (e.vel?.x || 0) * l; ty = mid(e); tz = e.pos.z + (e.vel?.z || 0) * l; } else { const a = Pl().aim; tx = p.x + a.x * 10; ty = p.y + my; tz = p.z + a.z * 10; }
    const dx = tx - p.x, dy = ty - p.y - my, dz = tz - p.z, d = Math.hypot(dx, dy, dz) || 1; dir.x = dx / d; dir.y = dy / d; dir.z = dz / d; dir.d = d; return dir;
  }
  const push = (p) => { const l = Math.hypot(p.vx, p.vz) || 1; V2.x = p.vx / l; V2.z = p.vz / l; return V2; };
  const burnFx = (e, dps, dur) => game.actors.enemies.applyStatus(e, 'burn', dur, dps);

  // ------------------------------------------------------------------ projectile behaviours. return false to remove
  const STEP = {
    sword(p, dt) {
      const ox = p.x, oy = p.y, oz = p.z; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (!hug(p, 0.75)) return false; const k = p.t / p.life, r = p.r * (0.75 + k * 0.6), v = push(p);
      sweep(p, ox, oy, oz, r, (q, e) => { hit(e, q.dmg, 'sword', v.x, v.z, q.kb, 2, q.crit); fx.hit(e.pos.x, mid(e), e.pos.z, v.x, v.z, PAL.gold, 0.9, 3); return false; });
      const fade = k > 0.75 ? 1 - (k - 0.75) * 3 : 1; fx.crescentIm(p.x, p.y, p.z, Math.atan2(p.vx, p.vz), p.b, r * 1.35 * fade, PAL.gold, p.seed);
      if (R() < dt * 30) fx.p(p.x + rr(-r, r) * v.z, p.y, p.z + rr(-r, r) * -v.x, 0, 0.6, 0, 0.35, PAL.bone, PAL.deep, SPR.square, 0.13, 0, 0, 0, 0.3); return p.t < p.life;
    },
    toaster(p, dt) {
      const ox = p.x, oy = p.y, oz = p.z; p.vy -= 3 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (!hug(p, 0.25)) { crumbs(p); return false; }
      const v = push(p); if (sweep(p, ox, oy, oz, p.r, (q, e) => { hit(e, q.dmg, 'toaster', v.x, v.z, q.kb, 1.5, q.crit); q.pierce--; crumbs(q); return q.pierce < 0; })) return false;
      p.a += dt * 15; put('toaster', p.x, p.y, p.z, Math.atan2(p.vx, p.vz), p.a, 0, p.r * 1.5); if (R() < dt * 30) fx.p(p.x, p.y, p.z, 0, 0.8, 0, 0.3, PAL.gold, PAL.deep, SPR.square, 0.11, 0, -1, 0, 0.1); return p.t < 1.4;
    },
    firestaff(p, dt) {
      const ox = p.x, oy = p.y, oz = p.z; p.vy -= 24 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = ground(p.x, p.z, p.y);
      if (p.y < g + 0.25 || sweep(p, ox, oy, oz, 0.35, () => true) || p.t > 3) {
        p.y = Math.max(p.y, g + 0.3); set(V1, p.x, p.y, p.z); fx.explosion(V1, p.r, PAL.gold); const dps = p.dmg * 0.22 * C.mult; aoe(p.x, p.y, p.z, p.r, p.dmg, 'firestaff', p.kb, 4, p.crit, 1, (e) => burnFx(e, dps, p.life)); return false; }
      p.a += dt * 9; put('firestaff', p.x, p.y, p.z, p.a, p.a * 0.7, 0, 0.42 + p.r * 0.035);
      if (R() < dt * 60) fx.p(p.x + rr(-0.15, 0.15), p.y + rr(-0.15, 0.15), p.z + rr(-0.15, 0.15), -p.vx * 0.08, 0.8, -p.vz * 0.08, 0.38, PAL.gold, PAL.deep, SPR.flame, 0.5, 0.1, -2, 0, 0.55); return true;
    },
    bone(p, dt) {
      if (p.tgt && !p.tgt.alive) p.tgt = null; if (!p.tgt && p.b > 0 && (p.b -= dt) <= 0 && C.prey?.alive) { p.tgt = C.prey; p.hits.length = 0; p.k = 0; } if (p.tgt) { const e = p.tgt, dx = e.pos.x - p.x, dy = mid(e) - p.y, dz = e.pos.z - p.z, d = Math.hypot(dx, dy, dz) || 1, s = p.speed; p.vx = dx / d * s; p.vy = dy / d * s; p.vz = dz / d * s; }
      const ox = p.x, oy = p.y, oz = p.z; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (!hug(p, 0.4)) return false; const v = push(p); p.k += dt;
      if (sweep(p, ox, oy, oz, p.r, (q, e) => {
        hit(e, q.dmg, 'bone', v.x, v.z, q.kb, 2.5, q.crit); fx.hit(e.pos.x, mid(e), e.pos.z, v.x, v.z, PAL.bone, 0.8, 3); if (--q.pierce < 0) return true; q.k = 0;
        if (q.hits.length > 12) q.hits.splice(0, 6); q.tgt = grid.nearest(q.x, q.z, 10, q.hits) || grid.nearest(q.x, q.z, 10, [e.id]); if (!q.tgt && C.prey) q.b = 0.2; if (q.tgt) { const i = q.hits.indexOf(q.tgt.id); if (i >= 0) q.hits.splice(i, 1); } else { const a = R() * TAU; q.vx = Math.cos(a) * q.speed; q.vz = Math.sin(a) * q.speed; q.vy = 0; } return false;
      })) { fx.burst(p, { color: PAL.bone, count: 6, speed: 4, size: 0.16 }); return false; }
      p.a += dt * 17; put('bone', p.x, p.y, p.z, Math.atan2(p.vx, p.vz), p.a, 0, p.r); if (R() < dt * 26) fx.p(p.x, p.y, p.z, 0, 0, 0, 0.22, PAL.bone, PAL.deep, SPR.dot, 0.24, 0.04, 0, 0, 0.35); return p.k < 1.5 && p.t < 8;
    },
    croissant(p, dt) {
      const P = Pl().pos, ox = p.x, oy = p.y, oz = p.z;
      if (p.state === 0) { const k = 1 - p.t / p.life; p.x += (p.vx * k + p.vz * p.tick) * dt; p.y += p.vy * k * dt; p.z += (p.vz * k - p.vx * p.tick) * dt; if (p.t >= p.life) { p.state = 1; p.hits.length = 0; p.k = p.speed * 0.25; } }
      else { p.k = Math.min(p.speed * 1.7, p.k + p.speed * 3.2 * dt); const dx = P.x - p.x, dy = P.y + 0.9 - p.y, dz = P.z - p.z, d = Math.hypot(dx, dy, dz) || 1; p.x += dx / d * p.k * dt; p.y += dy / d * p.k * dt; p.z += dz / d * p.k * dt; if (d < 1 && C.prey?.alive && p.b < 1) { aimAt(C.prey, p.speed); p.b++; p.state = 0; p.t = 0; p.hits.length = 0; p.vx = dir.x * p.speed * 1.55; p.vy = dir.y * p.speed; p.vz = dir.z * p.speed * 1.55; stretch(p); return true; } if (d < 1 || p.t > 6) { fx.p(P.x, P.y + 1.2, P.z, 0, 0, 0, 0.15, PAL.bone, PAL.gold, SPR.spark, 0.6, 0.2, 0, 0, 0.3); return false; } }
      const g = ground(p.x, p.z, p.y); if (p.y < g + 0.45) p.y = g + 0.45; let dx = p.x - ox, dz = p.z - oz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      sweep(p, ox, oy, oz, p.r, (q, e) => { hit(e, q.dmg, 'croissant', dx, dz, q.kb, 1.5, q.crit); fx.hit(e.pos.x, mid(e), e.pos.z, dx, dz, PAL.gold, 0.7, 3); return false; });
      p.a += dt * 14; put('croissant', p.x, p.y, p.z, p.a, 0, 0.25, p.r); if (R() < dt * 26) fx.p(p.x, p.y, p.z, rr(-1, 1), 0.5, rr(-1, 1), 0.35, PAL.gold, PAL.deep, SPR.square, 0.12, 0, 5, 0, 1); return true;
    },
    bees(p, dt) {
      p.tick -= dt; if ((!p.tgt || !p.tgt.alive) && p.tick <= 0) { p.tick = 0.15; const n = grid.closest(p.x, p.z, 18, 7, near); p.tgt = n ? near[R() * n | 0] : null; p.b = n; }
      const P = Pl().pos; let tx, ty, tz; if (p.tgt) { tx = p.tgt.pos.x; ty = mid(p.tgt); tz = p.tgt.pos.z; } else { const a = p.t * 2.4 + p.seed; tx = P.x + Math.cos(a) * 2.6; ty = P.y + 2; tz = P.z + Math.sin(a) * 2.6; }
      const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, d = Math.hypot(dx, dy, dz) || 1, s = p.speed, turn = Math.min(1, dt * 7), wob = Math.sin(p.t * 13 + p.seed * 7) * s * 0.35; p.vx += (dx / d * s + dz / d * wob - p.vx) * turn; p.vy += (dy / d * s + wob * 0.5 - p.vy) * turn; p.vz += (dz / d * s - dx / d * wob - p.vz) * turn;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = ground(p.x, p.z, p.y); if (p.y < g + 0.4) p.y = g + 0.4;
      if (p.tgt && d < p.tgt.radius + 0.55 && p.k <= 0) { const e = p.tgt, v = push(p); hit(e, p.dmg, 'bees', v.x, v.z, p.kb, 0, p.crit, 0.7); fx.p(p.x, p.y, p.z, 0, 0, 0, 0.12, PAL.bone, PAL.gold, SPR.spark, 0.55, 0.15, 0, 0, 0.3); if (--p.pierce < 0) { fx.burst(p, { color: PAL.gold, color2: PAL.ink, count: 4, speed: 3, size: 0.12 }); return false; } p.k = C.few || e.boss ? 0.9 : 0.46; p.tgt = null; p.vx *= -0.8; p.vy = 4; p.vz *= -0.8; p.tick = 0.1; }
      p.k -= dt; put('bees', p.x, p.y, p.z, Math.atan2(p.vx, p.vz), 0, Math.sin(p.t * 40) * 0.25, p.r); return p.t < p.life;
    },
    mines(p, dt) {
      if (p.state === 0) { p.vy -= 22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = ground(p.x, p.z, p.y); if (p.y <= g && p.vy < 0) { p.y = g; p.state = 1; p.t = 0; fx.p(p.x, g + 0.2, p.z, 0, 0, 0, 0.2, PAL.bone, PAL.deep, SPR.ring, 0.4, 1.2, 0, 0, 0.4); } put('mines', p.x, p.y + 0.1, p.z, p.a, p.t * 9, 0, 0.52); return true; }
      if ((p.tick -= dt) <= 0) { p.tick = 0.07; if (p.t > 0.25) { const n = grid.query(p.x, p.z, 0.75, buf); for (let i = 0; i < n; i++) if (buf[i].pos.y < p.y + 1.7) { p.state = 2; break; } } }
      if (p.state === 2 || p.t > p.life) {
        set(V1, p.x, p.y + 0.3, p.z); fx.explosion(V1, p.r, PAL.gold);
        for (let i = 0; i < 6; i++) { const a = R() * TAU; fx.p(p.x, p.y + 0.6, p.z, Math.cos(a) * p.r * 1.1, rr(1, 3), Math.sin(a) * p.r * 1.1, rr(0.7, 1.1), PAL.deep, PAL.ink, i % 2 ? SPR.stink : SPR.puff, 0.7, 0.25, -1, 2.4, 0.75, 0, rr(-1, 1)); }
        aoe(p.x, p.y, p.z, p.r, p.dmg, 'mines', p.kb, 6, p.crit); return false; }
      const sq = 1 + Math.sin(p.t * 7 + p.seed) * 0.06; put('mines', p.x, p.y + 0.02, p.z, p.a, 0, 0, 0.52 * sq); return true;
    },
    blackhole(p, dt) {
      if (p.state === 0) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; hug(p, 1.1); p.k -= dt; if (R() < dt * 40) fx.p(p.x, p.y, p.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), 0.4, PAL.bone, PAL.ink, SPR.square, 0.16, 0, 0, 0, 0.4);
        put('blackhole', p.x, p.y, p.z, p.t * 5, 0.3, 0, 0.42); if (p.k <= 0) { p.state = 1; p.t = 0; const g = ground(p.x, p.z, p.y); p.y = Math.max(p.y, g + 1.3); p.b = g; fx.groundFx(G.ring, p.x, g, p.z, p.r, 0.4, PAL.bone, 0.9); } return true; }
      const k = p.t / p.life, open = Math.min(1, p.t * 4) * (k > 0.93 ? (1 - k) / 0.07 : 1), r = p.r; fx.groundIm(G.hole, p.x, p.b, p.z, r * (0.35 + 0.65 * open), PAL.bone, open, p.t, 1);
      fx.orbIm(ORB.hole, p.x, p.y, p.z, (0.62 + Math.sin(p.t * 17) * 0.05) * (0.3 + open * 0.7) * Math.sqrt(r / 4.6), PAL.bone);
      if (R() < dt * 50) { const a = R() * TAU, q = r * rr(0.6, 1); const x = Math.cos(a), z = Math.sin(a); fx.p(p.x + x * q, p.b + rr(0.2, 1.6), p.z + z * q, -x * q * 2 - z * 4, 0.8, -z * q * 2 + x * 4, 0.45, PAL.bone, PAL.ink, SPR.streak, 0.13, 0.04, 0, 0, 0.3, 0, 0, 0.1); }
      const n = grid.query(p.x, p.z, r, buf); for (let i = 0; i < n; i++) { const e = buf[i]; if (e.boss || Math.abs(e.pos.y - p.y) > r + 1.5) continue; const dx = p.x - e.pos.x, dz = p.z - e.pos.z, d = Math.hypot(dx, dz); if (d < 0.5) continue; const m = Math.min(d - 0.4, (e.elite ? 2.2 : 8.5 / Math.max(1, e.radius * 1.6)) * open * dt); e.pos.x += (dx - dz * 0.35) / d * m; e.pos.z += (dz + dx * 0.35) / d * m; }
      if ((p.tick -= dt) <= 0) { p.tick = 0.5; aoe(p.x, p.b + 0.8, p.z, r * 0.8, p.dmg * 2, 'blackhole', 0, 0, p.crit, 0.7); }
      if (p.t >= p.life) { set(V1, p.x, p.b, p.z); fx.ring(V1, r * 1.1, PAL.bone, 0.4); fx.orb(ORB.flash, p.x, p.y, p.z, r * 0.35, 0.2, PAL.bone, 0.6); fx.burst(p, { color: PAL.bone, color2: PAL.ink, count: 16, speed: 11, size: 0.2, life: 0.5 }); aoe(p.x, p.b + 0.8, p.z, r, p.dmg * 3.5, 'blackhole', p.kb, 7, p.crit); game.events.emit('explosion', { pos: { x: p.x, y: p.b, z: p.z }, radius: r }); return false; } return true;
    },
    dice(p, dt) {
      const ox = p.x, oy = p.y, oz = p.z; p.vy -= 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const g = ground(p.x, p.z, p.y); if (p.y < g + 0.35) { p.y = g + 0.35; if (p.vy < 0) { p.vy = Math.max(4.5, -p.vy * 0.55); p.vx *= 0.9; p.vz *= 0.9; p.state++; if (p.hits.length && C.prey?.alive) { const e = C.prey, ex = e.pos.x - p.x, ez = e.pos.z - p.z, d = Math.hypot(ex, ez), T = Math.max(0.25, d / p.speed); if (d < 12) { p.vx = ex / T; p.vz = ez / T; p.vy = Math.min(11, (mid(e) - p.y) / T + 13 * T); p.hits.length = 0; } } fx.p(p.x, g + 0.15, p.z, 0, 0.4, 0, 0.25, PAL.bone, null, SPR.puff, 0.4, 0.1, 0, 0, 0.6); } }
      const v = push(p); const vx = v.x, vz = v.z;
      if (sweep(p, ox, oy, oz, p.r, (q, e) => {
        const n = 1 + (R() * 6 | 0), six = n === 6, ex = e.pos.x, ey = mid(e), ez = e.pos.z; hit(e, q.dmg * n, 'dice', vx, vz, q.kb * (0.5 + n * 0.16), six ? 9 : 3, q.crit, 1, six); fx.hit(ex, ey, ez, vx, vz, six ? PAL.gold : PAL.bone, six ? 1.8 : 0.9, six ? 9 : 3);
        if (six && fx.time > sixT) { sixT = fx.time + 0.35; fx.text(set(V1, ex, e.pos.y + e.height + 1.2, ez), 'SIX', { color: PAL.gold, size: 1, style: 1, rise: 70, life: 0.9, spread: 4 }); } if (six) { set(V1, ex, e.pos.y, ez); fx.ring(V1, 2.6, PAL.gold, 0.35); game.shake(0.12); aoe(ex, e.pos.y, ez, 2.2, q.dmg * 2, 'dice', 8, 5, q.crit, 0.5, null, false, e); }
        if (--q.pierce < 0) return true; const t = grid.nearest(q.x, q.z, 11, q.hits); const s = q.speed; if (t) { const dx = t.pos.x - q.x, dz = t.pos.z - q.z, d = Math.hypot(dx, dz) || 1, T = Math.max(0.25, d / s); q.vx = dx / T; q.vz = dz / T; q.vy = Math.min(11, (mid(t) - q.y) / T + 13 * T); } else { const a = R() * TAU; q.vx = Math.cos(a) * s * 0.6; q.vz = Math.sin(a) * s * 0.6; q.vy = 7; } q.state = 0; return false;
      })) return false;
      p.a += dt * 11; put('dice', p.x, p.y, p.z, p.a, p.a * 1.3 + p.seed, p.a * 0.6, p.r * 1.25); return p.t < 3.2 && p.state < 5;
    },
    tornado(p, dt) {
      if ((p.tick -= dt) <= 0) { p.tick = 0.4; const Q = Pl().pos, far = Math.hypot(p.x - Q.x, p.z - Q.z) > 8, e = (far && grid.nearest(Q.x, Q.z, 14)) || grid.nearest(p.x + p.vx * 0.5, p.z + p.vz * 0.5, 7) || grid.nearest(Q.x, Q.z, 20); p.b = e ? Math.atan2(e.pos.x - p.x, e.pos.z - p.z) : R() * TAU; }
      const cur = Math.atan2(p.vx, p.vz); let d = (p.b - cur) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; const a = cur + clamp(d, -1, 1) * dt * 2.6 + Math.sin(p.t * 2.3 + p.seed) * dt * 1.8; p.vx = Math.sin(a) * p.speed; p.vz = Math.cos(a) * p.speed; p.x += p.vx * dt; p.z += p.vz * dt; const lim = game.world.half - 3; if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) { p.x = clamp(p.x, -lim, lim); p.z = clamp(p.z, -lim, lim); p.vx *= -1; p.vz *= -1; } const g = ground(p.x, p.z, p.y + 1.5); p.y += (g - p.y) * Math.min(1, dt * 12);
      const f = Math.min(1, p.t * 4, (p.life - p.t) * 2.5), h = 1.9 + p.r; fx.funnelIm(p.x, p.y, p.z, p.r * f, h * (0.4 + 0.6 * f), PAL.bone, f, p.seed); if (R() < dt * 2.5) fx.groundFx(G.ring, p.x, p.y, p.z, p.r * 1.1, 0.35, PAL.bone, 0.5);
      if (R() < dt * 34) { const q = R() * TAU, s = p.r * 4; fx.p(p.x + Math.cos(q) * p.r * 0.5, p.y + rr(0, 0.5), p.z + Math.sin(q) * p.r * 0.5, -Math.sin(q) * s, rr(3, 6), Math.cos(q) * s, 0.55, PAL.ash, PAL.ash, R() < 0.5 ? SPR.shard : SPR.puff, 0.26, 0.1, 0, 1, 0.9, 0, 9); }
      if ((p.k -= dt) <= 0) { p.k = 0.32; const n = grid.query(p.x, p.z, p.r, buf); for (let i = 0; i < n; i++) { const e = buf[i]; if (e.pos.y > p.y + h || e.pos.y + e.height < p.y - 1) continue; const q = R() * TAU; hit(e, p.dmg, 'tornado', Math.sin(q), Math.cos(q), p.kb * 0.6, p.kb, p.crit, 0.5); } } return p.t < p.life;
    },
  };
  const crumbs = (p) => { fx.hit(p.x, p.y, p.z, 0, 0, PAL.gold, 0.55, 3); };

  // ------------------------------------------------------------------ flame trail patches
  const patches = [], patchPool = []; let trailT = 0; const lastDrop = { x: 1e9, z: 0 };
  function flames(dt) {
    for (let i = patches.length - 1; i >= 0; i--) { const q = patches[i]; q.t += dt; if (q.t >= q.life) { patchPool.push(q); patches[i] = patches[patches.length - 1]; patches.pop(); continue; }
      const e = C.prey; if (e?.alive) { const dx = e.pos.x - q.x, dz = e.pos.z - q.z, d = Math.hypot(dx, dz); if (d < 11 && d > e.radius + q.r * 0.5) { const m = 3 * dt / d; q.x += dx * m; q.z += dz * m; q.y = ground(q.x, q.z, q.y + 1); } } // embers creep towards a lone victim
      const f = Math.min(1, q.t * 7, (q.life - q.t) * 2); fx.groundIm(G.flame, q.x, q.y, q.z, q.r, PAL.gold, 0.35 + 0.65 * f, fx.time, q.seed);
      if (R() < dt * 5) fx.p(q.x + rr(-0.6, 0.6) * q.r, q.y + 0.15, q.z + rr(-0.6, 0.6) * q.r, 0, rr(0.6, 1.6), 0, rr(0.35, 0.6), PAL.gold, PAL.deep, SPR.flame, rr(0.35, 0.65), 0.12, -1, 0, 0.7); }
  }
  // ------------------------------------------------------------------ weapon logic
  const cd = (w, E, dt) => { w.t -= dt; if (w.t > 0) return false; w.t = Math.max(w.t + 1 / E.rate, 0.02); return true; };
  const rehit = (w, e, gap, sub = 0) => { const m = w.seen ??= new Map(), id = e.id * 32 + sub, t = m.get(id); if (t !== undefined && fx.time - t < gap && fx.time >= t) return false; if (m.size > 600) m.clear(); m.set(id, fx.time); return true; };
  // spread that still lands every shot of a fan on a lone target
  const tight = (e, E) => C.prey && e === C.prey ? 1.5 * (e.radius + E.size * 0.5) / Math.max(2, Math.hypot(e.pos.x - Pl().pos.x, e.pos.z - Pl().pos.z)) / Math.max(1, E.n - 1) : 9;
  // croissant thrown at a boss: flatter curve, and long enough to get there
  const stretch = (p) => { p.tick = 0.06; p.life = Math.max(p.life, Math.min(1.5, 2.3 * dir.d / (1.55 * p.speed))); };
  // peas: ice left on a lone target cracks a moment later
  const shatter = (e, dmg, crit) => { if (!e.alive) return; const y = mid(e); hit(e, dmg, 'frost', 0, 0, 0, 0, crit, 0.5); for (let i = 0; i < 9; i++) { const a = R() * TAU, s = rr(2, 6); fx.p(e.pos.x + Math.cos(a) * e.radius * 0.7, y, e.pos.z + Math.sin(a) * e.radius * 0.7, Math.cos(a) * s, rr(1, 5), Math.sin(a) * s, 0.45, PAL.bone, PAL.ice, i % 2 ? SPR.shard : SPR.flake, 0.32, 0.08, 10, 1, 0.9, R() * 6, rr(-8, 8)); } };
  function fan(E, n, spread, i) { const o = n === 1 ? 0 : (i - (n - 1) / 2) * spread; const c = Math.cos(o), s = Math.sin(o); return set(V1, dir.x * c + dir.z * s, dir.y, dir.z * c - dir.x * s); }

  const FIRE = {
    bat(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, e0 = grid.nearest(P.x, P.z, E.size + 1.6); if (!e0 || (e0.boss && Math.hypot(e0.pos.x - P.x, e0.pos.z - P.z) > E.size + e0.radius - 0.2)) { w.t = 0.05; return; } w.t = 1 / E.rate; const yaw0 = Math.atan2(e0.pos.x - P.x, e0.pos.z - P.z), dmg = E.dmg, kb = E.kb, crit = E.crit, r = E.size;
      const gap = Math.min(0.13, 0.7 / E.rate / E.n);
      for (let i = 0; i < E.n; i++) { const yaw = yaw0 + (i === 0 ? 0 : i % 2 ? Math.PI + rr(-0.5, 0.5) : rr(-0.8, 0.8)), d = (w.flip = !w.flip) ? 1 : -1;
        after(i * gap, () => { const p = Pl().pos; fired('bat'); fx.arc(p.x, p.y + 0.85, p.z, yaw, d * 0.13, r * 1.02, 2.75, PAL.bone, 0.28, 0.36, d); });
        after(i * gap + 0.05, () => {
          const p = Pl().pos, n = grid.query(p.x, p.z, r, buf); let c = 0; for (let j = 0; j < n; j++) { const e = buf[j]; if (e.pos.y > p.y + 3.2 || e.pos.y + e.height < p.y - 1.6) continue; let dx = e.pos.x - p.x, dz = e.pos.z - p.z; const l = Math.hypot(dx, dz) || 1; if (l > 1.1 && angDiff(Math.atan2(dx, dz), yaw) > 1.38 + e.radius / l) continue; dx /= l; dz /= l; c++; const tx = dz * d * 0.45; hit(e, dmg, 'bat', dx + tx, dz - dx * d * 0.45, kb, 6.5, crit); fx.hit(e.pos.x - dx * e.radius, mid(e), e.pos.z - dz * e.radius, dx, dz, PAL.gold, 1.25, 5); }
          if (c >= 6) { game.hitstop(0.035); game.shake(0.16); } else if (c) game.shake(0.05); }); }
    },
    sword(w, E, dt) {
      if (w.t > 0) { w.t -= dt; return; } const P = Pl().pos, e = grid.nearest(P.x, P.z, 20); if (!e) return; w.t = 1 / E.rate; aimAt(e, E.speed); fired('sword'); fx.arc(P.x, P.y + 0.9, P.z, Math.atan2(dir.x, dir.z), 0.5, 1.7, 2.2, PAL.gold, 0.18, 0.5, 1);
      for (let i = 0; i < E.n; i++) { const v = fan(E, E.n, Math.min(0.3, 5.2 / E.n, tight(e, E)), i), p = spawn('sword', P.x + v.x * 0.8, P.y + 0.95, P.z + v.z * 0.8, v.x * E.speed, v.y * E.speed, v.z * E.speed, E); if (p) p.b = (i % 2 ? -1 : 1) * 0.32; }
    },
    toaster(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, n = grid.closest(P.x, P.z, 24, Math.max(1, Math.min(6, E.n)), near); if (!n) { w.t = 0.05; return; } w.t = Math.max(1 / E.rate + w.t, 0.02); fired('toaster');
      for (let i = 0; i < E.n; i++) { const e = near[i % n]; aimAt(e, E.speed); const j = i >= n ? 0.09 : 0.02; spawn('toaster', P.x + dir.x * 0.6, P.y + 1.1, P.z + dir.z * 0.6, (dir.x + rr(-j, j)) * E.speed, (dir.y + 0.03) * E.speed, (dir.z + rr(-j, j)) * E.speed, E); }
      fx.p(P.x + dir.x * 0.8, P.y + 1.1, P.z + dir.z * 0.8, 0, 0, 0, 0.08, PAL.bone, PAL.gold, SPR.spark, 0.7, 0.3, 0, 0, 0.2, R() * 3);
    },
    firestaff(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, n = grid.closest(P.x, P.z, 20, 12, near); if (!n) { w.t = 0.05; return; } w.t = 1 / E.rate; fired('firestaff');
      for (let i = 0; i < E.n; i++) { const e = near[i === 0 ? 0 : R() * n | 0], sx = P.x, sy = P.y + 1.5, sz = P.z, d0 = Math.hypot(e.pos.x - sx, e.pos.z - sz), T = clamp(d0 / E.speed, 0.32, 1.5), dx = e.pos.x + (e.vel?.x || 0) * T * 0.8 - sx, dz = e.pos.z + (e.vel?.z || 0) * T * 0.8 - sz, dy = e.pos.y + e.height * 0.4 - sy; spawn('firestaff', sx, sy, sz, dx / T, dy / T + 12 * T, dz / T, E); }
    },
    bone(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, n = grid.closest(P.x, P.z, 18, Math.min(8, Math.max(1, E.n)), near); if (!n) { w.t = 0.05; return; } w.t = 1 / E.rate; fired('bone');
      for (let i = 0; i < E.n; i++) { const e = near[i % n]; aimAt(e, E.speed); const p = spawn('bone', P.x + dir.x * 0.5, P.y + 1.1, P.z + dir.z * 0.5, dir.x * E.speed, dir.y * E.speed, dir.z * E.speed, E); if (p) p.tgt = e, p.k = p.b = 0; }
    },
    aura(w, E, dt) {
      const P = Pl().pos, r = E.size; w.show = Math.min(1, (w.show || 0) + dt * 2); fx.groundIm(G.aura, P.x, P.y, P.z, r * w.show, PAL.gold, 0.62, fx.time, 0.2);
      if (R() < dt * 7) { const a = R() * TAU; fx.p(P.x + Math.cos(a) * r * 0.95, P.y + 0.2, P.z + Math.sin(a) * r * 0.95, 0, rr(1, 2.2), 0, 0.7, PAL.bone, PAL.gold, SPR.star, 0.3, 0.05, 0, 0, 0.4, 0, 3); }
      if (!cd(w, E, dt)) return; const n = grid.query(P.x, P.z, r, buf), dmg = E.dmg * (1 + 0.15 * E.extra); for (let i = 0; i < n; i++) { const e = buf[i]; if (e.pos.y > P.y + r + 1 || e.pos.y + e.height < P.y - r) continue; const dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz) || 1; hit(e, dmg, 'aura', dx / d, dz / d, E.kb, 0, E.crit, 0.5); if (R() < 0.6) fx.p(e.pos.x, mid(e), e.pos.z, 0, 0, 0, 0.12, PAL.bone, PAL.gold, SPR.spark, 0.6, 0.2, 0, 0, 0.15, R() * 3); }
    },
    katana(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, n = grid.closest(P.x, P.z, E.size, Math.min(24, E.n), near); if (!n) { w.t = 0.05; return; } w.t = 1 / E.rate; fired('katana'); fx.arc(P.x, P.y + 0.95, P.z, Pl().yaw, rr(-0.6, 0.6), 1.7, 2.6, PAL.bone, 0.2, 0.4, R() < 0.5 ? 1 : -1); const dmg = E.dmg, kb = E.kb, crit = E.crit, wide = 1.15 * E.sz, extra = Math.max(0, E.n - n);
      for (let i = 0; i < n; i++) { const e = near[i], times = 1 + (i < extra ? 1 : 0); for (let q = 0; q < times; q++) after(i * 0.035 + q * 0.12, () => {
        const px = Pl().pos.x, pz = Pl().pos.z; let dx = e.pos.x - px, dz = e.pos.z - pz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const y = mid(e), L = 1.7 + e.radius * 1.3 + wide * 0.35, ti = rr(0.35, 0.95) * (R() < 0.5 ? -1 : 1), sx = -dz * L, sz = dx * L; set(V1, e.pos.x - sx, y - ti * L * 0.8, e.pos.z - sz); set(V2, e.pos.x + sx, y + ti * L * 0.8, e.pos.z + sz); fx.slash(V1, V2, PAL.bone, 0.42, 0.28); set(V1, e.pos.x - sx * 0.7, y + ti * L * 0.75, e.pos.z - sz * 0.7); set(V2, e.pos.x + sx * 0.7, y - ti * L * 0.75, e.pos.z + sz * 0.7); fx.slash(V1, V2, PAL.bone, 0.24, 0.24, 0.05);
        fx.p(e.pos.x, y, e.pos.z, 0, 0, 0, 0.14, PAL.bone, PAL.bone, SPR.spark, 1.5, 0.5, 0, 0, 0.3, R() * 3); for (let k = 0; k < 4; k++) fx.p(e.pos.x, y, e.pos.z, sx * rr(1, 3.4) , ti * rr(2, 6) + 2, sz * rr(1, 3.4), 0.35, PAL.bone, PAL.deep, SPR.streak, 0.12, 0.03, 8, 1, 0.5, 0, 0, 0.14);
        aoe(e.pos.x, e.pos.y, e.pos.z, wide, dmg * 0.5, 'katana', kb * 0.5, 1, crit, 0.5, null, false, e); hit(e, dmg, 'katana', dx, dz, kb, 2, crit); }); }
    },
    lightning(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, n = grid.query(P.x, P.z, 21, buf); if (!n) { w.t = 0.05; return; } w.t = 1 / E.rate; fired('lightning'); const dmg = E.dmg, kb = E.kb, crit = E.crit, r = E.size;
      for (let i = 0; i < E.n; i++) { const j = i + (R() * Math.max(1, n - i) | 0), e = i < n ? buf[j] : buf[R() * n | 0]; if (i < n) { buf[j] = buf[i]; buf[i] = e; } after(i * 0.06, () => {
        if (!e.alive && R() < 0.5) return; const x = e.pos.x, y = e.pos.y, z = e.pos.z; set(V1, x + rr(-3, 3), y + 15, z + rr(-3, 3)); set(V2, x, y + 0.1, z); fx.bolt(V1, V2, PAL.ice, 0.2, 0.26, 1); fx.groundFx(G.crackle, x, y, z, r * 1.5, 0.3, PAL.ice, 1); fx.orb(ORB.flash, x, y + 0.4, z, r * 0.34, 0.1, PAL.ice, 0.5);
        for (let k = 0; k < 5; k++) { const a = R() * TAU; fx.p(x, y + 0.4, z, Math.cos(a) * 6, rr(3, 7), Math.sin(a) * 6, 0.35, PAL.bone, PAL.ice, SPR.streak, 0.12, 0.03, 14, 1, 0.3, 0, 0, 0.13); } hit(e, dmg, 'lightning', 0, 0, 0, 3, crit); aoe(x, y, z, r, dmg * 0.55, 'lightning', kb, 2, crit, 0.5, null, false, e); }); }
    },
    frost(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos; const e0 = grid.nearest(P.x, P.z, E.size + 0.5); if (!e0 || (e0.boss && Math.hypot(e0.pos.x - P.x, e0.pos.z - P.z) > E.size + e0.radius - 0.3)) { w.t = 0.05; return; } w.t = 1 / E.rate; const dmg = E.dmg, kb = E.kb, crit = E.crit, r = E.size, dur = E.dur;
      for (let i = 0; i < E.n; i++) after(i * 0.28, () => { fired('frost'); const p = Pl().pos; fx.frost(set(V1, p.x, p.y, p.z), r); after(0.07, () => { const q = Pl().pos, en = game.actors.enemies; aoe(q.x, q.y, q.z, r, dmg, 'frost', kb, 0, crit, 1, (e) => { if (!e.boss && R() < (e.elite ? 0.12 : 0.4)) en.applyStatus(e, 'freeze', dur, 1); else en.applyStatus(e, 'slow', dur * 2, 0.4); if (C.few || e.boss) after(0.32, () => shatter(e, dmg, crit)); }); }); });
    },
    croissant(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, e = grid.nearest(P.x, P.z, 17); if (!e) { w.t = 0.05; return; } w.t = 1 / E.rate; fired('croissant'); aimAt(e, E.speed);
      for (let i = 0; i < E.n; i++) { const v = fan(E, E.n, Math.min(0.42, TAU / E.n, tight(e, E)), i); const p = spawn('croissant', P.x, P.y + 1, P.z, v.x * E.speed * 1.55, v.y * E.speed, v.z * E.speed * 1.55, E); if (p) { p.k = p.b = 0; p.tick = 0.35; if (e === C.prey) stretch(p); } }
    },
    axe(w, E, dt) {
      const P = Pl().pos; w.ang = (w.ang || 0) + E.speed * dt * (0.8 + 0.2 * Math.min(2, E.as)); if (w.on === undefined) w.on = E.dur; w.on -= dt; const gap = 1.5 / E.as; if (w.on < -gap) { w.on = E.dur; fired('axe'); } const vis = clamp(Math.min(w.on * 4, (E.dur - w.on) * 5 + 0.2), 0, 1); if (w.on <= 0 || vis <= 0) return; // with one big thing to chop, the orbit opens up until the blades bite
      const prey = C.prey?.alive ? C.prey : null, want = prey ? clamp((Math.hypot(prey.pos.x - P.x, prey.pos.z - P.z) - prey.radius * 0.6) / E.size, 1, 2.4) : 1; w.open = (w.open || 1) + (want - (w.open || 1)) * Math.min(1, dt * 5);
      const perRing = 9, size = 0.72 * (0.7 + 0.3 * E.sz); for (let i = 0; i < E.n; i++) { const ring = i / perRing | 0, m = Math.min(perRing, E.n - ring * perRing), a = (ring % 2 ? -1 : 1) * w.ang + (i % perRing) / m * TAU, r = E.size * w.open * (1 + ring * 0.6 / w.open) * (0.4 + 0.6 * vis), x = P.x + Math.sin(a) * r, z = P.z + Math.cos(a) * r, y = Math.max(P.y + 0.85, ground(x, z, P.y + 1) + 0.5);
        put('axe', x, y, z, a, 0.25, -(w.ang * 3.4 + i), size * vis); if (R() < dt * 16) fx.p(x, y, z, 0, 0, 0, 0.25, PAL.bone, PAL.ash, SPR.dot, 0.34, 0.05, 0, 0, 0.3);
        const n = grid.query(x, z, size * 0.8, buf); for (let j = 0; j < n; j++) { const e = buf[j], bite = C.few || e.radius >= 0.9; if (e.pos.y > y + 1 || e.pos.y + e.height < y - 1 || !(bite ? rehit(w, e, 0.24 / Math.min(3, E.as), i + 1) : rehit(w, e, Math.max(0.09, 1.3 / E.speed / Math.min(3, E.as))))) continue; const dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz) || 1; hit(e, E.dmg, 'axe', dx / d, dz / d, E.kb, 2, E.crit, 0.8); fx.hit(e.pos.x, y, e.pos.z, dx / d, dz / d, PAL.bone, 0.85, 3); } }
    },
    bees(w, E, dt) { w.t -= dt; if (w.t > 0) return; const P = Pl().pos; if (!grid.nearest(P.x, P.z, 20)) { w.t = 0.1; return; } w.t = 1 / E.rate; fired('bees'); for (let i = 0; i < E.n; i++) { const a = R() * TAU, p = spawn('bees', P.x, P.y + 1.6, P.z, Math.cos(a) * 7, 4, Math.sin(a) * 7, E); if (p) { p.k = 0.15; p.tick = 0.12 + R() * 0.2; } } },
    mines(w, E, dt) { w.t -= dt; if (w.t > 0) return; w.t = 1 / E.rate; const P = Pl().pos; fired('mines'); for (let i = 0; i < E.n; i++) { if ((counts.mines || 0) >= 60) { for (const q of live) if (q.kind === 'mines' && q.state === 1) { q.state = 2; break; } } const a = R() * TAU, q = C.prey, qd = q?.alive ? Math.hypot(q.pos.x - P.x, q.pos.z - P.z) : 99, s = i === 0 && E.n === 1 ? rr(0.5, 2.5) : rr(2, 4.6) * (qd < 14 ? 0.3 : 1), T = 0.64; spawn('mines', P.x, P.y + 0.7, P.z, Math.cos(a) * s + (qd < 14 ? (q.pos.x - P.x) / T : 0), 6, Math.sin(a) * s + (qd < 14 ? (q.pos.z - P.z) / T : 0), E); } },
    flamewalk(w, E, dt) {
      const pl = Pl(), P = pl.pos; const g = ground(P.x, P.z, P.y); trailT += dt; if (Math.hypot(P.x - lastDrop.x, P.z - lastDrop.z) > E.size * 0.75 && P.y - g < 3) { const far = Math.hypot(P.x - lastDrop.x, P.z - lastDrop.z) > 8; if (!far || lastDrop.x > 1e8) { if (patches.length < 90) { const q = patchPool.pop() || {}; q.x = P.x; q.y = g; q.z = P.z; q.r = E.size * (1 + 0.12 * E.extra); q.t = 0; q.life = E.dur; q.seed = R(); patches.push(q); } } lastDrop.x = P.x; lastDrop.z = P.z; }
      if (!cd(w, E, dt)) return; w.tickId = (w.tickId || 0) + 1; const gap = 0.9 / E.rate; const dps = E.dmg * 0.5 * C.mult; for (const q of patches) { const n = grid.query(q.x, q.z, q.r * 0.9, buf); for (let i = 0; i < n; i++) { const e = buf[i]; if (e.pos.y > q.y + 1.6 || !rehit(w, e, gap)) continue; hit(e, E.dmg, 'flamewalk', 0, 0, 0, 0, E.crit, 0.35); if (e.alive && R() < 0.35) burnFx(e, dps, 2); } }
    },
    railgun(w, E, dt) {
      const P = Pl().pos; if (w.ch > 0) {
        w.ch -= dt; const e = w.tgt && w.tgt.alive ? w.tgt : (w.tgt = grid.nearest(P.x, P.z, 28)); aimAt(e); const mx = P.x + dir.x * 0.9, my = P.y + 1.05, mz = P.z + dir.z * 0.9; if (R() < dt * 70) { const a = R() * TAU, b = rr(-1, 1), q = 1.8; fx.p(mx + Math.cos(a) * q, my + b, mz + Math.sin(a) * q, -Math.cos(a) * q * 4, -b * 4, -Math.sin(a) * q * 4, 0.24, PAL.bone, PAL.deep, SPR.square, 0.17, 0.05, 0, 0, 0.4); }
        fx.orbIm(ORB.flash, mx, my, mz, 0.12 + (0.45 - w.ch) * 0.75, PAL.gold, 0.8);
        if (w.ch <= 0) { fired('railgun'); const n = E.n, L = E.dur, hl = Math.hypot(dir.x, dir.z) || 1, bx = dir.x / hl, bz = dir.z / hl, sy = P.y + 1.05, s0 = clamp(dir.y / hl, -0.3, 0.5) * Math.min(1, dir.d / 5); for (let i = 0; i < n; i++) { let vx, vz; if (i > 0) { const o = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (w.tgt && w.tgt === C.prey ? Math.min(0.24, 0.8 * (w.tgt.radius + E.size) / Math.max(2, dir.d) / Math.ceil((n - 1) / 2)) : 0.24); vx = bx * Math.cos(o) + bz * Math.sin(o); vz = bz * Math.cos(o) - bx * Math.sin(o); } else { vx = bx; vz = bz; } let vy = s0; for (const q of [6, 13]) vy = Math.max(vy, Math.min(0.9, (ground(P.x + vx * q, P.z + vz * q) + 0.7 - sy) / q)); blast(P.x, P.y + 1.05, P.z, vx, vy, vz, L, E); } game.shake(0.14); }
        return; }
      w.t -= dt; if (w.t > 0) return; const n = grid.closest(P.x, P.z, 26, 9, near); if (!n) { w.t = 0.05; return; } // pick the line with the most victims
      let best = near[0], bs = -1; for (let i = 0; i < n; i++) { const e = near[i], ux = e.pos.x - P.x, uz = e.pos.z - P.z, d = Math.hypot(ux, uz) || 1; let c = 0; for (let j = 0; j < n; j++) { const f = near[j], fx2 = f.pos.x - P.x, fz = f.pos.z - P.z, al = (fx2 * ux + fz * uz) / d; if (al > 0 && Math.abs(fx2 * uz - fz * ux) / d < 1.2) c++; } if (e.boss) c += 4; if (c > bs) { bs = c; best = e; } } w.tgt = best; w.ch = 0.42 / Math.min(3, E.as); w.t = Math.max(0.05, 1 / E.rate - w.ch);
    },
    blackhole(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, n = grid.closest(P.x, P.z, 17, 40, near); if (!n) { w.t = 0.1; return; } w.t = 1 / E.rate; fired('blackhole');
      for (let i = 0; i < E.n; i++) { let best = near[0], bs = -1; for (let k = 0; k < 5; k++) { const e = near[R() * n | 0], c = grid.query(e.pos.x, e.pos.z, E.size * 0.7, buf); if (c > bs) { bs = c; best = e; } } aimAt(best, E.speed); const p = spawn('blackhole', P.x + dir.x * 0.7, P.y + 1.3, P.z + dir.z * 0.7, dir.x * E.speed, dir.y * E.speed, dir.z * E.speed, E); if (p) { p.k = Math.max(0.12, dir.d / E.speed); } }
    },
    dice(w, E, dt) {
      w.t -= dt; if (w.t > 0) return; const P = Pl().pos, n = grid.closest(P.x, P.z, 16, 8, near); if (!n) { w.t = 0.05; return; } w.t = 1 / E.rate; fired('dice');
      for (let i = 0; i < E.n; i++) { const e = near[i % n], sy = P.y + 1.3, dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz) || 1, T = clamp(d / E.speed, 0.22, 1.1); spawn('dice', P.x, sy, P.z, dx / T + rr(-0.6, 0.6), (mid(e) - sy) / T + 13 * T, dz / T + rr(-0.6, 0.6), E); }
    },
    tornado(w, E, dt) { w.t -= dt; if (w.t > 0) return; const P = Pl().pos, e = grid.nearest(P.x, P.z, 22); if (!e) { w.t = 0.1; return; } w.t = 1 / E.rate; fired('tornado'); aimAt(e); for (let i = 0; i < E.n; i++) { const v = fan(E, E.n, Math.min(0.7, TAU / E.n), i), l = Math.hypot(v.x, v.z) || 1; const p = spawn('tornado', P.x + v.x / l * 1.6, P.y, P.z + v.z / l * 1.6, v.x / l * E.speed, 0, v.z / l * E.speed, E); if (p) { p.k = 0.1; p.b = Math.atan2(v.x, v.z); } } },
  };
  // railgun shot: straight line through everything
  function blast(x, y, z, dx, dy, dz, L, E) {
    const w = E.size, n = grid.query(x + dx * L / 2, z + dz * L / 2, L / 2 + w, buf); set(V1, x + dx * 0.9, y, z + dz * 0.9); set(V2, x + dx * L, y + dy * L, z + dz * L); fx.beam(V1, V2, PAL.gold, w * 1.6, 0.36); fx.beam(V1, V2, PAL.bone, w * 0.5, 0.26);
    for (let i = 0; i < 16; i++) { const k = R() * L * 0.8; fx.p(x + dx * k, y + dy * k, z + dz * k, dx * 9 + rr(-3, 3), rr(-1, 3), dz * 9 + rr(-3, 3), rr(0.4, 0.8), i % 3 ? PAL.bone : PAL.deep, PAL.ink, SPR.shard, 0.28, 0.12, 3, 1.5, 1, R() * 6, rr(-9, 9)); }
    const hx = Math.hypot(dx, dz) || 1, ux = dx / hx, uz = dz / hx; let c = 0; for (let i = 0; i < n; i++) { const e = buf[i], ex = e.pos.x - x, ez = e.pos.z - z, al = ex * ux + ez * uz; if (al < -0.5 || al > L) continue; const off = Math.abs(ex * uz - ez * ux); if (off > w + e.radius) continue; const by = y + dy / hx * al; if (by < e.pos.y - w - 2 || by > e.pos.y + e.height + w + 2) continue; c++; hit(e, E.dmg, 'railgun', ux, uz, E.kb, 3, E.crit); fx.hit(e.pos.x, mid(e), e.pos.z, ux, uz, PAL.bone, 1, 3); } if (c >= 5) game.hitstop(0.03);
  }

  const E = { dmg: 0, rate: 1, n: 1, size: 1, sz: 1, speed: 0, dur: 0, kb: 0, crit: 0, pierce: 0, extra: 0, as: 1 };
  function eff(w) {
    const s = w.s, S = game.stats, as = S.get('attackSpeed'), pr = S.get('projectiles') + 1e-6; let ex = Math.floor(pr); if (R() < pr - ex - 2e-6) ex++; E.extra = ex; E.as = as; E.dmg = s.damage; E.rate = Math.min(30, s.rate * as); E.n = Math.min(24, s.count + ex); E.sz = S.get('size'); E.size = s.size * (NO_SIZE[w.id] ? 1 + (E.sz - 1) * 0.4 : E.sz); E.speed = (s.speed || 0) * S.get('projectileSpeed'); E.dur = (s.dur || 0) * S.get('duration'); E.kb = s.kb; E.crit = s.crit; E.pierce = s.pierce || 0; if (w.id === 'railgun') E.dur = s.dur; return E;
  }
  const NO_SIZE = { katana: 1, toaster: 1 };
  return {
    live, patches, batches, STEP, FIRE, prewarm() { for (const id of ['toaster', 'firestaff', 'bone', 'croissant', 'axe', 'bees', 'mines', 'blackhole', 'dice']) batch(id); },
    get later() { return later; },
    update(dt) {
      for (const k in batches) batches[k].n = 0;
      if (!Pl().dead) for (const w of C.weapons) { if (!w.s) { const f = newWeapon(w.id, w.level || 1); w.s = f.s; w.level = f.level; w.t = 0.1; } FIRE[w.id](w, eff(w), dt); }
      for (let i = later.length - 1; i >= 0; i--) { const q = later[i]; if ((q.t -= dt) <= 0) { later[i] = later[later.length - 1]; later.pop(); q.f(); } }
      for (let i = live.length - 1; i >= 0; i--) { const p = live[i]; p.t += dt; if (STEP[p.kind](p, dt) === false) { counts[p.kind]--; p.tgt = null; pool.push(p); live[i] = live[live.length - 1]; live.pop(); } }
      flames(dt);
      for (const k in batches) { const b = batches[k], m = b.m; m.count = b.n; m.visible = b.n > 0; if (b.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, b.n * 16); m.instanceMatrix.needsUpdate = true; } }
    },
    clear() { sixT = 0; for (const p of live) { p.tgt = null; pool.push(p); } live.length = 0; for (const k in counts) counts[k] = 0; later.length = 0; patches.length = 0; lastDrop.x = 1e9; for (const k in batches) { batches[k].n = 0; batches[k].m.count = 0; batches[k].m.visible = false; } for (const w of C.weapons) { w.t = 0.3; w.ch = 0; w.tgt = null; w.seen?.clear(); } },
  };
}
