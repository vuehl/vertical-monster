import assert from 'node:assert/strict';
import path from 'node:path';

export async function reviewStylePreviews({page,tap,resize,dir}){
  const dev=id=>tap('[data-dev-action="'+id+'"]');
  const game=id=>tap('[data-action="'+id+'"]');
  const shot=name=>page.screenshot({path:path.join(dir,name+'.png')});
  const playing=()=>page.waitForFunction(()=>app.run?.state==='play'&&!app.screen&&!app.starting&&!app.run.ui.hasModal(),{timeout:60000});
  const room=()=>page.evaluate(()=>[app.run.startSpecies,app.run.tutorial,app.run.stage,app.run.survival.stageCount]);
  const rewards=()=>page.evaluate(()=>[app.meta.profile.stardust,app.meta.profile.growth.crystals.middle]);

  await playing();
  assert.deepEqual(await room(),[107,true,1,3]);
  assert.ok(await page.evaluate(()=>app.run.terrain.group.visible));
  await dev('open');await dev('preview-revive');
  await page.waitForFunction(()=>app.run.player.dead&&app.run.ui.modalEl?.querySelector('[data-action="revive-watch"]'));
  await shot('02-死亡复活');
  await game('revive-watch');await playing();
  assert.equal(await page.evaluate(()=>app.run.player.hp===app.run.player.maxHp&&!app.run.player.dead),true);

  await dev('open');await dev('preview-revive');
  await page.waitForFunction(()=>app.run.ui.modalEl?.querySelector('[aria-label="复活次数已用完"]'));
  await game('view-tutorial-rewards');
  await game('report-home');
  assert.equal(await page.evaluate(()=>app.meta.profile.tutorialStep),'complete');
  const earned=await rewards();
  // A rebuilt camp reuses its screen node. The launcher must still be touchable.
  await game('tier-0');await dev('open-style-menu');await dev('preview-tutorial');await playing();
  assert.deepEqual(await room(),[107,true,1,3]);
  const previous=await page.evaluate(()=>app.meta.ticket.id);
  await dev('open');await dev('preview-tutorial');await playing();
  assert.notEqual(await page.evaluate(()=>app.meta.ticket.id),previous);
  assert.deepEqual(await room(),[107,true,1,3]);
  assert.deepEqual(await rewards(),earned);
  assert.equal(await page.evaluate(()=>app.meta.profile.tutorialStep),'complete');
  await dev('open');await dev('preview-revive');await game('revive-settle');await game('view-tutorial-rewards');await game('report-home');

  await resize(320,568);
  await dev('open-style-menu');await dev('preview-room-signal');
  const signalText=()=>page.evaluate(()=>app.run.ui.modalEl?.querySelector('.exp-room-signal')?.getAttribute('aria-label'));
  await page.waitForFunction(()=>app.run?.ui.modalEl?.querySelector('[data-dev-action="replay-room-signal"]'));
  assert.match(await signalText(),/战斗开始/);
  const counter=await page.evaluate(()=>app.run.stageTime);
  await new Promise(resolve=>setTimeout(resolve,2500));
  assert.equal(await page.evaluate(()=>app.run.stageTime),counter);
  await shot('03-关卡提醒');await dev('replay-room-signal');
  await new Promise(resolve=>setTimeout(resolve,1800));
  assert.match(await signalText(),/战斗开始/);
  await dev('back-to-tests');await dev('preview-room-signal');await dev('replay-room-signal');await dev('back-to-tests');
  await new Promise(resolve=>setTimeout(resolve,1800));
  assert.ok(await page.evaluate(()=>!!inspected.doc.querySelector('#zx-dev-panel')&&!app.run.ui.hasModal()));
  await dev('preview-revive');await dev('back-to-tests');await dev('close');await playing();
  assert.ok(await page.evaluate(()=>!app.run.player.dead));
  await dev('open');await dev('preview-revive');await game('revive-settle');await game('report-home');
  await page.evaluate(()=>{
    const load=inspected.env.prepareForest;
    inspected.env.prepareForest=()=>{inspected.env.prepareForest=load;throw Error('测试资源重试');};
  });
  await dev('open-style-menu');await dev('preview-revive');
  await game('retry-entry');
  await page.waitForFunction(()=>app.run?.ui.modalEl?.querySelector('[data-action="revive-watch"]'));
  await dev('back-to-tests');await dev('close');await playing();
  await tap('.zx-hud-pause');await dev('pause-open');await dev('close');await playing();
  const files=await page.evaluate(()=>wx.getFileSystemManager().readdirSync(wx.env.USER_DATA_PATH));
  assert.ok(files.includes('pokebonk-dev-save.json')&&!files.includes('pokebonk-save.json'));
  console.log('Verified new and returning tutorial starts, one-time gifts, revive, settlement, held room signals and repeat touches.');
}
