// Portraits: rendered once with the game renderer into a small multisampled target, cached as data URLs.
import * as THREE from 'three';
import { buildCharacter } from './character.js';
import { buildBoss } from './bosses.js';
import { buildEnemyBatch, ENEMY_BUILDERS } from './enemies.js';
import { buildWeapon, pickup } from './models.js';
import { CHARACTERS } from '../data/ids.js';
// Shot at 2x in low-key light, painted and inked like the game itself, then scaled down on a canvas.
const S = 384, OUT = 192, cache = new Map(); let scene, cam, rt, rp, ro, buf, cv, cx, cs, sx, holder, quad, qs, qc, mP, mI;
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const PAINT = `varying vec2 v; uniform sampler2D t; uniform float px;
void sec(vec2 a, vec2 b, inout vec4 best, inout float mv){ vec4 m = vec4(0.), s = vec4(0.); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec4 c = min(texture2D(t, v + (a * float(i) + b * float(j)) * px * .8), vec4(4.)); m += c; s += c * c; } m /= 16.; s = abs(s / 16. - m * m); float q = dot(s, vec4(1.)); if (q < mv) { mv = q; best = m; } }
void main(){ vec4 c = vec4(0.); float mv = 1e9; sec(vec2(1,0), vec2(0,1), c, mv); sec(vec2(-1,0), vec2(0,1), c, mv); sec(vec2(1,0), vec2(0,-1), c, mv); sec(vec2(-1,0), vec2(0,-1), c, mv); gl_FragColor = c; }`;
const INK = `varying vec2 v; uniform sampler2D t, d; uniform float px, near, far, size;
float lin(vec2 u){ float z = texture2D(d, u).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
void main(){ vec4 p = texture2D(t, v); vec3 c = p.rgb / max(p.a, .02); float z = min(lin(v), far), o = px * 2.1, lap = 0., cov = p.a;
  for (int i = 0; i < 4; i++) { vec2 e = (i < 2 ? vec2(o, 0.) : vec2(0., o)) * (i == 0 || i == 2 ? 1. : -1.); lap += min(lin(v + e), far) - z; cov = max(cov, max(texture2D(t, v + e * 1.25).a, texture2D(t, v + (e + e.yx) * .8).a)); }
  float line = smoothstep(.055, .16, lap / size); float L = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(L), c, .74)); c *= mix(vec3(.72, .78, 1.), vec3(1.1, .98, .82), smoothstep(.02, .5, L)) * 1.45; c = c * (1. + c * .12) / (1. + c * .55); c = pow(c, vec3(1.08)); L = dot(c, vec3(.2126, .7152, .0722));
  float h = sin((v.x + v.y) / px * .62) * .5 + .5; c *= 1. - .4 * (1. - smoothstep(.01, .07, L)) * smoothstep(.55, .9, h);
  float edge = 1. - smoothstep(.5, .95, p.a); c = mix(c, vec3(.006, .005, .01), max(line, edge) * .95);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0001)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c)); gl_FragColor = vec4(c, smoothstep(.02, .6, cov)); }`;
function setup() {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.05, 80); holder = new THREE.Group(); scene.add(holder);
  // one hard key from high on his left, a bone rim from behind, almost nothing in the shadows
  const key = new THREE.DirectionalLight(0xffe2b8, 3.7), rim = new THREE.DirectionalLight(0xd8e4ff, 3.2), fill = new THREE.HemisphereLight(0x9aa6c0, 0x4a2a1c, 0.75); key.position.set(3.6, 4.2, 2.6); rim.position.set(-3.6, 2.2, -2.8); scene.add(key, rim, fill);
  const T = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  rt = new THREE.WebGLRenderTarget(S, S, { ...T, depthTexture: new THREE.DepthTexture(S, S, THREE.UnsignedIntType) }); rp = new THREE.WebGLRenderTarget(S, S, { ...T, depthBuffer: false }); ro = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false });
  const M = (f, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); mP = M(PAINT, { t: { value: rt.texture }, px: { value: 1 / S } }); mI = M(INK, { t: { value: rp.texture }, d: { value: rt.depthTexture }, px: { value: 1 / S }, near: { value: 1 }, far: { value: 10 }, size: { value: 1 } });
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mP); quad.frustumCulled = false; qs = new THREE.Scene(); qs.add(quad); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  buf = new Uint8Array(S * S * 4); cs = document.createElement('canvas'); cs.width = cs.height = S; sx = cs.getContext('2d'); cv = document.createElement('canvas'); cv.width = cv.height = OUT; cx = cv.getContext('2d'); cx.imageSmoothingQuality = 'high';
}
const FRAME = { figure: [0.62, 0.12], // [yaw, pitch, look y (fraction of height), visible size (fraction)] for busts
  character: [0.42, 0.1], boss: [0.45, 0.02], enemy: [0.5, 0.14], weapon: [0.55, 0.1], pickup: [0.45, 0.2] };
