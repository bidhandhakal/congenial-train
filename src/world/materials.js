// Painterly array textures (soft brush strokes, linear filtering) and patched Lambert materials with ground mist.
import * as THREE from 'three';
import { makeCanvas } from '../core/pixel.js';
import { makeRng } from '../core/rng.js';
const G = (v, a = 1) => { v = Math.max(0, Math.min(255, v | 0)); return `rgba(${v},${v},${v},${a})`; };
function arrayTex(size, data, layers, srgb) { const t = new THREE.DataArrayTexture(data, size, size, layers); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
// a tapered brush stroke that wraps around the tile
function stroke(g, S, x, y, len, w, ang, col, bend = 0) { const dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2, m = len / 2 + w; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; for (let a = -S; a <= S; a += S) for (let b = -S; b <= S; b += S) { const X = x + a, Y = y + b; if (X < -m || Y < -m || X > S + m || Y > S + m) continue; g.beginPath(); g.moveTo(X - dx, Y - dy); g.quadraticCurveTo(X - dy * bend, Y + dx * bend, X + dx, Y + dy); g.stroke(); } }
// 16 greyscale pattern tiles multiplied with vertex colour (196 = neutral)
function tileData() {
  const S = 64, L = [], mk = (f, base = 196) => { const { c, g } = makeCanvas(S), r = makeRng(L.length * 91 + 5); g.fillStyle = G(base); g.fillRect(0, 0, S, S); const st = (n, lo, hi, len, w, ang, spread = 0.3, a = 0.55, bend = 0.3) => { for (let i = 0; i < n; i++) stroke(g, S, r() * S, r() * S, len * r.range(0.6, 1.3), w * r.range(0.6, 1.3), ang + r.range(-spread, spread), G(r.range(lo, hi), a), r.range(-bend, bend)); }; f(g, r, st); L.push(g.getImageData(0, 0, S, S).data); };
  const V = Math.PI / 2; const crack = (g, r, n, v) => { for (let i = 0; i < n; i++) { let x = r() * S, y = r() * S, a = r() * 6.28; for (let k = 0; k < 6; k++) { stroke(g, S, x, y, 7, 1.1, a, G(v, 0.6)); x += Math.cos(a) * 6; y += Math.sin(a) * 6; a += r.range(-0.8, 0.8); } } };
  mk((g, r, st) => { st(60, 176, 216, 18, 7, 0.4, 0.6); }); // plain
  mk((g, r, st) => { st(70, 150, 224, 26, 4, V, 0.12); st(26, 104, 130, 20, 1.6, V, 0.15, 0.8); st(12, 226, 240, 14, 1.4, V, 0.1, 0.6); }); // bark
  mk((g, r, st) => { st(80, 150, 190, 9, 6, 0.6, 1.2); st(70, 200, 240, 8, 3.5, 0.5, 0.9, 0.6, 0.6); }); // leaf
  mk((g, r, st) => { st(60, 170, 218, 20, 8, 0.2, 0.5, 0.45); crack(g, r, 4, 122); st(12, 222, 236, 12, 2, 0.3, 0.4, 0.5); }); // stone
  mk((g, r, st) => { for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) { const X = x * 32 + (y % 2) * 16, v = r.range(170, 214); g.fillStyle = G(v); g.fillRect(X + 1, y * 16 + 1, 30, 14); } st(40, 160, 222, 14, 5, 0.1, 0.3, 0.3); for (let y = 0; y < 4; y++) { stroke(g, S, 32, y * 16, 64, 1.8, 0, G(112, 0.85), 0.01); for (let x = 0; x < 2; x++) stroke(g, S, x * 32 + (y % 2) * 16, y * 16 + 8, 13, 1.8, V, G(112, 0.85), 0.05); } }); // brick
  mk((g, r, st) => { for (let i = 0; i < 4; i++) { g.fillStyle = G(r.range(172, 208)); g.fillRect(i * 16, 0, 16, 64); } st(50, 150, 222, 30, 2.2, V, 0.05, 0.5); for (let i = 0; i < 4; i++) stroke(g, S, i * 16, 32, 64, 2, V, G(96, 0.85), 0.01); }); // wood
  mk((g, r, st) => { st(40, 186, 226, 30, 6, 0.15, 0.15, 0.5); }); // metal
  mk((g, r, st) => { st(60, 176, 214, 34, 5, 0, 0.1, 0.45); st(16, 150, 168, 30, 1.8, 0, 0.08, 0.6); }); // sand
  mk((g, r, st) => { st(40, 200, 230, 20, 5, 0, 0.1); st(16, 60, 90, 10, 2.4, 0, 0.1, 0.85); }); // birch
  mk((g, r, st) => { st(50, 170, 220, 28, 6, V, 0.18, 0.45); st(10, 130, 150, 24, 1.8, V, 0.2, 0.6); }); // cloth
  mk((g, r, st) => { st(40, 184, 226, 18, 6, 0.8, 0.6); crack(g, r, 2, 146); }); // bone
  mk((g, r, st) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { const X = x * 12.8 + (y % 2) * 6.4, v = r.range(166, 218); g.fillStyle = G(v); g.fillRect(X + 0.6, y * 16, 11.6, 15); stroke(g, S, X + 6.4, y * 16 + 15, 11, 2.2, 0, G(112, 0.8), 0.3); } }); // slates
  mk((g, r, st) => { st(40, 176, 214, 24, 6, 0, 0.2, 0.45); for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { const X = x * 12.8 + 6, Y = y * 16 + 8, k = (x * 3 + y * 5) % 4; stroke(g, S, X, Y, 9, 1.7, k * 0.8, G(116, 0.8), 0.6); stroke(g, S, X + 1, Y + 2, 5, 1.7, k * 0.8 + 1.5, G(116, 0.8)); } for (let y = 0; y < 4; y++) stroke(g, S, 32, y * 16, 64, 1.5, 0, G(124, 0.8), 0.01); }); // carved
  mk((g, r, st) => { for (let x = 0; x < 8; x++) { stroke(g, S, x * 8, 32, 64, 5, V, G(222, 0.7), 0.01); stroke(g, S, x * 8 + 4, 32, 64, 2.4, V, G(130, 0.7), 0.01); } }); // ribs
  mk((g, r, st) => { g.fillStyle = G(134); g.fillRect(0, 0, S, S); let y = 0; for (const h of [17, 14, 18, 15]) { let x = r() * 20; const x0 = x; while (x < x0 + S - 8) { const w = Math.min(r.range(14, 26), x0 + S - x), v = r.range(176, 214); for (const ox of [-S, 0]) { g.fillStyle = G(v); g.fillRect(x + ox + 0.8, y + 0.8, w - 1.6, h - 1.6); g.fillStyle = G(v + 16, 0.6); g.fillRect(x + ox + 1, y + 1, w - 3, 2); } x += w; } y += h; } for (let i = 0; i < 14; i++) stroke(g, S, r() * S, r() * S, 16, 6, 0.4, G(r.range(160, 216), 0.25)); }); // cobble
  mk((g, r, st) => { st(40, 120, 160, 20, 6, 0.4, 0.5); for (let i = 0; i < 9; i++) { const x = r() * S, y = r() * S; stroke(g, S, x, y, 13, 2.6, r() * 6, G(255, 0.95), 0.6); } }); // rune
  const out = new Uint8Array(S * S * 4 * L.length); L.forEach((d, i) => out.set(d, i * S * S * 4)); return [S, out, L.length];
}
let tiles = null; // kept for the page's lifetime (256KB), shared by every stage
export const tileArray = () => { if (!tiles) { const [S, d, n] = tileData(); tiles = arrayTex(S, d, n, false); } return tiles; };
// Terrain layers: base, alt, path, rock, shore. rgb = colour, alpha = soft height noise that breaks up the blends
export function terrainArray(B) {
  const S = 128, K = 2, N = S * K, L = [], hx = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rgba = (h, a) => { const c = hx(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
  const lat = (n, r) => Float32Array.from({ length: n * n }, () => r()), vn = (g, n, x, y) => { const X = x / S * n, Y = y / S * n, i = X | 0, j = Y | 0; let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = g[j % n * n + i % n], b = g[j % n * n + (i + 1) % n], c = g[(j + 1) % n * n + i % n], d = g[(j + 1) % n * n + (i + 1) % n]; return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; };
  const mk = (cols, seed, f) => { const { c, g } = makeCanvas(N), r = makeRng(seed); g.scale(K, K); g.fillStyle = cols[0]; g.fillRect(0, 0, S, S); const st = (n, k, len, w, ang, spread, a = 0.35, bend = 0.4) => { for (let i = 0; i < n; i++) stroke(g, S, r() * S, r() * S, len * r.range(0.6, 1.4), w * r.range(0.6, 1.4), ang + r.range(-spread, spread), rgba(cols[k ?? r.int(0, 3)], a), r.range(-bend, bend)); }; f(st, r, g, cols); st(260, null, 7, 1.1, 0.6, 1.5, 0.3); st(200, null, 4, 0.7, 0.9, 1.5, 0.4); const im = g.getImageData(0, 0, N, N).data, A = lat(6, r), C = lat(15, r), E = lat(34, r); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / K, Y = y / K; im[(y * N + x) * 4 + 3] = 1 + 253 * (vn(A, 6, X, Y) * 0.5 + vn(C, 15, X, Y) * 0.32 + vn(E, 34, X, Y) * 0.18); } L.push(im); };
  const V = Math.PI / 2, desert = B.key === 'scorchlands', grim = B.key === 'grimspire';
  mk(B.ground, 11, (st) => { st(70, null, 34, 16, desert ? 0.1 : 0.7, desert ? 0.2 : 1.4, 0.3); desert ? st(26, 3, 50, 2.2, 0.05, 0.12, 0.4, 0.15) : (st(90, 3, 9, 1.6, V, 0.5, 0.4), st(70, 2, 9, 1.6, V, 0.5, 0.4)); });
  mk(B.alt, 12, (st) => { st(70, null, 26, 14, 0.5, 1.4, 0.3); st(120, 3, 11, 1.8, V, 0.45, 0.4); st(80, 2, 10, 1.6, V, 0.45, 0.4); });
  mk(B.path, 13, (st, r, g, c) => { if (grim) { st(80, 1, 30, 14, 0.2, 0.8, 0.4); let y = 0; for (const h of [18, 14, 20, 16, 19, 15, 26]) { let x = r() * 30; const x0 = x; while (x < x0 + S - 12) { const w = Math.min(r.range(18, 36), x0 + S - x); for (const ox of [-S, 0]) { g.fillStyle = rgba(c[r.int(0, 2)], 0.55); g.fillRect(x + ox + 1, y + 1, w - 2, h - 2); g.fillStyle = rgba(c[3], 0.75); g.fillRect(x + ox + w - 1, y, 1.8, h); } x += w; } g.fillStyle = rgba(c[3], 0.75); g.fillRect(0, y + h - 1, S, 1.8); y += h; } st(60, null, 26, 9, 0.4, 1.2, 0.2); st(12, 3, 24, 1.4, 0.8, 1.4, 0.45); } else { st(80, null, 30, 13, 0.2, 0.8, 0.3); for (let i = 0; i < 40; i++) { const x = r() * S, y = r() * S, w = r.range(2, 5); stroke(g, S, x, y + 1, w * 0.6, w, 0, rgba(c[3], 0.6)); stroke(g, S, x, y, w * 0.6, w * 0.8, 0, rgba(c[2], 0.7)); } } });
  mk(B.rock, 14, (st, r, g, c) => { if (B.strata) { let y = 0; while (y < S) { const h = r.range(6, 17); for (let k = 0; k < 3; k++) stroke(g, S, r() * S, y + h * (k + 0.5) / 3, S, h / 2.2, 0, rgba(r.pick(c), 0.7), r.range(-0.03, 0.03)); stroke(g, S, 64, y, S, 1.8, 0, rgba(c[3], 0.6), 0.02); y += h; } st(40, null, 30, 5, 0, 0.12, 0.3); } else { st(60, null, 30, 18, 1.1, 0.5, 0.4); st(40, 3, 24, 2, 1.15, 0.5, 0.3); st(26, 2, 26, 3.5, 1.1, 0.4, 0.4); st(16, 3, 22, 1.3, 0.1, 0.3, 0.25); } });
  mk(B.shore, 15, (st) => { st(80, null, 34, 14, 0.1, 0.5, 0.35); st(40, 2, 26, 2, 0.05, 0.2, 0.4); });
  const data = new Uint8Array(N * N * 4 * L.length); L.forEach((im, i) => data.set(im, i * N * N * 4)); return arrayTex(N, data, L.length, true);
}
// slow cloud shadows over everything that stands still; sunlight only, so shade keeps its colour
const CLOUD = `float cloud(vec2 p){ p = p * .021 + uT * vec2(.012, .007); vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1), vec2(127.1, 311.7)))) * 43758.5); return smoothstep(.28, .62, mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y)); }`, SHADE = `\nreflectedLight.directDiffuse *= mix(.62, 1.12, cloud(vCw));`;
const MIST = `\n#ifdef USE_FOG\n{ float mk = smoothstep(uMist.x, uMist.x - uMist.y, vWy) * smoothstep(10.0, 64.0, vFogDepth) * uMist.z; gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, mk); }\n#endif`;
// U: shared uniforms {uT, uPl}
export function propMaterial(U, { grass = false, fade = [1e5, 1e6], see = true } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: grass ? THREE.DoubleSide : THREE.FrontSide }); const u = { uTiles: { value: tileArray() }, uFade: { value: new THREE.Vector2(...fade) }, uMist: U.uMist, uT: U.uT, uPl: U.uPl };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aData; varying vec2 vTuv, vCw; varying vec3 vFo; flat varying float vTile; varying float vGlow, vWy; uniform float uT; uniform vec3 uPl; uniform vec2 uFade;`)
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
vWy = mvPosition.y; vCw = mvPosition.xz; mvPosition = viewMatrix * mvPosition; vFo = (viewMatrix * vec4(uPl.x, uPl.y + 1.0, uPl.z, 1.0)).xyz;
gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uTiles; varying vec2 vTuv, vCw; varying vec3 vFo; flat varying float vTile; varying float vGlow, vWy; uniform vec3 uMist; uniform float uT;
${CLOUD}`)
      .replace('#include <clipping_planes_fragment>', see ? `#include <clipping_planes_fragment>
{ vec3 P = -vViewPosition; float t = dot(P, vFo) / dot(vFo, vFo); if (t < 0.9) { float r = length(P - vFo * t); float lim = min(0.35 + 1.35 * max(t, 0.0), 0.6 + 0.25 * (1.0 - t) * length(vFo)); if (r < lim * 0.75 || (r < lim && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5)) discard; } }` : '#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= texture(uTiles, vec3(vTuv, floor(vTile + 0.5))).rgb * 1.3;`)
      .replace('#include <normal_fragment_begin>', grass ? 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' : '#include <normal_fragment_begin>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + SHADE).replace('#include <fog_fragment>', '#include <fog_fragment>' + MIST + (grass ? '\ngl_FragColor.a = 0.0; // tells the ink pass to leave grass alone' : '')); };
  m.defines = { USE_UV: '' }; m.customProgramCacheKey = () => 'wprop' + grass + see; return m;
}
export function terrainMaterial(tex, B, U) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => { s.uniforms.uL = { value: tex }; s.uniforms.uMist = U.uMist; s.uniforms.uT = U.uT;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSplat; varying vec4 vS; varying vec3 vWp; varying float vWy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aSplat; vWp = position; vWy = position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uL; uniform vec3 uMist; uniform float uT; varying vec4 vS; varying vec3 vWp; varying float vWy;
${CLOUD}`)
      .replace('#include <color_fragment>', `
vec3 fn = normalize(cross(dFdx(vWp), dFdy(vWp))); vec2 g = vWp.xz * 0.16, g2 = mat2(0.8, 0.6, -0.6, 0.8) * vWp.xz * 0.053; vec4 q; float k;
vec4 t = texture(uL, vec3(g, 0.0)), t2 = texture(uL, vec3(g2, 0.0)); vec3 col = mix(t.rgb, t2.rgb, 0.4); float n = mix(t.a, t2.a, 0.45) - 0.5, h0, kp; const vec3 LU = vec3(.4, .45, .15);
q = texture(uL, vec3(g, 1.0)); k = smoothstep(0.38, 0.62, vS.x + n * 0.9); col = mix(col, q.rgb, k);
q = texture(uL, vec3(g, 4.0)); k = smoothstep(0.38, 0.62, vS.w + n * 0.7); col = mix(col, q.rgb, k);
q = texture(uL, vec3(g, 2.0)); k = smoothstep(0.4, 0.6, vS.y + n * 0.65); kp = k; h0 = mix(dot(t.rgb, LU), dot(q.rgb, LU), k); col = mix(col, q.rgb, k) * (1.0 - 0.16 * k * (1.0 - k) * 4.0);
vec2 rg = abs(fn.x) > abs(fn.z) ? vWp.zy * 0.14 : vWp.xy * 0.14; ${B.strata ? 'rg.y += sin(vWp.x * 0.11) * 0.09 + sin(vWp.z * 0.09) * 0.09;' : ''}
q = texture(uL, vec3(rg, 3.0)); float rk = smoothstep(0.4, 0.62, vS.z + n * 0.5 + (1.0 - abs(fn.y) - 0.35) * 0.5); col = mix(col, q.rgb, rk) * (1.0 - 0.2 * rk * (1.0 - rk) * 4.0);
diffuseColor.rgb = col * vColor.rgb;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec3 ff = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); normal = normalize(mix(normal, ff, 0.12 + 0.7 * rk));
// relief from the painted texture, fading out with distance
float bf = 3.2 * (1. - rk) * (1. - smoothstep(16., 50., length(vViewPosition))); if (bf > .01) { vec2 e = vec2(.007, 0.); float hx = mix(dot(texture(uL, vec3(g + e.xy, 0.)).rgb, LU), dot(texture(uL, vec3(g + e.xy, 2.)).rgb, LU), kp), hz = mix(dot(texture(uL, vec3(g + e.yx, 0.)).rgb, LU), dot(texture(uL, vec3(g + e.yx, 2.)).rgb, LU), kp); normal = normalize(normal - mat3(viewMatrix) * vec3(hx - h0, 0., hz - h0) * bf); } }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>' + SHADE.replace('vCw', 'vWp.xz')).replace('#include <fog_fragment>', '#include <fog_fragment>' + MIST); };
  m.customProgramCacheKey = () => 'wterr' + B.key; return m;
}
