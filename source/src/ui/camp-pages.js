import {backBounds,drawBackFace} from './navigation-back.js';
import {currencyIcon,currencyNames} from './camp-currency.js';
import {paintPet} from './pet-art.js';
import {campTasks,rankOf,campPet,shopPetPrice,petSpecialNames,dailyPetLimit,remainingPetBuys} from '../data/camp-progress.js';
import {heroOffers,pets} from '../data/companion-progress.js';
import {maxUnlockedTier} from '../data/lite-rules.js';
import {monsterForSpecies,monsterRoster,bichipo} from '../data/monster-roster.js';
import {formStrip,grayscaleFrame} from './camp-forms.js';
import {campHeroSize,oniFormBaseline,oniFormScale,shopBillboardRatio,shopFloorRatio} from './camp-framing.js';
import {starterSpecies,oniAttackName,spiritBurstName} from '../data/starter-characters.js';
import {oniChargeName} from '../actors/small-oni-charge.js';
import {loveHopName} from '../actors/small-oni-love.js';
import {oniRollName} from '../actors/small-oni-roll.js';
import {oniSlamName} from '../actors/small-oni-slam.js';
import {drawSkillIcon,shopSkillKey} from './skill-art.js';
import {prepareUltimateArt} from './ultimate-reference-art.js';
import {campPortalLayout} from './camp-magic.js';

// Unreleased characters have portraits only. Never pass them to BattleRun or the roster of playable heroes.
export const shopHeroes=Object.freeze([...starterSpecies,bichipo.id]);
export const shopMoves={
  107:[['hop',oniAttackName],[33,oniChargeName],[49002,loveHopName],[49003,oniRollName],[0,oniSlamName]],
  4:[[52,'火点拍'],[83,'火焰漩涡'],[126,'大字爆炎'],[517,'炼狱'],[488,'烈焰狂奔'],[0,spiritBurstName]],
  16:[[98,'电光一闪'],[33,'撞击'],[17,'翅膀攻击'],[403,'空气斩'],[332,'羽毛舞'],[49001,'起风'],[0,'阵风']]
};
const portraits='assets/glyphs/monster-portraits.webp';
// Visible bounds in each 192px portrait cell, excluding transparent margins.
const rosterPortraitRects=[[0,3,134,161],[34,6,110,123],[2,0,117,152],[2,0,189,188]];
export {sheet as campSheet};
const bitmaps=new Map();
function sheet(src,refresh){
  let entry=bitmaps.get(src);
  if(!entry){
    const image=new Image();entry={image,waiting:new Set()};bitmaps.set(src,entry);
    image.onload=()=>{entry.ready=true;for(const draw of entry.waiting)draw();entry.waiting.clear();window.invalidateUI?.();};
    image.onerror=()=>{entry.waiting.clear();bitmaps.delete(src);};
    image.src=src;
  }
  if(!entry.ready){entry.waiting.add(refresh);return;}
  return entry.image;
}
const ink='#392c33',cream='#fff2d5',brown='#493d44',gold='#ffca56';
export function box(ctx,x,y,w,h,r,fill,stroke){
  ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(r,h/2,w/2));ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.lineWidth=1.5;ctx.strokeStyle=stroke;ctx.stroke();}
}
export function label(ctx,value,x,y,size,color=cream,align='center'){
  ctx.font='bold '+size+'px sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(String(value),x,y);
}
export function paintCampPet(index,x,y,size,target,redraw){
    const image=sheet(portraits,redraw);if(!image)return;
    const [sx,sy,sw,sh]=rosterPortraitRects[index]||[7,18,177,155],scale=size/Math.max(sw,sh);
    target.drawImage(image,index*192+sx,sy,sw,sh,x+(size-sw*scale)/2,y+(size-sh*scale)/2,sw*scale,sh*scale);
  }
