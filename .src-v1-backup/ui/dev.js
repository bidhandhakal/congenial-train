// Private gallery: every icon and the typeface.
import { installFont } from './font.js'; import { ALL_ICONS, icon } from './icons.js'; import { h } from './dom.js';
(async () => { const ok = await installFont(); document.getElementById('boot')?.remove(); document.body.style.cssText = 'background:#7fb04a;overflow:auto';
  const t = h('div', { style: "font:40px/1.2 'Bonk Slab';padding:8px;color:#fff;-webkit-text-stroke:8px #1a1222;paint-order:stroke fill" }, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', h('br'), "0123456789 .,!?:;'\"-+/%()&#*=<>$×→★↑ x25 OK:" + ok);
  document.body.append(t, h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;padding:8px' }, ALL_ICONS().map(k => { const i = icon(k); i.style.cssText = 'width:72px;height:72px;image-rendering:pixelated'; return h('div', { style: 'width:80px;text-align:center;font:9px sans-serif' }, i, h('br'), k); }))); })();
