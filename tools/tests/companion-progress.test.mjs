import {visibleSurvivalGuide,dismissSurvivalGuide} from '../../source/src/combat/fortress-gates.js';
import {survivalRoom} from '../../source/src/combat/survival.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {newProfile} from '../../source/firebase/shared.mjs';
import {constrainLiteProfile,SURVIVAL_STAGES,survivalStageCount} from '../../source/src/data/lite-rules.js';
import {clearRewards,grantClearRewards,normalizeGrowth,equippedPets,equipPet,promoteHero,heroRank,maxHeroRank,nextForms,eggRule,petEggReward,pets,withPetBonus} from '../../source/src/data/companion-progress.js';
import {settleRun} from '../../source/local/progression.mjs';
import {localRoute} from '../../source/local/game-routes.mjs';
import {R} from '../../source/src/combat/enemy-population.js';
import {campEquipped,campPetStats,equipCampPet,petInventory,sellPets,upgradePet} from '../../source/src/data/camp-progress.js';
import {BattleRun} from '../../source/src/combat/run.js';

const fresh=()=>constrainLiteProfile({...newProfile('普通挑战玩家'),tutorialStep:'complete',lastSpecies:4});
const atTier=tier=>{const p=fresh();p.biomes.forest=tier;return p;};
const result=(tier,win=true,stage=survivalStageCount(tier))=>({species:4,biome:'forest',tier,mode:'standard',survival:true,stage,
  bosses:1,time:400,kills:150,level:23,splits:Array.from({length:stage},(_,i)=>15+40*i),victory:win,progress:{}});
