import {showTalentPath} from './camp-talent-page.js';
import {talentCompletion} from '../data/talent-rules.js';
import {bestiaryEntry,showBestiary} from './camp-bestiary.js';
import {oniAttackDescription,spiritBurstDescription} from '../data/starter-characters.js';
import {oniSlamDescription} from '../actors/small-oni-slam.js';
import {currencyLine,currencyReceipt} from './camp-currency.js';
import {rankOf,campPet,petInventory,campEquipped,petCap,petCost,saleValue} from '../data/camp-progress.js';
import {crystalNames,maxHeroRank} from '../data/companion-progress.js';
import {monsterForSpecies} from '../data/monster-roster.js';
import {paintSaleAction} from './challenge-panels.js';
import {paintPet,paintGoldEgg} from './pet-art.js';
import {petAttributes,petPortrait} from './pet-attributes.js';
import {formMove} from '../combat/skills.js';
import {campSheet,campPage,campArrow,campActionButton,place,box,label,goldButton,shopMoves,paintPetDen} from './camp-pages.js';
import {paintForm,formStrip} from './camp-forms.js';
import {attributeText,attributeValue} from './battle-attributes.js';
import {skillIcon,shopSkillKey} from './skill-art.js';

const rankLabels=['一阶','二阶','三阶'];
const ink='#40353b',cream='#fff0cf',paper='#f7efdf',dark='#493c4e',gold='#ffd16b';
// Reference values at half radius. Each axis keeps its scale across heroes and upgrades.
const radarAxes=[
  ['maxHp','生命',100],['physical','物攻',1],['armor','护甲',9],
  ['moveSpeed','移速',1],['attackSpeed','攻速',1],['special','特攻',1],
];
function roleRadar(stats,centerX,centerY){
  const radius=35;
  const axes=radarAxes.map(([key,title,reference],i)=>{
    const angle=i*Math.PI/3-Math.PI/2,dx=Math.cos(angle),dy=Math.sin(angle);
    const value=attributeValue(stats,key),magnitude=Math.max(0,value);
    const distance=radius*magnitude/(magnitude+reference);
    return {dx,dy,x:centerX+dx*distance,y:centerY+dy*distance,text:title+' '+attributeText(key,value)};
  });
  return c=>{
    c.save();
    c.lineWidth=1;c.strokeStyle='rgba(231,213,231,.43)';
    for(const fraction of [1/3,2/3,1]){
      c.beginPath();
      axes.forEach(({dx,dy},i)=>{
        const x=centerX+dx*radius*fraction,y=centerY+dy*radius*fraction;
        if(i)c.lineTo(x,y);else c.moveTo(x,y);
      });
      c.closePath();c.stroke();
    }
    c.beginPath();
    for(const {dx,dy} of axes){c.moveTo(centerX,centerY);c.lineTo(centerX+dx*radius,centerY+dy*radius);}
    c.stroke();
    c.beginPath();
    axes.forEach(({x,y},i)=>{if(i)c.lineTo(x,y);else c.moveTo(x,y);});
    c.closePath();c.fillStyle='rgba(214,153,245,.52)';c.fill();
    c.lineWidth=2;c.strokeStyle='#e0b1f2';c.stroke();
    axes.forEach(({dx,dy,x,y,text},i)=>{
      c.fillStyle='#f5deff';c.beginPath();c.arc(x,y,2.7,0,Math.PI*2);c.fill();
      const align=i===0||i===3?'center':dx>0?'left':'right';
      label(c,text,centerX+dx*(radius+6),centerY+dy*(radius+9),11.5,'#fff2dc',align);
    });
    c.restore();
  };
}
function form(v,id,rank,x,y,size){
  let strip;
  formStrip(id,rank).then(image=>{strip=image;v.refresh();}).catch(()=>{});
  v.paint(()=>{if(strip)paintForm(v.ctx,strip,rank,performance.now(),x,y,size);});
}
function animate(v,app){
  let last=0;
  function frame(now){
    if(!v.root.isConnected||app.screen!==v.root)return;
    if(now-last>95){last=now;v.refresh();}
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}
function paintRankHall(c,hall,width,height){
  c.fillStyle='#382d42';c.fillRect(0,0,width,height);
  if(hall){
    const scale=Math.max(width/hall.width,height/hall.height),sw=width/scale,sh=height/scale;
    c.drawImage(hall,(hall.width-sw)/2,(hall.height-sh)/2,sw,sh,0,0,width,height);
  }
  const shade=c.createLinearGradient(0,0,width,0);
  shade.addColorStop(0,'rgba(35,24,45,.18)');shade.addColorStop(.38,'rgba(35,24,45,.32)');
  shade.addColorStop(.60,'rgba(35,24,45,.87)');shade.addColorStop(1,'rgba(35,24,45,.94)');
  c.fillStyle=shade;c.fillRect(0,0,width,height);
  const footHeight=Math.min(height,92*width/360),foot=c.createLinearGradient(0,height-footHeight,0,height);
  foot.addColorStop(0,'rgba(41,29,46,0)');foot.addColorStop(.68,'rgba(41,29,46,.94)');foot.addColorStop(1,'#291d2e');
  c.fillStyle=foot;c.fillRect(0,height-footHeight,width,footHeight);
}
export function campGrowthPages({app,screen,el,profile,settings,nav,home,mutate,confirm,confirmTalents,startingStats}){
  let hero=4,petId;
  function page(name){
    const root=screen(name,'','',[]),v=campPage(root,el,app,name);root.style.background=paper;
    return v;
  }
  function rankPage(){
    const p=profile(),owned=p.league;
    if(!owned.includes(hero))hero=owned[0];
    const rank=rankOf(p,hero),name=monsterForSpecies(hero).name;
    const ranks=rankLabels.slice(0,maxHeroRank(hero)),maxRank=ranks.length;
    const v=page('role'),{ctx:c,h,paint,hit}=v;
    const head=Math.max(260,Math.min(314,Math.round(h*.47))),listTop=head+29;
    const nameY=70,arrowY=nameY,bodyY=(95+head-58)/2;
    const buttonY=head-49,size=Math.min(143,head-151);
    const radarY=Math.min(bodyY+9,buttonY-56);
    const progress=talentCompletion(p,hero),drawRadar=roleRadar(startingStats(hero),250,radarY);
    const moves=shopMoves[hero]??[];
    v.canvas.dataset.backdropTop=String(head/h);
    v.canvas._paintCampBackdrop=paintRankHall;
    paint(()=>{
      const hall=campSheet('assets/ui-paper/rank-hall.webp',v.refresh);
      if(window.nativeUI)v.canvas._campBackdrop=hall;
      else paintRankHall(c,hall,v.w,head);
      label(c,name+' · '+ranks[rank-1],180,nameY,20,cream);
      campArrow(c,19,arrowY,-1,owned.length>1);campArrow(c,341,arrowY,1,owned.length>1);
      if(maxRank>1){
        label(c,'天赋 '+progress+'%',21,buttonY+10,14,cream,'left');
        box(c,21,buttonY+25,128,5,2.5,'#645261');
        if(progress>0)box(c,21,buttonY+25,128*progress/100,5,2.5,gold);
        goldButton(c,180,buttonY,158,36,'天赋进阶');
      }
      label(c,'开局数值',250,radarY-60,12,'#efd0a4');
      drawRadar(c);
      box(c,0,head,360,29,0,'#635460');label(c,'角色技能',16,head+15,15,cream,'left');
    });
    form(v,hero,rank,83-size/2,bodyY-size/2,size);
    for(const [i,x] of [[-1,0],[1,314]])if(owned.length>1)hit('role-'+i,'切换角色',x,arrowY-18,46,38,()=>{
      hero=owned[(owned.indexOf(hero)+i+owned.length)%owned.length];rankPage();
    });
    if(maxRank>1)hit('promotion','天赋进阶',178,buttonY-2,162,42,()=>openTalent());
    bestiaryEntry(v,()=>showBestiary(page('bestiary'),el,profile(),rankPage));
    const scroller=el('section','camp-role-skills',[]);
    place(scroller,0,listTop/h*100,100,(h-74-listTop)/h*100);v.root.append(scroller);
    for(const [move,title] of [...moves.slice(-1),...moves.slice(0,-1)]){
      const row=el('div','camp-skill-line',[]),symbol=skillIcon(el,shopSkillKey(hero,move),title,'camp-skill-icon',32);
      const description=move==='hop'?oniAttackDescription:move?formMove(move,hero)?.desc:
        hero===107?oniSlamDescription:(hero===4?spiritBurstDescription:'召出多道旋风，持续卷击附近的敌人。');
      const heading=el('div','camp-skill-heading',[el('b','',title)]);
      if(hero===107 || !move)heading.append(el('small','',!move?'大招':move==='hop'?'普攻':'升级可选'));
      row.append(symbol,el('div','camp-skill-copy',[heading,el('span','camp-skill-description',(description||'').replace(/字形/g,'角色'))]));scroller.append(row);
    }
    v.top(p,()=>settings(rankPage),Object.keys(crystalNames));v.nav(nav());
    v.refresh();animate(v,app);
  }
  function openTalent(section,node,view){
    showTalentPath(page('talents'),profile(),hero,section,node,rankPage,openTalent,mutate,app,confirmTalents,view);
  }
  let multi=false;
  const marked=new Set();
  function petsPage(){
    const p=profile(),g=p.growth,v=page('pets'),{ctx:c,h,paint,hit}=v;
    const equippedIds=campEquipped(p),list=petInventory(p).map(id=>campPet(p,id)).filter(Boolean);
    const pet=list.find(it=>it.id===petId)||list.find(it=>it.id===equippedIds[0])||list[0];
    petId=pet?.id;
    const equippedPet=equippedIds.includes(petId);
    const equipTitle=equippedPet?'卸下':'装备';
    const atCap=pet&&pet.level>=petCap,cost=pet?petCost(pet.level):0;
    const canUpgrade=pet&&!atCap&&(p.campPets?.feed||0)>=cost;
    const rowHeight=86*v.w/(window.entryViewport?.().w||window.innerWidth);
    const barHeight=42,detailHeight=153;
    const head=Math.max(116,Math.min(169,h-78-rowHeight-barHeight-detailHeight));
    const split=pet&&!multi?head+detailHeight:head;
    const actionsY=split-49,gridTop=split+barHeight+6;
    const emptyPanelHeight=124,emptyPanelTop=(gridTop+h-74-emptyPanelHeight)/2;
    const challengeY=emptyPanelTop+71;
    const gain=list.reduce((sum,it)=>sum+(marked.has(it.id)?saleValue(it.level):0),0);
    paint(()=>{
      box(c,0,0,360,h-62,0,'#392e38');
      paintPetDen(v,head,split,barHeight,multi?h-129:h-62);
      if(!pet||multi){
        label(c,multi?'批量出售':'宠物小屋',208,head*.49,20,cream,'left');
        if(multi){
          label(c,'选择未装备的宠物',209,head*.49+29,13,'#f3dfc8','left');
          label(c,'出售可获得灵露',209,head*.49+49,13,'#f3dfc8','left');
        }
      }else{
        const {cell,color,quality}=petPortrait(pet);
        const size=Math.min(112,head-32),x=146-size/2,y=head-size-15,nameY=Math.max(56,head*.41);
        if(cell>=0)v.petArt(cell,x,y,size);else paintPet(c,pet,x,y,size,v.refresh);
        label(c,pet.name,218,nameY,21,cream,'left');
        box(c,218,nameY+19,43,19,9,color);label(c,quality||pet.trait,240,nameY+29,12,ink);
        label(c,'Lv.'+pet.level+' / '+petCap,268,nameY+29,13,cream,'left');
        label(c,equippedPet?'已装备':'未装备',219,nameY+52,13,equippedPet?gold:'#e5d5dd','left');
        const fill=c.createLinearGradient(0,head,0,split);fill.addColorStop(0,'#fff2da');fill.addColorStop(1,'#f5e4c7');
        box(c,1,head,358,split-head-3,12,fill,'#c49f77');
        box(c,17,head+37,326,1,0,'#e0c8a8');box(c,17,head+72,326,1,0,'#e0c8a8');
        label(c,'出战 '+equippedIds.length+'/'+g.petSlots+' · 下局生效',95,actionsY-14,12,'#795e45');
        goldButton(c,17,actionsY,155,34,equipTitle,false,true);
        if(canUpgrade)goldButton(c,188,actionsY,155,34,'升级');
        else{
          box(c,188,actionsY+2,155,34,11,'#a48d70');
          box(c,188,actionsY,155,34,11,'#ddcfb7','#b9a890');
          label(c,atCap?'已满级':'升级',266,actionsY+17,15,'#766957');
        }
        if(!atCap)currencyLine(c,'feed',cost,canUpgrade?'':'灵露不足',266,actionsY-14,13,canUpgrade?'#695544':'#925331');
      }
      if(!pet){
        label(c,'我的宠物　0 只',16,split+barHeight/2,15,cream,'left');
        box(c,14,emptyPanelTop,332,emptyPanelHeight,12,paper,'#c6aa83');
        paintGoldEgg(c,146,head-34,60);
        label(c,'寻找第一枚金蛋',180,emptyPanelTop+24,21,ink);
        label(c,'也可以在商店中购买小伞。',180,emptyPanelTop+49,12,'#865519');
        campActionButton(c,challengeY,'前往挑战');return;
      }
      label(c,'我的宠物　'+list.length+' 只',16,split+barHeight/2,15,cream,'left');
      if(multi){
        box(c,0,h-129,360,55,0,'#ebdfcd');
        label(c,'已选 '+marked.size+' 只',17,h-113,13,ink,'left');
        currencyLine(c,'feed','+'+gain,'预计获得',17,h-92,13,'#675646','left');
        if(marked.size)goldButton(c,203,h-121,140,33,'出售');
        else{box(c,203,h-121,140,33,9,'#d9cfbf');label(c,'出售',273,h-104,15,'#796b60');}
      }
    });
    if(!pet){
      hit('pets-challenge','前往挑战',103,challengeY-3,154,44,home);
    }else if(!multi){
      const scroll=el('div','pet-detail-scroll',petAttributes(el,pet,true,false));
      place(scroll,5,(head+2)/h*100,90,71/h*100);v.root.append(scroll);
      hit('pet-equip',equipTitle,17,actionsY-2,155,39,async()=>{
        await mutate({kind:equippedPet?'unequip':'equip',pet:pet.id});
        if(app.screen===v.root)petsPage();
      });
      if(canUpgrade)hit('pet-upgrade','升级',188,actionsY-2,155,39,async()=>{
        const result=await mutate({kind:'upgrade-pet',pet:pet.id,level:pet.level});
        if(app.screen===v.root){petsPage();app.notice('宠物升至 Lv.'+result.level);}
      });
    }
    if(pet){
      const width=80,height=44,rightInset=12;
      const toggle=hit('pet-multi',multi?'取消多选':'批量出售',v.w-rightInset-width,split+(barHeight-height)/2,width,height,()=>{multi=!multi;marked.clear();petsPage();});
      Object.assign(toggle.style,{display:'flex',alignItems:'center',justifyContent:'center'});
      paintSaleAction(el,toggle,false,width);
    }
    if(multi&&marked.size)hit('pet-sell','出售选中宠物',201,h-124,144,41,()=>{
      const ids=[...marked];
      const names=list.filter(it=>marked.has(it.id)).map(it=>it.name).join('、');
      confirm('出售宠物',[el('span','',names),currencyReceipt('出售 '+ids.length+' 只，获得',[['feed','+'+gain]])],async()=>{
        const result=await mutate({kind:'sell-pets',ids});
        if(app.screen===v.root){multi=false;marked.clear();petsPage();app.notice('获得 '+result.gain+' 灵露');}
      });
    });
    if(list.length){
      const grid=el('div','camp-roster',[]);place(grid,0,gridTop/h*100,100,(h-(multi?131:74)-gridTop)/h*100);v.root.append(grid);
      for(const it of list){
        const {cell,color,quality}=petPortrait(it),carried=equippedIds.includes(it.id);
        const active=multi?marked.has(it.id):it.id===petId;
        const caption=[it.name,quality,'Lv.'+it.level,carried?'已装备':''].filter(Boolean).join('，');
        const btn=el('button','camp-pet-card',[],{'data-pet':it.id,'aria-pressed':String(active),'aria-label':caption});
        const card=el('canvas','',[]);card.width=144;card.height=150;card.style.width='72px';card.style.height='75px';
        const draw=()=>{const cc=card.getContext('2d');cc.setTransform(2,0,0,2,0,0);cc.clearRect(0,0,72,75);
          box(cc,1,2,70,72,9,active?'#ffe292':'#44373c',active?'#b7792b':'#354b48');
          box(cc,4,5,64,65,7,color,active?'#8c5d1f':'#c9bda6');
          if(cell>=0)v.petArt(cell,11,6,50,cc,draw);else paintPet(cc,it,10,4,52,draw);
          box(cc,6,54,60,16,5,'rgba(53,39,48,.76)');label(cc,'Lv.'+it.level,36,62,12,cream);
          if(carried){box(cc,3,3,29,14,4,'#51434b');label(cc,'装备',17,10,10,cream);}
          if(multi&&!carried){
            box(cc,52,5,14,14,4,active?'#ffd26a':'#f2e7d6','#79664f');
            if(active)label(cc,'✓',59,12,13,ink);
          }
          window.invalidateUI?.();};
        draw();btn.append(card);grid.append(btn);
        btn.addEventListener('click',()=>{
          if(multi){
            if(carried)return app.notice('请先卸下这只宠物');
            if(marked.has(it.id))marked.delete(it.id);else marked.add(it.id);
          }else petId=it.id;
          const scroll=grid.scrollTop;
          petsPage();
          const next=app.screen.querySelector('.camp-roster');
          if(next)next.scrollTop=scroll;
        });
      }
    }
    v.top(p,()=>settings(petsPage),['feed']);v.nav(nav());v.refresh();
  }
  return {rank:(id=hero)=>{hero=id;rankPage();},pets:()=>{multi=false;marked.clear();petsPage();}};
}
