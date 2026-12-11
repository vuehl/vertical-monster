import assert from 'node:assert/strict';
import path from 'node:path';
import {readRoleRadar,readCombatAttributes} from './role-attributes.mjs';

// Exercise the packaged UI through native touch events. Seed currency through
// the same ticket and settlement routes used by the game, on the fixture only.
export async function reviewGrowth({page,tap,dir}){
  const action=key=>'[data-action="'+key+'"]';
  const shot=name=>page.screenshot({path:path.join(dir,name+'.png')});
  const locks=()=>page.evaluate(()=>[...app.screen.querySelectorAll('[data-tier]')].map(button=>button.getAttribute('aria-disabled')==='true'));
  const collect=async ({tier})=>{
    const api=app.backend,account=app.meta.account;
    const cfg={species:4,biome:'forest',mode:'standard',survival:true,tier};
    const splits=[30,60,85,130,175,200],stage=splits.length;
    // Fund a shop purchase and the full fire talent route on this test account.
    for(let round=0;round<12;round++){
      const run=await api.startRun(account,{...cfg,seed:12345});
      const result={...cfg,stage,time:splits[stage-1],bosses:1,kills:120,level:20,splits,victory:true,
        progress:{},specialClears:[stage],petClaims:[]};
      // Exercise extra crystals deterministically in the isolated fixture.
      const random=Math.random;
      let saved;
      try{
        if(!round)Math.random=()=>.01;
        saved=await api.finishRun(account,run,result);
      }finally{Math.random=random;}
      if(!round && tier===1 && !saved.rewards.extraCrystals)throw Error('Missing extra crystals');
      if(saved.rewards.petSlotAdded||saved.rewards.pets)throw Error('Unexpected pet reward');
      if(tier!==1 || (saved.profile.growth.crystals.middle>=100 && saved.profile.stardust>=200))break;
    }
    await app.meta.resync();app.zixing.home();
  };
  for(const tier of [0,1]){
    assert.deepEqual(await locks(),[false,tier===0,true]);
    await tap('[data-tier="'+tier+'"]');
    await shot(tier===0?'仅开放普通':'已解锁困难');
    await page.evaluate(collect,{tier});
  }
  await page.evaluate(collect,{tier:2});
  assert.equal(await page.evaluate(()=>app.meta.profile.growth.petSlots),1);
  // Complete the camp's tasks using the same profile that earned the run rewards.
  const taskLabel=()=>page.evaluate(()=>app.screen.querySelector('[data-action="camp-task"]')?.getAttribute('aria-label')??null);
  const claim=async(index,reward)=>{
    const before=await page.evaluate(()=>app.meta.profile.stardust);
    assert.ok((await taskLabel()).endsWith('，'+reward+' 星尘，可领取'));
    const tapped=tap(action('camp-task'));
    if(index===0){
      // Keep the second tap on the claiming button even if the next frame is delayed.
      await page.waitForFunction(()=>{
        if(!app.screen.querySelector('.camp-reward-flight'))return false;
        app.screen.querySelector('[data-action="camp-task"]').click();
        return true;
      },{timeout:6000});
      await new Promise(resolve=>setTimeout(resolve,240));
      await shot('领取星尘动画');
    }
    await tapped;
    await page.waitForFunction(i=>app.meta.profile.expeditionTasks===i+1&&!app.screen.querySelector('.camp-reward-flight'),{timeout:6000},index);
    assert.equal(await page.evaluate(()=>app.meta.profile.stardust),before+reward);
  };
  const taskShot=async name=>{
    await page.evaluate(()=>inspected.env.drawUI(app.r.renderer));
    await new Promise(resolve=>setTimeout(resolve,300));
    await shot(name);
  };
  await taskShot('新手任务可领取');await claim(0,60);
  assert.equal(await taskLabel(),'在研究所完成一次强化，55 星尘');
  await taskShot('下一任务');await tap(action('camp-task'));
  await tap('[data-research]');await page.waitForFunction(()=>app.meta.lab('dmg')>0);await shot('研究升级');
  await tap(action('home'));await claim(1,55);
  const dust=await page.evaluate(()=>app.meta.profile.stardust);
  const shopReady=key=>page.waitForFunction(k=>app.shopPreview?.active&&app.shopPreview.run.shopFormKey===k,{timeout:30000},key);
  await tap(action('collect'));await shopReady('4-1');await tap(action('shop-tab-1'));
  assert.deepEqual(await page.evaluate(()=>[...app.screen.querySelectorAll('.camp-shop-product')].map(el=>el.getAttribute('aria-label'))),['小伞']);
  await tap(action('shop-buy-pet'));await tap(action('cancel-buy-pet'));
  assert.equal(await page.evaluate(()=>app.meta.profile.stardust),dust);
  await tap(action('shop-buy-pet'));await tap(action('confirm-buy-pet'));
  await page.waitForFunction(()=>inspected.doc.querySelector('[data-feedback="pet"]'));
  await taskShot('商店获得小伞');await page.waitForFunction(()=>!inspected.doc.querySelector('[data-feedback="pet"]'));
  await tap(action('shop-pet-accept'));
  assert.equal(await page.evaluate(()=>app.meta.profile.stardust),dust-100);
  await page.evaluate(async()=>{await app.meta.resync();app.zixing.home();});
  await tap(action('role'));
  const beforePromotion=await readRoleRadar(page);
  await page.waitForFunction(()=>!inspected.doc.querySelector('.app-notice'),{timeout:8000});
  await taskShot('角色晶石');
  const wallet=await page.evaluate(()=>app.meta.profile.growth.crystals);
  assert.deepEqual(Object.keys(wallet),['middle','high']);assert.ok(wallet.middle>=100);
  assert.deepEqual(await page.evaluate(()=>[...app.screen.querySelectorAll('[data-action^="balance-"]')].map(el=>el.getAttribute('aria-label'))),
    ['中级晶石 '+wallet.middle,'高级晶石 '+wallet.high]);
  for(const [key,name] of [['middle','中级晶石'],['high','高级晶石']]){
    await tap(action('balance-'+key));
    assert.ok(await page.evaluate(name=>[...inspected.doc.querySelectorAll('.app-notice')].some(el=>el.textContent.includes(name)),name));
    assert.ok(await page.evaluate(()=>!!app.screen.querySelector('[data-action="promotion"]')&&!app.screen.querySelector('[data-action^="exchange-"]')));
    assert.deepEqual(await page.evaluate(()=>app.meta.profile.growth.crystals),wallet);
  }
  await tap(action('promotion'));
  await shot('天赋进阶');
  await tap(action('talent-batch'));await tap(action('cancel-talents'));
  assert.deepEqual(await page.evaluate(()=>app.meta.profile.growth.crystals),wallet);
  await tap(action('talent-batch'));await tap(action('confirm-talents'));
  await page.waitForFunction(()=>app.screen.querySelector('[data-action="talent-promote"]'));
  assert.equal(await page.evaluate(()=>app.meta.profile.growth.heroes[4].form),5);
  await tap(action('talent-promote'));
  await page.waitForFunction(()=>!app.screen.querySelector('[data-action="talent-promote"]'));
  assert.equal(await page.evaluate(()=>app.meta.profile.growth.heroes[4].form),6);
  assert.deepEqual(await page.evaluate(()=>app.meta.profile.growth.crystals),{middle:wallet.middle-56,high:wallet.high});
  assert.ok(await page.evaluate(()=>!!app.screen.querySelector('[data-action="talent-node-4"]')));
  await taskShot('进阶成功');await tap(action('promotion-close'));
  const afterPromotion=await readRoleRadar(page);
  assert.notDeepEqual(afterPromotion,beforePromotion);
  await tap(action('collect'));await shopReady('4-2');await taskShot('青坊主二阶商店');
  await tap(action('pets'));await taskShot('宠物栏-小伞');
  assert.deepEqual(await page.evaluate(()=>[...app.screen.querySelectorAll('[data-pet]')].map(el=>el.getAttribute('aria-label').split('，')[0])),['小伞']);
  await tap(action('home'));
  assert.deepEqual(await locks(),[false,false,false]);
  assert.deepEqual(await page.evaluate(()=>[...app.screen.querySelectorAll('[data-tier]')].map(h=>h.getAttribute('aria-label').split('，')[0])),['普通','困难','噩梦']);
  for(const [tier,odds] of [
    '必得中级晶石 6–10 枚',
    '必得中级晶石 10–15 枚，40% 额外得高级晶石 2–4 枚',
    '必得高级晶石 12–15 枚',
  ].entries()){
    await tap('[data-tier="'+tier+'"]');
    const distance=await page.evaluate(()=>app.screen.querySelector('[data-tier][aria-pressed="true"]').getAttribute('aria-label'));
    assert.ok(distance.includes(odds));
    assert.ok(distance.includes('首关 30 秒'));
    await shot('选择关卡-'+tier);
  }
  await tap('[data-tier="0"]');
  await shot('选择关卡');
  await tap(action('journey'));await page.waitForFunction(()=>app.run?.state==='play'&&!app.screen,{timeout:60000});
  const start=await page.evaluate(()=>{const r=app.run;return {hero:r.player.speciesId,stage:r.player.evoStage,pets:r.carriedPets,
    stats:r.player.meta,base:r.meta.labStats(),next:r.nextEvo,moves:r.player.moves.filter(Boolean).length,
    movie:typeof inspected.env.playJourneyOpening,oldPack:requestedPackages.includes('capture_bag')};});
  assert.equal(start.hero,6);assert.equal(start.stage,1);assert.equal(start.next,null);assert.deepEqual(start.pets,[]);assert.ok(start.moves);
  assert.deepEqual(afterPromotion,await readCombatAttributes(page));
  assert.deepEqual(start.stats,{...start.base,damage:(start.base.damage||0)+.16});
  assert.equal(start.movie,'undefined');assert.equal(start.oldPack,false);
  console.log('Touch navigation, three difficulty buttons, crystal balances, promotion, shop ownership and next-run stats passed',start);
}
