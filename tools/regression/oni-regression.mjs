import assert from 'node:assert/strict';
import path from 'node:path';
import {readRoleRadar,readCombatAttributes} from './role-attributes.mjs';

export async function reviewOpeningSkills({page,tap,resize,dir}){
  const auto=()=>tap('[data-action="auto-skills"]');
  const knifeSizes=()=>page.evaluate(()=>[...app.run.ui.root.querySelectorAll('.challenge-empty-mark')]
    .map(mark=>mark.getBoundingClientRect().width));
  const readSlots=()=>page.evaluate(()=>{
    const dock=app.run.ui.root.querySelector('.challenge-cast-dock');
    return [...dock.querySelectorAll('[data-skill-slot]')].map(slot=>{
      if(slot.querySelector('.challenge-empty-mark'))return 'empty';
      if(slot.querySelector('[data-icon="lock"]'))return 'locked';
      return slot.querySelector('canvas.exp-skill-art')?.dataset.skillArt;
    });
  });
  const slotBounds=()=>page.evaluate(()=>{
    app.run.renderWorld(0);app.r.render(0);
    inspected.env.drawUI(app.r.renderer);
    return [...app.run.ui.root.querySelectorAll('[data-skill-slot]')].map(slot=>{
      const {x,y,width,height}=slot.getBoundingClientRect();
      return [x,y,width,height];
    });
  });
  for(const [species,art] of [[4,'52'],[107,'49005']]){
    await page.evaluate(async species=>{
      app.halted=false;
      delete app.meta.profile.lab['slot-move'];
      if(!await app.startRun({species,biome:'forest',tier:0,mode:'standard',boosts:[]}))throw app.lastStartError;
      inspected.env.__zixingDeveloper?.close();
    },species);
    await page.waitForFunction(()=>{
      const r=app.run,slot=r.ui.root.querySelector('[data-skill-slot="0"]');
      return r.state==='play'&&!r.ui.hasModal()&&!inspected.doc.querySelector('.wipe')&&slot?.getBoundingClientRect().width>0;
    },{polling:50});
    assert.deepEqual(await readSlots(),[art,'empty','empty','empty']);
    const face=await page.evaluate(()=>{
      const slot=app.run.ui.root.querySelector('[data-skill-slot="0"]'),art=slot.querySelector('canvas.exp-skill-art');
      return [slot.dataset.tag,slot.getBoundingClientRect().width,art.getContext('2d').getImageData(art.width/2,art.height/2,1,1).data[3]];
    });
    assert.equal(await page.evaluate(()=>app.run.autoSkills),true);
    assert.deepEqual(face,['普攻',20,255]);
    assert.deepEqual(await knifeSizes(),[10,10,10]);
    if(species===4){
      await page.evaluate(()=>{app.run.director.update=()=>{};});
      await slotBounds();
      await page.screenshot({path:path.join(dir,'青坊主开局技能位.png')});
      await tap('[data-skill-slot="3"]');
      const choices=()=>page.evaluate(()=>[...app.run.ui.modalEl.querySelectorAll('[data-skill-choice]')]
        .map(option=>Number(option.dataset.skillChoice)).sort((a,b)=>a-b));
      assert.deepEqual(await choices(),[83,126,488,517]);
      await resize(320,568);
      await page.waitForFunction(()=>app.run.state==='paused' && !inspected.modalTransition.active &&
        app.run.ui.modalEl.querySelector('.exp-skill-choice')?.getBoundingClientRect().width>0);
      await page.screenshot({path:path.join(dir,'青坊主选择技能.png')});
      await tap('[data-action="skill-cancel"]');
      assert.deepEqual(await readSlots(),[art,'empty','empty','empty']);
      await tap('[data-skill-slot="3"]');
      await tap('[data-skill-choice="488"]');
      assert.deepEqual(await page.evaluate(()=>{
        const r=app.run;r.ui.hud(r);
        return [r.state,r.autoSkills,r.player.moveSlots,r.player.moves.map(m=>m?.def.id??null)];
      }),['play',true,4,[52,null,null,488]]);
      assert.deepEqual(await readSlots(),[art,'empty','empty','488']);
      await tap('[data-skill-slot="1"]');
      assert.deepEqual(await choices(),[83,126,517]);
      await tap('[data-action="skill-cancel"]');
      await resize(390,844);
    }
  }
  const automatic=await slotBounds();
  await page.screenshot({path:path.join(dir,'普通首关四技能圈.png')});
  await auto();
  assert.deepEqual(await readSlots(),['49005','empty','empty','empty']);
  const manual=await slotBounds();
  assert.equal(await page.evaluate(()=>app.run.autoSkills),false);
  assert.deepEqual(await knifeSizes(),[19,19,19]);
  await page.screenshot({path:path.join(dir,'震震普通首关手动.png')});

  // Learn the roll first so its on-screen button and its stored move index differ.
  await page.evaluate(()=>app.run.player.addMove(49003));
  await page.waitForFunction(()=>app.run.ui.root.querySelector('[data-skill-slot="3"] [data-skill-art="49003"]'));
  assert.deepEqual(await readSlots(),['49005','empty','empty','49003']);
  assert.deepEqual(await slotBounds(),manual);
  await page.evaluate(()=>{
    const r=app.run,p=r.player;
    app.halted=true;
    r.lockTarget=r.enemies.spawn(92,p.pos.x+2,p.pos.z,1,1);
    p.moves[0].timer=0;p.grounded=true;p.oniGaitSeconds=.65;
    r.simulate(1/60);
    if(p.oniRoll)throw Error('Manual mode started the first learned move before its button was tapped');
    p.oniGaitSeconds=0;
  });
  await tap('[data-skill-slot="3"]');
  assert.deepEqual(await page.evaluate(()=>[app.run.player.oniRoll?.slot,app.run.player.moves[0].cooldownTotal]),[0,8]);
  await tap('[data-skill-slot="2"]');
  await tap('[data-skill-choice="33"]');
  await page.evaluate(()=>{const r=app.run;r.player.addMove(49002);r.ui.hud(r);});
  const fan=['49005','49002','horn','49003'];
  assert.deepEqual(await readSlots(),fan);
  assert.deepEqual(await slotBounds(),manual);
  await page.screenshot({path:path.join(dir,'震震学齐技能.png')});
  for(const slot of [2,1]){
    await page.evaluate(()=>{
      const r=app.run,p=r.player;
      for(let frame=0;frame<90&&(p.oniRoll||p.oniCharge);frame++)r.simulate(1/30);
    });
    await tap('[data-skill-slot="'+slot+'"]');
  }
  assert.deepEqual(await page.evaluate(()=>[33,49002,49003].map(id=>
    app.run.player.moves.find(move=>move?.def.id===id).cooldownTotal)),[2,4,8]);
  await auto();
  assert.deepEqual(await readSlots(),fan);
  assert.deepEqual(await slotBounds(),automatic);
  console.log('Opening basic icons, manual casting and the four-skill fan passed.');
}