test('new accounts start with Zhenzhen and returning accounts keep both heroes and their progress',()=>{
  const p=constrainLiteProfile(newProfile('新玩家'));assert.deepEqual(p.league,[107]);assert.equal(p.starter,107);
  assert.deepEqual(p.growth.heroes[4],{form:5,failures:0});assert.deepEqual(p.growth.pets,[]);
  const old={league:[4,16],lastSpecies:16,stardust:99,biomes:{forest:2}};
  constrainLiteProfile(old);assert.deepEqual(old.league,[4,107]);assert.equal(old.lastSpecies,4);assert.equal(old.stardust,99);
  old.growth.heroes[16]={form:58,failures:4};old.growth.crystals.high=60;
  const again=constrainLiteProfile(structuredClone(old));assert.deepEqual(again.growth,old.growth);
});
test('Qingfangzhu migrates 4/5 to rank one and 6 to rank two, while both wind branches keep three ranks',()=>{
  for(const [old,form,rank] of [[4,5,1],[5,5,1],[6,6,2]]){
    const growth=normalizeGrowth({heroes:{4:{form:old,failures:0}}});
    assert.equal(growth.heroes[4].form,form);
    assert.equal(heroRank(4,form),rank);
    assert.deepEqual(normalizeGrowth(growth),growth);
  }
  assert.equal(maxHeroRank(4),2);assert.deepEqual(nextForms(4,5),[6]);assert.deepEqual(nextForms(4,6),[]);
  assert.equal(maxHeroRank(16),3);assert.deepEqual(nextForms(16,16),[17,58]);
  assert.deepEqual(nextForms(16,17),[18]);assert.deepEqual(nextForms(16,58),[59]);
});
test('every settled first trial grants the same hero and equips the umbrella exactly once',async()=>{
  for(const outcome of ['won','died','quit']){
    let disk={accounts:{},runs:{},nextRun:1},token;
    const call=async(path,body,expected=200)=>{
      const {response}=await localRoute(disk,new URL('/api'+path,'https://game.local'),body?'POST':'GET',
        {authorization:'Bearer '+token},body&&JSON.stringify(body));
      assert.equal(response.status,expected,path+' '+JSON.stringify(response.data.error));return response.data;
    };
    token=(await call('/auth/guest',{})).token;
    const base=(await call('/profile')).profile;
    const dust=base.stardust,middle=base.growth.crystals.middle;
    const config={species:107,biome:'forest',mode:'standard',tier:0,survival:true};
    const record={...config,tutorial:true,time:1,level:1,kills:0,bosses:0,stage:1,victory:false,splits:[],end:{how:'rescued'}};
    const finish=(ticket,result,status)=>call('/runs/'+ticket.id+'/finish',{result},status);
    const interrupted=await call('/runs',config);
    const recovery=await finish(interrupted,record);
    assert.equal(recovery.profile.tutorialStep,'battle');assert.equal(recovery.rewards.stardust,0);
    assert.equal(recovery.profile.lastSpecies,107);
    assert.deepEqual(recovery.profile.league,[107]);assert.deepEqual(recovery.profile.growth.pets,[]);
    const first=await call('/runs',config),second=await call('/runs',config);
    assert.equal(first.tutorial,true);assert.equal(disk.runs[first.id].stageCount,3);
    await finish(first,{...record,tutorial:false},400);
    await finish(first,{...record,stage:3,victory:true,end:{how:'won'}},400);
    const res={...record,end:{how:outcome},...(outcome==='won'?{stage:3,bosses:1,time:90,splits:[30,75,90],victory:true}:{})};
    if(outcome==='won'){res.specialClears=[3];res.petClaims=[{stage:3,pet:2001}];}
    const {profile:p,rewards}=await finish(first,res);
    assert.deepEqual([rewards.heroes,rewards.pets,rewards.crystals,rewards.stardust],[[4],[2001],{type:'middle',amount:10},50]);
    assert.deepEqual([p.tutorialStep,p.league,p.biomes.forest,p.growth.pets,campEquipped(p)],['complete',[4,107],0,[2001],[2001]]);
    assert.equal(p.lastSpecies,4);
    assert.equal(p.campPets.rolls[2001],petEggReward(first.seed,[],{tutorial:true}).special);
    disk=structuredClone(disk);
    const {response:prefs}=await localRoute(disk,new URL('/api/profile/prefs','https://game.local'),'PUT',
      {authorization:'Bearer '+token},JSON.stringify({lastSpecies:107}));
    assert.equal(prefs.status,204);
    const retried=await finish(first,res);assert.deepEqual(retried.rewards,rewards);
    assert.equal(retried.profile.lastSpecies,107);
    const stale=await finish(second,res);
    assert.equal(stale.profile.lastSpecies,107);
    assert.equal(stale.rewards.stardust,0);assert.equal(stale.rewards.heroes,undefined);
    assert.equal(stale.profile.stardust,dust+50);assert.equal(stale.profile.growth.crystals.middle,middle+10);
    assert.deepEqual(stale.profile.growth.pets,[2001]);assert.equal(stale.profile.campPets.feed,0);
    const {profile:e}=await call('/profile/growth',{id:'unequip-first-pet',kind:'unequip',pet:2001});
    assert.equal(e.tutorialStep,'complete');assert.equal(e.growth.equippedPet,null);
    await call('/runs',{...config,replayTutorial:true,species:4},400);
    const replay=await call('/runs',{...config,replayTutorial:true});
    assert.equal(replay.tutorial,true);assert.equal(disk.runs[replay.id].stageCount,3);
    const repeated=await finish(replay,res);
    assert.deepEqual(repeated.rewards,{stardust:0});
    assert.equal(repeated.profile.lastSpecies,107);
    assert.deepEqual(repeated.profile.growth,e.growth);
    assert.equal(repeated.profile.campPets.feed,0);assert.equal(repeated.profile.stardust,dust+50);
    const regular=await call('/runs',{...config,species:4,tutorial:true});
    assert.equal(regular.tutorial,false);assert.equal(disk.runs[regular.id].stageCount,6);
  }
});
test('a returning player receives a missing tutorial umbrella on settlement or when loading a missed receipt',async()=>{
  const trial={...result(0,false,1),species:107,tutorial:true,end:{how:'died'}};
  const ticket={cfg:{tutorial:true},stageCount:3,seed:33};
  for(const legacy of [false,true]){
    let p=fresh();
    const rescued={...trial,end:{how:'rescued'},rewards:{stardust:0}};
    p.runs=[rescued];
    settleRun(p,rescued,{},ticket);
    assert.deepEqual(petInventory(p),[]);
    if(legacy){
      p.runs.unshift({...trial,rewards:{stardust:0}});
      const store={accounts:{a:{token:'legacy',profile:p}},runs:{}};
      const {response,dirty}=await localRoute(store,new URL('https://game.local/api/profile'),'GET',{authorization:'Bearer legacy'});
      assert.equal(dirty,true);
      p=response.data.profile;
    }else{
      const receipt={};
      settleRun(p,trial,receipt,ticket);
      assert.deepEqual(receipt,{stardust:0,pets:[2001]});
    }
    p=constrainLiteProfile(structuredClone(p));
    assert.deepEqual(petInventory(p),[2001]);
    assert.deepEqual(campEquipped(p),[2001]);
    assert.equal(p.stardust,0);assert.equal(p.growth.crystals.middle,0);
    equipCampPet(p,{kind:'unequip',pet:2001});
    sellPets(p,{ids:[2001]});
    const repeat={};
    settleRun(p,trial,repeat,ticket);
    assert.deepEqual(repeat,{stardust:0});
    assert.deepEqual(petInventory(p),[]);
  }
});
test('clear receipts grant inclusive stardust and crystal amounts and the hard crystal bonus',()=>{
  for(const [tier,type,min,max] of [[0,'middle',6,10],[1,'middle',10,15],[2,'high',12,15]]){
    const [dustMin,dustMax]=[[50,70],[100,120],[150,180]][tier];
    for(const quantity of [0,.5,1-Number.EPSILON]){
      const amount=min+Math.floor(quantity*(max-min+1));
      const p=atTier(tier),receipt={},before=p.stardust;
      const rolls=[quantity,...(tier===1?[1-Number.EPSILON]:[]),quantity];
      settleRun(p,result(tier),receipt,{},()=>rolls.shift());
      assert.deepEqual(receipt.crystals,{type,amount});
      assert.equal(receipt.extraCrystals,undefined);
      assert.deepEqual(p.growth.crystals,{middle:0,high:0,[type]:amount});
      assert.equal(receipt.stardust,dustMin+Math.floor(quantity*(dustMax-dustMin+1)));
      assert.equal(p.stardust-before,receipt.stardust);
      assert.equal(p.biomes.forest,tier+1);
    }
  }
  for(const [roll,amount] of [[0,2],[.5,3],[1-Number.EPSILON,4]]){
    const p=atTier(1),receipt={},rolls=[0,.4-Number.EPSILON,roll,.5];
    settleRun(p,result(1),receipt,{},()=>rolls.shift());
    assert.deepEqual(receipt.crystals,{type:'middle',amount:10});
    assert.deepEqual(receipt.extraCrystals,{type:'high',amount});
    assert.deepEqual(p.growth.crystals,{middle:10,high:amount});
  }
});
test('hard retains its crystal bonus and no difficulty awards unusable pet slots',()=>{
  for(const tier of [0,1,2])for(let i=0;i<100;i++){
    const g=normalizeGrowth(),receipt={};
    grantClearRewards(g,clearRewards[tier],receipt,()=>i/100);
    assert.equal(!!receipt.extraCrystals,tier===1 && i<40);
    assert.equal(receipt.petSlotAdded,undefined);assert.equal(g.petSlots,1);
  }
});
test('legacy pet slots remain saved, but shop heroes are never equipped as pets',()=>{
  const old={pets:[107,92,1001],equippedPet:107,secondPet:92,petSlots:2};
  const g=normalizeGrowth(old);
  assert.equal(g.petSlots,2);assert.deepEqual(g.pets,[]);
  assert.equal(g.equippedPet,null);assert.equal(g.secondPet,null);
  for(const id of old.pets)assert.throws(()=>equipPet(g,{kind:'equip',pet:id}));
  assert.deepEqual(equippedPets(old),[]);assert.deepEqual(equippedPets(g),[]);
  assert.deepEqual(withPetBonus({maxHp:10},...old.pets),{maxHp:10});
  assert.equal(normalizeGrowth({...old,petSlots:3}).petSlots,2);
});
test('failed, incomplete and locked runs never award crystals or advance difficulty',()=>{
  for(const tier of [0,1,2]){
    const p=atTier(tier);
    for(const end of ['died','quit','rescued']){
      const receipt={};settleRun(p,{...result(tier,false),end:{how:end}},receipt,{},()=>0);
      assert.equal(receipt.crystals,undefined);assert.equal(p.biomes.forest,tier);
    }
    for(const overrides of [{stage:1},{splits:[]},{bosses:0},{end:{how:'quit'}},{survival:false},{coop:{}}]){
      const receipt={};settleRun(p,{...result(tier),...overrides},receipt,{},()=>0);
      assert.equal(receipt.crystals,undefined);assert.equal(p.biomes.forest,tier);
    }
    assert.deepEqual(p.growth.crystals,{middle:0,high:0});assert.equal(p.growth.petSlots,1);
  }
  for(const tier of [1,2]){
    const p=fresh(),receipt={};settleRun(p,result(tier),receipt);
    assert.equal(receipt.crystals,undefined);assert.equal(p.biomes.forest,0);
  }
});
test('legacy saves keep only middle and high balances and cannot trade them',async()=>{
  const profile=fresh();
  assert.deepEqual(profile.growth.crystals,{middle:0,high:0});
  profile.growth.crystals={basic:209,middle:27,high:3};
  const store={accounts:{a:{id:'a',token:'session',profile}}};
  for(const from of ['basic','middle']){
    const {response}=await localRoute(store,new URL('https://game.local/api/profile/growth'),'POST',
      {authorization:'Bearer session'},JSON.stringify({id:'old-trade-'+from,kind:'exchange',from,units:1}));
    assert.equal(response.status,409);
    assert.deepEqual(profile.growth.crystals,{middle:27,high:3});
  }
});
test('promotions spend once, interpolate chance per crystal, reset on success and downgrade after five failures in that stage',()=>{
  const p=fresh();p.league.push(16);p.growth.crystals.middle=p.growth.crystals.high=500;
  const attempt=(hero,from,to,amount,roll)=>promoteHero(p,{hero,from,to,amount},()=>roll);
  assert.throws(()=>attempt(4,5,6,20,0));p.biomes.forest=1;
  assert.throws(()=>attempt(4,5,6,19,0));assert.throws(()=>attempt(4,4,5,20,0));
  assert.throws(()=>attempt(4,5,6,101,0));assert.equal(p.growth.crystals.middle,500);
  for(let n=0;n<5;n++)assert.equal(attempt(4,5,6,20,.2).success,false);
  assert.deepEqual(p.growth.heroes[4],{form:5,failures:0});
  assert.equal(attempt(4,5,6,37,.36999).success,true);
  assert.throws(()=>attempt(4,6,6,100,0),/最高阶/);
  assert.equal(p.growth.crystals.middle,363);assert.equal(p.growth.crystals.high,500);
  assert.throws(()=>attempt(16,16,58,100,1),'retired heroes cannot spend promotion currency');
  assert.deepEqual(p.growth.heroes[4],{form:6,failures:0});
  assert.deepEqual(p.growth.heroes[16],{form:16,failures:0});
  assert.equal(p.growth.crystals.high,500);
});
test('no new or legacy ticket can grant a shop hero as a pet',()=>{
  assert.deepEqual(pets.map(pet=>pet.id),[2001]);
  for(const tier of [0,1,2]){
    const final=survivalStageCount(tier);
    for(let stage=1;stage<=final;stage++){
      assert.ok(survivalRoom(stage,13,null,4,tier).exits.every(exit=>!exit.pet&&!exit.capturePet));
    }
    for(const petRule of [undefined,2,3,4,5])for(const pet of [107,92,1001]){
      const ticket={id:'queued',started:1,seed:17,startPets:[],stageCount:final,petRule};
      const out={},profile=atTier(tier),stages=[4,final-2,final];
      settleRun(profile,{...result(tier),specialClears:stages,petClaims:stages.map(stage=>({stage,pet}))},out,ticket);
      assert.equal(out.pets,undefined);assert.ok(out.crystals);assert.deepEqual(profile.growth.pets,[]);
      assert.deepEqual(profile.league,[4,107]);
    }
  }
});
test('one seeded 30% roll for all regular runs and a guaranteed tutorial umbrella',()=>{
  let hits=0;
  for(let seed=1;seed<=20000;seed++){
    const first=petEggReward(seed,[]),owned=petEggReward(seed,[2001]);
    assert.equal(petEggReward(seed,[],{tutorial:true}).pet,2001);
    assert.equal(Boolean(first),Boolean(owned));
    if(first)assert.ok(first.first&&pets.some(pet=>pet.id===first.pet)&&!first.feed);
    assert.deepEqual(owned,petEggReward(seed,[2001]));
    const full=petEggReward(seed,[2001,2002,2003]);
    assert.equal(Boolean(owned),Boolean(full));
    if(owned){
      hits++;
      assert.ok(!owned.first&&owned.pet===2001&&owned.feed===6);
      assert.equal(full.feed,6);
    }
  }
  assert.ok(hits>5700&&hits<6300,'unexpected rate '+hits+'/20000');
});

