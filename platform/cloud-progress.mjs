import {multiplayerConfig as config} from '../source/src/network/multiplayer-config.js';
import {heroRank,normalizeGrowth} from '../source/src/data/companion-progress.js';
import {constrainLiteProfile} from '../source/src/data/lite-rules.js';
import {hasJourneyProgress,tutorialGift} from '../source/src/data/first-challenge.js';

let initialized, initializing;
export function initGameCloud(cloud) {
  if (initialized !== cloud || !initializing) {
    initialized = cloud;
    initializing = Promise.resolve().then(() => cloud.init({env:config.env})).catch(error => {
      if (initialized === cloud) initializing = null;
      throw error;
    });
  }
  return initializing;
}

export async function callProgress(method, data) {
  const cloud=wx.cloud;
  if(!cloud?.callContainer) throw Error('微信云存档接口不可用，请检查微信版本和网络');
  // The native fetch bridge cannot abort callContainer. Bound the native
  // promise too, so a lost callback cannot hold the local API queue forever.
  // A timed-out write still retains cloudPending and its idempotent receipt.
  let timer,res;
  try {
    res=await Promise.race([
      (async()=>{
        await initGameCloud(cloud);
        return cloud.callContainer({config:{env:config.env},path:'/v1/progress',
          method,header:{'X-WX-SERVICE':config.service,'content-type':'application/json'},...(data ? {data} : {})});
      })(),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('云存档'+(method==='PUT'?'保存':'读取')+'超时，请检查网络后重试')),method==='PUT'?15000:8000);})
    ]);
  } finally {clearTimeout(timer);}
  if(res.statusCode===409) return {conflict:true};
  if(res.statusCode!==200 || !res.data?.owner || !res.data.progress?.stages ||
     !Number.isSafeInteger(res.data.revision)) {
    throw Error(res.data?.error || '云存档服务尚未就绪（HTTP '+res.statusCode+'）');
  }
  return res.data;
}

