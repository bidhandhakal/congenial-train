// The house style: painted dark storybook. Scene -> contact shadow, glow, sun shafts -> brushwork -> ink lines, hatching, biome grade -> smooth edges.
import * as THREE from 'three';
const VS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const LIN = `uniform sampler2D d; uniform float near, far; float lin(vec2 u){ float z = texture2D(d, u).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
const PAINT = `varying vec2 v; uniform sampler2D t; uniform vec2 px;
// 4-sector Kuwahara: keeps edges, melts texture noise into strokes
void sec(vec2 a, vec2 b, inout vec3 best, inout float mv){ vec3 m = vec3(0.), s = vec3(0.); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec3 c = min(texture2D(t, v + (a * float(i) + b * float(j)) * px).rgb, vec3(4.)); m += c; s += c * c; } m /= 16.; s = abs(s / 16. - m * m); float q = s.r + s.g + s.b; if (q < mv) { mv = q; best = m; } }
void main(){ vec3 c = vec3(0.); float mv = 1e9; sec(vec2(1,0), vec2(0,1), c, mv); sec(vec2(-1,0), vec2(0,1), c, mv); sec(vec2(1,0), vec2(0,-1), c, mv); sec(vec2(-1,0), vec2(0,-1), c, mv); gl_FragColor = vec4(c, 1.); }`;
// contact shadow at half size: r = light left, g = distance (for the edge-aware blur)
const AO = `varying vec2 v; ${LIN} uniform vec2 tf, px; uniform float cnt;
vec3 pos(vec2 u){ float z = lin(u); return vec3((u * 2. - 1.) * tf * z, z); }
void main(){ vec3 P = pos(v); if (P.z > 90.) { gl_FragColor = vec4(1., P.z, 0., 1.); return; }
  vec3 l = P - pos(v - vec2(px.x, 0.)), r = pos(v + vec2(px.x, 0.)) - P, b = P - pos(v - vec2(0., px.y)), t = pos(v + vec2(0., px.y)) - P;
  vec3 n = normalize(cross(abs(t.z) < abs(b.z) ? t : b, abs(r.z) < abs(l.z) ? r : l)); if (n.z > 0.) n = -n;
  const float R = 1.1; float a = ign(gl_FragCoord.xy) * 6.283, s = 0., rs = min(R / (P.z * tf.y) * .5, .16), asp = tf.y / tf.x;
  for (float i = 0.; i < 18.; i++) { if (i >= cnt) break; float k = (i + .5) / cnt, g = a + i * 2.4; vec3 q = pos(v + vec2(cos(g) * asp, sin(g)) * rs * k) - P; float dd = dot(q, q), f = max(R * R - dd, 0.); s += f * f * f * max((dot(q, n) - .012 * P.z * .3 - .02) / (dd + .02), 0.); }
  float R6 = R * R * R * R * R * R; gl_FragColor = vec4(mix(max(0., 1. - s * 3.2 / (R6 * cnt)), 1., smoothstep(45., 90., P.z)), P.z, 0., 1.); }`;
const AOB = `varying vec2 v; uniform sampler2D t; uniform vec2 dir; void main(){ vec2 c = texture2D(t, v).rg; float s = c.r * .3, w = .3; for (float i = -3.; i <= 3.; i++) { if (i == 0.) continue; vec2 q = texture2D(t, v + dir * i).rg; float k = (.3 - abs(i) * .06) * max(0., 1. - abs(q.g - c.g) / (.05 * c.g + .05)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }`;
// glow: bright parts only, then a pyramid of soft blurs
const HOT = `varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 s = vec3(0.); float w = 0.; for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec3 c = min(texture2D(t, v + (vec2(i, j) * 2. - 1.) * px).rgb, vec3(5.)); float m = max(c.r, max(c.g, c.b)), k = smoothstep(.95, 1.7, m), q = 1. / (1. + m); s += c * k * q; w += q; } gl_FragColor = vec4(s / w, 1.); }`;
const DOWN = `varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, v).rgb * 4.; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v - vec2(px.x, -px.y)).rgb; gl_FragColor = vec4(c / 8., 1.); }`;
const UP = `varying vec2 v; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, v).rgb * 4.; c += (texture2D(t, v + vec2(px.x, 0.)).rgb + texture2D(t, v - vec2(px.x, 0.)).rgb + texture2D(t, v + vec2(0., px.y)).rgb + texture2D(t, v - vec2(0., px.y)).rgb) * 2.; c += texture2D(t, v + px).rgb + texture2D(t, v - px).rgb + texture2D(t, v + vec2(px.x, -px.y)).rgb + texture2D(t, v - vec2(px.x, -px.y)).rgb; gl_FragColor = vec4(c / 16., 1.); }`;
// sun shafts: how much open sky lies between this pixel and the sun
const RAYS = `varying vec2 v; uniform sampler2D d; uniform vec2 sun; uniform float asp; float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){ vec2 st = (sun - v) / 22.; vec2 u = v + st * ign(gl_FragCoord.xy); float s = 0., w = 1., W = 0.; for (int i = 0; i < 22; i++) { vec2 e = (u - sun) * vec2(asp, 1.); s += step(.99999, texture2D(d, u).x) * exp(-dot(e, e) * 9.) * w * step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); W += w; w *= .97; u += st; } vec2 e = (v - sun) * vec2(asp, 1.); gl_FragColor = vec4(vec3(s / W * exp(-dot(e, e) * 1.6)), 1.); }`;
const INK = `varying vec2 v; ${LIN} uniform sampler2D t, raw, ao, glow, rays; uniform vec2 px; uniform float unit, time, hurt, focus, ink, paint, danger, fx, shaft; uniform vec3 shadow, light, inkC, sunC; uniform float sat, gain, contrast, cut, warm;
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
// Ink sits on the far side of an edge, so it frames a figure instead of eating into it; the near side gets a faint touch that hides the seam.
float line(float z, vec2 o){ float m = z, L = 0., F = 0.; vec2 at = v; vec2 D[4]; D[0] = vec2(1., 0.); D[1] = vec2(0., 1.); D[2] = vec2(.71, .71); D[3] = vec2(.71, -.71);
  for (int i = 0; i < 4; i++) { vec2 q = D[i] * o; float a = lin(v + q), b = lin(v - q); L = max(L, 2. * z - a - b); F = max(F, a + b - 2. * z); if (a < m) { m = a; at = v + q; } if (b < m) { m = b; at = v - q; } }
  return max(smoothstep(.04, .12, L / m) * step(.5, texture2D(raw, at).a), smoothstep(.05, .2, F / z) * .5 * step(.5, texture2D(raw, v).a)) * (1. - smoothstep(38., 105., m)); }