// Use the exported game and the phone's touch map for selection, previews and the upgrade card.
export async function reviewOni({page,tap,dir}){
  const action=key=>tap('[data-action="'+key+'"]');
  const shot=name=>page.screenshot({path:path.join(dir,'震震-'+name+'.png')});
  const preview=id=>page.waitForFunction(id=>app.shopPreview?.active&&app.shopPreview.run.player.speciesId===id,{timeout:45000},id);
  await action('pets');
  assert.equal(await page.evaluate(()=>app.screen.querySelectorAll('[data-pet]').length),0);
  await shot('宠物页');
  await action('collect');await preview(4);
  const cards=await page.evaluate(()=>[...app.screen.querySelectorAll('[data-hero]')].map(button=>
    [+button.dataset.hero,!!button.disabled,button.getAttribute('aria-label')]));
  assert.deepEqual(cards,[[4,false,'青坊主，已拥有'],[107,false,'震震，已拥有'],
    [1001,false,'篦齿婆，敬请期待']]);
  await shot('角色商店');
  await tap('[data-hero="1001"]');
  assert.deepEqual(await page.evaluate(()=>[app.shopPreview?.active,
    app.screen.querySelector('[data-action="hero-coming"]').disabled,app.meta.profile.league]),[false,true,[4,107]]);
  const wallet=()=>page.evaluate(()=>[app.meta.profile.stardust,app.meta.profile.league,app.meta.profile.lastSpecies]);
  const [balance]=await wallet();
  await tap('[data-hero="107"]');await preview(107);
  assert.deepEqual(await wallet(),[balance,[4,107],107]);
  await shot('已拥有');
  await page.evaluate(async()=>{await app.meta.resync();app.zixing.home();});
  assert.deepEqual(await wallet(),[balance,[4,107],107]);
  await shot('营地');
  await action('role');
  await action('promotion');
  assert.ok(await page.evaluate(()=>!!app.screen.querySelector('[data-action="talent-node-6"]')));
  await action('promotion-close');
  assert.equal(await page.evaluate(()=>app.meta.profile.lastSpecies),107);
  await action('role-1');
  await action('home');
  await action('hero-next');
  await page.waitForFunction(()=>app.meta.profile.lastSpecies===4);
  await action('role');
  const opening=await readRoleRadar(page);
  assert.deepEqual(await page.evaluate(()=>[...app.screen.querySelectorAll('.camp-skill-heading b')].map(el=>el.textContent)),
    ['回旋重砸','落地震荡','顶角撞击','爱的跳跳','黑胖滚滚']);
  assert.equal(await page.evaluate(()=>app.screen.querySelector('.camp-skill-icon').dataset.skillArt),'slam');
  assert.equal(await page.evaluate(()=>!!app.screen.querySelector('[data-action="promotion"]')),false);
  await shot('角色');
  await action('role--1');await action('role-1');
  assert.equal(await page.evaluate(()=>app.meta.profile.lastSpecies),4);
  await action('collect');
  await preview(4);
  await tap('[data-hero="107"]');
  await preview(107);
  for(const [move,pose] of [['hop','walk'],[33,'charge'],[49002,'love-hop'],[49003,'roll'],[0,'slam']]){
    await action('preview-'+move);
    await page.waitForFunction((move,pose)=>{
      const demo=app.shopPreview;
      return demo?.active&&demo.move===move&&demo.run.player.oniHeroFrame?.action===pose;
    },{timeout:18000},move,pose);
    assert.equal(await page.evaluate(()=>app.shopPreview.run.enemies.glyphWords[0]),'青行灯');
    await shot('试玩-'+pose);
  }
  await tap('[data-hero="4"]');await preview(4);
  assert.equal(await page.evaluate(()=>app.meta.profile.lastSpecies),4);
  await tap('[data-hero="107"]');await preview(107);
  await action('home');await action('journey');
  await page.waitForFunction(()=>app.run?.state==='play'&&!app.screen&&!app.run.buildingStage&&!app.run.ui.modalEl,{timeout:45000});
  assert.deepEqual(opening,await readCombatAttributes(page));
  assert.deepEqual(await page.evaluate(()=>[app.run.player.maxHp,app.run.player.stats.armor]),[150,12]);
  for(const [charge,name] of [[0,'充能开始'],[.56,'充能中'],[1,'可释放']]){
    const icon=await page.evaluate(charge=>{
      app.halted=true;
      const r=app.run,button=r.ui.touch.ult,seal=button.querySelector('.zx-ult-progress');
      r.ult.charge=charge;
      r.ult.readyBlinkAt=charge===1?r.time-3:null;
      r.ult.readyFlashAt=charge===1?r.time-2.64:null;
      r.ui.ultHud(r);r.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
      return {key:seal.readyFace?.dataset.skillArt,progress:+seal.dataset.progress,disabled:button.getAttribute('aria-disabled'),
        color:[...seal.getContext('2d').getImageData(42*3,11*3,1,1).data]};
    },charge);
    assert.equal(icon.key,'slam');
    assert.equal(icon.progress,charge);
    assert.equal(icon.disabled,String(charge<1));
    if(charge===1){
      const [red,green,blue,alpha]=icon.color;
      assert.ok(blue>green&&green>red&&alpha===255,'the blue artwork remains visible under the ready shimmer');
    }
    await shot(name);
  }
  const combat=await page.evaluate(()=>{
    const r=app.run,p=r.player,e=r.enemies,dt=1/60;
    r.godMode=true;r.director.update=()=>{};r.hitstop=()=>{};e.clear();
    const land=r.audio.land,stomp=r.audio.oniStomp,footfalls=[];
    const contactPose=()=>p.grounded && Math.floor(p.oniGaitSeconds*24+1e-8)%20===13;
    r.audio.land=function(){footfalls.push(contactPose()?'ground step':'early step');land.call(this);};
    p.oniGaitSeconds=.5;
    for(let i=0;i<5;i++)r.simulate(dt);
    r.audio.land=land;
    const target=e.spawn(92,p.pos.x+3,p.pos.z,1,1);
    if(target<0)throw Error('Missing opening opponent');
    e.hp[target]=e.maxHp[target]=10000;
    e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);
    const report={species:p.speciesId,slots:p.moveSlots,moves:p.moves.filter(Boolean).length,
      ultimate:r.ult.name,enemy:e.glyphWords[target]};
    // Begin just before a footfall and tick the real player, combat and effects in lockstep.
    r.audio.oniStomp=function(){
      footfalls.push(contactPose() && e.hp[target]<10000 && e.squash[target]>.8?'ground hit':'out of sync');
      stomp.call(this);
    };
    p.oniGaitSeconds=.5;
    for(let i=0;i<5;i++)r.simulate(dt);
    r.audio.oniStomp=stomp;
    report.footfalls=footfalls;
    report.landed=e.hp[target]<10000&&r.vfx.slamCracks.marks.some(mark=>!mark.relief);
    const before=e.hp[target];
    r.ult.charge=1;r.ult.fire();
    for(let i=0;i<73;i++)r.simulate(dt);
    report.slammed=e.hp[target]<before&&r.vfx.slamCracks.marks.some(mark=>mark.relief);
    r.updateCamera(dt);r.renderWorld(dt);r.vfx.update(dt);r.ui.hud(r);
    app.r.render(dt);inspected.env.drawUI(app.r.renderer);
    return report;
  });
  console.log('震震实战',combat);
  assert.deepEqual(combat,{species:107,slots:3,moves:0,ultimate:'回旋重砸',enemy:'青行灯',
    footfalls:['ground step','ground hit'],landed:true,slammed:true});
  assert.equal(await page.evaluate(()=>app.run.ui.touch.ult.getAttribute('aria-disabled')),'true');
  await shot('回旋重砸');
  const draft=await page.evaluate(()=>{
    const r=app.run,ui=r.ui,{showLevelUp,experienceReady}=ui;
    // simulate() advances combat alone. Also advance the post-ultimate pause used by update().
    for(let i=0;i<105;i++){
      r.upgradeTiming.update(1/60,r.ult,true);
      r.simulate(1/60);
    }
    let options,pick;
    try{
      ui.experienceReady=()=>true;
      ui.showLevelUp=(_run,offers,choose)=>{options=offers;pick=choose;};
      r.player.level=2;r.pendingLevels=1;r.rerolls=2;r.doLevelUp();
      const ids=[];
      for(let i=0;i<3;i++){
        if(i)pick(null,'reroll');
        ids.push(...options.filter(o=>o.kind==='newMove').map(o=>o.id));
      }
      const index=options.findIndex(o=>o.kind==='newMove');
      showLevelUp.call(ui,r,options,pick);
      return {ids,index,chosen:options[index].id};
    }finally{Object.assign(ui,{showLevelUp,experienceReady});}
  });
  assert.deepEqual([...new Set(draft.ids)].sort((a,b)=>a-b),[33,49002,49003]);
  await page.waitForFunction(()=>{inspected.env.drawUI(app.r.renderer);return !inspected.modalTransition.active;});
  await shot('升级');
  await tap('[data-offer="'+draft.index+'"]');
  await page.waitForFunction(()=>{inspected.env.drawUI(app.r.renderer);return app.run.state==='play';});
  const learned=await page.evaluate(()=>{
    const r=app.run,p=r.player;
    for(let i=0;i<240&&!p.oniCharge&&!p.oniLoveHop&&!p.oniRoll;i++)r.simulate(1/60);
    return [p.moves[0]?.def.id,p.freeMoveSlot(),!!(p.oniCharge||p.oniLoveHop||p.oniRoll)];
  });
  assert.deepEqual(learned,[draft.chosen,1,true]);
  console.log('升级刷新与自动施放',draft.ids,learned);
}