export function place(node,x,y,w,h){
  Object.assign(node.style,{position:'absolute',left:(x*window.innerWidth/100)+'px',top:y+'%',width:(w*window.innerWidth/100)+'px',height:h+'%',maxWidth:'none',margin:'0',padding:'0',border:'0',background:'transparent'});
  return node;
}
export function campArrow(ctx,x,y,direction,enabled){
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
  ctx.moveTo(x-direction*3,y-7);ctx.lineTo(x+direction*4,y);ctx.lineTo(x-direction*3,y+7);
  ctx.lineWidth=7;ctx.strokeStyle='#604833';ctx.stroke();
  ctx.lineWidth=4;ctx.strokeStyle=enabled?cream:'#93838f';ctx.stroke();ctx.restore();
}
export function campBack(v,key,back){
  const {left,bottom,width,height}=backBounds,y=v.h-bottom-height;
  v.paint(()=>drawBackFace(v.ctx,left,y));
  v.hit(key,'返回角色',left,y,width,height,back);
}
export function campActionButton(ctx,y,title){goldButton(ctx,105,y,150,37,title);}
function selection(ctx,x,y,size){
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  for(const [cx,cy,dx,dy] of [[x,y,1,1],[x+size,y,-1,1],[x,y+size,1,-1],[x+size,y+size,-1,-1]]){
    ctx.beginPath();ctx.moveTo(cx+dx*8,cy);ctx.quadraticCurveTo(cx,cy,cx,cy+dy*8);
    ctx.lineWidth=5;ctx.strokeStyle='#65452f';ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle='#ffdc64';ctx.stroke();
  }
  ctx.restore();
}
export function goldButton(ctx,x,y,w,h,title,large=false,secondary=false){
  box(ctx,x,y+3,w,h,large?14:12,'#694931','#50392b');
  const fill=ctx.createLinearGradient(x,y,x,y+h);fill.addColorStop(0,secondary?'#fff3d8':'#ffdd78');fill.addColorStop(.45,secondary?'#f3e2bb':'#ffcf52');fill.addColorStop(1,secondary?'#e0c698':'#f5b93c');
  box(ctx,x,y,w,h,large?14:12,fill,'#624533');
  ctx.beginPath();ctx.roundRect(x+2,y+2,w-4,h-4,large?12:10);ctx.lineWidth=1;ctx.strokeStyle='#ffe9a4';ctx.stroke();
  if(large)label(ctx,title,x+w/2,y+h/2+3,29,'#c28134');
  label(ctx,title,x+w/2,y+h/2+1,large?29:15,large?'#fff9e4':'#634321');
}
function lock(ctx,x,y){
  ctx.lineWidth=1.8;ctx.strokeStyle=cream;ctx.beginPath();ctx.arc(x,y-2,3,Math.PI,0);ctx.stroke();
  box(ctx,x-4.5,y-2,9,8,2,cream,'#6a584b');ctx.fillStyle='#685647';ctx.fillRect(x-1,y,2,3);
}
// The native compositor and hit boxes share a 360-unit safe-area width.
export function campPage(root,el,app,page){
  root.querySelector('.zx-body')?.remove();
  root.dataset.paperSurface='flat';Object.assign(root.style,{padding:'0',margin:'0',width:'100%',maxWidth:'none'});root.style.background='transparent';
  const safe=window.entryViewport?.();
  const w=360,h=360*(safe?.h||window.innerHeight)/(safe?.w||window.innerWidth);
  const canvas=place(el('canvas','camp-art',[],{'aria-hidden':true,'data-static':true}),0,0,100,100);
  canvas.dataset.campPage=page;canvas.width=720;canvas.height=Math.round(h*2);canvas.style.pointerEvents='none';canvas.style.objectFit='fill';root.append(canvas);
  const ctx=canvas.getContext('2d'),draws=[];
  function refresh(){
    if(!root.isConnected)return;
    ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h);
    for(const fn of draws)fn(ctx);
    window.invalidateUI?.();
  }
  function paint(fn){draws.push(fn);}
  function hit(key,title,x,y,width,height,action,attrs={}){
    const node=place(el('button','camp-hit',[],{type:'button','aria-label':title,'data-action':key,'data-paper-surface':'flat',...attrs}),x/w*100,y/h*100,width/w*100,height/h*100);
    node.addEventListener('click',async()=>{
      if(node._busy)return;node._busy=true;
      try{await action();}catch(err){app.notice(err.message||String(err));}finally{node._busy=false;}
    });
    root.append(node);return node;
  }
  function top(p,settings,resources=[]){
    const counts=[['dust',p.stardust||0],...resources.map(key=>[key,key==='feed'?p.campPets?.feed||0:p.growth.crystals[key]||0])];
    let left=46;
    const dustStar={x:left+13,y:23,amount:p.stardust||0};
    paint(()=>{box(ctx,10,8,30,29,14,'rgba(51,43,44,.90)');label(ctx,'⚙',25,23,20);});
    hit('settings','设置',6,2,38,42,settings);
    for(const [key,count] of counts){
      ctx.font='bold 13px sans-serif';
      const text=count>=100000?(count/10000).toFixed(1)+'万':String(count);
      const x=left,width=Math.ceil(ctx.measureText(text).width)+33;left+=width+4;
      paint(()=>{
        const shown=key==='dust'?(page==='lab'?app.meta.profile.stardust:dustStar.amount):count;
        const balance=shown>=100000?(shown/10000).toFixed(1)+'万':String(shown);
        ctx.font='bold 13px sans-serif';
        box(ctx,x,8,key==='dust'?Math.ceil(ctx.measureText(balance).width)+33:width,29,14,'rgba(51,43,44,.90)');
        if(key==='dust')label(ctx,'✦',dustStar.x,dustStar.y,19,gold);
        else currencyIcon(ctx,key,x+4,13,19);
        label(ctx,balance,x+25,23,13,cream,'left');
      });
      if(key!=='dust')hit('balance-'+key,currencyNames[key]+' '+count,x,8,width,29,()=>app.notice(currencyNames[key]+'　'+count));
    }
    return dustStar;
  }
  function nav(open,behindModal=false){
    const y=h-62,padding=12;
    canvas.dataset.dockTop=String(y/h);
    // A scrollable list has its own compositor layer. Paint the entire tab face
    // above it, including the part that rises above the bar.
    let target=ctx;
    if(!behindModal){
      const layer=place(el('canvas','camp-nav-art',[],{'aria-hidden':true,'data-static':true}),0,(y-padding)/h*100,100,(62+padding)/h*100);
      layer.width=w*2;layer.height=(62+padding)*2;layer.style.objectFit='fill';layer.style.pointerEvents='none';
      root.append(layer);target=layer.getContext('2d');
    }
    const tabs=[['shop','商店'],['role','进阶'],['home','挑战'],['pets','宠物'],['lab','研究所']];
    paint(()=>{
      if(!behindModal){target.setTransform(2,0,0,2,0,2*(padding-y));target.clearRect(0,y-padding,w,62+padding);}
      box(target,0,y,w,62,0,'#3d3549');
      tabs.forEach(([key,name],i)=>{
        const x=36+i*72,on=key===page,size=on?38:30,top=y+(on?-10:0),height=on?60:53;
        box(target,x-32,top+3,64,height,5,'#282331');
        const fill=target.createLinearGradient(0,top,0,top+height);
        fill.addColorStop(0,on?'#e0ead2':'#817b88');fill.addColorStop(1,on?'#80ad9f':'#5a5663');
        target.beginPath();target.moveTo(x-27,top);target.lineTo(x+23,top);target.lineTo(x+32,top+9);
        target.lineTo(x+32,top+height-5);target.quadraticCurveTo(x+32,top+height,x+27,top+height);
        target.lineTo(x-27,top+height);target.quadraticCurveTo(x-32,top+height,x-32,top+height-5);
        target.lineTo(x-32,top+5);target.quadraticCurveTo(x-32,top,x-27,top);target.closePath();
        target.fillStyle=fill;target.fill();target.lineWidth=1.5;target.strokeStyle=on?'#dbe8cf':'#8d8594';target.stroke();
        target.beginPath();target.moveTo(x+23,top+1);target.lineTo(x+23,top+9);target.lineTo(x+31,top+9);
        target.strokeStyle=on?'#6f958c':'#55505e';target.lineWidth=1;target.stroke();
        const iy=top+3;
        if(key==='role')petArt(0,x-size/2,iy,size,target);
        else{const image=sheet('assets/ui-paper/camp-nav-'+(key==='home'?'challenge':key)+'.png',refresh);
          if(image)target.drawImage(image,x-size/2,iy,size,size);}
        label(target,name,x,top+height-11,11.5,on?'#243c37':cream);
      });
    });
    tabs.forEach(([key,name],i)=>{const rise=key===page?padding:0;
      hit(key==='shop'?'collect':key,name,72*i,y-rise,72,62+rise,open[key],{'data-nav-tab':key,'aria-current':key===page?'page':'false'});
    });
  }
  function petArt(index,x,y,size,target=ctx,redraw=refresh){
    paintCampPet(index,x,y,size,target,redraw);
  }

  return {root,paint,hit,refresh,petArt,top,nav,w,h,ctx,canvas};
}
export function campHome(v,{profile:p,tier,settings,open,start,cycle,chooseTier,tierLabel,task}){
  const {h,ctx,paint,hit}=v,taskIndex=p.expeditionTasks||0,guide=campTasks[taskIndex],names=['普通','困难','噩梦'];
  if(p.tutorialStep==='battle'){
    const y=Math.round(h*.69);
    paint(()=>{
      box(ctx,101,y-38,158,26,12,'rgba(54,39,52,.88)','#9d7b64');
      label(ctx,'震震 · 三关新手试炼',180,y-25,14,cream);
      goldButton(ctx,76,y,208,58,'开始挑战',true);
    });
    hit('journey','开始挑战',76,y,208,62,start);
    v.refresh();
    return;
  }
  const claimable=guide?.done(p);
  const canCycle=p.league.length>1,unlocked=maxUnlockedTier(p,'forest');
  const left=53,width=254;
  const safe=window.entryViewport?.(),ratio=360/window.innerWidth;
  const scene=campPortalLayout(window.innerWidth,window.innerHeight,safe);
  const heroY=(scene.floorY-campHeroSize(window.innerWidth,window.innerHeight)*.35)*ratio;
  // On shorter screens, leave space below the hero for the optional task card.
  const taskY=guide?Math.min(h-226,Math.max(h-256,scene.floorY*ratio+8)):h-256;
  const tierY=taskY+55,ctaY=Math.max(h-156,tierY+39);
  const walletStar=v.top(p,settings),rewardStar={x:left+16,y:taskY+21};
  paint(()=>{
    campArrow(ctx,78,heroY,-1,canCycle);campArrow(ctx,282,heroY,1,canCycle);
    if(guide){
      if(claimable){
        const fill=ctx.createLinearGradient(left,taskY,left+width,taskY+42);
        fill.addColorStop(0,'#ffd379');fill.addColorStop(.58,'#ffe8ae');fill.addColorStop(1,'#ebac4b');
        box(ctx,left,taskY+2,width,42,8,'#704326');
        box(ctx,left,taskY,width,42,8,fill,'#fff0be');
        box(ctx,left+5,taskY+5,43,32,7,'#634024');
        label(ctx,'任务完成',left+55,taskY+13,14,'#55301d','left');
        label(ctx,guide.name,left+55,taskY+29,11,'#714c31','left');
        box(ctx,left+width-69,taskY+6,63,30,9,'#854116','#ffefb5');
        label(ctx,'领取奖励',left+width-37.5,taskY+21,13,'#fff5d8');
      }else{
        box(ctx,left,taskY,width,42,8,brown,'#816b61');
        box(ctx,left+5,taskY+5,43,32,7,'#352d34');
        label(ctx,'新手任务',left+55,taskY+13,12,cream,'left');
        label(ctx,guide.name,left+55,taskY+29,12,'#e3d5c8','left');
        box(ctx,left+width-55,taskY+9,49,24,10,'#695c66');
        label(ctx,(taskIndex+1)+'/'+campTasks.length,left+width-30,taskY+21,12,cream);
      }
      label(ctx,'✦',rewardStar.x,rewardStar.y,17,gold);
      label(ctx,guide.reward,left+32,taskY+21,13,cream);
    }
    box(ctx,left,tierY,width,33,10,brown);names.forEach((name,i)=>{const col=width/3,x=left+i*col;
      if(i===tier)box(ctx,x,tierY,col,33,10,gold,'#856329');
      if(i>unlocked){ctx.strokeStyle='#baacaa';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(x+col/2-17,tierY+14,3,Math.PI,0);ctx.stroke();box(ctx,x+col/2-21,tierY+14,8,7,2,'#baacaa');}
      label(ctx,name,x+col/2+(i>unlocked?4:0),tierY+17,14,i===tier?ink:i>unlocked?'#baacaa':cream);});
    goldButton(ctx,76,ctaY,208,58,'开始挑战',true);
  });
  if(canCycle){hit('hero-prev','上一位角色',51,heroY-25,54,50,()=>cycle(-1));hit('hero-next','下一位角色',255,heroY-25,54,50,()=>cycle(1));}
  if(guide)hit('camp-task',guide.name+'，'+guide.reward+' 星尘'+(claimable?'，可领取':''),left,taskY,width,42,()=>task(taskIndex,claimable));
  names.forEach((name,i)=>hit('tier-'+i,tierLabel(i),left+i*width/3,tierY,width/3,34,()=>chooseTier(i),{
    'aria-pressed':String(i===tier),'aria-disabled':String(i>unlocked),'data-tier':i
  }));
  hit('journey','开始挑战',76,ctaY,208,62,start);
  v.nav(open);v.refresh();
  return reward=>flyTaskStars(v,rewardStar,walletStar,reward,p.settings.reduceFlashes);
}

