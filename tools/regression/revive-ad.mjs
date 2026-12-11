import assert from 'node:assert/strict';
import path from 'node:path';
import sharp from 'sharp';

const width=390,height=844;
const framePixels=png=>sharp(png).resize(width,height).removeAlpha().raw().toBuffer();

function saveReplay(frames,file){
  return sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,channels:3,pageHeight:height}})
    .gif({loop:0,delay:frames.map((_,i)=>i===frames.length-1?450:50)}).toFile(file);
}

async function verifyVisibleTrails(page,painted,spirit){
  // Compare the same frozen frame with just the trails removed, leaving the ground pulse in both.
  await page.evaluate(()=>{
    app.run.vfx.revivalWisps.mesh.visible=false;
    app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
  });
  const bare=await framePixels(await page.screenshot());
  await page.evaluate(()=>app.run.vfx.revivalWisps.update());
  const changed=[0,0];
  let colored=0;
  for(let y=Math.floor(height*.3);y<height*.6;y++)for(let x=0;x<width;x++){
    const p=(y*width+x)*3;
    const r=painted[p],g=painted[p+1],b=painted[p+2];
    if(Math.abs(r-bare[p])+Math.abs(g-bare[p+1])+Math.abs(b-bare[p+2])<=55)continue;
    changed[Number(x>=width/2)]++;
    if(spirit ? g>r+16 && b>r+16 : r>b+16)colored++;
  }
  assert.ok(changed[0]+changed[1]>100 && changed.every(n=>n>10) && colored>40,
    'Visible revival light on both sides, in the hero palette: '+[...changed,colored]);
}

