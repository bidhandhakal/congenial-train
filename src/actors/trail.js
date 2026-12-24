// Ink streak left on the ground by a slide.
import * as THREE from 'three';
const N = 40;
export function createTrail(game) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 2 * 3), al = new Float32Array(N * 2), idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const pa = new THREE.BufferAttribute(pos, 3), aa = new THREE.BufferAttribute(al, 1); g.setAttribute('position', pa); g.setAttribute('a', aa); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { c: { value: new THREE.Color(0x0a0810) } }, vertexShader: 'attribute float a; varying float A; varying vec3 P; void main(){ A=a; P=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float A; varying vec3 P; uniform vec3 c; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } void main(){ float n=h(floor(P.xz*9.)); gl_FragColor=vec4(c,clamp(A*(.55+n*.7),0.,.85)); }' });
  const mesh = new THREE.Mesh(g, m), pts = []; mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false; let lx = 1e9, lz = 1e9;
  return {
    mesh, clear() { pts.length = 0; mesh.visible = false; },
    update(dt, on, p, vx, vz, w) {
      for (const q of pts) q.t -= dt; while (pts.length && pts[0].t <= 0) pts.shift();
      if (on && (p.x - lx) ** 2 + (p.z - lz) ** 2 > 0.2) { lx = p.x; lz = p.z; const l = Math.hypot(vx, vz) || 1, nx = -vz / l * w, nz = vx / l * w; const gy = (x, z) => game.world.groundAt(x, z, p.y + 0.5) + 0.07; if (pts.length >= N) pts.shift(); pts.push({ t: 0.75, brk: false, a: [p.x + nx, gy(p.x + nx, p.z + nz), p.z + nz], b: [p.x - nx, gy(p.x - nx, p.z - nz), p.z - nz] }); }
      else if (!on && lx < 1e8) { lx = 1e9; if (pts.length) pts[pts.length - 1].brk = true; }
      mesh.visible = pts.length > 1; if (!mesh.visible) return; if (mesh.parent !== game.scene) game.scene.add(mesh);
      for (let i = 0; i < N; i++) { const q = pts[Math.min(i, pts.length - 1)], k = i * 2, a = q.brk || (i && pts[Math.min(i, pts.length - 1) - 1]?.brk) ? 0 : Math.min(1, q.t * 2); pos.set(q.a, k * 3); pos.set(q.b, k * 3 + 3); al[k] = al[k + 1] = i >= pts.length ? 0 : a; }
      pa.needsUpdate = aa.needsUpdate = true;
    },
  };
}
