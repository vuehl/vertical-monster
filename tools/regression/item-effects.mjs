import assert from 'node:assert/strict';
import path from 'node:path';

export async function reviewItemEffects({page,tap,dir}){
  await page.evaluate(async()=>{
    if(!await app.startRun({species:app.meta.profile.starter,biome:'forest',tier:0,mode:'standard',boosts:[]}))throw app.lastStartError;
    inspected.env.__zixingDeveloper?.close();
    app.halted=true;
    const r=app.run,p=r.player,m=r.enemies;
    window.resetEffects=()=>{
      m.clear();r.pickups.clear();r.vfx.clear();r.hitstopT=0;
      r.stats.itemDamage={};r.time=1;
      p.items.clear();p.recompute();p.hp=p.maxHp/2;
    };
    window.spawnTarget=()=>{
      const id=m.spawn(19,p.pos.x+2,p.pos.z-4,1,1,0);
      m.hp[id]=m.maxHp[id]=1e6;
      m.grid.build(m.n,m.x,m.z,m.alive,m.radius,m.dying,m.firstAlive);
      return id;
    };
  });
  await page.waitForFunction(()=>!inspected.doc.querySelector('.wipe')&&app.run.state==='play');
  const pause=await page.evaluate(async()=>{
    const info=wx.getWindowInfo;
    wx.getWindowInfo=()=>({...info(),statusBarHeight:59,safeArea:{left:0,top:59,right:innerWidth,bottom:innerHeight-34}});
    wx.getMenuButtonBoundingClientRect=()=>({left:innerWidth-104,right:innerWidth-12,top:63,bottom:95});
    window.dispatchEvent(new Event('resize'));
    await new Promise(resolve=>setTimeout(resolve,300));
    const r=app.run;
    app.r.renderer.resetState();r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);
    inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
    const button=inspected.doc.querySelector('.zx-hud-pause'),rect=button.getBoundingClientRect();
    const screen=inspected.doc.getElementById('game').getBoundingClientRect();
    const canvas=inspected.uiCanvas,ctx=canvas.getContext('2d'),scale=canvas.width/screen.width;
    const pixel=(x,y)=>[...ctx.getImageData(Math.round((x-screen.x)*scale),Math.round((y-screen.y)*scale),1,1).data];
    const bars=[...button.querySelectorAll('.battle-pause-icon>i')].map(el=>el.getBoundingClientRect());
    const colors=bars.map(b=>pixel(b.x+b.width/2,b.y+b.height/2));
    const gap=pixel((bars[0].right+bars[1].left)/2,bars[0].y+bars[0].height/2);
    return {y:rect.y-screen.y,w:rect.width,h:rect.height,colors,gap};
  });
  await page.screenshot({path:path.join(dir,'iPhone暂停键.png')});
  assert.ok(pause.y>=99&&pause.w===44&&pause.h===44,JSON.stringify(pause));
  assert.ok(pause.colors.length===2&&pause.colors.every(([r,g,b,a])=>
    r-pause.gap[0]>90&&g-pause.gap[1]>90&&b-pause.gap[2]>65&&a>220),JSON.stringify(pause));
  await tap('.zx-hud-pause');
  assert.equal(await page.evaluate(()=>app.run.state),'paused');
  await tap('[data-action="pause-resume"]');
  assert.equal(await page.evaluate(()=>app.run.state),'play');
  const mustard=await page.evaluate(()=>{
    resetEffects();
    const r=app.run,p=r.player,i=spawnTarget();
    const hit=()=>r.combat.hit(i,10,{type:'normal',cls:'physical',critBonus:-2,silent:true,knock:0});
    const plain=hit();
    p.items.set('stick',20);p.recompute(); // 20 x 5% guarantees a proc.
    return [plain,hit(),r.stats.itemDamage.stick];
  });
  assert.ok(mustard[0]>0 && mustard[1]===4*mustard[0] && Math.abs(mustard[2]-3*mustard[0])<1e-5,JSON.stringify(mustard));
  const result=await page.evaluate(()=>{
    resetEffects();
    const r=app.run,p=r.player;
    const retired=['old-rod','thunder-stone','fire-stone','ice-stone','leaf-stone','air-balloon','smoke-ball','revive','max-revive','honey'];
    const rejected=retired.every(key=>!p.addItem(key)) &&
      ['carbos','x-defense','escape-rope'].every(key=>!p.addVitamin(key,0));
    // The same bundle credits successive distant drops before or during a skill.
    const drops=r.pickups;drops.clear();const before=p.xp;
    drops.spawnXp(p.pos.x+20,0,p.pos.z+18,1);
    drops.spawnCoin(p.pos.x+20,0,p.pos.z+18,3);
    for(let i=0;i<150;i++)drops.update(1/60);
    const withoutUltimate=p.xp-before;
    r.ult.charge=1;r.ult.fire();
    drops.spawnXp(p.pos.x-20,0,p.pos.z-18,1);
    for(let i=0;i<150;i++)drops.update(1/60);
    const withUltimate=p.xp-before-withoutUltimate,remainingDrops=drops.count;
    r.ult.clear();
    // Inject both legacy stacks to exercise the lethal-hit path independently of the inventory filter.
    p.items.set('revive',2);p.items.set('max-revive',2);
    p.hp=1;p.iframes=p.overheal=p.shield=p.invisT=0;
    p.hurt(20,null,-1,NaN,NaN,false,0,-1,{evade:0});
    for(let i=0;i<180&&r.state==='dead';i++)r.update(1/30);
    return {rejected,dead:p.dead,hp:p.hp,adOffered:!!r.ui.modalEl?.querySelector('[data-action="revive-watch"]'),
      withoutUltimate,withUltimate,remainingDrops};
  });
  assert.ok(result.rejected&&result.dead&&result.hp===0&&result.adOffered,JSON.stringify(result));
  assert.ok(result.withoutUltimate>0&&result.withUltimate===result.withoutUltimate&&result.remainingDrops===1,JSON.stringify(result));
  console.log('Verified iPhone pause controls, automatic XP collection and the ad choice after a lethal hit with legacy sodas.');
}
