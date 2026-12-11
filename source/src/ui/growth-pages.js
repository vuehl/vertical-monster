import {crystalNames,rankNames,nextForms,heroRank,promotionCrystal,promotionMin,promotionMax,
  failureLimit,pets,petById,equippedPets,petEggChance} from '../data/companion-progress.js';
import {monsterForSpecies} from '../data/monster-roster.js';
import {starterWords} from '../data/starter-characters.js';

export function createGrowthPages(app,{el,button,screen,home,glyph}) {
  let hero,branch,amount=promotionMin,back=home,busy=false,retry=null;
  const profile=()=>app.meta.profile;
  const title=(value)=>el('h2','growth-heading',value);
  const note=(value)=>el('small','growth-note',value);
  const block=(...children)=>el('section','growth-block',children,{'data-paper-surface':'bound-index'});
  const row=(...children)=>el('div','growth-row',children);
  const btn=(label,action,fn,disabled=false,kind='')=>button(label,fn,kind,{'data-action':action,disabled});
  const heroName=id=>monsterForSpecies(id)?.name??starterWords[id];
  function open(page='hero',id=profile().lastSpecies,returnTo=home){
    hero=profile().league.includes(id)?id:profile().starter;branch=null;
    back=returnTo;amount=promotionMin;
    return render(page);
  }
  async function mutate(page,action,message){
    if(busy)return;
    busy=true;
    const key=JSON.stringify(action),view=app.screen;
    const controls=[...view.querySelectorAll('button,input')].filter(n=>!n.disabled);
    controls.forEach(node=>node.disabled=true);
    const id=retry?.key===key?retry.id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    retry={key,id};
    try{
      app.meta.flush();await app.meta.queue;
      const {profile:saved,outcome}=await app.backend.growthAction(app.meta.account,{...action,id});
      retry=null;app.meta.adopt(saved);
      if(app.screen===view)render(page,message(outcome));
    }catch(error){
      // An unacknowledged write may already have committed. Retrying the
      // same selection reuses its receipt instead of spending more crystals.
      if(error.status===409 || error.status===400)retry=null;
      await app.meta.resync();
      if(app.screen===view)render(page,error.message||'未能确认保存，请重试。');
    }finally{busy=false;controls.forEach(node=>node.disabled=false);}
  }
  function render(page,message=''){
    const p=profile(),g=p.growth,isHero=page==='hero';
    const tabs=row(...[['hero','角色进阶'],['pets','宠物图鉴']].map(([key,label])=>
      btn(label,'tab-'+key,()=>render(key),false,key===page?'primary':'')));
    const content=isHero?heroPage(p,g):petPage(g);
    const node=screen(isHero?'growth':'pets',isHero?'角色进阶':'宠物图鉴','',[
      tabs,...(message?[el('p','growth-message',message,{role:'status'})]:[]),...content
    ],[btn('返回','growth-back',back)]);
    node.classList.add('growth-journal');
    node.querySelector('.zx-body').dataset.paperSurface='flat';
    return node;
  }
  function heroPage(p,g){
    const entry=g.heroes[hero],rank=heroRank(hero,entry.form),options=nextForms(hero,entry.form);
    if(!options.includes(branch))branch=options[0];
    const player=block(
      row(glyph(heroName(hero)),el('div','growth-copy',[note('当前形态'),el('b','',heroName(hero)+' · '+starterWords[entry.form]),note(rankNames[rank-1])])),
      ...(p.league.length>1?[row(...p.league.map(id=>btn(heroName(id),'select-hero-'+id,()=>{hero=id;branch=null;render('hero');},hero===id)))]:[]));
    const wallet=block(title('我的晶石'),el('div','growth-wallet',Object.entries(crystalNames).map(([key,label])=>
      el('div','growth-balance',[el('b','',String(g.crystals[key])),note(label)],{'data-crystal':key}))));
    let promotion;
    if(!options.length)promotion=block(title('已达到最高阶'),note('该角色将以当前形态出战。'));
    else{
      const type=promotionCrystal(rank),available=g.crystals[type],unlocked=p.biomes.forest>=1;
      const readout=el('b','',''),chance=el('b','','');
      const slider=el('input','zx-range growth-range',[],{type:'range',min:promotionMin,max:promotionMax,step:1,value:amount,'aria-label':'投入晶石数量'});
      const submit=btn('','promote',()=>mutate('hero',{kind:'promote',hero,from:entry.form,to:branch,amount},outcome=>
        outcome.success?'进阶成功！'+heroName(hero)+'已升至'+rankNames[rank]+'。':
        outcome.form!==entry.form?'连续失败五次，已降至'+rankNames[rank-2]+'。':
        outcome.failures?'进阶失败，本阶已连续失败 '+outcome.failures+' 次。':'连续失败五次，保留一阶，失败次数已清零。'),false,'primary');
      function refresh(){
        readout.textContent=amount+' 颗'+crystalNames[type];chance.textContent='成功率 '+amount+'%';
        submit.textContent=!unlocked?'通关普通后开放':available<amount?'还差 '+(amount-available)+' 颗'+crystalNames[type]:'消耗 '+amount+' 颗，确认进阶';
        submit.disabled=!unlocked||available<amount;
      }
      slider.addEventListener('input',()=>{amount=Number(slider.value);refresh();});
      refresh();
      promotion=block(title('升至'+rankNames[rank]),options.length>1?
        row(...options.map(id=>btn(starterWords[id]+' · '+(id===17?'攻速':'移速'),'branch-'+id,()=>{branch=id;render('hero');},false,branch===id?'primary':''))):
        note(starterWords[entry.form]+'  →  '+starterWords[branch]),row(readout,chance),slider,
        row(...[20,50,100].map(n=>btn(n+' 颗','amount-'+n,()=>{slider.value=String(n);amount=n;refresh();}))),
        note('同阶连续失败 '+entry.failures+' / '+failureLimit+' 次。每次尝试都会消耗晶石。'+
          (rank===1?'一阶已是最低阶，五连败后清零。':'五连败会降回一阶。')),submit);
    }
    return [player,wallet,promotion];
  }
  function petPage(g){
    const equipped=equippedPets(g);
    const equip=(pet,active)=>mutate('pets',{kind:active?'unequip':'equip',pet:pet.id},()=>active?'已卸下'+pet.name+'。':'已携带'+pet.name+'，下局生效。');
    return [
      block(title('出战宠物'),...(equipped.length?equipped.map(id=>row(el('b','',petById(id).name),note(petById(id).bonus))):[note('未携带')]),
        note('已收集 '+g.pets.length+' / '+pets.length+' 只。首次结算新手试炼即可获得小伞。常规挑战最终首领的掉蛋概率为 '+Math.round(petEggChance*100)+'%，每局最多一枚。')),
      ...pets.map(pet=>{
        const owned=g.pets.includes(pet.id),active=equipped.includes(pet.id);
        return block(row(glyph(pet.name),el('div','growth-copy',[el('b','',pet.name),note('初级 · '+pet.bonus)]),
          btn(active?'卸下':owned?'携带':'未收集','equip-'+pet.id,()=>equip(pet,active),!owned,owned&&!active?'primary':'')),
          active?note('已携带 · 开局生效'):null);
      }),
    ];
  }
  return {open};
}
