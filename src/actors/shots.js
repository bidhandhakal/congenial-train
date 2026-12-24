// Pooled, instanced enemy projectiles: needle, hex, skull, rock.
import * as THREE from 'three';
import { clamp, TAU, wrapAngle } from './util.js';
const CAP = 160, KINDS = ['needle', 'hex', 'skull', 'rock'], LOOK = { needle: 0.26, hex: 0.34, skull: 0.42, rock: 0.4 };

export function createShots(game) {
  const pools = {}, live = [], free = [], O = new THREE.Object3D(), v = new THREE.Vector3(); O.rotation.order = 'YXZ'; let frame = 0;
  function pool(k) { if (pools[k]) return pools[k]; const a = game.art.projectile(k), m = new THREE.InstancedMesh(a.geometry, a.material, CAP); m.frustumCulled = false; m.count = 0; m.name = 'shot-' + k; game.scene.add(m); return pools[k] = { m, n: 0, spin: a.spin ?? (k === 'rock' ? 5 : 0) }; }
  const S = {
    live,
    threat(s, t, x, z, y, h) { if (s.harmless || t > s.life) return false; let sx = s.x + s.vx * t, sz = s.z + s.vz * t; if (s.home) { const d = Math.hypot(x - s.x, z - s.z) || 1, sp = Math.hypot(s.vx, s.vz); sx = s.x + (s.vx * 0.5 + (x - s.x) / d * sp * 0.5) * t; sz = s.z + (s.vz * 0.5 + (z - s.z) / d * sp * 0.5) * t; } const q = s.r + 0.62; if ((sx - x) ** 2 + (sz - z) ** 2 > q * q) return false; const sy = s.hug ? y + s.hug : s.y + s.vy * t; return sy > y - s.r - 0.1 && sy < y + h + s.r + 0.1; },
    fire(kind, x, y, z, vx, vy, vz, o) {
      if (live.length >= 260) return null; const s = free.pop() || {}; s.kind = kind; s.x = x; s.y = y; s.z = z; s.vx = vx; s.vy = vy; s.vz = vz; s.dmg = o.dmg || 0; s.src = o.src || null; s.life = o.life ?? 5; s.r = (o.r ?? LOOK[kind]) * (o.scale ?? 1); s.scale = o.scale ?? 1; s.home = o.home ?? 0; s.g = o.g ?? 0; s.harmless = !!o.harmless; s.hug = o.hug ?? 0; s.t = Math.random() * 6; s.tag = o.tag || ''; live.push(s); return s;
    },
    aimed(kind, from, h, speed, spread, o) { const p = game.actors.player, tx = p.pos.x, tz = p.pos.z, ty = p.pos.y + p.height * 0.5, dx = tx - from.x, dz = tz - from.z, l = Math.hypot(dx, dz) || 1, lead = (o.lead ?? 0) * l / speed, a = Math.atan2(dx + p.vel.x * lead, dz + p.vel.z * lead) + spread, y = from.y + h; return S.fire(kind, from.x + Math.sin(a) * 0.6, y, from.z + Math.cos(a) * 0.6, Math.sin(a) * speed, clamp((ty - y) / l, -0.9, 0.9) * speed, Math.cos(a) * speed, o); },
    clear() { for (const s of live) free.push(s); live.length = 0; for (const k in pools) { pools[k].m.count = 0; } },
    cancel(src) { for (const s of live) if (s.src === src) s.life = Math.min(s.life, 0.05); },
    update(dt) {
      frame++; const p = game.actors.player, w = game.world; for (const k in pools) pools[k].n = 0;
      for (let i = live.length - 1; i >= 0; i--) {
        const s = live[i]; if (!s) continue; s.life -= dt; s.t += dt; let dead = s.life <= 0;
        if (s.home) { const a = Math.atan2(s.vx, s.vz), b = Math.atan2(p.pos.x - s.x, p.pos.z - s.z), sp = Math.hypot(s.vx, s.vz), n = a + clamp(wrapAngle(b - a), -s.home * dt, s.home * dt); s.vx = Math.sin(n) * sp; s.vz = Math.cos(n) * sp; s.vy += (clamp((p.pos.y + 0.9 - s.y) * 2, -4, 4) - s.vy) * Math.min(1, dt * 3); }
        s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
        if (s.hug) { const g = w.groundAt(s.x, s.z, s.y + 1); s.y += (g + s.hug - s.y) * Math.min(1, dt * 10); }
        const dx = s.x - p.pos.x, dz = s.z - p.pos.z, near = dx * dx + dz * dz;
        if (!dead && !s.harmless && near < 9) { const rr = s.r + p.radius * 0.8, dy = s.y < p.pos.y ? p.pos.y - s.y : s.y > p.pos.y + p.height ? s.y - p.pos.y - p.height : 0; if (near + dy * dy < rr * rr) { if (p.damage(s.dmg, s.src || 'shot') > 0 && s.tag) { const st = game.actors.hazards.stats; st[s.tag] = (st[s.tag] || 0) + 1; } dead = true; } if (live[i] !== s) continue; }
        if (!dead && !s.hug && ((frame + i) & 1) === 0 && near < 2500) { const g = w.groundAt(s.x, s.z, s.y + 0.4); if (s.y < g) dead = true; else if (!s.harmless && !s.home) { v.set(s.x, s.y - 0.2, s.z); if (w.collide(v, 0.12, 0.3)) dead = true; } }
        if (dead) { if (near < 1600 && s.life > 0) game.fx?.burst(v.set(s.x, s.y, s.z), { color: s.kind === 'needle' ? 0xff6a2a : s.kind === 'rock' ? 0xff5a1a : 0xff4a1a, count: 4, speed: 3, size: 0.14, life: 0.3, gravity: 6 }); free.push(s); live[i] = live[live.length - 1]; live.pop(); continue; }
        const q = pool(s.kind); if (q.n >= CAP) continue; const hs = Math.hypot(s.vx, s.vz); O.position.set(s.x, s.y, s.z); O.rotation.set(q.spin ? s.t * q.spin : -Math.atan2(s.vy, hs), Math.atan2(s.vx, s.vz), s.kind === 'hex' ? s.t * 6 : 0); O.scale.setScalar(s.scale * (s.kind === 'hex' ? 1 + Math.sin(s.t * 18) * 0.12 : 1)); O.updateMatrix(); q.m.setMatrixAt(q.n++, O.matrix);
      }
      for (const k in pools) { const q = pools[k]; if (q.n || q.m.count) { q.m.count = q.n; q.m.visible = q.n > 0; q.m.instanceMatrix.needsUpdate = true; } }
    },
  };
  return S;
}
