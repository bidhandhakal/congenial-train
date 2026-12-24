// Tiny DOM helpers. h('div.card#id', {onclick, style, ...}, ...children)
export function h(sel, props, ...kids) {
  const [, tag = 'div', rest = ''] = /^([a-z0-9]*)(.*)$/i.exec(sel), el = document.createElement(tag || 'div');
  const cls = []; rest.replace(/([.#])([^.#]+)/g, (_, k, v) => { if (k === '#') el.id = v; else cls.push(v); }); if (cls.length) el.className = cls.join(' ');
  if (props !== null && props !== undefined && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k === 'style') { if (typeof v === 'string') el.style.cssText = v; else for (const s in v) s.startsWith('--') ? el.style.setProperty(s, v[s]) : (el.style[s] = v[s]); } else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v); }
  add(el, kids); return el;
}
function add(el, kids) { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) add(el, k); else el.append(k.nodeType ? k : String(k)); } }
// Cached writers: touch the DOM only when the value really changed.
export const setText = (el, v) => { if (el._t !== v) { el._t = v; el.textContent = v; } };
export const setStyle = (el, k, v) => { const c = el._s || (el._s = {}); if (c[k] !== v) { c[k] = v; k.startsWith('--') ? el.style.setProperty(k, v) : (el.style[k] = v); } };
export const setClass = (el, k, on) => { const c = el._c || (el._c = {}); on = !!on; if (c[k] !== on) { c[k] = on; el.classList.toggle(k, on); } };
export const show = (el, on) => setClass(el, 'off', !on);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const fmtTime = (s) => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const fmtNum = (n) => { n = Math.round(n); return n < 1e5 ? n.toLocaleString('en-US') : n < 1e6 ? (n / 1000).toFixed(0) + 'K' : (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'M'; };
export const isTouch = () => matchMedia('(pointer: coarse)').matches || /[?&#]touch\b/.test(location.href);
