// Pickups: struct-of-objects pool, one InstancedMesh per type.
import * as THREE from 'three';
import { PAL } from './palette.js';
import { PICKUPS } from '../data/ids.js';
import { MAX_PICKUPS } from './balance.js';
const TAU = Math.PI * 2, R = Math.random, rr = (a, b) => a + (b - a) * R();
const SIZE = { xp1: 0.23, xp2: 0.31, xp3: 0.44, gold: 0.25, silver: 0.28, heart: 0.42, magnet: 0.55, nuke: 0.58, rage: 0.55, clock: 0.55 };
const COLOR = { xp1: PAL.cyan, xp2: PAL.cyan, xp3: '#b8f4f7', gold: PAL.gold, silver: PAL.bone, heart: '#f0c9b4', magnet: PAL.bone, nuke: PAL.gold, rage: PAL.gold, clock: PAL.cyan };
const isXp = (t) => t.charCodeAt(0) === 120;
const tierOf = (v) => v >= 30 ? 'xp3' : v >= 6 ? 'xp2' : 'xp1';

export function createPickups(game, C, fx) {
  const list = [], pool = [], batches = {}; let combo = 0, comboT = 0, sparkT = 0;
  function batch(type) {
    let b = batches[type]; if (b) return b; let art; try { art = game.art.pickup(type); } catch (e) { art = null; } if (!art?.geometry) art = { geometry: new THREE.OctahedronGeometry(0.25), material: new THREE.MeshBasicMaterial({ color: COLOR[type] }) };
    if (!art.geometry.boundingSphere) art.geometry.computeBoundingSphere(); const s = art.geometry.boundingSphere, cap = isXp(type) || type === 'gold' ? MAX_PICKUPS + 40 : 160;
    const m = new THREE.InstancedMesh(art.geometry, art.material, cap); m.frustumCulled = false; m.count = 0; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); fx.root.add(m); return batches[type] = { m, n: 0, cap, k: SIZE[type] / Math.max(0.05, s.radius), cy: s.center.y };
  }
  // over the cap: fold the value into an existing gem (nearest of a handful of samples)
  function fold(pos, value, xp) { let b = null, bd = 1e9; for (let i = 0; i < 24; i++) { const p = list[R() * list.length | 0]; if (isXp(p.type) !== xp || (!xp && p.type !== 'gold')) continue; const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2; if (d < bd) { bd = d; b = p; } } if (!b) for (const p of list) if (isXp(p.type) === xp && (xp || p.type === 'gold')) { b = p; break; } if (!b) return false; b.value += value; if (xp) b.type = tierOf(b.value); b.pop = 0.25; return true; }
  function drop(type, pos, value = 1, power = 1) {
    if (!game.world) return; if (type === 'xp') type = tierOf(value); if (!SIZE[type]) type = 'xp1'; const xp = isXp(type); if (xp) type = tierOf(value);
    if (list.length >= MAX_PICKUPS && (xp || type === 'gold')) { if (fold(pos, value, xp)) return; } if (list.length >= MAX_PICKUPS + 35) return;
    const p = pool.pop() || {}, a = R() * TAU, s = rr(0.8, 3) * power; p.type = type; p.value = value; p.x = pos.x; p.y = pos.y + 0.5; p.z = pos.z; p.vx = Math.cos(a) * s; p.vy = rr(4, 6.5) * (0.7 + power * 0.3); p.vz = Math.sin(a) * s; p.state = 0; p.t = 0; p.v = 0; p.seed = R() * TAU; p.g = 0; p.pop = 0.2; p.wait = 0; list.push(p);
  }
  function collect(p) {
    const P = game.actors.player, S = game.stats; const type = p.type, v = p.value;
    if (isXp(type)) { C.addXp(v); fx.p(p.x, p.y, p.z, 0, 1, 0, 0.16, PAL.cyan, COLOR[type], fx.SPR.star, 0.5, 0.15, 0, 0, 0.2, R() * 3); }
    else {
      fx.burst(p, { color: COLOR[type], count: 6, speed: 3.5, size: 0.14, life: 0.4 });
      if (type === 'gold') { const g = C.addGold(v); if (g >= 5) fx.text(P.pos, '+' + Math.round(g), { color: PAL.gold, size: 0.7, rise: 36 }); }
      else if (type === 'silver') { C.addSilver(v); fx.text({ x: P.pos.x, y: P.pos.y + 1.8, z: P.pos.z }, '+' + v, { color: PAL.bone, size: 0.7, rise: 36 }); }
      else if (type === 'heart') { const h = P.heal(10 + S.get('maxHp') * 0.12); fx.text({ x: P.pos.x, y: P.pos.y + 1.8, z: P.pos.z }, '+' + Math.round(h || 0), { color: PAL.bone, size: 0.7, rise: 36 }); }
      else C.power(type);
    }
    game.events.emit('pickup', { type, value: v });
  }
  const mag = (p) => { if (p.state < 2) { p.state = 2; p.v = -3.5; } };
  return {
    list, drop, collect,
    magnetAll() { for (const p of list) if (isXp(p.type) || p.type === 'gold' || p.type === 'silver') { p.state = 2; p.v = -2 - R() * 6; } },
    update(dt) {
      const P = game.actors.player.pos, range = game.stats.get('pickupRange'), r2 = range * range, T = fx.time, alive = !game.actors.player.dead; for (const k in batches) batches[k].n = 0;
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]; p.t += dt; const dx = P.x - p.x, dy = P.y + 0.8 - p.y, dz = P.z - p.z, h2 = dx * dx + dz * dz;
        if (p.state === 0) { p.vy -= 20 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.vy < 0) { const g = game.world.groundAt(p.x, p.z, p.y); if (p.y <= g + 0.42) { p.y = g + 0.42; if (p.vy < -5) { p.vy *= -0.4; p.vx *= 0.5; p.vz *= 0.5; } else { p.state = 1; p.g = p.y; } } } }
        if (p.state < 2 && alive && p.t > 0.28 && h2 < r2 && Math.abs(dy) < range + 2) mag(p);
        if (p.state === 2 && alive) { p.v += (26 + Math.max(0, p.v) * 1.6) * dt; const d = Math.sqrt(h2 + dy * dy) || 1, s = p.v * dt; if (p.v > 0 && d < Math.max(0.75, s + 0.3)) { list[i] = list[list.length - 1]; list.pop(); collect(p); pool.push(p); if (!game.world) return; continue; } p.x += dx / d * s; p.y += dy / d * s; p.z += dz / d * s; }
        const b = batch(p.type); if (b.n >= b.cap) continue; if (p.pop > 0) p.pop -= dt; const a = T * 2.4 + p.seed, k = b.k * Math.min(1, 0.4 + p.t * 5) * (p.pop > 0 ? 1.35 : 1) * (isXp(p.type) ? Math.min(1.7, 1 + Math.log10(Math.max(1, p.value)) * 0.16) : 1), c = Math.cos(a) * k, s = Math.sin(a) * k, m = b.m.instanceMatrix.array, o = b.n++ * 16;
        m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = k; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = s; m[o + 9] = 0; m[o + 10] = c; m[o + 11] = 0; m[o + 12] = p.x; m[o + 13] = p.y + (p.state === 1 ? Math.sin(T * 3.2 + p.seed) * 0.09 : 0) - b.cy * k; m[o + 14] = p.z; m[o + 15] = 1;
      }
      // rare pickups advertise themselves
      if ((sparkT -= dt) <= 0) { sparkT = 0.22; for (const p of list) if (p.state === 1 && !isXp(p.type) && p.type !== 'gold' && p.type !== 'silver') { fx.p(p.x + rr(-0.4, 0.4), p.y - 0.2, p.z + rr(-0.4, 0.4), 0, 2.4, 0, 0.8, PAL.bone, COLOR[p.type], fx.SPR.star, 0.28, 0.04, 0, 0, 0.3, 0, 3); fx.groundFx(fx.G.ring, p.x, p.y - 0.4, p.z, 1.1, 0.6, COLOR[p.type], 0.5); } }
      for (const k in batches) { const b = batches[k], m = b.m; m.count = b.n; m.visible = b.n > 0; if (b.n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, b.n * 16); m.instanceMatrix.needsUpdate = true; } }
    },
    clear() { for (const p of list) pool.push(p); list.length = 0; for (const k in batches) { batches[k].n = 0; batches[k].m.count = 0; batches[k].m.visible = false; } },
    prewarm() { PICKUPS.forEach(batch); },
  };
}
