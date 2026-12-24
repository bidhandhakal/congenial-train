// Balance bench: runs a weapon against regenerating dummies and reports damage per second.
import * as THREE from 'three';
import { WEAPONS } from '../data/ids.js';
export function createSim(game, C) {
  // layout: 'single' (one goblin), 'boss' (one boss-sized target pacing 4-8 m away), 'pack' (24 dummies closing in from around the player), returns {id: [dps per level]}
  function sim({ ids = Object.keys(WEAPONS), levels = [1, 5, 10, 20], secs = 12, layout = 'pack', reps = 2 } = {}) {
    const A = game.actors, up = A.update, P = A.player, keep = C.weapons, out = {}, off = [];
    const saveNum = game.settings.damageNumbers; game.settings.damageNumbers = false; game.focusT = 0; C.rage = 0; let total = 0; off.push(game.events.on('enemy:damaged', ({ amount }) => { total += amount; }));
    const pickups = C.drop; const c0 = game.world.spawn;
    for (const id of ids) out[id] = levels.map(lv => {
      let sum = 0; for (let r = 0; r < reps; r++) {
        A.enemies.list.length = 0; C.clearStage(); C.weapons = []; C.debug.give(id, lv); game.stats.version++; const list = A.enemies.list, home = [];
        const big = layout === 'boss', n = layout === 'pack' ? 24 : 1; for (let i = 0; i < n; i++) { const a = i / n * 6.283 * 2.6, d = layout === 'pack' ? 2 + (i % 8) * 1.05 : 2.6, e = A.enemies.spawn('goblin', new THREE.Vector3(c0.x + Math.cos(a) * d, 0, c0.z + Math.sin(a) * d)); e.hp = e.maxHp = 1e9; if (big) { e.boss = true; e.radius = 2.4; e.height = 6.5; e.mass = 99; } home.push([Math.cos(a) * d, Math.sin(a) * d]); }
        let t = 0; const dt = 1 / 30; P.pos.set(c0.x, c0.y, c0.z); total = 0;
        while (t < secs) { t += dt; game.time += dt; const px = P.pos.x, pz = P.pos.z; P.pos.x = c0.x + Math.sin(t * 1.1) * 3; P.pos.z = c0.z + Math.sin(t * 2.2) * 1.5; P.pos.y = game.world.groundAt(P.pos.x, P.pos.z, 99); P.speed = Math.hypot(P.pos.x - px, P.pos.z - pz) / dt; P.vel?.set((P.pos.x - px) / dt, 0, (P.pos.z - pz) / dt);
          for (let i = 0; i < list.length; i++) { const e = list[i], bd = big ? (6 + 2 * Math.sin(t * 0.8)) / 2.6 : 1; e.alive = true; e.hp = 1e9; const tx = P.pos.x + home[i][0] * bd, tz = P.pos.z + home[i][1] * bd, dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, 3.6 * dt); e.pos.x += dx / d * s; e.pos.z += dz / d * s; e.pos.y = game.world.groundAt(e.pos.x, e.pos.z, 99); if (e.status) for (const k in e.status) if (typeof e.status[k] === 'number') e.status[k] = 0; }
          C.update(dt); }
        sum += total / secs; }
      return Math.round(sum / reps * 10) / 10; });
    off.forEach(f => f()); game.settings.damageNumbers = saveNum; for (const e of A.enemies.list) { e.boss = false; e.alive = false; } A.enemies.list.length = 0; C.clearStage(); C.weapons = keep; A.update = up; return out;
  }
  return { sim };
}
