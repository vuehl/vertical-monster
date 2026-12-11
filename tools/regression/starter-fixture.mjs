// Fund a single purchase through settlement in the isolated browser fixture.
export async function earnTestStarter(species){
  if(species&&app.meta.profile.league.includes(species))return;
  const account=app.meta.account,api=app.backend,cfg={species:4,biome:'forest',mode:'standard',tier:0,survival:true};
  const ticket=await api.startRun(account,cfg);
  await api.finishRun(account,ticket,{...cfg,stage:4,time:83,splits:[15,35,60],level:8,kills:1200*100,bosses:0,
    victory:false,end:{how:'quit'},progress:{}});
  if(species)await api.growthAction(account,{id:'fixture-purchase-'+species,kind:'recruit',hero:species});
  await app.meta.resync();
}

// Unlock tiers through the normal ticket backend in the isolated test account.
export async function unlockTestTier(tier){
  for(let t=app.meta.profile.biomes.forest??0;t<tier;t++){
    const cfg={species:4,biome:'forest',mode:'standard',tier:t,survival:true},account=app.meta.account;
    const ticket=await app.backend.startRun(account,cfg);
    await app.backend.finishRun(account,ticket,{...cfg,stage:6,time:400,kills:160,level:22,bosses:1,victory:true,
      splits:[30,60,90,135,180,400],end:{how:'victory'},progress:{}});
    await app.meta.resync();
  }
}
