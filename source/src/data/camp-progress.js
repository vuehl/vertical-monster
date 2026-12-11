import {heroRank,ownedHeroes,heroOffers,petById,equipPet,petRandom,rollPetSpecial,pets,maxPetSlots} from './companion-progress.js';

// The camp shares the fortress roster and permanent forms, including old saves.
export const rankOf=(profile,id)=>heroRank(id,profile.growth?.heroes?.[id]?.form??id);
export const campTasks=[
  {name:'完成首次挑战小关',reward:60,done:p=>!!(p.expeditionFirst||p.biomes?.forest>0||p.runs?.some(r=>r.survival&&r.splits?.length))},
  {name:'在研究所完成一次强化',reward:55,done:p=>Object.values(p.lab||{}).some(Number)},
  {name:'使用震震完成一次战斗',reward:15,done:p=>p.runs?.some(r=>r.species===107)},
  {name:'切换震震出战',reward:20,done:p=>p.league.includes(107)&&p.lastSpecies===107}
];
export function claimCampTask(p,index){
  const task=campTasks[index];
  if(!Number.isInteger(index)||!task||index!==(p.expeditionTasks||0)||!task.done(p))throw Error('请先完成当前任务');
  p.expeditionTasks=index+1;
  p.stardust+=task.reward;p.totalStardust+=task.reward;
  return {reward:task.reward};
}
export function recruitHero(p,id){
  if(!Number.isInteger(id)||!Object.hasOwn(heroOffers,id))throw Error('该角色不可购买');
  const {flag,price}=heroOffers[id];
  if(!p.growth[flag]){
    if(!Number.isSafeInteger(p.stardust)||p.stardust<price)throw Error('星尘币不足');
    p.stardust-=price;
    p.growth[flag]=true;
    p.league=ownedHeroes(p.growth);
    p.unlocked=[...p.league];
  }
  return {hero:id};
}

// The shared roster stores species. Per-pet IDs and rolls live with the camp save.
export const shopPetPrice=100, dailyPetLimit=3;
const dayMs=86400000,chinaOffset=8*3600000;
const shopDay=now=>Math.floor((now+chinaOffset)/dayMs);
export const nextPetShopReset=(now=Date.now())=>(shopDay(now)+1)*dayMs-chinaOffset;
export function remainingPetBuys(p,now=Date.now()){
  const saved=p.campPets?.shopDaily;
  return saved&&saved.day>=shopDay(now)?Math.max(0,dailyPetLimit-saved.count):dailyPetLimit;
}
export const petSpecialStats=['attackSpeed','moveSpeed','damage'];
export const petSpecialNames=['攻速','移速','伤害'];
const specialType={maxHp:0,damage:1,attackSpeed:2};
const members=(p,species)=>p.campPets?.members?.[species]??[species];
export const petInventory=p=>p.growth.pets.filter(petById).flatMap(species=>members(p,species));
const speciesOf=(p,id)=>petById(id)?.id??pets.find(pet=>p?.campPets?.members?.[pet.id]?.includes(id))?.id;

