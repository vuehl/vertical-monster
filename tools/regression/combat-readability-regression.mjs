import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewCombatReadability(page,dir,{baseline=false}={}){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  await page.evaluate(async()=>{
    await app.toMenu();app.meta.profile.settings.tips=false;app.meta.profile.settings.showBanners=false;
    if(!await app.startRun({species:107,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
    app.halted=true;
    const r=app.run,p=r.player;r.state='play';r.ui.hideModal();r.godMode=true;r.director.update=r.queueLevelUp=()=>{};
    r.enemies.clear();r.vfx.clear();r.pickups.clear();r.projectiles.clear();r.ult.clear();
    Object.assign(r.meta.profile.settings,{tips:false,ultQuiet:true,damageNumbers:true});
    p.moves=Array(4).fill(null);p.pos.set(0,0,25);p.vel.set(0,0,0);p.grounded=true;p.speedNow=0;p.oniGaitSeconds=0;
    p.motionView.reset(0,0,25);r.camTarget.copy(p.pos);r.updateCamera(1);r.renderAlpha=1;
    r.input.stickX=r.input.stickY=0;r.ui.touch.stickDriving=true;
    window.readabilityDraw=()=>{const r=app.run;r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);};
  });
  const report={};
  report.lantern=await page.evaluate(()=>{
    const r=app.run,e=r.enemies,p=r.player,id=e.spawn(92,4,25,1,1,0);
    e.hp[id]=e.maxHp[id]=1e6;
    for(let i=0;i<120;i++)e.update(1/60);
    const pose=r.sprites.monsterFrame('青行灯',0,0),floor=r.terrain.surface(e.x[id],e.z[id]);
    const hover=e.y[id]-floor+(pose?.lift??0)*e.scale[id];
    window.readabilityEnemyUpdate=e.update;
    e.update=()=>e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);
    window.readabilityTarget=id;
    return {hover,bodyHeight:e.hgt[id],radius:e.radius[id],types:e.typesOf(id)};
  });
  report.standing=await page.evaluate(()=>{
    const r=app.run,p=r.player,e=r.enemies,id=readabilityTarget;
    let contacts=0,damage=0;const original=r.combat.hit.bind(r.combat);
    r.combat.hit=(id,amount,options)=>{const dealt=original(id,amount,options);if(options?.slot==null){contacts++;damage+=dealt;}return dealt;};
    const render=r.renderWorld,hud=r.ui.hud;r.renderWorld=r.ui.hud=()=>{};
    for(let i=0;i<120;i++){
      e.x[id]=p.pos.x+4;e.z[id]=p.pos.z;e.kx[id]=e.kz[id]=e.vx[id]=e.vz[id]=0;e.update();
      r.walkBudget=1.6;r.simulate(1/60);
    }
    r.renderWorld=render;r.ui.hud=hud;
    return {contacts,damage,enemyHp:e.hp[id],gait:p.oniGaitSeconds};
  });
  report.impact=await page.evaluate(()=>{
    const r=app.run,p=r.player;p.oniGaitSeconds=12/24;r.vfx.clear();
    r.walkBudget=1.6;r.simulate(1/24);r.vfx.update(.05);readabilityDraw();
    return {rings:r.vfx.rings.n,radii:[...r.vfx.rings.r1.slice(0,r.vfx.rings.n)]};
  });
  await page.screenshot({path:path.join(dir,'zhenzhen-basic-attack.png')});
  report.visibility=await page.evaluate(()=>{
    const r=app.run,p=r.player;r.enemies.clear();r.vfx.clear();r.ult.clear();
    p.oniGaitSeconds=0;p.speedNow=0;p.hp=45;p.flash=.7;p.invisT=1;p.iframes=.2;
    readabilityDraw();
    const frame=p.oniHeroFrame,batch=r.sprites.getPlayerGlyph(p.speciesId,p.speciesId,undefined,frame);
    return {playerMaterial:batch.zxOriginalGlyph,enemyDissolve:batch.material.fragmentShader.includes('float diss = vFx.y;'),
      flash:batch.zxGroup.aFx.array[0],alphaMode:batch.material.transparent};
  });
  await page.screenshot({path:path.join(dir,'zhenzhen-smoke-hit.png')});
  if(!baseline){
    assert.ok(report.lantern.hover>=0&&report.lantern.hover<.6,'lantern stays close to its ground collider');
    assert.ok(report.standing.contacts>=2&&report.standing.damage>0,'a stationary hero automatically attacks nearby lanterns');
    assert.ok(report.visibility.playerMaterial&&!report.visibility.enemyDissolve,'invisibility never enters the enemy death dissolve');
    assert.ok(report.visibility.flash<=.351,'hit feedback preserves the character colors');
    assert.equal(report.impact.rings,2,'a landing paints smoke and a clearly defined impact rim');
  }
  if(!baseline){
    await page.evaluate(async()=>{
      const r=app.run;r.enemies.update=readabilityEnemyUpdate;r.player.invisT=r.player.flash=r.player.iframes=0;
      r.stage=2;r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();
      r.state='play';r.ui.hideModal();r.enemies.clear();r.vfx.clear();r.player.pos.set(0,0,25);
      r.player.motionView.reset(0,0,25);r.camTarget.copy(r.player.pos);r.updateCamera(1);
    });
    await page.waitForFunction(()=>app.run.sprites.getMonster(104,'篦齿婆').ready);
    report.comb=await page.evaluate(()=>{
      const r=app.run,e=r.enemies,p=r.player,out=[];
      for(const fps of [30,60])for(const [name,dx,dz] of [['right',1,0],['down',0,1]]){
        e.clear();const id=e.spawnBichipo(0,25,1,1);p.pos.set(dx*12,0,25+dz*29);
        e.fx[id]=dx;e.fz[id]=dz;let phase,cycles=0,lift=0,roll=0,compression=0;
        for(let i=0;i<fps;i++){
          r.time+=1/fps;r.realDt=1/fps;e.update(1/fps);r.renderWorld(0);
          const w=e.combWalks[id];if(phase!==undefined)cycles+=(w.phase-phase+1)%1;phase=w.phase;
          lift=Math.max(lift,w.lift);roll=Math.max(roll,Math.abs(w.roll));compression=Math.max(compression,w.compression);
        }
        out.push({fps,name,cycles,lift,roll,compression});
      }
      p.pos.set(0,0,25);p.motionView.reset(0,0,25);r.camTarget.copy(p.pos);r.updateCamera(1);
      e.clear();r.vfx.clear();
      window.readabilityDeath=e.spawnBichipo(3,23,1,1);readabilityDraw();
      return out;
    });
    for(const c of report.comb){assert.ok(c.cycles>0&&c.cycles<=1.851);assert.ok(c.lift>.12&&c.compression>.6);assert.ok(c.roll<=.151);}
    report.death=[];
    for(const age of [0,.35,.7,.95]){
      const frame=await page.evaluate(age=>{
        const r=app.run,e=r.enemies,id=readabilityDeath;e.dying[id]=.35*(1-age);e.flash[id]=0;
        readabilityDraw();const batch=r.sprites.getMonster(104,'篦齿婆',0,true);
        const group=batch.zxGroup||batch;
        return {age,shader:batch.material.fragmentShader.includes('bodyAlpha')&&!batch.material.userData.enemyShatter,noise:batch.material.fragmentShader.includes('float diss = vFx.y;'),
          alpha:batch.material.transparent,liveDepth:r.sprites.getMonster(104,'篦齿婆').material.depthWrite,scale:group.aSize.array[1]};
      },age);
      assert.ok(frame.shader&&!frame.noise&&frame.alpha&&frame.liveDepth);report.death.push(frame);
      await page.screenshot({path:path.join(dir,'enemy-death-'+age+'.png')});
    }
    assert.equal(report.death.at(-1).scale,report.death[0].scale,'death removes the intact body without separating sprite pieces');
    report.icons=[];report.choices=[];
    for(const hero of [107,4]){
      await page.evaluate(async hero=>{
        await app.toMenu();app.meta.profile.settings.tips=false;
        if(!await app.startRun({species:hero,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
        app.halted=true;const r=app.run;r.state='play';r.ui.hideModal();r.godMode=true;r.director.update=()=>{};
        r.enemies.clear();r.vfx.clear();r.ult.clear();await r.ui.prepareEntryIcons();
        r.player.pos.set(0,0,25);r.player.motionView.reset(0,0,25);r.camTarget.copy(r.player.pos);r.updateCamera(1);
        inspected.doc.querySelectorAll('.run-hint,.zx-intro,.banner').forEach(n=>n.remove());
      },hero);
      for(const progress of [0,.25,.75,1]){
        const icon=await page.evaluate(progress=>{
          const r=app.run;r.ult.charge=progress;r.ult.active=0;r.ult.readyFlashAt=null;readabilityDraw();
          const c=inspected.doc.querySelector('.zx-ult-progress'),g=c.getContext('2d');
          const data=g.getImageData(0,0,c.width,c.height).data;
          const at=(x,y)=>{const i=(Math.round(y*c.height/84)*c.width+Math.round(x*c.width/84))*4;return [...data.slice(i,i+4)];};
          return {progress:Number(c.dataset.progress),key:c.readyFace.dataset.referenceUltimate,top:at(42,2),right:at(82,42),bottom:at(42,82),left:at(2,42),corner:at(0,0),bar:!!inspected.doc.querySelector('.zx-ult-charge')};
        },progress);
        assert.equal(icon.progress,progress);assert.equal(icon.key,hero===107?'slam':'fire');assert.equal(icon.bar,false);assert.equal(icon.corner[3],0);
        if(progress===0)assert.ok(icon.right[0]<80&&icon.left[0]<80);
        if(progress===.75)assert.ok(icon.right[0]+icon.right[1]+icon.right[2]>400&&icon.bottom[0]+icon.bottom[1]+icon.bottom[2]>400);
        if(progress===1)assert.ok(icon.left[0]>200);
        report.icons.push({hero,...icon});await page.screenshot({path:path.join(dir,'ultimate-ring-'+hero+'-'+progress+'.png')});
      }
      await page.evaluate(()=>{const r=app.run;r.ult.clear();r.tryEvolve=()=>false;r.ui.experienceReady=()=>true;r.rerolls=100;r.gold=1000;r.ui.hideModal();r.state='play';});
      for(let round=0;round<9;round++){
        const selection=await page.evaluate(round=>{
          const r=app.run;r.pendingLevels=1;r.state='play';r.doLevelUp();
          const cards=[...inspected.doc.querySelectorAll('.exp-card')];
          const rows=cards.map(n=>({kind:n.dataset.kind,name:n.querySelector('.exp-card-name')?.textContent}));
          const pick=cards.find(n=>n.dataset.kind==='newMove')||cards.find(n=>n.dataset.kind.endsWith('Move'));
          if(!pick)throw Error('No skill in level-up choices');window.readabilityPick=pick;readabilityDraw();
          return {round,source:'level',rows,chosen:pick.querySelector('.exp-card-name').textContent,kind:pick.dataset.kind};
        },round);
        assert.equal(selection.rows.length,3);assert.ok(selection.rows.every(n=>n.kind.endsWith('Move')));
        if(round===0){
          await new Promise(resolve=>setTimeout(resolve,500));await page.evaluate(()=>readabilityDraw());
          await page.screenshot({path:path.join(dir,'skill-choice-'+hero+'.png')});
        }
        await page.evaluate(()=>readabilityPick.click());
        await page.waitForFunction(()=>app.run.state==='play',{timeout:5000});
        report.choices.push({hero,...selection});
      }
      const owned=await page.evaluate(()=>app.run.player.moves.filter(Boolean).map(m=>({id:m.def.id,name:m.def.name})));
      assert.ok(new Set(report.choices.filter(c=>c.hero===hero).flatMap(c=>c.rows.map(row=>row.name))).size>=3,'the offered skills remain varied across a whole run');
      if(hero===107)assert.deepEqual(new Set(owned.map(m=>m.id)),new Set([33,49002,49003]));
      else assert.ok(!owned.some(m=>m.id===53),'removed flame spray is never learned');
      const clear=await page.evaluate(()=>{
        const r=app.run;r.ui.hideModal();r.pendingLevels=0;r.state='play';r.stageCleared=true;
        Object.assign(r.survival,{itemPending:true,rewarded:false,victoryPending:false,settlementPending:false});
        r.pickups.clear();r.offerSurvivalItem();readabilityDraw();
        return r.survival.cardKeys.map(o=>typeof o==='string'?{kind:'item',key:o}:o);
      });
      assert.equal(clear.length,3);assert.ok(clear.every(o=>o.kind==='item'||o.kind==='newVit'||o.kind==='upVit'));
      await new Promise(resolve=>setTimeout(resolve,500));await page.evaluate(()=>readabilityDraw());
      await page.screenshot({path:path.join(dir,'clear-choice-'+hero+'.png')});
      const reroll=await page.evaluate(()=>{
        const r=app.run,gold=r.gold,old=r.survival.cardKeys.map(o=>typeof o==='string'?o:o.key);
        inspected.doc.querySelector('[data-item-action="reroll"]').click();
        return {cost:gold-r.gold,old,rows:r.survival.cardKeys};
      });
      assert.equal(reroll.cost,5);assert.ok(reroll.rows.some(o=>!reroll.old.includes(typeof o==='string'?o:o.key)));
      await page.evaluate(()=>inspected.doc.querySelector('.exp-card').click());
      await page.waitForFunction(()=>app.run.survival.rewarded&&app.run.state==='play',{timeout:5000});
      report.choices.push({hero,source:'clear',rows:clear,reroll});
      const chest=await page.evaluate(()=>{
        const r=app.run;r.rollChestItem(false,0,3);
        const rows=[...inspected.doc.querySelectorAll('.exp-card')].map(n=>({kind:n.dataset.kind,name:n.querySelector('.exp-card-name')?.textContent}));
        [...inspected.doc.querySelectorAll('.exp-card')].find(n=>n.dataset.kind.endsWith('Move')).click();
        return rows;
      });
      assert.equal(chest.length,3);assert.ok(chest.every(o=>o.kind.endsWith('Move')));
      await page.waitForFunction(()=>app.run.state==='play',{timeout:5000});
      report.choices.push({hero,source:'chest',rows:chest});
    }
  }
  fs.writeFileSync(path.join(dir,'combat-readability.json'),JSON.stringify(report,null,2));
  console.log('Combat readability:',JSON.stringify(report));
}
