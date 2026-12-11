import assert from 'node:assert/strict';
import path from 'node:path';
import {readRoleRadar,readCombatAttributes} from './role-attributes.mjs';
import {checkGoldButton} from './camp-button-pixels.mjs';

async function checkRoleHeader(page){
  const result=await page.evaluate(()=>{
    const {uiCanvas,env,layout}=inspected,view=env.entryViewport();
    if(!view.y)return null;
    const scale=uiCanvas.height/view.height;
    const pixels=uiCanvas.getContext('2d').getImageData(0,0,uiCanvas.width,Math.floor(view.y*scale));
    // Look for vertical detail in the hall above the controls. A flat band
    // or just the horizontal shading of the header has none.
    let detail=0;
    for(const fraction of [.05,.12,.19,.26,.33,.4]){
      const x=Math.floor(pixels.width*fraction);
      let low=255,high=0;
      for(let y=0;y<pixels.height;y++){
        const red=pixels.data[(y*pixels.width+x)*4];
        low=Math.min(low,red);high=Math.max(high,red);
      }
      detail=Math.max(detail,high-low);
    }
    const safeTargets=['settings','bestiary','promotion'].every(key=>{
      const button=app.screen.querySelector('[data-action="'+key+'"]'),b=button.getBoundingClientRect();
      return b.top>=0&&b.bottom<=view.h&&button.contains(layout.hit(b.x+b.width/2,b.y+b.height/2));
    });
    return {detail,safeTargets};
  });
  if(result){
    assert.ok(result.detail>10,'The hall artwork must reach the top of the phone window');
    assert.ok(result.safeTargets,'Role controls must stay hittable inside the safe area');
  }
}

