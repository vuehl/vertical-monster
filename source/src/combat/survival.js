import {survivalStageCount, survivalEnemyLimit, LITE_SPECIES, defaultStarter} from '../data/lite-rules.js';
import {bichipo, monsterForSpecies, enemyMonsterPool, secondStageWind, jizhiwaBoss} from '../data/monster-roster.js';
import {survivalStages} from '../data/survival-stages.js';
import {bossHitsPerLife,survivalGuardHp} from '../data/survival-health.js';
import {tutorialRooms} from '../data/first-challenge.js';
import {mainGate} from './fortress-gates.js';

const ranged = monsterForSpecies(92);
const melee = monsterForSpecies(107);
// Keep the opening order stable, then include the remaining enemies allowed
// for the chosen hero. The prefix stops growing when the roster is exhausted.
const opening = [melee, ranged, bichipo];
const encounters = {
  elite: {name:'精英怪', monster:bichipo},
  totem: {name:'霸主', monster:melee},
  summoner: {name:'召唤者', monster:ranged},
};
export {monsterSpecies} from '../data/monster-roster.js';
export function survivalRoom(stage, seed, via, startSpecies = defaultStarter, tier = 0, tutorial = false) {
  const plan=(tutorial ? tutorialRooms : survivalStages)[stage-1];
  const stageCount=tutorial ? tutorialRooms.length : survivalStageCount(tier);
  if(stage===stageCount)return {stageCount,boss:true,bossHp:plan.bossHp ?? survivalGuardHp('boss',tier),
    bossHitsLeft:bossHitsPerLife(tier,tutorial),
    bossMonster:jizhiwaBoss,duration:null,limit:1,monsters:[],encounters:[],exits:[]};
  const next=mainGate(stage);
  const hero=monsterForSpecies(startSpecies);
  const first=opening.filter(actor=>actor!==hero);
  const remaining = enemyMonsterPool(startSpecies).filter(actor => !first.includes(actor));
  const monsters=[...first,...remaining].slice(0,plan.ordinaryTypes ?? stage);
  if(tutorial && hero!==monsterForSpecies(secondStageWind.id))monsters.push(secondStageWind);
  return {stageCount,duration:plan.duration,limit:plan.limit ?? survivalEnemyLimit(stage,tier),
    ...(plan.guardian && {bossMonster:secondStageWind,bossHp:survivalGuardHp('guardian',tier)}),
    monsters, favored:via?.monster, allowCapture:!tutorial && stage>=4 && monsters.some(actor=>actor.id!==melee.id && LITE_SPECIES.includes(actor.id)),
    encounters:(plan.encounters ?? []).map(event=>({...event,...encounters[event.kind],hp:survivalGuardHp(event.kind,tier)})),
    exits:[next]};
}

export function clearSurvivorStatus(p) {
  p.woundT = p.mudT = p.arenaSlip = 0;
  p.hazardSlow = p.arenaSlow = 1;
  for (const key of Object.keys(p.pstat)) p.pstat[key] = 0;
}

// A room pays this once, including the final boss. This is an exact 30% clear
// reward, independent of wound penalties, healing items and ultimate charge.
export function healSurvivalClear(run) {
  const room=run.survival,p=run.player;
  if(!room || room.clearHealed || !run.stageCleared || p.dead)return 0;
  room.clearHealed=true;
  const healed=Math.max(0,Math.min(p.maxHp-p.hp,p.maxHp*.3));
  if(healed>0){p.hp+=healed;run.meta.count('healed',healed);}
  return healed;
}

export function restoreSurvivor(run) {
  const p = run.player;
  const healed = Math.max(0, p.maxHp - p.hp);
  run.meta.count('healed', healed);
  p.hp = p.maxHp;
  p.shield = p.stats.shieldMax;
  clearSurvivorStatus(p);
  // The recovery notification already covers the ultimate, even during a cast.
  if(run.ult.charge<1){
    run.ult.charge = 1;
    run.ult.readyBlinkAt = run.ult.readyFlashAt = run.stageCleared ? null : run.time;
  }
  return healed;
}
