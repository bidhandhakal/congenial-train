// One Lambert-based material for everything: vertex colour + painted atlas + glow map + rim + flash.
// ENEMY variant animates limbs, wind-ups and affix parts on the GPU.
import * as THREE from 'three';
import { atlasTexture, glowTexture } from './atlas.js';
export const shared = { uTime: { value: 0 } };
// iC: wind (-1..1), affix bit mask. aPivot.w: affix part id (0 = body) + .5 when the part flares during a wind-up.
const DEPTH_ONLY_PARS = /* glsl */`
attribute vec4 aPivot; attribute vec4 aSwing; attribute vec4 aWave; attribute vec4 aWind; attribute vec4 iA; attribute vec4 iB; attribute vec2 iC;
uniform vec4 uMove; // walk freq, bob height, roll, lean
uniform vec4 uHover; // hover height, hover amp, hover freq, wave freq
uniform vec4 uRear; // wind-up: lean back, sink, stretch, tremble
uniform float uTime;
float artBit(float m, float b){ return step(1., mod(floor(m / b + .001), 2.)); }
vec3 artRot(vec3 v, vec3 a){ vec3 s = sin(a), c = cos(a); v = vec3(v.x, v.y*c.x - v.z*s.x, v.y*s.x + v.z*c.x); v = vec3(v.x*c.y + v.z*s.y, v.y, -v.x*s.y + v.z*c.y); return vec3(v.x*c.z - v.y*s.z, v.x*s.z + v.y*c.z, v.z); }
vec3 artAng(float ph){ float w = iC.x; return aSwing.xyz * sin(ph * uMove.x * aWave.x + aSwing.w) * (1. - .75 * abs(w)) + aWind.xyz * (w > 0. ? w : w * .7); }
vec3 artBody(float ph){ float s = sin(ph * uMove.x) * (1. - max(0., iC.x)); return vec3(uMove.w * (1. + artBit(iC.y, 1.)) + 0.05 * abs(s) * step(0.001, uMove.y) - uRear.x * iC.x, 0., uMove.z * s) * aWave.w; }
vec3 artYaw(vec3 v){ float s = sin(iA.w), c = cos(iA.w); return vec3(v.x*c + v.z*s, v.y, -v.x*s + v.z*c); }
vec3 artPos(vec3 p){
  // eyes and coals swell with distance so a stare still reads at 25 m
  p += normal * step(.4, fract(aPivot.w + .01)) * (max(0., iC.x) * .022 + clamp(distance(cameraPosition, iA.xyz) - 4., 0., 24.) * .0045 / max(iB.x, .4));
  float ph = iB.y, w = ph * uMove.x, wd = iC.x, part = floor(aPivot.w + .01);
  if (part > .5 && artBit(iC.y, exp2(part - 1.)) < .5) return vec3(0., -900., 0.);
  if (part > 5.5 && part < 6.5) { float a = uTime * 1.6; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; p.y += .08 * sin(uTime * 3. + p.x * 4.); }
  if (part > 4.5 && part < 5.5) { float a = -uTime * 2.4; p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz; }
  if (part > 1.5 && part < 2.5) p = aPivot.xyz + (p - aPivot.xyz) * (1. + .22 * sin(uTime * 7. + aPivot.x * 9.));
  if (part < 1.5 || part > 2.5) { vec3 q = p - aPivot.xyz; q *= 1. + aWind.w * max(0., wd); p = artRot(q, artAng(ph)) + aPivot.xyz; }
  if (artBit(iC.y, 4.) > .5 && part < .5) p.x += sign(p.x) * smoothstep(0., .02, abs(p.x)) * (.035 + .02 * sin(uTime * 5.)) * (1. + p.y);
  p.y += aWave.y * max(0., -cos(w * aWave.x + aSwing.w)) * (1. - max(0., wd));
  p.x += aWave.z * sin(ph * uHover.w + p.y * 4.5); p.z += aWave.z * cos(ph * uHover.w * .8 + p.y * 3.7 + p.x * 3.);
  p.xz += uRear.w * max(0., wd) * wd * sin(uTime * vec2(61., 47.) + iB.y) * min(1., p.y);
  p = artRot(p, artBody(ph)); p.y += aWave.w * uMove.y * abs(sin(w)) * (1. - max(0., wd)) + uHover.x + uHover.y * sin(ph * uHover.z);
  p.y *= 1. + uRear.z * wd; p.y -= uRear.y * max(0., wd) * aWave.w * step(.2, p.y); p.z -= wd * .12 * aWave.w * p.y;
  float q = iB.z * .16; p *= vec3(1. + q, 1. - q * 1.3, 1. + q) * iB.x;
  p = artYaw(p) + iA.xyz;
  // ...and slide along the view ray, out of hoods and sockets, but only while he faces you
  if (fract(aPivot.w + .01) > .4) { vec3 v = cameraPosition - p; float d = length(v); v /= d; p += v * min(.3, d * .022) * smoothstep(.1, .5, dot(v.xz, vec2(sin(iA.w), cos(iA.w)))) * step(d, 80.); }
  return p;
}
vec3 artNor(vec3 n){ return artYaw(artRot(artRot(n, artAng(iB.y)), artBody(iB.y))); }
`;
const PARS_V = /* glsl */`
attribute vec2 aUv; attribute vec4 aCol; varying vec2 vAUv; varying vec4 vACol;
#ifdef ART_ENEMY
varying vec4 vInst; varying vec4 vInst2; varying vec3 vLoc;
#endif
`;
const PARS_F = /* glsl */`
uniform sampler2D tAtlas, tGlow; uniform float uFlash; uniform vec3 uFlashColor; uniform float uRim; uniform vec3 uRimC; uniform float uFill; uniform float uGlowMul; uniform vec4 uTint; uniform float uWeak; uniform float uTime;
varying vec2 vAUv; varying vec4 vACol;
#ifdef ART_ENEMY
varying vec4 vInst; varying vec4 vInst2; varying vec3 vLoc;
float artBit(float m, float b){ return step(1., mod(floor(m / b + .001), 2.)); }
#endif
// the ink pass greys everything; embers go in over-saturated so they come out red-orange, not pink
vec3 artHot(vec3 c){ return c - vec3(0., .085, .22) * c.r * clamp((c.r - 1.7 * max(c.g, c.b)) / max(c.r, .001), 0., 1.); }
float artB2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float artBayer(vec2 p){ return artB2(p * .5) * .25 + artB2(p) + .03; }
`;
const ALBEDO = /* glsl */`
  vec4 atx = texture2D(tAtlas, vAUv); float aLv = floor(vACol.a * .5 + .005), aGlow = max(0., vACol.a - aLv * 2.), aWk = step(7.5, aLv); aLv *= 1. - aWk; if (aLv > .5 && artBayer(gl_FragCoord.xy) > 1. - aLv * .125) discard;
  aGlow = max(aGlow, texture2D(tGlow, vAUv).r);
  vec3 aTx = atx.rgb / max(atx.a, .004); aTx = aTx * (aTx * (aTx * .305306 + .682171) + .012523);
  vec3 aAlb = mix(vACol.rgb, aTx, atx.a);
#ifdef ART_ENEMY
  float st = floor(vInst.z + .5), wnd = max(0., vInst2.x), afx = vInst2.y, flare = step(.4, fract(vInst.w + .01)) * wnd, hot = 0.; vec3 aEm = vec3(0.);
  if (st > 0.5 && st < 3.5) {
    float pul = .5 + .5 * sin(uTime * 9. + vInst.x * 3.);
    if (st < 1.5) { aAlb = mix(aAlb, vec3(.9, .3, .06), .4); aGlow = max(aGlow, .3 + .25 * pul); }
    else if (st < 2.5) { float l = dot(aAlb, vec3(.35, .5, .15)); aAlb = mix(aAlb, vec3(.45, .75, .95) * (.35 + l * 1.3), .82); aGlow = max(aGlow, .22); }
    else { aAlb = mix(aAlb, vec3(.3, .55, .1), .5); aGlow = max(aGlow, .06 + .08 * pul); }
  }
  if (afx > .5 && vInst.w < .9) {
    if (artBit(afx, 1.) > .5) aAlb = mix(aAlb, vec3(.42, .43, .4), .22 * (1. - aGlow));
    if (artBit(afx, 2.) > .5) { float cr = abs(sin(vLoc.x * 9. + sin(vLoc.y * 7.) * 1.6) * sin(vLoc.y * 8. + vLoc.z * 9. + sin(vLoc.x * 6.))); float k = smoothstep(.13, .0, cr); aAlb = mix(aAlb * .75, vec3(1., .12, .0), k); aEm += vec3(1.1, .04, -.2) * k * (.55 + .45 * sin(uTime * 7. + vInst.x)); }
    if (artBit(afx, 4.) > .5) { float k = smoothstep(.05, .012, abs(vLoc.x)); aAlb *= 1. - k * .95; aAlb = mix(aAlb, vec3(.62, .66, .6), .22 * (1. - k)); }
    if (artBit(afx, 16.) > .5) { float k = smoothstep(vLoc.w0, 0., vLoc.y + .16 * sin(vLoc.x * 13.) + .1 * sin(vLoc.z * 17.)); float v = smoothstep(.1, .0, abs(sin(vLoc.x * 11. + sin(vLoc.y * 9.) * 2.) * sin(vLoc.z * 9. + vLoc.y * 5.))) * .7; aAlb = mix(aAlb, vec3(.34, .004, .012), max(v, .9 * k + .08)); }
  }
#endif
  aAlb = mix(aAlb, uTint.rgb, uTint.a);
  diffuseColor.rgb *= aAlb;
`.replace('vLoc.w0', '.95');
const EMIT = /* glsl */`
#ifdef ART_ENEMY
  totalEmissiveRadiance += artHot(mix(diffuseColor.rgb, vec3(1., .07, .0), min(1., wnd * 1.3) * smoothstep(.2, .5, aGlow))) * aGlow * (.95 + wnd * .5) + aEm; diffuseColor.rgb *= 1. - .85 * aGlow;
  totalEmissiveRadiance += vec3(1.25, .0, -.22) * flare * (.4 + .6 * wnd) * (1. - .6 * aGlow);
#else
  totalEmissiveRadiance += mix(artHot(diffuseColor.rgb) * uGlowMul * (1. - .75 * uWeak), vec3(1.55, .72, -.12), aWk * uWeak) * aGlow * 1.15; diffuseColor.rgb *= 1. - .7 * aGlow;
#endif
  { float fr = 1. - abs(dot(normal, normalize(vViewPosition))); float up = .55 + .45 * clamp((viewMatrix * vec4(0., 1., 0., 0.)).xyz, -1., 1.).y * normal.y;
    totalEmissiveRadiance += (aAlb * .6 + .12) * uRimC * smoothstep(.22, .85, fr) * uRim * up + aAlb * uFill * (1. - aGlow);
#ifdef ART_ENEMY
    if (afx > .5 && st < .5) totalEmissiveRadiance += vec3(.7, .02, -.1) * smoothstep(.4, 1., fr) * (.8 + .2 * sin(uTime * 5. + vInst.x));
    totalEmissiveRadiance += vec3(.9, .02, -.14) * wnd * wnd * fr * fr * .9;
    if (st == 2.) totalEmissiveRadiance += vec3(.3, .55, .7) * fr * fr * .7;
#endif
  }
`;
const OUT = /* glsl */`
#ifdef ART_ENEMY
  outgoingLight = mix(outgoingLight, vec3(1.35, 1.25, 1.05), clamp(vInst.y, 0., 1.) * .85);
#endif
  outgoingLight = mix(outgoingLight, uFlashColor, clamp(uFlash, 0., 1.) * .85);
  #include <opaque_fragment>`;
