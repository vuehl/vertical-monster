import assert from 'node:assert/strict';
import test from 'node:test';
import {applyUpgrade, canRefreshChest, drawItemKeys, drawVitaminOffers, drawClearRewards, canRefreshClearRewards, Ub, Qb, $b} from '../../source/src/combat/upgrade-offers.js';
import {Player} from '../../source/src/combat/player.js';
import {BattleRun} from '../../source/src/combat/run.js';
import {M_, formMove} from '../../source/src/combat/skills.js';
import {tutorialOniSkills} from '../../source/src/data/skill-availability.js';
import {gameData} from '../../source/src/data/game-database.js';
import moves from '../../resources/public/data/moves.json' with {type:'json'};
import {heldItems, vitamins} from '../../source/src/data/catalogs.js';
import {random} from '../../source/src/effects/battle-particles.js';
import {choiceQuality, upgradeQuality} from '../../source/src/ui/choice-presentation.js';

const categories = ['offense', 'mobility', 'survival', 'moves', 'utility'];
const items = new Map(heldItems.map(item => [item.key, item]));
const runFixture = () => ({
  stage: 6, shopHeat: 1, banished: new Set(),
  meta: {itemInPool: () => true},
  player: {level: 1, items:new Map(), stats: {luck: 0}, moves: [], vitamins: new Map(),
    freeMoveSlot: () => -1, canTakeVitamin: () => true, canHold: () => true},
});

test('tutorial upgrades offer three skills and room rewards retain epic and legendary items and vitamins',t=>{
  for(const move of moves)gameData.moves.set(move.id,move);
  const run=runFixture(),p=run.player;run.tutorial=true;run.survival={};
  Object.assign(p,{speciesId:107,moveSlots:4,moveCap:8,moves:tutorialOniSkills.map(id=>new M_(formMove(id,107)))});
  for(const move of p.moves)move.level=6;
  let roll=0;t.mock.method(Math,'random',()=>roll);
  for(const stage of [1,2,3]){
    run.stage=stage;
    for(const [value,expected] of [[.1,3],[.9,4]]){
      roll=value;
      const hand=Ub(run,3);
      assert.equal(new Set(hand.map(o=>o.slot)).size,3);
      assert.ok(hand.length===3 && hand.every(o=>o.kind==='upMove' && o.rarity===expected));
      assert.ok(drawVitaminOffers(run,3).every(o=>o.rarity===expected));
      const itemKeys=drawItemKeys(run,3,0);assert.equal(itemKeys.length,3);
      assert.ok(itemKeys.every(k=>items.get(k).rarity>=3));
      let page=[];
      for(let retry=0;retry<3;retry++){
        page=drawClearRewards(run,3,page);
        assert.equal(page.length,3);
        assert.ok(page.some(o=>typeof o==='string'));
        assert.ok(page.every(o=>typeof o==='string'?items.get(o).rarity>=3:o.rarity===expected));
      }
    }
    run.meta.itemInPool=k=>items.get(k)?.rarity<3;
    assert.deepEqual(drawItemKeys(run,3,0),[]);
    assert.ok(drawClearRewards(run,3).every(o=>o.vit&&o.rarity===4));
    run.meta.itemInPool=()=>true;
  }
});

test('skill cards use legendary colors without changing rolls, while vitamins keep their rarity', () => {
  const skillStyle = {...choiceQuality(4),label:'技能'};
  for (const [rarity, label] of ['普通','少见','稀有','史诗','传说'].entries()) {
    const style = choiceQuality(rarity);
    for (const kind of ['newMove','upMove','trainMove']) {
      const offer = Object.freeze({kind,rarity});
      assert.deepEqual(upgradeQuality(offer), skillStyle);
    }
    for (const kind of ['newVit','upVit']) {
      assert.deepEqual(upgradeQuality({kind,rarity}), {...style,label});
    }
  }
});

