// One Lambert-based material for everything: vertex colour + atlas decals + glow + rim + flash; ENEMY variant animates limbs on the GPU.
import * as THREE from 'three';
import { atlasTexture } from './atlas.js';
export const shared = { uTime: { value: 0 } };
const DEPTH_ONLY_PARS = /* glsl */`
attribute vec4 aPivot; attribute vec4 aSwing; attribute vec4 aWave; attribute vec4 iA; attribute vec4 iB;
uniform vec4 uMove; // walk freq, bob height, roll, lean
uniform vec4 uHover; // hover height, hover amp, hover freq, wave freq
vec3 artRot(vec3 v, vec3 a){ vec3 s = sin(a), c = cos(a); v = vec3(v.x, v.y*c.x - v.z*s.x, v.y*s.x + v.z*c.x); v = vec3(v.x*c.y + v.z*s.y, v.y, -v.x*s.y + v.z*c.y); return vec3(v.x*c.z - v.y*s.z, v.x*s.z + v.y*c.z, v.z); }
vec3 artAng(float ph){ return aSwing.xyz * sin(ph * uMove.x * aWave.x + aSwing.w); }
vec3 artBody(float ph){ float s = sin(ph * uMove.x); return vec3(uMove.w + 0.05 * abs(s) * step(0.001, uMove.y), 0., uMove.z * s) * aWave.w; }
vec3 artYaw(vec3 v){ float s = sin(iA.w), c = cos(iA.w); return vec3(v.x*c + v.z*s, v.y, -v.x*s + v.z*c); }
vec3 artPos(vec3 p){
  float ph = iB.y, w = ph * uMove.x;
  p = artRot(p - aPivot.xyz, artAng(ph)) + aPivot.xyz;
  p.y += aWave.y * max(0., -cos(w * aWave.x + aSwing.w));
  p.x += aWave.z * sin(ph * uHover.w + p.y * 4.5); p.z += aWave.z * cos(ph * uHover.w * .8 + p.y * 3.7 + p.x * 3.);
  p = artRot(p, artBody(ph)); p.y += aWave.w * uMove.y * abs(sin(w)) + uHover.x + uHover.y * sin(ph * uHover.z);
  float q = iB.z * .16; p *= vec3(1. + q, 1. - q * 1.3, 1. + q) * iB.x;
  return artYaw(p) + iA.xyz;
}
vec3 artNor(vec3 n){ return artYaw(artRot(artRot(n, artAng(iB.y)), artBody(iB.y))); }
`;
const PARS_V = /* glsl */`
attribute vec2 aUv; attribute vec4 aCol; varying vec2 vAUv; varying vec4 vACol;
#ifdef ART_ENEMY
varying vec4 vInst;
#endif
`;
const PARS_F = /* glsl */`
uniform sampler2D tAtlas; uniform float uFlash; uniform vec3 uFlashColor; uniform float uRim; uniform float uGlowMul; uniform vec4 uTint; uniform float uTime;
varying vec2 vAUv; varying vec4 vACol;
#ifdef ART_ENEMY
varying vec4 vInst;
#endif
float artB2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float artBayer(vec2 p){ return artB2(p * .5) * .25 + artB2(p) + .03; }
`;
const ALBEDO = /* glsl */`
  vec4 atx = texture2D(tAtlas, vAUv); float aLv = floor(vACol.a * .5 + .005), aGlow = max(0., vACol.a - aLv * 2.); if (aLv > .5 && artBayer(gl_FragCoord.xy) > 1. - aLv * .125) discard; float aMix = min(1., atx.a / .69);
  if (atx.a > .72 && atx.a < .88) aGlow = 1.;
  vec3 aAlb = mix(vACol.rgb, atx.rgb, aMix);
#ifdef ART_ENEMY
  float st = floor(vInst.z + .5);
  if (st > 0.5) {
    float pul = .5 + .5 * sin(uTime * 9. + vInst.x * 3.);
    if (st < 1.5) { aAlb = mix(aAlb, vec3(1., .33, .05), .45); aGlow = max(aGlow, .35 + .3 * pul); }
    else if (st < 2.5) { float l = dot(aAlb, vec3(.35, .5, .15)); aAlb = mix(aAlb, vec3(.35, .75, 1.) * (.45 + l), .8); aGlow = max(aGlow, .3); }
    else if (st < 3.5) { aAlb = mix(aAlb, vec3(.35, .85, .08), .5); aGlow = max(aGlow, .12 + .12 * pul); }
    else { aAlb = mix(aAlb, vec3(1., .72, .12), .14); }
  }
#endif
  aAlb = mix(aAlb, uTint.rgb, uTint.a);
  diffuseColor.rgb *= aAlb;
`;
const EMIT = /* glsl */`
  totalEmissiveRadiance += diffuseColor.rgb * aGlow * uGlowMul * 1.05;
  { float fr = 1. - abs(dot(normal, normalize(vViewPosition))); float up = .55 + .45 * clamp((viewMatrix * vec4(0., 1., 0., 0.)).xyz, -1., 1.).y * normal.y;
    totalEmissiveRadiance += (aAlb * .7 + .3) * fr * fr * fr * uRim * up;
#ifdef ART_ENEMY
    if (floor(vInst.z + .5) > 3.5) totalEmissiveRadiance += vec3(1., .5, .05) * (fr * fr * 1.6 + .06) * (.75 + .25 * sin(uTime * 6. + vInst.x));
    if (floor(vInst.z + .5) == 2.) totalEmissiveRadiance += vec3(.5, .85, 1.) * fr * fr * .8;
#endif
  }
`;
const OUT = /* glsl */`
#ifdef ART_ENEMY
  outgoingLight = mix(outgoingLight, vec3(1.25), clamp(vInst.y, 0., 1.) * .85);
#endif
  outgoingLight = mix(outgoingLight, uFlashColor, clamp(uFlash, 0., 1.) * .85);
  #include <opaque_fragment>`;