export async function reviewCamp({page,tap,resize,dir,sleep,menusOnly}){
  const shot=async name=>{
    await sleep(330);
    await page.screenshot({path:path.join(dir,name+'.png')});
    console.log('camp',name,await page.evaluate(()=>[app.screen?.dataset.page,app.run?.stage,app.run?.state]));
  };
  const action=key=>tap('[data-action="'+key+'"]');
  const play=stage=>page.waitForFunction(n=>app.run?.stage===n&&app.run.state==='play'&&!app.screen&&!app.run.buildingStage&&!app.run.ui.modalEl,{timeout:45000},stage);
  try{
    await shot('01-首页');
    await checkGoldButton(page,'journey');
    await action('settings');await shot('02-设置');await tap('[data-action="settings-back"]');
    await action('role');await shot('03-角色');
    await checkGoldButton(page,'promotion');
    await checkRoleHeader(page);
    const openingValues=await readRoleRadar(page);
    const roleIcons=await page.evaluate(()=>[...inspected.doc.querySelectorAll('canvas.camp-skill-icon')].map(el=>
      [el.dataset.skillArt,el.width,el.height]));
    assert.deepEqual(roleIcons,['fire','52','83','126','517','488'].map(key=>[key,96,96]));
    await action('bestiary');await shot('03a-妖怪图鉴');
    await action('bestiary-right');await shot('03b-妖怪图鉴右页');await action('bestiary-back');
    await action('promotion');
    assert.equal(await page.evaluate(()=>!!app.screen.querySelector('[data-action="talent-node-swift"]')),false);
    assert.ok(await page.evaluate(()=>!!app.screen.querySelector('[data-action="talent-node-6"]')));await shot('04-进阶');await action('promotion-close');
    await action('pets');await shot('05-宠物');
    await action('lab');await shot('06-研究所');
    const icons=await page.evaluate(()=>[...inspected.doc.querySelectorAll('.camp-lab-row')].map(row=>
      [row.querySelector('[data-research]').dataset.research,row.querySelector('img')?.src.split('/').pop().split('?')[0]]));
    assert.deepEqual(Object.fromEntries(icons),{dmg:'stick.png',atkspd:'ether.png',spd:'carbos.png',area:'shiny-stone.png',
      crit:'dire-hit.png',hp:'hp-up.png',armor:'iron.png',regen:'super-potion.png',magnet:'honey.png',
      xp:'exp-candy.png',gold:'nugget-v.png',luck:'star-piece-v.png',ult:'poke-flute.png'});
    assert.ok(await page.evaluate(()=>inspected.doc.querySelector('[data-research="dmg"]').parentElement.querySelector('.camp-lab-value').textContent.startsWith('+')));
    await page.evaluate(()=>{const list=inspected.doc.querySelector('.camp-research');list.scrollTop=list.scrollHeight;});
    await page.waitForFunction(()=>[...inspected.doc.querySelectorAll('.camp-lab-icon')].every(img=>img.complete&&img.naturalWidth>=72));
    await shot('06b-成长研究');
    assert.ok(await page.evaluate(()=>inspected.doc.querySelector('[data-research="ult"]').parentElement.querySelector('.camp-lab-value').textContent.startsWith('+')));
    assert.equal(await page.evaluate(()=>app.screen.querySelector('[data-action="collect"]').getAttribute('aria-label')),'商店');
    const ultimatePlaying=()=>page.waitForFunction(()=>{
      const preview=app.shopPreview;
      return preview?.active&&preview.owner===app.screen&&preview.move===0&&
        app.screen.querySelector('[data-action="preview-0"]').getAttribute('aria-pressed')==='true';
    });
    const fireShotPlaying=()=>page.waitForFunction(()=>{
      const preview=app.shopPreview;
      return preview?.active && preview.owner===app.screen && preview.move===52 &&
        app.screen.querySelector('[data-action="preview-52"]').getAttribute('aria-pressed')==='true' &&
        preview.run.player.moves[0]?.damageDone>0;
    });
    await action('collect');await fireShotPlaying();
    const skillRow=()=>page.evaluate(()=>[...app.screen.querySelectorAll('[data-action^="preview-"]')]
      .sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left)
      .map(el=>el.getAttribute('aria-label')));
    assert.deepEqual(await skillRow(),['火点拍','火焰漩涡','大字爆炎','炼狱','烈焰狂奔','火力全开']);
    assert.equal(await page.evaluate(()=>app.shopPreview.run.shopFormKey),'4-1');
    await shot('07a-青坊主一阶商店');
    await action('preview-0');await ultimatePlaying();
    await action('role');await action('collect');await fireShotPlaying();await shot('07-商店');
    assert.deepEqual(await page.evaluate(()=>[...app.screen.querySelectorAll('[data-hero]')].map(el=>
      [Number(el.dataset.hero),!!el.disabled])),[[4,false],[107,false],[1001,false]]);
    await tap('[data-hero="1001"]');
    assert.equal(await page.evaluate(()=>app.screen.querySelector('[data-action="hero-coming"]').disabled),true);
    await tap('[data-hero="107"]');await action('preview-33');
    await page.waitForFunction(()=>app.shopPreview?.active&&app.shopPreview.move===33);
    await shot('07b-震震技能演示');
    assert.equal(await page.evaluate(()=>app.screen.querySelector('[data-action="hero-owned"]').disabled),true);
    await action('shop-tab-1');await action('shop-pet-2001');await shot('08-宠物商店');
    const wallet=await page.evaluate(()=>app.meta.profile.stardust);
    await action('shop-buy-pet');await shot('08a-宠物购买确认');
    assert.equal(await page.evaluate(()=>inspected.doc.querySelector('[data-action="confirm-buy-pet"]').disabled),wallet<100);
    await action('cancel-buy-pet');
    assert.equal(await page.evaluate(()=>app.meta.profile.stardust),wallet);
    await action('shop-tab-0');
    await page.waitForFunction(()=>app.shopPreview?.active&&app.shopPreview.move==='hop'&&
      app.screen.querySelector('[data-action="preview-hop"]').getAttribute('aria-pressed')==='true');
    assert.equal((await skillRow()).at(-1),'回旋重砸');
    await tap('[data-hero="4"]');await action('home');
    if(menusOnly){
      for(const [w,h] of [[320,568],[430,932]]){
        await resize(w,h);await page.evaluate(()=>app.zixing.home());
        await shot('营地-'+w);
        await checkGoldButton(page,'journey');
        await action('role');await shot('角色-'+w);
        await checkGoldButton(page,'promotion');
        await checkRoleHeader(page);
        await action('promotion');await shot('进阶-'+w);await action('promotion-close');
        await action('home');
      }
      return;
    }
    await action('journey');
    await shot('09-进入挑战');await play(1);
    assert.deepEqual(openingValues,await readCombatAttributes(page));
    await page.evaluate(()=>{app.run.godMode=true;});await shot('10-第一关');
    assert.equal(await page.evaluate(()=>inspected.doc.querySelector('.challenge-cast-dock canvas[data-skill-art="52"]')?.width),96);
    await action('auto-skills');
    assert.equal(await page.evaluate(()=>app.run.autoSkills),false);
    assert.ok(await page.evaluate(()=>inspected.doc.querySelector('[data-skill-slot="0"]').getAttribute('aria-label').includes('自动施放')));
    await action('auto-skills');
    await action('battle-bag');await shot('11-背包');await action('bag-close');
    await tap('.zx-hud-pause');await shot('12-暂停');
    await action('pause-details');await shot('13-战斗详情');
    const details=await page.evaluate(()=>{
      const panel=app.run.ui.modalEl,back=panel.querySelector('[data-action="pause-back"]');
      return {removed:!panel.querySelector('.exp-tools,[data-action="pause-settings"],[data-action="help"],[data-action="pause-map"]'),
        backX:back.getBoundingClientRect().left,backBottom:back.getBoundingClientRect().bottom,panelBottom:panel.getBoundingClientRect().bottom};
    });
    assert.ok(details.removed&&details.backX<18 && Math.abs(details.panelBottom-details.backBottom)<18,JSON.stringify(details));
    await tap('[data-pause-tab="build"]');await shot('14-本局构筑');await action('pause-back');
    assert.ok(await page.evaluate(()=>app.run.ui.modalEl.querySelector('[data-action="pause-settings"]')!==null));
    await action('pause-resume');await play(1);
    await page.evaluate(()=>{app.run.pendingLevels=1;app.run.doLevelUp();});
    await page.waitForFunction(()=>inspected.doc.querySelectorAll('[data-offer]').length===3);
    await shot('15-升级三选一');await action('refresh-cards');await tap('[data-offer="0"]');await play(1);
    await page.evaluate(()=>{
      const r=app.run,p=r.player;
      r.gold=20;r.enemies.spawn(107,p.pos.x+2,p.pos.z,1,1);r.stageTime=r.survival.duration;r.clearSurvivalRoom();
      if(!r.enemies.retreat)throw Error('Expected a visible retreat');
      const draw=r.renderWorld;
      r.renderWorld=function(...args){
        const result=draw.apply(this,args);
        if(!this.enemies.retreat&&!this.enemies.count){window.lastEnemyGone=this.time;this.renderWorld=draw;}
        return result;
      };
    });
    await page.waitForFunction(()=>app.run.ui.modalEl?.dataset.phase==='clear');
    const victory=await page.evaluate(()=>{
      const r=app.run;
      const modal=r.ui.modalEl;
      return {gone:!r.enemies.retreat&&!r.enemies.count,delay:r.time-window.lastEnemyGone,
        title:modal.querySelector('.exp-panel')?.getAttribute('aria-label'),cards:modal.querySelectorAll('.exp-card').length,
        art:modal.querySelector('.exp-heading')?.getAttribute('src'),selected:!!r.survival.selected};
    });
    assert.ok(victory.gone&&victory.delay>=.5-1e-9&&victory.delay<.6,JSON.stringify(victory));
    assert.deepEqual([victory.title,victory.cards,victory.art,victory.selected],['挑战成功',3,'assets/ui-paper/challenge-success.webp',false]);
    console.log('Victory after retreat',victory);
    await shot('16-挑战成功与道具三选一');
    await page.waitForFunction(()=>!inspected.doc.querySelector('[data-feedback="clear"]'));
    await tap('[data-item-action="reroll"]');
    assert.ok(await page.evaluate(()=>!inspected.doc.querySelector('[data-feedback="clear"]')&&app.run.ui.modalEl.querySelectorAll('.exp-card').length===3));
    await shot('17-刷新道具');await tap('.exp-card');await play(1);
    assert.ok(await page.evaluate(()=>app.run.survival.rewarded&&!app.run.survival.selected));
    await shot('18-选门');
    await page.evaluate(()=>{const r=app.run;const door=r.interactables.list.find(e=>e.data?.exit?.side==='top'&&!e.locked);
      if(r.ui.survivalGuideTarget()===door){
        r.ui.hud(r);const {x,y,w,h}=r.ui.survivalSpotlight.bounds,v=inspected.env.entryViewport();
        window.tap(v.x+x+w/2,v.y+y+h/2);
      }
      r.player.pos.set(door.x,door.y,door.z);r.interactables.update(1/30);});
    await play(2);
    await page.waitForFunction(()=>app.run.stage===2&&app.run.time>1&&app.run.state==='play');
    await shot('19-第二关');await tap('.zx-hud-pause');await action('pause-end');await shot('20-结束确认');await action('end-confirm');
    await page.waitForFunction(()=>inspected.doc.querySelector('[data-action="report-home"]'));
    await shot('21-结算奖励');await action('report-again');await play(1);
    await tap('.zx-hud-pause');await action('pause-end');await action('end-confirm');await action('report-home');
    await shot('22-回营地');
    assert.equal(await page.evaluate(()=>app.screen?.dataset.page),'home');
  }catch(error){
    console.error(await page.evaluate(()=>({page:app.screen?.dataset.page,state:app.run?.state,stage:app.run?.stage,
      actions:[...inspected.doc.querySelectorAll('button')].map(e=>e.dataset.action||e.className).slice(-26),missing:[...missingAssets]})));
    await shot('检查中断');throw error;
  }
}
