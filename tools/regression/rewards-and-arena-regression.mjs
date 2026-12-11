import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewRewardsAndArena(page,dir,cardsOnly=false){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  const report={choices:[],clears:[],views:[]};
  const draw=()=>page.evaluate(()=>reviewDraw());
  const shot=async name=>{await draw();await page.screenshot({path:path.join(dir,name+'.png')});};
  for(const hero of [107,4]){
    await page.evaluate(async hero=>{
      await app.toMenu();Object.assign(app.meta.profile.settings,{tips:false,showBanners:false,skipEmptyLevelUp:false,reduceFlashes:false});
      Object.assign(app.meta.profile.growth,{pets:[2001],equippedPet:2001});
      if(!await app.startRun({species:hero,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
      app.halted=true;const r=app.run,p=r.player;r.state='play';r.ui.hideModal();r.godMode=true;
      r.director.update=()=>{};r.tryEvolve=()=>false;r.ui.experienceReady=()=>true;r.rerolls=99;r.gold=1000;
      r.enemies.clear();r.vfx.clear();r.pickups.clear();r.projectiles.clear();r.ult.clear();
      p.pos.set(0,0,25);p.vel.set(0,0,0);p.motionView.reset(0,0,25);r.camTarget.copy(p.pos);r.updateCamera(1);
      window.reviewDraw=()=>{r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);};
      window.reviewCards=()=>[...inspected.doc.querySelectorAll('.exp-card')].map(c=>({kind:c.dataset.kind,name:c.querySelector('.exp-card-name').textContent}));
      inspected.doc.querySelectorAll('.run-hint,.zx-intro,.banner').forEach(n=>n.remove());
    },hero);
    for(let hand=0;hand<8;hand++){
      const cards=await page.evaluate(()=>{const r=app.run;r.pendingLevels=1;r.state='play';r.doLevelUp();return reviewCards();});
      assert.equal(cards.length,3);assert.ok(cards.every(c=>c.kind.endsWith('Move')));
      report.choices.push({hero,hand,cards});
      if(hand===0){
        await draw();
        await new Promise(resolve=>setTimeout(resolve,350));await shot('技能三选一-'+hero);
        const reroll=await page.evaluate(()=>{inspected.doc.querySelector('[data-action="refresh-cards"]').click();return reviewCards();});
        assert.equal(reroll.length,3);assert.ok(reroll.every(c=>c.kind.endsWith('Move')));
        report.choices.push({hero,hand,reroll});
      }
      await page.evaluate(()=>{
        const cards=[...inspected.doc.querySelectorAll('.exp-card')];
        (cards.find(c=>c.dataset.kind==='newMove')||cards.find(c=>c.dataset.kind==='upMove')||cards[0]).click();
      });
      await page.waitForFunction(()=>app.run.state==='play',{timeout:5000});
    }
    const healing=await page.evaluate(()=>{
      const r=app.run,p=r.player;r.enemies.clear();r.pickups.clear();r.ult.clear();r.vfx.clear();
      r.pendingLevels=0;r.pendingBlessings=[];r.evoHold=0;r.stageTime=r.survival.duration;p.hp=p.maxHp*.2;
      r.ult.charge=.37;const before=p.hp,max=p.maxHp;r.clearSurvivalRoom();const after=p.hp;
      r.collectSurvivalRewards();r.clearSurvivalRoom();
      return {before,after,again:p.hp,max,charge:r.ult.charge,shrines:r.interactables.list.filter(f=>f.kind==='recovery').length};
    });
    assert.ok(Math.abs(healing.after-healing.before-healing.max*.3)<1e-8);
    assert.equal(healing.again,healing.after);assert.equal(healing.charge,.37);assert.equal(healing.shrines,0);
    const clear=await page.evaluate(async()=>{
      const r=app.run,env=inspected.env,nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const realNow=performance.now.bind(performance);let clock=realNow();
      performance.now=()=>clock;
      try{
        r.survival.victoryPending=false;r.survival.settlementPending=false;r.offerSurvivalItem();
        r.renderWorld(0);app.r.render(0);env.drawUI(app.r.renderer,false,true);
        const wrap=r.ui.modalEl;
        for(let i=0;i<60&&[...wrap.querySelectorAll('img')].some(img=>!img.complete);i++)await nextFrame();
        await nextFrame();env.drawUI(app.r.renderer);
        const uploads=auditUIUploads,card=wrap.querySelector('.exp-card');
        const atlas=inspected.modalTransition.canvases[0],gl=app.r.renderer.getContext();
        const original=gl.texSubImage2D;let cardUploads=0;
        gl.texSubImage2D=function(...args){if(args.at(-1)===atlas)cardUploads++;return original.apply(this,args);};
        try{
          const samples=[];
          for(let i=0;i<9;i++){
            clock+=100;await nextFrame();
            if(!env.drawFrozenModal(app.r.renderer))throw Error('Reward lost the paused battlefield');
            samples.push(wrap.rewardReveal.poses.get(card).opacity);
          }
          if(cardUploads||auditUIUploads!==uploads||!samples.some(a=>a>0&&a<1)||samples.at(-1)!==1)
            throw Error('Card reveal should animate cached artwork '+JSON.stringify({cardUploads,samples}));
        }finally{gl.texSubImage2D=original;}
        clock+=600;await nextFrame();env.drawUI(app.r.renderer);
        return reviewCards();
      }finally{performance.now=realNow;}
    });
    assert.equal(clear.length,3);assert.ok(clear.every(c=>['item','newVit','upVit'].includes(c.kind)));
    await new Promise(resolve=>setTimeout(resolve,350));await shot('关卡奖励-'+hero);
    const refresh=[];
    for(const cost of [5,10]){
      const result=await page.evaluate(()=>{
        const r=app.run,gold=r.gold,old=reviewCards();inspected.doc.querySelector('[data-item-action="reroll"]').click();
        return {cost:gold-r.gold,cards:reviewCards(),old};
      });
      assert.equal(result.cost,cost);assert.equal(result.cards.length,3);
      assert.ok(result.cards.every(c=>['item','newVit','upVit'].includes(c.kind)));refresh.push(result);
    }
    await page.evaluate(()=>inspected.doc.querySelector('.exp-card').click());
    await page.waitForFunction(()=>app.run.survival.rewarded&&app.run.state==='play',{timeout:5000});
    report.clears.push({hero,healing,clear,refresh});
    const chest=await page.evaluate(()=>{
      app.run.rollChestItem(false,0,3);
      return {rows:reviewCards()};
    });
    assert.equal(chest.rows.length,3);
    assert.ok(chest.rows.every(c=>c.kind.endsWith('Move')));
    await page.evaluate(()=>inspected.doc.querySelector('.exp-card').click());
    await page.waitForFunction(()=>app.run.state==='play',{timeout:5000});report.clears.at(-1).chest=chest;
  }
  if(cardsOnly){
    console.log('Reward cards passed for both heroes:',report.choices.length,'hands,',report.clears.length,'stage rewards');
    return;
  }
  // Same hero, position, viewport and effect in both maps. Include the pet that
  // previously disappeared behind the late ground-effects pass.
  await page.evaluate(async()=>{
    await app.toMenu();
    if(!await app.startRun({species:107,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
    app.halted=true;
    window.reviewDraw=()=>{const r=app.run;r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);};
  });
  for(const stage of [1,5,8]){
    if(stage!==1)await page.evaluate(async stage=>{
      const r=app.run;r.stage=stage-1;r.state='play';r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();
    },stage);
    const view=await page.evaluate(()=>{
      const r=app.run,p=r.player;r.state='play';r.ui.hideModal();r.enemies.clear();r.vfx.clear();r.ult.clear();r.pickups.clear();
      p.pos.set(0,0,25);p.vel.set(0,0,0);p.motionView.reset(0,0,25);p.oniGaitSeconds=0;p.speedNow=0;
      r.camTarget.copy(p.pos);r.updateCamera(1);r.renderAlpha=1;
      r.vfx.ring(0,0,25,4.5,0xffdb86,.5,1,0,{matchHitRadius:true});r.vfx.update(.1);reviewDraw();
      const camera=r.r.camera,mesh=r.vfx.rings.mesh,depth=mesh.material.uniforms.uGroundDepth.value;
      const v=p.pos.clone(),point=(x,z)=>v.set(x,.24,z).project(camera).toArray();
      const left=point(-4.5,25),right=point(4.5,25),near=point(0,25+4.5*depth),far=point(0,25-4.5*depth);
      const pets=[];r.vfx.combatLayer.traverse(o=>{if(o.name.startsWith('battle-pet-'))pets.push({order:o.renderOrder,visible:o.visible});});
      return {stage:r.stage,boss:!!r.terrain.cyberPC,projection:camera.projectionMatrix.toArray(),view:camera.matrixWorldInverse.toArray(),
        pitch:r.camPitch,ringOrder:mesh.renderOrder,depth,pets,aspect:(far[1]-near[1])*844/((right[0]-left[0])*390),
        recovery:r.interactables.list.some(f=>f.kind==='recovery')};
    });
    assert.equal(view.recovery,false);assert.equal(view.projection[15],1);
    assert.ok(view.aspect>.60&&view.aspect<.62);assert.ok(view.ringOrder<1);
    assert.ok(view.pets.length&&view.pets.every(p=>p.visible&&p.order>view.ringOrder));
    await shot(stage===8?'BOSS场景与圆圈':'普通场景与圆圈-'+stage);
    const styles=await page.evaluate(()=>{
      const r=app.run;r.vfx.clear();
      for(const [x,z,style,color] of [[-5,20,2,0x67c8df],[5,20,6,0xff7940],[0,34,0,0xffdb86]])
        r.vfx.ring(x,0,z,3.5,color,.6,1,style,{matchHitRadius:true});
      r.vfx.danger.circle(6,0,35,3,0xff3028,.5);r.vfx.update(.1);reviewDraw();
      return {styles:[...r.vfx.rings.style.slice(0,r.vfx.rings.n)],depth:r.vfx.rings.mesh.material.uniforms.uGroundDepth.value,
        danger:r.vfx.danger.active[0].mesh.material.uniforms.extent.value};
    });
    assert.deepEqual(styles.styles,[2,6,0]);assert.equal(styles.danger.y/styles.danger.x,1.5);
    await shot('范围技能透视-'+stage);report.views.push({...view,styles});
    const authored=await page.evaluate(async()=>{
      const r=app.run,f=r.vfx.crafted.fireFamily;r.vfx.clear();await f.ready;
      f.ring(0,0,25,4.5,.6,1);
      f.play('eruption',-5,0,18,7,{life:.6});
      f.play('eruption',5,0,18,7,{life:.6,foreground:true});
      r.vfx.update(.14);reviewDraw();
      return f.batches.map(({mesh})=>({name:mesh.name,count:mesh.count,order:mesh.renderOrder,depth:mesh.material.uniforms.groundDepth.value}));
    });
    assert.ok(authored[3].count>=2&&authored[4].count===1);
    assert.ok(authored.slice(3).every(b=>b.order<1&&b.depth===1.5));
    report.views.at(-1).authored=authored;await shot('火焰范围与爆发分层-'+stage);
    if(stage===5){
      const queued=await page.evaluate(()=>{
        const r=app.run;r.queueBlessing('霸主祝福',1,'boss');
        return {state:r.state,pending:r.pendingBlessings.length,count:r.survival.blessingOffers.length};
      });
      assert.deepEqual(queued,{state:'play',pending:0,count:3});
      const cards=await page.evaluate(()=>{
        const r=app.run;r.player.canHold=()=>false;r.player.canTakeVitamin=()=>false;
        r.stageTime=r.survival.duration;r.clearSurvivalRoom();r.pendingLevels=0;r.survival.victoryPending=false;
        r.offerSurvivalItem();return [...inspected.doc.querySelectorAll('.exp-card')].map(c=>c.dataset.kind);
      });
      assert.deepEqual(cards,['blessing','blessing','blessing']);
      await new Promise(resolve=>setTimeout(resolve,350));await shot('霸主祝福并入过关奖励');
      const before=await page.evaluate(()=>app.run.tempMods.length);
      await page.evaluate(()=>inspected.doc.querySelector('.exp-card').click());
      await page.waitForFunction(()=>app.run.survival.rewarded&&app.run.state==='play',{timeout:5000});
      const after=await page.evaluate(()=>{const r=app.run;delete r.player.canHold;delete r.player.canTakeVitamin;return r.tempMods.length;});
      assert.equal(after,before+1);report.blessing={queued,cards,applied:true};
    }
  }
  assert.deepEqual(report.views[0].projection,report.views[2].projection);
  assert.deepEqual(report.views[0].view,report.views[2].view);
  fs.writeFileSync(path.join(dir,'rewards-and-arena.json'),JSON.stringify(report,null,2));
  console.log('Rewards, healing, shared lens and ground effects passed:',JSON.stringify({hands:report.choices.length,clears:report.clears.length,views:report.views.map(v=>({stage:v.stage,aspect:v.aspect,ringOrder:v.ringOrder}))}));
}
