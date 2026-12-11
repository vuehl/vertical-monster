import {unlockTestTier} from './starter-fixture.mjs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {writeFile} from 'node:fs/promises';

export async function reviewKillDrops(page) {
  const cases = await page.evaluate(() => {
    const r=app.run,{player,pickups,enemies,combat,director}=r;
    enemies.clear();
    const rng = Object.getPrototypeOf(director.rng), originalNext = rng.next;
    function sample(roll,flags,remote) {
      pickups.clear();
      const {x,y,z} = player.pos;
      const id = enemies.spawn(107,x+2,z,1,1,flags);
      if(id<0)throw Error('Could not spawn kill-drop sample');
      try {
        rng.next=()=>roll;
        r.goldFrac=.99;
        if(remote)combat.creditRemote(id,enemies.species[id],flags,x,y,z,enemies.xp[id]);
        else {combat.killEnemy(id,{});combat.killEnemy(id,{});}
      } finally { rng.next = originalNext; }
      const drops=Array.from(pickups.kind.subarray(0,pickups.n)).filter((_,i)=>pickups.alive[i]);
      enemies.clear();return drops;
    }
    const samples=[sample(.001,0,false),sample(.04999,1,false),sample(.5,0,false),sample(.01,0,true)];
    pickups.clear();return samples;
  });
  for(const drops of cases)assert.deepEqual(drops.sort(),[0,1],'Kills should drop only XP and earned coins');
  console.log('Normal, elite and remote kill drops retained XP and coins with no healing pickups.');
}

async function reviewFrogTaunts(page,dir,tier) {
  for(const [percent,barrier,line] of [
    [50,.66,'呱！另一边也捶两下，正舒服呢！'],
    [20,.33,'捶够了吧？轮到我了，可别眨眼！'],
  ]){
    const sample=await page.evaluate(async (percent,barrier)=>{
      const r=app.run,e=r.enemies,kit=r.boss.kit,id=r.boss.bossIndex;
      const hitTo=fraction=>r.combat.hit(id,e.hp[id]-e.maxHp[id]*fraction,
        {type:'normal',cls:'physical',fixed:true,noReact:true,silent:true,knock:0});
      r.player.iframes=20;
      kit.idle(18);hitTo(barrier);
      kit.idle(18);
      const phase=kit.phase,rate=kit.attackRate;
      hitTo(percent/100);
      await new Promise(resolve=>setTimeout(resolve,(r.performance?.hudInterval??100)+30));
      r.ui.hud(r);r.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
      const cue=r.ui.root.querySelector('.challenge-boss-taunt'),box=cue&&inspected.layout.box(cue);
      return {percent:kit.hpFrac*100,line:cue?.textContent,phase,rate,
        during:[kit.phase,kit.attackRate],background:box?.s.background,visible:box?.w>0 && box?.h>0};
    },percent,barrier);
    assert.deepEqual([sample.percent,sample.line,sample.background,sample.visible],[percent,line,'transparent',true]);
    assert.deepEqual(sample.during,[sample.phase,sample.rate]);
    if(tier===0)await page.screenshot({path:path.join(dir,'正式关-机智蛙嘲讽-'+percent+'.png')});
    const timing=await page.evaluate(()=>{
      const r=app.run,kit=r.boss.kit;
      for(let i=0;i<71;i++)r.simulate(1/30);
      const before=[kit.taunt,kit.attackRate];
      r.simulate(1/30);r.simulate(1/30);
      return {before,after:[kit.taunt,kit.phase,kit.attackRate]};
    });
    assert.deepEqual(timing.before,[line,sample.rate]);
    assert.deepEqual(timing.after,['',sample.phase,sample.rate*(percent===20?1.5:1)]);
  }
}

