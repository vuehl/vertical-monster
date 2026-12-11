import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewOniControls(page,dir){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  const report={pools:[],skills:[],icons:[]};
  for(const hero of [4,107]){
    await page.evaluate(async hero=>{
      await app.toMenu();app.meta.profile.settings.tips=false;
      if(app.meta.profile.lastSpecies!==hero)inspected.doc.querySelector('[data-action="hero-next"]').click();
    },hero);
    await page.waitForFunction(()=>typeof app.screen?._journeyIdle==='function');
    await page.evaluate(()=>{app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer,true);});
    await new Promise(resolve=>setTimeout(resolve,160));
    await page.evaluate(()=>{app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer,true);});
    await page.screenshot({path:path.join(dir,'home-'+hero+'.png')});
    await page.evaluate(async hero=>{
      if(!await app.startRun({species:hero,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
      app.halted=true;const r=app.run;r.state='play';r.ui.hideModal();r.godMode=true;
      r.queueLevelUp=r.director.update=()=>{};r.enemies.clear();
    },hero);
    for(const state of ['charging','ready','active']){
      const icon=await page.evaluate(async({hero,state})=>{
        const r=app.run;await r.ui.prepareEntryIcons();
        r.ult.charge=state==='ready'?1:state==='charging'?.4:0;r.ult.active=state==='active'?1:0;
        r.ult.readyFlashAt=r.time-.5;r.ult.readyBlinkAt=r.time-1.4;
        r.ui.ultHud(r);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
        const canvas=inspected.doc.querySelector('.zx-ult-progress'),face=canvas.readyFace;
        const scaled=inspected.doc.createElement('canvas');scaled.width=canvas.width;scaled.height=canvas.height;
        const ctx=scaled.getContext('2d'),unit=canvas.width/84;ctx.setTransform(unit,0,0,unit,0,0);ctx.drawImage(face,5,5,74,74);
        const source=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        const shown=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
        let alphaDifference=0,colorDifference=0,maxColorDelta=0,orange=0,blue=0,shownColored=0;
        for(let i=0;i<source.length;i+=4){
          const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);
          if(Math.hypot(x-canvas.width/2,y-canvas.height/2)>38*unit)continue;
          // Scaling a dimmed, premultiplied edge can round its alpha by one byte.
          if(Math.abs(source[i+3]-shown[i+3])>1)alphaDifference++;
          if(source[i+3]>200){
            const delta=Math.max(...[0,1,2].map(c=>Math.abs(source[i+c]-shown[i+c])));
            maxColorDelta=Math.max(maxColorDelta,delta);
            if(delta>2)colorDifference++;
            if(Math.max(shown[i],shown[i+1],shown[i+2])-Math.min(shown[i],shown[i+1],shown[i+2])>2)shownColored++;
            if(source[i]>source[i+1]*1.3&&source[i]>source[i+2]*1.4)orange++;
            if(source[i+2]>source[i]*1.2&&source[i+1]>source[i]*1.1)blue++;
          }
        }
        return {hero,state,key:face.dataset.referenceUltimate,bodyGlow:!!r.player.readyBatch,alphaDifference,colorDifference,maxColorDelta,orange,blue,shownColored,
          corners:[3,(face.width-1)*4+3,(face.width*(face.height-1))*4+3,source.length-1].map(i=>shown[i])};
      },{hero,state});
      assert.equal(icon.key,hero===4?'fire':'slam');assert.equal(icon.alphaDifference,0,'the outer charge ring leaves the supplied silhouette intact');
      assert.deepEqual(icon.corners,[0,0,0,0],'atlas surround is transparent');
      assert.ok((hero===4?icon.orange:icon.blue)>1000,'correct reference image for this hero');
      if(state==='ready'){
        assert.equal(icon.bodyGlow,hero!==107,'The charged oni uses its HUD icon without a body outline');
        assert.ok(icon.shownColored>1000 && icon.colorDifference>1000,'the charged seal restores the hero colors and ready shimmer');
      }else{
        assert.equal(icon.shownColored,0,'the spent and recharging seals use the grayscale artwork');
        assert.ok(icon.colorDifference>1000);
      }
      report.icons.push(icon);await page.screenshot({path:path.join(dir,'ultimate-'+hero+'-'+state+'.png')});
    }
    await page.evaluate(()=>app.run.ult.clear());
    const lastStage=await page.evaluate(()=>app.run.survival.stageCount);
    for(const stage of new Set([1,3,4,lastStage-1,lastStage])){
      if(stage>1)await page.evaluate(async stage=>{
        const r=app.run;r.stage=stage-1;r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();
      },stage);
      const result=await page.evaluate(()=>{
        const r=app.run,p=r.player,e=r.enemies;e.clear();const spawns=[];
        // Ordinary, elite and summoned/horde requests share the actual spawn path.
        for(const flags of [0,1,512])for(const requested of [4,5,6,107,92,104,16]){
          e.clear();const id=e.spawn(requested,p.pos.x+4,p.pos.z,1,1,flags);
          if(r.survival.boss){
            if(id>=0)throw Error('The final boss room admitted an ordinary spawn');
            continue;
          }
          if(id<0)throw Error('Ordinary spawn rejected in stage '+r.stage+' for '+requested+' with flags '+flags);
          spawns.push({requested,flags,species:e.species[id],word:e.glyphWords[id]});
          if(r.stage===4 && flags===1 && e.glyphWords[id]==='震震' && requested===107){
            if(!(e.flags[id]&1))throw Error('Expected a fourth-room elite');
            for(const attack of [false,true]){
              e.atkAnim[id]=attack?.175:0;
              r.renderWorld(0);
              const batch=attack?r.sprites.getSmallOniEnemy(107,true):r.sprites.getMonster(107,'震震');
              if(!batch.count||batch.zxGroup.aFx.array[2]!==0)throw Error('Unexpected outline on elite oni');
            }
            e.retreatSurvivalWave();
            if(e.retreat?.actors[0]?.variant!==0)throw Error('Retreat restored the elite oni outline');
          }
        }
        e.clear();return {hero:r.startSpecies,stage:r.stage,pool:r.survival.monsters.map(m=>m.name),spawns};
      });
      const own=hero===4?'青坊主':'震震';
      assert.equal(result.stage,stage);
      assert.ok(!result.pool.includes(own));assert.ok(result.spawns.every(s=>s.word!==own));
      report.pools.push(result);
    }
  }
  await page.evaluate(async()=>{
    await app.toMenu();
    if(!await app.startRun({species:107,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
    app.halted=true;const r=app.run;r.state='play';r.ui.hideModal();r.godMode=true;
    r.ui.setAutoSkills(true);
    r.queueLevelUp=r.director.update=()=>{};
    Object.assign(r.meta.profile.settings,{tips:false,ultQuiet:true,damageNumbers:false});
    window.controlDraw=r.renderWorld.bind(r);
    r.renderWorld=r.ui.hud=()=>{};
    const e=r.enemies;e.update=()=>{e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);};
    window.controlHit=r.combat.hit.bind(r.combat);
  });
  // Tap the exported game's button during each automatic attack, including a hop in midair.
  for(const [move,key] of [[49002,'oniLoveHop'],[49003,'oniRoll'],[33,'oniCharge']]){
    const result=await page.evaluate(({move,key})=>{
      const r=app.run,p=r.player,e=r.enemies,u=r.ult,dt=1/30;
      u.clear();e.clear();r.stageTime=0;
      p.moves=Array(4).fill(null);p.pos.set(0,0,25);p.vel.set(0,0,0);p.grounded=true;
      const id=e.spawn(92,2,25,1,1);e.hp[id]=e.maxHp[id]=1e8;e.update();
      p.addMove(move);p.moves[0].timer=0;
      for(let i=0;i<60&&!(p[key]?.time>=.22);i++)r.simulate(dt);
      if(!p[key]||(key==='oniLoveHop'&&p.grounded))throw Error('Missing active attack: '+key);
      p.moves[0].timer=100;
      u.charge=.9999;u.update(dt);r.ui.touch.update(r,null);r.ui.ultHud(r);
      inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
      const button=r.ui.touch.ult,box=button.getBoundingClientRect(),view=inspected.env.entryViewport();
      const tap=()=>window.tap(view.x+box.x+box.width/2,view.y+box.y+box.height/2);
      const uses=u.uses,ready=button.getAttribute('aria-disabled')==='false';
      let impacts=0;
      r.combat.hit=(target,damage,options)=>{
        if(target===id&&options?.slot===8)impacts++;
        return controlHit(target,damage,options);
      };
      try{
        tap();r.simulate(dt);r.input.endFrame();
        const started=!!p.oniSlam&&!p[key]&&u.charge===0;
        tap();r.simulate(dt);r.input.endFrame();
        for(let i=0;i<60&&p.oniSlam;i++)r.simulate(dt);
        return {ready,started,uses:u.uses-uses,impacts,finished:!p.oniSlam};
      }finally{r.combat.hit=controlHit;}
    },{move,key});
    assert.deepEqual(result,{ready:true,started:true,uses:1,impacts:1,finished:true},key+' ultimate tap: '+JSON.stringify(result));
  }
  for(const takeover of [false,true])for(const hz of [30,60])for(const [move,key] of [[33,'oniCharge'],[49002,'oniLoveHop'],[49003,'oniRoll']]){
    const result=await page.evaluate(({hz,move,key,takeover})=>{
      const r=app.run,p=r.player,e=r.enemies,dt=1/hz;
      r.ult.clear();r.timers.length=r.anims.length=0;r.enemies.clear();r.vfx.clear();r.hitstopT=0;r.stageTime=0;
      p.moves=Array(4).fill(null);p.pos.set(0,0,25);p.vel.set(0,0,0);p.grounded=true;p.dead=false;
      p.kx=p.kz=p.crowdX=p.crowdZ=0;p.motionView.reset(0,0,25);r.camTarget.copy(p.pos);r.updateCamera(1);
      r.input.stickX=takeover?0:1;r.input.stickY=0;r.ui.touch.stickDriving=true;
      for(let i=0;i<12;i++){r.walkBudget=1.6;r.simulate(dt);}
      const id=e.spawn(92,p.pos.x+1,p.pos.z,1,1,0);e.hp[id]=e.maxHp[id]=1e8;e.speed[id]=0;e.update();
      p.oniGaitSeconds=0;p.addMove(move);p.moves[0].timer=0;
      let hits=0;r.combat.hit=(target,damage,options)=>{if(options?.slot===0)hits++;return controlHit(target,damage,options);};
      for(let i=0;i<hz&&!p[key];i++){r.walkBudget=1.6;r.simulate(dt);}
      if(!p[key])throw Error('Skill did not activate: '+move);
      p.moves[0].timer=100;const samples=[];let tick=0,skin=null;
      while(p[key]&&tick<hz*3){
        const elapsed=tick/hz;
        const [x,y]=takeover&&elapsed<.07?[0,0]:elapsed<.12?[1,0]:elapsed<.28?[0,1]:elapsed<.40?[-1,0]:[0,0];
        r.input.stickX=x;r.input.stickY=y;
        e.x[id]=p.pos.x+(x||(!y?1:0))*.6;e.z[id]=p.pos.z-y*.6;e.y[id]=0;e.hp[id]=1e8;
        e.kx[id]=e.kz[id]=e.vx[id]=e.vz[id]=0;e.update();
        const before=p.pos.clone(),time=p[key].time;const cast=p[key],originX=cast.originX,originZ=cast.originZ;
        r.walkBudget=1.6;r.simulate(dt);
        if(!skin&&elapsed>=.2){
          p.invisT=1;p.flash=.7;controlDraw(0);
          const b=r.sprites.getPlayerGlyph(107,107,undefined,p.oniHeroFrame);
          skin={action:p.oniHeroFrame.action,original:b.zxOriginalGlyph,dissolve:b.material.fragmentShader.includes('float diss = vFx.y;')};
        }
        samples.push({elapsed,time,steered:cast.steered,x,y,dx:p.pos.x-before.x,dz:p.pos.z-before.z,
          centerDx:cast.originX-originX,centerDz:cast.originZ-originZ,stop:p.vel.length(),height:p.pos.y,posX:p.pos.x,posZ:p.pos.z});
        tick++;
      }
      r.input.stickX=r.input.stickY=0;
      for(let i=0;i<Math.ceil(hz*.25);i++){r.walkBudget=1.6;r.simulate(dt);}
      return {hz,move,takeover,hits,skin,finished:!p[key],end:p.pos.toArray(),samples};
    },{hz,move,key,takeover});
    fs.writeFileSync(path.join(dir,'controls-'+move+'-'+hz+'-'+takeover+'.json'),JSON.stringify(result,null,2));
    assert.ok(result.finished,'skill recovery finishes');assert.ok(result.hits>0,'moving skill still deals damage');
    assert.ok(result.skin.original&&!result.skin.dissolve,'every skill pose keeps the player silhouette when hurt and invisible');
    for(const s of result.samples){
      if(!takeover||s.elapsed>=.07)assert.ok(s.steered,'input keeps control for the rest of the cast');
      const dx=s.dx,dz=s.dz;
      if(s.x||s.y)assert.ok(dx*s.x-dz*s.y>.001,'no movement lock: '+JSON.stringify({hz,move,...s}));
      else if(s.elapsed>.57&&move!==49003)assert.ok(Math.hypot(dx,dz)<.001,'release stops walking');
      if(move===49003&&s.steered){
        if(s.x||s.y)assert.ok(Math.abs(dx*s.y+dz*s.x)<.03,'roll heads along the stick, without orbiting sideways');
        else if(s.elapsed>.57&&s.time<1.5)assert.ok(dx<=0&&Math.abs(dz)<.03,'release rolls along the final leftward heading: '+JSON.stringify({hz,move,...s}));
      }
    }
    if(move===49003)assert.ok(result.samples.filter(s=>s.elapsed>.57&&s.time<1.5).reduce((sum,s)=>sum+Math.hypot(s.dx,s.dz),0)>5,
      'rolling continues along the chosen heading after release');
    report.skills.push(result);
  }
  report.ultimate=await page.evaluate(()=>{
    const r=app.run,p=r.player;r.ult.clear();p.moves=Array(4).fill(null);p.pos.set(0,0,25);p.vel.set(0,0,0);p.grounded=true;
    r.input.stickX=1;r.input.stickY=0;r.ui.touch.stickDriving=true;r.ult.charge=1;r.ult.fire();
    let maxDistance=0;
    for(let i=0;i<30;i++){r.walkBudget=1.6;r.simulate(1/30);maxDistance=Math.max(maxDistance,Math.hypot(p.pos.x,p.pos.z-25));}
    p.invisT=1;p.flash=.7;controlDraw(0);
    const b=r.sprites.getPlayerGlyph(107,107,undefined,p.oniHeroFrame);
    return {active:!!p.oniSlam,maxDistance,skin:{action:p.oniHeroFrame.action,original:b.zxOriginalGlyph,dissolve:b.material.fragmentShader.includes('float diss = vFx.y;')}};
  });
  assert.ok(report.ultimate.active);assert.equal(report.ultimate.maxDistance,0,'ultimate remains stationary');
  assert.ok(report.ultimate.skin.original&&!report.ultimate.skin.dissolve,'ultimate flip also avoids the death shader');
  // Revisit the camp after native UI illustrations have decoded, so these
  // review images include the backdrop rather than its first-frame placeholder.
  for(const hero of [4,107]){
    await page.evaluate(async hero=>{
      await app.toMenu();
      if(app.meta.profile.lastSpecies!==hero)inspected.doc.querySelector('[data-action="hero-next"]').click();
    },hero);
    await page.waitForFunction(()=>app.screen?._journeyIdle?.(1300)?.frame>0);
    const display=await page.evaluate(()=>{
      const idle=app.screen._journeyIdle;
      app.screen._journeyIdle=()=>idle(0);
      const camera=idle(0);
      app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer,true);
      return {hero:app.meta.profile.lastSpecies,layer:[camera.actor.width,camera.actor.height],center:[camera.cx,camera.cy],size:camera.size};
    });
    (report.displays??=[]).push(display);
    assert.ok(display.layer[0]>=820,'both enlarged heroes use high-resolution character layers');
    await page.screenshot({path:path.join(dir,'home-'+hero+'.png')});
  }
  fs.writeFileSync(path.join(dir,'oni-controls.json'),JSON.stringify(report,null,2));
  console.log('Oni controls:',JSON.stringify({pools:report.pools.map(({hero,stage,pool})=>({hero,stage,pool})),
    skills:report.skills.map(({hz,move,takeover,hits,finished})=>({hz,move,takeover,hits,finished})),ultimate:report.ultimate}));
}