function eggFight(stage=4,flags=R.Elite){
  const profile=fresh(),reward=petEggReward(1,[]);
  return Object.assign(Object.create(BattleRun.prototype),{
    stage,survival:survivalRoom(stage,17),petReward:reward,petClaims:[],specialClears:[],state:'play',
    terrain:{deskBounds:{x:26,z:28}},enemies:{flags:[flags],x:[-40],z:[0]},
    ownedPets:[],carriedPets:[],meta:{profile,labStats:()=>({})},player:{pos:{x:0,y:0,z:0},recompute(){}},
    ui:{petObtained(pet){assert.equal(pet.id,reward.pet);}},audio:{power(){}},vfx:{burst(){}},
  });
}
test('timed encounters never consume the boss egg roll',()=>{
  for(const stage of [3,4,5])for(const flag of [R.Elite,R.Totem,R.Summoner,R.Alpha,R.Boss]){
    const r=eggFight(stage,flag);
    r.recordSurvivalKill(0);
    r.stageCleared=true;r.dropPetEgg(0);r.updatePetEgg(2);
    assert.ok(!r.survival.petEgg&&r.petReward);assert.deepEqual(r.petClaims,[]);
  }
});
test('the final egg arrives before settlement, and the one-time guide stays dismissed after a sale',()=>{
  const r=eggFight(6,R.Boss);
  r.meta.profile.campPets={hatched:true};r.stageCleared=true;r.survival.settlementPending=true;r.dropPetEgg(0);
  assert.equal(r.survival.petEgg.guide,false);
  r.updatePetEgg(1);r.updateSurvivalVictory();assert.equal(r.petClaims.length,0);
  r.updatePetEgg(.3);r.updateSurvivalVictory();assert.equal(r.state,'modal');
  assert.equal(r.petClaims.length,1);assert.ok(r.survival.settlementPending);
});
test('dismissing the egg lesson never claims a pet, including in the final room',()=>{
  const r=eggFight(6,R.Boss),room=r.survival;
  r.hints={seen:new Set(),learn(letter){this.seen.add(letter);}};
  r.stageCleared=true;room.settlementPending=true;r.dropPetEgg(0);
  const egg=room.petEgg;
  assert.equal(visibleSurvivalGuide(r),egg);r.updatePetEgg(3);
  assert.deepEqual(r.petClaims,[]);dismissSurvivalGuide(r,egg);
  r.updatePetEgg(.1);assert.deepEqual(r.petClaims,[]);
  r.updatePetEgg(1.3);r.dropPetEgg(0);r.updatePetEgg(3);
  assert.deepEqual(r.petClaims,[{stage:6,pet:egg.pet}]);
});
test('settlement validates the boss victory, one matching claim and the ticket roll',()=>{
  const ticket={seed:1,startPets:[],petRule:eggRule,stageCount:6};
  const pet=petEggReward(1,[]).pet,claim={stage:6,pet};
  const win={...result(0),specialClears:[3,4,5,6],petClaims:[claim]};
  const profile=fresh(),receipt={};settleRun(profile,win,receipt,ticket);
  assert.deepEqual(receipt.pets,[pet]);assert.equal(profile.growth.equippedPet,pet);assert.ok(profile.campPets.hatched);
  for(const overrides of [{victory:false},{bosses:0},{specialClears:[4]},{petClaims:[]},{petClaims:[claim,claim]},
    {petClaims:[{stage:4,pet}]},{petClaims:[{stage:6,pet:999}]},{stage:4},{splits:[15]}]){
    const p=fresh();settleRun(p,{...win,...overrides},{},ticket);assert.deepEqual(p.growth.pets,[]);
  }
  const miss=fresh();settleRun(miss,win,{},{...ticket,seed:2});assert.deepEqual(miss.growth.pets,[]);
  const p=fresh(),out={};p.growth.pets=pets.map(x=>x.id);p.growth.equippedPet=2001;
  const full={...ticket,startPets:p.growth.pets},duplicate=petEggReward(full.seed,full.startPets);
  settleRun(p,{...win,petClaims:[{stage:6,pet:duplicate.pet}]},out,full);
  assert.equal(p.campPets.feed,6);assert.equal(out.petFeed,6);assert.equal(p.growth.pets.length,1);
  upgradePet(p,{pet:2001,level:1});assert.equal(p.campPets.feed,0);
  assert.equal(campPetStats({},p,2001).damage,.1);
});
test('queued timed-room hatches keep the original roll and pickup rules',()=>{
  const record={...result(0,false),stage:4,splits:[15,35,60],bosses:0,specialClears:[4],petClaims:[{stage:4,pet:2002}]};
  for(const [petRule,splits,expected] of [[6,record.splits,[2001]],[7,record.splits,[]],[7,[15,35,60,90],[2001]]]){
    const profile=fresh();settleRun(profile,{...record,splits},{},{seed:17,startPets:[],petRule,stageCount:8});
    assert.deepEqual(profile.growth.pets,expected);
  }
});
test('pending three-species boss eggs validate their original claim and settle as the available pet',()=>{
  let seed=1;
  while(petEggReward(seed,[],{rule:8})?.pet!==2002)seed++;
  const ticket={seed,startPets:[],petRule:8,stageCount:8};
  for(const [claim,alreadyOwned,expectedPets,feed] of [[2002,false,[2001],0],[2002,true,[2001],6],[2001,false,[],0]]){
    const p=fresh(),out={};
    if(alreadyOwned)p.growth.pets=[2001];
    settleRun(p,{...result(0,true,8),specialClears:[8],petClaims:[{stage:8,pet:claim}]},out,ticket);
    assert.deepEqual(p.growth.pets,expectedPets);assert.equal(out.petFeed??0,feed);
  }
});
test('queued eight-, nine- and ten-room results keep their ticket length',()=>{
  for(const tier of [0,1,2]){
    const base={id:'run-30',started:5,seed:17,startPets:[],petRule:3};
    for(const ticket of [base,{...base,stageCount:8+tier}]){
      const old={};settleRun(atTier(tier),result(tier,true,ticket.stageCount??8),old,ticket,()=>0);assert.ok(old.crystals);
      const early={};settleRun(atTier(tier),result(tier),early,ticket);assert.equal(early.crystals,undefined);
    }
  }
});
test('ticket settlement, retry, equipment and promotion receipts survive reload without double spending',async()=>{
  let store={accounts:{},runs:{},nextRun:1};let token;
  async function call(path,body,expected=200){
    const {response}=await localRoute(store,new URL('/api'+path,'https://game.local'),body?'POST':'GET',
      {authorization:'Bearer '+token},body&&JSON.stringify(body));
    assert.equal(response.status,expected,path);return response.data;
  }
  token=(await call('/auth/guest',{})).token;
  Object.values(store.accounts)[0].profile=fresh();
  const cfg={species:4,biome:'forest',mode:'standard',tier:0,survival:true};
  const hard={...cfg,tier:1},nightmare={...cfg,tier:2};
  await call('/runs',hard,400);await call('/runs',nightmare,400);
  const lost=await call('/runs',cfg);
  await call('/runs/'+lost.id+'/finish',{result:result(0,false)});
  await call('/runs',hard,400);
  const ticket=await call('/runs',cfg),finish='/runs/'+ticket.id+'/finish',pet=107;
  await call(finish,{result:{...result(0),stage:1}},400);
  await call('/runs',hard,400);
  const win=result(0);win.specialClears=[3,4,5,6];win.petClaims=[{stage:1,pet:107},{stage:4,pet},{stage:4,pet}];
  const won=await call(finish,{result:win});store=structuredClone(store);
  const replay=await call(finish,{result:win});
  assert.deepEqual(replay.rewards,won.rewards);assert.deepEqual(replay.profile.growth.crystals,won.profile.growth.crystals);
  assert.equal(replay.profile.stardust,won.profile.stardust);
  assert.deepEqual(Object.keys(won.profile.growth.crystals),['middle','high']);
  assert.equal(won.profile.growth.crystals[won.rewards.crystals.type],won.rewards.crystals.amount);
  assert.equal(won.rewards.pets,undefined);assert.equal(won.profile.growth.equippedPet,null);
  await call('/profile/growth',{id:'unequip-1',kind:'equip',pet:null});
  await call('/profile/growth',{id:'equip-bad',kind:'equip',pet:999},409);
  await call('/runs',nightmare,400);
  const run=await call('/runs',hard);
  await call('/runs/'+run.id+'/finish',{result:{...result(1),stage:8,splits:result(0).splits}},400);
  await call('/runs',nightmare,400);
  await call('/runs/'+run.id+'/finish',{result:result(1)});
  store=structuredClone(store);
  const final=await call('/runs',nightmare);
  await call('/runs/'+final.id+'/finish',{result:result(2)});
  const repeat=await call('/runs',cfg);
  assert.equal((await call('/runs/'+repeat.id+'/finish',{result:result(0)})).profile.biomes.forest,3);
  // Top up this fixture for a guaranteed promotion.
  Object.values(store.accounts)[0].profile.growth.crystals.middle+=100;
  const before=structuredClone((await call('/profile')).profile.growth);
  const action={id:'promote-0001',kind:'promote',hero:4,from:5,to:6,amount:100};
  await call('/profile/growth',action);store=structuredClone(store);
  const again=await call('/profile/growth',action);
  assert.equal(again.profile.growth.crystals.middle,before.crystals.middle-100);
  assert.equal(again.profile.growth.heroes[4].form,6);assert.equal(again.profile.growth.equippedPet,null);
});

test('summoner stages lead straight to the next fight without granting a temporary companion',()=>{
  for(const tier of [0,1,2])for(const stage of [4,5]){
    const room=survivalRoom(stage,17,null,4,tier);
    assert.ok(room.encounters.some(event=>event.kind==='summoner'));
    assert.deepEqual(room.exits.map(e=>e.kind),['next']);
    assert.ok(!room.bonus && !room.petVisit);
  }
});
