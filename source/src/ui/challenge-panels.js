import {dockBack} from './navigation-back.js';
import {revealRewardPanel} from './milestone-feedback.js';
import {resultHeading} from './result-emblem.js';
import {h as assetUrl} from '../data/config.js';
import {upgradeQuality,upgradeStocks} from './choice-presentation.js';
import {paintCampPet,box,goldButton,label} from './camp-pages.js';
import {skillIcon} from './skill-art.js';
import {paintPet} from './pet-art.js';
import {petAttributes,petPortrait} from './pet-attributes.js';

const upgradeArt=name=>'assets/ui-paper/upgrade-'+name+'.webp';

export function ledgerSheet(el,content){
  const src='assets/ui-paper/result-ledger.webp';
  const backing=window.nativeUI
    ?el('img','result-ledger-art',[],{src,alt:'','data-ledger-frame':'true','aria-hidden':'true'})
    :el('span','result-ledger-art',[],{'aria-hidden':'true'});
  if(!window.nativeUI)backing.style.borderImage='url("'+src+'") 17% fill / 23px stretch';
  return el('div','result-ledger',[backing,content]);
}
export function paintCampAction(el,action,primary,compactWidth){
  const title=action.getAttribute('aria-label')||action.textContent;
  const w=compactWidth||140,h=compactWidth?29:36;
  const art=el('canvas','camp-action-ink',title,{width:w*2,height:(h+5)*2,'data-static':'true','aria-hidden':'true'});
  const c=art.getContext('2d');c.scale(2,2);
  goldButton(c,1,1,w-2,h,title,false,!primary);
  action.setAttribute('aria-label',title);
  action.dataset.paperSurface='flat';
  action.className='camp-painted-action'+(compactWidth?' camp-compact-action':'');
  action.replaceChildren(art);
}

// All challenge decisions use the same modal owner as combat input and the clock.
export function campDialogContent(el,title,detail,body,actions=[],kind='',resultArt){
  const footer=actions.length?el('footer','exp-footer',actions):null;
  for(const action of actions){
    action.dataset.paperSurface='camp-surface';
    if(action.tagName?.toLowerCase()==='button'){
      const primary=action.classList.contains('primary');action.className='exp-action'+(primary?' exp-main':'');
    }
    action.classList.add('exp-action');
  }
  if(kind==='exp-pet-result'||kind.includes('exp-pause')||(kind.includes('exp-outcome')&&!kind.includes('exp-revive'))||actions.some(b=>b.dataset.action==='end-confirm')){
    for(const action of actions)paintCampAction(el,action,action.classList.contains('exp-main'));
  }
  const titleArt=kind==='exp-pet-result'?'assets/ui-paper/pet-title.webp':
    kind.includes('exp-success')?'assets/ui-paper/challenge-success.webp':
    kind.includes('exp-reward')?'assets/ui-paper/reward-title.webp':kind==='exp-draft'?upgradeArt('title'):null;
  const result=kind.includes('exp-loss')||kind.includes('exp-final-win');
  const heading=result?resultHeading(el,title,kind.includes('exp-final-win'),resultArt):titleArt
    ?el('img','exp-heading',[],{src:titleArt,alt:title,role:'heading','aria-label':title})
    :el('canvas','exp-heading',[],{width:560,height:68,'data-static':'true','aria-label':title,role:'heading'});
  if(kind.includes('exp-pause')){
    const c=heading.getContext('2d');c.scale(2,2);
    box(c,63,3,154,29,12,'#473740','#b89263');
    box(c,77,11,4,13,1,'#ffd77c');box(c,84,11,4,13,1,'#ffd77c');
    label(c,title,148,18,19,'#fff0c9');
  }else if(!titleArt&&!result){
    const ctx=heading.getContext('2d');ctx.scale(2,2);ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 25px sans-serif';ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='#533c2e';ctx.strokeText(title,140,18);ctx.fillStyle='#ffda85';ctx.fillText(title,140,17);
    const half=Math.min(110,ctx.measureText(title).width/2+9);ctx.fillStyle='#d6b574';
    ctx.fillRect(120-half,17,18,2);ctx.fillRect(142+half,17,18,2);
  }
  const panel=el('section','exp-panel '+kind,[
    heading,detail?el('span','exp-sub',detail):null,...body,footer,
  ],{role:'dialog','aria-modal':'true','aria-label':title,'data-paper-surface':'flat'});
  for(const nested of panel.querySelectorAll('[data-paper-surface="profile-switch"],[data-paper-surface="trade-action"]'))nested.dataset.paperSurface='camp-surface';
  return panel;
}
export function challengePanel(el,run,title,detail,body,actions=[],kind=''){
  const back=actions.find(a=>['bag-close','pause-back'].includes(a.dataset.action));
  const wrap=run.ui.modal(campDialogContent(el,title,detail,body,actions.filter(a=>a!==back),kind));
  wrap.className='zx zx-modal-wrap exp-scrim';
  if(run.player?.dead)wrap.classList.add('zx-downed');
  if(back)dockBack(wrap,back,back.textContent);
  run.ui.root.classList.add('zx-showing-outcome');
  return wrap;
}
export function challengeSkillArt(el,id,src,name,side=20,cls='exp-skill-art'){
  const key=Number(id)===33 && name.includes('顶角撞击')?'horn':Number(id);
  return skillIcon(el,key,name,cls,side)??el('img',cls,[],{src,alt:name});
}
function pressDraftCard(card,amount){
  if(window.nativeUI){
    card._draftPress=amount;
    if(window.repaintRewardCard)window.repaintRewardCard(card);
    else window.invalidateUI?.();
  }else card.style.transform=amount?'translateY('+(3*amount)+'px) scale('+(1-.03*amount)+')':'none';
}
export function paintSaleAction(el,action,primary,compactWidth){
  paintCampAction(el,action,primary,compactWidth);
  action.addEventListener('pointerdown',()=>pressDraftCard(action,1));
  for(const event of ['pointerup','pointerleave','pointercancel']){
    action.addEventListener(event,()=>pressDraftCard(action,0));
  }
}
function playDraftChoice(card,frame,calm,finish){
  card.classList.add('exp-picked');
  const start=performance.now(),duration=calm?160:440;
  function draw(){
    if(!card.isConnected)return;
    const elapsed=performance.now()-start,t=Math.min(1,elapsed/duration);
    const strength=calm ? .65 : .25+.75*Math.sin(Math.PI*Math.min(1,t/.48)/2);
    const press=calm?0:Math.pow(1-Math.min(1,elapsed/125),2);
    if(window.nativeUI){
      if(frame._choiceLight!==strength||card._draftPress!==press){
        frame._choiceLight=strength;pressDraftCard(card,press);
      }
    }else{
      frame.style.filter='sepia('+strength*.45+') saturate('+(1+strength*.6)+') brightness('+(1+strength*.15)+') drop-shadow(0 0 '+(3+strength*6)+'px #ffcc64)';
      pressDraftCard(card,press);
    }
    if(t<1)requestAnimationFrame(draw);else finish();
  }
  draw();
}

