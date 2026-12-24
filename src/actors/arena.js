// The duel ring: a wall of thorns (embers, bones) over a red-orange curtain. Nobody leaves until one side is dead.
import * as THREE from 'three';
import { clamp, TAU } from './util.js';
const N = 132, SEG = 128, BARK = [0x2c2018, 0x3a1c14, 0x2a2a36];
export function createArena(game) {
  const g = new THREE.ConeGeometry(0.5, 1, 5, 4); g.translate(0, 0.5, 0); { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 0.7); p.setZ(i, p.getZ(i) + Math.sin(y * 4) * 0.12); } } const geo = g.toNonIndexed(); geo.computeVertexNormals(); g.dispose();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), thorns = new THREE.InstancedMesh(geo, mat, N), O = new THREE.Object3D(); thorns.frustumCulled = false; thorns.castShadow = true;
  const cg = new THREE.BufferGeometry(), P = new Float32Array((SEG + 1) * 6), U = new Float32Array((SEG + 1) * 4), idx = []; for (let i = 0; i <= SEG; i++) { U.set([i / SEG * 60, 0, i / SEG * 60, 1], i * 4); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const pa = new THREE.BufferAttribute(P, 3); cg.setAttribute('position', pa); cg.setAttribute('uv', new THREE.BufferAttribute(U, 2)); cg.setIndex(idx);
  const cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float t,a; float h(float n){ return fract(sin(n*91.7)*4375.5); } void main(){ float c=floor(u.x*3.), f=.35+.65*abs(sin(t*2.2+h(c)*30.)); float k=smoothstep(f,f*.3,u.y); gl_FragColor=vec4(vec3(1.5,.12,-.25)*(1.-u.y*.5),k*(1.-u.y)*.8*a); }' });
  const curtain = new THREE.Mesh(cg, cm); curtain.frustumCulled = false; curtain.renderOrder = 4; thorns.visible = curtain.visible = false;
  const seeds = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()]);
  const A = { on: false, x: 0, z: 0, r: 27, want: 27, t: 0, leaving: 0,
    open(x, z, r) { const m = game.world.half - r - 3; A.x = clamp(x, -m, m); A.z = clamp(z, -m, m); A.want = r; A.r = r + 16; A.on = true; A.t = 0; A.leaving = 0; thorns.material.color.set(BARK[game.world.biome] ?? BARK[0]); if (thorns.parent !== game.scene) game.scene.add(thorns, curtain); thorns.visible = curtain.visible = true; place(); },
    close() { A.on = false; A.leaving = 1; }, clear() { A.on = false; A.leaving = 0; thorns.visible = curtain.visible = false; game.scene.remove(thorns, curtain); },
    // distance from x,z to the wall along yaw
    toWall(x, z, yaw) { const dx = x - A.x, dz = z - A.z, fx = Math.sin(yaw), fz = Math.cos(yaw), b = dx * fx + dz * fz, c = dx * dx + dz * dz - A.r * A.r; return -b + Math.sqrt(Math.max(0, b * b - c)); },
    inside(o, m = 1) { const dx = o.x - A.x, dz = o.z - A.z, d = Math.hypot(dx, dz), k = A.r - m; if (d > k) { o.x = A.x + dx / d * k; o.z = A.z + dz / d * k; return true; } return false; },
    update(dt) {
      if (!A.on && A.leaving <= 0) return; A.t += dt; cm.uniforms.t.value += dt; if (A.on) { A.r += (A.want - A.r) * Math.min(1, dt * 3.2); if (Math.abs(A.r - A.want) < 0.03) A.r = A.want; const p = game.actors.player, dx = p.pos.x - A.x, dz = p.pos.z - A.z, d = Math.hypot(dx, dz) || 1, k = A.r - 1.1; if (d > k) { p.pos.x = A.x + dx / d * k; p.pos.z = A.z + dz / d * k; const o = (p.vel.x * dx + p.vel.z * dz) / d; if (o > 0) { p.vel.x -= dx / d * o; p.vel.z -= dz / d * o; } const g = game.world.groundAt(p.pos.x, p.pos.z, p.pos.y + 0.5); if (p.pos.y < g) p.pos.y = g; } }
      else { A.leaving -= dt * 0.9; if (A.leaving <= 0) { thorns.visible = curtain.visible = false; return; } } place();
    } };
  function place() {
    const k = A.on ? clamp(A.t * 1.6, 0.05, 1) : clamp(A.leaving, 0.01, 1), w = game.world, cam = game.camera.position, y0 = game.actors.player.pos.y + 6;
    for (let i = 0; i < N; i++) { const s = seeds[i], a = i / N * TAU, r = A.r + (s[0] - 0.3) * 2.6, x = A.x + Math.sin(a) * r, z = A.z + Math.cos(a) * r; O.position.set(x, w.groundAt(x, z, y0) - 0.4, z); O.rotation.set((s[1] - 0.5) * 0.7, a + s[2] * 6, (s[0] - 0.5) * 0.7 + Math.sin(A.t * 1.3 + i) * 0.04); const cx = x - cam.x, cz = z - cam.z, h = (2 + s[1] * 3.2) * k * clamp(((cx * cx + cz * cz) - 30) / 60, 0.12, 1); // never wall off the lens
      O.scale.set(0.9 + s[2] * 0.9, h, 0.9 + s[2] * 0.9); O.updateMatrix(); thorns.setMatrixAt(i, O.matrix); } thorns.instanceMatrix.needsUpdate = true;
    cm.uniforms.a.value = k; for (let i = 0; i <= SEG; i++) { const a = i / SEG * TAU, x = A.x + Math.sin(a) * (A.r - 0.6), z = A.z + Math.cos(a) * (A.r - 0.6), y = w.groundAt(x, z, y0); P.set([x, y, z, x, y + 2.4 * k, z], i * 6); } pa.needsUpdate = true;
  }
  return A;
}