// Keep the umbrella instances and their rolls when reading an older camp save.
export function normalizeCampPets(p,carried){
  const camp=p.campPets,owned=petInventory(p);
  if(!camp&&!owned.length)return;
  const next={...camp};
  const keep=new Set(owned);
  for(const key of ['members','levels','rolls']){
    const entries=Object.entries(camp?.[key]??{});
    const retained=entries.filter(([id])=>key==='members'?p.growth.pets.includes(Number(id)):keep.has(Number(id)));
    if(retained.length!==entries.length)next[key]=Object.fromEntries(retained);
  }
  delete next.retired;
  if(Array.isArray(camp?.worn)){
    const worn=camp.worn.filter(Boolean);
    if(worn.length!==carried.length||worn.some((id,i)=>id!==carried[i]))next.worn=carried;
  }
  const missing=owned.filter(id=>{const n=next.rolls?.[id];return !Number.isInteger(n)||n<1||n>12;});
  if(missing.length){
    next.rolls={...next.rolls};
    for(const id of missing)next.rolls[id]=rollPetSpecial(petRandom((p.created??0)^Math.imul(id,0x9e3779b1)));
  }
  if(!camp||camp.retired||Object.keys(next).some(key=>next[key]!==camp[key]))p.campPets={feed:0,levels:{},...next};
}
export function buyPet(p,species,random=Math.random,now=Date.now()){
  if(!petById(species))throw Error('没有这种宠物');
  if(!Number.isSafeInteger(p.stardust)||p.stardust<shopPetPrice)throw Error('星尘币不足');
  const left=remainingPetBuys(p,now);
  if(!left)throw Error('今日宠物购买次数已用完');
  const camp=p.campPets??={levels:{},feed:0};
  const id=(camp.lastPetId??10000)+1;
  const special=rollPetSpecial(random);
  const owned=p.growth.pets.includes(species);
  (camp.members??={})[species]=[...(owned?members(p,species):[]),id];
  (camp.rolls??={})[id]=special;
  camp.lastPetId=id;
  camp.shopDaily={day:Math.max(shopDay(now),camp.shopDaily?.day??0),count:dailyPetLimit-left+1};
  if(!owned)p.growth.pets.push(species);
  p.stardust-=shopPetPrice;
  return {pet:id,species,special};
}
export function campEquipped(p){
  const g=p?.growth,slots=p?.campPets?.worn??[];
  if(!Array.isArray(g?.pets))return [];
  const count=Number.isSafeInteger(g.petSlots)&&g.petSlots>0?Math.min(maxPetSlots,g.petSlots):1;
  return [g.equippedPet,g.secondPet].slice(0,count).map((species,i)=>{
    const saved=slots[i];
    // Two copies of one species share a single legacy roster entry.
    if(i===1&&!species&&g.equippedPet&&speciesOf(p,saved)===g.equippedPet)species=g.equippedPet;
    if(!petById(species)||!g.pets.includes(species))return null;
    const ids=members(p,species);
    return ids.includes(saved)?saved:ids[0];
  }).filter(Boolean);
}
export function equipCampPet(p,action){
  const worn=campEquipped(p);
  const inventory=petInventory(p);
  const slots={pets:inventory,petSlots:p.growth.petSlots,equippedPet:worn[0],secondPet:worn[1]};
  // Older callers address pets by species. Resolve that to the same saved copy.
  const pet=petById(action.pet)&&!inventory.includes(action.pet)
    ? (worn.find(id=>speciesOf(p,id)===action.pet)??members(p,action.pet)[0]) : action.pet;
  const result=equipPet(slots,{...action,pet},id=>inventory.includes(id));
  (p.campPets??={levels:{},feed:0}).worn=[result.pet,result.secondPet];
  p.growth.equippedPet=speciesOf(p,result.pet)??null;
  const second=speciesOf(p,result.secondPet);
  p.growth.secondPet=second&&second!==p.growth.equippedPet?second:null;
  delete p.pendingTutorialPetEquip;
  return result;
}
export const petCap=10;
export const petCost=level=>level<petCap?4+level*2:0;
export const saleValue=level=>6+(level-1)*2;
export function campPet(p,id,special=p?.campPets?.rolls?.[id]){
  const species=speciesOf(p,id),pet=petById(species);
  if(!pet)return null;
  const saved=p?.campPets?.levels?.[id];
  const level=Number.isInteger(saved)&&saved>0&&saved<=petCap?saved:1;
  const health=pet.stat==='maxHp',unit=health?4:2;
  const base=Math.round(pet.add*(health?1:100));
  const value=base+(level-1)*unit;
  const bonus=n=>pet.bonus.split(' +')[0]+' +'+n+(health?'':'%');
  const roll=Number.isInteger(special)&&special>=1&&special<=12
    ?{special,quality:Math.floor((special-1)/3)}:{};
  return {...pet,id,species,type:specialType[pet.stat],...roll,level,bonus:bonus(value),next:bonus(value+unit),extra:(value-base)/(health?1:100)};
}
export function campPetStats(stats,p,...ids){
  const result={...stats};
  for(const id of new Set(ids)){
    const pet=campPet(p,id);
    if(!pet)continue;
    result[pet.stat]=(result[pet.stat]??0)+pet.add+pet.extra;
    if(pet?.special){
      const stat=petSpecialStats[pet.type];
      result[stat]=(result[stat]??0)+pet.special/100;
    }
  }
  return result;
}
export function upgradePet(p,{pet:id,level}){
  const pet=campPet(p,id);
  if(!pet||!petInventory(p).includes(id)||level!==pet.level)throw Error('宠物状态已变化，请重新选择');
  const cost=petCost(level);
  if(!cost)throw Error('已满级');
  if((p.campPets?.feed||0)<cost)throw Error('灵露不足，可出售未装备的宠物获取灵露');
  p.campPets.feed-=cost;
  (p.campPets.levels??={})[id]=level+1;
  return {level:level+1};
}
export function sellPets(p,{ids}){
  const g=p.growth,equipped=campEquipped(p),owned=petInventory(p);
  if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||
    ids.some(id=>!speciesOf(p,id)||!owned.includes(id)||equipped.includes(id)))throw Error('请选择未装备的宠物');
  const gain=ids.reduce((sum,id)=>sum+saleValue(campPet(p,id).level),0);
  const camp=p.campPets??={feed:0,levels:{}};
  for(const species of [...g.pets]){
    const left=members(p,species).filter(id=>!ids.includes(id));
    if(!left.length){
      g.pets=g.pets.filter(id=>id!==species);
      delete camp.members?.[species];
    }else if(camp.members?.[species])camp.members[species]=left;
  }
  for(const id of ids){delete camp.levels?.[id];delete camp.rolls?.[id];}
  camp.feed=(camp.feed??0)+gain;
  return {gain};
}
