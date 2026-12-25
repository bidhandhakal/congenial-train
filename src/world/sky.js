// Sky dome, sun/moon light with texel-snapped shadow box, drifting particles, water/goo.
import * as THREE from 'three';
const C = (h) => ({ value: new THREE.Color(h) });
const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.17;}`;
export class Sky {
  constructor(game, B, biome, U, root, aim) {
    this.game = game; const s = B.sky; this.dir = new THREE.Vector3(...s.sunDir).normalize(); if (aim) { const h = Math.hypot(this.dir.x, this.dir.z), l = Math.hypot(aim.x, aim.z) || 1; this.dir.x = aim.x / l * h; this.dir.z = aim.z / l * h; } game.scene.userData.sun = { dir: this.dir, color: new THREE.Color(s.sun), k: [0.55, 0.5, 0.3][biome] }; const fog = new THREE.Color(s.hor); this.prev = [game.scene.background, game.scene.fog]; game.scene.background = fog; game.scene.fog = new THREE.Fog(fog, B.fog[0], B.fog[1]);
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false, fog: false, defines: { BIOME: biome }, uniforms: { uT: U.uT, top: C(s.top), mid: C(s.mid), hor: C(s.hor), sunC: C(s.sun), ca: C(s.cloudA), cb: C(s.cloudB), m1: C(s.m1), m2: C(s.m2), aby: C(s.abyss), sd: { value: this.dir }, stars: { value: s.stars } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      // Big quiet shapes: the brush filter turns small detail into mush, so there is hardly any.
      fragmentShader: `varying vec3 vD; uniform float uT, stars; uniform vec3 top, mid, hor, sunC, ca, cb, m1, m2, aby, sd; ${NOISE}
