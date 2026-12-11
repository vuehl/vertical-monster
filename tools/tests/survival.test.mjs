import {dismissSurvivalGuide,survivalGuideTarget,visibleSurvivalGuide} from '../../source/src/combat/fortress-gates.js';
import {yw as Hints} from '../../source/src/ui/game-elements.js';
import {survivalDifficulty,enemyDifficultyText} from '../../source/src/data/lite-rules.js';
import {isActiveFacility} from '../../source/src/data/active-content.js';
import {enemyHpCurve,ordinaryToughness,survivalOrdinaryBaseHp} from '../../source/src/data/survival-health.js';
import {fortressDoorSites,courtBounds} from '../../source/src/world/fortress-court.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {BattleRun} from '../../source/src/combat/run.js';
import {Player} from '../../source/src/combat/player.js';
import {gm as Pickups} from '../../source/src/combat/field-effects.js';
import {G_ as DamageZones, e_ as Combat} from '../../source/src/combat/skills.js';
import {EnemyPopulation,R} from '../../source/src/combat/enemy-population.js';
import {NT as Ultimate} from '../../source/src/combat/encounters.js';
import {Facilities} from '../../source/src/world/facilities.js';
import {Av as EnemyDirector,sb as Minibosses} from '../../source/src/combat/enemies.js';
import {gameData} from '../../source/src/data/game-database.js';
import {monsterForSpecies, monsterRoster, jizhiwaBoss, secondStageWind} from '../../source/src/data/monster-roster.js';
import {survivalRoom, restoreSurvivor, healSurvivalClear, monsterSpecies} from '../../source/src/combat/survival.js';
import {SURVIVAL_STAGES, survivalStageCount, enemyDifficulty, zoneClockLabel, runRecordKey} from '../../source/src/data/lite-rules.js';
import {runOrdinaryLimit, allowOrdinarySpawn} from '../../source/src/performance/spawn-budget.js';

// Use real room population and unlock logic, without loading textures in Node.
function placeRoomFacilities(run){
  const facilities=Object.assign(Object.create(Facilities.prototype),{run,list:[],
    add(kind,x,z,options){const facility={kind,x,z,r:kind==='portal'?1.5:2.6,...options};this.list.push(facility);return facility;}});
  run.interactables=facilities;
  facilities.populate();
  return facilities;
}

test('all six-room routes use 30 and 45 second clocks for their timed fights', () => {
  assert.equal(SURVIVAL_STAGES, 6);
  for (const [tier,first] of [[0,18],[1,27],[2,36]]) for (const stage of [1,2,4,5]) {
    const survival = survivalRoom(stage, 42,null,4,tier);
    const run = {survival, stage, stageTime: 0, enemies: {count: 0}};
    const seconds = stage<=2?30:45, limit = first + 9 * (stage-1);
    assert.equal(survival.limit,limit);
    assert.equal(zoneClockLabel(run), new Date(seconds*1000).toISOString().slice(14,19));
    assert.equal(runOrdinaryLimit(run, 7), limit);
    run.stageTime = seconds - .01;
    assert.equal(zoneClockLabel(run), '00:01');
    run.enemies.count = limit - 1;
    assert.ok(allowOrdinarySpawn(run));
    run.enemies.count++;
    for (const flags of [0, 1, 2, 4, 128, 256, R.Totem, R.Summoner]) assert.equal(allowOrdinarySpawn(run, flags), false);
    run.stageTime += 2;
    run.stageCleared = true;
    run.enemies.count = 0;
    assert.equal(zoneClockLabel(run), '');
    assert.equal(runOrdinaryLimit(run), 0);
    assert.equal(allowOrdinarySpawn(run), false);
  }
  const config = {mode: 'standard', biome: 'forest', tier: 2};
  assert.equal(runRecordKey(config), 'forest-2');
  assert.equal(runRecordKey({...config, survival: true}), 'forest-survival-2');
});

test('each wave adds one ordinary type until all enemies for this hero are present', () => {
  for (const hero of [4,5,6,107,16,17,18,58,59]) {
    const rooms = Array.from({length: 5}, (_, i) => survivalRoom(i + 1, 11, null, hero));
    const roster = monsterRoster.filter(actor => actor !== monsterForSpecies(hero));
    assert.deepEqual(rooms.map(r => r.encounters.map(e=>e.kind)), [[],[],[],['summoner'],['summoner','totem']]);
    assert.deepEqual(rooms[2].monsters.map(m => m.name), hero===107?['青行灯','篦齿婆','青坊主']:['震震','青行灯','篦齿婆']);
    for (const [index, room] of rooms.entries()) {
      assert.equal(room.monsters.length, Math.min(index + 1, roster.length));
      assert.deepEqual(room.monsters, rooms[4].monsters.slice(0, index + 1));
      assert.ok(room.monsters.every(actor=>actor!==monsterForSpecies(hero)),'opening and later waves exclude the player family');
      assert.equal(allowOrdinarySpawn({stage:index+1, survival:room, enemies:{count:0}}, 128), index >= 3 && ![4,5,6].includes(hero));
    }
    assert.deepEqual(new Set(rooms[4].monsters), new Set(roster));
  }
});

test('the first spawns cover every type even when a monster door favors one of them', t => {
  t.mock.method(gameData, 'get', id => ({id,bst:300}));
  const stage = 4;
  const base = survivalRoom(stage, 11);
  for (const monster of [undefined, ...base.monsters.slice(0,2)]) {
    const survival = survivalRoom(stage, 11, {monster});
    const director = new EnemyDirector({survival, seed: 11, stage, stageTime: 0,
      mode: 'standard', sprites: {get() {}}});
    const first = [];
    for (let index = 0; index < survival.monsters.length; index++) {
      const card = director.pickOrdinaryCard();
      assert.equal(card.weight, card.id === monster?.id ? 3 : 1);
      assert.equal(director.pickOrdinaryCard(), card);
      first.push(card.id);
      director.spawnedTotal++;
    }
    assert.deepEqual(new Set(first), new Set([107,92,104,16]));
    assert.ok(first.includes(director.pickOrdinaryCard().id));
  }
});