export class ArtMaterial extends THREE.MeshLambertMaterial {
  constructor(o = {}) {
    super(); this.enemy = !!o.enemy; if (o.side) this.side = o.side;
    this.uniforms = { tAtlas: { value: null }, tGlow: { value: null }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1.3, 1.3, 1.3) }, uRim: { value: o.rim ?? 0.35 }, uRimC: { value: new THREE.Color(1, 1, 1) }, uFill: { value: o.fill ?? 0.12 }, uGlowMul: { value: 1 }, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uWeak: { value: 0 }, uMove: { value: new THREE.Vector4(9, 0, 0, 0) }, uHover: { value: new THREE.Vector4(0, 0, 3, 5) }, uRear: { value: new THREE.Vector4(0.38, 0.1, 0.05, 0.02) }, uTime: shared.uTime };
  }
  copy(s) { super.copy(s); this.enemy = s.enemy; if (s.uniforms) for (const k in s.uniforms) if (k !== 'uTime') { const v = s.uniforms[k].value; this.uniforms[k].value = v?.isTexture ? v : v?.clone ? v.clone() : v; } return this; }
  customProgramCacheKey() { return this.enemy ? 'artE' : 'artS'; }
  onBeforeCompile(sh) {
    this.uniforms.tAtlas.value = atlasTexture(); this.uniforms.tGlow.value = glowTexture(); Object.assign(sh.uniforms, this.uniforms);
    const E = this.enemy;
    sh.vertexShader = (E ? '#define ART_ENEMY\n' : '') + sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PARS_V + (E ? DEPTH_ONLY_PARS : ''))
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vAUv = aUv; vACol = aCol;\n' + (E ? 'vInst = vec4(iB.y, iB.z, iB.w, aPivot.w); vInst2 = vec4(iC, 0., 0.); vLoc = position;' : ''));
    if (E) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = artNor(normal);').replace('#include <begin_vertex>', 'vec3 transformed = artPos(position);');
    sh.fragmentShader = (E ? '#define ART_ENEMY\n' : '') + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS_F).replace('#include <map_fragment>', ALBEDO).replace('#include <emissivemap_fragment>', EMIT).replace('#include <opaque_fragment>', OUT);
  }
}
// shadow pass for the GPU-animated enemies (shares the motion uniforms)
export function enemyDepthMaterial(mat) {
  const d = new THREE.MeshDepthMaterial();
  d.onBeforeCompile = (sh) => { for (const k of ['uMove', 'uHover', 'uRear', 'uTime']) sh.uniforms[k] = mat.uniforms[k]; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DEPTH_ONLY_PARS).replace('#include <begin_vertex>', 'vec3 transformed = artPos(position);'); };
  d.customProgramCacheKey = () => 'artDepth'; return d;
}
let still; export const staticMaterial = () => still ??= new ArtMaterial({ rim: 0.3, fill: 0.22 });
