// Spawn director: pacing, difficulty scaling, waves, elites and the Final Swarm.
import * as THREE from 'three';
import { clamp, lerp, TAU } from './util.js';
import { AFFIXES } from './attacks.js';

// [type, unlock seconds into the stage, weight]
const ROSTER = [
  [['goblin', 0, 10], ['shroom', 35, 7], ['wolfling', 80, 5], ['peeper', 130, 4], ['ent', 185, 1.3]],
  [['mummy', 0, 9], ['scarab', 12, 6], ['cactus', 50, 2.4], ['djinnie', 85, 4], ['golem', 130, 1.2]],
  [['skeleton', 0, 9], ['imp', 10, 5], ['ghost', 35, 4], ['warlock', 110, 1.1], ['deathknight', 110, 1.1]],
];
// stage time -> wanted crowd / spawns per second
const CROWD = [[0, 8], [30, 16], [60, 26], [120, 44], [200, 66], [300, 96], [420, 135]];
const RATE = [[0, 1.0], [30, 1.8], [60, 2.6], [120, 3.8], [200, 5.4], [300, 7.6], [420, 10]];
// Every tier changes how the game is played, not only its numbers.
export const TIER_RULES = {
  1: { name: 'Hard', rules: [], tokens: 0, affix: 0, pairs: false, haste: 1, comboPhase: 0, recharge: 1, volatile: 0, volley: 0 },
  2: { name: 'Brutal', rules: ['Elites carry one more affix.', 'Bosses open with their second-phase combos.', 'Volleys are longer and more of them attack at once.'], tokens: 1, affix: 1, pairs: false, haste: 1.08, comboPhase: 1, recharge: 1, volatile: 0, volley: 1 },
  3: { name: 'Unfair', rules: ['Elites hunt in pairs.', 'Slide charges return slower.', 'The dead may explode.', 'Bosses never leave their final-phase combos.'], tokens: 2, affix: 1, pairs: true, haste: 1.15, comboPhase: 2, recharge: 0.75, volatile: 0.14, volley: 1 },
};
const curve = (c, t) => { if (t <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (t < c[i][0]) return lerp(c[i - 1][1], c[i][1], (t - c[i - 1][0]) / (c[i][0] - c[i - 1][0])); return c[c.length - 1][1]; };
export const MAX_ALIVE = 350;
const HP = 1.15, DMG = 1; // global knobs

export function createDirector(game) {
  const scale = { hp: 1, dmg: 1, speed: 1, count: 1, volley: 0 }, pos = new THREE.Vector3(), probe = new THREE.Vector3(), moveDir = { x: 0, z: 1, s: 0 };
  let acc = 0, waveT = 0, eliteT = 0, waveN = 0, breathe = 0, surge = 0, surgeType = '', surgeAng = 0, surgeN = 0, surgeAcc = 0, swarmT = 0, swarmElite = 0;
  const D = { scale, pos, enabled: true, rules: TIER_RULES[1] };
  const E = () => game.actors.enemies, P = () => game.actors.player;

  D.refresh = () => {
    const r = game.run; if (!r) return; const T = r.time / 60, diff = game.stats.get('difficulty'), i = r.stageIndex, sw = swarmT / 60;
    const swarm = r.swarm ? Math.pow(1.6, sw * 2) : 1, rule = D.rules = TIER_RULES[r.tier] || TIER_RULES[r.tier > 3 ? 3 : 1];
    scale.hp = HP * (1 + T * 0.2 + T * T * 0.012) * (1 - i * 0.14) * diff * swarm;
    scale.dmg = DMG * (i ? 1 : lerp(0.72, 1, clamp(r.stageElapsed / 110, 0, 1))) * (1 + T * 0.016) * (1 + (diff - 1) * 0.5) * (r.swarm ? 1.2 + sw * 1.9 : 1);
    scale.speed = Math.min(1.9, 1.22 + T * 0.008 + (diff - 1) * 0.06 + (r.swarm ? 0.12 + sw * 0.22 : 0));
    scale.count = Math.min(1.7, 1 + i * 0.12 + (diff - 1) * 0.3); scale.volley = rule.volley;
    const tk = E().tokens, t = r.stageElapsed; tk.melee = t < 40 && !i ? 2 : 3 + i + (t / 130 | 0) + rule.tokens + (r.swarm ? 4 + sw * 6 | 0 : 0); tk.ranged = 1 + i + (t / 210 | 0) + rule.tokens + (r.swarm ? 5 + sw * 14 | 0 : 0); tk.gap = r.swarm ? 0.03 : Math.max(0.1, 0.24 - i * 0.05 - t * 0.0002);
    P().slideRate = rule.recharge;
  };
  const rollAffixes = () => { const i = game.run.stageIndex, n = Math.min(4, (i === 0 ? 1 + (Math.random() < 0.3) : i === 1 ? 1 + (Math.random() < 0.65) : 2 + (Math.random() < 0.5)) + D.rules.affix), pool = [...AFFIXES], out = []; while (out.length < n) out.push(pool.splice(Math.random() * pool.length | 0, 1)[0]); return out; };
  D.rollAffixes = rollAffixes;
  D.elite = (type) => { let e = null; for (let k = 0; k < (D.rules.pairs ? 2 : 1); k++) e = D.spawnOne(type, { elite: true, affixes: rollAffixes() }) || e; if (e) game.toast(`${e.affixes.map((a) => a[0].toUpperCase() + a.slice(1)).join(' ')} ${e.def.name}`, '#ff6a3a'); return e; };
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
  D.spawnOne = (type, o) => ringSpot(pos) ? (!o && D.rules.volatile && Math.random() < D.rules.volatile ? (o = { affixes: ['volatile'] }) : 0, E().internalSpawn(type, pos.x, pos.z, o)) : null;

  D.recycle = (e) => { if (!ringSpot(pos)) return; e.pos.copy(pos); if (e.trait === 'flying') e.pos.y += 1.2; e.vel.set(0, 0, 0); e.kx = e.kz = e.vy = 0; e.air = false; e.age = 0; e.state = 0; e.cx = pos.x; e.cz = pos.z; };

  function wave(t) {
    waveN++; const s = game.run.stageIndex, R = ROSTER[game.run.stage.biome].filter((r) => t >= r[1] && r[2] > 2); const type = R[Math.random() * R.length | 0][0], big = Math.min(70, (9 + t * 0.075) * scale.count) | 0, k = waveN % 3;
    if (k === 2) { // closing ring
      const n = Math.min(34, 12 + t * 0.05) | 0, a0 = Math.random() * TAU; let made = 0; for (let i = 0; i < n && E().list.length < MAX_ALIVE + 20; i++) if (D.place(a0 + i / n * TAU, 19, pos, 2, 0.05)) { const e = E().internalSpawn(type, pos.x, pos.z, { speedMul: 0.78 }); if (e) { e.off = 0; made++; } }
      if (made) game.toast('The ring closes.', '#d8c9a4');
    } else { surge = 5; surgeN = big; surgeAcc = 0; surgeType = type; surgeAng = moveDir.s > 3 ? Math.atan2(moveDir.x, moveDir.z) + (Math.random() - 0.5) : Math.random() * TAU; game.toast(k === 0 ? 'Something is running. Many somethings.' : 'They have your scent.', '#d8c9a4'); }
    game.events.emit('wave', { type, count: big, kind: k === 2 ? 'ring' : 'horde' }); waveT = Math.max(34, 52 - s * 5 - t * 0.02); breathe = 9;
  }

  D.enterStage = () => {
    acc = 0; waveT = 55; eliteT = game.run.stageIndex ? 40 : 75; waveN = 0; breathe = 0; surge = 0; swarmT = 0; swarmElite = 0; moveDir.s = 0; D.refresh();
    const R = ROSTER[game.run.stage.biome]; E().warm(R.map((r) => r[0])); if (!D.enabled) return;
    if (!game.run.stageIndex && D.rules.rules.length) for (const x of D.rules.rules) game.toast(x, '#ff6a3a');
    for (let i = 0; i < 6; i++) if (D.place(P().yaw + (i - 2.5) * 0.5, 15 + i, pos, 4)) E().internalSpawn(R[0][0], pos.x, pos.z, {});
  };
  D.update = (dt) => {
    const r = game.run; if (r.swarm) swarmT += dt; D.refresh(); if (!D.enabled || r.over || E().boss) return; // nobody interrupts a duel
    const pv = P().vel, sp = Math.hypot(pv.x, pv.z), k = Math.min(1, dt * 1.5); moveDir.x += (pv.x / (sp || 1) - moveDir.x) * k; moveDir.z += (pv.z / (sp || 1) - moveDir.z) * k; moveDir.s += (sp - moveDir.s) * k;
    if (E().frozen()) return;
    const list = E().list, t = r.stageElapsed + r.stageIndex * 25; let n = list.length, want = curve(CROWD, t) * scale.count, rate = curve(RATE, t) * scale.count;
    if (r.swarm) { want = MAX_ALIVE; rate = 26 + swarmT * 0.7; if ((swarmElite -= dt) <= 0) { swarmElite = Math.max(3, 10 - swarmT * 0.1); D.elite(swarmPick()); } }
    else {
      if (r.bossDead) { want *= 0.55; rate *= 0.5; }
      if (breathe > 0 && surge <= 0) { breathe -= dt; rate *= 0.25; } else rate *= 0.85 + 0.35 * Math.sin(r.stageElapsed * 0.21);
      if (n < want * 0.35) rate *= 1.7; // melting builds get fed
      if (!r.bossDead) {
        if ((waveT -= dt) <= 0 && r.stageElapsed > 40) wave(t);
        if ((eliteT -= dt) <= 0) { eliteT = 56 - r.stageIndex * 6 - Math.min(12, t * 0.03); D.elite(pick(t)); }
      }
      if (surge > 0) { surge -= dt; surgeAcc += surgeN / 5 * dt; while (surgeAcc >= 1) { surgeAcc--; if (list.length < MAX_ALIVE && D.place(surgeAng, 26 + Math.random() * 6, pos, 3, 0.9)) { const e = E().internalSpawn(surgeType, pos.x, pos.z, { speedMul: 1.12 }); if (e) e.off *= 0.3; } } }
    }
    want = Math.min(MAX_ALIVE, want); acc = Math.min(4, acc + rate * dt); while (acc >= 1) { acc--; if (list.length >= want) { acc = 0; break; } D.spawnOne(r.swarm ? swarmPick() : pick(t), undefined); }
  };
  return D;
}
