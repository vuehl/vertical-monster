import assert from 'node:assert/strict';
import path from 'node:path';
import {writeFile} from 'node:fs/promises';
import {earnTestStarter,unlockTestTier} from './starter-fixture.mjs';

// Run the packed game at fixed simulation steps, with invulnerability and
// automatic level choices. Keep the real door contacts, card choices and settlement.
export async function reviewSurvival({page,dir,tap}) {
  if(!process.argv.includes('--dev')){
    const home=await page.evaluate(async()=>{
      const invites=inspected.env.roomInvites;
      if(invites)invites.code='123456';
      app.zixing.home();
      const visible=!!app.screen.querySelector('[data-action="multiplayer"]');
      const denied=await app.startRun({biome:'forest',mode:'standard',species:4,coop:{}});
      if(invites)invites.code='';
      return {page:app.screen.dataset.page,visible,denied};
    });
    assert.deepEqual(home,{page:'home',visible:false,denied:false});
  }
  const bossEgg=process.argv.includes('--boss-egg');
  const killSpecials=!bossEgg&&!process.argv.includes('--direct');
  const tier=process.argv.includes('--nightmare')?2:process.argv.includes('--hard')?1:0,finalStage=6;
  const missSpecials=process.argv.includes('--miss-specials');
  const species=process.argv.includes('--wind')?16:4;
  const shot = async name => {
    await page.evaluate(async () => {
      const r = app.run;
      const frames = r.player.iframes;
      r.player.iframes = 0;
      // The first draw requests item icons. Paint again after the asynchronous decode.
      for (const delay of [0, 250]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        r.updateCamera(1);
        r.renderWorld(0);
        r.ui.hud(r);
        app.r.render(0);
        inspected.env.drawUI(app.r.renderer);
      }
      r.player.iframes = frames;
    });
    await page.screenshot({path:path.join(dir,'survival-'+name+'.png')});
  };
  await page.exposeFunction('saveSurvivalGuardView',async stage=>{
    await page.screenshot({path:path.join(dir,'survival-encounter-'+stage+'.png')});
  });
  await page.evaluate(earnTestStarter,species);
  await page.evaluate(unlockTestTier,tier);
  await page.evaluate(async ({killSpecials,missSpecials,species,tier,finalStage,bossEgg}) => {
    window.finalStage=finalStage;window.bossEgg=bossEgg;
    app.meta.profile.settings.showBanners=false;
    // Pin the ticket seed so the real 30% roll exercises the egg branch.
    const begin=app.meta.beginRun;
    app.meta.beginRun=cfg=>begin.call(app.meta,{...cfg,seed:1});
    try{
      if(!await app.startRun({species,biome:'forest',mode:'standard',tier,boosts:[]}))throw app.lastStartError;
    }finally{app.meta.beginRun=begin;}
    const dev=inspected.env.__zixingDeveloper;
    if(dev){dev.options.hideScenery=false;dev.close();}
    app.halted = true;
    window.killSpecials=killSpecials;window.missSpecials=missSpecials;
    const r=app.run;
    r.player.iframes = 1e5;
    // This test steps the combat clock while the render loop is halted.
    r.meta.profile.settings.showBanners=false;
    r.meta.profile.settings.tips=false; // This route exercises ordinary walking and contact.
    window.drafts = [];
    r.ui.experienceReady = () => true;
    r.ui.showBranch = (run,ids,choose) => choose(ids[0]);
    r.ui.showBlessing = (run,title,offers,pick) => pick(offers[0]);
    const draft=r.offerSurvivalItem.bind(r);
    r.offerSurvivalItem=()=>{
      const pool=r.meta.itemInPool;
      if(killSpecials&&r.stage===2)r.meta.itemInPool=k=>['stick','razor-claw','lucky-punch'].includes(k);
      if(killSpecials&&(r.stage===1||r.stage===finalStage-3)&&r.survival.itemPending&&!r.survival.walletSet){r.gold=15;r.survival.walletSet=true;}
      const canTake=r.player.canTakeVitamin;
      if(killSpecials&&r.stage===2)r.player.canTakeVitamin=()=>false;
      try{return draft();}finally{r.meta.itemInPool=pool;r.player.canTakeVitamin=canTake;}
    };
    window.rewardKeys=room=>room.cardKeys.map(offer=>typeof offer==='string'?offer:offer.key);
    r.ui.showLevelUp = (run,offers,pick) => {
      if(run.collectingSurvivalRewards)throw Error('Level choice interrupted the stage reward pickup');
      const moveCap=run.stage<3?2:run.stage<6?3:4,vitaminCap=run.stage<=3?3:4;
      if(offers.some(o=>o.rarity>((o.kind==='newVit'||o.kind==='upVit')?vitaminCap:moveCap)))
        throw Error('Upgrade above stage cap');
      drafts.push(offers.map(o => o.kind));
      pick(offers.find(o=>o.kind==='newMove') ?? offers.find(o=>o.kind==='upMove') ?? offers[0]);
    };
    window.closedGate=model=>model.getObjectByName('arena-lock')?.visible;
    window.stepRoom = count => {
      const draw=r.renderWorld,hud=r.ui.hud;
      r.renderWorld=r.ui.hud=()=>{};
      try {
        for(let i=0;i<count && !r.changingZone && r.state!=='over';i++)r.update(1/30);
      } finally {r.renderWorld=draw;r.ui.hud=hud;}
    };
    window.collectGoldEgg=async()=>{
      const room=r.survival,egg=room.petEgg,dropTime=r.time;
      if(!egg)return;
      if(r.petClaims.length||!egg.first||!egg.guide||r.carriedPet)throw Error('Wrong first egg');
      const show=async name=>{
        for(let frame=0;frame<2;frame++){
          r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.drawUI(app.r.renderer);
          await new Promise(resolve=>setTimeout(resolve,170));
        }
        await window.saveSurvivalGuardView(name);
      };
      await show('金蛋引导');
      if(!inspected.doc.querySelector('[data-ui-layer="gold-egg"]')?.getAttribute('aria-label')?.includes('金蛋'))
        throw Error('Missing egg guide');
      if(!room.boss)throw Error('Egg appeared before the final boss');
      for(let n=0;n<70&&room.petEgg;n++)stepRoom(1);
      const modal=r.ui.modalEl,confirm=modal?.querySelector('[data-action="pet-obtained-confirm"]');
      if(room.boss&&r.time!==dropTime)throw Error('Boss clock advanced during the egg animation');
      if(!confirm||!modal.textContent.includes('已收入宠物栏')||!modal.querySelector('.pet-info')||r.carriedPet!==egg.pet||
        r.petClaims.length!==1||room.petEgg||r.state!=='modal')throw Error('First hatch failed '+r.state+' '+modal?.textContent);
      await show('宠物属性');
      confirm.click();confirm.click();
      if(r.state!=='play'||r.petClaims.length!==1)throw Error('Hatch failed to resume');
      if(room.boss)stepRoom(1);
    };
    window.walkTo = f => {
      const touch=r.ui.touch,drive=touch.driveStick;
      let x=f.x,z=f.z;
      const setStick=input=>{
        const dx=x-r.player.pos.x,dz=z-r.player.pos.z,len=Math.max(1,Math.hypot(dx,dz)),c=Math.cos(r.camYaw),s=Math.sin(r.camYaw);
        input.stickX=(dx*c-dz*s)/len;input.stickY=(-dx*s-dz*c)/len;
      };
      touch.driveStick=setStick;
      try{
        if(f.waitForExit){
          x=f.x-Math.sign(f.x)*5;z=f.z-Math.sign(f.z)*5;
          for(let i=0;i<400&&f.waitForExit&&r.state==='play';i++)stepRoom(1);
        }
        x=f.x;z=f.z;
        for(let i=0;i<650 && !r.changingZone && !r.survival.selected && r.state==='play';i++){
          stepRoom(1);
          if(f.used || f.absorbing || (!f.data?.exit && Math.hypot(x-r.player.pos.x,z-r.player.pos.z)<.75))break;
        }
        if(f.data?.exit && !r.changingZone && !r.survival.selected && r.state==='play' && !f.waitForExit)
          throw Error('Walk did not reach '+f.data.exit.side+' on stage '+r.stage+' '+JSON.stringify(r.player.pos));
      }finally{touch.driveStick=drive;r.input.stickX=r.input.stickY=0;}
    };
  },{killSpecials,missSpecials,species,tier,finalStage,bossEgg});
  await page.waitForFunction(()=>app.run.state==='play');
  const rooms=[];
  let nextMonster=null;
  for (let stage=1;stage<=finalStage;stage++) {
    const start=await page.evaluate(async()=>{
      const r=app.run, f=r.interactables;
      await r.enterPortal();
      if(window.lastDoor)await r.enterPortal(lastDoor);
      window.entryGates=f.list.map(d=>({door:d,model:d.model}));
      const closed=entryGates.length===r.survival.exits.length && r.survival.exits.every(exit=>entryGates.some(({door,model})=>
        door.data?.exit===exit && door.locked && f.hasVisual(door) && closedGate(model)));
      const t=r.terrain,pc=t.cyberPC;
      if(!!pc!==!!r.survival.boss||!!t.deathpit===!!pc)throw Error('Wrong stage scenery at '+r.stage);
      r.updateCamera(0);
      const direction=r.r.camera.getWorldDirection(r.player.pos.clone());
      if(r.camYaw!==0||Math.abs(Math.asin(-direction.y)-24*Math.PI/180)>1e-8||
        Math.abs(direction.x)>1e-8||direction.z>=0||Math.abs(r.camPitch-24*Math.PI/180)>1e-8)
        throw Error('Incorrect arena camera angle at stage '+r.stage);
      if(pc){
        const floor=t.deskOwned.find(o=>o.name==='cyber/gpu-backplate');
        if(!floor?.image||t.deskAtlas.art!==floor.image||t.group.name!=='cyber-liquid-gpu'||
          t.workshopLighting!=='cyber-liquid'||pc.stage!==r.stage||pc.event!=='overclock'||
          pc.fans.length!==5||pc.reservoirs.length!==2||pc.tubePaths.length!==4||
          t.deskBounds.x!==26||t.deskBounds.z!==56||t.deskBounds.centerZ!==28||t.height(0,-24)!==0||t.height(0,0)!==0)
          throw Error('Incomplete cyber PC scene');
        const rotor=pc.fans[0].rotor,angle=rotor.rotation.y,bubbles=pc.bubbles.instanceMatrix.array.slice();
        r.renderWorld(1/30);
        if(r.r.camera.projectionMatrix.elements[15]!==1||rotor.rotation.y===angle||
          !bubbles.some((v,i)=>v!==pc.bubbles.instanceMatrix.array[i])||!pc.accents[0].uniforms.alert.value)
          throw Error('Missing cyber PC orthographic view, animation or boss lighting');
        const age=pc.clock.value;r.renderWorld(0);
        if(pc.clock.value!==age)throw Error('Cyber PC animation advanced while paused');
      }
      for(const {door} of entryGates)await r.enterPortal(door);
      r.ui.hud(r);
      if(r.survival.encounters.length&&(r.survival.encounters.some(e=>e.guard)||r.enemies.count||inspected.doc.querySelector('[data-ui-layer="boss-arrival"]')))
        throw Error('Unexpected encounter on entering stage '+r.stage);
      if(r.stage===finalStage){
        const word=r.boss.name, id=r.boss.bossIndex;
        const heroFeet=r.ui.project(r,r.player.pos.x,0,r.player.pos.z);
        const bossFeet=r.ui.project(r,r.enemies.x[id],0,r.enemies.z[id]);
        if(bossFeet.y>heroFeet.y-50)throw Error('Boss overlaps the player on arrival '+JSON.stringify({boss:bossFeet,hero:heroFeet,player:r.player.pos,bossZ:r.enemies.z[id]}));
        if(word!=='机智蛙'||word!==r.survival.bossMonster.name||r.enemies.glyphWords[id]!==word||
           r.ui.els.bossPt.querySelector('canvas')?.dataset.glyph!==word)throw Error('Unexpected final boss form or portrait');
        if(r.enemies.maxHp[id]!==[10000,20000,40000][r.tier])throw Error('Wrong final boss health for difficulty '+r.tier);
        if(!r.boss.kit.frogBarrage||r.survival.bossHitsLeft!==[5,4,4][r.tier])
          throw Error('Unexpected final boss kit, artwork or hit count for difficulty '+r.tier);
        const views=new Set();
        for(let dir=0;dir<8;dir++){
          for(const moving of [false,true]){
            const pose=r.sprites.monsterFrame(word,dir,.4,moving);
            const uniforms=r.sprites.getMonster(r.enemies.species[id],word,dir).material.uniforms;
            const atlas=uniforms.zxGlyph.value.image,motion=uniforms.uFrogMotion.value.image;
            const [x,y,endX,endY]=pose.rect;
            if(Math.max(atlas.width,atlas.height)>2048 || x<0 || y<0 || endX>1 || endY>1 ||
                Math.min((endX-x)*atlas.width,(endY-y)*atlas.height)<480 || !motion?.width ||
                Math.floor(pose.motionFrame/55)!==dir || (moving?pose.motionFrame%55<16:pose.motionFrame%55!==0) ||
                !(pose.width>0&&pose.height>0) ||
                !Number.isFinite(pose.footprint.sole))throw Error('Invalid packed boss frame in direction '+dir);
            if(!moving)views.add(pose.rect.join(','));
          }
        }
        if(views.size!==8)throw Error('Missing directional boss views');
        if(r.enemies.count!==1||!(r.enemies.flags[r.boss.bossIndex]&4)||!r.boss.alive||!r.boss.kit||!closed||!r.dragonDuel||inspected.doc.querySelector('.zx-map-clock').getAttribute('aria-label')!=='击败首领')
          throw Error('Final duel is not isolated');
        if(r.enemies.spawn(107,0,0,1,1)!==-1)throw Error('Boss admitted a second enemy');
        const original=r.stageTime;
        r.stageTime=301;stepRoom(1);
        if(r.stageCleared||!r.boss.alive||r.director.finalSwarm||f.list.some(d=>!d.locked))throw Error('Boss expired on the old clock');
        r.stageTime=original;
      }
      return {stage:r.stage,duration:r.survival.duration,limit:r.enemyCap,types:r.survival.monsters.map(m=>m.name),
        favored:r.survival.favored?.name??null,
        specials:r.survival.bossMonster?[r.survival.boss?'boss':'guardian']:r.survival.encounters.map(e=>e.kind),
        state:r.state,clock:inspected.doc.querySelector('.zx-hud-clock').textContent,
        invalid:!closed||(r.survival.boss?f.list.length!==0:!f.list.some(d=>d.data.exit.side==='top'))||!!r.survival.selected||!!r.sanctuary||r.stageCleared};
    });
    const {types,...settings}=start;
    const seconds=[30,30,null,45,45,null][stage-1];
    assert.deepEqual(settings,{stage,duration:seconds,limit:stage===finalStage?1:stage===3?11:[18,27,36][tier]+9*(stage-1),state:'play',favored:nextMonster,
      specials:[[],[],['guardian'],['summoner'],['summoner','totem'],['boss']][stage-1],
      clock:stage===finalStage?'击败首领':stage===3?'击败守护者':new Date(seconds*1000).toISOString().slice(14,19),invalid:false});
    const roster=['震震','青行灯','篦齿婆',species===4?'帝江':'青坊主'];
    assert.deepEqual(types,stage===finalStage?[]:roster.slice(0,stage));
    if(stage===1)await shot('start');
    if(!seconds)await shot('encounter-'+stage);
    const result=await page.evaluate(async()=>{
      const r=app.run,room=r.survival,f=r.interactables,p=r.player;
      const observed=new Set(), specials=new Set(),killGuard=killSpecials&&!missSpecials;
      if(r.stage===1 || room.boss){
        r.pickups.spawnXp(-24,0,26,1);
        r.pickups.spawnCoin(24,0,26,1);
      }
      if(r.stage===1){
        const drops=r.pickups,xp=drops.n-2,coin=drops.n-1;
        stepRoom(80);
        if(drops.alive[xp]||!drops.alive[coin]||drops.attract[coin]||r.collectingSurvivalRewards)
          throw Error('Distant XP should reach the player during ordinary combat');
        r.ult.charge=1;r.ult.fire();
        drops.spawnXp(-23,0,26,1);
        stepRoom(80);
        if(!drops.alive[coin]||drops.attract[coin]||r.collectingSurvivalRewards)
          throw Error('The ultimate must leave distant coins for the clear');
      }
      let peak=r.enemies.count, steps=0, minions=0, guardShown=false;
      while (!r.stageCleared && ++steps<(room.boss?7200:3000)) {
        for(let i=0;i<r.enemies.n;i++){
          if(!r.enemies.isAlive(i))continue;
          const flag=r.enemies.flags[i], word=r.enemies.glyphWords[i];
          const event=room.encounters.find(({guard})=>guard?.id===i && guard.gen===r.enemies.gen[i]);
          // Keep incidental elites alive as well as timed guards on the boss-only route.
          if(window.bossEgg&&!room.boss&&(flag&1))r.enemies.hp[i]=r.enemies.maxHp[i]=1e9;
          if(event||flag&(4|4096|8192)){
            const batch=r.sprites.getMonster(r.enemies.species[i],word);
            const expected=flag&4?room.bossMonster:event?.monster;
            const frame=r.sprites.monsterFrame(word,0,r.time),texture=batch.material.uniforms.zxGlyph?.value;
            if(word!==expected.name||batch.zxGlyph!==word||!batch.ready||!texture?.image||!frame?.rect||
                !frame.rect.every(v=>v>=0&&v<=1))throw Error('Missing monster animation for '+word);
          }
          if(!guardShown&&(event||(flag&4&&Math.abs(r.enemies.x[i]-p.pos.x)>4))){
            guardShown=true;
            // For the finale wait until the player and guardian are separated in the live fight.
            const follow=r.visiblePlayerPosition,focus=p.pos.clone().set(r.enemies.x[i],r.enemies.y[i],r.enemies.z[i]);
            try{
              r.visiblePlayerPosition=()=>focus;r.updateCamera(0);r.renderWorld(0);r.ui.hud(r);
              app.r.render(0);inspected.env.drawUI(app.r.renderer);await window.saveSurvivalGuardView(room.boss?r.stage+'-battle':r.stage);
            }finally{r.visiblePlayerPosition=follow;r.updateCamera(0);}
          }
          if(event||flag&(2|4|4096|8192)){
            const expected=event?(event.kind==='totem'?4096:8192):room.bossMonster?4:0;
            if(!(flag&expected))throw Error('Unexpected special in '+r.stage);
            if(event && (r.stageTime+1e-8<event.at||word!==event.monster.name))throw Error('Encounter time or artwork mismatch');
            specials.add(i+'/'+r.enemies.gen[i]);
          } else if(!(flag&128)) {
            const monster=room.monsters.find(m=>m.name===word);
            if(!monster || !!(flag&8)!==[4,92].includes(monster.id))throw Error('Unexpected enemy '+word+' in '+r.stage);
            observed.add(word);
          } else if(!room.allowCapture)throw Error('Unexpected capture actor');
        }
        for(const {guard,defeated} of room.encounters){
          if(!guard || defeated || !r.enemies.isAlive(guard.id))continue;
          if(!killGuard)r.enemies.hp[guard.id]=r.enemies.maxHp[guard.id]=1e9;
          else if(r.stageTime>=room.duration-1)r.combat.killEnemy(guard.id,{type:'normal',cls:'physical'});
        }
        if(r.stage===finalStage-2)minions=Math.max(minions,r.minibosses.list[0]?.minions.length??0);
        stepRoom(1);
        if(room.petEgg){
          if(!r.stageCleared)throw Error('Egg appeared during the countdown');
          await collectGoldEgg();
        }
        peak=Math.max(peak,r.enemies.count);
        for(const {at,guard,kind} of room.encounters){
          if(guard){specials.add(guard.id+'/'+guard.gen);if(r.stageTime+1e-8<at)throw Error('Early '+kind);}
          else if(r.stageTime>=at+.05)throw Error('Missing '+kind);
        }
        if (r.enemies.count>room.limit || r.bossSpawned!==!!room.bossMonster || r.director.finalSwarm)throw Error('Invalid wave in '+r.stage);
        if(!r.stageCleared && f.list.some(o=>o.kind!=='portal'||!o.locked))throw Error('Unexpected combat facility or open gate at '+r.stage);
        if(steps%240===0)await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(!r.stageCleared)throw Error('Stalled in '+r.stage+' '+r.state+' '+r.ui.modalEl?.textContent+' HP '+r.enemies.hp[r.boss.bossIndex]);
      if(specials.size!==room.encounters.length+Number(!!room.bossMonster))throw Error('Special spawn count '+specials.size);
      if(room.boss&&(r.stats.bosses!==1||r.boss.alive||r.dragonDuel))throw Error('Boss was not defeated');
      if(observed.size!==room.monsters.length)throw Error('Missing room monster in '+r.stage);
      if(f.list.filter(d=>d.kind==='portal').length!==entryGates.length)throw Error('Gate count changed on clear at '+r.stage);
      for(const {door,model} of entryGates){
        const locked=false;
        if(!f.list.includes(door)||door.model!==model||door.locked!==locked||closedGate(model)!==locked)
          throw Error('The original gate did not show the correct clear state at '+r.stage);
      }
      if(room.boss){
        if(r.state!=='over'||!r.victory||room.selected||room.itemPending||room.rewarded||room.exitsOpen||
            r.ui.modalEl?.querySelector('[data-item-choice]')||f.list.length)throw Error('Expected automatic final settlement');
        for(let i=0;i<r.pickups.n;i++)if(r.pickups.alive[i]&&r.pickups.kind[i]<=1)throw Error('Uncredited final drops');
        return {doors:[],choice:'settlement',peak,seconds:r.stageTime,level:p.level,kills:r.stats.kills};
      }
      const doors=f.list.filter(d=>d.kind==='portal'&&!d.locked),main=doors.find(d=>d.data?.exit?.side==='top');
      if(!main||main.x!==0||main.z!==-25.2||main.model.name!=='arena-gate-next'||
        doors.some(d=>d.kind!=='portal'||d.locked)||doors.length!==1)throw Error('Invalid clear doors at '+r.stage);
      if(room.encounters.some(event=>!!event.defeated!==killGuard))throw Error('Unexpected special kill scenario');
      stepRoom(90);
      for(let i=0;i<r.pickups.n;i++){
        if(r.pickups.alive[i] && r.pickups.kind[i]<=1)throw Error('Uncollected XP or coins after clearing stage '+r.stage);
      }
      if(room.rewarded||room.selected)throw Error('Premature reward or door selection');
      if(room.recoveryShrine||room.restored)throw Error('Unexpected healing pickup');
      const door=main;
      window.lastDoor=door;
      for(let i=0;i<700&&r.ui.modalEl?.dataset.phase!=='clear';i++)stepRoom(1);
      const dialog=r.ui.modalEl;
      const caption='第 '+r.stage+'/'+room.stageCount+' 关　道具/强化 · 回血 30%';
      if(r.state!=='modal'||!dialog?.textContent.includes(caption)||room.selected!==undefined||
        dialog.querySelectorAll('.exp-hand .exp-card').length!==3||dialog.querySelector('.zx-reward-chest')||r.splits.length!==r.stage||
        (room.duration!==null&&r.stageTime!==room.duration)||!dialog.querySelector('.exp-success[aria-label="挑战成功"]'))
        throw Error('Wrong stage choices at '+r.stage+' '+JSON.stringify({state:r.state,caption:dialog?.querySelector('.exp-sub')?.textContent,
          cards:room.cardKeys?.length,heading:dialog?.querySelector('.exp-heading')?.getAttribute('aria-label'),splits:r.splits.length,clock:r.stageTime}));
      const allowed=['common','uncommon','rare','epic','legendary'].slice(0,r.stage<3?3:r.stage<6?4:5);
      if([...dialog.querySelectorAll('[data-item-choice]')].some(n=>!allowed.includes(n.dataset.quality)))throw Error('Item above stage cap');
      const btn=dialog.querySelector('[data-item-action="reroll"]');
      if(!btn||btn.dataset.refreshCount!=='0'||dialog.querySelector('.exp-purse').textContent!==String(r.gold))throw Error('Missing first item draft');
      if(r.stage===1&&btn.textContent.includes('暂无新道具'))throw Error('First stage needs three choices and alternatives');
      if(killSpecials&&r.stage===2&&(!btn.disabled||!btn.textContent.includes('暂无新道具')))throw Error('Refresh should be unavailable when all alternatives are exhausted');
      return {doors:doors.map(d=>d.data.exit.label),choice:door.data.exit.kind,peak,minions,observed:[...observed],seconds:r.stageTime,options:rewardKeys(room),
        defeated:room.encounters.filter(e=>e.defeated).map(e=>e.kind),level:p.level,kills:r.stats.kills};
    });
    assert.ok(result.peak>0&&result.peak<=start.limit);
    if(stage===finalStage){
      assert.equal(result.choice,'settlement');
      rooms.push({...start,...result});
      break;
    }
    let options=result.options;
    assert.ok(!options.includes('revive')&&!options.includes('max-revive'));
    if(stage===1)await shot('挑战成功三选一-'+stage);
    assert.equal(new Set(options).size,3);
    if(stage===4)await shot('cards');
    if(killSpecials&&(stage===1||stage===finalStage-3)){
      await shot('cards-'+stage);
      for(let i=0;i<(stage===finalStage-3?2:1);i++){
        const before=await page.evaluate(()=>{
          const r=app.run;
          window.oldRefresh=r.ui.modalEl.querySelector('[data-item-action="reroll"]');
          window.oldChoice=r.ui.modalEl.querySelector('.exp-hand .exp-card');
          if(oldRefresh.disabled)throw Error('Unexpected disabled refresh');
          return [r.gold,r.goldSpent,r.rerolls,r.shopRerolls,r.player.items.size,r.survival.selected?.kind??null];
        });
        await tap('[data-item-action="reroll"]');
        const after=await page.evaluate(()=>{
          const r=app.run,box=r.ui.modalEl;
          oldRefresh.click();oldChoice.click();
          const allowed=['common','uncommon','rare','epic','legendary'].slice(0,r.stage<3?3:r.stage<6?4:5);
          if([...box.querySelectorAll('[data-item-choice]')].some(n=>!allowed.includes(n.dataset.quality)))throw Error('Reroll above stage cap');
          const btn=box.querySelector('[data-item-action="reroll"]');
          return {status:[r.gold,r.goldSpent,r.rerolls,r.shopRerolls,r.player.items.size,r.survival.selected?.kind??null],
            keys:rewardKeys(r.survival),
            wallet:box.querySelector('.exp-purse').textContent,refreshes:Number(btn.dataset.refreshCount),price:btn.getAttribute('aria-label'),
            disabled:btn.disabled,clear:r.survival.rewarded||r.state!=='modal'};
        });
        const cost=5*2**i;
        assert.deepEqual(after.status,[before[0]-cost,before[1]+cost,...before.slice(2)]);
        assert.equal(new Set([...options,...after.keys]).size,6);
        assert.ok(!after.keys.includes('revive')&&!after.keys.includes('max-revive'));
        assert.ok(!after.clear&&after.wallet===String(after.status[0])&&after.refreshes===i+1&&after.price.includes(cost*2+' 金币'));
        assert.equal(after.disabled,after.status[0]<cost*2);
        if(after.disabled)assert.match(after.price,/金币不足/);
        options=after.keys;
        await shot('refresh-'+stage+'-'+(i+1));
      }
    }
    const pick=await page.evaluate(()=>{
      const r=app.run,keys=r.survival.cardKeys;
      const index=Math.max(0,keys.findIndex(offer=>typeof offer==='string'&&!['rare-candy','tm-case'].includes(offer)));
      const offer=keys[index];
      return {index,key:typeof offer==='string'?offer:null,before:r.player.items.get(offer)??0};
    });
    await tap(pick.key?'[data-item-choice="'+pick.key+'"]':'[data-choice="showItemChoice"] [data-offer="'+pick.index+'"]');
    await page.waitForFunction(()=>app.run.survival.rewarded&&app.run.state==='play'&&!app.run.survival.selected);
    await page.evaluate(()=>{
      walkTo(lastDoor);
      if(app.run.ui.modalEl?.querySelector('[data-item-choice]'))throw Error('Duplicate draft at the door');
    });
    await page.waitForFunction(stage=>!app.run.changingZone&&app.run.stage===stage+1&&app.run.state==='play',{timeout:45000},stage);
    if(pick.key)assert.equal(await page.evaluate(key=>app.run.player.items.get(key),pick.key),pick.before+1);
    rooms.push({...start,...result});console.log('Cleared',stage,result.doors);
  }
  await page.waitForFunction(()=>app.run.sent && inspected.doc.querySelector('[data-action="report-home"]'));
  const report=await page.evaluate(()=>{
    const r=app.run;
    return {stage:r.stage,won:r.victory,splits:r.splits,clears:r.stats.stagesCleared,drafts,eggs:r.stats.eggs,
      result:r.ui.modalEl.textContent,loot:Object.fromEntries([...r.ui.modalEl.querySelectorAll('[data-loot-key]')].map(el=>[el.dataset.lootKey,el.getAttribute('aria-label')])),rewards:r.meta.profile.runs[0].rewards,progress:r.meta.profile.biomes.forest,
      pets:r.meta.profile.growth.pets,claims:r.petClaims,specials:r.specialClears,totems:r.stats.totems,summoners:r.stats.summoners,record:r.meta.profile.times['forest-survival-'+r.tier]};
  });
  assert.ok(report.won && report.stage===finalStage && report.clears===finalStage);
  assert.equal(report.record.splits.length,finalStage);assert.deepEqual(report.specials,killSpecials&&!missSpecials?[3,4,5,6]:[3,6]);
  assert.deepEqual([report.totems,report.summoners],killSpecials&&!missSpecials?[1,2]:[0,0]);
  assert.equal(report.claims.length,1);assert.deepEqual(report.pets,[report.claims[0].pet]);
  assert.equal(report.claims[0].stage,finalStage);
  assert.deepEqual(Object.keys(report.loot).sort(),['dust',report.rewards.crystals.type,...(report.rewards.extraCrystals?['high']:[]),'pet-'+report.claims[0].pet].sort());
  assert.equal(report.claims[0].pet,2001);
  for(const c of report.claims)assert.ok(report.pets.includes(c.pet),'An earned pet must persist after settlement');
  assert.ok(report.result.includes(finalStage+' / '+finalStage));
  const {type,amount}=report.rewards.crystals;
  const range=[{middle:[6,10]},{middle:[10,15]},{high:[12,15]}][tier][type];
  assert.ok(range && Number.isInteger(amount) && amount>=range[0] && amount<=range[1]);
  assert.equal(report.loot[type],(type==='middle'?'中级':'高级')+'晶石 ×'+amount);
  const extra=report.rewards.extraCrystals;
  if(extra){
    assert.equal(tier,1);assert.equal(extra.type,'high');assert.ok([2,3,4].includes(extra.amount));
    assert.equal(report.loot.high,'高级晶石 ×'+extra.amount);
  }
  const [dustMin,dustMax]=[[50,70],[100,120],[150,180]][tier];
  assert.ok(Number.isInteger(report.rewards.stardust)&&report.rewards.stardust>=dustMin&&report.rewards.stardust<=dustMax);
  assert.equal(report.loot.dust,'星尘 ×'+report.rewards.stardust);
  assert.equal(report.progress,tier+1);
  if(tier<2)assert.ok(report.result.includes('已解锁'+['困难','噩梦'][tier]+'难度'));
  assert.ok(report.drafts.length>0 && report.drafts.flat().every(kind=>['newMove','upMove','trainMove','newVit','upVit'].includes(kind)));
  await shot('victory');
  await writeFile(path.join(dir,'survival-tier-'+tier+'.json'),JSON.stringify({rooms,report},null,2));
  await page.evaluate(()=>{
    const terrain=app.run.terrain;
    if(terrain.cyberPC.event!=='clear')throw Error('Boss lighting did not clear after victory');
    window.lastDeck={terrain,canvases:terrain.deskOwned.filter(o=>o.isCanvasTexture).map(o=>o.image),
      fov:app.r.camera.fov};
    app.halted=false;
  });
  const retry=tier===0;
  await tap(retry?'[data-action="report-again"]':'[data-action="report-home"]');
  if(retry&&process.argv.includes('--dev')){
    await page.waitForFunction(()=>app.run?.stage===1&&inspected.doc.querySelector('#zx-dev-panel'));
    await page.evaluate(()=>inspected.env.__zixingDeveloper.close());
  }
  await page.waitForFunction(retry=>retry?app.run?.stage===1&&app.run.state==='play':!app.run&&app.screen?.dataset.page==='home',
    {timeout:45000},retry);
  await page.evaluate(()=>{
    const {terrain,canvases,fov}=lastDeck;
    if(!terrain.disposed||terrain.cyberPC||terrain.group.children.length||terrain.deskOwned.length||
      terrain.deskAtlas.art||canvases.some(c=>c.width!==1||c.height!==1)||app.r.sun.shadow.map||
      app.r.renderer.shadowMap.enabled||app.r.renderer.toneMapping!==0||app.r.camera.fov!==fov)
      throw Error('Cyber PC resources or perspective leaked after settlement');
    if(app.run&&(!app.run.terrain.deathpit||app.run.terrain.cyberPC))throw Error('Restart did not return to the arena');
    delete window.lastDeck;
  });
  const earned=report.claims[0].pet;
  if(retry){
    await page.waitForFunction(()=>app.run.allies.pets[0]?.umbrella.art.atlas.ready);
    assert.equal(await page.evaluate(()=>{
      const r=app.run,pet=r.allies.pets[0];
      if(!pet || pet.pet.id!==r.carriedPet)throw Error('Missing pet at run entry');
      r.stats.kills=0;r.allies.update(1/30);r.updateCamera(0);r.renderWorld(0);
      if(!pet.mesh.visible || !pet.fighter)throw Error('Pet should be ready at zero kills');
      if(r.allies.byslot(pet.fighter.slot)!==pet.fighter)throw Error('Pet combat slot was not registered');
      return r.carriedPet;
    }),earned);
  }else{
    await tap('[data-action="pets"]');
    await page.waitForFunction(()=>app.screen?.querySelector('[data-pet]'));
    const panel=await page.evaluate(()=>({
      id:Number(app.screen.querySelector('[data-pet]').dataset.pet),
      bonus:app.screen.querySelector('.pet-detail-scroll')?.textContent,
      equipped:app.meta.profile.growth.equippedPet
    }));
    assert.equal(panel.id,earned);assert.equal(panel.equipped,earned);
    assert.equal(earned,2001);assert.ok(panel.bonus.includes('全局伤害 +8%'));
    await page.screenshot({path:path.join(dir,'survival-camp-pet.png')});
    await tap('[data-action="pet-equip"]');
    await page.waitForFunction(()=>app.meta.profile.growth.equippedPet===null);
    await tap('[data-action="pet-equip"]');
    await page.waitForFunction(id=>app.meta.profile.growth.equippedPet===id,{},earned);
  }
  console.log('Timed rooms, single exit, cyber PC duel and automatic settlement passed.');
}