const HEAD = { grubb: [1.2, 1.6], cappo: [1.18, 1.45], toasty: [1.0, 1.35], wizzo: [1.08, 1.68], jangles: [1.42, 1.15], chonk: [1.2, 1.25], shrimpu: [1.13, 1.3], quack: [1.1, 1.3], gertrude: [0.98, 1.15], sirloin: [1.14, 1.5] };
const BOSSF = { stumpking: [4.75, 5.2], pharaoh: [5.1, 4.8], unbonkable: [6.6, 6.0] };
function render(renderer, kind, id) {
  if (!scene) setup(); let obj, dispose, look = new THREE.Vector3(), size = 1; const [yaw, pitch] = FRAME[kind] || FRAME.weapon;
  if (kind === 'figure') { const c = buildCharacter(id), w = CHARACTERS[id]?.weapon; if (w && c.hand) c.hand.add(buildWeapon(w)); for (let i = 0; i < 20; i++) c.update(1 / 30, { speed: 0, grounded: true }); obj = c.group; look.set(0, 1.1, 0); size = 2.7; dispose = () => c.dispose(); } // head to toe, for the pictures on the cards
  else if (kind === 'character') { const c = buildCharacter(id); for (let i = 0; i < 40; i++) c.update(1 / 30, { speed: 0, grounded: true, pose: 'portrait' }); obj = c.group; const h = HEAD[id] || [1.1, 1.3]; look.set(0, h[0], 0); size = h[1]; dispose = () => c.dispose(); }
  else if (kind === 'boss') { const b = buildBoss(id); for (let i = 0; i < 50; i++) b.update(1 / 30, { speed: 0, phase: 0 }); obj = b.group; const h = BOSSF[id] || [4, 5]; look.set(0, h[0], 0); size = h[1]; dispose = () => b.dispose(); }
  else if (kind === 'enemy') { if (!ENEMY_BUILDERS[id]) return ''; const b = buildEnemyBatch(id, 1); b.set(0, 0, 0, 0, 0, 1, 0.12, 0, 0); b.commit(1); obj = b.object; const g = obj.geometry; g.computeBoundingBox(); const bb = g.boundingBox, hov = ENEMY_BUILDERS[id].hover?.[0] || 0, sz = bb.getSize(new THREE.Vector3()); bb.getCenter(look); look.y += hov; size = Math.max(sz.y, sz.x * 0.86, sz.z * 0.7) * 1.12; dispose = () => b.dispose(); }
  else { let g; if (kind === 'pickup') { const p = pickup(id); obj = new THREE.Mesh(p.geometry, p.material); g = p.geometry; } else { obj = buildWeapon(id); g = obj.children[0].geometry; obj.rotation.z = ['bat', 'sword', 'katana', 'axe', 'firestaff', 'bone', 'lightning'].includes(id) ? -0.75 : 0; } g.computeBoundingSphere(); look.copy(g.boundingSphere.center).applyEuler(obj.rotation); size = g.boundingSphere.radius * (['bat', 'sword', 'katana', 'axe', 'firestaff', 'bone', 'lightning'].includes(id) ? 1.78 : 2.08); }
  holder.add(obj); const d = size / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * Math.cos(pitch) * d); cam.far = d + size * 1.6; cam.near = Math.max(d * 0.1, d - size * 1.6); cam.lookAt(look); cam.updateProjectionMatrix();
  const prev = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping, xr = renderer.xr.enabled; renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping;
  let url = ''; try { renderer.setClearColor(0x000000, 0); renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); mI.uniforms.near.value = cam.near; mI.uniforms.far.value = cam.far; mI.uniforms.size.value = size;
    quad.material = mP; renderer.setRenderTarget(rp); renderer.render(qs, qc); quad.material = mI; renderer.setRenderTarget(ro); renderer.render(qs, qc); renderer.readRenderTargetPixels(ro, 0, 0, S, S, buf);
    const im = sx.createImageData(S, S), row = S * 4; for (let y = 0; y < S; y++) im.data.set(buf.subarray((S - 1 - y) * row, (S - y) * row), y * row); sx.putImageData(im, 0, 0); cx.clearRect(0, 0, OUT, OUT); cx.drawImage(cs, 0, 0, OUT, OUT); url = cv.toDataURL();
  } catch (e) { console.error('[portrait]', kind, id, e); }
  renderer.setRenderTarget(prev); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh; renderer.toneMapping = tm; renderer.xr.enabled = xr; holder.remove(obj); dispose?.(); return url;
}
export function portrait(renderer, kind, id) { const k = kind + ':' + id; let u = cache.get(k); if (u === undefined) { u = render(renderer, kind, id); cache.set(k, u); } return u; }
