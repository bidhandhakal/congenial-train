// Glue: one AudioContext, unlocked on first gesture, every game event mapped to a sound.
import { Synth, SFX } from './synth.js';
import { Music } from './music.js';
import { WEAPONS } from '../data/ids.js';
// each boss move has a voice, so it can be learnt by ear
const MOVE = { pound: 'windup', leap: 'windup', charge: 'windup', flurry: 'sweep', scythe: 'sweep', reaper: 'sweep', harvest: 'sweep', crook: 'sweep', beams: 'summon', judgment: 'summon', eclipse: 'summon', cataclysm: 'enrage', pylons: 'summon', pillars: 'summon', skulls: 'bossshoot', fans: 'bossshoot', spiral: 'bossshoot', rings: 'bossshoot', nova: 'bossshoot', meteors: 'whoosh', thornfall: 'whoosh', roots: 'arena', rupture: 'arena', hands: 'arena', grid: 'arena', litany: 'summon', blink: 'evade' };
export function createAudio(game) {
  let ctx = null, syn = null, mus = null, ducked = false, xpT = 0, xpN = 0, chargeT = 0, endT = 0; const st = game.settings;
  const boot = () => {
    if (!ctx) { try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C({ latencyHint: 'interactive' }); syn = new Synth(ctx); mus = new Music(syn); volumes(); } catch (e) { console.warn('[audio] unavailable', e); ctx = null; return; } }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  };
  for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, boot, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });
  const volumes = () => { if (!syn) return; const t = ctx.currentTime; syn.sfx.gain.setTargetAtTime(st.volume * st.volume * 2.7, t, 0.03); syn.music.gain.setTargetAtTime(st.music * st.music * 1.15, t, 0.03); };
  const sfx = (name, o) => { if (!syn || ctx.state !== 'running' || st.volume <= 0) return; syn.play(name, o); };
  const on = (n, f) => game.events.on(n, f), dist = (p) => { const q = game.actors?.player?.pos; return p && q ? Math.hypot(p.x - q.x, p.z - q.z) : 0; }, near = (p) => Math.max(0, 1 - dist(p) / 45);
  on('settings', volumes);
  on('enemy:damaged', (e) => { if (e.mega) return sfx('mega'); if (e.source === 'burn' || e.source === 'poison' || e.source === 'aura' || e.source === 'flamewalk') return; const v = near(e.enemy?.pos); if (v > 0.05) sfx(e.crit ? 'crit' : 'hit', { vol: 0.55 * v, pitch: e.enemy?.boss ? 0.7 : 1 }); });
  on('enemy:killed', ({ enemy, pos }) => { if (enemy?.boss) return; const v = near(pos); if (v > 0.05) sfx(enemy?.elite || enemy?.def?.trait === 'tank' ? 'killbig' : 'kill', { vol: 0.6 * v }); });
  on('enemy:shoot', ({ enemy }) => sfx('enemyshoot', { vol: near(enemy?.pos) }));
  on('player:damaged', ({ amount }) => sfx(amount > 0 && game.actors.player.shield > 0 ? 'shieldhit' : 'hurt', { vol: Math.min(1, 0.55 + amount / 40) }));
  on('player:healed', ({ amount }) => { if (amount >= 5) sfx('heal'); }); on('player:evade', () => sfx('evade')); on('player:jump', () => sfx('jump', { vol: 0.8, pitch: 0.95 + Math.random() * 0.1 })); on('player:land', ({ impact = 0.4 }) => sfx('land', { vol: Math.min(1, 0.3 + Math.abs(impact) * 0.05) }));
  on('player:slide', (e) => { if (e.on !== false) sfx(e.weak ? 'slidedry' : 'slide', { vol: 0.8 }); }); on('player:perfect', () => sfx('perfect')); on('player:clean', () => sfx('clean', { vol: 0.8 })); on('player:kick', ({ count = 1 }) => sfx('kick', { vol: Math.min(1, 0.6 + count * 0.1) })); on('player:step', () => sfx('step', { vol: 0.6 })); on('player:died', () => { sfx('die'); mus?.stop(); }); on('player:revive', () => sfx('revive'));
  on('timber', ({ pos, size, stage }) => { const v = near(pos); if (v > 0.05) sfx(stage === 'land' ? 'timber' : 'creak', { vol: v * (stage === 'creak' ? 0.4 : 0.35 + Math.min(0.65, size * 0.09)), pitch: Math.max(0.7, 1.5 - size * 0.09) }); });
  on('levelup', () => sfx('levelup'));
  on('pickup', ({ type }) => { if (type?.startsWith('xp')) { const t = game.time; xpN = t - xpT < 0.55 ? Math.min(xpN + 1, 12) : 0; xpT = t; const sc = [0, 2, 4, 7, 9]; sfx('xp', { vol: 0.75, pitch: 0.62 * 2 ** ((sc[xpN % 5] + 12 * Math.floor(xpN / 5)) / 12) * (type === 'xp3' ? 0.75 : 1) }); } else sfx({ gold: 'coin', silver: 'silver', heart: 'heart', magnet: 'magnet', nuke: 'explosion', rage: 'powerup', clock: 'freezeall' }[type] || 'powerup', { vol: type === 'gold' ? 0.7 : 1, pitch: type === 'gold' ? 0.96 + Math.random() * 0.1 : 1 }); });
  on('weapon:fire', ({ id }) => sfx('w_' + id, { vol: 0.55, pitch: 0.94 + Math.random() * 0.12 }));
  on('interact', ({ type }) => sfx({ pot: 'pot', greed: 'greed', bosscurse: 'greed', challenge: 'elite', magnet: 'magnet', portal: 'shrine', chest: 'interact' }[type] || 'interact'));
  on('chest:open', () => sfx('chestopen')); on('shrine:done', () => sfx('shrine')); on('explosion', ({ pos, radius = 3 }) => sfx('explosion', { vol: near(pos) * Math.min(1, 0.4 + radius * 0.08), pitch: Math.max(0.6, 1.4 - radius * 0.07) }));
  on('boss:spawn', () => { sfx('roar'); sfx('arena'); }); on('boss:phase', () => sfx('roar', { pitch: 1.2 })); on('boss:form', () => sfx('form2')); on('boss:enrage', () => sfx('enrage')); on('boss:stagger', ({ on: o }) => { if (!o) sfx('staggerend'); }); on('boss:attack', ({ name }) => sfx(MOVE[name] || 'windup', { pitch: 0.92 + Math.random() * 0.16 })); on('boss:dead', () => sfx('bossdie'));
  on('elite:spawn', () => sfx('elite')); on('swarm:start', () => sfx('swarm')); on('stage:clear', () => sfx('win', { vol: 0.7 })); on('run:end', ({ victory }) => { mus?.stop(); sfx(victory ? 'win' : 'lose'); }); on('gold', ({ amount }) => sfx(amount < 0 ? 'buy' : 'coin', { vol: 0.5 })); on('wave', () => sfx('elite', { vol: 0.8 }));
  return {
    sfx, boot, get ctx() { return ctx; }, get synth() { return syn; }, get music() { return mus; }, names: Object.keys(SFX), weaponSounds: Object.keys(WEAPONS).filter(w => SFX['w_' + w]).length,
    update(dt) {
      if (!mus || ctx.state !== 'running') return; const r = game.run;
      if (game.state === 'menu') { mus.play('menu'); endT = 0; } else if (game.state === 'ended') { if ((endT += dt) > 4) mus.play('menu'); } else if (r && !r.over && r.stage) { const b = game.actors.enemies.boss; mus.play(b && !r.swarm ? 'boss' : 'biome' + r.stage.biome, { swarm: !!r.swarm }); mus.phase = b ? Math.min(2, b.phase || 0) : 0; mus.form = b?.form || 1; mus.hush = !!b?.staggered; mus.target = Math.min(1, 0.1 + game.actors.enemies.list.length / 130 + Math.min(0.2, r.stageElapsed / 900)); }
      const d = game.state === 'paused' ? 0.22 : game.modalOpen ? 0.5 : 1; if (d !== ducked) { ducked = d; syn.duck.gain.setTargetAtTime(d, ctx.currentTime, 0.12); }
      mus.update();
      const n = game.world?.nearest; if (n && n.progress > 0 && n.progress < 1 && game.state === 'playing' && !game.modalOpen && (chargeT -= dt) < 0) { chargeT = 0.32; sfx('charge', { pitch: 1 + n.progress, vol: 0.7 }); }
    },
  };
}
