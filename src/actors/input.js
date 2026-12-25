// Keyboard, mouse (pointer lock with free-mouse fallback), touch overlay and gamepad -> one small control state.
import { clamp } from './util.js';
const JUMP_BUFFER = 0.14, SLIDE_BUFFER = 0.15;

export function createInput(game, rig) {
  const canvas = game.renderer.domElement, keys = {};
  const input = {
    keys, touch: false, locked: false, override: null,
    mx: 0, mz: 0, jumpHeld: false, slideHeld: false, jumpBuf: 0, jumpEdge: false, slideBuf: 0, slideEdge: false,
    active: () => game.state === 'playing' && !game.modalOpen && !!game.run && !game.run.over,
  };
  const active = input.active;
  let hadLock = false, lockFailed = false, lockLostAt = -1e9, edgeX = 0, edgeY = 0, padJump = false, padSlide = false, padUse = false, padStart = false;
  const pressJump = () => { input.jumpBuf = JUMP_BUFFER; input.jumpEdge = true; };
  const pressSlide = () => { input.slideBuf = SLIDE_BUFFER; input.slideEdge = true; };
  const isSlide = (c) => c === 'ShiftLeft' || c === 'ShiftRight' || c === 'ControlLeft' || c === 'ControlRight' || c === 'KeyC';
  const interact = () => { try { game.world?.interact?.(); } catch (e) { console.error('[interact]', e); } };

  // --- pointer lock -------------------------------------------------------
  function lock() {
    if (input.touch || input.locked || !canvas.requestPointerLock) return;
    try { const r = canvas.requestPointerLock(); r?.catch?.(() => { lockFailed = true; }); } catch { lockFailed = true; }
  }
  document.addEventListener('pointerlockerror', () => { lockFailed = true; });
  document.addEventListener('pointerlockchange', () => {
    const now = document.pointerLockElement === canvas;
    if (now) { hadLock = true; lockFailed = false; input.locked = true; if (!active()) document.exitPointerLock?.(); return; }
    if (!input.locked) return;
    input.locked = false; lockLostAt = performance.now(); lockFailed = true;
    const C = game.actors?.cinema; if (hadLock && active() && !C?.on && !(performance.now() - (C?.skippedAt || -1e4) < 600)) game.pause(); // Esc also skips the opening
  });
  input.onResume = () => { input.jumpBuf = input.slideBuf = 0; input.jumpEdge = input.slideEdge = false; edgeX = edgeY = 0; lock(); };

  // --- keyboard -----------------------------------------------------------
  const togglePause = () => {
    const before = game.state; if ((before !== 'playing' && before !== 'paused') || game.modalOpen) return;
    // Let every other listener of this key go first: if one of them already toggled, do nothing.
    setTimeout(() => { if (game.state !== before || game.modalOpen) return; before === 'paused' ? (performance.now() - lockLostAt > 300 && game.resume()) : game.pause(); }, 0);
  };
  const GAME_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  addEventListener('keydown', (e) => {
    if (active() && (GAME_KEYS.has(e.code) || (e.ctrlKey && /^Key[WASDCFE]$/.test(e.code)))) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === 'Escape' || e.code === 'KeyP') return togglePause();
    if (!active()) return;
    if (e.code === 'Space') pressJump(); else if (isSlide(e.code)) pressSlide();
    else if (e.code === 'KeyE' || e.code === 'KeyF') interact();
    else if (e.code === 'KeyQ') rig.recenter();
    if (!input.locked && !lockFailed) lock();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  const release = () => { for (const k in keys) keys[k] = false; input.mx = input.mz = 0; edgeX = edgeY = 0; resetTouch?.(); };
  let resetTouch = null;
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); if ((hadLock || input.touch) && active()) game.pause(); } });

  // --- mouse --------------------------------------------------------------
  const look = (dx, dy, k) => { const s = k * (game.settings.sensitivity ?? 1); rig.look(dx * s, dy * s * (game.settings.invertY ? -1 : 1)); };
  addEventListener('mousemove', (e) => {
    if (!active() || input.touch) return;
    if (!input.locked && !lockFailed) return;
    const dx = e.movementX || 0, dy = e.movementY || 0;
    if (Math.abs(dx) < 300 && Math.abs(dy) < 300) look(dx, dy, 0.0024);
    if (!input.locked) { // free mouse: hugging a screen edge keeps turning
      const u = e.clientX / innerWidth * 2 - 1, v = e.clientY / innerHeight * 2 - 1;
      edgeX = Math.abs(u) > 0.8 ? Math.sign(u) * (Math.abs(u) - 0.8) * 5 : 0; edgeY = Math.abs(v) > 0.86 ? Math.sign(v) * (Math.abs(v) - 0.86) * 5 : 0;
    }
  });
  document.addEventListener('mouseleave', () => { edgeX = edgeY = 0; });
  addEventListener('mousedown', (e) => { if (active() && !input.touch && !e.target?.closest?.('button,input,a,select')) lock(); });
  addEventListener('contextmenu', (e) => { if (active()) e.preventDefault(); });
  addEventListener('wheel', (e) => { if (active()) rig.zoom(Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 60)); }, { passive: true });

  // --- touch --------------------------------------------------------------
  const T = { mx: 0, mz: 0, jump: false, slide: false }; let overlay = null, useBtn = null;
  function buildTouch() {
    if (overlay) return; input.touch = true;
    const css = document.createElement('style');
    css.textContent = `#clonk-touch{position:fixed;inset:0;z-index:2;touch-action:none;display:none;font:900 15px system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
#clonk-touch>*{position:absolute;touch-action:none}
#clonk-touch .stick{width:128px;height:128px;left:26px;bottom:30px;border-radius:50%;border:2px solid #e9dfc855;background:#0b0a0e55;pointer-events:none}
#clonk-touch .nub{width:52px;height:52px;left:34px;top:34px;border-radius:50%;background:#e9dfc8cc;position:absolute;box-sizing:border-box}
#clonk-touch .b{border-radius:50%;border:2px solid #e9dfc8aa;background:#0b0a0e99;color:#e9dfc8;display:grid;place-items:center;letter-spacing:1.5px;font-weight:700}
#clonk-touch .b.on{background:#e9dfc8;color:#0b0a0e}
#clonk-touch .slide{width:132px;height:132px;right:18px;bottom:22px;font-size:18px}
#clonk-touch .jump{width:88px;height:88px;right:158px;bottom:20px;font-size:14px}
#clonk-touch .use{width:72px;height:72px;right:166px;bottom:122px;font-size:13px;display:none}
#clonk-touch .pause{width:44px;height:44px;right:12px;top:122px;border-radius:8px}
@media (max-width:520px){#clonk-touch .slide{width:120px;height:120px;right:14px;bottom:64px}#clonk-touch .jump{width:80px;height:80px;right:20px;bottom:196px}#clonk-touch .use{right:112px;bottom:200px}}`;
    document.head.append(css);
    overlay = document.createElement('div'); overlay.id = 'clonk-touch';
    overlay.innerHTML = '<div class="stick"><div class="nub"></div></div><div class="b slide">SLIDE</div><div class="b jump">JUMP</div><div class="b use">USE</div><div class="b pause">II</div>';
    document.body.append(overlay);
    const stick = overlay.querySelector('.stick'), nub = overlay.querySelector('.nub'); useBtn = overlay.querySelector('.use');
    let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0, ltx = 0, lty = 0;
    const setNub = (x, y) => { nub.style.transform = `translate(${x}px,${y}px)`; };
    overlay.addEventListener('pointerdown', (e) => {
      if (e.target !== overlay) return; e.preventDefault(); overlay.setPointerCapture?.(e.pointerId);
      if (e.clientX < innerWidth * 0.45 && sid === null) { sid = e.pointerId; sx = e.clientX; sy = e.clientY; stick.style.left = sx - 64 + 'px'; stick.style.bottom = innerHeight - sy - 64 + 'px'; }
      else if (lid === null) { lid = e.pointerId; lx = ltx = e.clientX; ly = lty = e.clientY; }
    });
    overlay.addEventListener('pointermove', (e) => {
      if (e.pointerId === sid) { let x = e.clientX - sx, y = e.clientY - sy; const d = Math.hypot(x, y), m = 48; if (d > m) { x *= m / d; y *= m / d; } setNub(x, y); const k = d < 8 ? 0 : 1; T.mx = x / m * k; T.mz = -y / m * k; }
      else if (e.pointerId === lid) { if (active()) look(e.clientX - lx, e.clientY - ly, 0.0062); lx = e.clientX; ly = e.clientY; }
    });
    const up = (e) => { if (e.pointerId === sid) { sid = null; T.mx = T.mz = 0; setNub(0, 0); stick.style.left = '26px'; stick.style.bottom = '30px'; } else if (e.pointerId === lid) lid = null; };
    overlay.addEventListener('pointerup', up); overlay.addEventListener('pointercancel', up);
    const btn = (sel, down, upf) => { const b = overlay.querySelector(sel); b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); if (active()) down(); }); const u = () => { b.classList.remove('on'); upf?.(); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); };
    btn('.jump', () => { T.jump = true; pressJump(); }, () => { T.jump = false; });
    btn('.slide', () => { T.slide = true; pressSlide(); }, () => { T.slide = false; });
    btn('.use', interact); btn('.pause', () => game.pause());
    resetTouch = () => { sid = lid = null; T.mx = T.mz = 0; T.jump = T.slide = false; setNub(0, 0); };
  }
  const coarse = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
  if (coarse || game.debug?.has('touch')) buildTouch(); else addEventListener('touchstart', buildTouch, { once: true, passive: true });

  // --- gamepad ------------------------------------------------------------
  const dz = (v) => Math.abs(v) < 0.18 ? 0 : (Math.abs(v) - 0.18) / 0.82 * Math.sign(v);
  let gx = 0, gz = 0, gJump = false, gSlide = false, lookX = 0, lookY = 0;
  function pollPad() {
    gx = gz = lookX = lookY = 0; gJump = gSlide = false;
    const pads = navigator.getGamepads?.(); if (!pads) return;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i]; if (!p || !p.connected || p.mapping !== 'standard') continue;
      gx = dz(p.axes[0]); gz = -dz(p.axes[1]); lookX = dz(p.axes[2]); lookY = dz(p.axes[3]);
      gJump = p.buttons[0].pressed; gSlide = p.buttons[1].pressed || p.buttons[7].pressed || p.buttons[6].pressed;
      const use = p.buttons[2].pressed, st = p.buttons[9].pressed;
      if (active()) { if (gJump && !padJump) pressJump(); if (gSlide && !padSlide) pressSlide(); if (use && !padUse) interact(); if (st && !padStart) game.pause(); } else if (st && !padStart && game.state === 'paused') game.resume();
      padJump = gJump; padSlide = gSlide; padUse = use; padStart = st; return;
    }
  }

  // once per rendered frame (camera rig)
  input.frame = (dt) => {
    if (overlay) { const on = active(); overlay.style.display = on ? 'block' : 'none'; if (on) useBtn.style.display = game.world?.nearest ? 'grid' : 'none'; else if (T.mx || T.mz || T.jump || T.slide) resetTouch(); }
    pollPad(); if (!active()) return;
    const ax = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ay = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
    const kx = ax * 2.6 + lookX * 3.4 + (input.locked ? 0 : edgeX * 2.4), ky = ay * 1.4 + lookY * 2.2 + (input.locked ? 0 : edgeY * 1.2);
    if (kx || ky) look(kx * dt, ky * dt, 1);
  };
  // once per sim step (player)
  input.sample = (dt) => {
    const o = input.override;
    if (o) { input.mx = o.x || 0; input.mz = o.z || 0; if (o.jump && !input.jumpHeld) pressJump(); input.jumpHeld = !!o.jump; if (o.slide && !input.slideHeld) pressSlide(); input.slideHeld = !!o.slide; }
    else {
      let x = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + T.mx + gx, z = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + T.mz + gz;
      const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
      input.mx = clamp(x, -1, 1); input.mz = clamp(z, -1, 1);
      input.jumpHeld = !!keys.Space || T.jump || gJump;
      input.slideHeld = !!(keys.ShiftLeft || keys.ShiftRight || keys.ControlLeft || keys.ControlRight || keys.KeyC) || T.slide || gSlide;
    }
  };
  input.endStep = (dt) => { input.jumpBuf = Math.max(0, input.jumpBuf - dt); input.slideBuf = Math.max(0, input.slideBuf - dt); input.jumpEdge = input.slideEdge = false; };
  return input;
}
