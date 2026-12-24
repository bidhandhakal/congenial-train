// Generic instanced effect layer: a ring buffer of fire-and-forget instances (animated on the GPU from
// their spawn time) plus an immediate-mode tail that is rebuilt every step for persistent things.
import * as THREE from 'three';

export class InstLayer {
  // vecs: names of the per-instance vec4 attributes, in order
  constructor(base, vecs, material, ring, im = 0, renderOrder = 10) {
    this.stride = vecs.length * 4; this.ring = ring; this.im = im; this.cap = ring + im;
    this.data = new Float32Array(this.cap * this.stride);
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry(); if (base.index) g.setIndex(base.index);
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    vecs.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)));
    g.instanceCount = this.cap; this.geometry = g;
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = renderOrder; this.mesh.matrixAutoUpdate = false;
    this.p = 0; this.n = 0; this.prevN = 0; this.first = 0; this.count = 0; this.deathAt = 0; this.clear();
  }
  // returns the float offset of a fresh ring slot; `until` = fx time when the instance is over
  alloc(until = Infinity) {
    const i = this.p; this.p = (i + 1) % this.ring; if (this.count === 0) this.first = i; if (this.count < this.ring) this.count++;
    if (until > this.deathAt) this.deathAt = until;
    return i * this.stride;
  }
  imAlloc() { if (this.n >= this.im) return -1; return (this.ring + this.n++) * this.stride; }
  // upload what changed. Layers with nothing alive are hidden (no draw call).
  flush(now) {
    const b = this.buf, s = this.stride; let dirty = false;

    if (this.count) {
      const a = this.first, e = a + this.count;
      if (e <= this.ring) b.addUpdateRange(a * s, this.count * s); else { b.addUpdateRange(a * s, (this.ring - a) * s); b.addUpdateRange(0, (e - this.ring) * s); }
      this.count = 0; dirty = true;
    }
    if (this.im) {
      const m = Math.max(this.n, this.prevN); // zero what was used last step
      for (let i = this.n; i < this.prevN; i++) this.data.fill(0, (this.ring + i) * s, (this.ring + i + 1) * s);
      if (m) { b.addUpdateRange(this.ring * s, m * s); dirty = true; }
      this.prevN = this.n;
    }
    if (this.full || b.updateRanges.length > 8) { b.clearUpdateRanges(); dirty = true; } // no ranges = upload everything
    this.mesh.visible = this.n > 0 || now < this.deathAt; if (this.mesh.visible) this.full = false;
    this.geometry.instanceCount = this.im ? this.ring + this.n : this.ring;
    this.n = 0; if (dirty) b.needsUpdate = true;
  }
  clear() { this.data.fill(0); this.p = this.n = this.prevN = this.count = 0; this.deathAt = 0; this.full = true; this.mesh.visible = false; }
}

// one blend mode for everything: premultiplied alpha. alpha 0 = additive, alpha 1 = opaque
export const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const _c = new THREE.Color(), cache = new Map();
// any css colour / hex -> cached linear THREE.Color (do not mutate)
export function col(c) { if (c && c.isColor) return c; let v = cache.get(c); if (!v) { v = _c.set(c).clone(); if (cache.size < 512) cache.set(c, v); } return v; }