export async function reviewDifficulty(page,dir) {
  await page.exposeFunction('saveGuardianCard',png=>writeFile(path.join(dir,'守护者来袭-帝江.png'),Buffer.from(png.split(',')[1],'base64')));
  for(const [tier,hpScale,dmgScale] of [[0,.5,.5],[1,.75,.75],[2,1,1]]){
    const total=6;
    await page.evaluate(unlockTestTier,tier);
    const result=await page.evaluate(async tier=>{
      if(app.run)await app.toMenu();
      app.meta.profile.settings.showBanners=false;
      if(!await app.startRun({species:4,biome:'forest',mode:'standard',tier,boosts:[]}))throw app.lastStartError;
      const r=app.run,p=r.player,e=r.enemies,total=r.survival.stageCount;
      app.halted=true;r.godMode=false;p.stats.evasion=0;
      const {enemyHp,enemyDamage,enemySpeed,xp}=r.diff;
      const enemyTravel=(id,frames)=>{
        const x=e.x[id],z=e.z[id];
        for(let i=0;i<frames;i++)e.update(1/30);
        return Math.hypot(e.x[id]-x,e.z[id]-z);
      };
      if(enemySpeed!==1||xp!==.625)throw Error('Unexpected speed or XP multiplier');
      const firstCap=r.enemyCap;
      // Fill a fresh first room using the game's own spawn path, then try one extra spawn.
      e.clear();
      for(let i=0;i<firstCap;i++){
        const id=e.spawn(107,p.pos.x+4,p.pos.z,1,1);
        if(id<0||e.glyphWords[id]!=='震震')throw Error('First room rejected an ordinary enemy below its cap');
      }
      if(e.spawn(107,p.pos.x+4,p.pos.z,1,1)>=0||e.count!==firstCap)throw Error('First room exceeded its cap');
      e.clear();
      const samples=[];
      for(let stage=1;stage<=total;stage++){
        if(stage!==1){
          app.meta.profile.settings.showBanners=stage===3;
          r.stage=stage-1;r.survival.selected={kind:'next'};r.survival.rewarded=true;
          await r.changeZone();
        }
        const {x,y,z}=p.pos;
        let actor;
        const arrivals=[];
        const room=r.survival;
        if(r.r.edgeSpan.value!==3)throw Error('Incorrect scene filtering in room '+stage);
        // Probe the actual scheduled spawn after a sustained high-DPS history.
        r.combat.meter.hist=[1e6,1e6];
        if(stage===total){
          if(!room.boss||!r.boss.alive||e.count!==1)throw Error('Expected a final duel');
          actor=r.boss.bossIndex;
        }else{
          r.stageTime=0;
          const id=stage===2?92:stage===3?104:107;
          actor=e.spawn(id,x+2,z,r.director.hpMult(),r.director.dmgMult(),0);
          if(actor<0)throw Error('Missing comparison actor');
          if(stage===2 && r.sprites.monsterFrame(e.glyphWords[actor],0,0)?.renderScale!==1.95)
            throw Error('Ordinary lantern is missing its battle scale');
          if(stage===3){
            const boss=r.boss.bossIndex;
            const card=inspected.doc.querySelector('[data-ui-layer="boss-arrival"]');
            if(!r.boss.alive || !card || card.getAttribute('aria-label')!=='守护者来袭 · 帝江' ||
               e.glyphWords[boss]!=='二阶帝江' || e.species[boss]!==17)throw Error('Guardian artwork or arrival missing');
            if(tier===0){
              await new Promise(resolve=>setTimeout(resolve,350));
              await window.saveGuardianCard(card.querySelector('canvas').toDataURL());
            }
            const word=e.glyphWords[boss];
            if(enemyTravel(boss,15)<.25 || Math.abs(e.y[boss]-e.floorAt(boss))>.02)
              throw Error('Guardian should walk along the arena floor');
            for(let row=0;row<8;row++){
              const idle=r.sprites.monsterFrame(word,row,0,false);
              const step=r.sprites.monsterFrame(word,row,e.anim[boss],true);
              const rest=r.sprites.monsterFrame(word,row,e.anim[boss],false);
              const batch=r.sprites.getMonster(e.species[boss],word,row);
              if(!batch.ready || !step || step.lift!==0 || step.rect.every((v,i)=>v===idle.rect[i]) ||
                 !rest.rect.every((v,i)=>v===idle.rect[i]))throw Error('Invalid guardian walk or idle in direction '+row);
            }
            for(let i=1;i<10;i++)if(e.spawn(107,x+3,z,1,1)<0)throw Error('Missing small monster');
            if(e.count!==11 || e.spawn(107,x+3,z,1,1)>=0)throw Error('Guardian room exceeded ten small monsters');
            r.stageTime=120;r.clearSurvivalRoom();
            if(r.stageCleared)throw Error('Guardian room cleared on time alone');
            for(let i=0;i<180 && !r.boss.last;i++)r.boss.update(boss,1/30,7);
            if(!r.boss.last)throw Error('Guardian never cast a skill');
            arrivals.push(['guardian',e.maxHp[boss]]);
          }
          for(const event of room.encounters){
            r.stageTime=event.at-.01;r.startSurvivalEncounter();if(event.guard)throw Error('Early '+event.kind);
            r.stageTime=event.at;r.startSurvivalEncounter();r.startSurvivalEncounter();
            const guard=event.guard.id;
            if(!e.isAlive(guard)||e.glyphWords[guard]!==event.monster.name)throw Error('Wrong timed enemy');
            if(event.kind==='summoner'){
              if(enemyTravel(guard,60)<1 || !r.minibosses.get(guard).minions.length)
                throw Error('Summoner should move from its spawn and call minions in stage '+stage);
              if(r.sprites.monsterFrame(event.monster.name,0,0)?.renderScale!==1.95)
                throw Error('Summoner is missing its lantern battle scale');
            }
            arrivals.push([event.kind,e.maxHp[guard]]);
          }
          if(r.minibosses.list.length!==room.encounters.length)throw Error('Missing or duplicate scheduled enemy');
        }
        const damage=hit=>{
          p.iframes=p.overheal=0;p.hp=p.maxHp;p.shield=p.maxHp/2;p.stats.evasion=0;
          const before=p.hp+p.shield;hit();return before-p.hp-p.shield;
        };
        const contact=()=>e.proxyContact(actor,e.x[actor],e.y[actor],e.z[actor]);
        const projectile=()=>{
          r.projectiles.fire({from:actor,x,y:y+.8,z,dx:1,dz:0,speed:1,life:1,radius:.5,dmg:e.dmg[actor],type:'normal',cls:'special',flags:1});
          r.projectiles.step(0);
        };
        const hits=scale=>{
          r.diff.enemyDamage=scale;
          const hazard=damage(()=>p.hurt(10,'fire',-1,NaN,NaN,true));
          return room.boss ? {hazard} : {contact:damage(contact),projectile:damage(projectile),hazard};
        };
        const standard=hits(1),tiered=hits(enemyDamage);
        samples.push({stage,arrivals,hp:e.maxHp[actor],standard,tiered,word:e.glyphWords[actor]});
        if(room.boss){
          const hitsPerLife=[5,4,4][tier];
          if(room.bossHitsLeft!==hitsPerLife)throw Error('Wrong hit count on entering the final duel');
          p.hp=p.maxHp;p.shield=p.maxHp/2;
          for(let hit=1;hit<=hitsPerLife;hit++){
            const previousHits=r.stats.hits;
            p.iframes=0;
            if(hit%2===1) contact();
            else projectile();
            const left=hitsPerLife-hit;
            if(room.bossHitsLeft!==left || p.dead!==(left===0) || Math.abs(p.hp-p.maxHp*left/hitsPerLife)>1e-6)
              throw Error('Wrong final boss damage on hit '+hit+' in tier '+tier);
            contact();
            if(r.stats.hits!==previousHits+1 || room.bossHitsLeft!==left)
              throw Error('A repeated boss contact counted twice in tier '+tier);
          }
          for(let i=0;i<180&&r.state==='dead';i++)r.update(1/30);
          r.reviveFromAd();
          contact();
          if(p.dead || p.hp!==p.maxHp || p.iframes!==3 || room.bossHitsLeft!==hitsPerLife)
            throw Error('Revival did not restore the final boss hit count for tier '+tier);
        }
        if(stage===3){
          r.combat.killEnemy(r.boss.bossIndex,{});r.clearSurvivalRoom();
          if(!r.stageCleared||!room.exitsOpen||room.settlementPending)throw Error('Guardian kill failed to open the next room');
        }
      }
      return {tier:r.tier,total,firstCap,enemyHp,enemyDamage,samples};
    },tier);
    assert.deepEqual([result.tier,result.total,result.enemyHp,result.enemyDamage],[tier,total,hpScale,dmgScale]);
    assert.equal(result.firstCap,[18,27,36][tier]);
    for(const {stage,arrivals,hp,standard,tiered} of result.samples){
      const expected=({1:[35,50,70],2:[45,60,80],3:[50,80,100],[total]:[20000,40000,80000]})[stage]?.[tier];
      if(expected!=null)assert.ok(Math.abs(hp-expected*.5)<1e-6,JSON.stringify({tier,stage,hp,expected}));
      const summoner=['summoner',[1000,1750,2250][tier]],totem=['totem',[1250,2000,2500][tier]];
      assert.deepEqual(arrivals,stage===3?[['guardian',[3500,5600,7000][tier]]]:stage===4?[summoner]:stage===5?[summoner,totem]:[]);
      for(const kind of stage===total?['hazard']:['contact','projectile','hazard']){
        const scale=kind==='hazard'?1:dmgScale;
        assert.ok(standard[kind]>0&&Math.abs(tiered[kind]-standard[kind]*scale)<1e-6,JSON.stringify({tier,stage,kind,standard,tiered}));
      }
    }
    await reviewFrogTaunts(page,dir,tier);
    console.log('Verified damage, health and final guardian taunts in tier',tier,result.samples);
  }
}