function progressOf(p={},growthVersion=0) {
  const growth=growthVersion && p.growth ? {...normalizeGrowth(p.growth),league:p.league} : null;
  // Only promotable heroes need forms on the wire. v5 adds a separate purchase flag for 震震.
  if(growth){
    growth.league=growth.league.filter(id=>id!==107);
    // The legacy wire roster requires a fire or wind form even during the
    // first battle. Local ownership is derived from the tutorial save step.
    if(!growth.league.length)growth.league=[4];
    delete growth.heroes[107];
    // Hosts before v8 only accept pre-promotion node counts up to two.
    if(growthVersion<8)for(const id of [4,16]){
      const hero=growth.heroes[id],rank=heroRank(id,hero.form);
      if(hero.talentStep===rank*3 && (id===16||rank===1))hero.talentStep--;
      delete hero.talentSwift;
    }
    // The older schemas cap first-form progress at two (v7) or three (v8).
    const first=growth.heroes[4];
    if(growthVersion<=8 && heroRank(4,first.form)===1 && first.talentStep>=3){
      first.talentStep=Math.min(first.talentStep,growthVersion<8?2:3);
      delete first.talentSpark;
    }
    if(growthVersion<7)for(const hero of Object.values(growth.heroes)){
      delete hero.talentStep;delete hero.talentSpark;
    }
    if(growthVersion<5)delete growth.zhenzhenPurchased;
    // Earlier servers only recognise the retired shop portraits.
    if(growthVersion<6){growth.pets=[];growth.equippedPet=growth.secondPet=null;}
    // Only the v1–v3 wire format requires a third crystal field.
    if(growthVersion<4)growth.crystals.basic=0;
  }
  // v1/v2 reject extra fields and preserve array order. Every old client wrote
  // [4,16] in starter order. Reserve paid-first [16,4] for a new purchase so a
  // second device can distinguish it from that legacy grant before v3 rolls out.
  if(growth && growthVersion<3){
    growth.league=growth.dijiangPurchased?[16,4]:[4];
    delete growth.dijiangPurchased;
  }
  // v1 rejects new fields, so the extra slot stays on this device until v2.
  if(growth && growthVersion<2){delete growth.petSlots;delete growth.secondPet;}
  return {stardust:p.stardust??0,totalStardust:Math.max(p.stardust??0,p.totalStardust??0),
    lab:{...p.lab},stages:{...p.stageUnlocks,forest:p.biomes?.forest??0},
    ...(growth ? {growth} : {})};
}
function applySave(account,state) {
  if(!account)return;
  const p=account.profile,s=state.progress;
  p.stardust=s.stardust;p.totalStardust=s.totalStardust;p.lab={...s.lab};
  p.stageUnlocks={...s.stages};p.biomes={...p.biomes,forest:s.stages.forest};
  // A legacy server response may only contain stars, research and stages.
  // In that case the device's existing collection must survive the refresh.
  const sameOwner=!account.cloudOwner||account.cloudOwner===state.owner;
  const remoteProgress=hasJourneyProgress({stardust:s.stardust,totalStardust:s.totalStardust,
    biomes:s.stages,lab:s.lab,growth:s.growth});
  if(!sameOwner || p.tutorialStep==='battle' && remoteProgress){
    p.tutorialStep=remoteProgress ? 'complete' : 'battle';
    if(remoteProgress)p.lastSpecies=tutorialGift.hero;
  }
  if(!sameOwner){delete p.campPets;delete p.bestiaryHistory;delete p.pendingTutorialPetEquip;}
  if(s.growth){
    const keepSlots=s.growth.petSlots==null && sameOwner;
    const g=s.growth,paidFirst=g.league?.length===2 && g.league[0]===16 && g.league[1]===4;
    // A second device may have upgraded first and written false. Import the
    // purchase from its original device once, then respect v5 account resets.
    const localPurchase=sameOwner && p.growth?.zhenzhenPurchased===true;
    const importPurchase=localPurchase && (g.zhenzhenPurchased==null || (account.cloudGrowthVersion??0)<5);
    const version=state.growthVersion??0;
    const local=normalizeGrowth(p.growth);
    const importPets=sameOwner && (version<6 || (account.cloudGrowthVersion??0)<6 && local.pets.length>0);
    const roster=importPets ? {
      pets:version<6?local.pets:[...new Set([...(g.pets??[]),...local.pets])],
      equippedPet:local.equippedPet,secondPet:local.secondPet,
    }:{};
    p.growth={...g,heroes:{...g.heroes},...roster,dijiangPurchased:g.dijiangPurchased??paidFirst,
      zhenzhenPurchased:g.zhenzhenPurchased===true||importPurchase,
      ...(keepSlots?{petSlots:p.growth?.petSlots,secondPet:p.growth?.secondPet}:{})};
    if(p.pendingTutorialPetEquip && version>=6){
      if(g.equippedPet || !p.growth.pets?.includes(tutorialGift.pet))delete p.pendingTutorialPetEquip;
      else p.growth.equippedPet=tutorialGift.pet;
    }
    // Older hosts store forms and wallets remotely, and individual nodes on the device.
    // Only restore same-owner progress for the same form, including an upgrade to v7.
    if(sameOwner&&(version<7||(account.cloudGrowthVersion??0)<7)){
      for(const id of [4,16]){
        const saved=g.heroes?.[id],previous=local.heroes[id];
        if(saved?.form===previous.form&&saved.talentStep==null&&previous.talentStep){
          p.growth.heroes[id]={...saved,talentStep:previous.talentStep,...(previous.talentSpark?{talentSpark:true}:{})};
        }
      }
    }
    if(sameOwner&&version<8){
      for(const id of [4,16]){
        const saved=p.growth.heroes[id],prev=local.heroes[id],rank=heroRank(id,prev.form);
        if(saved?.form===prev.form && prev.talentStep===rank*3 && (id===16||rank===1)
            && (saved.talentStep===prev.talentStep-1||saved.talentStep===prev.talentStep)){
          p.growth.heroes[id]={...saved,talentStep:prev.talentStep,...(prev.talentSwift?{talentSwift:true}:{})};
        }
      }
    }
    const previousFirst=local.heroes[4],receivedFirst=p.growth.heroes?.[4];
    if(sameOwner && version<=8 && receivedFirst?.form===previousFirst.form
        && heroRank(4,previousFirst.form)===1 && previousFirst.talentStep>=3
        && (receivedFirst.talentStep===previousFirst.talentStep||receivedFirst.talentStep===(version<8?2:3))){
      p.growth.heroes[4]={...receivedFirst,talentStep:previousFirst.talentStep,
        ...(previousFirst.talentSpark?{talentSpark:true}:{})};
    }
    constrainLiteProfile(p);
  }else if(!sameOwner && p.growth){
    p.growth.zhenzhenPurchased=false;
    p.growth.pets=[];p.growth.equippedPet=p.growth.secondPet=null;
  }
  account.cloudGrowthVersion=state.growthVersion??0;
  delete p.cloudSaveError;
  account.cloudOwner=state.owner;
}
const copy=value=>JSON.parse(JSON.stringify(value));
const progressRoutes=/^\/(?:profile(?:$|\/(?:actions|growth)$)|lab\/buy$|items\/buy$|quests\/claim$|tasks\/claim$|account\/(?:reset|delete)$|runs\/[^/]+\/finish$)/;

