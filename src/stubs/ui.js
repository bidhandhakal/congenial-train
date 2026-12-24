export function createUI(game) {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:8px;top:8px;color:#fff;font:14px monospace;white-space:pre;z-index:5'; document.body.append(d);
  const auto = (s) => new Promise(r => setTimeout(() => { s?.choose?.(0); r(0); }, 50));
  return { sfx() {}, showMenu() { d.textContent = 'STUB MENU - click to start'; d.onclick = () => { d.onclick = null; game.startRun({}); }; }, renderMenu() {}, showOffers: auto, showItem: () => auto(), showShop: async () => {}, showChoice: async () => 0, showPause() {}, hidePause() {}, showRunEnd({ victory }) { setTimeout(() => game.toMenu(), 1500); }, resize() {},
    update() { const r = game.run; if (r) d.textContent = `HP ${game.actors.player.hp | 0}  LV ${r.level} XP ${r.xp | 0}/${r.xpNext} KILLS ${r.kills} GOLD ${r.gold | 0} T ${r.stageTime | 0} N ${game.actors.enemies.list.length} FPS ${game.fps | 0} ${game.world?.nearest?.prompt || ''}`; } };
}