export class ArtMaterial extends THREE.MeshLambertMaterial {
  constructor(o = {}) {
    super(); this.enemy = !!o.enemy; if (o.side) this.side = o.side;
    this.uniforms = { tAtlas: { value: null }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1.3, 1.3, 1.3) }, uRim: { value: o.rim ?? 0.35 }, uGlowMul: { value: 1 }, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uMove: { value: new THREE.Vector4(9, 0, 0, 0) }, uHover: { value: new THREE.Vector4(0, 0, 3, 5) }, uTime: shared.uTime };
  }
  copy(s) { super.copy(s); this.enemy = s.enemy; if (s.uniforms) for (const k in s.uniforms) if (k !== 'uTime') { const v = s.uniforms[k].value; this.uniforms[k].value = v?.isTexture ? v : v?.clone ? v.clone() : v; } return this; }
  customProgramCacheKey() { return this.enemy ? 'artE' : 'artS'; }
  onBeforeCompile(sh) {
    this.uniforms.tAtlas.value = atlasTexture(); Object.assign(sh.uniforms, this.uniforms);
    const E = this.enemy;
    sh.vertexShader = (E ? '#define ART_ENEMY\n' : '') + sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + PARS_V + (E ? DEPTH_ONLY_PARS : ''))
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vAUv = aUv; vACol = aCol;\n' + (E ? 'vInst = vec4(iB.y, iB.z, iB.w, aPivot.w);' : ''));
    if (E) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = artNor(normal);').replace('#include <begin_vertex>', 'vec3 transformed = artPos(position);');
    sh.fragmentShader = (E ? '#define ART_ENEMY\n' : '') + sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS_F).replace('#include <map_fragment>', ALBEDO).replace('#include <emissivemap_fragment>', EMIT).replace('#include <opaque_fragment>', OUT);
  }
}
// shadow pass for the GPU-animated enemies (shares uMove/uHover)
export function enemyDepthMaterial(mat) {
  const d = new THREE.MeshDepthMaterial();
  d.onBeforeCompile = (sh) => { sh.uniforms.uMove = mat.uniforms.uMove; sh.uniforms.uHover = mat.uniforms.uHover; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + DEPTH_ONLY_PARS).replace('#include <begin_vertex>', 'vec3 transformed = artPos(position);'); };
  d.customProgramCacheKey = () => 'artDepth'; return d;
}
let still; export const staticMaterial = () => still ??= new ArtMaterial({ rim: 0.3 });
