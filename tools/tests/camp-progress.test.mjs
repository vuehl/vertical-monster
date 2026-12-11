import assert from 'node:assert/strict';
import test from 'node:test';
import {localRoute} from '../../source/local/game-routes.mjs';
import {claimCampTask,recruitHero,rankOf,campPetStats,sellPets,upgradePet,campPet,
  buyPet,equipCampPet,campEquipped,petInventory,shopPetPrice,remainingPetBuys,nextPetShopReset} from '../../source/src/data/camp-progress.js';
import {newProfile} from '../../source/firebase/shared.mjs';
import {constrainLiteProfile} from '../../source/src/data/lite-rules.js';
import {collectedMonsterIds} from '../../source/src/ui/camp-bestiary.js';
import {activateTalentBatch,confirmTalentPromotion,pendingTalentForm,talentBatch,talentCompletion,withTalents} from '../../source/src/data/talent-rules.js';

const fresh=()=>constrainLiteProfile({...newProfile('营地玩家'),tutorialStep:'complete',lastSpecies:4});

test('the bestiary counts each monster once across owned heroes, branches and historical discoveries',()=>{
  const first=constrainLiteProfile(newProfile('新手'));
  assert.deepEqual([...collectedMonsterIds(first)],[107]);
  const p=fresh();
  p.forms=[5,6];p.captured={93:1,94:2};p.bestiaryHistory=[94,1001];
  p.growth.heroes[16].form=59;
  assert.deepEqual([...collectedMonsterIds(p)].sort((a,b)=>a-b),[4,16,92,107,1001]);
});

test('fire talent quotes spend once after three nodes and require a separate form promotion',()=>{
  const p=fresh(),hero=4,section=1;
  p.biomes.forest=1;
  p.growth.crystals.middle=16;
  const small=talentBatch(p,hero,section);
  assert.deepEqual(small.nodes,[1,2]);
  assert.throws(()=>activateTalentBatch(p,{hero,section,nodes:small.nodes}));
  assert.equal(p.growth.crystals.middle,16);

  p.growth.crystals.middle=56;
  const quote=talentBatch(p,hero,section);
  assert.deepEqual(quote.nodes,[1,2,3,4,'spark',5,6]);
  assert.equal(quote.cost,56);
  assert.throws(()=>activateTalentBatch(p,{hero,section,nodes:[1,2,3]}));
  assert.equal(p.growth.crystals.middle,56);
  const batch={hero,section,nodes:quote.nodes};
  activateTalentBatch(p,batch);
  assert.throws(()=>activateTalentBatch(p,batch));
  assert.equal(p.growth.crystals.middle,0);
  assert.equal(talentCompletion(p,hero),100);
  assert.equal(p.growth.heroes[hero].form,5);
  assert.equal(pendingTalentForm(p,hero),6);
  assert.deepEqual(withTalents({},p,hero),{damage:.28});
  const promotion={hero,from:5,to:6},before=p.counters.evolutions||0;
  confirmTalentPromotion(p,promotion);
  assert.throws(()=>confirmTalentPromotion(p,promotion));
  assert.equal(p.counters.evolutions,before+1);
  assert.deepEqual(withTalents({},p,hero),{damage:.16});
});

test('camp tasks use the two free heroes, require the correct order and pay only once',()=>{
  const p=fresh();assert.throws(()=>claimCampTask(p,0));
  p.runs=[{survival:true,splits:[15],species:4}];assert.throws(()=>claimCampTask(p,1));
  const before=p.stardust;claimCampTask(p,0);assert.throws(()=>claimCampTask(p,0));
  p.lab.damage=1;claimCampTask(p,1);assert.throws(()=>claimCampTask(p,2));
  p.runs.push({species:107});claimCampTask(p,2);assert.throws(()=>claimCampTask(p,3));
  p.lastSpecies=107;claimCampTask(p,3);
  assert.equal(p.expeditionTasks,4);assert.equal(p.stardust,before+60+55+15+20);
  assert.throws(()=>claimCampTask(p,4));
});

test('both heroes are available after the tutorial and the removed hero cannot be recruited',()=>{
  const p=fresh();p.stardust=1200;
  assert.deepEqual(p.league,[4,107]);assert.equal(rankOf(p,107),1);
  for(const id of [4,107,16,500])assert.throws(()=>recruitHero(p,id));
  assert.equal(p.stardust,1200);
});

test('old wind saves retain currency and branch records without a selectable wind hero',()=>{
  const p=fresh();Object.assign(p,{starter:16,lastSpecies:16,league:[4,16],team:[16],stardust:2026});
  p.growth.heroes[16]={form:58,failures:3};p.growth.dijiangPurchased=true;
  constrainLiteProfile(p);
  assert.deepEqual([p.starter,p.lastSpecies,p.league,p.unlocked,p.team,p.stardust],[4,4,[4,107],[4,107],[],2026]);
  const restored=constrainLiteProfile(structuredClone(p));
  assert.deepEqual(restored.growth.heroes[16],{form:58,failures:3});
  assert.equal(restored.growth.dijiangPurchased,true);assert.equal(restored.stardust,2026);
});

