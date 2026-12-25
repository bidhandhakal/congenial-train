// MEGACLONK entry: owns renderer, run state machine, modal queue, main loop.
import * as THREE from 'three';
import { Events } from './core/events.js';
import { makeRng } from './core/rng.js';
import { Stats } from './core/stats.js';
import { createPost } from './core/post.js';
import { createQuality } from './core/quality.js';
import { CHARACTERS, STAGES, WEAPONS, TOMES, ITEMS } from './data/ids.js';
import { createArt } from '@art';
import { createWorld } from '@world';
import { createActors } from '@actors';
import { createCombat } from '@combat';
import { createUI } from '@ui';

const Q = new URLSearchParams(location.search + '&' + location.hash.slice(1));
const canvas = document.createElement('canvas'); canvas.id = 'game'; document.body.prepend(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const game = {
  THREE, renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, 0.1, 400),
  events: new Events(), rng: makeRng(Date.now() & 0xffffffff), stats: new Stats(), run: null, state: 'menu', time: 0,
  settings: { quality: 'auto', paint: true, shadows: true, fov: 70, sensitivity: 1, volume: 0.7, music: 0.5, damageNumbers: true, screenShake: true, invertY: false, cinematics: true },
  art: null, world: null, actors: null, combat: null, ui: null, god: Q.has('god'), timeScale: +(Q.get('speed') || 1), debug: Q,
  modals: [], modalOpen: false, hitstopT: 0,
};
window.__game = game;
game.post = createPost(renderer); const quality = createQuality(game, matchMedia('(pointer: coarse)').matches, () => resize());

game.toast = (text, color = '#ffffff') => game.events.emit('toast', { text, color });
game.shake = (a) => { if (game.settings.screenShake) game.actors?.shake(a); };
// Slow motion: the whole sim runs at `scale` for `t` real seconds (perfect dodges, boss breaks). Focus: >0 while the damage buff is up.
game.slowmoT = 0; game.slowmoS = 1; game.focusT = 0;
game.slowmo = (t, scale = 0.35) => { game.slowmoT = Math.max(game.slowmoT, t); game.slowmoS = scale; };
function postState(raw) { const u = game.post.u, p = game.actors.player, k = Math.min(1, raw * 10), hp = p.hp / Math.max(1, game.stats.get('maxHp')); u.time.value += raw; u.hurt.value += ((p.dead ? 1 : 0) - u.hurt.value) * k * 0.3; u.danger.value += ((hp < 0.35 ? 0.55 + 0.45 * Math.sin(u.time.value * 5) : 0) - u.danger.value) * k; u.focus.value += ((game.slowmoT > 0 ? 1 : 0) - u.focus.value) * k; }
game.hitstop = (t) => { game.hitstopT = Math.max(game.hitstopT, Math.min(t, 0.12)); };
// Queue a modal. fn returns a Promise; the sim is frozen until it settles. Modals run one at a time.
game.pushModal = (fn) => { game.modals.push(fn); pumpModals(); };
async function pumpModals() {
  if (game.modalOpen || !game.run) return;
  const fn = game.modals.shift(); if (!fn) return;
  const run = game.run; game.modalOpen = true;
  try { await fn(); } catch (e) { console.error('[modal]', e); }
  if (game.run !== run) return;
  game.modalOpen = false; pumpModals();
  if (!game.modalOpen && game.state === 'playing') game.actors.onResume?.();
}

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, game.gfx.dpr, Math.sqrt(game.gfx.mpx / (w * h)))); game.post.quality(game.gfx); game.post.paint = game.settings.paint !== false;
  renderer.setSize(w, h); canvas.style.imageRendering = 'auto';
  game.camera.aspect = w / h; game.camera.updateProjectionMatrix(); game.ui?.resize?.(w, h);
}
game.applySettings = () => { quality.pick(); if (renderer.shadowMap.enabled !== game.settings.shadows) { renderer.shadowMap.enabled = game.settings.shadows; game.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); } resize(); game.events.emit('settings', game.settings); };
addEventListener('resize', resize);

