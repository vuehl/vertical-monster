import assert from 'node:assert/strict';
import path from 'node:path';
import {checkGoldButton} from './camp-button-pixels.mjs';

const tutorialLoot=['星尘 ×50','中阶晶石 ×10','新角色 青坊主 ×1','新宠物 小伞 ×1'];

async function viewTrialRewards(page,tap,resume=false){
  await page.waitForFunction(()=>app.run?.ui.modalEl?.querySelector('[data-action="view-tutorial-rewards"]:not([disabled])'));
  assert.ok(await page.evaluate(async resume=>{
    const dialog=app.run.ui.modalEl;
    if(resume){fixtureHide();fixtureShow({scene:1089,query:{}});}
    await new Promise(resolve=>setTimeout(resolve,4000));
    return dialog.isConnected && app.run?.ui.modalEl===dialog && !app.screen &&
      dialog.querySelector('[data-action="view-tutorial-rewards"]').getAttribute('aria-label')==='查看奖励' &&
      !dialog.querySelector('[data-loot-key],[data-action="report-home"],.exp-result-stamp');
  },resume),'The companion waits for the player to open the rewards');
  await tap('[data-action="view-tutorial-rewards"]');
  await page.waitForFunction(()=>{
    const dialog=app.run?.ui.modalEl,stamp=dialog?.querySelector('.exp-result-stamp');
    return stamp?.complete && stamp.getAttribute('aria-label')==='新手奖励' &&
      stamp.getAttribute('src').endsWith('/tutorial-rewards.webp') &&
      !dialog.querySelector('[data-feedback="chapter"],.pet-reveal-actor') && dialog.querySelector('[data-action="report-home"]');
  });
  const cards=await page.evaluate(()=>{
    inspected.env.drawUI(app.r.renderer);
    return [...app.run.ui.modalEl.querySelectorAll('[data-loot-key]')].map(node=>{
      const art=node.querySelector('canvas'),box=inspected.layout.box(art);
      const rgba=art.getContext('2d').getImageData(0,0,art.width,art.height).data;
      return {label:node.getAttribute('aria-label'),painted:rgba.some((v,i)=>i%4===3&&v>128),
        visible:box.w>0&&box.h>0&&box.x>=box.clip.x-1&&box.y>=box.clip.y-1&&
          box.x+box.w<=box.clip.r+1&&box.y+box.h<=box.clip.b+1};
    });
  });
  assert.deepEqual(cards,tutorialLoot.map(label=>({label,painted:true,visible:true})));
}

export async function reviewScannedTutorial({page,tap}){
  const action=key=>tap('[data-action="'+key+'"]');
  const trial=async previous=>{
    await page.waitForFunction(id=>{
      const r=app.run;
      return !app.screen && !app.starting && r?.state==='play' && r.tutorial && r.stage===1 &&
        r.survival.stageCount===3 && r.startSpecies===107 && app.meta.ticket?.id!==id;
    },{timeout:60000},previous);
    return page.evaluate(()=>app.meta.ticket.id);
  };
  const first=await trial(null);
  const progress=()=>page.evaluate(()=>{
    const p=app.meta.profile;
    return [p.tutorialStep,p.lastSpecies,p.stardust,p.growth.crystals.middle,p.biomes.forest];
  });
  const before=await progress();
  assert.deepEqual(before.slice(0,2),['complete',4],'Restored player enters the trial with their camp selection saved');
  await page.evaluate(()=>{
    app.run.hints.learn('N');
    fixtureShow(fixtureLaunchOptions); // Cold onShow can repeat the launch options.
    fixtureHide();fixtureShow({scene:1089,query:{}});
  });
  assert.deepEqual(await page.evaluate(()=>[app.meta.ticket?.id,app.run.hints.seen.has('N'),!!app.screen]),[first,true,false]);
  await page.evaluate(()=>{fixtureHide();fixtureShow({scene:1047,query:{}});});
  const second=await trial(first);
  assert.deepEqual(await page.evaluate(()=>[app.run.hints.seen.has('N'),app.meta.profile.settings.hintsSeen.includes('N'),
    app.meta.profile.runs[0].end.how,app.run.player.moves.map(m=>m.level)]),[false,true,'rescued',[6,6,6,6]]);
  await tap('.zx-hud-pause');await action('pause-end');await action('end-confirm');
  await viewTrialRewards(page,tap,true);
  assert.equal(await page.evaluate(()=>app.run.ui.modalEl.querySelector('.report-loot-heading').textContent),
    await page.evaluate(()=>app.meta.profile.runs[0].rewards.pets?.length?'本次补领 · 小伞':'新手奖励已领取'));
  await action('report-home');
  assert.deepEqual(await progress(),before);
  await page.waitForFunction(()=>app.screen?.querySelector('[data-action="pets"]')&&app.screen.querySelector('[data-action="tier-0"]'));
  await action('pets');
  await page.waitForFunction(()=>app.screen?.querySelector('[data-pet="2001"]')?.getAttribute('aria-label').includes('已装备'));
  assert.equal(await page.evaluate(()=>app.screen.querySelectorAll('[data-pet]').length),1);
  await action('home');
  await action('journey');
  await page.waitForFunction(()=>app.run?.state==='play'&&!app.screen&&!app.starting&&!app.run.tutorial);
  assert.deepEqual(await page.evaluate(()=>[app.run.startSpecies,app.run.survival.stageCount,app.run.carriedPet]),[4,6,2001]);

  // Scan again while another challenge is active. Retrying a failed resource
  // load must still lead to the tutorial before any camp features are exposed.
  await page.evaluate(()=>{
    const prepare=inspected.env.prepareForest;
    inspected.env.prepareForest=(...args)=>{inspected.env.prepareForest=prepare;throw Error('扫码试炼资源重试');};
    fixtureHide();fixtureShow({scene:1011,query:{}});
  });
  await page.waitForFunction(()=>app.screen?.dataset.page==='entry-error');
  assert.equal(await page.evaluate(()=>app.screen.querySelectorAll('button').length),1);
  await action('retry-entry');
  await trial(second);
  const replayStart=await progress();
  await tap('.zx-hud-pause');await action('pause-end');await action('end-confirm');
  await viewTrialRewards(page,tap);
  assert.equal(await page.evaluate(()=>app.run.ui.modalEl.querySelector('.report-loot-heading').textContent),'新手奖励已领取');
  assert.deepEqual(await page.evaluate(()=>app.meta.profile.runs[0].rewards),{stardust:0});
  await action('report-home');
  assert.deepEqual(await progress(),replayStart);
  console.log('Verified cold QR entry, ordinary resume, identical QR rescan, settlement, regular camp challenge and QR retry.');
}

