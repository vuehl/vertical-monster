import assert from 'node:assert/strict';
import path from 'node:path';
import {pets,petEggReward,duplicateFeed} from '../../source/src/data/companion-progress.js';
import {petCost,saleValue} from '../../source/src/data/camp-progress.js';

// Only the isolated smoke-test account receives these tickets.
function petTickets(){
  const owned=[],tickets=[];
  for(const target of [...pets,null]){
    let seed=1;
    for(;seed<=10000;seed++){
      const offer=petEggReward(seed,owned);
      if(offer&&(target?offer.pet===target.id:offer.feed)){
        tickets.push({seed,pet:offer.pet});
        if(target)owned.push(offer.pet);
        break;
      }
    }
    assert.ok(seed<=10000,'No matching test ticket');
  }
  return tickets;
}

export async function reviewPetUI({page,tap,resize,shown,dir}){
  const action=key=>tap('[data-action="'+key+'"]');
  const card=id=>'[data-pet="'+id+'"]';
  const shot=name=>page.screenshot({path:path.join(dir,name+'.png')});
  const state=()=>page.evaluate(()=>{
    const p=app.meta.profile;
    return [p.growth.pets,p.growth.equippedPet,p.campPets?.feed||0];
  });
  const first=pets[0].id;
  await action('pets');await shot('01-空宠物栏');await action('pets-challenge');
  assert.equal(await page.evaluate(()=>app.screen.dataset.page),'home');
  const hatch=tickets=>page.evaluate(async tickets=>{
    const api=app.backend,account=app.meta.account;
    const cfg={species:4,biome:'forest',mode:'standard',survival:true,tier:0};
    for(const {seed,pet} of tickets){
      const ticket=await api.startRun(account,{...cfg,seed});
      await api.finishRun(account,ticket,{...cfg,stage:6,time:300,kills:50,bosses:1,level:8,
        victory:true,splits:[30,60,90,135,180,300],progress:{},specialClears:[6],petClaims:[{stage:6,pet}]});
    }
    await app.meta.resync();
  },tickets);
  await hatch(petTickets());
  await page.evaluate(()=>app.zixing.home());
  const ids=pets.map(pet=>pet.id);
  assert.deepEqual(await state(),[ids,first,duplicateFeed]);
  await action('pets');await shown('[data-pet] canvas',ids.length);await shot('02-宠物详情');
  await tap('.pet-info');await shot('03-属性范围');
  const range=await page.evaluate(()=>app.screen.querySelector('.pet-tip')?.getAttribute('aria-label'));
  const roll=await page.evaluate(id=>app.meta.profile.campPets.rolls[id],first);
  assert.ok(range.includes('+'+roll+'%')&&range.includes('1–3%')&&range.includes('10–12%'),range);
  await tap('.pet-info');
  assert.equal(await page.evaluate(()=>!!app.screen.querySelector('.pet-tip')),false);
  await action('pet-equip');assert.deepEqual(await state(),[ids,null,duplicateFeed]);
  await action('pet-equip');assert.deepEqual(await state(),[ids,first,duplicateFeed]);
  await action('pet-upgrade');
  const left=duplicateFeed-petCost(1);
  assert.deepEqual(await state(),[ids,first,left]);
  assert.equal(await page.evaluate(id=>app.meta.profile.campPets.levels[id],first),2);
  assert.equal(await page.evaluate(()=>!!app.screen.querySelector('[data-action="pet-upgrade"]')),false);
  await page.waitForFunction(()=>!inspected.doc.querySelector('.app-notice'));await shot('04-升级后');
  await action('pet-multi');await tap(card(first));
  assert.equal(await page.evaluate(()=>!!app.screen.querySelector('[data-action="pet-sell"]')),false);
  await action('pet-multi');await action('pet-equip');await action('pet-multi');await tap(card(first));
  await page.waitForFunction(()=>!inspected.doc.querySelector('.app-notice'));await shot('05-批量出售');
  await action('pet-sell');await shot('06-出售确认');
  await action('cancel-sale');assert.deepEqual(await state(),[ids,null,left]);
  await action('pet-sell');await action('confirm-sale');
  assert.deepEqual(await state(),[[],null,left+saleValue(2)]);
  // Rehatch the only species, then confirm the detail/equipment UI after a sale.
  await hatch([petTickets()[0]]);
  await page.evaluate(()=>app.zixing.pets());
  await action('pet-equip');assert.equal((await state())[1],null);
  await resize(320,568);await page.evaluate(()=>app.zixing.pets());
  await page.waitForFunction(()=>!inspected.doc.querySelector('.app-notice'));
  await shown('[data-pet] canvas');await shown('.pet-next-value');await shot('07-小屏详情');
  await tap('.pet-info');await shown('.pet-tip');await shot('08-小屏属性');await tap('.pet-info');await action('pet-equip');
  assert.equal((await state())[1],first);
  await resize(390,844);
  await action('home');
  await page.evaluate(async()=>{
    app.meta.profile.settings.showBanners=false;
    if(!await app.startRun({species:4,biome:'forest',mode:'standard',tier:0,boosts:[]}))throw app.lastStartError;
    const r=app.run;app.halted=true;
    const pet=r.allies.pets[0],p=r.player.pos;
    if(!pet || pet.pet.id!==app.meta.profile.growth.equippedPet)throw Error('Equipped pet did not enter the arena');
    window.drawPet=()=>{r.updateCamera(1/30);r.renderWorld(0);r.ui.hud(r);app.r.render(0);inspected.env.drawUI(app.r.renderer);};
    r.allies.update(1/30);drawPet();
  });
  await page.waitForFunction(()=>app.run.allies.pets[0].umbrella.art.atlas.ready);
  await page.evaluate(()=>{
    const r=app.run,p=r.player.pos,pet=r.allies.pets[0];r.allies.update(1/30);drawPet();
    if(!pet.mesh.visible||Math.hypot(pet.mesh.position.x-p.x,pet.mesh.position.z-p.z)<2.9)throw Error('Pet did not follow beside the hero');
  });
  await shot('09-开局携带宠物');
  await page.evaluate(()=>{
    const r=app.run,pet=r.allies.pets[0],p=r.player.pos;
    r.stats.kills=0;r.allies.update(1/30);
    const f=pet.fighter;
    if(!f||r.allies.byslot(f.slot)!==f)throw Error('Pet did not join at zero kills');
    const id=r.enemies.spawn(107,p.x+1,p.z+3,1,1);r.lockTarget=id;
    r.enemies.shield[id]=0;r.enemies.hp[id]=r.enemies.maxHp[id]=1000;
    for(let i=0;i<240 && !f.damage;i++){
      r.time+=1/30;r.enemies.update(1/30);r.allies.update(1/30);r.projectiles.update(1/30);
    }
    if(!(f.damage>0 && r.enemies.hp[id]<1000))throw Error('Pet attack missed: '+JSON.stringify({hp:r.enemies.hp[id],damage:f.damage,slot:f.slot,hop:f.hop,physical:f.physical,ally:[f.x,f.z],enemy:[r.enemies.x[id],r.enemies.z[id]]}));
    drawPet();
  });
  await shot('10-宠物协战');
  console.log('Pet follow, release and combat damage passed.');
  console.log('Pet inventory, stat range, equipment, upgrade, protected sale, cancel and confirm passed.');
}
