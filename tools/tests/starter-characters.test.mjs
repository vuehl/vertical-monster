import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {roster} from '../../source/src/data/catalogs.js';
import {constrainLiteProfile,heroAppearanceOwned,isLiteFamily,validLiteRun,rosterForMode,zoneClockLabel} from '../../source/src/data/lite-rules.js';
import {characters,configureStarterSpecies,starterWords,starterUltimate,attackSpeedBuff,applyStarterSpeed,clearStarterSpeed,speedBuff,windSpeedDamageBonus,windBossDamage,updateStarterSpeed} from '../../source/src/data/starter-characters.js';
import {e_ as Combat} from '../../source/src/combat/skills.js';
import {R} from '../../source/src/combat/enemy-population.js';
import {finalBossSpecies} from '../../source/src/data/character-rules.js';
import {glyphWordForSpecies} from '../../source/src/actors/paper-glyph-art.js';
import {monsterAppearance,monsterForWord} from '../../source/src/data/monster-roster.js';
import {worldProgress,restoreProgress} from '../../source/src/network/coop-resume.js';
import {runOrdinaryLimit} from '../../source/src/performance/spawn-budget.js';
import {effectColors,readyPaletteForType} from '../../source/src/effects/effect-colors.js';
import {PAL,fit} from '../../source/src/vendor/pixelfx-blink-in.js';

test('ultimate charge palettes cover the game types and apply the blue fire colors',()=>{
  const {types}=JSON.parse(fs.readFileSync(new URL('../../resources/public/data/types.json',import.meta.url)));
  for(const type of types){
    assert.ok(Object.hasOwn(effectColors,type),type);
    const palette=readyPaletteForType(type);
    assert.equal(palette.base,effectColors[type]);
    assert.equal(palette.ramp.length,8);
    assert.equal(palette,readyPaletteForType(type));
  }
  const fire=readyPaletteForType('fire'),wind=readyPaletteForType('flying');
  assert.deepEqual(fire.ramp,fit(PAL.fire.map(hex=>'#'+hex.slice(5,7)+hex.slice(3,5)+hex.slice(1,3)),8));
  assert.equal(fire.rim,'#91dcff');
  assert.equal(fire.ring,0x3ad2ff);
  assert.notEqual(wind.rim,fire.rim);
  assert.notEqual(wind.ramp[5],fire.ramp[5]);
  assert.equal(readyPaletteForType(undefined),readyPaletteForType('normal'));
});

test('both wind paths follow the supplied design, and all nine supplied cutouts override old artwork',()=>{
  const data=JSON.parse(fs.readFileSync(new URL('../../resources/public/data/pokemon.json',import.meta.url)));
  configureStarterSpecies(data);
  const actor=id=>data.find(p=>p.id===id),children=id=>data.filter(p=>p.evoFrom===id).map(p=>p.id);
  assert.deepEqual(children(16),[17,58]);assert.deepEqual(children(17),[18]);assert.deepEqual(children(58),[59]);
  assert.deepEqual(children(18),[]);assert.deepEqual(children(59),[]);assert.deepEqual(children(132),[]);
  assert.deepEqual(children(4),[5]);assert.deepEqual(children(5),[6]);
  for(const id of [4,5,6])assert.deepEqual(actor(id).types,['fire']);
  for(const id of [16,17,18,58,59])assert.deepEqual(actor(id).types,['flying']);
  for(const [id,word] of Object.entries(starterWords)){
    assert.ok(isLiteFamily(id));
    if(Number(id)!==132)assert.equal(monsterForWord(word),monsterAppearance(id));
    assert.equal(glyphWordForSpecies(id),monsterAppearance(id).name);
  }
  assert.deepEqual(characters.map(c=>c.word),['炎','震震']);
  assert.deepEqual(roster.map(p=>p.id),[4,107]);
});

test('only heroes with multiple forms have single-stage and multi-stage thresholds',()=>{
  for(const actor of roster){
    const single=rosterForMode(actor,'single-stage');
    for(const mode of ['standard','classic']){
      const multi=rosterForMode(actor,mode);
      if(actor.id===107){
        assert.equal(single.evoLevels,undefined);assert.equal(multi.evoLevels,undefined);
        assert.deepEqual(actor.kit,[]);continue;
      }
      assert.deepEqual(single.evoLevels,[12,24]);assert.deepEqual(multi.evoLevels,[18,36]);
      if(actor.branch){assert.equal(single.evoLevel,12);assert.equal(multi.evoLevel,18);}
    }
  }
});