test('survival vitamins can roll through epic in stages 1–3 and all five tiers from stage 4', t => {
  const run = runFixture();
  run.survival = {};
  const p = run.player;
  p.chosenVitamins = new Set();
  p.canTakeVitamin = Player.prototype.canTakeVitamin;
  p.vitCap = 10;
  let roll;
  t.mock.method(Math, 'random', () => roll);
  for (const owned of [false,true]) {
    if (owned) for (const key of ['protein','hp-up','zinc','ether','calcium','iron']) {
      p.chosenVitamins.add(key);
      p.vitamins.set(key,{level:1,acc:1});
    }
    for (const stage of [1,2,3,4,5,6,7,8,9,10]) {
      run.stage = stage;
      const counts = [0,0,0,0,0];
      // Sample the midpoint of each percentile, independent of the shuffled vitamin IDs.
      for (let i=0;i<100;i++) {
        roll = (i+.5)/100;
        const page = drawVitaminOffers(run,3);
        assert.equal(page.length,3);
        for (const o of page) {
          assert.equal(o.kind,owned?'upVit':'newVit');
          counts[o.rarity]++;
        }
      }
      const percentages = stage <= 3 ? [64,21,5,10,0] : [49,17,4,10,20];
      assert.deepEqual(counts,percentages.map(n=>3*n));
    }
  }
  for (const [value,tier] of [[0,0],[.699999,2],[.700001,3],[.799999,3],[.800001,4],[.999999,4]]) {
    roll=value;
    for (let i=0;i<50;i++) assert.ok(drawVitaminOffers(run,3).every(o=>o.rarity===tier),'no forced roll');
  }
  roll = .75;
  assert.ok(drawVitaminOffers(run,3).every(o=>o.rarity===3));
  assert.ok(Qb(run).every(o=>o.rarity===1),'blessings retain the original weights');
  p.stats.luck = 100;
  assert.ok(drawVitaminOffers(run,3).every(o=>o.rarity===4),'luck still increases legendary odds');
  run.stage = 3;
  roll = .999999;
  assert.ok(drawVitaminOffers(run,3).every(o=>o.rarity===3));
  run.survival = null;
  run.stage = 6;
  roll = .5;
  p.stats.luck = 0;
  assert.ok(drawVitaminOffers(run,3).every(o=>o.rarity===0),'other modes retain the original weights');
});

test('six chosen vitamin kinds lock the pool across draws and rerolls while skills stay eligible', () => {
  for (const move of moves) gameData.moves.set(move.id,move);
  const run=runFixture();
  run.survival={};
  const p=run.player;
  Object.assign(p,{run,chosenVitamins:new Set(),vitCap:10,speciesId:4,moveSlots:1,moveCap:8,
    moves:[new M_(formMove(52,4))],canTakeVitamin:Player.prototype.canTakeVitamin,
    addVitamin:Player.prototype.addVitamin,recompute(){}});
  const keys=['protein','hp-up','zinc','ether','calcium','iron'];
  for(const vit of keys){
    const offer=drawVitaminOffers(run,vitamins.length).find(o=>o.kind==='newVit'&&o.vit===vit);
    assert.ok(offer,vit);
    assert.ok(applyUpgrade(run,offer));
  }
  assert.equal(applyUpgrade(run,{kind:'newVit',vit:'exp-candy',rarity:4}),false);
  p.vitamins.get('hp-up').level=p.vitCap;
  const eligible=new Set(keys.filter(key=>key!=='hp-up'));
  for(let i=0;i<30;i++){
    const hand=Ub(run,3);
    assert.equal(hand.filter(o=>o.kind==='upMove').length,1);
    assert.ok(hand.every(o=>o.kind.endsWith('Move')));
    const buffs=drawVitaminOffers(run,3);
    assert.equal(buffs.length,3);
    assert.ok(buffs.every(o=>eligible.has(o.vit)));
  }
  assert.deepEqual(new Set(drawVitaminOffers(run,7).map(o=>o.vit)),eligible);
});

test('vitamin odds do not change the power of the separate skill pool', t => {
  for (const move of moves) gameData.moves.set(move.id,move);
  const run = runFixture();
  run.survival = {};
  Object.assign(run.player,{speciesId:4,moveSlots:1,moveCap:8,moves:[new M_(formMove(52,4))]});
  t.mock.method(Math,'random',()=>.98);
  const offers = Ub(run,3);
  assert.equal(offers.find(o=>o.kind==='upMove').rarity,2);
  assert.ok(offers.every(o=>o.kind.endsWith('Move')));
  assert.deepEqual(drawVitaminOffers(run,2).map(o=>o.rarity),[4,4]);
});

