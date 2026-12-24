// Geometry kit: sculpt models out of primitives, bake colour/ao/atlas uv/rig data into ONE buffer geometry.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uvIn } from './atlas.js';
const V = THREE.Vector3, _c = new THREE.Color(), _c2 = new THREE.Color(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _uv = [0, 0];
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const mat4 = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(new V(...p), _q.setFromEuler(_e.set(...r)).clone(), Array.isArray(s) ? new V(...s) : new V(s, s, s));
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.bidx = []; this.piv = []; this.swi = []; this.wav = []; this.win = []; this.mute = 0; this.lift = 0; this.stack = [new THREE.Matrix4()]; this.def = {}; this.curBone = 0; this.lim = null; this.count = 0; }
  // nested transform: k.at({p,r,s}, () => {...})
  at(o, fn) { this.stack.push(this.stack.at(-1).clone().multiply(mat4(o.p, o.r, o.s))); fn(); this.stack.pop(); return this; }
  with(def, fn) { const d = this.def; this.def = { ...d, ...def }; fn(); this.def = d; return this; }
  both(fn) { fn(1); fn(-1); return this; }
  // enemy limb: following parts swing about `p` by `sw` radians * sin(phase*freq + off), lift feet, wave cloth, body bob weight
  limb(o, fn) { const l = this.lim; const p = new V(...(o.p || [0, 0, 0])).applyMatrix4(this.stack.at(-1)); this.lim = { p: [p.x, p.y, p.z], sw: o.sw || [0, 0, 0], off: o.off || 0, freq: o.freq ?? 1, lift: o.lift || 0, wave: o.wave || 0, bob: o.bob ?? 1, wd: o.wd || (l && l.wd) || [0, 0, 0], ws: o.ws || 0, affix: o.affix || 0 }; fn(); this.lim = l; return this; }
  add(geo, o = {}) {
    o = { ...this.def, ...o }; if (geo.index) geo = geo.toNonIndexed();
    const P = geo.attributes.position, U = geo.attributes.uv, n = P.count;
    geo.computeBoundingBox(); const bb = geo.boundingBox, sx = bb.max.x - bb.min.x || 1, sy = bb.max.y - bb.min.y || 1, sz = bb.max.z - bb.min.z || 1;
    const m = this.stack.at(-1).clone().multiply(mat4(o.p, o.r, o.s)), flip = m.determinant() < 0;
    _c.set(o.c || '#ffffff'); _c2.set(o.c2 || o.c || '#ffffff'); if (this.mute && !(o.glow > 0.3)) { for (const q of [_c, _c2]) { const l = q.r * 0.3 + q.g * 0.55 + q.b * 0.15, k = this.mute; q.setRGB((q.r + (l * 1.06 - q.r) * k) * (1 - k * 0.3), (q.g + (l - q.g) * k) * (1 - k * 0.32), (q.b + (l * 0.9 - q.b) * k) * (1 - k * 0.34)); } } if (this.tone) { this.tone(_c, o); this.tone(_c2, o); } if (this.lift && !(o.glow > 0.3)) for (const q of [_c, _c2]) { const m = Math.max(q.r, q.g, q.b, 0.004), k = Math.pow(m, 1 - this.lift * 0.4) * (1 + this.lift * 0.12) / m; q.multiplyScalar(k); } const ao = o.ao ?? 0.2, jit = o.jit ?? 0.07, glow = Math.min(1, o.glow || 0) * 0.98 + (o.weak ? 16 : 2 * Math.min(7, Math.round((1 - (o.a ?? 1)) * 8))), L = this.lim || { p: [0, 0, 0], sw: [0, 0, 0], off: 0, freq: 1, lift: 0, wave: 0, bob: 1, wd: [0, 0, 0], ws: 0, affix: 0 }, tag = L.affix + (o.flare ? 0.5 : 0);
    const crease = o.flat ? 2 : o.crease ?? 0.42, groups = new Map(), base = this.nor.length, fn = [], key = [];
    const a = new V(), b = new V(), c = new V(), nn = new V(), ln = new V(), A = new V(), B = new V(), C = new V(), loc = [a, b, c], wor = [A, B, C], ord = flip ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < n; i += 3) {
      for (let j = 0; j < 3; j++) { loc[j].fromBufferAttribute(P, i + j); wor[j].copy(loc[j]).applyMatrix4(m); }
      ln.copy(b).sub(a).cross(nn.copy(c).sub(a)); if (ln.lengthSq() < 1e-14) continue; ln.normalize();
      nn.copy(B).sub(A).cross(C.clone().sub(A)).normalize(); if (flip) nn.negate();
      const mode = o.uv || 'nat', ax = Math.abs(ln.x), ay = Math.abs(ln.y), az = Math.abs(ln.z);
      const use = o.t && (mode === 'front' ? ln.z > 0.02 : mode === 'back' ? ln.z < -0.02 : mode === 'top' ? ln.y > 0.3 : mode === 'nocap' ? ay < 0.9 : true);
      for (const j of ord) {
        const v = loc[j], w = wor[j]; const kx = Math.round(w.x * 2000), ky = Math.round(w.y * 2000), kz = Math.round(w.z * 2000), kk = kx + ',' + ky + ',' + kz; const jt = 1 + (hash(kx * 0.013, ky * 0.017, kz * 0.011 + (o.seed || 0)) - 0.5) * 2.4 * jit; let gr = groups.get(kk); if (!gr) groups.set(kk, gr = []); gr.push(fn.length); fn.push(nn.x, nn.y, nn.z); key.push(kk); const ty = (v.y - bb.min.y) / sy, k = (1 - ao * (1 - ty)) * jt, mixv = o.c2 ? 1 - ty : 0;
        this.pos.push(w.x, w.y, w.z); this.nor.push(nn.x, nn.y, nn.z);
        this.col.push(Math.min(1, (_c.r + (_c2.r - _c.r) * mixv) * k), Math.min(1, (_c.g + (_c2.g - _c.g) * mixv) * k), Math.min(1, (_c.b + (_c2.b - _c.b) * mixv) * k), glow);
        if (use) { let u, vv; if (mode === 'nat' || mode === 'nocap') { u = U.getX(i + j); vv = U.getY(i + j); } else if (mode === 'front') { u = (v.x - bb.min.x) / sx; vv = ty; } else if (mode === 'back') { u = 1 - (v.x - bb.min.x) / sx; vv = ty; } else if (mode === 'top') { u = (v.x - bb.min.x) / sx; vv = 1 - (v.z - bb.min.z) / sz; } else if (ax >= ay && ax >= az) { u = (v.z - bb.min.z) / sz; if (ln.x > 0) u = 1 - u; vv = ty; } else if (ay >= az) { u = (v.x - bb.min.x) / sx; vv = (v.z - bb.min.z) / sz; } else { u = (v.x - bb.min.x) / sx; if (ln.z < 0) u = 1 - u; vv = ty; } if (o.rep) { const [ru, rv] = o.rep; let cu = 0, cv = 0; for (let q = 0; q < 3; q++) { cu += U.getX(i + q); cv += U.getY(i + q); } u = u * ru - Math.floor(cu / 3 * ru); vv = vv * rv - Math.floor(cv / 3 * rv); } uvIn(o.t, u, vv, _uv); } else uvIn('blank', 0.5, 0.5, _uv);
        this.uv.push(_uv[0], _uv[1]); this.bidx.push(this.curBone); this.piv.push(L.p[0], L.p[1], L.p[2], tag); this.win.push(L.wd[0], L.wd[1], L.wd[2], L.ws); this.swi.push(L.sw[0], L.sw[1], L.sw[2], L.off); this.wav.push(L.freq, L.lift, L.wave, L.bob); this.count++;
      }
    }
    // smooth shading inside a part wherever faces meet at a shallow angle
    if (!o.flat) for (let i = 0; i < key.length; i++) { const q = groups.get(key[i]), a0 = fn[i * 3], a1 = fn[i * 3 + 1], a2 = fn[i * 3 + 2]; let x = 0, y = 0, z = 0; for (const j of q) if (a0 * fn[j] + a1 * fn[j + 1] + a2 * fn[j + 2] > crease) { x += fn[j]; y += fn[j + 1]; z += fn[j + 2]; } const l = Math.hypot(x, y, z) || 1; this.nor[base + i * 3] = x / l; this.nor[base + i * 3 + 1] = y / l; this.nor[base + i * 3 + 2] = z / l; }
    return this;
  }
  ball(r, o, w = 8, h = 6) { return this.add(new THREE.SphereGeometry(r, w, h), o); }
  dome(r, o, w = 8, h = 4, th = Math.PI / 2) { return this.add(new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, th), o); }
  ico(r, o, d = 0) { return this.add(new THREE.IcosahedronGeometry(r, d), o); }
  oct(r, o) { return this.add(new THREE.OctahedronGeometry(r), { flat: 1, ...o }); }
  cyl(rt, rb, h, o, n = 8) { return this.add(new THREE.CylinderGeometry(rt, rb, h, n), o); }
  cone(r, h, o, n = 7) { return this.add(new THREE.ConeGeometry(r, h, n), o); }
  tor(r, t, o, rs = 5, ts = 12, arc = Math.PI * 2) { return this.add(new THREE.TorusGeometry(r, t, rs, ts, arc), o); }
  // box with optional taper [topScaleX, topScaleZ], shear [x,z] and bevel bv
  box(w, h, d, o = {}) {
    let g; if (o.bv) g = bevelBox(w, h, d, o.bv); else g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    if (o.taper || o.shear) { const P = g.attributes.position, [tx, tz] = o.taper || [1, 1], [hx, hz] = o.shear || [0, 0]; for (let i = 0; i < P.count; i++) { const t = P.getY(i) / h + 0.5; P.setX(i, P.getX(i) * (1 + (tx - 1) * t) + hx * t); P.setZ(i, P.getZ(i) * (1 + (tz - 1) * t) + hz * t); } }
    return this.add(g, o.bv && o.t && !o.uv ? { ...o, uv: 'box' } : o);
  }
  // profile [[radius,y],...] bottom to top
  lathe(pts, o, n = 10) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0), y)), n), o); }
  // tapered tube through points; radii number or per-point list
  tube(pts, rad, o, n = 6) { return this.add(tubeGeo(pts, rad, n, o?.flat), o); }
  limbTube(a, b, ra, rb, o, n = 6) { const A = new V(...a), B = new V(...b), d = B.clone().sub(A).normalize(); const p = (v, k) => [v.x + d.x * k, v.y + d.y * k, v.z + d.z * k]; return this.add(tubeGeo([p(A, -ra * 0.8), p(A, -ra * 0.45), a, b, p(B, rb * 0.45), p(B, rb * 0.8)], [ra * 0.45, ra * 0.85, ra, rb, rb * 0.85, rb * 0.45], n), o); }
  // flat silhouette [[x,y],...] CCW extruded along z and centred
  plate(pts, depth, o = {}, bevel = 0) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, bevelOffset: -bevel, steps: 1 }); g.translate(0, 0, -depth / 2 + bevel); return this.add(g, { ...(o.t && !o.uv ? { uv: 'front' } : {}), ...o }); }
  // eyeball with tile looking +Z
  eye(r, o = {}) { return this.ball(r, { c: '#ffffff', ao: 0.05, jit: 0, ...o, uv: o.t ? 'front' : undefined }, 8, 6); }
  geometry(kind) { // 'skin' | 'enemy' | 'static'
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    g.setAttribute('position', f(this.pos, 3)); g.setAttribute('normal', f(this.nor, 3)); g.setAttribute('aUv', f(this.uv, 2)); g.setAttribute('aCol', f(this.col, 4));
    if (kind === 'skin') { const n = this.bidx.length, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = this.bidx[i]; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    if (kind === 'enemy') { g.setAttribute('aPivot', f(this.piv, 4)); g.setAttribute('aSwing', f(this.swi, 4)); g.setAttribute('aWave', f(this.wav, 4)); g.setAttribute('aWind', f(this.win, 4)); }
    const idx = mergeVertices(g, 1e-4); idx.computeBoundingSphere(); idx.computeBoundingBox(); idx.userData.tris = this.count / 3; return idx;
  }
}
function bevelBox(w, h, d, b) {
  const x = w / 2, y = h / 2, z = d / 2, X = x - b, Y = y - b, Z = z - b, pos = [], uv = [];
  const pts = []; for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) pts.push([sx, sy, sz]);
  const quad = (a, b2, c, e) => { const n = new V().subVectors(new V(...b2), new V(...a)).cross(new V().subVectors(new V(...c), new V(...a))), ctr = new V((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2); const o = n.dot(ctr) < 0 ? [a, c, b2, a, e, c] : [a, b2, c, a, c, e]; for (const p of o) { pos.push(...p); uv.push(0, 0); } };
  for (const s of [1, -1]) { quad([X, Y, s * z], [-X, Y, s * z], [-X, -Y, s * z], [X, -Y, s * z]); quad([s * x, Y, Z], [s * x, -Y, Z], [s * x, -Y, -Z], [s * x, Y, -Z]); quad([X, s * y, Z], [-X, s * y, Z], [-X, s * y, -Z], [X, s * y, -Z]); }
  for (const s of [1, -1]) for (const t of [1, -1]) { quad([s * X, t * y, Z], [s * X, t * y, -Z], [s * x, t * Y, -Z], [s * x, t * Y, Z]); quad([X, s * y, t * Z], [-X, s * y, t * Z], [-X, s * Y, t * z], [X, s * Y, t * z]); quad([s * x, Y, t * Z], [s * x, -Y, t * Z], [s * X, -Y, t * z], [s * X, Y, t * z]); }
  for (const [i, j, k] of pts) { const a = [i * x, j * Y, k * Z], b3 = [i * X, j * y, k * Z], c = [i * X, j * Y, k * z]; const n = new V().subVectors(new V(...b3), new V(...a)).cross(new V().subVectors(new V(...c), new V(...a))); const o = n.dot(new V(i, j, k)) < 0 ? [a, c, b3] : [a, b3, c]; for (const p of o) { pos.push(...p); uv.push(0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
function tubeGeo(pts, rad, n, flat = 1) {
  const p = pts.map((q) => new V(...q)), m = p.length, R = (i) => Array.isArray(rad) ? rad[i] : rad, pos = [], uv = [], rings = [];
  let nrm = new V(1, 0, 0); const t0 = p[1].clone().sub(p[0]).normalize(); if (Math.abs(t0.x) > 0.9) nrm.set(0, 0, 1);
  for (let i = 0; i < m; i++) { const t = p[Math.min(i + 1, m - 1)].clone().sub(p[Math.max(i - 1, 0)]).normalize(); nrm = nrm.clone().addScaledVector(t, -nrm.dot(t)).normalize(); const bi = t.clone().cross(nrm); const r = []; for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI * 2; r.push(p[i].clone().addScaledVector(nrm, Math.cos(a) * R(i)).addScaledVector(bi, Math.sin(a) * R(i) * flat)); } rings.push(r); }
  const tri = (a, b, c, ua, ub, uc) => { pos.push(...a.toArray(), ...b.toArray(), ...c.toArray()); uv.push(...ua, ...ub, ...uc); };
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = rings[i][j], b = rings[i][j + 1], c = rings[i + 1][j + 1], d = rings[i + 1][j], u = j / n, u2 = (j + 1) / n, v = i / (m - 1), v2 = (i + 1) / (m - 1); tri(a, b, c, [u, v], [u2, v], [u2, v2]); tri(a, c, d, [u, v], [u2, v2], [u, v2]); }
  for (let j = 0; j < n; j++) { if (R(0) > 0) tri(p[0], rings[0][j + 1], rings[0][j], [0.5, 0], [0, 0], [1, 0]); if (R(m - 1) > 0) tri(p[m - 1], rings[m - 1][j], rings[m - 1][j + 1], [0.5, 1], [0, 1], [1, 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