function flyTaskStars(v,from,to,reward,calm){
  if(calm||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||!v.canvas.isConnected)return Promise.resolve();
  const w=Math.min(v.w,Math.ceil(Math.max(from.x,to.x)+104)),h=Math.ceil(from.y+46);
  const art=place(document.createElement('canvas'),0,0,w/v.w*100,h/v.h*100);
  art.className='camp-reward-flight';art.width=w*2;art.height=h*2;
  art.style.pointerEvents='none';art.style.objectFit='fill';art.setAttribute('aria-hidden','true');
  v.root.append(art);
  const c=art.getContext('2d'),start=performance.now();
  c.scale(2,2);
  const before=to.amount,waves=3,perWave=5;
  // Fan upward first, then pull each star along its own curve into the wallet.
  const stars=Array.from({length:waves*perWave},(_,i)=>{
    const wave=Math.floor(i/perWave),lane=(i%perWave)/(perWave-1);
    const angle=(-135+lane*124+wave*9)*Math.PI/180,reach=23+wave*13+lane*11;
    return {dx:Math.cos(angle)*reach,dy:Math.sin(angle)*reach,
      birth:wave*47,launch:198+wave*156+lane*58,travel:408+lane*36+wave*13,size:14+i%3*2,lastInWave:lane===1};
  });
  const arrivals=stars.filter(star=>star.lastInWave).map(star=>star.launch+star.travel);
  const end=arrivals[waves-1]+220;
  let displayedWaves=0;
  return new Promise(resolve=>{
    function frame(){
      // Even after a slow frame, show each arrival before advancing to the next.
      const elapsed=Math.min(performance.now()-start,arrivals[displayedWaves]??end);
      if(!art.isConnected||document.hidden||elapsed>=end){art.remove();window.invalidateUI?.();resolve();return;}
      c.clearRect(0,0,w,h);
      let impact=0,arrivedWaves=0;
      for(const {dx,dy,birth,launch,travel,size,lastInWave} of stars){
        if(elapsed<birth)continue;
        const t=Math.max(0,(elapsed-launch)/travel);
        if(t>=1){
          if(lastInWave){
            arrivedWaves++;
            impact=Math.max(impact,1-(elapsed-launch-travel)/155);
          }
          continue;
        }
        const spread=1-(1-Math.min(1,(elapsed-birth)/175))**3;
        const bx=from.x+dx*spread,by=from.y+dy*spread;
        const u=t*t,arc=2*u*(1-u),bend=26+dx*.42;
        const x=bx+(to.x-bx)*u+bend*arc,y=by+(to.y-by)*u-24*arc;
        if(t>.30){
          const back=Math.max(0,t-.043)**2,tail=2*back*(1-back);
          c.beginPath();c.moveTo(bx+(to.x-bx)*back+bend*tail,by+(to.y-by)*back-24*tail);
          c.lineTo(x,y);c.strokeStyle='rgba(255,215,121,.47)';c.lineWidth=2.8;c.stroke();
        }
        const span=size*Math.min(1,.45+spread)* (1+.18*Math.sin(Math.PI*t)-.18*u);
        c.save();c.translate(x,y);c.rotate((dx/100)*spread*(1-u));
        label(c,'✦',0,1,span+2,'#a36124');label(c,'✦',0,0,span,'#ffda72');c.restore();
      }
      if(arrivedWaves!==displayedWaves){
        displayedWaves=arrivedWaves;
        to.amount=before+Math.round(reward*arrivedWaves/waves);v.refresh();
      }
      if(impact>0){
        c.globalAlpha=impact*.75;c.strokeStyle='#ffe29a';c.lineWidth=2;
        c.beginPath();c.arc(to.x,to.y,9+9*(1-impact),0,2*Math.PI);c.stroke();
        c.globalAlpha=1;label(c,'✦',to.x,to.y,19+8*impact,'#ffdf83');
      }
      window.invalidateUI?.();requestAnimationFrame(frame);
    }
    frame();
  });
}

