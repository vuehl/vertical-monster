import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Exercise the compiled game and the native-touch fixture at both display rates.
export async function reviewCombatPace(page,dir){
  const review={};
  async function measureRoom(label){
    review[label]=await page.evaluate(()=>{
      const r=app.run,p=r.player,results=[];r.enemies.clear();r.state='play';r.ui.hideModal();
      const frame=r.renderWorld;r.renderWorld=()=>{};
      for(const z of [15,64])for(const fps of [30,60])for(const [name,x,y] of [['right',1,0],['left',-1,0],['up',0,1],['down',0,-1],['diag',Math.SQRT1_2,Math.SQRT1_2]]){
        p.pos.set(0,0,z);p.vel.set(0,0,0);p.kx=p.kz=p.crowdX=p.crowdZ=0;
        p.grounded=true;p.motionView.reset(0,0,z);r.camTarget.copy(p.pos);r.updateCamera(1);r.r.camera.updateMatrixWorld();
        p.pstat.para=p.pstat.bound=p.pstat.frozen=p.pstat.sleep=p.pstat.charm=0;
        r.input.stickX=x;r.input.stickY=y;r.ui.touch.stickDriving=true;
        // Compare one short full-speed step at the same location / fixed camera.
        for(let i=0;i<Math.round(fps*.2);i++){r.walkBudget=1.6;r.stepPlayer(p,1/fps);p.pos.set(0,0,z);}
        const start=p.pos.clone().project(r.r.camera);
        r.walkBudget=1.6;r.stepPlayer(p,1/fps);
        const end=p.pos.clone().project(r.r.camera);
        const pixels=Math.hypot((end.x-start.x)*390/2,(end.y-start.y)*844/2)*fps;
        const velocity=p.vel.toArray();const releaseStart=p.pos.clone();
        r.input.stickX=r.input.stickY=0;
        for(let i=0;i<Math.round(fps*.25);i++){r.walkBudget=1.6;r.stepPlayer(p,1/fps);}
        results.push({z,fps,name,pixels,velocity,stopSpeed:p.vel.length(),release:p.pos.distanceTo(releaseStart)});
      }
      r.renderWorld=frame;r.ui.touch.stickDriving=false;r.input.stickX=r.input.stickY=0;
      p.vel.set(0,0,0);p.pos.set(0,0,15);p.motionView.reset(0,0,15);r.camTarget.copy(p.pos);r.updateCamera(1);
      return results;
    });
  }
  await measureRoom('arena');
  review.touch=await page.evaluate(()=>{
    const r=app.run,p=r.player,t=r.ui.touch,env=inspected.env;
    r.state='play';r.ui.hideModal();r.meta.profile.settings.tips=false;
    t.update(r,'');env.drawUI(app.r.renderer);
    const screen=inspected.doc.getElementById('game').getBoundingClientRect();
    const x=env.innerWidth*.25-screen.x,y=env.innerHeight*.68-screen.y,results=[];
    for(const fps of [30,60])for(const [name,dx,dy] of [['right',1,0],['left',-1,0],['up',0,-1],['down',0,1],['diag',Math.SQRT1_2,-Math.SQRT1_2]]){
      t.letGo();p.pos.set(0,0,25);p.vel.set(0,0,0);p.kx=p.kz=p.crowdX=p.crowdZ=0;p.grounded=true;
      r.camTarget.copy(p.pos);r.updateCamera(1);t.update(r,'');env.drawUI(app.r.renderer);
      window.tap(x,y,'down',11);window.tap(x+80*dx,y+80*dy,'move',11);
      const step=()=>{r.walkBudget=t.stickCfg.maxFrameDistance;t.driveStick(r.input,1/fps,performance.now());r.stepPlayer(p,1/fps);};
      for(let i=0;i<12;i++){step();p.pos.set(0,0,25);}
      const start=p.pos.clone().project(r.r.camera);step();const end=p.pos.clone().project(r.r.camera);
      // The world fills the display. env.innerHeight excludes the capsule and
      // home-indicator safe areas and is only the HUD/touch layout height.
      const pixels=Math.hypot((end.x-start.x)*screen.width/2,(end.y-start.y)*screen.height/2)*fps;
      const input=[r.input.stickX,r.input.stickY];
      window.tap(x+80*dx,y+80*dy,'up',11);for(let i=0;i<30;i++)step();
      results.push({name,fps,pixels,input,stop:p.vel.length()});
    }
    t.letGo();return results;
  });
  review.pace=await page.evaluate(()=>{
    const r=app.run,p=r.player,e=r.enemies;
    const id=e.spawn(107,10,15,1,1,0);const enemySpeed=e.speed[id];e.clear();
    return {enemySpeed,attackSpeed:p.stats.attackSpeed,projSpeed:p.stats.projSpeed,baseMove:p.stats.moveSpeed,cap:r.survival.limit};
  });
  review.cadence=await page.evaluate(()=>{
    const r=app.run,p=r.player,e=r.enemies,fired=[];
    const draw=r.renderWorld,hud=r.ui.hud,spawn=r.director.update,attack=p.attackAnim;
    r.renderWorld=r.ui.hud=r.director.update=()=>{};r.meta.profile.settings.tips=false;
    r.input.stickX=r.input.stickY=0;p.vel.set(0,0,0);
    const id=e.spawn(107,p.pos.x+5,p.pos.z,1,1,0);e.hp[id]=e.maxHp[id]=1e7;e.speed[id]=0;
    p.attackAnim=function(...args){fired.push(r.time);return attack.apply(this,args);};
    for(let i=0;i<180;i++){
      e.x[id]=p.pos.x+5;e.z[id]=p.pos.z;e.kx[id]=e.kz[id]=e.vx[id]=e.vz[id]=0;
      r.update(1/30);
    }
    r.renderWorld=draw;r.ui.hud=hud;r.director.update=spawn;p.attackAnim=attack;e.clear();
    return {casts:fired.length,intervals:fired.slice(1).map((t,i)=>t-fired[i]),damage:p.moves[0].damageDone};
  });
  await page.evaluate(async()=>{
    await app.startRun({species:4,biome:'forest',tier:0,boosts:[],mode:'standard'});
    app.halted=true;const r=app.run,p=r.player;
    r.godMode=false;r.queueLevelUp=()=>{};r.meta.profile.settings.tips=false;r.meta.profile.settings.showBanners=false;
    r.state='play';r.ui.hideModal();
    p.pos.set(0,0,25);p.motionView.reset(0,0,25);r.camTarget.copy(p.pos);r.updateCamera(1);
    window.paceBattle=[];window.paceMaximum=0;
    window.paceAdvance=(frames)=>{
      const draw=r.renderWorld,hud=r.ui.hud;r.renderWorld=r.ui.hud=()=>{};
      for(let i=0;i<frames && !p.dead && r.state==='play';i++){
        const theta=r.stageTime*.9,dx=10*Math.cos(theta)-p.pos.x,dz=25+20*Math.sin(theta)-p.pos.z;
        const sx=dx,sy=-dz*Math.sin(24*Math.PI/180),length=Math.hypot(sx,sy)||1;
        r.input.stickX=sx/length;r.input.stickY=sy/length;
        r.ui.touch.stickDriving=true;r.update(1/30);r.updateCamera(1/30);
        paceMaximum=Math.max(paceMaximum,r.enemies.count);
      }
      r.renderWorld=draw;r.ui.hud=hud;
      const snapshot={time:r.stageTime,kills:r.stats.kills,spawned:r.director.spawnedTotal,enemies:r.enemies.count,hp:p.hp,dead:p.dead,position:p.pos.toArray(),state:r.state};
      paceBattle.push(snapshot);return snapshot;
    };
    window.paceDraw=()=>{r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);};
  });
  for(let sample=1;sample<=3;sample++){
    await page.evaluate(()=>paceAdvance(240));
    await page.evaluate(()=>paceDraw());
    await new Promise(resolve=>setTimeout(resolve,120));
    await page.evaluate(()=>paceDraw());
    await page.screenshot({path:path.join(dir,'battle-'+sample+'.png')});
  }
  review.battle=await page.evaluate(()=>({samples:paceBattle,maximum:paceMaximum}));
  await page.evaluate(async()=>{const r=app.run;r.stage=7;r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();r.enemies.clear();});
  await measureRoom('boss');
  await page.evaluate(async()=>{
    await app.toMenu();
    if(!await app.startRun({species:4,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw Error('Fresh boss fixture failed');
    app.halted=true;
    const r=app.run;r.stage=7;r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();
    if(!r.terrain.cyberPC||r.enemies.count!==1)throw Error('Boss fixture is not live');
  });
  review.bossCombat=await page.evaluate(()=>{
    const r=app.run,p=r.player;
    // Re-entered through changeZone to restore the boss and all of its AI state.
    r.godMode=true;r.state='play';r.ui.hideModal();p.pos.set(0,0,15);
    const draw=r.renderWorld,hud=r.ui.hud;r.renderWorld=r.ui.hud=()=>{};
    let maximum=0,finite=true;
    for(let i=0;i<600;i++){
      r.input.stickX=Math.cos(i/30);r.input.stickY=Math.sin(i/30);
      r.update(1/30);r.updateCamera(1/30);
      maximum=Math.max(maximum,r.enemies.count);
      for(let id=r.enemies.firstAlive;id<r.enemies.n;id++)if(r.enemies.alive[id])
        finite&&=Number.isFinite(r.enemies.x[id])&&Number.isFinite(r.enemies.z[id]);
      finite&&=p.pos.toArray().every(Number.isFinite);
    }
    r.input.stickX=r.input.stickY=0;r.renderWorld=draw;r.ui.hud=hud;
    return {maximum,finite,seconds:r.stageTime,state:r.state};
  });
  fs.writeFileSync(path.join(dir,'combat-pace.json'),JSON.stringify(review,null,2));
  for(const room of ['arena','boss'])for(const z of [15,64])for(const fps of [30,60]){
    const samples=review[room].filter(s=>s.z===z&&s.fps===fps),speeds=samples.map(s=>s.pixels);
    assert.ok(Math.max(...speeds)/Math.min(...speeds)<1.04,room+' direction speed mismatch');
    assert.ok(samples.every(s=>s.stopSpeed===0),room+' release drift');
  }
  for(const fps of [30,60]){
    const samples=review.touch.filter(s=>s.fps===fps),speeds=samples.map(s=>s.pixels);
    assert.ok(Math.min(...speeds)>170&&Math.max(...speeds)<195&&Math.max(...speeds)/Math.min(...speeds)<1.01,'actual touch directions: '+JSON.stringify(samples));
    assert.ok(samples.every(s=>s.stop===0),'actual touch release');
  }
  assert.equal(review.pace.attackSpeed,1.35);assert.equal(review.pace.projSpeed,1.1);
  assert.ok(review.pace.enemySpeed>4.2&&review.pace.enemySpeed<4.6);
  assert.ok(review.cadence.casts>=8&&review.cadence.casts<=10&&review.cadence.damage>90,'actual attack cadence');
  assert.ok(review.cadence.intervals.every(s=>s<=.71&&s>=.63));
  const last=review.battle.samples.at(-1);
  // Crits and cosmetic RNG can change individual kills; check sustained combat,
  // while the isolated target above asserts the actual firing interval.
  assert.ok(last.time>=23.9&&!last.dead&&last.kills>=6&&last.spawned>=24,'live first-wave combat');
  assert.equal(review.pace.cap,18);assert.ok(review.battle.maximum<=18,'first-wave cap');
  assert.ok(review.bossCombat.maximum===1&&review.bossCombat.finite&&review.bossCombat.seconds>=19,'live cyber boss');
  for(const room of ['arena','boss'])console.log(room,JSON.stringify(review[room].filter(s=>s.fps===30&&s.z===15).map(({name,pixels,stopSpeed})=>({name,pixels,stopSpeed}))));
  console.log('pace',JSON.stringify(review.pace));
  console.log('cadence',JSON.stringify(review.cadence));console.log('battle',JSON.stringify(review.battle));
  console.log('touch',JSON.stringify(review.touch));
}
