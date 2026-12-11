import test from 'node:test';
import assert from 'node:assert/strict';
import {progressDispatcher,callProgress} from '../../platform/cloud-progress.mjs';
import {newProfile} from '../../source/firebase/shared.mjs';
import {localRoute} from '../../source/local/game-routes.mjs';

function server(){
  let state,drop=false;
  const receipts=new Set();
  return {
    dropNextReply(){drop=true;},
    async call(method,data){
      if(method==='POST' && !state)state={owner:'test-player',revision:1,progress:structuredClone(data.progress)};
      if(method==='PUT' && !receipts.has(data.mutation)){
        if(data.revision!==state.revision)return {conflict:true};
        state={...state,revision:state.revision+1,progress:structuredClone(data.progress)};
        receipts.add(data.mutation);
        if(drop){drop=false;throw Error('reply lost after commit');}
      }
      return structuredClone(state);
    }
  };
}
let sequence=0;
test('two devices finishing their first challenge share one gift and the equipped pet survives a fresh install',async()=>{
  const cloud=server();
  function phone(profile=newProfile('新设备')){
    let disk={accounts:{a:{id:'a',token:'session',profile}},runs:{},nextRun:1};
    const dispatch=progressDispatcher({load:()=>structuredClone(disk),save:d=>disk=structuredClone(d),localRoute,
      call:async(...args)=>({...await cloud.call(...args),growthVersion:6}),mutationID:()=>String(++sequence).padStart(32,'0')});
    return async(path='/profile',body)=>{
      const res=await dispatch(new URL('/api'+path,'https://game.local'),body?'POST':'GET',
        {Authorization:'Bearer session'},body&&JSON.stringify(body));
      assert.equal(res.status,200,JSON.stringify(res.data.error));return res.data;
    };
  }
  const a=phone(),b=phone(),cfg={species:107,biome:'forest',mode:'standard',tier:0,survival:true};
  for(const online of [a,b]){
    const {profile}=await online();assert.deepEqual(profile.league,[107]);assert.equal(profile.tutorialStep,'battle');
  }
  const ticketA=await a('/runs',cfg),ticketB=await b('/runs',cfg);
  const loss={result:{...cfg,tutorial:true,victory:false,bosses:0,stage:1,time:2,level:1,kills:0,splits:[],end:{how:'died'}}};
  const win={result:{...loss.result,victory:true,bosses:1,stage:3,time:90,splits:[30,75,90],end:{how:'won'},
    specialClears:[3],petClaims:[{stage:3,pet:2001}]}};
  const settled=await a('/runs/'+ticketA.id+'/finish',win);
  assert.equal(settled.profile.stardust,50);assert.deepEqual(settled.rewards.pets,[2001]);
  const stale=await b('/runs/'+ticketB.id+'/finish',loss);
  assert.deepEqual([settled.profile.lastSpecies,stale.profile.lastSpecies],[4,4]);
  assert.equal(stale.rewards.stardust,0);assert.equal(stale.profile.growth.crystals.middle,10);
  const fresh=(await phone()()).profile;
  assert.equal(fresh.tutorialStep,'complete');assert.deepEqual(fresh.league,[4,107]);assert.deepEqual(fresh.growth.pets,[2001]);
  for(const online of [a,phone()]){
    const {profile}=await online();assert.equal(profile.tutorialStep,'complete');
    assert.equal(profile.growth.equippedPet,2001);assert.equal(profile.stardust,50);
  }
  await b('/profile/growth',{id:'unequip-umbrella',kind:'unequip',pet:2001});
  const unequipped=(await phone()()).profile;
  assert.equal(unequipped.growth.equippedPet,null);
  const oldPhone=phone({...unequipped,tutorialStep:'equip'});
  assert.equal((await oldPhone()).profile.growth.equippedPet,2001);
  assert.equal((await phone()()).profile.growth.equippedPet,2001,'migration of the old equipment lesson reaches the cloud');
});
function device(cloud,amount,intercept){
  let disk={accounts:{a:{id:'a',token:'session',profile:{stardust:amount,totalStardust:amount,biomes:{forest:1},lab:{}}}},runs:{}};
  function start(){
    const dispatch=progressDispatcher({load:()=>structuredClone(disk),save:value=>disk=structuredClone(value),
      mutationID:()=>String(++sequence).padStart(32,'0'),call:intercept||cloud.call,
      async localRoute(store,url,method){
        const p=store.accounts.a.profile;
        if(method==='POST' && !store.runs[url.pathname]){
          store.runs[url.pathname]={saved:true};p.stardust+=10;p.totalStardust+=10;
        }
        return {dirty:method==='POST',response:{status:200,data:{profile:p}}};
      }});
    return (key='/profile',method='GET')=>dispatch({pathname:'/api'+key},method,{Authorization:'Bearer session'});
  }
  return {start,stored:()=>disk};
}

