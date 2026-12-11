import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

export async function reviewRoundProgression(page,dir){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  const report={};
  report.starters=await page.evaluate(async()=>{
    await app.toMenu();app.meta.profile.settings.tips=false;
    return [...app.meta.profile.league];
  });
  assert.deepEqual(report.starters,[4,107]);
  await page.evaluate(()=>inspected.doc.querySelector('[data-action="collect"]').click());
  await page.waitForFunction(()=>app.screen?.querySelector('[data-hero="107"]'));
  report.shop=await page.evaluate(()=>[...app.screen.querySelectorAll('[data-hero]')].map(n=>Number(n.dataset.hero)));
  assert.ok(!report.shop.includes(16)&&report.shop.includes(4)&&report.shop.includes(107));
  await page.evaluate(()=>inspected.doc.querySelector('[data-hero="107"]').click());
  await page.waitForFunction(()=>app.meta.profile.lastSpecies===107&&app.shopPreview?.active&&app.shopPreview.run.player.speciesId===107);
  await page.evaluate(()=>{app.shopPreview.draw(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);});
  await page.screenshot({path:path.join(dir,'two-starters-shop.png')});
  const oniWidths=[];
  for(const move of ['hop',33]){
    await page.evaluate(move=>app.screen.querySelector('[data-action="preview-'+move+'"]').click(),move);
    await page.waitForFunction(move=>app.shopPreview.active&&app.shopPreview.move===move&&
      app.shopPreview.run.sprites.getMonster(92,'青行灯').ready,{},move);
    const impact=await page.evaluate(move=>{
      const demo=app.shopPreview,r=demo.run,e=r.enemies,id=e.firstAlive;
      const damage=()=>move===33?r.player.moves[0].damageDone:e.maxHp[id]-e.hp[id];
      const before=damage();
      for(let frame=0;frame<90&&damage()===before;frame++)demo.draw(1/30);
      const batch=r.sprites.getMonster(e.species[id],e.glyphWords[id]).zxGroup;
      inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
      return {damage:damage()-before,drawn:batch.count,highlight:batch.aFx.array[0],squash:e.squash[id]};
    },move);
    oniWidths.push(await page.evaluate(()=>app.shopPreview.previewWidth));
    await page.screenshot({path:path.join(dir,'shop-impact-'+move+'.png')});
    assert.ok(impact.damage>0&&impact.drawn===1&&impact.squash>0,JSON.stringify(impact));
    assert.ok(impact.highlight<=.2,'the target texture remains visible on contact: '+JSON.stringify(impact));
    const settled=await page.evaluate(()=>{
      const demo=app.shopPreview,e=demo.run.enemies,id=e.firstAlive;
      for(let frame=0;frame<6;frame++)demo.draw(1/30);
      return {flash:e.flash[id],squash:e.squash[id]};
    });
    assert.equal(settled.flash,0);
    assert.ok(settled.squash<impact.squash*.2,'the stationary target recovers between hits');
  }
  await page.evaluate(()=>app.screen.querySelector('[data-action="preview-49002"]').click());
  await page.waitForFunction(()=>app.shopPreview.active&&app.shopPreview.move===49002);
  assert.ok(oniWidths.every(width=>width===oniWidths[0]));
  assert.equal(oniWidths[0],await page.evaluate(()=>app.shopPreview.previewWidth));
  report.shopLoveHops=await page.evaluate(()=>{
    const demo=app.shopPreview,p=demo.run.player,ends=[];
    for(let frame=0;frame<105&&ends.length<2;frame++){
      const hop=p.oniLoveHop;
      demo.draw(1/20);
      if(hop&&!p.oniLoveHop)ends.push({beat:hop.beat,distance:p.pos.distanceTo(demo.origin)});
    }
    inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
    return ends;
  });
  assert.equal(report.shopLoveHops.length,2);
  for(const end of report.shopLoveHops)assert.ok(end.beat===3&&end.distance<.01,JSON.stringify(end));
  await page.screenshot({path:path.join(dir,'shop-hop-return.png')});
  await page.evaluate(()=>app.screen.querySelector('[data-action="preview-49003"]').click());
  await page.waitForFunction(()=>app.shopPreview.active&&app.shopPreview.move===49003);
  report.shopRolls=await page.evaluate(()=>{
    const demo=app.shopPreview,{player,enemies}=demo.run,id=enemies.firstAlive;
    const homeX=enemies.x[id],homeZ=enemies.z[id],move=player.moves[0],cycles=[];
    let cycle,damageAtStart;
    for(let frame=0;frame<240&&cycles.length<3;frame++){
      const previous=player.oniRoll;
      demo.draw(1/20);
      const offset=Math.hypot(enemies.x[id]-homeX,enemies.z[id]-homeZ);
      if(player.oniRoll && player.oniRoll!==previous){
        cycle={start:frame/20,startOffset:offset,peak:0};
        damageAtStart=move.damageDone;
      }
      if(cycle){
        cycle.peak=Math.max(cycle.peak,offset);
        if(!player.oniRoll){
          cycle.damage=move.damageDone-damageAtStart;
          cycles.push(cycle);cycle=null;
        }
      }
    }
    return cycles;
  });
  assert.equal(report.shopRolls.length,3,'three complete rolls replay from one tap');
  for(const cycle of report.shopRolls){
    assert.ok(cycle.startOffset<.15&&cycle.peak>.5&&cycle.peak<3.5&&cycle.damage>0,JSON.stringify(cycle));
  }
  await page.evaluate(()=>inspected.doc.querySelector('[data-action="home"]').click());
  await page.evaluate(()=>{app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);});
  await page.screenshot({path:path.join(dir,'zhenzhen-free-home.png')});
  await page.evaluate(async()=>{
    if(!await app.startRun({species:4,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
    app.halted=true;const r=app.run,p=r.player;r.state='play';r.ui.hideModal();r.godMode=true;
    r.queueLevelUp=()=>{};r.director.update=()=>{};r.enemies.clear();r.vfx.clear();
    Object.assign(r.meta.profile.settings,{ultQuiet:true,damageNumbers:false,tips:false});
    p.pos.set(0,0,25);p.vel.set(0,0,0);p.motionView.reset(0,0,25);r.camTarget.copy(p.pos);r.updateCamera(1);
    const id=r.enemies.spawn(107,5,25,1,1,0);r.enemies.hp[id]=r.enemies.maxHp[id]=1e8;r.enemies.speed[id]=0;
    window.roundFired=[];window.oldFireVisuals=0;
    const attack=p.attackAnim;p.attackAnim=function(...args){roundFired.push(r.time);return attack.apply(this,args);};
    const old=r.vfx.crafted.fireFamily.ultimate;r.vfx.crafted.fireFamily.ultimate=function(...args){oldFireVisuals++;return old.apply(this,args);};
    window.roundAdvance=frames=>{
      const draw=r.renderWorld,hud=r.ui.hud;r.renderWorld=r.ui.hud=()=>{};
      for(let i=0;i<frames;i++){
        const e=r.enemies;e.x[id]=5;e.z[id]=25;e.kx[id]=e.kz[id]=e.vx[id]=e.vz[id]=0;r.update(1/30);
      }
      r.renderWorld=draw;r.ui.hud=hud;
    };
    window.roundDraw=()=>{r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);};
    roundDraw();
  });
  report.ultimate=await page.evaluate(()=>{
    const r=app.run,p=r.player;roundAdvance(120);
    const base={attackSpeed:p.stats.attackSpeed,casts:roundFired.length};roundFired.length=0;
    r.ult.charge=1;r.ult.fire();roundAdvance(30);roundDraw();
    const glow=[...r.sprites.glyphGroups.values()].some(g=>g.count&&g.material.uniforms.uSpiritBurst?.value===1);
    return {name:r.ult.name,base,boost:{attackSpeed:p.stats.attackSpeed},glow,oldFireVisuals};
  });
  await page.screenshot({path:path.join(dir,'qingfangzhu-burst-glow.png')});
  Object.assign(report.ultimate,await page.evaluate(()=>{
    const r=app.run,p=r.player;roundAdvance(90);const boostedCasts=roundFired.length;
    roundAdvance(75);roundDraw();
    return {boostedCasts,after:p.stats.attackSpeed,active:r.ult.active,
      glowAfter:[...r.sprites.glyphGroups.values()].some(g=>g.count&&g.material.uniforms.uSpiritBurst?.value>0),oldFireVisuals};
  }));
  await page.screenshot({path:path.join(dir,'qingfangzhu-burst-ended.png')});
  const u=report.ultimate;assert.equal(u.name,'火力全开');assert.equal(u.boost.attackSpeed/u.base.attackSpeed,5);
  assert.ok(u.boostedCasts>=u.base.casts*3.5);assert.equal(u.after,u.base.attackSpeed);
  assert.ok(u.glow&&!u.glowAfter);assert.equal(u.active,0);assert.equal(u.oldFireVisuals,0);
  await page.evaluate(()=>{
    const r=app.run;r.meta.profile.settings.ultQuiet=false;r.ult.charge=1;r.ult.fire();
    roundAdvance(3);
    if(r.ult.castBanner)r.ult.castBanner.start=performance.now()-400;
    else if(!inspected.doc.querySelector('[data-ui-layer="boss-arrival"][data-kind="ultimate"]'))throw Error('Missing ultimate title');
    roundDraw();
  });
  await page.screenshot({path:path.join(dir,'qingfangzhu-burst-title.png')});
  report.choices=[];
  for(const stage of [1,4]){
    if(stage===4)await page.evaluate(async()=>{const r=app.run;r.stage=3;r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();});
    const choices=await page.evaluate(()=>{
      const r=app.run,p=r.player;r.enemies.clear();r.pickups.clear();r.ult.clear();r.timers.length=0;r.anims.length=0;
      r.state='play';r.ui.hideModal();r.evoHold=0;r.ult.castPending=false;r.pendingLevels=0;r.stageCleared=false;
      delete r.queueLevelUp;r.survival.levelChoices=0;r.tryEvolve=()=>false;r.ui.experienceReady=()=>true;
      let levelHands=0,exitHands=0,pick,offer;
      const show=r.ui.showLevelUp,item=r.ui.showItemChoice;
      r.ui.showLevelUp=(_r,cards,choose)=>{levelHands++;pick=choose;offer=cards[0];};
      r.ui.showItemChoice=(_r,keys,choose)=>{exitHands++;choose(keys[0]);};
      p.addXp(5000);
      for(let guard=0;r.pendingLevels&&guard<10;guard++){
        if(!pick){r.state='play';r.doLevelUp();}
        if(!pick)throw Error('Upgrade did not open');const cb=pick;pick=null;cb(offer);
      }
      r.stageCleared=true;p.addXp(5000);
      r.survival.itemPending=true;r.survival.rewarded=false;r.survival.selected=null;
      r.state='play';r.offerSurvivalItem();
      r.ui.showLevelUp=show;r.ui.showItemChoice=item;
      return {stage:r.stage,levelHands,exitHands,level:p.level,trained:r.trainedLevels,pending:r.pendingLevels};
    });
    assert.equal(choices.levelHands+choices.exitHands,stage===1?2:3);assert.equal(choices.pending,0);
    assert.ok(choices.trained>0);report.choices.push(choices);
  }
  await page.evaluate(async()=>{
    if(!await app.startRun({species:107,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
    app.halted=true;const r=app.run,p=r.player;r.state='play';r.ui.hideModal();r.enemies.clear();r.godMode=true;
    p.pos.set(0,0,25);p.vel.set(0,0,0);p.motionView.reset(0,0,25);p.renderScale*=2.4;
    r.camTarget.copy(p.pos);r.updateCamera(1);p.facing.set(0,1);p.oniGaitSeconds=0;
    r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
  });
  await page.screenshot({path:path.join(dir,'zhenzhen-teeth-restored.png')});
  const art=await page.evaluate(()=>{
    const sprites=app.run.sprites,image=sprites.getMonster(107,'震震').material.uniforms.zxGlyph.value.image;
    const [left,bottom,right,top]=sprites.smallOniFrame(0,0).rect;
    const ctx=image.getContext('2d'),fangs=[.25,.75].map(u=>{
      const x=Math.floor((left+(right-left)*u)*image.width);
      const y=Math.floor((1-top+(top-bottom)*.78)*image.height);
      return [...ctx.getImageData(x,y,1,1).data];
    });
    const motion=[];
    for(let row=0;row<8;row++)for(let tick=0;tick<120;tick++){
      const {width,height,lift}=sprites.smallOniFrame(row,tick/24);
      motion.push(Math.round(width*144),Math.round(height*144),Math.round(lift/.027));
    }
    return {fangs,motion};
  });
  const original=sharp(fileURLToPath(new URL('../../resources/public/assets/glyphs/xiaoheipang.webp',import.meta.url)));
  const {height}=await original.metadata();
  const raw=await original.extract({left:0,top:height-8,width:120,height:8}).ensureAlpha().raw().toBuffer();
  const motion=[];
  for(let i=0;i<raw.length;i+=4)motion.push(raw[i],raw[i+1],raw[i+2]&127);
  assert.deepEqual(art.motion,motion,'all eight directions retain the original 120 measured poses');
  assert.ok(art.fangs.every(p=>p[3]===255&&p[0]>160&&p[2]>100),'both pale fangs remain opaque');
  report.teeth={fangs:art.fangs,metadataPreserved:true};
  await page.evaluate(async()=>{await app.toMenu();inspected.doc.querySelector('[data-action="collect"]').click();});
  await page.waitForFunction(()=>app.screen?.querySelector('[data-hero="4"]'));
  await page.evaluate(()=>inspected.doc.querySelector('[data-hero="4"]').click());
  await page.waitForFunction(()=>app.shopPreview?.active&&app.shopPreview.run.player.speciesId===4);
  await page.evaluate(()=>app.screen.querySelector('[data-action="preview-0"]').click());
  await page.waitForFunction(()=>app.shopPreview.active&&app.shopPreview.move===0);
  report.shopBurst=await page.evaluate(()=>{
    const preview=app.shopPreview,r=preview.run;
    for(let i=0;i<30;i++)preview.draw(1/30);
    r.player.facing.set(-1,0);preview.draw(0);
    inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
    return {attackSpeed:r.player.stats.attackSpeed,damage:r.player.moves[0]?.damageDone,glow:[...r.sprites.glyphGroups.values()].some(g=>g.count&&g.material.uniforms.uSpiritBurst?.value===1)};
  });
  assert.ok(report.shopBurst.glow&&report.shopBurst.damage>0);assert.equal(report.shopBurst.attackSpeed,report.ultimate.boost.attackSpeed);
  await page.screenshot({path:path.join(dir,'qingfangzhu-shop-burst.png')});
  fs.writeFileSync(path.join(dir,'round-progression.json'),JSON.stringify(report,null,2));
  console.log('Round progression:',JSON.stringify(report));
}
