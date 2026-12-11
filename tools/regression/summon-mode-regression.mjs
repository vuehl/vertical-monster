import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Run against the built WeChat package, including its native-canvas adapter.
export async function reviewSummonModes(page, dir) {
  const report={environment:'Chrome WeChat API fixture; not a physical phone',cases:[]};
  const cases=[
    {name:'manual',trigger:'manual',expected:'manual',art:true},
    {name:'auto',trigger:'auto',expected:'auto',art:true},
    {name:'auto-with-two-levels',trigger:'auto',expected:'auto',stage:2,upgrade:'levels'},
    {name:'manual-with-evolution',trigger:'manual',expected:'manual',stage:2,upgrade:'evolution'},
    {name:'manual-empty-field',trigger:'manual',expected:'manual',empty:true},
    {name:'single-manual',trigger:'manual',expected:'manual',single:true},
    {name:'single-auto',trigger:'auto',expected:'auto',single:true},
    {name:'zone2-manual',trigger:'manual',expected:'manual',stage:2},
    {name:'zone2-auto',trigger:'auto',expected:'auto',stage:2},
    {name:'sanctuary-auto',trigger:'auto',expected:'auto',stage:4},
    {name:'manual-first',trigger:'manual-first',expected:'manual'},
    {name:'timer-first',trigger:'timer-first',expected:'auto'},
    {name:'coop-manual',trigger:'manual',expected:'manual',coop:true},
    {name:'coop-auto',trigger:'auto',expected:'auto',coop:true},
    {name:'coop-legacy',trigger:'remote',expected:'manual',coop:true},
    {name:'coop-remote-auto',trigger:'remote',expected:'auto',coop:true,remoteMode:'auto'},
  ];
  for (const spec of cases) {
    const started=await page.evaluate(async spec=>{
      // Use the real cooperative controller with an in-memory transport. This
      // isolates message compatibility from account access and relay availability.
      window.summonPackets=[];
      const config={species:4,biome:'forest',tier:0,boosts:[],mode:spec.single?'single-stage':'standard'};
      const begin=app.meta.beginRun;
      if(spec.coop){
        const me={id:'summon-local',slot:0,name:'本机',species:4};
        const peer={id:'summon-peer',slot:1,name:'队友',species:16};
        const room={me:me.id,mine:me,others:[peer],open:true,room:{members:[me,peer],state:'started',party:'summon-qa'},
          mesh:{broadcast:packet=>window.summonPackets.push(packet),sendCtl:()=>{}},
          linkState:()=> 'closed',waitForBattleStart:async()=>{},request:async()=>{},send:()=>{},leave:()=>{}};
        config.coop={party:'summon-qa',room};
        app.meta.beginRun=async cfg=>({...await begin.call(app.meta,{...cfg,party:undefined}),party:cfg.party,offline:false});
      }
      try {
        if(!await app.startRun(config))throw app.lastStartError||Error('Could not start summon case');
      } finally {app.meta.beginRun=begin;}
      app.halted=true;
      if(spec.stage>=2)await app.run.enterPortal();
      if(spec.stage===4)await app.run.enterPortal();
      const r=app.run, facilities=r.interactables, door=facilities.list.find(o=>o.kind==='boss');
      await door.modelReady;
      r.godMode=true;r.queueLevelUp=()=>{};r.capture.update=()=>{};r.enemies.clear();
      for(const flags of spec.empty?[]:[0,1,0,2]){
        if(r.enemies.spawn(47,door.x+2,door.z,spec.upgrade?1e5:1,1,flags)<0)throw Error('Could not stage enemies before summoning');
      }
      const calls=[],order=[],intro=r.introBoss;
      r.introBoss=function(id,legendary,mode){
        order.push('boss');
        calls.push(mode);
        return intro.call(this,id,legendary,mode);
      };
      if(spec.upgrade){
        delete r.queueLevelUp;
        r.nextEvo=spec.upgrade==='evolution'?{to:5,level:r.player.level+1}:null;
        for(const method of ['showEvolution','evolutionReveal','showLevelUp']){
          const present=r.ui[method];
          r.ui[method]=function(...args){order.push(method);return present.apply(this,args);};
        }
      }
      r.player.moves.fill(null);r.nextCp=1e9;r.state='play';
      r.hints.el?.remove();r.ui.hudEl.querySelectorAll('.banner,.run-hint,.zx-intro').forEach(n=>n.remove());
      r.director.timeline=r.director.timeline.filter(event=>event.kind==='guardian');
      const deadline=r.director.timeline[0].t;
      window.summonRenderWorld=r.renderWorld.bind(r);r.renderWorld=()=>{};
      r.player.vel.set(0,0,0);r.input.stickX=r.input.stickY=0;
      const inside=()=>r.player.pos.set(door.x+1,door.y,door.z);
      const outside=()=>r.player.pos.set(door.x+door.r+3,door.y,door.z);
      const hold=count=>{for(let i=0;i<count;i++)facilities.update(0,1/60);};
      let locked,waiting,received,beforeBoss;
      if(spec.trigger.startsWith('manual')){
        const unlock=spec.stage===2?60:100;
        r.time=600;r.stageTime=0;
        if(facilities.label(door)!=='距可提前召唤 '+(spec.stage===2?'01:00':'01:40'))throw Error('Incorrect local zone unlock clock');
        inside();r.stageTime=unlock-.1;hold(200);facilities.interact(door);
        locked=!r.bossSpawned&&facilities.dwellTime===0;
        outside();facilities.update(0,0);
        r.stageTime=spec.trigger==='manual-first'?deadline-.01:unlock;
        if(facilities.label(door)!=='靠近即可唤醒镇守')throw Error('Door did not unlock');
        hold(1);waiting=!r.bossSpawned;
        inside();
        if(spec.upgrade==='evolution')r.player.gainLevel();
        hold(1);
        if(spec.trigger==='manual-first'){r.stageTime=deadline;r.director.fire('guardian');}
      }else if(spec.trigger==='remote'){
        r.state='paused';
        r.coop.room.ev.ctl('summon-peer',{t:'boss',st:r.stage,x:door.x,z:door.z,a:1,summonMode:spec.remoteMode});
        received={mode:r.pendingBossSummon?.summonMode,waiting:!r.bossSpawned};
        r.state='play';
      }else{
        outside();facilities.update(0,0);
        r.time=r.stageTime=deadline-.02;
        r.update(.01);waiting=!r.bossSpawned;
        if(spec.trigger==='auto'){
          const spawn=flags=>r.enemies.spawn(47,door.x+2,door.z,1,1,flags,1,30);
          for(let i=0;i<=200;i++)if(spawn(0)<0)break;
          const full=r.enemies.count,kills=r.stats.kills;
          const blocked=[0,1,512,1024].every(flags=>spawn(flags)<0);
          const summoner=spawn(8192);
          beforeBoss={full,blocked,summoner:summoner>=0,afterSpecial:r.enemies.count,kills:r.stats.kills-kills};
        }
        if(spec.upgrade==='levels'){
          const p=r.player,amount=(p.xpNext-p.xp+p.xpFor(p.level+1)+1)/(p.stats.xpGain*r.diff.xpMult);
          r.pickups.clear();r.pickups.spawn('xp',p.pos.x,p.pos.y,p.pos.z,amount);
          r.pickups.attract[0]=1;
        }
        r.update(.02);
        if(spec.trigger==='timer-first'){inside();hold(1);}
      }
      r.update(0);
      if(spec.upgrade){
        const expected=spec.upgrade==='levels'?2:1;
        if(r.boss.alive||!r.pendingBossSummon||r.pendingLevels!==expected)throw Error('Summon overtook earned XP: '+spec.name);
        if(facilities.summonGuardian(door,door,'auto'))throw Error('Accepted a second summon during upgrade');
        outside();
        const frame=app.loop,gap=app.frameGap,nowDescriptor=Object.getOwnPropertyDescriptor(performance,'now');
        const combatTime=r.time,transition=inspected.modalTransition;
        let clock=performance.now(),exits=0;
        app.loop=()=>{};app.frameGap=()=>1000/30;app.pacer.reset();app.combatClock.run=null;app.last=null;app.halted=false;
        Object.defineProperty(performance,'now',{configurable:true,value:()=>clock});
        r.renderWorld=window.summonRenderWorld;
        try{
          for(let i=0;i<420&&!r.boss.alive;i++){
            clock+=1000/30;frame(clock);
            if(app.failing||r.state==='over')throw Error('Failed to draw the upgrade handoff');
            if(r.pendingLevels&&calls.length)throw Error('Boss spawned before the last choice');
            const button=r.ui.modalEl?.querySelector('[data-offer]');
            if(button&&transition.snapshot.phase==='settled'){
              button.click();exits++;
              if(r.state!=='modal'||transition.snapshot.phase!=='exit')throw Error('Skipped upgrade exit animation');
            }
          }
        }finally{
          app.halted=true;app.loop=frame;app.frameGap=gap;
          if(nowDescriptor)Object.defineProperty(performance,'now',nowDescriptor);else delete performance.now;
        }
        if(r.time!==combatTime||r.pendingLevels||!r.boss.alive||exits!==expected)
          throw Error('Interrupted upgrade handoff: '+JSON.stringify({order,exits,combatTime,after:r.time}));
      }
      const canvas=r.ui.hudEl.querySelector('.zx-dragon-chant'), boss=r.boss.bossIndex;
      if(canvas?.getAttribute('aria-label')!=='万字归一')throw Error('Missing chant in '+spec.name);
      window.summonCanvas=canvas;
      const mode=canvas.dataset.summonMode,en=r.enemies;
      const targets=Array.from({length:en.n},(_,id)=>id).filter(id=>en.isAlive(id)&&id!==boss&&!(en.flags[id]&32768));
      if(spec.empty?targets.length!==0:!targets.length)throw Error('Unexpected population before the chant: '+targets.length);
      window.summonVictims=targets.map(id=>({id,gen:en.gen[id],scale:en.scale[id],d:Math.hypot(en.x[id]-en.x[boss],en.z[id]-en.z[boss])}));
      const start=r.realTime;
      window.advanceSummon=seconds=>{
        for(let i=0;i<300&&r.realTime-start<seconds-1e-7;i++)r.update(Math.min(1/60,seconds-(r.realTime-start)));
      };
      // A duplicate of the opposite trigger must not replace the running effect.
      facilities.summonGuardian(door,door,mode==='manual'?'auto':'manual');
      if(spec.coop)r.coop.room.ev.ctl('summon-peer',{t:'boss',st:r.stage,x:door.x,z:door.z,a:1,summonMode:'auto'});
      return {deadline,locked,waiting,received,beforeBoss,order,mode,boss:r.boss.name,alive:r.boss.live(boss),used:door.used,
        state:r.state,hidden:r.hiddenSummonBoss===boss,kills:r.stats.kills,
        once:r.boss.bossIndex===boss&&calls.length===1&&calls[0]===mode,
        packets:window.summonPackets.filter(p=>p.t==='boss')};
    },spec);
    assert.equal(started.deadline,120);
    assert.equal(started.mode,spec.expected,spec.name);
    assert.ok(started.boss);assert.equal(started.state,'cinematic');
    assert.ok(started.alive&&started.used&&started.hidden&&started.once);
    if(spec.upgrade==='levels')assert.deepEqual(started.order,['showLevelUp','showLevelUp','boss']);
    if(spec.upgrade==='evolution')assert.deepEqual(started.order,['showEvolution','evolutionReveal','showLevelUp','boss']);
    if(spec.trigger.startsWith('manual'))assert.ok(started.locked&&started.waiting);
    if(spec.trigger==='auto'||spec.trigger==='timer-first')assert.ok(started.waiting);
    if(spec.trigger==='auto'){
      const limit=(spec.stage>=2?200:120)/(spec.coop?2:1);
      assert.deepEqual(started.beforeBoss,{full:limit,blocked:true,summoner:true,afterSpecial:limit,kills:0});
    }
    if(spec.trigger==='remote'){
      assert.deepEqual(started.received,{mode:spec.expected,waiting:true});
      assert.equal(started.packets.length,0,'Remote summon must not echo');
    }else if(spec.coop){
      assert.equal(started.packets.length,1);assert.equal(started.packets[0].summonMode,spec.expected);
    }
    const frames=[];
    if(spec.art){
      for(const seconds of [.12,.55,.9,1.4,1.68,1.78]){
        const frame=await page.evaluate(seconds=>{
          const r=app.run,canvas=window.summonCanvas;
          window.advanceSummon(seconds);
          const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
          let blue=0,red=0,visible=0,hash=0;
          for(let i=0;i<pixels.length;i+=4){
            const [r,g,b,a]=pixels.subarray(i,i+4);
            if(a){visible++;hash=(Math.imul(hash,31)+r+g*3+b*7+a*11)|0;}
            if(a>100&&b>90&&b-r>30&&b-g>15)blue++;
            if(a>100&&r>90&&r-b>30&&r-g>15)red++;
          }
          window.summonRenderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
          return {seconds,blue,red,visible,hash,word:canvas.dataset.word};
        },seconds);
        frames.push(frame);
        if([.12,.55,1.68].includes(seconds))await page.screenshot({path:path.join(dir,`summon-${spec.name}-${seconds}.png`)});
      }
      const main=frames[1],colour=spec.expected==='auto'?'red':'blue',other=colour==='red'?'blue':'red';
      assert.ok(main[colour]>1000&&main[colour]>main[other]*3,JSON.stringify(main));
      assert.equal(frames[2].hash,frames[3].hash,'Hold the complete artwork without redrawing');
      assert.notEqual(frames[4].hash,frames[3].hash,'Artwork retracts to the left');
      assert.equal(frames[5].visible,0,'The overlay must fully clear after retraction');
      assert.deepEqual(frames.filter((_,i)=>i<4).map(f=>f.word),['万','字','归','一']);
      for(const seconds of [2.14,3.25,3.82]){
        const frame=await page.evaluate(seconds=>{
          const r=app.run,en=r.enemies,boss=r.boss.bossIndex;
          window.advanceSummon(seconds);
          window.summonRenderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
          const projected=r.player.pos.clone().set(en.x[boss],en.y[boss]+en.hgt[boss]*.55,en.z[boss]).project(r.r.camera);
          const remaining=window.summonVictims.filter(v=>en.gen[v.id]===v.gen&&en.alive[v.id]);
          const pulling=remaining.filter(v=>en.scale[v.id]<v.scale&&Math.hypot(en.x[v.id]-en.x[boss],en.z[v.id]-en.z[boss])<v.d).length;
          return {seconds,centered:Math.abs(projected.x)<.02&&Math.abs(projected.y)<.02,
            hidden:r.hiddenSummonBoss===boss,pulling,remaining:remaining.length};
        },seconds);
        frames.push(frame);
        assert.ok(frame.centered,JSON.stringify(frame));
        assert.equal(frame.hidden,seconds<3.4);
        if(seconds===2.14)assert.ok(frame.pulling>0,JSON.stringify(frame));
        else assert.equal(frame.remaining,0,JSON.stringify(frame));
        await page.screenshot({path:path.join(dir,`summon-${spec.name}-${seconds}.png`)});
      }
    }
    const ended=await page.evaluate(()=>{
      const r=app.run;
      for(let i=0;i<330&&r.state==='cinematic';i++)r.update(1/60);
      r.renderWorld=window.summonRenderWorld;
      r.ui.hud(r);r.renderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
      const en=r.enemies;
      const remaining=Array.from({length:en.n},(_,id)=>id).filter(id=>en.alive[id]&&!(en.flags[id]&32768));
      return {state:r.state,alive:r.boss.alive,chant:!!r.ui.dragonChant,kills:r.stats.kills,
        alone:remaining.length===1&&remaining[0]===r.boss.bossIndex,blocked:en.spawn(47,0,0,1,1)<0,
        canvas:!!r.ui.hudEl.querySelector('.zx-dragon-chant'),cinematic:r.ui.hudEl.classList.contains('cinematic'),
        hidden:r.ui.root.querySelector('.zx-hud').hidden};
    });
    assert.deepEqual(ended,{state:'play',alive:true,chant:false,canvas:false,cinematic:false,hidden:false,kills:started.kills,alone:true,blocked:true});
    if(spec.single || spec.name==='zone2-auto' || spec.name==='sanctuary-auto'){
      const survival=await page.evaluate(async name=>{
        const r=app.run,p=r.player,en=r.enemies,d=r.director,facilities=r.interactables;
        const clock=()=>{r.ui.hud(r);return inspected.doc.querySelector('.zx-hud-clock').textContent;};
        const spawn=()=>en.spawn(47,p.pos.x+4,p.pos.z,1,1);
        r.time+=5;r.stageTime+=5;
        const fightClock=clock();
        r.combat.killEnemy(r.boss.bossIndex,{});
        const clearClock=clock(),portal=facilities.list.find(item=>item.kind==='portal');
        if(!portal||r.state!=='play'||r.dragonDuel)throw Error('Missing post-boss survival phase');
        const guide=inspected.doc.querySelector('.zx-portal-guide');
        if(guide.hidden || guide.textContent!=='门已开启 · 留场的怪物会变强' || guide.children.length!==1)
          throw Error('The victory guidance should show only its title');
        await portal.modelReady;
        en.clear();
        const advanceTo=elapsed=>{
          const next=r.bossWave.clearedAt+elapsed;
          r.time+=next-r.stageTime;r.stageTime=next;
        };
        const living=()=>{let n=0;for(let i=en.firstAlive;i<en.n;i++)if(en.isAlive(i))n++;return n;};
        const counts=[],step=1/30;
        d.update(0);
        if(en.count!==0||spawn()>=0)throw Error('Refill burst at guardian defeat');
        if(name==='single-auto'){
          p.iframes=1e6;
          for(let attempt=0;attempt<40;attempt++){
            const point=r.terrain.randomPoint(d.rng,portal.x,portal.z,18,28);
            if(facilities.list.some(f=>Math.hypot(f.x-point.x,f.z-point.z)<f.r+3))continue;
            p.pos.set(point.x,r.terrain.height(point.x,point.z),point.z);break;
          }
        }
        advanceTo(3*step);
        const id=spawn(),hp=en.maxHp[id],attack=en.dmg[id];
        if(id<0)throw Error('First ordinary enemy did not spawn');
        en.hp[id]=hp*.4;
        d.update(step);
        if(en.count!==1||spawn()>=0)throw Error('Multiple spawn paths exceeded the ramp target');
        const pauseAt=r.stageTime;r.pause();r.update(.05);
        if(r.stageTime!==pauseAt)throw Error('Survival clock ran while paused');
        r.resume();
        let tick=4,kills=0;
        const strengths=[],hits=[];
        const actualHit=()=>{
          p.hp=p.maxHp;p.iframes=p.shield=p.overheal=p.invisT=0;p.stats.evasion=0;
          p.hurt(en.dmg[id],null,id);
          return p.maxHp-p.hp;
        };
        const projectiles=r.projectiles.update;
        if(name==='single-auto')r.projectiles.update=function(dt){
          if(tick===300 && Math.abs(en.dmg[id]/attack-1.2)>1e-5)throw Error('Combat used the old attack at +00:10');
          projectiles.call(this,dt);
          if(tick%3===0)for(let enemy=en.firstAlive;enemy<en.n;enemy++)if(enemy!==id&&en.isAlive(enemy)){
            r.combat.killEnemy(enemy,{});kills++;break;
          }
        };
        try{
          for(;tick<=300;tick++){
            if(name==='single-auto')r.simulate(step);
            else {advanceTo(tick*step);d.update(step);}
            const expected=Math.floor(tick*12/30),count=living();
            if(count!==expected||r.state!=='play')throw Error(`Wave at tick ${tick}: ${count} living, expected ${expected}, state ${r.state}`);
            if([30,150,300].includes(tick))counts.push(count);
            if(tick===299||tick===300){strengths.push(d.postBossStrength);hits.push(actualHit());}
          }
        }finally{r.projectiles.update=projectiles;}
        const victim=Array.from({length:en.n},(_,i)=>i).find(i=>i!==id&&en.isAlive(i));
        r.combat.killEnemy(victim,{});
        const afterKill=living();
        advanceTo(10.05);d.update(0);
        counts.push(living());
        if(afterKill!==119||counts.at(-1)!==120||spawn()>=0)throw Error('The defeated enemy was not replaced up to 120');
        if(name==='single-auto'){
          p.iframes=1e6;
          for(let frame=0;frame<24;frame++)r.simulate(step);
          if(en.count!==120)throw Error('Defeated enemies did not release their slots');
        }
        let previous=r.stageTime-r.bossWave.clearedAt;
        for(const elapsed of [11,19.99,20,29.99,30,39.99,40,59.99,60]){
          for(let t=previous+step;t<elapsed;t+=step){advanceTo(t);d.update(step);}
          advanceTo(elapsed);d.update(0);strengths.push(d.postBossStrength);
          if(elapsed===19.99||elapsed===20||elapsed===30)hits.push(actualHit());
          if([19.99,29.99,39.99,59.99].includes(elapsed))counts.push(living());
          previous=elapsed;
        }
        const overtime=clock(),growth=[en.maxHp[id]/hp,en.hp[id]/(hp*.4),en.dmg[id]/attack];
        const filled=living(),blocked=spawn()<0;
        en.kill(id);
        const replacement=spawn();
        if(replacement<0)throw Error('Missing replacement at full strength');
        growth.push(en.maxHp[replacement]/hp,en.dmg[replacement]/attack);
        const special=en.spawn(47,p.pos.x+4,p.pos.z,1,1,8192);
        if(special<0||living()!==200||spawn()>=0)throw Error('A special encounter exceeded the survival population limit');
        en.kill(special);advanceTo(60.05);d.update(0);
        if(living()!==200)throw Error('A defeated special encounter left a vacant slot');
        let recovery;
        if(name==='single-auto'){
          en.clear();advanceTo(90);d.update(30);
          const afterGap=en.count;
          for(let i=0;i<=200;i++)spawn();
          const afterBurst=en.count;
          for(let frame=1;frame<=70;frame++){advanceTo(90+frame*step);d.update(step);}
          recovery=[afterGap,afterBurst,living()];
        }
        let outcome;
        if(name==='single-auto'){
          p.hp=1;p.iframes=p.invisT=p.shield=p.overheal=0;p.stats.evasion=0;r.godMode=false;
          p.hurt(1e6,null,-1);
          outcome=r.state;
        }else{
          p.pos.set(portal.x,portal.y,portal.z);
          for(let tick=0;tick<5&&r.state==='play';tick++)facilities.update(1/30,1/30);
          outcome=r.state;
        }
        return {fightClock,clearClock,overtime,growth,strengths,hits,counts,kills,filled,blocked,recovery,outcome};
      },spec.name);
      assert.deepEqual([survival.fightClock,survival.clearClock,survival.overtime],['00:00','+00:00','+01:00']);
      assert.deepEqual(survival.counts,[12,60,120,120,120,150,180,200]);assert.equal(survival.filled,200);assert.ok(survival.blocked);
      assert.deepEqual(survival.strengths,[1,1.2,1.2,1.2,1.4,1.4,1.6,1.6,1.8,2,2.2]);
      const [baseHit,...laterHits]=survival.hits;
      for(const [i,ratio] of [1.2,1.2,1.4,1.6].entries())assert.ok(baseHit>0&&Math.abs(laterHits[i]/baseHit-ratio)<1e-5,JSON.stringify(survival));
      for(const ratio of survival.growth)assert.ok(Math.abs(ratio-2.2)<1e-5,JSON.stringify(survival));
      if(spec.name==='single-auto'){
        assert.ok(survival.kills>=95);
        assert.deepEqual(survival.recovery,[4,4,200]);
      }
      if(spec.name==='zone2-auto'){
        await page.waitForFunction(()=>app.run.stage===4&&app.run.state==='play');
        const next=await page.evaluate(()=>{
          const r=app.run;r.ui.hud(r);
          return [r.bossSpawned,r.stageCleared,r.bossWave,r.director.postBossStrength,inspected.doc.querySelector('.zx-hud-clock').textContent];
        });
        assert.deepEqual(next,[false,false,null,1,'02:00']);
      }else{
        assert.equal(survival.outcome,'over');
        await page.waitForFunction(()=>app.run.sent);
        const record=await page.evaluate(()=>app.meta.profile.runs[0]);
        assert.equal(record.victory,true);assert.equal(record.end.how,'won');
        if(spec.single)assert.equal(record.mode,'single-stage');
      }
      report.cases.push({name:spec.name+'-survival',...survival});
    }
    if(spec.name==='zone2-manual'){
      const finalZone=await page.evaluate(async()=>{
        const r=app.run;
        r.enemies.hp[r.boss.bossIndex]=0;r.combat.killEnemy(r.boss.bossIndex,{});
        const portal=r.interactables.list.find(o=>o.kind==='portal');
        if(!r.stageCleared||!portal)throw Error('Defeating zone 2 did not open the exit');
        await r.enterPortal();r.update(0);
        if(r.bossSpawned)throw Error('Final boss started before the clock was reached');
        const [clock]=r.interactables.list;
        r.player.pos.set(clock.x,clock.y,clock.z);r.interactables.update(1/30,1/30);
        r.update(0);
        return {stage:r.stage,sanctuary:!!r.sanctuary,boss:r.boss.name,alive:r.boss.alive};
      });
      assert.equal(finalZone.stage,4);assert.ok(finalZone.sanctuary&&finalZone.alive&&finalZone.boss);
    }
    if(spec.name==='coop-manual'){
      const team=await page.evaluate(async()=>{
        const r=app.run,p=r.player,c=r.coop,peer=[...c.peers.values()][0];
        peer.link='open';
        let frame;
        c.room.mesh.sendSnap=(_id,bytes)=>{frame=bytes.slice().buffer;};
        function exchange(){
          c.sendSnapshots();c.onSnap(peer.id,frame,0);c.interpPeers();c.render();
        }
        p.setSpecies(58);await r.sprites.prepareHeroForm(58);
        r.ult.def.cast({run:r});exchange();
        const art=peer.windRushArt;
        r.realTime+=.2;c.render();
        const active=peer.last.windRush&&art?.funnels.every(m=>m.visible)&&art.mist.visible;
        const from=peer.x;
        p.pos.x+=2;
        await new Promise(resolve=>setTimeout(resolve,100));
        r.drawDt=1/30;exchange();
        await new Promise(resolve=>setTimeout(resolve,140));
        r.realTime+=.14;c.interpPeers();c.render();
        const focus=art.uniforms.focus.value;
        const follows=Math.abs(peer.x-from)>.1&&Math.hypot(focus.x-peer.x,focus.y-peer.y,focus.z-peer.z)<.001;
        p.buffs.delete('ziling-wind-speed');exchange();
        const ended=!peer.last.windRush&&art.meshes.every(m=>!m.visible);
        p.addItem('stick');r.openDitto();
        r.ui.modalEl.querySelector('[data-item-choice="stick"]').click();
        const save=JSON.parse(inspected.env.localStorage.getItem('ziling.coop.progress.1'));
        return {active,follows,ended,savedQuota:save.run.copiedItemZones};
      });
      assert.deepEqual(team,{active:true,follows:true,ended:true,savedQuota:[1]});
      report.team=team;
    }
    if(spec.art)await page.screenshot({path:path.join(dir,`summon-${spec.name}-battle.png`)});
    report.cases.push({name:spec.name,started,frames,ended});
    console.log('Summon mode passed:',spec.name);
  }
  fs.writeFileSync(path.join(dir,'summon-modes.json'),JSON.stringify(report,null,2)+'\n');
}