export async function reviewReviveAd({page,tap,resize,dir}){
  const watch='[data-action="revive-watch"]',settle='[data-action="revive-settle"]';
  await page.evaluate(async()=>{
    if(!await app.startRun({species:107,biome:'forest',tier:0,mode:'standard',boosts:[]}))throw app.lastStartError;
    inspected.env.__zixingDeveloper?.close();
  });
  await page.waitForFunction(()=>app.run.state==='play' && !app.run.ui.hasModal() && !inspected.doc.querySelector('.wipe'),{polling:100});
  await page.waitForFunction(()=>{
    const dock=app.run.ui.root.querySelector('.challenge-cast-dock');
    const slots=dock?.querySelectorAll('[data-skill-slot]');
    return slots?.length===4 && slots[0].getBoundingClientRect().width===(app.run.autoSkills?20:44);
  },{polling:100});
  await page.screenshot({path:path.join(dir,'普通首关四技能圈.png')});
  await page.evaluate(()=>{
    const r=app.run,end=r.meta.endRun.bind(r.meta);
    window.settlements=[];
    r.meta.endRun=(result,...args)=>{settlements.push(result.end.how);return end(result,...args);};
    window.lethalHit=()=>{
      const r=app.run,p=r.player;
      p.hp=1;p.iframes=p.overheal=p.shield=p.invisT=0;
      p.hurt(20,null,-1,NaN,NaN,false,0,-1,{evade:0});
      if(!p.dead)throw Error('Expected a lethal hit');
      for(let i=0;i<180&&r.state==='dead';i++)r.update(1/30);
      if(r.state!=='modal')throw Error('Expected revive dialog after death, got '+r.state);
    };
    window.drawRevivalFrame=first=>{
      const r=app.run;
      if(first){r.updateCamera(0);r.renderWorld(0);r.vfx.update(0);}
      else{r.update(.025);r.update(.025);}
      app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
    };
    const p=r.player;
    window.progress=()=>[r.stage,r.stageTime,r.time,r.gold,p.level,p.xp,p.pos.x,p.pos.z,r.stats.kills];
    lethalHit();
  });
  const dialog=()=>page.waitForFunction(()=>app.run.state==='modal'&&!!inspected.doc.querySelector('[data-action="revive-watch"]'),{polling:100});
  await dialog();
  await page.waitForFunction(()=>{
    inspected.env.drawUI(app.r.renderer);
    const portrait=inspected.doc.querySelector('.zx-revive-body .paper-portrait');
    return portrait && [...portrait.querySelectorAll('img')].every(image=>image.complete);
  },{polling:100});
  await new Promise(resolve=>setTimeout(resolve,350));
  const before=await page.evaluate(()=>progress());
  assert.equal(await page.evaluate(()=>app.run.ui.modalEl.querySelector('.zx-revive-copy').textContent),'原地满血复活并获得3秒无敌');
  await page.screenshot({path:path.join(dir,'死亡复活.png')});
  await tap(watch,'观看广告');
  assert.match(await page.evaluate(()=>app.run.ui.modalEl.textContent),/模拟广告/);
  await page.screenshot({path:path.join(dir,'模拟广告.png')});
  await tap(settle,'提前关闭');
  assert.match(await page.evaluate(()=>app.run.ui.modalEl.textContent),/未看完/);
  await resize(320,568);
  await new Promise(resolve=>setTimeout(resolve,500));
  await page.evaluate(()=>{app.halted=true;inspected.env.drawUI(app.r.renderer);});
  assert.ok(await page.evaluate(()=>{
    const panel=app.run.ui.modalEl.querySelector('.exp-panel');
    return panel.querySelector('.exp-sub').getBoundingClientRect().top>=panel.querySelector('.exp-heading').getBoundingClientRect().bottom;
  }),'The subtitle must clear the ribbon on short screens');
  await page.screenshot({path:path.join(dir,'提前关闭.png')});
  assert.deepEqual(await page.evaluate(()=>progress()),before);
  assert.ok(await page.evaluate(()=>app.run.player.dead&&!settlements.length));
  await resize(width,height);
  await page.evaluate(()=>{
    const r=app.run;
    const p=r.player,m=r.enemies;
    m.clear();r.projectiles.clear();r.vfx.clear();
    for(const move of p.moves)if(move)move.timer=10;
    const spawn=(dx,dz,flags=0)=>{
      const id=m.spawn(92,p.pos.x+dx,p.pos.z+dz,1,1,0);
      if(id<0)throw Error('Missing revival target');
      m.flags[id]|=flags;
      m.hp[id]=m.maxHp[id]=100;m.shield[id]=0;m.stun[id]=4;
      return id;
    };
    const basic=spawn(3,2),elite=spawn(-4,2,1),boss=spawn(1,-6,4),far=spawn(19,0);
    const center=spawn(0,0),object=spawn(-8,-1,32768);
    m.hp[basic]=m.hp[boss]=m.hp[center]=1;
    m.hp[elite]=2;m.shield[elite]=200;m.veil[elite]=1;
    m.grid.build(m.n,m.x,m.z,m.alive,m.radius,m.dying,m.firstAlive);
    window.reviveTargets={basic,elite,boss,far,center,object};
    window.impacts=[];
    const impact=r.revivalImpact.bind(r);
    r.revivalImpact=pos=>{
      m.x[center]=pos.x;m.z[center]=pos.z;
      const snapshot=()=>Object.values(reviveTargets).map(id=>[m.isAlive(id),m.hp[id],m.shield[id]]);
      const distance=id=>Math.hypot(m.x[id]-pos.x,m.z[id]-pos.z);
      const before=snapshot(),distances=[basic,elite,boss].map(distance);
      impact(pos);
      const outward=[basic,elite,boss].map(id=>
        ((m.x[id]-pos.x)*m.kx[id]+(m.z[id]-pos.z)*m.kz[id])/distance(id));
      const speed=id=>Math.hypot(m.kx[id],m.kz[id]);
      impacts.push({before,after:snapshot(),distances,outward,center:speed(center),
        excluded:[speed(far),speed(object)],kills:r.stats.kills});
    };
    const getGlyph=r.sprites.getPlayerGlyph.bind(r.sprites);
    r.sprites.getPlayerGlyph=(...args)=>{
      const batch=getGlyph(...args),buffer=batch.zxGroup??batch,index=buffer.count;
      window.drawnBody=()=>({feet:buffer.aPos.array[index*3+1]-.08,height:buffer.aSize.array[index*2+1]});
      return batch;
    };
  });
  await tap(watch,'观看广告');
  await page.waitForFunction(()=>app.run.state==='play');
  const revived=await page.evaluate(()=>{
    const r=app.run,p=r.player;
    const wisps=r.vfx.revivalWisps;
    const after=progress();r.reviveFromAd();r.beginRevival();
    return {alive:!p.dead&&p.hp===p.maxHp,protected:p.iframes,modal:r.ui.hasModal(),
      clock:r.timeScale,progress:after,settlements,grounded:p.grounded&&p.revivalRise?.y===p.pos.y,
      atFeet:wisps.mesh.count===1&&wisps.origin.getW(0)===0&&Math.abs(wisps.pose.getX(0)-.28)<.001,
      launches:impacts.length,
      translucent:wisps.mesh.material.transparent&&!wisps.mesh.material.depthWrite,spirit:wisps.tint.getW(0)};
  });
  assert.deepEqual(revived.progress,before);
  assert.deepEqual([revived.alive,revived.protected,revived.modal,revived.clock,revived.settlements],[true,3,false,1,[]]);
  assert.ok(revived.grounded && revived.atFeet && revived.translucent);
  assert.equal(revived.spirit,0);
  assert.equal(revived.launches,1,'The ground pulse repels immediately and only once');
  const frames=[];
  let previousAge=-1,previousStance=0,previousBodyHeight=0;
  for(let i=0;i<28;i++){
    const frame=await page.evaluate(first=>{
      const r=app.run,p=r.player;
      drawRevivalFrame(first);
      const wisps=r.vfx.revivalWisps,rings=r.vfx.rings,waves=[];
      for(let i=0;i<rings.n;i++)if(rings.style[i]===8)
        waves.push({rgb:Array.from(rings.col.slice(3*i,3*i+3)),radius:rings.r1[i],x:rings.px[i],z:rings.pz[i]});
      const body=drawnBody();
      return {feet:body.feet-p.pos.y,bodyHeight:body.height,standingUp:!!p.revivalRise,
        age:wisps.mesh.visible?wisps.origin.getW(0):-1,
        anchor:wisps.origin.getY(0)-p.pos.y,stance:wisps.pose.getX(0),
        time:r.time,waves,impacts:impacts.length};
    },i===0);
    assert.equal(frame.impacts,1);
    if(frame.standingUp){
      assert.ok(Math.abs(frame.feet)<.02 && frame.bodyHeight>=previousBodyHeight-.001,'The body unfolds upward with its feet planted');
      previousBodyHeight=frame.bodyHeight;
    }
    assert.equal(frame.age>=0,frame.time-before[2]<1.04,'The wisps play through the full revival');
    if(frame.age>=0){
      assert.ok(Math.abs(frame.age-(frame.time-before[2]))<.001 && frame.age>=previousAge);
      assert.ok(frame.stance>=previousStance-.001 && Math.abs(frame.anchor-.12)<.01,'The trails stay anchored at the revival site');
      previousAge=frame.age;previousStance=frame.stance;
    }
    if(i===0){
      assert.ok(frame.age===0 && frame.standingUp && Math.abs(frame.stance-.28)<.001);
      assert.equal(frame.waves.length,1);
      const [{rgb:[red,green,blue],radius,x,z}]=frame.waves;
      assert.ok(red>green&&green>blue&&Math.abs(radius-12)<.01&&Math.hypot(x-before[6],z-before[7])<.01);
    }
    if(i===3){
      assert.ok(frame.standingUp && frame.stance>.28 && frame.stance<1);
      const held=await page.evaluate(()=>{
        const r=app.run,w=r.vfx.revivalWisps;
        const pose=()=>[r.time,r.player.revivalRise.bodyHeight,w.pose.getX(0),w.origin.getW(0),w.origin.getY(0)];
        const before=pose();r.state='paused';r.update(.1);r.state='play';
        return [before,pose()];
      });
      assert.deepEqual(held[0],held[1],'Pausing freezes the upward stroke and the standing pose together');
    }
    if(i===27)assert.ok(!frame.standingUp && frame.age===-1 && !frame.waves.length,'Revival effects must finish');
    const png=await page.screenshot(i===7?{path:path.join(dir,'震震复活.png')}:{});
    const painted=await framePixels(png);
    frames.push(painted);
    if(i===7)await verifyVisibleTrails(page,painted,false);
  }
  await saveReplay(frames,path.join(dir,'震震复活.gif'));
  assert.equal(previousStance,1);
  const [hit]=await page.evaluate(()=>impacts);
  assert.equal(hit.kills,before.at(-1));
  assert.deepEqual(hit.after,hit.before,'The impact preserves health and shields, including at one HP');
  assert.ok(hit.after.every(([alive])=>alive));
  assert.ok(hit.outward[0]>hit.outward[1]&&hit.outward[1]>hit.outward[2]&&hit.outward[2]>0);
  assert.ok(Number.isFinite(hit.center)&&hit.center>0,'A monster exactly under the player is displaced');
  assert.deepEqual(hit.excluded,[0,0],'The pulse excludes objects and distant enemies');
  const distances=await page.evaluate(()=>{
    const r=app.run,m=r.enemies,p=r.player.pos,{basic,elite,boss}=reviveTargets;
    return [basic,elite,boss].map(id=>Math.hypot(m.x[id]-p.x,m.z[id]-p.z));
  });
  assert.ok(distances.every((d,i)=>d>hit.distances[i]+.5),'Monsters actually slide away in the running simulation');
  const hidden=await page.evaluate(()=>{
    const r=app.run,m=r.enemies,p=r.player.pos,{basic,elite,boss}=reviveTargets;
    r.vfx.clear();
    m.x[basic]=p.x+3;m.z[basic]=p.z;m.kx[basic]=m.kz[basic]=0;
    m.flags[elite]|=65536;m.kx[elite]=m.kz[elite]=m.kx[boss]=m.kz[boss]=0;
    m.grid.build(m.n,m.x,m.z,m.alive,m.radius,m.dying,m.firstAlive);
    r.hideOwnFx=true;r.boss.kit={immune:1};
    try{
      r.beginRevival();
      return {wisps:r.vfx.revivalWisps.active.length,rings:r.vfx.rings.n,
        pushed:m.kx[basic]>0,proxy:m.kx[elite],immune:m.kz[boss],hp:m.hp[basic]};
    }finally{
      r.hideOwnFx=false;r.boss.kit=null;m.clear();app.halted=false;
    }
  });
  assert.deepEqual(hidden,{wisps:0,rings:0,pushed:true,proxy:0,immune:0,hp:1});
  await page.waitForFunction(time=>app.run.time>time+.15,{},before[2]);
  await page.screenshot({path:path.join(dir,'满血复活.png')});
  await page.evaluate(()=>{app.run.player.items.set('bicycle',1);lethalHit();});
  await dialog();
  await tap(settle,'死亡结算');
  await page.waitForFunction(()=>inspected.doc.querySelector('[data-result="summary"]'));
  assert.deepEqual(await page.evaluate(()=>settlements),['died']);
  assert.deepEqual(await page.evaluate(()=>[...app.run.ui.modalEl.querySelectorAll('[data-loot-key]')].map(e=>e.dataset.lootKey)),['dust','bicycle']);
  await page.screenshot({path:path.join(dir,'死亡结算.png')});
  await reviewSpiritRevival(page,dir);
  console.log('Verified both spirit forms, oni revival, planted feet, non-damaging knockback and one death settlement.');
}