test('tutorial spawns draw from all five appearances with replacement from the first spawn', t => {
  t.mock.method(gameData,'get',id=>({id,bst:300}));
  for(const stage of [1,2]){
    const survival=survivalRoom(stage,11,null,107,0,true);
    const director=new EnemyDirector({tutorial:true,survival,seed:11,stage,stageTime:0,mode:'standard',sprites:{get(){}}});
    assert.deepEqual(new Set(survival.monsters.map(m=>m.name)),new Set(['青行灯','篦齿婆','青坊主','帝江','二阶帝江']));
    assert.deepEqual(survival.encounters.map(e=>e.monster.name),stage===2?['篦齿婆']:[]);
    t.mock.method(director.rng,'pick',cards=>cards.find(card=>card.id===17));
    for(let i=0;i<5;i++){
      assert.equal(director.pickOrdinaryCard().id,17);
      director.spawnedTotal++;
    }
  }
});

test('the last room has no clock and cannot admit a second enemy or clear on elapsed time', () => {
  const survival = survivalRoom(6, 42);
  const run = {survival, stage:6, stageTime:300, enemies:{count:0}};
  assert.ok(survival.boss);
  assert.equal(survival.duration, null);
  assert.deepEqual(survival.monsters, []);
  assert.equal(zoneClockLabel(run), '');
  assert.equal(allowOrdinarySpawn(run, 4), true);
  for (const flags of [0,1,2,128,4096,8192,32768]) assert.equal(allowOrdinarySpawn(run, flags), false);
  run.enemies.count++;
  assert.equal(allowOrdinarySpawn(run, 4), false);
  BattleRun.prototype.clearSurvivalRoom.call(run);
  assert.ok(!run.stageCleared);
});

test('room three clears once on the guardian kill, with ten slots for small monsters',()=>{
  for(const tier of [0,1,2]){
    const room=survivalRoom(3,17,null,4,tier),splits=[];
    let retreats=0,exits=0;
    const run=Object.assign(Object.create(BattleRun.prototype),{
      survival:room,stage:3,stageTime:600,time:660,state:'play',player:{dead:false},capture:{},ult:{},
      boss:{bossIndex:7,release(){this.bossIndex=-1;}},enemies:{count:10,retreatSurvivalWave(){retreats++;}},
      stats:{stagesCleared:2},minibosses:{list:[]},splits,openSurvivalExit(){exits++;},
    });
    assert.equal(room.bossHp,[3500,5600,7000][tier]);assert.equal(zoneClockLabel(run),'');
    assert.equal(allowOrdinarySpawn(run),false);assert.equal(allowOrdinarySpawn(run,R.Boss),true);
    run.bossSpawned=true;assert.equal(allowOrdinarySpawn(run,R.Boss),false);
    assert.equal(allowOrdinarySpawn(run),true);run.enemies.count++;assert.equal(allowOrdinarySpawn(run),false);
    run.onBossKilled(5);run.clearSurvivalRoom();assert.ok(!run.stageCleared);
    run.onBossKilled(7);run.onBossKilled(7);run.clearSurvivalRoom();run.clearSurvivalRoom();
    assert.deepEqual([retreats,exits,run.stats.stagesCleared,run.stageTime],[1,1,3,600]);
    assert.deepEqual(splits,[660]);assert.ok(!room.settlementPending);
  }
});

test('a winning tutorial ultimate resolves its skill choice before settlement', () => {
  const run=Object.assign(Object.create(BattleRun.prototype),{
    tutorial:true,survival:{boss:true,settlementPending:true},state:'play',
    player:{dead:false},pendingLevels:1,collectSurvivalRewards(){},checkpoint(){},
    finish(won){assert.equal(won,true);this.state='over';},
  });
  run.updateSurvivalVictory();
  assert.equal(run.state,'play');
  assert.equal(run.collectingSurvivalRewards,false,'the winning cast can finish and open the draft');
  run.pendingLevels=0;
  run.updateSurvivalVictory();
  assert.equal(run.state,'over');
});

test('a lethal damage zone settles once after the hit loop, without a door or a draft', () => {
  const events=[];
  const noop=()=>{};
  const run = Object.assign(Object.create(BattleRun.prototype), {
    survival: survivalRoom(6, 42), stage: 6, biome: {id: 'forest'}, time: 240, stageTime: 30,
    enemies: {species: [107], within: () => run.stageCleared ? [] : [0]},
    bossWave: {}, boss: {release() {}}, projectiles: {clearHostile() {}},
    combat: {hit: index => run.onBossKilled(index)}, vfx: {crafted: {field() {}}},
    stats: {bosses: 0, legendaries: 0, stagesCleared: 5}, splits: [],
    meta: {count() {}, addResearch() {}}, hitstop() {}, shake() {}, audio: {victory() {}},
    state:'play',specialClears:[],pendingLevels:1,pendingBlessings:[{}],ult:{castPending:true},
    player:{refreshScaling:noop},ghosts:[],capture:{dropBeam:noop},ui:{clearWorldNotices:noop},
    pickups:{attractStageRewards(){events.push('pickups');}},checkpoint(){events.push('checkpoint');},
    finish(won){events.push(won);this.state='over';},
  });
  run.projectiles.clear=noop;run.vfx.clear=noop;
  run.zones = new DamageZones(run);
  for (let i = 0; i < 2; i++) run.zones.add({life: 1, tick: 0, authoredFire: true});
  run.zones.update(1 / 30);
  assert.ok(run.survival.settlementPending);
  assert.deepEqual(events,[]);
  assert.equal(run.zones.list.length, 2);
  assert.equal(run.stats.stagesCleared, 6);
  assert.deepEqual(run.splits, [240]);
  run.onBossKilled(0);
  run.updateSurvivalVictory();run.updateSurvivalVictory();
  assert.deepEqual(events,['pickups','checkpoint',true]);
  assert.deepEqual(run.specialClears,[6]);
  assert.equal(run.stats.bosses,1);assert.equal(run.zones.list.length,0);
  assert.ok(!run.survival.itemPending&&!run.survival.exitsOpen&&!run.survival.selected);
});

