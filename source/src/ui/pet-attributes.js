import {campPet,petCap} from '../data/camp-progress.js';
import {monsterRoster} from '../data/monster-roster.js';
import {box,label} from './camp-pages.js';

const qualities=['普通','精良','稀有','史诗'];
const colors=['#90b176','#77a4cf','#ac85c5','#df9e55'];
const inks=['#42672c','#315e8b','#79518f','#965610'];
const traitColors={damage:colors[3],maxHp:colors[0],attackSpeed:colors[1]};
const amount=bonus=>bonus.replace(/^[^+]+\+/, '+');
const bands=[[1,3],[4,6],[7,9],[10,12]];
// Display metadata for the three special attributes in the original UI.
// Only show a roll when it was supplied with the pet.
const specials=[
  ['攻速','装备期间，角色的攻击速度提高，连续攻击之间的间隔随之缩短。'],
  ['移速','装备期间，角色在挑战中的移动速度提高。'],
  ['伤害','装备期间，角色在挑战中造成的伤害提高。']
];
export function petPortrait(pet){
  return {cell:pet.cell??monsterRoster.findIndex(entry=>entry.id===pet.id),
    color:colors[pet.quality]??traitColors[pet.stat]??colors[0],quality:qualities[pet.quality]};
}

function rangeTip(el,pet,rolled){
  const caption=rolled?qualities[pet.quality]+' · +'+pet.special+'%':'Lv.'+pet.level+' · '+pet.bonus;
  // Fixed camp traits use the actual upgrade curve instead of a random quality range.
  const marks=rolled?bands.map(([a,b])=>a+'–'+b+'%'):[1,Math.ceil(petCap/2),petCap].map(level=>{
    const species=pet.species??pet.id;
    const atLevel=campPet({campPets:{levels:{[species]:level}}},species);
    return 'Lv.'+level+' '+amount(atLevel.bonus);
  });
  const tip=el('canvas','pet-tip',[],{width:520,height:154,role:'tooltip','data-static':true,
    'aria-label':caption+'；'+marks.map((mark,i)=>rolled?qualities[i]+' '+mark:mark).join('，')});
  const c=tip.getContext('2d');c.scale(2,2);
  box(c,0,0,260,71,8,'#493c47');
  c.fillStyle='#493c47';c.beginPath();c.moveTo(240,69);c.lineTo(254,69);c.lineTo(247,77);c.fill();
  const count=rolled?bands[bands.length-1][1]:petCap,step=232/count;
  const px=14+((rolled?pet.special:pet.level)-.5)*step;
  if(rolled){
    bands.forEach(([min,max],i)=>{
      const a=14+(min-1)*step,w=(max-min+1)*step;
      c.fillStyle=colors[i];c.fillRect(a,35,w,7);
      label(c,marks[i],a+w/2,56,11,'#f6ebd9');
    });
  }else{
    const {color}=petPortrait(pet);
    for(let i=0;i<count;i++){
      c.fillStyle=i<pet.level?color:'#816e77';c.fillRect(14+i*step,35,step-1,7);
    }
    marks.forEach((mark,i)=>label(c,mark,14+116*i,56,11,'#f6ebd9',['left','center','right'][i]));
  }
  const inset=rolled?40:71;
  label(c,caption,Math.max(inset,Math.min(260-inset,px)),13,12,'#fff1c9');
  c.fillStyle='#fff3ce';c.beginPath();c.moveTo(px-4,24);c.lineTo(px+4,24);c.lineTo(px,32);c.closePath();c.fill();
  c.fillRect(px-1,34,2,9);
  return tip;
}

export function petAttributes(el,pet,previewUpgrade=false,showDescription=true){
  const base=el('div','pet-roll',el('b','',pet.bonus));
  if(previewUpgrade&&pet.level<petCap&&pet.next){
    base.append(el('small','pet-next-value','下一级 '+amount(pet.next)));
  }
  const stats=el('div',previewUpgrade?'pet-stats camp-pet-stats':'pet-stats',[
    el('div','pet-stat-line',[el('span','','基础属性'),base])
  ]);
  const special=specials[pet.type];
  const rolled=!!special&&!!qualities[pet.quality]&&Number.isFinite(pet.special);
  const info=el('button','pet-info',el('b','','i'),{type:'button',
    'aria-label':rolled?special[0]+'数值区间':'查看各等级属性加成','aria-expanded':'false'});
  if(rolled){
    const value=el('b','','+'+pet.special+'%');
    value.style.color=inks[pet.quality];
    stats.append(el('div','pet-stat-line',[el('span','','特殊属性'),el('div','pet-roll',[el('b','',special[0]),value,info])]));
  }else if(pet.level)base.append(info);
  const description=rolled?special[1]:pet.description;
  if(showDescription&&description)stats.append(el('div','pet-copy-scroll',el('span','pet-description',description)));
  let tip,owner;
  function close(event){
    if(event&&info.contains(event.target))return;
    tip?.remove();tip=null;info.setAttribute('aria-expanded','false');owner?.removeEventListener('click',close);
  }
  info.addEventListener('click',()=>{
    if(tip){close();return;}
    owner=stats.closest('.zx-modal-wrap,[data-page]')||stats;
    const anchor=info.getBoundingClientRect(),bounds=owner.getBoundingClientRect();
    tip=rangeTip(el,pet,rolled);
    tip.style.left=Math.max(3,anchor.x+anchor.width/2-bounds.x-215)+'px';
    tip.style.top=Math.max(0,anchor.y-bounds.y-65)+'px';
    owner.append(tip);info.setAttribute('aria-expanded','true');
    owner.addEventListener('click',close);
  });
  return stats;
}
