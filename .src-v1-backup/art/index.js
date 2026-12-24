// art module: everything you can see that breathes, bites or glitters.
import { shared } from './material.js';
import { buildCharacter } from './character.js';
import { buildEnemyBatch } from './enemies.js';
import { buildBoss } from './bosses.js';
import { buildWeapon, projectile, pickup } from './models.js';
import { portrait } from './portrait.js';
export function createArt(game) {
  const t0 = performance.now(), tick = () => { shared.uTime.value = ((performance.now() - t0) / 1000) % 1000; };
  // the player's own weapon arm swings when its starting weapon fires
  game.events?.on('weapon:fire', ({ id }) => { const m = game.actors?.player?.model; if (m?.attack && game.run && id === game.run.char?.weapon) m.attack(); });
  return {
    createCharacter: (id) => { const c = buildCharacter(id), u = c.update; c.update = (dt, st) => { tick(); u(dt, st); }; return c; },
    createEnemyBatch: (id, capacity = 300) => { const b = buildEnemyBatch(id, capacity), c = b.commit; b.commit = (n) => { tick(); c(n); }; return b; },
    createBoss: buildBoss, createWeaponModel: buildWeapon, projectile, pickup, portrait: (kind, id) => portrait(game.renderer, kind, id),
  };
}