test('every combat map starts with all of its own gates closed at their fixed sites', () => {
  for (let stage = 1; stage <= 6; stage++) {
    const survival = survivalRoom(stage, 17);
    const run={stage,survival,terrain:{desk2d:true,deskBounds:courtBounds}};
    const f=placeRoomFacilities(run),sites=fortressDoorSites();
    assert.deepEqual(f.list.map(d=>d.data.exit.side),stage===6?[]:['top']);
    for(const d of f.list){assert.ok(d.locked);assert.deepEqual({x:d.x,z:d.z},sites[d.data.exit.side]);}
    assert.equal(f.rotatingPickups, false);
    assert.equal(f.spawnChest(1, 2, true), null);
    for (const kind of ['rewardchest','chest','freechest','bill','magnet','ditto','altar','berry','nest','boss','recovery']) {
      assert.equal(Facilities.prototype.add.call(f,kind,1,2), null, kind);
    }
  }
});

test('paid door-card refresh replaces the page atomically and cannot reuse a stale choice or spend upgrade rerolls', () => {
  const room = survivalRoom(4, 17);
  const chestKeys=['lucky-punch','stick','shiny-stone'];
  const pages = [], received = [];
  let travels = 0;
  const run = Object.assign(Object.create(BattleRun.prototype), {
    stage: 4, state: 'play', survival: room, pendingLevels: 0, pendingBlessings: [], ult: {},
    interactables:{openSurvivalDoors(){}},gold: 15, goldSpent: 7, rerolls: 2, shopRerolls: 4, banished: new Set(),
    audio: {chest() {}, coin() {}}, ui: {toast() {}, showItemChoice(r, keys, pick, {refresh}) {
      pages.push({keys, pick, ...refresh});
    }},
    player: {canHold: () => true, addItem(key) {received.push(key);}},
    meta: {itemInPool: () => true, count() {}}, resume() {this.state = 'play';}, changeZone() {travels++;},
  });
  run.survival.selected=run.survival.exits[0];run.state='modal';run.showSurvivalCards(run.survival,chestKeys);
  assert.equal(pages[0].cost, 5);
  assert.ok(pages[0].reroll());
  assert.equal(pages[0].reroll(), false);
  pages[0].pick(pages[0].keys[0]);
  assert.equal(pages[1].cost, 10);
  assert.ok(pages[1].reroll());
  assert.deepEqual(pages.map(p => p.count), [0,1,2]);
  for (let i = 1; i < pages.length; i++) {
    assert.equal(new Set([...pages[i-1].keys, ...pages[i].keys]).size, 6);
  }
  assert.equal(pages[2].reroll(), false);
  assert.equal(pages.length, 3);
  assert.deepEqual([run.gold, run.goldSpent, run.rerolls, run.shopRerolls], [0,22,2,4]);
  assert.equal(run.state, 'modal');
  assert.equal(travels, 0);
  assert.deepEqual(received, []);
  pages[2].pick(pages[2].keys[1]);
  pages[2].pick(pages[2].keys[2]);
  assert.deepEqual(received, [pages[2].keys[1]]);
  assert.equal(travels, 1);
  assert.equal(room.selected, room.exits[0]);
  run.gold = 100;
  run.survival = survivalRoom(5, 17);
  run.survival.selected = run.survival.exits[0];
  run.state='modal';run.showSurvivalCards(run.survival,chestKeys);
  assert.equal(pages[3].cost, 5);
  assert.equal(pages[2].reroll(), false);
  assert.equal(run.gold, 100);
});

test('timed rooms draft once on clear, then follow the chosen door without a second reward',async()=>{
  for(const [stage,kill,empty] of [[1,false],[2,false],[4,false],[4,true],[5,false,true],[5,true]]){
    const room=survivalRoom(stage,65);if(kill)room.encounters.at(-1).defeated=true;
    const pages=[],items=[],travels=[],coins=[],noop=()=>{};
    let victories=0;
    const r=Object.assign(Object.create(BattleRun.prototype),{stage,survival:room,state:'play',stageCleared:true,time:20,enemies:{count:0},
      terrain:{deskBounds:courtBounds,fortress:true},projectiles:{clear:noop},zones:{clear:noop},ghosts:[],vfx:{clear:noop},
      capture:{dropBeam:noop},pickups:{attractStageRewards:noop},checkpoint:noop,seed:65,ownedPets:[],specialClears:[],
      audio:{victory(){victories++;}},pendingLevels:0,pendingBlessings:[],ult:{},banished:new Set(),chestsBought:0,
      player:{pos:{x:0,z:0},refreshScaling:noop,canHold:()=>!empty,addItem:key=>items.push(key)},
      meta:{itemInPool:()=>true},ui:{clearWorldNotices:noop,showItemChoice:(r,keys,pick,opts)=>pages.push({keys,pick,opts}),toast:noop},
      addGold:n=>coins.push(n),resume(){this.state='play';},changeZone(){this.state='transition';travels.push(room.selected.kind);},
      finish(){this.state='over';travels.push('finish');}});
    r.stageCleared=false;
    const f=placeRoomFacilities(r),opening=f.list.slice();
    f.openSurvivalDoors();
    for(const d of opening){assert.equal(d.locked,true);await r.enterPortal(d);}
    assert.equal(room.selected,undefined);assert.equal(pages.length,0);
    r.stageCleared=true;
    r.openSurvivalExit();r.openSurvivalExit();f.openSurvivalDoors();r.offerSurvivalItem();
    assert.deepEqual(f.list.map(o=>o.data.exit),room.exits);
    for(const [i,o] of f.list.entries()){
      assert.equal(o,opening[i]);assert.equal(o.kind,'portal');
      assert.equal(o.locked,false);
    }
    assert.equal(f.list.filter(o=>!o.locked).length,1);assert.deepEqual(r.specialClears,kill?[stage]:[]);assert.equal(pages.length,0);
    const door=f.list[0];Object.assign(r.player.pos,{x:door.x,z:door.z});
    r.updateSurvivalVictory();
    // A gate touched during the retreat is still reserved before the cards appear.
    const earlyDoor=stage===4&&kill;
    assert.ok(room.itemPending);
    if(earlyDoor){await r.enterPortal(door);await r.enterPortal(door);}
    r.advanceSurvival();
    assert.ok(room.itemPending);assert.equal(room.selected,earlyDoor?door.data.exit:undefined);assert.deepEqual(travels,[]);
    assert.equal(pages.length,0);
    r.pickups.stageRewardsPending=true;r.time+=.5;r.updateSurvivalVictory();r.offerSurvivalItem();assert.ok(room.itemPending);
    r.pickups.stageRewardsPending=false;r.pendingLevels=1;r.offerSurvivalItem();assert.ok(room.itemPending);
    r.pendingLevels=0;r.pendingBlessings.push({});r.offerSurvivalItem();assert.ok(room.itemPending);
    r.pendingBlessings.length=0;r.offerSurvivalItem();r.offerSurvivalItem();
    if(empty){assert.equal(pages.length,0);assert.equal(coins.length,1);assert.ok(coins[0]>0);}
    else{
      assert.equal(pages.length,1);const {keys,pick,opts}=pages[0];assert.equal(new Set(keys).size,3);assert.ok(opts.clearItem&&!opts.chest);
      if(stage===1)assert.ok(opts.refresh.available);
      assert.deepEqual(travels,[]);await r.enterPortal(door);pick('invalid');pick(keys[0]);pick(keys[1]);
      assert.deepEqual(items,[keys[0]]);
    }
    assert.equal(victories,1);
    if(!earlyDoor){
      assert.equal(room.selected,undefined);assert.equal(r.state,'play');assert.deepEqual(travels,[]);
      await r.enterPortal(door);await r.enterPortal(door);
    }
    r.advanceSurvival();assert.ok(room.rewarded);assert.deepEqual(travels,[door.data.exit.kind]);
    assert.equal(pages.length,empty?0:1);
  }
});

