import assert from 'node:assert/strict';
import path from 'node:path';
import {writeFile} from 'node:fs/promises';
import {reviewKillDrops} from './difficulty-regression.mjs';
import {isActiveFacility} from '../../source/src/data/active-content.js';
import sharp from 'sharp';

export async function reviewFortressLayout({page,resize,dir}){
  await page.evaluate(async()=>{
    app.meta.profile.settings.showBanners=false;
    if(!await app.startRun({species:4,biome:'forest',mode:'standard',tier:0,boosts:[]}))throw app.lastStartError;
    app.halted=true;
    const r=app.run;
    r.meta.profile.settings.showBanners=false;
    const tick=()=>new Promise(resolve=>setTimeout(resolve,16));
    for(let i=0;i<200&&r.state==='paused';i++)await tick();
    window.drawGates=()=>{
      const iframes=r.player.iframes;r.player.iframes=0;
      try{r.updateCamera(1/30);r.renderWorld(0);r.ui.hud(r);
        app.r.render(0);r.ui.worldLabels(r);r.ui.updateWorldLabelPositions(r);inspected.env.drawUI(app.r.renderer);
      }finally{r.player.iframes=iframes;}
    };
    window.gateClosed=model=>model?.getObjectByName('arena-lock')?.visible;
    window.viewGates=(x,z)=>{
      r.player.pos.set(x,0,z);r.player.motionView.reset(x,0,z);drawGates();
      if(!r.stageCleared && (r.survival.recoveryShrine || r.ui.survivalSpotlight.target))throw Error('Premature shrine or spotlight');
      if(inspected.doc.querySelector('.zx-gate-direction,.zx-gate-bearing'))throw Error('Unexpected offscreen gate marker');
      return r.interactables.list.filter(d=>d.kind==='portal').map(d=>{
        const n=r.ui.worldLabelNodes.get(d),b=n?.getBoundingClientRect();
        if(d.data.exit.kind==='next'&&n)throw Error('Main gate should only use the in-world arrows and lock');
        return {side:d.data.exit.side,icon:n?.querySelector('canvas')?.dataset.gateIcon,
          text:n?.textContent,visible:!!n&&n.style.display!=='none',x:b?.x,y:b?.y,width:b?.width,height:b?.height,
          wx:d.x,wz:d.z,art:d.model?.name,closed:gateClosed(d.model)};
      });
    };
    r.ui.experienceReady=()=>true;r.ui.showLevelUp=(run,offers,choose)=>choose(offers[0]);r.ui.showBlessing=(run,name,offers,choose)=>choose(offers[0]);
    window.goToFight=async stage=>{
      r.stage=stage-1;r.survival.selected={kind:'next'};r.survival.rewarded=true;
      await r.changeZone();r.player.iframes=1e5;
    };
    window.awaitGuard=()=>{
      const room=r.survival,event=room.encounters.at(-1);if(event.guard)return;
      if(r.stageTime>=.1||inspected.doc.querySelector('[data-ui-layer="boss-arrival"]'))throw Error('Early guardian intro');
      const render=r.renderWorld,calls=[],intro=r.ui.bossIntro;
      r.renderWorld=()=>{};r.ui.bossIntro=(...args)=>{calls.push({time:r.stageTime,name:args[3]});return intro.apply(r.ui,args);};
      try{
        r.state='paused';const start=r.stageTime;for(let i=0;i<90;i++)r.update(1/30);
        if(r.stageTime!==start||event.guard)throw Error('Encounter clock advanced during pause');
        r.state='play';
        for(let i=0;i<1350&&!event.guard;i++){
          r.update(1/30);
          if(room.encounters.some(e=>e.guard && r.stageTime+1e-8<e.at))throw Error('Early arrival');
        }
        if(!event.guard||r.stageTime>event.at+.05)throw Error('Late '+event.kind+' at '+r.stageTime);
        if(calls.some(c=>!room.encounters.some(e=>e.monster.name===c.name && c.time+1e-8>=e.at)))throw Error('Invalid arrival announcement');
      }finally{r.renderWorld=render;r.ui.bossIntro=intro;}
    };
    window.defeatGuard=async()=>{
      awaitGuard();const room=r.survival,event=room.encounters.at(-1),id=event.guard.id,e=r.enemies;
      e.hp[id]=1;e.shield[id]=0;e.capBank[id]=e.capRate[id]*3;
      r.combat.hit(id,100,{type:'normal',cls:'physical',fixed:true,slot:0});
      const [door]=r.interactables.list;
      if(!event.defeated||!door.locked||!gateClosed(door.model)||r.stageCleared)throw Error('Timed kill opened the gate before room clear at '+r.stage);
      await r.enterPortal(door);
      if(room.selected)throw Error('Locked door allowed travel during combat');
    };
    window.clearFight=async(watchRetreat=false)=>{
      const room=r.survival;
      const before=r.interactables.list.filter(d=>d.kind==='portal').map(d=>({door:d,model:d.model}));
      if(!before.length || before.some(({door,model})=>!door.locked||!gateClosed(model)))throw Error('Missing closed gate before clear at '+r.stage);
      if(watchRetreat){
        r.ult.active=0;r.ult.charge=1-1e-6;
        r.ult.readyBlinkAt=r.time-.3;r.ult.readyFlashAt=null;
      }
      r.stageTime=room.duration-.001;
      for(let i=0;i<650 && !room.exitsOpen;i++)r.update(1/30);
      if(watchRetreat){
        if(!r.ult.ready || r.ult.readyFlashAt!=null || r.ult.readyBlinkAt!=null)
          throw Error('Ultimate charge cue remained active on the clear frame');
        r.ui.ultHud(r);
        const seal=r.ui.touch.ult.querySelector('.zx-ult-progress'),frame=seal.dataset.frame;
        r.update(.04);r.ui.ultHud(r);
        if(frame!==seal.dataset.frame || !r.ui.touch.ult.classList.contains('ready'))
          throw Error('Full ultimate did not settle to its normal ready icon');
      }
      const doors=r.interactables.list.filter(d=>d.kind==='portal');
      if(!room.exitsOpen||doors.length!==1||doors.length!==before.length||
        r.ui.modalEl?.dataset.phase==='clear')throw Error('Invalid gates at clear '+r.stage);
      for(const [i,d] of doors.entries()){
        const locked=false;
        if(d!==before[i].door||d.model!==before[i].model||d.locked!==locked||
          gateClosed(d.model)!==locked)throw Error('Wrong gate model or lock at '+r.stage);
      }
    };
    window.waitForDraft=async()=>{
      for(let i=0;i<450&&r.ui.modalEl?.dataset.phase!=='clear';i++){
        if(r.state==='paused')await tick();else r.update(1/30);
      }
      if(r.ui.modalEl?.querySelectorAll('.exp-card').length!==3||r.ui.modalEl.querySelector('.zx-reward-chest')||
        r.survival.selected||!r.ui.modalEl.querySelector('.exp-success'))throw Error('Invalid stage draft at '+r.stage);
    };
    window.takeItem=async()=>{
      const room=r.survival;
      const first=r.ui.modalEl?.querySelector('.exp-card:not([data-item-choice="rare-candy"]):not([data-item-choice="tm-case"])');
      if(!first)throw Error('Missing item cards');first.click();first.click();
      for(let i=0;i<300&&!room.rewarded;i++)await tick();
      if(!room.rewarded)throw Error('Selection did not finish');
    };
    window.waitForTravel=async()=>{
      for(let i=0;i<900&&r.changingZone;i++)await tick();
      await Promise.all(r.interactables.list.map(o=>o.modelReady));
      if(inspected.doc.querySelector('[data-gate-offer]'))throw Error('Obsolete destination picker');
    };
    window.guideTouch=(kind,x,y)=>{
      const view=inspected.env.entryViewport(),t={identifier:17,clientX:x+view.x,clientY:y+view.y};
      inspected.touches(kind,{touches:kind==='up'||kind==='cancel'?[]:[t],changedTouches:[t]});
    };
    window.guidePoint=kind=>{
      drawGates();
      const {target,bounds}=r.ui.survivalSpotlight,v=inspected.env.entryViewport();
      if(target?.kind!==kind || !bounds || bounds.x<0 || bounds.y<0 || bounds.x+bounds.w>v.w || bounds.y+bounds.h>v.h)
        throw Error('Invalid '+kind+' focus '+JSON.stringify([target?.kind,bounds,r.state,r.pendingLevels]));
      const gate=kind==='portal',arrow=r.interactables.list.find(f=>f.kind==='portal')?.model.getObjectByName('arena-exit-arrow');
      if(!!arrow?.visible!==gate)throw Error('Competing or missing direction arrow');
      const p=r.ui.project(r,target.x,target.y+(gate?2:2.8),target.z+(gate?-3:.2));
      if(Math.abs(p.x-v.w/2)>3)throw Error('Camera did not center the target across the arena');
      if(p.x<bounds.x || p.x>bounds.x+bounds.w || p.y<bounds.y || p.y>bounds.y+bounds.h)throw Error('World target is outside the cutout');
      return p;
    };
    window.checkDarkArea=kind=>{
      const p=guidePoint(kind),spot=r.ui.survivalSpotlight,original=spot.target;
      const before=r.player.pos.clone(),charge=r.ult.charge;
      guideTouch('down',8,32);guideTouch('move',p.x,p.y);guideTouch('up',p.x,p.y);
      guideTouch('down',p.x,p.y);guideTouch('move',8,32);guideTouch('up',p.x,p.y);
      guideTouch('down',p.x,p.y);guideTouch('cancel',p.x,p.y);
      r.update(1/30);
      if(spot.target!==original || r.state!=='play' || r.survival.selected || charge!==r.ult.charge ||
        r.ui.hasModal() || before.distanceToSquared(r.player.pos)>1e-8 || r.ui.touch.stickId>=0)
        throw Error('A masked control, swipe or cancelled touch was accepted');
    };
    window.walkOntoGate=async()=>{
      const room=r.survival,door=r.interactables.list.find(f=>f.kind==='portal');
      if(room.selected || r.changingZone || r.ui.survivalSpotlight.target)throw Error('Guide tap traveled or stayed open');
      r.player.pos.set(door.x,door.y,door.z);
      r.interactables.update(1/30);
      if(!room.selected || r.interactables.dwellProgress>=0)throw Error('Gate contact did not travel without a meter');
      await waitForTravel();
    };
    window.tapGuide=(kind,releaseSnapshot=false,background=false)=>{
      const p=guidePoint(kind);
      if(background){p.x=8;p.y=32;}
      guideTouch('down',p.x,p.y);
      if(releaseSnapshot)inspected.touches('up',{touches:[]});else guideTouch('up',p.x,p.y);
    };
  });
  const shot=async name=>{
    await page.evaluate(()=>drawGates());await new Promise(resolve=>setTimeout(resolve,320));
    await page.evaluate(()=>drawGates());await page.screenshot({path:path.join(dir,name+'.png')});
  };
  const checkSpotlight=async(kind,name)=>{
    // Even at the opposite edge of the arena, the real target must be on screen.
    await page.evaluate(()=>viewGates(22,23));
    for(const [w,h] of [[320,568],[430,932],[390,844]]){
      await resize(w,h);
      await page.waitForFunction(kind=>{
        drawGates();return app.run.ui.survivalSpotlight.target?.kind===kind;
      },{polling:60},kind);
      await page.evaluate(kind=>checkDarkArea(kind),kind);
      await shot(name+'-'+w);
    }
  };
  await resize(390,844);
  const entry=await page.evaluate(async()=>{
    const r=app.run,f=r.interactables,door=f.list[0];
    if(f.list.length!==1||!f.hasVisual(door)||!door.locked)throw Error('Missing closed gate in the first scene');
    const [edge]=viewGates(r.terrain.spawn.x,r.terrain.spawn.z);
    viewGates(door.x,door.z);
    for(let i=0;i<20;i++)f.update(1/30,1/30);
    await r.enterPortal(door);
    if(f.nearest===door||r.survival.selected||r.ui.modalEl?.dataset.phase==='clear')throw Error('Closed gate accepted contact');
    if(!r.terrain.deathpit||!r.terrain.group.getObjectByName('arena-steel-floor')||r.terrain.group.getObjectByName('fortress-painted-court'))throw Error('Missing ordinary arena');
    const [near]=viewGates(0,-22);return {edge,near};
  });
  assert.ok(entry.edge.closed&&entry.near.closed&&!entry.edge.visible&&!entry.near.visible);
  await shot('第一关-战斗中上门关闭');
  await reviewKillDrops(page);
  await page.evaluate(async()=>{
    const r=app.run;
    for(const [dx,dz] of [[-3,1],[3,-1],[1,3]]){
      const p=r.player.pos;r.enemies.spawn(107,p.x+dx,p.z+dz,1,1);
    }
    drawGates();
  });
  const framesOfRetreat=[],width=390,height=380;
  const captureGate=async()=>{
    const frame=await page.screenshot({clip:{x:0,y:145,width,height}});
    framesOfRetreat.push(await sharp(frame).resize(width,height).ensureAlpha().raw().toBuffer());
  };
  await captureGate();
  await page.evaluate(()=>clearFight(true));
  const retreat=await page.evaluate(()=>{
    const r=app.run,e=r.enemies,actors=e.retreat?.actors.length,kills=r.stats.kills;
    if(!actors||e.count)throw Error('Wave did not separate combat and visuals on timeout');
    return {actors,kills,duration:e.retreat.duration};
  });
  for(let tick=0;tick<=32;tick+=2){
    await page.evaluate(tick=>{
      if(tick)for(let i=0;i<2;i++)app.run.update(1/30);
      drawGates();
    },tick);
    if(tick===14)await page.screenshot({path:path.join(dir,'倒计时结束-怪物撤退中.png')});
    await captureGate();
  }
  await sharp(Buffer.concat(framesOfRetreat),{raw:{width,height:height*framesOfRetreat.length,channels:4,pageHeight:height}})
    .gif({loop:0,delay:framesOfRetreat.map((_,i)=>i===0?850:i===framesOfRetreat.length-1?900:67)}).toFile(path.join(dir,'上门开启与怪物撤退.gif'));
  await page.evaluate(kills=>{
    const r=app.run;
    if(r.enemies.retreat||r.enemies.count||kills!==r.stats.kills)throw Error('Retreat awarded kills or left actors behind');
  },retreat.kills);
  await page.evaluate(()=>waitForDraft());await shot('小关成功-三选一卡片');await page.evaluate(()=>takeItem());
  await checkSpotlight('portal','首次进门-高亮引导');
  // Inspect the persistent ground arrow and ordinary room behavior independently.
  await page.evaluate(()=>{app.run.meta.profile.settings.tips=false;drawGates();});
  const ordinary=await page.evaluate(()=>{
    const r=app.run,model=r.interactables.list[0].model;
    if(model.getObjectByName('arena-shutter').visible||!model.getObjectByName('arena-passage').visible||
      !model.getObjectByName('arena-approach-arrows').visible)throw Error('Missing open gate or approach arrows');
    const arrow=model.getObjectByName('arena-exit-arrow');
    const anchored=arrow.getWorldPosition(arrow.position.clone());
    for(const [x,z] of [[-12,-8],[10,3],[0,-20]]){
      viewGates(x,z);
      if(!arrow.visible||arrow.getWorldPosition(arrow.position.clone()).distanceTo(anchored)>.001)
        throw Error('Exit arrow moved with the player');
    }
    const signs=viewGates(0,-8.4);
    const t=arrow.material.uniforms.brightness;
    for(let i=0;i<30&&t.value<.99;i++)model.userData.updateGate(1/30);
    drawGates();
    if(!model.getObjectByName('arena-exit-arrow').visible)throw Error('Missing ground arrow');
    return signs;
  });assert.deepEqual(ordinary.map(s=>s.side),['top']);
  assert.equal(ordinary[0].closed,false);
  await shot('第一关-通关后原地开门');
  // Record a full pulse in game time and check the actual pixels on the path.
  const pulse=[],w=240,h=308;
  const center=await page.evaluate(()=>{
    const r=app.run,arrow=r.interactables.list[0].model.getObjectByName('arena-exit-arrow');
    const pos=arrow.getWorldPosition(arrow.position.clone()),p=r.ui.project(r,pos.x,pos.y,pos.z),v=inspected.env.entryViewport();
    return {x:Math.round(p.x+v.x),y:Math.round(p.y+v.y)};
  });
  const clip={x:center.x-w/2,y:center.y-h/2,width:w,height:h};
  for(let i=0;i<16;i++){
    if(i)await page.evaluate(()=>{app.run.interactables.list[0].model.userData.updateGate(1/16);drawGates();});
    const frame=await page.screenshot();
    const screen=await sharp(frame).resize(390,844).png().toBuffer();
    pulse.push(await sharp(screen).extract({left:clip.x,top:clip.y,width:w,height:h}).ensureAlpha().raw().toBuffer());
    if(i===8)await shot('第一关-箭头闪烁低亮度');
  }
  let fadingGold=0;
  for(let k=0;k<pulse[0].length;k+=4){
    const bright=pulse[0],dim=pulse[8];
    if(bright[k]>180 && bright[k+1]>155 && bright[k]-bright[k+2]>85 && bright[k]-dim[k]>65)fadingGold++;
  }
  assert.ok(fadingGold>12,'Ground arrow did not dim in its projected region '+JSON.stringify(center));
  await sharp(Buffer.concat(pulse),{raw:{width:w,height:h*pulse.length,channels:4,pageHeight:h}})
    .gif({loop:0,delay:pulse.map(()=>63)}).toFile(path.join(dir,'门前黄箭头.gif'));
  await page.evaluate(()=>{app.run.interactables.list[0].model.userData.updateGate(1/16);viewGates(5,-8.4);});
  await shot('第一关-角色移到右侧');
  const idle=await page.evaluate(()=>{
    const r=app.run,p=r.player,render=r.renderWorld;p.hp=Math.floor(p.maxHp/2);
    const hp=p.hp,t=r.time;r.renderWorld=()=>{};try{for(let i=0;i<1500;i++)r.update(1/30);}finally{r.renderWorld=render;}
    return {before:hp,after:p.hp,seconds:r.time-t};
  });
  assert.ok(idle.seconds>=45&&idle.before===idle.after,JSON.stringify(idle));
  await page.evaluate(async()=>{
    const r=app.run;r.meta.profile.settings.tips=true;
    r.ui.setAutoSkills(false);tapGuide('portal');
    if(!r.hints.seen.has('N'))throw Error('The gate tap was not remembered');
    if(r.ui.survivalGuideTarget() || r.ui.survivalSpotlight.target || r.hints.seen.has('A'))
      throw Error('A regular challenge showed or consumed the tutorial-only auto prompt');
    r.ui.setAutoSkills(true);await walkOntoGate();
  });
  assert.deepEqual(await page.evaluate(()=>{
    const r=app.run;
    r.ult.add(.01);r.ui.ultHud(r);
    // Entering the next room replays the cue for an already charged ultimate.
    return [r.stage,r.ult.ready,r.ult.readyBlinkAt===r.time,r.ult.readyFlashAt===r.time];
  }),[2,true,true,true]);
  const checks=[];
  for(const stage of [4,5]){
    for(const kill of [false,true]){
      const result=await page.evaluate(async ({stage,kill,recoveryEnabled})=>{
        await goToFight(stage);
        const r=app.run,room=r.survival,p=r.player,doors=r.interactables.list;
        if(doors.length!==1 || doors[0].data.exit.side!=='top')throw Error('Unexpected gate layout');
        awaitGuard();
        p.hp=10;p.shield=0;r.ult.charge=0;p.woundT=5;p.pstat.para=2;
        if(kill)await defeatGuard();
        if(room.recoveryShrine || doors.some(d=>d.kind==='recovery') || room.restored || r.ui.survivalSpotlight.target)
          throw Error('Shrine or spotlight appeared during the countdown');
        if(p.hp===p.maxHp || r.ult.ready || !p.woundT)throw Error('Combat kill healed the player');
        if(!kill)r.enemies.hp[room.encounters.at(-1).guard.id]=1e9;
        await clearFight();
        const earned=recoveryEnabled && room.encounters.some(e=>e.kind==='totem' && e.defeated),shrine=room.recoveryShrine;
        if(!!shrine!==earned || room.restored)throw Error('Incorrect shrine at timeout');
        if(shrine && (!r.interactables.hasVisual(shrine) || !shrine.model.getObjectByName('jade-heart') ||
            Math.hypot(shrine.x-p.pos.x,shrine.z-p.pos.z)<5.99))throw Error('Invalid healing shrine');
        await waitForDraft();drawGates();
        if(r.ui.survivalSpotlight.target)throw Error('Spotlight intercepted the item cards');
        await takeItem();drawGates();
        if(!shrine && r.ui.survivalSpotlight.target)throw Error('Repeated first-time exit tutorial');
        return {stage,kill,shrine:!!shrine};
      },{stage,kill,recoveryEnabled:isActiveFacility('recovery')});
      checks.push(result);
      if(result.shrine){
        await checkSpotlight('recovery','霸主关-玉心领取');
        await page.evaluate(()=>{
          const r=app.run,room=r.survival,p=r.player,shrine=room.recoveryShrine;
          p.hp=10;p.shield=0;r.ult.charge=0;p.woundT=5;p.pstat.para=2;
          r.collectRecoveryShrine(shrine);if(room.restored)throw Error('Remote passive pickup');
          tapGuide('recovery',true);drawGates();
          if(room.restored || r.ui.survivalSpotlight.target || p.hp!==10)throw Error('Guide tap consumed the shrine');
          p.pos.set(shrine.x,shrine.y,shrine.z);
          for(let i=0;i<100&&!room.restored;i++)r.interactables.update(1/30);
          if(!room.restored || room.recoveryShrine || r.interactables.list.includes(shrine) ||
              p.hp!==p.maxHp || p.shield!==p.stats.shieldMax || !r.ult.ready || p.woundT || p.pstat.para ||
              r.ult.readyFlashAt!=null || !r.hints.seen.has('J'))throw Error('Spotlight did not grant one complete recovery');
          drawGates();
          if(r.ui.survivalSpotlight.target || r.ui.survivalGuideTarget() || room.selected)
            throw Error('Collecting jade started an exit lesson or moved the player');
        });
        await shot('领玉心后-自由移动');
        await page.evaluate(async()=>{await walkOntoGate();if(app.run.stage!==6)throw Error('Walking onto the gate did not advance the stage');});
      }
    }
  }
  for(const [w,h] of [[320,568],[390,844],[430,932]]){
    await resize(w,h);
    for(const [x,z] of [[-23,24],[23,-20],[0,0]]){
      const [door]=await page.evaluate(({x,z})=>viewGates(x,z),{x,z});
      assert.ok(!door.closed&&door.side==='top');
    }
    await shot('下一关-地面箭头-'+w);
  }
  await resize(390,844);
  const finish=await page.evaluate(async()=>{
    await goToFight(6);const r=app.run;
    if(r.terrain.deathpit||r.terrain.arenaScene||!r.terrain.cyberPC)throw Error('Ordinary scenery leaked into the boss stage');
    return {doors:r.interactables.list.length,stage:r.stage,boss:r.boss.alive};
  });
  assert.deepEqual(finish,{doors:0,stage:6,boss:true});
  await shot('首领关-无拳场闸门');
  await page.evaluate(()=>viewGates(-23,-9));
  await shot('赛博主机-水冷储液罐');
  await page.evaluate(()=>viewGates(21,-7));
  await shot('赛博主机-内存灯条');
  await page.evaluate(()=>{
    const r=app.run;
    r.petReward={pet:2001,first:true,feed:0};
    r.combat.killEnemy(r.boss.bossIndex,{type:'normal',cls:'physical'});
    if(!r.survival.petEgg)throw Error('Boss did not release egg');
  });
  await checkSpotlight('petEgg','首领金蛋-首次领取');
  await page.evaluate(()=>{
    const r=app.run;
    tapGuide('petEgg',false,true);drawGates();
    if(r.petClaims.length||r.ui.hasModal())throw Error('Guide dismissed directly into settlement');
    r.updatePetEgg(1.3);
    const confirm=r.ui.modalEl?.querySelector('[data-action="pet-obtained-confirm"]');
    if(!confirm||!r.ui.modalEl.textContent.includes('8%')||!r.hints.seen.has('G')||r.petClaims.length!==1)
      throw Error('Egg guide failed to reveal the companion');
  });
  await shot('首领金蛋-宠物属性');
  await writeFile(path.join(dir,'门位与通关验证.json'),JSON.stringify({entry,idle,ordinary,retreat,checks,finish},null,2));
  console.log('Arena gates, passive health, delayed encounters, timed misses, healing and guidance, separate boss scene and three portrait layouts passed.');
}
