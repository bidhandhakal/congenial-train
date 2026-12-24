// full run by bot, no god mode: farm each stage for FARM s, loot like a normal player, fight boss, go on
(async()=>{const g=__game,t0=performance.now(),out=[];const FARM=+(g.debug.get('farm')||330),wait=()=>new Promise(r=>setTimeout(r,0));
const drain=async()=>{let i=0;while(g.modalOpen&&i++<400)await wait()};
for(let s=0;s<3&&g.run&&!g.run.over;s++){let loot=0;const P=g.actors.player;
 for(let t=0;t<FARM&&!g.run.over;t+=30){await g.actors.bot.run(30,999);await drain();if(g.run.over)break;if(loot<8){loot++;g.combat.grantItem(g.combat.rollItem({}));if(loot%2)g.combat.offerShrine();await drain()}}
 out.push(`S${s+1} farm: ${g.actors.bot.line()} dmgTaken${g.run.damageTaken|0}`);if(g.run.over)break;
 const gate=g.world.interactables.find(i=>i.type==='portal');P.teleport(g.world.spawn);g.actors.enemies.spawnBoss(g.run.stage.boss,gate.pos.clone().lerp(g.world.spawn,.6));let bt=0;
 while(!g.run.bossDead&&!g.run.over&&bt<240&&performance.now()-t0<100000){await g.actors.bot.run(5,999);await drain();bt+=5}
 out.push(`S${s+1} boss ${g.run.bossDead?'DEAD':'alive'} after ${bt}s: ${g.actors.bot.line()}`);if(!g.run.bossDead)break;g.actors.bot.run&&g.nextStage();if(s===2)break}
out.push('over='+g.run?.over+' victory='+g.run?.victory+' stage='+(g.run?.stageIndex+1)+' wall='+((performance.now()-t0)/1000|0)+'s');return out})()
