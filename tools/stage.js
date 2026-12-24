(async()=>{const g=__game,t0=performance.now(),out=[],S=+(g.debug.get('stage')||0),wait=()=>new Promise(r=>setTimeout(r,0)),drain=async()=>{let i=0;while(g.modalOpen&&i++<400)await wait()};
const L=[1,31,47][S],I=[0,9,18][S],P=g.actors.player;for(let i=1;i<L;i++){g.combat.addXp(Math.ceil((g.run.xpNext-g.run.xp)/g.stats.get('xpGain')));await drain()}for(let i=0;i<I;i++){g.combat.grantItem(g.combat.rollItem({}));if(i%2){g.combat.offerShrine();await drain()}}
g.run.time=S*360;P.hp=g.stats.get('maxHp');P.heal(9999);
for(let t=0;t<330&&!g.run.over;t+=30){await g.actors.bot.run(30,999);await drain();if(t<240&&!g.run.over){g.combat.grantItem(g.combat.rollItem({}));if(t%60)g.combat.offerShrine();await drain()}}
out.push(`farm ${g.actors.bot.line()} dmg${g.run.damageTaken|0} max${g.stats.get('maxHp')|0}`);
if(!g.run.over){const gate=g.world.interactables.find(i=>i.type==='portal');g.actors.enemies.spawnBoss(g.run.stage.boss,gate.pos.clone().lerp(P.pos,.6));let bt=0;while(!g.run.bossDead&&!g.run.over&&bt<240&&performance.now()-t0<50000){await g.actors.bot.run(5,999);await drain();bt+=5}out.push(`boss ${g.run.bossDead?'DEAD':'alive'} ${bt}s: ${g.actors.bot.line()}`)}
out.push('wall='+((performance.now()-t0)/1000|0));return out.join(' | ')})()
