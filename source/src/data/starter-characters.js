import {formCopy, moveCopy} from './form-copy.js';
import {oniLandingMove,oniShockwaveName} from '../actors/small-oni-impact.js';
import {oniSlamName,oniSlamDescription,oniSlamDuration,castOniSlam} from '../actors/small-oni-slam.js';

// Keep species IDs stable for saved unlocks and glyph artwork.
export const smallOniSpecies = 107;
export {oniShockwaveName as oniAttackName};
export const oniAttackDescription = oniLandingMove.desc;
export const starterSpecies = Object.freeze([4,smallOniSpecies]);
export const spiritBurstBuff='qingfangzhu-attack-burst';
export const spiritBurstName='火力全开';
export const spiritBurstDuration=6;
export const spiritBurstAttackRate=5;
export const spiritBurstDescription='攻击速度提升至当前的 5 倍，持续 6 秒。期间角色周身发光，结束后恢复正常攻速。';
export const windGlyphFill = Object.freeze([135,187,255]);
export const starterEvolutionLevels = Object.freeze([18,36]);
export const singleStageEvolutionLevels = Object.freeze([12,24]);
export const starterWords = Object.freeze({
  ...Object.fromEntries([4,5,6,132,16,17,18,58,59].map(id=>[id,formCopy[id].word])),
  [smallOniSpecies]:'震震',
});
export const windSpeedPassive = '超过基础移速时获得伤害加成，收益逐渐递减，最高 40%。';
const windRushMultipliers = {58:2, 59:3};
// Midtones from the vortex, attackLoops and gust atlases, and the wind-rush shader.
const windUltimateTints = {16:0x0888d8, 17:0x68e8b8, 18:0x68e8b8, 58:0x48a888, 59:0x67cd99};
export const windRushDragonBonus = Object.freeze({58:5, 59:10});
export const speedDuration = 5;
function windMoveEffectText(id){
  const multiplier=windRushMultipliers[id];
  return `移速变为当前的 ${multiplier} 倍，持续 ${speedDuration} 秒。期间撞到怪物造成当前主攻击 ${multiplier} 倍的伤害，撞到最终首领额外造成主攻击基础伤害的 ${windRushDragonBonus[id]} 倍。`;
}
export const windRoutes = [
  {middle:17, final:18, role:'A · 攻速', note:'首次进阶获得「刮倒一片」，攻速变为 10 倍，持续 5 秒。'},
  {middle:58, final:59, role:'B · 移速', note:`「跑得没影」持续 ${speedDuration} 秒。飒的移速与撞击伤害为 ${windRushMultipliers[58]} 倍，进阶为飙后为 ${windRushMultipliers[59]} 倍。撞到最终首领时，飒额外造成 ${windRushDragonBonus[58]} 倍主攻击基础伤害，飙额外造成 ${windRushDragonBonus[59]} 倍。`+windSpeedPassive},
];
export const attackSpeedBuff = 'ziling-wind-attack-speed';
export const speedBuff = 'ziling-wind-speed';
export const hasWindSpeedPassive = id => Object.hasOwn(windRushMultipliers,id);
export function windSpeedDamageBonus(id,speed,baseSpeed){
  if (!hasWindSpeedPassive(id) || !(speed > baseSpeed && baseSpeed > 0)) return 0;
  return .4 * (1 - baseSpeed / speed);
}
// All simultaneous hits on the same boss draw from one allowance during 跑得没影.
export function windBossDamage(budgets, index, generation, maxHp, time, damage) {
  let budget = budgets.get(index);
  if (!budget || budget.generation !== generation) {
    budget = {generation, time, fraction:.08};
    budgets.set(index, budget);
  }
  const available = Math.min(.08, budget.fraction + Math.max(0, time - budget.time) * .06);
  const dealt = Math.min(damage, maxHp * available);
  budget.fraction = Math.max(0, available - dealt / maxHp);
  budget.time = time;
  return dealt;
}
const characterDefinitions = [
  {id:smallOniSpecies,word:'震震',name:'震震',tone:'ink',color:'#57505f',role:'近身',motto:'',move:oniShockwaveName,ult:oniSlamName,evolution:'无进阶'},
  {id:4,word:'炎',name:'炎',tone:'fire',color:'#bc3441',role:'火 · 爆发',motto:'三火成焱，四火成燚',move:moveCopy(4,'火花','ember'),ult:formCopy[4].ultimate[1],evolution:'焱 → 燚'},
  {id:132,word:'摹',name:'摹',tone:'ink',color:'#77629e',role:'基础 · 复制',motto:'摹纸影写，照见谁便成为谁',move:moveCopy(132,'变身','transform'),ult:formCopy[132].ultimate[1],evolution:'单字定形 · 无进化'},
  {id:16,word:'风',name:'风',tone:'wind',color:'#387f87',role:'风 · 分支',motto:'风起分两路，择一而行',move:moveCopy(16,'电光一闪','quick-attack'),ult:formCopy[16].ultimate[1],evolution:windRoutes.map(route=>['风',starterWords[route.middle],starterWords[route.final]].join(' → ')).join(' / ')},
];
const starterById = new Map(characterDefinitions.map(character=>[character.id,character]));
export const characters = starterSpecies.map(id=>starterById.get(id));
export function starterForSpecies(id){
  id=Number(id);
  if([17,18,58,59].includes(id))return starterById.get(16);
  return starterById.get(id)??starterById.get(4);
}
export function isPlayableHeroForm(id){
  return Object.hasOwn(starterWords,id)&&starterSpecies.includes(starterForSpecies(id).id);
}
export function characterForSpecies(id){
  const base=starterForSpecies(id),form=formCopy[id],word=form?.word??base.word;
  if(base.id===smallOniSpecies)return base;
  const move=form?.starterAttack?form.moves[form.starterAttack[1]]:base.move;
  return {...base,word,name:word,move,ult:form?.ultimate[1]??base.ult};
}
export function configureStarterRoster(roster){
  const byId=new Map(roster.map(actor=>[actor.id,actor]));
  return starterSpecies.map(id=>id===smallOniSpecies ? {...byId.get(id),start:true,passive:'',kit:[]} : ({
    ...byId.get(id),start:true,evoLevels:starterEvolutionLevels,singleStageEvoLevels:singleStageEvolutionLevels,
    ...(id===16?{branch:windRoutes.map(route=>route.middle),evoLevel:starterEvolutionLevels[0]}:{}),
  }));
}
export function configureStarterSpecies(species){
  const byId=new Map(species.map(actor=>[actor.id,actor]));
  for(const {middle,final} of windRoutes){
    for(const [id,parent,stage] of [[middle,16,1],[final,middle,2]]){
      Object.assign(byId.get(id),{evoFrom:parent,evoStage:stage,family:16,evoLevel:starterEvolutionLevels[stage-1],
        evoTrigger:'level-up',evoItem:null,types:['flying']});
    }
  }
  byId.get(16).types=['flying'];
  for(const id of [4,5,6])byId.get(id).types=['fire'];
}
const renamed=(original,name,index=0,cast=original.cast)=>({...original,names:[name],descs:[original.descs[index]],dur:[original.dur[index]],cast});
const ultCache=new Map();
export function starterUltimate(id,original){
  if(ultCache.has(id))return ultCache.get(id);
  let def;
  const name=formCopy[id]?.ultimate[1];
  if(id===smallOniSpecies){
    def={names:[oniSlamName],descs:[oniSlamDescription],type:'fighting',cls:'physical',cutInTheme:'oni-slam',tint:0xd9ae70,dur:[oniSlamDuration],cast:castOniSlam};
  }else if([4,5,6].includes(id)){
    def={names:[spiritBurstName],descs:[spiritBurstDescription],type:'fire',cls:'special',cutInTheme:'spirit-burst',tint:0x70dfff,
      dur:[spiritBurstDuration],cast({run}){
        const p=run.player,active=p.buffs.get(spiritBurstBuff);
        if(active)active.t=spiritBurstDuration;
        else p.addBuff(spiritBurstBuff,spiritBurstDuration,spiritBurstName);
        for(const move of p.moves)if(move)move.timer=Math.min(move.timer,.05);
      }};
  }else if(id===132)def=renamed(original[132],name);
  else if(id===16){
    def=renamed(original[16],name,0,ctx=>original[16].cast({...ctx,tier:0,form:0}));
    def.tint=windUltimateTints[id];
    def.descs=['三道旋风绕施法点旋转，圈子逐渐扩大，牵引并击打沿途敌人。'];
  }else if([17,18,58,59].includes(id)){
    const attack=id===17||id===18,key=attack?attackSpeedBuff:speedBuff;
    const effect=attack?'使当前攻击速度变为 10 倍，持续 '+speedDuration+' 秒。':windMoveEffectText(id);
    def={names:[name],descs:[effect+'重复释放刷新持续时间。'+(attack?'':'被动：'+windSpeedPassive)],
      type:'flying',cls:'physical',dur:[speedDuration],tint:windUltimateTints[id],
      cast({run}){
        const player=run.player, active=player.buffs.get(key);
        if(active)active.t=speedDuration;
        else player.addBuff(key,speedDuration,name);
        if(id===59)player.buffs.get(key).windBurstDone=false;
        player.zilingSpeedFx=0;player.zilingSpeedPosition=null;
      }};
  }
  if(def)ultCache.set(id,def);
  return def;
}
export function windRushMultiplier(id){
  return windRushMultipliers[id] ?? 1;
}
export function applyStarterSpeed(stats,buffs,id){
  if([4,5,6].includes(id)&&buffs.has(spiritBurstBuff))stats.attackSpeed*=spiritBurstAttackRate;
  if(buffs.has(attackSpeedBuff))stats.attackSpeed*=10;
  if(buffs.has(speedBuff))stats.moveSpeed*=windRushMultiplier(id);
}
export function updateStarterSpeed(run,delta,shape){
  const p=run.player;
  if(p.buffs.has(speedBuff)){
    const previous=p.zilingSpeedPosition;
    p.zilingSpeedPosition={x:p.pos.x,y:p.pos.y,z:p.pos.z};
    if(!previous||p.dead||!run.vfx.crafted.allowed())return;
    const dx=p.pos.x-previous.x,dz=p.pos.z-previous.z,distance=Math.hypot(dx,dz);
    if(distance<.08)return;
    const steps=Math.min(5,Math.max(1,Math.ceil(distance/.7)));
    for(let i=0;i<steps;i++){
      // Sample actual travelled positions. No afterimages beyond walls or
      // ahead of the player, and no new samples while standing still.
      const f=i/steps;
      const old=run.ghosts.findIndex(g=>g.windGlyph);
      if(run.ghosts.filter(g=>g.windGlyph).length>=(p.speciesId===59?2:5))run.ghosts.splice(old,1);
      if(run.ghosts.length>=96)run.ghosts.shift();
      run.ghosts.push({windGlyph:true,species:p.speciesId,scale:p.renderScale,x:previous.x+dx*f,
        y:previous.y+(p.pos.y-previous.y)*f,z:previous.z+dz*f,dir:run.sprites.dirRow(dx,dz),
        start:run.time,life:p.speciesId===59?.14:.24});
    }
    return;
  }
  p.zilingSpeedPosition=null;
  if(!p.buffs.has(speedBuff)&&!p.buffs.has(attackSpeedBuff))return;
  p.zilingSpeedFx=(p.zilingSpeedFx||0)-delta;
  if(p.zilingSpeedFx>0)return;
  p.zilingSpeedFx=.05;
  run.vfx.trail(p.pos.x,p.pos.y+.65,p.pos.z,windUltimateTints[p.speciesId],.8,shape,.35);
}
export function clearStarterSpeed(run){
  const p=run.player;
  if(!p)return;
  const movement=p.buffs.delete(speedBuff),attack=p.buffs.delete(attackSpeedBuff),fire=p.buffs.delete(spiritBurstBuff);
  p.zilingSpeedPosition=null;
  if(run.ghosts)for(let i=run.ghosts.length-1;i>=0;i--)if(run.ghosts[i].windGlyph)run.ghosts.splice(i,1);
  run.vfx?.crafted?.windRush?.reset();
  if(movement||attack||fire)p.recompute();
}
