// Private test entry: real main.js + a bumpy obstacle world patched over the stub, and a few eval helpers.
import '../main.js';
const g = window.__game, boxes = [{ x: 12, z: 0, hx: 4, hz: 4, top: 3 }, { x: 12, z: 0, hx: 2, hz: 2, top: 5.4 }, { x: -20, z: 8, hx: 1.5, hz: 8, top: 2.2 }];
const cliff = (x, z) => { // a long 28 degree ramp along -z from z=-20 to z=-60, and a 65 degree plateau edge at x=30..34
  let h = 0; if (x > -8 && x < 8 && z < -20) h = Math.min(22, (-20 - z) * 0.53); if (x > 30 && z > -15 && z < 40) h = Math.max(h, Math.min(8, (x - 30) * 2.2)); return h; };
window.T = {
  flat: false,
  patch() { const w = g.world, base = w.groundAt; const ter = (x, z) => (T.flat ? 0 : 0) + cliff(x, z);
    w.groundAt = (x, z, y = Infinity) => { let h = ter(x, z); for (const b of boxes) if (Math.abs(x - b.x) < b.hx && Math.abs(z - b.z) < b.hz && b.top <= y + 0.6 && b.top > h) h = b.top; return h; };
    w.collide = (p, r) => { let hit = false; for (const b of boxes) { if (b.top <= p.y + 0.5) continue; const dx = p.x - b.x, dz = p.z - b.z, ox = b.hx + r - Math.abs(dx), oz = b.hz + r - Math.abs(dz); if (ox > 0 && oz > 0) { if (ox < oz) p.x += Math.sign(dx) * ox; else p.z += Math.sign(dz) * oz; hit = true; } } const h = 109; if (Math.abs(p.x) > h || Math.abs(p.z) > h) { p.x = Math.max(-h, Math.min(h, p.x)); p.z = Math.max(-h, Math.min(h, p.z)); hit = true; } return hit; };
    w.normalAt = (x, z, o) => o.set(ter(x - .3, z) - ter(x + .3, z), .6, ter(x, z - .3) - ter(x, z + .3)).normalize(); },
  key(code, down = true) { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); },
  run(sec, f) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { g.tick(1 / 60); f?.(i / 60); } },
  calm() { g.actors.director.enabled = false; g.actors.enemies.clear(); g.combat.update = () => {}; g.combat.offerLevelUp = () => {}; g.pushModal = () => {}; },
};
