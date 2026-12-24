// Pieces shared by several screens: buttons, the "Bonk Facts" label, damage report, settings form.
import { h, fmtNum, setText } from './dom.js';
import { icon, thing, rarityColor } from './icons.js';
import { STAT_DEFS, formatStat } from '../core/stats.js';
import { WEAPONS, TOMES, ITEMS, ENEMIES } from '../data/ids.js';
export const lookup = (kind, id) => ({ weapon: WEAPONS, tome: TOMES, item: ITEMS, enemy: ENEMIES }[kind]?.[id]);
export const KIND_NAME = { weapon: 'Weapon', tome: 'Tome', stat: 'Boon', item: 'Item' };
export const nameOf = (src) => WEAPONS[src]?.name || ITEMS[src]?.name || { burn: 'Being On Fire', poison: 'Poison', thorns: 'Spite', explosion: 'Explosions', nuke: 'The Nuke', dot: 'Side Effects', bossdeath: 'Boss Fireworks', goo: 'Goo' }[src] || String(src || '?').replace(/[_-]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
export const srcIcon = (src, cls) => WEAPONS[src] ? thing('weapon', src, cls, true) : ITEMS[src] ? icon(src, cls) : icon({ burn: 'burn', poison: 'poison', thorns: 'stat:thorns', nuke: 'nuke', explosion: 'nuke' }[src] || 'stat:damage', cls);
export function button(U, label, { cls = '', ic, onclick, key, snd = 'click', disabled } = {}) {
  const b = h('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', disabled, onclick: (e) => { U.sfx(snd); onclick?.(e); }, onpointerenter: (e) => { if (e.pointerType === 'mouse') U.sfx('hover'); } }, ic && icon(ic), label, key && h('span.key', key)); return b;
}
// Nutrition-label stats. rows: [statId, valueText, noteText, dir]
export function facts(title, sv, rows, extra, fine, two) {
  return h('div.facts.box', h('h3', title), sv && h('div.sv', sv), h('div.t1' + (two ? '.two' : ''), rows.map(([k, v, n, d]) => h('div.fr' + (d > 0 ? '.up' : d < 0 ? '.dn' : ''), icon('stat:' + k), h('span', STAT_DEFS[k].name), h('b', v), n !== undefined && h('em', n)))), extra, fine && h('div.fine', fine));
}
const vs = (k, v) => { const b = STAT_DEFS[k].base, f = STAT_DEFS[k].fmt, d = v - b; if (Math.abs(d) < 1e-4) return ['-', 0]; const bad = k === 'difficulty' ? 0 : Math.sign(d); return [(d > 0 ? '+' : '-') + (f === '%' ? Math.round(Math.abs(d) * 100) + '%' : b > 0 && k !== 'pickupRange' && k !== 'regen' ? Math.round(Math.abs(d) / b * 100) + '%' : +Math.abs(d).toFixed(1)), bad]; };
export function runFacts(U) { const g = U.game, st = g.stats, r = g.run; return facts('Bonk Facts', `Serving size: 1 ${r.char.name}, level ${r.level}`, Object.keys(STAT_DEFS).map(k => { const v = st.get(k), [n, d] = vs(k, v); return [k, formatStat(k, v), n, d]; }), null, '% Daily Bonk compared to a normal person. You are not one.', true); }
export function charFacts(ch, wEl) {
  const keys = ['maxHp', 'moveSpeed', 'damage', 'attackSpeed', 'critChance', 'armor']; for (const k in ch.base) if (!keys.includes(k)) keys.splice(-1, 1, k) && keys.length < 7 && keys.push('armor');
  const rows = [...new Set(keys)].map(k => { const v = ch.base[k] ?? STAT_DEFS[k].base, [n, d] = vs(k, v); return [k, formatStat(k, v), n, d]; });
  return facts('Bonk Facts', 'Serving size: 1 ' + ch.title.toLowerCase(), rows, [h('div.t2', h('b', 'Active ingredient: ' + ch.passive), h('div', ch.passiveDesc)), h('div.t2.wp', wEl, h('div', h('b', WEAPONS[ch.weapon].name), h('small', WEAPONS[ch.weapon].desc)))], 'May contain traces of goblin. Do not shake.');
}
export function loadout(U) {
  const c = U.game.combat, cell = (kind, e) => h('div.slot.on' + (kind === 'tome' ? '.tome' : ''), { title: lookup(kind, e.id)?.name || e.id }, thing(kind, e.id, '', true), h('b', e.level));
  return h('div', h('div.load', { style: 'margin-top:.4rem' }, h('div.slots', c.weapons.map(w => cell('weapon', w))), h('div.slots', c.tomes.map(t => cell('tome', t)))), h('div.items', { style: 'max-height:none;width:auto;max-width:42rem' }, [...c.items].map(([id, n]) => h('div.itm', { title: ITEMS[id]?.name + ': ' + ITEMS[id]?.desc }, icon(id), n > 1 && h('b', '\u00d7' + n)))));
}
export function damageReport(run, max = 6) {
  const ds = Object.entries(run.damageBy || {}).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]), top = ds[0]?.[1] || 1, cols = ['#f2402c', '#ff8a1f', '#ffd02b', '#58cf3a', '#2f9bff', '#0f8f8c', '#d13d7e'];
  if (!ds.length) return h('div', { style: 'color:#6d6355;padding:1rem 0' }, 'No damage dealt. A pacifist run. The goblins thank you.');
  return ds.slice(0, max).map(([src, v], i) => h('div.dr', { style: { '--c': cols[i % 7], '--i': i } }, srcIcon(src), h('span.nm', nameOf(src)), h('span.br', h('i', { style: `width:${Math.max(2, v / top * 100)}%` })), h('b', fmtNum(v))));
}
export function settingsForm(U, one) {
  const g = U.game, s = g.settings, save = () => { U.save.d.settings = { ...s }; U.save.flush(true); };
  const row = (name, ...ctl) => h('div.sr', h('span', name), h('div.ctl', ctl));
  const range = (name, k, lo, hi, step, fmt) => { const v = h('span.val', fmt(s[k])), i = h('input', { type: 'range', min: lo, max: hi, step }); i.value = s[k]; i.setAttribute('aria-label', name); const pct = () => i.style.setProperty('--v', (i.value - lo) / (hi - lo) * 100 + '%'); pct(); i.addEventListener('input', () => { s[k] = +i.value; pct(); setText(v, fmt(s[k])); if (k === 'fov' && g.camera) { g.camera.fov = s.fov; g.camera.updateProjectionMatrix(); } g.events.emit('settings', s); if (k === 'volume') U.sfx('coin'); }); i.addEventListener('change', save); return row(name, i, v); };
  const seg = (name, k, opts, heavy) => { const bs = opts.map(([l, v]) => h('button', { type: 'button', onclick: () => { if (s[k] === v) return; s[k] = v; bs.forEach((b, i) => b.classList.toggle('on', opts[i][1] === v)); U.sfx('click'); save(); heavy ? g.applySettings() : g.events.emit('settings', s); } }, l)); bs.forEach((b, i) => b.classList.toggle('on', opts[i][1] === s[k])); return row(name, h('div.seg', bs)); };
  const yn = [['On', true], ['Off', false]], p = (v) => Math.round(v * 100) + '';
  return h('div.set' + (one ? '.one' : ''), range('Sound effects', 'volume', 0, 1, 0.05, p), range('Music', 'music', 0, 1, 0.05, p), range('Look sensitivity', 'sensitivity', 0.2, 3, 0.1, v => (+v).toFixed(1)), range('Field of view', 'fov', 55, 100, 1, v => v + ''), seg('Pixels', 'pixelScale', [['Crisp', 1], ['Chunky', 2], ['Crusty', 3]], true), seg('Shadows', 'shadows', yn, true), seg('Damage numbers', 'damageNumbers', yn), seg('Screen shake', 'screenShake', yn), seg('Invert look Y', 'invertY', yn));
}