// The on-disk proposal pairs a local settlement (including its run receipt)
// with the matching MySQL revision. It survives a lost reply or app restart.
export function progressDispatcher({load,save,call,mutationID,localRoute}) {
  let base;
  function persist(next){save(next);base=next;}
  async function completePending(){
    const pending=base.cloudPending;
    const state=await call('PUT',pending.request);
    if(state.conflict){
      const {cloudPending,...original}=base;
      persist(original);
      return false;
    }
    applySave(pending.next.accounts[pending.account],state);
    persist(pending.next);
    return true;
  }
  function cachedProfile(account,message) {
    const profile={...account.profile,cloudSaveError:message};
    constrainLiteProfile(profile);
    return {status:200,data:{now:Date.now(),profile}};
  }
  return async function dispatch(url,method,headers,bodyText){
    base??=load();
    const key=url.pathname.slice(4);
    // This route parses its request before appending to the active run's
    // in-memory checkpoint list. No profile, receipt or disk write is involved.
    const checkpoint=method==='POST' && /^\/runs\/[^/]+\/checkpoint$/.test(key);
    const token=(headers.Authorization||headers.authorization||'').replace(/^Bearer /,'');
    const accountId=Object.values(base.accounts).find(a=>token && a.token===token)?.id;
    const sync=call && accountId && progressRoutes.test(key);
    try {
      // Read-only metadata and startup status remain available during an outage.
      if(base.cloudPending && (method!=='GET' || sync))await completePending();
      for(let attempt=0;attempt<2;attempt++){
        const account=base.accounts[accountId];
        let state;
        if(sync && account){
          state=account.cloudOwner ? await call('GET') : await call('POST',{progress:progressOf(account.profile)});
        }
        const draft=(method==='GET' && !state)||checkpoint ? base : copy(base);
        const player=draft.accounts[accountId];
        if(state)applySave(player,state);
        const growthVersion=state?.growthVersion || (state?.progress.growth?1:0);
        const before=state && JSON.stringify(progressOf(player.profile,growthVersion));
        const {response,dirty}=await localRoute(draft,url,method,headers,bodyText,checkpoint);
        if(response.status>=400)return response;
        const updated=draft.accounts[accountId];
        // Older services reject unknown JSON fields. Keep the new collection
        // on disk until the service advertises support, then migrate it once.
        const migrate=growthVersion && updated?.profile.growth && (!state.progress.growth ||
          growthVersion>=2 && state.progress.growth.petSlots==null && updated.profile.growth.petSlots>1 ||
          growthVersion>=3 && state.progress.growth.dijiangPurchased==null ||
          growthVersion>=5 && state.progress.growth.zhenzhenPurchased!==updated.profile.growth.zhenzhenPurchased ||
          growthVersion>=7 && [4,16].some(id=>updated.profile.growth.heroes[id]?.talentStep && state.progress.growth.heroes?.[id]?.talentStep==null) ||
          growthVersion>=6 && updated.profile.pendingTutorialPetEquip ||
          growthVersion>=6 && updated.profile.growth.pets.some(id=>!state.progress.growth.pets?.includes(id)));
        if(state && (migrate || dirty && (before!==JSON.stringify(progressOf(updated?.profile,growthVersion)) || key==='/account/reset' || !updated))){
          const request={owner:state.owner,revision:state.revision,mutation:mutationID(),progress:progressOf(updated?.profile,growthVersion)};
          persist({...base,cloudPending:{request,account:accountId,next:draft}});
          if(!await completePending())continue;
        }else if(dirty || state)persist(draft);
        else base=draft;
        return response;
      }
      return {status:409,data:{error:'另一台设备刚更新了进度，请刷新后重试'}};
    }catch(error){
      const message=error?.errMsg || error?.message || '云存档连接失败';
      if(sync && key==='/profile' && method==='GET' && base.accounts[accountId])return cachedProfile(base.accounts[accountId],message);
      return {status:503,data:{error:'进度暂未确认保存：'+message}};
    }
  };
}