void main(){
  float z = lin(v); vec2 s = v / px / unit; float wob = vn(s * .035), sky = step(far * .9, z);
  vec3 c = mix(texture2D(raw, v).rgb, texture2D(t, v).rgb, paint * mix(.42, .95, max(sky, smoothstep(9., 42., z))));
  float shade = mix(1., texture2D(ao, v).r, fx) ; c *= mix(vec3(.2, .22, .32), vec3(1.), mix(shade, 1., smoothstep(.7, 1.6, max(c.r, max(c.g, c.b)))));
  c += texture2D(glow, v).rgb * .5 * fx + sunC * texture2D(rays, v).r * shaft;
  float ln = line(z, px * max(1.01, unit * (.8 + .7 * wob) * clamp(26. / min(z, 60.), .6, 1.35)));
  c.b = mix(c.b, min(c.b, c.g * .8), warm * smoothstep(1.02, 1.4, c.r / max(c.b, .001))); // warnings stay red-orange on blue ground
  float L = dot(c, vec3(.2126, .7152, .0722)); float hot = smoothstep(.45, 1.1, c.r - max(c.g, c.b)); c = max(vec3(0.), mix(vec3(L), c, mix(sat, .62, hot) * (1. - hurt * .6)));
  // split tone + filmic shoulder; saturated warm light (danger, embers) keeps its colour
  c *= mix(shadow, light, smoothstep(.02, .55, L)) * gain; c = c * (1. + c * .12) / (1. + c * .55); c = pow(max(c, 0.), vec3(contrast)); L = dot(c, vec3(.2126, .7152, .0722));
  // hatching lives only in the darks
  float hz = sin((s.x + s.y) * .9 + wob * 2.5) * .5 + .5, dk = (1. - smoothstep(.006, .035, L)) * (1. - sky); c = mix(c, c * .55, dk * smoothstep(.55, .95, hz) * ink * .38);
  c = mix(c, inkC, ln * ink * .92);
  vec2 q = v - .5; float vg = dot(q, q); c *= 1. - smoothstep(.18, .66, vg) * .5;
  c = mix(c, vec3(dot(c, vec3(.33))) * vec3(.62, .8, 1.25), focus * .72 * smoothstep(.0, .22, vg + .06));
  c = mix(c, vec3(.42, .0, .015), smoothstep(.12, .5, vg) * clamp(hurt * .75 + danger * .35, 0., .85));
  if (cut > .5) c = mix(vec3(.86, .8, .66), vec3(.006, .005, .01), step(.13, dot(c, vec3(.3, .55, .15))));
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (ign(gl_FragCoord.xy + fract(time * 7.) * 61.) - .5) / 160.;
  gl_FragColor = vec4(c, 1.);
}`;
// FXAA: rounds off whatever the ink pass left jagged
const SMOOTH = `varying vec2 v; uniform sampler2D t; uniform vec2 px; const vec3 K = vec3(.299, .587, .114);
void main(){ vec3 m = texture2D(t, v).rgb; float M = dot(m, K), a = dot(texture2D(t, v + vec2(-px.x, px.y)).rgb, K), b = dot(texture2D(t, v + px).rgb, K), c = dot(texture2D(t, v - px).rgb, K), e = dot(texture2D(t, v + vec2(px.x, -px.y)).rgb, K);
  float lo = min(M, min(min(a, b), min(c, e))), hi = max(M, max(max(a, b), max(c, e))); if (hi - lo < max(.035, hi * .1)) { gl_FragColor = vec4(m, 1.); return; }
  vec2 g = vec2((c + e) - (a + b), (b + e) - (a + c)); float r = max((a + b + c + e) * .03125, .0078); g = clamp(g / (min(abs(g.x), abs(g.y)) + r), -8., 8.) * px;
  vec3 A = .5 * (texture2D(t, v + g * (1. / 3. - .5)).rgb + texture2D(t, v + g * (2. / 3. - .5)).rgb), B = A * .5 + .25 * (texture2D(t, v - g * .5).rgb + texture2D(t, v + g * .5).rgb); float l = dot(B, K); gl_FragColor = vec4(l < lo || l > hi ? A : B, 1.); }`;
// biome grades: cold rain-forest dusk, ember desert under a black sun, drowned moonlit crypt
export const GRADES = [
  { shadow: [0.62, 0.82, 1.02], light: [1.08, 0.98, 0.82], sat: 0.84, gain: 1.52, contrast: 1.2 },
  { shadow: [0.78, 0.62, 0.72], light: [1.1, 0.97, 0.8], sat: 0.92, gain: 1.62, contrast: 1.2 },
  { shadow: [0.6, 0.7, 1.0], light: [0.94, 1.02, 0.98], sat: 0.8, gain: 1.78, contrast: 1.17, warm: 1 },
];
const BASE = { msaa: 0, ao: 0, bloom: 0, rays: 0 };
export function createPost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); sc.add(quad); quad.frustumCulled = false;
  const V2 = () => ({ value: new THREE.Vector2() }), T = (t = null) => ({ value: t }), HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, rt = (o = HF) => new THREE.WebGLRenderTarget(4, 4, o);
  const mat = (f, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms, depthTest: false, depthWrite: false, ...extra });
  const flat = (v) => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1); t.needsUpdate = true; return t; }, white = flat(255), black = flat(0);
  let A = null, G = BASE; const B = rt(), C = rt({ minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }), O1 = rt(), O2 = rt(), R = rt(), R2 = rt(), M = [rt(), rt(), rt(), rt(), rt()];
  const near = { value: 0.1 }, far = { value: 400 }, d = T(), raw = T(), px = V2(), pb = V2(), ph = V2(), p1 = V2();
  const mPaint = mat(PAINT, { t: raw, px: pb }), mAO = mat(AO, { d, near, far, tf: V2(), px: ph, cnt: { value: 12 } }), mBlur = mat(AOB, { t: T(), dir: V2() }), mHot = mat(HOT, { t: raw, px }), mDown = mat(DOWN, { t: T(), px: p1 }), mUp = mat(UP, { t: T(), px: p1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true }), mSoft = mat(UP, { t: T(), px: p1 }), mRays = mat(RAYS, { d, sun: V2(), asp: { value: 1 } }), mSmooth = mat(SMOOTH, { t: T(C.texture), px });
  const u = { t: T(B.texture), raw, d, ao: T(white), glow: T(black), rays: T(black), px, near, far, unit: { value: 1 }, fx: { value: 1 }, shaft: { value: 0 }, sunC: { value: new THREE.Color(1, 1, 1) }, time: { value: 0 }, hurt: { value: 0 }, focus: { value: 0 }, cut: { value: 0 }, danger: { value: 0 }, ink: { value: 1 }, paint: { value: 1 }, shadow: { value: new THREE.Vector3() }, light: { value: new THREE.Vector3() }, inkC: { value: new THREE.Vector3(0.006, 0.005, 0.01) }, sat: { value: 1 }, warm: { value: 0 }, gain: { value: 1 }, contrast: { value: 1 } };
  const mInk = mat(INK, u), sz = new THREE.Vector2(), sun = new THREE.Vector3(), fwd = new THREE.Vector3();
  const go = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(sc, cam); };
  function size(w, h) {
    if (A && A.width === w && A.height === h && A.samples === G.msaa) return;
    if (!A || A.samples !== G.msaa) { A?.depthTexture?.dispose(); A?.dispose(); A = new THREE.WebGLRenderTarget(w, h, { ...HF, depthBuffer: true, samples: G.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }); raw.value = A.texture; d.value = A.depthTexture; } else A.setSize(w, h);
    // the brushwork keeps its size on any screen: full detail comes from the raw image, strokes from this smaller one
    const k = Math.min(1, Math.sqrt(2.1e6 / (w * h))), at = (r, a, b) => r.setSize(Math.max(1, a | 0), Math.max(1, b | 0)); at(B, w * k, h * k); at(C, w, h); at(O1, w / 2, h / 2); at(O2, w / 2, h / 2); at(R, w / 4, h / 4); at(R2, w / 4, h / 4); M.forEach((m, i) => at(m, w / 2 ** (i + 1), h / 2 ** (i + 1)));
    px.value.set(1 / w, 1 / h); pb.value.set(1 / B.width, 1 / B.height); ph.value.set(1 / O1.width, 1 / O1.height); u.unit.value = Math.max(0.8, h / 1080);
  }
  const P = { u, enabled: true, paint: true,
    grade(i) { const g = GRADES[i] || GRADES[0]; u.shadow.value.fromArray(g.shadow); u.light.value.fromArray(g.light); u.sat.value = g.sat; u.gain.value = g.gain; u.contrast.value = g.contrast; u.warm.value = g.warm || 0; },
    quality(g) { G = { ...BASE, ...g }; },
    // draws scene to screen in the house style; any module may call it for its own scenes (menus, previews).
    // scene.userData.sun = { dir, color, k } turns on sun shafts for that scene
    render(scene, camera, biome = 0) {
      if (!P.enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.getDrawingBufferSize(sz); size(sz.x, sz.y); P.grade(biome); near.value = camera.near; far.value = camera.far; u.paint.value = P.paint ? 1 : 0;
      renderer.info.autoReset = false; renderer.info.reset(); const ac = renderer.autoClear; renderer.autoClear = true;
      renderer.setRenderTarget(A); renderer.render(scene, camera); renderer.autoClear = false; if (P.paint) go(mPaint, B);
      if (G.ao) { const y = Math.tan(camera.fov * Math.PI / 360) / camera.zoom; mAO.uniforms.tf.value.set(y * camera.aspect, y); mAO.uniforms.cnt.value = G.ao; go(mAO, O1); const b = mBlur.uniforms; b.t.value = O1.texture; b.dir.value.set(ph.value.x, 0); go(mBlur, O2); b.t.value = O2.texture; b.dir.value.set(0, ph.value.y); go(mBlur, O1); u.ao.value = O1.texture; } else u.ao.value = white;
      if (G.bloom) { go(mHot, M[0]); for (let i = 1; i < M.length; i++) { mDown.uniforms.t.value = M[i - 1].texture; p1.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); go(mDown, M[i]); } for (let i = M.length - 1; i > 0; i--) { mUp.uniforms.t.value = M[i].texture; p1.value.set(1 / M[i].width, 1 / M[i].height); go(mUp, M[i - 1]); } u.glow.value = M[0].texture; } else u.glow.value = black;
      const S = scene.userData.sun; u.shaft.value = 0; u.rays.value = black; if (G.rays && S) { camera.getWorldDirection(fwd); const f = fwd.dot(S.dir); if (f > 0.15) { sun.setFromMatrixPosition(camera.matrixWorld).addScaledVector(S.dir, 200).project(camera); mRays.uniforms.sun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5); mRays.uniforms.asp.value = camera.aspect; const k = Math.min(1, (f - 0.15) * 2.5) * Math.max(0, 1.6 - Math.max(Math.abs(sun.x), Math.abs(sun.y)) * 0.5); if (k > 0.01) { go(mRays, R); mSoft.uniforms.t.value = R.texture; p1.value.set(1.5 / R.width, 1.5 / R.height); go(mSoft, R2); mSoft.uniforms.t.value = R2.texture; p1.value.set(2.5 / R.width, 2.5 / R.height); go(mSoft, R); u.rays.value = R.texture; u.shaft.value = k * S.k; u.sunC.value.copy(S.color); } } }
      go(mInk, C); go(mSmooth, null); renderer.clearDepth();
      // layer 2 = crisp overlay (damage numbers): drawn after the brushwork, no scene depth, no background
      const bg = scene.background, sh = renderer.shadowMap.autoUpdate, mask = camera.layers.mask; scene.background = null; renderer.shadowMap.autoUpdate = false; camera.layers.set(2); renderer.render(scene, camera); camera.layers.mask = mask; scene.background = bg; renderer.shadowMap.autoUpdate = sh; renderer.autoClear = ac;
    } };
  return P;
}
