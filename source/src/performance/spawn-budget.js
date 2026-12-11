import {SINGLE_STAGE,SINGLE_STAGE_FIRST_HORDE_AT,isSoloNormalOpening,scaleZoneTime,wavePace} from '../data/lite-rules.js';
import {roomMonster} from '../world/room-monsters.js';

// Shared by natural spawns, event waves and summoned ordinary enemies.
// Elites belong to the ordinary budget; bosses, capture actors and allies do not.
export const SPECIAL_ACTORS=2|4|128|2048|4096|8192|16384|32768|65536|131072;
export const MAX_ORDINARY=200;
const FIRST_ZONE_LIMIT=120;
export const POST_BOSS_FILL_SECONDS=10;
const SINGLE_STAGE_DENSITY=1.2;
function preBossEnemyLimit(mode='standard',stage=1){
  if(mode===SINGLE_STAGE || (stage===1 && (mode==='standard' || mode==='classic')))return FIRST_ZONE_LIMIT;
  return MAX_ORDINARY;
}
export const SPAWN_RATE_SCALE=.5;
export const ENEMY_HEALTH_SCALE = 0.5;
export const ENEMY_DAMAGE_SCALE = 0.5;
export const ENEMY_XP_SCALE = 1.25;
const zoneCaps=Object.freeze([14,32,44,56,72,90,115,140,160,180,MAX_ORDINARY]);
const normalMultiOpeningCaps=Object.freeze([14,32,44,56,72,83,98,115,135,162,MAX_ORDINARY]);
const longRunCaps=Object.freeze([5,15,30,50,70,90,115,140,160,180,200]);
const longRunFirstCaps=Object.freeze([5,25,...longRunCaps.slice(2)]);
// Halve the opening density and refill rate, then gradually restore both.
const openingScale = seconds => .5 + .5 * Math.max(0, Math.min(1, ((Number(seconds)||0) - scaleZoneTime(30)) / scaleZoneTime(30)));
function singleStageDensity(seconds,mode){
  return mode===SINGLE_STAGE && seconds>=SINGLE_STAGE_FIRST_HORDE_AT ? SINGLE_STAGE_DENSITY : 1;
}
export function ordinaryLimit(seconds,stage=1,mode='standard',normalOpening=false){
  const pace=wavePace(mode);
  const minute=Math.max(0,Math.min(10,(Number(seconds)||0)*pace/60)),index=Math.floor(minute);
  const shortZoneCaps=normalOpening && mode==='standard' ? normalMultiOpeningCaps : zoneCaps;
  const caps=pace>1?shortZoneCaps:stage===1?longRunFirstCaps:longRunCaps;
  const density=singleStageDensity(seconds,mode);
  const from=caps[index]*density,to=(caps[index+1]??caps[index])*density;
  const limit=from+(to-from)*(minute-index);
  return Math.min(preBossEnemyLimit(mode,stage),Math.floor(limit * (pace > 1 ? openingScale(seconds) : 1)));
}
export function naturalCreditRate(baseRate,seconds,stage,mode='standard',normalOpening=false){
  const pace=wavePace(mode);
  if(pace>1){
    const openingBonus=(stage===1?3.2:2.4)*Math.max(0,Math.min(1,(scaleZoneTime(90)-seconds)/scaleZoneTime(45)));
    const refillScale=normalOpening && mode==='standard'
      ? 1 - .2 * Math.max(0,Math.min(1,(seconds-scaleZoneTime(120))/scaleZoneTime(120))) : 1;
    const refillDensity=seconds<scaleZoneTime(300) ? singleStageDensity(seconds,mode) : 1;
    return (baseRate*SPAWN_RATE_SCALE*pace+openingBonus)*openingScale(seconds)*refillScale*refillDensity;
  }
  const openingBonus = stage === 1 ? 0.65 * Math.max(0, Math.min(1, (120 - seconds) / 60)) : 0;
  return baseRate*SPAWN_RATE_SCALE+openingBonus;
}
export function postBossEnemyLimit(elapsed){
  const seconds=Math.max(0,elapsed)+1e-9;
  if(seconds<POST_BOSS_FILL_SECONDS)return Math.floor(seconds*FIRST_ZONE_LIMIT/POST_BOSS_FILL_SECONDS);
  return Math.min(MAX_ORDINARY,FIRST_ZONE_LIMIT+30*Math.floor((seconds-POST_BOSS_FILL_SECONDS)/10));
}
function zoneEnemyLimit(run){
  if(run.survival)return run.stageCleared ? 0 : run.survival.limit;
  const clearedAt=run.bossWave?.clearedAt;
  return clearedAt==null ? preBossEnemyLimit(run.mode,run.stage) : postBossEnemyLimit(run.stageTime-clearedAt);
}
function seatLimit(total,coop){
  if(!coop)return total;
  const {size,budgetRank}=coop;
  return Math.floor(total/size)+(budgetRank<total%size?1:0);
}
export function countLivingZoneMonsters(enemies){
  let living=0;
  for(let id=enemies.firstAlive??0;id<enemies.n;id++){
    if(enemies.alive[id]&&!enemies.dying[id]&&roomMonster(enemies.flags[id]))living++;
  }
  return living;
}
export function zonePopulationFull(run){
  if(run.endless||run.tower||(run.bossSpawned&&run.bossWave?.clearedAt==null))return false;
  const limit=seatLimit(zoneEnemyLimit(run),run.coop);
  return run.enemies.count>=limit&&countLivingZoneMonsters(run.enemies)>=limit;
}
export function runOrdinaryLimit(run,waveSlots=0){
  let total=zoneEnemyLimit(run);
  if(run.survival)return total;
  if(run.bossWave?.clearedAt==null){
    const scheduled=ordinaryLimit(run.endless?run.time:run.stageTime,run.stage,run.mode,isSoloNormalOpening(run));
    total=Math.min(scheduled+waveSlots,run.enemyCap??total,total);
  }
  return seatLimit(total,run.coop);
}
export function countOrdinary(enemies){
  let count=0;
  for(let i=0;i<enemies.n;i++)if(enemies.alive[i]&&!(enemies.flags[i]&SPECIAL_ACTORS))count++;
  return count;
}
export function ordinaryWaveFull(run,limit){
  if(run.enemies.count<limit)return false;
  if(run.bossWave?.clearedAt!=null)return countLivingZoneMonsters(run.enemies)>=limit;
  return countOrdinary(run.enemies)>=limit||zonePopulationFull(run);
}
export function allowOrdinarySpawn(run,flags=0,waveSlots=0){
  // A survival room has a single ceiling, including elites and scripted spawns.
  // Keep fading bodies in the budget until their slots are released.
  if(run.survival){
    const room=run.survival;
    if(room.boss)return !!(flags&4) && !run.stageCleared && !run.bossSpawned && run.enemies.count===0;
    if(flags&4)return !!room.bossMonster && !run.stageCleared && !run.bossSpawned && run.enemies.count<room.limit;
    if(!room.allowCapture && (flags&128))return false;
    let reserve=room.bossMonster && !run.bossSpawned ? 1 : 0;
    for(const event of room.encounters)if(!event.guard && run.stageTime+1e-9<event.at)reserve++;
    return !!(flags&32768) || run.enemies.count < zoneEnemyLimit(run)-reserve;
  }
  if(flags&SPECIAL_ACTORS)return true;
  return !ordinaryWaveFull(run,runOrdinaryLimit(run,waveSlots));
}
