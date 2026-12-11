import assert from 'node:assert/strict';
import path from 'node:path';

export async function reviewVitaminRarity({page,tap,dir}){
  await page.evaluate(async()=>{
    app.meta.profile.settings.showBanners=false;
    if(!await app.startRun({species:4,biome:'forest',mode:'standard',tier:0,boosts:[]}))throw app.lastStartError;
    app.halted=true;
    const r=app.run,ui=r.ui,show=ui.showLevelUp;
    r.petReward=null;
    // Exercise the real refresh callback, controlling only the random roll during the draw.
    ui.showLevelUp=(run,offers,choose)=>{
      window.vitaminHand=offers;
      show.call(ui,run,offers,(offer,action)=>{
        if(action!=='reroll')return choose(offer,action);
        const random=Math.random;
        try{
          Math.random=()=>.95;
          choose(null,action);
        }finally{Math.random=random;}
      });
    };
    window.drawVitaminUI=()=>{
      r.updateCamera(1);r.renderWorld(0);ui.hud(r);app.r.render(0);inspected.env.drawUI(app.r.renderer);
    };
  });
  const ready=()=>page.waitForFunction(()=>{
    inspected.env.drawUI(app.r.renderer);
    return !inspected.env.modalAnimating();
  });
  let first;
  for(const [stage,kind,quality,label] of [[3,'newVit','epic','史诗'],[4,'upVit','legendary','传说']]){
    await page.evaluate(async stage=>{
      const r=app.run,p=r.player;
      r.stage=stage-1;r.survival.selected={kind:'next'};r.survival.rewarded=true;
      await r.changeZone();
      if(r.stage!==stage||r.state!=='play')throw Error('Could not enter stage '+stage);
      if(stage===4)for(const key of ['hp-up','protein','zinc','ether','calcium','iron']){
        if(p.vitamins.size<6&&!p.vitamins.has(key))p.addVitamin(key,1);
      }
      p.level=stage*2;p.stats.luck=0;r.rerolls=2;
      // The clock is halted, so explicitly advance the portrait through its earned levels.
      for(let i=0;i<60&&!r.ui.experienceReady();i++){
        r.ui.hud(r);
        await new Promise(resolve=>setTimeout(resolve,50));
      }
      drawVitaminUI();
      const slots=[...inspected.doc.querySelectorAll('.vitamin-rail .zx-mini-slot')];
      if(slots.length!==p.vitamins.size||slots.some(slot=>!p.vitamins.has(slot.dataset.vitamin)))throw Error('Unexpected vitamin slots at stage '+stage);
      const bounds=slots.map(slot=>slot.getBoundingClientRect());
      const rail=inspected.doc.querySelector('[data-ui-region="challenge-loadout"]').getBoundingClientRect();
      if(bounds.some((b,i)=>b.width<=0||b.x<rail.x||b.right>rail.right+1||(i&&b.x<bounds[i-1].right)))throw Error('Vitamin slots clipped or overlapping');
      r.pendingLevels=1;r.doLevelUp();
      drawVitaminUI();
    },stage);
    await ready();
    await tap('[data-action="refresh-cards"]');
    await ready();
    const chosen=await page.evaluate(({first,kind})=>{
      const r=app.run,index=vitaminHand.findIndex(o=>o.kind===kind&&o.vit!==first);
      const card=r.ui.modalEl.querySelector('[data-offer="'+index+'"]');
      if(!card)throw Error('No matching vitamin on reroll');
      return {index,id:vitaminHand[index].vit,rerolls:r.rerolls,quality:card.dataset.quality,
        label:card.querySelector('.exp-grade').textContent,frame:card.querySelector('.exp-card-frame').getAttribute('src')};
    },{first,kind});
    assert.equal(chosen.rerolls,1);
    assert.equal(chosen.quality,quality);
    assert.equal(chosen.label,label);
    assert.ok(chosen.frame.endsWith('upgrade-'+quality+'.webp'));
    await page.evaluate(()=>drawVitaminUI());
    await page.screenshot({path:path.join(dir,'第'+stage+'关刷新.png')});
    await tap('[data-offer="'+chosen.index+'"]');
    await page.waitForFunction(()=>{inspected.env.drawUI(app.r.renderer);return app.run.state==='play';});
    await page.waitForFunction(({id,quality})=>{
      drawVitaminUI();
      const slot=inspected.doc.querySelector('.vitamin-rail [data-vitamin="'+id+'"]');
      return slot?.dataset.quality===quality&&slot.querySelector('img').complete;
    },{}, {id:chosen.id,quality});
    first??=chosen.id;
  }
  const icons=await page.evaluate(()=>{
    drawVitaminUI();
    return [...inspected.doc.querySelectorAll('.vitamin-rail [data-vitamin]')].map(el=>
      [el.dataset.quality,el.dataset.count,el.getAttribute('aria-label')]);
  });
  assert.equal(icons.length,6);
  assert.ok(icons.some(([key,n,label])=>key==='epic'&&n==='1'&&label.includes('史诗')));
  assert.ok(icons.some(([key,n,label])=>key==='legendary'&&n==='2'&&label.includes('传说')));
  await page.screenshot({path:path.join(dir,'顶部品质.png')});
  await tap('.zx-hud-pause');
  await tap('[data-action="pause-details"]');
  await tap('[data-pause-tab="build"]');
  await ready();
  // The renderer only decodes visible icons. Scroll the last vitamin into view.
  await page.evaluate(()=>{
    const pane=inspected.doc.querySelector('.exp-scroll-stats');
    pane.scrollTop=pane.scrollHeight;
    drawVitaminUI();
  });
  await page.waitForFunction(()=>{
    drawVitaminUI();
    const images=[...inspected.doc.querySelectorAll('[data-pause-section="buffs"] img')];
    return images.length===6&&images.every(img=>img.complete&&img.naturalWidth>0);
  });
  // Let the paused UI cache present the newly decoded, previously clipped row.
  await page.evaluate(async()=>{
    await new Promise(resolve=>setTimeout(resolve,250));
    drawVitaminUI();
  });
  const buffs=await page.evaluate(()=>inspected.doc.querySelector('[data-pause-section="buffs"]').textContent);
  assert.match(buffs,/最高史诗/);assert.match(buffs,/最高传说/);
  await page.screenshot({path:path.join(dir,'本局构筑.png')});
  console.log('Vitamin rerolls, card frames and equipped quality passed',icons);
}
