import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

export async function reviewUmbrellaPet(page,dir){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  const report={glow:{samples:[]}};
  await page.evaluate(()=>{
    const r=app.run,p=r.player,profile=app.meta.profile;app.halted=true;
    Object.assign(profile.settings,{tips:false,showBanners:false});
    profile.growth.pets=[2001];profile.growth.equippedPet=2001;
    profile.campPets={levels:{2001:6},feed:50};
    r.allies.carryPet(2001);window.reviewPet=r.allies.pets.at(-1);
    r.enemies.clear();r.projectiles.clear();r.pickups.clear();r.vfx.clear();
    p.moves=Array(4).fill(null);p.pos.set(0,0,25);p.vel.set(0,0,0);p.motionView.reset(0,0,25);
    p.grounded=true;p.speedNow=0;r.camTarget.copy(p.pos);r.renderAlpha=1;r.updateCamera(1);
    r.stats.kills=0;r.allies.update(1/30);
    if(!reviewPet.fighter)throw Error('Equipped pet must be ready at zero kills');
    window.reviewPetDraw=()=>{r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);};
  });
  await page.waitForFunction(()=>reviewPet.umbrella.art.atlas.ready,{timeout:20000});
  await page.evaluate(()=>{app.run.allies.update(1/30);reviewPetDraw();});
  await page.screenshot({path:path.join(dir,'小伞-跟随.png')});
  report.before=await page.evaluate(()=>({name:reviewPet.pet.name,level:reviewPet.pet.level,
    visible:reviewPet.mesh.visible,frame:reviewPet.umbrella.pose.frame,phase:reviewPet.umbrella.pose.phase,
    textureVersion:reviewPet.mesh.material.map.version,glow:reviewPet.umbrella.art.strength.value,kills:app.run.stats.kills}));
  assert.equal(report.before.name,'小伞');assert.equal(report.before.level,6);
  assert.equal(report.before.visible,true);assert.equal(report.before.frame,0);
  assert.equal(report.before.glow,0);
  assert.equal(report.before.kills,0);
  report.idle=[];
  for(let frame=0;frame<72;frame++){
    const sample=await page.evaluate(()=>{
      const r=app.run;for(let i=0;i<4;i++){r.time+=1/120;r.allies.update(1/120);}
      reviewPetDraw();const u=reviewPet.umbrella;
      return {phase:u.pose.phase,breath:u.breath,y:reviewPet.mesh.position.y,x:u.pose.x,z:u.pose.z,glow:u.art.strength.value};
    });
    report.idle.push(sample);
    await page.screenshot({path:path.join(dir,'小伞待机-'+String(frame).padStart(2,'0')+'.png')});
  }
  const heights=report.idle.map(s=>s.y),range=Math.max(...heights)-Math.min(...heights);
  assert.ok(range>.24&&range<.29,'idle has a subtle visible breathing rise');
  assert.ok(report.idle.every(s=>s.phase==='idle'&&s.glow===0&&Math.abs(s.x-report.idle[0].x)<.001&&Math.abs(s.z-report.idle[0].z)<.001),'idle breathing stays in place and does not flash');
  assert.ok(Math.abs(heights[0]-heights.at(-1))<.03,'breathing loops smoothly');
  await page.evaluate(()=>{
    const r=app.run,e=r.enemies;
    window.reviewEnemy=e.spawn(107,9,21,1,1,0);
    if(reviewEnemy<0)throw Error('Target spawn failed');
    e.hp[reviewEnemy]=e.maxHp[reviewEnemy]=10000;e.shield[reviewEnemy]=0;e.speed[reviewEnemy]=0;
    window.reviewPetClock=0;window.reviewPetPhases=new Set();window.reviewPetHits=[];
    const hit=r.combat.hit.bind(r.combat);
    r.combat.hit=(id,damage,options)=>{
      if(options?.slot===reviewPet.fighter.slot)reviewPetHits.push({id,damage,time:reviewPetClock,phase:reviewPet.umbrella.pose.phase});
      return hit(id,damage,options);
    };
    window.reviewPetStep=()=>{
      const dt=1/120,p=r.player;reviewPetClock+=dt;r.time+=dt;
      p.pos.x=reviewPetClock*.8;p.pos.z=25+reviewPetClock*.3;
      p.vel.set(.8,0,.3);p.motionView.reset(p.pos.x,0,p.pos.z);
      e.x[reviewEnemy]=9+Math.sin(reviewPetClock)*.5;e.z[reviewEnemy]=21+Math.sin(reviewPetClock*1.5)*.8;
      e.y[reviewEnemy]=r.terrain.surface(e.x[reviewEnemy],e.z[reviewEnemy]);
      e.grid.build(e.n,e.x,e.z,e.alive,e.radius,e.dying);
      r.allies.update(dt);r.vfx.update(dt);
      reviewPetPhases.add(reviewPet.umbrella.pose.phase);
    };
  });
  for(let frame=0;frame<84;frame++){
    await page.evaluate(()=>{for(let i=0;i<4;i++)reviewPetStep();reviewPetDraw();});
    await page.screenshot({path:path.join(dir,'小伞动画-'+String(frame).padStart(2,'0')+'.png')});
    const glow=await page.evaluate(()=>{
      const u=reviewPet.umbrella,uv=reviewPet.mesh.geometry.attributes.uv;
      return {phase:u.pose.phase,frame:u.pose.frame,strength:u.art.strength.value,breath:u.breath,
        renderedFrame:Math.floor(uv.getX(0)*8)+8*Math.floor((1-uv.getY(0))*6)};
    });
    assert.equal(glow.renderedFrame,glow.frame,'The sprite must use the matching face/canopy frame');
    report.glow.samples.push(glow);
    if(glow.phase==='spin'&&glow.strength>.9&&!report.glow.changedPixels){
      const on=await page.screenshot({path:path.join(dir,'小伞-旋转外发光.png')});
      await page.evaluate(()=>{reviewPet.umbrella.art.glow.visible=false;app.r.render(0);inspected.env.drawUI(app.r.renderer);});
      const off=await page.screenshot({path:path.join(dir,'小伞-同帧关闭发光.png')});
      const a=await sharp(on).removeAlpha().raw().toBuffer(),b=await sharp(off).removeAlpha().raw().toBuffer();
      let changed=0;for(let i=0;i<a.length;i+=3)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>20)changed++;
      report.glow.changedPixels=changed;assert.ok(changed>12,'Rotating pet must have a visible glow');
      await page.evaluate(()=>{reviewPet.umbrella.art.glow.visible=true;app.r.render(0);inspected.env.drawUI(app.r.renderer);});
    }
  }
  report.battle=await page.evaluate(()=>({phases:[...reviewPetPhases],hits:reviewPetHits,
    damage:reviewPet.fighter.damage,hp:app.run.enemies.hp[reviewEnemy],kills:app.run.stats.kills,
    textureVersion:reviewPet.mesh.material.map.version,textureRefs:app.run.umbrellaPetAtlas.refs,
    heroStandingHeight:app.run.umbrellaHeroHeights.get(app.run.player.speciesId),petPlaneHeight:reviewPet.mesh.scale.y,
    frame:reviewPet.umbrella.pose.frame}));
  assert.ok(report.battle.damage>0&&report.battle.hp<10000);
  assert.equal(report.battle.kills,0);assert.ok(report.battle.hits[0].time<1,'Opening pet attack should not wait for kills');
  assert.ok(['launch','chase','spin','return','close','idle'].every(p=>report.battle.phases.includes(p)));
  assert.ok(report.battle.hits.length>=1&&report.battle.hits.every(hit=>hit.phase==='spin'));
  for(let i=1;i<report.battle.hits.length;i++)assert.ok(report.battle.hits[i].time-report.battle.hits[i-1].time>1);
  assert.equal(report.battle.textureVersion,report.before.textureVersion,'UV animation must not upload another texture every frame');
  assert.ok(report.battle.heroStandingHeight>0);
  const angles=new Set(report.glow.samples.filter(p=>p.phase==='chase'||p.phase==='spin').map(p=>p.frame));
  assert.ok(angles.size>=4,'The supplied rotating face frames must continue changing');
  assert.ok(report.glow.changedPixels>12);
  assert.ok(report.glow.samples.filter(s=>s.phase==='spin').every(s=>s.breath<.015),'idle breathing fades out during attacks');
  assert.ok(report.glow.samples.some(row=>row.phase==='idle'&&row.strength<.01),'Glow must fade after rotating');
  // Also verify sizing/loading with the second selectable hero.
  await page.evaluate(async()=>{
    await app.toMenu();
    if(!await app.startRun({species:107,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
    app.halted=true;app.meta.profile.growth.pets=[2001];app.meta.profile.growth.equippedPet=2001;
    app.run.allies.carryPet(2001);app.run.allies.update(1/30);
  });
  await page.waitForFunction(()=>app.run.umbrellaPetAtlas?.ready);
  await page.evaluate(()=>{const r=app.run;r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);});
  await page.screenshot({path:path.join(dir,'小伞-震震同行.png')});
  report.oni=await page.evaluate(()=>({hero:app.run.player.speciesId,
    heroStandingHeight:app.run.umbrellaHeroHeights.get(app.run.player.speciesId),
    petPlaneHeight:app.run.allies.pets.at(-1).mesh.scale.y}));
  assert.equal(report.oni.hero,107);assert.ok(report.oni.heroStandingHeight>0);
  await page.evaluate(async()=>{await app.toMenu();app.halted=true;
    app.meta.profile.growth.pets=[2001];app.meta.profile.growth.equippedPet=2001;
    app.meta.profile.campPets={levels:{2001:6},feed:50};app.zixing.home();});
  const action=key=>page.evaluate(key=>{
    const button=inspected.doc.querySelector('[data-action="'+key+'"]');if(!button)throw Error('Missing '+key);button.click();
  },key);
  const shot=async name=>{await page.evaluate(()=>{app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);});
    await page.screenshot({path:path.join(dir,name+'.png')});};
  await action('pets');await shot('小伞-宠物详情');
  report.inventory=await page.evaluate(()=>({name:inspected.doc.querySelector('[data-pet="2001"]')?.getAttribute('aria-label')?.includes('小伞'),cards:inspected.doc.querySelectorAll('[data-pet]').length}));
  assert.ok(report.inventory.name&&report.inventory.cards===1);
  await action('collect');await action('shop-tab-1');await shot('小伞-商店');
  report.shop=await page.evaluate(()=>[...inspected.doc.querySelectorAll('.camp-shop-product')].map(el=>({id:el.dataset.action,name:el.getAttribute('aria-label')})));
  assert.deepEqual(report.shop,[{id:'shop-pet-2001',name:'小伞'}]);
  await action('lab');await shot('饱和度图标-研究所');
  await page.waitForFunction(()=>inspected.doc.querySelector('[data-camp-bench]')?.complete);
  await shot('饱和度图标-研究所');
  report.lab=await page.evaluate(()=>({offers:inspected.doc.querySelectorAll('[data-research]').length,
    icons:[...inspected.doc.querySelectorAll('.camp-lab-icon')].map(icon=>({src:icon.src,alt:icon.alt}))}));
  assert.ok(report.lab.offers>5);
  fs.writeFileSync(path.join(dir,'umbrella-pet.json'),JSON.stringify(report,null,2));
  console.log('Umbrella native review passed: rotating glow, follow, hit/return/close, both heroes, umbrella-only inventory/shop and lab.');
}