test('legacy starter selection migrates without losing currency, research, settings or records',()=>{
  for(const old of [1,132,7,4,16]){
    const profile={starter:old,lastSpecies:old,team:[old],stardust:987,lab:{dmg:3},research:{59:20},settings:{quality:'high'},times:{'forest-0':321},forms:[4,5,6,9,18,59],classics:[132],captured:{132:123}};
    constrainLiteProfile(profile);assert.equal(profile.starter,4);assert.equal(profile.lastSpecies,4);
    assert.deepEqual(profile.league,[4,107]);assert.equal(profile.stardust,987);assert.deepEqual(profile.lab,{dmg:3});
    assert.deepEqual(profile.research,{59:20});assert.deepEqual(profile.settings,{quality:'high'});assert.equal(profile.times['forest-0'].time,321);
    assert.deepEqual(profile.forms,[4,5,6,18,59]);assert.ok(validLiteRun({species:profile.lastSpecies,biome:'forest'}));
    assert.deepEqual(profile.classics,[132]);assert.equal(profile.captured[132],123);
    assert.deepEqual(profile.team,old===4?[4]:[]);
  }
  for(const species of [1,7,17,18,58,59,132])assert.equal(validLiteRun({species,biome:'forest'}),false);
});

test('captured appearances are retained without unlocking a shop hero',()=>{
  const profile=constrainLiteProfile({league:[132],lastSpecies:132,shinies:[59,132],classics:[5,132]});
  assert.deepEqual(profile.league,[4,107]);
  assert.equal(profile.lastSpecies,4);
  assert.equal(heroAppearanceOwned(profile,16,'shiny'),false);
  assert.ok(heroAppearanceOwned(profile,4,'classic'));
  assert.equal(heroAppearanceOwned(profile,4,'shiny'),false);
  assert.equal(heroAppearanceOwned(profile,16,'classic'),false);
  assert.equal(heroAppearanceOwned(profile,132,'shiny'),false);
});

test('rejoining restores wave time, keeps a wind branch and migrates only old evolution levels',()=>{
  for(const [version,saved,expected] of [[undefined,26,18],[1,26,18],[2,8,18],[2,22,22],[3,10,18],[3,23,23],[4,24,24]]){
    const cards=[],timeline=[{kind:'card',t:30},{kind:'card',t:60},{kind:'totem',t:145},
      {kind:'guardian',t:250},{kind:'card',t:275}];
    const player={speciesId:16,hp:10,maxHp:10,moves:[],pos:{set(){}},xpFor:()=>30,recompute(){}};
    const run={player,coop:{},camTarget:{copy(){}},planEvolution:()=>({to:-1,level:18}),
      director:{timeline,addCard:()=>cards.push(run.stageTime)}};
    const data={v:version,stage:1,player:{speciesId:16,level:7,hp:10},pos:[1,0,1],
      moves:[],run:{nextEvo:{to:58,level:saved}}};
    restoreProgress(run,data,{stage:1,time:261,stageTime:253});
    assert.deepEqual(run.nextEvo,{to:58,level:expected});
    assert.deepEqual(cards,[30,60]);
    assert.deepEqual(timeline.map(event=>!!event.done),[true,true,true,false,false]);
    assert.deepEqual([run.time,run.stageTime],[261,253]);
  }
});

test('rejoining updates the old second evolution threshold and keeps later confirmations',()=>{
  for(const [version,saved,expected] of [[4,40,36],[4,43,43],[5,40,40]]){
    const player={speciesId:58,moves:[],pos:{set(){}},xpFor:()=>30,recompute(){}};
    const run={player,coop:{},camTarget:{copy(){}},director:{timeline:[]},planEvolution:()=>({to:59,level:36})};
    const data={v:version,stage:1,player:{speciesId:58,evoStage:1,level:34},pos:[0,0,0],
      moves:[],run:{nextEvo:{to:59,level:saved}}};
    restoreProgress(run,data,{stage:1,time:60,stageTime:60});
    assert.deepEqual(run.nextEvo,{to:59,level:expected});
  }
});

