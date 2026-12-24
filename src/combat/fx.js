// game.fx: every visual effect in the game. All pooled + instanced; about 8 draw calls in total.
import * as THREE from 'three';
import { InstLayer, PREMUL, col } from './inst.js';
import * as S from './shaders.js';
import { particleAtlas, fontAtlas, GLYPH, SPR } from './atlas.js';
import { PAL } from './palette.js';

const TAU = Math.PI * 2, R = Math.random, rr = (a, b) => a + (b - a) * R();
export const G = { ring: 0, scorch: 1, aura: 2, frost: 3, flame: 4, hole: 5, flash: 6, warn: 7, crackle: 8, focus: 9 };
export const ORB = { fire: 0, hole: 1, dome: 2, flash: 3 };
const FIELD = 256; // height field resolution

export function createFx(game) {
  const uni = { uT: { value: 0 }, uH: { value: null }, uHB: { value: new THREE.Vector4(110, 1 / 220, 0, 1 / FIELD) }, uPS: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uRes: { value: new THREE.Vector2(640, 360) }, uDim: { value: 1 }, uFocus: { value: 0 } };
  const mk = (vs, fs, extra = {}, u = {}) => new THREE.ShaderMaterial({ ...PREMUL, vertexShader: vs, fragmentShader: fs, uniforms: { ...uni, ...u }, side: THREE.DoubleSide, ...extra });
  const quad = new THREE.PlaneGeometry(1, 1), grid = new THREE.PlaneGeometry(2, 2, 14, 14).rotateX(-Math.PI / 2), ball = new THREE.IcosahedronGeometry(1, 3);
  const strip = (n) => { const g = new THREE.PlaneGeometry(1, 1, n, 1); g.translate(0.5, 0.5, 0); return g; };
  const seg = new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0), tube = new THREE.CylinderGeometry(1, 1, 1, 12, 9, true).translate(0, 0.5, 0);
  const V = (n) => Array.from({ length: n }, (_, i) => 'a' + i);
  const L = {
    ground: new InstLayer(grid, V(4), mk(S.groundVS, S.groundFS), 180, 140, 2.5),
    orb: new InstLayer(ball, V(3), mk(S.orbVS, S.orbFS, { side: THREE.FrontSide }), 72, 24, 12),
    funnel: new InstLayer(tube, V(3), mk(S.funnelVS, S.funnelFS), 1, 24, 13),
    arc: new InstLayer(strip(22), V(4), mk(S.arcVS, S.arcFS), 48, 80, 14),
    ribbon: new InstLayer(seg, V(4), mk(S.ribbonVS, S.ribbonFS), 520, 24, 15),
    part: new InstLayer(quad, V(6), mk(S.particleVS, S.particleFS, {}, { uTex: { value: particleAtlas() } }), 3400, 0, 16),
    text: new InstLayer(quad, V(4), mk(S.textVS, S.textFS, { depthTest: false }, { uTex: { value: fontAtlas() } }), 1100, 0, 30),
  };
  // the camera moves after the sim step, so screen-space uniforms are refreshed right before drawing
  const ps = new THREE.Vector3();
  function screen(cam) { game.renderer.getDrawingBufferSize(uni.uRes.value); const p = game.actors?.player; if (!p) return; ps.set(p.pos.x, p.pos.y + p.height * 0.55, p.pos.z).project(cam); uni.uPS.value.set(ps.x * 0.5 + 0.5, ps.y * 0.5 + 0.5, ps.z * 0.5 + 0.5, 0); }
  for (const k in L) L[k].mesh.onBeforeRender = (r, sc, cam) => screen(cam);
  const root = new THREE.Group(); root.name = 'fx'; for (const k in L) root.add(L[k].mesh); game.scene.add(root);
  L.text.mesh.layers.set(2); // drawn by core/post.js after the brushwork, so lettering stays crisp
  let T = 1, budget = 0, heat = 0; // heat: how busy the screen is, thins particles out
  let field = null;

  const fx = {
    SPR, G, ORB, layers: L, root, get time() { return T; }, get heat() { return heat; },

    // ------------------------------------------------------------- primitives
    // one particle; everything after `sprite` is optional
    p(x, y, z, vx, vy, vz, life, c0, c1, sprite = 0, s0 = 0.2, s1 = 0, grav = 0, drag = 0, solid = 1, rot = 0, spin = 0, stretch = 0, floor = 0) {
      if (budget <= 0) return; budget--; heat += 1;
      const d = L.part.data, o = L.part.alloc(T + life); c0 = col(c0); c1 = c1 === undefined || c1 === null ? c0 : col(c1);
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = T; d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
      d[o + 8] = c0.r; d[o + 9] = c0.g; d[o + 10] = c0.b; d[o + 11] = sprite; d[o + 12] = c1.r; d[o + 13] = c1.g; d[o + 14] = c1.b; d[o + 15] = solid;
      d[o + 16] = s0; d[o + 17] = s1; d[o + 18] = grav; d[o + 19] = drag; d[o + 20] = rot; d[o + 21] = spin; d[o + 22] = stretch; d[o + 23] = floor;
    },
    groundFx(type, x, y, z, radius, life, color, alpha = 1, delay = 0) {
      const d = L.ground.data, o = L.ground.alloc(T + life + delay), c = col(color);
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = T + delay; d[o + 4] = radius; d[o + 5] = life; d[o + 6] = type; d[o + 7] = R() * 40; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = alpha; d[o + 12] = d[o + 13] = d[o + 14] = d[o + 15] = 0;
    },
    // persistent ground effect: call every step while it exists
    groundIm(type, x, y, z, radius, color, alpha, phase, seed = 0, p1 = 0) {
      const o = L.ground.imAlloc(); if (o < 0) return; const d = L.ground.data, c = col(color);
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = 0; d[o + 4] = radius; d[o + 5] = -1; d[o + 6] = type; d[o + 7] = seed; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = alpha; d[o + 12] = phase; d[o + 13] = p1; d[o + 14] = d[o + 15] = 0;
    },
    orb(type, x, y, z, radius, life, color, alpha = 1, delay = 0) {
      const d = L.orb.data, o = L.orb.alloc(T + life + delay), c = col(color); d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = T + delay; d[o + 4] = radius; d[o + 5] = life; d[o + 6] = type; d[o + 7] = R() * 9; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = alpha;
    },
    orbIm(type, x, y, z, radius, color, alpha = 1) {
      const o = L.orb.imAlloc(); if (o < 0) return; const d = L.orb.data, c = col(color); d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = 0; d[o + 4] = radius; d[o + 5] = -1; d[o + 6] = type; d[o + 7] = 0; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = alpha;
    },
    // swept slash centred on pos. arc in radians, dir +-1 = sweep direction
    arc(x, y, z, yaw, roll, radius, arc, color, life = 0.28, thick = 0.5, dir = 1, delay = 0) {
      const d = L.arc.data, o = L.arc.alloc(T + life + delay), c = col(color); d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = T + delay; d[o + 4] = yaw; d[o + 5] = roll; d[o + 6] = radius; d[o + 7] = life; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = 0; d[o + 12] = arc; d[o + 13] = thick; d[o + 14] = dir; d[o + 15] = R() * 9;
    },
    crescentIm(x, y, z, yaw, roll, radius, color, seed, arc = 2.5) {
      const o = L.arc.imAlloc(); if (o < 0) return; const d = L.arc.data, c = col(color); d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = 0; d[o + 4] = yaw; d[o + 5] = roll; d[o + 6] = radius; d[o + 7] = -1; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = 1; d[o + 12] = arc; d[o + 13] = 0.52; d[o + 14] = 1; d[o + 15] = seed + T * 1.5;
    },
    ribbon(type, ax, ay, az, bx, by, bz, color, width, life, delay = 0) {
      const d = L.ribbon.data, o = L.ribbon.alloc(T + life + delay), c = col(color); d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = T + delay; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = bz; d[o + 7] = life; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = width; d[o + 12] = type; d[o + 13] = R() * 20; d[o + 14] = d[o + 15] = 0;
    },
    funnelIm(x, y, z, radius, height, color, alpha, seed) {
      const o = L.funnel.imAlloc(); if (o < 0) return; const d = L.funnel.data, c = col(color); d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = seed; d[o + 4] = radius; d[o + 5] = height; d[o + 6] = alpha; d[o + 7] = 0; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = 0;
    },

    // ------------------------------------------------------------- composed effects (contract API)
    burst(pos, { color = PAL.bone, color2 = null, count = 10, speed = 5, size = 0.18, life = 0.5, gravity = 9, sprite = SPR.square, drag = 2, solid = 1, up = 0.6, stretch = 0, spin = 8 } = {}) {
      const n = Math.ceil(count * thin());
      for (let i = 0; i < n; i++) { const a = R() * TAU, h = rr(-0.35, 1), s = speed * rr(0.35, 1), c = Math.sqrt(1 - h * h * 0.8); fx.p(pos.x, pos.y, pos.z, Math.cos(a) * c * s, (h * 0.6 + up) * s, Math.sin(a) * c * s, life * rr(0.55, 1.1), color, color2, sprite, size * rr(0.6, 1.25), 0, gravity, drag, solid, R() * TAU, rr(-spin, spin), stretch, 1); }
    },
    smoke(x, y, z, r, color = PAL.dust, n = 5, life = 0.6, rise = 1.6) {
      n = Math.ceil(n * thin()); for (let i = 0; i < n; i++) { const a = R() * TAU, q = r * Math.sqrt(R()); fx.p(x + Math.cos(a) * q * 0.7, y + R() * r * 0.4, z + Math.sin(a) * q * 0.7, Math.cos(a) * r * 0.9, rise * rr(0.5, 1.4), Math.sin(a) * r * 0.9, life * rr(0.6, 1.1), color, PAL.char, SPR.puff, r * rr(0.3, 0.5), r * 0.12, -0.6, 2.2, 1, R() * TAU, rr(-1.5, 1.5)); }
    },
    ring(pos, radius, color = PAL.bone, life = 0.45) { fx.groundFx(G.ring, pos.x, pos.y, pos.z, radius, life, color, 0.8); },
    beam(from, to, color = PAL.bone, width = 0.4, life = 0.3) { fx.ribbon(0, from.x, from.y, from.z, to.x, to.y, to.z, color, width, life); },
    slash(from, to, color = PAL.bone, width = 0.35, life = 0.22, delay = 0) { fx.ribbon(2, from.x, from.y, from.z, to.x, to.y, to.z, color, width, life, delay); },
    // jagged bolt between two points; forks > 0 adds side branches
    bolt(from, to, color = PAL.bone, width = 0.2, life = 0.22, forks = 1) {
      let px = from.x, py = from.y, pz = from.z; const dx = to.x - px, dy = to.y - py, dz = to.z - pz, len = Math.hypot(dx, dy, dz) || 1, n = Math.max(3, Math.min(10, Math.round(len / 1.1))), j = Math.min(0.75, len * 0.11);
      for (let i = 1; i <= n; i++) { const k = i / n, w = i === n ? 0 : j, x = from.x + dx * k + rr(-w, w), y = from.y + dy * k + rr(-w, w) * 0.6, z = from.z + dz * k + rr(-w, w); fx.ribbon(1, px, py, pz, x, y, z, color, width * (1.25 - k * 0.4), life);
        if (forks > 0 && i > 1 && i < n && R() < 0.38 * forks) { const fxx = x + rr(-1, 1) * len * 0.16, fy = y - R() * len * 0.13, fz = z + rr(-1, 1) * len * 0.16; fx.ribbon(1, x, y, z, fxx, fy, fz, color, width * 0.5, life * 0.7); }
        px = x; py = y; pz = z; }
    },
    // torn-paper blast: a sheet bursts open, scraps and sparks fly, ink stays on the ground
    explosion(pos, radius = 3, color = PAL.gold, { quiet = false } = {}) {
      const x = pos.x, y = pos.y, z = pos.z, q = thin(), gy = Math.min(y, game.world ? game.world.groundAt(x, z, y + 0.5) : y);
      fx.orb(ORB.fire, x, Math.max(y, gy + radius * 0.2), z, radius * 0.46, 0.36 + radius * 0.02, color, 1);
      fx.groundFx(G.ring, x, gy, z, radius * 1.05, 0.34, color, 0.75); if (q > 0.35) fx.groundFx(G.scorch, x, gy, z, radius * 0.62, 2.4, PAL.ink, 0.8);
      fx.smoke(x, y + radius * 0.15, z, radius * 0.45, '#6d655c', 2 + radius * 0.5, 0.55, 2);
      const n = Math.ceil((4 + radius * 1.6) * q);
      for (let i = 0; i < n; i++) { const a = R() * TAU, s = radius * rr(1.6, 4); fx.p(x, y + 0.2, z, Math.cos(a) * s, rr(2, 7), Math.sin(a) * s, rr(0.2, 0.45), PAL.bone, color, SPR.streak, 0.17, 0.04, 10, 2.5, 0.6, 0, 0, 0.14); }
      for (let i = 0; i < n; i++) { const a = R() * TAU, s = radius * rr(0.6, 1.9); fx.p(x, y + 0.3, z, Math.cos(a) * s, rr(3, 8), Math.sin(a) * s, rr(0.5, 1), i % 3 ? PAL.bone : color, i % 3 ? '#b9ad94' : PAL.ink, i & 1 ? SPR.scrap : SPR.shard, rr(0.2, 0.42), 0.06, 13, 1.4, 1, R() * TAU, rr(-9, 9), 0, 1); }
      if (radius >= 4) game.shake(Math.min(0.5, radius * 0.045));
      if (!quiet) game.events.emit('explosion', { pos, radius });
    },
    frost(pos, radius) {
      fx.groundFx(G.frost, pos.x, pos.y, pos.z, radius, 0.85, PAL.ice, 0.8); fx.orb(ORB.dome, pos.x, pos.y, pos.z, radius * 0.95, 0.34, PAL.ice, 0.6);
      const n = Math.ceil(11 * thin()); for (let i = 0; i < n; i++) { const a = (i + R()) / n * TAU, s = radius * rr(2, 3.4); fx.p(pos.x, pos.y + 0.5, pos.z, Math.cos(a) * s, rr(0.5, 2.6), Math.sin(a) * s, rr(0.4, 0.75), '#ffffff', PAL.ice, R() < 0.5 ? SPR.flake : SPR.shard, rr(0.2, 0.34), 0.05, 3, 3.2, 1, R() * TAU, rr(-4, 4)); }
    },
    // ink thrown by a body: droplets, one wet splat in the air and a stain. dir optional (unit xz)
    splatter(x, y, z, size = 1, dx = 0, dz = 0, color = PAL.ink) {
      const q = thin(); fx.p(x, y, z, dx * 2, 0.5, dz * 2, 0.2, color, color, SPR.splat + (R() * 3 | 0), 1.3 * size, 1.7 * size, 0, 2, 1, R() * TAU, 0);
      const n = Math.ceil((4 + size * 3) * q); for (let i = 0; i < n; i++) { const a = R() * TAU, s = rr(1.5, 5) * (0.6 + size * 0.5); fx.p(x, y, z, Math.cos(a) * s + dx * rr(3, 8), rr(2, 6), Math.sin(a) * s + dz * rr(3, 8), rr(0.35, 0.7), color, null, SPR.dot, rr(0.12, 0.26) * size, 0.04, 18, 0.6, 1, 0, 0, 0.09, 1); }
      if (q > 0.5) fx.groundFx(G.scorch, x + dx * size, y, z + dz * size, rr(0.75, 1.15) * size, 3.2, PAL.ink, 0.75);
    },
    // radial pen strokes: the drawn "impact lines" for things that deserve attention
    lines(pos, radius, color = PAL.bone, n = 12, life = 0.3, height = 0.6) {
      for (let i = 0; i < n; i++) { const a = (i + rr(-0.3, 0.3)) / n * TAU, r0 = radius * rr(0.35, 0.55), r1 = radius * rr(0.85, 1.2), c = Math.cos(a), s = Math.sin(a), y = pos.y + height + rr(-0.25, 0.5) * height; fx.ribbon(2, pos.x + c * r0, y, pos.z + s * r0, pos.x + c * r1, y + rr(-0.1, 0.5) * height, pos.z + s * r1, color, rr(0.07, 0.17) * Math.min(2.2, 0.7 + radius * 0.1), life * rr(0.8, 1.2)); }
    },
    // chunky impact: star flash + chips flying along (dx,dz)
    hit(x, y, z, dx, dz, color, size = 1, n = 4) {
      const q = thin(); if (R() > q + 0.15) return; fx.p(x, y, z, 0, 0, 0, 0.12, PAL.bone, color, SPR.spark, 0.85 * size, 0.5 * size, 0, 0, 1, R() * TAU, 0);
      n = Math.ceil(n * q); for (let i = 0; i < n; i++) fx.p(x, y, z, dx * rr(3, 8) + rr(-3, 3), rr(1.5, 6), dz * rr(3, 8) + rr(-3, 3), rr(0.2, 0.45), i & 1 ? PAL.ink : color, null, i & 1 ? SPR.dot : SPR.shard, 0.15 * size, 0.03, 16, 1, 1, R() * 6, rr(-9, 9), 0, 1);
    },

    // ------------------------------------------------------------- lettering / damage numbers
    text(pos, str, { color = PAL.bone, size = 1, style = 0, life = 0.85, rise = 34, spread = 14 } = {}) {
      str = String(str).toUpperCase(); let w = 0; for (const ch of str) w += GLYPH.get(ch)?.w ?? 3;
      const d = L.text.data, c = col(color), dx = rr(-spread, spread), dy = rise * rr(0.8, 1.2), y = pos.y; let x = -w / 2 + 4; const tilt = rr(-0.07, 0.07);
      for (const ch of str) { const g = GLYPH.get(ch); if (!g) { x += 3; continue; } const o = L.text.alloc(T + life); d[o] = pos.x; d[o + 1] = y; d[o + 2] = pos.z; d[o + 3] = T; d[o + 4] = g.i; d[o + 5] = x - g.l; d[o + 6] = size; d[o + 7] = life; d[o + 8] = c.r; d[o + 9] = c.g; d[o + 10] = c.b; d[o + 11] = style; d[o + 12] = dx; d[o + 13] = dy; d[o + 14] = tilt; d[o + 15] = 0; x += g.w; }
    },

    // ------------------------------------------------------------- lifecycle
    update(dt) {
      T += dt; uni.uT.value = T; budget = 240; heat *= Math.exp(-dt * 3.2); uni.uFocus.value += ((game.focusT > 0 ? Math.min(1, game.focusT * 3) : 0) - uni.uFocus.value) * Math.min(1, dt * 14);
      uni.uDim.value += ((heat < 220 ? 1 : Math.max(0.42, 1 - (heat - 220) / 900)) - uni.uDim.value) * Math.min(1, dt * 5);
      for (const k in L) L[k].flush(T);
    },
    // sample the stage once so ground effects can hug it on the GPU
    setGround(world) {
      if (!world) { uni.uHB.value.z = 0; return; }
      const N = FIELD, h = world.half, a = new Uint16Array(N * N); let i = 0;
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) a[i++] = THREE.DataUtils.toHalfFloat(world.groundAt((x / (N - 1)) * 2 * h - h, (z / (N - 1)) * 2 * h - h, Infinity) || 0);
      if (field) { field.image.data.set(a); field.needsUpdate = true; } else { field = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.HalfFloatType); field.magFilter = field.minFilter = THREE.LinearFilter; field.needsUpdate = true; uni.uH.value = field; }
      uni.uHB.value.set(h, 1 / (2 * h), 1, 1 / N);
    },
    clear() { for (const k in L) L[k].clear(); heat = 0; budget = 240; T = 1; uni.uT.value = T; uni.uFocus.value = 0; },
  };
  const thin = () => heat < 260 ? 1 : Math.max(0.22, 260 / heat);
  budget = 240; return fx;
}
