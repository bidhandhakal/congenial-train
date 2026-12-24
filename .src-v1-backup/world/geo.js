// Sculpting kit: merges primitives into one flat-shaded geometry with vertex colours, planar pixel-UVs and
// per-vertex data (texture layer, glow, wind sway). Everything static in the world is made with this.
import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
export const T = { plain: 0, bark: 1, leaf: 2, stone: 3, brick: 4, wood: 5, metal: 6, sand: 7, birch: 8, cloth: 9, bone: 10, scale: 11, hiero: 12, cactus: 13, cobble: 14, rune: 15 };
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), v = new THREE.Vector3();
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
function compose(o) { _e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ'); _q.setFromEuler(_e); const s = o.s ?? 1; return new THREE.Matrix4().compose(_p.set(o.x || 0, o.y || 0, o.z || 0), _q, _s.set(s * (o.sx ?? 1), s * (o.sy ?? 1), s * (o.sz ?? 1))); }
export class Build {
  constructor(seed = 7) { this.P = []; this.N = []; this.U = []; this.C = []; this.D = []; this.st = [new THREE.Matrix4()]; this.rng = makeRng(seed); }
  push(o) { this.st.push(this.st[this.st.length - 1].clone().multiply(compose(o))); return this; }
  pop() { this.st.pop(); return this; }
  // tris: flat array of xyz triples. o: {x,y,z,rx,ry,rz,s,sx,sy,sz, t:tile, c2:top colour, ao, j:face jitter, glow, sway(m at top), uv:density, rough:vertex noise, up:normals up}
  tris(pos, col, o = {}) {
    const m = compose(o), g = this.st[this.st.length - 1], sx = (o.s ?? 1) * (o.sx ?? 1), sy = (o.s ?? 1) * (o.sy ?? 1), sz = (o.s ?? 1) * (o.sz ?? 1), den = o.uv ?? 0.5, tile = o.t ?? 0, glow = o.glow || 0, sway = o.sway || 0, j = o.j ?? 0.07, ao = o.ao ?? 0.2;
    if (o.rough) for (let i = 0; i < pos.length; i += 3) { const x = pos[i], y = pos[i + 1], z = pos[i + 2], k = [Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)]; const sd = o.seed || 0; pos[i] += (hash(k[0] + sd, k[1], k[2]) - 0.5) * o.rough; pos[i + 1] += (hash(k[1], k[2] + sd, k[0]) - 0.5) * o.rough; pos[i + 2] += (hash(k[2], k[0], k[1] + sd) - 0.5) * o.rough; }
    let lo = 1e9, hi = -1e9; for (let i = 1; i < pos.length; i += 3) { if (pos[i] < lo) lo = pos[i]; if (pos[i] > hi) hi = pos[i]; } const inv = 1 / Math.max(1e-4, hi - lo);
    _c.set(col); _c2.set(o.c2 ?? col); const full = g.clone().multiply(m), flip = full.determinant() < 0;
    for (let i = 0; i < pos.length; i += 9) {
      a.set(pos[i], pos[i + 1], pos[i + 2]); b.set(pos[i + 3], pos[i + 4], pos[i + 5]); c.set(pos[i + 6], pos[i + 7], pos[i + 8]);
      if (flip) { v.copy(b); b.copy(c); c.copy(v); }
      n.copy(b).sub(a).cross(v.copy(c).sub(a)); const ax = Math.abs(n.x * sy * sz), ay = Math.abs(n.y * sx * sz), az = Math.abs(n.z * sx * sy); if (ax + ay + az < 1e-9) continue;
      const jit = 1 + (this.rng() - 0.5) * 2 * j, V = [a, b, c];
      for (const p of V) { const t = (p.y - lo) * inv, k = jit * (1 - ao * (1 - t)); this.C.push((_c.r + (_c2.r - _c.r) * t) * k, (_c.g + (_c2.g - _c.g) * t) * k, (_c.b + (_c2.b - _c.b) * t) * k); this.D.push(tile, glow, sway * (o.swayAll ? 1 : t));
        const X = p.x * sx, Y = p.y * sy, Z = p.z * sz; if (ay > ax && ay > az) this.U.push(X * den, Z * den); else if (ax > az) this.U.push(Z * den, Y * den); else this.U.push(X * den, Y * den); }
      for (const p of V) { p.applyMatrix4(full); this.P.push(p.x, p.y, p.z); }
      if (o.up) n.set(0, 1, 0); else n.copy(b).sub(a).cross(v.copy(c).sub(a)).normalize(); for (let k = 0; k < 3; k++) this.N.push(n.x, n.y, n.z);
    } return this;
  }
  geo(g, col, o) { const h = g.index ? g.toNonIndexed() : g, p = Array.from(h.attributes.position.array); g.dispose(); if (h !== g) h.dispose(); return this.tris(p, col, o); }
  // base-anchored box; o.tx/o.tz taper the top
  box(w, h, d, col, o = {}) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); if (o.tx !== undefined || o.tz !== undefined) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.5) { p.setX(i, p.getX(i) * (o.tx ?? 1)); p.setZ(i, p.getZ(i) * (o.tz ?? 1)); } } return this.geo(g, col, o); }
  cyl(rt, rb, h, seg, col, o = {}) { const g = new THREE.CylinderGeometry(rt, rb, h, seg, o.hs || 1, !!o.open); g.translate(0, h / 2, 0); return this.geo(g, col, o); }
  cone(r, h, seg, col, o) { const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h / 2, 0); return this.geo(g, col, o); }
  ball(r, det, col, o) { return this.geo(new THREE.IcosahedronGeometry(r, det), col, o); }
  gem(r, col, o) { return this.geo(new THREE.OctahedronGeometry(r, 0), col, o); }
  dome(r, w, h, col, o = {}) { return this.geo(new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, o.cut ?? Math.PI / 2), col, o); }
  torus(R, r, rs, ts, col, o = {}) { return this.geo(new THREE.TorusGeometry(R, r, rs, ts, o.arc ?? Math.PI * 2), col, o); }
  lathe(pts, seg, col, o) { return this.geo(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), col, o); }
  prism(pts, depth, col, o) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -depth / 2); return this.geo(g, col, o); }
  // tube through points [[x,y,z],...] with radii
  tube(pts, rad, seg, col, o = {}) {
    const P = pts.map(p => new THREE.Vector3(...p)), rings = [], up = new THREE.Vector3(), t = new THREE.Vector3(), s1 = new THREE.Vector3(), s2 = new THREE.Vector3();
    for (let i = 0; i < P.length; i++) { t.copy(P[Math.min(i + 1, P.length - 1)]).sub(P[Math.max(i - 1, 0)]).normalize(); if (!i) { up.set(0, 0, 1); if (Math.abs(t.z) > 0.9) up.set(1, 0, 0); } s1.copy(up).cross(t).normalize(); s2.copy(t).cross(s1).normalize(); up.copy(s2); const r = Array.isArray(rad) ? rad[i] : rad, R = []; for (let k = 0; k < seg; k++) { const w = k / seg * Math.PI * 2; R.push([P[i].x + (s1.x * Math.cos(w) + s2.x * Math.sin(w)) * r, P[i].y + (s1.y * Math.cos(w) + s2.y * Math.sin(w)) * r, P[i].z + (s1.z * Math.cos(w) + s2.z * Math.sin(w)) * r]); } rings.push(R); }
    const q = []; for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < seg; k++) { const A = rings[i][k], B = rings[i][(k + 1) % seg], C = rings[i + 1][k], D = rings[i + 1][(k + 1) % seg]; q.push(...A, ...B, ...C, ...B, ...D, ...C); }
    const cap = (R, p, inv) => { for (let k = 0; k < seg; k++) { const A = R[k], B = R[(k + 1) % seg]; inv ? q.push(...A, p.x, p.y, p.z, ...B) : q.push(...A, ...B, p.x, p.y, p.z); } }; cap(rings[0], P[0], true); cap(rings[rings.length - 1], P[P.length - 1], false);
    return this.tris(q, col, o);
  }
  // two-sided ribbon leaf along points, widths across local x
  leaf(pts, wid, col, o = {}) { const q = []; for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], r = pts[i + 1], w = wid[i], W = wid[i + 1]; const A = [p[0] - w, p[1], p[2]], B = [p[0] + w, p[1], p[2]], C = [r[0] - W, r[1], r[2]], D = [r[0] + W, r[1], r[2]], K = o.fold || 0, E = [p[0], p[1] + K * w, p[2]], F = [r[0], r[1] + K * W, r[2]]; const face = (x, y, z) => { q.push(...x, ...y, ...z); if (!o.single) q.push(...x, ...z, ...y); }; if (K) { face(A, C, E); face(C, F, E); face(E, F, B); face(F, D, B); } else if (W < 0.012) face(A, C, B); else { face(A, C, B); face(C, D, B); } } return this.tris(q, col, o); }
  get count() { return this.P.length / 9; }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(this.D, 3)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