test('rejoining a cleared zone restores its clock and shares the new wave target with older saves',()=>{
  const portal={x:5,z:3,sanct:false},world={stage:1,time:230,stageTime:200,x:0,z:0,portal,
    bossWave:{spawnedAt:100,clearedAt:150,ordinaryCount:12}};
  const player={speciesId:4,moves:[],pos:{set(){}},xpFor:()=>30,recompute(){}};
  const run={stage:1,mode:'standard',player,coop:{size:2,budgetRank:1,wakeAltars(){}},boss:{bossIndex:-1},
    interactables:{list:[{kind:'portal',...portal}],spawnPortal(){}},camTarget:{copy(){}},director:{timeline:[]}};
  const data={stage:1,world:{bossWave:{...world.bossWave,clearedAt:null,ordinaryCount:7}},
    pos:[0,0,0],moves:[],player:{speciesId:4},run:{nextEvo:null,splits:[180]}};
  restoreProgress(run,data,world);
  assert.equal(run.dragonDuel,false);assert.equal(run.stageCleared,true);
  assert.equal(zoneClockLabel(run),'+00:50');
  assert.deepEqual(worldProgress(run).bossWave,{spawnedAt:100,clearedAt:150});
  assert.equal(runOrdinaryLimit(run),100);

  // A pre-update checkpoint only has the portal and the total-time boss split.
  delete world.bossWave;delete data.world;
  const legacy={...run,bossWave:null,stageCleared:false,bossSpawned:false};
  restoreProgress(legacy,data,world);
  assert.equal(zoneClockLabel(legacy),'+00:50');
  assert.equal(legacy.bossWave.spawnedAt,120);
  assert.equal(runOrdinaryLimit(legacy),100);
});

test('rejoining discards retired items and vitamins while keeping other stacks',()=>{
  const player={speciesId:4,moves:[],pos:{set(){}},xpFor:()=>30,recompute(){}};
  const run={player,coop:{},camTarget:{copy(){}},director:{timeline:[]}};
  const data={stage:1,player:{speciesId:4,revives:3},items:[['air-balloon',13],['old-rod',2],['revive',2],['max-revive',1],['stick',2]],pos:[0,0,0],
    vitamins:[['carbos',{level:3}],['protein',{level:2}]],chosenVitamins:['x-defense','escape-rope','protein'],
    moves:[],run:{nextEvo:null,springShoesState:'claimed',sodaOffered:true}};
  restoreProgress(run,data,{stage:1,time:60,stageTime:60});
  assert.deepEqual([...player.items],[['stick',2]]);
  assert.ok(!('revives' in player) && !('sodaOffered' in run));
  assert.deepEqual([...player.vitamins],[['protein',{level:2}]]);
  assert.deepEqual([...player.chosenVitamins],['protein']);
});

test('borrowed ultimates keep the original cast, while wind forms use the correct source stage',()=>{
  const calls=[],original={};
  for(const id of [4,16,58,132])original[id]={names:['a','b','c'],descs:['d0','d1','d2'],dur:[1.2,1.8,3],cast:ctx=>calls.push([id,ctx])};
  for(const [id,name,source,index] of [[132,'照着变',132,0],[16,'阵风',16,0]]){
    const def=starterUltimate(id,original);assert.deepEqual(def.names,[name]);assert.equal(def.dur[0],original[source].dur[index]);
    def.cast({tier:2,form:2});const [actual,ctx]=calls.at(-1);assert.equal(actual,source);
    assert.equal(ctx.tier,[16,58].includes(id)?index:2);
    if([4,5,6,132].includes(id))assert.equal(def.cast,original[source].cast);
  }
});

test('wind ultimates multiply attack speed by ten or movement speed by form, refresh without stacking, and clean up',()=>{
  for(const [id,name,key,stat,other] of [[17,'刮倒一片',attackSpeedBuff,'attackSpeed','moveSpeed'],[58,'跑得没影',speedBuff,'moveSpeed','attackSpeed'],[18,'刮倒一片',attackSpeedBuff,'attackSpeed','moveSpeed'],[59,'跑得没影',speedBuff,'moveSpeed','attackSpeed']]){
    const p={buffs:new Map(),stats:{moveSpeed:1.7,attackSpeed:1.7},recompute(){this.stats.moveSpeed=this.stats.attackSpeed=1.7;applyStarterSpeed(this.stats,this.buffs,id);},addBuff(key,t,label){this.buffs.set(key,{t,label});this.recompute();}};
    const def=starterUltimate(id,{});assert.deepEqual(def.names,[name]);assert.equal(def.dur[0],5);
    const expected=1.7*({17:10,18:10,58:2,59:3}[id]);
    def.cast({run:{player:p}});assert.ok(Math.abs(p.stats[stat]-expected)<1e-10);assert.equal(p.buffs.get(key).t,5);assert.equal(p.stats[other],1.7);
    p.buffs.get(key).t=2;def.cast({run:{player:p}});assert.ok(Math.abs(p.stats[stat]-expected)<1e-10);assert.equal(p.buffs.size,1);assert.equal(p.buffs.get(key).t,5);
    clearStarterSpeed({player:p});assert.equal(p.stats[stat],1.7);assert.equal(p.buffs.size,0);
  }
});

