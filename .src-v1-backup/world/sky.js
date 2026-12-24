// Sky dome, sun/moon light with texel-snapped shadow box, drifting particles, water/goo.
import * as THREE from 'three';
const C = (h) => ({ value: new THREE.Color(h) });
const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17;}`;
export class Sky {
  constructor(game, B, biome, U, root, aim) {
    this.game = game; const s = B.sky; this.dir = new THREE.Vector3(...s.sunDir).normalize(); if (aim) { const h = Math.hypot(this.dir.x, this.dir.z), l = Math.hypot(aim.x, aim.z) || 1; this.dir.x = aim.x / l * h; this.dir.z = aim.z / l * h; } const fog = new THREE.Color(s.hor); this.prev = [game.scene.background, game.scene.fog]; game.scene.background = fog; game.scene.fog = new THREE.Fog(fog, B.fog[0], B.fog[1]);
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, defines: { BIOME: biome }, uniforms: { uT: U.uT, top: C(s.top), mid: C(s.mid), hor: C(s.hor), sunC: C(s.sun), ca: C(s.cloudA), cb: C(s.cloudB), m1: C(s.m1), m2: C(s.m2), aby: C(s.abyss), sd: { value: this.dir }, ss: { value: s.sunSize }, cov: { value: s.cloudCover }, stars: { value: s.stars } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uT, ss, cov, stars; uniform vec3 top, mid, hor, sunC, ca, cb, m1, m2, aby, sd; ${NOISE}
void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(hor, mid, smoothstep(0.02, 0.26, y)); c = mix(c, top, smoothstep(0.22, 0.85, y)); float s = dot(d, sd);
 if (stars > 0.0 && y > 0.05) { vec3 a = d * 90.0; vec3 i = floor(a); float r = h1(i.xy + i.z * 17.3); if (r > 0.985) { float tw = 0.6 + 0.4 * sin(uT * (1.0 + r * 3.0) + r * 900.0); vec3 f = fract(a) - 0.5; if (max(abs(f.x), max(abs(f.y), abs(f.z))) < 0.3) c += vec3(0.9, 0.95, 1.0) * tw * stars * smoothstep(0.05, 0.35, y); } }
#if BIOME == 2
 vec3 mx = normalize(cross(sd, vec3(0, 1, 0))), my = cross(mx, sd); vec2 mp = vec2(dot(d, mx), dot(d, my)) / 0.155; float ml = length(mp); c += sunC * 0.32 * exp(-max(ml - 1.0, 0.0) * 1.9) * step(0.0, s);
 if (s > 0.0 && ml < 1.0) { vec2 q = floor(mp * 26.0) / 26.0; float cr = 0.0; for (int k = 0; k < 6; k++) { vec2 o = vec2(sin(float(k) * 2.4), cos(float(k) * 1.7)) * 0.58; float R = 0.13 + 0.09 * sin(float(k) * 5.0); cr = max(cr, 1.0 - smoothstep(R - 0.03, R, length(q - o))); } c = sunC * (0.95 - 0.28 * cr - 0.2 * smoothstep(0.1, 1.0, length(q - vec2(-0.35, 0.35)))) ; if (q.y > -0.2 && q.y < -0.08 && abs(abs(q.x) - 0.02) < 0.3 ) c *= 0.99; }
#else
 c += sunC * (pow(max(s, 0.0), 700.0) * 0.9 + pow(max(s, 0.0), 40.0) * ${biome ? '0.5' : '0.22'} + pow(max(s, 0.0), 6.0) * ${biome ? '0.35' : '0.1'}); c = mix(c, sunC * 1.25, smoothstep(ss, ss + 0.0006, s));
#endif
 if (y > 0.03) { vec2 p = d.xz / (y + 0.16) * 1.35 + uT * vec2(0.006, 0.003); float n = fb(p * 1.5); float k = smoothstep(cov, cov + 0.06, n) * smoothstep(0.04, 0.2, y); float sh = fb(p * 1.5 + sd.xz * 0.28); vec3 cc = mix(cb, ca, smoothstep(-0.04, 0.12, n - sh + 0.06)); cc = mix(cc, ca * 1.05, step(0.0, n - sh) * 0.5); c = mix(c, cc, k * ${biome === 2 ? '0.62' : '0.94'}); }
 vec2 a = normalize(d.xz); float r1 = 0.085 + 0.17 * pow(fb(a * 3.1 + 4.0), 1.5) * ${biome === 1 ? '0.8' : '1.0'}, r2 = 0.045 + 0.13 * fb(a * 6.7 + 19.0);
#if BIOME == 1
 r1 = 0.06 + 0.08 * smoothstep(0.45, 0.5, fb(a * 3.0 + 4.0)) + 0.06 * smoothstep(0.58, 0.62, fb(a * 3.0 + 4.0)); { float t = abs(fract(atan(a.y, a.x) * 0.9549) - 0.5); r2 = max(0.04 + 0.03 * fb(a * 5.0), 0.17 - t * 0.55); }
#elif BIOME == 2
 r1 = 0.05 + 0.09 * fb(a * 3.1 + 4.0) + 0.1 * pow(vn(a * 23.0), 6.0); r2 = 0.02 + 0.06 * fb(a * 6.0) + 0.09 * pow(vn(a * 37.0 + 9.0), 8.0);
#endif
 vec3 lo = hor; if (y < r1) c = mix(lo, m1, 0.75 * smoothstep(-0.02, 0.1, y)); if (y < r2) c = mix(lo, m2, 0.85 * smoothstep(-0.02, 0.1, y)); if (y < 0.0) c = mix(hor, aby, smoothstep(0.0, -0.3, y));
 gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}` });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -100; root.add(this.dome);
    // lights
    const l = B.light; this.sun = new THREE.DirectionalLight(l.sun, l.sunI); this.sun.castShadow = true; const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); this.R = 40; Object.assign(sh.camera, { left: -this.R, right: this.R, top: this.R, bottom: -this.R, near: 10, far: 190 }); sh.camera.updateProjectionMatrix(); sh.bias = -0.0006; sh.normalBias = 0.06; this.hemi = new THREE.HemisphereLight(l.sky, l.gnd, l.hemiI); root.add(this.sun, this.sun.target, this.hemi);
    this.lightDir = this.dir.clone(); if (this.lightDir.y < 0.55) { this.lightDir.y = 0.55; this.lightDir.normalize(); } const look = new THREE.Matrix4().lookAt(this.lightDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.ax = new THREE.Vector3().setFromMatrixColumn(look, 0); this.ay = new THREE.Vector3().setFromMatrixColumn(look, 1);
    // particles
    const p = B.part, n = p.n, P = new Float32Array(n * 3), K = new Float32Array(n * 3), S = new Float32Array(n), t = new THREE.Color(); for (let i = 0; i < n; i++) { P.set([Math.random() * 60, Math.random() * 26, Math.random() * 60], i * 3); t.set(p.colors[i % p.colors.length]); K.set([t.r, t.g, t.b], i * 3); S[i] = 0.5 + Math.random(); }
    const g = this.pg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: p.glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: U.uT, uV: { value: new THREE.Vector3(...p.vel) }, uS: { value: p.size }, uH: { value: 360 } }, vertexShader: `attribute float aS; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uT, uS, uH; uniform vec3 uV; void main(){ vec3 b = vec3(60., 26., 60.); vec3 p = position + uV * uT * aS + vec3(sin(uT * .7 * aS + position.y * 3.), .5 * sin(uT * .9 + position.x), cos(uT * .6 + position.z)) * .8; p = mod(p - cameraPosition, b) - b * .5 + cameraPosition; vec4 m = viewMatrix * vec4(p, 1.); float d = -m.z; vA = smoothstep(29., 18., d) * smoothstep(2.5, 7., d) * (.55 + .45 * sin(uT * 2. * aS + position.x * 9.)); vC = color; gl_Position = projectionMatrix * m; gl_PointSize = max(1., uS * aS * uH * .12 / d); }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 q = abs(gl_PointCoord - .5); if (q.x + q.y > .5) discard; gl_FragColor = vec4(vC, vA * .85);\n#include <colorspace_fragment>\n}` }); this.pts = new THREE.Points(g, this.pm); this.pts.frustumCulled = false; this.pts.renderOrder = 8; root.add(this.pts);
  }
  liquid(geo, B, biome, U, root) {
    if (!geo) return; const q = B.liquid; this.lg = geo; this.lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: U.uT, deep: C(q.deep), shal: C(q.shallow), foam: C(q.foam), al: { value: q.alpha } },
      vertexShader: `attribute float aDepth; varying float vH; varying vec3 vW; uniform float uT;\n#include <fog_pars_vertex>\nvoid main(){ vH = aDepth; vec3 p = position; p.y += sin(uT * 1.1 + p.x * .5 + p.z * .35) * .05; vW = p; vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      fragmentShader: `varying float vH; varying vec3 vW; uniform float uT, al; uniform vec3 deep, shal, foam;\n#include <fog_pars_fragment>\n${NOISE}
