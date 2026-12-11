import {jr as heldItemRules, Nr as vitaminRules, vitaminKindLimit} from '../data/config.js';
import {I_ as trimLegacyMoveUpgrades} from '../combat/skills.js';
import {zoneDuration} from '../data/lite-rules.js';
const seatKey='ziling.coop.seat.1', progressKey='ziling.coop.progress.1';
const runFields=['stats','gold','keys','goldSpent','copiedItemZones','splits','pendingLevels','rerolls','skips','tempMods','curses','nextEvo'];
const playerFields=['speciesId','evoStage','level','xp','growth','hp','shield','overheal','dead'];
const fields=(object,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(object,key)).map(key=>[key,object[key]]));
function read(key) {
  try {return JSON.parse(localStorage.getItem(key));} catch {return null;}
}
export function savedSeat() {
  const seat=read(seatKey);
  return seat && /^\d{6}$/.test(seat.code) && typeof seat.seat==='string' ? seat : null;
}
export function rememberSeat(room) {
  localStorage.setItem(seatKey,JSON.stringify({code:room.code,seat:room.me,party:room.room.state==='started'?room.room.party:''}));
}
export function forgetSeat(id) {
  if(savedSeat()?.seat!==id)return;
  localStorage.removeItem(seatKey);
  localStorage.removeItem(progressKey);
}
export function savedProgress(room) {
  const data=read(progressKey);
  return data?.seat===room.me && data.party===room.room.party ? data : null;
}
export function worldProgress(run) {
  const portal=run.interactables.list.find(i=>i.kind==='portal') ?? run.coop.portalWant;
  const index=run.boss.bossIndex;
  return {stage:run.stage,stageTime:run.stageTime,time:run.time,x:run.player.pos.x,z:run.player.pos.z,
    portal:portal ? {x:portal.x,z:portal.z,sanct:!!(portal.data?.sanct ?? portal.sanct)} : null,
    bossWave:run.bossWave ? {...run.bossWave} : null,
    boss:run.coop.bossShared && run.boss.alive ? {x:run.enemies.x[index],z:run.enemies.z[index],
      slot:run.coop.bossAuth,hp:run.enemies.hp[index],maxHp:run.enemies.maxHp[index]} : run.coop.resumeBoss || null};
}
export function saveProgress(run) {
  const {coop,player:p}=run;
  if(!p || !coop || coop.ended || run.state==='over' || run.state==='transition' || run.buildingStage)return;
  const world=worldProgress(run);
  const data={v:6,seat:coop.room.me,party:coop.party,stage:run.stage,world,
    run:fields(run,runFields),
    player:fields(p,playerFields),
    bleed:coop.bleed,out:coop.out,pos:[p.pos.x,p.pos.y,p.pos.z],
    items:[...p.items],vitamins:[...p.vitamins],chosenVitamins:[...p.chosenVitamins],
    moves:p.moves.map(m=>m && {id:m.def.id,...fields(m,['level','mods','parents','extra','damageDone'])})};
  localStorage.setItem(progressKey,JSON.stringify(data));
  if(coop.room.open)coop.room.send({op:'checkpoint',party:coop.party,data:world});
}
export function restoreProgress(run,data,world) {
  const p=run.player,coop=run.coop;
  if(data){
    const savedRun=fields(data.run??{},runFields);
    Object.assign(run,savedRun);
    const playerData=fields(data.player,playerFields);
    const oldOniSlot=run.startSpecies===107&&playerData.speciesId!==107;
    if(oldOniSlot)Object.assign(playerData,{speciesId:107,evoStage:0});
    if(playerData.speciesId!==p.speciesId)p.setSpecies(playerData.speciesId);
    Object.assign(p,playerData);
    if(p.speciesId===107)p.moveSlots=3;
    p.items=new Map((data.items ?? []).filter(([key])=>heldItemRules.has(key)));
    p.vitamins=new Map((data.vitamins ?? []).filter(([key])=>vitaminRules.has(key)));
    // Keep every legacy bonus, using the earliest choices for the limited upgrade pool.
    const chosen = new Set([...(data.chosenVitamins ?? []), ...p.vitamins.keys()]);
    p.chosenVitamins = new Set([...chosen].filter(key=>vitaminRules.has(key)).slice(0,vitaminKindLimit));
    const openingMoveId=p.moves[0]?.def.id;
    const hasAirSlash=data.moves.some(move=>move?.id===403);
    p.moves.fill(null);
    for(const [i,saved] of data.moves.entries()){
      if(!saved)continue;
      // Before v6, this slot was filled for free. Keep any upgrades the player chose.
      if(p.speciesId===107&&saved.id===33&&(oldOniSlot||((data.v??1)<6&&(saved.level??1)===1)))continue;
      const index=p.moves.findIndex(m=>!m);
      // A legacy checkpoint may have saved the chosen move in a later slot.
      const destination=p.speciesId===107?index:i;
      if(destination<0||destination>=p.moveSlots)continue;
      if(saved.id===239 && hasAirSlash)continue;
      if(!p.addMove(saved.id===239 ? 403 : saved.id))continue;
      const move=p.moves[index];
      p.moves[index]=null;
      p.moves[destination]=move;
      const {id,...attributes}=saved;Object.assign(move,attributes);
      // Old first-form saves could carry levels 9–10 granted by the TM Case.
      if (move.level > p.moveCap && move.extra?.length) trimLegacyMoveUpgrades(move,p.moveCap);
      if(move.parents?.includes(239))move.parents=move.parents.map(id=>id===239?403:id);
    }
    // Older loadouts can contain only retired moves.
    if(p.speciesId!==107 && openingMoveId!=null && !p.moves.some(Boolean))p.addMove(openingMoveId);
    p.recompute();p.hp=Math.min(data.player.hp,p.maxHp);p.xpNext=p.xpFor(p.level);
    if(p.speciesId===107)run.nextEvo=null;
    else if(!('nextEvo' in savedRun))run.nextEvo=run.planEvolution(p.speciesId,1);
    else if(data.v===4 && p.evoStage===1 && run.nextEvo?.level===40){
      // Version 4 stored the old multi-stage threshold in every co-op checkpoint.
      const plan=run.planEvolution(p.speciesId,1);
      if(plan)run.nextEvo={...run.nextEvo,level:plan.level};
    }else if((data.v ?? 1)<4 && run.nextEvo){
      // Keep the chosen branch. Versions 2 and 3 can also have a later threshold
      // when the player confirmed the preceding evolution several levels late.
      const plan=run.planEvolution(p.speciesId,1);
      if(plan)run.nextEvo={...run.nextEvo,level:data.v>=2?Math.max(run.nextEvo.level,plan.level):plan.level};
    }
    if(data.stage===world.stage){
      p.pos.set(...data.pos);coop.bleed=data.bleed;coop.out=data.out;
    }else if(p.dead)coop.revive(null);
  }
  if(data?.stage!==world.stage)p.pos.set(world.x,run.terrain.height(world.x,world.z),world.z);
  // Older checkpoints can contain positions from the larger workshop layout.
  const terrain=run.terrain;
  if(terrain?.desk2d && run.stage>1 && (!terrain.inBounds(p.pos.x,p.pos.z,p.radius) ||
      terrain.hitProp(p.pos.x,p.pos.y+.01,p.pos.z,p.radius,true))){
    const spot={};
    if(terrain.placeSpawn(p.pos.x,p.pos.z,p.radius,spot))p.pos.set(spot.x,0,spot.z);
    else p.pos.copy(terrain.spawn);
  }
  run.camTarget.copy(p.pos);
  run.time=world.time;
  if(world.boss || world.portal){
    const local=data?.stage===world.stage ? data.world?.bossWave : null;
    const wave=world.bossWave ?? local;
    const split=data?.stage===world.stage && run.splits?.length ? run.splits[run.splits.length-1] : null;
    const lastClear=Number.isFinite(split) ? world.stageTime-(world.time-split) : world.stageTime;
    const clearTime=Number.isFinite(wave?.clearedAt) ? wave.clearedAt : lastClear;
    const clearedAt=world.portal ? Math.max(0,Math.min(world.stageTime,clearTime)) : null;
    const spawnTime=Number.isFinite(wave?.spawnedAt) ? wave.spawnedAt : zoneDuration(run.mode);
    const spawnedAt=Math.max(0,Math.min(clearedAt ?? world.stageTime,spawnTime));
    run.bossWave={spawnedAt,clearedAt};
  }
  for(const event of run.director.timeline){
    if(event.t>(run.bossWave?.spawnedAt ?? world.stageTime))continue;
    run.stageTime=event.t;
    if(event.kind==='card')run.director.addCard();
    event.done=event.kind!=='guardian'||!!(world.boss||world.portal);
  }
  run.stageTime=world.stageTime;
  if(world.portal){
    run.dragonDuel=false;
    run.stageCleared=true;run.bossSpawned=true;coop.wakeAltars();
    if(run.sanctuary){run.regionCleared=true;run.sanctuary.onVictory();}
    run.interactables.spawnPortal(world.portal.x,world.portal.z,world.portal.sanct,true);
  }else if(world.boss){
    const owner=coop.room.room.members.find(m=>m.slot===world.boss.slot);
    coop.onBossCall(null,world.stage,world.boss.x,world.boss.z,owner && !owner.offline && !owner.away?world.boss.slot:coop.mySlot);
    coop.resumeBoss=world.boss;
  }
}
