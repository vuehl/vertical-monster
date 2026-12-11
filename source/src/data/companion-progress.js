// The stored species is the actual combat form. Branches keep their identity
// across restarts and a failed promotion always returns to the correct parent.
import {tutorialGift} from './first-challenge.js';
import {isSurvivalClear} from './survival-stages.js';
import {starterSpecies,windRoutes,smallOniSpecies} from './starter-characters.js';

export const crystalNames = {middle:'中级晶石', high:'高级晶石'};
export const rankNames = ['一阶 · 初级','二阶 · 中级','三阶 · 高级'];
export const clearRewards = [
  {stars:{min:50,max:70}, crystals:{type:'middle',min:6,max:10}},
  {stars:{min:100,max:120}, crystals:{type:'middle',min:10,max:15}, extraCrystals:{type:'high',min:2,max:4,chance:40}},
  {stars:{min:150,max:180}, crystals:{type:'high',min:12,max:15}, petSlotChance:5},
];
export const maxPetSlots=2;
export function grantClearRewards(growth,reward,receipt,random=Math.random) {
  const roll=({min,max})=>min+Math.floor(random()*(max-min+1));
  function grant(crystals) {
    const {type}=crystals, amount=roll(crystals);
    growth.crystals[type]+=amount;
    return {type,amount};
  }
  receipt.crystals=grant(reward.crystals);
  if(reward.extraCrystals && random()<reward.extraCrystals.chance/100)
    receipt.extraCrystals=grant(reward.extraCrystals);
  if(growth.pets.length && reward.petSlotChance && growth.petSlots<maxPetSlots && random()<reward.petSlotChance/100){
    growth.petSlots++;
    receipt.petSlotAdded=true;
  }
  receipt.stardust=roll(reward.stars);
}
export const promotionMin = 20, promotionMax = 100, failureLimit = 5;
// Hero 4 remains the roster/save key. Its two playable forms are the former
// second and third forms, so a saved 5 or 6 keeps its artwork and combat data.
const routes = {
  [smallOniSpecies]:[[smallOniSpecies]],
  4:[[5,6]],
  16:windRoutes.map(({middle,final})=>[16,middle,final]),
};
export const heroOffers = Object.freeze({});
export const ownedHeroes = ()=>[...starterSpecies];
const pathFor = (hero,form) => routes[hero]?.find(path=>path.includes(form));
export const firstHeroForm = hero => routes[hero]?.[0][0]??hero;
export const currentHeroForm = (profile,hero) => {
  const form=profile?.growth?.heroes?.[hero]?.form;
  return pathFor(hero,form)?form:firstHeroForm(hero);
};
export const maxHeroRank = hero => routes[hero][0].length;
export const heroRank = (hero,form) => (pathFor(hero,form)?.indexOf(form) ?? 0)+1;
export const nextForms = (hero,form) => [...new Set((routes[hero]??[]).filter(p=>p.includes(form))
  .map(p=>p[p.indexOf(form)+1]).filter(Boolean))];