// Build + colliders in the same local space. Collider: {k:0 cyl|1 box, x,z,ry,hx,hz,top,bot,sl,walk,solid,cam}
export class Struct extends Build {
  constructor(seed) { super(seed); this.cols = []; this.loot = []; this.lights = []; }
  col(w, h, d, o = {}) { const y = o.y || 0; this.cols.push({ k: 1, x: o.x || 0, z: o.z || 0, ry: o.ry || 0, hx: w / 2, hz: d / 2, top: y + h, bot: y - (o.deep || 0), sl: 0, walk: o.walk ?? true, solid: !(o.thin), cam: o.cam ?? h > 1.5 }); return this; }
  colCyl(r, h, o = {}) { const y = o.y || 0; this.cols.push({ k: 0, x: o.x || 0, z: o.z || 0, ry: 0, hx: r, hz: r, top: y + h, bot: y - (o.deep || 0), sl: 0, walk: o.walk ?? true, solid: !o.thin, cam: o.cam ?? (r > 0.9 && h > 1.5) }); return this; }
  // solid box: geometry + collider (no rx/rz)
  sbox(w, h, d, col, o = {}) { this.box(w, h, d, col, o); return this.col(w, h, d, o); }
  scyl(rt, rb, h, seg, col, o = {}) { this.cyl(rt, rb, h, seg, col, o); return this.colCyl(Math.max(rt, o.cr ?? 0) * 0.97, h, o); }
  // walkable stairs rising along local +z (rotated by ry), centred on x,z
  stairs(w, rise, run, steps, col, o = {}) {
    const ry = o.ry || 0, cs = Math.cos(ry), sn = Math.sin(ry), y = o.y || 0;
    for (let i = 0; i < steps; i++) { const lz = -run / 2 + (i + 0.5) * run / steps, h = (i + 1) * rise / steps, th = o.thin ? 0.22 : h + (o.deep || 0); this.box(w * (o.thin ? 1 : 1 - (i % 2) * 0.02), th, run / steps * (o.thin ? 0.82 : 1.02), i % 2 ? col : (o.c3 ?? col), { ...o, ry, x: (o.x || 0) + lz * sn, z: (o.z || 0) + lz * cs, y: y + h - th }); }
    this.cols.push({ k: 1, x: o.x || 0, z: o.z || 0, ry, hx: w / 2, hz: run / 2, top: y + rise / 2 + rise / steps * 0.5, bot: o.thin ? y + rise * 0.3 : y - (o.deep || 0), sl: rise / run, walk: true, solid: !o.thin, cam: false }); return this;
  }
}
