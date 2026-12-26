// MEGACLONK UI entry: HUD, menus, modals, audio and persistence behind the small API described in docs/CONTRACT.md.
import css from './style.css';
import { h, isTouch } from './dom.js';
import { installFont } from './font.js';
import { bindArt, pumpPortraits } from './icons.js';
import { bindDemos, demo, DEMOS } from './demos.js';
import { ornaments, paper, torn, brush, url } from './engrave.js';
import { Save, createMeta } from './save.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createModals } from './modals.js';
import { createMenus } from './menu.js';
import { createMenuScene } from './menuscene.js';
import { fsOk, toggleFullscreen } from './fullscreen.js';
export function createUI(game) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st); const V = document.documentElement.style, orn = ornaments(); for (const [k, v] of Object.entries({ paper: url(paper(512, 512)), tornA: torn(46, 26, 0.42, 3), tornB: torn(40, 22, 0.5, 11), brush: url(brush(360, 44, 3)), brush2: url(brush(720, 30, 8)), rule: orn.rule, back: ornaments('#b9a984', '#a01a10').back })) V.setProperty('--' + k, v); const fontReady = installFont(); bindArt(game.art); bindDemos(game.art);
  const save = new Save(), S = game.settings; for (const k in S) { const v = save.d.settings[k]; if (typeof v === typeof S[k] && (typeof v !== 'number' || Number.isFinite(v))) S[k] = v; }
  if (!['auto', 'low', 'medium', 'high', 'ultra'].includes(S.quality)) S.quality = 'auto'; if ('paint' in save.d.settings && save.d.settings.pixelScale > 1 && !save.d.settings.quality) S.quality = 'low'; // the old "Cheap" resolution
  game.renderer.shadowMap.enabled = S.shadows; if (game.camera) game.camera.fov = S.fov;
  const audio = createAudio(game), root = h('div#mc'), touch = isTouch(); if (touch) root.classList.add('touch'); document.body.append(root);
  const U = { game, root, save, audio, sfx: (n, o) => { if (n) audio.sfx(n, o); }, touch, compact: false, u: 1, toast: null, TIERS: [['Hard', 'The game as written. It was written by someone unwell.'], ['Brutal', 'Elites carry one more curse. Volleys run longer. Bosses open with their second act.'], ['Unfair', 'Elites hunt in pairs, the dead explode, your slides come back slower, and bosses never calm down.']] }; U.demo = demo; U.demos = DEMOS; U.meta = createMeta(game, save); U.topLayer = h('div'); root.append(U.topLayer);
  U.modals = createModals(U); const hud = createHud(U); U.toast = hud.toast; root.prepend(hud.el); U.topLayer.append(hud.toasts, h('div.rotate.cut', 'Turn your phone sideways. The book does not open the other way.'));
  U.scene3d = createMenuScene(U); const menus = createMenus(U);
  U.meta.onQuest = (q) => { hud.toast(`Deed done: ${q.name}`, '#a8833a'); audio.sfx('quest'); };

  function resize(w = innerWidth, hh = innerHeight) { const u = Math.max(0.74, Math.min(2.6, Math.min(w / 1280, hh / 720))); U.u = u; U.compact = hh / u < 600; document.documentElement.style.fontSize = (10 * u).toFixed(3) + 'px'; root.classList.toggle('compact', U.compact); U.scene3d.resize(w, hh); hud.resize(w, hh); }
  let run = null; const enter = () => { if (game.run === run) return; if (run) U.meta.bank(run); run = game.run; U.modals.closeAll(); menus.hidePause(); menus.clearEnd(); menus.clear(); root.classList.remove('menu'); hud.reset(); hud.el.classList.toggle('off', !run); };
  // both fire inside startRun; stage:start comes first
  // harder modes open as soon as the first boss falls, not after a full clear
  game.events.on('boss:dead', () => { const r = game.run, d = save.d; if (!r || r.stageIndex !== 0 || r.tier < d.tier || d.tier >= 3) return; d.tier = r.tier + 1; save.flush(true); U.toast?.(`${game.actors?.tierRules?.[d.tier]?.name || U.TIERS[d.tier - 1][0]} is now open. It is exactly what it sounds like.`); });
  game.events.on('stage:start', enter); game.events.on('run:start', enter);
  function showMenu() { root.classList.remove('dying', 'filming'); if (run) U.meta.bank(run); run = null; U.modals.closeAll(); menus.hidePause(); menus.clearEnd(); hud.reset(); hud.el.classList.add('off'); root.classList.add('menu'); menus.main(); }

  // Capture phase, so a key the UI consumes never reaches the player controller.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight' && /^Key/.test(e.code) && game.state !== 'playing' || e.metaKey || e.altKey) return; const inField = e.target?.tagName === 'INPUT'; let used = false;
    if (game.actors.cinema.on) { if (!e.repeat) game.actors.cinema.skip(); if (e.code !== 'F11') { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    if (e.code === 'KeyR' && !e.repeat && !menus.ended && game.state === 'playing' && (game.run?.over && !game.run.victory || game.actors.player.dead && game.run?._killer)) { const o = game.run; e.preventDefault(); e.stopImmediatePropagation(); audio.sfx('begin'); game.startRun({ charId: o.charId, tier: o.tier, again: true }); return; } // straight back in, no waiting for the last page
    // F only outside of play: it sits next to D, and mid-fight it opens chests
    if (e.code === 'KeyF' && !e.repeat && !inField && !e.ctrlKey && fsOk() && !U.modals.count() && (menus.paused || menus.ended || menus.open)) { audio.sfx('click'); toggleFullscreen(); used = true; }
    else if (menus.paused || menus.ended || menus.open) { if (!e.repeat && !(inField && e.code !== 'Escape')) used = menus.key(e); if (!used && !inField && /^(Space|Tab|Arrow)/.test(e.code) && e.code !== 'Tab' && !e.target?.closest?.('button')) used = e.code === 'Space'; }
    else if (U.modals.count()) { used = e.repeat ? /^(Digit|Key|Space|Enter|Tab|Escape)/.test(e.code) : U.modals.top.key?.(e); if (e.code === 'Tab') used = true; }
    else if (game.state === 'playing' && e.code === 'Tab') { if (!e.repeat) hud.tab(true); used = true; }
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'Tab' && hud.tabOpen) hud.tab(false); }, true); addEventListener('blur', () => hud.tab(false)); root.addEventListener('contextmenu', (e) => e.preventDefault());
  // the opening: bars, the name of the place, then whose turn it is
  const cine = h('div.cine', h('i.t'), h('i.b'), h('div.pl.shd'), h('div.hero.shd'), h('small.sk.shd', touch ? 'Tap to skip' : 'Any key to skip')); root.append(cine); const SUB = ['It was a nicer wood before you came.', 'The sun here holds a grudge.', 'Nobody rings the bells. They ring.'];
  game.events.on('cine:start', ({ kind }) => { const r = game.run, n = (save.d.tot?.runs || save.d.totals?.runs || 0); root.classList.add('filming'); root.classList.toggle('short', kind === 'short'); cine.children[2].replaceChildren(h('div.cut', r.stage.name), h('small', SUB[r.stageIndex % 3])); cine.children[3].replaceChildren(h('small', kind === 'full' ? (n > 1 ? `Attempt ${n}` : 'First attempt') : kind === 'stage' ? 'Still alive. For now.' : ''), h('div.cut', r.char.name), h('small', r.char.title)); cine.dataset.k = kind; cine.classList.remove('go'); void cine.offsetWidth; cine.classList.add('go'); });
  game.events.on('cine:death', () => root.classList.add('dying')); game.events.on('run:start', () => root.classList.remove('dying'));
  game.events.on('cine:end', () => { root.classList.remove('filming', 'short'); cine.classList.remove('go'); });
  addEventListener('pointerdown', () => { if (game.actors.cinema.on) game.actors.cinema.skip(); }, true);
  resize();
  return {
    showMenu, showOffers: (s) => U.modals.showOffers(s), showItem: (id, o) => U.modals.showItem(id, o), showShop: (s) => U.modals.showShop(s), showChoice: (s) => U.modals.showChoice(s), showPause: menus.showPause, hidePause: menus.hidePause, showRunEnd: menus.showRunEnd, resize,
    renderMenu(renderer, dt) { if (!U.fontOk) { fontReady.then(() => { U.fontOk = true; }); return; } U.scene3d.render(renderer, dt); },
    update(dt) { audio.update(dt); if (game.run) hud.update(dt); const busy = U.modals.count() > 0 || menus.paused || menus.ended; if (busy !== U.busy) { U.busy = busy; root.classList.toggle('busy', busy); if (!busy) hud.flush(); } U.modals.tick(dt); menus.tick(dt); U.meta.update(dt); pumpPortraits(3); },
    sfx: U.sfx, _: { U, menus, hud, audio, save, fontReady },
  };
}
