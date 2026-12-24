// Playtest bot (?bot=0..1). A short-horizon planner: simulate run / slide / jump in 16 directions against every
// known threat and take the best. Skill adds reaction time, misreads and timing error. 1 = excellent, 2 = perfect (tests only).
import { TAU, clamp } from './util.js';
const DT = 0.05, H = 24, DIRS = 16, G = 27, GF = 38, VJ = 11.3;

export function createBot(game, input, rig, enemies) {
  const o = input.override = { x: 0, z: 0, jump: false, slide: false }, near = [], thr = [], shotsT = [], en = [], reach = new Float32Array(DIRS), probe = { x: 0, y: 0, z: 0 };
  let t = 0, next = 0, plan = { x: 0, z: 1, jump: false, slide: false }, goal = null, goalT = 0, stuck = 0, detour = null, lx = 0, lz = 0, kickT = 0, orbit = 1, freezeT = 0; const black = new Set();
  const R = Math.random, gauss = () => (R() + R() + R() - 1.5) / 0.75;
  const bot = {
    skill: +(game.debug.get('bot') || 1), range: +(game.debug.get('range') || 0), loot: true, still: false, stats: { slides: 0, jumps: 0 },
    get react() { return bot.skill > 1.5 ? 0.05 : 0.2 + (1 - bot.skill) * 0.22; }, get miss() { return bot.skill > 1.5 ? 0 : 0.05 + (1 - bot.skill) * 0.35; }, get jitter() { return bot.skill > 1.5 ? 0 : 0.035 + (1 - bot.skill) * 0.1; },
    // one perceived timing error per threat, and a chance of not noticing it at all
    see(h, key) { if (h.botKey !== key) { h.botKey = key; h.botOff = gauss() * bot.jitter; h.botMiss = R() < bot.miss; } return !h.botMiss; },
    gather(P) {
      thr.length = shotsT.length = en.length = 0; const A = game.actors, r = bot.react;
      for (const h of A.hazards.live) if (h.dmg > 0 && h.t + (h.pre || 0) >= Math.min(r, (h.delay || 9) * 0.75) && bot.see(h, 1)) thr.push(h);
      for (const s of A.shots.live) if (!s.harmless && (s.x - P.x) ** 2 + (s.z - P.z) ** 2 < 500) { s.botAge = s.botV === s.vx && s.life < (s.botL ?? 99) ? (s.botAge || 0) + DT : 0; s.botV = s.vx; s.botL = s.life; if (s.botAge >= r * 0.6 && bot.see(s, s.dmg + s.kind)) shotsT.push(s); }
      for (const e of near) if (!e.boss && e.atk && (e.state === 1 || e.state === 2) && (e.atk.kind === 'lunge' || e.atk.kind === 'dive') && !e.struck && (e.state === 2 || e.wind - e.st >= Math.min(r, e.wind * 0.8)) && bot.see(e, Math.round((game.time + (e.state === 1 ? e.st : 0)) * 2))) en.push(e);
    },
    update(dt) {
      t += dt; const p = game.actors.player, P = p.pos; if (p.dead) return; next -= dt; kickT -= dt; goalT -= dt;
      if (bot.still) { o.x = o.z = 0; o.jump = o.slide = false; return; }
      if (next <= 0) { next = bot.skill > 1.5 ? 0.034 : 0.05; enemies.query(P.x, P.z, 13, near); bot.gather(P); bot.think(p, P); }
      const tgt = enemies.boss || enemies.nearest(P, 25); if (tgt) { const yw = Math.atan2(tgt.pos.x - P.x, tgt.pos.z - P.z); let d = yw - rig.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); rig.yaw += clamp(d, -6 * dt, 6 * dt); } else if (plan.x || plan.z) { let d = Math.atan2(plan.x, plan.z) - rig.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); rig.yaw += clamp(d, -3 * dt, 3 * dt); }
      const fx = Math.sin(rig.yaw), fz = Math.cos(rig.yaw); o.x = plan.x * -fz + plan.z * fx; o.z = plan.x * fx + plan.z * fz; o.jump = plan.jump; o.slide = plan.slide;
    },
    want(p, P) { // where would I like to stand, ignoring attacks
      const B = enemies.boss, W = game.world; if (B) { const staggered = B.staggered, d = Math.hypot(P.x - B.pos.x, P.z - B.pos.z) || 1, rng = game.combat?.weapons?.[0]?.id, base = bot.range || (/bat|katana|aura|axe|frost/.test(rng || '') ? 2.6 : 6.5), k = B.radius + (staggered ? 1.2 : base), py = game.actors.bosses.pylons; if (py.length && !staggered) { let b = null, bd = 1e9; for (const q of py) { const e = Math.hypot(q.pos.x - P.x, q.pos.z - P.z); if (e < bd) { bd = e; b = q; } } if (b) return { x: b.pos.x, z: b.pos.z, r: 2.4 }; } const a = Math.atan2(P.x - B.pos.x, P.z - B.pos.z) + orbit * 0.35; return { x: B.pos.x + Math.sin(a) * k, z: B.pos.z + Math.cos(a) * k, r: 0.5 }; }
      if (bot.goal) return bot.goal;
      if (bot.loot && goalT <= 0) { goalT = 1.2; goal = null; let bd = 60; const hpLow = p.hp < p.maxHp * 0.6; for (const i of W.interactables) { if (i.used || i.hidden || black.has(i) || (i.cost > 0 && game.run.gold < i.cost) || !/chest|charge|pot|magnet|moai/.test(i.type)) continue; const d = Math.hypot(i.pos.x - P.x, i.pos.z - P.z) * (i.type === 'pot' ? 1.6 : 1); if (d < bd) { bd = d; goal = { x: i.pos.x, z: i.pos.z, r: i.type === 'charge' ? 1 : Math.max(1, i.radius * 0.6), it: i, t0: t }; } } for (const q of game.combat.pickups || []) { if (q.type !== 'heart' || !hpLow) continue; const d = Math.hypot(q.x - P.x || q.pos?.x - P.x, q.z - P.z || q.pos?.z - P.z); if (d < 26) goal = { x: q.x ?? q.pos.x, z: q.z ?? q.pos.z, r: 0.5, t0: t }; } }
      const it = goal?.it; if (it) { if (it.used) goal = null; else if (W.nearest === it && it.type !== 'charge' && kickT <= 0) { kickT = 0.4; W.interact(); it.botTry = (it.botTry || 0) + 1; if (it.botTry > 3) black.add(it); } if (it && t - (it.botT0 ??= t) > 26) black.add(it); }
      let xp = null, xd = 14; for (const q of game.combat.pickups || []) { const x = q.x ?? q.pos?.x, z = q.z ?? q.pos?.z, d = Math.hypot(x - P.x, z - P.z); if (d < xd && d > 2) { xd = d; xp = { x, z, r: 0.6 }; } }
      if (goal && near.length < 26) return goal; if (xp) return xp;
      const e = enemies.nearest(P, 40); if (e) { const d = Math.hypot(e.pos.x - P.x, e.pos.z - P.z) || 1, k = bot.range || 3.2; return { x: e.pos.x + (P.x - e.pos.x) / d * k, z: e.pos.z + (P.z - e.pos.z) / d * k, r: 0.6 }; }
      return { x: 0, z: 0, r: 12 };
    },
    think(p, P) {
      const W = game.world, A = game.actors; let g = bot.want(p, P); const
        run = 8.5 * game.stats.get('moveSpeed'), skill = Math.min(1, bot.skill), moved = Math.hypot(P.x - lx, P.z - lz); lx = P.x; lz = P.z; if ((plan.x || plan.z) && moved < 0.1) stuck++; else stuck = Math.max(0, stuck - 1); if (R() < 0.01) orbit = -orbit;
      if (stuck > 5) { stuck = 0; const a = Math.atan2(g.x - P.x, g.z - P.z) + (R() < 0.5 ? 1 : -1) * (1.1 + R() * 1.4); detour = { x: P.x + Math.sin(a) * 9, z: P.z + Math.cos(a) * 9, r: 1.5, t: t + 1.1 }; } if (detour) { if (t > detour.t || Math.hypot(detour.x - P.x, detour.z - P.z) < 1.6) detour = null; else g = detour; }
      const base = Math.atan2(g.x - P.x, g.z - P.z); for (let i = 0; i < DIRS; i++) { const a = base + i / DIRS * TAU, sx = Math.sin(a), sz = Math.cos(a); reach[i] = 99; for (let k = 1; k <= 4; k++) { const q = k * 0.9; probe.x = P.x + sx * q; probe.z = P.z + sz * q; probe.y = Math.max(P.y, W.groundAt(probe.x, probe.z, P.y + 0.6)); const rise = probe.y - P.y; W.collide(probe, p.radius, 1.6); if (Math.hypot(probe.x - P.x - sx * q, probe.z - P.z - sz * q) > 0.25 || rise > 0.9 + q * 0.9) { reach[i] = q - 0.9; break; } } }
      const gd = Math.hypot(g.x - P.x, g.z - P.z), y0 = Math.max(0, P.y - W.groundAt(P.x, P.z, P.y)), arena = A.bosses.arena, crowd = near.filter((e) => !e.boss && e.alive && e.trait !== 'static');
      let best = null, bc = 1e9; const noise = bot.skill > 1.5 ? 0.02 : 0.05 + (1 - skill) * 0.9, sliding = p.sliding && !p.weakSlide, cur = Math.hypot(p.vel.x, p.vel.z);
      const danger = thr.length + shotsT.length + en.length > 0, modes = [0]; if (p.grounded || sliding) modes.push(2); if ((p.grounded || sliding) && p.slideCharges >= 1) modes.push(1); if (sliding) modes.push(3);
      const cr = (e, X, Z) => { const d = Math.hypot(e.pos.x - X, e.pos.z - Z) - e.radius; return d < 3.2 ? (3.2 - d) * (e.elite ? 2 : 1) : 0; };
      const hitAt = (t0, t1, x, z, y, low) => { // [damage, can a jump clear it]
        let d = 0; hop = true; for (const h of thr) if (h.dmg > d && A.hazards.threat(h, t0 + h.botOff - 0.005, t1 + h.botOff + 0.005, x, z, y)) { d = h.dmg; if (h.kind !== 2 && h.kind !== 3) hop = false; } if (d) return d;
        for (const s of shotsT) if (A.shots.threat(s, t1 + s.botOff, x, z, P.y - y0 + y, low)) { hop = false; return s.dmg; }
        for (const e of en) { const a = e.atk; let ex = e.pos.x, ez = e.pos.z; if (e.state === 2) { if (t1 > e.st + 0.06) continue; ex += e.dx * a.v * t1; ez += e.dz * a.v * t1; } else { const q = t1 + e.botOff - e.st / Math.max(0.1, e.slow); if (q < 0 || q > a.dur + 0.05) continue; const l = Math.hypot(x - ex, z - ez) || 1, m = Math.min(l, a.v * (e.elite ? 1.1 : 1) * q); ex += (x - ex) / l * m; ez += (z - ez) / l * m; } if (y > e.height + 0.1 && e.trait !== 'flying') continue; if ((x - ex) ** 2 + (z - ez) ** 2 < (e.radius + 0.82) ** 2) { hop = false; return e.dmg; } }
        return 0; };
      let hop = false; const crowdNow = Math.min(26, crowd.length);
      const eval_ = (dx, dz, mode, lim) => {
        let c = R() * noise; const qx = P.x + dx * 3, qz = P.z + dz * 3; // comfort first, it is cheap and lets most candidates exit early
        if (!enemies.boss) { let s = 0; for (let i = 0; i < crowdNow; i++) s += cr(crowd[i], qx, qz); c += Math.min(9, s * 0.42) * skill; }
        const nd = Math.hypot(g.x - qx, g.z - qz); if (gd > g.r) c += (nd - gd + 3) * 0.55; else if (dx || dz) c += 0.8;
        if (enemies.boss) { const e = enemies.boss, d = Math.hypot(e.pos.x - qx, e.pos.z - qz) - e.radius; if (d < 1 && mode !== 1 && !e.staggered) c += 2; }
        if (dx || dz) { const gn = W.groundAt(P.x + dx * 2, P.z + dz * 2, P.y + 0.5); if (gn - P.y > 2.4) c += 1.4; if (W.hazardAt ? (W.hazardAt(P.x + dx * 1.4, P.z + dz * 1.4) || W.hazardAt(qx, qz)) && !(mode === 2 && W.hazardAt(P.x, P.z)) : gn < (W.liquidLevel ?? -99) + 0.15) c += 10; if (Math.abs(qx) > W.half - 8 || Math.abs(qz) > W.half - 8) c += 4; }
        if (mode === 1) c += danger ? 0.5 + (p.slideCharges < 2 ? 0.5 : 0) : 2.5 + (p.slideCharges < 2 ? 6 : 0) - (gd > 10 ? 1.4 : 0); else if (mode === 2) c += lim < 2 ? 0.2 : 0.7; else if (mode === 3) c += 0.2;
        if (lim < 2.8) c += (2.8 - lim) * 1.1; if (dx === plan.x && dz === plan.z) c -= 0.35; if (!danger || c >= bc) return c;
        let x = P.x, z = P.z, y = y0, vx = p.vel.x, vz = p.vel.z, vy = p.grounded ? 0 : p.vel.y, iF = mode === 1 ? 0.24 : p.iframes, first = false, sl = mode === 1 || mode === 3, air = !p.grounded, slides = p.slideCharges - (mode === 1 ? 1 : 0); const still = !dx && !dz;
        if (mode === 1) { const s = Math.max(cur * 1.15, 17); vx = dx * s; vz = dz * s; } if (mode === 2) { vy = VJ * (sliding ? 1.1 : 1); air = true; } if (mode === 0 && !air) { vx = (vx + dx * run) / 2; vz = (vz + dz * run) / 2; }
        for (let i = 0; i < H; i++) {
          const t0 = i * DT, t1 = t0 + DT, sp = Math.hypot(vx, vz);
          if (sl || (air && sp > run * 0.9)) { if (!still && sp > 0.1) { let d = Math.atan2(dx, dz) - Math.atan2(vx, vz); d = Math.atan2(Math.sin(d), Math.cos(d)); const n = air && Math.abs(d) > 1.9 ? Math.max(0, sp - 34 * DT) : sl ? Math.max(run * 0.7, sp - (2.7 + sp * 0.12 + Math.abs(d) * 1.5) * DT) : sp, a = Math.atan2(vx, vz) + clamp(d, -4.1 * DT, 4.1 * DT); vx = Math.sin(a) * n; vz = Math.cos(a) * n; } }
          else if (air) { vx += clamp(dx * run - vx, -2, 2); vz += clamp(dz * run - vz, -2, 2); } else { vx = dx * run; vz = dz * run; }
          x += vx * DT; z += vz * DT; if (lim < 9) { const f = (x - P.x) * dx + (z - P.z) * dz; if (f > lim) { x -= dx * (f - lim); z -= dz * (f - lim); } } if (air) { vy -= (vy > 0 ? G : GF) * DT; y += vy * DT; if (y <= 0) { y = 0; vy = 0; air = false; } }
          if (arena.on) { const ax = x - arena.x, az = z - arena.z, d = Math.hypot(ax, az), k = arena.r - 1.2; if (d > k) { x = arena.x + ax / d * k; z = arena.z + az / d * k; } }
          let hit = hitAt(t0, t1, x, z, y, sl ? 0.95 : 1.7); if (!hit) continue; if (iF > t1 + 0.005) { if (mode === 1 && !first) c -= 0.8; continue; }
          if (!first && !air && hop && i >= 3) { vy = VJ; air = true; y = 0.9; sl = false; c += 0.35; continue; } // a jump later would do
          if (!first && !air && slides >= 1 && i >= 2) { slides--; iF = t0 + 0.2; sl = true; const s = Math.max(17, sp); vx = dx * s; vz = dz * s; c += 0.6; continue; } // so would a slide
          if (p.invuln > t1) hit *= 0.2; const w = hit * (1.5 - t0); c += first ? w * 0.12 : w; first = true; if (c >= bc) return c;
        }
        return c;
      };
      const tryIt = (dx, dz, m, lim) => { const c = eval_(dx, dz, m, lim); if (c < bc) { bc = c; best = { x: dx, z: dz, jump: m === 2, slide: m === 1 || m === 3, m }; } };
      for (const m of modes) for (let i = 0; i < DIRS; i++) { const a = base + i / DIRS * TAU; tryIt(Math.sin(a), Math.cos(a), m, reach[i]); } tryIt(0, 0, 0, 99);
      if (best.m === 1) { bot.stats.slides++; if (input.slideHeld) { input.slideHeld = false; } } if (best.m === 2) { bot.stats.jumps++; input.jumpHeld = false; } plan = best; bot.dbg = best.m + ':' + bc.toFixed(1);
    },
    // fast-forward `sec` seconds of play; modals must resolve by themselves (stub UI or tools/auto.js)
    async run(sec, every = 30, until = null) {
      const out = [], g = game; let i = 0; const t0 = g.time; while (g.time - t0 < sec && g.run && !g.run.over && !until?.()) { let w = 0; while (g.modalOpen && g.run && !g.run.over && w++ < 2000) await new Promise((r) => setTimeout(r, 0)); g.tick(1 / 30); if (i++ % (every * 30) === 0) out.push(bot.line()); if (i % 400 === 0) await new Promise((r) => setTimeout(r, 0)); }
      if (g.run) out.push('END ' + bot.line()); return out;
    },
    // walk to the gate and start the fight there
    async gate() { const it = game.world.interactables.find((i) => i.type === 'portal'), at = it ? it.pos : game.actors.player.pos; bot.goal = { x: at.x, z: at.z, r: 4 }; await bot.run(45, 999, () => Math.hypot(game.actors.player.pos.x - at.x, game.actors.player.pos.z - at.z) < 9); bot.goal = null; if (!game.run || game.run.over) return; if (Math.hypot(game.actors.player.pos.x - at.x, game.actors.player.pos.z - at.z) > 24) game.actors.player.teleport({ x: at.x + 7, y: at.y + 1, z: at.z + 7 }); for (let i = 0; i < 40 && it && !enemies.boss; i++) { if (Math.hypot(game.actors.player.pos.x - at.x, game.actors.player.pos.z - at.z) > (it.radius || 3)) { const a = i * 0.8; game.actors.player.teleport({ x: at.x + Math.sin(a) * 3, y: at.y + 1.5, z: at.z + Math.cos(a) * 3 }); } game.tick(1 / 30); game.world.nearest = it; game.world.interact(); if (game.run.over) return; } return enemies.boss || enemies.spawnBoss(game.run.stage.boss, at); },
    // farm -> gate -> boss -> next stage ... returns a compact log
    async campaign({ farm = 290, stages = 3, log = false } = {}) {
      const out = { reach: 0, beat: 0, log: [] }; for (let s = 0; s < stages; s++) {
        await bot.run(farm, 999, () => game.run.swarm); if (!game.run || game.run.over) { out.log.push(`s${s} died farm ${bot.line()}`); break; } const L = bot.line(); const e = await bot.gate(); if (!e || game.run.over) { out.log.push(`s${s} died gate ${bot.line()}`); break; } out.reach++; const d0 = game.run.damageTaken; game.actors.hazards.stats = {}; await bot.run(330, 999, () => !e.alive);
        out.log.push(`s${s} ${L} | ${e.alive ? 'LOST' : 'WON'} ${game.run.bossTime | 0}s hp ${e.hp / e.maxHp * 100 | 0}% f${e.form}p${e.phase} dmg ${game.run.damageTaken - d0 | 0} pf ${game.run.perfects || 0} ${log ? JSON.stringify(game.actors.hazards.stats).replace(/"/g, '') : ''}`); if (e.alive) break; out.beat++; await bot.run(6, 999); if (s < stages - 1) game.nextStage();
      } return out;
    },
    line() { const r = game.run, p = game.actors.player; return `${r.stageElapsed | 0}s hp${p.hp | 0}/${p.maxHp | 0} k${r.kills} n${enemies.list.length} lv${r.level} it${game.combat?.items ? [...game.combat.items.values()].reduce((a, b) => a + b, 0) : 0}`; },
  };
  return bot;
}