test('stage gates apply before draws, high luck, minimums, refreshes and shop selection', t => {
  const run = runFixture();
  let roll=0;
  t.mock.method(Math, 'random', () => roll);
  run.stage=1;
  for(const [value,tier] of [[0,0],[.8,1],[.999999,2]]){
    roll=value;
    assert.ok(drawVitaminOffers(run,3).every(o=>o.rarity===tier),'All three tiers available at level 1');
  }
  run.player.level=80;run.player.stats.luck=500;
  for (const [stage, cap] of [[1,2],[2,2],[3,3],[4,3],[5,3],[6,4],[7,4],[8,4]]) {
    run.stage=stage;
    assert.deepEqual(drawVitaminOffers(run,3).map(o=>o.rarity),[cap,cap,cap]);
    assert.ok(Qb(run,4).every(o=>o.rarity===cap));
    const pool=heldItems.filter(o=>o.rarity<=cap);
    const page=drawItemKeys(run,100);
    assert.deepEqual(new Set(page),new Set(pool.map(o=>o.key)));
    assert.equal(items.get(drawItemKeys(run,1,4)[0]).rarity,cap);
    assert.ok($b(run).every(o=>items.get(o.key).rarity<=cap));
    const current=drawItemKeys(run,3);
    assert.equal(new Set(current).size,3);
    assert.ok(canRefreshChest(run,current));
    const next=drawItemKeys(run,3,0,current);
    assert.equal(new Set([...current,...next]).size,6);
    assert.ok(next.every(key=>items.get(key).rarity<=cap));
  }
  run.stage=1;run.meta.itemInPool=key=>key==='rare-candy';
  assert.deepEqual(drawItemKeys(run,3,4),[]);
  assert.equal(canRefreshChest(run,[]),false);
  run.tower={floor:6};
  assert.deepEqual(drawItemKeys(run,3),['rare-candy']);
});

test('revival sodas cannot appear in chests, shops or clear rewards even when an old profile allows them', () => {
  const run=runFixture();
  run.meta.itemInPool=key=>['revive','max-revive'].includes(key);
  for(const tutorial of [false,true]){
    run.tutorial=tutorial;
    assert.deepEqual(drawItemKeys(run,3,4),[]);
    assert.equal(canRefreshChest(run,[]),false);
    assert.deepEqual($b(run),[]);
    const first=drawClearRewards(run,3);
    const reroll=drawClearRewards(run,3,first);
    for(const page of [first,reroll]){
      assert.equal(page.length,3);
      assert.ok(page.every(offer=>offer.vit));
    }
  }
});

test('each move caps at 8, 10 or 12 and fully capped loadouts still offer a valid skill improvement', () => {
  for (const move of moves) gameData.moves.set(move.id,move);
  for (const [evoStage, cap] of [[0,8],[1,10],[2,12]]) {
    const run=runFixture(), speciesId=4+evoStage;
    const player=run.player=Object.assign(Object.create(Player.prototype),run.player,{
      evoStage,speciesId,moveSlots:3,items:new Map([['tm-case',1]]),recompute(){},
      moves:[52,83,50001].map(id=>new M_(formMove(id,speciesId))),
    });
    assert.equal(player.moveCap,cap);
    for (const move of player.moves) move.level=cap;
    // With all other slots maxed, the last legal level must still be offered.
    for (const slot of [0,2]) {
      const move=player.moves[slot];
      move.level--;
      const card=Ub(run,3).find(offer=>offer.kind==='upMove');
      assert.equal(card.slot,slot);
      assert.ok(applyUpgrade(run,card));
      assert.equal(move.level,cap);
      assert.equal(applyUpgrade(run,card),false,'stale card cannot exceed the cap');
    }
    player.removeItem('tm-case');
    assert.ok(player.moves.every(move=>move.level===cap));
    for (const count of [3,4,3,4]) {
      const offers=Ub(run,count);
      assert.equal(offers.length,3);
      const skill=offers.find(offer=>offer.kind==='trainMove');
      assert.ok(skill);assert.ok(offers.every(offer=>offer.kind==='trainMove'));
      const move=player.moves[skill.slot],before=move.mods.dmg;
      assert.ok(applyUpgrade(run,skill));
      assert.ok(Math.abs(move.mods.dmg-before*1.08)<1e-9);
      assert.equal(move.level,cap);
      assert.equal(applyUpgrade(run,{...skill,key:'m0'}),false);
    }
  }
});

test('each reward slot draws the five categories equally despite different pool sizes', t => {
  for (const catalog of [heldItems, vitamins]) {
    assert.deepEqual(new Set(catalog.map(offer => offer.category)), new Set(categories));
  }
  const seed = random.s;
  t.after(() => {random.s = seed;});
  random.s = 20261126;
  const run = runFixture();
  for (const [source, size, draw] of [
    ['BUFF', 3, () => drawVitaminOffers(run, 3).map(offer => offer.category)],
    ['red die', 3, () => drawItemKeys(run, 3).map(key => items.get(key).category)],
    ['blue die', 1, () => drawItemKeys(run, 1, 1).map(key => items.get(key).category)],
    ['shop', 4, () => drawItemKeys(run, 4).map(key => items.get(key).category)],
  ]) {
    const counts = Array.from({length: size}, () => Object.fromEntries(categories.map(key => [key, 0])));
    const pages = 10000;
    for (let page = 0; page < pages; page++) {
      const offers = draw();
      assert.equal(offers.length, size);
      assert.equal(new Set(offers).size, size);
      offers.forEach((category, slot) => counts[slot][category]++);
    }
    for (const slot of counts) for (const [category, hits] of Object.entries(slot)) {
      assert.ok(Math.abs(hits / pages - 0.2) < 0.025, source + ' ' + category + ' ' + hits);
    }
  }
});

