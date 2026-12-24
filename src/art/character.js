// Character runtime: procedural animation (pose blending + springs) on top of the sculpted rigs.
import * as THREE from 'three';
import { CHAR_BUILDERS } from './characters.js';
import { updateSprings, damp, clamp, ease } from './rig.js';
const KEYS = ['y', 'sq', 'hx', 'hy', 'hz', 'tx', 'ty', 'tz', 'nx', 'ny', 'nz', 'aLx', 'aLz', 'aRx', 'aRz', 'eL', 'eR', 'lL', 'lR', 'lLz', 'lRz', 'kL', 'kR'];
const POSES = {
  jump: { y: 0.02, sq: 0.12, hx: 0.05, tx: -0.08, nx: -0.25, aLx: -2.5, aLz: 0.55, aRx: -2.2, aRz: 0.6, eL: -0.3, eR: -0.4, lL: -0.75, lR: 0.35, kL: 1.3, kR: 0.7 },
  // low on one hip: leading leg shot out, other knee tucked under, off hand dragging behind, weapon arm up in guard
  slide: { hx: -1.02, hy: 0.42, hz: 0.12, tx: 0.12, ty: -0.2, nx: 0.8, ny: -0.24, aLx: 1.55, aLz: 0.62, aRx: -1.15, aRz: 0.75, eL: -0.05, eR: -1.05, lL: -0.44, lR: -0.78, lLz: 0.05, lRz: 0.3, kL: 0.0, kR: 2.05, sq: -0.05 },
  tuck: { y: 0.05, sq: -0.05, hx: 0.42, tx: 0.3, nx: -0.5, aLx: 0.85, aLz: 0.55, aRx: 0.55, aRz: 0.7, eL: -0.5, eR: -0.9, lL: -1.75, lR: -1.35, lLz: 0.12, lRz: 0.12, kL: 2.2, kR: 1.9 },
  cheer: { aLx: -2.8, aLz: 0.4, aRx: -2.8, aRz: 0.4, eL: -0.3, eR: -0.3, nx: -0.25, sq: 0.03 },
};
export function buildCharacter(id) {
  const { k, style } = (CHAR_BUILDERS[id] || CHAR_BUILDERS.grubb)(), rig = k.build({ rim: 2.1, fill: 0.34 }), B = rig.bones, S = style; let hipY = k.hipY;
  rig.mat.uniforms.uRimC.value.setRGB(1.0, 0.8, 0.46); // bone-gold edge light: the player always pops from the ash
  { const L = hipY + B.legL.position.y, q = S.legs ?? 1.16; B.legL.scale.y = B.legR.scale.y = q; hipY += L * (q - 1); B.head.scale.setScalar(S.headS ?? 0.9); }
  const hand = new THREE.Object3D(); hand.name = 'hand'; hand.position.set(...k.handAt); hand.rotation.set(1.25, 0, 0.32); B.foreR.add(hand);
  const group = new THREE.Group(); group.add(rig.group);
  const cur = {}, tgt = {}; for (const q of KEYS) cur[q] = tgt[q] = 0;
  let t = Math.random() * 10, ph = 0, wR = 0, wA = 0, wF = 0, wS = 0, wT = 0, tuck = 0, slideClock = 0, deadT = 0, hurtT = 0, land = 0, landV = 0, prevG = true, prevVy = 0, prevYaw = 0, atk = 9, atkDur = 0.3, lastBob = 0, pop = 0, first = true;
  const add = (o, w) => { for (const q in o) tgt[q] += o[q] * w; };
  const api = { group, hand, height: 1.7, id, tris: rig.tris, mesh: rig.mesh, material: rig.mat,
    attack(dur = 0.28) { atk = 0; atkDur = dur; pop = 1; },
    update(dt, st = {}) {
      dt = clamp(dt || 0, 0, 0.1); t += dt; const sp = st.speed || 0, grounded = st.grounded !== false, vy = st.vy || 0, dead = !!st.dead, pose = st.pose;
      const run = grounded && !st.sliding && !dead ? clamp(sp / 6, 0, 1.25) : 0;
      wR = damp(wR, run, 14, dt); const sl = st.sliding && !dead, sT = sl ? (st.slideT ?? (slideClock += dt)) : (slideClock = 0), snap = sl ? clamp(1 - sT / 0.12, 0, 1) : 0, carve = clamp(st.carve || 0, -1, 1); wS = damp(wS, sl ? 1 : 0, sl ? 42 : 13, dt);
      if (sl) tuck = 0.14; else if (grounded) tuck = Math.max(0, tuck - dt); wT = damp(wT, !grounded && !dead && !sl && tuck > 0 ? 1 : 0, 20, dt); const air = !grounded && !dead && !st.sliding; wA = damp(wA, air && vy > -1.5 && tuck <= 0 ? 1 : 0, 14, dt); wF = damp(wF, air && vy <= -1.5 && tuck <= 0 ? 1 : 0, 10, dt);
      if (grounded && !prevG) { landV = -clamp(-prevVy * 0.4, 1.6, 6.5); } prevG = grounded; if (!grounded) prevVy = vy;
      landV += (-land * 190 - landV * 17) * dt; land = clamp(land + landV * dt, -0.34, 0.16); const crouch = Math.max(0, -land) * 3;
      ph += dt * (6.6 + sp * 0.82) * S.f * (wR > 0.02 ? 1 : 0); const s = Math.sin(ph), c = Math.cos(ph), w = wR * (1 - wA) * (1 - wS) * (1 - wT);
      for (const q of KEYS) tgt[q] = 0;
      // idle
      const br = Math.sin(t * 2.3), iw = Math.max(0, 1 - wR - wA - wF - wS - wT); tgt.aLz = S.armZ + br * 0.03; tgt.aRz = S.armZ + br * 0.03; tgt.eL = S.el * 0.45; tgt.eR = S.el * 0.75; tgt.aRx = -0.22; tgt.nx = br * 0.025; tgt.tx = (S.hunch || 0);
      tgt.sq = br * 0.018 * iw; tgt.ny = iw * (Math.sin(t * 0.7) > 0.75 ? 0.5 : Math.sin(t * 0.43) < -0.8 ? -0.55 : 0) * (pose === 'portrait' ? 0 : 1); tgt.nz = iw * Math.sin(t * 0.9) * 0.05;
      if (S.disco) { const b = Math.sin(t * 5); tgt.hz += iw * b * 0.1; tgt.tz -= iw * b * 0.13; tgt.lL -= iw * Math.max(0, b) * 0.35; tgt.kL += iw * Math.max(0, b) * 0.6; tgt.nx += iw * Math.abs(b) * 0.12; tgt.aLx += iw * (-0.5 + b * 0.35); tgt.eL -= iw * 0.7; }
      if (S.flex) { tgt.aLz += iw * 0.25; tgt.eL -= iw * 0.5; tgt.sq += iw * br * 0.012; } if (S.posh) { tgt.nx -= iw * 0.12; } if (S.wild) { tgt.nz += iw * (Math.sin(t * 3.1) > 0.93 ? 0.35 : 0); }
      if (S.robot) { tgt.ny = iw * Math.round(Math.sin(t * 0.8) * 1.4) * 0.12; tgt.y += iw * (Math.sin(t * 6) > 0 ? 0.008 : 0); }
      // run
      if (w > 0.01) {
        const st2 = S.stride * 1.2, sw = S.armSwing; tgt.lL += w * (-s * st2 - 0.12); tgt.lR += w * (s * st2 - 0.12); tgt.kL += w * (Math.max(0, c) * 1.35 + 0.15); tgt.kR += w * (Math.max(0, -c) * 1.35 + 0.15);
        tgt.y += w * (Math.abs(c) * S.bounce * 1.35 - 0.05); tgt.sq += w * (Math.pow(Math.abs(c), 0.6) - 0.62) * 0.17; tgt.hx += w * (S.lean + 0.14); tgt.hz += w * s * S.sway * 0.55; tgt.tz -= w * s * S.sway * 0.4; tgt.hy += w * s * 0.14; tgt.ty -= w * s * 0.28; tgt.ny += w * s * 0.14; tgt.nx += w * (-S.lean * 0.75 + Math.abs(s) * 0.06); tgt.nz -= w * s * S.sway * 0.3;
        if (S.naruto) { tgt.aLx += w * 1.05; tgt.aRx += w * 0.9; tgt.aLz += w * 0.1; tgt.eL += w * 0.35; tgt.eR += w * 0.3; }
        else { tgt.aLx += w * s * 1.0 * sw; tgt.aRx -= w * (s * 0.7 * sw - 0.05); tgt.eL += w * S.el * 0.65; tgt.eR += w * S.el * 0.4; }
        if (S.wild) { tgt.aLz += w * 0.35; tgt.aLx -= w * 0.7; tgt.tz += w * c * 0.06; } if (S.flap) { tgt.aLz += w * (0.35 + Math.abs(s) * 0.35); } if (S.flex) { tgt.aLz += w * 0.1; }
      }
      if (crouch > 0.01 && !sl) { tgt.y -= crouch * 0.12; tgt.lL -= crouch * 0.8; tgt.lR -= crouch * 0.6; tgt.kL += crouch * 1.5; tgt.kR += crouch * 1.3; tgt.tx += crouch * 0.4; tgt.aLz += crouch * 0.5; tgt.aRz += crouch * 0.4; }
      if (wA > 0.01) add(POSES.jump, wA); if (wT > 0.01) { tgt.aLz *= 1 - wT; tgt.aRz *= 1 - wT; add(POSES.tuck, wT); }
      if (wF > 0.01) { const f = t * 21; add({ sq: 0.05, hx: 0.12, nx: 0.15, aLx: -0.6 + Math.sin(f) * 0.9, aLz: 1.35 + Math.cos(f) * 0.35, aRx: -0.6 - Math.sin(f) * 0.8, aRz: 1.25 + Math.cos(f + 1) * 0.3, eL: -0.3, eR: -0.3, lL: Math.sin(f * 0.8) * 0.65 - 0.25, lR: -Math.sin(f * 0.8) * 0.65 - 0.25, kL: 0.6, kR: 0.6, lLz: 0.2, lRz: 0.2 }, wF); if (S.flap) { tgt.aLz += Math.sin(t * 34) * 0.7 * wF; tgt.aRz += Math.sin(t * 34) * 0.7 * wF; } }
      if (wS > 0.01) {
        tgt.aLz *= 1 - wS; tgt.aRz *= 1 - wS; add(POSES.slide, wS); const cv = carve * wS, out = Math.max(0, -cv), inn = Math.max(0, cv);
        tgt.y += -wS * (hipY - 0.2) + Math.sin(t * 34) * 0.007 * wS - snap * 0.05; tgt.hx -= snap * 0.3; tgt.sq -= snap * 0.16; tgt.nx += snap * 0.25;
        // carve: weight drops into the turn, shoulders and gaze lead it, the inside hand digs in
        tgt.hz -= cv * 0.34; tgt.ty += cv * 0.45; tgt.ny += cv * 0.55; tgt.nz += cv * 0.22; tgt.hy += cv * 0.3; tgt.aLz += inn * 0.45 + out * 0.5; tgt.aLx -= inn * 0.35 + out * 0.9; tgt.lLz += inn * 0.35; tgt.lL -= out * 0.12 + inn * 0.24; tgt.aRx += out * 1.3; tgt.aRz += out * 0.25; tgt.eR += out * 0.8; tgt.lRz += out * 0.4;
      }
      if (pose === 'cheer' || pose === 'victory') { add(POSES.cheer, 1); tgt.y += Math.abs(Math.sin(t * 6)) * 0.16; tgt.hy += Math.sin(t * 3) * 0.25; } else if (pose === 'dance') { const b = Math.sin(t * 7); tgt.hy += b * 0.5; tgt.tz += b * 0.2; tgt.aLx -= 1.4 + b * 0.8; tgt.aRx -= 1.4 - b * 0.8; tgt.y += Math.abs(b) * 0.08; } else if (pose === 'portrait') { tgt.hy = -0.1; tgt.ny = 0.05; tgt.aLz = S.armZ + 0.15; }
      // attack swing on the weapon arm
      atk += dt; const at = atk / atkDur; let aw = 0; if (at < 1 && !dead) { aw = 1 - at * at * at; const e = at < 0.22 ? at / 0.22 : 1, r = ease(clamp((at - 0.18) / 0.4, 0, 1)); tgt.aRx = tgt.aRx * (1 - aw) + aw * (-2.7 * e + r * 2.3); tgt.aRz = tgt.aRz * (1 - aw) + aw * 0.45; tgt.eR = tgt.eR * (1 - aw) + aw * -0.25; tgt.ty += aw * (-0.55 * e + r * 1.0); tgt.tx += aw * r * 0.15; }
      // hurt flinch
      if (st.hurt) hurtT = Math.max(hurtT, typeof st.hurt === 'number' ? clamp(st.hurt, 0, 1) : 1); hurtT = Math.max(0, hurtT - dt * 4.5); if (hurtT > 0) { const h = hurtT; tgt.tx -= h * 0.5; tgt.nx -= h * 0.4; tgt.nz += h * Math.sin(t * 50) * 0.25; tgt.sq -= h * 0.14; tgt.aLz += h * 0.7; tgt.aRz += h * 0.4; }
      rig.mat.uniforms.uFlash.value = hurtT > 0.4 ? (hurtT - 0.4) * 1.3 : 0; rig.mat.uniforms.uFlashColor.value.setRGB(1.3, 0.25, 0.2);
      const rate = first ? 1e4 : at < 1 ? 45 : snap > 0 ? 60 : 24; first = false; for (const q of KEYS) cur[q] = damp(cur[q], tgt[q], rate, dt); const p = cur;
      let sq = p.sq + land, spin = 0, dy = 0, dz = 0;
      if (dead) { deadT += dt; const d = deadT, f = clamp(d / 0.62, 0, 1); spin = -(ease(f) * (Math.PI * 2.5)); dy = Math.sin(f * Math.PI) * 0.95 + (f >= 1 ? Math.abs(Math.sin(clamp((d - 0.62) / 0.45, 0, 1) * Math.PI)) * 0.2 : 0) - f * (hipY - 0.26); dz = -f * 0.7; const fl = 1 - clamp((d - 0.7) / 0.5, 0, 1); p.aLz = 1.45 + Math.sin(d * 25) * 0.4 * fl; p.aRz = 1.35 - Math.sin(d * 25) * 0.4 * fl; p.aLx = p.aRx = 0; p.lLz = p.lRz = 0.35; p.lL = Math.sin(d * 22) * 0.6 * fl - 0.1; p.lR = -Math.sin(d * 22) * 0.6 * fl - 0.1; p.kL = p.kR = 0.2 + fl * 0.4; p.hx = p.tx = 0; p.nx = -0.15; sq = f >= 1 ? -0.25 * Math.exp(-(d - 0.62) * 9) * Math.cos((d - 0.62) * 30) : 0.05; } else deadT = 0;
      hand.rotation.x = damp(hand.rotation.x, pose === 'cheer' || pose === 'victory' ? 2.9 : 1.25, 12, dt);
      B.root.scale.set(1 - sq * 0.55, 1 + sq, 1 - sq * 0.55);
      B.hips.position.set(0, hipY + p.y + dy, dz); B.hips.rotation.set(p.hx + spin, p.hy, p.hz); B.torso.rotation.set(p.tx, p.ty, p.tz); B.head.rotation.set(p.nx, p.ny, p.nz);
      B.armL.rotation.set(p.aLx, 0, p.aLz); B.armR.rotation.set(p.aRx, 0, -p.aRz); B.foreL.rotation.x = p.eL; B.foreR.rotation.x = p.eR; B.legL.rotation.set(p.lL, 0, p.lLz); B.legR.rotation.set(p.lR, 0, -p.lRz); B.shinL.rotation.x = p.kL; B.shinR.rotation.x = p.kR;
      // secondary motion
      const yaw = group.rotation.y; let dyw = yaw - prevYaw; if (dyw > 3.2) dyw -= 6.283; if (dyw < -3.2) dyw += 6.283; prevYaw = yaw; const bob = p.y, kick = clamp((bob - lastBob) * 6, -0.6, 0.6); lastBob = bob;
      updateSprings(rig.springs, Math.max(dt, 1e-4), t, dead ? 0 : sp * (1 + wS * 0.7), clamp(vy, -12, 12), dt > 0 ? clamp(dyw / dt, -8, 8) : 0, kick - landV * 0.03 - snap * 0.25);
      if (S.steam) for (let i = 0; i < 3; i++) { const b = B['steam' + i], q = (t * 0.55 + i / 3) % 1; b.position.set(Math.sin(t * 2 + i * 2 + q * 4) * 0.06, 0.28 + q * 0.42, -q * sp * 0.05); b.scale.setScalar(Math.sin(q * Math.PI) * 1.05 + 0.001); b.rotation.y = t + i; }
      if (S.robot) { pop = Math.max(0, pop - dt * 3); const a = Math.max(0, wA) + pop; B.toast1.position.y = damp(B.toast1.position.y, (wR > 0.2 ? Math.abs(c) * 0.06 : 0) + a * 0.3, 20, dt); B.toast2.position.y = damp(B.toast2.position.y, -0.06 + (wR > 0.2 ? Math.abs(s) * 0.06 : 0) + a * 0.22, 20, dt); }
    },
    dispose() { rig.dispose(); group.removeFromParent(); } };
  api.update(0.001, {}); return api;
}
