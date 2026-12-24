// Three bosses. Each brain is a generator that yields "wait seconds"; hazards.js does the damage and telegraphs.
import * as THREE from 'three';
import { BOSSES } from '../data/ids.js';
import { pixelTexture, speckle } from '../core/pixel.js';
import { clamp, damp, lerp, smooth, TAU, wrapAngle } from './util.js';

const R = (a, b) => a + Math.random() * (b - a);
export function createBosses(game, { enemies, hazards: hz, shots, director }) {
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), P = () => game.actors.player; let B = null, corpse = null; const chain = [], pylons = [];
  const ev = (n, d) => game.events.emit(n, d), ground = (x, z, y) => { const g = game.world.groundAt(x, z, y); return Number.isFinite(g) ? g : y; };

  // ---- shared helpers ----------------------------------------------------
  const attack = (b, name) => { b.last = name; b.uses[name] = (b.uses[name] || 0) + 1; ev('boss:attack', { name, boss: b.e }); };
  const play = (b, n) => b.e.art.play?.(n);
  const T = (b, s) => s / b.haste; // recovery times shrink with phase, telegraphs mostly do not
  const aimYaw = (b, lead = 0) => { const p = P(), d = Math.hypot(p.pos.x - b.e.pos.x, p.pos.z - b.e.pos.z); return Math.atan2(p.pos.x + p.vel.x * lead * Math.min(1, d / 12) - b.e.pos.x, p.pos.z + p.vel.z * lead * Math.min(1, d / 12) - b.e.pos.z); };
  const dist = (b) => Math.hypot(P().pos.x - b.e.pos.x, P().pos.z - b.e.pos.z);
  const boom = (x, z, y, r, col, sh = 0.4) => { game.fx?.ring(v2.set(x, y + 0.2, z), r, col, 0.45); game.fx?.burst(v2, { color: col, count: 16, speed: 9, size: 0.36, life: 0.6, gravity: 16 }); const p = P().pos, d = Math.hypot(p.x - x, p.z - z); game.shake(sh * clamp(1.15 - d / 40, 0.15, 1)); };
  const inMap = (o, m = 7) => { const h = game.world.half - m; o.x = clamp(o.x, -h, h); o.z = clamp(o.z, -h, h); return o; };
  const D = (b, k) => b.e.dmg * k;
  function choose(b, table) { // weighted, no immediate repeats
    let tot = 0; for (const t of table) { t.w = t[0] === b.last ? 0 : typeof t[1] === 'function' ? Math.max(0, t[1](b)) : t[1]; tot += t.w; } let k = Math.random() * tot; for (const t of table) { k -= t.w; if (k <= 0 && t.w > 0) return t; } return table[0];
  }
  const canAdd = (n) => enemies.list.length + n < 330;
  function minions(b, types, n, r = 6) { for (let i = 0; i < n && canAdd(1); i++) { const a = i / n * TAU + R(0, 0.5), x = b.e.pos.x + Math.sin(a) * r, z = b.e.pos.z + Math.cos(a) * r; v.set(x, b.e.pos.y + 2, z); inMap(v, 3); const e = enemies.internalSpawn(types[i % types.length], v.x, v.z, { speedMul: 1.1 }); if (e) { e.vy = 9; e.air = true; game.fx?.burst(e.pos, { color: b.col, count: 5, speed: 4, size: 0.22, life: 0.4, gravity: 10 }); } } }
  function* leap(b, tx, tz, r, k, h = 11, dur = 0.95) { // telegraphed jump onto a spot
    play(b, 'jump'); v.set(tx, 0, tz); inMap(v); tx = v.x; tz = v.z; hz.circle({ x: tx, z: tz, y: P().pos.y + 2, r, delay: dur + 0.35, dmg: D(b, k), src: b.e, top: 2.2, tag: 'leap', kb: 13 }); b.move = 'stop'; yield 0.35;
    b.leap = { x0: b.e.pos.x, z0: b.e.pos.z, y0: b.e.pos.y, x1: tx, z1: tz, t: 0, dur, h }; b.move = 'leap'; yield dur; b.leap = null; b.move = 'stop'; boom(tx, tz, b.e.pos.y, r, b.col, 0.75);
  }

  // ---- 1. King Stumpkin ----------------------------------------------------
  const stump = {
    *charge(b) {
      const n = b.phase >= 2 ? 3 : b.phase >= 1 ? 2 : 1;
      for (let i = 0; i < n; i++) { attack(b, 'charge'); play(b, 'windup'); b.move = 'stop'; const yaw = aimYaw(b, 0.45), len = 25, wind = i ? 0.65 : 0.95; b.face = yaw; hz.line({ x: b.e.pos.x, z: b.e.pos.z, yaw, len, w: 5, delay: wind, dmg: 0, src: b.e, tag: '' }); yield wind; b.dash = { x: Math.sin(yaw), z: Math.cos(yaw), v: 24 }; b.move = 'dash'; game.shake(0.3); yield len / 24; b.move = 'stop'; b.dash = null; yield T(b, 0.35); }
      play(b, 'windup'); yield T(b, 0.8);
    },
    *roots(b) {
      const vol = b.phase >= 2 ? 3 : b.phase >= 1 ? 2 : 1, lanes = b.phase >= 1 ? 5 : 3; b.move = 'stop';
      for (let k = 0; k < vol; k++) { attack(b, 'roots'); play(b, 'slam'); const base = aimYaw(b, 0.2) + (k % 2 ? 0.22 : 0); b.face = base; for (let i = 0; i < lanes; i++) { const yaw = base + (i - (lanes - 1) / 2) * 0.44; hz.line({ x: b.e.pos.x, z: b.e.pos.z, yaw, r0: 2, len: 24, w: 2.3, delay: 0.85, dmg: D(b, 0.85), src: b.e, top: 2.4, tag: 'roots', onHit: rootFx }); } yield 0.55; game.shake(0.25); yield T(b, 0.55); }
      yield T(b, 0.5);
    },
    *slam(b) {
      const n = b.phase >= 2 ? 2 : 1; for (let i = 0; i < n; i++) { attack(b, 'slam'); const p = P(); yield* leap(b, p.pos.x + p.vel.x * 0.35, p.pos.z + p.vel.z * 0.35, 5.6, 1.15); play(b, 'slam'); const waves = b.phase >= 1 ? 2 : 1; for (let w = 0; w < waves; w++) { hz.wave({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 3, r0: 3, r1: 28, speed: 13, dmg: D(b, 0.8), src: b.e, height: 1.05, tag: 'wave' }); yield 0.75; } yield T(b, 0.4); }
      yield T(b, 0.7);
    },
    *summon(b) { attack(b, 'summon'); play(b, 'summon'); b.move = 'stop'; yield 0.6; minions(b, ['shroom', 'goblin', 'wolfling'], 7 + b.phase * 4); game.shake(0.3); yield T(b, 0.7); },
    *sweep(b) { attack(b, 'sweep'); play(b, 'sweep'); b.move = 'stop'; const y = aimYaw(b); b.face = y; hz.circle({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 2, r: 7.5, a0: y - 1.25, a1: y + 1.25, delay: 0.75, dmg: D(b, 1), src: b.e, top: 2, kb: 15, tag: 'sweep' }); yield 0.75; game.shake(0.3); yield T(b, 0.5); },
  };
  function rootFx(h) { const n = Math.round(h.len / 1.25); for (let i = 0; i < n; i++) { const d = h.r0 + i * 1.25, s = (i % 2 ? 1 : -1) * R(0.1, 0.6); hz.spike(h.x + Math.sin(h.yaw) * d + Math.cos(h.yaw) * s, h.z + Math.cos(h.yaw) * d - Math.sin(h.yaw) * s, h.y, R(1.7, 2.7), R(0.8, 1.2), i % 3 ? 0x8a5a34 : 0x6d8f3a, 0.5, i * 0.008); } }

  // ---- 2. Pharaoh Phil ------------------------------------------------------
  const phar = {
    *pillars(b) { attack(b, 'pillars'); play(b, 'summon'); b.move = 'hover'; const n = 11 + b.phase * 5; for (let i = 0; i < n; i++) { const p = P(), rnd = i % 3 === 2, x = p.pos.x + (rnd ? R(-9, 9) : p.vel.x * R(0.3, 0.75)), z = p.pos.z + (rnd ? R(-9, 9) : p.vel.z * R(0.3, 0.75)); hz.circle({ x, z, r: 2.5, delay: 0.85, dmg: D(b, 0.75), src: b.e, tag: 'pillars', onHit: pillarFx }); yield T(b, 0.25); } yield T(b, 0.8); },
    *beams(b) { attack(b, 'beams'); play(b, 'windup'); b.move = 'stop'; const n = 2 + b.phase, dur = 5 + b.phase; hz.beams({ origin: b.e.pos, n, yaw: aimYaw(b) + Math.PI / n, spin: (Math.random() < 0.5 ? 1 : -1) * (0.62 + b.phase * 0.1), len: 27, r0: 1.5, h: 0.95, warn: 1.15, dur, dmg: D(b, 0.8), src: b.e, color: 0x18d8ff, color2: 0xffffff, tag: 'beams' }); yield 1.15; play(b, 'roar'); game.shake(0.3); if (b.phase >= 2) { yield dur * 0.4; fan(b, 'needle', 9, 0.16, 11); yield dur * 0.6; } else yield dur; yield T(b, 0.6); },
    *fans(b) { b.move = 'hover'; const vol = 3 + b.phase; for (let k = 0; k < vol; k++) { attack(b, 'fans'); play(b, 'shoot'); yield 0.35; if (k % 2) fan(b, 'needle', 11, 0.13, 13); else fan(b, 'skull', 7 + b.phase, 0.2, 9.5); yield T(b, 0.5); } yield T(b, 0.7); },
    *sweep(b) { attack(b, 'crook'); play(b, 'sweep'); b.move = 'stop'; const y = aimYaw(b); b.face = y; hz.circle({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 2, r: 9, a0: y - 1.4, a1: y + 1.4, delay: 0.8, dmg: D(b, 1.1), src: b.e, top: 1.8, kb: 16, tag: 'crook', color: 0xffb000 }); yield 0.8; game.shake(0.3); yield T(b, 0.5); },
    *summon(b) { attack(b, 'summon'); play(b, 'summon'); b.move = 'stop'; yield 0.6; minions(b, ['mummy', 'scarab'], 8 + b.phase * 4, 8); yield T(b, 0.7); },
    *pylons(b) { attack(b, 'pylons'); play(b, 'roar'); b.move = 'stop'; yield 0.7; const n = 3 + b.phase; for (let i = 0; i < n; i++) spawnPylon(b, i / n * TAU + 0.4); game.toast('He is shielded! Break the pylons!', '#5fe8ff'); game.shake(0.4); yield 0.8; },
  };
  function pillarFx(h) { boom(h.x, h.z, h.y - 2, h.r, 0xf0c060, 0.12); hz.spike(h.x, h.z, h.y, 5.5, 3.4, 0xe8bd6a, 0.35); for (let i = 0; i < 4; i++) hz.spike(h.x + Math.sin(i * 1.57) * 1.5, h.z + Math.cos(i * 1.57) * 1.5, h.y, R(1.6, 2.8), 1.3, 0xd09a4a, 0.3); }
  function fan(b, kind, n, gap, sp) { const y = aimYaw(b, 0.25), e = b.e, g = 1.15; for (let i = 0; i < n; i++) { const a = y + (i - (n - 1) / 2) * gap; shots.fire(kind, e.pos.x + Math.sin(a) * e.radius, e.pos.y + g, e.pos.z + Math.cos(a) * e.radius, Math.sin(a) * sp, 0, Math.cos(a) * sp, { dmg: D(b, 0.45), src: e, life: 3.6, hug: g, scale: kind === 'skull' ? 1.35 : 1.25, tag: 'fans' }); } }

  // ---- 3. The Unbonkable -----------------------------------------------------
  const unb = {
    *hands(b) { const n = 3 + b.phase * 2; b.move = 'chase'; for (let i = 0; i < n; i++) { attack(b, 'hands'); play(b, 'slam'); const p = P(), x = p.pos.x + p.vel.x * 0.4, z = p.pos.z + p.vel.z * 0.4; hz.circle({ x, z, r: 4.4, delay: 0.8, dmg: D(b, 0.9), src: b.e, top: 3, tag: 'hands', color: 0x9dff2a, onHit: handFx }); yield T(b, 0.62); } yield T(b, 0.9); },
    *rings(b) { attack(b, 'rings'); play(b, 'windup'); b.move = 'stop'; hz.circle({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 2, r: 5, delay: 0.9, dmg: D(b, 1), src: b.e, tag: 'rings', color: 0x9dff2a }); yield 0.9; const n = 3 + b.phase; for (let i = 0; i < n; i++) { play(b, 'slam'); boom(b.e.pos.x, b.e.pos.z, b.e.pos.y, 5, 0x9dff2a, 0.45); hz.wave({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 3, r0: 3, r1: 34, speed: 14 + b.phase, dmg: D(b, 0.7), src: b.e, height: 1.1, color: 0x55d020, color2: 0xeaffb0, tag: 'rings' }); yield Math.max(0.8, T(b, 1.0)); } yield T(b, 0.8); },
    *meteors(b) { attack(b, 'meteors'); play(b, 'summon'); b.move = 'chase'; const n = 16 + b.phase * 7; for (let i = 0; i < n; i++) { const p = P(), aim = i % 3 === 0, x = p.pos.x + (aim ? p.vel.x * 0.8 : R(-13, 13)), z = p.pos.z + (aim ? p.vel.z * 0.8 : R(-13, 13)), y = ground(x, z, p.pos.y + 2), dl = 1.15; hz.circle({ x, z, y: y + 1.5, r: 3, delay: dl, dmg: D(b, 0.8), src: b.e, tag: 'meteors', onHit: meteorFx }); const mx = p.aim.x * 13 + p.aim.z * 5, mz = p.aim.z * 13 - p.aim.x * 5; shots.fire('rock', x + mx, y + 28, z + mz, -mx / dl, -28 / dl, -mz / dl, { life: dl, scale: 2.7, harmless: true }); yield T(b, 0.21); } yield T(b, 1); },
    *skulls(b) { b.move = 'chase'; attack(b, 'skulls'); play(b, 'shoot'); yield 0.45; const n = 5 + b.phase * 2; for (let i = 0; i < n; i++) { const e = b.e, a = b.e.yaw + (i - (n - 1) / 2) * 0.5; shots.fire('skull', e.pos.x + Math.sin(a) * 3, e.pos.y + 4, e.pos.z + Math.cos(a) * 3, Math.sin(a) * 8.6, 2, Math.cos(a) * 8.6, { dmg: D(b, 0.65), src: e, life: 6.5, home: 1.5, scale: 1.7, tag: 'skulls' }); yield 0.09; } yield T(b, 1.2); },
    *sweep(b) { attack(b, 'sweep'); play(b, 'sweep'); b.move = 'stop'; const y = aimYaw(b); b.face = y; hz.circle({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 2, r: 12, a0: y - 1.35, a1: y + 1.35, delay: 0.85, dmg: D(b, 1.2), src: b.e, top: 1.7, kb: 18, tag: 'sweep', color: 0x9dff2a }); yield 0.85; game.shake(0.45); yield T(b, 0.5); },
    *leap(b) { attack(b, 'leap'); const p = P(); yield* leap(b, p.pos.x, p.pos.z, 6.5, 1.2, 14, 1.05); play(b, 'slam'); hz.wave({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 3, r0: 3, r1: 26, speed: 14, dmg: D(b, 0.7), src: b.e, height: 1.1, color: 0x55d020, color2: 0xeaffb0, tag: 'rings' }); yield T(b, 0.9); },
    *beams(b) { attack(b, 'beams'); play(b, 'roar'); b.move = 'stop'; hz.beams({ origin: b.e.pos, n: 3 + (b.phase >= 2 ? 1 : 0), yaw: aimYaw(b) + 0.9, spin: Math.random() < 0.5 ? 0.75 : -0.75, len: 30, r0: 2, h: 1, warn: 1.1, dur: 5, dmg: D(b, 0.8), src: b.e, color: 0x7dff1a, color2: 0xffffff, tag: 'beams' }); yield 6.2; yield T(b, 0.5); },
  };
  // (meteors fall in from ahead of the player so they never cross the camera)
  function handFx(h) { boom(h.x, h.z, h.y - 2, h.r, 0x9dff2a, 0.4); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; hz.spike(h.x + Math.sin(a) * h.r * 0.8, h.z + Math.cos(a) * h.r * 0.8, h.y, R(1.2, 2.2), 1, 0xd8dcc0, 0.3); } hz.spike(h.x, h.z, h.y, 3.4, 2, 0xf0f2dc, 0.3); }
  function meteorFx(h) { boom(h.x, h.z, h.y - 1.5, h.r, 0xff7a2a, 0.25); game.fx?.explosion?.(v2.set(h.x, h.y - 1, h.z), h.r, 0xff7a2a); }

  // ---- brains -----------------------------------------------------------------
  const DEF = {
    stumpking: { col: 0xff8a2a, speed: 4.3, near: 3, set: stump, table: [['charge', (b) => dist(b) > 6 ? 5 : 2], ['roots', 4], ['slam', 3.5], ['summon', (b) => enemies.list.length < 60 ? 2 : 0.3], ['sweep', (b) => dist(b) < 7.5 ? 9 : 0]] },
    pharaoh: { col: 0xffd24a, speed: 4.6, near: 11, float: 0.7, set: phar, table: [['pillars', 4], ['beams', 3], ['fans', 4], ['summon', (b) => enemies.list.length < 70 ? 1.6 : 0.2], ['sweep', (b) => dist(b) < 8.5 ? 8 : 0]] },
    unbonkable: { col: 0x9dff2a, speed: 4.8, near: 5, float: 0.4, set: unb, table: [['hands', 4], ['rings', 3], ['meteors', 3], ['skulls', 3], ['leap', (b) => dist(b) > 11 ? 5 : 1.5], ['beams', (b) => b.phase >= 1 ? 2.5 : 0], ['sweep', (b) => dist(b) < 10 ? 7 : 0]] },
  };
  function* brain(b) {
    b.move = 'stop'; play(b, 'roar'); yield 1.7; b.e.immune = 0; b.move = 'chase'; yield 0.7;
    while (true) {
      if (b.phase !== b.wantPhase) {
        b.phase = b.wantPhase; const last = b.phase === 2; b.haste = b.base * (1 + b.phase * 0.18) * (last && b.id === 'unbonkable' ? 1.25 : 1); play(b, 'roar'); b.move = 'stop'; ev('boss:phase', { boss: b.e, phase: b.phase }); game.shake(0.7); game.hitstop(0.1);
        game.toast(b.id === 'unbonkable' && last ? 'THE UNBONKABLE IS FEELING BONKABLE' : ['', 'It is getting annoyed.', 'It is getting VERY annoyed.'][b.phase], '#ff5a5a'); hz.wave({ x: b.e.pos.x, z: b.e.pos.z, y: b.e.pos.y + 3, r0: 3, r1: 22, speed: 15, dmg: D(b, 0.6), src: b.e, height: 1, tag: 'roarWave', color: 0xff3a3a }); boom(b.e.pos.x, b.e.pos.z, b.e.pos.y, 9, b.col, 0.6); yield 1.1;
        if (b.id === 'pharaoh') yield* phar.pylons(b); else if (b.id === 'stumpking') yield* stump.summon(b);
      }
      if (b.force) { const f = b.force; b.force = null; yield* b.d.set[f](b); } else { const a = choose(b, b.d.table); yield* b.d.set[a[0]](b); }
      b.move = 'chase'; b.face = null; yield T(b, b.id === 'stumpking' ? 1.3 : 1.05);
      // two attacks back to back once enraged
    }
  }
  const api = {
    get current() { return B; }, force(name) { if (B) B.force = name; }, setPhase(n) { if (B) B.wantPhase = n; }, pylons,
    spawn(bid, pos) {
      const d = BOSSES[bid], run = game.run; if (!d || B) return B?.e ?? null; const c = run.bossCurses || 0, lv = 0.8 + (run.level || 1) * 0.022, diff = game.stats.get('difficulty'), art = game.art.createBoss(bid);
      const e = enemies.make(); Object.assign(e, { type: bid, def: d, boss: true, elite: false, alive: true, radius: d.radius, height: d.height, art, mass: 99, ext: true, trait: 'boss', immune: 2, speed: DEF[bid].speed, scale: 1 });
      e.hp = e.maxHp = d.hp * lv * diff * (1 + 0.45 * c) * (1 + Math.max(0, run.time / 60 - 6 * (run.stageIndex + 1)) * 0.05); e.dmg = d.dmg * (run.stageIndex ? 0.85 : 1) * (1 + (diff - 1) * 0.5) * (1 + 0.12 * c); e.pos.copy(pos); inMap(e.pos, 8); e.pos.y = ground(e.pos.x, e.pos.z, pos.y + 2); e.yaw = aimYaw({ e }); game.scene.add(art.group); art.group.position.copy(e.pos); art.group.scale.setScalar(0.001);
      B = { id: bid, e, d: DEF[bid], col: DEF[bid].col, phase: 0, wantPhase: 0, base: 1 + 0.06 * c, haste: 1 + 0.06 * c, move: 'stop', face: null, wait: 0, last: '', uses: {}, t: 0, dash: null, leap: null, cd: 0, y: e.pos.y, spd: 0, shieldT: 0, bubble: null }; B.co = brain(B); e.onDeath = () => die(B); e.brain = B;
      enemies.add(e); enemies.boss = e; run.bossSpawned = true; const p = P(), dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, l = Math.hypot(dx, dz) || 1; if (l < 9) p.knock(dx / l * 13, 8, dz / l * 13);
      p.invuln = Math.max(p.invuln, 1.2); game.shake(0.8); boom(e.pos.x, e.pos.z, e.pos.y, 10, B.col, 0.8); ev('boss:spawn', { boss: e }); return e;
    },
    update(dt) {
      if (B) step(B, dt); for (let i = pylons.length - 1; i >= 0; i--) if (!pylons[i].alive) { freePylon(pylons[i]); pylons.splice(i, 1); }
      if (corpse) { const c = corpse; c.t += dt; c.e.art.update?.(dt, { speed: 0, phase: c.phase }); c.boomT -= dt; const g = c.e.art.group; if (c.boomT <= 0 && c.t < 2.2) { c.boomT = 0.16; v.set(g.position.x + R(-2, 2), g.position.y + R(0.5, c.e.height), g.position.z + R(-2, 2)); game.fx?.explosion?.(v, 2.2, c.col); game.fx?.burst(v, { color: c.col, count: 12, speed: 9, size: 0.35, life: 0.6, gravity: 12 }); game.shake(0.22); }
        g.rotation.z = Math.sin(c.t * 34) * 0.05 * Math.min(1, c.t); if (c.t > 1.9) { const k = clamp((c.t - 1.9) / 0.7, 0, 1); g.scale.setScalar(Math.max(0.001, 1 - k * k)); } c.e.art.flash?.(Math.sin(c.t * 30) > 0.3 ? 0.8 : 0); if (c.t > 2.6) { boom(g.position.x, g.position.z, g.position.y, 12, c.col, 0.9); freeCorpse(); } }
      // chain reaction through the leftover horde
      if (chain.length) { const c = chain[0]; c.r += 26 * dt; let n = 0; for (const e of enemies.list) if (e.alive && !e.boss && n < 8 && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < c.r) { n++; const kx = e.pos.x - c.x, kz = e.pos.z - c.z, l = Math.hypot(kx, kz) || 1; e.kx = kx / l * 16; e.kz = kz / l * 16; e.vy = 10; enemies.damage(e, e.hp + 1, { source: 'bossdeath' }); if (n < 4) game.fx?.explosion?.(e.pos, 1.6, 0xffc060); } if (c.r > 60) chain.length = 0; }
    },
    clear() { if (B) { game.scene.remove(B.e.art.group); B.e.art.dispose?.(); dropBubble(B); B = null; } freeCorpse(); for (const p of pylons) freePylon(p); pylons.length = 0; chain.length = 0; },
  };
  function freeCorpse() { if (!corpse) return; game.scene.remove(corpse.e.art.group); corpse.e.art.dispose?.(); corpse = null; }
  function die(b) {
    play(b, 'die'); hz.cancel(b.e); shots.cancel(b.e); dropBubble(b); for (const p of pylons) p.alive = false; b.e.art.flash?.(1); game.hitstop(0.12); game.shake(1);
    freeCorpse(); corpse = { e: b.e, t: 0, boomT: 0, col: b.col, phase: b.phase }; chain.length = 0; chain.push({ x: b.e.pos.x, z: b.e.pos.z, r: 2 }); const p = P(); p.invuln = Math.max(p.invuln, 3); B = null;
  }
  function step(b, dt) {
    const e = b.e, p = P(), slow = e.slow = e._st.slow.t > 0 ? 0.7 : 1; b.t += dt; const f = e.hp / e.maxHp; b.wantPhase = Math.max(b.wantPhase, f < 0.33 ? 2 : f < 0.66 ? 1 : 0);
    e.shieldMul = pylons.length ? 0.12 : 0;
    if (!p.dead) { b.wait -= dt * slow; let guard = 0; while (b.wait <= 0 && B === b && guard++ < 6) { const r = b.co.next(); if (r.done) break; b.wait += Math.max(0.01, r.value || 0); } } else b.move = 'stop';
    if (B !== b) return;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 0.01, ox = e.pos.x, oz = e.pos.z; let yaw = b.face ?? Math.atan2(dx, dz);
    if (b.move === 'leap' && b.leap) { const L = b.leap; L.t = Math.min(L.dur, L.t + dt * slow); const k = smooth(L.t / L.dur), gy = ground(L.x1, L.z1, Math.max(L.y0, p.pos.y) + 3); e.pos.x = lerp(L.x0, L.x1, k); e.pos.z = lerp(L.z0, L.z1, k); b.y = lerp(L.y0, gy, k) + L.h * 4 * k * (1 - k); }
    else {
      let s = 0, mx = 0, mz = 0;
      if (b.move === 'dash' && b.dash) { mx = b.dash.x; mz = b.dash.z; s = b.dash.v; yaw = Math.atan2(mx, mz); if ((b.t * 30 | 0) % 2 === 0) game.fx?.burst(v.set(e.pos.x, e.pos.y + 0.3, e.pos.z), { color: 0xb08050, count: 4, speed: 5, size: 0.35, life: 0.45, gravity: 8 }); }
      else if (b.move === 'chase' || b.move === 'hover') { const near = b.d.near, k = b.move === 'hover' ? 0.8 : 1; mx = dx / d; mz = dz / d; if (d < near - 1.5 && near > 6) { mx = -mx; mz = -mz; s = b.d.speed * 0.7; } else if (d > near) s = b.d.speed * k * (d > 25 ? 2.4 : 1); if (near > 6 && d < near + 3) { const q = Math.sin(b.t * 0.35) > 0 ? 1 : -1; mx = mx * 0.4 - dz / d * q; mz = mz * 0.4 + dx / d * q; s = b.d.speed * 0.6; } s *= Math.sqrt(b.haste); }
      e.pos.x += mx * s * dt * slow; e.pos.z += mz * s * dt * slow; inMap(e.pos, 5); const g = ground(e.pos.x, e.pos.z, b.y + 3.5) + (b.d.float ? b.d.float + Math.sin(b.t * 1.7) * 0.3 : 0); b.y += (g - b.y) * damp(b.y > g + 3 ? 16 : 9, dt);
    }
    e.pos.y = b.y; const sp = Math.hypot(e.pos.x - ox, e.pos.z - oz) / Math.max(dt, 1e-4); b.spd += (sp - b.spd) * damp(8, dt); e.vel.set((e.pos.x - ox) / dt, 0, (e.pos.z - oz) / dt); e.yaw += wrapAngle(yaw - e.yaw) * damp(b.move === 'dash' ? 14 : 5, dt);
    // body contact
    b.cd -= dt; if (b.cd <= 0 && b.move !== 'leap' && d < e.radius * 0.85 + p.radius + 0.1 && p.pos.y < e.pos.y + e.height * 0.8 && p.pos.y + p.height > e.pos.y && b.t > 1.7) { const dash = b.move === 'dash'; if (p.damage(e.dmg * (dash ? 1.2 : 0.7), e) > 0) { b.cd = 0.8; hz.stats[dash ? 'charge' : 'touch'] = (hz.stats[dash ? 'charge' : 'touch'] || 0) + 1; p.knock(dx / d * (dash ? 17 : 10), dash ? 9 : 5, dz / d * (dash ? 17 : 10)); } }
    const g = e.art.group, k = clamp(b.t / 1.1, 0, 1), pop = k < 1 ? smooth(k) * (1 + Math.sin(k * Math.PI) * 0.25) : 1; g.position.copy(e.pos); g.rotation.y = e.yaw; g.scale.setScalar(Math.max(0.001, pop)); e.art.update?.(dt * slow, { speed: b.spd, phase: b.phase }); e.art.flash?.(e.flash * 0.6); updateBubble(b, dt);
  }

  // ---- pylons & shield ----------------------------------------------------------
  let pyGeo = null, pyMat = null, gemGeo = null, gemMat = null, bubGeo = null, bubMat = null;
  function pylonAssets() {
    if (pyGeo) return; const tex = pixelTexture(32, 64, (g, w, h, r) => { speckle(g, w, h, r, ['#e2b765', '#cf9f4e', '#f0cd84', '#b98a40'], 0.5, 2); g.fillStyle = '#1f6fb8'; g.fillRect(0, 6, w, 4); g.fillRect(0, h - 10, w, 5); g.fillStyle = '#17203a'; for (let y = 16; y < h - 14; y += 9) for (let x = 2; x < w; x += 8) { const k = r() * 4 | 0; if (k === 0) { g.fillRect(x, y, 5, 1); g.fillRect(x + 2, y, 1, 5); } else if (k === 1) { g.fillRect(x, y + 1, 5, 3); g.clearRect(x + 2, y + 2, 1, 1); } else if (k === 2) { g.fillRect(x, y, 1, 5); g.fillRect(x + 3, y, 1, 5); } else { g.fillRect(x, y + 4, 5, 1); g.fillRect(x + 1, y + 2, 3, 1); g.fillRect(x + 2, y, 1, 1); } } }, { seed: 3 });
    pyGeo = new THREE.CylinderGeometry(0.42, 0.95, 3.4, 4, 1).toNonIndexed(); pyGeo.translate(0, 1.7, 0); pyGeo.computeVertexNormals(); pyMat = new THREE.MeshLambertMaterial({ map: tex, flatShading: true, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 }); gemGeo = new THREE.OctahedronGeometry(0.55); gemMat = new THREE.MeshBasicMaterial({ color: 0x3ff2ff });
    bubGeo = new THREE.IcosahedronGeometry(1, 2); bubMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,e,p; void main(){ p=position; n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.0); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform float t; varying vec3 n,e,p; void main(){ float f=pow(1.0-abs(dot(n,e)),2.0); float h=step(0.82,fract(p.y*5.0-t*0.7)); gl_FragColor=vec4(mix(vec3(0.05,0.7,1.0),vec3(0.8,1.0,1.0),f),0.1+f*0.65+h*0.18); }' });
  }
  function spawnPylon(b, a) {
    pylonAssets(); const e = enemies.make(), r = 10.5, d = { name: 'Pylon', hp: 1, dmg: 0, speed: 0, radius: 0.95, height: 4.4, xp: 8, trait: 'static', look: 'obelisk' }; v.set(b.e.pos.x + Math.sin(a) * r, 0, b.e.pos.z + Math.cos(a) * r); inMap(v, 4);
    const g = new THREE.Group(), m = new THREE.Mesh(pyGeo, pyMat), gem = new THREE.Mesh(gemGeo, gemMat); m.castShadow = true; gem.position.y = 4.1; g.add(m, gem); g.rotation.y = a; const hp = b.e.maxHp * 0.035;
    Object.assign(e, { type: 'pylon', def: d, alive: true, elite: false, boss: false, ext: true, hp, maxHp: hp, radius: d.radius, height: d.height, mass: 99, trait: 'static', dmg: 0 }); e.pos.set(v.x, ground(v.x, v.z, b.e.pos.y + 6), v.z); g.position.copy(e.pos); game.scene.add(g); e.mesh = g; e.gem = gem;
    e.custom = (o, dt) => { const k = smooth(o.age / 0.5); g.scale.set(1, Math.max(0.01, k), 1); gem.rotation.y += dt * 2.4; gem.scale.setScalar(1 + o.flash * 0.6 + Math.sin(o.age * 5) * 0.08); m.position.x = o.flash > 0.2 ? Math.sin(o.age * 90) * 0.06 : 0; o.linkT = (o.linkT || 0) - dt; if (o.linkT <= 0 && B) { o.linkT = 0.22; v.set(o.pos.x, o.pos.y + 4.1, o.pos.z); v2.set(B.e.pos.x, B.e.pos.y + B.e.height * 0.55, B.e.pos.z); game.fx?.beam(v, v2, 0x3ff2ff, 0.12, 0.26); } };
    e.onDeath = () => { game.fx?.explosion?.(v.set(e.pos.x, e.pos.y + 2, e.pos.z), 4, 0x3ff2ff); game.fx?.burst(v, { color: 0xe2b765, count: 22, speed: 9, size: 0.35, life: 0.7, gravity: 16 }); game.shake(0.4); if (pylons.filter((q) => q.alive).length === 0 && B) { game.toast('Shield down!', '#5fe8ff'); B.wait = Math.max(B.wait, 0.4); } };
    enemies.add(e); pylons.push(e); boom(e.pos.x, e.pos.z, e.pos.y, 3, 0xf0c060, 0.2);
  }
  function freePylon(p) { p.alive = false; if (p.mesh) { game.scene.remove(p.mesh); p.mesh = null; } }
  function updateBubble(b, dt) { if (pylons.length) { if (!b.bubble) { pylonAssets(); b.bubble = new THREE.Mesh(bubGeo, bubMat); b.bubble.renderOrder = 4; game.scene.add(b.bubble); } b.bubble.position.set(b.e.pos.x, b.e.pos.y + b.e.height * 0.48, b.e.pos.z); b.bubble.scale.setScalar(b.e.height * 0.62 * (1 + b.e.flash * 0.04)); bubMat.uniforms.t.value += dt; } else dropBubble(b); }
  function dropBubble(b) { if (b.bubble) { game.scene.remove(b.bubble); b.bubble = null; } }
  return api;
}