float spire(vec2 a, float n, float w, float seed){ float t = atan(a.y, a.x) * .159155 * n, i = floor(t), f = abs(fract(t) - .5); float h = h1(vec2(mod(i, n), seed)); return step(.45, h) * h * max(0., 1. - f / w); }
void main(){ vec3 d = normalize(vD); float y = d.y; vec3 c = mix(hor, mid, smoothstep(0.0, 0.3, y)); c = mix(c, top, smoothstep(0.2, 0.8, y)); float s = dot(d, sd);
 vec3 mx = normalize(cross(sd, vec3(0, 1, 0))), my = cross(mx, sd); vec2 mp = vec2(dot(d, mx), dot(d, my)); float ml = length(mp), front = step(0.0, s);
 if (stars > 0.0 && y > 0.08) { vec3 a = d * 46.0; vec3 i = floor(a); float r = h1(i.xy + i.z * 17.3); vec3 f = fract(a) - 0.5; if (r > 0.985) c += vec3(0.85, 0.9, 1.0) * smoothstep(0.16, 0.04, length(f)) * stars * smoothstep(0.08, 0.4, y) * (0.7 + 0.3 * sin(uT + r * 900.0)); }
 vec2 p = d.xz / (max(y, 0.0) + 0.24); float drift = uT * 0.004;
#if BIOME == 0
 c += sunC * front * (0.42 * exp(-ml * 3.6) + 0.12 * exp(-ml * 1.3)); c = mix(c, sunC * 1.15, front * smoothstep(0.082, 0.072, ml));
 float n = fb(p * vec2(0.55, 1.25) + drift), k = smoothstep(0.42, 0.66, n) * smoothstep(0.03, 0.22, y); float lit = front * exp(-ml * 3.0); vec3 cc = mix(cb, ca, smoothstep(0.75, 0.42, n)); cc += sunC * lit * 0.4; c = mix(c, cc, k * mix(0.86, 0.55, lit));
#elif BIOME == 1
 float an = atan(mp.y, mp.x), ray = 0.55 + 0.45 * sin(an * 5.0 + 1.3) * sin(an * 3.0 - 0.7 + uT * 0.05); float R = 0.135;
 float n = fb(p * vec2(1.1, 0.5) + drift), k = smoothstep(0.44, 0.7, n) * smoothstep(0.03, 0.25, y); vec3 cc = mix(cb, ca, front * exp(-ml * 2.2)); c = mix(c, cc, k * 0.8);
 float co = max(ml - R, 0.0); c += sunC * front * (0.9 * exp(-co * 26.0) + 0.34 * ray * exp(-co * 6.5) + 0.12 * exp(-co * 2.0)); c = mix(c, vec3(0.006, 0.005, 0.01), front * smoothstep(R + 0.002, R - 0.006, ml)); c += sunC * front * 1.1 * smoothstep(0.012, 0.0, abs(ml - R - 0.004));
#else
 float R = 0.17; float n = fb(p * vec2(0.8, 0.8) + drift + 3.0), k = smoothstep(0.42, 0.62, n) * smoothstep(0.03, 0.25, y);
 c += sunC * front * (0.2 * exp(-max(ml - R, 0.0) * 9.0) + 0.09 * exp(-max(ml - R, 0.0) * 2.5)); vec2 q = mp / R; float cr = 0.0; for (int j = 0; j < 4; j++) { vec2 o = vec2(sin(float(j) * 2.4 + 0.6), cos(float(j) * 1.9)) * 0.5; cr = max(cr, smoothstep(0.3, 0.2, length(q - o) + 0.05 * float(j))); } vec3 moon = sunC * (0.92 - 0.2 * cr - 0.25 * smoothstep(0.2, 1.0, length(q - vec2(-0.3, 0.3)))); c = mix(c, moon, front * smoothstep(R + 0.002, R - 0.004, ml));
 vec3 cc = mix(cb, ca, front * exp(-ml * 2.6) + 0.12); c = mix(c, cc, k * (0.75 - 0.35 * front * smoothstep(R + 0.05, R - 0.05, ml)));
#endif
 vec2 a = normalize(d.xz); float r1, r2;
#if BIOME == 0
 r1 = 0.07 + 0.1 * fb(a * 2.6 + 4.0); r2 = 0.025 + 0.06 * fb(a * 5.0 + 19.0) + 0.05 * spire(a, 90.0, 0.42, 3.0);
#elif BIOME == 1
 r1 = 0.05 + 0.06 * smoothstep(0.42, 0.5, fb(a * 2.6 + 4.0)) + 0.05 * smoothstep(0.56, 0.62, fb(a * 2.6 + 4.0)); r2 = 0.02 + 0.03 * fb(a * 4.0) + 0.17 * spire(a, 9.0, 0.48, 7.0);
#else
 r1 = 0.035 + 0.05 * fb(a * 3.1 + 4.0) + 0.16 * spire(a, 34.0, 0.2, 5.0) ; r2 = 0.015 + 0.04 * fb(a * 6.0) + 0.2 * spire(a, 21.0, 0.16, 11.0);
#endif
 if (y < r1) c = mix(hor, m1, 0.7 * smoothstep(-0.02, 0.1, y)); if (y < r2) c = mix(hor, m2, 0.85 * smoothstep(-0.03, 0.08, y)); if (y < 0.0) c = mix(hor, aby, smoothstep(0.0, -0.3, y));
 gl_FragColor = vec4(c, 1.0);
#include <colorspace_fragment>
}` });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -100; root.add(this.dome);
    // lights
    const l = B.light; this.sun = new THREE.DirectionalLight(l.sun, l.sunI); this.sun.castShadow = true; const sh = this.sun.shadow; sh.mapSize.setScalar(game.gfx?.shadow || 2048); sh.radius = 1.6; this.R = 40; Object.assign(sh.camera, { left: -this.R, right: this.R, top: this.R, bottom: -this.R, near: 10, far: 190 }); sh.camera.updateProjectionMatrix(); sh.bias = -0.0006; sh.normalBias = 0.06; this.hemi = new THREE.HemisphereLight(l.sky, l.gnd, l.hemiI); root.add(this.sun, this.sun.target, this.hemi);
    this.lightDir = this.dir.clone(); if (this.lightDir.y < 0.55) { this.lightDir.y = 0.55; this.lightDir.normalize(); } const look = new THREE.Matrix4().lookAt(this.lightDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); this.ax = new THREE.Vector3().setFromMatrixColumn(look, 0); this.ay = new THREE.Vector3().setFromMatrixColumn(look, 1);
    // particles
    const p = B.part, n = p.n, P = new Float32Array(n * 3), K = new Float32Array(n * 3), S = new Float32Array(n), t = new THREE.Color(); for (let i = 0; i < n; i++) { P.set([Math.random() * 60, Math.random() * 26, Math.random() * 60], i * 3); t.set(p.colors[i % p.colors.length]); K.set([t.r, t.g, t.b], i * 3); S[i] = 0.5 + Math.random(); }
    const g = this.pg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: p.glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: U.uT, uV: { value: new THREE.Vector3(...p.vel) }, uS: { value: p.size }, uH: { value: 360 } }, vertexShader: `attribute float aS; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uT, uS, uH; uniform vec3 uV; void main(){ vec3 b = vec3(60., 26., 60.); vec3 p = position + uV * uT * aS + vec3(sin(uT * .7 * aS + position.y * 3.), .5 * sin(uT * .9 + position.x), cos(uT * .6 + position.z)) * .8; p = mod(p - cameraPosition, b) - b * .5 + cameraPosition; vec4 m = viewMatrix * vec4(p, 1.); float d = -m.z; vA = smoothstep(29., 18., d) * smoothstep(2.5, 7., d) * (.55 + .45 * sin(uT * 2. * aS + position.x * 9.)); vC = color; gl_Position = projectionMatrix * m; gl_PointSize = max(1., uS * aS * uH * .12 / d); }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 q = abs(gl_PointCoord - .5); float r = length(q); if (r > .5) discard; gl_FragColor = vec4(vC, vA * .8 * smoothstep(.5, .25, r));\n#include <colorspace_fragment>\n}` }); this.pts = new THREE.Points(g, this.pm); this.pts.frustumCulled = false; this.pts.renderOrder = 8; root.add(this.pts);
  }
  liquid(geo, B, biome, U, root) {
    if (!geo) return; const q = B.liquid; this.lg = geo; this.lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uT: U.uT, deep: C(q.deep), shal: C(q.shallow), skyC: C(B.sky.hor), sunC: C(B.sky.sun), sd: { value: this.dir }, foam: C(q.foam), al: { value: q.alpha } },
      vertexShader: `attribute float aDepth; varying float vH; varying vec3 vW; uniform float uT;\n#include <fog_pars_vertex>\nvoid main(){ vH = aDepth; vec3 p = position; p.y += sin(uT * 1.1 + p.x * .5 + p.z * .35) * .05; vW = p; vec4 mvPosition = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
      fragmentShader: `varying float vH; varying vec3 vW; uniform float uT, al; uniform vec3 deep, shal, foam, skyC, sunC, sd;\n#include <fog_pars_fragment>\n${NOISE}
