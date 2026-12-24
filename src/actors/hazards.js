// Ground telegraphs that hug the terrain, plus the timed damage behind them:
// circles, lines, sectors, expanding waves, rotating beams and spike props.
import * as THREE from 'three';
import { pixelTexture, speckle } from '../core/pixel.js';
import { clamp, damp, TAU } from './util.js';
const DANGER = 0xff3a04, HOT = 0xffc08a; // red-orange means hurt, always
const NU = 48, NV = 3, BIG = 14, POOL = 72;

const VERT = `varying vec2 vUv; varying float vH; attribute float aH; void main(){ vUv=uv; vH=aH; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
const FRAG = `uniform float uT,uA,uTime,uMode,uAspect,uIn; uniform vec3 uC,uC2; varying vec2 vUv; varying float vH;
void main(){ float a=0.0; vec3 c=uC; vec2 u=vUv;
 if(uMode<0.5){ // circle / sector: u angle, v radius
   float edge=max(step(uIn>0.5?0.975:0.92,u.y),uIn>0.5?step(u.y,uIn>1.5?0.022:0.07):0.0); float fill=step(u.y,uT); float front=smoothstep(uT-0.16,uT,u.y)*fill;
   float dash=step(0.5,fract(u.x*uAspect+uTime*0.6)); a=0.4+fill*0.32+front*0.2; a=max(a,edge*(0.65+0.35*dash)); c=mix(uC,uC2,max(edge,front*0.7));
   if(uT>0.8) { float b=step(0.5,fract(uTime*9.0)); a+=b*0.2; c=mix(c,uC2,b*0.35);} }
 else if(uMode<1.5){ // strip: u length, v width
   float e=step(0.44,abs(u.y-0.5)); float fill=step(u.x,uT); float ch=step(0.62,fract(u.x*uAspect-abs(u.y-0.5)*1.4-uTime*2.2));
   a=0.42+fill*0.26+ch*0.2; a=max(a,e*0.9); c=mix(uC,uC2,max(e,ch*0.55)); if(uT>0.8) a+=step(0.5,fract(uTime*9.0))*0.2; }
 else if(uMode<2.5){ // wave / beam body, vH = height 0..1
   float s=step(0.55,fract(u.x*uAspect+vH*0.7-uTime*1.7)); a=mix(0.45,0.95,vH); c=mix(uC,uC2,clamp(vH*0.85+s*0.35,0.0,1.0)); }
 else { float r=length(u-0.5)*2.0; a=step(u.y,1.0)*(1.0-u.y*u.y)*0.5; c=vec3(0.03,0.02,0.06); }
 a=clamp(a,0.0,1.0)*uA; if(uMode<2.5){ float hot=max(0.0,c.r-c.g*1.6); c.gb-=hot*vec2(0.11,0.2); } gl_FragColor=uMode>2.5?vec4(c*a,a):vec4(c*a,min(1.0,a*1.55)); // covers more than it adds, so it stays red on pale ground
 #include <colorspace_fragment>
}`;

export function createHazards(game) {
  const root = new THREE.Group(); root.name = 'hazards'; const patches = [], live = [];
  const mkIndex = (nv) => { const o = []; for (let v = 0; v < nv; v++) for (let u = 0; u < NU; u++) { const a = v * (NU + 1) + u, b = a + 1, c = a + NU + 1, d = c + 1; o.push(a, c, b, b, c, d); } return o; };
  function makePatch(NV) {
    const n = (NU + 1) * (NV + 1), g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(n * 3), 3), uv = new THREE.BufferAttribute(new Float32Array(n * 2), 2), h = new THREE.BufferAttribute(new Float32Array(n), 1);
    p.setUsage(THREE.DynamicDrawUsage); for (let v = 0, i = 0; v <= NV; v++) for (let u = 0; u <= NU; u++, i++) uv.setXY(i, u / NU, v / NV);
    g.setAttribute('position', p); g.setAttribute('uv', uv); g.setAttribute('aH', h); g.setIndex(mkIndex(NV));
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uTime: { value: 0 }, uMode: { value: 0 }, uAspect: { value: 12 }, uIn: { value: 0 }, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } } });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; root.add(mesh); return { mesh, p, h, u: m.uniforms, used: false, nv: NV };
  }
  function getPatch(mode, color, color2 = HOT, aspect = 12, nv = NV) { let q = patches.find((x) => !x.used && x.nv === nv); if (!q) { if (patches.length >= POOL) return null; q = makePatch(nv); patches.push(q); } q.used = true; q.mesh.visible = true; q.u.uMode.value = mode; q.u.uC.value.set(color); q.u.uC2.value.set(color2); q.u.uAspect.value = aspect; q.u.uIn.value = 0; q.u.uA.value = 1; q.u.uT.value = 0; q.mesh.renderOrder = 3; return q; }
  function free(q) { if (q) { q.used = false; q.mesh.visible = false; } }
  const gy = (x, z, y) => { const g = game.world.groundAt(x, z, y); return Number.isFinite(g) ? g : y; };

  // polar patch: angle a0..a1, radius r0..r1. h[v] = height of each radial row above ground
  function polar(q, x, z, y, r0, r1, a0, a1, h0, h1, h2, h3, cheap) {
    const P = q.p.array, H = q.h.array, NV = q.nv; let i = 0;
    for (let v = 0; v <= NV; v++) { const r = r0 + (r1 - r0) * v / NV, h = v === 0 ? h0 : v === 1 ? h1 : v === 2 ? h2 : h3;
      for (let u = 0; u <= NU; u++, i++) { const a = a0 + (a1 - a0) * u / NU, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, k = i * 3; P[k] = px; P[k + 2] = pz; P[k + 1] = (cheap && v > 0 ? P[(i - NU - 1) * 3 + 1] - (v === 1 ? h0 : v === 2 ? h1 : h2) : gy(px, pz, y)) + h; H[i] = h > 0.3 ? 1 : 0; } }
    q.p.needsUpdate = true; q.h.needsUpdate = true;
  }
  function strip(q, x, z, y, yaw, r0, len, w, h, arch) {
    const P = q.p.array, H = q.h.array, fx = Math.sin(yaw), fz = Math.cos(yaw); let i = 0;
    for (let v = 0; v <= NV; v++) { const s = (v / NV - 0.5) * w, hv = arch && (v === 1 || v === 2) ? h : arch ? 0.1 : h;
      for (let u = 0; u <= NU; u++, i++) { const d = r0 + len * u / NU, px = x + fx * d + fz * s, pz = z + fz * d - fx * s, k = i * 3; P[k] = px; P[k + 2] = pz; P[k + 1] = (arch && v > 0 ? P[(i - NU - 1) * 3 + 1] - (v === 1 ? 0.1 : h) : gy(px, pz, y)) + hv; H[i] = arch && hv > 0.3 ? 1 : 0; } }
    q.p.needsUpdate = true; q.h.needsUpdate = true;
  }

  // --- spikes: roots, sand pillars, bones ----------------------------------
  const SP = 220, spGeo = new THREE.ConeGeometry(0.5, 1, 6, 4); spGeo.translate(0, 0.5, 0);
  { const p = spGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 0.35); p.setZ(i, p.getZ(i) + Math.sin(y * 5) * 0.07); } }
  const spG = spGeo.toNonIndexed(); spG.computeVertexNormals(); spGeo.dispose();
  const spTex = pixelTexture(16, 32, (g, w, h, r) => { speckle(g, w, h, r, ['#ffffff', '#dcdcdc', '#c4c4c4', '#f4f4f4'], 0.5); g.fillStyle = '#a8a8a8'; for (let y = 3; y < h; y += 7) for (let x = 0; x < w; x++) if (r() < 0.7) g.fillRect(x, y + (r() * 2 | 0), 1, 1); }, { seed: 7 });
  const spMat = new THREE.MeshLambertMaterial({ map: spTex, flatShading: true }), spMesh = new THREE.InstancedMesh(spG, spMat, SP); spMesh.frustumCulled = false; spMesh.castShadow = true; spMesh.count = 0; spMesh.setColorAt(0, new THREE.Color(1, 1, 1)); root.add(spMesh);
  const spikes = [], spPool = [], O = new THREE.Object3D(), C = new THREE.Color();
  function spike(x, z, y, h, w, color, hold = 0.45, delay = 0) { if (spikes.length >= SP) return; const s = spPool.pop() || {}; s.x = x; s.z = z; s.y = gy(x, z, y) - 0.15; s.h = h; s.w = w; s.c = color; s.t = -delay; s.hold = hold; s.yaw = Math.random() * TAU; s.lean = (Math.random() - 0.5) * 0.4; spikes.push(s); }
  function updateSpikes(dt) {
    let n = 0; for (let i = spikes.length - 1; i >= 0; i--) { const s = spikes[i]; s.t += dt; if (s.t > s.hold + 0.3) { spPool.push(s); spikes[i] = spikes[spikes.length - 1]; spikes.pop(); continue; } }
    for (const s of spikes) { if (s.t < 0) continue; const k = s.t < 0.09 ? s.t / 0.09 * 1.15 : s.t < s.hold ? 1 + Math.max(0, 0.15 - (s.t - 0.09)) : Math.max(0.01, 1 - (s.t - s.hold) / 0.3); O.position.set(s.x, s.y, s.z); O.rotation.set(s.lean, s.yaw, s.lean); O.scale.set(s.w * (0.6 + 0.4 * k), s.h * k, s.w * (0.6 + 0.4 * k)); O.updateMatrix(); spMesh.setMatrixAt(n, O.matrix); spMesh.setColorAt(n, C.set(s.c)); n++; }
    if (n || spMesh.count) { spMesh.count = n; spMesh.instanceMatrix.needsUpdate = true; spMesh.instanceColor.needsUpdate = true; }
  }

  // --- hazards --------------------------------------------------------------
  const player = () => game.actors.player, up = new THREE.Vector3();
  function hurt(h, kx, kz, ky = 7) { const p = player(); if (h.src && h.src.boss === false && !h.src.alive && h.needSrc) return; const d = p.damage(h.dmg, h.src); if (d > 0 && !p.dead) p.knock(kx, ky, kz); return d || 0; }
  const danger = () => DANGER;
  const hz = {
    root, spike, live, stats: {},
    // Telegraphed disc. top: player feet above ground+top are safe (jumpable); Infinity = no
    circle({ x, z, y = player().pos.y + 2, r, delay, dmg, src = null, top = Infinity, color = danger(), kb = 9, onHit = null, needSrc = false, tag = '', a0 = 0, a1 = TAU, rIn = 0 }) { const q = getPatch(0, color, HOT, Math.max(8, Math.round(Math.min(r, 14) * 5 * (a1 - a0) / TAU)), r > 14 ? BIG : NV); if (q) { q.u.uIn.value = rIn > 0 ? (r > 14 ? 2 : 1) : 0; } if (q) polar(q, x, z, y, Math.max(0.02, rIn), r, a0, a1, 0.13, 0.13, 0.13, 0.13); const h = { kind: 0, q, x, z, y, r, t: 0, delay, dmg, src, top, kb, onHit, needSrc, tag, a0, a1, rIn }; live.push(h); return h; },
    line({ x, z, y = player().pos.y + 2, yaw, r0 = 0, len, w, delay, dmg, src = null, top = Infinity, color = danger(), kb = 8, onHit = null, tag = '' }) { const q = getPatch(1, color, HOT, Math.round(len / w * 1.2) + 1); if (q) strip(q, x, z, y, yaw, r0, len, w, 0.13, false); const h = { kind: 1, q, x, z, y, yaw, r0, len, w, t: 0, delay, dmg, src, top, kb, onHit, tag }; live.push(h); return h; },
    // Expanding ridge. Jump over it.
    wave({ x, z, y = player().pos.y + 3, r0 = 2, r1 = 26, speed = 13, dmg, src = null, height = 1.0, width = 1.6, warn = 0.34, color = 0xff3a08, color2 = HOT, tag = '' }) { const q = getPatch(2, color, color2, 40); const h = { kind: 2, q, x, z, y, r: r0, r1, speed, dmg, src, height, width, t: -warn, pre: warn, hit: false, tag }; live.push(h); return h; },
    // Ground-hugging beams that rotate around a moving origin. warn = harmless preview time
    beams({ origin, n = 2, yaw = 0, spin = 0.6, len = 26, r0 = 2, w = 1.1, h = 0.95, warn = 1.1, dur = 5, dmg, src, color = 0xff3008, color2 = 0xffc89a, tag = '' }) { const qs = []; for (let i = 0; i < n; i++) qs.push(getPatch(1, danger(), color2, 14)); const o = { kind: 3, qs, origin, n, yaw, spin, len, r0, w, h, t: 0, warn, dur, dmg, src, color, color2, tag, on: false }; live.push(o); return o; },
    // A body that crosses a lane: strip telegraph first, then a moving disc that src rides. px/pz = its position.
    dash({ x, z, y = player().pos.y + 2, yaw, len, w, delay, v, dmg, src = null, kb = 16, tag = '', top = 3, onStart = null, onEnd = null, onHit = null }) { const q = getPatch(1, danger(), HOT, Math.round(len / w * 1.2) + 1); if (q) strip(q, x, z, y, yaw, 0, len, w, 0.13, false); const h = { kind: 4, q, x, z, y, yaw, len, w, delay, v, dmg, src, kb, tag, top, onStart, onEnd, onHit, t: 0, px: x, pz: z, hit: false, going: false }; live.push(h); return h; },
    // Would hazard h hurt someone at x,z whose feet are yRel above ground, between t0 and t1 seconds from now?
    threat(h, t0, t1, x, z, yRel) {
      const dx = x - h.x, dz = z - h.z;
      if (h.kind < 2) { const rem = h.delay - h.t; if (h.fired || !(h.dmg > 0) || rem < t0 || rem >= t1 || yRel >= h.top) return false; const d = Math.hypot(dx, dz);
        if (h.kind === 0) { if (d >= h.r + 0.45 || d <= h.rIn - 0.45) return false; if (h.a1 - h.a0 < TAU - 0.01) { let a = Math.atan2(dx, dz) - h.a0 + 0.06; a = ((a % TAU) + TAU) % TAU; return a <= h.a1 - h.a0 + 0.12 || d < 1.2; } return true; }
        const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), f = dx * fx + dz * fz; return f > h.r0 - 0.6 && f < h.r0 + h.len + 0.6 && Math.abs(dx * fz - dz * fx) < h.w / 2 + 0.45; }
      if (h.kind === 2) { if (h.hit || yRel > h.height * 0.95) return false; const d = Math.hypot(dx, dz), w = h.t < 0 ? -h.t : 0; if (t1 < w) return false; const a = h.r + h.speed * Math.max(0, t0 - w), b = h.r + h.speed * Math.max(0, t1 - w), m = h.width * 0.5 + 0.5; return d > a - m && d < b + m && a < h.r1 - 0.5; }
      if (h.kind === 3) { const t = (t0 + t1) / 2, T = h.t + t; if (T < h.warn || T > h.warn + h.dur || yRel > h.h * 0.95) return false; const yaw = h.yaw + h.spin * (h.t < h.warn ? (h.warn - h.t) * 0.25 + (T - h.warn) : t), ox = x - h.origin.x, oz = z - h.origin.z; for (let i = 0; i < h.n; i++) { const a = yaw + i * TAU / h.n, fx = Math.sin(a), fz = Math.cos(a), f = ox * fx + oz * fz; if (f > h.r0 - 0.3 && f < h.r0 + h.len && Math.abs(ox * fz - oz * fx) < h.w * 0.5 + 0.35 + Math.abs(h.spin) * f * 0.03) return true; } return false; }
      if (h.hit) return false; const t = (t0 + t1) / 2 + h.t - h.delay; if (t < 0 || t * h.v > h.len + 1) return false; const cx = h.x + Math.sin(h.yaw) * h.v * t, cz = h.z + Math.cos(h.yaw) * h.v * t, m = h.w / 2 + 0.6 + h.v * (t1 - t0) * 0.5; return Math.hypot(x - cx, z - cz) < m && yRel < h.top;
    },
    cancel(src) { for (const h of live) if (h.src === src) h.dead = true; },
    clear() { for (const h of live) release(h); live.length = 0; for (const s of spikes) spPool.push(s); spikes.length = 0; spMesh.count = 0; },
    active: () => live.length,
    update(dt) {
      const p = player(), P = p.pos;
      for (let i = live.length - 1; i >= 0; i--) { const h = live[i]; if (!h) continue; h.t += dt; if (h.needSrc && !h.src?.alive) h.dead = true; if (!h.dead) step(h, dt, p, P); if (live[i] !== h) continue; /* a hit can end the fight and clear everything */ if (h.dead) { release(h); live[i] = live[live.length - 1]; live.pop(); } }
      updateSpikes(dt); updateShadow(P, p);
    },
  };
  function release(h) { free(h.q); h.q = null; if (h.qs) for (const q of h.qs) free(q); h.qs = null; }
  function count(h) { if (h.tag) hz.stats[h.tag] = (hz.stats[h.tag] || 0) + 1; }
  function step(h, dt, p, P) {
    const T = game.time;
    if (h.kind < 2) {
      if (h.q) { h.q.u.uT.value = clamp(h.t / h.delay, 0, 1); h.q.u.uTime.value = T; if (h.fired) h.q.u.uA.value = Math.max(0, 1 - (h.t - h.delay) / 0.14); }
      if (!h.fired && h.t >= h.delay) {
        h.fired = true; h.onHit?.(h); const dx = P.x - h.x, dz = P.z - h.z, d = Math.hypot(dx, dz); let inside, kx, kz;
        if (h.kind === 0) { inside = d < h.r + 0.2 && d > h.rIn - 0.2; if (inside && h.a1 - h.a0 < TAU - 0.01) { let a = Math.atan2(dx, dz) - h.a0; a = ((a % TAU) + TAU) % TAU; inside = a <= h.a1 - h.a0 || d < 1; } kx = dx / (d || 1); kz = dz / (d || 1); }
        else { const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), f = dx * fx + dz * fz, s = dx * fz - dz * fx; inside = f > h.r0 - 0.4 && f < h.r0 + h.len + 0.4 && Math.abs(s) < h.w / 2 + 0.2; kx = fz * Math.sign(s || 1); kz = -fx * Math.sign(s || 1); }
        if (inside && h.dmg > 0 && P.y < gy(P.x, P.z, P.y) + h.top && hurt(h, kx * h.kb, kz * h.kb) > 0) count(h);
      }
      if (h.t > h.delay + 0.14) h.dead = true;
    } else if (h.kind === 2) {
      if (h.t > 0) h.r += h.speed * dt; else h.t = Math.min(h.t, 0); const fade = clamp((h.r1 - h.r) / 4, 0, 1), H = h.height * clamp(h.t * 5, 0.12, 1) * (0.35 + 0.65 * fade);
      if (h.q) { const w = h.width; polar(h.q, h.x, h.z, h.y, Math.max(0.1, h.r - w * 0.75), h.r + w * 0.45, 0, TAU, 0.05, H * 0.75, H, 0.05, true); h.q.u.uTime.value = T; h.q.u.uA.value = fade * 0.95; }
      const d = Math.hypot(P.x - h.x, P.z - h.z); if (!h.hit && h.t > 0 && fade > 0.15 && Math.abs(d - h.r) < h.width * 0.5 + 0.25 + h.speed * dt * 0.5 && P.y < gy(P.x, P.z, P.y) + H * 0.8) { h.hit = true; if (hurt(h, (P.x - h.x) / (d || 1) * 7, (P.z - h.z) / (d || 1) * 7, 8) > 0) count(h); }
      if (h.r >= h.r1) h.dead = true;
    } else if (h.kind === 4) {
      if (h.q) { h.q.u.uT.value = clamp(h.t / h.delay, 0, 1); h.q.u.uTime.value = T; if (h.going) h.q.u.uA.value = Math.max(0, 1 - (h.t - h.delay) * 3.5); }
      if (h.t >= h.delay) {
        if (!h.going) { h.going = true; h.onStart?.(h); } const f = Math.min(h.len, (h.t - h.delay) * h.v), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw); h.px = h.x + fx * f; h.pz = h.z + fz * f;
        if (!h.hit) { const dx = P.x - h.px, dz = P.z - h.pz, b = dx * fx + dz * fz, s = dx * fz - dz * fx; if (b > -h.w * 0.5 - 0.2 - h.v * dt && b < h.w * 0.5 + 0.3 && Math.abs(s) < h.w * 0.5 + 0.3 && P.y < gy(P.x, P.z, P.y) + h.top) { h.hit = true; const sg = Math.sign(s || 1); if (hurt(h, fx * h.kb * 0.7 + fz * sg * h.kb * 0.6, fz * h.kb * 0.7 - fx * sg * h.kb * 0.6, 8) > 0) { count(h); h.onHit?.(h); } } }
        if (f >= h.len) { h.dead = true; h.onEnd?.(h); }
      }
    } else {
      const on = h.t > h.warn; if (on && !h.on) { h.on = true; for (const q of h.qs) if (q) { q.u.uMode.value = 2; q.u.uC.value.set(h.color); q.u.uAspect.value = 9; } }
      h.yaw += h.spin * dt * (on ? 1 : 0.25); const o = h.origin, end = clamp((h.warn + h.dur - h.t) / 0.4, 0, 1), k = on ? clamp((h.t - h.warn) * 5, 0.1, 1) * end : 1;
      for (let i = 0; i < h.n; i++) { if (!h.qs) return; const q = h.qs[i], a = h.yaw + i * TAU / h.n; if (!q) continue; strip(q, o.x, o.z, P.y + 4, a, h.r0, h.len * (on ? k : 1), on ? h.w : h.w * 0.7, on ? h.h : 0.14, on); q.u.uTime.value = T; q.u.uT.value = clamp(h.t / h.warn, 0, 1);
        if (on && k > 0.5) { const dx = P.x - o.x, dz = P.z - o.z, fx = Math.sin(a), fz = Math.cos(a), f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (f > h.r0 && f < h.r0 + h.len && Math.abs(s) < h.w * 0.5 + 0.2 && P.y < gy(P.x, P.z, P.y) + h.h * 0.85) { const sg = Math.sign(h.spin); if (hurt(h, fz * sg * 9, -fx * sg * 9, 8) > 0) count(h); } } }
      if (h.t > h.warn + h.dur) h.dead = true;
    }
  }
  // soft blob under the airborne player: makes landings readable
  let shadow = null;
  function updateShadow(P, p) { const g = gy(P.x, P.z, P.y), air = P.y - g; if (air > 0.25 && !p.dead) { shadow ||= getPatch(3, 0); if (shadow) { shadow.mesh.renderOrder = 2; polar(shadow, P.x, P.z, P.y, 0.01, clamp(0.62 - air * 0.02, 0.35, 0.62), 0, TAU, 0.1, 0.1, 0.1, 0.1); shadow.u.uA.value = 1; } } else if (shadow) { free(shadow); shadow = null; } }
  const clr = hz.clear; hz.clear = () => { clr(); if (shadow) { free(shadow); shadow = null; } };
  hz.attach = () => { if (root.parent !== game.scene) game.scene.add(root); };
  return hz;
}
