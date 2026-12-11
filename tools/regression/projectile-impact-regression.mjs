import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewProjectileImpact(page,dir,{baseline=false}={}){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  await page.evaluate(async()=>{
    app.halted=true;await app.toMenu();Object.assign(app.meta.profile.settings,{tips:false,showBanners:false,ultQuiet:true});
    window.impactStart=async hero=>{
      await app.toMenu();if(!await app.startRun({species:hero,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
      app.halted=true;const r=app.run,p=r.player;r.state='play';r.ui.hideModal();r.godMode=true;r.director.update=r.queueLevelUp=()=>{};
      r.enemies.clear();r.vfx.clear();r.projectiles.clear();r.pickups.clear();r.ult.clear();
      r.input.stickX=r.input.stickY=0;r.ui.touch.stickDriving=true;
      p.pos.set(0,0,25);p.vel.set(0,0,0);p.motionView.reset(0,0,25);p.grounded=true;p.speedNow=0;
      r.camTarget.copy(p.pos);r.renderAlpha=1;r.updateCamera(1);
    };
    window.impactDraw=()=>{const r=app.run;r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);};
    await impactStart(4);
  });
  const report={baseline};
  if(!baseline){
    report.ambient=await page.evaluate(()=>{
      const r=app.run,zone=r.zone,profile=r.performance,weather=r.weather,rows=[];
      r.performance={...profile,ambient:true};r.weather='clear';
      for(const motes of ['leaves','fireflies','embers','pollen']){
        r.vfx.clear();r.zone={...zone,motes};
        for(let i=0;i<600;i++)r.zoneMotes(1/60);
        rows.push({motes,particles:r.vfx.norm.n+r.vfx.add.n});
      }
      r.zone=zone;r.performance=profile;r.weather=weather;r.vfx.clear();
      return {paperArena:!!r.terrain.zxPaper,rows};
    });
    assert.ok(report.ambient.paperArena&&report.ambient.rows.every(row=>row.particles===0),'arena scenery does not emit airborne decorative flakes');
  }
  report.projectiles=await page.evaluate(()=>{
    const r=app.run,q=r.projectiles,rows=[];
    for(const flags of [0,1,8,128]){
      const id=q.fire({x:0,y:1,z:25,dx:1,dz:0,speed:40,life:1,radius:.2,dmg:1,type:'fire',flags});
      rows.push({flags,speed:q.speed[id],life:q.life[id],vx:q.vx[id]});
    }
    q.clear();return rows;
  });
  report.fire=await page.evaluate(()=>{
    const r=app.run,p=r.player,e=r.enemies,q=r.projectiles,casts=[],shots=[];
    const render=r.renderWorld,hud=r.ui.hud,attack=p.attackAnim,fire=q.fire.bind(q);
    r.renderWorld=r.ui.hud=()=>{};
    const id=e.spawn(107,8,25,1,1,0);e.hp[id]=e.maxHp[id]=1e8;
    const update=e.update;e.update=()=>e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);
    p.moves[0].timer=0;p.attackAnim=function(...args){casts.push(r.time);return attack.apply(this,args);};
    q.fire=function(data){const id=fire(data);if(!(data.flags&1)&&id>=0)shots.push({at:r.time,speed:q.speed[id],life:q.life[id]});return id;};
    for(let i=0;i<360;i++){e.x[id]=8;e.z[id]=25;r.walkBudget=1.6;r.simulate(1/60);}
    p.attackAnim=attack;q.fire=fire;e.update=update;r.renderWorld=render;r.ui.hud=hud;
    return {casts:casts.length,intervals:casts.slice(1).map((t,i)=>t-casts[i]),shots,damage:1e8-e.hp[id],stats:{attackSpeed:p.stats.attackSpeed,projSpeed:p.stats.projSpeed,moveSpeed:p.stats.moveSpeed}};
  });
  await page.evaluate(()=>impactStart(107));
  report.oni=await page.evaluate(()=>{
    const r=app.run,p=r.player,e=r.enemies,times=[],baseDamages=new Set();p.moves=Array(4).fill(null);p.oniGaitSeconds=0;
    const id=e.spawn(92,3,25,1,1,0);e.hp[id]=e.maxHp[id]=1e8;
    const update=e.update,render=r.renderWorld,hud=r.ui.hud,hit=r.combat.hit.bind(r.combat);
    e.update=()=>e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);r.renderWorld=r.ui.hud=()=>{};
    r.combat.hit=(id,dmg,options)=>{if(options?.slot==null){times.push(r.time);baseDamages.add(dmg);}return hit(id,dmg,options);};
    for(let i=0;i<480;i++){e.x[id]=3;e.z[id]=25;r.walkBudget=1.6;r.simulate(1/60);}
    e.update=update;r.renderWorld=render;r.ui.hud=hud;r.combat.hit=hit;
    return {attacks:times.length,intervals:times.slice(1).map((t,i)=>t-times[i]),baseDamages:[...baseDamages],damage:1e8-e.hp[id]};
  });
  if(!baseline){
    assert.ok(Math.abs(report.projectiles[0].speed-58)<.001);assert.ok(Math.abs(report.projectiles[0].speed*report.projectiles[0].life-40)<.001,'travel range stays constant');
    assert.equal(report.projectiles[1].speed,40,'hostile shots keep their old speed');assert.equal(report.projectiles[3].speed,40,'mines retain their arming motion');
    assert.equal(report.fire.stats.attackSpeed,1.35);assert.ok(report.fire.damage>0);
    assert.ok(report.fire.intervals.slice(1).every(t=>t>.61&&t<.69),'fire frequency increases only slightly');
    assert.ok(report.oni.intervals.every(t=>t>.74&&t<.8),'oni baseline frequency increases only slightly');
    assert.deepEqual(report.oni.baseDamages,[22],'the opening basic attack uses the increased damage');
  }
  if(!baseline){
    await page.evaluate(()=>impactStart(4));
    report.collision=await page.evaluate(()=>{
      const r=app.run,e=r.enemies,q=r.projectiles,results=[];
      for(const fps of [15,30,60])for(const pierce of [0,1]){
        e.clear();q.clear();r.vfx.clear();
        const far=e.spawn(92,7,25,1,1,0),near=e.spawn(92,2,25,1,1,0);
        for(const id of [far,near]){e.hp[id]=e.maxHp[id]=10000;e.y[id]=0;e.hgt[id]=1;e.radius[id]=.2;}
        e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);
        q.fire({x:0,y:.5,z:25,dx:1,dz:0,speed:120,life:.5,radius:.1,dmg:10,type:'fire',pierce,knock:0,trail:0,statusChance:0});
        for(let i=0;i<Math.ceil(fps*.08);i++)q.step(1/fps);
        results.push({fps,pierce,near:10000-e.hp[near],far:10000-e.hp[far]});
      }
      e.clear();q.clear();return results;
    });
    for(const row of report.collision){assert.ok(row.near>0);assert.equal(row.far>0,row.pierce>0,'piercing and near-first collision');}
    await page.evaluate(()=>{
      const r=app.run,e=r.enemies;r.vfx.clear();r.player.moves=Array(4).fill(null);
      r.survival.monsters.push({id:92,name:'青行灯'},{id:1001,templateSpecies:104,name:'篦齿婆'});
      window.impactDeaths=[e.spawn(107,-5,15,1,1,0),e.spawn(92,0,15,1,1,0),e.spawnBichipo(5,15,1,1)];
      for(const id of impactDeaths){e.kx[id]=e.kz[id]=0;e.y[id]=0;e.speed[id]=0;e.hp[id]=e.maxHp[id]=10000;}
      window.impactAdvance=seconds=>{
        const r=app.run,steps=Math.ceil(seconds*120),dt=steps?seconds/steps:0;
        for(let i=0;i<steps;i++){r.time+=dt;r.enemies.update(dt);r.vfx.update(dt);}
        impactDraw();
      };
      impactDraw();
    });
    await page.waitForFunction(()=>{
      const r=app.run,e=r.enemies;
      return impactDeaths.every(id=>id>=0&&r.sprites.getMonster(e.species[id],e.glyphWords[id]).ready);
    });
    report.hit=[];report.death=[];
    const sequence=path.join(dir,'sequence');fs.mkdirSync(sequence,{recursive:true});
    for(const kind of ['hit','death']){
      await page.evaluate(kind=>{
        const r=app.run,e=r.enemies;r.vfx.clear();
        for(const id of impactDeaths){
          if(kind==='death')e.hp[id]=8;
          r.combat.hit(id,kind==='death'?12:6,{type:'normal',cls:'physical',fixed:true,knock:1.5,dirX:1,dirZ:0});
        }
        impactDraw();
      },kind);
      for(let frame=0;frame<=14;frame++){
        const row=await page.evaluate(frame=>{
          if(frame)impactAdvance(.05);else impactDraw();
          const r=app.run,e=r.enemies,d=r.vfx.debris;
          return {frame,age:frame*.05,particles:d.n,hitTotal:d.emittedHit,deathTotal:d.emittedDeath,
            independentArt:d.texture?.name,live:impactDeaths.filter(id=>e.isAlive(id)).length,
            bodies:impactDeaths.map(id=>{
              const b=r.sprites.getMonster(e.species[id],e.glyphWords[id],0,true);
              return {name:e.glyphWords[id],flash:e.flash[id],atlasCut:!!b.material.userData.enemyShatter,
                fastExit:b.material.fragmentShader.includes('smoothstep(.04,.26'),depth:r.sprites.getMonster(e.species[id],e.glyphWords[id]).material.depthWrite};
            })};
        },frame);
        report[kind].push(row);
        assert.equal(row.independentArt,'solid-combat-debris');assert.ok(row.bodies.every(b=>!b.atlasCut&&b.fastExit&&b.depth));
        await page.screenshot({path:path.join(sequence,`${kind}-${String(frame).padStart(2,'0')}.png`)});
        if([0,2,4,8,14].includes(frame))await page.screenshot({path:path.join(dir,`${kind}-debris-${frame}.png`)});
      }
    }
    assert.ok(report.hit[0].particles>=9);assert.ok(report.hit.every(row=>row.live===3),'nonlethal impacts keep the complete enemy alive');
    assert.ok(report.death[0].particles>=27);assert.equal(report.death.at(-1).particles,0);
    report.kill=await page.evaluate(()=>{
      const r=app.run,e=r.enemies;e.clear();r.vfx.clear();r.pickups.clear();
      const spawn=r.pickups.spawnXp.bind(r.pickups),before=r.stats.kills;let xpCalls=0;
      r.pickups.spawnXp=(...args)=>{xpCalls++;return spawn(...args);};
      const ids=[];for(let i=0;i<18;i++)ids.push(e.spawn(92,(i%6-2.5)*2,18+Math.floor(i/6)*4,1,1,0));
      for(const id of ids){r.combat.killEnemy(id,{});r.combat.killEnemy(id,{});}
      impactDraw();const dying=ids.filter(id=>e.dying[id]>0).length;
      for(let i=0;i<15;i++){r.time+=1/30;e.update(1/30);}
      impactDraw();r.pickups.spawnXp=spawn;
      const particles=r.vfx.debris.n;r.vfx.clear();
      return {kills:r.stats.kills-before,xpCalls,dying,remaining:ids.filter(id=>e.alive[id]).length,particles,cleared:r.vfx.debris.n};
    });
    assert.equal(report.kill.kills,18);assert.equal(report.kill.xpCalls,18);assert.equal(report.kill.dying,18);assert.equal(report.kill.remaining,0);
    assert.ok(report.kill.particles>0&&report.kill.particles<=320);assert.equal(report.kill.cleared,0);
  }
  fs.writeFileSync(path.join(dir,'projectile-impact.json'),JSON.stringify(report,null,2));
  console.log('Projectile and impact checks:',JSON.stringify(report));
}