test('a small chest pool includes every new alternative before reusing old options', () => {
  const run = runFixture();
  assert.ok(!items.has('air-balloon'));
  const current = ['tm-case','lucky-punch','shiny-stone'];
  run.meta.itemInPool = key => current.includes(key) || key === 'razor-claw';
  const next = drawItemKeys(run, 3, 0, current);
  assert.equal(new Set(next).size, 3);
  assert.ok(next.includes('razor-claw'));
  run.banished.add('irazor-claw');
  assert.deepEqual(drawItemKeys(run, 3, 0, current), []);
});

test('filtered pools fill the page once per key and keep rarity priority', () => {
  const run = runFixture();
  run.meta.itemInPool = key => ['tm-case', 'shiny-stone', 'lucky-punch', 'razor-claw'].includes(key);
  run.banished.add('irazor-claw');
  assert.deepEqual(new Set(drawItemKeys(run, 2, 4)), new Set(['tm-case', 'lucky-punch']));
  assert.deepEqual(new Set(drawItemKeys(run, 4)), new Set(['tm-case', 'shiny-stone', 'lucky-punch']));
  run.meta.itemInPool = () => false;
  assert.deepEqual(drawItemKeys(run, 3), []);

  run.player.canTakeVitamin = key => ['protein', 'calcium', 'dire-hit', 'iron'].includes(key);
  run.banished.add('vdire-hit');
  const buffs = drawVitaminOffers(run, 4);
  assert.deepEqual(new Set(buffs.map(offer => offer.vit)), new Set(['protein', 'calcium', 'iron']));
  assert.equal(buffs.length, 3);
});

test('clear rewards rotate items and attribute boosts without skills or duplicate keys',()=>{
  const run=runFixture();run.survival={};run.stage=1;
  const seen=new Set();let page=[];
  for(let i=0;i<90;i++){
    assert.equal(canRefreshClearRewards(run,page),true);
    const next=drawClearRewards(run,3,page);
    assert.equal(next.length,3);
    const key=o=>typeof o==='string'?'i'+o:o.key;
    assert.equal(new Set(next.map(key)).size,3);
    assert.ok(next.some(o=>!page.some(old=>key(old)===key(o))));
    for(const offer of next){
      if(typeof offer==='string'){assert.ok(items.get(offer).rarity<=2);seen.add('item');}
      else{assert.ok(['newVit','upVit'].includes(offer.kind));seen.add('vitamin');}
    }
    page=next;
  }
  assert.deepEqual(seen,new Set(['item','vitamin']));
});

test('an exhausted clear pool cannot charge for a duplicate refresh',()=>{
  const run=runFixture();run.player.canTakeVitamin=key=>key==='protein';
  run.meta.itemInPool=key=>key==='lucky-punch';
  const first=drawClearRewards(run,3);
  assert.equal(first.length,2);assert.equal(canRefreshClearRewards(run,first),false);
  assert.deepEqual(drawClearRewards(run,3,first),[]);
});

test('survival blessings join the exit pool instead of interrupting combat',()=>{
  const run={...runFixture(),state:'play',survival:{},pendingBlessings:[],tempMods:[],queueBlessing:BattleRun.prototype.queueBlessing};
  run.player.recompute=()=>{};run.meta.itemInPool=()=>false;run.player.canTakeVitamin=()=>false;
  run.queueBlessing('霸主祝福',1,'boss');
  assert.equal(run.state,'play');assert.deepEqual(run.pendingBlessings,[]);
  const page=drawClearRewards(run,3);assert.equal(page.length,3);
  assert.ok(page.every(o=>o.kind==='blessing'&&o.rarity>=1));
  assert.ok(applyUpgrade(run,page[0]));assert.deepEqual(run.tempMods,page[0].mods);
  assert.equal(applyUpgrade(run,{kind:'blessing',mods:[{stat:'damage',mul:99}]}),false);
  run.survival=null;run.queueBlessing('旧模式',1,'boss');assert.equal(run.pendingBlessings.length,1);
});