test('restoration fills health, shield and ultimate, clearing outstanding debuffs', () => {
  const player = {hp: 11, maxHp: 78, shield: 0, stats: {shieldMax: 5}, pstat: {para: 2, burn: 3},
    woundT: 3, mudT: 2, arenaSlip: 1, hazardSlow: .5, arenaSlow: .75};
  const log = [];
  const ult={charge:0,active:1};
  restoreSurvivor({player, meta: {count: (...args) => log.push(args)}, ult, time:13});
  assert.deepEqual(log, [['healed', 67]]);
  assert.deepEqual([ult.charge,ult.readyBlinkAt,ult.readyFlashAt],[1,13,13]);
  assert.deepEqual([player.hp, player.shield, player.woundT, player.mudT, player.arenaSlip,
    player.hazardSlow, player.arenaSlow, ...Object.values(player.pstat)], [78, 5, 0, 0, 0, 1, 1, 0, 0]);
});

test('the upper gate waits for the item pick and any pending upgrade before travel',async()=>{
  const room=survivalRoom(1,42);
  const door={x:0,z:-25,r:1.5,data:{exit:room.exits[0]}};let travels=0;
  const r=Object.assign(Object.create(BattleRun.prototype),{state:'play',survival:room,stageCleared:false,
    player:{pos:{x:door.x,z:door.z}},capture:{},interactables:{list:[door]},pendingLevels:1,pendingBlessings:[],ult:{},
    changeZone(){travels++;}});
  await r.enterPortal(door);assert.equal(room.selected,undefined);
  r.stageCleared=true;await r.enterPortal({data:door.data});assert.equal(room.selected,undefined);
  await r.enterPortal(door);assert.equal(room.selected,room.exits[0]);assert.equal(travels,0);
  r.pendingLevels=0;r.advanceSurvival();assert.equal(travels,0);
  room.rewarded=true;r.advanceSurvival();assert.equal(travels,1);
});
test('every cleared room restores exactly 30% max HP once, without shield or ultimate refill',()=>{
  for(const boss of [false,true])for(const hp of [12,85,100]){
    const healed=[],player={hp,maxHp:100,shield:2,stats:{healing:2},woundT:5};
    const run={player,survival:{boss},stageCleared:false,ult:{charge:.35},meta:{count:(...v)=>healed.push(v)}};
    assert.equal(healSurvivalClear(run),0);assert.equal(player.hp,hp);
    run.stageCleared=true;
    const amount=Math.min(30,100-hp);
    assert.equal(healSurvivalClear(run),amount);assert.equal(player.hp,Math.min(100,hp+30));
    assert.equal(healSurvivalClear(run),0);assert.equal(player.shield,2);assert.equal(run.ult.charge,.35);
    assert.deepEqual(healed,amount?[['healed',amount]]:[]);
  }
  const run={player:{dead:true,hp:0,maxHp:100},survival:{},stageCleared:true};
  assert.equal(healSurvivalClear(run),0);
});

test('overlord completion has no separate recovery pickup or full-heal stop',()=>{
  assert.equal(isActiveFacility('recovery'),false);
  for(const stage of [4,5]){
    const room=survivalRoom(stage,9),event=room.encounters.at(-1);event.guard={id:0,gen:3};
    const run=Object.assign(Object.create(BattleRun.prototype),{stage,survival:room,state:'play',
      player:{hp:6,maxHp:50,pos:{x:1,y:0,z:3}},ult:{},capture:{},ui:{toast(){}},
      enemies:{gen:[3],x:[8],z:[3],retreatSurvivalWave(){}},minibosses:{list:[]},
      stats:{stagesCleared:0},splits:[],time:room.duration,stageTime:room.duration,
      openSurvivalExit(){},
      interactables:{spawnRecoveryShrine(){throw Error('retired recovery pickup');}}});
    run.recordSurvivalKill(0);run.clearSurvivalRoom();run.clearSurvivalRoom();
    assert.equal(event.defeated,true);assert.equal(run.splits.length,1);
    assert.equal(room.recoverySite,undefined);assert.equal(room.recoveryShrine,undefined);
  }
});

