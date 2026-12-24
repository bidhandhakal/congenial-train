// Playtest bot, only with ?bot in the URL. Kites the horde in loops, hops, slides, avoids telegraphs.
export function createBot(game, input, rig, enemies) {
  const near = [], o = input.override = { x: 0, z: 0, jump: false, slide: false }; let t = 0, dir = 1, ax = 0, az = 1;
  const bot = {
    skill: +(game.debug.get('bot') || 1), range: +(game.debug.get('range') || 3),
    update(dt) {
      t += dt; const p = game.actors.player, P = p.pos; enemies.query(P.x, P.z, 11, near); let fx = 0, fz = 0, close = 99;
      for (const e of near) { const dx = P.x - e.pos.x, dz = P.z - e.pos.z, d = Math.max(0.6, Math.hypot(dx, dz) - e.radius), w = (e.boss ? 6 : e.elite ? 3 : 1) / (d * d); fx += dx / d * w; fz += dz / d * w; if (d < close) close = d; }
      for (const h of game.actors.hazards.live) if (h.kind < 2 && !h.fired) { const dx = P.x - h.x, dz = P.z - h.z, d = Math.hypot(dx, dz) || 1; if (h.kind === 0 && d < h.r + 1) { fx += dx / d * 3; fz += dz / d * 3; } else if (h.kind === 1) { const lx = Math.sin(h.yaw), lz = Math.cos(h.yaw), s = dx * lz - dz * lx; if (Math.abs(s) < h.w && dx * lx + dz * lz > -2) { fx += lz * Math.sign(s || 1) * 3; fz -= lx * Math.sign(s || 1) * 3; } } }
      const r = Math.hypot(P.x, P.z) || 1; if (Math.random() < dt * 0.06) dir = -dir; const tx = -P.z / r * dir, tz = P.x / r * dir, pull = (r - 38) / 30, l = Math.hypot(fx, fz); let x = tx * 0.55 - P.x / r * pull, z = tz * 0.55 - P.z / r * pull;
      // play like a person: stay in weapon range of the crowd instead of running marathons
      const prey = enemies.nearest(P, 30); if (prey && close > bot.range) { const dx = prey.pos.x - P.x, dz = prey.pos.z - P.z, q = Math.hypot(dx, dz) || 1, k = Math.min(1, (close - bot.range) / 3) * 0.95; x = x * (1 - k) + dx / q * k; z = z * (1 - k) + dz / q * k; }
      const W = game.world; if (W.biome === 2 && W.liquidLevel !== undefined) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, sx = Math.sin(a), sz = Math.cos(a); for (const q of [2.5, 6]) if (W.groundAt(P.x + sx * q, P.z + sz * q) < W.liquidLevel + 0.1) { x -= sx * (q < 3 ? 1.2 : 0.5); z -= sz * (q < 3 ? 1.2 : 0.5); } } // a person avoids the glowing goo
      if (l > 0.02) { const k = Math.min(1.6, l * 2.2) * bot.skill; x += fx / l * k; z += fz / l * k; }
      const a = Math.min(1, dt * 7); ax += (x - ax) * a; az += (z - az) * a; const m = Math.hypot(ax, az) || 1; rig.yaw = Math.atan2(ax / m, az / m); o.x = 0; o.z = 1; rig.aim(p.aim);
      let wave = false; for (const h of game.actors.hazards.live) if (h.kind === 2) { const d = Math.hypot(P.x - h.x, P.z - h.z) - h.r; if (d > 0 && d < 3.5) wave = true; } else if (h.kind === 3) wave = true;
      o.jump = wave || (close < 1.6 && Math.sin(t * 5) > 0) || Math.sin(t * 0.9) > 0.75; o.slide = !o.jump && Math.sin(t * 0.7) < -0.8;
    },
    // fast-forward `sec` seconds, sampling a balance curve every `every` seconds
    async run(sec, every = 30) {
      const out = [], n = Math.round(sec * 30), g = game; for (let i = 0; i < n && g.run && !g.run.over; i++) { while (g.modalOpen && g.run && !g.run.over) await new Promise((r) => setTimeout(r, 5)); g.tick(1 / 30); if (i % (every * 30) === 0) out.push(bot.line()); }
      if (g.run) out.push('END ' + bot.line()); return out;
    },
    line() { const r = game.run, p = game.actors.player; return `${r.stageElapsed | 0}s hp${p.hp | 0} k${r.kills} n${enemies.list.length} lv${r.level}${enemies.boss ? ' boss' + (enemies.boss.hp | 0) : ''}`; },
  };
  return bot;
}
