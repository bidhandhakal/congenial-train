// In-run HUD. Everything is written through cached setters so idle frames touch no DOM.
import { h, setText, setStyle, setClass, show, clamp, fmtTime, fmtNum } from './dom.js';
import { icon, iconCanvas, thing, portrait } from './icons.js';
import { runFacts, loadout } from './parts.js';
import { MAX_WEAPONS, MAX_TOMES, ITEMS, WEAPONS, INTERACTABLES } from '../data/ids.js';
const DOT = { portal: 1.35, merchant: 1.1, microwave: 1.1, chest: 0.95, freechest: 0.95, pot: 0.5 };
export function createHud(U) {
  const { game, sfx } = U, on = (n, f) => game.events.on(n, f);
  const E = {}, mk = (k, el) => (E[k] = el);
  const slot = (tome) => { const b = h('b'), el = h('div.slot' + (tome ? '.tome' : ''), b); return { el, b, id: null, lv: 0 }; };
  const ws = Array.from({ length: MAX_WEAPONS }, () => slot(false)), ts = Array.from({ length: MAX_TOMES }, () => slot(true));
  const cnt = (ic) => { const t = h('span.slab.ol', '0'); return [h('div', t, icon(ic)), t]; }, [kEl, kT] = cnt('kills'), [gEl, gT] = cnt('gold'), [sEl, sT] = cnt('silver');
  const mini = h('canvas.mini'), big = h('canvas');
  const el = h('div.hud.off',
    mk('vig', h('div.vig')), mk('dirs', h('div.dirs', [0, 1, 2, 3].map(() => h('div.dir')))),
    mk('xp', h('div.xp', mk('xpf', h('i')))),
    h('div.tl', h('div.who', mk('face', h('div.face.box', mk('lv', h('div.lv.slab', '1')))), h('div.bars', mk('sh', h('div.sh.box.off', mk('shf', h('i')))), mk('hp', h('div.hp.box', mk('hpt', h('i.tr')), mk('hpf', h('i.f')), mk('hpn', h('b')))))),
      h('div.load', h('div.slots', ws.map(s => s.el)), h('div.slots', ts.map(s => s.el))), mk('items', h('div.items'))),
    h('div.tc', mk('timer', h('div.timer.slab.ol', '8:00')), mk('where', h('div.where.slab.ol')), mk('boss', h('div.boss.off', h('div.nm', mk('bn', h('div.slab.ol')), mk('bt', h('small'))), h('div.bosshp.box', mk('bhT', h('i.tr')), mk('bhF', h('i.f')), h('u', { style: 'left:33.3%' }), h('u', { style: 'left:66.6%' }), mk('bhN', h('b')))))),
    h('div.tr0', mini, h('div.cnt', kEl, gEl, sEl)),
    mk('streak', h('div.streak.off', mk('sn', h('div.n.slab.ol')), mk('sw', h('div.w.slab.ol')))),
    mk('prompt', h('div.prompt.box.off')), mk('ban', h('div.banner')), mk('tab', h('div.tab.off')));
  const toasts = h('div.toasts');
  // dithered low-health vignette, drawn once
  { const c = document.createElement('canvas'), W = c.width = 96, H = c.height = 54, g = c.getContext('2d'), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = Math.abs(x / W - 0.5) * 2, dy = Math.abs(y / H - 0.5) * 2, v = Math.max(0, (dx ** 4 + dy ** 4) * 1.15 - 0.42); if (v * 16 > B[(y & 3) * 4 + (x & 3)]) { g.fillStyle = v > 1 ? '#a3121f' : '#e02a22'; g.fillRect(x, y, 1, 1); } } E.vig.style.backgroundImage = `url(${c.toDataURL()})`; }

  const waiting = []; let run = null, trail = 1, btrail = 1, hpFlash = 0, itemsV = '', mt = 0, found = new Set(), world = null, comboN = 0, comboT = 0, comboLv = 0, dirI = 0, tabOn = false, tabT = 0, near = null, nearKey = '', bannerQ = [], bannerT = 0, bossEl = null, xpShown = -1, toastLast = '', toastAt = 0, lastTimer = -1;
  const dirs = [...E.dirs.children].map(e => ({ e, t: 0, a: 0 }));

  function reset() {
    run = game.run; trail = btrail = 1; itemsV = ''; comboN = comboLv = 0; bannerQ = []; bannerT = 0; found.clear(); world = null; near = null; nearKey = ''; bossEl = null; xpShown = -1; lastTimer = -1; tab(false);
    E.ban.replaceChildren(); toasts.replaceChildren(); waiting.length = 0; E.items.replaceChildren(); show(E.streak, false); show(E.prompt, false); show(E.boss, false); for (const d of dirs) { d.t = 0; setStyle(d.e, 'opacity', 0); }
    for (const s of [...ws, ...ts]) { s.id = null; s.lv = 0; setText(s.b, ''); setClass(s.el, 'on', false); s.el.querySelector('.ic')?.remove(); }
    E.face.querySelector('.ic')?.remove(); if (run) E.face.prepend(portrait('character', run.charId, '', true));
  }
  function toast(text, color = '#ffffff', ic) {
    if (U.busy || tabOn || toasts.children.length >= 2) { if (waiting.length < 5 && !waiting.some(w => w[0] === text)) waiting.push([text, color, ic]); return; }
    const now = performance.now(); if (text === toastLast && now - toastAt < 700) return; toastLast = text; toastAt = now;
    const t = h('div.toast', { style: { '--c': color } }, ic && icon(ic), text); toasts.append(t); setTimeout(() => { t.remove(); flush(); }, waiting.length ? 2200 : 3150); sfx('toast');
  }
  const flush = () => { if (waiting.length && !U.busy && !tabOn && toasts.children.length < 2) { toast(...waiting.shift()); flush(); } };
  function banner(pre, big_, sub, color, dur = 2.4, snd = 'banner') { bannerQ.push({ pre, big: big_, sub, color, dur, snd }); if (bannerQ.length > 3) bannerQ.shift(); }
  function runBanner(dt) {
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0.3) setClass(E.ban, 'out', true); if (bannerT <= 0) E.ban.replaceChildren(); return; }
    const b = bannerQ.shift(); if (!b) return; setClass(E.ban, 'out', false); bannerT = b.dur; E.ban.replaceChildren(h('div', b.pre && h('div.pre.slab.ol', b.pre), h('div.shd', h('div.rib', { style: { '--c': b.color } }, h('div.big.slab', b.big))), b.sub && h('span.sub', b.sub))); sfx(b.snd);
  }
  on('toast', ({ text, color }) => toast(text, color));
  const JOKES = ['Mind the goblins. They do not mind you.', 'Factor 5000 recommended.', 'Bring a jumper. And a priest.'];
  on('stage:start', ({ index, stage }) => { if (game.run !== run) reset(); found.clear(); world = null; banner('Stage ' + (index + 1) + ' of 3', stage.name, JOKES[index % 3], ['#58cf3a', '#ff8a1f', '#0f8f8c'][stage.biome]); });
  on('boss:spawn', ({ boss }) => { btrail = 1; banner('Uh oh', boss.def.name, boss.def.title, '#f2402c', 2.6); });
  on('boss:dead', ({ boss }) => banner(boss.def.name, 'Bonked!', 'The gate is open. Leave whenever you are done showing off.', '#ffd02b', 3)); on('swarm:start', () => banner('Time is up', 'Final Swarm', 'They have all been told where you live.', '#f2402c', 3, 'banner'));
  on('player:revive', () => banner('Not today', 'Rotisserie Rebirth', 'Slightly overdone. Otherwise fine.', '#ff8a1f'));
  on('weapon:added', ({ id }) => pop(ws, id)); on('weapon:upgraded', ({ id }) => pop(ws, id)); on('tome:added', ({ id }) => pop(ts, id));
  const pend = new Set(), pop = (_, id) => pend.add(id);
  on('item:gained', ({ id }) => pend.add(id));
  on('player:damaged', ({ amount, source }) => {
    E.hp.classList.remove('hit'); void E.hp.offsetWidth; E.hp.classList.add('hit'); hpFlash = Math.min(1, hpFlash + 0.35 + amount / 80); const p = source?.pos || source?.enemy?.pos; if (!p) return; const pl = game.actors.player, dx = p.x - pl.pos.x, dz = p.z - pl.pos.z; if (dx * dx + dz * dz < 0.01) return;
    const d = dirs[dirI++ % 4]; d.x = p.x; d.z = p.z; d.t = 0.9;
  });
  const WORDS = [[15, 'Bonk!'], [40, 'Double bonk'], [80, 'Bonktastic'], [150, 'Bonkanza'], [300, 'Bonkpocalypse'], [600, 'Please stop'], [1000, 'Seek help']];
  on('enemy:killed', () => { comboN++; comboT = 1.7; const n = WORDS.findIndex((w, i) => comboN >= w[0] && (!WORDS[i + 1] || comboN < WORDS[i + 1][0])); if (n + 1 > comboLv) { comboLv = n + 1; setText(E.sw, WORDS[n][1]); E.sw.style.animation = 'none'; void E.sw.offsetWidth; E.sw.style.animation = 'pop .4s cubic-bezier(.2,1.6,.4,1)'; sfx('streak', { pitch: 0.85 + n * 0.12 }); } });
  const bump = (e) => { if (e._bt && performance.now() - e._bt < 180) return; e._bt = performance.now(); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };

  function slots(list, S, kind) { for (let i = 0; i < S.length; i++) { const e = list[i], s = S[i], id = e?.id || null; if (s.id !== id) { s.id = id; s.el.querySelector('.ic')?.remove(); if (id) s.el.prepend(thing(kind, id, '', true)); setClass(s.el, 'on', !!id); } const lv = e?.level || 0; if (s.lv !== lv) { s.lv = lv; setText(s.b, lv || ''); } if (id && pend.delete(id)) { s.el.classList.remove('pop'); void s.el.offsetWidth; s.el.classList.add('pop'); } } }
  const itemEls = new Map();
  function items(map) { let v = 0; for (const [, n] of map) v += n; const key = v + ':' + map.size; if (key === itemsV && !pend.size) return; if (key !== itemsV) { itemsV = key; for (const [id, o] of itemEls) if (!map.has(id) || !o.el.isConnected) { o.el.remove(); itemEls.delete(id); } for (const [id, n] of map) { let o = itemEls.get(id); if (!o) { const b = h('b'); o = { b, el: h('div.itm', icon(id), b) }; itemEls.set(id, o); E.items.append(o.el); } setText(o.b, n > 1 ? '' + n : ''); } } for (const id of [...pend]) { if (ITEMS[id]) { const o = itemEls.get(id); if (o) { o.el.classList.remove('pop'); void o.el.offsetWidth; o.el.classList.add('pop'); } } pend.delete(id); } }

  // --- maps ---
  const usable = (o) => o && !o.hidden && o.pos && (!o.used || o.type === 'portal'), gateOpen = () => run?.bossDead;
  const ikey = (o) => o.type === 'portal' ? (gateOpen() ? 'portalopen' : 'portal') : INTERACTABLES[o.type] ? o.type : 'unknown';
  function drawMini() {
    const w = game.world, p = game.actors.player, D = Math.round(mini.clientWidth * Math.min(devicePixelRatio, 2)) || 160; if (mini.width !== D) mini.width = mini.height = D; const g = mini.getContext('2d'), c = D / 2, R = c - D * 0.035, view = 42, sc = R / view, u = D / 160;
    const hd = Math.atan2(p.aim.x, -p.aim.z), cs = Math.cos(-hd), sn = Math.sin(-hd); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, D, D); g.save(); g.beginPath(); g.arc(c, c, R, 0, 7); g.clip(); g.fillStyle = '#22303a'; g.fillRect(0, 0, D, D); g.imageSmoothingEnabled = false;
    if (w.minimap) { g.save(); g.translate(c, c); g.rotate(-hd); const s = w.half * 2 * sc; g.drawImage(w.minimap, (-w.half - p.pos.x) * sc, (-w.half - p.pos.z) * sc, s, s); g.restore(); }
    const at = (x, z) => { const dx = (x - p.pos.x) * sc, dz = (z - p.pos.z) * sc; return [c + dx * cs - dz * sn, c + dx * sn + dz * cs]; };
    for (const o of w.interactables) { if (!usable(o)) continue; const d = Math.hypot(o.pos.x - p.pos.x, o.pos.z - p.pos.z); if (d < 45) found.add(o); if (o.type === 'portal' || !found.has(o) || d > view + 4) continue; const [x, y] = at(o.pos.x, o.pos.z), s = 16 * u * (DOT[o.type] || 1); g.drawImage(iconCanvas(ikey(o)), x - s / 2, y - s / 2, s, s); }
    const L = game.actors.enemies.list; g.fillStyle = '#1a1222'; const q = 4.2 * u, pts = []; for (let i = 0; i < L.length; i++) { const e = L[i]; if (!e.alive || e.boss) continue; const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z; if (dx * dx + dz * dz > view * view) continue; const [x, y] = at(e.pos.x, e.pos.z), s = e.elite ? q * 1.7 : q; g.fillRect(x - s / 2 - u, y - s / 2 - u, s + 2 * u, s + 2 * u); pts.push(x, y, s, e.elite); } for (let i = 0; i < pts.length; i += 4) { g.fillStyle = pts[i + 3] ? '#ffd02b' : '#ff3b2b'; g.fillRect(pts[i] - pts[i + 2] / 2, pts[i + 1] - pts[i + 2] / 2, pts[i + 2], pts[i + 2]); }
    g.restore(); g.lineWidth = 5 * u; g.strokeStyle = '#1a1222'; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke(); g.lineWidth = 1.6 * u; g.strokeStyle = '#fff8e4'; g.beginPath(); g.arc(c, c, R - 2.6 * u, 0, 7); g.stroke();
    const edge = (pos, key, s) => { const [x, y] = at(pos.x, pos.z), dx = x - c, dy = y - c, d = Math.hypot(dx, dy) || 1, m = R - 9 * u; if (d <= m) { g.drawImage(iconCanvas(key), x - s / 2, y - s / 2, s, s); return; } const a = Math.atan2(dy, dx), ex = c + dx / d * m, ey = c + dy / d * m; g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = '#1a1222'; g.beginPath(); g.moveTo(15 * u, 0); g.lineTo(3 * u, -9 * u); g.lineTo(3 * u, 9 * u); g.fill(); g.fillStyle = key === 'portal' ? '#c58bff' : key === 'boss' ? '#ff5a4a' : '#8cff5a'; g.beginPath(); g.moveTo(11.5 * u, 0); g.lineTo(4 * u, -5.5 * u); g.lineTo(4 * u, 5.5 * u); g.fill(); g.restore(); g.drawImage(iconCanvas(key), ex - s / 2, ey - s / 2, s, s); };
    for (const o of w.interactables) if (o.type === 'portal' && usable(o)) edge(o.pos, ikey(o), 20 * u); const b = game.actors.enemies.boss; if (b?.alive) edge(b.pos, 'boss', 22 * u);
    arrow(g, c, c, Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw)) - hd, u); g.setTransform(1, 0, 0, 1, 0, 0); const na = -hd - Math.PI / 2; g.font = `${10 * u}px 'Bonk Slab'`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4 * u; g.strokeStyle = '#1a1222'; g.fillStyle = '#ffd02b'; const nx = c + Math.cos(na) * (R - 8 * u), ny = c + Math.sin(na) * (R - 8 * u); g.strokeText('N', nx, ny); g.fillText('N', nx, ny);
  }
  function arrow(g, x, y, a, u) { g.save(); g.translate(x, y); g.rotate(a); for (const [k, col] of [[1.45, '#1a1222'], [1, '#ffffff']]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, -8 * u * k); g.lineTo(6 * u * k, 6 * u * k); g.lineTo(0, 2.6 * u * k); g.lineTo(-6 * u * k, 6 * u * k); g.fill(); } g.restore(); }
  function drawBig() {
    const w = game.world, p = game.actors.player, D = 640; if (big.width !== D) big.width = big.height = D; const g = big.getContext('2d'), k = D / (w.half * 2), X = (x) => (x + w.half) * k; g.imageSmoothingEnabled = false; if (w.minimap) g.drawImage(w.minimap, 0, 0, D, D); else { g.fillStyle = '#33454f'; g.fillRect(0, 0, D, D); }
    g.fillStyle = '#ff3b2b'; for (const e of game.actors.enemies.list) if (e.alive && !e.boss) g.fillRect(X(e.pos.x) - 2, X(e.pos.z) - 2, 4, 4); for (const o of w.interactables) { if (!usable(o) || o.type !== 'portal' && !found.has(o)) continue; const s = 34 * (DOT[o.type] || 1); g.drawImage(iconCanvas(ikey(o)), X(o.pos.x) - s / 2, X(o.pos.z) - s / 2, s, s); }
    const b = game.actors.enemies.boss; if (b?.alive) g.drawImage(iconCanvas('boss'), X(b.pos.x) - 22, X(b.pos.z) - 22, 44, 44); arrow(g, X(p.pos.x), X(p.pos.z), Math.atan2(Math.sin(p.yaw), -Math.cos(p.yaw)), 2);
  }
  function tab(v) { v = !!v && !!run && !!game.world; if (v === tabOn) return; tabOn = v; show(E.tab, v); U.root.classList.toggle('tabbed', v); if (!v) flush(); if (v) { E.tab.replaceChildren(h('div', runFacts(U), h('div', { style: 'margin-top:1.4rem' }, loadout(U))), h('div.bigmap.box', big)); drawBig(); tabT = 0.25; } else E.tab.replaceChildren(); }

  return {
    el, toasts, toast, flush, banner, reset, tab, get tabOpen() { return tabOn; },
    update(dt) {
      if (game.run !== run) reset(); if (!run) return; const p = game.actors.player, st = game.stats, frozen = game.state !== 'playing' || game.modalOpen;
      // health
      const mh = Math.max(1, st.get('maxHp')), hp = clamp(p.hp / mh, 0, 1); trail = hp > trail ? hp : Math.max(hp, trail - dt * (0.18 + (trail - hp) * 1.6)); setStyle(E.hpf, 'transform', `scaleX(${hp.toFixed(3)})`); setStyle(E.hpt, 'transform', `scaleX(${trail.toFixed(3)})`); setText(E.hpn, Math.ceil(Math.max(0, p.hp)) + '/' + Math.round(mh)); const low = hp < 0.3 && !p.dead; setClass(E.hp, 'low', low);
      const ms = st.get('shield'); show(E.sh, ms > 0 || p.shield > 0); if (ms > 0) setStyle(E.shf, 'transform', `scaleX(${clamp(p.shield / ms, 0, 1).toFixed(2)})`);
      hpFlash = Math.max(0, hpFlash - dt * 2.4); const v = low ? 0.34 + 0.13 * Math.sin(performance.now() / 190) + (0.3 - hp) * 0.7 : 0; setStyle(E.vig, 'opacity', Math.max(v, hpFlash * 0.55).toFixed(2));
      // xp
      const x = clamp(run.xp / run.xpNext, 0, 1), xr = Math.round(x * 400) / 400; setStyle(E.xpf, 'transform', `scaleX(${xr})`); if (xpShown !== run.level) { if (xpShown > 0) { E.xp.classList.remove('pop'); void E.xp.offsetWidth; E.xp.classList.add('pop'); } xpShown = run.level; setText(E.lv, 'Lv ' + run.level); }
      // timer
      const sw = run.swarm, tv = sw ? Math.floor((run._sw = (run._sw || 0) + (frozen ? 0 : dt))) : Math.ceil(run.stageTime); if (tv !== lastTimer) { lastTimer = tv; setText(E.timer, sw ? '+' + fmtTime(tv) : fmtTime(tv)); setClass(E.timer, 'swarm', sw); setClass(E.timer, 'hurry', !sw && tv <= 60); if (!sw && tv <= 10 && tv > 0 && !frozen) sfx('tick', { pitch: 0.7 }); } setText(E.where, sw ? 'Final Swarm' : (run.stageIndex + 1) + '. ' + (run.stage?.name || '') + (run.tier > 1 ? ' / Tier ' + run.tier : ''));
      const k = fmtNum(run.kills), go = fmtNum(Math.floor(run.gold)), si = fmtNum(Math.floor(run.silver)); setText(kT, k); if (gT._t !== go) { setText(gT, go); bump(gT); } if (sT._t !== si) { setText(sT, si); bump(sT); }
      slots(game.combat.weapons, ws, 'weapon'); slots(game.combat.tomes, ts, 'tome'); items(game.combat.items);
      // boss
      const b = game.actors.enemies.boss; show(E.boss, !!b?.alive); if (b?.alive) { if (bossEl !== b) { bossEl = b; btrail = 1; setText(E.bn, b.def.name); setText(E.bt, b.def.title || ''); } const f = clamp(b.hp / b.maxHp, 0, 1); btrail = f > btrail ? f : Math.max(f, btrail - dt * (0.05 + (btrail - f) * 1.4)); setStyle(E.bhF, 'transform', `scaleX(${f.toFixed(3)})`); setStyle(E.bhT, 'transform', `scaleX(${btrail.toFixed(3)})`); setText(E.bhN, fmtNum(Math.max(0, b.hp))); } else bossEl = null;
      // prompt
      const n = !frozen && !p.dead ? game.world?.nearest : null; const poor = n?.cost > run.gold, key = n ? [n.type, n.prompt, n.cost, poor].join('|') : ''; if (key !== nearKey) { nearKey = key; show(E.prompt, !!n); if (n) { const nm = INTERACTABLES[n.type], passive = n.progress !== undefined && !n.cost; E.prompt.replaceChildren(...[!passive && h('span.key', 'E'), icon(ikey(n)), h('div', h('div.slab', n.prompt || nm?.prompt || 'Interact'), nm && nm.name !== n.prompt && h('small', nm.name)), n.cost > 0 && h('div.cost.slab' + (poor ? '.poor' : ''), icon('gold'), n.cost), (near = n.progress !== undefined ? h('i') : null) && h('div.pg', near)].filter(Boolean)); } } if (n && near) setStyle(near, 'transform', `scaleX(${clamp(n.progress || 0, 0, 1).toFixed(2)})`);
      // streak
      if (!frozen && comboT > 0 && (comboT -= dt) <= 0) { comboN = comboLv = 0; } show(E.streak, comboLv > 0); if (comboLv > 0 && E.sn._t !== '\u00d7' + comboN) { setText(E.sn, '\u00d7' + comboN); bump(E.sn); }
      for (const d of dirs) if (d.t > 0) { d.t -= dt; const hd = Math.atan2(p.aim.x, -p.aim.z), a = Math.atan2(d.x - p.pos.x, -(d.z - p.pos.z)) - hd; setStyle(d.e, 'opacity', clamp(d.t * 1.6, 0, 0.95).toFixed(2)); setStyle(d.e, 'transform', `rotate(${a.toFixed(2)}rad)`); }
      if (!frozen) runBanner(dt); if ((mt -= dt) <= 0 && game.world) { mt = 1 / 20; drawMini(); } if (tabOn) { if (game.state !== 'playing' || game.modalOpen) tab(false); else if ((tabT -= dt) <= 0) { tabT = 0.25; drawBig(); } }
    },
  };
}