test('timed victory waits for the last retreat and another half second of play',()=>{
  for(const stage of [1,5]){
    const room=survivalRoom(stage,42),enemies={count:0,retreat:{}};
    Object.assign(room,{exitsOpen:true,victoryPending:true});
    const r=Object.assign(Object.create(BattleRun.prototype),{state:'play',time:20,survival:room,enemies,pickups:{stageRewardsPending:false}});
    r.updateSurvivalVictory();assert.equal(room.victoryAt,undefined);
    enemies.retreat=null;enemies.count=0;r.time+=1;
    r.updateSurvivalVictory();assert.equal(room.victoryAt,21.5);
    r.time=21.499;r.updateSurvivalVictory();assert.ok(room.victoryPending&&r.collectingSurvivalRewards);
    r.state='paused';r.time=21.5;r.updateSurvivalVictory();assert.ok(room.victoryPending);
    r.state='play';r.updateSurvivalVictory();assert.ok(!room.victoryPending&&!r.collectingSurvivalRewards);
    r.survival=survivalRoom(stage+1,42);r.updateSurvivalVictory();assert.equal(r.survival.victoryAt,undefined);
  }
});

test('each queued upgrade gets one refill roll using the balance after the previous choice',t=>{
  const before=gameData.moves.get(33);
  gameData.moves.set(33,{id:33,key:'tackle',name:'撞击',type:'normal',cls:'physical',power:40});
  t.after(()=>before?gameData.moves.set(33,before):gameData.moves.delete(33));
  let pick,card,roll=.5;
  t.mock.method(Math,'random',()=>roll);
  const run=Object.assign(Object.create(BattleRun.prototype),{
    state:'play',stage:1,stageCleared:true,survival:{exitsOpen:true,itemPending:true},
    pickups:{stageRewardsPending:true},ult:{},upgradeTiming:{waiting:()=>false},
    pendingLevels:0,rerolls:2,banished:new Set(),pendingBlessings:[],
    ui:{hideModal(){},showLevelUp(_run,cards,choose){[card]=cards;pick=choose;}},
    player:{freeMoveSlot:()=>-1,moves:[{def:{id:33},level:8,mods:{dmg:1}}],moveSlots:1,moveCap:8,speciesId:107,
      recompute(){},vitamins:new Map(),stats:{luck:0},level:8,
      canTakeVitamin:key=>key==='hp-up',addVitamin:()=>true},
    meta:{lab:()=>0,profile:{settings:{skipEmptyLevelUp:true}}},
    audio:{levelUp(){}},hints:{show(){}},resume(){this.state='play';},
  });
  run.pendingLevels=6; // A legacy backlog still resolves each existing hand correctly.
  run.doLevelUp();assert.equal(pick,undefined);
  run.pickups.stageRewardsPending=false;run.doLevelUp();
  pick(null,'reroll');pick(null,'reroll');
  assert.equal(run.rerolls,0);
  roll=.5;pick(card);assert.equal(run.rerolls,0);
  roll=.499;pick(card);assert.equal(run.rerolls,1);
  roll=.30;pick(card);assert.equal(run.rerolls,1);
  roll=.299;pick(card);assert.equal(run.rerolls,2);
  roll=0;pick(card);assert.equal(run.rerolls,2);
  pick(card);assert.equal(run.pendingLevels,0);assert.equal(run.state,'play');
});
test('a timed-out wave has no combatants while its surviving sprites move apart and fade',()=>{
  const draws=[],shadows=[],run={time:18,player:{pos:{x:0,y:0,z:0}},sprites:{
    visible:(x)=>x<12,dirRow:()=>0,monsterFrame:()=>({renderScale:1.1,rect:[0,0,1,1]}),
    shadows:{push:(...v)=>shadows.push(v)},getMonster:(id)=>({zxGlyph:true,zxOriginalGlyph:id===4,push:(...v)=>draws.push(v)})}};
  const e=new EnemyPopulation(run);e.count=e.n=5;e.alive.fill(1,0,5);
  e.species.set([4,107,107,92,107]);e.x.set([2,-2,1,3,50]);e.hgt.fill(1);e.radius.fill(1);e.scale.fill(1);
  e.dying[2]=.15;e.flags[3]=R.Object;
  e.retreatSurvivalWave();assert.equal(e.count,0);assert.equal(e.n,0);assert.ok(!e.isAlive(0));
  assert.equal(e.retreat.actors.length,2);e.renderRetreat();assert.deepEqual(draws.map(v=>v[0]),[2,-2]);
  assert.equal(e.retreat.duration,.8+Math.max(...e.retreat.actors.map(a=>a.delay)));
  run.time+=.44;e.renderRetreat();const [a,b]=draws.slice(2);
  assert.ok(a[0]>2 && b[0]<-2 && a[1]>0 && a[6]<1.1);assert.ok(a[8]<0 && b[8]<0);
  run.time+=.7;e.renderRetreat();assert.equal(draws.length,4);assert.equal(shadows.length,4);
  e.clear();assert.equal(e.retreat,null);
});
test('ordinary and remote kill loot retains weighted coins without a healing pickup',()=>{
  const noop=()=>{},xp=[],coins=[],other=[];
  const run={
    enemies:{alive:[1],dying:[0],flags:[0],hp:[0],species:[107],wt:[5],xp:[2],lastHitBy:[0],
      x:[1],y:[0],z:[2],hgt:[1],scale:[1],typesOf:()=>['normal']},
    diff:{xp:1},player:{stats:{gold:1},onKill:noop},audio:{pop:noop},goldFrac:0,
    pickups:{spawnXp:(x,y,z,value)=>xp.push(value),spawnCoin:(x,y,z,value)=>coins.push(value),spawn:(kind)=>other.push(kind)},
  };
  const combat=new Combat(run);
  combat.deathFx=noop;combat.tally=noop;
  combat.killEnemy(0,{});
  for(let i=0;i<10;i++)combat.creditRemote(-1,107,0,1,0,2,2);
  assert.deepEqual(xp,Array(11).fill(2));
  assert.deepEqual(coins,[1,1,1]);assert.deepEqual(other,[]);
});