async function reviewSpiritRevival(page,dir){
  await page.evaluate(async()=>{
    app.toMenu();
    if(!await app.startRun({species:4,biome:'forest',tier:0,mode:'standard',boosts:[]}))throw app.lastStartError;
    inspected.env.__zixingDeveloper?.close();
  });
  await page.waitForFunction(()=>app.run.state==='play'&&!app.run.ui.hasModal()&&!inspected.doc.querySelector('.wipe'));
  for(const [form,name] of [[5,'青坊主一阶复活'],[6,'青坊主二阶复活']]){
    const revived=await page.evaluate(async form=>{
      app.halted=true;
      const r=app.run,p=r.player;
      if(p.speciesId!==form)p.setSpecies(form);
      await r.sprites.prepareHeroForm(form,app.r.renderer);
      r.enemies.clear();r.projectiles.clear();r.vfx.clear();
      for(const move of p.moves)if(move)move.timer=10;
      lethalHit();r.reviveFromAd();
      const wisps=r.vfx.revivalWisps,ring=r.vfx.rings;
      const index=ring.style.subarray(0,ring.n).indexOf(8);
      return {alive:!p.dead&&p.hp===p.maxHp,spirit:wisps.tint.getW(0),
        cool:index>=0&&ring.col[index*3+2]>ring.col[index*3],form:p.speciesId};
    },form);
    assert.deepEqual(revived,{alive:true,spirit:1,cool:true,form});
    const frames=[];
    for(let i=0;i<24;i++){
      await page.evaluate(first=>drawRevivalFrame(first),i===0);
      const peak=i===6;
      if(form===5||peak){
        const png=await page.screenshot(peak?{path:path.join(dir,name+'.png')}:{});
        const painted=await framePixels(png);
        if(peak)await verifyVisibleTrails(page,painted,true);
        if(form===5)frames.push(painted);
      }
    }
    if(frames.length)await saveReplay(frames,path.join(dir,name+'.gif'));
    assert.equal(await page.evaluate(()=>app.run.vfx.revivalWisps.mesh.visible),false);
  }
  await page.evaluate(()=>{app.halted=false;});
}
