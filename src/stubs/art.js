import * as THREE from 'three';
import { CHARACTERS, ENEMIES, BOSSES } from '../data/ids.js';
const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
const box = (w, h, d, c, y = h / 2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c)); m.position.y = y; m.castShadow = true; return m; };
export function createArt() {
  const portraits = {};
  return {
    createCharacter(id) { const group = new THREE.Group(); group.add(box(0.7, 1.6, 0.5, 0x44cc66), box(0.3, 0.15, 0.3, 0x222222, 1.3).translateZ(0.3)); return { group, height: 1.7, hand: group, update() {}, dispose() {} }; },
    createEnemyBatch(id, capacity) {
      const e = ENEMIES[id], g = new THREE.BoxGeometry(e.radius * 1.6, e.height, e.radius * 1.6); g.translate(0, e.height / 2, 0);
      const mesh = new THREE.InstancedMesh(g, mat(0xcc4444), capacity); mesh.frustumCulled = false; mesh.castShadow = true; mesh.count = 0; const o = new THREE.Object3D();
      return { object: mesh, capacity, set(i, x, y, z, yaw, scale) { o.position.set(x, y, z); o.rotation.y = yaw; o.scale.setScalar(scale); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }, commit(n) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; }, dispose() { g.dispose(); } };
    },
    createBoss(id) { const b = BOSSES[id], group = new THREE.Group(); group.add(box(b.radius * 1.6, b.height, b.radius * 1.6, 0x8833aa)); return { group, height: b.height, update() {}, play() {}, flash() {}, dispose() {} }; },
    createWeaponModel() { const g = new THREE.Group(); g.add(box(0.15, 1, 0.15, 0xaa7744)); return g; },
    projectile(id) { return { geometry: new THREE.BoxGeometry(0.3, 0.3, 0.3), material: new THREE.MeshBasicMaterial({ color: 0xffcc44 }) }; },
    pickup(type) { const c = { xp1: 0x4af, xp2: 0x4f6, xp3: 0xf4f, gold: 0xfc3, silver: 0xccd, heart: 0xf44 }[type] ?? 0xffffff; return { geometry: new THREE.OctahedronGeometry(0.22), material: new THREE.MeshBasicMaterial({ color: c }) }; },
    portrait(kind, id) { const k = kind + id; if (!portraits[k]) { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#456'; g.fillRect(0, 0, 96, 96); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(id, 6, 50); portraits[k] = c.toDataURL(); } return portraits[k]; },
  };
}
