import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewCampScenery(page,dir){
  await page.evaluate(async()=>{await app.toMenu();app.halted=true;Object.assign(app.meta.profile.settings,{tips:false,showBanners:false});});
  const report={screens:[],motion:[],entry:null};
  const action=async key=>{
    await page.evaluate(key=>{const b=inspected.doc.querySelector('[data-action="'+key+'"]');if(!b)throw Error('Missing '+key);b.click();},key);
  };
  const draw=()=>page.evaluate(()=>{
    if(app.shopPreview?.active)app.shopPreview.draw(0);else app.r.render(0);
    inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer,app.screen?.dataset.livePreview!=='true');
  });
  const shot=async name=>{await draw();await page.screenshot({path:path.join(dir,name+'.png')});};
  for(const [width,height] of [[390,844],[320,690],[430,932]]){
    await page.setViewport({width,height,deviceScaleFactor:1});
    await page.evaluate(async()=>{await app.toMenu();app.halted=true;});
    await page.waitForFunction(()=>app.screen?._journeyIdle?.(1000)?.fx?.canvas&&app.screen?._journeyIdle?.(1000)?.actor,{timeout:15000});
    const motion=await page.evaluate(()=>{
      const original=app.screen._journeyIdle;
      const sample=document.createElement('canvas'),ctx=sample.getContext('2d',{willReadFrequently:true});
      const read=t=>{const c=original(t),fx=c.fx;sample.width=fx.canvas.width;sample.height=fx.canvas.height;ctx.drawImage(fx.canvas._surface,0,0);return {camera:c,pixels:ctx.getImageData(0,0,sample.width,sample.height).data};};
      const a=read(0),b=read(1300);let changed=0;
      for(let i=0;i<a.pixels.length;i++)if(a.pixels[i]!==b.pixels[i])changed++;
      const costs=[];
      for(let i=0;i<40;i++){const start=performance.now();original(2000+i*50);costs.push(performance.now()-start);}
      costs.sort((x,y)=>x-y);
      const settings=app.meta.profile.settings,previous=settings.reduceFlashes;
      settings.reduceFlashes=true;
      const calmA=read(3000),calmB=read(4000);let calmChanged=0;
      for(let i=0;i<calmA.pixels.length;i++)if(calmA.pixels[i]!==calmB.pixels[i])calmChanged++;
      settings.reduceFlashes=previous;
      const c=b.camera;window.sceneReviewIdle=original;app.screen._journeyIdle=()=>original(1300);
      return {changed,calmChanged,drawMs:{median:costs[20],p95:costs[38]},background:c.desk.src,fxSize:[c.fx.canvas.width,c.fx.canvas.height],hero:[c.cx,c.cy,c.size],fx:[c.fx.x,c.fx.y,c.fx.width,c.fx.height]};
    });
    assert.ok(motion.changed>1000);assert.ok(motion.background.includes('camp-portal'));
    assert.equal(motion.calmChanged,0,'Reduced-motion portal must stay still');
    report.motion.push({width,height,...motion});await shot('首页-'+width);
    const nav=await page.evaluate(()=>['collect','role','home','pets','lab'].map(key=>{
      const el=inspected.doc.querySelector('[data-action="'+key+'"]'),b=el.getBoundingClientRect();
      return {key,label:el.getAttribute('aria-label'),current:el.getAttribute('aria-current'),x:b.x,y:b.y,w:b.width,h:b.height};
    }));
    assert.equal(nav.length,5);assert.ok(nav.every(b=>b.w>40&&b.h>40));
    assert.deepEqual(nav.filter(b=>b.current==='page').map(b=>b.key),['home']);
    report.screens.push({page:'home',width,height,nav});
    if(width!==390)continue;
    for(let frame=0;frame<60;frame++){
      await page.evaluate(t=>{app.screen._journeyIdle=()=>sceneReviewIdle(t);},frame*1000/30+.01);
      await shot('首页动画-'+String(frame).padStart(2,'0'));
    }
    await action('collect');
    await page.waitForFunction(()=>app.shopPreview?.active&&app.screen?.dataset.livePreview==='true',{timeout:30000});
    await shot('角色商店');
    const shop=await page.evaluate(()=>({page:app.screen.dataset.page,backdrop:app.shopPreview.backdrop.image.src,
      skills:inspected.doc.querySelectorAll('[data-action^="preview-"]').length,heroes:inspected.doc.querySelectorAll('[data-hero]').length,
      petTab:!!inspected.doc.querySelector('[data-action="shop-tab-1"]')}));
    assert.equal(shop.page,'shop');assert.ok(shop.backdrop.includes('shop-stage'));assert.ok(shop.skills>=5&&shop.heroes===4&&shop.petTab);
    report.screens.push(shop);
    await action('shop-tab-1');await shot('宠物商店');
    await action('lab');await draw();
    await page.waitForFunction(()=>inspected.doc.querySelector('[data-camp-bench]')?.complete,{timeout:10000});
    await shot('研究所');
    const lab=await page.evaluate(()=>({page:app.screen.dataset.page,bench:inspected.doc.querySelector('[data-camp-bench]').src,
      offers:inspected.doc.querySelectorAll('[data-lab]').length,nav:!!inspected.doc.querySelector('[data-action="home"]')}));
    assert.equal(lab.page,'lab');assert.ok(lab.nav);report.screens.push(lab);
    await action('role');await shot('角色');await action('pets');await shot('宠物');
  }
  // Hold the real challenge loading screen and verify its restored static poster.
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  await page.evaluate(async()=>{
    await app.toMenu();app.halted=true;
    window.reviewPrepareForest=inspected.env.prepareForest;
    window.reviewReleaseEntry=null;
    inspected.env.prepareForest=()=>new Promise(resolve=>{window.reviewReleaseEntry=()=>resolve();});
    inspected.doc.querySelector('[data-action="journey"]').click();
  });
  await page.waitForFunction(()=>window.reviewReleaseEntry&&app.screen?.classList.contains('zx-loading-screen')&&app.screen.querySelector('.journey-scene')?._loadingPoster,{timeout:10000});
  await shot('进场加载-0');
  const before=await page.evaluate(()=>app.screen.querySelector('.journey-scene')._loadingPoster.src);
  await new Promise(r=>setTimeout(r,650));await shot('进场加载-1');
  report.entry=await page.evaluate(before=>({before,after:app.screen.querySelector('.journey-scene')._loadingPoster.src,gear:!!app.screen.querySelector('.journey-scene')._loadingGear}),before);
  assert.equal(report.entry.after,report.entry.before);assert.equal(report.entry.gear,false);
  await page.evaluate(()=>{inspected.env.prepareForest=reviewPrepareForest;reviewReleaseEntry();});
  await page.waitForFunction(()=>app.run?.state==='play'&&!app.screen&&!app.starting,{timeout:45000});
  await page.evaluate(()=>{app.halted=true;app.run.renderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);});
  await page.screenshot({path:path.join(dir,'进入战斗.png')});
  fs.writeFileSync(path.join(dir,'camp-scenery.json'),JSON.stringify(report,null,2));
  console.log('Camp scenery passed: navigation, restored showroom/static loading, lab, particle portal/circle and battle entry');
}
