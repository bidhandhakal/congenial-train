// Portraits: rendered once with the game renderer into a small multisampled target, cached as data URLs.
import * as THREE from 'three';
import { buildCharacter } from './character.js';
import { buildBoss } from './bosses.js';
import { buildEnemyBatch, ENEMY_BUILDERS } from './enemies.js';
import { buildWeapon, pickup } from './models.js';
const S = 128, cache = new Map(); let scene, cam, rt, buf, cv, cx, holder;
function setup() {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(24, 1, 0.05, 80); holder = new THREE.Group(); scene.add(holder);
  const key = new THREE.DirectionalLight(0xfff2dc, 2.5), rim = new THREE.DirectionalLight(0x9fd0ff, 2.2), fill = new THREE.HemisphereLight(0xffffff, 0x8a78b0, 1.45); key.position.set(2.5, 3.2, 4); rim.position.set(-3, 2.5, -3.5); scene.add(key, rim, fill);
  rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }); buf = new Uint8Array(S * S * 4); cv = document.createElement('canvas'); cv.width = cv.height = S; cx = cv.getContext('2d');
}
const lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const v = i / 255; lut[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
const FRAME = { // [yaw, pitch, look y (fraction of height), visible size (fraction)] for busts
  character: [0.42, 0.1], boss: [0.45, 0.02], enemy: [0.5, 0.14], weapon: [0.55, 0.1], pickup: [0.45, 0.2] };
const HEAD = { grubb: [1.2, 1.6], cappo: [1.18, 1.45], toasty: [1.0, 1.35], wizzo: [1.08, 1.68], jangles: [1.42, 1.15], chonk: [1.2, 1.25], shrimpu: [1.13, 1.3], quack: [1.1, 1.3], gertrude: [0.98, 1.15], sirloin: [1.14, 1.5] };
const BOSSF = { stumpking: [4.75, 5.2], pharaoh: [5.1, 4.8], unbonkable: [6.6, 6.0] };
function render(renderer, kind, id) {
  if (!scene) setup(); let obj, dispose, look = new THREE.Vector3(), size = 1; const [yaw, pitch] = FRAME[kind] || FRAME.weapon;
  if (kind === 'character') { const c = buildCharacter(id); for (let i = 0; i < 40; i++) c.update(1 / 30, { speed: 0, grounded: true, pose: 'portrait' }); obj = c.group; const h = HEAD[id] || [1.1, 1.3]; look.set(0, h[0], 0); size = h[1]; dispose = () => c.dispose(); }
  else if (kind === 'boss') { const b = buildBoss(id); for (let i = 0; i < 50; i++) b.update(1 / 30, { speed: 0, phase: 0 }); obj = b.group; const h = BOSSF[id] || [4, 5]; look.set(0, h[0], 0); size = h[1]; dispose = () => b.dispose(); }
  else if (kind === 'enemy') { if (!ENEMY_BUILDERS[id]) return ''; const b = buildEnemyBatch(id, 1); b.set(0, 0, 0, 0, 0, 1, 0.12, 0, 0); b.commit(1); obj = b.object; const g = obj.geometry; g.computeBoundingBox(); const bb = g.boundingBox, hov = ENEMY_BUILDERS[id].hover?.[0] || 0, sz = bb.getSize(new THREE.Vector3()); bb.getCenter(look); look.y += hov; size = Math.max(sz.y, sz.x * 0.86, sz.z * 0.7) * 1.12; dispose = () => b.dispose(); }
  else { let g; if (kind === 'pickup') { const p = pickup(id); obj = new THREE.Mesh(p.geometry, p.material); g = p.geometry; } else { obj = buildWeapon(id); g = obj.children[0].geometry; obj.rotation.z = ['bat', 'sword', 'katana', 'axe', 'firestaff', 'bone', 'lightning'].includes(id) ? -0.75 : 0; } g.computeBoundingSphere(); look.copy(g.boundingSphere.center).applyEuler(obj.rotation); size = g.boundingSphere.radius * (['bat', 'sword', 'katana', 'axe', 'firestaff', 'bone', 'lightning'].includes(id) ? 1.78 : 2.08); }
  holder.add(obj); const d = size / 2 / Math.tan(cam.fov * Math.PI / 360); cam.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * d, look.y + Math.sin(pitch) * d, look.z + Math.cos(yaw) * Math.cos(pitch) * d); cam.far = d * 3; cam.near = d * 0.1; cam.lookAt(look); cam.updateProjectionMatrix();
  const prev = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate, tm = renderer.toneMapping, xr = renderer.xr.enabled; renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false; renderer.toneMapping = THREE.NoToneMapping;
  let url = ''; try { renderer.setClearColor(0x000000, 0); renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
    const im = cx.createImageData(S, S), o = im.data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, j = (y * S + x) * 4, a = buf[i + 3]; const k = a ? 255 / a : 0; o[j] = lut[Math.min(255, buf[i] * k) | 0]; o[j + 1] = lut[Math.min(255, buf[i + 1] * k) | 0]; o[j + 2] = lut[Math.min(255, buf[i + 2] * k) | 0]; o[j + 3] = a; } cx.putImageData(im, 0, 0); url = cv.toDataURL();
  } catch (e) { console.error('[portrait]', kind, id, e); }
  renderer.setRenderTarget(prev); renderer.setClearColor(cc, ca); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh; renderer.toneMapping = tm; renderer.xr.enabled = xr; holder.remove(obj); dispose?.(); return url;
}
export function portrait(renderer, kind, id) { const k = kind + ':' + id; let u = cache.get(k); if (u === undefined) { u = render(renderer, kind, id); cache.set(k, u); } return u; }
