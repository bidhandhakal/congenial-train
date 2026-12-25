// Pieces shared by several screens: ink-stroke buttons, the stat page, damage tally, settings form, plates.
import { fsRow } from './fullscreen.js';
import { h, fmtNum, setText } from './dom.js';
import { icon, thing, portrait } from './icons.js';
import { STAT_DEFS, formatStat } from '../core/stats.js';
import { WEAPONS, TOMES, ITEMS, ENEMIES, BOSSES } from '../data/ids.js';
export const lookup = (kind, id) => ({ weapon: WEAPONS, tome: TOMES, item: ITEMS, enemy: ENEMIES }[kind]?.[id]);
export const KIND_NAME = { weapon: 'weapon', tome: 'tome', stat: 'boon', item: 'relic' };
export const AFFIX = { swift: 'Swift', volatile: 'Volatile', splitting: 'Splitting', warded: 'Warded', vampiric: 'Vampiric', summoner: 'Summoner' };
export const roman = (n) => { let s = ''; for (const [v, r] of [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; };
const pretty = (s) => String(s || '?').replace(/[_-]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
export const nameOf = (src) => WEAPONS[src]?.name || ITEMS[src]?.name || { slide: 'Your heels', burn: 'Fire', poison: 'Poison', thorns: 'Thorns', explosion: 'Explosions', nuke: 'The nuke', dot: 'Slow regrets', bossdeath: 'A boss, falling over', timber: 'Falling trees', goo: 'Goo' }[src] || pretty(src);
export const srcIcon = (src, cls) => WEAPONS[src] ? thing('weapon', src, cls, true) : ITEMS[src] ? icon(src, cls) : icon({ burn: 'burn', poison: 'poison', thorns: 'stat:thorns', nuke: 'nuke', explosion: 'volatile', slide: 'slide' }[src] || 'stat:damage', cls);
// Who or what did it. src may be an enemy, a wrapper around one, or a plain string.
export function culprit(src, move) {
  const e = src?.type || src?.def ? src : src?.enemy || src?.owner || src?.boss || null; if (e?.def || ENEMIES[e?.type] || BOSSES[e?.type]) { const boss = !!(e.boss || BOSSES[e.type]), d = e.def || ENEMIES[e.type] || BOSSES[e.type], af = (e.affixes || []).map(a => AFFIX[a] || pretty(a)); return { id: e.type, kind: boss ? 'boss' : 'enemy', name: (af.length ? af[0] + ' ' : e.elite ? 'Elite ' : '') + d.name, article: boss ? '' : /^[AEIOU]/i.test(af[0] || (e.elite ? 'e' : d.name)) ? 'an ' : 'a ', how: move ? pretty(move) : null }; }
  const s = typeof src === 'string' ? src : src?.name || src?.source || ''; const T = { fall: 'the ground', goo: 'the goo', liquid: 'the goo', water: 'deep water', lava: 'lava', explosion: 'an explosion', volatile: 'a corpse with a grudge', ring: 'the thorn ring', arena: 'the thorn ring', swarm: 'everyone at once', burn: 'fire', poison: 'poison', tree: 'a falling tree', 'gallows tree': 'a gallows tree, falling', 'standing stone': 'a standing stone, no longer standing', cactus: 'a falling cactus', 'pillar of rock': 'a pillar of rock', column: 'a falling column', brazier: 'a brazier', headstone: 'somebody else\u2019s headstone', arch: 'a falling arch', statue: 'a statue', 'lamp post': 'a lamp post', shot: 'something thrown', projectile: 'something thrown', curse: 'a curse' }; return { id: null, kind: null, name: T[s] || (s ? pretty(s).toLowerCase() : 'causes unknown'), article: '', how: null };
}
export function button(U, label, { cls = '', ic, onclick, key, snd = 'click', disabled } = {}) {
  return h('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', disabled, onclick: (e) => { U.sfx(snd); onclick?.(e); }, onpointerenter: (e) => { if (e.pointerType === 'mouse') U.sfx('hover'); } }, ic && icon(ic, '', true), h('span', label), key && h('span.key', key));
}
// Support link. Shown on the menu and the end screen only, never while playing.
export const SUPPORT_URL = 'https://buymemomo.com/hibidhaan';
export function supportLink(U) {
  return h('a.momo', { href: SUPPORT_URL, target: '_blank', rel: 'noopener noreferrer', title: 'Opens buymemomo.com in a new tab', onclick: (e) => { U.sfx('click'); e.currentTarget.blur(); }, onpointerenter: (e) => { if (e.pointerType === 'mouse') U.sfx('hover'); } }, icon('momo', '', true), h('span', 'Support Megaclonk'));
}
export const wood = (kind, id, now = true) => h('div.wood', kind ? portrait(kind, id, '', now) : icon(id || 'death'));
const vs = (k, v) => { const b = STAT_DEFS[k].base, f = STAT_DEFS[k].fmt, d = v - b; if (Math.abs(d) < 1e-4) return ['', 0]; const bad = k === 'difficulty' ? 0 : Math.sign(d); return [(d > 0 ? '+' : '\u2212') + (f === '%' ? Math.round(Math.abs(d) * 100) + '%' : b > 0 && k !== 'pickupRange' && k !== 'regen' ? Math.round(Math.abs(d) / b * 100) + '%' : +Math.abs(d).toFixed(1)), bad]; };
const rows = (list) => list.map(([k, v]) => { const [n, d] = vs(k, v); return h('div.fr' + (d > 0 ? '.up' : d < 0 ? '.dn' : ''), icon('stat:' + k), h('span', STAT_DEFS[k].name), h('b', formatStat(k, v)), h('em', n)); });
export function runFacts(U) { const g = U.game, r = g.run; return h('div.facts', h('h3', r.char.name + ', so far'), h('div.sv', `Level ${r.level}. Beside each figure, how far it strays from an ordinary body.`), h('div.ft.two', rows(Object.keys(STAT_DEFS).map(k => [k, g.stats.get(k)])))); }
export function charFacts(ch) {
  const W = WEAPONS[ch.weapon], ks = [...new Set(['maxHp', 'moveSpeed', ...Object.keys(ch.base)])].slice(0, 5);
  return [h('h2', ch.name), h('div.tt', ch.title), h('div.rule'), h('div.wp', thing('weapon', ch.weapon, '', true), h('div.pv', h('b', W.name), W.desc)), h('div.lab', 'Every level'), h('div.pv', h('b', ch.passive), ch.passiveDesc), h('div.lab', 'Constitution'), h('div.facts', rows(ks.map(k => [k, ch.base[k] ?? STAT_DEFS[k].base])))];
}
export function loadout(U) {
  const c = U.game.combat, cell = (kind, e) => h('div.slot.on', { title: lookup(kind, e.id)?.name || e.id }, thing(kind, e.id, '', true), h('b', e.level));
  return h('div', { style: 'margin-top:1rem' }, h('div.slots', c.weapons.map(w => cell('weapon', w)), h('span', { style: 'width:1.4rem' }), c.tomes.map(t => cell('tome', t))), c.items.size > 0 && h('div.items', { style: 'max-height:5.6rem;max-width:56rem;margin-top:.8rem' }, [...c.items].map(([id, n]) => h('div.itm', { title: ITEMS[id]?.name + ': ' + ITEMS[id]?.desc }, icon(id), n > 1 && h('b', '\u00d7' + n)))));
}
export function damageReport(run, max = 5) { if (run.damageBy) delete run.damageBy.bossdeath; // scenery, not skill
 
  const ds = Object.entries(run.damageBy || {}).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]), top = ds[0]?.[1] || 1; if (!ds.length) return h('p', { style: 'font-style:italic' }, 'You harmed nothing. It did not help.');
  return ds.slice(0, max).map(([src, v]) => h('div.dr', srcIcon(src), h('span.nn', nameOf(src)), h('span.br', h('i', { style: `width:${Math.max(3, v / top * 100)}%` })), h('b', fmtNum(v))));
}
export function settingsForm(U, one) {
  const g = U.game, s = g.settings, save = () => { U.save.d.settings = { ...s }; U.save.flush(true); }, row = (name, ...ctl) => h('div.sr', h('span', name), h('div.ctl', ctl));
  const range = (name, k, lo, hi, step, fmt) => { const v = h('span.val', fmt(s[k])), i = h('input', { type: 'range', min: lo, max: hi, step }); i.value = s[k]; i.setAttribute('aria-label', name); const pct = () => i.style.setProperty('--v', (i.value - lo) / (hi - lo) * 100 + '%'); pct(); i.addEventListener('input', () => { s[k] = +i.value; pct(); setText(v, fmt(s[k])); if (k === 'fov' && g.camera) { g.camera.fov = s.fov; g.camera.updateProjectionMatrix(); } g.events.emit('settings', s); if (k === 'volume') U.sfx('coin'); }); i.addEventListener('change', save); return row(name, i, v); };
  const seg = (name, k, opts, heavy) => { const bs = opts.map(([l, v]) => h('button', { type: 'button', onclick: () => { if (s[k] === v) return; s[k] = v; bs.forEach((b, i) => b.classList.toggle('on', opts[i][1] === v)); U.sfx('click'); save(); heavy ? g.applySettings() : g.events.emit('settings', s); } }, l)); bs.forEach((b, i) => b.classList.toggle('on', opts[i][1] === s[k])); return row(name, h('div.seg', bs)); };
  const yn = [['On', true], ['Off', false]], p = (v) => Math.round(v * 100) + '';
  return h('div.set' + (one ? '.one' : ''), range('Sound effects', 'volume', 0, 1, 0.05, p), range('Music', 'music', 0, 1, 0.05, p), range('Look sensitivity', 'sensitivity', 0.2, 3, 0.1, v => (+v).toFixed(1)), range('Field of view', 'fov', 55, 100, 1, v => v + ''), fsRow(U), seg('Painted look', 'paint', yn, true), seg('Graphics', 'quality', [['Auto', 'auto'], ['Low', 'low'], ['Medium', 'medium'], ['High', 'high'], ['Ultra', 'ultra']], true), seg('Shadows', 'shadows', yn, true), seg('Damage numbers', 'damageNumbers', yn), seg('Screen shake', 'screenShake', yn), seg('Opening scenes', 'cinematics', yn), seg('Invert look Y', 'invertY', yn));
}
