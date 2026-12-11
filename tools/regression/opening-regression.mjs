import assert from 'node:assert/strict';
import path from 'node:path';
import {firstHeroForm} from '../../source/src/data/companion-progress.js';

export async function verifyOpening({page,dir}){
  await page.evaluate(()=>window.releaseOptionalDownloads());
  await page.waitForFunction(()=>window.problem || app.run?.state==='play' && !app.screen && GameGlobal.pokebonk.bootDiagnostics.completed,{timeout:90000});
  assert.equal(await page.evaluate(()=>window.problem||''),'','Startup failed');
  const state=await page.evaluate(()=>({problem:window.problem,hero:app.run.startSpecies,species:app.run.player.speciesId,
    stage:app.run.stage,rank:app.run.player.evoStage,tier:app.run.tier,survival:!!app.run.survival,
    movie:typeof inspected.env.playJourneyOpening,oldPack:requestedPackages.includes('capture_bag'),
    reachedFull:bootPercentages.includes(100)}));
  assert.ok(!state.problem,state.problem);
  assert.deepEqual([state.hero,state.species,state.stage,state.rank,state.tier,state.survival],[107,firstHeroForm(107),1,0,0,true]);
  assert.equal(state.movie,'undefined');assert.equal(state.oldPack,false);assert.ok(state.reachedFull);
  assert.ok(await page.evaluate(()=>{
    const f=app.run.interactables,door=f.list.find(d=>d.data?.exit?.side==='top');
    return door?.locked && f.hasVisual(door) && door.model.getObjectByName('arena-shutter')?.visible;
  }),'The first playable room must already contain its closed exit');
  await page.screenshot({path:path.join(dir,'新档开局.png')});
  const start=await page.evaluate(()=>{
    const p=app.run.player.pos,v=inspected.env.entryViewport();
    const x=v.x+v.w*.24,y=v.y+v.h*.74;
    window.tap(x,y,'down');window.tap(x,y-64,'move');
    return {x,y,z:p.z};
  });
  try{
    await page.waitForFunction(z=>app.run.ui.touch.stickDriving&&app.run.player.pos.z<z-.2,{timeout:10000},start.z);
  }finally{await page.evaluate(({x,y})=>window.tap(x,y-64,'up'),start);}
  console.log('Fresh save starts the tutorial with Zhenzhen and its closed first-room gate');
}
