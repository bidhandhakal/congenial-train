// Actors module: player, camera, enemies, bosses, spawn director.
import { createRig } from './camera.js';
import { createInput } from './input.js';
import { createPlayer } from './player.js';
import { createHazards } from './hazards.js';
import { createShots } from './shots.js';
import { createDirector, TIER_RULES } from './director.js';
import { createEnemies } from './enemies.js';
import { createBosses } from './bosses.js';
import { createBot } from './bot.js';
import { createCinema } from './cinema.js';

export function createActors(game) {
  const rig = createRig(game), input = createInput(game, rig), player = createPlayer(game, input, rig); rig.bind(player);
  const hazards = createHazards(game), shots = createShots(game), director = createDirector(game), enemies = createEnemies(game, director.scale, hazards, shots);
  enemies.recycle = director.recycle; enemies.rollAffixes = director.rollAffixes; const bosses = createBosses(game, { enemies, hazards, shots, director }); enemies.spawnBoss = bosses.spawn;
  const bot = game.debug?.has('bot') ? createBot(game, input, rig, enemies) : null;
  const cinema = createCinema(game, rig, player);
  const actors = {
    cinema, player, enemies, input, rig, hazards, shots, director, bosses, bot, tierRules: TIER_RULES, perf: { ms: 0, max: 0 },
    startRun(charId) { player.startRun(charId); },
    enterStage() { hazards.attach(); enemies.enterStage(); player.enterStage(); director.enterStage(); },
    clearStage() { cinema.clear(); bosses.clear(); enemies.clear(); hazards.clear(); shots.clear(); player.sliding = false; if (!game.run) player.disposeModel(); },
    update(dt) {
      const t0 = performance.now(); bot?.update(dt);
      player.update(dt); if (!game.world) return; director.update(dt); enemies.update(dt); bosses.update(dt); hazards.update(dt); shots.update(dt);
      const ms = performance.now() - t0; actors.perf.ms += (ms - actors.perf.ms) * 0.05; if (ms > actors.perf.max) actors.perf.max = ms;
    },
    updateCamera(dt) { input.frame(dt); rig.update(dt); cinema.camera(dt); },
    shake: (a) => rig.shake(a),
    onResume() { input.onResume(); },
  };
  return actors;
}
