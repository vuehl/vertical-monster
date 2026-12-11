import test from 'node:test';
import assert from 'node:assert/strict';
import {mustardChance,mustardMultiplier,mustardText} from '../../source/src/data/item-rules.js';
import {fullHealBonus} from '../../source/src/combat/item-modifiers.js';
import {pets} from '../../source/src/data/companion-progress.js';
import {campPetStats} from '../../source/src/data/camp-progress.js';
import {Player} from '../../source/src/combat/player.js';
import {applyUpgrade, Wb as describeOffer} from '../../source/src/combat/upgrade-offers.js';
import {heldItems,vitamins} from '../../source/src/data/catalogs.js';
import {attributeRows,runAttributeRows} from '../../source/src/ui/battle-attributes.js';

function fixture(){
  const run={tempMods:[],peakItems:0,stats:{kills:0},streak:0,diff:{xpMult:1},
    meta:{lab:()=>0},ult:{rate:()=>1}};
  const p=run.player=Object.assign(Object.create(Player.prototype),{
    run,data:{stats:{hp:1,atk:1,def:1,spa:1,spd:1,spe:1}},speciesId:4,evoStage:0,growth:0,ability:'',
    meta:{},items:new Map(),vitamins:new Map(),chosenVitamins:new Set(),buffs:new Map(),
    maxHp:100,hp:100,xp:0,xpNext:100,level:1,
  });
  p.recompute();return run;
}
test('newly equipped pets update the live combat stat once and fill only gained health',()=>{
  for(const {id,stat,add} of pets){
    const {player}=fixture();
    player.hp-=20;
    const original={...player.stats},hp=player.hp;
    player.meta=campPetStats({},null,id);
    player.recompute();player.recompute();
    assert.equal(player.stats[stat],original[stat]+add);
    assert.equal(player.hp,hp+(stat==='maxHp'?add:0));
  }
});

const indexed=rows=>Object.fromEntries(rows.map(row=>[row.key,row]));
const values=run=>indexed(runAttributeRows(run,String));

test('mustard stacks improve proc chance only, and recovery increases actual healing by 5%',()=>{
  assert.equal(mustardMultiplier,4);
  assert.deepEqual([0,1,2,20,21].map(mustardChance),[0,.05,.1,1,1]);
  assert.match(mustardText(1),/5%.*4 倍/);
  const run=fixture(),p=run.player;
  assert.equal(vitamins.some(v=>v.key==='poke-radar'),false);
  assert.ok(applyUpgrade(run,{kind:'newVit',vit:'super-potion',rarity:0}));
  run.meta.count=()=>{};
  p.hp=p.maxHp/2;
  assert.equal(p.heal(10),10.5);
});

test('reward choices change their own attributes, including stacked items and actual XP received',()=>{
  const run=fixture(),p=run.player,initial=values(run);
  for(const vit of ['max-potion','exp-candy','calcium','dire-hit'])
    assert.equal(applyUpgrade(run,{kind:'newVit',vit,rarity:0}),true);
  for(const key of ['big-root','razor-claw','razor-claw','lucky-punch'])assert.ok(p.addItem(key));
  const rows=values(run);
  assert.equal(rows.damage.now,initial.damage.now);assert.equal(rows.physical.now,initial.physical.now);
  for(const [key,base,current] of [
    ['lifesteal','0%','5%'],['xpGain','100%','110%'],['critChance','5%','13%'],
    ['critDamage','175%','205%'],['special','102%','112.2%'],
  ]){
    assert.deepEqual([rows[key].before,rows[key].now,rows[key].change],[base,current,1],key);
  }
  p.addXp(20);assert.equal(p.xp,22);
  p.recompute();assert.deepEqual(values(run),rows,'Opening again or recomputing must not reapply bonuses');
  p.removeItem('razor-claw');assert.equal(values(run).critDamage.now,'190%');
  p.removeItem('razor-claw');assert.deepEqual(values(run).critDamage,initial.critDamage);
  assert.ok(p.addItem('shiny-stone'));
  const boosted=values(run);
  assert.equal(boosted.damage.now,'110%');assert.equal(boosted.physical.now,'112.2%');
  assert.equal(boosted.special.now,'123.4%');
});

test('only damage changes on crystals, belt and status bonuses, including stacks',()=>{
  const run=fixture(),p=run.player;
  for(const key of ['dusk-stone','razor-claw','expert-belt','dawn-stone','shiny-stone'])assert.ok(p.addItem(key));
  const rows=values(run);
  assert.equal(rows.damage.now,'125%');
  assert.equal(rows.critChance.now,'13%');
  assert.equal(rows.critDamage.now,'210%');
  assert.equal(rows.attackSpeed.now,'120%');
  assert.equal(rows.area.now,'115%');
  assert.equal(rows.superEffective.now,'115%');
  assert.deepEqual([0,1,2,3,5].map(n=>fullHealBonus(n,1)),[0,.06,.12,.15,.15]);
  assert.equal(fullHealBonus(5,2),.30);
});

