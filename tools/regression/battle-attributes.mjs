import assert from 'node:assert/strict';
import path from 'node:path';

export async function reviewBattleAttributes({page,tap,resize,dir}){
  await page.evaluate(async()=>{
    if(!await app.startRun({species:4,biome:'forest',tier:0,mode:'standard',boosts:[]}))throw app.lastStartError;
    app.halted=true;
    const r=app.run,p=r.player,target=r.enemies.spawn(19,p.pos.x+4,p.pos.z,1,1,0);
    r.enemies.hp[target]=r.enemies.maxHp[target]=1e7;
    window.statProbe=()=>{
      const hit=(cls,crit)=>r.combat.hit(target,10,{type:'normal',cls,critBonus:crit?1-p.stats.critChance:-2,
        noReact:true,silent:true,knock:0});
      const xp=p.xp;p.addXp(1);
      return {physical:hit('physical',false),special:hit('special',false),critical:hit('special',true),xp:p.xp-xp};
    };
    window.probeLeech=()=>{
      // Supply the other 95 points to make a 5% proc deterministic for one hit.
      const hp=p.hp,budget=p.leechBudget,add={stat:'lifesteal',add:.95};
      r.tempMods.push(add);p.recompute();p.hp=p.maxHp/2;p.leechBudget=p.maxHp*.08;
      try{
        const before=p.hp;
        r.combat.hit(target,10,{type:'normal',cls:'special',critBonus:-2,noReact:true,silent:true,knock:0});
        return {chance:p.stats.lifesteal,healed:p.hp-before,expected:(1+p.maxHp*.005)*p.stats.healing};
      }finally{r.tempMods.pop();p.recompute();p.hp=hp;p.leechBudget=budget;}
    };
  });
  const read=()=>page.evaluate(()=>Object.fromEntries([...inspected.doc.querySelectorAll('[data-attribute]')]
    .map(row=>[row.dataset.attribute,[...row.children].map(cell=>cell.textContent)])));
  const dialogReady=()=>page.waitForFunction(()=>{
    inspected.env.drawUI(app.r.renderer);return !inspected.env.modalAnimating();
  },{polling:100});
  await tap('.zx-hud-pause');
  const before=await read();
  assert.ok(await page.evaluate(()=>!app.run.player.items.has('air-balloon')&&!app.run.player.addItem('air-balloon')));
  await tap('[data-action="pause-resume"]');
  const plainHit=await page.evaluate(()=>statProbe());

  // Fix only the random offer, keeping the real reward card, click handler and award path.
  for(const vit of ['calcium','max-potion','exp-candy','dire-hit']){
    await page.evaluate(vit=>{
      const r=app.run,ui=r.ui,show=ui.showLevelUp;
      ui.showLevelUp=(run,_offers,choose)=>show(run,[{kind:'newVit',vit,key:'v'+vit,rarity:0}],choose);
      try{r.pendingLevels=1;r.doLevelUp();}finally{ui.showLevelUp=show;}
    },vit);
    await dialogReady();
    await tap('[data-kind="newVit"]');
    await dialogReady();
    assert.ok(await page.evaluate(v=>app.run.state==='play'&&app.run.player.vitamins.has(v),vit));
  }
  // Test the whole item catalog only once all rarities are unlocked.
  await page.evaluate(()=>{app.run.stage=6;});
  for(const key of ['big-root','razor-claw','lucky-punch']){
    await page.evaluate(key=>{
      const r=app.run,pool=r.meta.itemInPool;
      r.meta.itemInPool=id=>id===key;
      try{r.rollChestItem(false,0);}finally{r.meta.itemInPool=pool;}
    },key);
    await dialogReady();
    await tap('[data-item-action="take"]');
    await dialogReady();
  }
  const hit=await page.evaluate(()=>statProbe());
  assert.ok(Math.abs(hit.special/plainHit.special-1.1)<1e-6);
  assert.equal(hit.physical,plainHit.physical);
  assert.ok(Math.abs(hit.critical/hit.special-1.90)<1e-6);
  assert.ok(Math.abs(hit.xp/plainHit.xp-1.1)<1e-6);
  const leech=await page.evaluate(()=>probeLeech());
  assert.equal(leech.chance,1);assert.ok(Math.abs(leech.healed-leech.expected)<1e-6);

  await tap('.zx-hud-pause');
  const after=await read();
  for(const [key,base,now] of [
    ['lifesteal','0%','5%'],['critChance','5%','13%'],['critDamage','175%','190%'],['xpGain','100%','110%'],
  ]){
    assert.equal(before[key][2],base,key);assert.deepEqual(after[key].slice(1),[base,now],key);
  }
  assert.ok(parseFloat(after.special[2])>parseFloat(before.special[2]));
  for(const key of ['damage','physical'])assert.deepEqual(after[key],before[key]);
  assert.match(await page.evaluate(()=>inspected.doc.querySelector('.zx-pause-sources').textContent),/美工刀 ×1\+15% 暴击伤害/);
  await page.evaluate(()=>inspected.env.drawUI(app.r.renderer));
  await page.screenshot({path:path.join(dir,'局内属性.png')});
  await resize(320,568);
  const bottom=await page.evaluate(()=>{
    const body=inspected.doc.querySelector('.zx-pause-body');
    body.scrollTop=body.scrollHeight;inspected.env.drawUI(app.r.renderer);
    const value=body.querySelector('.zx-attribute-source:last-child'),row=value.getBoundingClientRect(),box=body.getBoundingClientRect();
    return {scroll:body.scrollTop,visible:row.top>=box.top-1&&row.bottom<=box.bottom+1};
  });
  assert.ok(bottom.scroll>0&&bottom.visible,'The last equipment row must be reachable on a small phone');
  await tap('[data-pause-tab="build"]');await tap('[data-pause-tab="attrs"]');
  assert.deepEqual(await read(),after);
  await tap('[data-action="pause-resume"]');

  await page.evaluate(()=>{
    const r=app.run;r.state='modal';
    r.ui.showBlessing(r,'祝福',[{label:'攻击范围 +10%',rarity:0,mods:[{stat:'area',mul:1.1}]}],()=>r.resume());
  });
  await tap('[data-action="upgrade-stats"]');
  const combat=await read();
  for(const key of ['damage','physical','special','critChance','critDamage','lifesteal','xpGain'])assert.deepEqual(combat[key],after[key]);
  await tap('[data-stat-tab="1"]');assert.deepEqual((await read()).xpGain,after.xpGain);
  await tap('.game-nav-back');
  await tap('[data-choice="showBlessing"] [data-offer]');
  await resize(390,844);
  await page.evaluate(()=>app.run.openShop());
  await tap('[data-action="inspect-team"]');await tap('[data-team-tab="2"]');
  const team=await page.evaluate(()=>Object.fromEntries([...inspected.doc.querySelectorAll('.pk-stats>div')]
    .filter(cell=>cell.children.length===2).map(cell=>[cell.firstElementChild.textContent,cell.lastElementChild.textContent])));
  for(const key of ['physical','special','critChance','critDamage','lifesteal','xpGain'])
    assert.equal(team[after[key][0]],after[key][2],key);
  await tap('[aria-label="关闭我的队伍"]');await tap('[data-shop-tab="sell"]');
  await tap('[data-shop-sell="razor-claw"]');await tap('[data-shop-sell="razor-claw"]');
  await tap('[data-action="leave-shop"]');
  await tap('.zx-hud-pause');
  assert.deepEqual((await read()).critDamage,before.critDamage);
  await tap('[data-action="pause-resume"]');
  // Exercise the new item cards and confirm that both attack classes use the displayed total.
  const draw=async()=>{
    await page.evaluate(()=>{
      const r=app.run,allowed=r.meta.itemInPool;
      r.meta.itemInPool=key=>['rare-candy','master-ball','shiny-stone'].includes(key);
      try{r.rollChestItem(false,0,3);}finally{r.meta.itemInPool=allowed;}
    });
    await dialogReady();
  };
  await draw();
  const offers=await page.evaluate(()=>Object.fromEntries([...inspected.doc.querySelectorAll('[data-item-choice]')]
    .map(node=>[node.dataset.itemChoice,node.textContent])));
  assert.match(offers['shiny-stone'],/光能水晶全局伤害 \+10%/);
  assert.match(offers['master-ball'],/宝葫芦全局伤害 \+25%/);
  assert.match(offers['rare-candy'],/棒棒糖立即升1级，全局伤害 \+5%/);
  assert.doesNotMatch(Object.values(offers).join(''),/锦鲤|捕获|钓鱼|鲤鱼王|暴鲤龙/);
  await page.evaluate(async()=>{
    const r=app.run;
    // The fixture is paused. Redraw after the atlas has decoded.
    for(const delay of [0,300]){
      await new Promise(resolve=>setTimeout(resolve,delay));
      r.updateCamera(1);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.drawUI(app.r.renderer);
    }
  });
  await page.screenshot({path:path.join(dir,'道具三选一.png')});
  for(const [key,mult] of [['shiny-stone',1.10],['master-ball',1.35]]){
    if(key==='master-ball')await draw();
    await tap('[data-item-choice="'+key+'"]');
    await dialogReady();
    const current=await page.evaluate(()=>statProbe());
    for(const cls of ['physical','special'])assert.ok(Math.abs(current[cls]/hit[cls]-mult)<1e-6,cls);
  }
  await tap('.zx-hud-pause');
  assert.equal((await read()).damage[2],'135%');
  const sources=await page.evaluate(()=>inspected.doc.querySelector('.zx-pause-sources').textContent);
  assert.match(sources,/光能水晶 ×1\+10% 全局伤害/);
  assert.match(sources,/宝葫芦 ×1\+25% 全局伤害/);
  assert.doesNotMatch(sources,/锦鲤|捕获|钓鱼|鲤鱼王|暴鲤龙|弹簧鞋/);
  await tap('[data-action="pause-resume"]');
  console.log('Battle attributes after choosing rewards',JSON.stringify({hit,leech,crit:after.critDamage,lifesteal:after.lifesteal,experience:after.xpGain}));
}
