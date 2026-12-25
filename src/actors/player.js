// The player: snappy ground control, momentum air game (bhop + slide), health.
import * as THREE from 'three';
import { clamp, damp, turnTo, wrapAngle } from './util.js';
import { createTrail } from './trail.js';

export const MOVE = {
  speed: 8.5, accel: 95, stop: 62, air: 34, airTurn: 4.6, g: 27, gFall: 38, gCut: 74, jump: 2.35, maxFall: 42,
  coyote: 0.13, hopGain: 0.5, hopCap: 1.35, hopLoss: 0.88, bleed: 23, cap: 4, hardCap: 34,
  // slide
  burst: 17, burstMul: 1.15, iframes: 0.24, hold: 0.1, dragA: 2.7, dragB: 0.19, slideMin: 5, carve: 4.1, carveCost: 2.6, brake: 34, slopeAcc: 36, slopeUp: 25, recharge: 1.5, clean: 0.15, cleanMul: 1.2, cleanCap: 25, kick: 11,
  steep: 1.35, // rise/run above which terrain is a cliff (~53 deg)
};
const IFRAME = 0.45, STEP = 0.6;

export function createPlayer(game, input, rig) {
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), safe = new THREE.Vector3(), old = new THREE.Vector3(), tmp = new THREE.Vector3(), aim = new THREE.Vector3(0, 0, -1);
  const DUST = [0x8f8a72, 0xb59a78, 0x8c8aa0];
  let coyote = 0, airJumps = 0, hopT = 1, slideIF = 0, slideNo = 0, perfectNo = -1, weak = false, carve = 0, fastFall = false, sparkT = 0, gvy = 0, stepDist = 0, sinceHurt = 99, lastMaxShield = 0, hurtT = 0, safeT = 0, jumping = false, lean = 0, tilt = 0, gx = 0, gz = 0, steep = false, dustT = 0, weapon = null, landT = 0; const trail = createTrail(game);
  const st = (k) => game.stats.get(k), ev = (n, d) => game.events.emit(n, d);
  const dust = (n, sp = 3) => game.fx?.burst(tmp.set(pos.x, pos.y + 0.1, pos.z), { color: DUST[game.world?.biome ?? 0], count: n, speed: sp, size: 0.16, life: 0.4, gravity: 5 });

  const player = {
    pos, vel, aim, yaw: 0, radius: 0.45, height: 1.7, grounded: true, sliding: false, speed: 0, hp: 100, shield: 0, dead: false, invuln: 0, model: null, hops: 0, topSpeed: 0, slideMax: 2, slideCharges: 2, slideRecharge: 0, slideT: 0, carve: 0, slideRate: 1, sink: 0,
    get iframes() { return slideIF; }, get slideNo() { return slideNo; }, get weakSlide() { return weak; },
    get maxShield() { return st('shield'); }, get maxHp() { return st('maxHp'); },
    damage(amount, source) {
      if (!(amount > 0) || player.dead || !game.run || game.run.over) return 0;
      if (slideIF > 0 && source !== 'goo') { perfect(source); return 0; }
      if (game.god || player.invuln > 0) return 0;
      const ev01 = st('evasion'); if (ev01 > 0 && Math.random() < ev01) { player.invuln = 0.2; ev('player:evade', { source }); return 0; }
      let a = Math.max(1, amount * (1 - st('armor'))); sinceHurt = 0; player.invuln = IFRAME; hurtT = 0.3;
      const total = a; if (player.shield > 0) { const s = Math.min(player.shield, a); player.shield -= s; a -= s; }
      player.hp -= a; game.run.damageTaken += total;
      const th = st('thorns'); if (th > 0 && source && source.alive && source.pos && !source.isShot) { const dx = source.pos.x - pos.x, dz = source.pos.z - pos.z, l = Math.hypot(dx, dz) || 1; game.actors.enemies.damage(source, th, { source: 'thorns', kx: dx / l * 6, kz: dz / l * 6 }); }
      if (source?.affixes?.includes('vampiric') && source.alive) { source.hp = Math.min(source.maxHp, source.hp + source.maxHp * 0.12); game.fx?.ring(source.pos, 3, 0xff3a10, 0.5); }
      const heavy = clamp(total / st('maxHp') * 2.4, 0.18, 0.75); game.shake(heavy); if (heavy > 0.4) game.hitstop(0.06);
      ev('player:damaged', { amount: total, source });
      if (player.hp <= 0) die(source);
      return total;
    },
    heal(n) { if (player.dead || !(n > 0)) return 0; const b = player.hp; player.hp = Math.min(st('maxHp'), b + n); const d = player.hp - b; if (d > 0) ev('player:healed', { amount: d }); return d; },
    revive(frac = 0.6) { player.dead = false; player.hp = Math.max(player.hp, st('maxHp') * frac); player.invuln = 2.5; vel.set(0, 9, 0); player.grounded = false; },
    knock(x, y, z) { vel.x += x; vel.z += z; if (y > 0) { vel.y = Math.max(vel.y, y); player.grounded = false; jumping = false; coyote = 0; } endSlide(); },
    teleport(v) { pos.copy(v); vel.set(0, 0, 0); const g = game.world?.groundAt(pos.x, pos.z, pos.y + 1); if (Number.isFinite(g) && pos.y < g) pos.y = g; safe.copy(pos); player.sliding = false; player.speed = 0; gvy = 0; },
  };
  // an attack that would have landed met the first instants of a slide
  function perfect(source) {
    if (perfectNo === slideNo) return; perfectNo = slideNo; game.slowmo?.(0.55, 0.3); game.focusT = Math.max(game.focusT || 0, 3.5); player.slideCharges = Math.min(player.slideMax, player.slideCharges + 1);
    const src = source && source.pos ? source : null; if (src?.boss) game.actors.bosses.addStagger(0.14, 'perfect'); game.run.perfects = (game.run.perfects || 0) + 1;
    ev('player:perfect', { source, pos }); game.fx?.ring(tmp.set(pos.x, pos.y + 0.1, pos.z), 4, 0xf4ead2, 0.4);
  }
  function die(source) {
    player.hp = 0; player.dead = true; endSlide(); ev('player:died', { source });
    if (!player.dead || player.hp > 0) { player.dead = false; player.hp = Math.max(1, player.hp); player.invuln = Math.max(player.invuln, 2.5); vel.y = Math.max(vel.y, 8); player.grounded = false; return; } // a listener revived us
    vel.x *= 0.3; vel.z *= 0.3; vel.y = 6; player.grounded = false; game.shake(0.8); game.hitstop(0.12); game.actors.cinema.die(source); game.endRun(false);
  }
  function endSlide() { if (!player.sliding) return; player.sliding = false; player.slideT = 0; weak = false; ev('player:slide', { on: false }); }
  // Fresh press: the whole velocity snaps to the input direction this very frame.
  function burst(clean) {
    const sp = Math.hypot(vel.x, vel.z), ms = 0.55 + 0.45 * st('moveSpeed'), full = player.slideCharges >= 1; let dx, dz;
    if (wl > 0) { dx = wx; dz = wz; } else if (sp > 1) { dx = vel.x / sp; dz = vel.z / sp; } else { dx = Math.sin(player.yaw); dz = Math.cos(player.yaw); }
    let n; if (full) { player.slideCharges--; slideIF = MOVE.iframes; n = Math.max(sp * MOVE.burstMul, MOVE.burst * ms); } else n = Math.max(sp * 0.92, Math.min(sp + 1.5, MOVE.speed * ms));
    if (clean) { n = Math.max(n, Math.min(n * MOVE.cleanMul, MOVE.cleanCap * ms)); ev('player:clean', { speed: n }); }
    weak = !full && !clean; n = Math.min(n, capSpeed()); vel.x = dx * n; vel.z = dz * n; begin(full, clean); if (full) { rig.kick(1); player.yaw = Math.atan2(dx, dz); }
    if (full) game.fx?.burst(tmp.set(pos.x - dx * 0.4, pos.y + 0.15, pos.z - dz * 0.4), { color: 0xe8d8b8, count: 9, speed: 6, size: 0.13, life: 0.3, gravity: 9 });
  }
  function begin(full, clean) { player.sliding = true; player.slideT = 0; slideNo++; carve = 0; input.slideBuf = 0; fastFall = false; gvy = Math.min(gvy, 0); dust(full ? 7 : 3, full ? 5 : 2.5); ev('player:slide', { on: true, burst: full, clean, weak }); }
  function jump(air, hop) {
    const wish = MOVE.speed * st('moveSpeed'), v = Math.sqrt(2 * MOVE.g * MOVE.jump * st('jumpHeight') * (player.sliding && !air ? 1.22 : 1)) * (air ? 0.94 : 1);
    if (!air) vel.y = v + clamp(gvy, 0, 9) * 0.45; else vel.y = v;
    const sp = Math.hypot(vel.x, vel.z);
    if (player.sliding && sp > 1) { const k = Math.min(sp + 1.4, capSpeed()) / sp; vel.x *= k; vel.z *= k; }
    else if (hop && sp > wish * 0.7) { const lim = wish * MOVE.hopCap, n = sp > lim ? Math.max(lim, sp * MOVE.hopLoss) : Math.min(lim, sp + MOVE.hopGain); vel.x *= n / sp; vel.z *= n / sp; player.hops++; }
    if (air && (input.mx || input.mz)) { const n = Math.max(sp, wish * 0.85); wishDir(); vel.x = vel.x * 0.35 + wx * n * 0.65; vel.z = vel.z * 0.35 + wz * n * 0.65; const s2 = Math.hypot(vel.x, vel.z); if (s2 > 0.1 && s2 < n) { vel.x *= n / s2; vel.z *= n / s2; } }
    endSlide(); player.grounded = false; jumping = true; coyote = 0; input.jumpBuf = 0; gvy = 0; dust(air ? 8 : 4, air ? 4 : 2.5); ev('player:jump', { air: !!air });
  }
  const capSpeed = () => Math.min(MOVE.hardCap, MOVE.speed * st('moveSpeed') * MOVE.cap);
  let wx = 0, wz = 0, wl = 0;
  function wishDir() { const fx = aim.x, fz = aim.z; wx = -fz * input.mx + fx * input.mz; wz = fx * input.mx + fz * input.mz; wl = Math.hypot(wx, wz); if (wl > 0.001) { wx /= wl; wz /= wl; } wl = Math.min(1, wl); }
  // Horizontal gradient of the walkable surface around p, ignoring ledges.
  function gradient(x, z, y) {
    const w = game.world, e = 0.45, lim = e * 2.6, g0 = w.groundAt(x, z, y), a = w.groundAt(x + e, z, y) - g0, b = g0 - w.groundAt(x - e, z, y), c = w.groundAt(x, z + e, y) - g0, d = g0 - w.groundAt(x, z - e, y);
    const mix = (p, q) => { const P = Math.abs(p) < lim, Q = Math.abs(q) < lim; return (P && Q ? (p + q) / 2 : P ? p : Q ? q : 0) / e; };
    gx = mix(a, b); gz = mix(c, d);
  }
  function rotateVel(ang) { const c = Math.cos(ang), s = Math.sin(ang), x = vel.x; vel.x = x * c + vel.z * s; vel.z = -x * s + vel.z * c; }
  function steer(rate, dt) { // turn velocity toward the wish direction, keeping its magnitude
    const cur = Math.atan2(vel.x, vel.z), want = Math.atan2(wx, wz); let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d)); rotateVel(clamp(d, -rate * dt, rate * dt)); return d;
  }

  function horizontal(dt) {
    const wish = MOVE.speed * st('moveSpeed') * wl, sp = Math.hypot(vel.x, vel.z);
    if (player.sliding) {
      player.slideT += dt; if (sp < 0.1) return endSlide();
      let want = 0, brake = 0; if (wl > 0) { const d = wrapAngle(Math.atan2(wx, wz) - Math.atan2(vel.x, vel.z)); if (Math.abs(d) > 2.45) brake = 1; else want = clamp(d / 0.55, -1, 1); }
      carve += (want - carve) * damp(22, dt); rotateVel(carve * MOVE.carve * (sp > 17 ? Math.sqrt(17 / sp) : 1) * dt);
      const up = (vel.x * gx + vel.z * gz) / sp; let n = sp; // + = uphill
      if (up < 0) n -= up * MOVE.slopeAcc * dt; else n -= up * MOVE.slopeUp * dt;
      const flat = clamp(1 + up * 3.2, 0.15, 1); if (player.slideT > MOVE.hold) n -= ((MOVE.dragA + sp * MOVE.dragB) * flat * (weak ? 2.6 : 1) + Math.max(0, sp - 24) * 0.5) * dt;
      n -= (Math.abs(carve) * MOVE.carveCost + brake * MOVE.brake) * dt; n = clamp(n, 0, Math.max(sp, capSpeed())); const s = Math.hypot(vel.x, vel.z); vel.x *= n / s; vel.z *= n / s; vel.x -= gx * 7 * dt; vel.z -= gz * 7 * dt;
      if (!input.slideHeld || n < (weak ? 4 : MOVE.slideMin)) endSlide();
      return;
    }
    if (player.grounded) {
      if (steep) { const l = Math.hypot(gx, gz) || 1; vel.x -= gx / l * 34 * dt; vel.z -= gz / l * 34 * dt; const u = (wx * gx + wz * gz) / l; if (u > 0) { wx -= gx / l * u; wz -= gz / l * u; const m = Math.hypot(wx, wz); if (m < 0.2) return; wx /= m; wz /= m; } }
      if (wl === 0) { const n = Math.max(0, sp - MOVE.stop * dt); if (sp > 0) { vel.x *= n / sp; vel.z *= n / sp; } return; }
      if (sp > wish + 0.5) { // carry extra momentum for a moment, stay steerable
        const d = steer(9, dt), n = Math.max(wish, sp - (MOVE.bleed + (Math.abs(d) > 1.6 ? 55 : 0)) * dt); const s = Math.hypot(vel.x, vel.z); vel.x *= n / s; vel.z *= n / s; return;
      }
      const tx = wx * wish - vel.x, tz = wz * wish - vel.z, l = Math.hypot(tx, tz), a = MOVE.accel * dt; if (l <= a) { vel.x += tx; vel.z += tz; } else { vel.x += tx / l * a; vel.z += tz / l * a; }
    } else if (wl > 0) {
      if (sp > wish * 0.9 && sp > 1) { const d = steer(MOVE.airTurn, dt); if (Math.abs(d) > 1.9) { const n = Math.max(0, sp - MOVE.air * dt); vel.x *= n / sp; vel.z *= n / sp; } else if (sp < wish) { vel.x += wx * MOVE.air * dt; vel.z += wz * MOVE.air * dt; } }
      else { const tx = wx * wish - vel.x, tz = wz * wish - vel.z, l = Math.hypot(tx, tz), a = MOVE.air * 1.4 * dt; if (l <= a) { vel.x += tx; vel.z += tz; } else { vel.x += tx / l * a; vel.z += tz / l * a; } }
    } else { const n = Math.max(0, sp - 9 * dt); if (sp > 0) { vel.x *= n / sp; vel.z *= n / sp; } }
  }
  function integrate(h) {
    const w = game.world; old.copy(pos); pos.x += vel.x * h; pos.z += vel.z * h;
    tmp.copy(pos); if (w.collide(pos, player.radius, player.height)) push(pos.x - tmp.x, pos.z - tmp.z);
    let g = w.groundAt(pos.x, pos.z, pos.y); if (!Number.isFinite(g)) g = pos.y;
    const run = Math.hypot(pos.x - old.x, pos.z - old.z); let rise = g - pos.y;
    if (rise > 0.015 && rise > run * MOVE.steep && run > 1e-4) { // wall, step or cliff?
      const dx = (pos.x - old.x) / run, dz = (pos.z - old.z) / run, g2 = w.groundAt(pos.x + dx * 0.5, pos.z + dz * 0.5, g);
      if (g2 - g > 0.5 * MOVE.steep || rise > STEP + 0.05) {
        gradient(pos.x, pos.z, g); let l = Math.hypot(gx, gz); if (l < 0.2) { gx = dx; gz = dz; l = 1; }
        pos.x = old.x; pos.z = old.z; push(-gx / l, -gz / l);
        pos.x += vel.x * h; pos.z += vel.z * h; tmp.copy(pos); w.collide(pos, player.radius, player.height); g = w.groundAt(pos.x, pos.z, pos.y);
        if (g - pos.y > 0.25) { pos.x = old.x; pos.z = old.z; g = w.groundAt(pos.x, pos.z, pos.y); }
        rise = g - pos.y;
      }
    }
    if (player.grounded) {
      const rate = (g - pos.y) / h;
      if (gvy > 2.2 && player.speed > 10.5 && rate < gvy - 5) { player.grounded = false; coyote = MOVE.coyote; vel.y = gvy * 0.95; gvy = 0; pos.y += vel.y * h; if (pos.y < g) pos.y = g; } // launched off a ramp crest
      else if (pos.y - g > 0.38 + run * 1.15) { player.grounded = false; coyote = MOVE.coyote; vel.y = Math.min(0, gvy * 0.5); gvy = 0; }
      else { gvy += (clamp(rate, -20, 20) - gvy) * 0.45; pos.y = g; vel.y = 0; }
    } else {
      const ny = pos.y + vel.y * h;
      if (ny <= g && (vel.y <= 0.01 || rise > 0.3)) { const impact = Math.max(0, -vel.y); pos.y = g; land(impact); }
      else pos.y = Math.max(ny, g);
    }
  }
  function push(nx, nz) { const l = Math.hypot(nx, nz); if (l < 1e-5) return; nx /= l; nz /= l; const d = vel.x * nx + vel.z * nz; if (d < 0) { vel.x -= nx * d; vel.z -= nz * d; } }
  function land(impact) {
    player.grounded = true; jumping = false; airJumps = Math.floor(st('extraJumps') + 1e-6); hopT = 0; landT = MOVE.clean; gvy = 0;
    gradient(pos.x, pos.z, pos.y); const sp = Math.hypot(vel.x, vel.z);
    if (sp > 1) { const down = -(vel.x * gx + vel.z * gz) / sp; if (input.slideHeld && down > 0.08) { const n = Math.min(capSpeed(), sp + impact * down * 0.6); if (n > sp) { vel.x *= n / sp; vel.z *= n / sp; } } } // drop onto a downslope becomes speed
    if (input.slideBuf > 0) burst(true); else if (input.slideHeld && sp > MOVE.slideMin && !input.jumpHeld) begin(false, false);
    fastFall = false;
    vel.y = 0; if (impact > 3) { rig.land(impact); if (impact > 9) dust(Math.min(14, impact * 0.6 | 0), 3 + impact * 0.12); ev('player:land', { impact }); }
  }

  player.update = (dt) => {
    const w = game.world, m = player.model; if (!w || !m) return;
    input.sample(dt); rig.aim(aim);
    player.invuln = Math.max(0, player.invuln - dt); hurtT = Math.max(0, hurtT - dt); slideIF = Math.max(0, slideIF - dt); coyote -= dt; hopT += dt; landT -= dt; sinceHurt += dt;
    // vitals
    const mh = st('maxHp'); if (player.hp > mh) player.hp = mh;
    const ms = st('shield'); if (ms > lastMaxShield) player.shield += ms - lastMaxShield; lastMaxShield = ms;
    if (sinceHurt > 6 && player.shield < ms) player.shield += ms * 0.25 * dt; if (player.shield > ms) player.shield = ms;
    if (!player.dead) player.hp = Math.min(mh, player.hp + st('regen') * dt); else { input.mx = input.mz = 0; input.jumpHeld = input.slideHeld = false; input.jumpBuf = input.slideBuf = 0; input.jumpEdge = input.slideEdge = false; }
    wishDir();
    if (player.grounded) { gradient(pos.x, pos.z, pos.y); steep = Math.hypot(gx, gz) > MOVE.steep; } else { gx *= 0.9; gz *= 0.9; steep = false; }
    if (!player.sliding) { if (player.slideCharges < player.slideMax) { player.slideRecharge += dt / MOVE.recharge * player.slideRate; if (player.slideRecharge >= 1) { player.slideCharges++; player.slideRecharge = player.slideCharges >= player.slideMax ? 0 : player.slideRecharge - 1; ev('player:charge', { charges: player.slideCharges }); } } else player.slideRecharge = 0; if (player.slideCharges > player.slideMax) player.slideCharges = player.slideMax; }
    if (input.slideBuf > 0 && (player.grounded || coyote > 0) && (!player.sliding || input.slideEdge)) { if (!player.grounded) { player.grounded = true; vel.y = 0; } burst(landT > 0); }
    else if (input.slideEdge && !player.grounded) fastFall = true;
    // jumping: buffered press, coyote, held bunny hop, extra jumps
    if (!steep && (player.grounded || coyote > 0) && (input.jumpBuf > 0 || (player.grounded && !player.sliding && input.jumpHeld && hopT < 0.2))) jump(false, hopT < 0.16);
    else if (input.jumpEdge && !player.grounded && airJumps > 0) { const g = w.groundAt(pos.x, pos.z, pos.y); if (!(vel.y < 0 && pos.y - g < -vel.y * 0.1)) { airJumps--; jump(true, false); } }
    horizontal(dt);
    if (!player.grounded) { const g = vel.y > 0 ? (jumping && !input.jumpHeld ? MOVE.gCut : MOVE.g) : MOVE.gFall; vel.y = Math.max(-MOVE.maxFall, vel.y - (fastFall && input.slideHeld ? Math.max(g, 95) : g) * dt); }
    const cap = capSpeed(), hs = Math.hypot(vel.x, vel.z); if (hs > cap) { const k = 1 - (1 - cap / hs) * damp(8, dt); vel.x *= k; vel.z *= k; }
    player.height = player.sliding ? 0.95 : 1.7; player.carve += ((player.sliding ? carve : 0) - player.carve) * damp(20, dt);
    const n = Math.min(6, Math.max(1, Math.ceil(Math.max(hs, Math.abs(vel.y) * 0.6) * dt / 0.36))); for (let i = 0; i < n; i++) integrate(dt / n);
    if (player.sliding && !player.dead && Math.hypot(vel.x, vel.z) > MOVE.kick) game.actors.enemies.slideHit(slideNo, Math.hypot(vel.x, vel.z));
    // fall recovery
    safeT -= dt; if (player.grounded && safeT <= 0 && !steep) { safeT = 0.5; safe.copy(pos); }
    const floor = w.groundAt(pos.x, pos.z, Infinity); if (!Number.isFinite(pos.x + pos.y + pos.z) || Math.abs(pos.x) > w.half + 4 || Math.abs(pos.z) > w.half + 4 || (pos.y < -60) || (Number.isFinite(floor) && pos.y < floor - 40)) player.teleport(safe);
    player.speed = Math.hypot(vel.x, vel.z); player.topSpeed = Math.max(player.topSpeed, player.speed); if (player.grounded && !player.sliding) { if (hopT > 0.4) player.hops = 0; stepDist += player.speed * dt; if (stepDist > 2.3) { stepDist = 0; ev('player:step'); } }
    trail.update(dt, player.sliding && player.grounded && !weak, pos, vel.x, vel.z, 0.3 + Math.abs(player.carve) * 0.25);
    if (player.sliding) { sparkT -= dt; if (sparkT <= 0) { const hard = Math.abs(carve) > 0.45; sparkT = hard ? 0.035 : 0.075; const l = player.speed || 1, sx = vel.z / l * -Math.sign(carve) * 0.35, sz = -vel.x / l * -Math.sign(carve) * 0.35; game.fx?.burst(tmp.set(pos.x + sx, pos.y + 0.08, pos.z + sz), hard ? { color: 0xffe2a8, count: 3, speed: 6.5, size: 0.08, life: 0.28, gravity: 14 } : { color: DUST[w.biome ?? 0], count: 2, speed: 2.5, size: 0.17, life: 0.4, gravity: 3 }); } }
    // model
    const py = player.yaw; if (player.speed > 0.6 && !player.dead) player.yaw = turnTo(player.yaw, Math.atan2(vel.x, vel.z), damp(17, dt));
    let dy = player.yaw - py; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); lean += (player.sliding ? (-carve * 0.42 - lean) * damp(16, dt) : (clamp(dy / dt * -0.035 * Math.min(1, player.speed / 9), -0.28, 0.28) - lean) * damp(9, dt));
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw), slope = player.grounded ? -Math.atan((gx * fx + gz * fz) * (player.sliding ? 1 : 0.25)) : 0; tilt += (slope - tilt) * damp(12, dt);
    const g = m.group; g.position.copy(pos); if (player.sink) g.position.y -= player.sink; g.rotation.order = 'YXZ'; g.rotation.set(tilt, player.yaw, lean);
    m.update(dt, { speed: player.speed, grounded: player.grounded || coyote > 0.06, sliding: player.sliding, carve: player.carve, slideT: player.slideT, vy: player.grounded ? 0 : vel.y, hurt: hurtT > 0, dead: player.dead });
    input.endStep(dt);
  };
  player.startRun = (charId) => {
    disposeModel(); const m = player.model = game.art.createCharacter(charId); game.scene.add(m.group);
    const wid = game.run?.char?.weapon; if (wid && m.hand) { try { weapon = game.art.createWeaponModel(wid); if (weapon) m.hand.add(weapon); } catch (e) { console.error('[weapon model]', e); } }
    lastMaxShield = 0; player.hp = st('maxHp'); player.shield = st('shield'); player.dead = false; player.invuln = 0; sinceHurt = 99; player.hops = 0; player.topSpeed = 0; slideIF = 0; player.slideRate = 1; player.slideMax = 2; player.slideCharges = 2; player.slideRecharge = 0; perfectNo = -1; trail.clear(); airJumps = Math.floor(st('extraJumps')); lean = tilt = 0; endSlide();
  };
  player.enterStage = () => { player.teleport(game.world.spawn); player.grounded = true; player.invuln = 1.5; player.yaw = Math.atan2(-pos.x, -pos.z) || Math.PI; rig.yaw = player.yaw; rig.pitch = 0.36; if (player.model) { player.model.group.position.copy(pos); player.model.group.rotation.set(0, player.yaw, 0); } rig.snap(); };
  function disposeModel() { if (!player.model) return; weapon?.removeFromParent(); weapon?.traverse?.((o) => o.geometry?.dispose?.()); weapon = null; game.scene.remove(player.model.group); player.model.dispose?.(); player.model = null; }
  player.disposeModel = disposeModel;
  return player;
}
