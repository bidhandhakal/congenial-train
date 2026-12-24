// Shared pixel-tile array textures and patched Lambert materials.
import * as THREE from 'three';
import { makeCanvas, speckle } from '../core/pixel.js';
import { makeRng } from '../core/rng.js';
const G = (v) => { v = Math.max(0, Math.min(255, v | 0)); return `rgb(${v},${v},${v})`; };
function arrayTex(size, layers, srgb) {
  const data = new Uint8Array(size * size * 4 * layers.length); layers.forEach((c, i) => data.set(c.getContext('2d').getImageData(0, 0, size, size).data, i * size * size * 4));
  const t = new THREE.DataArrayTexture(data, size, size, layers.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// 16 greyscale pattern tiles multiplied with vertex colour (196 = neutral)
function tileCanvases() {
  const out = [], S = 32, mk = (f) => { const { c, g } = makeCanvas(S); const r = makeRng(out.length * 91 + 5); g.fillStyle = G(196); g.fillRect(0, 0, S, S); f(g, r); out.push(c); };
  const px = (g, x, y, v, w = 1, h = 1) => { g.fillStyle = G(v); g.fillRect(((x % S) + S) % S, ((y % S) + S) % S, w, h); };
  const noise = (g, r, n, lo, hi, w = 1, h = 1) => { for (let i = 0; i < n; i++) px(g, r.int(0, 31), r.int(0, 31), r.range(lo, hi), w, h); };
  mk((g, r) => noise(g, r, 160, 180, 212));
  mk((g, r) => { for (let x = 0; x < S; x += 2) { let v = r.range(150, 215); for (let y = 0; y < S; y++) { if (r.chance(0.16)) v = r.range(140, 218); px(g, x + (r.chance(0.12) ? 1 : 0), y, v, 2, 1); } } for (let i = 0; i < 9; i++) px(g, r.int(0, 31), r.int(0, 28), 120, 1, r.int(3, 6)); });
  mk((g, r) => { noise(g, r, 150, 160, 185, 2, 2); noise(g, r, 90, 212, 240, 2, 1); noise(g, r, 60, 140, 155, 2, 1); });
  mk((g, r) => { noise(g, r, 200, 176, 214, 2, 1); for (let i = 0; i < 4; i++) { let x = r.int(0, 31), y = r.int(0, 31); for (let k = 0; k < 9; k++) { px(g, x, y, 140); px(g, x, y + 1, 222); x += r.int(-1, 1); y += r.chance(0.6) ? 1 : 0; x += r.chance(0.5) ? 1 : 0; } } });
  mk((g, r) => { for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) { const X = x * 16 + (y % 2) * 8, v = r.range(172, 214); g.fillStyle = G(v); g.fillRect(X, y * 8, 16, 8); g.fillStyle = G(v + 22); g.fillRect(X, y * 8, 16, 1); g.fillStyle = G(118); g.fillRect(X, y * 8 + 7, 16, 1); g.fillRect(X + 15, y * 8, 1, 8); } noise(g, r, 70, 150, 220); });
  mk((g, r) => { for (let i = 0; i < 4; i++) { const v = r.range(172, 208); g.fillStyle = G(v); g.fillRect(i * 8, 0, 8, 32); for (let k = 0; k < 10; k++) px(g, i * 8 + r.int(1, 6), r.int(0, 28), v + r.range(-26, 18), 1, r.int(3, 8)); g.fillStyle = G(112); g.fillRect(i * 8 + 7, 0, 1, 32); px(g, i * 8 + 3, 2, 90); px(g, i * 8 + 3, 29, 90); } });
  mk((g, r) => { for (let i = 0; i < 40; i++) px(g, r.int(0, 31), r.int(0, 31), r.range(182, 226), r.int(3, 9), 1); for (const [x, y] of [[2, 2], [29, 2], [2, 29], [29, 29]]) { px(g, x, y, 110); px(g, x, y - 1, 240); } });
  mk((g, r) => { noise(g, r, 260, 172, 216, 2, 1); for (let y = 6; y < 32; y += 10) for (let x = 0; x < 32; x++) px(g, x, y + Math.round(Math.sin(x * 0.4) * 1.2), 160); });
  mk((g, r) => { noise(g, r, 60, 205, 230, 3, 1); for (let i = 0; i < 13; i++) px(g, r.int(0, 28), r.int(0, 31), 40, r.int(3, 8), r.int(1, 2)); });
  mk((g) => { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) px(g, x, y, (x + y) % 2 ? 188 : 208); for (let x = 0; x < 32; x += 8) for (let y = 0; y < 32; y++) px(g, x, y, 170); });
  mk((g, r) => { noise(g, r, 120, 180, 222); for (let i = 0; i < 10; i++) px(g, r.int(0, 31), r.int(0, 31), 140, 1, r.int(2, 4)); });
  mk((g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { const X = x * 4 + (y % 2) * 2; px(g, X, y * 4, 222, 3, 1); px(g, X, y * 4 + 1, 200, 3, 2); px(g, X + 1, y * 4 + 3, 140, 2, 1); } });
  mk((g, r) => { noise(g, r, 160, 180, 212); const gl = [[[1, 0], [1, 1], [0, 1], [2, 1], [1, 2], [1, 3], [0, 4], [2, 4]], [[0, 0], [1, 0], [2, 0], [2, 1], [1, 2], [0, 3], [1, 4], [2, 4]], [[0, 1], [1, 0], [2, 1], [1, 2], [1, 1], [0, 3], [2, 3]], [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [2, 2], [2, 0]]]; for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) for (const [a, b] of gl[(x * 3 + y * 5) % 4]) px(g, x * 5 + 2 + a, y * 8 + 2 + b, 116); for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x++) px(g, x, y, 128); });
  mk((g, r) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 32; y++) px(g, x, y, [150, 186, 214, 226, 206, 180, 160, 138][x % 8]); for (let y = 2; y < 32; y += 6) for (let x = 3; x < 32; x += 8) { px(g, x, y + (x % 16 > 8 ? 3 : 0), 255); px(g, x + 1, y + (x % 16 > 8 ? 3 : 0), 255); } noise(g, r, 40, 170, 200); });
  mk((g, r) => { g.fillStyle = G(120); g.fillRect(0, 0, 32, 32); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const v = r.range(168, 218); g.fillStyle = G(v); g.fillRect(x * 8 + (y % 2) * 4 + 1, y * 8 + 1, 6, 6); g.fillStyle = G(v + 24); g.fillRect(x * 8 + (y % 2) * 4 + 1, y * 8 + 1, 5, 1); } });
  mk((g, r) => { noise(g, r, 120, 120, 160); for (let i = 0; i < 7; i++) { let x = r.int(0, 31), y = r.int(0, 31); for (let k = 0; k < 7; k++) { px(g, x, y, 255); k % 3 ? y++ : x++; } } });
  return out;
}
let tiles = null; // kept for the page's lifetime: 64KB, shared by every stage
export const tileArray = () => tiles ??= arrayTex(32, tileCanvases(), false);
// Terrain layers: base, alt, path, rock, shore. rgb = colour, alpha = per-texel threshold for crunchy blends
export function terrainArray(B) {
  const S = 64, L = [];
  const hx = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), soft = (cols, k) => cols.map((c) => { const a = hx(cols[0]), b = hx(c); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join(''); });
  const mk = (cols, seed, f) => { cols = soft(cols, seed === 14 ? 0.85 : 0.62); const { c, g } = makeCanvas(S), r = makeRng(seed); speckle(g, S, S, r, cols, 0.5, 2); speckleOver(g, r, cols, 500); f?.(g, r, cols);
    const im = g.getImageData(0, 0, S, S); for (let i = 0; i < im.data.length; i += 4) im.data[i + 3] = 1 + Math.floor(r() * 253); const m = makeCanvas(S); m.g.putImageData(im, 0, 0); m.c.__im = im; L.push(im); };
  const speckleOver = (g, r, cols, n) => { for (let i = 0; i < n; i++) { g.fillStyle = r.pick(cols); g.fillRect(r.int(0, 63), r.int(0, 63), 1, 1); } };
  const blades = (n) => (g, r, cols) => { for (let i = 0; i < n; i++) { const x = r.int(0, 63), y = r.int(0, 60); g.fillStyle = cols[3]; g.fillRect(x, y, 1, 2); g.fillStyle = cols[2]; g.fillRect(x + 1, y + 1, 1, 2); } };
  const ripples = (g, r, cols) => { for (let y = 0; y < 64; y += 8) for (let x = 0; x < 64; x++) { const Y = y + Math.round(Math.sin(x / 64 * Math.PI * 4 + y) * 2); g.fillStyle = cols[3]; g.fillRect(x, (Y + 64) % 64, 1, 1); g.fillStyle = cols[2]; g.fillRect(x, (Y + 65) % 64, 1, 1); } };
  const pebbles = (n) => (g, r, cols) => { for (let i = 0; i < n; i++) { const x = r.int(0, 60), y = r.int(0, 60), w = r.int(2, 4); g.fillStyle = cols[3]; g.fillRect(x, y + 1, w, w - 1); g.fillStyle = cols[2]; g.fillRect(x, y, w, w - 1); } };
  const cobble = (g, r, cols) => { g.fillStyle = cols[3]; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const X = x * 8 + (y % 2) * 4; g.fillStyle = r.pick(cols.slice(0, 2)); g.fillRect(X + 1, y * 8 + 1, r.int(5, 6), r.int(5, 6)); g.fillStyle = cols[2]; g.fillRect(X + 1, y * 8 + 1, 5, 1); } };
  const cracks = (g, r, cols) => { for (let i = 0; i < 6; i++) { let x = r.int(0, 63), y = r.int(0, 63); for (let k = 0; k < 12; k++) { g.fillStyle = cols[3]; g.fillRect(x & 63, y & 63, 2, 1); g.fillStyle = cols[2]; g.fillRect(x & 63, (y + 1) & 63, 2, 1); r.chance(0.55) ? y++ : x += r.pick([-1, 1, 2]); } } };
  const facets = (g, r, cols) => { for (let i = 0; i < 34; i++) { const w = r.int(9, 20), h = r.int(5, 11), x = r.int(0, 63), y = r.int(0, 63), c = r.pick([cols[0], cols[1], cols[0]]); for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) { const cut = Math.min(xx, w - 1 - xx) + Math.min(yy, h - 1 - yy); if (cut < 2) continue; g.fillStyle = yy === 0 || cut === 2 && yy < h / 2 ? cols[2] : yy >= h - 2 || cut === 2 ? cols[3] : c; g.fillRect((x + xx) & 63, (y + yy) & 63, 1, 1); } } speckleOver(g, r, [cols[0], cols[1], cols[0]], 260); cracks(g, r, cols); };
  const strata = (g, r, cols) => { let y = 0; while (y < 64) { const h = r.int(3, 9), c = r.pick(cols); for (let x = 0; x < 64; x++) { g.fillStyle = c; g.fillRect(x, y + Math.round(Math.sin(x / 64 * Math.PI * 4 + y)), 1, h); } y += h; } speckleOver(g, r, cols, 420); };
  mk(B.ground, 11, B.key === 'scorchlands' ? pebbles(6) : blades(B.key === 'bonkwood' ? 90 : 60)); mk(B.alt, 12, B.key === 'scorchlands' ? ripples : blades(150)); mk(B.path, 13, B.key === 'grimspire' ? cobble : pebbles(26)); mk(B.rock, 14, B.strata ? strata : facets); mk(B.shore, 15, B.key === 'bonkwood' ? pebbles(12) : blades(120));
  const data = new Uint8Array(S * S * 4 * L.length); L.forEach((im, i) => data.set(im.data, i * S * S * 4));
  const t = new THREE.DataArrayTexture(data, S, S, L.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// U: shared uniforms {uT, uPl}
export function propMaterial(U, { grass = false, fade = [1e5, 1e6], see = true } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: grass ? THREE.DoubleSide : THREE.FrontSide }); const u = { uTiles: { value: tileArray() }, uFade: { value: new THREE.Vector2(...fade) }, ...U };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aData; varying vec2 vTuv; varying vec3 vFo; flat varying float vTile; varying float vGlow; uniform float uT; uniform vec3 uPl; uniform vec2 uFade;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vTuv = uv; vTile = aData.x; vGlow = aData.y; vec3 ip = vec3(0.0);
#ifdef USE_INSTANCING
ip = instanceMatrix[3].xyz; { float dd = distance(ip.xz, uPl.xz); transformed *= 1.0 - smoothstep(uFade.x, uFade.y, dd); }
#endif`)
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_BATCHING
mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
mvPosition = instanceMatrix * mvPosition;
#endif
if (aData.z > 0.0) { float w = uT * 1.6 + mvPosition.x * 0.22 + mvPosition.z * 0.17; float gust = 0.65 + 0.35 * sin(uT * 0.45 + mvPosition.x * 0.03); mvPosition.xz += vec2(sin(w) + 0.4 * sin(w * 2.7), cos(w * 0.9)) * aData.z * gust;
${grass ? 'vec2 pd = mvPosition.xz - uPl.xz; float pl = length(pd) + 0.001; float pk = max(0.0, 1.3 - pl) * step(abs(mvPosition.y - uPl.y), 1.6); mvPosition.xz += pd / pl * pk * 0.7 * min(1.0, aData.z * 6.0); mvPosition.y -= pk * 0.3 * min(1.0, aData.z * 6.0);' : ''} }
mvPosition = viewMatrix * mvPosition; vFo = (viewMatrix * vec4(uPl.x, uPl.y + 1.0, uPl.z, 1.0)).xyz;
gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uTiles; varying vec2 vTuv; varying vec3 vFo; flat varying float vTile; varying float vGlow;`)
      .replace('#include <clipping_planes_fragment>', see ? `#include <clipping_planes_fragment>
{ vec3 P = -vViewPosition; float t = dot(P, vFo) / dot(vFo, vFo); if (t < 0.9) { float r = length(P - vFo * t); float lim = min(0.35 + 1.35 * max(t, 0.0), 0.6 + 0.25 * (1.0 - t) * length(vFo)); if (r < lim * 0.75 || (r < lim && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5)) discard; } }` : '#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= texture(uTiles, vec3(vTuv, floor(vTile + 0.5))).rgb * 1.3;`)
      .replace('#include <normal_fragment_begin>', grass ? 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;'); };
  m.defines = { USE_UV: '' }; m.customProgramCacheKey = () => 'wprop' + grass + see; return m;
}
export function terrainMaterial(tex, B, U) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => { s.uniforms.uL = { value: tex }; s.uniforms.uT = U.uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSplat; varying vec4 vS; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aSplat; vWp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uL; uniform float uT; varying vec4 vS; varying vec3 vWp;
vec4 lay(vec2 g, vec2 gx, vec2 gy, float l) { return textureGrad(uL, vec3(g, l), gx, gy); }`)
      .replace('#include <color_fragment>', `
vec3 fn = normalize(cross(dFdx(vWp), dFdy(vWp))); vec2 g = vWp.xz * 0.25, gx = dFdx(g), gy = dFdy(g);
vec2 cell = floor(g); float hs = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453); vec2 fl = vec2(hs < 0.5 ? 1.0 : -1.0, fract(hs * 7.0) < 0.5 ? 1.0 : -1.0); vec2 h = g * fl; gx *= fl; gy *= fl;
vec4 t = lay(h, gx, gy, 0.0); vec3 col = t.rgb; float edge = 1.0; vec4 q; float k;
q = lay(h, gx, gy, 1.0); k = vS.x + (q.a - 0.5) * 0.55; if (k > 0.5) col = q.rgb;
q = lay(h, gx, gy, 4.0); k = vS.w + (q.a - 0.5) * 0.5; if (k > 0.5) col = q.rgb;
q = lay(${B.key === 'grimspire' ? 'g' : 'h'}, gx${B.key === 'grimspire' ? ' * fl' : ''}, gy${B.key === 'grimspire' ? ' * fl' : ''}, 2.0); k = vS.y + (q.a - 0.5) * 0.4; if (k > 0.5) col = q.rgb; else if (k > 0.4) edge = 0.82;
vec2 rg = abs(fn.x) > abs(fn.z) ? vWp.zy * 0.25 : vWp.xy * 0.25; vec2 ry = rg; ${B.strata ? 'ry.y += sin(vWp.x * 0.11) * 0.12 + sin(vWp.z * 0.09) * 0.12;' : ''}
q = lay(ry, dFdx(rg), dFdy(rg), 3.0); k = vS.z + (q.a - 0.5) * 0.35 + (1.0 - abs(fn.y) - 0.35) * 0.5; if (k > 0.5) { col = q.rgb; edge = 1.0; } else if (k > 0.38) edge = 0.78;
diffuseColor.rgb = col * edge * vColor.rgb; float rk = smoothstep(0.35, 0.6, k);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec3 ff = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, ff, 0.3 + 0.7 * rk)); }`); };
  m.customProgramCacheKey = () => 'wterr' + B.key; return m;
}