test('movement bonus rises with speed and remains below forty percent',()=>{
  for(const id of [58,59])for(const [speed,bonus] of [[.8,0],[1,0],[1.2,1/15],[2,.2],[10,.36],[100,.396]]){
    assert.ok(Math.abs(windSpeedDamageBonus(id,speed*1.07,1.07)-bonus)<1e-10);
  }
  for(const id of [4,5,6,16,17,18,132])assert.equal(windSpeedDamageBonus(id,10,1),0);
});

test('one full speed ultimate cannot burst down a fresh boss, including simultaneous hits',()=>{
  const budgets=new Map();
  const hit=(time,gen=1)=>windBossDamage(budgets,0,gen,10000,time,1e12);
  assert.equal(hit(0),800);
  assert.equal(hit(0),0);
  let total=800;
  for(let frame=1;frame<=300;frame++) total+=hit(frame/60)+hit(frame/60);
  assert.ok(Math.abs(total-3800)<1e-6);
  assert.equal(hit(5,2),800);
});

test('wind rush adds dragon boss damage once per contact and uses the current main attack',()=>{
  const targets=[0,1,2,3];
  const enemies={
    species:[finalBossSpecies,finalBossSpecies,25,25],flags:[R.Boss,0,R.Boss,0],
    x:[0,0,0,0],y:[0,0,0,0],z:[0,0,0,0],radius:[1,1,1,1],hgt:[2,2,2,2],gen:[1,1,1,1],
    within:()=>targets,isAlive:()=>true,parked:()=>false,
  };
  const move={def:{dmg:100,type:'normal',cls:'physical'},mods:{dmg:2},level:2};
  const baseDamage=100*1.3*2*1.04;
  for(const [speciesId,multipliers] of [[58,[7,2,2,2]],[59,[13,3,3,3]],[17,[]],[18,[]],[16,[]]]){
    const player={speciesId,moves:[move],radius:.5,pos:{x:0,y:0,z:0}};
    const combat=new Combat({enemies,player}),buff={},hits=[];
    combat.hit=(id,damage)=>hits.push([id,damage]);
    const expected=multipliers.map((m,id)=>[id,baseDamage*m]);
    combat.windRushContacts(buff,-3,0);
    assert.deepEqual(hits,expected);
    player.pos.x=3;
    combat.windRushContacts(buff,0,0);
    assert.deepEqual(hits,expected,'leaving the same contact does not deal a second hit');
    player.pos.x=0;
    combat.windRushContacts(buff,3,0);
    assert.deepEqual(hits,[...expected,...expected],'a new collision can hit again');
  }
});

test('speed afterimages follow travelled positions, retain the casting glyph, stay bounded and clear',()=>{
  let allowed=true;
  const player={speciesId:59,renderScale:1.3,pos:{x:0,y:0,z:0},buffs:new Map([[speedBuff,{}]]),recompute(){}};
  const run={player,time:0,ghosts:[],sprites:{dirRow:()=>2},vfx:{crafted:{allowed:()=>allowed}}};
  updateStarterSpeed(run,1/60,0);assert.equal(run.ghosts.length,0);
  for(let frame=0;frame<20;frame++){
    player.pos.x+=1.4;run.time+=1/60;updateStarterSpeed(run,1/60,0);
    assert.ok(run.ghosts.length<=5);
    assert.ok(run.ghosts.every(g=>g.x<=player.pos.x&&g.species===59&&g.scale===1.3));
  }
  const count=run.ghosts.length;
  updateStarterSpeed(run,1/60,0);assert.equal(run.ghosts.length,count,'Standing still emits nothing');
  allowed=false;player.pos.x+=5;updateStarterSpeed(run,1/60,0);assert.equal(run.ghosts.length,count);
  run.ghosts.push({fireGlyph:true});clearStarterSpeed(run);
  assert.deepEqual(run.ghosts,[{fireGlyph:true}]);assert.equal(player.zilingSpeedPosition,null);
});

test('震震 is available immediately, keeps one form and never inherits pet equipment',()=>{
  const profile=constrainLiteProfile({lastSpecies:107,league:[4,107],team:[4,107,16],growth:{pets:[107],equippedPet:107}});
  assert.deepEqual(profile.league,[4,107]);assert.equal(profile.lastSpecies,107);
  assert.deepEqual(profile.team,[4,107]);assert.deepEqual(profile.growth.pets,[]);
  assert.equal(profile.growth.equippedPet,null);
  profile.growth.zhenzhenPurchased=true;profile.lastSpecies=107;
  constrainLiteProfile(profile);
  assert.deepEqual(profile.league,[4,107]);assert.equal(profile.lastSpecies,107);
  assert.deepEqual(profile.growth.heroes[107],{form:107,failures:0});
  assert.ok(validLiteRun({species:107,biome:'forest',mode:'standard'}));
  assert.deepEqual(starterUltimate(107,{}).names,['回旋重砸']);
});
