// Spawn director: pacing, difficulty scaling, waves, elites and the Final Swarm.
import * as THREE from 'three';
import { clamp, lerp, TAU } from './util.js';

// [type, unlock seconds into the stage, weight]
const ROSTER = [
  [['goblin', 0, 10], ['shroom', 35, 7], ['wolfling', 80, 5], ['peeper', 130, 4], ['ent', 185, 1.3]],
  [['mummy', 0, 9], ['scarab', 12, 6], ['cactus', 45, 3], ['djinnie', 85, 4], ['golem', 130, 1.2]],
  [['skeleton', 0, 9], ['imp', 10, 5], ['ghost', 35, 4], ['warlock', 70, 2.4], ['deathknight', 110, 1.1]],
];
// stage time -> wanted crowd / spawns per second
const CROWD = [[0, 7], [30, 20], [60, 33], [120, 62], [200, 104], [300, 170], [400, 235], [480, 290]];
const RATE = [[0, 1.0], [30, 1.9], [60, 2.8], [120, 4.6], [200, 7.5], [300, 11], [400, 15], [480, 19]];
const curve = (c, t) => { if (t <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (t < c[i][0]) return lerp(c[i - 1][1], c[i][1], (t - c[i - 1][0]) / (c[i][0] - c[i - 1][0])); return c[c.length - 1][1]; };
export const MAX_ALIVE = 350;

export function createDirector(game) {
  const scale = { hp: 1, dmg: 1, speed: 1, count: 1 }, pos = new THREE.Vector3(), probe = new THREE.Vector3(), moveDir = { x: 0, z: 1, s: 0 };
  let acc = 0, waveT = 0, eliteT = 0, waveN = 0, breathe = 0, surge = 0, surgeType = '', surgeAng = 0, surgeN = 0, surgeAcc = 0, swarmT = 0, swarmElite = 0;
  const D = { scale, pos, enabled: true, log: null };
  const E = () => game.actors.enemies, P = () => game.actors.player;

  D.refresh = () => {
    const r = game.run; if (!r) return; const T = r.time / 60, diff = game.stats.get('difficulty'), i = r.stageIndex, sw = swarmT / 60;
    const swarm = r.swarm ? Math.pow(1.6, sw * 2) : 1; // doubles roughly every 45s once the timer is gone
    scale.hp = (1 + T * 0.17 + T * T * 0.013) * (1 - i * 0.16) * diff * swarm;
    scale.dmg = (1 + T * 0.045) * (1 - i * 0.14) * (1 + (diff - 1) * 0.55) * (r.swarm ? 1.15 + sw * 0.6 : 1);
    scale.speed = Math.min(1.5, 1.08 + T * 0.01 + (diff - 1) * 0.05 + (r.swarm ? 0.08 + sw * 0.07 : 0));
    scale.count = Math.min(1.8, 1 + i * 0.1 + (diff - 1) * 0.4);
  };
  // valid ground at an angle/distance from the player; false if none found
  D.place = (ang, dist, out, tries = 5, wob = 0.35) => {
    const w = game.world, p = P().pos, b = w.half - 4;
    for (let k = 0; k < tries; k++) {
      const a = ang + (Math.random() - 0.5) * wob * (1 + k * 2.2), d = dist + (Math.random() - 0.5) * 3; let x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      if (Math.abs(x) > b || Math.abs(z) > b) continue; const y = w.groundAt(x, z, Infinity); if (!Number.isFinite(y)) continue;
      probe.set(x, y + 0.02, z); if (w.collide(probe, 0.7, 1.6) && k < tries - 1) continue; if (Math.abs(probe.x) > b || Math.abs(probe.z) > b) continue;
      out.set(probe.x, y, probe.z); return true;
    }
    return false;
  };
  // Ring angle: bias toward where the player is heading, far away if it is in plain view.
  function ringSpot(out) {
    const f = P().aim, view = Math.atan2(f.x, f.z);
    for (let k = 0; k < 4; k++) {
      let a = Math.random() * TAU; if (moveDir.s > 4 && Math.random() < 0.5) a = Math.atan2(moveDir.x, moveDir.z) + (Math.random() - 0.5) * 2.4;
      const inView = Math.cos(a - view) > 0.45; if (D.place(a, inView ? 29 + Math.random() * 5 : 21 + Math.random() * 7, out, 3)) return true;
    }
    return false;
  }
  function pick(t) {
    const R = ROSTER[game.run.stage.biome]; let tot = 0; for (const r of R) if (t >= r[1]) tot += r[2] * ramp(r, t); let k = Math.random() * tot; for (const r of R) if (t >= r[1]) { k -= r[2] * ramp(r, t); if (k <= 0) return r[0]; }
    return R[0][0];
  }
  const ramp = (r, t) => r[1] === 0 ? Math.max(0.45, 1 - t / 700) : clamp((t - r[1]) / 60 + 0.25, 0, 1.25);
  const swarmPick = () => { if (Math.random() < 0.55) return pick(480); const R = ROSTER[Math.random() * ROSTER.length | 0]; return R[Math.random() * (R.length - (Math.random() < 0.8 ? 1 : 0)) | 0][0]; };
  D.spawnOne = (type, o) => ringSpot(pos) ? E().internalSpawn(type, pos.x, pos.z, o) : null;

  D.recycle = (e) => { if (!ringSpot(pos)) return; e.pos.copy(pos); if (e.trait === 'flying') e.pos.y += 1.2; e.vel.set(0, 0, 0); e.kx = e.kz = e.vy = 0; e.air = false; e.age = 0; e.state = 0; e.cx = pos.x; e.cz = pos.z; };

  function wave(t) {
    waveN++; const s = game.run.stageIndex, R = ROSTER[game.run.stage.biome].filter((r) => t >= r[1] && r[2] > 2); const type = R[Math.random() * R.length | 0][0], big = Math.min(70, (12 + t * 0.1) * scale.count) | 0, k = waveN % 3;
    if (k === 2) { // closing ring
      const n = Math.min(44, 14 + t * 0.07) | 0, a0 = Math.random() * TAU; let made = 0; for (let i = 0; i < n && E().list.length < MAX_ALIVE + 20; i++) if (D.place(a0 + i / n * TAU, 19, pos, 2, 0.05)) { const e = E().internalSpawn(type, pos.x, pos.z, { speedMul: 0.78 }); if (e) { e.off = 0; made++; } }
      if (made) game.toast('You are surrounded. Awkward.', '#ff8a5a');
    } else { surge = 5; surgeN = big; surgeAcc = 0; surgeType = type; surgeAng = moveDir.s > 3 ? Math.atan2(moveDir.x, moveDir.z) + (Math.random() - 0.5) : Math.random() * TAU; game.toast(k === 0 ? 'Stampede incoming!' : 'A horde approaches!', '#ffb03a'); }
    game.events.emit('wave', { type, count: big, kind: k === 2 ? 'ring' : 'horde' }); waveT = Math.max(34, 52 - s * 5 - t * 0.02); breathe = 9;
  }

  D.enterStage = () => {
    acc = 0; waveT = 62; eliteT = game.run.stageIndex ? 45 : 95; waveN = 0; breathe = 0; surge = 0; swarmT = 0; swarmElite = 0; moveDir.s = 0; D.refresh();
    const R = ROSTER[game.run.stage.biome]; E().warm(R.map((r) => r[0])); if (!D.enabled) return;
    for (let i = 0; i < 6; i++) if (D.place(P().yaw + (i - 2.5) * 0.5, 15 + i, pos, 4)) E().internalSpawn(R[0][0], pos.x, pos.z, {});
  };
  D.update = (dt) => {
    const r = game.run; if (r.swarm) swarmT += dt; D.refresh(); if (!D.enabled || r.over) return;
    const pv = P().vel, sp = Math.hypot(pv.x, pv.z), k = Math.min(1, dt * 1.5); moveDir.x += (pv.x / (sp || 1) - moveDir.x) * k; moveDir.z += (pv.z / (sp || 1) - moveDir.z) * k; moveDir.s += (sp - moveDir.s) * k;
    if (E().frozen()) return;
    const list = E().list, t = r.stageElapsed + r.stageIndex * 15, boss = !!E().boss; let n = list.length, want = curve(CROWD, t) * scale.count, rate = curve(RATE, t) * scale.count;
    if (r.swarm) { want = MAX_ALIVE; rate = 24 + swarmT * 0.5; if ((swarmElite -= dt) <= 0) { swarmElite = Math.max(4, 16 - swarmT * 0.08); D.spawnOne(swarmPick(), { elite: true }); } }
    else {
      if (boss) { want *= 0.35; rate *= 0.3; } else if (r.bossDead) { want *= 0.55; rate *= 0.5; }
      if (breathe > 0 && surge <= 0) { breathe -= dt; rate *= 0.25; } else rate *= 0.85 + 0.35 * Math.sin(r.stageElapsed * 0.21);
      if (n < want * 0.35) rate *= 1.7; // melting builds get fed
      if (!boss && !r.bossDead) {
        if ((waveT -= dt) <= 0 && r.stageElapsed > 40) wave(t);
        if ((eliteT -= dt) <= 0) { eliteT = 60 - Math.min(18, t * 0.03); const e = D.spawnOne(pick(t), { elite: true }); if (e) game.toast(`Elite ${e.def.name}! It has opinions.`, '#ffc02e'); }
      }
      if (surge > 0) { surge -= dt; surgeAcc += surgeN / 5 * dt; while (surgeAcc >= 1) { surgeAcc--; if (list.length < MAX_ALIVE && D.place(surgeAng, 26 + Math.random() * 6, pos, 3, 0.9)) { const e = E().internalSpawn(surgeType, pos.x, pos.z, { speedMul: 1.12 }); if (e) e.off *= 0.3; } } }
    }
    want = Math.min(MAX_ALIVE, want); acc = Math.min(4, acc + rate * dt); while (acc >= 1) { acc--; if (list.length >= want) { acc = 0; break; } D.spawnOne(r.swarm ? swarmPick() : pick(t), undefined); }
  };
  return D;
}