test('timed rooms reject ambient healing berries and pay only gold for a kill streak',()=>{
  const noop=()=>{};
  const run=Object.assign(Object.create(BattleRun.prototype),{
    survival:survivalRoom(1,42),stage:1,streak:49,streakPaid:new Set(),gold:0,stats:{gold:0,bestStreak:49},
    r:{scene:{add:noop},shared:{}},sprites:{},audio:{streak:noop,streakMilestone:noop},
    ui:{toast:noop},vfx:{burst:noop,ring:noop},meta:{count:noop},
    player:{hp:40,maxHp:100,pos:{x:0,y:0,z:0},heal(amount){this.hp+=amount;}},
  });
  const drops=run.pickups=new Pickups(run);
  drops.spawn('heal',0,0,0,1);
  run.onKill();
  assert.equal(drops.count,0);
  assert.equal(run.player.hp,40);
  assert.equal(run.gold,5);
  drops.spawn('heal',0,0,0,1,'harvest');
  assert.equal(drops.count,1,'a berry explicitly produced by a character ability is still available');
  run.survival=null;
  drops.spawn('heal',0,0,0,1);
  assert.equal(drops.count,2,'other modes retain their healing pickups');
});

test('stage clear pulls distant XP and coins to a moving player and credits each drop once',()=>{
  const noop=()=>{};
  const run=Object.assign(Object.create(BattleRun.prototype),{
    r:{scene:{add:noop},shared:{}},sprites:{},survival:{},terrain:{surface:()=>0},
    performance:{pickupSimple:true,mergeInterval:1,mergeXp:100,mergeCoins:100},
    meta:{profile:{settings:{pickupFx:'simple'}},count:noop},audio:{xp:noop,coin:noop},ui:{},
    vfx:{burst:noop,ring:noop,dust:noop,text:{spawn:noop}},diff:{xpMult:2},
    pendingLevels:0,rerolls:1,gold:0,stats:{gold:0},
  });
  const player=run.player=Object.assign(Object.create(Player.prototype),{
    run,pos:{x:-23,y:0,z:-26},stats:{pickupRange:6,xpGain:1.5},speedNow:8,
    xp:98,xpNext:100,level:1,checkGrowth:noop,
  });
  const drops=new Pickups(run);
  // During the initial drop, only nearby XP starts flying immediately.
  run.pickups=drops;run.stage=1;run.ui.toast=noop;run.audio.streakMilestone=noop;
  player.stats.pickupRange=30;
  drops.spawnXp(player.pos.x+31,0,player.pos.z,1);
  drops.age[0]=.25;drops.rest[0]=1;
  run.streakReward(25);
  assert.equal(drops.magnetAll,0);
  drops.update(1/30);
  assert.equal(drops.attract[0],0);
  player.pos.x+=1.1;drops.update(1/30);
  assert.equal(drops.attract[0],1);
  drops.clear();player.pos.x=-23;player.stats.pickupRange=6;
  run.gold=run.stats.gold=0;
  drops.spawnXp(23,0,26,2.5);
  drops.spawnCoin(23,0,26,8);
  drops.spawn('magnet',23,0,26,1);
  drops.age.fill(.25,0,3);drops.rest.fill(1,0,3);
  drops.update(1/30);
  assert.deepEqual([...drops.attract.slice(0,3)],[0,0,0]);
  drops.spawnXp(18,4,22,1.5);drops.attract[3]=1; // already flying at the clear
  drops.spawnCoin(-23,0,-26,3);drops.collect(4);   // already paid, slot may be reused
  assert.ok(!run.collectingSurvivalRewards);
  run.survival.exitsOpen=true;drops.attractStageRewards();drops.attractStageRewards();
  assert.ok(run.collectingSurvivalRewards);
  assert.deepEqual([...drops.attract.slice(0,4)],[2,2,0,2]);
  drops.spawnCoin(23,7,-26,5);                      // last drop from the clearing tick
  drops.update(1/30);
  assert.ok(drops.stageRewardsPending && drops.x[0]<23 && drops.x[1]<23 && drops.x[4]<23);
  assert.deepEqual([player.xp,run.gold],[98,3],'far drops must fly before paying');
  for(let i=0;i<30;i++){player.pos.x+=player.speedNow/30;drops.update(1/30);}
  assert.equal(drops.stageRewardsPending,false);
  drops.finishStageRewards();drops.finishStageRewards();
  assert.deepEqual([player.level,player.xp,run.pendingLevels,run.gold,run.stats.gold],[2,10,1,16,16]);
  assert.ok(drops.count===1 && drops.alive[2] && !drops.attract[2],'the distant magnet stays put');

  drops.clear();run.survival={};
  drops.spawnCoin(23,0,26,9);drops.update(.3);drops.finishStageRewards();
  assert.ok(drops.count===1 && !drops.attract[0] && run.gold===16,'the next room uses normal pickup range');
  drops.attractStageRewards();
  drops.finishStageRewards();drops.finishStageRewards(); // transition before the first flight tick
  assert.deepEqual([drops.count,run.gold,run.stats.gold],[0,25,25]);
});
test('base ultimate takes 45 seconds and combat accelerates it within the ordinary kill budget',()=>{
  const nothing=()=>{},run={time:0,state:'play',input:{hit:()=>false},player:{buffs:new Set(),pos:{},items:new Map()},
    meta:{lab:()=>0},ui:{toast:nothing},audio:{kt:nothing},vfx:{ring:nothing}};
  const u=Object.assign(Object.create(Ultimate.prototype),{run,active:0,killRoom:0,charge:0,denyT:0,drones:{update:nothing},risers:{update:nothing}});
  Object.defineProperties(u,{readyPalette:{value:{ring:0}},name:{value:'大招'}});
  run.time=30;u.update(30);assert.ok(Math.abs(u.charge-2/3)<1e-9);assert.equal(u.ready,false);
  run.time=45;u.update(15);assert.equal(u.ready,true);assert.equal(u.readyFlashAt,45);
  u.charge=0;for(let i=0;i<20;i++)u.onKill(0,1);assert.ok(Math.abs(u.charge-.024)<1e-9);
  const before=u.charge;u.onKill(R.Boss,8);assert.equal(u.charge,before);
  u.onKill(R.Elite,0);u.onKill(R.Totem,0);u.onKill(R.Boss,0);u.onHurt(.1);
  assert.ok(Math.abs(u.charge-(before+.03+.08+.20+.035))<1e-9);
});
test('the timed encounter follows the room timer and a roaming summoner keeps its independent retreat timer',t=>{
  t.mock.method(gameData,'get',()=>({name:'青行灯',types:['ghost'],stats:{spe:60}}));
  const enemies={gen:[1],x:[4],z:[-6],y:[0],radius:[1],flags:[8192],glyphWords:['青行灯'],dying:[0],isAlive:()=>true};
  const run={stage:5,enemies,survival:survivalRoom(5,17),director:{cards:[]},sprites:{get(){}},
    terrain:{surface:()=>0},vfx:{ground:{spawn(){}},add:{spawn(){}}}};
  const minis=new Minibosses(run);minis.family=()=>[];
  const guard=minis.make('summoner',92,0);minis.list.push(guard);
  assert.equal(guard.life,null);
  minis.update(90);assert.equal(minis.list[0],guard);assert.equal(enemies.dying[0],0);
  run.survival=null;assert.equal(minis.make('summoner',92,0).life,75);
});

