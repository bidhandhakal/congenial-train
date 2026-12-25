// Runs before the game: a clock we can stop and step by hand, seeded randomness, and CSS animations tied to that clock.
(() => {
  const rp = performance.now.bind(performance), rr = window.requestAnimationFrame.bind(window), rst = window.setTimeout.bind(window), rct = window.clearTimeout.bind(window);
  let man = false, now = 0, id = 1e9, rafs = []; const timers = new Map(), anims = new Map(), done = new WeakSet();
  performance.now = () => man ? now : rp();
  window.requestAnimationFrame = (f) => { rafs.push(f); return ++id; };
  window.setTimeout = (f, ms = 0, ...a) => { if (!man) return rst(f, ms, ...a); timers.set(++id, { f, a, at: now + ms }); return id; };
  window.clearTimeout = (i) => { timers.delete(i); if (i < 1e9) rct(i); };
  const pump = () => { if (!man) { const q = rafs; rafs = []; const t = rp(); for (const f of q) f(t); rr(pump); } }; rr(pump);
  const syncAnims = () => { for (const a of document.getAnimations()) { if (done.has(a)) continue; let s = anims.get(a); if (s === undefined) { a.pause(); anims.set(a, s = now); } const end = a.effect.getComputedTiming().endTime; if (now - s >= end) { a.finish(); anims.delete(a); done.add(a); } else a.currentTime = now - s; } };
  window.__cap = {
    seed(s) { Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
    freeze() { now = rp(); man = true; syncAnims(); },
    step(ms) { now += ms; for (const [k, t] of [...timers]) if (t.at <= now) { timers.delete(k); t.f(...t.a); } const q = rafs; rafs = []; for (const f of q) f(now); syncAnims(); },
  };
})();