export const promotionCrystal = rank => rank===1?'middle':rank===2?'high':null;
// Pet IDs deliberately have no overlap with combat species or retired shop heroes.
export const pets=Object.freeze([
  {id:2001,combatSpecies:4,name:'小伞',art:'umbrella',stat:'damage',add:.08,bonus:'全局伤害 +8%',trait:'追击',description:'提升普通技能和大招的伤害，参战后飞出追击敌人。'},
]);
export const petById=id=>pets.find(pet=>pet.id===id);
export const bossEggRule=8,eggRule=9,petEggChance=.3,duplicateFeed=6;
const activeEggPets=pets.map(pet=>pet.id),legacyEggPets=[2001,2002,2003];
const stock = n => Number.isSafeInteger(n) && n>=0 ? n : 0;
export function normalizeGrowth(value={}) {
  const crystals = {}, heroes = {};
  for(const key of Object.keys(crystalNames)) crystals[key]=stock(value?.crystals?.[key]);
  // Keep retired wind progress in old saves, outside the active roster.
  for(const hero of Object.keys(routes).map(Number)){
    const entry=value?.heroes?.[hero], form=entry?.form===hero?firstHeroForm(hero):entry?.form;
    heroes[hero]=pathFor(hero,form)
      ? {form, failures:Math.min(failureLimit-1,stock(entry.failures))}
      : {form:firstHeroForm(hero),failures:0};
    if(hero!==smallOniSpecies&&pathFor(hero,form)){
      const floor=(heroRank(hero,form)-1)*3;
      const ceiling=maxHeroRank(hero)===2?6:Math.min(6,floor+3);
      if(Number.isInteger(entry.talentStep))heroes[hero].talentStep=Math.max(floor,Math.min(ceiling,entry.talentStep));
      if(hero===16&&floor===0&&heroes[hero].talentStep===3&&entry.talentSwift===true)heroes[hero].talentSwift=true;
      if(hero===4&&heroes[hero].talentStep>=4&&entry.talentSpark===true)heroes[hero].talentSpark=true;
    }
  }
  const owned=pets.filter(pet=>Array.isArray(value?.pets)&&value.pets.includes(pet.id)).map(pet=>pet.id);
  const petSlots=Math.min(maxPetSlots,stock(value?.petSlots)||1);
  const equippedPet=owned.includes(value?.equippedPet)?value.equippedPet:
    petSlots>1&&owned.includes(value?.secondPet)?value.secondPet:null;
  const secondPet=petSlots>1 && equippedPet && owned.includes(value?.secondPet) && value.secondPet!==equippedPet ? value.secondPet : null;
  return {crystals,heroes,dijiangPurchased:value?.dijiangPurchased===true,
    zhenzhenPurchased:value?.zhenzhenPurchased===true,pets:owned,petSlots,equippedPet,secondPet};
}
export function equippedPets(growth,valid=petById) {
  const ids=growth?.equippedPet?[growth.equippedPet]:[];
  if(ids.length && growth.petSlots>1 && growth.secondPet && growth.secondPet!==growth.equippedPet)ids.push(growth.secondPet);
  return ids.filter(id=>valid(id)&&growth.pets?.includes(id));
}
export function equipPet(growth,{kind,pet},valid=petById) {
  const ids=equippedPets(growth,valid);
  if(kind==='equip' && pet===null)ids.length=0;
  else if(!valid(pet) || !growth.pets.includes(pet))throw Error('尚未获得这只宠物');
  else if(kind==='unequip'){
    if(!ids.includes(pet))throw Error('这只宠物未携带');
    ids.splice(ids.indexOf(pet),1);
  }else if(!ids.includes(pet)){
    if(growth.petSlots===1)ids.length=0;
    if(ids.length>=growth.petSlots)throw Error('请先卸下一只宠物');
    ids.push(pet);
  }
  growth.equippedPet=ids[0]??null;
  growth.secondPet=ids[1]??null;
  return {pet:growth.equippedPet,secondPet:growth.secondPet};
}
export function withPetBonus(stats,...ids) {
  for(const id of new Set(ids)){
    const pet=petById(id);
    if(pet)stats={...stats,[pet.stat]:(stats[pet.stat]??0)+pet.add};
  }
  return stats;
}
export function promoteHero(profile,{hero,from,to,amount},random=Math.random) {
  const growth=profile.growth, entry=growth.heroes[hero];
  if(!starterSpecies.includes(hero) || !profile.league.includes(hero) || entry.form!==from || !nextForms(hero,from).includes(to))
    throw Error('角色形态已变化，或已达到最高阶');
  if(entry.talentStep)throw Error('请前往天赋进阶');
  if(!(profile.biomes?.forest>=1))throw Error('首次通关后开放角色进阶');
  const path=pathFor(hero,from), rank=heroRank(hero,from), type=promotionCrystal(rank);
  if(!Number.isInteger(amount) || amount<promotionMin || amount>promotionMax || growth.crystals[type]<amount)
    throw Error('进阶投入无效或'+crystalNames[type]+'不足');
  growth.crystals[type]-=amount;
  const success=amount===promotionMax || random()<amount/promotionMax;
  if(success){
    entry.form=to; entry.failures=0;
    if(!profile.forms.includes(to))profile.forms.push(to);
    profile.counters.evolutions=(profile.counters.evolutions??0)+1;
  }else if(++entry.failures===failureLimit){
    entry.form=path[Math.max(0,rank-2)]; entry.failures=0;
  }
  return {success,from,form:entry.form,failures:entry.failures};
}
// One ticket, one roll. Neither the number of kills nor the room order enters
// the random stream. Settlement can replay it without disturbing combat RNG.
export function rollPetSpecial(random=Math.random){
  const chance=random(),quality=chance<.5?0:chance<.8?1:chance<.95?2:3;
  return quality*3+1+Math.floor(random()*3);
}
export function petRandom(seed){
  let state=(seed^0x715e1c3d)>>>0;
  return ()=>{
    state=(state+0x6d2b79f5)>>>0;
    let n=Math.imul(state^(state>>>15),state|1);
    n^=n+Math.imul(n^(n>>>7),n|61);
    return ((n^(n>>>14))>>>0)/0x100000000;
  };
}
export function petEggReward(seed,owned,{tutorial=false,rule=eggRule}={}){
  const roster=rule<eggRule?legacyEggPets:activeEggPets;
  const missing=roster.filter(id=>!owned.includes(id));
  const first=missing.length===roster.length;
  const roll=petRandom(seed);
  if(tutorial)return owned.includes(tutorialGift.pet)?{pet:tutorialGift.pet,first,feed:duplicateFeed}:
    {pet:tutorialGift.pet,first,feed:0,special:rollPetSpecial(roll)};
  // Old tickets replay the original chance and RNG order.
  if(rule<bossEggRule){
    if(!first && roll()>=.1)return null;
  }else if(roll()>=petEggChance)return null;
  const pool=missing.length?missing:roster;
  const pet=pool[Math.floor(roll()*pool.length)];
  return missing.length?{pet,first,feed:0,special:rollPetSpecial(roll)}:{pet,first,feed:duplicateFeed};
}