test('difficulty changes health and damage while the encounter role determines the artwork',()=>{
  for(const [tier,total,hp,damage] of [[0,6,1,1],[1,6,1.5,1.5],[2,6,2,2]]){
    assert.equal(survivalStageCount(tier),total);assert.deepEqual(enemyDifficulty(tier),{enemyHp:hp,enemyDamage:damage});
    for(const hero of [4,107,16]) for(let n=1;n<=total;n++){
      const room=survivalRoom(n,20,null,hero,tier);assert.equal(room.stageCount,total);
      assert.equal(!!room.boss,n===total);
      if(room.boss){assert.equal(room.duration,null);assert.equal(zoneClockLabel({survival:room,stageTime:125}),'');}
      const ordinary=hero===107?['青行灯','篦齿婆','青坊主','帝江']:['震震','青行灯','篦齿婆',hero===4?'帝江':'青坊主'];
      assert.deepEqual(room.monsters.map(m=>m.name),room.boss?[]:ordinary.slice(0,n));
      for(const m of room.monsters)assert.ok(monsterRoster.includes(m));
      const events=room.encounters.map(({kind,at,monster})=>[kind,at,monster.name,monsterSpecies(monster)]);
      const summoner=['summoner',10,'青行灯',92];
      assert.deepEqual(events,n===4?[summoner]:n===5?[summoner,['totem',20,'震震',107]]:[]);
      if(n===3)assert.equal(room.bossMonster,secondStageWind);
      if(room.boss){
        assert.equal(room.bossMonster,jizhiwaBoss);
        assert.equal(room.bossHitsLeft,[5,4,4][tier]);assert.equal(room.bossMonster.name,'机智蛙');assert.equal(room.bossHp,[10000,20000,40000][tier]);assert.equal(room.limit,1);
      }
      if(n===total)assert.deepEqual(room.exits,[]);
      else assert.equal(room.exits[0].kind,'next');
    }
  }
});
test('scheduled guards reserve space, can coexist and never respawn after a kill or slot reuse',()=>{
  for(const [stage,tutorial] of [[2,true],[4,false],[5,false]]){
    const room=survivalRoom(stage,1,null,4,0,tutorial),spawned=[];
    const r=Object.assign(Object.create(BattleRun.prototype),{stage,survival:room,stageTime:0,player:{pos:{x:0,z:0}},
      ui:{toast(){}},
      terrain:{spawn:{x:0,z:0},placeSpawn(x,z,rad,out){out.x=x;out.z=z;return true;}},
      director:{hpMult:()=>1,dmgMult:()=>1},enemies:{count:room.limit-room.encounters.length,gen:[7,8],hp:[],maxHp:[],
        spawn(id,x,z,hp,dmg,flags){assert.equal(flags,R.Elite);spawned.push('elite');return 0;}},
      minibosses:{get lastIndex(){return spawned.length-1;},spawnTotem(){spawned.push('totem');return true;},spawnSummoner(){spawned.push('summoner');return true;}}});
    assert.equal(allowOrdinarySpawn(r),false);
    for(const [i,event] of room.encounters.entries()){
      r.stageTime=event.at-.01;r.startSurvivalEncounter();assert.ok(!event.guard);
      r.stageTime=event.at;r.startSurvivalEncounter();r.startSurvivalEncounter();
      assert.deepEqual(event.guard,{id:i,gen:7+i});
    }
    for(const [i,event] of room.encounters.entries()){
      r.enemies.gen[i]++;r.recordSurvivalKill(i);assert.ok(!event.defeated);
      r.enemies.gen[i]--;r.recordSurvivalKill(i);assert.ok(event.defeated);
    }
    r.startSurvivalEncounter();assert.deepEqual(spawned,room.encounters.map(e=>e.kind));
  }
});

