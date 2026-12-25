// Staged moments: how a run begins, and how it ends. Everything here is skippable and none of it touches the rules.
import * as THREE from 'three';
import { clamp, lerp, TAU } from './util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sm = (k) => (k = clamp(k, 0, 1), k * k * (3 - 2 * k)), out3 = (k) => 1 - (1 - clamp(k, 0, 1)) ** 3, back = (k) => (k = clamp(k, 0, 1), 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
const FULL = 6.2, SHORT = 1.35, STAGE = 5.0;

export function createCinema(game, rig, player) {
  const cam = game.camera, fx = () => game.fx, sfx = (n, o) => game.ui?.sfx?.(n, o), p1 = V(), l1 = V(), q0 = new THREE.Quaternion(), M = new THREE.Matrix4(), tmp = V(), props = []; let film = null, death = null;
  const room = [], ground = (x, z, y = 1e9) => { const g = game.world.groundAt(x, z, y); return Number.isFinite(g) ? g : 0; };
  const add = (o) => { game.scene.add(o); props.push(o); return o; }, drop = () => { for (const o of props) { game.scene.remove(o); o.traverse?.((q) => { q.geometry?.dispose(); for (const m of [].concat(q.material || [])) { m.map?.dispose(); m.dispose(); } }); } props.length = 0; };

  // --------------------------------------------------------------- beginnings
  // kind: 'full' first run from the menu, 'short' straight back in, 'stage' through a gate
  function start(kind) {
    stop(); if (!game.world || !player.model) return; const P = player.pos.clone(), yaw = player.yaw, g = game.world.interactables.find((i) => i.type === 'portal')?.pos || game.world.arena, dur = kind === 'short' ? SHORT : kind === 'stage' ? STAGE : FULL;
    const gx = P.x - g.x, gz = P.z - g.z, gl = Math.hypot(gx, gz) || 1, ux = gx / gl, uz = gz / gl; film = { kind, dur, t: 0, P, yaw, g: V(g.x, ground(g.x, g.z), g.z), ux, uz, gl, born: false, fell: false, swung: false, pts: null };
    if (kind !== 'short') { // one unbroken move: under the skull, up over the trees, down to whoever just woke
      const at = (k, side, h) => { const x = g.x + ux * gl * k - uz * side, z = g.z + uz * gl * k + ux * side; return V(x, ground(x, z) + h, z); }, fr = V(P.x + Math.sin(yaw + 0.5) * 3.7, P.y + 0.85, P.z + Math.cos(yaw + 0.5) * 3.7); film.pts = new THREE.CatmullRomCurve3([at(12 / gl, 3.5, 1.5), at(20 / gl, 6, 5.5), at(0.42, 9, 17), at(0.74, 4, 11), fr], false, 'centripetal'); film.sub = kind === 'stage' ? 0.62 : 0.6;
    }
    player.model.group.visible = kind === 'stage'; game.events.emit('cine:start', { kind, dur }); if (kind !== 'short') { sfx('whoosh', { pitch: 0.55, vol: 0.8 }); }
  }
  function stop(skip) { if (!film) return; const m = player.model; if (m) { m.group.visible = true; m.group.position.copy(film.P); m.group.rotation.set(0, film.yaw, 0); } film = null; game.events.emit('cine:end', { skip: !!skip }); game.actors.input.onResume?.(); }
  function actor(f, t, dt) {
    const m = player.model, G = m.group; if (!m) return; const T0 = f.kind === 'short' ? 0.08 : f.kind === 'stage' ? 2.55 : 3.45, a = t - T0; let y = 0, st = { speed: 0, grounded: true, vy: 0 };
    if (a < 0) { if (f.kind !== 'stage') G.visible = false; else G.position.set(f.P.x, f.P.y + 60, f.P.z); if (f.kind === 'full' && t > T0 - 1) heave(f, (t - T0 + 1), t); if (f.kind === 'full' && t > T0 - 0.75 && ((t * 60) | 0) % 9 === 0) { fx()?.burst(tmp.set(f.P.x + (Math.random() - 0.5) * 0.8, f.P.y + 0.05, f.P.z + (Math.random() - 0.5) * 0.8), { color: 0x6b5a45, count: 5, speed: 3, size: 0.17, life: 0.5, gravity: 14 }); sfx('dig', { vol: 0.7, pitch: 0.8 + Math.random() * 0.4 }); rig.shake(0.12); } return; }
    G.visible = true;
    if (f.kind === 'stage') { const fall = 0.42; if (a < fall) { y = 15 * (1 - (a / fall) ** 2 * 0.999); st = { grounded: false, vy: -16, speed: 0 }; } else if (!f.born) { f.born = true; fx()?.explosion?.({ x: f.P.x, y: f.P.y + 0.1, z: f.P.z }, 3.4, 0xe9dfc8, { quiet: true }); fx()?.ring(f.P, 7, 0xe9dfc8, 0.5); rig.shake(0.7); sfx('slam'); } }
    else { // up through the turf, over, down
      if (!f.born) { f.born = true; if (f.mound) f.mound.visible = false; for (let i = 0; i < 3; i++) fx()?.burst(tmp.set(f.P.x, f.P.y + 0.1, f.P.z), { color: [0x5b4a38, 0x7a6750, 0x4d6048][i], count: 16, speed: 7 + i * 2, size: 0.26, life: 0.9, gravity: 15 }); fx()?.smoke?.(f.P.x, f.P.y + 0.2, f.P.z, 1.1, '#6d5f4c', 6, 0.8, 1.6); rig.shake(0.5); sfx('tomb', { vol: 0.8 }); sfx('dig'); if (f.kind === 'full') hole(f); }
      const h = f.kind === 'short' ? 0.34 : 0.46, u = a / h; if (u < 1) { y = -1.7 + 1.7 * out3(u * 1.7) + 1.15 * 4 * clamp(u, 0, 1) * (1 - clamp(u, 0, 1)); st = { grounded: false, vy: 7 - 14 * u, speed: 0 }; } else if (!f.fell) { f.fell = true; rig.shake(0.3); sfx('land'); fx()?.burst(tmp.copy(f.P), { color: 0x7a6750, count: 9, speed: 4, size: 0.18, life: 0.4, gravity: 9 }); }
    }
    if (!f.swung && a > (f.kind === 'short' ? 0.42 : 0.85)) { f.swung = true; m.attack?.(0.42); sfx('sweep', { vol: 0.5 }); }
    G.position.set(f.P.x, f.P.y + y, f.P.z); G.rotation.set(0, f.yaw, 0); m.update(dt, st);
  }
  // the ground thinks about it first
  function heave(f, k, t) { if (!f.mound) { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + (((p.getX(i) * 12.9 + p.getZ(i) * 78.2 + p.getY(i) * 37.7) * 43.7) % 1) * 0.16; p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n); } g.computeVertexNormals(); f.mound = add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x8b7a5c, flatShading: true }))); f.mound.castShadow = f.mound.receiveShadow = true; } const s = sm(k) * (1 + Math.sin(t * 38) * 0.05 * k); f.mound.position.set(f.P.x + Math.sin(t * 47) * 0.02 * k, f.P.y - 0.1, f.P.z); f.mound.scale.set(0.95 * s + 0.01, 0.5 * s * k + 0.01, 1.1 * s + 0.01); }
  // the grave it came out of
  function hole(f) { const g = new THREE.CircleGeometry(0.95, 14), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = 0.8 + ((i * 37) % 10) * 0.035; p.setXY(i, p.getX(i) * k * 0.8, p.getY(i) * k * 1.2); } g.rotateX(-Math.PI / 2); const m = add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0c0907, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))); tmp.set(0, 1, 0); const n = game.world.normalAt(f.P.x, f.P.z, V()); m.quaternion.setFromUnitVectors(tmp, n); m.rotateY(f.yaw); m.position.set(f.P.x, f.P.y + 0.05, f.P.z); m.renderOrder = 1;
    const dirt = new THREE.MeshLambertMaterial({ color: 0x9a8262, flatShading: true }); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, r = 0.95 + (i % 3) * 0.13, x = f.P.x + Math.sin(a + f.yaw) * r * 0.85, z = f.P.z + Math.cos(a + f.yaw) * r * 1.2, b = add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.17 + (i * 7 % 5) * 0.035, 0), dirt)); b.position.set(x, ground(x, z, f.P.y + 1) + 0.04, z); b.rotation.set(i, i * 2, i * 3); b.castShadow = b.receiveShadow = true; } }
  function shoot(f, t) {
    const P = f.P, c = p1, l = l1; let fov = 52; const S = (x) => Math.sin(f.yaw + x), C = (x) => Math.cos(f.yaw + x);
    if (f.kind === 'short') { const k = sm(t / 0.95), a = lerp(0.55, Math.PI * 0.98, k), d = lerp(3.1, 5.6, k); c.set(P.x + S(a) * d, P.y + lerp(0.5, 2.6, k), P.z + C(a) * d); l.set(P.x, P.y + lerp(0.8, 1.6, k), P.z); fov = 58; }
    else { const T1 = f.dur * f.sub, e = t / T1; if (e < 1) { const k = e < 0.3 ? 0.2 * sm(e / 0.3) + 0.0 : lerp(0.2, 1, sm((e - 0.3) / 0.7)); f.pts.getPoint(clamp(k, 0, 1), c); const q = sm((e - 0.36) / 0.34); l.set(lerp(f.g.x, P.x, q), lerp(f.g.y + 7.5, P.y + 0.6, q), lerp(f.g.z, P.z, q)); fov = lerp(50, 62, Math.sin(clamp(e, 0, 1) * Math.PI)); }
      else { const k = (t - T1) / (f.dur - T1), a = 0.5 + 0.75 * k, d = lerp(3.7, 3.0, sm(k)); c.set(P.x + S(a) * d, P.y + lerp(0.85, 0.7, k), P.z + C(a) * d); l.set(P.x, P.y + lerp(0.6, 1.15, sm(k * 2)), P.z); fov = lerp(50, 44, k); } }
    const g = ground(c.x, c.z, c.y + 2) + 0.45; if (c.y < g) c.y = g; M.lookAt(c, l, cam.up.set(0, 1, 0)); q0.setFromRotationMatrix(M);
    const k = sm((t - (f.dur - (f.kind === 'short' ? 0.55 : 0.8))) / (f.kind === 'short' ? 0.55 : 0.8)); // hand the camera over without a cut
    const sx = cam.position.x, sy = cam.position.y, sz = cam.position.z, base = cam.fov; if (k > 0) { // swing round the outside of the hero instead of cutting through
      const a0 = Math.atan2(c.x - P.x, c.z - P.z), a1 = Math.atan2(sx - P.x, sz - P.z), d0 = Math.hypot(c.x - P.x, c.z - P.z), d1 = Math.hypot(sx - P.x, sz - P.z); let da = a1 - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); if (f.kind !== 'short' && da < 0) da += TAU; const a = a0 + da * k, d = lerp(d0, d1, k); c.set(P.x + Math.sin(a) * d, lerp(c.y, sy, k), P.z + Math.cos(a) * d); tmp.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(8).add(V(sx, sy, sz)); l.lerp(tmp, k); M.lookAt(c, l, cam.up); q0.setFromRotationMatrix(M); }
    cam.position.copy(c); cam.quaternion.copy(q0); cam.fov = lerp(fov, base, k); cam.updateProjectionMatrix(); f.fov = base;
  }

  // ------------------------------------------------------------------ endings
  // struck, thrown, and then the ground takes delivery
  function die(source) {
    dropDeath(); const P = player.pos; death = { t: 0, r: 0, src: source, pool: null, hands: [], sink: 0, tomb: null, y0: null, dug: false, yaw: 0 }; game.slowmo(1.05, 0.2); game.post.u.cut && (game.post.u.cut.value = 1); fx()?.lines?.(P, 5, 0xf4ead2, 16, 0.35, 1.2); fx()?.splatter?.(P.x, P.y + 1, P.z, 2.2); game.events.emit('cine:death', {});
  }
  function dropDeath() { death = null; player.sink = 0; if (game.post.u.cut) game.post.u.cut.value = 0; if (player.model) player.model.group.visible = true; }
  function buildPool(d) {
    // under the middle of the body, wherever it came to rest
    const P = player.pos.clone(), a = V(), b = V(); d.px = P.x; d.pz = P.z; let hip = null, head = null; player.model.group.traverse((o) => { if (o.isBone && o.name === 'hips') hip = o; else if (o.isBone && o.name === 'head') head = o; }); if (hip && head) { hip.getWorldPosition(a); head.getWorldPosition(b); P.x = lerp(a.x, b.x, 0.45); P.z = lerp(a.z, b.z, 0.45); }
    const y = ground(P.x, P.z, P.y + 1), n = game.world.normalAt(P.x, P.z, V(), y).clone(), g = new THREE.CircleGeometry(1, 40), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = (i - 1) / 40 * TAU, k = 0.9 + 0.11 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 9) + 0.05 * Math.sin(a * 14 + 2); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } g.rotateX(-Math.PI / 2);
    d.c = V(P.x, y, P.z); d.pool = add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x050406, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 }))); d.pool.quaternion.setFromUnitVectors(V(0, 1, 0), n); d.pool.position.set(P.x, y + 0.07, P.z); d.pool.renderOrder = 2;
    const mat = new THREE.MeshLambertMaterial({ color: 0x0d0a10, flatShading: true, emissive: 0x020103 }); for (let i = 0; i < 8; i++) { const h = add(hand(mat)), a = i / 8 * TAU + 0.3; h.userData = { a, r: 1.15 + (i % 3) * 0.16, t: -i * 0.045, s: 0.85 + (i % 4) * 0.13 }; h.visible = false; d.hands.push(h); }
  }
  // an arm of ink: forearm, palm, five long fingers, curled over at the top
  function hand(mat) {
    const g = new THREE.Group(), seg = (a, b, r0, r1) => { const L = a.distanceTo(b), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, 5, 1), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); m.castShadow = true; g.add(m); return m; };
    seg(V(0, -0.6, 0), V(0.04, 0.55, 0.05), 0.12, 0.085); seg(V(0.04, 0.55, 0.05), V(0, 0.98, -0.12), 0.085, 0.07); const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), mat); palm.position.set(0, 1.06, -0.18); palm.scale.set(1.15, 0.8, 0.8); g.add(palm);
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.062, k = i === 0 ? 0.7 : 1 - Math.abs(i - 2) * 0.09; const a = V(x, 1.1, -0.22), b = V(x * 1.7, 1.2 * (0.9 + 0.1 * k), -0.4 * k - 0.05), c = V(x * 1.9, 0.98, -0.62 * k); seg(a, b, 0.034, 0.028); seg(b, c, 0.028, 0.008); } return g;
  }
  function buildTomb(d) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d'), run = game.run, nm = run?.char?.name || ''; g.fillStyle = '#8d8a80'; g.fillRect(0, 0, 256, 320); for (let i = 0; i < 900; i++) { g.fillStyle = i & 1 ? '#7f7c7340' : '#a19e9340'; g.fillRect((i * 97) % 256, (i * 61) % 320, 3 + i % 9, 1 + i % 3); }
    g.fillStyle = '#1b1713'; g.textAlign = 'center'; const T = Math.floor(run?.time || 0), line = (s, y, f, max = 214) => { g.font = `${f}px Gallows, Georgia, serif`; const w = g.measureText(s).width; if (w > max) g.font = `${f * max / w}px Gallows, Georgia, serif`; g.fillText(s, 128, y); }; line('Here lies', 96, 46, 170); line(nm, 170, 84); g.fillRect(40, 190, 176, 7); line(`${Math.floor(T / 60)}:${String(T % 60).padStart(2, '0')}`, 262, 74);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Shape(); s.moveTo(-0.62, 0); s.lineTo(-0.62, 1.15); s.absarc(0, 1.15, 0.62, Math.PI, 0, true); s.lineTo(0.62, 0); const geo = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 9 }); geo.translate(0, 0, -0.13); const uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.3 + 0.5, (p.getY(i) + 0.02) / 1.82);
    const t = add(new THREE.Group()), m = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ map: tx }), new THREE.MeshLambertMaterial({ color: 0x6b685f })]); m.castShadow = m.receiveShadow = true; t.add(m); d.tomb = t; d.yaw = Math.atan2(cam.position.x - d.c.x, cam.position.z - d.c.z); t.rotation.set(0, d.yaw, 0); t.position.copy(d.c);
  }
  function deathStep(raw, dt) {
    const d = death, m = player.model; if (!d || !m) return; d.r += raw; d.t += dt; const u = game.post.u.cut; if (u) u.value = d.r < 0.085 ? 1 : 0; const P = player.pos;
    // they make room, out of respect or appetite
    if (dt > 0) for (const e of game.actors.enemies.query(P.x, P.z, 4.2, room)) if (!e.boss) { const x = e.pos.x - P.x, z = e.pos.z - P.z, l = Math.hypot(x, z) || 1, k = (4.6 - l) * 7 * dt; if (k > 0) { e.pos.x += x / l * k; e.pos.z += z / l * k; } }
    if (!d.pool && d.r > 1.42 && player.grounded) { buildPool(d); d.p0 = d.r; sfx('drag'); } if (!d.pool) return;
    const t = d.r - d.p0; P.x = d.px; P.z = d.pz; const s = out3(t / 0.45) * (1 - sm((t - 1.42) / 0.35)); d.pool.scale.setScalar(Math.max(0.001, 1.75 * s)); d.pool.visible = s > 0.01;
    d.hands.forEach((h, i) => { const q = h.userData, a = t - 0.14 + q.t, rise = back(a / 0.26), pull = sm((a - 0.42) / 0.62); h.visible = a > 0 && pull < 0.995; const r = lerp(q.r, 0.28, sm(a / 0.6)), w = Math.sin(a * 9 + i) * 0.1 * (1 - pull); h.position.set(d.c.x + Math.sin(q.a) * r, d.c.y - 1.25 + 1.2 * rise * q.s - pull * 1.7, d.c.z + Math.cos(q.a) * r); h.rotation.set(0, q.a, 0); h.rotateX(-0.12 - 0.42 * sm((a - 0.2) / 0.25) + w); h.scale.setScalar(q.s); });
    player.sink = 1.9 * sm((t - 0.55) / 0.72) ** 1.3 + (t > 0.5 && t < 0.62 ? 0.06 : 0); if (t > 1.3) m.group.visible = false; if (t > 0.5 && t < 1.2 && ((d.r * 60) | 0) % 5 === 0) fx()?.splatter?.(d.c.x + (Math.random() - 0.5), d.c.y + 0.1, d.c.z + (Math.random() - 0.5), 0.5);
    if (t > 1.5 && !d.tomb) { buildTomb(d); } if (d.tomb) { const a = t - 1.5, k = back(a / 0.24); d.tomb.position.y = d.c.y - 1.95 + 1.9 * k; d.tomb.rotation.z = 0.05 + 0.1 * Math.exp(-a * 6) * Math.sin(a * 26); if (!d.dug && a > 0.1) { d.dug = true; sfx('tomb'); rig.shake(0.55); for (let i = 0; i < 2; i++) fx()?.burst(tmp.set(d.c.x, d.c.y + 0.15, d.c.z), { color: i ? 0x7a6750 : 0x51432f, count: 16, speed: 6, size: 0.24, life: 0.7, gravity: 14 }); fx()?.smoke?.(d.c.x, d.c.y + 0.2, d.c.z, 1, '#6d5f4c', 5, 0.8, 1.2); } }
  }
  function deathCam(raw) { // closer, lower, round to the front of it
    const d = death; if (!d) return; const c = d.c || player.pos, k = sm(d.r / 1.3), q = sm((d.r - 1.3) / 1.2); d.a ??= Math.atan2(cam.position.x - c.x, cam.position.z - c.z); d.a += raw * lerp(0.75, 0.16, k); const D = lerp(lerp(6.5, 4.3, k), 5.0, q), x = c.x + Math.sin(d.a) * D, z = c.z + Math.cos(d.a) * D, y = Math.max(c.y + lerp(2.6, 1.5, k) + q * 0.1, ground(x, z, c.y + 4) + 0.5), e = sm(d.r / 0.5);
    p1.set(x, y, z); let f = 1; try { f = game.world.cameraClear(tmp.set(c.x, c.y + 1.2, c.z), p1); } catch { f = 1; } if (f < 1) p1.lerpVectors(tmp, p1, clamp(f, 0.35, 1)); d.f = d.f === undefined ? 1 : d.f; l1.set(c.x, (d.c ? c.y : Math.min(player.pos.y, c.y + 2)) + lerp(1.0, 0.95, q), c.z); const s = rig.trauma ? rig.trauma() ** 2 : 0; p1.y += Math.sin(d.r * 63) * s * 0.25; p1.x += Math.sin(d.r * 71) * s * 0.2; M.lookAt(p1, l1, cam.up.set(0, 1, 0)); q0.setFromRotationMatrix(M); cam.position.lerp(p1, e); cam.quaternion.slerp(q0, e); cam.fov = lerp(cam.fov, 50, e); cam.updateProjectionMatrix(); }

  return {
    get on() { return !!film; }, get dying() { return !!death; }, start, die, skippedAt: -1e4, skip() { if (film && film.t > 0.18) { this.skippedAt = performance.now(); stop(true); } },
    // the world breathes but nobody else moves
    update(raw) { const f = film; if (!f) return; const dt = Math.min(raw, 1 / 20); f.t += dt; actor(f, f.t, dt); game.fx?.update?.(dt); game.world.update(dt); if (f.t >= f.dur) stop(); },
    camera(raw) { if (film) shoot(film, film.t); else if (death) deathCam(raw); }, deathStep, clear() { film = null; dropDeath(); drop(); },
  };
}