test('legacy migration, lost commit reply, restart and a newer save on another phone',async()=>{
  const cloud=server(),a=device(cloud,26),b=device(cloud,0);
  const first=a.start(),second=b.start();
  assert.equal((await first()).data.profile.stardust,26);
  assert.equal((await second()).data.profile.stardust,26);
  cloud.dropNextReply();
  assert.equal((await first('/runs/one/finish','POST')).status,503);
  assert.ok(a.stored().cloudPending);
  assert.equal((await second('/runs/two/finish','POST')).data.profile.stardust,46);
  const restarted=a.start();
  assert.equal((await restarted('/runs/one/finish','POST')).data.profile.stardust,46);
  assert.ok(a.stored().runs['/api/runs/one/finish'].saved);
  assert.equal(a.stored().cloudPending,undefined);
});

test('a simultaneous update is recalculated from the newer revision',async()=>{
  const cloud=server();
  const other=device(cloud,26).start();
  await other();
  let conflict=true;
  const phone=device(cloud,0,async(method,data)=>{
    if(method==='PUT' && conflict){conflict=false;await other('/runs/other/finish','POST');}
    return cloud.call(method,data);
  }).start();
  await phone();
  assert.equal((await phone('/runs/mine/finish','POST')).data.profile.stardust,46);
  assert.equal((await other()).data.profile.stardust,46);
});

test('periodic checkpoints retain their active run without serializing saved history',async()=>{
  let copies=0,saved;
  const history={toJSON(){copies++;return {large:'past run'};}};
  const base={accounts:{},runs:{past:history,current:{cps:[]}}};
  const dispatch=progressDispatcher({load:()=>base,save:value=>{saved=value;},
    async localRoute(store,url){
      if(url.pathname.endsWith('/checkpoint')){
        store.runs.current.cps.push(300);return {response:{status:204}};
      }
      return {dirty:true,response:{status:200}};
    }});
  await dispatch({pathname:'/api/runs/current/checkpoint'},'POST',{},'{}');
  assert.equal(copies,0);assert.equal(saved,undefined);
  await dispatch({pathname:'/api/profile/prefs'},'PUT',{},'{}');
  assert.equal(copies,1);assert.deepEqual(saved.runs.current.cps,[300]);
});

test('a stalled native cloud read falls back to the existing save and releases the request',async t=>{
  const previous=globalThis.wx;
  t.after(()=>{globalThis.wx=previous;});
  t.mock.timers.enable({apis:['setTimeout']});
  let started,reply;
  const begun=new Promise(resolve=>{started=resolve;});
  globalThis.wx={cloud:{init(){},callContainer(){started();return new Promise(resolve=>{reply=resolve;});}}};
  const phone=device(null,26,callProgress),request=phone.start()();
  await begun;t.mock.timers.tick(8000);
  const result=await request;
  assert.equal(result.status,200);
  assert.equal(result.data.profile.stardust,26);
  assert.match(result.data.profile.cloudSaveError,/云存档读取超时/);
  reply({statusCode:200,data:{owner:'late',revision:1,progress:{stardust:99,stages:{forest:0}}}});
  await Promise.resolve();await Promise.resolve();
  assert.equal(phone.stored().accounts.a.profile.stardust,26,'Ignore a response after the request has timed out');
});