vec2 hh(vec2 p){ return vec2(h1(p), h1(p + 31.7)); } float vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = hh(i + g); o = .5 + .4 * sin(uT * ${biome === 2 ? '.7' : '1.1'} + 6.28 * o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
void main(){ vec2 p = floor(vW.xz * 10.) / 10.; float d = vH + (vn(p * 1.3 + uT * .25) - .5) * .35; vec3 c = mix(shal, deep, smoothstep(.1, 1.3, d)); float v = vor(p * ${biome === 2 ? '.42' : '.55'} + vec2(uT * .06, uT * .04)); c = mix(c, mix(shal, foam, .55), (1. - smoothstep(.03, .1, v)) * ${biome === 2 ? '.75' : '.5'}); ${biome === 2 ? 'float bb = vn(p * 2.3 - uT * .3); c = mix(c, foam, step(.86, bb)); c *= 1.0 + .25 * sin(uT * 1.3 + p.x * .3);' : 'c += foam * step(.93, vn(p * 3. + uT * vec2(.5, .2))) * .35;'}
 float w = .16 + .07 * sin(uT * 1.6 + p.x * .8 + p.y * .6); if (d < w) c = foam; gl_FragColor = vec4(c, d < w ? .95 : mix(al * .85, al, smoothstep(0., 1., d)));\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
    this.lq = new THREE.Mesh(geo, this.lm); this.lq.renderOrder = 2; root.add(this.lq);
  }
  update(p) { const tx = 2 * this.R / this.sun.shadow.mapSize.x, a = Math.round(p.dot(this.ax) / tx) * tx, b = Math.round(p.dot(this.ay) / tx) * tx, c = p.dot(this.lightDir), t = this.sun.target.position; t.set(this.ax.x * a + this.ay.x * b + this.lightDir.x * c, this.ax.y * a + this.ay.y * b + this.lightDir.y * c, this.ax.z * a + this.ay.z * b + this.lightDir.z * c); this.sun.position.copy(t).addScaledVector(this.lightDir, 100); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld(); }
  dispose() { const S = this.game.scene; S.background = this.prev[0]; S.fog = this.prev[1]; this.dome.geometry.dispose(); this.mat.dispose(); this.pg.dispose(); this.pm.dispose(); this.lg?.dispose(); this.lm?.dispose(); this.sun.dispose(); this.hemi.dispose(); }
}
