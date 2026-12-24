// Shared pixel-art texture helpers. All art is generated in code; no external files.
import * as THREE from 'three';
import { makeRng } from './rng.js';
export function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return { c, g }; }
// draw(g, w, h, rng) paints; returns NearestFilter sRGB texture
export function pixelTexture(w, h, draw, { repeat = null, seed = 1, mip = false } = {}) {
  const { c, g } = makeCanvas(w, h); draw(g, w, h, makeRng(seed));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  t.minFilter = mip ? THREE.NearestMipmapLinearFilter : THREE.NearestFilter; t.generateMipmaps = mip;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
// Fill with a base colour and speckle it with palette variants
export function speckle(g, w, h, rng, colors, density = 0.35, size = 1) { g.fillStyle = colors[0]; g.fillRect(0, 0, w, h); const n = (w * h * density) / (size * size); for (let i = 0; i < n; i++) { g.fillStyle = colors[1 + Math.floor(rng() * (colors.length - 1))] || colors[0]; g.fillRect(Math.floor(rng() * w), Math.floor(rng() * h), size, size); } }
// sprite from ascii rows + palette map {char: color}
export function sprite(rows, pal, scale = 1) { const w = Math.max(...rows.map(r => r.length)), { c, g } = makeCanvas(w * scale, rows.length * scale); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x * scale, y * scale, scale, scale); } })); return c; }