test('a stalled native cloud write rejects without claiming success',async t=>{
  const previous=globalThis.wx;
  t.after(()=>{globalThis.wx=previous;});
  t.mock.timers.enable({apis:['setTimeout']});
  let started;
  const begun=new Promise(resolve=>{started=resolve;});
  globalThis.wx={cloud:{init(){},callContainer(){started();return new Promise(()=>{});}}};
  const rejected=assert.rejects(callProgress('PUT',{}),/云存档保存超时/);
  await begun;t.mock.timers.tick(15000);await rejected;
});

test('cloud upgrades keep legacy slot counts without re-equipping shop heroes or sending unknown fields',async()=>{
  let version=0,remote,uploads=0;
  async function call(method,body){
    if(body?.progress && (method==='POST' || !version))
      assert.deepEqual(Object.keys(body.progress).sort(),['lab','stages','stardust','totalStardust']);
    if(method==='POST' && !remote)remote={owner:'account-owner',revision:1,progress:structuredClone(body.progress)};
    if(method==='PUT'){
      if(version===1){
        assert.ok(!('petSlots' in body.progress.growth));
        assert.ok(!('secondPet' in body.progress.growth));
      }
      assert.equal(body.revision,remote.revision);
      remote={...remote,revision:remote.revision+1,progress:structuredClone(body.progress)};uploads++;
    }
    return {...structuredClone(remote),...(version?{growthVersion:version}:{})};
  }
  function phone(profile){
    let disk={accounts:{a:{id:'a',token:'session',profile}},runs:{},nextRun:1};
    const dispatch=progressDispatcher({load:()=>structuredClone(disk),save:d=>disk=structuredClone(d),
      mutationID:()=>String(++sequence).padStart(32,'0'),call,localRoute});
    return async(path='/profile',body)=>{
      const ans=await dispatch(new URL('/api'+path,'https://game.local'),body?'POST':'GET',
        {Authorization:'Bearer session'},body&&JSON.stringify(body));
      assert.equal(ans.status,200,JSON.stringify(ans.data));return ans.data.profile;
    };
  }
  const original=newProfile('旧版云服务上的玩家');
  original.league=[4,16];original.biomes.forest=2;original.growth.crystals.middle=102;original.growth.pets=[107,92];
  original.growth.petSlots=2;
  const first=phone(original);
  await first();
  await first('/profile/growth',{id:'growth-promote',kind:'promote',hero:4,from:5,to:6,amount:100});
  const local=await first();
  assert.equal(local.growth.heroes[4].form,6);assert.equal(local.growth.crystals.middle,2);
  assert.deepEqual(local.growth.pets,[]);assert.equal(local.growth.equippedPet,null);assert.equal(remote.progress.growth,undefined);assert.equal(uploads,0);
  version=1;await first();await first();
  assert.equal(uploads,1);assert.equal(remote.progress.growth.equippedPet,null);
  const pair=await first();
  assert.equal(pair.growth.petSlots,2);assert.equal(pair.growth.secondPet,null);
  assert.equal(uploads,1);
  version=2;await first();await first();
  assert.equal(uploads,2);assert.equal(remote.progress.growth.secondPet,null);
  const second=phone(newProfile('新设备')),restored=await second();
  assert.deepEqual(restored.growth,pair.growth);assert.deepEqual(restored.league,[4,107]);
  assert.equal(restored.growth.petSlots,2);assert.equal(uploads,2);
});

