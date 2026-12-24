// Rigid-skinned rigs: every bone is an Object3D group, all geometry is one SkinnedMesh (1 draw call per creature).
import * as THREE from 'three';
import { Kit } from './kit.js';
import { ArtMaterial } from './material.js';
export class RigKit extends Kit {
  constructor() { super(); this.bones = []; this.names = {}; this.world = []; this.springs = []; }
  // declare a bone at offset p from its parent and sculpt it in local space
  bone(name, parent, p, fn, spring) {
    const b = new THREE.Bone(); b.name = name; b.position.set(...p); const i = this.bones.length; this.bones.push(b); this.names[name] = b; b.userData.i = i;
    const pi = parent ? this.names[parent].userData.i : -1; if (pi >= 0) this.bones[pi].add(b);
    const w = pi >= 0 ? this.world[pi].map((v, k) => v + p[k]) : [...p]; this.world.push(w); b.userData.rest = b.position.clone();
    if (spring) this.springs.push({ b, k: spring.k ?? 90, d: spring.d ?? 9, fwd: spring.fwd ?? 0.04, up: spring.up ?? 0.05, side: spring.side ?? 0.08, bob: spring.bob ?? 1, max: spring.max ?? 1.1, min: spring.min ?? -(spring.max ?? 1.1), x: 0, z: 0, vx: 0, vz: 0, rest: spring.rest ?? [0, 0, 0], wag: spring.wag || 0, wf: spring.wf || 3, ph: spring.ph || 0 });
    if (fn) this.on(name, fn); return this;
  }
  on(name, fn) { const i = this.names[name].userData.i, pb = this.curBone; this.curBone = i; this.stack.push(new THREE.Matrix4().makeTranslation(...this.world[i])); fn(this); this.stack.pop(); this.curBone = pb; return this; }
  build({ rim = 0.45, fill = 0.26 } = {}) {
    const geo = this.geometry('skin'), mat = new ArtMaterial({ rim, fill }), mesh = new THREE.SkinnedMesh(geo, mat), group = new THREE.Group();
    group.add(this.bones[0], mesh); group.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    return { group, mesh, mat, bones: this.names, springs: this.springs, tris: this.count / 3, dispose() { geo.dispose(); mat.dispose(); mesh.skeleton.dispose(); group.removeFromParent(); } };
  }
}
// damped springs for hats, ears, capes, antennae. fwd/up/side = drag from local velocity, kick = vertical bounce impulse
export function updateSprings(S, dt, t, vf, vy, yawV, kick) {
  const n = Math.min(4, Math.ceil(dt / 0.012)), h = dt / n;
  for (const s of S) {
    const tx = Math.max(s.min, Math.min(s.max, -vf * s.fwd * 1 + vy * s.up)) + (s.wag ? Math.sin(t * s.wf + s.ph) * s.wag : 0), tz = Math.max(-0.9, Math.min(0.9, yawV * s.side)) + (s.wag ? Math.cos(t * s.wf * 0.7 + s.ph) * s.wag * 0.6 : 0);
    s.vx += kick * s.bob * 2.2;
    for (let i = 0; i < n; i++) { s.vx += ((tx - s.x) * s.k - s.vx * s.d) * h; s.vz += ((tz - s.z) * s.k - s.vz * s.d) * h; s.x += s.vx * h; s.z += s.vz * h; }
    s.x = Math.max(-1.6, Math.min(1.6, s.x)); s.z = Math.max(-1.3, Math.min(1.3, s.z));
    s.b.rotation.set(s.rest[0] + s.x, s.rest[1], s.rest[2] + s.z);
  }
}
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
export const ease = (t) => t * t * (3 - 2 * t);