test('former pet records do not grant shop heroes or combat stats, and cannot be sold or upgraded',()=>{
  const p=fresh();
  p.campPets={feed:7,levels:{107:5}};
  Object.assign(p.growth,{pets:[107,92,1001],equippedPet:107,secondPet:92,petSlots:2});
  constrainLiteProfile(p);
  assert.deepEqual(p.bestiaryHistory,[107,92,1001]);assert.deepEqual(p.campPets.levels,{});
  assert.deepEqual(p.league,[4,107]);assert.deepEqual(p.growth.pets,[]);
  for(const id of [107,92,1001]){
    assert.equal(campPet(p,id),null);
    assert.throws(()=>sellPets(p,{ids:[id]}));assert.throws(()=>upgradePet(p,{pet:id,level:1}));
  }
  assert.equal(p.campPets.feed,7);
  assert.deepEqual(campPetStats({},p,107,92,1001),{});
});

test('a fresh account starts the three-room trial as Zhenzhen and cannot switch heroes',async()=>{
  const store={accounts:{},runs:{},nextRun:1};let token;
  const post=async(path,body,status=200)=>{
    const {response}=await localRoute(store,new URL('/api'+path,'https://game.local'),'POST',
      {authorization:'Bearer '+token},JSON.stringify(body));
    assert.equal(response.status,status,JSON.stringify(response.data));return response.data;
  };
  token=(await post('/auth/guest',{})).token;
  const p=Object.values(store.accounts)[0].profile,before=p.stardust;
  const cfg={species:107,biome:'forest',tier:0,mode:'standard',survival:true};
  await post('/runs',{...cfg,species:4},400);
  const trial=await post('/runs',cfg);
  assert.equal(trial.tutorial,true);assert.equal(store.runs[trial.id].stageCount,3);
  for(const hero of [16,92,1001]){
    await post('/runs',{species:hero,biome:'forest',tier:0,mode:'standard',survival:true},400);
    await post('/profile/growth',{id:'recruit-'+hero,kind:'recruit',hero},409);
  }
  assert.deepEqual(p.league,[107]);assert.equal(p.stardust,before);
});

test('shop copies retain separate rolls, levels and combat slots after a reload and sale',()=>{
  let p=fresh();p.stardust=shopPetPrice*3;
  p.growth.pets=[2001];p.growth.equippedPet=2001;p.growth.petSlots=2;
  const first=buyPet(p,2001,()=>0),second=buyPet(p,2001,()=>.999);
  assert.deepEqual(petInventory(p),[2001,first.pet,second.pet]);
  assert.deepEqual([first.special,second.special],[1,12]);
  equipCampPet(p,{kind:'equip',pet:second.pet});
  p=constrainLiteProfile(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(campEquipped(p),[2001,second.pet]);
  p.campPets.feed=6;upgradePet(p,{pet:second.pet,level:1});
  assert.equal(campPet(p,first.pet).level,1);
  assert.equal(campPet(p,second.pet).special,12);
  const original=campPet(p,2001);
  assert.ok(original.special>=1&&original.special<=12);
  assert.deepEqual(campPetStats({},p,...campEquipped(p)),{damage:.18,moveSpeed:original.special/100+.12});
  assert.throws(()=>sellPets(p,{ids:[second.pet]}));
  equipCampPet(p,{kind:'unequip',pet:2001});
  sellPets(p,{ids:[2001,first.pet]});
  assert.deepEqual(campEquipped(p),[second.pet]);
  assert.deepEqual(petInventory(p),[second.pet]);
  equipCampPet(p,{kind:'unequip',pet:second.pet});sellPets(p,{ids:[second.pet]});
  assert.deepEqual(p.growth.pets,[]);
  assert.ok(buyPet(p,2001,()=>0).pet>second.pet);
});

test('shop debits once per paid order and replays the original roll on retry',async()=>{
  let store={accounts:{},runs:{},nextRun:1},token;
  async function post(path,body,status=200){
    const {response}=await localRoute(store,new URL('/api'+path,'https://game.local'),'POST',
      {authorization:'Bearer '+token},JSON.stringify(body));
    assert.equal(response.status,status);return response.data;
  }
  token=(await post('/auth/guest',{})).token;
  const url='/profile/growth',order={kind:'buy-pet',species:2001,id:'pet-shop-order-1'};
  await post(url,order,409);
  Object.values(store.accounts)[0].profile.stardust=shopPetPrice*2;
  await post(url,{...order,species:107},409);
  const first=await post(url,order);store=structuredClone(store);
  const retry=await post(url,order);assert.deepEqual(retry.outcome,first.outcome);
  assert.equal(retry.profile.stardust,shopPetPrice);
  const next=await post(url,{...order,id:'pet-shop-order-2'});
  assert.equal(next.profile.stardust,0);
  assert.deepEqual(petInventory(next.profile),[first.outcome.pet,next.outcome.pet]);
});

test('three paid pets per Beijing calendar day, retained across umbrella copies and after selling',()=>{
  const now=Date.UTC(2026,11,9,15,59,59),reset=now+1000;
  let p=fresh();p.stardust=500;
  assert.equal(nextPetShopReset(now),reset);
  for(const species of [2001,2001,2001])buyPet(p,species,()=>.5,now);
  p=constrainLiteProfile(structuredClone(p));
  sellPets(p,{ids:[petInventory(p)[0]]});
  assert.equal(remainingPetBuys(p,now),0);
  assert.throws(()=>buyPet(p,2001,()=>0,now),/次数已用完/);
  assert.equal(p.stardust,200);
  assert.equal(remainingPetBuys(p,reset),3);
  buyPet(p,2001,()=>0,reset);
  assert.equal(remainingPetBuys(p,reset),2);
});