export async function reviewFirstChallenge({page,tap,resize,dir}){
  const shot=name=>page.screenshot({path:path.join(dir,name+'.png')});
  const action=key=>tap('[data-action="'+key+'"]');
  async function play(stage){
    await page.waitForFunction(n=>{
      const r=app.run;
      return r?.stage===n&&!r.buildingStage&&!r.changingZone&&!app.screen&&r.state==='play'&&!r.ui.modalEl;
    },{timeout:60000},stage);
  }
  async function checkImpactSound(stage){
    const peak=await page.evaluate(async()=>{
      const audio=app.run.audio,meter=audio.ctx.createAnalyser();
      meter.fftSize=8192;
      const samples=new Float32Array(meter.fftSize);
      audio.master.connect(meter);
      try{
        for(let attempt=0;attempt<5;attempt++){
          audio.oniStomp();
          await new Promise(resolve=>setTimeout(resolve,60));
          meter.getFloatTimeDomainData(samples);
          const peak=samples.reduce((max,value)=>Math.max(max,Math.abs(value)),0);
          if(peak>.001)return peak;
        }
        return 0;
      }finally{audio.master.disconnect(meter);meter.disconnect();}
    });
    assert.ok(peak>.001,'Audible landing impact in tutorial room '+stage);
    console.log('Tutorial room',stage,'impact peak',peak);
  }
  function waitForStick(){
    return page.waitForFunction(()=>{
      const r=app.run,p=r.player,touch=r.ui.touch,v=inspected.env.entryViewport();
      return !inspected.modalTransition?.active && !p.oniRoll && !p.oniCharge && !p.oniLoveHop && !p.oniSlam &&
        touch.shown && inspected.layout.hit(v.w*.24,v.h*.74)===touch.el;
    });
  }
  async function chooseSkill(level){
    await page.waitForFunction(()=>app.run.ui.modalEl?.querySelectorAll('[data-offer]').length===3,{polling:100,timeout:60000});
    const hand=await page.evaluate(()=>{
      const r=app.run;
      return [r.player.level,r.pendingLevels,r.upgradeTiming.waiting(r.ult),
        [...r.ui.modalEl.querySelectorAll('[data-offer]')].map(el=>el.dataset.kind)];
    });
    assert.deepEqual(hand,[level,1,false,['upMove','upMove','upMove']]);
    await tap('[data-offer]');
  }
  async function verifyDownedBackdrop(){
    await page.waitForFunction(()=>inspected.env.drawFrozenModal(app.r.renderer));
    const backdrop=await page.evaluate(()=>{
      const renderer=app.r.renderer,gl=renderer.getContext();
      // Sample the arena above the dialog, then discard the current display buffer.
      const w=gl.drawingBufferWidth,h=Math.floor(gl.drawingBufferHeight*.2),y=Math.floor(gl.drawingBufferHeight*.72);
      const sample=()=>{const pixels=new Uint8Array(w*h*4);gl.readPixels(0,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;};
      inspected.env.drawFrozenModal(renderer);
      const before=sample();
      gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
      inspected.env.drawFrozenModal(renderer);
      const restored=sample(),colors=new Set();
      for(let i=0;i<restored.length;i+=16)colors.add(restored[i]*65536+restored[i+1]*256+restored[i+2]);
      const view=inspected.env.entryViewport();
      const actions=['revive-watch','revive-settle'].map(id=>{
        const button=app.run.ui.modalEl.querySelector('[data-action="'+id+'"]'),b=button.getBoundingClientRect();
        const pixels=new Uint8Array(4),x=(view.x+b.left+b.width*.18)/view.width,y=(view.y+b.top+b.height/2)/view.height;
        gl.readPixels(Math.floor(x*gl.drawingBufferWidth),Math.floor((1-y)*gl.drawingBufferHeight),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return {rgb:Array.from(pixels.slice(0,3)),hit:button.contains(inspected.layout.hit(b.x+b.width/2,b.y+b.height/2)),
          visible:b.height>=44&&b.left>=0&&b.right<=view.w+1&&b.bottom<=view.h+1};
      });
      return {same:restored.every((value,i)=>value===before[i]),colors:colors.size,actions};
    });
    assert.ok(backdrop.same&&backdrop.colors>100,'The boss arena must survive a discarded framebuffer behind the dialog');
    for(const [i,action] of backdrop.actions.entries()){
      const rgb=i?[247,232,200]:[255,210,103];
      assert.ok(action.hit&&action.visible&&action.rgb.every((v,c)=>Math.abs(v-rgb[c])<8),JSON.stringify(action));
    }
  }
  const retrySettlement=process.argv.includes('--tutorial-retry');
  const directSettlement=retrySettlement || process.argv.includes('--tutorial-settle');
  const quickDuel=directSettlement || process.argv.includes('--tutorial-defeat');
  const victory=process.argv.includes('--tutorial-victory');
  try{
    const fresh=await page.evaluate(()=>({inBattle:!app.screen&&app.run?.tutorial,
      species:app.meta.profile.lastSpecies,heroes:app.meta.profile.league,step:app.meta.profile.tutorialStep}));
    assert.deepEqual(fresh,{inBattle:true,species:107,heroes:[107],step:'battle'});
    await play(1);
    await page.waitForFunction(()=>app.run.ui.touch.shown && app.run.ui.autoSkillButton.offsetWidth>0);
    if(process.argv.includes('--tutorial-settle')){
      const samples=await page.evaluate(()=>{
        const r=app.run,p=r.player,env=inspected.env,view=env.entryViewport(),gl=app.r.renderer.getContext();
        const bar=r.ui.root.querySelector('.zx-player-health'),ctx=bar._surface.getContext('2d');
        const read=ctx.getImageData,health=p.hp,shield=p.shield;
        // A native offscreen surface with unavailable readback must still show live HP.
        ctx.getImageData=()=>{throw Error('Foot health attempted offscreen readback');};
        function sample(fraction,bonus){
          p.hp=p.maxHp*fraction;p.shield=bonus;r.ui.hud(r);
          app.r.render(0);env.drawUI(app.r.renderer);
          const b=bar.getBoundingClientRect(),sx=gl.drawingBufferWidth/view.width,sy=gl.drawingBufferHeight/view.height;
          const swatch=u=>{
            const x=Math.floor((view.x+b.x+b.width*u)*sx);
            const y=Math.floor(gl.drawingBufferHeight-(view.y+b.y+b.height*.72)*sy);
            const w=Math.max(1,Math.floor(b.width*.10*sx)),h=Math.max(1,Math.floor(b.height*.44*sy));
            const pixels=new Uint8Array(w*h*4),colors=new Set();
            gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
            for(let i=0;i<pixels.length;i+=4)colors.add(pixels[i]*65536+pixels[i+1]*256+pixels[i+2]);
            return [...colors];
          };
          return [swatch(.07),swatch(.82)];
        }
        try{return {platform:env.nativeDevice.platform,full:sample(1,0),hurt:sample(.2,0),shield:sample(1,p.maxHp/2)};}
        finally{ctx.getImageData=read;p.hp=health;p.shield=shield;r.ui.hud(r);}
      });
      assert.equal(samples.platform,'ios');
      assert.ok(samples.full.every(side=>side.includes(0xacd979))&&samples.hurt[0].includes(0xf58366)&&
        samples.hurt[1].includes(0x685b4e)&&samples.shield[1].includes(0xaee4e9),JSON.stringify(samples));
    }
    const atTimeout=await page.evaluate(()=>{
      const r=app.run,hint=()=>!!r.ui.root.querySelector('.challenge-auto-hint');
      for(const left of [4,1,.0001]){
        const elapsed=r.survival.duration-left;
        r.time+=elapsed-r.stageTime;r.stageTime=elapsed;r.ui.hud(r);
        if(hint() || r.hints.seen.has('M'))throw Error('Manual skill hint appeared before the countdown ended');
      }
      r.update(1/30);
      return [r.stageTime,r.stageCleared,hint(),!!r.ui.survivalSpotlight.target];
    });
    assert.deepEqual(atTimeout,[30,true,false,false],'The manual-skill hint stays hidden when room one clears');
    const unattended=await page.evaluate(()=>{
      const r=app.run;
      for(let i=0;i<450 && r.state==='play';i++)r.update(1/30);
      return [r.stageTime,r.ui.modalEl?.dataset.phase,r.autoSkills,r.hints.seen.has('M'),!!r.ui.root.querySelector('.challenge-auto-hint')];
    });
    assert.deepEqual(unattended,[30,'clear',true,false,false],'The reward opens before either the portal or manual-skill lesson');
    const interrupted=await page.evaluate(()=>{
      const id=app.meta.ticket.id;
      fixtureHide();fixtureShow(fixtureLaunchOptions);
      return id;
    });
    await page.waitForFunction(id=>!app.screen&&!app.starting&&app.run?.stage===1&&app.run.state==='play'&&
      app.meta.ticket?.id && app.meta.ticket.id!==id,{timeout:60000},interrupted);
    assert.deepEqual(await page.evaluate(()=>{
      const p=app.meta.profile;
      return [p.tutorialStep,p.league,p.growth.pets,p.runs[0].end.how,p.runs[0].rewards.stardust];
    }),['battle',[107],[],'rescued',0],'An interrupted trial must restart before any features or gifts unlock');
    await page.waitForFunction(()=>{
      const r=app.run;
      if(r?.stage!==1||r.buildingStage||r.changingZone||r.state!=='play'||app.screen||r.ui.modalEl)return false;
      // The opening banner resumes play before the next frame lays out touch targets.
      const slots=r.ui.root.querySelectorAll('[data-skill-slot][data-level="6"]');
      if(!r.ui.touch.shown || slots.length!==4 || !Array.from(slots).every(slot=>slot.offsetWidth>0))return false;
      app.halted=true;return true;
    },{polling:80,timeout:60000});
    const opening=await page.evaluate(()=>{
      const r=app.run;r.godMode=true;
      if(r.ui.root.querySelector('.exp-movement-hint')||r.ui.root.textContent.includes('拖动移动 · 普攻自动'))throw Error('Opening control hint is still displayed');
      return {hero:r.startSpecies,trial:r.tutorial,stages:r.survival.stageCount,skills:r.player.moves.filter(Boolean).map(m=>[m.def.id,m.level]),
        labels:[...r.ui.root.querySelectorAll('[data-skill-slot]')].map(slot=>slot.getAttribute('aria-label')),
        dust:r.meta.profile.stardust,crystals:r.meta.profile.growth.crystals.middle};
    });
    assert.deepEqual([opening.hero,opening.trial,opening.stages,opening.skills],[107,true,3,[[49005,6],[33,6],[49002,6],[49003,6]]]);
    assert.deepEqual(opening.labels,['普攻，落地震荡 等级 6，自动施放','顶角撞击 等级 6','爱的跳跳 等级 6','黑胖滚滚 等级 6']);
    assert.deepEqual(await page.evaluate(()=>[...app.run.ui.root.querySelectorAll('[data-skill-slot]')].map(slot=>slot.dataset.tag)),
      ['普攻','顶角撞击','爱的跳跳','黑胖滚滚']);
    const balance=await page.evaluate(()=>{
      const r=app.run,p=r.player;
      function measure(tutorial){
        r.tutorial=tutorial;p.recompute();
        const taken=kind=>{
          Object.assign(p,{hp:p.maxHp,shield:0,overheal:0,iframes:0,invisT:0,guardT:60});
          p.hurt(8,null,-1,NaN,NaN,false,0,{kind,species:92},{evade:0});
          return p.maxHp-p.hp;
        };
        return {hp:p.maxHp,damage:p.stats.damage,common:taken('common'),elite:taken('elite')};
      }
      const normal=measure(false),trial=measure(true);
      p.hp=p.maxHp;p.iframes=0;
      return {normal,trial};
    });
    const {normal,trial}=balance;
    assert.equal(trial.hp,2*normal.hp);
    assert.equal(trial.damage,2*normal.damage);
    assert.ok(normal.common>0&&Math.abs(trial.common*2-normal.common)<1e-6);
    assert.ok(Math.abs(trial.elite-normal.elite)<1e-6);
    console.log('Tutorial combat balance',balance);
    const readFan=()=>page.evaluate(()=>{
      const r=app.run;
      r.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
      const slots=[1,2,3,0].map(i=>r.ui.root.querySelector('[data-skill-slot="'+i+'"]'));
      const ult=r.ui.touch.ult.getBoundingClientRect();
      const center={x:ult.left+ult.width/2,y:ult.top+ult.height/2};
      return {auto:r.autoSkills,center,slots:slots.map(slot=>{
        const box=slot.getBoundingClientRect(),hit=inspected.layout.hit(box.left+box.width/2,box.top+box.height/2);
        return {top:box.top,left:box.left,size:box.width,hit:slot.contains(hit)};
      })};
    });
    const automatic=await readFan();
    assert.ok(automatic.auto && automatic.slots.every((s,i)=>s.size===20 && !s.hit &&
      (i===0||s.top>automatic.slots[i-1].top)),JSON.stringify(automatic));
    await shot('01a-开局四技能自动');
    await action('auto-skills');
    const fan=await readFan();
    const centers=fan.slots.map(s=>({x:s.left+s.size/2,y:s.top+s.size/2}));
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const radius=distance(centers[0],fan.center);
    for(const [i,center] of centers.entries()){
      assert.ok(Math.abs(distance(center,fan.center)-radius)<=1);
      if(i>0)assert.ok(Math.abs(distance(center,centers[i-1])-radius)<=1);
    }
    assert.ok(!fan.auto && fan.slots.every((s,i)=>s.size===44 && (i===0||s.top>fan.slots[i-1].top)) &&
      fan.slots.slice(0,3).every(s=>s.hit),JSON.stringify(fan));
    await shot('01a-四个六级技能');
    if(quickDuel){
      const waiting=await page.evaluate(()=>{
        const r=app.run,p=r.player,move=p.moves[1];
        Object.assign(p,{grounded:true,oniGaitSeconds:0,oniCharge:null,oniRoll:null,oniLoveHop:null,oniSlam:null});
        r.oniNextSkillAt=0;
        r.lockTarget=r.enemies.spawn(92,p.pos.x+2,p.pos.z,1,1);
        move.timer=0;
        r.castMove(1,move,1/30,r.autoSkills);
        return r.autoSkills===false&&!p.oniCharge;
      });
      assert.equal(waiting,true);
      await tap('[data-skill-slot="1"]');
      assert.ok(await page.evaluate(()=>app.run.player.oniCharge?.slot===1&&app.run.player.moves[1].timer>0));
      await page.evaluate(()=>{
        const r=app.run,p=r.player;
        r.enemies.clear();r.lockTarget=-1;
        p.moves[2].timer=p.moves[3].timer=0;
        const v=inspected.env.entryViewport();
        window.tap(v.x+v.w*.18,v.y+v.h*.72,'down',2);
      });
      await tap('[data-skill-slot="2"]');
      const hornRest=await page.evaluate(()=>{
        const r=app.run,p=r.player;
        if(!p.oniCharge || r.queuedSkill!==p.moves[2])throw Error('Hop was not queued during the horn strike');
        for(let i=0;i<60 && p.oniCharge;i++)r.update(1/30);
        const end=r.time;
        for(let i=0;i<90 && !p.oniLoveHop;i++)r.update(1/30);
        if(p.oniLoveHop?.slot!==2)throw Error('Queued hop did not start');
        return r.time-end;
      });
      assert.ok(hornRest>=1.5-1e-8 && hornRest<=1.55,String(hornRest));
      await tap('[data-skill-slot="3"]');
      assert.ok(await page.evaluate(()=>app.run.queuedSkill===app.run.player.moves[3]));
      const roll=await page.evaluate(async()=>{
        const r=app.run,p=r.player,v=inspected.env.entryViewport();
        window.tap(v.x+v.w*.18,v.y+v.h*.72,'up',2);
        for(let i=0;i<90 && p.oniLoveHop;i++)r.update(1/30);
        const end=r.time;
        const veil=r.ui.root.querySelector('[data-skill-slot="3"] .zx-skill-cooldown');
        const readVeil=async()=>{
          // The simulation is stepped by hand here, while the HUD redraws on wall time.
          await new Promise(resolve=>setTimeout(resolve,(r.performance?.hudInterval??80)+5));
          r.ui.hud(r);
          return Number(veil.dataset.progress);
        };
        const onLanding=await readVeil();
        for(let i=0;i<90 && r.time-end<.75;i++)r.update(1/30);
        const halfway=await readVeil();
        for(let i=0;i<90 && !p.oniRoll;i++)r.update(1/30);
        if(p.oniRoll?.slot!==3||r.queuedSkill||p.oniLoveHop)throw Error('Queued roll did not take over after landing');
        const rest=r.time-end;
        const start=p.pos.clone();
        for(let i=0;i<12;i++)r.update(1/30);
        return {travel:start.distanceTo(p.pos),rest,onLanding,halfway};
      });
      assert.ok(roll.travel>1,'A roll from rest moves in the facing direction');
      assert.ok(roll.rest>=1.5-1e-8 && roll.rest<=1.55,JSON.stringify(roll));
      assert.ok(roll.onLanding===0 && roll.halfway>.4 && roll.halfway<.6,JSON.stringify(roll));
      assert.deepEqual(await page.evaluate(()=>app.run.player.moves.slice(1).map(move=>move.cooldownTotal)),[2,4,8]);
      const combo=await page.evaluate(()=>{
        const r=app.run,p=r.player,e=r.enemies,starts=[],dt=1/60;
        p.pos.copy(r.terrain.spawn);p.vel.set(0,0,0);
        Object.assign(p,{grounded:true,oniGaitSeconds:0,oniCharge:null,oniLoveHop:null,oniRoll:null});
        r.ui.setAutoSkills(true);r.oniOpeningCasts.clear();r.oniNextSkillAt=0;
        for(const move of p.moves)move.timer=0;
        e.clear();
        const target=e.spawn(92,p.pos.x+2,p.pos.z,1,1);
        if(target<0)throw Error('Missing tutorial practice target');
        e.hp[target]=e.maxHp[target]=1e7;r.lockTarget=target;
        const action=()=>p.oniCharge??p.oniLoveHop??p.oniRoll;
        for(let i=0;i<1440 && starts.length<7;i++){
          // Keep a living opponent within reach while exercising the packaged player and skills.
          e.x[target]=p.pos.x+2;e.z[target]=p.pos.z;
          e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);
          const previous=action();
          r.time+=dt;r.stepPlayer(p,dt);
          if(previous && !action())starts.at(-1).end=i*dt;
          r.tickPlayerMoves(dt);
          const active=action();
          if(active?.time===0)starts.push({id:p.moves[active.slot].def.id,at:i*dt});
        }
        r.ui.setAutoSkills(false);
        return starts;
      });
      assert.deepEqual(combo.map(c=>c.id),[33,49002,49003,33,49002,49003,33]);
      const gaps=combo.slice(1).map((cast,i)=>cast.at-combo[i].end);
      assert.ok(gaps.every(rest=>rest>=1.5-1e-8 && rest<=2),JSON.stringify(combo));
      console.log('Tutorial seconds from recovery to next skill',{manual:[hornRest,roll.rest],automatic:gaps});
      await page.evaluate(async()=>{
        const r=app.run;r.stage=2;r.splits=[30,75];r.time=76;
        r.survival.selected={kind:'next'};r.survival.rewarded=true;
        await r.changeZone();
        r.player.items.set('bicycle',1);
        app.halted=false;
      });
      await page.waitForFunction(()=>app.run.stage===3&&app.run.state==='play'&&!inspected.doc.querySelector('[data-ui-layer="boss-arrival"]'));
    }else{
      await action('auto-skills');
      assert.deepEqual(await readFan(),automatic);
      const ready=await page.evaluate(()=>{
        const r=app.run,gl=app.r.renderer.getContext(),draw=gl.drawArrays,distances=[];
        const u=r.ult;u.charge=.99;u.active=0;u.add(1);
        r.player.addXp(5000);r.player.gainLevel();
        if(r.player.level!==1||r.pendingLevels)throw Error('Tutorial leveled before the first cast');
        const fullAt=u.readyFlashAt;
        try{
          gl.drawArrays=function(...args){
            const program=gl.getParameter(gl.CURRENT_PROGRAM);
            const flag=program&&gl.getUniformLocation(program,'irisActive');
            if(flag&&gl.getUniform(program,flag))distances.push(gl.getUniform(program,gl.getUniformLocation(program,'irisMotion'))[0]);
            return draw.apply(this,args);
          };
          for(const t of [.02,.68]){
            r.time=fullAt+t;r.ui.hud(r);r.ui.ultHud(r);r.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
          }
        }finally{gl.drawArrays=draw;}
        const flash=r.vfx.flash;let flashes=0;
        r.vfx.flash=function(...args){flashes++;return flash.apply(this,args);};
        try{u.fire();}finally{r.vfx.flash=flash;}
        r.update(0);
        const pos=r.player.pos,shaken=r.ui.project(r,pos.x,pos.y,pos.z);
        const settings=r.meta.profile.settings;settings.shakeOn=false;r.update(0);
        const still=r.ui.project(r,pos.x,pos.y,pos.z);settings.shakeOn=true;
        const shift=Math.hypot(shaken.x-still.x,shaken.y-still.y);
        return {available:fullAt!=null,radii:distances,shift,flashes,cast:u.castAt===r.realTime,cutIn:
          inspected.doc.querySelector('[data-ui-layer="boss-arrival"][data-kind="ultimate"]')?.getAttribute('aria-label')};
      });
      assert.ok(ready.available&&ready.cast&&ready.shift>=22&&ready.flashes>0&&ready.cutIn?.includes('回旋重砸'),JSON.stringify(ready));
      assert.ok(ready.radii[0]>300&&Math.abs(ready.radii.at(-1)-39.4)<.01,JSON.stringify(ready));
      console.log('Tutorial ultimate',ready);
      await page.evaluate(async()=>{
        await new Promise(resolve=>setTimeout(resolve,130));
        app.run.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
      });
      await shot('01b-回旋重砸');
      await page.evaluate(()=>{app.halted=false;});
      await chooseSkill(2);
      for(const [stage,seconds,cap] of [[1,30,100],[2,35,130]]){
        await play(stage);
        if(stage===1){
          // Let an automatic cast land before testing the joystick at the timeout.
          await page.evaluate(()=>{
            for(const move of app.run.player.moves)if(move)move.timer=60;
          });
          await waitForStick();
        }
        if(stage===2){
          await page.waitForFunction(()=>{
            const r=app.run;
            if(r.state!=='play'||r.stageTime<=0||!r.ui.touch.shown||r.ui.hasModal()||inspected.env.modalAnimating())return false;
            app.halted=true;return true;
          },{polling:40});
          const timing=await page.evaluate(()=>{
            const r=app.run,hint=()=>!!r.ui.root.querySelector('.challenge-auto-hint');
            const atEntry=hint();r.ui.hud(r);r.realTime+=1.6;r.ui.hud(r);const early=hint();
            r.realTime+=.5;r.ui.hud(r);const shown=hint();
            r.state='paused';r.ui.hud(r);r.realTime+=10;r.ui.hud(r);const paused=hint();
            r.state='play';r.ui.hud(r);
            return [r.autoSkills,atEntry,early,shown,paused,hint()];
          });
          assert.deepEqual(timing,[true,false,false,true,false,true],'The second room leaves a readable delay, and a pause preserves reading time');
          await checkImpactSound(2);
          for(const [w,h] of [[320,568],[430,932],[390,844]]){
            await resize(w,h);
            await page.waitForFunction(()=>{
              const r=app.run;
              r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.drawUI(app.r.renderer);
              const hint=r.ui.root.querySelector('.challenge-auto-hint')?.getBoundingClientRect();
              const auto=r.ui.autoSkillButton,box=auto.getBoundingClientRect();
              return hint?.width>0 && hint.left>=0 && hint.top>=0 && hint.right<=box.left &&
                inspected.layout.hit(hint.left+hint.width/2,hint.top+hint.height/2)===r.ui.touch.el &&
                auto.contains(inspected.layout.hit(box.left+box.width/2,box.top+box.height/2));
            },{polling:80});
            await shot('进门后-手动释放提示-'+w);
          }
          const expires=await page.evaluate(()=>{
            const r=app.run,hint=()=>!!r.ui.root.querySelector('.challenge-auto-hint');
            r.realTime+=3.5;r.ui.hud(r);const reading=hint();
            r.realTime+=.6;r.ui.hud(r);return [reading,hint(),r.hints.seen.has('M')];
          });
          assert.deepEqual(expires,[true,false,true]);
          await action('auto-skills');
          assert.ok((await readFan()).slots.every(s=>s.size===44));
          await page.evaluate(()=>{const u=app.run.ult;u.charge=1;u.fire();app.halted=false;});
          await chooseSkill(3);await play(stage);
        }
        const fight=await page.evaluate(()=>{
          app.halted=true;const r=app.run,room=r.survival;
          if(r.stage===2 && r.ui.root.querySelector('.zx-map-clock').getAttribute('aria-label')==='走进传送门')
            throw Error('The first room guide carried into room two');
          // Advance the encounter director independently so automatic attacks cannot thin a full crowd.
          for(let i=0;i<600&&r.enemies.count<room.limit;i++)r.director.update(1/30);
          const before=r.enemies.count;
          const ordinary=[...new Set(r.enemies.glyphWords.filter((_,i)=>r.enemies.isAlive(i)&&!(r.enemies.flags[i]&1)))].sort();
          const elites={};
          const [elite]=room.encounters;
          if(elite){
            r.time+=elite.at-r.stageTime;
            r.stageTime=elite.at-.01;r.startSurvivalEncounter();
            if(elite.guard)throw Error('Elite appeared early');
            r.stageTime=elite.at;r.startSurvivalEncounter();
            while(r.stageTime+1/30<room.duration){
              r.director.update(1/30);r.startSurvivalEncounter();
              r.stageTime+=1/30;r.time+=1/30;
            }
            for(let i=0;i<r.enemies.n;i++)if(r.enemies.isAlive(i)&&(r.enemies.flags[i]&1)){
              const word=r.enemies.glyphWords[i];
              elites[word]=(elites[word]??0)+1;
              if(!r.sprites.getMonster(r.enemies.species[i],word).ready)throw Error('Missing elite artwork: '+word);
            }
          }
          const capped=r.enemies.spawn(4,0,0,1,1)===-1;
          return {seconds:room.duration,limit:room.limit,before,after:r.enemies.count,capped,
            ordinary,elites};
        });
        assert.deepEqual(fight,{seconds,limit:cap,before:stage===2?cap-1:cap,after:cap,capped:true,
          ordinary:['青行灯','篦齿婆','青坊主','帝江','二阶帝江'].sort(),elites:stage===2?{'篦齿婆':1}:{}});
        console.log('Tutorial room',stage,fight);
        const stop=await page.evaluate(()=>{
          const r=app.run,p=r.player,v=inspected.env.entryViewport();
          const x=v.x+v.w*.24,y=v.y+v.h*.74;
          if(r.stage===1){
            p.pos.set(6,0,1);p.motionView.reset(6,0,1);
            window.tap(x,y,'down',2);window.tap(x+52,y,'move',2);
            for(let i=0;i<6;i++){
              r.update(1/30);
              if(r.ui.touch.stickDriving && p.speedNow>0)break;
            }
            if(!r.ui.touch.stickDriving || p.speedNow<=0)throw Error('Expected a moving player before timeout');
          }
          r.time+=r.survival.duration-.0001-r.stageTime;r.stageTime=r.survival.duration-.0001;
          const position=[p.pos.x,p.pos.z];
          r.update(1/30);
          if(!r.stageCleared || r.state!=='play' || p.speedNow!==0 || r.ui.touch.stickId>=0)
            throw Error('Movement did not stop on the timeout step');
          if(r.stage===1){
            window.tap(x-52,y,'move',2);
            window.tap(x,y,'down',3);window.tap(x-52,y,'move',3);
            if(r.ui.touch.stickId>=0)throw Error('A new drag started while waiting for rewards');
            window.tap(x-52,y,'up',3);
          }
          r.input.touchKey('KeyD',true);
          return position;
        });
        await page.evaluate(()=>{app.halted=false;});
        await page.waitForFunction(()=>app.run.ui.modalEl?.dataset.phase==='clear',{timeout:45000});
        const atReward=await page.evaluate(()=>{
          const r=app.run,v=inspected.env.entryViewport();
          if(r.stage===1)window.tap(v.x+v.w*.24-52,v.y+v.h*.74,'up',2);
          r.input.touchKey('KeyD',false);
          return [r.player.pos.x,r.player.pos.z];
        });
        assert.deepEqual(atReward,stop,'The player stays at the timeout position until the reward opens');
        const clear=await page.evaluate(()=>[...app.run.ui.modalEl.querySelectorAll('.exp-card')].map(e=>e.getAttribute('aria-label')));
        assert.ok(clear.length===3&&clear.every(label=>/史诗|传说/.test(label)),JSON.stringify(clear));
        await page.waitForFunction(()=>!inspected.doc.querySelector('[data-feedback="clear"]'));
        await tap('.exp-card');await play(stage);
        if(stage===1){
          await page.waitForFunction(()=>app.run.ui.survivalSpotlight.target?.kind==='portal');
          await shot('01c-传送门首次提示');
          await page.evaluate(()=>{
            const r=app.run,spot=r.ui.survivalSpotlight,door=spot.target;
            if(door.locked||!door.model.getObjectByName('arena-exit-arrow').visible)throw Error('Missing arrow at the open gate');
            if(r.hints.seen.has('M')||r.ui.root.querySelector('.challenge-auto-hint'))throw Error('Manual skill lesson appeared before entering the gate');
            const v=inspected.env.entryViewport(),b=spot.bounds;
            window.tap(v.x+b.x+b.w/2,v.y+b.y+b.h/2);
            if(spot.target===door||r.survival.selected)throw Error('Dismissing the lesson must leave the player in room one');
          });
          // Let the last attack finish and the touch layer return before freezing the layout.
          await waitForStick();
          const bearings=await page.evaluate(()=>{
            app.halted=true;
            const r=app.run,door=r.interactables.list.find(e=>e.data?.exit&&!e.locked);
            const clock=r.ui.root.querySelector('.zx-map-clock');
            const at=(x,z)=>{
              r.player.pos.set(x,0,z);r.player.motionView.reset(x,0,z);
              r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);
              if(clock.getAttribute('aria-label')!=='走进传送门')throw Error('Missing walking instruction');
              return Number(clock.querySelector('canvas').dataset.frame.split('/').at(-1));
            };
            const result=[at(-18,18),at(18,18),at(door.x,r.terrain.spawn.z+6)];
            app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
            return result;
          });
          // From left, right and directly south of the real entrance.
          assert.ok(bearings[0]>-8&&bearings[0]<0&&bearings[1]<-8&&bearings[1]>-16&&bearings[2]===-8,JSON.stringify(bearings));
          await shot('01d-走进传送门');
          await checkImpactSound(1);
          const entered=await page.evaluate(()=>{
            const r=app.run,room=r.survival,v=inspected.env.entryViewport();
            const x=v.x+v.w*.24,y=v.y+v.h*.74;
            window.tap(x,y,'down');window.tap(x,y-64,'move');
            try{
              for(let i=0;i<360&&!room.selected&&r.state==='play';i++)r.update(1/30);
              // Simulate a silent native output while the clock and the saved volume stay healthy.
              r.audio.sfxBus.gain.setValueAtTime(0,r.audio.ctx.currentTime);
              return room.selected===room.exits[0];
            }finally{window.tap(x,y-64,'up');app.halted=false;}
          });
          assert.ok(entered,'Walking into the highlighted gate must take the player to room two');
        }else await page.evaluate(()=>{
          const r=app.run,door=r.interactables.list.find(e=>e.data?.exit&&!e.locked);
          r.player.pos.set(door.x,door.y,door.z);r.interactables.update(1/30);
        });
      }
      await play(3);
      await page.evaluate(()=>{app.halted=true;});
      await page.waitForFunction(()=>!inspected.doc.querySelector('[data-ui-layer="boss-arrival"]'));
      await page.waitForFunction(()=>{
        const r=app.run;
        r.ui.hud(r);r.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
        const marker=r.ui.arrow,auto=r.ui.autoSkillButton.getBoundingClientRect(),label=marker.children[2].getBoundingClientRect();
        return auto.width>0 && label.width>0 && Math.abs(parseFloat(marker.style.left)-(auto.left+auto.width/2))<=1 && label.bottom<=auto.top;
      },{polling:100,timeout:5000});
    }
    const duel=await page.evaluate(()=>{
      app.halted=true;
      const r=app.run,enemies=r.enemies,id=r.boss.bossIndex;
      enemies.hp[id]=enemies.maxHp[id];r.player.iframes=10;
      return {hp:enemies.maxHp[id],count:enemies.count,hitsLeft:r.survival.bossHitsLeft,
        spawnGap:r.terrain.spawn.z-r.terrain.bossSite.z,
        openingDistance:Math.hypot(enemies.x[id]-r.player.pos.x,enemies.z[id]-r.player.pos.z),
        skills:r.player.moves.slice(0,r.player.moveSlots).map(move=>[move.def.id,move.level]),
        capped:enemies.spawn(4,0,0,1,1)===-1};
    });
    const {skills,openingDistance,...boss}=duel;
    assert.deepEqual(skills.map(([id])=>id),opening.skills.map(([id])=>id));
    assert.ok(skills.every(([,level])=>level>=6));
    assert.deepEqual(boss,{hp:330000,count:1,hitsLeft:2,spawnGap:28,capped:true});
    assert.ok(openingDistance>19,'The player starts outside the frog charge range after the boss arrives');
    await shot('02-首领决战');
    for(const [hp,percent,line,rate] of [
      [330000,100,'',1],[320000,50,'呱！另一边也捶两下，正舒服呢！',1],
      [300000,20,'捶够了吧？轮到我了，可别眨眼！',1],[150000,10,'',1.5],
    ]){
      const sample=await page.evaluate(async hp=>{
        const r=app.run,id=r.boss.bossIndex,kit=r.boss.kit,bar=r.ui.els.bossBar;
        for(let i=0;i<150 && kit.taunt;i++)r.update(1/30);
        const damage=r.enemies.hp[id]-hp;
        if(damage>0)r.combat.hit(id,damage,{type:'normal',cls:'physical',fixed:true,noReact:true,silent:true,knock:0});
        await new Promise(resolve=>setTimeout(resolve,(r.performance?.hudInterval??100)+30));
        r.ui.hud(r);r.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
        const cue=r.ui.root.querySelector('.challenge-boss-taunt'),box=cue?.getBoundingClientRect();
        const view=inspected.env.entryViewport();
        return {hp:r.enemies.hp[id],label:bar.lastElementChild.textContent,fill:bar.children[1].style.transform,
          line:cue?.textContent??'',visible:!cue || box.height>0 && box.width>0 && box.left>=0 && box.right<=view.w+1 && box.top>=0 && box.bottom<=view.h,
          phase:kit.phase,rate:kit.attackRate,markers:[bar.children[2],bar.children[3]].some(el=>el.style.display!=='none')};
      },hp);
      assert.deepEqual(sample,{hp,label:percent.toFixed(1)+'%',fill:'scaleX('+percent/100+')',line,visible:true,phase:1,rate,markers:false});
      if(line)await shot('02-机智蛙嘲讽-'+percent);
    }
    if(victory){
      await page.evaluate(quick=>{
        const r=app.run;
        if(!quick){
          r.ult.charge=1;r.ult.fire();r.player.addXp(5000);
          if(r.stats.ultimates!==3||r.player.level!==3||r.pendingLevels)throw Error('Exceeded the two-upgrade run limit');
        }
        const id=r.boss.bossIndex;
        r.combat.hit(id,r.enemies.hp[id],{type:'normal',cls:'physical',fixed:true,noReact:true,silent:true});
        r.updateSurvivalVictory();app.halted=false;
      },quickDuel);
    }else{
      await page.waitForFunction(()=>{
        const r=app.run;
        if(r.state!=='play'||r.ult.castPending||r.ult.active>0||r.frozen||r.ui.hasModal())return false;
        app.halted=true;return true;
      },{polling:50});
      const twoHits=()=>page.evaluate(()=>{
        const r=app.run,p=r.player,id=r.boss.bossIndex;
        r.godMode=false;
        if(r.survival.bossHitsLeft!==2)throw Error('Expected two boss hits on a fresh life');
        Object.assign(p,{hp:p.maxHp*.8,overheal:p.maxHp/2,shield:p.maxHp,guardT:0,invisT:0});
        p.stats.evasion=1;
        p.items.set('guard-spec',1);
        p.items.set('focus-sash',1);
        if(r.boss.name!=='机智蛙'||!r.boss.kit?.frogBarrage)throw Error('Missing tutorial frog kit');
        const contact=()=>p.hurt(r.enemies.dmg[id],r.enemies.typesOf(id)[0],id,NaN,NaN,false,.25,id,{floor:.05});
        const projectile=()=>{
          const shots=r.projectiles;
          shots.clearHostile();
          r.boss.kit.shot(1,0,8,1);
          const i=shots.alive.findIndex((alive,i)=>alive && (shots.flags[i]&1));
          if(i<0)throw Error('Expected a boss projectile');
          if(Math.abs(shots.speed[i]-12)>.001)throw Error('Boss orb speed');
          shots.x[i]=p.pos.x-2;shots.y[i]=p.pos.y+.8;shots.z[i]=p.pos.z;
          shots.vx[i]=12;shots.vy[i]=shots.vz[i]=0;
          shots.update(1/3);
        };
        const mine=()=>{
          r.boss.kit.mines.push({x:p.pos.x,z:p.pos.z,t:7,arm:0,fuse:-1});
          r.boss.kit.tick(1/60);
        };
        const attacks=r.tutorialAdReviveUsed ? [contact,projectile] : [projectile,mine];
        const life=[];
        for(const [i,attack] of attacks.entries()){
          p.iframes=0;
          if(i===1)p.hp=p.maxHp;
          const before=p.hp,hits=r.stats.hits;
          attack();
          const expectedHp=i===0 ? before/2 : 0;
          if(Math.abs(p.hp-expectedHp)>1e-6 || p.shield || p.overheal)throw Error('Incorrect boss damage on hit '+(i+1));
          life.push([r.stats.hits===hits+1,p.hp>0,p.dead,r.survival.bossHitsLeft]);
          if(contact())throw Error('A hit within invulnerability counted twice');
        }
        for(let i=0;i<180&&r.state==='dead';i++)r.update(1/30);
        return life;
      });
      const expected=[[true,true,false,1],[true,false,true,0]];
      assert.deepEqual(await twoHits(),expected);
      await page.evaluate(()=>{app.halted=false;});
      await page.waitForFunction(()=>app.run.ui.modalEl?.querySelector('[data-action="revive-watch"]'));
      await verifyDownedBackdrop();
      await shot('02a-首次倒地可复活');
      if(directSettlement){
        await page.evaluate(retry=>{
          const meta=app.meta,endRun=meta.endRun.bind(meta);
          const saved=new Promise(resolve=>{window.releaseTrialSave=resolve;});
          meta.endRun=async(...args)=>{meta.endRun=endRun;await saved;return endRun(...args);};
          if(retry){
            const backend=meta.backend,request=backend.req.bind(backend);
            backend.req=(url,...args)=>{
              if(!url.endsWith('/finish'))return request(url,...args);
              if(!window.allowTrialRetry)throw Object.assign(Error('结算暂时不可用'),{status:503});
              backend.req=request;return request(url,...args);
            };
          }
        },retrySettlement);
        await action('revive-settle');
        assert.ok(await page.evaluate(()=>{
          const r=app.run,dialog=r.ui.modalEl;
          window.firstUmbrella=dialog.querySelector('.pet-reveal-actor[aria-label="小伞"]');
          return r.state==='over' && r.player.dead && !r.tutorialAdReviveUsed && window.firstUmbrella &&
            dialog.textContent.includes('下次算我一个，一起打败它！') && dialog.querySelector('[data-action="view-tutorial-rewards"]').disabled;
        }));
        await page.evaluate(()=>{releaseTrialSave();});
        if(retrySettlement){
          await page.waitForFunction(()=>app.run.ui.modalEl.textContent.includes('结算待同步'));
          assert.ok(await page.evaluate(()=>firstUmbrella.isConnected && app.meta.profile.tutorialStep==='battle'));
        }
      }else{
        await action('revive-watch');await action('revive-settle');
        assert.ok(await page.evaluate(()=>app.run.ui.modalEl.textContent.includes('广告未看完')&&
          app.run.player.dead&&!app.run.tutorialAdReviveUsed));
        const downAt=await page.evaluate(()=>{
          app.halted=true;
          const {x,z}=app.run.player.pos;
          return [x,z];
        });
        await action('revive-watch');
        await page.waitForFunction(()=>!app.run.player.dead&&app.run.state==='play');
        assert.deepEqual(await page.evaluate(()=>{
          const r=app.run,p=r.player;
          return [r.tutorialAdReviveUsed,p.hp===p.maxHp,p.iframes,r.survival.bossHitsLeft,p.pos.x,p.pos.z];
        }),[true,true,3,2,...downAt]);
        await page.evaluate(()=>{
          const r=app.run;
          for(let i=0;i<120&&r.player.revivalRise;i++)r.update(1/30);
        });
        assert.deepEqual(await twoHits(),expected);
        await page.evaluate(()=>{app.halted=false;});
        await page.waitForFunction(()=>app.run.state==='over' && app.run.ui.modalEl?.querySelector('[aria-label="复活次数已用完"]') &&
          !app.run.ui.modalEl.querySelector('[data-action="revive-watch"]'),{polling:40});
        await shot('02b-复活次数已用完');
      }
    }
    await page.waitForFunction(()=>{
      const button=inspected.doc.querySelector('[data-action="view-tutorial-rewards"]');
      if(!button||button.disabled||inspected.modalTransition?.active)return false;
      inspected.env.drawUI(app.r.renderer);
      const b=button.getBoundingClientRect();
      return b.width>0 && button.contains(inspected.layout.hit(b.x+b.width/2,b.y+b.height/2));
    },{polling:50,timeout:60000});
    if(directSettlement)assert.ok(await page.evaluate(()=>firstUmbrella.isConnected));
    assert.ok(await page.evaluate(()=>app.run.ui.modalEl.textContent.includes('下次算我一个，一起打败它！')&&
      app.run.ui.modalEl.querySelector('.pet-reveal-actor[aria-label="小伞"]') &&
      !app.run.ui.modalEl.querySelector('[data-action="report-equip-pet"]')));
    await shot('03-小伞现身');
    await checkGoldButton(page,'view-tutorial-rewards');
    await viewTrialRewards(page,tap);
    if(retrySettlement){
      assert.ok(await page.evaluate(()=>app.run.ui.modalEl.querySelector('[data-action="retry-settlement"]') &&
        app.run.ui.modalEl.querySelector('.report-loot-heading').textContent==='新手奖励预览'));
      await page.evaluate(()=>{window.allowTrialRetry=true;});
      await action('retry-settlement');
    }
    await page.waitForFunction(()=>app.run.ui.modalEl?.querySelector('.exp-tutorial-rewards .report-loot-heading')?.textContent==='本局获得');
    const report=await page.evaluate(()=>{
      const p=app.meta.profile,modal=app.run.ui.modalEl;
      return {loot:[...modal.querySelectorAll('[data-loot-key]')].map(node=>node.getAttribute('aria-label')),step:p.tutorialStep,heroes:p.league,pets:p.growth.pets,
        equipped:p.growth.equippedPet,crystals:p.growth.crystals.middle,dust:p.stardust,tier:p.biomes.forest};
    });
    assert.deepEqual(report.loot,tutorialLoot);
    if(directSettlement)assert.ok(await page.evaluate(()=>!firstUmbrella.isConnected && app.meta.profile.runs[0].end.how==='died'));
    assert.deepEqual([report.step,report.heroes,report.pets,report.equipped,report.crystals-opening.crystals,report.dust-opening.dust,report.tier],
      ['complete',[4,107],[2001],2001,10,50,0]);
    await shot('03b-新手奖励');
    await checkGoldButton(page,'report-home');
    await action('report-home');
    await page.waitForFunction(()=>app.screen?.dataset.page==='home');
    assert.deepEqual(await page.evaluate(()=>[app.meta.profile.lastSpecies,
      app.screen.querySelector('.journey-scene')?.dataset.word]),[4,'炎']);
    assert.equal(await page.evaluate(()=>!!app.screen.querySelector('.pet-equip-hand')),false);
    assert.ok(await page.evaluate(()=>!!app.screen.querySelector('[data-action="hero-next"]')&&
      !!app.screen.querySelector('[data-action="tier-0"]')),'Regular camp controls after the umbrella dialogue');
    if(directSettlement){
      await action('hero-next');
      await page.waitForFunction(()=>app.screen?.querySelector('.journey-scene')?.dataset.word==='震震');
      assert.equal(await page.evaluate(async()=>(await app.backend.loadProfile(app.meta.account)).lastSpecies),107);
    }
    await action('journey');
    if(process.argv.includes('--dev'))await tap('[data-dev-action="close"]');
    await play(1);
    assert.equal(await page.evaluate(()=>app.run.startSpecies),directSettlement?107:4);
    assert.ok(await page.evaluate(()=>!app.run.tutorial && app.run.carriedPet===2001 &&
      app.run.allies.pets.some(p=>p.pet.id===2001 && p.umbrella)));
    await shot('04-普通挑战小伞随行');
    console.log('Tutorial settlement, umbrella dialogue and automatic deployment confirmed',victory?'victory':'defeat');
  }catch(error){
    console.error('Tutorial state',await page.evaluate(()=>({stage:app.run?.stage,state:app.run?.state,
      page:app.screen?.dataset.page,profile:app.meta.profile.tutorialStep,equipped:app.meta.profile.growth?.equippedPet,
      worn:app.meta.profile.campPets?.worn,dialog:app.run?.ui.modalEl?.textContent?.slice(0,240),
      problem:window.problem})));
    await shot('检查中断');throw error;
  }
}
