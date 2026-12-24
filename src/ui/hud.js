// In-run HUD. Quiet by default: everything sits at the edges, writes go through cached setters, and only threats get to be loud.
import * as THREE from 'three';
import { h, setText, setStyle, setClass, show, clamp, fmtTime, fmtNum } from './dom.js';
import { icon, iconCanvas, thing } from './icons.js';
import { engrave } from './engrave.js';
import { runFacts, loadout, AFFIX, culprit } from './parts.js';
import { MAX_WEAPONS, MAX_TOMES, ITEMS, INTERACTABLES } from '../data/ids.js';
const DOT = { portal: 1.3, merchant: 1.1, microwave: 1.05, chest: 0.9, freechest: 0.95, pot: 0.5 }, NS = 'http://www.w3.org/2000/svg', RED = '#d8321a';
const arcPath = (r, a, b) => { const p = (t) => `${(60 + Math.cos(t) * r).toFixed(1)} ${(60 + Math.sin(t) * r * 0.62).toFixed(1)}`; return `M${p(a)}A${r} ${r * 0.62} 0 ${b - a > Math.PI ? 1 : 0} 1 ${p(b)}`; };
export function createHud(U) {
  const { game, sfx } = U, on = (n, f) => game.events.on(n, f), E = {}, mk = (k, el) => (E[k] = el), V = new THREE.Vector3();
  const slot = () => { const b = h('b'), el = h('div.slot', b); return { el, b, id: null, lv: 0 }; }, ws = Array.from({ length: MAX_WEAPONS }, slot), ts = Array.from({ length: MAX_TOMES }, slot);
  const cnt = (ic) => { const t = h('span.shd', '0'); return [h('div', icon(ic, '', true), t), t]; }, [kEl, kT] = cnt('kills'), [gEl, gT] = cnt('gold'), [sEl, sT] = cnt('silver'), mini = h('canvas.mini'), big = h('canvas');
  const ret = document.createElementNS(NS, 'svg'); ret.setAttribute('class', 'ret'); ret.setAttribute('viewBox', '0 0 120 120');
  const el = h('div.hud.off',
    mk('dirs', h('div.dirs', [0, 1, 2, 3].map(() => h('div.dir')))), mk('warns', h('div', [0, 1, 2, 3, 4].map(() => h('div.warn', h('i'))))), mk('plates', h('div.plates', [0, 1, 2].map(() => h('div.plate.off')))), ret,
    mk('xp', h('div.xp', mk('xpf', h('i')))),
    h('div.tm.shd', mk('timer', h('div.timer', '7:00')), mk('where', h('div.where'))),
    mk('boss', h('div.boss.off', h('div.nm.shd', mk('bn', h('div.cut')), mk('bt', h('small'))), h('div.bhp', mk('bhT', h('i.tr')), mk('bhF', h('i.f')), h('u', { style: 'left:33.3%' }), h('u', { style: 'left:66.6%' })), h('div.stg', mk('stg', h('i'))))),
    h('div.tr0', mini, h('div.cnt', kEl, gEl, sEl)),
    h('div.load', mk('items', h('div.items')), h('div.slots', ws.map(s => s.el), h('span', { style: 'width:.8rem' }), ts.map(s => s.el))),
    mk('foc', h('div.foc.off', mk('fof', h('i')))), h('div.vit', mk('lv', h('div.lv.shd', '1')), mk('hpw', h('div.hpw', h('div.hp', mk('hpt', h('i.tr')), mk('hpf', h('i.f'))), mk('sh', h('div.sh.off', mk('shf', h('i')))), mk('hpn', h('div.hpn.shd')))), mk('pips', h('div.pips'))),
    mk('call', h('div.call.shd', mk('cw', h('div.cut')), mk('cs', h('small')))), mk('title', h('div.title.shd', mk('tw', h('div.cut')), mk('tsub', h('small')))), mk('prompt', h('div.prompt.paper.off')), mk('slain', h('div.slain.shd.off')), mk('tab', h('div.tab.off')));
  const toasts = h('div.toasts.shd'), hpBar = el.querySelector('.hp'), dirs = [...E.dirs.children].map(e => ({ e, t: 0 })), warns = [...E.warns.children].map(e => ({ e, t: 0, src: null })), plates = [...E.plates.children].map(e => ({ e, who: null }));
  E.title.addEventListener('animationend', () => E.title.classList.remove('go')); const waiting = []; let run = null, trail = 1, btrail = 1, itemsV = '', mt = 0, found = new Set(), world = null, map = null, dirI = 0, tabOn = false, tabT = 0, near = null, nearKey = '', bossEl = null, bossF = 1, form = 1, xpShown = -1, toastLast = '', toastAt = 0, lastTimer = -1, pips = [], arcs = [], retT = 0, lastCh = -1, scanT = 0, titleT = 0, focMax = 3.5, lastHit = null, lastMove = null;

  function reset() {
    run = game.run; trail = btrail = 1; itemsV = ''; found.clear(); world = map = null; near = null; nearKey = ''; bossEl = null; xpShown = lastTimer = lastCh = -1; titleT = 0; form = 1; lastHit = lastMove = null; tab(false);
    toasts.replaceChildren(); waiting.length = 0; E.items.replaceChildren(); itemEls.clear(); for (const k of ['prompt', 'boss', 'slain', 'foc', 'sh']) show(E[k], false); E.title.classList.remove('go'); E.call.classList.remove('go'); setClass(el, 'bossing', false);
    for (const d of [...dirs, ...warns]) { d.t = 0; d.src = null; setStyle(d.e, 'opacity', 0); } for (const p of plates) { p.who = null; show(p.e, false); } for (const s of [...ws, ...ts]) { s.id = null; s.lv = 0; setText(s.b, ''); setClass(s.el, 'on', false); s.el.querySelector('.ic')?.remove(); }
  }
  function toast(text, color, ic) {
    if (U.busy || tabOn || toasts.children.length >= 3) { if (waiting.length < 5 && !waiting.some(w => w[0] === text)) waiting.push([text, color, ic]); return; }
    const now = performance.now(); if (text === toastLast && now - toastAt < 700) return; toastLast = text; toastAt = now; const t = h('div.toast', { style: { '--c': color || '' } }, text); toasts.append(t); setTimeout(() => { t.remove(); flush(); }, 3350); sfx('toast');
  }
  const flush = () => { if (waiting.length && !U.busy && !tabOn && toasts.children.length < 3) { toast(...waiting.shift()); flush(); } };
  const restart = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
  // small words, right of centre, gone in under a second
  function call(word, sub, color) { setText(E.cw, word); setText(E.cs, sub || ''); setStyle(E.call, 'color', color || ''); restart(E.call, 'go'); }
  function title(name, sub, dur = 1.7) { setText(E.tw, name); setText(E.tsub, sub || ''); setStyle(E.title, '--d', dur + 's'); restart(E.title, 'go'); }
  const SUB = ['It was a nicer wood before you came.', 'The sun here holds a grudge.', 'Nobody rings the bells. They ring.'];
  on('toast', ({ text, color }) => toast(text, color));
  on('stage:start', ({ index, stage }) => { if (game.run !== run) reset(); found.clear(); world = map = null; title(stage.name, SUB[index % 3]); });
  on('boss:spawn', ({ boss }) => { btrail = bossF = 1; form = 1; title(boss.def.name, boss.def.title, 1.6); });
  on('boss:stagger', ({ on: o }) => { if (o) { call('Staggered', 'Hurt it now.', '#f3e2b4'); sfx('stagger'); } });
  on('boss:form', ({ boss }) => { form = 2; btrail = 1; setClass(E.boss, 'form2', true); restart(E.boss, 'reborn'); title(boss.def.name, 'It gets back up.', 1.5); });
  on('boss:dead', ({ boss }) => title(boss.def.name + ' is dead', 'The gate is open. So is the wound.', 2)); on('boss:enrage', () => call('Enraged', 'You took too long.', '#ff8a66'));
  on('swarm:start', () => title('The Final Swarm', 'Time is up. They have your address.', 1.9)); on('player:revive', () => call('Not yet', 'One death, refunded.'));
  on('player:clean', () => { retT = 0.9; }); on('player:slide', (e) => { if (e.on) { retT = 1.2; if (e.weak) restart(E.pips, 'dry'); } });
  on('boss:attack', ({ name, boss }) => { lastMove = { name, at: game.time, boss }; if (boss) warn(boss, 0.9, true); });
  const pend = new Set(), pop = ({ id }) => pend.add(id); for (const n of ['weapon:added', 'weapon:upgraded', 'tome:added', 'item:gained']) on(n, pop);
  on('player:damaged', ({ source }) => { lastHit = { source, at: game.time }; restart(E.hpw, 'hit'); const p = source?.pos || source?.enemy?.pos; if (!p) return; const d = dirs[dirI++ % 4]; d.x = p.x; d.z = p.z; d.t = 0.8; });
  on('player:died', (e) => { const src = e?.source ?? lastHit?.source, c = culprit(src, lastMove && game.time - lastMove.at < 3.5 && (src?.boss || src === lastMove.boss) ? lastMove.name : null), b = game.actors.enemies.boss; if (run) { run._killer = c; run._bossLeft = b?.alive ? { id: b.type, name: b.def.name, left: clamp(b.hp / b.maxHp, 0, 1), form: b.form || 1 } : null; } E.slain.replaceChildren(h('div.cut', `Slain by ${c.article}${c.name}`), h('small', U.touch ? '' : 'R to try again')); show(E.slain, true); E.title.classList.remove("go"); });

  // --- charges: pips beside the health bar and a faint arc at the player's feet ---
  function buildPips(n) {
    pips = Array.from({ length: n }, () => { const i = h('i'); return { e: h('div.pip', i), i }; }); E.pips.replaceChildren(...pips.map(p => p.e)); ret.replaceChildren(); const mkp = (d, w, c, o) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('pathLength', 1); p.style.cssText = `stroke:${c};stroke-width:${w};opacity:${o}`; ret.append(p); return p; };
    const A0 = 0.42, A1 = Math.PI - 0.42, gap = 0.12, w = (A1 - A0 - gap * (n - 1)) / n; arcs = pips.map((_, k) => { const i = n - 1 - k, a = A0 + i * (w + gap), d = arcPath(50, a, a + w); mkp(d, 6.5, '#0b0807', 0.55); const p = mkp(d, 3.4, '#efe5cd', 1); p.style.strokeDasharray = '1 1'; return p; }); const f = arcPath(58, A0, A1); arcs.focus = mkp(f, 2.6, '#a4d8d9', 1); arcs.focus.style.strokeDasharray = '1 1';
  }
  function charges(p, dt) {
    const n = Math.max(1, p.slideMax ?? 2), c = p.slideCharges ?? n, k = clamp(p.slideRecharge ?? 0, 0, 1); if (pips.length !== n) buildPips(n);
    if (c !== lastCh) { if (lastCh >= 0) { retT = Math.max(retT, 0.7); if (c > lastCh) { restart(pips[Math.min(n, c) - 1].e, 'got'); sfx('slideready', { pitch: c === n ? 1.33 : 1 }); } } lastCh = c; }
    for (let i = 0; i < n; i++) { const full = i < c, q = full ? 1 : i === c ? Math.round(k * 24) / 24 : 0; setClass(pips[i].e, 'on', full); setStyle(pips[i].i, 'transform', `scaleY(${q})`); setStyle(arcs[i], 'strokeDashoffset', 1 - q); setStyle(arcs[i], 'opacity', full ? 1 : 0.5); }
    const f = game.focusT || 0; if (f > focMax) focMax = f; const fk = Math.round(clamp(f / focMax, 0, 1) * 120) / 120; show(E.foc, f > 0); if (f > 0) setStyle(E.fof, 'transform', `scaleX(${fk})`); setStyle(arcs.focus, 'strokeDashoffset', 1 - fk);
    retT = Math.max(0, retT - dt); const low = c < n; setStyle(ret, 'opacity', p.dead ? 0 : f > 0 || c === 0 ? 0.85 : low || retT > 0 ? 0.6 : 0.14);
    V.copy(p.pos); V.y += 0.1; if (project(V, true)) setStyle(ret, 'transform', `translate(${Math.round(V.x)}px,${Math.round(V.y)}px)`);
  }
  let W = innerWidth, H = innerHeight; const project = (v, any) => { v.project(game.camera); const ok = v.z < 1; v.x = (v.x * 0.5 + 0.5) * W; v.y = (0.5 - v.y * 0.5) * H; return ok && (any || v.x > 0 && v.x < W && v.y > 0 && v.y < H); };

  // --- attacks you cannot see ---
  function warn(src, dur, bigW) { let w = warns.find(q => q.src === src && q.t > 0) || warns.find(q => q.t <= 0); if (!w) { if (!bigW) return; w = warns[0]; } if (!(w.t > 0)) w.fresh = true; w.src = src; w.t = Math.max(w.t, dur); setClass(w.e, 'big', !!bigW); }
  function warnings(p, dt) {
    if ((scanT -= dt) <= 0) { scanT = 0.08; for (const e of game.actors.enemies.list) if (e.alive && e.state === 1 && !e.boss) { const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, r = (e.atk?.range || 6) + 4; if (dx * dx + dz * dz < r * r) warn(e, Math.max(0.12, Math.min(0.7, e.st || 0.3))); } }
    const m = Math.min(W, H);
    for (const w of warns) {
      if (w.t <= 0) { if (w.src) { w.src = null; setStyle(w.e, 'opacity', 0); } continue; } w.t -= dt; const e = w.src; V.copy(e.pos); V.y += (e.height || 1) * 0.5; const seen = project(V); if (seen || e.alive === false) { setStyle(w.e, 'opacity', 0); continue; }
      const hd = Math.atan2(p.aim.x, -p.aim.z), a = Math.atan2(e.pos.x - p.pos.x, -(e.pos.z - p.pos.z)) - hd - Math.PI / 2, x = W / 2 + Math.cos(a) * m * 0.62 * Math.min(1.25, W / H / 1.5), y = H * 0.5 + Math.sin(a) * m * 0.37; if (w.fresh) { w.fresh = false; sfx('warn', { vol: e.boss ? 1 : 0.6 }); }
      setStyle(w.e, 'opacity', 0.95); setStyle(w.e, 'transform', `translate(${Math.round(x)}px,${Math.round(y)}px) rotate(${a.toFixed(2)}rad)`);
    }
  }
  // --- names over the ones worth fearing ---
  const elites = [];
  function nameplates(p) {
    elites.length = 0; for (const e of game.actors.enemies.list) if (e.alive && e.elite && !e.boss) { const d = (e.pos.x - p.pos.x) ** 2 + (e.pos.z - p.pos.z) ** 2; if (d < 900) { e._d = d; elites.push(e); } } elites.sort((a, b) => a._d - b._d);
    for (const q of plates) if (q.who && !elites.slice(0, 3).includes(q.who)) { q.who = null; show(q.e, false); }
    for (const e of elites.slice(0, 3)) { let q = plates.find(x => x.who === e); if (!q) { q = plates.find(x => !x.who); if (!q) continue; q.who = e; q.f = h('i'); q.e.replaceChildren(h('div.shd', h('div.cut', e.def.name), e.affixes?.length > 0 && h('div.af', e.affixes.map(a => h('span', icon(AFFIX[a] ? a : 'unknown', '', true), AFFIX[a] || a))), h('u', q.f))); } V.set(e.pos.x, e.pos.y + e.height * 1.12 + 0.35, e.pos.z); const ok = project(V) && V.y > H * 0.12; show(q.e, ok); if (ok) { setStyle(q.e, 'transform', `translate(${Math.round(V.x)}px,${Math.round(V.y)}px)`); setStyle(q.e, 'opacity', e._d < 400 ? 1 : 0.6); setStyle(q.f, 'transform', `scaleX(${clamp(e.hp / e.maxHp, 0, 1).toFixed(2)})`); } }
  }

  function slots(list, S, kind) { for (let i = 0; i < S.length; i++) { const e = list[i], s = S[i], id = e?.id || null; if (s.id !== id) { s.id = id; s.el.querySelector('.ic')?.remove(); if (id) s.el.prepend(thing(kind, id, '', true, true)); setClass(s.el, 'on', !!id); } const lv = e?.level || 0; if (s.lv !== lv) { s.lv = lv; setText(s.b, lv || ''); } if (id && pend.delete(id)) restart(s.el, 'pop'); } }
  const itemEls = new Map();
  function items(m) { let v = 0; for (const [, n] of m) v += n; const key = v + ':' + m.size; if (key === itemsV && !pend.size) return; if (key !== itemsV) { itemsV = key; for (const [id, o] of itemEls) if (!m.has(id) || !o.el.isConnected) { o.el.remove(); itemEls.delete(id); } for (const [id, n] of m) { let o = itemEls.get(id); if (!o) { const b = h('b'); o = { b, el: h('div.itm', icon(id, '', true), b) }; itemEls.set(id, o); E.items.append(o.el); } setText(o.b, n > 1 ? '' + n : ''); } } for (const id of [...pend]) { if (ITEMS[id]) { const o = itemEls.get(id); if (o) restart(o.el, 'pop'); } pend.delete(id); } }

  // --- maps: the world's own top view, re-cut as an ink chart ---
  const usable = (o) => o && !o.hidden && o.pos && (!o.used || o.type === 'portal'), ikey = (o) => o.type === 'portal' ? (run?.bossDead ? 'portalopen' : 'portal') : INTERACTABLES[o.type] ? o.type : 'unknown';
  function chart() { const w = game.world; if (world === w) return map; world = w; map = null; if (!w?.minimap) return null; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.filter = 'blur(1.5px)'; g.drawImage(w.minimap, 0, 0, 512, 512); g.filter = 'none'; try { map = engrave(c, { levels: true, period: 4.6, edge: 0.13, tint: 0.16, gamma: 0.62 }); } catch { map = w.minimap; } return map; }
  const blob = (g, x, y, r, c) => { g.fillStyle = '#e3d9c1'; g.beginPath(); g.arc(x, y, r * 1.5, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  function drawMini() {
    const w = game.world, p = game.actors.player, D = Math.round(mini.clientWidth * Math.min(devicePixelRatio, 2)) || 150; if (mini.width !== D) mini.width = mini.height = D; const g = mini.getContext('2d'), c = D / 2, R = c - D * 0.03, view = 42, sc = R / view, u = D / 150, hd = Math.atan2(p.aim.x, -p.aim.z), cs = Math.cos(-hd), sn = Math.sin(-hd), m = chart();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, D, D); g.save(); g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, r = R - (i * 7 % 5) * 0.7 * u; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.closePath(); g.save(); g.clip(); g.fillStyle = '#cfc3a4'; g.fillRect(0, 0, D, D); if (m) { g.save(); g.translate(c, c); g.rotate(-hd); const s = w.half * 2 * sc; g.drawImage(m, (-w.half - p.pos.x) * sc, (-w.half - p.pos.z) * sc, s, s); g.restore(); }
    const at = (x, z) => { const dx = (x - p.pos.x) * sc, dz = (z - p.pos.z) * sc; return [c + dx * cs - dz * sn, c + dx * sn + dz * cs]; }, pic = (key, x, y, s) => { g.fillStyle = '#e3d9c1e0'; g.beginPath(); g.arc(x, y, s * 0.62, 0, 7); g.fill(); g.drawImage(iconCanvas(key, true), x - s / 2, y - s / 2, s, s); };
    for (const o of w.interactables) { if (!usable(o)) continue; const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z); if (d < 45) found.add(o); if (o.type === 'portal' || o.type === 'pot' || !found.has(o) || d > view + 3) continue; const [x, y] = at(o.pos.x, o.pos.z); pic(ikey(o), x, y, 14 * u * (DOT[o.type] || 1)); }
    for (const e of game.actors.enemies.list) { if (!e.alive || e.boss) continue; const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z; if (dx * dx + dz * dz > view * view) continue; const [x, y] = at(e.pos.x, e.pos.z); if (e.elite) blob(g, x, y, 3.4 * u, RED); else { g.fillStyle = '#9c1c10'; g.fillRect(x - 1.5 * u, y - 1.5 * u, 3 * u, 3 * u); } }
    g.restore(); g.lineWidth = 3 * u; g.strokeStyle = '#15110f'; g.stroke(); g.restore();
    const edge = (pos, key, s, col) => { const [x, y] = at(pos.x, pos.z), dx = x - c, dy = y - c, d = Math.hypot(dx, dy) || 1, mm = R - 8 * u; if (d <= mm) return pic(key, x, y, s); const a = Math.atan2(dy, dx), ex = c + dx / d * mm, ey = c + dy / d * mm; g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(15 * u, 0); g.lineTo(5 * u, -7 * u); g.lineTo(5 * u, 7 * u); g.fill(); g.restore(); pic(key, ex, ey, s); };
    for (const o of w.interactables) if (o.type === 'portal' && usable(o)) edge(o.pos, ikey(o), 16 * u, '#15110f'); const b = game.actors.enemies.boss; if (b?.alive) edge(b.pos, 'boss', 19 * u, RED); arrow(g, c, c, Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw)) - hd, u); const na = -hd - Math.PI / 2; g.font = `${11 * u}px Gallows`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3 * u; g.strokeStyle = '#e3d9c1'; g.fillStyle = '#15110f'; const nx = c + Math.cos(na) * (R - 9 * u), ny = c + Math.sin(na) * (R - 9 * u); g.strokeText('N', nx, ny); g.fillText('N', nx, ny);
  }
  function arrow(g, x, y, a, u) { g.save(); g.translate(x, y); g.rotate(a); for (const [k, col] of [[1.6, '#e3d9c1'], [1, '#15110f']]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, -7.5 * u * k); g.lineTo(4.6 * u * k, 5 * u * k); g.lineTo(0, 2.4 * u * k); g.lineTo(-4.6 * u * k, 5 * u * k); g.fill(); } g.restore(); }
  function drawBig() {
    const w = game.world, p = game.actors.player, D = 640; if (big.width !== D) big.width = big.height = D; const g = big.getContext('2d'), k = D / (w.half * 2), X = (x) => (x + w.half) * k, m = chart(); g.fillStyle = '#cfc3a4'; g.fillRect(0, 0, D, D); if (m) g.drawImage(m, 0, 0, D, D);
    for (const e of game.actors.enemies.list) if (e.alive && !e.boss) blob(g, X(e.pos.x), X(e.pos.z), e.elite ? 5 : 2.4, '#a01a10'); const pic = (key, o, s) => { g.fillStyle = '#e3d9c1e0'; g.beginPath(); g.arc(X(o.x), X(o.z), s * 0.6, 0, 7); g.fill(); g.drawImage(iconCanvas(key, true), X(o.x) - s / 2, X(o.z) - s / 2, s, s); }; for (const o of w.interactables) if (usable(o) && o.type !== 'pot' && (o.type === 'portal' || found.has(o))) pic(ikey(o), o.pos, 30 * (DOT[o.type] || 1)); const b = game.actors.enemies.boss; if (b?.alive) pic('boss', b.pos, 40); arrow(g, X(p.pos.x), X(p.pos.z), Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw)), 2);
  }
  function tab(v) { v = !!v && !!run && !!game.world; if (v === tabOn) return; tabOn = v; show(E.tab, v); U.root.classList.toggle('tabbed', v); if (!v) flush(); if (v) { E.tab.replaceChildren(h('div.paper', runFacts(U), loadout(U)), h('div.paper.bigmap', big)); drawBig(); tabT = 0.25; } else E.tab.replaceChildren(); }

  return {
    el, toasts, toast, flush, call, title, reset, tab, warn, get tabOpen() { return tabOn; }, resize(w, hh) { W = w; H = hh; }, get run() { return run; },
    update(dt) {
      if (game.run !== run) reset(); if (!run) return; const p = game.actors.player, st = game.stats, frozen = game.state !== 'playing' || game.modalOpen;
      const mh = Math.max(1, st.get('maxHp')), hp = clamp(p.hp / mh, 0, 1); trail = hp > trail ? hp : Math.max(hp, trail - dt * (0.16 + (trail - hp) * 1.5)); setStyle(E.hpf, 'transform', `scaleX(${hp.toFixed(3)})`); setStyle(E.hpt, 'transform', `scaleX(${trail.toFixed(3)})`); setText(E.hpn, Math.ceil(Math.max(0, p.hp)) + ' / ' + Math.round(mh)); setClass(hpBar, 'low', hp < 0.35);
      const ms = st.get('shield'); show(E.sh, ms > 0 || p.shield > 0); if (ms > 0) setStyle(E.shf, 'transform', `scaleX(${clamp(p.shield / ms, 0, 1).toFixed(2)})`); if (!frozen || lastCh < 0) charges(p, dt);
      const x = clamp(run.xp / run.xpNext, 0, 1); setStyle(E.xpf, 'transform', `scaleX(${Math.round(x * 400) / 400})`); if (xpShown !== run.level) { if (xpShown > 0) restart(E.xp, 'pop'); xpShown = run.level; setText(E.lv, run.level); }
      const sw = run.swarm, tv = sw ? Math.floor((run._sw = (run._sw || 0) + (frozen ? 0 : dt))) : Math.ceil(run.stageTime); if (tv !== lastTimer) { lastTimer = tv; setText(E.timer, sw ? '+' + fmtTime(tv) : fmtTime(tv)); setClass(E.timer, 'swarm', sw); setClass(E.timer, 'hurry', !sw && tv <= 60); if (!sw && tv <= 10 && tv > 0 && !frozen) sfx('tick', { pitch: 0.6 }); }
      setText(E.where, sw ? 'Final Swarm' : (run.stage?.name || '') + (run.tier > 1 ? ', ' + (game.actors.tierRules?.[run.tier]?.name || U.TIERS[run.tier - 1][0]) : '')); setText(kT, fmtNum(run.kills)); setText(gT, fmtNum(Math.floor(run.gold))); setText(sT, fmtNum(Math.floor(run.silver)));
      slots(game.combat.weapons, ws, 'weapon'); slots(game.combat.tomes, ts, 'tome'); items(game.combat.items);
      const b = game.actors.enemies.boss, bl = !!b?.alive; show(E.boss, bl); setClass(el, 'bossing', bl);
      if (bl) { if (bossEl !== b) { bossEl = b; btrail = 1; setClass(E.boss, 'form2', b.form === 2); setText(E.bn, b.def.name); setText(E.bt, b.def.title || ''); } const f = clamp(b.hp / b.maxHp, 0, 1); btrail = f > btrail ? f : Math.max(f, btrail - dt * (0.05 + (btrail - f) * 1.4)); setStyle(E.bhF, 'transform', `scaleX(${f.toFixed(3)})`); setStyle(E.bhT, 'transform', `scaleX(${btrail.toFixed(3)})`); setStyle(E.stg, 'transform', `scaleX(${clamp(b.stagger || 0, 0, 1).toFixed(2)})`); setClass(E.boss, 'broken', !!b.staggered); setClass(E.boss, 'immune', !b.staggered && (b.brain?.staggerCd > 0 || !!b.immune)); } else bossEl = null;
      const n = !frozen && !p.dead ? game.world?.nearest : null, poor = n?.cost > run.gold, key = n ? [n.type, n.prompt, n.cost, poor].join('|') : ''; if (key !== nearKey) { nearKey = key; show(E.prompt, !!n); if (n) { const nm = INTERACTABLES[n.type], passive = n.progress !== undefined && !n.cost; E.prompt.replaceChildren(...[!passive && h('span.key', U.touch ? 'Use' : 'E'), icon(ikey(n)), h('div', h('div.cut', n.prompt || nm?.prompt || 'Touch it'), nm && nm.name !== n.prompt && h('small', nm.name)), n.cost > 0 && h('div.cost' + (poor ? '.poor' : ''), icon('gold'), n.cost), (near = n.progress !== undefined ? h('i') : null) && h('div.pg', near)].filter(Boolean)); } } if (n && near) setStyle(near, 'transform', `scaleX(${clamp(n.progress || 0, 0, 1).toFixed(2)})`);
      if (!frozen) { warnings(p, dt); nameplates(p); }
      for (const d of dirs) if (d.t > 0) { d.t -= dt; const hd = Math.atan2(p.aim.x, -p.aim.z), a = Math.atan2(d.x - p.pos.x, -(d.z - p.pos.z)) - hd; setStyle(d.e, 'opacity', clamp(d.t * 1.8, 0, 0.9).toFixed(2)); setStyle(d.e, 'transform', `rotate(${a.toFixed(2)}rad)`); }
      if ((mt -= dt) <= 0 && game.world) { mt = 1 / 20; drawMini(); } if (tabOn) { if (game.state !== 'playing' || game.modalOpen) tab(false); else if ((tabT -= dt) <= 0) { tabT = 0.25; drawBig(); } }
    },
  };
}