test('retired items cannot enter a run and retained item stacks still apply',()=>{
  for(const cleared of [false,true]){
    const run=fixture(),p=run.player;
    run.survival={};run.stageCleared=cleared;run.pendingLevels=0;run.queueLevelUp=()=>run.pendingLevels++;
    for(const key of ['air-balloon','old-rod','thunder-stone','fire-stone','ice-stone','leaf-stone','smoke-ball','revive','max-revive','honey'])
      assert.equal(p.addItem(key),false,key);
    for(const vit of ['carbos','x-defense','escape-rope'])
      assert.equal(applyUpgrade(run,{kind:'newVit',vit,rarity:0}),false,vit);
    assert.ok(p.addItem('rare-candy'));
    assert.equal(p.level,2);assert.equal(run.pendingLevels,1);
    assert.equal(values(run).damage.now,'105%');
    assert.ok(p.addItem('master-ball'));assert.equal(values(run).damage.now,'130%');
    assert.ok(p.addItem('shiny-stone'));assert.equal(values(run).damage.now,'140%');
    assert.ok(p.addItem('shiny-stone'));assert.equal(values(run).damage.now,'150%');
    p.removeItem('shiny-stone');assert.equal(values(run).damage.now,'140%');
    assert.equal(run.pendingLevels,1);
  }
});

test('capped critical chance exposes overflow and conditional multipliers stay separate',()=>{
  const run=fixture(),p=run.player;
  run.tempMods=[{stat:'critChance',add:1.2}];p.addItem('bicycle');
  const rows=values(run);
  assert.equal(rows.critChance.now,'100%');assert.equal(rows.megaCrit.now,'25%');
  assert.equal(rows.damage.now,'100%');assert.equal(rows.conditionalDamage.now,'103%');
  p.removeItem('bicycle');assert.equal(values(run).conditionalDamage,undefined);
  run.tempMods=[];p.recompute();assert.equal(values(run).megaCrit,undefined);
});

test('every stat used by a vitamin or held item has a readout, including secondary modifiers and penalties',()=>{
  const p=fixture().player,base=p.baseBlock();
  const keys=new Set([...heldItems.flatMap(i=>i.mods.map(m=>m.stat)),
    ...vitamins.flatMap(v=>[v.stat,...(v.extra??[]).map(m=>m.stat)])]);
  for(const key of keys){
    const current={...base,[key]:base[key]+1};
    assert.equal(indexed(attributeRows(current,base))[key]?.change,1,key);
  }
  p.addItem('repel');assert.equal(values(p.run).enemyAmount.now,'92%');assert.equal(values(p.run).enemyAmount.change,-1);
  p.vitamins.set('loaded-dice',{level:2,acc:2,rolls:[{stat:'lifesteal',add:.03},{stat:'projectiles',add:.75}]});
  p.recompute();assert.equal(values(p.run).lifesteal.now,'3%');assert.equal(values(p.run).projectiles.now,'0.75');
});

test('stacked vitamins show the best active quality and apply only each roll’s own bonus',()=>{
  const run=fixture(),p=run.player;
  const take=rarity=>applyUpgrade(run,{kind:p.vitamins.size?'upVit':'newVit',vit:'hp-up',rarity});
  const hp=p.stats.maxHp;
  assert.ok(take(3));
  const v=p.vitamins.get('hp-up');
  assert.equal(v.rarity,3);
  assert.ok(take(0));
  assert.deepEqual([v.level,v.rarity,v.acc],[2,3,2.75]);
  assert.equal(p.stats.maxHp,hp+18*2.75);
  while (v.level<10) assert.ok(take(0));
  assert.equal(take(4),false);
  assert.equal(v.rarity,3);
  // Max Ether is outside the active portrait pool. Exercise the legacy cap rollback.
  p.items.set('max-ether',1);
  assert.ok(take(4));
  assert.ok(take(1));
  assert.equal(v.rarity,4);
  p.removeItem('max-ether');
  assert.deepEqual([v.level,v.rarity],[10,3]);
  assert.ok(Math.abs(v.acc-10.75)<1e-10);
});

test('vitamin cards format additive percentage stats in the same units as the totals',()=>{
  const run=fixture();
  for(const [vit,expected] of [['super-potion','+5%'],['enigma-berry','+5%'],['max-potion','+2%'],['pp-up','+0.5 ']]){
    assert.ok(describeOffer(run,{kind:'newVit',vit,rarity:0}).lines[0].startsWith(expected),vit);
  }
});