vec2 hh(vec2 p){ return vec2(h1(p), h1(p + 31.7)); } float vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = hh(i + g); o = .5 + .4 * sin(uT * ${biome === 2 ? '.7' : '1.1'} + 6.28 * o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
void main(){ vec2 p = vW.xz; float d = vH + (vn(p * 1.3 + uT * .25) - .5) * .35; vec3 c = mix(shal, deep, smoothstep(.1, 1.3, d)); float v = vor(p * ${biome === 2 ? '.36' : '.3'} + vec2(uT * .05, uT * .04)); c = mix(c, mix(shal, foam, .45), (1. - smoothstep(.02, .16, v)) * ${biome === 2 ? '.7' : '.22'}); ${biome === 2 ? 'float bb = vn(p * 2.3 - uT * .3); c = mix(c, foam, smoothstep(.8, .9, bb)); c *= 1.0 + .25 * sin(uT * 1.3 + p.x * .3);' : 'c += foam * smoothstep(.7, .9, vn(p * vec2(.5, 1.6) + uT * vec2(.2, .1))) * .12;'}
 vec2 e = vec2(.12, 0.); vec2 wp = p * 1.6 + uT * vec2(.5, .35), wq = p * 3.7 - uT * vec2(.4, .6); vec3 N = normalize(vec3(vn(wp) - vn(wp + e.xy) + .5 * (vn(wq) - vn(wq + e.xy)), .42, vn(wp) - vn(wp + e.yx) + .5 * (vn(wq) - vn(wq + e.yx)))), E = normalize(cameraPosition - vW); float fr = pow(clamp(1. - dot(N, E), 0., 1.), 4.); c = mix(c, skyC, fr * ${biome === 2 ? '.18' : '.62'}); c += sunC * pow(max(dot(N, normalize(E + sd)), 0.), 190.) * ${biome === 2 ? '.5' : '1.7'};
 float w = .16 + .07 * sin(uT * 1.6 + p.x * .8 + p.y * .6); if (d < w) c = foam; gl_FragColor = vec4(c, d < w ? .95 : mix(al * .85, al, smoothstep(0., 1., d)));\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` });
    this.lq = new THREE.Mesh(geo, this.lm); this.lq.renderOrder = 2; root.add(this.lq);
  }
  update(p) { const want = this.game.gfx?.shadow || 2048, S = this.sun.shadow; if (S.mapSize.x !== want) { S.mapSize.setScalar(want); S.map?.dispose(); S.map = null; } const tx = 2 * this.R / this.sun.shadow.mapSize.x, a = Math.round(p.dot(this.ax) / tx) * tx, b = Math.round(p.dot(this.ay) / tx) * tx, c = p.dot(this.lightDir), t = this.sun.target.position; t.set(this.ax.x * a + this.ay.x * b + this.lightDir.x * c, this.ax.y * a + this.ay.y * b + this.lightDir.y * c, this.ax.z * a + this.ay.z * b + this.lightDir.z * c); this.sun.position.copy(t).addScaledVector(this.lightDir, 100); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld(); }
  dispose() { const S = this.game.scene; S.userData.sun = null; S.background = this.prev[0]; S.fog = this.prev[1]; this.dome.geometry.dispose(); this.mat.dispose(); this.pg.dispose(); this.pm.dispose(); this.lg?.dispose(); this.lm?.dispose(); this.sun.dispose(); this.hemi.dispose(); }
}
