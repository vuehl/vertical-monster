import test from 'node:test';
import assert from 'node:assert/strict';
import {BattleRun} from '../../source/src/combat/run.js';
import {Player} from '../../source/src/combat/player.js';
import {survivalRoom} from '../../source/src/combat/survival.js';
import {survivalChoiceLimit} from '../../source/src/data/survival-stages.js';
import {starterUltimate,spiritBurstBuff,applyStarterSpeed,clearStarterSpeed} from '../../source/src/data/starter-characters.js';

test('large XP sweeps never exceed two early or three later room choices, including the exit reward',()=>{
  for(const stage of [1,2,3,4,5]){
    let banners=0,trainingNotices=0,recomputed=0;
    const run=Object.assign(Object.create(BattleRun.prototype),{stage,survival:survivalRoom(stage,53),
      pendingLevels:0,training:new Map(),trainedLevels:0,tempMods:[],diff:{xpMult:1},
      ui:{banner(){banners++;},trained(){trainingNotices++;}}});
    const p=run.player=Object.assign(Object.create(Player.prototype),{run,level:1,xp:0,xpNext:15,
      stats:{xpGain:1,megaCrit:0},checkGrowth(){},recompute(){recomputed++;}});
    p.addXp(1500);
    assert.equal(run.pendingLevels+1,stage<=3?2:3);
    assert.equal(run.pendingLevels+run.trainedLevels,p.level-1,'each level retains its reward');
    assert.equal(recomputed,run.trainedLevels);assert.equal(banners+trainingNotices,0);
    const hands=run.pendingLevels;run.pendingLevels=0;run.stageCleared=true;p.addXp(5000);
    assert.equal(run.pendingLevels,0,'the clear sweep cannot add more hands');
    assert.equal(hands+1,survivalChoiceLimit(stage));
    run.stage++;run.survival=survivalRoom(run.stage,53);run.stageCleared=false;p.gainLevel();
    assert.equal(run.pendingLevels,1,'the next room has a fresh choice budget');
  }
});

test('only the first two tutorial ultimates earn levels across the entire run',()=>{
  const run=Object.assign(Object.create(BattleRun.prototype),{
    tutorial:true,stage:1,survival:{},pendingLevels:0,stats:{ultimates:0},
  });
  const p=run.player=Object.assign(Object.create(Player.prototype),{
    run,level:1,xp:0,xpNext:15,items:new Map(),checkGrowth(){},
  });
  for(const stage of [1,1,2,3]){
    if(run.stage!==stage){run.stage=stage;run.survival={};}
    p.addXp(5000);p.gainLevel();
    const before=p.level;
    assert.deepEqual([before,p.xp,run.pendingLevels],[1+Math.min(run.stats.ultimates,2),0,0]);
    run.stats.ultimates++;
    p.onUltimate();
    const earned=Number(run.stats.ultimates<=2);
    assert.deepEqual([p.level,run.pendingLevels],[before+earned,earned]);
    run.pendingLevels=0;
  }
});

test('an explicit level reward also obeys the room budget without losing growth',()=>{
  let trained=0;
  const run=Object.assign(Object.create(BattleRun.prototype),{stage:1,survival:{},pendingLevels:0,train(quiet){assert.equal(quiet,true);trained++;}});
  for(let i=0;i<10;i++)run.queueLevelUp();
  assert.equal(run.pendingLevels,1);assert.equal(trained,9);
  run.stage=6;run.survival={boss:true};run.pendingLevels=0;
  for(let i=0;i<5;i++)run.queueLevelUp();
  assert.equal(run.pendingLevels,3,'a final boss has no exit reward to reserve');assert.equal(trained,11);
  run.survival=null;run.queueLevelUp();assert.equal(run.pendingLevels,4,'legacy modes retain their own rules');
});

test('all Qingfangzhu forms gain fivefold attack speed for six seconds without stacking or movement changes',()=>{
  for(const id of [4,5,6]){
    const p={buffs:new Map(),moves:[{timer:.7},null],stats:{},recompute(){
      this.stats={attackSpeed:1.4,moveSpeed:1.2,damage:1.3};applyStarterSpeed(this.stats,this.buffs,id);
    },addBuff(key,t,label){this.buffs.set(key,{t,label});this.recompute();}};
    p.recompute();const def=starterUltimate(id,{}),run={player:p};
    assert.deepEqual(def.names,['火力全开']);assert.deepEqual(def.dur,[6]);
    def.cast({run});assert.equal(p.stats.attackSpeed,7);assert.equal(p.moves[0].timer,.05);
    assert.equal(p.stats.moveSpeed,1.2);assert.equal(p.stats.damage,1.3);
    p.buffs.get(spiritBurstBuff).t=1;def.cast({run});
    assert.equal(p.stats.attackSpeed,7);assert.equal(p.buffs.size,1);assert.equal(p.buffs.get(spiritBurstBuff).t,6);
    clearStarterSpeed(run);assert.equal(p.stats.attackSpeed,1.4);assert.equal(p.buffs.size,0);
  }
});