test('retired wind progress and both free heroes survive cloud upgrades without new charges',async()=>{
  for(const initialVersion of [1,2,3,4]){
    let version=initialVersion;
    const g=newProfile('旧账号').growth;delete g.dijiangPurchased;delete g.zhenzhenPurchased;
    g.crystals={basic:55,middle:7,high:2};
    g.league=[4,16];g.heroes[4].form=4;g.heroes[16].form=59;
    let remote={owner:'shop-owner',revision:1,progress:{stardust:2026,totalStardust:2026,lab:{},stages:{forest:2},growth:g}};
    const call=async(method,body)=>{
      if(method==='PUT'){
        assert.equal(body.revision,remote.revision);
        assert.equal(body.progress.growth.league.includes(107),false);
        assert.equal(107 in body.progress.growth.heroes,false);
        assert.equal('dijiangPurchased' in body.progress.growth,version>=3);
        assert.deepEqual(body.progress.growth.crystals,version<4?{middle:7,high:2,basic:0}:{middle:7,high:2});
        remote={...remote,revision:remote.revision+1,progress:structuredClone(body.progress)};
      }
      return {...structuredClone(remote),growthVersion:version};
    };
    const phone=()=>{
      let disk={accounts:{a:{id:'a',token:'session',profile:newProfile('新设备')}},runs:{}};
      const dispatch=progressDispatcher({load:()=>disk,save:d=>disk=structuredClone(d),
        mutationID:()=>String(++sequence).padStart(32,'0'),call,localRoute});
      return async id=>{
        const url=new URL('/api/profile'+(id?'/growth':''),'https://game.local');
        const res=await dispatch(url,id?'POST':'GET',{Authorization:'Bearer session'},
          id&&JSON.stringify({id,kind:'recruit',hero:16}));
        assert.equal(res.status,200);return res.data.profile;
      };
    };
    const first=phone(),legacy=await first();
    assert.deepEqual(legacy.growth.crystals,{middle:7,high:2});
    assert.deepEqual(legacy.league,[4,107]);assert.equal(legacy.growth.heroes[4].form,5);
    assert.equal(legacy.stardust,2026);
    for(const saved of [await first(),await phone()(),await phone()()]){
      assert.deepEqual(saved.league,[4,107]);assert.equal(saved.stardust,2026);
      assert.equal(saved.growth.heroes[16].form,59);
      assert.deepEqual(saved.growth.crystals,{middle:7,high:2});
    }
    version=Math.max(3,initialVersion);
    assert.deepEqual((await phone()()).league,[4,107]);
    assert.equal(remote.progress.stardust,2026);
  }
});


test('the v6 host preserves paid local talent nodes across reload, retry and manual promotion',async()=>{
  const profile=newProfile('天赋存档');
  profile.tutorialStep='complete';profile.biomes.forest=1;profile.growth.crystals.middle=56;
  let disk={accounts:{a:{id:'a',token:'session',profile}},runs:{},nextRun:1};
  const cloud=server();
  const dispatch=progressDispatcher({load:()=>structuredClone(disk),save:d=>{disk=structuredClone(d);},localRoute,
    call:async(...args)=>({...await cloud.call(...args),growthVersion:6}),mutationID:()=>String(++sequence).padStart(32,'0')});
  const request=async body=>{
    const result=await dispatch(new URL('/api/profile'+(body?'/growth':''),'https://game.local'),body?'POST':'GET',
      {Authorization:'Bearer session'},body&&JSON.stringify(body));
    assert.equal(result.status,200,JSON.stringify(result.data));
    return result.data.profile;
  };
  await request();
  const batch={id:'talent-v6-batch',kind:'talent-batch',hero:4,section:1,nodes:[1,2,3,4,'spark',5,6]};
  for(const p of [await request(batch),await request(),await request(batch)]){
    assert.equal(p.growth.crystals.middle,0);
    assert.deepEqual(p.growth.heroes[4],{form:5,failures:0,talentStep:6,talentSpark:true});
  }
  await request({id:'talent-v6-promote',kind:'talent-promote',hero:4,from:5,to:6});
  assert.deepEqual((await request()).growth.heroes[4],{form:6,failures:0,talentStep:6,talentSpark:true});
});