// A previous hatch is retained even after the player sells the pet.
export function missingTutorialPet(profile){
  return !profile.campPets?.hatched && !profile.growth.pets.includes(tutorialGift.pet);
}
export function grantTutorialPet(profile,seed,receipt={}){
  const reward=petEggReward(seed,[],{tutorial:true});
  grantPetEgg(profile,reward,receipt);
  profile.growth.equippedPet??=reward.pet;
}
export function settlePetEgg(profile,result,ticket,total,receipt){
  const rule=ticket.petRule;
  if(![6,7,bossEggRule,eggRule].includes(rule)||!Array.isArray(ticket.startPets)||!Array.isArray(result.specialClears)||
      !Array.isArray(result.petClaims)||result.petClaims.length!==1)return;
  const claim=result.petClaims[0],stage=claim?.stage;
  if(rule>=bossEggRule){
    if(stage!==total||!result.specialClears.includes(total)||!isSurvivalClear(result,total))return;
  }else{
    const firstEligible=result.specialClears.find(s=>[4,5,6,total].includes(s));
    if(!Number.isInteger(stage)||!Number.isInteger(result.stage)||stage>total||stage>result.stage||
        !Array.isArray(result.splits)||stage>result.splits.length+(rule===6?1:0)||
        stage===total&&!(result.bosses>=1)||stage!==firstEligible)return;
  }
  const reward=petEggReward(ticket.seed,ticket.startPets,{rule});
  if(!reward||claim.pet!==reward.pet)return;
  grantPetEgg(profile,reward,receipt);
}

function grantPetEgg(profile,reward,receipt){
  // A pending claim still has its original species ID. Grant the available pet
  // for a new hatch, or the usual duplicate feed if it is already collected.
  const pet=petById(reward.pet)?.id??tutorialGift.pet;
  const growth=profile.growth;
  const camp=profile.campPets??={levels:{},feed:0};
  camp.hatched=true;
  if(reward.feed || growth.pets.includes(pet)){
    camp.feed=stock(camp.feed)+duplicateFeed;
    receipt.petFeed=duplicateFeed;
  }else{
    if(!growth.pets.length)growth.equippedPet=pet;
    growth.pets.push(pet);
    (camp.rolls??={})[pet]=reward.special;
    receipt.pets=[pet];
  }
}
