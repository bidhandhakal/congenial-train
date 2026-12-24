import * as THREE from 'three';
export function createWorld(game, { biome, seed }) {
  const root = new THREE.Group(); game.scene.add(root); game.scene.background = new THREE.Color([0x8fd0ff, 0xffb070, 0x241838][biome]); game.scene.fog = new THREE.Fog(game.scene.background, 60, 170);
  const S = 220, N = 88, h = (x, z) => Math.sin(x * 0.06) * Math.cos(z * 0.05) * 3 * Math.min(1, Math.hypot(x, z) / 25);
  const g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: [0x5fae45, 0xd9b36a, 0x55506a][biome] })); m.receiveShadow = true; root.add(m);
  const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.set(30, 60, 20); sun.castShadow = true; root.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0x557755, 1.5));
  const gate = new THREE.Vector3(30, h(30, 0), 0), portal = { type: 'portal', pos: gate, radius: 4, used: false, prompt: 'Summon the boss' }; const pm = new THREE.Mesh(new THREE.TorusGeometry(2, 0.4, 6, 12), new THREE.MeshBasicMaterial({ color: 0xff44ff })); pm.position.copy(gate).y += 2; root.add(pm);
  const mini = document.createElement('canvas'); mini.width = mini.height = 128; const c = mini.getContext('2d'); c.fillStyle = '#5a4'; c.fillRect(0, 0, 128, 128);
  const n = new THREE.Vector3();
  const w = { half: S / 2, biome, spawn: new THREE.Vector3(0, h(0, 0), 0), minimap: mini, interactables: [portal], nearest: null,
    groundAt: (x, z, y) => h(x, z), normalAt(x, z, out = n) { const e = 0.3; return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); },
    collide(pos, r, height) { const b = S / 2 - r; pos.x = Math.max(-b, Math.min(b, pos.x)); pos.z = Math.max(-b, Math.min(b, pos.z)); return false; },
    cameraClear: (from, to) => 1, randomPoint(rng = game.rng, min = 10) { let x, z; do { x = (rng() - .5) * S * .9; z = (rng() - .5) * S * .9; } while (Math.hypot(x, z) < min); return new THREE.Vector3(x, h(x, z), z); },
    interact() { if (w.nearest === portal) { if (!portal.used) { portal.used = true; game.actors.enemies.spawnBoss(game.run.stage.boss, gate); } else if (game.run.bossDead) game.nextStage(); return true; } return false; },
    update() { const pl = game.actors.player.pos; w.nearest = pl.distanceTo(gate) < 5 ? portal : null; sun.position.set(pl.x + 30, 60, pl.z + 20); sun.target.position.copy(pl); },
    dispose() { off(); game.scene.remove(root); g.dispose(); } };
  const off = game.events.on('boss:dead', () => { portal.prompt = 'Leave'; }); return w;
}
