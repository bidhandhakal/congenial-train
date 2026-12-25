// Boss core: arena, stagger, damage soft cap, phases, second form, brains (generators yielding seconds). Move sets live in boss-*.js
import * as THREE from 'three';
import { BOSSES } from '../data/ids.js';
import { pixelTexture, speckle } from '../core/pixel.js';
import { clamp, damp, lerp, smooth, TAU, wrapAngle } from './util.js';
import { createArena } from './arena.js';
import { stumpking } from './boss-stump.js';
import { pharaoh } from './boss-pharaoh.js';
import { unbonkable } from './boss-unbonk.js';
const SETS = { stumpking, pharaoh, unbonkable }, CAP = 0.0055, STAG = 4.5, STAG_ROOM = 0.11, STAG_CD = 6, ENRAGE = 150, R = (a, b) => a + Math.random() * (b - a);

export function createBosses(game, { enemies, hazards: hz, shots, director }) {
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), P = () => game.actors.player, arena = createArena(game); let B = null, corpse = null; const chain = [], pylons = [];
  const ev = (n, d) => game.events.emit(n, d), ground = (x, z, y) => { const g = game.world.groundAt(x, z, y); return Number.isFinite(g) ? g : y; };
  const boom = (x, z, y, r, col = 0xff4a10, sh = 0.4) => { game.fx?.ring(v2.set(x, y + 0.2, z), r, col, 0.4); game.fx?.burst(v2, { color: 0x6a5648, count: 14, speed: 9, size: 0.34, life: 0.6, gravity: 16 }); const p = P().pos, d = Math.hypot(p.x - x, p.z - z); game.shake(sh * clamp(1.15 - d / 40, 0.15, 1)); };

  // ---- vocabulary for the move sets -------------------------------------------------
  function makeCtx(id, e, set, cfg) {
    const b = { id, e, set, cfg, phase: 0, wantPhase: 0, form: 1, haste: 1, enraged: false, move: 'stop', face: null, wait: 0, t: 0, last: '', last2: '', uses: {}, dash: null, leapS: null, y: e.pos.y, spd: 0, hug: 0, far: 0, pool: 0, staggerT: 0, staggerCd: 0, critN: 0, critT: 0, critCd: 0, trans: false, L: 0, H: 0, bubble: null, hz, shots, arena, enemies, R, boom, ground, ev, game, pylons };
    b.cp = () => Math.max(b.phase, director.rules.comboPhase);
    b.attack = (name) => { b.last2 = b.last; b.last = name; b.uses[name] = (b.uses[name] || 0) + 1; ev('boss:attack', { name, boss: e }); };
    b.play = (n) => { try { e.art.play?.(n); } catch { /* art may not know this pose yet */ } };
    b.rest = (s) => s / b.haste; b.tell = (s) => Math.max(0.36, b.enraged ? s * 0.88 : s);
    b.dist = () => Math.hypot(P().pos.x - e.pos.x, P().pos.z - e.pos.z);
    b.yaw = (lead = 0) => { const p = P(); return Math.atan2(p.pos.x + p.vel.x * lead - e.pos.x, p.pos.z + p.vel.z * lead - e.pos.z); };
    b.spot = (lead = 0, m = 1.5) => { const p = P(), o = { x: p.pos.x + p.vel.x * lead, z: p.pos.z + p.vel.z * lead }; arena.inside(o, m); return o; };
    b.stop = () => { b.move = 'stop'; }; b.chase = () => { b.move = 'chase'; b.face = null; };
    b.disc = (x, z, r, delay, dmg, o = {}) => hz.circle({ x, z, r, delay, dmg, src: e, y: Math.max(e.pos.y, P().pos.y) + 2, ...o });
    b.sweep = (yaw, r, half, delay, dmg, tag = 'sweep') => { b.face = yaw; return hz.circle({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 2, r, a0: yaw - half, a1: yaw + half, delay, dmg, src: e, top: 2.75, kb: 13, tag, onHit: () => game.shake(0.3) }); };
    b.wave = (o = {}) => hz.wave({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 3, r0: 3, r1: 30, speed: 13, dmg: b.L, src: e, height: 1, tag: 'wave', ...o });
    b.lane = (yaw, r0, len, w, delay, dmg, o = {}) => hz.line({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 3, yaw, r0, len, w, delay, dmg, src: e, ...o });
    // move until within reach (or give up): opens every melee string
    b.approach = function* (d, max = 1.6) { let t = 0; b.chase(); while (b.dist() > d && t < max) { t += 0.06; yield 0.06; } };
    // telegraphed lunge along a lane. Returns the hazard so callers can see if it struck.
    b.charge = function* (yaw, { len = 26, w = 4.6, v: sp = 27, delay = 0.7, dmg = b.H, tag = 'charge', edge = 2.5 } = {}) {
      const wall = arena.toWall(e.pos.x, e.pos.z, yaw) - edge, L = Math.max(3, Math.min(len, wall)); b.stop(); b.face = yaw; const h = hz.dash({ x: e.pos.x, z: e.pos.z, y: e.pos.y + 2, yaw, len: L, w, delay, v: sp, dmg, src: e, tag, top: 3.2, onStart: () => { b.dash = h; b.move = 'dash'; game.shake(0.3); }, onEnd: () => { if (b.dash === h) { b.dash = null; b.move = 'stop'; } } }); yield delay + L / sp + 0.02; h.wall = wall < len && L === wall; return h; };
    b.leap = function* (x, z, r, dmg, { h = 11, dur = 0.8, pre = 0.3, tag = 'leap' } = {}) { const o = { x, z }; arena.inside(o, 3); b.play('jump'); b.stop(); b.disc(o.x, o.z, r, pre + dur, dmg, { tag, kb: 13 }); yield pre; b.leapS = { x0: e.pos.x, z0: e.pos.z, y0: e.pos.y, x1: o.x, z1: o.z, t: 0, dur, h }; b.move = 'leap'; yield dur; b.leapS = null; b.stop(); b.play('slam'); boom(o.x, o.z, e.pos.y, r, undefined, 0.75); };
    b.fan = (kind, n, gap, sp, dmg, { yaw = b.yaw(0.25), scale = 1.35, hug = 1.05, life = 3.4, home = 0 } = {}) => { for (let i = 0; i < n; i++) { const a = yaw + (i - (n - 1) / 2) * gap; shots.fire(kind, e.pos.x + Math.sin(a) * e.radius, ground(e.pos.x, e.pos.z, e.pos.y) + hug, e.pos.z + Math.cos(a) * e.radius, Math.sin(a) * sp, 0, Math.cos(a) * sp, { dmg, src: e, life, hug, scale, home, tag: 'fan' }); } };
    // everything burns except a disc around x,z
    b.judgment = (x, z, safe, delay, dmg) => hz.circle({ x, z, y: e.pos.y + 4, r: 46, rIn: safe, delay, dmg, src: e, kb: 4, tag: 'judgment', onHit: () => game.shake(0.5) });
    b.spikes = (h, n, col, hi) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * h.r * 0.9; hz.spike(h.x + Math.sin(a) * q, h.z + Math.cos(a) * q, h.y, R(hi * 0.5, hi), R(0.8, 1.6), col, 0.35); } };
    b.minions = (types, n, cap = 6) => { let live = 0; for (const o of enemies.list) if (o.alive && !o.boss && !o.custom) live++; for (let i = 0; i < n && live < cap; i++, live++) { const a = i / n * TAU + R(0, 1), o = { x: e.pos.x + Math.sin(a) * 7, z: e.pos.z + Math.cos(a) * 7 }; arena.inside(o, 2); enemies.internalSpawn(types[i % types.length], o.x, o.z, {}); } };
    b.pylons_ = spawnPylon; return b;
  }
  function pick(b, list) { // [name, weight]; never the same move twice, rarely the one before
    let tot = 0; for (const m of list) { m.w = m[0] === b.last ? 0 : m[1] * (m[0] === b.last2 ? 0.35 : 1); tot += m.w; } let k = Math.random() * tot; for (const m of list) { k -= m.w; if (k <= 0 && m.w > 0) return m[0]; } return list[0][0];
  }
  function* brain(b) { while (true) { if (b.force) { const f = b.force; b.force = null; yield* b.set.moves[f](b); } else yield* b.set.moves[pick(b, b.set.choose(b))](b); b.chase(); yield Math.max(0.3, b.rest(b.cfg.gap)); } }
  function* intro(b) { b.stop(); b.play('roar'); yield 1.9; b.e.immune = 0; b.chase(); yield 0.5; yield* brain(b); }
  function* transition(b) {
    b.trans = true; b.stop(); b.play(b.phase === 2 ? 'enrage' : 'roar'); game.shake(0.7); boom(b.e.pos.x, b.e.pos.z, b.e.pos.y, 9, undefined, 0.6); b.disc(b.e.pos.x, b.e.pos.z, 7, 0.95, b.L, { kb: 18, tag: 'roar' }); yield 1.0; b.trans = false; if (b.set.onPhase) yield* b.set.onPhase(b); yield 0.3; yield* brain(b);
  }
  function* rise(b) { b.play('rise'); b.stop(); yield 0.9; yield* brain(b); }
  function* secondForm(b) {
    const e = b.e; b.trans = true; e.immune = -1; b.stop(); b.play('stagger'); game.slowmo?.(1.2, 0.35); game.shake(1); yield 1.6; try { e.art.setForm?.(2); } catch { /* optional */ } e.height = e.art.height || e.height; b.form = e.form = 2; b.phase = e.phase = 0; b.wantPhase = 0; e.maxHp = e.hp = b.fullHp * 0.62; b.stagger(0); arena.want = 21; b.play('rise'); ev('boss:form', { boss: e, form: 2 }); game.toast('It gets back up.', '#ff5a2a'); boom(e.pos.x, e.pos.z, e.pos.y, 14, undefined, 1); yield 1.2; b.play('enrage'); yield 0.7; e.immune = 0; b.trans = false; tune(b); yield* brain(b);
  }
  function tune(b) { b.haste = director.rules.haste * (1 + b.phase * 0.12) * (b.form === 2 ? 1.12 : 1) * (b.enraged ? 1.3 : 1) * (1 + 0.05 * (game.run.bossCurses || 0)); const k = b.dmgK * (b.enraged ? 1.35 : 1); b.L = b.cfg.L * k; b.H = b.cfg.H * k; }
  function restart(b, gen) { hz.cancel(b.e); shots.cancel(b.e); b.dash = b.leapS = null; b.face = null; b.co = gen(b); b.wait = 0; }

  const api = {
    get current() { return B; }, arena, pylons, force(name) { if (B) B.force = name; }, setPhase(n) { if (B) B.wantPhase = n; }, moves: (id) => Object.keys(SETS[id].moves),
    addStagger(x, why = '') { const b = B; if (!b || !b.e.alive || b.staggerT > 0 || b.staggerCd > 0 || b.trans || b.e.immune) return; b.e.stagger = Math.min(1, b.e.stagger + x); b.stagT = 0; if (b.e.stagger >= 1) { b.staggerT = STAG; b.room = b.e.maxHp * STAG_ROOM; b.e.staggered = true; restart(b, function* () { b.play('stagger'); b.stop(); yield 1e9; }); game.shake(0.6); game.hitstop(0.12); game.slowmo?.(0.5, 0.35); ev('boss:stagger', { boss: b.e, on: true, why }); } },
    spawn(bid, pos) {
      const d = BOSSES[bid], run = game.run, set = SETS[bid]; if (!d || B) return B?.e ?? null; const c = run.bossCurses || 0, diff = game.stats.get('difficulty'), art = game.art.createBoss(bid), cfg = set.cfg;
      const e = enemies.make(); Object.assign(e, { type: bid, def: d, boss: true, elite: false, alive: true, radius: d.radius, height: d.height, art, mass: 99, ext: true, trait: 'boss', immune: -1, speed: cfg.speed, scale: 1, stagger: 0, staggered: false, phase: 0, form: 1 });
      const wa = game.world.arena; arena.open(wa?.x ?? pos.x, wa?.z ?? pos.z, 27); e.pos.set(arena.x, 0, arena.z); e.pos.y = ground(e.pos.x, e.pos.z, pos.y + 3); e.maxHp = e.hp = cfg.hp * (0.7 + 0.03 * Math.min(60, run.level)) * diff * (1 + 0.4 * c); e.yaw = 0; game.scene.add(art.group); art.group.position.copy(e.pos); art.group.scale.setScalar(0.001);
      const b = B = makeCtx(bid, e, set, cfg); b.fullHp = e.hp; b.dmgK = (1 + (diff - 1) * 0.45) * (1 + 0.1 * c); b.stagger = (x) => { e.stagger = x; e.staggered = false; b.staggerT = 0; }; tune(b); e.yaw = b.yaw(); b.co = intro(b); e.onDeath = () => die(b); e.brain = b; run.bossTime = 0;
      e.filter = (a, o) => {
        if (b.trans || b.wantPhase !== b.phase) return 0; const F = e.maxHp;
        if (o?.crit && game.time > b.critCd) { b.critN = game.time - b.critT < 0.7 ? b.critN + 1 : 1; b.critT = game.time; if (b.critN >= 3) { b.critN = 0; b.critCd = game.time + 0.9; api.addStagger(0.03, 'crit'); if (!e.alive) return 0; } }
        if (pylons.length) a *= 0.08; if (b.staggerT > 0) { a *= 2.2; const ok = Math.min(a, b.room); b.room -= ok; a = ok + (a - ok) * 0.03; } else { const ok = Math.min(a, b.pool); b.pool -= ok; a = ok + (a - ok) * 0.008; }
        const floor = b.phase < 2 ? F * (2 - b.phase) / 3 : 0; if (floor && e.hp - a <= floor) { a = Math.max(0.01, e.hp - floor); b.wantPhase = b.phase + 1; } return a;
      };
      e.lethal = () => { if (!set.second || b.form === 2 || b.trans) return false; e.hp = 1; b.staggerT = 0; restart(b, secondForm); return true; };
      enemies.add(e); enemies.boss = e; run.bossSpawned = true; const p = P(), l = Math.hypot(p.pos.x - e.pos.x, p.pos.z - e.pos.z) || 1; if (l < 9) p.knock((p.pos.x - e.pos.x) / l * 14, 7, (p.pos.z - e.pos.z) / l * 14); p.invuln = Math.max(p.invuln, 1.2);
      for (const o of enemies.list) if (o.alive && !o.boss) { o.kx = R(-9, 9); o.kz = R(-9, 9); enemies.damage(o, o.hp + 1e6, { source: 'bossdeath' }); } hz.clear(); shots.clear(); // the lesser things flee into the thorns
      game.shake(0.8); boom(e.pos.x, e.pos.z, e.pos.y, 12, undefined, 0.8); game.world.quake?.(arena.x, arena.z, 46, 30, 0.028); ev('boss:spawn', { boss: e, arena }); return e;
    },
    update(dt) {
      arena.update(dt); if (B) step(B, dt); for (let i = pylons.length - 1; i >= 0; i--) if (!pylons[i].alive) { freePylon(pylons[i]); pylons.splice(i, 1); }
      if (corpse) { const c = corpse; c.t += dt; c.e.art.update?.(dt, { speed: 0, phase: 2 }); c.boomT -= dt; const g = c.e.art.group; if (c.boomT <= 0 && c.t < 2.4) { c.boomT = 0.2; v.set(g.position.x + R(-2, 2), g.position.y + R(0.5, c.e.height * 0.8), g.position.z + R(-2, 2)); game.fx?.burst(v, { color: 0xe9dfc8, count: 14, speed: 9, size: 0.3, life: 0.7, gravity: 10 }); game.shake(0.2); }
        g.rotation.z = Math.sin(c.t * 34) * 0.04 * Math.min(1, c.t); if (c.t > 2.2) { const k = clamp((c.t - 2.2) / 0.8, 0, 1); g.scale.setScalar(Math.max(0.001, 1 - k * k)); } if (c.t > 3) { boom(g.position.x, g.position.z, g.position.y, 12, 0xe9dfc8, 0.9); freeCorpse(); } }
      if (chain.length) { const c = chain[0]; c.r += 26 * dt; for (const e of enemies.list) if (e.alive && !e.boss && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < c.r) { const kx = e.pos.x - c.x, kz = e.pos.z - c.z, l = Math.hypot(kx, kz) || 1; e.kx = kx / l * 16; e.kz = kz / l * 16; e.vy = 10; enemies.damage(e, e.hp + 1e6, { source: 'bossdeath' }); } if (c.r > 70) chain.length = 0; }
    },
    clear() { if (B) { game.scene.remove(B.e.art.group); B.e.art.dispose?.(); dropBubble(B); B = null; } freeCorpse(); for (const p of pylons) freePylon(p); pylons.length = 0; chain.length = 0; arena.clear(); },
  };
  function freeCorpse() { if (!corpse) return; game.scene.remove(corpse.e.art.group); corpse.e.art.dispose?.(); corpse = null; }
  function die(b) { b.play('die'); hz.cancel(b.e); hz.clear(); shots.clear(); dropBubble(b); for (const p of pylons) p.alive = false; game.hitstop(0.12); game.slowmo?.(1.1, 0.3); game.shake(1); freeCorpse(); corpse = { e: b.e, t: 0, boomT: 0 }; chain.length = 0; chain.push({ x: b.e.pos.x, z: b.e.pos.z, r: 2 }); const p = P(); p.invuln = Math.max(p.invuln, 3); arena.close(); B = null; }
  function step(b, dt) {
    const e = b.e, p = P(), run = game.run; b.t += dt; if (!run.over) run.bossTime = (run.bossTime || 0) + dt; b.pool = Math.min(e.maxHp * CAP * 1.6, b.pool + e.maxHp * CAP * dt); if (e._st.slow.t > 0) e._st.slow.t = Math.max(0, e._st.slow.t);
    if (!b.enraged && run.bossTime > ENRAGE && !b.trans) { b.enraged = true; b.play('enrage'); tune(b); ev('boss:enrage', { boss: e }); game.toast('Its patience is gone.', '#ff5a2a'); game.shake(0.6); }
    if (b.staggerT > 0) { b.staggerT -= dt; e.stagger = clamp(b.staggerT / STAG, 0, 1); if (b.staggerT <= 0) { e.stagger = 0; e.staggered = false; b.staggerCd = STAG_CD; ev('boss:stagger', { boss: e, on: false }); restart(b, rise); } } else { b.staggerCd = Math.max(0, b.staggerCd - dt); b.stagT = (b.stagT || 0) + dt; if (b.stagT > 5) e.stagger = Math.max(0, e.stagger - 0.02 * dt); }
    if (b.wantPhase !== b.phase && !b.trans && !e.immune) { if (b.staggerT > 0) { b.staggerT = 0; e.staggered = false; b.staggerCd = STAG_CD; ev('boss:stagger', { boss: e, on: false }); } b.phase = e.phase = b.wantPhase; e.stagger = 0; tune(b); ev('boss:phase', { boss: e, phase: b.phase }); game.hitstop(0.1); restart(b, transition); }
    const d0 = b.dist(); b.hug = d0 < e.radius + 2.6 ? b.hug + dt : Math.max(0, b.hug - dt * 2); b.far = d0 > 14 ? b.far + dt : Math.max(0, b.far - dt * 2);
    if (!p.dead) { b.wait -= dt; let guard = 0; while (b.wait <= 0 && B === b && guard++ < 6) { const r = b.co.next(); if (r.done) break; b.wait += Math.max(0.01, r.value || 0); } } else b.move = 'stop';
    if (B !== b) return;
    const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 0.01, ox = e.pos.x, oz = e.pos.z, C = b.cfg; let yaw = b.face ?? Math.atan2(dx, dz), turn = 6;
    if (b.move === 'leap' && b.leapS) { const L = b.leapS; L.t = Math.min(L.dur, L.t + dt); const q = L.t / L.dur, k = smooth(q), gy = ground(L.x1, L.z1, Math.max(L.y0, p.pos.y) + 3); e.pos.x = lerp(L.x0, L.x1, k); e.pos.z = lerp(L.z0, L.z1, k); b.y = lerp(L.y0, gy, k) + L.h * 4 * q * (1 - q); }
    else {
      if (b.move === 'dash' && b.dash) { e.pos.x = b.dash.px; e.pos.z = b.dash.pz; turn = 16; if ((b.t * 30 | 0) % 2 === 0) game.fx?.burst(v.set(e.pos.x, e.pos.y + 0.3, e.pos.z), { color: 0x7a6650, count: 4, speed: 5, size: 0.35, life: 0.45, gravity: 8 }); }
      else if (b.move === 'chase') { const near = C.near; let mx = dx / d, mz = dz / d, s = 0; if (near > 6 && d < near - 2) { mx = -mx; mz = -mz; s = C.speed * 0.8; } else if (d > near) s = C.speed * (d > 16 ? 1.7 : 1); if (near > 6 && d < near + 3) { const q = Math.sin(b.t * 0.4) > 0 ? 1 : -1; mx = mx * 0.4 - dz / d * q; mz = mz * 0.4 + dx / d * q; s = C.speed * 0.65; } s *= Math.sqrt(b.haste); e.pos.x += mx * s * dt; e.pos.z += mz * s * dt; }
      arena.inside(e.pos, e.radius + 0.4); const fl = b.staggerT > 0 ? 0 : (C.float || 0) + (C.float ? Math.sin(b.t * 1.7) * 0.25 : 0), g = ground(e.pos.x, e.pos.z, b.y + 3.5) + fl; b.y += (g - b.y) * damp(b.y > g + 3 ? 16 : 10, dt);
    }
    e.pos.y = b.y; const sp = Math.hypot(e.pos.x - ox, e.pos.z - oz) / Math.max(dt, 1e-4); b.spd += (sp - b.spd) * damp(8, dt); e.vel.set((e.pos.x - ox) / dt, 0, (e.pos.z - oz) / dt); if (b.staggerT <= 0) e.yaw += wrapAngle(yaw - e.yaw) * damp(turn, dt);
    const m = e.radius * 0.75 + p.radius - d; if (m > 0 && b.move !== 'leap' && b.move !== 'dash' && p.pos.y < e.pos.y + e.height * 0.7) { p.pos.x += dx / d * Math.min(m, 9 * dt); p.pos.z += dz / d * Math.min(m, 9 * dt); } // bodies are solid, only attacks hurt
    const g = e.art.group, k = clamp(b.t / 1.2, 0, 1); g.position.copy(e.pos); g.rotation.y = e.yaw; g.scale.setScalar(Math.max(0.001, smooth(k))); e.art.update?.(dt, { speed: b.spd, phase: b.phase, stagger: b.staggerT > 0 }); b.flT = (b.flT || 0) - dt; b.fl = Math.max(0, (b.fl || 0) - dt * (b.staggerT > 0 ? 4 : 3)); if (e.flash > 0.5 && b.flT <= 0) { b.flT = 0.25; b.fl = b.staggerT > 0 ? 0.6 : 0.32; } e.art.flash?.(b.fl); // rapid fire must not hide the tells updateBubble(b, dt);
  }

  // ---- pylons & shield ----------------------------------------------------------
  let pyGeo = null, pyMat = null, gemGeo = null, gemMat = null, bubGeo = null, bubMat = null;
  function pylonAssets() {
    if (pyGeo) return; const tex = pixelTexture(64, 128, (g, w, h, r) => { speckle(g, w, h, r, ['#8d7a5c', '#7c6a4e', '#9a8868', '#6d5c44'], 0.5, 2); g.fillStyle = '#2b2622'; for (let y = 14; y < h - 14; y += 13) for (let x = 5; x < w; x += 14) { const k = r() * 4 | 0; g.fillRect(x, y, k ? 8 : 2, 2); g.fillRect(x + k * 2, y, 2, 8); if (k > 1) g.fillRect(x, y + 6, 8, 2); } }, { seed: 3 }); tex.magFilter = THREE.LinearFilter;
    pyGeo = new THREE.CylinderGeometry(0.42, 0.95, 3.4, 4, 1).toNonIndexed(); pyGeo.translate(0, 1.7, 0); pyGeo.computeVertexNormals(); pyMat = new THREE.MeshLambertMaterial({ map: tex, flatShading: true }); gemGeo = new THREE.OctahedronGeometry(0.55); gemMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1.2) }); // bone-gold: yours to break
    bubGeo = new THREE.IcosahedronGeometry(1, 3); bubMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,e,p; void main(){ p=position; n=normalize(normalMatrix*normal); vec4 m=modelViewMatrix*vec4(position,1.0); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform float t; varying vec3 n,e,p; void main(){ float f=pow(max(0.0,1.0-abs(dot(n,e))),2.5); float h=step(0.86,fract(p.y*4.0-t*0.5)); gl_FragColor=vec4(vec3(1.1,0.95,0.65),0.05+f*0.7+h*0.14); }' });
  }
  function spawnPylon(b, a, r = 11) {
    pylonAssets(); const e = enemies.make(), d = { name: 'Pylon', hp: 1, dmg: 0, speed: 0, radius: 0.95, height: 4.4, xp: 8, trait: 'static', look: 'obelisk' }, o = { x: arena.x + Math.sin(a) * r, z: arena.z + Math.cos(a) * r }; arena.inside(o, 3);
    const g = new THREE.Group(), m = new THREE.Mesh(pyGeo, pyMat), gem = new THREE.Mesh(gemGeo, gemMat); m.castShadow = true; gem.position.y = 4.1; g.add(m, gem); g.rotation.y = a; const hp = b.fullHp * 0.03;
    Object.assign(e, { type: 'pylon', def: d, alive: true, elite: false, boss: false, ext: true, hp, maxHp: hp, radius: d.radius, height: d.height, mass: 99, trait: 'static', dmg: 0 }); e.pos.set(o.x, ground(o.x, o.z, b.e.pos.y + 6), o.z); g.position.copy(e.pos); game.scene.add(g); e.mesh = g;
    e.custom = (q, dt) => { const k = smooth(q.age / 0.5); g.scale.set(1, Math.max(0.01, k), 1); gem.rotation.y += dt * 2.4; gem.scale.setScalar(1 + q.flash * 0.6 + Math.sin(q.age * 5) * 0.08); m.position.x = q.flash > 0.2 ? Math.sin(q.age * 90) * 0.06 : 0; q.linkT = (q.linkT || 0) - dt; if (q.linkT <= 0 && B) { q.linkT = 0.22; v.set(q.pos.x, q.pos.y + 4.1, q.pos.z); v2.set(B.e.pos.x, B.e.pos.y + B.e.height * 0.55, B.e.pos.z); game.fx?.beam(v, v2, 0xf0dcae, 0.1, 0.26); } };
    e.onDeath = () => { game.fx?.burst(v.set(e.pos.x, e.pos.y + 2, e.pos.z), { color: 0xb9a37c, count: 24, speed: 9, size: 0.35, life: 0.7, gravity: 16 }); game.shake(0.4); e.alive = false; const left = pylons.filter((q) => q.alive).length; if (!left) { for (const q of pylons) freePylon(q); pylons.length = 0; } api.addStagger(0.16, 'pylon'); };
    enemies.add(e); pylons.push(e); boom(e.pos.x, e.pos.z, e.pos.y, 3, 0xb9a37c, 0.2);
  }
  function freePylon(p) { p.alive = false; if (p.mesh) { game.scene.remove(p.mesh); p.mesh = null; } }
  function updateBubble(b, dt) { if (pylons.length) { if (!b.bubble) { pylonAssets(); b.bubble = new THREE.Mesh(bubGeo, bubMat); b.bubble.renderOrder = 4; game.scene.add(b.bubble); } b.bubble.position.set(b.e.pos.x, b.e.pos.y + b.e.height * 0.48, b.e.pos.z); b.bubble.scale.setScalar(b.e.height * 0.62 * (1 + b.e.flash * 0.04)); bubMat.uniforms.t.value += dt; } else dropBubble(b); }
  function dropBubble(b) { if (b.bubble) { game.scene.remove(b.bubble); b.bubble = null; } }
  return api;
}