export function paintPetDen(v,head,split,barHeight,bottom){
  const {ctx:c,w,h}=v;
  const scene=sheet('assets/ui-paper/pet-den.webp',v.refresh);
  if(scene){
    const inset=(window.entryViewport?.().y||0)*w/window.innerWidth;
    const sy=scene.height*inset/(head+inset);
    v.canvas._campBackdrop=scene;
    v.canvas.dataset.backdropTop=String(head/h);
    c.drawImage(scene,0,sy,scene.width,scene.height-sy,0,0,w,head);
  }
  const trim=sheet('assets/ui-paper/pet-den-trim.webp',v.refresh);
  box(c,0,split,w,barHeight,0,'#59382d');
  box(c,0,split+barHeight,w,bottom-split-barHeight,0,'#24433f');
  if(trim){
    c.drawImage(trim,0,0,720,88,0,split,w,barHeight);
    const top=split+barHeight,end=bottom-15;
    if(end>top)c.drawImage(trim,0,88,720,242,0,top,w,end-top);
    c.drawImage(trim,0,330,720,30,0,end,w,15);
  }
}

// Both departments use one stage, counter, purchase area and three-column rack.
function shopCounter(v){
  const drawer=Math.max(211,Math.round(v.h*.46)),actionY=drawer-47,line=actionY-49;
  v.root.style.background='#342936';
  v.root.dataset.shopStageHeight=String(drawer/v.h);
  v.paint(()=>{
    const image=sheet('assets/ui-paper/shop-stage.webp',v.refresh);
    if(!image)return;
    v.canvas._campBackdrop=image;
    v.canvas.dataset.backdropTop=String(drawer/v.h);
    if(v.root.dataset.livePreview)return;
    const inset=(window.entryViewport?.().y||0)*360/window.innerWidth;
    const sy=image.height*inset/(drawer+inset);
    v.ctx.drawImage(image,0,sy,image.width,image.height-sy,0,0,360,drawer);
  });
  return {drawer,actionY,line};
}
function shopButton(v,y,title,key,buy){
  const x=96,w=168,h=36;
  v.paint(()=>{
    if(buy)goldButton(v.ctx,x,y,w,h,title);
    else{
      box(v.ctx,x,y+3,w,h,11,'#3b2930');
      box(v.ctx,x,y,w,h,11,'#57434a','#b69773');
      label(v.ctx,title,180,y+h/2+1,15,cream);
    }
  });
  const action=v.hit(key,title,x,y-3,w,h+6,buy||(()=>{}),{'aria-disabled':String(!buy)});
  action.dataset.storeAction='true';if(!buy)action.disabled=true;
}
// The two sign strips occupy equal rectangles at the top of the fixture atlas.
const shopSignWidth=605,shopSignHeight=125;
const signScale=v=>v.w/shopSignWidth;
function shopCategories(v,drawer,active,count,switchTab){
  const scale=signScale(v),bar=shopSignHeight*scale;
  v.canvas.dataset.drawerTop=String(drawer/v.h);
  v.canvas.dataset.drawerBar=String(bar/v.h);
  v.paint(()=>{
    const c=v.ctx,y=drawer+bar,space=v.h-62-y;
    const atlas=sheet('assets/ui-paper/shop-fixtures.webp',v.refresh);
    box(c,0,drawer,360,v.h-62-drawer,0,'#54382f');
    if(atlas){
      c.drawImage(atlas,0,active*shopSignHeight,shopSignWidth,shopSignHeight,0,drawer,v.w,bar);
      // The cabinet below the stock stays visible when a category has only one row.
      const rowH=shopShelfHeight(v,drawer);
      for(let off=0;off<space;off+=rowH)c.drawImage(atlas,0,250,605,203,0,y+off,360,rowH);
    }
    label(c,count,332,drawer+76*scale,12,'#ffedc4','right');
  });
  ['角色','宠物'].forEach((name,i)=>v.hit('shop-tab-'+i,name,(85+i*162)*scale,drawer+6*scale,157*scale,bar-6*scale,
    ()=>{if(i!==active)switchTab(i);},{role:'tab','aria-selected':String(i===active),'aria-pressed':String(i===active)}));
}
function shopShelfHeight(v,drawer){
  return Math.max(78,Math.floor((v.h-62-drawer-shopSignHeight*signScale(v))/2));
}
function goodsGrid(v,drawer){
  const grid=document.createElement('div');grid.className='camp-shop-stock';
  const top=drawer+shopSignHeight*signScale(v),height=v.h-67-top;
  const rowH=shopShelfHeight(v,drawer);
  place(grid,0,top/v.h*100,100,height/v.h*100);v.root.append(grid);
  let row,count=0;
  return ()=>{
    if(count++%3===0){
      row=document.createElement('div');row.className='camp-shop-shelf';
      row.style.height=row.style.minHeight=Math.round(rowH*window.innerWidth/360)+'px';grid.append(row);
      const shelf=document.createElement('canvas');shelf.className='camp-shelf-art';shelf.width=720;shelf.height=rowH*2;
      Object.assign(shelf.style,{position:'absolute',left:'0px',top:'0px',width:window.innerWidth+'px',
        height:row.style.height,pointerEvents:'none',objectFit:'fill'});
      row.append(shelf);const c=shelf.getContext('2d');
      function draw(){
        const atlas=sheet('assets/ui-paper/shop-fixtures.webp',draw);
        if(atlas){c.drawImage(atlas,0,250,605,203,0,0,720,rowH*2);window.invalidateUI?.();}
      }
      draw();
    }
    return {row,column:(count-1)%3};
  };
}
function goodsTile(nextShelf,{name,title,active,data,draw,select}){
  const {row,column}=nextShelf(),button=document.createElement('button');button.className='camp-shop-product';
  const unit=window.innerWidth/360,slotHeight=parseFloat(row.style.height);
  Object.assign(button.style,{position:'absolute',left:(13+column*112)*unit+'px',top:'0px',width:110*unit+'px',
    height:slotHeight+'px',padding:'0',margin:'0',border:'0',background:'transparent'});
  button.setAttribute('aria-label',name);button.setAttribute('aria-pressed',String(active));
  Object.assign(button.dataset,data,{paperSurface:'flat'});
  const art=document.createElement('canvas');art.width=208;art.height=190;
  art.style.width=art.style.height='100%';art.style.objectFit='contain';button.append(art);row.append(button);
  function repaint(){
    if(!button.isConnected)return;
    const c=art.getContext('2d');c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,104,95);
    c.save();c.translate(12,-1);draw(c,repaint);c.restore();
    // Paint from front to back so grayscaling the portrait leaves the rim in color.
    c.save();c.globalCompositeOperation='destination-over';
    c.beginPath();c.ellipse(52,64,30,7,0,0,Math.PI*2);
    c.lineWidth=active?2.2:1;c.strokeStyle=active?'#ffcf70':'#aa8055';c.stroke();
    const top=c.createLinearGradient(0,57,0,71);
    top.addColorStop(0,active?'#745032':'#584032');top.addColorStop(1,active?'#ab7640':'#705039');
    c.fillStyle=top;c.fill();
    c.beginPath();c.ellipse(52,66,31,7,0,0,Math.PI*2);c.fillStyle='#493126';c.fill();
    c.restore();
    box(c,10,75,84,17,4,active?'#664024':'#49332d',active?'#f3c86f':'#957552');
    label(c,title,52,84,12,active?'#ffebac':'#f5e6cc');
    window.invalidateUI?.();
  }
  repaint();
  if(select)button.addEventListener('click',select);
  else{button.disabled=true;button.setAttribute('aria-disabled','true');}
  return repaint;
}
export function campPetShop(v,{profile:p,species,settings,open,select,buy,switchTab}){
  const {ctx,paint}=v,pet=campPet(null,species);
  const {line,actionY,drawer}=shopCounter(v);
  const remaining=remainingPetBuys(p);
  const portraitSize=Math.min(108,line*.55),floor=line*.91;
  const special=petSpecialNames[pet.type],cost=shopPetPrice+' 星尘';
  paint(()=>{
    paintPet(ctx,pet,180-portraitSize/2,floor-portraitSize,portraitSize,v.refresh);
    box(ctx,16,floor-50,79,27,8,'rgba(53,37,39,.84)');
    label(ctx,pet.name,55,floor-36,18,cream);
    box(ctx,30,line+4,300,33,12,'#f5e4c4','#94734f');
    label(ctx,pet.bonus,105,line+21,14,ink);
    ctx.fillStyle='#b59570';ctx.fillRect(178,line+11,1,18);
    label(ctx,special+' +1%～12%',251,line+21,14,ink);
  });
  shopButton(v,actionY,remaining?'购买 · '+cost:'今日已售罄',remaining?'shop-buy-pet':'shop-pet-sold-out',remaining?buy:null);
  shopCategories(v,drawer,1,'今日可购 '+remaining+' / '+dailyPetLimit,switchTab);
  const grid=goodsGrid(v,drawer);
  for(const entry of pets)goodsTile(grid,{
    name:entry.name,title:entry.name,active:entry.id===species,data:{action:'shop-pet-'+entry.id},
    draw:(c,redraw)=>paintPet(c,entry,7,7,66,redraw),select:()=>select(entry.id)
  });
  v.top(p,settings);v.nav(open);v.refresh();
}
export function campShop(v,{profile:p,id,skill,move,settings,open,select,pick,buy,switchTab}){
  const {root,ctx,hit,paint}=v,hero=monsterForSpecies(id),moves=shopMoves[id]??[],owned=p.league;
  const skillsX=10+(7-moves.length)*24.5;
  const offer=owned.includes(id)?null:heroOffers[id];
  prepareUltimateArt().then(()=>{if(root.isConnected)v.refresh();});
  const {line,actionY,drawer}=shopCounter(v);
  // The placeholder and live preview share the full-color form. Only locked tiles are gray.
  let preview;
  if(moves.length)formStrip(id,rankOf(p,id)).then(strip=>{
    if(!root.dataset.livePreview&&root.isConnected){preview=strip;v.refresh();}
  }).catch(()=>{});
  function portrait(c,strip,x,y,side){
    if(strip)c.drawImage(strip,0,0,strip.height,strip.height,x-side/2,y-side/2,side,side);
  }
  paint(()=>{
    if(!moves.length){paintCampPet(monsterRoster.indexOf(hero),133,drawer*shopFloorRatio-86,94,ctx,v.refresh);return;}
    if(!preview)return;
    const side=v.w*shopBillboardRatio(id,move,preview)/(id===107?oniFormScale:1);
    const top=drawer*shopFloorRatio-side*(id===107?oniFormBaseline:1);
    portrait(ctx,preview,v.w/2,top+side/2,side);
  });
  v.top(p,settings);
  paint(()=>{
    box(ctx,10,line*.50-16,92,48,8,'rgba(53,37,39,.84)');label(ctx,hero.name,18,line*.50,20,cream,'left');label(ctx,!moves.length?'敬请期待':id===107?'近身 · 震荡':id===4?'火系 · 爆发':'风系 · 旋风',18,line*.50+22,13,'#eedfca','left');
    if(!moves.length)return;
    const title=moves[skill][1],badgeW=title.length*15+24;
    box(ctx,(360-badgeW)/2,line-30,badgeW,23,10,'rgba(45,38,53,.88)');label(ctx,title,180,line-18,14,cream);
    moves.forEach(([move],i)=>{const x=skillsX+i*49;
      box(ctx,x,line,44,44,7,i===skill?'#ffd778':'#908295','#433848');
      const backing=ctx.createLinearGradient(x,line,x,line+44);
      backing.addColorStop(0,id===107?'#805840':id===4?'#82454b':'#476193');backing.addColorStop(1,id===107?'#432f3d':id===4?'#4c303c':'#243452');
      box(ctx,x+2,line+2,40,40,6,backing);
      drawSkillIcon(ctx,shopSkillKey(id,move),x+3,line+3,38);
      if(i===skill)selection(ctx,x,line,44);
      if(move===0){box(ctx,x+17,line-5,29,14,4,'#844127','#e1aa58');label(ctx,'大招',x+31,line+2,10,'#ffedbe');}
    });
  });
  const status=owned.includes(id)?'已拥有':moves.length?'试炼后解锁':'敬请期待';
  shopButton(v,actionY,offer?'购买 · '+offer.price+' 星尘':status,offer?'hero-action':owned.includes(id)?'hero-owned':'hero-coming',offer?buy:null);
  shopCategories(v,drawer,0,'已拥有 '+owned.length+' / '+shopHeroes.length,switchTab);
  moves.forEach(([move,name],i)=>hit('preview-'+move,name,skillsX-1+i*49,line-3,47,50,()=>pick(i),{'aria-pressed':String(i===skill)}));
  const grid=goodsGrid(v,drawer);
  for(const heroId of shopHeroes){
    const unavailable=!shopMoves[heroId],locked=!owned.includes(heroId);
    const state=unavailable?'敬请期待':locked?(heroOffers[heroId]?'未购买':'试炼后解锁'):'已拥有';
    let strip;
    const repaint=goodsTile(grid,{
      name:monsterForSpecies(heroId).name+'，'+state,title:monsterForSpecies(heroId).name,active:heroId===id,data:{hero:heroId},
      select:()=>select(heroId),
      draw:(c,redraw)=>{
        if(unavailable){
          paintCampPet(monsterRoster.findIndex(actor=>actor.id===heroId),17,8,46,c,redraw);
          grayscaleFrame(c,160);lock(c,40,61);
        }else{
          portrait(c,strip,40,40,66);
          if(locked)lock(c,13,15);
        }
      }
    });
    if(!unavailable)formStrip(heroId,rankOf(p,heroId),locked).then(image=>{strip=image;repaint();}).catch(()=>{});
  }
  v.nav(open);v.refresh();
  return ()=>{
    root.dataset.livePreview='true';
    root.style.background='transparent';
    preview=null;
    v.refresh();
  };
}


