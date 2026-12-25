// Horde manager: pooled enemies, spatial hash, steering/AI by trait, statuses, knockback, instanced rendering.
import * as THREE from 'three';
import { ENEMIES } from '../data/ids.js';
import { clamp, damp, TAU, wrapAngle } from './util.js';
import { ATTACKS, AFFIXES } from './attacks.js';

export const HARD_CAP = 420; const CELL = 2.5, GRAV = 26, REUSE = 4;
const HOVER = { peeper: 1.25, djinnie: 0.7, ghost: 0.55 };
const STATUS = ['burn', 'freeze', 'slow', 'poison'];
const DEATHCOL = { goblin: 0x7ccf4a, shroom: 0xff6a5a, wolfling: 0xaab4c4, peeper: 0xf5e6f0, ent: 0xa9743c, scarab: 0x3fd8c0, mummy: 0xf2e2b8, cactus: 0x59c65a, djinnie: 0x59a8ff, golem: 0xe0b46a, skeleton: 0xf4f0dc, ghost: 0xd6e8ff, imp: 0xff5040, warlock: 0xa85cff, deathknight: 0x8a5cff };

export function createEnemies(game, scale, hazards, shots) {
  const list = [], dying = [], freeQ = [], batches = {}, counts = {}; let id = 0, frame = 0, half = 110, N = 0, head = new Int32Array(0), next = new Int32Array(1024), maxR = 1.2, bursts = 0, freezeT = 0, hashed = 0;
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), P = () => game.actors.player;
  const emit = (n, d) => game.events.emit(n, d);

  // --- hash -----------------------------------------------------------------
  function cellOf(x, z) { const cx = clamp((x + half) / CELL | 0, 0, N - 1), cz = clamp((z + half) / CELL | 0, 0, N - 1); return cz * N + cx; }
  function rebuild() {
    head.fill(-1); if (next.length < list.length + 64) next = new Int32Array(list.length * 2); maxR = 1.2; hashed = list.length;
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.radius > maxR) maxR = e.radius; const c = cellOf(e.pos.x, e.pos.z); next[i] = head[c]; head[c] = i; }
  }
  function insert(i) { if (!N) return; if (next.length <= i) { const n = new Int32Array(i * 2 + 64); n.set(next); next = n; } const e = list[i]; if (e.radius > maxR) maxR = e.radius; const c = cellOf(e.pos.x, e.pos.z); next[i] = head[c]; head[c] = i; hashed = Math.max(hashed, i + 1); }

  // --- pool -----------------------------------------------------------------
  const make = () => ({ id: 0, type: '', def: null, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, hp: 1, maxHp: 1, radius: 0.5, height: 1, scale: 1, elite: false, boss: false, alive: false, status: {}, _st: { burn: { t: 0, power: 0 }, freeze: { t: 0, power: 0 }, slow: { t: 0, power: 0 }, poison: { t: 0, power: 0 } },
    dmg: 1, speed: 1, mass: 1, trait: '', ext: false, age: 0, phase: 0, flash: 0, kx: 0, kz: 0, vy: 0, air: false, climb: 0, atkCd: 0, state: 0, st: 0, cd: 0, dx: 0, dz: 0, off: 0, side: 1, sideT: 0, chkT: 0, cx: 0, cz: 0, tick: 0, dieT: 0, freedAt: -99, wob: 0, slow: 1, still: false, art: null, squash: 1, mult: 1, custom: null, affixes: null, ward: false, wardOff: 0, atk: null, hits: 0, struck: false, flare: 0, stg: 0, kicked: -1, sumT: 0, hopT: 0, wind: 1, filter: null, lethal: null, rush: 1, quick: 1, tx: 0, tz: 0, small: 1, sup: 0, supT: 0, lvl: 0, under: null, clT: 0 });
  function get(ext) { if (!ext && freeQ.length && game.time - freeQ[0].freedAt > REUSE) return freeQ.shift(); return make(); }

  const api = {
    list, boss: null, dying, batches, counts,
    spawn(type, pos, o = {}) { return spawn(type, pos.x, pos.y, pos.z, o, true); },
    spawnPack(n, type, c, o = {}) { const r = []; for (let i = 0; i < n; i++) { const a = i * 2.4, d = 1.2 + Math.sqrt(i) * 1.3; v.set(c.x + Math.sin(a) * d, c.y, c.z + Math.cos(a) * d); clampPos(v, 2); game.world.collide(v, 0.6, 1.5); const e = spawn(type, v.x, v.y + 1, v.z, o, true); if (e) r.push(e); } return r; },
    spawnBoss: null, // set by bosses.js
    query(x, z, r, out = []) {
      out.length = 0; if (!N) return out; const R = r + maxR, x0 = clamp((x - R + half) / CELL | 0, 0, N - 1), x1 = clamp((x + R + half) / CELL | 0, 0, N - 1), z0 = clamp((z - R + half) / CELL | 0, 0, N - 1), z1 = clamp((z + R + half) / CELL | 0, 0, N - 1);
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) for (let i = head[cz * N + cx]; i >= 0; i = next[i]) { const e = list[i]; if (!e || !e.alive) continue; const dx = e.pos.x - x, dz = e.pos.z - z, q = r + e.radius; if (dx * dx + dz * dz < q * q) out.push(e); }
      return out;
    },
    nearest(p, max = 40, skip) { let b = null, bd = max; for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.alive) continue; const dx = e.pos.x - p.x, dz = e.pos.z - p.z, q = bd + e.radius; if (dx > q || dx < -q || dz > q || dz < -q) continue; const dy = e.pos.y - p.y, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (e.boss ? e.radius : 0); if (d < bd && !(skip && skip.has(e))) { bd = d; b = e; } } return b; },
    damage(e, amount, o) {
      if (!e || !e.alive || !(amount > 0)) return 0; if (e.immune) { if (e.immune > 0 && game.time - (e.immTxt || 0) > 0.6) { e.immTxt = game.time; game.fx?.text(v.set(e.pos.x, e.pos.y + e.height, e.pos.z), 'NOPE', { color: '#9fe8ff', size: 1 }); } return 0; }
      const src = o?.source;
      if (e.ward && e.wardOff <= 0 && src !== 'burn' && src !== 'poison' && src !== 'slide' && src !== 'hazard') { const p = P().pos, dx = p.x - e.pos.x, dz = p.z - e.pos.z, l = Math.hypot(dx, dz) || 1; if ((dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw)) / l > 0.3) { amount *= 0.1; if (game.time - (e.immTxt || 0) > 0.8) { e.immTxt = game.time; game.fx?.text(v.set(e.pos.x, e.pos.y + e.height, e.pos.z), 'WARDED', { color: '#d8c9a4', size: 0.8 }); } } }
      if (e.filter) amount = e.filter(amount, o); if (!(amount > 0)) return 0;
      const dealt = Math.min(amount, e.hp); e.hp -= amount; e.flash = src === 'burn' || src === 'poison' || src === 'aura' ? Math.max(e.flash, 0.35) : 1;
      if (o && !e.boss && e.mass < 90) { const m = 1 / e.mass; e.kx = clamp(e.kx + (o.kx || 0) * m, -24, 24); e.kz = clamp(e.kz + (o.kz || 0) * m, -24, 24); if (o.ky) { e.vy = Math.min(16, Math.max(e.vy, 0) + o.ky * m); if (e.vy > 1) e.air = true; } if (e.state === 1 && e.mass < 2 && Math.abs(e.kx) + Math.abs(e.kz) > 9) { e.state = 3; e.st = 0.35; e.flare = 0; } }
      emit('enemy:damaged', { enemy: e, amount, crit: !!o?.crit, source: src, mega: !!o?.mega });
      if (e.hp <= 0 && e.alive && !e.lethal?.()) kill(e, src); return dealt;
    },
    applyStatus(e, k, dur, power = 1) {
      if (!e || !e.alive || e.immune || !(dur > 0)) return; const s = e._st?.[k]; if (!s) return;
      if (k === 'freeze') { if (e.boss) return; if (e.elite) dur *= 0.5; if (e.mass >= 90) return; }
      if (k === 'poison') s.power = s.t > 0 ? Math.min(s.power + power * 0.6, power * 5) : power; else s.power = s.t > 0 ? Math.max(s.power, power) : power;
      s.t = Math.max(s.t, dur); e.status[k] = s;
    },
    freezeAll(sec) { for (const e of list) if (e.alive) api.applyStatus(e, 'freeze', sec, 1); freezeT = sec; },
    killAll(source, xp = true) { for (const e of list) if (e.alive && !e.boss) api.damage(e, e.hp + 1, { source }); },
    frozen: () => freezeT > 0, slideHit, tokens: { melee: 4, ranged: 2 },
  };

  function clampPos(p, m = 1.5) { const b = half - m; p.x = clamp(p.x, -b, b); p.z = clamp(p.z, -b, b); }
  function spawn(type, x, y, z, o, ext) {
    const d = ENEMIES[type]; if (!d || list.length >= HARD_CAP) return null; const e = get(ext); init(e, type, d, o || {}, ext);
    const g = game.world.groundAt(x, z, Number.isFinite(y) ? y + 1.5 : Infinity); e.pos.set(x, Number.isFinite(g) ? g : y || 0, z); clampPos(e.pos); if (e.trait === 'flying') e.pos.y += HOVER[type] ?? 1;
    e.cx = x; e.cz = z; const p = P().pos; e.yaw = Math.atan2(p.x - x, p.z - z); list.push(e); insert(list.length - 1);
    if (e.elite) { emit('elite:spawn', { enemy: e, affixes: e.affixes }); game.fx?.ring(e.pos, 4, 0xff4a1a, 0.8); }
    return e;
  }
  function init(e, type, d, o, ext) {
    const elite = !!o.elite; e.id = ++id; e.type = type; e.def = d; e.ext = ext; e.trait = d.trait; e.elite = elite; e.boss = false; e.alive = true; e.immune = 0; e.shieldMul = 0; e.custom = null; e.art = null;
    const A = e.atk = ATTACKS[type]; e.scale = (elite ? 1.7 : 0.94 + Math.random() * 0.14) * (o.scale || 1); e.radius = d.radius * (elite ? 1.7 : 1) * (o.scale || 1); e.height = d.height * e.scale;
    e.hp = e.maxHp = d.hp * scale.hp * (elite ? 13 : 1) * (o.hpMul || 1); e.dmg = A.dmg * scale.dmg * (elite ? 1.4 : 1) * (o.dmgMul || 1); e.speed = d.speed * scale.speed * (elite ? 1.02 : 0.92 + Math.random() * 0.18) * (o.speedMul || 1);
    e.mass = (d.trait === 'tank' ? 4 : d.trait === 'fast' ? 0.85 : 1) * (elite ? 4 : 1); e.vel.set(0, 0, 0); e.age = 0; e.phase = Math.random() * 10; e.flash = 0; e.kx = e.kz = e.vy = 0; e.air = false; e.climb = 0; e.atkCd = 0.2; e.state = 0; e.st = 0; e.cd = 0.4 + Math.random() * 1.2; e.off = (Math.random() - 0.5) * 2; e.side = Math.random() < 0.5 ? -1 : 1; e.sideT = 0; e.chkT = 0.6 + Math.random() * 0.5; e.tick = 0; e.wob = Math.random() * TAU; e.slow = 1; e.still = false; e.squash = 1; e.dieT = 0; e.mult = o.xpMul || 1; e.keep = !!o.keep; e.affixes = null; e.ward = false; e.wardOff = 0; e.flare = 0; e.stg = 0; e.kicked = -1; e.struck = false; e.hits = 0; e.rush = 0.8 + Math.random() * 0.5; e.quick = 1; e.sumT = 4; e.filter = e.lethal = null; e.small = o.scale || 1; e.supT = 0; e.lvl = 0; e.under = null; e.clT = 0;
    if (o.affixes || (elite && api.rollAffixes)) affix(e, o.affixes || api.rollAffixes());
    for (const k of STATUS) { e._st[k].t = 0; e._st[k].power = 0; e.status[k] = undefined; }
  }
  function affix(e, list) { e.affixes = list; e.bare = list.filter((a) => a !== 'warded'); for (const a of list) if (a === 'swift') { e.speed *= 1.45; e.quick = 0.8; } else if (a === 'warded') e.ward = true; else if (a === 'summoner') e.sumT = 3; }
  function afterDeath(e) { // affixes that outlive their owner
    if (e.affixes.includes('volatile')) hazards.circle({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 1, r: e.elite ? 5 : 2.6, delay: 1, dmg: e.dmg * 1.1, tag: 'volatile', onHit: slamFx });
    if (e.affixes.includes('splitting')) for (let i = 0; i < 4 && list.length < HARD_CAP; i++) { const a = i / 4 * TAU + 0.4, c = spawn(e.type, e.pos.x + Math.sin(a) * 1.4, e.pos.y, e.pos.z + Math.cos(a) * 1.4, { scale: 1.12, hpMul: 1.6, speedMul: 1.15 }, false); if (c) { c.kx = Math.sin(a) * 11; c.kz = Math.cos(a) * 11; c.vy = 7; c.air = true; c.cd = 1; } }
  }
  // the player's slide runs through bodies
  function slideHit(no, speed) {
    const p = P(), n0 = hitBuf.length = 0; api.query(p.pos.x, p.pos.z, p.radius + 0.6, hitBuf); let n = n0; const run = game.run, base = 12 * (1 + 0.04 * (run.level - 1)) * clamp(speed / 17, 0.65, 1.8) * game.stats.get('damage');
    const l = Math.hypot(p.vel.x, p.vel.z) || 1, fx = p.vel.x / l, fz = p.vel.z / l;
    for (const e of hitBuf) {
      if (e.kicked === no || !e.alive || p.pos.y > e.pos.y + e.height || p.pos.y + 1 < e.pos.y - 0.3) continue; e.kicked = no; n++;
      if (e.ward) e.wardOff = 4; const s = Math.sign((e.pos.x - p.pos.x) * fz - (e.pos.z - p.pos.z) * fx) || 1;
      if (e.boss) { game.actors.bosses.addStagger(0.06, 'kick'); api.damage(e, base, { source: 'slide' }); continue; } if (e.custom) { api.damage(e, base * 2, { source: 'slide' }); continue; }
      if (e.mass < 2) { e.state = 4; e.st = 0.75; e.flare = 0; api.damage(e, base, { source: 'slide', kx: (fx * 0.8 + fz * s * 0.6) * 17, kz: (fz * 0.8 - fx * s * 0.6) * 17, ky: 9 }); }
      else { e.stg += e.elite ? 0.34 : 0.5; if (e.stg >= 1) { e.stg = 0; e.state = 4; e.st = 1.8; e.flare = 0; hazards.cancel(e); game.fx?.text(v.set(e.pos.x, e.pos.y + e.height, e.pos.z), 'BROKEN', { color: '#f4ead2', size: 1 }); } api.damage(e, base * 1.5, { source: 'slide' }); }
    }
    if (n) { emit('player:kick', { count: n }); game.hitstop(0.035); game.shake(0.12); }
  }
  const hitBuf = [];
  function kill(e, source) {
    e.alive = false; e.hp = 0; e.dieT = 0; const run = game.run; if (run) run.kills++; e.flare = 0;
    if (bursts < 9 && !e.boss) { bursts++; game.fx?.burst(v.set(e.pos.x, e.pos.y + e.height * 0.5, e.pos.z), { color: DEATHCOL[e.type] ?? 0xffffff, count: e.elite ? 26 : 5, speed: e.elite ? 9 : 5, size: e.elite ? 0.32 : 0.2, life: 0.5, gravity: 14 }); }
    if (e.elite) { game.shake(0.35); game.hitstop(0.05); game.fx?.ring(e.pos, 6, 0xffc02e, 0.5); }
    if (e.boss) run.bossDead = true;
    const sp = Math.hypot(e.kx, e.kz); if (!e.boss) { const p = P().pos, dx = e.pos.x - p.x, dz = e.pos.z - p.z, l = Math.hypot(dx, dz) || 1; if (sp < 5) { e.kx = dx / l * 7; e.kz = dz / l * 7; } e.vy = Math.max(e.vy, 4 + Math.random() * 3); }
    emit('enemy:killed', { enemy: e, pos: e.pos, source });
    if (e.boss) { if (api.boss === e) api.boss = null; e.onDeath?.(source); emit('boss:dead', { boss: e }); } else if (e.custom) e.onDeath?.(source); else if (e.affixes) afterDeath(e);
  }
  function batch(type) { let b = batches[type]; if (!b) { b = batches[type] = game.art.createEnemyBatch(type, HARD_CAP); game.scene.add(b.object); } else if (b.object.parent !== game.scene) game.scene.add(b.object); return b; }
  api.warm = (types) => { for (const t of types) { batch(t).commit(0); batches[t].object.visible = false; } };

  // --- AI -------------------------------------------------------------------
  // states: 0 hunt/encircle, 1 wind-up, 2 commit, 3 recover, 4 stunned
  let px = 0, py = 0, pz = 0, pvx = 0, pvz = 0, ph = 1.7, usedM = 0, usedR = 0, lastStart = 0;
  const predict = (t) => { v2.set(px + pvx * t, py, pz + pvz * t); return v2; };
  const strikes = (e, reach) => { const p = P(), dx = px - e.pos.x, dz = pz - e.pos.z, r = e.radius + p.radius + reach; return dx * dx + dz * dz < r * r && py < e.pos.y + e.height + 0.15 && py + ph > e.pos.y - 0.1; };
  function wind(e, t) { e.state = 1; e.wind = e.st = t * e.quick; e.struck = false; }
  function begin(e, A) {
    e.hits = (A.hits || 1) + (e.elite && A.kind === 'lunge' ? 1 : 0); lastStart = game.time; wind(e, A.wind); const big = e.elite ? 1.35 : 1;
    if (A.kind === 'slam') hazards.circle({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 1, r: A.r * big, delay: e.st, dmg: e.dmg, src: e, needSrc: true, top: 1.25, tag: 'slam', onHit: A.wave ? slamWave : slamFx });
    else if (A.kind === 'sweep') { const y = Math.atan2(px - e.pos.x, pz - e.pos.z); e.yaw = y; hazards.circle({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 1, r: A.r * big, a0: y - A.arc, a1: y + A.arc, delay: e.st, dmg: e.dmg, src: e, needSrc: true, top: 2.6, tag: 'sweep' }); }
    else if (A.kind === 'blink') { const a = Math.hypot(pvx, pvz) > 3 ? Math.atan2(pvx, pvz) + (Math.random() - 0.5) * 0.7 : Math.random() * TAU, q = 2 + Math.hypot(pvx, pvz) * 0.35, x = px + Math.sin(a) * q, z = pz + Math.cos(a) * q; game.fx?.burst(e.pos, { color: 0x9aa4b8, count: 6, speed: 3, size: 0.25, life: 0.4, gravity: -2 }); e.pos.set(x, game.world.groundAt(x, z, py + 2) + (HOVER[e.type] || 0.5), z); clampPos(e.pos); e.age = 0.01; hazards.circle({ x: e.pos.x, z: e.pos.z, y: py + 1, r: A.r * big, delay: e.st, dmg: e.dmg, src: e, needSrc: true, top: 1.6, tag: 'blink' }); }
  }
  function commit(e, A) {
    e.state = 2; e.flare = 0; e.struck = false; const k = A.kind;
    if (k === 'lunge' || k === 'dive') { const q = predict((A.lead ?? 0.35) * Math.min(0.6, Math.hypot(px - e.pos.x, pz - e.pos.z) / A.v)), dx = q.x - e.pos.x, dz = q.z - e.pos.z, l = Math.hypot(dx, dz) || 1; e.dx = dx / l; e.dz = dz / l; e.st = A.dur; if (k === 'lunge' && (A.hop || py > e.pos.y + 0.9)) { e.vy = Math.max(A.hop || 0, py > e.pos.y + 0.9 ? Math.sqrt(2 * GRAV * Math.min(5, py - e.pos.y + 0.5)) : 0); e.air = true; } }
    else if (k === 'leap') { const q = predict(0.4); let dx = q.x - e.pos.x, dz = q.z - e.pos.z; const l = Math.hypot(dx, dz), m = Math.min(1, 9 / (l || 1)); dx *= m; dz *= m; e.st = A.dur; e.dx = dx / A.dur; e.dz = dz / A.dur; const gy = game.world.groundAt(e.pos.x + dx, e.pos.z + dz, Math.max(py, e.pos.y) + 1); e.vy = GRAV * A.dur / 2 + clamp(gy - e.pos.y, -4, 6) / A.dur; e.air = true; hazards.circle({ x: e.pos.x + dx, z: e.pos.z + dz, y: gy + 1, r: A.r * (e.elite ? 1.5 : 1), delay: A.dur, dmg: e.dmg, src: e, needSrc: true, top: 1.2, tag: 'leap', onHit: slamFx }); }
    else if (k === 'shoot') { e.st = 0; e.hits = A.n + (e.elite ? 2 : 0) + (scale.volley || 0); }
    else if (k === 'sweep' && A.then && e.hits > 0) { e.hits = 0; wind(e, A.then.wind); hazards.circle({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 1, r: A.then.r * (e.elite ? 1.35 : 1), delay: e.st, dmg: e.dmg, src: e, needSrc: true, top: 1.25, tag: 'slam', onHit: slamFx }); e.hits = -1; }
    else recover(e, A);
  }
  function recover(e, A) { e.state = 3; e.st = A.rec * e.quick; e.cd = A.cd * (0.75 + Math.random() * 0.6) * e.quick; e.flare = 0; }
  function think(e, dt, d, ux, uz) { // -> e.vel.x/z wish velocity
    const A = e.atk, sp = e.speed * e.slow, trait = e.trait, fly = trait === 'flying', ranged = A.kind === 'shoot'; let wx = ux, wz = uz, s = sp; e.still = false; const hs = dt * e.slow; e.cd -= hs;
    if (e.wardOff > 0) e.wardOff -= dt;
    let ty = 0; if (fly) { const g = game.world.groundAt(e.pos.x, e.pos.z, Math.max(e.pos.y, py) + 1); ty = Math.max(g + (HOVER[e.type] ?? 1) + Math.sin(e.age * 3.1 + e.wob) * 0.25, d < 14 ? py + 0.9 : -1e9); if (e.pos.y < g + 0.2) e.pos.y = g + 0.2; }
    if (e.state === 1) {
      e.st -= hs; e.still = true; s = 0; e.flare = 1 - clamp(e.st / e.wind, 0, 1); if (A.kind === 'slam') e.squash = 1 + 0.12 * e.flare; if (fly && A.kind === 'dive') ty += 1.6; if (e.st <= 0) { e.squash = 1; commit(e, A); }
    } else if (e.state === 2) {
      e.st -= dt;
      if (A.kind === 'lunge' || A.kind === 'dive') {
        s = A.v * (e.elite ? 1.1 : 1); wx = e.dx; wz = e.dz; if (fly) ty = py + 0.35; if (!e.struck && strikes(e, 0.28)) { e.struck = true; if (P().damage(e.dmg, e) > 0) { P().knock(e.dx * 5, e.mass > 2 ? 4 : 0, e.dz * 5); e.st = Math.min(e.st, 0.08); } }
        if (e.st <= 0) { if (--e.hits > 0 && d < 7) wind(e, A.gap || 0.4); else recover(e, A); }
      } else if (A.kind === 'leap') { s = 0; e.vel.x = e.dx; e.vel.z = e.dz; if (e.st <= 0) { e.vel.x = e.vel.z = 0; recover(e, A); } return; }
      else if (A.kind === 'shoot') { s = 0; e.still = true; if (e.st <= 0) { e.st = A.every; const i = e.hits--; shots.aimed(A.shot, e.pos, e.height * 0.62, A.v, (Math.random() - 0.5) * 0.05 + (A.shot === 'hex' ? ((i % 3) - 1) * 0.13 : 0), { dmg: e.dmg, src: e, lead: i % 3 === 0 ? 0.25 : 1, life: 2.6, home: A.home || 0, scale: e.elite ? 1.5 : 1.15, tag: 'shot' }); emit('enemy:shoot', { enemy: e }); if (e.hits <= 0) recover(e, A); } }
      else recover(e, A);
    } else if (e.state === 3) { e.st -= hs; s = sp * 0.25; if (e.st <= 0) e.state = 0; }
    else if (e.state === 4) { e.st -= dt; s = 0; e.still = true; if (e.st <= 0) { e.state = 0; e.cd = 0.3; } }
    else {
      const near = d < A.range && d > (A.min || 0) * 0.6, tall = ranged || A.kind === 'blink' || fly || Math.abs(py - e.pos.y) < (A.kind === 'leap' ? 5.5 : A.kind === 'slam' || A.kind === 'sweep' ? 2.4 : 4.5);
      const T = api.tokens, free = e.elite || (ranged ? usedR < T.ranged : usedM < T.melee);
      if (near && tall && e.cd <= 0 && free && e.age > 0.7 && game.time - lastStart > (T.gap || 0.2)) { begin(e, A); if (ranged) usedR++; else usedM += A.heavy || 1; s = 0; e.still = true; }
      else if (ranged) { if (d < 9) { wx = -ux - uz * e.side * 0.6; wz = -uz + ux * e.side * 0.6; s = sp * 1.15; } else if (d < 16) { wx = -uz * e.side; wz = ux * e.side; s = sp * 0.7; } }
      else if (d < 8 && (e.cd > 0.25 || !free)) { // hold a shifting ring just outside reach, closing the gaps
        const ring = e.radius + 2.5 + (e.id % 7) * 0.62, q = clamp((d - ring) / 1.2, -1, 1); wx = ux * q - uz * e.side * 0.75; wz = uz * q + ux * e.side * 0.75; s = sp * (Math.abs(q) > 0.6 ? 1.1 : 0.62);
      } else if (d > 5) { // run to where the player is going, spread out
        const t = clamp(d / (sp + 9), 0, 1.5) * e.rush, qx = px + pvx * t - e.pos.x, qz = pz + pvz * t - e.pos.z, l = Math.hypot(qx, qz) || 1, k = e.off * clamp((d - 4) / 14, 0, 0.6); wx = qx / l - qz / l * k; wz = qz / l + qx / l * k; s = d > 11 ? Math.max(sp, Math.min(trait === 'tank' ? 7 : 11, sp * 2) * e.slow) : sp; // the pack catches up when it is out of reach
      }
      if (e.affixes && e.sumT > -1 && e.affixes.includes('summoner')) { e.sumT -= dt; e.flare = Math.max(e.flare, e.sumT < 0.8 ? 0.7 : 0); if (e.sumT <= 0) { e.sumT = 8; e.flare = 0; for (let i = 0; i < 3 && list.length < HARD_CAP - 60; i++) { const a = i * 2.1 + e.age; spawn(e.type, e.pos.x + Math.sin(a) * 2.2, e.pos.y + 1, e.pos.z + Math.cos(a) * 2.2, null, false); } } }
    }
    if (fly) e.vy = clamp((ty - e.pos.y) * 5, -10, 8) * e.slow;
    if (d < e.radius + 0.55 && e.state !== 2) s = Math.min(s, 0.5);
    if (e.sideT > 0 && e.state === 0) { e.sideT -= dt; const c = 0.35, q = e.side * 0.94, x = wx * c - wz * q; wz = wz * c + wx * q; wx = x; }
    const l = Math.hypot(wx, wz) || 1, r = e.state === 2 ? 1 : damp(8, dt); e.vel.x += (wx / l * s - e.vel.x) * r; e.vel.z += (wz / l * s - e.vel.z) * r;
  }
  function slamWave(h) { slamFx(h); hazards.wave({ x: h.x, z: h.z, y: h.y + 1, r0: h.r * 0.7, r1: h.r + 8, speed: 11, dmg: h.dmg * 0.5, src: h.src, height: 0.85, width: 1.3, tag: 'wave' }); }
  function slamFx(h) { game.fx?.ring(v2.set(h.x, h.y - 0.9, h.z), h.r, 0xffb060, 0.35); game.fx?.burst(v2, { color: 0xc9a06a, count: 10, speed: 6, size: 0.28, life: 0.45, gravity: 12 }); const p = P().pos, d = Math.hypot(p.x - h.x, p.z - h.z); if (d < 14) game.shake(0.22 * (1 - d / 14)); const s = h.src; if (!s || s.elite || s.mass >= 4) game.world.quake?.(h.x, h.z, h.r + 0.6, !s || s.elite ? 8 : 5); }

  function moveGround(e, dt, d) {
    const w = game.world, near = d < 14, rd = e.supT > 0 && e.under ? 0.55 : 0, mx = (e.vel.x + e.kx + (rd && e.under.vel.x * rd)) * dt, mz = (e.vel.z + e.kz + (rd && e.under.vel.z * rd)) * dt, step = Math.hypot(mx, mz); let nx = e.pos.x + mx, nz = e.pos.z + mz;
    let g = w.groundAt(nx, nz, e.pos.y + 0.4); if (!Number.isFinite(g)) g = e.pos.y;
    if (e.supT > 0) { e.supT -= dt; if (e.sup > g && e.sup < e.pos.y + 0.7) g = e.sup; } else e.lvl = 0; let y = e.pos.y; const rise = g - y, cl = (e.trait === 'fast' ? 6 : e.trait === 'tank' ? 3.6 : 5) * e.slow; if (e.climb > 0) e.climb -= dt;
    if (e.clT > 0) { // hand over hand up the back in front
      e.clT -= dt; y += 5.4 * e.slow * dt; e.vy = 1.5; e.air = true; if (y < g) y = g;
    } else if (rise > 0.9 && rise > step * 2) { // cliff face: scramble up slowly
      nx = e.pos.x + mx * 0.12; nz = e.pos.z + mz * 0.12; y += cl * dt; e.vy = 0; e.climb = 0.12; e.air = true;
    } else if (e.air) {
      if (e.climb <= 0) { e.vy -= GRAV * dt; y += e.vy * dt; } if (y <= g && e.vy <= 0.01) { y = g; e.air = false; e.vy = 0; } else if (y < g) y = Math.min(g, y + 9 * dt);
    } else if (y - g > 0.55) { e.air = true; e.vy = 0; } else y += clamp(g - y, -1, (5 + e.speed) * dt);
    e.pos.set(nx, y, nz);
    if (near || ((frame + e.id) & 1)) {
      if (w.collide(e.pos, Math.min(e.radius, 0.9), e.height)) {
        w.shove?.(e.vel.x, e.vel.z, dt * (near ? 1 : 2) * (e.elite ? 22 : e.mass >= 4 ? 9 : 1.5) * (e.state === 2 ? 3 : 1));
        const dx = px - nx, dz = pz - nz, l = Math.hypot(dx, dz) || 1;
        if (py > y + 0.8 || e.climb > 0) { // is there a ledge ahead we can scramble onto?
          const r = e.radius + 0.7, top = w.groundAt(nx + dx / l * r, nz + dz / l * r, Math.max(py, y) + 0.5); if (top > y + 0.5) { e.pos.y += cl * dt * (near ? 1 : 2); e.climb = 0.12 + e.radius / Math.max(1, e.speed) * 0.9; e.air = true; e.vy = 0; }
        }
      }
    } 
    clampPos(e.pos, 0.8);
    // hop at a player standing on something just above
    if (!e.air && d < 4.2 && py > e.pos.y + 1.1 && py < e.pos.y + 7 && e.hopT <= 0 && e.state === 0 && e.mass < 12) { e.vy = Math.sqrt(2 * GRAV * Math.min(5.2, py - e.pos.y + 0.8)); e.air = true; e.hopT = 1.4 + Math.random() * 0.8; }
    e.hopT -= dt;
    // stuck -> sidestep
    e.chkT -= dt; if (e.chkT <= 0) { const m = Math.hypot(e.pos.x - e.cx, e.pos.z - e.cz), wish = Math.hypot(e.vel.x, e.vel.z) * 0.7; if (d > 3.5 && wish > 0.6 && m < wish * 0.35 && e.climb <= 0) { e.sideT = 0.7 + Math.random() * 0.6; if (Math.random() < 0.4) e.side = -e.side; if (!e.air) { e.vy = 7; e.air = true; } } e.cx = e.pos.x; e.cz = e.pos.z; e.chkT = 0.7; }
  }
  function separate(e, i, dt) {
    const x = e.pos.x, z = e.pos.z, cx = clamp((x + half) / CELL | 0, 0, N - 1), cz = clamp((z + half) / CELL | 0, 0, N - 1), fly = e.trait === 'flying', climber = !fly && e.mass < 2 && !e.elite && e.id % 6 < 5 && e.state === 0 && e.slow > 0 && e.clT <= 0; let ax = 0, az = 0, n = 0, sup = -1e9, lvl = 0, un = null, wall = null, press = 0;
    const x0 = ((x + half) / CELL - cx) < 0.5 ? Math.max(0, cx - 1) : cx, z0 = ((z + half) / CELL - cz) < 0.5 ? Math.max(0, cz - 1) : cz, x1 = Math.min(N - 1, x0 + 1), z1 = Math.min(N - 1, z0 + 1);
    for (let c = z0; c <= z1; c++) for (let b = x0; b <= x1; b++) for (let j = head[c * N + b]; j >= 0; j = next[j]) {
      if (j === i) continue; const o = list[j]; if (!o.alive || (o.trait === 'flying') !== fly) continue; const dx = x - o.pos.x, dz = z - o.pos.z, r = (e.radius + o.radius) * (fly ? 1.5 : 0.92), q = dx * dx + dz * dz; if (q >= r * r) continue; const dy = e.pos.y - o.pos.y;
      if (!fly) { if (dy > o.height * 0.5) { const t = o.pos.y + o.height * 0.78; if (t > sup && t < e.pos.y + 0.6 && q < (o.radius + e.radius * 0.35) ** 2) { sup = t; lvl = o.lvl + 1; un = o; } continue; } if (dy < -e.height * 0.5) continue; if (climber) { if (dx * (px - x) + dz * (pz - z) < 0) { press++; if (!wall || o.lvl < wall.lvl) wall = o; } } } else if (Math.abs(dy) > 1.6) continue;
      const l = Math.sqrt(q) || 0.01, k = (r - l) / l * (o.mass / (o.mass + e.mass)); ax += (dx || (i & 1 ? 0.01 : -0.01)) * k; az += (dz || 0.005) * k; if (++n > 12) break;
    }
    if (n) apply(e, ax, az, dt);
    if (un) { e.sup = sup; e.supT = 0.12; e.lvl = lvl; e.under = un; }
    // boxed in behind a crowd, or the food is upstairs: go over the top
    if (wall && wall.lvl < (py > e.pos.y + 1 ? 4 : 2) && (py > e.pos.y + 1 || (press && n > 1)) && game.time > (e.nextCl || 0)) { e.nextCl = game.time + 0.35 + (e.id % 4) * 0.2; e.clT = (wall.pos.y + wall.height * 0.86 - e.pos.y) / 5.4; e.under = wall; }
  }
  function apply(e, ax, az, dt) { const m = 9 * dt, l = Math.hypot(ax, az), k = l > m ? m / l : 1; e.pos.x += ax * k; e.pos.z += az * k; }

  function statuses(e, dt) {
    const S = e._st; let slow = 1; if (S.slow.t > 0) { S.slow.t -= dt; slow = 1 - clamp(S.slow.power, 0, 0.8); if (S.slow.t <= 0) e.status.slow = undefined; }
    if (S.freeze.t > 0) { S.freeze.t -= dt; slow = 0; if (S.freeze.t <= 0) e.status.freeze = undefined; }
    e.slow = slow;
    if (S.burn.t > 0 || S.poison.t > 0) {
      const was = e.tick; e.tick += dt; if (e.tick >= 0.5) { e.tick -= 0.5; if (S.burn.t > 0) api.damage(e, S.burn.power * 0.5, { source: 'burn' }); if (e.alive && S.poison.t > 0) api.damage(e, S.poison.power * 0.5, { source: 'poison' }); }
      if (S.burn.t > 0 && (S.burn.t -= dt) <= 0) e.status.burn = undefined; if (S.poison.t > 0 && (S.poison.t -= dt) <= 0) e.status.poison = undefined;
    }
  }
  api.statuses = statuses;

  api.update = (dt) => {
    frame++; bursts = 0; freezeT = Math.max(0, freezeT - dt); const p = P(); px = p.pos.x; py = p.pos.y; pz = p.pos.z; pvx = p.vel.x; pvz = p.vel.z; ph = p.height; usedM = usedR = 0; for (const e of list) if (e.alive && !e.elite && e.atk && (e.state === 1 || e.state === 2)) { if (e.atk.kind === 'shoot') usedR++; else usedM += e.atk.heavy || 1; }
    flareN = 0;
    let n = 0; for (let i = 0; i < list.length; i++) { const e = list[i]; if (e.alive) list[n++] = e; else if (!e.boss && !e.custom) dying.push(e); } list.length = n;
    rebuild(); for (const k in counts) counts[k] = 0;
    const m = list.length; // things spawned by DoT kills during the loop wait a frame
    for (let i = 0; i < m; i++) {
      const e = list[i]; if (!e.alive) continue; e.age += dt; if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 7); statuses(e, dt); if (!e.alive || e.boss) continue;
      if (e.custom) { e.custom(e, dt); continue; }
      const dx = px - e.pos.x, dz = pz - e.pos.z, d = Math.hypot(dx, dz) || 0.001;
      if (d > 55 && !e.keep) { if (!e.elite || d > 75) { api.recycle(e); continue; } }
      if (e.slow > 0 && !p.dead) { if (d < 26 || ((frame + e.id) & 3) === 0) think(e, d < 26 ? dt : dt * 4, d, dx / d, dz / d); } else if (e.slow <= 0) { e.vel.x = e.vel.z = 0; if (e.trait === 'flying') e.vy = 0; } else { if (p.dead && !e.air && e.trait !== 'flying' && d < 16 && Math.sin(e.age * 5 + e.wob) > 0.93) { e.vy = 4.5 + (e.id % 3); e.air = true; } const a = e.wob + e.age * 0.6; e.vel.x += (Math.sin(a) * 1.2 - e.vel.x) * dt * 3; e.vel.z += (Math.cos(a) * 1.2 - e.vel.z) * dt * 3; if (e.trait === 'flying') e.vy = 0; }
      if (e.kx || e.kz) { const f = Math.exp(-(e.air ? 2.6 : 7) * dt); e.kx *= f; e.kz *= f; if (Math.abs(e.kx) + Math.abs(e.kz) < 0.2) e.kx = e.kz = 0; }
      if (e.trait === 'flying') { e.pos.x += (e.vel.x + e.kx) * dt; e.pos.z += (e.vel.z + e.kz) * dt; e.pos.y += e.vy * dt; clampPos(e.pos, 0.8); } else moveGround(e, dt, d);
      if (d < 30 ? ((frame + i) & 1) === 0 : ((frame + i) & 7) === 0) separate(e, i, dt * 2);
      // contact
      const reach = e.radius + p.radius + 0.1; if (d < reach && !p.dead && !(p.sliding && e.mass < 2)) { const o = reach - 0.2 - d; if (o > 0) { e.pos.x -= dx / d * Math.min(o, 6 * dt); e.pos.z -= dz / d * Math.min(o, 6 * dt); } }
      if (e.slow > 0) { const ty = e.state === 2 && e.dx * e.dx + e.dz * e.dz > 0.1 ? Math.atan2(e.dx, e.dz) : e.state === 4 || (e.state === 1 && e.atk.kind === 'sweep') ? e.yaw : d < 6 || e.trait === 'ranged' || e.still ? Math.atan2(dx, dz) : Math.atan2(e.vel.x, e.vel.z); e.yaw += wrapAngle(ty - e.yaw) * damp(e.ward ? 3.2 : 9, dt); const mv = Math.hypot(e.vel.x, e.vel.z) / e.def.speed; e.phase += dt * (e.trait === 'flying' ? 1 : e.still ? 0.35 : clamp(0.35 + mv * 0.75, 0.35, 1.7)); }
      draw(e, 1);
    }
    for (let i = dying.length - 1; i >= 0; i--) { const e = dying[i]; e.dieT += dt; const k = e.dieT / 0.32; if (k >= 1) { dying[i] = dying[dying.length - 1]; dying.pop(); if (!e.ext) { e.freedAt = game.time; freeQ.push(e); } continue; } e.vy -= GRAV * dt; e.pos.x += e.kx * dt; e.pos.z += e.kz * dt; e.pos.y += e.vy * dt; e.yaw += dt * 14; e.flash = k < 0.4 ? 1 : 0; draw(e, k < 0.25 ? 1 + k : 1.25 * (1 - (k - 0.25) / 0.75)); }
    flushMarks();
    for (const k in batches) { const c = counts[k] || 0, b = batches[k]; if (c || b.object.visible) b.commit(c); b.object.visible = c > 0; }
  };
  function draw(e, k) { if (e.alive) mark(e);
    let b = batches[e.type]; if (!b || !b.object.parent) b = batch(e.type); const i = counts[e.type] || 0; if (i >= b.capacity) return; counts[e.type] = i + 1; let s = e.scale * k * e.squash; if (e.age < 0.3) { const t = e.age / 0.3; s *= t < 0.7 ? t / 0.7 * 1.18 : 1.18 - (t - 0.7) / 0.3 * 0.18; }
    const cam = game.camera.position, cx = e.pos.x - cam.x, cy = e.pos.y + e.height * 0.5 - cam.y, cz = e.pos.z - cam.z, cq = cx * cx + cy * cy + cz * cz; if (cq < 12) s *= clamp((Math.sqrt(cq) - 1.3) / 2.1, 0.05, 1); // do not let bodies fill the lens
    const S = e._st, st = S.freeze.t > 0 ? 2 : e.elite ? 4 : S.burn.t > 0 ? 1 : S.poison.t > 0 ? 3 : S.slow.t > 0 && S.slow.power > 0.3 ? 2 : 0;
    b.set(i, e.pos.x, e.pos.y, e.pos.z, e.yaw, Math.max(0.001, s), e.phase, e.flash, st, e.alive ? e.flare : 0, e.affixes ? (e.ward && e.wardOff > 0 ? e.bare : e.affixes) : 0);
  }
  // --- readability marks: red-orange wind-up flares (art draws wards and affixes) ----------------
  const FL = 96, star = starGeo(), flMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 0.62, 0.05), depthTest: false, transparent: true, fog: false }), flMesh = new THREE.InstancedMesh(star, flMat, FL), O = new THREE.Object3D(); let flareN = 0;
  flMesh.frustumCulled = false; flMesh.renderOrder = 9; flMesh.count = 0; flMesh.name = 'flares';
  function starGeo() { const g = new THREE.BufferGeometry(), P = [], n = 8; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, r = (k) => k % 2 ? 0.16 : k % 4 ? 0.55 : 1; P.push(0, 0, 0, Math.sin(b) * r(i + 1), Math.cos(b) * r(i + 1), 0, Math.sin(a) * r(i), Math.cos(a) * r(i), 0, 0, 0, 0, Math.sin(a) * r(i), Math.cos(a) * r(i), 0, Math.sin(b) * r(i + 1), Math.cos(b) * r(i + 1), 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g; }
  function mark(e) {
    if (e.flare > 0 && flareN < FL) { const f = e.flare, c = game.camera; O.position.set(e.pos.x, e.pos.y + e.height * 0.82, e.pos.z); O.quaternion.copy(c.quaternion); O.rotateZ(f * 1.2); O.scale.setScalar((0.22 + 0.5 * f * f + (f > 0.75 ? 0.22 : 0)) * (e.elite ? 1.8 : e.mass > 2 ? 1.5 : 1)); O.updateMatrix(); flMesh.setMatrixAt(flareN++, O.matrix); }
  }
  function flushMarks() { for (const [m, n] of [[flMesh, flareN]]) { if (m.parent !== game.scene) game.scene.add(m); if (n || m.count) { m.count = n; m.instanceMatrix.needsUpdate = true; } m.visible = n > 0; } }
  api.star = star; api.flareMat = flMat;
  api.enterStage = () => { half = game.world.half; N = Math.ceil(half * 2 / CELL); head = new Int32Array(N * N).fill(-1); };
  api.clear = () => { flMesh.count = 0; flMesh.visible = false; for (const e of list) { e.alive = false; if (!e.ext && !e.boss && !e.custom) { e.freedAt = game.time; freeQ.push(e); } } for (const e of dying) if (!e.ext) { e.freedAt = game.time; freeQ.push(e); } list.length = dying.length = 0; head.fill(-1); api.boss = null; freezeT = 0; for (const k in batches) { batches[k].commit(0); batches[k].object.visible = false; game.scene.remove(batches[k].object); } };
  api.internalSpawn = (type, x, z, o) => spawn(type, x, Infinity, z, o, false);
  api.recycle = (e) => { e.keep = true; };
  api.add = (e) => { e.id = ++id; list.push(e); insert(list.length - 1); return e; };
  api.make = make;
  return api;
}
