// Third-person orbit rig: collision, speed FOV, landing dip, trauma shake.
import * as THREE from 'three';
import { clamp, damp, lerp, TAU, turnTo } from './util.js';
const MIN_P = -0.55, MAX_P = 1.32;

export function createRig(game) {
  const cam = game.camera, focus = new THREE.Vector3(), want = new THREE.Vector3(), dir = new THREE.Vector3(), probe = new THREE.Vector3();
  let zoom = 8, dist = 8, clear = 1, trauma = 0, t = 0, fov = 70, dip = 0, dipV = 0, player = null, recentre = 0, roll = 0, lastYaw = 0, punch = 0, low = 0, lift = 0;
  const rig = {
    yaw: Math.PI, pitch: 0.36,
    look(dx, dy) { rig.yaw = (rig.yaw - dx) % TAU; rig.pitch = clamp(rig.pitch + dy, MIN_P, MAX_P); recentre = 0; },
    zoom(d) { zoom = clamp(zoom + d * 0.9, 4, 14); },
    recenter() { recentre = 0.45; },
    trauma: () => trauma, shake(a) { trauma = Math.min(1, trauma + a); },
    land(impact) { dipV -= clamp(impact * 0.2, 0, 5.5); },
    kick(a) { punch = Math.max(punch, a); },
    bind(p) { player = p; },
    aim(out) { return out.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)); },
    snap() { focus.copy(player.pos); focus.y += 1.5; clear = 1; dist = zoom; trauma = 0; dip = dipV = 0; rig.update(0.0001); },
    update(dt) {
      const w = game.world; if (!player || !w) return; t += dt; const p = player.pos;
      if (recentre > 0) { recentre -= dt; rig.yaw = turnTo(rig.yaw, player.yaw, damp(12, dt)); rig.pitch = lerp(rig.pitch, 0.36, damp(10, dt)); }
      if (player.dead) rig.yaw += dt * 0.35;
      // Horizontal follow is tight, vertical is soft so bunny hops do not bob the whole screen.
      low += ((player.sliding ? 1 : 0) - low) * damp(player.sliding ? 16 : 7, dt); punch *= Math.exp(-5.5 * dt); const ty = p.y + 1.55 - low * 0.55; focus.x += (p.x - focus.x) * damp(26, dt); focus.z += (p.z - focus.z) * damp(26, dt);
      focus.y += (ty - focus.y) * damp(player.grounded ? 11 : 6.5, dt); focus.y = clamp(focus.y, ty - 1.6, ty + 1.6);
      dipV += (-dip * 150 - dipV * 17) * dt; dip += dipV * dt; dip = clamp(dip, -0.7, 0.4);
      const pit = Math.min(MAX_P, rig.pitch - low * 0.09 + lift * 0.42), cp = Math.cos(pit), sp = Math.sin(pit), sy = Math.sin(rig.yaw), cy = Math.cos(rig.yaw);
      dir.set(-sy * cp, sp, -cy * cp);
      const sm = game.settings, base = game.stats?.get('moveSpeed') * 8.5 || 8.5, over = clamp((player.speed - 7) / 22, 0, 1);
      const D = zoom + over * 1.4 - low * 0.9 + punch * 1.3 + lift * 1.2; dist += (D - dist) * damp(6, dt);
      // boxed in against a cliff: swing up over it instead of staring at rock
      { const bp = Math.min(MAX_P, rig.pitch); probe.set(-sy * Math.cos(bp), Math.sin(bp), -cy * Math.cos(bp)); want.copy(focus).addScaledVector(probe, dist); let q = 1; try { q = w.cameraClear(focus, want); } catch { /* keep */ } lift += ((q < 0.62 ? clamp((0.75 - q) * 2.2, 0, 1) : 0) - lift) * damp(q < 0.62 ? 7 : 2.2, dt); }
      want.copy(focus).addScaledVector(dir, dist);
      let c = 1; try { c = w.cameraClear(focus, want); } catch { c = 1; } if (!(c >= 0)) c = 1;
      // Terrain between focus and camera
      for (let i = 1; i <= 6; i++) { const k = i / 6; if (k > c) break; probe.copy(focus).addScaledVector(dir, dist * k); if (w.groundAt(probe.x, probe.z, probe.y) > probe.y - 0.1 && k > 0.2) { c = Math.min(c, k - 0.12); break; } }
      c = clamp(c, 0.16, 1); clear += (c - clear) * damp(c < clear ? 28 : 5, dt);
      cam.position.copy(focus).addScaledVector(dir, dist * clear); cam.position.y += dip;
      const g = w.groundAt(cam.position.x, cam.position.z, cam.position.y) + 0.45; if (cam.position.y < g) cam.position.y = g;
      // Look slightly above the player so the horizon and incoming hordes stay visible.
      const up = lerp(0.95, 0.2, clear < 0.5 ? 1 : 0) * clamp(1 - rig.pitch, 0.1, 1);
      probe.set(focus.x, focus.y + up + dip * 0.6, focus.z); cam.up.set(0, 1, 0); cam.lookAt(probe);
      let dy = rig.yaw - lastYaw; lastYaw = rig.yaw; if (Math.abs(dy) > 1) dy = 0; roll += (clamp(dy * 0.5, -0.03, 0.03) + player.carve * low * 0.13 - roll) * damp(low > 0.3 ? 13 : 7, dt);
      trauma = Math.max(0, trauma - dt * 1.5); const s = trauma * trauma, n = (a, b) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 1.73 + b * 2.1) * 0.4;
      cam.rotateZ(roll + n(41, 3) * s * 0.055); cam.rotateX(n(47, 1) * s * 0.05); cam.rotateY(n(53, 5) * s * 0.05);
      cam.position.x += n(61, 2) * s * 0.35; cam.position.y += n(57, 7) * s * 0.35;
      fov += ((sm.fov || 70) + clamp((player.speed - base * 1.05) * 0.8, 0, 15) + low * 5 + punch * 11 - fov) * damp(punch > 0.3 ? 24 : 7, dt);
      if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix(); }
    },
  };
  return rig;
}