function skillCard(el,api,run,offer,iconSize=76){
  const p=run.player;
  const desc=api.offer(run,offer),buff=!!offer.vit,move=p.moves[offer.slot];
  const level=buff?(p.vitamins.get(offer.vit)?.level??0)+1:offer.kind==='upMove'?move.level+1:offer.kind==='trainMove'?move.level:1;
  const tag=(buff?(run.tutorial?'维生素':'增益'):offer.kind==='upMove'?'招式强化':offer.kind==='trainMove'?'满级精修':'新招式')+' · Lv.'+level;
  const moveId=offer.id??move?.def.id;
  const art=buff?el('img','exp-skill-art',[],{src:api.vitaminIcon(offer.vit),alt:desc.title}):
    challengeSkillArt(el,moveId,api.moveIcon({type:desc.type}),desc.title,iconSize);
  const note=desc.lines.join('　').replace(/₽/g,'金币').replace(/维生素|BUFF/g,'增益').replace(/字形/g,'角色');
  return {title:desc.title,tag,art,note};
}
export function challengeSkillPicker(el,button,api,run,offers,choose){
  const rows=offers.map(offer=>{
    const {title,art,note}=skillCard(el,api,run,offer,36);
    const copy=el('span','exp-skill-copy',[el('b','',title),el('small','',note)]);
    return button([art,copy],()=>choose(offer),'exp-skill-choice',{
      'data-skill-choice':offer.id,'data-paper-surface':'camp-surface','aria-label':title+'，'+note
    });
  });
  const list=el('div','exp-bag-list exp-skill-list',rows.length?rows:'当前没有可选技能');
  const cancel=button('返回战斗',()=>choose(null),'',{'data-action':'skill-cancel'});
  return challengePanel(el,run,'选择技能','',[list],[cancel],'exp-skill-picker');
}
export function challengeDraft(el,button,api,run,offers,choose,quality,{items=false,blessing=false,success=false,detail,refresh:price,optional=false}={}){
  const replacing=!!run.ui.modalEl?.querySelector('.exp-draft');
  const p=run.player;
  let settling=false,wrap;
  const cards=offers.map((offer,i)=>{
    const item=items&&typeof offer==='string';
    const boon=blessing||offer.kind==='blessing';
    const {title,tag,art,note}=item?{
      title:api.itemName(offer),tag:'持有 ×'+(p.items.get(offer)||0),note:api.itemDetail(offer),
      art:el('img','exp-skill-art',[],{src:api.itemIcon(offer),alt:api.itemName(offer)})
    }:boon?{
      title:offer.label.replace(/^[+−-]?\d+(?:[.,]\d+)?%?\s*|\s*[+−-]\d+(?:[.,]\d+)?%?$/g,'')||'祝福',tag:'本局生效',note:offer.label,
      art:el('img','exp-skill-art',[],{src:api.blessingIcon(offer.mods?.[0]?.stat),alt:offer.label})
    }:skillCard(el,api,run,offer);
    const rarity=item?quality(api.itemRarity(offer)):boon?quality(offer.rarity):upgradeQuality(offer);
    const [,,band]=upgradeStocks[rarity.key];
    const stock=upgradeArt(rarity.key==='special'?'common':rarity.key);
    const frame=window.nativeUI
      ?el('img','exp-card-frame',[],{src:stock,alt:'','aria-hidden':true,'data-upgrade-frame':true})
      :el('span','exp-card-frame',[],{'aria-hidden':true});
    if(!window.nativeUI)frame.style.borderImage='url("'+stock+'") 100 10 11 fill / 130px 13px 14.3px stretch';
    // Keep the labels legible on the first frame, even on a slow image decode.
    if(window.nativeUI){
      frame.style.background='linear-gradient('+band+','+rarity.fill+')';
      frame.onload=()=>{frame.style.background='transparent';};
    }
    const name=el('b','exp-card-name',title);
    const badge=el('small','exp-grade',rarity.label);
    badge.style.color=band;badge.style.background=rarity.fill;
    const face=el('div','exp-art-well',[art]);
    const status=el('small','exp-tag',tag);
    status.style.color=band;
    const card=button([frame,name,badge,face,status,el('span','exp-effect',note)],()=>{
      if(settling)return;
      settling=true;
      for(const other of cards)if(other!==card)other.append(el('span','exp-choice-shade',[],{'aria-hidden':true}));
      playDraftChoice(card,frame,run.meta.profile.settings.reduceFlashes,()=>{if(run.ui.modalEl===wrap)choose(offer);});
    },'exp-card',{...(item?{'data-item-choice':offer}:{'data-offer':i}),'data-kind':item?'item':offer.kind,'data-quality':rarity.key,'data-paper-surface':'camp-surface','aria-label':title+'，'+tag+'，'+rarity.label+'，'+note});
    card.addEventListener('pointerdown',()=>{if(!settling)pressDraftCard(card,1);});
    for(const event of ['pointerup','pointerleave','pointercancel']){
      card.addEventListener(event,()=>{if(!settling)pressDraftCard(card,0);});
    }
    if(offer.kind==='newMove'){
      card.classList.add('exp-new-move');
      card.append(el('span','exp-new-label','新'),el('span','exp-new-tip','◆',{'aria-hidden':true}));
    }
    if(rarity.key==='legendary')card.append(el('span','exp-card-spark','✦',{'aria-hidden':true}));
    return card;
  });
  const actions=[];
  if(items&&price){
    const label=price.available?'刷新 · '+price.cost+' 金币':'暂无新道具';
    actions.push(button(label,()=>{
      if(settling)return;
      settling=true;if(!price.reroll())settling=false;
    },'exp-refresh',{'data-action':'refresh-cards','data-item-action':'reroll',
      'aria-label':label+(price.available&&run.gold<price.cost?' · 金币不足':''),'data-refresh-count':price.count,disabled:!price.available||run.gold<price.cost}));
  }else if(optional){
    actions.push(button('放弃拾取',()=>{if(!settling){settling=true;choose(null);}},'',{'data-item-action':'sell'}));
  }else if(!items&&!blessing){
    actions.push(button('刷新 · 剩余 '+run.rerolls+' 次',()=>{
      if(!settling){settling=true;choose(null,'reroll');}
    },'exp-refresh',{'data-action':'refresh-cards',disabled:run.rerolls<=0}));
  }
  const reward=items||blessing;
  detail??='Lv.'+p.level+(!items&&!blessing?' · 选择一项技能':' · 选择一项强化');
  const hand=el('div',offers.some(o=>o.kind==='newMove')?'exp-hand exp-has-new':'exp-hand',cards);
  const title=success?'挑战成功':reward?'通关奖励':'等级提升';
  wrap=challengePanel(el,run,title,detail,[hand],actions,success?'exp-draft exp-success':reward?'exp-draft exp-reward':'exp-draft');
  wrap.append(el('div','exp-purse',[
    el('img','exp-coin',[],{src:assetUrl('ui/icons/coin.png'),alt:''}),
    el('b','',String(run.gold))
  ],{'aria-label':'金币 '+run.gold}));
  if(success&&run.clearCelebratedAt!==run.stage){
    run.clearCelebratedAt=run.stage;
    revealRewardPanel(wrap,'clear',run.meta.profile.settings.reduceFlashes);
  }
  wrap.dataset.choice=items?'showItemChoice':blessing?'showBlessing':'showLevelUp';
  if(success)wrap.dataset.phase='clear';
  window.animateDraft?.(wrap,success||replacing);
  // Native DOM images are normally requested on first paint. Begin decoding
  // these visible cards as soon as the modal is attached, before the animation.
  for(const image of wrap.querySelectorAll('img'))image._loadImage?.();
  return wrap;
}
// Use the camp's portrait and attributes for both discovery and capture.
export function petEncounterPanel(el,button,run,pet,egg){
  let panel;
  const confirm=button(run.survival.boss?'查看结算':'继续挑战',()=>{
    if(!run.disposed&&run.ui.modalEl===panel)run.resume();
  },'primary',{'data-action':'pet-obtained-confirm'});
  if(egg.feed){
    const receipt=el('div','pet-stats',el('div','pet-stat-line',[
      el('span','','金蛋转化'),el('b','','灵露 +'+egg.feed)
    ]));
    panel=challengePanel(el,run,'金蛋转化','图鉴已集齐',[receipt],[confirm],'exp-egg-feed');
    return panel;
  }
  panel=challengePanel(el,run,'获得宠物','',petRevealBody(el,pet),[confirm],'exp-pet-result');
  revealRewardPanel(panel,'pet',run.meta.profile.settings.reduceFlashes);
  return panel;
}
function petIllustration(el,pet,size,inventory=false){
  const {cell,color}=petPortrait(pet);
  const art=el('canvas',inventory?'pet-item-icon':'pet-reveal-actor',[],{
    width:size*2,height:size*2,'data-static':'true','aria-label':pet.name
  });
  const c=art.getContext('2d');c.scale(2,2);
  function draw(){
    c.clearRect(0,0,size,size);
    if(inventory){
      box(c,1,1,size-2,size-2,8,'#4b3940',color);
      box(c,3,3,size-6,size-6,6,color);
    }
    const inset=inventory?4:0;
    if(cell>=0)paintCampPet(cell,inset,inset,size-2*inset,c,draw);
    else paintPet(c,pet,inset,inset,size-2*inset,draw);
    window.invalidateUI?.();
  }
  draw();return art;
}
export function petRevealStage(el,pet){
  return el('div','pet-reveal-stage',[
    el('img','pet-reveal-light',[],{src:'assets/ui-paper/pet-reveal.webp',alt:''}),
    petIllustration(el,pet,96)
  ]);
}
export function petRevealBody(el,pet){
  const identity=el('div','pet-reveal-identity',[petIllustration(el,pet,48,true),el('b','',pet.name)]);
  const card=ledgerSheet(el,el('div','pet-reveal-content',[identity,petAttributes(el,pet,false,false)]));
  return [petRevealStage(el,pet),el('span','exp-sub','已收入宠物栏'),card];
}
export function challengeControlIcon(el,kind){
  if(kind==='pause')
    return el('span','battle-pause-icon',[el('i'),el('i')],{'aria-hidden':'true'});
  const art=el('canvas','exp-bag-icon',[],{width:72,height:72,'data-static':true,'aria-hidden':true});
  const c=art.getContext('2d');c.scale(2,2);
  box(c,3,3,30,30,11,'#503e35','#bc985f');
  box(c,14,6,8,7,3,'#a77842','#372c29');box(c,9,10,18,18,5,'#bb8050','#332b2c');
  box(c,9,10,18,9,4,'#edbf72','#543d30');box(c,15,16,6,6,2,'#ffe19a','#754b2f');
  box(c,12,23,12,2,1,'#805332');return art;
}
export function challengeBag(el,button,run,entries){
  if(run.state!=='play'||run.ui.hasModal())return;
  run.state='paused';
  const items=entries().filter(x=>!x.move&&!x.vitamin);
  const list=el('div','exp-bag-list',items.length?items.map(it=>el('div','exp-bag-row',[
    el('img','exp-item-icon',[],{src:it.src,alt:it.name}),el('b','',it.name),el('span','','×'+it.count)
  ])):[challengeControlIcon(el,'bag'),el('b','','背包还是空的'),el('small','','小关挑战成功后，可以从三张卡里选一件道具。')]);
  if(!items.length)list.classList.add('exp-empty');
  challengePanel(el,run,'本局背包',items.length?'已获得 '+items.length+' 种道具':'',[list],
    [button('返回战斗',()=>run.resume(),'primary',{'data-action':'bag-close'})],'exp-bag');
}
