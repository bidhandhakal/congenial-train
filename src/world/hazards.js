// Places that hurt everyone: thorn patches (0), steam vents and sand maws (1), green rot (2).
// Everything warns before it bites, and it bites monsters too.
import * as THREE from 'three';
import { brambles, vent, maw } from './models.js';
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), v3 = new THREE.Vector3(), near = [];
const DANGER = '#ff3a12';
export class Hazards {
  // spots: [{kind:'thorn'|'vent'|'maw', x, z, r, y}]
  constructor(game, T, biome, stage, batch, beacons, rings, spots) {
    this.game = game; this.T = T; this.biome = biome; this.stage = stage; this.batch = batch; this.bea = beacons; this.rings = rings; this.level = T.B.liquid.level; this.list = []; this.t = 0; this.said = {}; this.gooT = 0.25; this.touchT = 0; this.scan = 0;
    const H = (x, z) => T.at(x, z), geo = {}, G = (k, f) => geo[k] ??= batch.geo(f().done()); let n = 0;
    for (const o of spots) { const h = { ...o, i: n++, t: o.kind === 'thorn' ? game.rng() * 0.6 : 1.5 + game.rng() * 5, state: 'idle', pull: 0 };
      if (o.kind === 'thorn') { h.ring = rings.add(H, o.x, o.z, o.r + 0.35, '#1a1420', 3, 0.05, 22, 3); for (let i = 0, c = Math.max(3, Math.round(o.r * 1.9)); i < c; i++) { const a = i * 2.4, d = i ? Math.sqrt(i / c) * (o.r - 0.75) : 0, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; batch.add(G('t' + i % 2, () => brambles(i % 2)), m.compose(p.set(x, T.at(x, z) - 0.05, z), q.setFromEuler(e.set(0, a * 1.7 + n, 0)), s.setScalar(0.85 + (i * 0.37 % 0.5)))); } }
      else { h.ring = rings.add(H, o.x, o.z, o.r, DANGER, 2, 0.08, 34, 4); if (o.kind === 'vent') { batch.add(G('v', vent), m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(0, n, 0)), s.setScalar(1.5))); h.jet = beacons.add(0, o.x, o.y, o.z, 1.7, 13, '#e9dfcb', 0); } else { h.part = batch.add(G('m', maw)); this.pose(h); } }
      this.list.push(h); }
  }
  pose(h) { const u = h.up || 0; this.dirty = true; m.compose(p.set(h.x, h.y - 2.2 + u * 2.2, h.z), q.setFromEuler(e.set(0, h.i + u * 0.9, 0)), s.setScalar((h.r / 3.6) * (1.12 - u * 0.25))); if (this.batch.mesh) this.batch.set(h.part, m); else this.batch.inst[h.part][1].copy(m); }
  // 1 where standing is, or is about to be, a mistake
  at(x, z) { for (const h of this.list) { if (h.kind !== 'thorn' && h.state === 'idle') continue; const dx = x - h.x, dz = z - h.z, r = h.r + 0.4; if (dx * dx + dz * dz < r * r) return 1; } return this.biome === 2 && this.T.at(x, z) < this.level + 0.1 && !this.deck(x, z) ? 1 : 0; }
  deck(x, z) { const w = this.game.world; return w?.groundAt ? w.groundAt(x, z, 1e9) > this.level + 0.2 : false; }
  say(k, text) { if (this.said[k]) return; this.said[k] = 1; this.game.toast(text, '#e8dcc0'); }
  hurtFoes(x, z, r, y, f) { const E = this.game.actors.enemies; E.query(x, z, r, near); for (let i = 0; i < near.length; i++) { const o = near[i]; if (!o.boss && o.alive && o.def?.trait !== 'flying' && Math.abs(o.pos.y - y) < 2.4) f(o, E); } }
  update(dt) {
    const g = this.game, pl = g.actors.player, P = pl.pos, st = this.stage, live = !pl.dead; this.t += dt; let touching = false;
    for (const h of this.list) { const dx = P.x - h.x, dz = P.z - h.z, d2 = dx * dx + dz * dz; if (d2 > 4900) continue; const inside = live && d2 < (h.r + 0.1) ** 2 && P.y - this.T.at(P.x, P.z) < 0.9;
      if (h.kind === 'thorn') { if (inside && !(pl.iframes > 0)) { touching = true; this.touchT += dt; if (this.touchT > 0.28) { this.touchT = -0.55; pl.damage(9 + 4 * st, 'thorns'); this.say('thorn', 'Thorns cut everything. Drag the crowd through them.'); } } h.t -= dt; if (h.t <= 0) { h.t = 0.6; this.hurtFoes(h.x, h.z, h.r - 0.2, h.y, (o, E) => E.damage(o, o.maxHp * (o.elite ? 0.04 : 0.14) + 1, { source: 'hazard' })); } continue; }
      h.t -= dt; const R = this.rings.st[h.ring];
      if (h.kind === 'vent') {
        if (h.state === 'idle') { R.x = 0; if (h.t <= 0) { h.state = 'warn'; h.t = 1.15; } }
        else if (h.state === 'warn') { R.x = 1 - h.t / 1.15; if ((h.puff = (h.puff || 0) - dt) < 0) { h.puff = 0.16; g.fx?.burst(v3.set(h.x, h.y + 0.4, h.z), { color: '#d8cdb8', count: 3, speed: 2.4, size: 0.2, life: 0.5, gravity: -3 }); } if (h.t <= 0) { h.state = 'blow'; h.t = 0.55; this.blow(h, inside, pl, st); } }
        else { R.x = 0; this.bea.alpha(h.jet, Math.max(0, h.t / 0.55) * 0.95); if (h.t <= 0) { this.bea.alpha(h.jet, 0); h.state = 'idle'; h.t = 4 + g.rng() * 3; } }
      } else {
        if (h.state === 'idle') { if (h.t > 0) continue; let go = inside && d2 < (h.r * 0.75) ** 2; if (!go && (h.chk = (h.chk || 0) - dt) < 0) { h.chk = 0.3; let n = 0; this.hurtFoes(h.x, h.z, h.r * 0.7, h.y, () => n++); go = n >= 3; } if (go) { h.state = 'warn'; h.t = 0.8; g.shake(0.12); } }
        else if (h.state === 'warn') { R.x = 1 - h.t / 0.8; if ((h.puff = (h.puff || 0) - dt) < 0) { h.puff = 0.1; const a = g.rng() * 6.28; g.fx?.burst(v3.set(h.x + Math.cos(a) * h.r * 0.7, h.y + 0.3, h.z + Math.sin(a) * h.r * 0.7), { color: '#cbb795', count: 3, speed: 3, size: 0.2, life: 0.5, gravity: 7 }); } if (h.t <= 0) { h.state = 'open'; h.t = 3; h.bite = 0.1; this.say('maw', 'The sand has teeth. Slide or jump out, and leave them inside.'); } }
        else if (h.state === 'open') { h.up = Math.min(1, (h.up || 0) + dt * 5); this.pose(h); R.x = 1; R.y = 0.42; const d = Math.sqrt(d2) || 1; if (inside && !(pl.iframes > 0) && pl.vel) { const k = 15 * dt; pl.vel.x -= dx / d * k; pl.vel.z -= dz / d * k; } const bite = (h.bite -= dt) <= 0; if (bite) { h.bite = 0.6; if (inside && d < h.r * 0.72) pl.damage(8 + 4 * st, 'maw'); } this.hurtFoes(h.x, h.z, h.r, h.y, (o, E) => { const ex = h.x - o.pos.x, ez = h.z - o.pos.z, l = Math.hypot(ex, ez); if (l > 0.6 && !o.elite) { o.pos.x += ex / l * 4.2 * dt; o.pos.z += ez / l * 4.2 * dt; } if (bite) E.damage(o, o.maxHp * (o.elite ? 0.05 : 0.2) + 1, { source: 'hazard' }); }); if (h.t <= 0) { h.state = 'shut'; h.t = 0.6; } }
        else { h.up = Math.max(0, (h.up || 0) - dt * 2.2); this.pose(h); R.x = Math.max(0, R.x - dt * 3); if (h.up <= 0) { h.state = 'idle'; h.t = 6; R.x = 0; R.y = 1; } }
      } }
    if (!touching) this.touchT = this.touchT > 0 ? Math.max(0, this.touchT - dt * 2) : Math.min(0, this.touchT + dt);
    if (this.biome === 2) this.goo(dt, pl, P, live);
  }
  blow(h, inside, pl, st) { const g = this.game; v3.set(h.x, h.y + 0.6, h.z); g.fx?.burst(v3, { color: '#efe7d6', count: 34, speed: 11, size: 0.3, life: 0.8, gravity: 10 }); g.fx?.ring(v3.set(h.x, h.y + 0.1, h.z), h.r, '#e9dfcb', 0.35); if ((pl.pos.x - h.x) ** 2 + (pl.pos.z - h.z) ** 2 < 400) g.shake(0.16);
    // the blast always lifts you; a slide through it keeps you unhurt
    if (inside) { pl.damage(16 + 5 * st, 'geyser'); if (!pl.dead) pl.knock(0, 17, 0); this.say('vent', 'Vents throw everyone. Slide through the blast for a free launch.'); }
    this.hurtFoes(h.x, h.z, h.r, h.y, (o, E) => { const l = Math.hypot(o.pos.x - h.x, o.pos.z - h.z) || 1; E.damage(o, o.maxHp * (o.elite ? 0.12 : 0.45) + 1, { source: 'hazard', ky: 14, kx: (o.pos.x - h.x) / l * 6, kz: (o.pos.z - h.z) / l * 6 }); }); }
  goo(dt, pl, P, live) {
    const L = this.level, g = this.game, st = this.stage; if (live && P.y < L + 0.15 && this.T.at(P.x, P.z) < L) { this.gooT -= dt; if (this.gooT <= 0) { this.gooT = 0.5; this.say('goo', 'The green rot eats flesh. Theirs as well.'); pl.damage(4 + st, 'goo'); } } else this.gooT = Math.min(0.25, this.gooT + dt);
    this.scan -= dt; if (this.scan > 0) return; this.scan = 0.5; const E = g.actors.enemies, list = E.list; for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; if (!o || !o.alive || o.boss || o.def?.trait === 'flying' || o.pos.y > L + 0.1 || this.T.at(o.pos.x, o.pos.z) >= L) continue; E.damage(o, o.maxHp * (o.elite ? 0.02 : 0.06) + 1, { source: 'hazard' }); }
  }
}