test('golden egg pets stay on the original device with v5 and migrate once to v6',async()=>{
  let version=5;
  let remote={owner:'golden-egg',revision:1,progress:{stardust:200,totalStardust:200,stages:{forest:1},lab:{},
    growth:{...newProfile('云存档').growth,league:[4]}}};
  const call=async(method,body)=>{
    if(method==='PUT'){
      assert.equal(body.revision,remote.revision);
      if(version<6){
        assert.deepEqual(body.progress.growth.pets,[]);
        assert.equal(body.progress.growth.equippedPet,null);
      }
      remote={...remote,revision:remote.revision+1,progress:structuredClone(body.progress)};
    }
    return {...structuredClone(remote),growthVersion:version};
  };
  const phone=()=>{
    let disk={accounts:{a:{id:'a',token:'session',profile:newProfile('新存档')}},runs:{}};
    const dispatch=progressDispatcher({load:()=>disk,save:d=>disk=structuredClone(d),call,
      mutationID:()=>String(++sequence).padStart(32,'0'),
      async localRoute(draft,url,method){
        const p=draft.accounts.a.profile;
        if(method==='POST'){
          p.stardust+=1;p.totalStardust+=1;
          Object.assign(p.growth,{pets:[2001],equippedPet:2001});
          p.campPets={hatched:true,feed:3,levels:{2001:2}};
        }
        return {dirty:method==='POST',response:{status:200,data:{profile:p}}};
      }});
    return async(method='GET')=>{
      const res=await dispatch({pathname:'/api/profile'},method,{Authorization:'Bearer session'});
      assert.equal(res.status,200);assert.equal(res.data.profile.cloudSaveError,undefined);
      return res.data.profile;
    };
  };
  const first=phone(),second=phone();
  await first('POST');
  assert.deepEqual((await first()).growth.pets,[2001]);
  assert.deepEqual((await second()).growth.pets,[]);
  version=6;
  assert.equal((await first()).campPets.levels[2001],2);
  assert.deepEqual(remote.progress.growth.pets,[2001]);
  assert.equal((await second()).growth.equippedPet,2001);
  remote.progress.growth.pets=[];remote.progress.growth.equippedPet=null;remote.revision++;
  assert.deepEqual((await first()).growth.pets,[]);
});

test('震震 is free on every cloud version, across devices and after purchase-flag resets',async()=>{
  for(const initialVersion of [1,2,3,4,5]){
    let version=initialVersion;
    const growth=newProfile('旧存档').growth;
    delete growth.zhenzhenPurchased;
    Object.assign(growth,{league:[4],pets:[107,92,1001],equippedPet:107});
    let remote={owner:'oni-shop',revision:1,progress:{stardust:2600,totalStardust:2600,stages:{forest:1},lab:{},growth}};
    const call=async(method,body)=>{
      if(method==='PUT'){
        assert.equal(body.revision,remote.revision);
        const g=body.progress.growth;
        assert.equal('zhenzhenPurchased' in g,version>=5);
        assert.ok(!g.league.includes(107));assert.ok(!g.heroes[107]);
        assert.deepEqual(g.pets,[]);assert.equal(g.equippedPet,null);
        remote={...remote,revision:remote.revision+1,progress:structuredClone(body.progress)};
      }
      return {...structuredClone(remote),growthVersion:version};
    };
    const phone=()=>{
      let disk={accounts:{a:{id:'a',token:'session',profile:newProfile('新设备')}},runs:{}};
      const dispatch=progressDispatcher({load:()=>disk,save:d=>disk=structuredClone(d),call,localRoute,
        mutationID:()=>String(++sequence).padStart(32,'0')});
      return async id=>{
        const res=await dispatch(new URL('/api/profile'+(id?'/growth':''),'https://game.local'),id?'POST':'GET',
          {Authorization:'Bearer session'},id&&JSON.stringify({id,kind:'recruit',hero:107}));
        assert.equal(res.status,200,JSON.stringify(res.data));return res.data.profile;
      };
    };
    const first=phone();
    assert.deepEqual((await first()).league,[4,107]);
    for(const profile of [await first(),await first(),await phone()()]){
      assert.deepEqual(profile.league,[4,107]);assert.equal(profile.stardust,2600);
    }
    version=5;
    const second=phone();
    const restored=await second();
    assert.deepEqual(restored.league,[4,107]);assert.equal(restored.stardust,2600);
    remote.progress.growth.zhenzhenPurchased=false;
    remote.revision++;
    assert.deepEqual((await first()).league,[4,107],'free heroes never depend on an old purchase flag');
  }
});
