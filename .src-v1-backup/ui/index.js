// MEGACLONK UI entry: HUD, menus, modals, audio and persistence behind the small API described in docs/CONTRACT.md.
import css from './style.css';
import { h, isTouch } from './dom.js';
import { installFont } from './font.js';
import { bindArt, pumpPortraits } from './icons.js';
import { Save, createMeta } from './save.js';
import { createAudio } from './audio.js';
import { createHud } from './hud.js';
import { createModals } from './modals.js';
import { createMenus } from './menu.js';
import { createMenuScene } from './menuscene.js';
export function createUI(game) {
  const st = document.createElement('style'); st.textContent = css; document.head.append(st); const fontReady = installFont(); bindArt(game.art);
  const save = new Save(), S = game.settings; for (const k in S) { const v = save.d.settings[k]; if (typeof v === typeof S[k] && (typeof v !== 'number' || Number.isFinite(v))) S[k] = v; } S.pixelScale = Math.max(1, Math.min(3, S.pixelScale | 0)); game.renderer.shadowMap.enabled = S.shadows; if (game.camera) game.camera.fov = S.fov;
  const audio = createAudio(game), root = h('div#mc'), touch = isTouch(); if (touch) root.classList.add('touch'); document.body.append(root);
  const U = { game, root, save, audio, sfx: (n, o) => { if (n) audio.sfx(n, o); }, touch, compact: false, u: 1, toast: null }; U.meta = createMeta(game, save); U.topLayer = h('div'); root.append(U.topLayer);
  U.modals = createModals(U); const hud = createHud(U); U.toast = hud.toast; root.prepend(hud.el); U.topLayer.append(hud.toasts, h('div.rotate.slab', 'Turn your phone sideways. The goblins only attack in widescreen.'));
  U.scene3d = createMenuScene(U); const menus = createMenus(U);
  U.meta.onQuest = (q) => { hud.toast(`Quest done: ${q.name} (+${q.silver} silver, claim in menu)`, '#ffd02b', 'trophy'); audio.sfx('quest'); };

  function resize(w = innerWidth, hh = innerHeight) { const u = Math.max(0.74, Math.min(2.6, Math.min(w / 1280, hh / 720))); U.u = u; U.compact = hh / u < 600; document.documentElement.style.fontSize = (10 * u).toFixed(3) + 'px'; root.classList.toggle('compact', U.compact); U.scene3d.resize(w, hh); }
  let run = null; const enter = () => { if (game.run === run) return; run = game.run; U.modals.closeAll(); menus.hidePause(); menus.clearEnd(); menus.clear(); root.classList.remove('menu'); hud.reset(); hud.el.classList.toggle('off', !run); };
  // both fire inside startRun; stage:start comes first
  game.events.on('stage:start', enter); game.events.on('run:start', enter);
  function showMenu() { if (run) U.meta.bank(run); run = null; U.modals.closeAll(); menus.hidePause(); menus.clearEnd(); hud.reset(); hud.el.classList.add('off'); root.classList.add('menu'); menus.main(); }

  // Capture phase, so a key the UI consumes never reaches the player controller.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight' && /^Key/.test(e.code) && game.state !== 'playing' || e.metaKey || e.altKey) return; const inField = e.target?.tagName === 'INPUT'; let used = false;
    if (menus.paused || menus.ended || menus.open) { if (!e.repeat && !(inField && e.code !== 'Escape')) used = menus.key(e); if (!used && !inField && /^(Space|Tab|Arrow)/.test(e.code) && e.code !== 'Tab' && !e.target?.closest?.('button')) used = e.code === 'Space'; }
    else if (U.modals.count()) { used = e.repeat ? /^(Digit|Key|Space|Enter|Tab|Escape)/.test(e.code) : U.modals.top.key?.(e); if (e.code === 'Tab') used = true; }
    else if (game.state === 'playing' && e.code === 'Tab') { if (!e.repeat) hud.tab(true); used = true; }
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener('keyup', (e) => { if (e.code === 'Tab' && hud.tabOpen) hud.tab(false); }, true); addEventListener('blur', () => hud.tab(false)); root.addEventListener('contextmenu', (e) => e.preventDefault());
  resize();
  return {
    showMenu, showOffers: (s) => U.modals.showOffers(s), showItem: (id, o) => U.modals.showItem(id, o), showShop: (s) => U.modals.showShop(s), showChoice: (s) => U.modals.showChoice(s), showPause: menus.showPause, hidePause: menus.hidePause, showRunEnd: menus.showRunEnd, resize,
    renderMenu(renderer, dt) { if (!U.fontOk) { fontReady.then(() => { U.fontOk = true; }); return; } U.scene3d.render(renderer, dt); },
    update(dt) { audio.update(dt); if (game.run) hud.update(dt); const busy = U.modals.count() > 0 || menus.paused || menus.ended; if (busy !== U.busy) { U.busy = busy; root.classList.toggle('busy', busy); if (!busy) hud.flush(); } U.modals.tick(dt); menus.tick(dt); U.meta.update(dt); pumpPortraits(3); },
    sfx: U.sfx, _: { U, menus, hud, audio, save, fontReady },
  };
}