export function campLabHeader(v,el){
  const safe=window.entryViewport?.();
  const topInset=(safe?.y||0)*v.w/(safe?.w||window.innerWidth);
  const benchHeight=Math.max(88,Math.min(142,Math.round(v.h*.15+Math.max(0,36-topInset))));
  const art=place(el('img','',[],{src:'assets/ui-paper/camp-bench.webp','data-camp-bench':'true',alt:'研究所'}),0,0,100,benchHeight/v.h*100);
  art.style.objectFit='cover';art.style.pointerEvents='none';v.root.insertBefore(art,v.canvas);
  v.paint(()=>{
    const c=v.ctx;box(c,0,benchHeight,360,34,0,'#faf3e4');
    const receipt=v.labReceipt;
    if(receipt){
      const t=receipt.calm?1:Math.min(1,(performance.now()-receipt.start)/540);
      const y=benchHeight+16;
      box(c,9,y-13,342,26,8,'#334c3e');
      box(c,12,y-10,88,20,6,'#e8d398');
      label(c,receipt.title,56,y+1,13,'#503e29');
      label(c,receipt.detail,218,y+1,14+3*Math.sin(Math.PI*t)*(1-t),'#fff4d6');
      if(t<1){
        c.save();c.globalAlpha=Math.sin(Math.PI*t);
        for(let i=0;i<3;i++)label(c,'✦',311+i*12,y+5-8*t+Math.sin(i*3)*4,8+i%2*4,'#ffe99e');
        c.restore();
      }
      return;
    }
    label(c,'永久强化 · 所有角色生效',180,benchHeight+15,13,'#655140');
    c.fillStyle='#c0b49e';c.fillRect(31,benchHeight+15,44,1);c.fillRect(285,benchHeight+15,44,1);
  });
  return benchHeight+32;
}
export function labPriceArt(text,muted=false){
  const w=76,h=29,canvas=document.createElement('canvas');
  canvas.width=w*2;canvas.height=h*2;canvas.style.width=w+'px';canvas.style.height=h+'px';
  const c=canvas.getContext('2d');c.scale(2,2);
  if(muted){box(c,1,2,74,24,11,'#e4d9c6','#c3b29d');label(c,text,38,15,14,'#796d61');}
  else goldButton(c,1,1,74,24,text);
  return canvas;
}
