// Full screen. Hidden wherever the browser cannot do it (iPhone Safari, frames without permission).
import { h, setText } from './dom.js';
import { icon } from './icons.js';
const D = document, root = D.documentElement;
export const fsOk = () => !!(root.requestFullscreen ? D.fullscreenEnabled : root.webkitRequestFullscreen && D.webkitFullscreenEnabled);
export const fsOn = () => !!(D.fullscreenElement || D.webkitFullscreenElement);
export async function setFullscreen(on) {
  if (!fsOk() || on === fsOn()) return;
  try {
    if (!on) return void await (D.exitFullscreen ? D.exitFullscreen() : D.webkitExitFullscreen());
    await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen());
    // Where supported, a tap of Esc pauses the game instead of dropping out of full screen (holding it still leaves).
    navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {});
    if (matchMedia('(pointer: coarse)').matches) screen.orientation?.lock?.('landscape')?.catch?.(() => {});
  } catch { sync(); }
}
export const toggleFullscreen = () => setFullscreen(!fsOn());
const label = () => fsOn() ? 'Leave full screen' : 'Full screen';
function sync() {
  const on = fsOn(); if (!on) navigator.keyboard?.unlock?.();
  for (const el of D.querySelectorAll('.fsb>span:not(.key)')) setText(el, label());
  for (const el of D.querySelectorAll('.fsr button')) el.classList.toggle('on', (el.dataset.on === '1') === on);
}
D.addEventListener('fullscreenchange', sync); D.addEventListener('webkitfullscreenchange', sync);
export const fsButton = (U) => fsOk() && h('button.fsb', { type: 'button', onclick: (e) => { U.sfx('click'); e.currentTarget.blur(); toggleFullscreen(); }, onpointerenter: (e) => { if (e.pointerType === 'mouse') U.sfx('hover'); } }, icon('full', '', true), h('span', label()), !U.touch && h('span.key', 'F'));
export const fsRow = (U) => fsOk() && h('div.sr.fsr', h('span', 'Full screen'), h('div.ctl', h('div.seg', [['On', 1], ['Off', 0]].map(([l, v]) => { const b = h('button' + (!!v === fsOn() ? '.on' : ''), { type: 'button', onclick: () => { U.sfx('click'); setFullscreen(!!v); } }, l); b.dataset.on = v; return b; }))));
