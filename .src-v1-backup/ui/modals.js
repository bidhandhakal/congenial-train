// Modal dialogs. Each open* returns a Promise that resolves when the dialog is gone.
import { h, clamp, setText } from './dom.js';
import { icon, thing, rarityColor } from './icons.js';
import { button, KIND_NAME, lookup } from './parts.js';
import { ITEMS, RARITIES, RARITY_ORDER } from '../data/ids.js';
export function createModals(U) {
  const { root, game, sfx } = U, open = [];
  // mount: build(close) -> {el, key(e), tick(dt)}
  function mount(build) {
    return new Promise((resolve) => {
      let done = false; const m = { t: 0, dead: false };
      m.close = (v) => { if (done) return; done = m.dead = true; m.cleanup?.(); m.el.remove(); const i = open.indexOf(m); if (i >= 0) open.splice(i, 1); resolve(v); };
      Object.assign(m, build(m)); open.push(m); root.insertBefore(m.el, U.topLayer);
    });
  }
  const scrim = (ray, ...kids) => h('div.modal', h('div.rays', { style: { '--ray': ray } }), kids);
  const GUARD = 0.25, later = (m, ms, f) => { const t = setTimeout(() => { if (!m.dead) f(); }, ms); const c = m.cleanup; m.cleanup = () => { clearTimeout(t); c?.(); }; };

  function card(o, i, onclick) {
    const c = rarityColor(o.rarity), hot = RARITY_ORDER.indexOf(o.rarity) >= 2;
    const lines = (o.lines || []).slice(0, 4).map(l => { const m = /^(.*?)\s+(\S+\s*(?:->|\u2192)\s*\S+|[+-]?\d\S*)$/.exec(l); return h('li', m ? [m[1], h('em', m[2].replace('->', '\u2192'))] : l); });
    return h('button.card.box.lip', { type: 'button', onclick: () => onclick(i), onpointerenter: (e) => { if (e.pointerType === 'mouse') sfx('hover', { pitch: 1 + i * 0.12 }); }, style: { '--c': c, '--i': i } }, hot && h('div.shim'), o.isNew && h('div.new.slab', 'New!'),
      h('div.hd.slab', h('span', (RARITIES[o.rarity]?.name || 'Common') + ' ' + (KIND_NAME[o.kind] || o.kind)), !o.isNew && o.level > 0 && o.kind !== 'stat' && h('span', 'Lv ' + o.level)),
      h('div.art', offerArt(o)), h('div.bd', h('div.nm.slab', o.name), h('div.ds', o.desc), h('ul', lines)), h('span.key', i + 1));
  }
  const offerArt = (o) => thing(o.kind === 'item' ? '' : o.kind, o.kind === 'stat' ? o.stat || o.id : o.id, '', true);

  function showOffers(set) {
    if (!set?.offers?.length) { set?.skip?.(); return Promise.resolve(); }
    const r = game.run; if (r?._uiRefreshes) { try { set.refreshes = (set.refreshes || 0) + r._uiRefreshes; } catch { /* read-only set */ } }
    return mount((m) => {
      let ban = false, sel = -1, busy = 0; const shrine = set.kind && set.kind !== 'levelup';
      const cards = h('div.cards'), act = h('div.row.act'), msg = h('div.ms');
      const quip = shrine ? 'The shrine hums. It wants you to have this.' : ['Pick one. There are no wrong answers. There are some wrong answers.', 'Growth is painful. Mostly for them.', 'You feel stronger and slightly taller.', 'Choose quickly, or slowly. They are frozen.', 'Science cannot explain this.', 'Your resume has been updated.'][(game.run?.level || 0) % 6];
      const pick = (i) => { if (m.t < GUARD || busy || !set.offers[i]) return; if (ban) { if (set.banish?.(i) !== false) { sfx('banish'); ban = false; if (!set.offers.length) return finish(); render(true); } else { sfx('error'); setText(msg, 'You already own that one. It has feelings.'); } return; } busy = 1; sfx('pick'); [...cards.children].forEach((c, k) => c.classList.add(k === i ? 'won' : 'lost')); later(m, 200, () => { try { set.choose(i); } catch (e) { console.error('[offer]', e); } finish(); }); };
      const finish = () => { if (r?._uiRefreshes) r._uiRefreshes = Math.min(r._uiRefreshes, set.refreshes || 0); m.close(); };
      const refresh = () => { if (m.t < GUARD || busy) return; if (set.refreshes > 0 && set.refresh?.() !== false) { sfx('refresh'); ban = false; render(true); } else sfx('error'); };
      const banish = () => { if (m.t < GUARD || busy) return; if (set.banishes > 0) { ban = !ban; sfx(ban ? 'click' : 'back'); state(); } else sfx('error'); };
      const skip = () => { if (m.t < GUARD || busy) return; if (set.skips > 0) { busy = 1; sfx('back'); set.skip?.(); finish(); } else sfx('error'); };
      const state = () => { cards.classList.toggle('ban', ban); setText(msg, ban ? 'Pick the one you never want to see again.' : quip); act.replaceChildren(...[['Refresh', 'refresh', 'R', set.refreshes, refresh, 'blue'], ['Banish', 'banish', 'B', set.banishes, banish, 'red'], ['Skip', 'skip', 'X', set.skips, skip, 'milk']].filter(a => a[3] !== undefined && !(shrine && !a[3])).map(([l, ic, k, n, f, c]) => { const b = button(U, l, { ic, cls: 'sm ' + (n > 0 ? c : 'no'), onclick: f, snd: '' }); b.append(h('span.n', n), h('span.key', k)); return b; })); };
      const render = (fresh) => { sel = -1; cards.replaceChildren(...set.offers.map((o, i) => { const c = card(o, i, pick); if (fresh) c.classList.add('fresh'); return c; })); state(); set.offers.forEach((o, i) => sfx('card', { pitch: 1 + i * 0.12, at: 0.06 + i * 0.075, force: true })); if (set.offers.some(o => RARITY_ORDER.indexOf(o.rarity) >= 3)) sfx('reveal2', { at: 0.4, vol: 0.6 }); };
      const mark = (n) => { sel = (n + set.offers.length) % set.offers.length; [...cards.children].forEach((c, i) => c.classList.toggle('sel', i === sel)); sfx('hover'); };
      render(false); const best = set.offers.reduce((a, o) => Math.max(a, RARITY_ORDER.indexOf(o.rarity)), 0);
      return { el: scrim(best >= 3 ? rarityColor(RARITY_ORDER[best]) : '#7fd4e8', h('div.mt.slab', set.title || 'Level up!'), msg, cards, act), key(e) {
        const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) return pick(n[1] - 1), true;
        if (e.code === 'KeyR') return refresh(), true; if (e.code === 'KeyB') return banish(), true; if (e.code === 'KeyX') return skip(), true; if (e.code === 'Escape' && ban) return banish(), true;
        if (e.code === 'ArrowLeft') return mark(sel < 0 ? 0 : sel - 1), true; if (e.code === 'ArrowRight') return mark(sel + 1), true; if (e.code === 'Enter' && sel >= 0) return pick(sel), true; if (e.code === 'Space' || e.code === 'Enter') return true;
      } };
    });
  }

  const SRC = { chest: 'You found a', freechest: 'Free sample! A', boss: 'It dropped its', bosschest: 'It dropped its', microwave: 'Ding! Reheated:', merchant: 'No refunds on your', moai: 'The Moai grants a', greed: 'Greed provides a', challenge: 'You have earned a', elite: 'It was holding a' };
  function showItem(id, { source = 'chest' } = {}) {
    const it = ITEMS[id]; if (!it) return Promise.resolve(); const R = RARITY_ORDER.indexOf(it.rarity), col = rarityColor(it.rarity), spin = !source || /chest|boss/.test(source);
    return mount((m) => {
      const W = 118, N = 30, ids = Object.keys(ITEMS), w = (k) => RARITIES[ITEMS[k].rarity].weight / ids.filter(x => ITEMS[x].rarity === ITEMS[k].rarity).length, tot = ids.reduce((a, k) => a + w(k), 0), rnd = () => { let r = Math.random() * tot; for (const k of ids) if ((r -= w(k)) <= 0) return k; return ids[0]; };
      const T = 1.25 + Math.random() * 0.3, off = (Math.random() - 0.5) * 0.55, stop = N - 4; let phase = spin ? 0 : 2, t = 0, cell = -1, esc = 0, glow = 0;
      const strip = h('div.strip', spin && Array.from({ length: N }, (_, i) => { const k = i === stop ? id : rnd(); return h('div.cell', { style: { '--c': rarityColor(ITEMS[k].rarity), left: (i * W - 56) / 10 + 'rem' } }, icon(k)); }));
      const reel = h('div.reel.box', strip), title = h('div.mt.slab', 'Unboxing'), body = h('div.rw', title, reel), el = scrim('#7fd4e8', body), rays = el.firstChild;
      const place = (x) => { strip.style.transform = `translate3d(${(-x * W / 10).toFixed(2)}rem,0,0)`; };
      const reveal = () => {
        phase = 3; m.t = 0; sfx('reveal' + R); game.shake?.(R * 0.12); rays.style.setProperty('--ray', col); rays.style.opacity = 0.14 + R * 0.06; const n = game.combat?.items?.get?.(id) || 1;
        const in_ = h('div.in', h('div.rr.slab', { style: { color: R > 0 && R !== 4 ? '#fff' : '' } }, RARITIES[it.rarity].name), h('div.nm.slab', it.name), h('p', it.desc), h('p.own', n > 1 ? `You now own ${n}. Hoarder.` : 'Your first one. Treasure it.'));
        body.replaceChildren(h('div.mt.slab', { style: { color: '#fff' } }, SRC[source] || 'You got a'), h('div.prize.box.lip', { style: { '--c': col } }, h('div.art', R >= 2 && h('div.shim'), icon(id)), in_), h('div.row.act', button(U, 'Take it', { cls: 'green', key: 'Space', onclick: take, snd: '' })));
        for (let i = 0; i < 10 + R * 12; i++) { const a = Math.random() * 6.28, d = 18 + Math.random() * 40; el.insertBefore(h('div.bit', { style: { background: [col, '#fff', '#ffd02b'][i % 3], '--x': Math.cos(a) * d + 'rem', '--y': Math.sin(a) * d * 0.7 + 10 + 'rem', '--r': Math.random() * 900 + 'deg', '--t': 0.7 + Math.random() * 0.9 + 's' } }), body); }
      };
      const take = () => { if (phase < 3 || m.t < GUARD) return; sfx('pick'); m.close(); };
      const press = () => { if (phase < 3) { if (m.t > 0.15) reveal(); } else take(); };
      el.addEventListener('pointerdown', (e) => { if (e.target.closest('.btn')) return; press(); }); if (!spin) later(m, 0, reveal); else place(0);
      return { el, key(e) { if (['Space', 'Enter', 'KeyE', 'KeyF', 'Escape'].includes(e.code)) return press(), true; }, tick(dt) {
        if (phase === 0) { t += dt; const k = clamp(t / T, 0, 1), x = (stop + off) * (1 - (1 - k) ** 3.2); place(x); const c = Math.round(x); if (c !== cell) { cell = c; sfx('tick', { pitch: 0.8 + 0.5 * k }); } if (k >= 1) { phase = 1; t = 0; } }
        else if (phase === 1) { t -= dt; if (t <= 0) { if (esc > R) return reveal(); const c = rarityColor(RARITY_ORDER[esc]); reel.style.setProperty('--bg', c); rays.style.setProperty('--ray', c); rays.style.opacity = 0.15 + esc * 0.05; setText(title, RARITIES[RARITY_ORDER[esc]].name + '?!?!'.slice(0, esc)); sfx('streak', { pitch: 0.8 * 2 ** (esc * 3 / 12), vol: 0.7, force: true }); esc++; t = 0.13 + esc * 0.03; } }
      } };
    });
  }

  function showShop(shop) {
    return mount((m) => {
      const cards = h('div.cards'), purse = h('b.slab.ol'), bub = h('div.bub.box', shop.quip || 'Everything here fell off a cart. I pushed it.');
      const LINES = ['A fine choice. I was about to throw it out.', 'Pleasure. No receipts.', 'Sold! Please do not ask where I got it.', 'You have made one man very happy.'];
      const gold = () => Math.floor(game.run?.gold || 0);
      const buy = (i) => { const w = shop.wares[i]; if (m.t < GUARD || !w || w.sold) return; if (gold() < w.price) { sfx('error'); setText(bub, 'You are ' + (w.price - gold()) + ' gold short. I can wait. They cannot.'); return; } let ok = false; try { ok = shop.buy(i); } catch (e) { console.error('[shop]', e); } if (ok) { w.sold = true; sfx('buy'); setText(bub, LINES[i % 4]); render(); } else sfx('error'); };
      const render = () => { setText(purse, gold()); cards.replaceChildren(...shop.wares.map((w, i) => { const it = ITEMS[w.id] || { name: w.id, desc: '', rarity: 'common' }, poor = gold() < w.price; return h('button.card.ware.box.lip' + (w.sold ? '.sold' : ''), { type: 'button', style: { '--c': rarityColor(it.rarity), '--i': i, animation: m.t > 0.3 ? 'none' : '' }, onclick: () => buy(i), onpointerenter: () => sfx('hover', { pitch: 1 + i * 0.1 }) }, h('div.hd.slab', { style: 'justify-content:center' }, RARITIES[it.rarity].name), h('div.art', icon(w.id)), h('div.bd', h('div.nm.slab', it.name), h('div.ds', it.desc), h('div.price.slab' + (poor && !w.sold ? '.poor' : ''), w.sold ? 'Sold' : [icon('gold'), w.price])), h('span.key', i + 1)); })); };
      const leave = () => { if (m.t < GUARD) return; sfx('back'); m.close(); };
      render(); return { el: scrim('#0f8f8c', h('div.mt.slab', shop.title || 'Shady Sheldon'), bub, cards, h('div.row.act', { style: 'gap:3rem' }, h('div.purse', icon('gold'), purse), button(U, 'Leave', { cls: 'red sm', key: 'Esc', onclick: leave, snd: '' }))), key(e) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) return buy(n[1] - 1), true; if (['Escape', 'KeyX', 'KeyE'].includes(e.code)) return leave(), true; if (e.code === 'Space') return true; } };
    });
  }
  function showChoice({ title = 'Decisions', text = '', options = [] }) {
    if (!options.length) return Promise.resolve(-1);
    return mount((m) => {
      const pick = (i) => { if (m.t < GUARD || !options[i]) return; if (options[i].disabled) return sfx('error'); sfx('pick'); m.close(i); }, leave = () => { if (m.t < GUARD) return; sfx('back'); m.close(-1); };
      return { el: scrim('#7fd4e8', h('div.mt.slab', title), h('div.ms', text), h('div.opts.scroll', options.map((o, i) => h('button.opt.box', { type: 'button', disabled: !!o.disabled, onclick: () => pick(i), onpointerenter: () => sfx('hover'), style: { '--c': o.rarity ? rarityColor(o.rarity) : '#ffd02b', '--i': i } }, i < 9 && h('span.key', i + 1), o.icon && icon(o.icon), h('div', h('div.slab', o.label), o.desc && h('small', o.desc))))), h('div.row.act', { style: 'margin-top:2rem' }, button(U, 'Walk away', { cls: 'sm red', key: 'Esc', onclick: leave, snd: '' }))), key(e) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code); if (n) return pick(n[1] - 1), true; if (e.code === 'Escape' || e.code === 'KeyX') return leave(), true; if (e.code === 'Space' || e.code === 'Enter') return e.target?.closest?.('.opt') ? false : true; } };
    });
  }
  return { showOffers, showItem, showShop, showChoice, mount, scrim, get top() { return open[open.length - 1]; }, count: () => open.length, closeAll() { while (open.length) open[open.length - 1].close(-1); }, tick(dt) { for (let i = open.length - 1; i >= 0; i--) { const m = open[i]; if (!m) continue; m.t += dt; m.tick?.(dt); } } };
}
