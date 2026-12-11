import test from 'node:test';
import assert from 'node:assert/strict';
import {createUmbrellaSeeker} from '../../source/src/actors/umbrella-seeker.js';
import {normalizeGrowth,petById} from '../../source/src/data/companion-progress.js';
import {campPet,campPetStats,campEquipped,petInventory,buyPet,equipCampPet} from '../../source/src/data/camp-progress.js';
import {constrainLiteProfile} from '../../source/src/data/lite-rules.js';
import {petEggReward} from '../../source/src/data/companion-progress.js';
import {BattlePet} from '../../source/src/combat/battle-pet.js';

test('an equipped umbrella joins immediately at zero kills without waiting for the first attack cooldown',()=>{
  const run={state:'play',stats:{kills:0},player:{pos:{x:5,y:0,z:7}},terrain:{surface:()=>0}};
  let updates=0;
  const pet=Object.assign(Object.create(BattlePet.prototype),{pet:petById(2001),umbrella:{update(){updates++;}}});
  const manager={run,make:(species,x,y,z)=>({species,x,y,z,timer:1})};
  pet.update(manager,1/60,0);
  assert.ok(pet.fighter);assert.equal(pet.fighter.timer,0);assert.equal(pet.fighter.name,'小伞');
  assert.equal(run.stats.kills,0);assert.equal(updates,1);
  const fighter=pet.fighter;pet.update(manager,1/60,0);assert.equal(pet.fighter,fighter);
  run.state='paused';pet.update(manager,1/60,0);assert.equal(updates,2);
});

test('replacement preserves the legacy pet and independently upgraded copies',()=>{
  const p={growth:normalizeGrowth({pets:[2001,2002],equippedPet:2001,petSlots:2,secondPet:2002}),
    campPets:{members:{2001:[10001,10002]},levels:{10001:6,10002:3},rolls:{10001:4},worn:[10001,2002]}};
  assert.deepEqual(campEquipped(p),[10001]);
  assert.equal(petById(2001).name,'小伞');assert.equal(petById(2002),undefined);assert.equal(petById(2003),undefined);
  const pet=campPet(p,10001);
  assert.equal(pet.art,'umbrella');assert.equal(pet.level,6);assert.equal(pet.special,4);
  assert.equal(campPet(p,10002).level,3);
  assert.ok(Math.abs(campPetStats({damage:1},p,10001).damage-1.18)<1e-10);
});

test('retired pets disappear from old saves, equipment and stats while a second-slot umbrella stays equipped',()=>{
  const p={stardust:500,growth:{pets:[2001,2002,2003],equippedPet:2002,secondPet:2001,petSlots:2},
    campPets:{feed:17,members:{2001:[10001,10002],2002:[10003],2003:[10004]},
      levels:{10002:7,10003:5},rolls:{10002:6},worn:[10003,10002]}};
  assert.deepEqual(petInventory(p),[10001,10002]);
  assert.deepEqual(campEquipped(p),[10002]);
  constrainLiteProfile(p);
  assert.deepEqual(p.campPets.members,{2001:[10001,10002]});assert.equal(p.campPets.levels[10003],undefined);
  assert.deepEqual(p.growth.pets,[2001]);assert.equal(p.growth.equippedPet,2001);
  assert.equal(p.growth.secondPet,null);assert.deepEqual(campEquipped(p),[10002]);
  assert.equal(campPet(p,10002).level,7);assert.equal(campPet(p,10002).special,6);
  for(const id of [2002,2003,10003,10004]){
    assert.equal(campPet(p,id),null);assert.throws(()=>equipCampPet(p,{kind:'equip',pet:id}));
  }
  for(const id of [2002,2003])assert.throws(()=>buyPet(p,id));
  assert.deepEqual(campPetStats({maxHp:100,attackSpeed:1},p,2002,2003,10003,10004),{maxHp:100,attackSpeed:1});
  assert.equal(p.campPets.feed,17);assert.equal(p.stardust,500);
  assert.deepEqual(constrainLiteProfile(structuredClone(p)),p);
});

test('old retired-only collections hatch an umbrella and never reintroduce retired species',()=>{
  const p=constrainLiteProfile({growth:{pets:[2002,2003],equippedPet:2002,secondPet:2003,petSlots:2},
    campPets:{members:{2002:[10003]},worn:[10003,2003]}});
  assert.deepEqual(p.growth.pets,[]);assert.deepEqual(campEquipped(p),[]);
  for(let seed=0;seed<1000;seed++){
    const first=petEggReward(seed,[2002,2003]);
    assert.deepEqual(first,petEggReward(seed,[]));
    if(first){assert.equal(first.pet,2001);assert.equal(first.first,true);}
    const later=petEggReward(seed,[2001,2002,2003]);
    if(later){assert.equal(later.pet,2001);assert.equal(later.feed,6);}
  }
});

for(const hz of [30,60,120])test(`umbrella completes one moving-target attack at ${hz} Hz`,()=>{
  const s=createUmbrellaSeeker({homeX:0,homeZ:0}),owner={x:0,z:0},enemy={id:0,alive:true,x:12,z:0};
  s.update(0,owner,[enemy]);s.start(owner,[enemy]);
  const phases=new Set();let hits=0,pose,hitTime;
  for(let frame=1;frame<=hz*4;frame++){
    owner.x=frame/hz*.8;owner.z=frame/hz*.25;enemy.z=frame/hz*2;
    pose=s.update(1/hz,owner,[enemy]);phases.add(pose.phase);
    assert.ok(Number.isInteger(pose.frame)&&pose.frame>=0&&pose.frame<48);
    for(const key of ['x','z','lift','bank'])assert.ok(Number.isFinite(pose[key]));
    if(pose.strikeId!=null){assert.equal(pose.strikeId,0);hits++;hitTime=frame/hz;}
    if(pose.phase==='idle')break;
  }
  assert.equal(hits,1);assert.equal(pose.phase,'idle');
  assert.ok(hitTime<.75,`outbound flight too slow: ${hitTime}`);
  assert.deepEqual([...phases],['launch','chase','spin','return','close','idle']);
  assert.ok(Math.hypot(pose.x-owner.x,pose.z-owner.z)<1e-8);assert.equal(pose.frame,0);
});

test('umbrella returns without a hit when its target disappears and accepts a large delta',()=>{
  const owner={x:2,z:3},enemy={id:7,alive:true,x:15,z:8},s=createUmbrellaSeeker({homeX:0,homeZ:0});
  s.update(0,owner,[enemy]);s.start(owner,[enemy]);s.update(.14,owner,[enemy]);
  enemy.alive=false;owner.x=5;
  const p=s.update(3,owner,[enemy]);
  assert.equal(p.phase,'idle');assert.equal(p.strikeId,null);
  assert.ok(Math.hypot(p.x-owner.x,p.z-owner.z)<1e-8);
});

test('umbrella retargets a surviving enemy and does not damage during return',()=>{
  const owner={x:0,z:0},a={id:2,alive:true,x:9,z:0},b={id:3,alive:true,x:10,z:2};
  const s=createUmbrellaSeeker({homeX:0,homeZ:0});s.update(0,owner,[a,b]);s.start(owner,[a,b]);
  s.update(.12,owner,[a,b]);a.alive=false;const hits=[];
  for(let i=0;i<240;i++){const p=s.update(1/60,owner,[a,b]);if(p.strikeId!=null)hits.push(p.strikeId);}
  assert.deepEqual(hits,[3]);
});

