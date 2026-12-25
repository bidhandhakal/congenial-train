// The house style: painted dark storybook. Scene -> Kuwahara brushwork -> ink lines, hatching, biome grade.
import * as THREE from 'three';
const VS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const PAINT = `varying vec2 v; uniform sampler2D t; uniform vec2 px;
// 4-sector Kuwahara: keeps edges, melts texture noise into strokes
void sec(vec2 a, vec2 b, inout vec3 best, inout float mv){ vec3 m = vec3(0.), s = vec3(0.); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec3 c = min(texture2D(t, v + (a * float(i) + b * float(j)) * px).rgb, vec3(4.)); m += c; s += c * c; } m /= 16.; s = abs(s / 16. - m * m); float q = s.r + s.g + s.b; if (q < mv) { mv = q; best = m; } }
void main(){ vec3 c = vec3(0.); float mv = 1e9; sec(vec2(1,0), vec2(0,1), c, mv); sec(vec2(-1,0), vec2(0,1), c, mv); sec(vec2(1,0), vec2(0,-1), c, mv); sec(vec2(-1,0), vec2(0,-1), c, mv); gl_FragColor = vec4(c, 1.); }`;
const INK = `varying vec2 v; uniform sampler2D t, raw, d; uniform vec2 px; uniform float near, far, time, hurt, focus, ink, paint, danger; uniform vec3 shadow, light, inkC; uniform float sat, gain, contrast, cut;
float lin(vec2 u){ float z = texture2D(d, u).x * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec3 c = mix(texture2D(raw, v).rgb, texture2D(t, v).rgb, paint);
  float z = lin(v), wob = vn(v / px * .035) ; vec2 o = px * (1.1 + 1.3 * wob) * clamp(26. / z, .55, 1.5);
  float a = lin(v + vec2(o.x, 0.)), b = lin(v - vec2(o.x, 0.)), e = lin(v + vec2(0., o.y)), f = lin(v - vec2(0., o.y));
  float lap = max(abs(a + b - 2. * z), abs(e + f - 2. * z)) / z; float line = smoothstep(.035, .13, lap) * (1. - smoothstep(45., 110., z));
  float L = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(L), c, sat * (1. - hurt * .6)));
  // split tone + filmic shoulder; saturated warm light (danger, embers) keeps its colour
  c *= mix(shadow, light, smoothstep(.02, .55, L)) * gain; c = c * (1. + c * .12) / (1. + c * .55); c = pow(max(c, 0.), vec3(contrast)); L = dot(c, vec3(.2126, .7152, .0722));
  // hatching lives only in the darks
  vec2 s = v / px; float hz = sin((s.x + s.y) * .78 + wob * 2.5) * .5 + .5, hz2 = sin((s.x - s.y) * .78 + wob * 2.5) * .5 + .5, sky = step(far * .9, z); float dk = (1. - smoothstep(.01, .045, L)) * (1. - sky);
  c = mix(c, c * .52, dk * smoothstep(.6, .9, hz) * ink * .5); c = mix(c, c * .5, (1. - smoothstep(.004, .03, L)) * (1. - sky) * smoothstep(.65, .92, hz2) * ink * .45);
  c = mix(c, inkC, line * ink * .93);
  vec2 q = v - .5; float vg = dot(q, q); c *= 1. - smoothstep(.16, .62, vg) * .6; c += (vn(s * .22) - .5) * .012;
  c = mix(c, vec3(dot(c, vec3(.33))) * vec3(.62, .8, 1.25), focus * .72 * smoothstep(.0, .22, vg + .06));
  c = mix(c, vec3(.42, .0, .015), smoothstep(.12, .5, vg) * clamp(hurt * .75 + danger * .35, 0., .85));
  if (cut > .5) c = mix(vec3(.86, .8, .66), vec3(.006, .005, .01), step(.13, dot(c, vec3(.3, .55, .15))));
  gl_FragColor = vec4(c, 1.); 
  #include <colorspace_fragment>
}`;
// biome grades: cold rain-forest dusk, ember desert under a black sun, drowned moonlit crypt
export const GRADES = [
  { shadow: [0.62, 0.8, 0.98], light: [1.06, 0.97, 0.82], sat: 0.56, gain: 1.5, contrast: 1.12 },
  { shadow: [0.8, 0.62, 0.66], light: [1.07, 0.97, 0.84], sat: 0.72, gain: 1.6, contrast: 1.12 },
  { shadow: [0.62, 0.7, 0.95], light: [0.92, 1.02, 0.98], sat: 0.6, gain: 1.75, contrast: 1.1 },
];
export function createPost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); sc.add(quad); quad.frustumCulled = false;
  const px = { value: new THREE.Vector2() }, opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const A = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), B = new THREE.WebGLRenderTarget(4, 4, { ...opt, depthBuffer: false });
  const m1 = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: PAINT, uniforms: { t: { value: A.texture }, px }, depthTest: false, depthWrite: false });
  const u = { t: { value: B.texture }, raw: { value: A.texture }, d: { value: A.depthTexture }, px, near: { value: 0.1 }, far: { value: 400 }, time: { value: 0 }, hurt: { value: 0 }, focus: { value: 0 }, cut: { value: 0 }, danger: { value: 0 }, ink: { value: 1 }, paint: { value: 1 }, shadow: { value: new THREE.Vector3() }, light: { value: new THREE.Vector3() }, inkC: { value: new THREE.Vector3(0.006, 0.005, 0.01) }, sat: { value: 1 }, gain: { value: 1 }, contrast: { value: 1 } };
  const m2 = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: INK, uniforms: u, depthTest: false, depthWrite: false }), sz = new THREE.Vector2();
  const P = { u, enabled: true, paint: true,
    grade(i) { const g = GRADES[i] || GRADES[0]; u.shadow.value.fromArray(g.shadow); u.light.value.fromArray(g.light); u.sat.value = g.sat; u.gain.value = g.gain; u.contrast.value = g.contrast; },
    // draws scene to screen in the house style; any module may call it for its own scenes (menus, previews)
    render(scene, camera, biome = 0) {
      if (!P.enabled) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.getDrawingBufferSize(sz); if (A.width !== sz.x || A.height !== sz.y) { A.setSize(sz.x, sz.y); B.setSize(sz.x, sz.y); } px.value.set(1 / sz.x, 1 / sz.y); P.grade(biome); u.near.value = camera.near; u.far.value = camera.far; u.paint.value = P.paint ? 1 : 0;
      renderer.info.autoReset = false; renderer.info.reset(); const ac = renderer.autoClear; renderer.autoClear = true;
      renderer.setRenderTarget(A); renderer.render(scene, camera); if (P.paint) { quad.material = m1; renderer.setRenderTarget(B); renderer.render(sc, cam); } quad.material = m2; renderer.setRenderTarget(null); renderer.render(sc, cam);
      // layer 2 = crisp overlay (damage numbers): drawn after the brushwork, no scene depth, no background
      const bg = scene.background, sh = renderer.shadowMap.autoUpdate, mask = camera.layers.mask; scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; camera.layers.set(2); renderer.render(scene, camera); camera.layers.mask = mask; scene.background = bg; renderer.shadowMap.autoUpdate = sh; renderer.autoClear = ac;
    } };
  return P;
}
