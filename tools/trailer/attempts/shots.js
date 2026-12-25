// "Attempt 47": the second trailer. Played through the real HUD and, mostly, the real game camera.
// Loaded after ../shots.js. A hit from anything is fatal once lethal() is on; the enemies do the rest.
var lethal = () => { const p = P(); if (p._leth) return; p._leth = 1; const d = p.damage; p.damage = (a, s) => p.dead ? 0 : (p.invuln = 0, p.shield = 0, G().god = false, d.call(p, p.hp + 3, s)); };
var facts = (o) => Object.assign(G().run, o), quietly = () => { G().actors.director.update = () => {}; };
var put = (type, x, z) => G().actors.enemies.spawn(type, { x, y: ground(x, z) + 0.1, z });
var ahead = (f, q = 0, a = gateDir()) => { const p = P().pos; return [p.x + Math.sin(a) * f - Math.cos(a) * q, p.z + Math.cos(a) * f + Math.sin(a) * q]; };
var look = (yaw) => { G().actors.rig.yaw = yaw; };
var walk = (a, k = 1, o) => drive(Math.sin(a) * k, Math.cos(a) * k, o);
var still2 = () => { const i = G().actors.input; i.override = { x: 0, z: 0, jump: false, slide: false }; };
// what the save remembers about earlier attempts
var rec = (boss) => { const d = G().ui._.U.save?.d ?? G().ui._.save.d; Object.assign(d.rec.boss, boss); d.rec.stage = 1; d.best.time = 640; };
var base = (o) => ({ hud: true, ui: true, ...o });
var intro = (sec = 0.8) => { const a = gateDir(); look(a); warm(sec, () => { G().actors.enemies.clear(); look(a); walk(a); }); return a; };
// 1: one mushroom
SHOTS.t1 = base({ q: 'autostart=grubb&stage=0&seed=21', dur: 6.5, setup(g) { quietly(); this.a = intro(); g.combat.weapons.length = 0; lethal(); put('shroom', ...ahead(26, 0.2)); facts({ time: 22, stageElapsed: 22, kills: 0, level: 1 }); }, frame(t) { look(this.a); P().dead ? still2() : walk(this.a, 0.9); }, cam(t, c) { orb(c, P().pos, this.a + Math.PI + 0.12, 0.2, 6.2, { up: 1.3, fov: 58 }); } });
// 2: runs from the wolves, at the camera
SHOTS.t2 = base({ q: 'autostart=grubb&stage=0&seed=21', dur: 9, setup(g) { quietly(); this.a = intro(0.5); g.combat.weapons.length = 0; for (let i = 0; i < 9; i++) put('wolfling', ...ahead(-8 - (i / 3 | 0) * 1.6, (i % 3 - 1) * 1.8, this.a)); lethal(); facts({ time: 71, stageElapsed: 71, kills: 9, level: 2, damageBy: { bat: 214 } }); }, frame(t) { P().dead ? still2() : walk(this.a, t > 1.5 ? 0.45 : 0.85); }, cam(t, c) { orb(c, P().pos, this.a + 0.28, 0.1, 5.4, { up: 1.1, fov: 60 }); } });
// 3: a watcher, from far away
SHOTS.t3 = base({ q: 'autostart=grubb&stage=0&seed=21', dur: 5, setup(g) { quietly(); this.a = intro(); g.combat.weapons.length = 0; for (const q of [-3, 0, 3]) put('peeper', ...ahead(12, q, this.a)); lethal(); facts({ time: 158, stageElapsed: 158, kills: 64, level: 5, damageBy: { bat: 3120 } }); }, frame(t) { look(this.a); P().dead ? still2() : walk(this.a, 0.35); }, cam(t, c) { orb(c, P().pos, this.a + Math.PI - 0.3, 0.14, 6.2, { up: 1.5, fov: 58 }); } });
// the quick ones
var quick = (hero, kinds, n, r, seed) => base({ q: `autostart=${hero}&stage=0&seed=${seed}`, dur: 2.8, setup(g) { quietly(); field(); g.combat.weapons.length = 0; ring(kinds, n, r, P().pos, { spread: 3, jit: 0.4 }); lethal(); facts({ time: 200, level: 6 }); }, frame(t) { const y = seed + t * 0.5; P().dead ? still2() : walk(y, 0.6); }, cam(t, c) { orb(c, P().pos, seed * 0.7 + t * 0.2, 0.2, 6.2, { up: 1.1, fov: 60, roll: seed % 2 ? 0.05 : -0.05 }); } });
SHOTS.m1 = quick('cappo', ['goblin', 'shroom'], 12, 3.4, 3); SHOTS.m2 = quick('jangles', ['ent'], 4, 5, 4); SHOTS.m3 = quick('quack', ['wolfling', 'goblin'], 14, 6, 7); SHOTS.m4 = quick('toasty', ['shroom', 'goblin', 'wolfling'], 60, 6, 8); SHOTS.m5 = quick('gertrude', ['shroom'], 8, 5, 21);
// the gate
var king = (o) => base({ ui: !o.win, q: `autostart=${o.hero || 'grubb'}&stage=${o.stage || 0}&seed=${o.seed || 21}&bot=2`, dur: o.dur || 7, skip: o.skip || 0, setup(g) { bcam.y = bcam.p = undefined; give(o.give || { bat: 5 }); boss(o.boss || 'stumpking'); o.setup?.(g, this); g.actors.bot && (this.b = g.actors.bot); }, frame(t, g) { const b = g.actors.bot; if (t >= (o.stop ?? 0)) { b && (b.still = true); lethal(); } o.frame?.(t, g, this); }, cam: o.cam });
SHOTS.b0 = king({ dur: 7.7, setup: () => facts({ time: 431, stageElapsed: 431, kills: 402, level: 14, chests: 5, perfects: 2, _perfects: 2, damageBy: { bat: 14210, axe: 6330 } }), cam: (t, c) => bcam(c, { dist: 5.2, fov: 46, look: 0.6 }) });
SHOTS.b1 = king({ hero: 'cappo', stop: 2, skip: 2, dur: 2.6, cam: (t, c) => bcam(c, { dist: 6, fov: 60, off: -0.4 }) });
SHOTS.b2 = king({ hero: 'wizzo', seed: 5, stop: 2.6, skip: 2.2, dur: 5, cam: (t, c) => bcam(c, { dist: 5.6, fov: 62 }) });
SHOTS.b3 = king({ hero: 'sirloin', seed: 12, stop: 5, skip: 6, dur: 2.8, cam: (t, c) => bcam(c, { dist: 6, fov: 60, off: 0.7 }) });
// so close
SHOTS.n1 = king({ dur: 9, stop: 4.2, skip: 1.5, setup(g) { facts({ time: 598, stageElapsed: 418, kills: 1204, level: 27, chests: 11, _perfects: 24, damageBy: { bat: 38400, axe: 21900, bone: 11200 } }); rec({ stumpking: 1.04 }); }, frame(t, g) { const B = g.actors.enemies.boss; if (B) B.hp = Math.max(1, B.maxHp * (0.013 + 0.02 * Math.max(0, 1 - t / 4))); } });
// 47
SHOTS.v1 = king({ win: 1, setup: () => facts({ time: 520, stageElapsed: 415, kills: 1496, level: 33 }), skip: 10, dur: 2.4, stop: 99, give: { bat: 8, axe: 5 }, cam: (t, c) => bcam(c, { dist: 5.8, fov: 62, off: 0.3 }) });
SHOTS.v2 = king({ win: 1, setup: () => facts({ time: 520, stageElapsed: 415, kills: 1496, level: 33 }), skip: 2.4, dur: 6, stop: 99, seed: 5, give: { bat: 8, bone: 6 }, cam: (t, c) => bcam(c, { dist: 5.4, fov: 62, off: -0.5 }) });
SHOTS.v3 = base({ ui: false, q: 'autostart=grubb&god&stage=0&seed=21', dur: 1.9, setup(g) { give({ bat: 7, bone: 5 }); quietly(); field(20, 4); const p = P().pos; this.a = -Math.PI / 2; look(this.a); warm(0.4, () => { g.actors.enemies.clear(); look(this.a); walk(this.a); }); for (let i = 0; i < 44; i++) put(['shroom', 'goblin', 'wolfling'][i % 3], p.x - 5 - i * 0.62, p.z + (Math.random() - 0.5) * 6); facts({ kills: 611, level: 19, time: 350 }); }, frame(t) { P().slideCharges = 2; walk(this.a + Math.sin(t * 5) * 0.55, 1, { slide: (t % 0.62) < 0.5 }); }, cam(t, c) { orb(c, P().pos, this.a + Math.PI + Math.sin(t * 2.4) * 0.2, 0.16, 5.4, { up: 1.1, fov: 72, roll: Math.sin(t * 5) * 0.07 }); } });
SHOTS.v4 = base({ ui: false, q: 'autostart=grubb&god&stage=0&seed=21&bot=1', dur: 1.9, skip: 1.3, setup(g) { field(); give({ bat: 9, axe: 9, lightning: 8, bees: 8 }); horde(['goblin', 'shroom', 'wolfling', 'ent'], 140, 6, 20); facts({ kills: 1388, level: 31, time: 402 }); }, cam(t, c) { hcam(t - 1.3, c, 2.4, { pitch: 0.4, dist: 11, sp: 0.3 }); } });
SHOTS.v5 = king({ win: 1, setup: () => facts({ time: 520, stageElapsed: 415, kills: 1496, level: 33 }), dur: 6.4, stop: 99, seed: 21, give: { bat: 9, axe: 7 }, skip: 0.8, frame(t, g, s) { const B = g.actors.enemies.boss; if (B && t > 2.6 && !s.k && !B.brain?.trans) { s.k = 1; B.immune = 0; B.filter = null; B.hp = 1; g.actors.enemies.damage(B, 60, { source: 'bat' }); } }, cam: (t, c) => bcam(c, { dist: 6.2, fov: 60 }) });
// the second one
SHOTS.x1 = king({ stage: 1, seed: 5, boss: 'pharaoh', dur: 9, setup: () => facts({ time: 688, stageElapsed: 14, kills: 1561, level: 34, chests: 14, _perfects: 41, damageBy: { bat: 52211, axe: 31877, bone: 20954 } }), cam: (t, c) => bcam(c, { dist: 4.6, fov: 40, look: 0.72, off: 0.5 }) });
// behind the title: the hero, still there
SHOTS.z2 = { q: '', dur: 7, setup(g) { warm0(g, 60); }, cam(t, c) { c.clearViewOffset(); c.up.set(0, 1, 0); c.position.set(3.4, 1.1, 5.2 + t * 0.2); c.lookAt(4.6, 2.9, -4); c.fov = 46; c.updateProjectionMatrix(); } };
// lean in on the last page while it is being read
{ const f = __cap_frame; let z = 0, el = null; __cap_frame = (i) => { f(i); const e = document.querySelector('#mc .endp') || document.querySelector('.endp'); if (!e) return; if (e !== el) { el = e; z = T; } e.style.transformOrigin = '28% 48%'; e.style.scale = 1.13 + 0.014 * (T - z); }; }
