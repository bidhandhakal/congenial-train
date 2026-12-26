// Dialogs. Each open* returns a Promise that resolves when the dialog is gone. The sim is frozen meanwhile, so all of it is quick.
import { h, clamp, setText } from './dom.js';
import { icon, thing, rarityColor } from './icons.js';
import { button, KIND_NAME } from './parts.js';
import { demo, hasDemo, picture } from './demos.js';
import { ITEMS, RARITIES, RARITY_ORDER } from '../data/ids.js';
export function createModals(U) {
  const { root, game, sfx } = U, open = [], rank = (r) => Math.max(0, RARITY_ORDER.indexOf(r));
  function mount(build) {
    return new Promise((resolve) => {
      let done = false; const m = { t: 0, dead: false };
      m.close = (v) => { if (done) return; done = m.dead = true; m.cleanup?.(); m.el.remove(); const i = open.indexOf(m); if (i >= 0) open.splice(i, 1); resolve(v); };
      Object.assign(m, build(m)); open.push(m); root.insertBefore(m.el, U.topLayer);
    });
  }
  const scrim = (...kids) => h('div.modal', kids);
  const GUARD = 0.25, later = (m, ms, f) => { const t = setTimeout(() => { if (!m.dead) f(); }, ms); const c = m.cleanup; m.cleanup = () => { clearTimeout(t); c?.(); }; };
  const digit = (e) => { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); return n ? n[1] - 1 : -1; };
  // a page of the book: a moving picture of what it does, its name, one plain sentence, the numbers, and the joke in small print
  const hero = () => game.run?.charId || 'grubb', cap = (s) => [h('i.cap', s[0]), s.slice(1)];
  const view = (kind, id, badge) => { const d = hasDemo(kind, id) ? demo(kind, id, hero()) : null; return h('div.pic' + (d ? '' : '.still'), d || icon(id), d && badge && h('div.badge', badge)); };
  const row = (r) => h('li' + (r.bad ? '.bad' : ''), h('span', r.label), h('em', r.from !== undefined && [h('s', r.from), h('b.ar', '\u2192')], h('b', r.to)), r.gain ? h('u', r.gain) : null);
  const face = (r, { pic, band, name, does, rows, best, joke, extra, key }) => [h('div.cb'), h('div.cf', pic, h('div.band', h('span', band)), h('div.nm', cap(name)), h('div.does', does), rows?.length ? h('ul', rows.map(row), best && h('li.best', h('span', 'Good for'), h('em', best))) : null, joke && h('div.joke', joke), extra, key && h('span.key', key))];
  const paintAll = (el, t) => { for (const c of el.querySelectorAll('canvas.demo')) c.paint(t); };
  function card(o, i, onclick) {
    const r = rank(o.rarity), R = RARITIES[o.rarity]?.name || 'Common', K = KIND_NAME[o.kind] || o.kind, band = o.kind === 'stat' ? R + ' boon' : o.isNew ? `${R} \u00b7 New ${K}` : `${R} \u00b7 ${K} level ${o.level}`;
    const badge = o.kind === 'weapon' ? picture('weapon', o.id) || thing('weapon', o.id, '', true) : o.kind === 'tome' ? icon('tome:' + o.id) : null;
    return h('button.card.r' + r + (o.isNew ? '.fresh' : ''), { type: 'button', onclick: () => onclick(i), onpointerenter: (e) => { if (e.pointerType === 'mouse') sfx('hover', { pitch: 1 + i * 0.06 }); }, style: { '--c': rarityColor(o.rarity), '--i': i } }, face(r, { pic: view(o.kind, o.id, badge), band, name: o.name, does: o.does || o.desc, rows: o.rows, best: o.isNew ? o.best : '', joke: o.does && o.kind !== 'weapon' ? o.desc : '', key: i + 1 }));
  }

  const QUIPS = ['Three ways to die slightly later.', 'They will wait. They have to.', 'One of these helps. Statistically.', 'The deck is not on your side. It is not on theirs either.', 'You have earned a problem with better numbers.', 'Choose what you will blame.'];
  function showOffers(set) {
    if (!set?.offers?.length) { set?.skip?.(); return Promise.resolve(); }
    const r = game.run; if (r?._uiRefreshes) { try { set.refreshes = (set.refreshes || 0) + r._uiRefreshes; } catch { /* read-only set */ } }
    return mount((m) => {
      let ban = false, sel = -1, busy = 0; const shrine = set.kind && set.kind !== 'levelup', cards = h('div.cards'), act = h('div.row.act'), msg = h('div.ms'), quip = 'Pick one. ' + (shrine ? 'The shrine gives. It does not say why.' : QUIPS[(game.run?.level || 0) % 6]);
      const pick = (i) => { if (m.t < GUARD || busy || !set.offers[i]) return; if (ban) { if (set.banish?.(i) !== false) { sfx('banish'); ban = false; if (!set.offers.length) return finish(); render(true); } else { sfx('error'); setText(msg, 'That one is already in your bones.'); } return; } busy = 1; sfx('pick'); [...cards.children].forEach((c, k) => c.classList.add(k === i ? 'won' : 'lost')); later(m, 150, () => { try { set.choose(i); } catch (e) { console.error('[offer]', e); } finish(); }); };
      const finish = () => { if (r?._uiRefreshes) r._uiRefreshes = Math.min(r._uiRefreshes, set.refreshes || 0); m.close(); };
      const refresh = () => { if (m.t < GUARD || busy) return; if (set.refreshes > 0 && set.refresh?.() !== false) { sfx('refresh'); ban = false; render(true); } else sfx('error'); };
      const banish = () => { if (m.t < GUARD || busy) return; if (set.banishes > 0) { ban = !ban; sfx(ban ? 'click' : 'back'); state(); } else sfx('error'); };
      const skip = () => { if (m.t < GUARD || busy) return; if (set.skips > 0) { busy = 1; sfx('back'); set.skip?.(); finish(); } else sfx('error'); };
      const state = () => { cards.classList.toggle('ban', ban); setText(msg, ban ? 'Pick a card to burn. You will not see it again this run.' : quip); act.replaceChildren(...[['Redeal', 'R', set.refreshes, refresh, 'three new cards'], ['Burn', 'B', set.banishes, banish, 'remove one for good'], ['Pass', 'X', set.skips, skip, `take ${10 + (game.run?.level || 0)} gold instead`]].filter(a => a[2] !== undefined && !(shrine && !a[2])).map(([l, k, n, f, what]) => { const b = button(U, l, { cls: 'sm ' + (n > 0 ? 'bone' : 'no'), onclick: f, snd: '' }); b.append(h('span.n', n), h('span.key', k)); return h('div.ab', b, h('small', what)); })); };
      const render = () => { sel = -1; cards.replaceChildren(...set.offers.map((o, i) => card(o, i, pick))); state(); set.offers.forEach((o, i) => sfx('card', { pitch: 1 - i * 0.05, at: 0.03 + i * 0.055, force: true })); const best = Math.max(...set.offers.map(o => rank(o.rarity))); if (best >= 3) sfx('reveal' + best, { at: 0.22, vol: 0.5 }); };
      const mark = (n) => { sel = (n + set.offers.length) % set.offers.length; [...cards.children].forEach((c, i) => c.classList.toggle('sel', i === sel)); sfx('hover'); };
      render(); let T = 0;
      return { el: scrim(h('div.mt', shrine ? set.title || 'The shrine speaks' : 'Level ' + (game.run?.level || '')), msg, cards, act), tick(dt) { T += dt; paintAll(cards, T); }, key(e) {
        const n = digit(e); if (n >= 0) return pick(n), true;
        if (e.code === 'KeyR') return refresh(), true; if (e.code === 'KeyB') return banish(), true; if (e.code === 'KeyX') return skip(), true; if (e.code === 'Escape' && ban) return banish(), true;
        if (e.code === 'ArrowLeft') return mark(sel < 0 ? 0 : sel - 1), true; if (e.code === 'ArrowRight') return mark(sel + 1), true; if (e.code === 'Enter' && sel >= 0) return pick(sel), true; if (e.code === 'Space' || e.code === 'Enter') return true;
      } };
    });
  }

  const SRC = { chest: 'In the box', freechest: 'Unattended box', boss: 'Taken from the king', bosschest: 'Taken from the king', microwave: 'Reheated', merchant: 'Paid for', moai: 'The stone is amused', greed: 'Greed provides', challenge: 'Earned', elite: 'Pried from its hands' };
  function showItem(id, { source = 'chest' } = {}) {
    const it = ITEMS[id]; if (!it) return Promise.resolve(); const R = rank(it.rarity), col = rarityColor(it.rarity), spin = !source || /chest|boss/.test(source);
    return mount((m) => {
      const W = 112, N = 24, ids = Object.keys(ITEMS), w = (k) => RARITIES[ITEMS[k].rarity].weight / ids.filter(x => ITEMS[x].rarity === ITEMS[k].rarity).length, tot = ids.reduce((a, k) => a + w(k), 0), rnd = () => { let r = Math.random() * tot; for (const k of ids) if ((r -= w(k)) <= 0) return k; return ids[0]; };
      const T = 0.95 + R * 0.12, off = (Math.random() - 0.5) * 0.55, stop = N - 4; let phase = spin ? 0 : 2, t = 0, cell = -1, esc = 0;
      const strip = h('div.strip', spin && Array.from({ length: N }, (_, i) => { const k = i === stop ? id : rnd(); return h('div.cell', { style: { '--c': rarityColor(ITEMS[k].rarity), left: (i * W - 56) / 10 + 'rem' } }, icon(k)); })), title = h('div.mt', 'Something rattles'), body = h('div.rw', title, h('div.reel', strip)), el = scrim(body);
      const place = (x) => { strip.style.transform = `translate3d(${(-x * W / 10).toFixed(2)}rem,0,0)`; };
      const reveal = () => { phase = 3; m.t = 0; sfx('reveal' + R); game.shake?.(R * 0.08); const n = game.combat?.items?.get?.(id) || 1; body.replaceChildren(h('div.mt', SRC[source] || 'Yours now'), h('div.prize.card.r' + R, { style: { '--c': col, '--i': 0 } }, face(R, { pic: view('item', id, icon(id)), band: RARITIES[it.rarity].name + ' relic', name: it.name, does: it.desc, extra: h('p.own', n > 1 ? `You now carry ${n} of these. Each extra one adds a little less.` : 'Works by itself for the rest of this run.') })), h('div.row.act', button(U, 'Take it', { cls: 'red green', key: 'Space', onclick: take, snd: '' }))); };
      const take = () => { if (phase < 3 || m.t < GUARD) return; sfx('pick'); m.close(); }, press = () => { if (phase < 3) { if (m.t > 0.15) reveal(); } else take(); };
      el.addEventListener('pointerdown', (e) => { if (e.target.closest('.btn')) return; press(); }); if (!spin) later(m, 0, reveal); else place(0);
      return { el, key(e) { if (['Space', 'Enter', 'KeyE', 'KeyF', 'Escape'].includes(e.code)) return press(), true; }, tick(dt) {
        if (phase === 3) paintAll(body, m.t); if (phase === 0) { t += dt; const k = clamp(t / T, 0, 1), x = (stop + off) * (1 - (1 - k) ** 3); place(x); const c = Math.round(x); if (c !== cell) { cell = c; sfx('tick', { pitch: 0.9 + 0.25 * k }); } if (k >= 1) { phase = 1; t = 0; } }
        else if (phase === 1 && (t -= dt) <= 0) { if (esc > R) return reveal(); setText(title, RARITIES[RARITY_ORDER[esc]].name + (esc < R ? '?' : '.')); sfx('rise', { pitch: 2 ** (esc * 3 / 12), force: true }); esc++; t = 0.1 + esc * 0.03; }
      } };
    });
  }

  function showShop(shop) {
    return mount((m) => {
      const cards = h('div.cards'), purse = h('b'), bub = h('div.ms', shop.quip || 'Everything here belonged to someone slower.'), LINES = ['A fair trade, for one of us.', 'He counts it twice. He does not trust you either.', 'Do not ask whose it was.', 'He seems relieved to be rid of it.'], gold = () => Math.floor(game.run?.gold || 0);
      const buy = (i) => { const w = shop.wares[i]; if (m.t < GUARD || !w || w.sold) return; if (gold() < w.price) { sfx('error'); setText(bub, `You are ${w.price - gold()} gold short. He looks at your teeth.`); return; } let ok = false; try { ok = shop.buy(i); } catch (e) { console.error('[shop]', e); } if (ok) { w.sold = true; sfx('buy'); setText(bub, LINES[i % 4]); render(); } else sfx('error'); };
      const render = () => { setText(purse, gold()); cards.replaceChildren(...shop.wares.map((w, i) => { const it = ITEMS[w.id] || { name: w.id, desc: '', rarity: 'common' }, r = rank(it.rarity), poor = gold() < w.price; return h('button.card.ware.r' + r + (w.sold ? '.sold' : ''), { type: 'button', style: { '--c': rarityColor(it.rarity), '--i': i, animation: m.t > 0.3 ? 'none' : '' }, onclick: () => buy(i), onpointerenter: () => sfx('hover', { pitch: 1 + i * 0.06 }) }, face(r, { pic: view('item', w.id, icon(w.id)), band: RARITIES[it.rarity].name + ' relic', name: it.name, does: it.desc, extra: h('div.price' + (poor && !w.sold ? '.poor' : ''), w.sold ? 'Sold' : [icon('gold'), w.price]), key: i + 1 })); })); };
      const leave = () => { if (m.t < GUARD) return; sfx('back'); m.close(); };
      render(); return { el: scrim(h('div.mt', shop.title || 'A stranger'), bub, cards, h('div.row.act', { style: 'gap:4rem' }, h('div.purse', icon('gold'), purse), button(U, 'Leave', { cls: 'red sm', key: 'Esc', onclick: leave, snd: '' }))), key(e) { const n = digit(e); if (n >= 0) return buy(n), true; if (['Escape', 'KeyX', 'KeyE'].includes(e.code)) return leave(), true; if (e.code === 'Space') return true; }, tick() { paintAll(cards, m.t); } };
    });
  }
  function showChoice({ title = 'A decision', text = '', options = [] }) {
    if (!options.length) return Promise.resolve(-1);
    return mount((m) => {
      const pick = (i) => { if (m.t < GUARD || !options[i]) return; if (options[i].disabled) return sfx('error'); sfx('pick'); m.close(i); }, leave = () => { if (m.t < GUARD) return; sfx('back'); m.close(-1); };
      return { el: scrim(h('div.mt', title), h('div.ms', text), h('div.opts.scroll', options.map((o, i) => h('button.opt.paper', { type: 'button', disabled: !!o.disabled, onclick: () => pick(i), onpointerenter: () => sfx('hover'), style: { '--c': o.rarity ? rarityColor(o.rarity) : 'var(--ink)', '--i': i } }, i < 9 && h('span.key', i + 1), o.icon && icon(o.icon), h('div', h('div.cut', o.label), o.desc && h('small', o.desc))))), h('div.row.act', button(U, 'Walk away', { cls: 'sm red', key: 'Esc', onclick: leave, snd: '' }))), key(e) { const n = digit(e); if (n >= 0) return pick(n), true; if (e.code === 'Escape' || e.code === 'KeyX') return leave(), true; if (e.code === 'Space' || e.code === 'Enter') return e.target?.closest?.('.opt') ? false : true; } };
    });
  }
  return { showOffers, showItem, showShop, showChoice, mount, scrim, get top() { return open[open.length - 1]; }, count: () => open.length, closeAll() { while (open.length) open[open.length - 1].close(-1); }, tick(dt) { for (let i = open.length - 1; i >= 0; i--) { const m = open[i]; if (!m) continue; m.t += dt; m.tick?.(dt); } } };
}