function clearStage() { game.world?.dispose(); game.world = null; game.actors?.clearStage(); game.combat?.clearStage(); }
function loadStage(i) {
  const run = game.run, st = STAGES[i % STAGES.length];
  run.stageIndex = i; run.stage = st; run.stageTime = st.time; run.stageElapsed = 0; run.swarm = false; run.bossSpawned = false; run.bossDead = false; run.bossCurses = 0;
  game.world = createWorld(game, { biome: st.biome, seed: (run.seed + i * 7919) >>> 0, stageIndex: i });
  game.actors.enterStage(st); game.combat.enterStage?.(st);
  game.events.emit('stage:start', { index: i, stage: st });
}
game.startRun = ({ charId = 'grubb', tier = 1, seed = (Math.random() * 1e9) | 0, stage = 0, again = false, film = true } = {}) => {
  endCleanup(); game.slowmoT = game.focusT = 0;
  const ch = CHARACTERS[charId]; game.rng = makeRng(seed); game.stats = new Stats(ch.base);
  game.run = { charId, char: ch, tier, seed, stageIndex: 0, stage: null, stageTime: 0, stageElapsed: 0, time: 0, kills: 0, gold: 0, silver: 0, level: 1, xp: 0, xpNext: 5, swarm: false, bossSpawned: false, bossDead: false, bossCurses: 0, damageBy: {}, damageTaken: 0, chests: 0, over: false, victory: false };
  game.stats.addPct('difficulty', (tier - 1) * 0.5);
  game.actors.startRun(charId); game.combat.startRun(charId); loadStage(stage);
  game.state = 'playing'; game.events.emit('run:start', { charId, tier }); if (film && game.settings.cinematics) game.actors.cinema.start(again ? 'short' : stage ? 'stage' : 'full'); game.actors.onResume?.(); pumpModals();
};
// Called by the exit portal after the boss dies
game.nextStage = () => {
  const run = game.run; if (!run || run.over) return;
  if (run.stageIndex >= STAGES.length - 1) return game.endRun(true);
  game.events.emit('stage:clear', { index: run.stageIndex }); const n = run.stageIndex + 1; clearStage(); loadStage(n); game.actors.player.heal(game.stats.get('maxHp') * 0.2); // breather between stages
  if (game.settings.cinematics && !Q.has('autostart')) game.actors.cinema.start('stage');
};
game.endRun = (victory) => {
  const run = game.run; if (!run || run.over) return; run.over = true; run.victory = victory;
  // payout: kills + levels + bosses beaten, so every run moves you toward an unlock
  const beaten = run.stageIndex + (victory ? 1 : 0); game.combat.addSilver(Math.floor(run.kills / 20) + run.level + beaten * 40 * run.tier + (victory ? 100 * run.tier : 0));
  setTimeout(() => { if (game.run !== run) return; game.state = 'ended'; game.modals.length = 0; document.exitPointerLock?.(); game.events.emit('run:end', { victory, run }); game.ui.showRunEnd({ victory, run }); }, victory ? 1200 : 3900);
};
function endCleanup() { game.modals.length = 0; game.modalOpen = false; clearStage(); game.run = null; }
game.toMenu = () => { endCleanup(); game.state = 'menu'; document.exitPointerLock?.(); game.ui.showMenu(); };
game.pause = () => { if (game.state !== 'playing' || game.run.over) return; game.state = 'paused'; document.exitPointerLock?.(); game.ui.showPause(); };
game.resume = () => { if (game.state !== 'paused') return; game.state = 'playing'; game.ui.hidePause(); game.actors.onResume?.(); };

function step(dt) {
  const run = game.run; game.time += dt;
  if (!run.over) { run.time += dt; run.stageElapsed += dt;
    if (run.stageTime > 0) { run.stageTime = Math.max(0, run.stageTime - dt); if (run.stageTime === 0 && !run.swarm) { run.swarm = true; game.events.emit('swarm:start', {}); } } }
  game.actors.update(dt); game.combat.update(dt); game.world.update(dt);
}
let last = performance.now(); game.fps = 60;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; game.fps += ((1 / Math.max(raw, 0.001)) - game.fps) * 0.05;
  tick(raw);
}
function tick(raw) {
  if (game.run && game.world && game.state !== 'menu') {
    if (game.actors.cinema.on) { if (game.state === 'playing') game.actors.cinema.update(raw); }
    else if (game.state === 'playing' && !game.modalOpen) {
      const t0 = game.time;
      let dt = raw * game.timeScale; if (game.hitstopT > 0) { game.hitstopT -= raw; dt *= 0.08; } else if (game.slowmoT > 0) { game.slowmoT -= raw; dt *= game.slowmoS; } game.focusT = Math.max(0, game.focusT - dt);
      while (dt > 0 && game.state === 'playing' && !game.modalOpen && game.world) { const s = Math.min(dt, 1 / 30); step(s); dt -= s; }
      if (game.actors.cinema.dying) game.actors.cinema.deathStep(raw, game.time - t0);
    }
    if (game.world) { if (game.state === 'playing' && !game.modalOpen && !document.hidden) quality.watch(raw); game.actors.updateCamera(raw); game.ui.update(raw); postState(raw); game.post.render(game.scene, game.camera, game.run?.stage?.biome ?? 0); }
  } else { game.ui.update(raw); game.ui.renderMenu(renderer, raw); }
}
game.tick = tick; // tests can fast-forward: for(i<600) __game.tick(1/30)

game.art = createArt(game); game.actors = createActors(game); game.combat = createCombat(game); game.ui = createUI(game);
if (Q.get('gfx')) game.settings.quality = Q.get('gfx'); quality.pick(); resize();
if (Q.has('autostart')) game.startRun({ charId: Q.get('autostart') || 'grubb', stage: +(Q.get('stage') || 0), tier: +(Q.get('tier') || 1), seed: +(Q.get('seed') || 1234), film: Q.has('film'), again: Q.get('film') === 'short' }); else game.ui.showMenu();
document.getElementById('boot')?.remove();
requestAnimationFrame(frame);