test('ordinary survival health grows from each debut and continues through the last timed rooms',()=>{
  const ids=[107,92,104],scales=[.5,.75,1];
  const openings=[[35,50,70],[45,60,80],[50,80,100]];
  const late=[[4,0,[65,68,64]],[4,1,[94,91,103]],[4,2,[131,122,128]],
    [5,0,[86,90,84]],[5,1,[123,120,134]],[5,2,[172,160,168]]];
  const health=(id,tier,stage,sec=0)=>{
    const elapsed=(stage-1)*60+sec;
    return survivalOrdinaryBaseHp(id,tier,scales[tier])*enemyHpCurve(1,elapsed/60)*ordinaryToughness(elapsed)*scales[tier];
  };
  for(const [i,id] of ids.entries())for(const tier of [0,1,2]){
    assert.ok(Math.abs(health(id,tier,i+1)-openings[i][tier]*.5)<1e-6);
    assert.ok(health(id,tier,i+1,10)>health(id,tier,i+1));
  }
  for(const [stage,tier,expected] of late)assert.deepEqual(ids.map(id=>Math.round(2*health(id,tier,stage))),expected);
  assert.equal(survivalOrdinaryBaseHp(16,1,1.5),null);
});

test('retired facilities cannot appear and every timed stage has one north exit across all tiers',()=>{
  for(const kind of ['altar','berry','nest'])assert.equal(isActiveFacility(kind),false);
  assert.deepEqual(fortressDoorSites({x:26,z:28}),{top:{x:0,z:-25.2}});
  for(const tier of [0,1,2]){
    const scale=[.5,.75,1][tier];
    assert.deepEqual(survivalDifficulty(tier),{enemyDamage:scale,enemyHp:scale,enemySpeed:1});
    assert.match(enemyDifficultyText(tier),new RegExp('×'+scale+'$'));
    for(let stage=1;stage<survivalStageCount(tier);stage++){
      const room=survivalRoom(stage,19,{kind:'bonus',facility:'berry'},4,tier);
      assert.equal(room.bonus,undefined);
      assert.deepEqual(room.exits.map(e=>[e.side,e.kind]),[['top','next']]);
      const hp={elite:[250,400,500],totem:[1250,2000,2500],summoner:[1000,1750,2250]};
      for(const event of room.encounters)assert.equal(event.hp,hp[event.kind][tier]);
    }
  }
});

test('spotlights reserve the actual world target and persist only after a valid tap',async()=>{
  let saves=0,travels=0,heals=0;
  const meta={profile:{settings:{hintsSeen:'nj'},counters:{runs:9}},save(){saves++;},count(){}};
  const room=survivalRoom(5,12),door={kind:'portal',x:0,z:-25.2,r:1.5,model:{},data:{exit:room.exits[0]}};
  const shrine={kind:'recovery',x:10,y:0,z:1,r:2.6};
  Object.assign(room,{exitsOpen:true,recoveryShrine:shrine});
  const r=Object.assign(Object.create(BattleRun.prototype),{meta,hints:new Hints(meta),stage:5,stageCleared:true,state:'play',survival:room,
    player:{pos:{x:10,y:0,z:1},hp:4,maxHp:10,stats:{shieldMax:6},pstat:{}},capture:{},ult:{charge:0},ui:{toast(){}},
    vfx:{ring(){},burst(){},heal(){}},audio:{heal(){heals++;}},interactables:{list:[door,shrine],remove(){}},
    changeZone(){travels++;}});
  assert.equal(survivalGuideTarget(r),shrine);assert.equal(visibleSurvivalGuide(r),null);
  r.collectRecoveryShrine(shrine);await r.enterPortal(door);assert.equal(r.player.hp,4);assert.ok(!room.selected);
  room.rewarded=true;assert.equal(visibleSurvivalGuide(r),null);
  shrine.model={};r.state='modal';dismissSurvivalGuide(r,shrine);assert.equal(saves,0);
  r.state='play';r.pendingLevels=1;assert.equal(visibleSurvivalGuide(r),null);
  r.pendingLevels=0;assert.equal(visibleSurvivalGuide(r),shrine);assert.equal(saves,0);
  dismissSurvivalGuide(r,door);assert.ok(!room.selected);assert.equal(saves,0);
  r.player.pos.x=-20;dismissSurvivalGuide(r,shrine);r.collectRecoveryShrine(shrine);
  assert.equal(heals,0);assert.equal(r.player.hp,4);assert.equal(visibleSurvivalGuide(r),null);
  r.player.pos.x=shrine.x;r.collectRecoveryShrine(shrine);r.collectRecoveryShrine(shrine);
  assert.equal(heals,1);assert.equal(r.player.hp,10);assert.equal(r.player.shield,6);assert.equal(r.ult.charge,1);
  assert.ok(r.hints.seen.has('J'));assert.ok(!r.hints.seen.has('N'));
  assert.equal(survivalGuideTarget(r),null);assert.equal(visibleSurvivalGuide(r),null);
  r.stage=1;r.survival=survivalRoom(1,12);
  r.autoSkills=false;r.ui.touch={shown:true};r.ui.autoSkillButton={};
  Object.assign(r.survival,{exitsOpen:true,rewarded:true});door.data.exit=r.survival.exits[0];
  assert.equal(visibleSurvivalGuide(r),door);
  dismissSurvivalGuide(r,door);assert.ok(!r.survival.selected);assert.equal(travels,0);
  r.hints=new Hints(meta);
  assert.ok(r.hints.seen.has('N'));assert.equal(saves,2);
  r.tutorial=true;r.autoSkills=true;r.survival.rewarded=false;
  assert.equal(survivalGuideTarget(r),null,'An unread skill reminder cannot reserve the exit');
  assert.equal(visibleSurvivalGuide(r),null);
  r.survival.rewarded=true;
  r.player.pos.x=door.x;r.player.pos.z=door.z;
  await r.enterPortal(door);await r.enterPortal(door);
  assert.equal(travels,1);assert.ok(r.autoSkills);assert.equal(saves,2);
  r.hints=new Hints(meta);r.survival={exitsOpen:true,rewarded:true,recoveryShrine:shrine};
  assert.equal(visibleSurvivalGuide(r),null);
  r.hints.seen.delete('J');meta.profile.settings.tips=false;assert.equal(survivalGuideTarget(r),null);
});
