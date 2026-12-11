import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as nativeFs from 'node:fs';
import {localRoute} from '../local/game-routes.mjs';
import {readStore,writeStore} from '../../platform/store.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {roster,biomes,events,heldItems,laboratory,shop,vitamins} from '../src/data/catalogs.js';
import {Jn as itemInPool} from '../src/data/config.js';
import {createProfile} from '../src/data/progression.js';
import {settleRun,applyAction} from '../local/progression.mjs';
import {constrainLiteProfile} from '../src/data/lite-rules.js';

test('a new profile can roll every configured official item without a research purchase',()=>{
 const profile=createProfile('test');
 assert.equal(heldItems.length,19);
 assert.equal(vitamins.length,22);
 assert.ok(!vitamins.some(v=>['poke-radar','carbos','x-defense','escape-rope'].includes(v.key)));
 for(const item of heldItems)assert.ok(itemInPool(profile,item.key),item.key);
 for(const key of ['leftovers','fairy-feather','water-stone','air-balloon','old-rod','thunder-stone','fire-stone','ice-stone','leaf-stone','smoke-ball','revive','max-revive','honey'])assert.equal(itemInPool(profile,key),false);
 for(const key of ['star-piece','lucky-punch'])assert.ok(itemInPool(profile,key));
 profile.itemsOff.push('star-piece','old-rod','honey');
 constrainLiteProfile(profile);
 assert.deepEqual(profile.itemsOff,['star-piece']);
 assert.equal(itemInPool(profile,'star-piece'),false);
 assert.ok(itemInPool(profile,'lucky-punch'));
});

test('retired sodas are absent from purchases and are removed from existing inventories',()=>{
 const profile=createProfile('returning');
 profile.lab.revive=1;
 profile.itemsOwned=['stick','revive','max-revive'];
 profile.itemsOff=['revive','max-revive','stick'];
 profile.bag={revive:2,'max-revive':1,'rare-candy':3};
 constrainLiteProfile(profile);
 assert.deepEqual(profile.bag,{'rare-candy':3});
 assert.deepEqual(profile.itemsOwned,['stick']);
 assert.deepEqual(profile.itemsOff,['stick']);
 assert.ok(!laboratory.some(perk=>perk.id==='revive'));
 for(const key of ['revive','max-revive']){
   assert.equal(itemInPool(profile,key),false);
   assert.ok(!shop.some(item=>item.key===key));
 }
});

test('both forest summoning points and the sanctuary use the same final boss',()=>{
 assert.deepEqual(roster.map(p=>p.id),[4,107]);
 assert.deepEqual(biomes.map(b=>b.id),['forest']);
 assert.equal(events.length,0);
 assert.deepEqual(biomes[0].guardians,[[149],[149]]);
 assert.deepEqual(biomes[0].sanctuary.legendaries,[149]);
 assert.equal(biomes[0].zones.length,2);
 for(const p of roster)assert.equal(p.kit.length,p.id===107?0:4);
});
test('settlement preserves enemy research and evolution, excludes removed captures and maps',()=>{
 const p=constrainLiteProfile({...createProfile('test'),firstJourneyPlayed:true});
 const result={species:16,biome:'forest',mode:'standard',tier:0,survival:true,stage:6,bosses:1,splits:[30,60,90,135,180,600],
   victory:true,kills:100,time:600,level:45,progress:{league:[10,25,132,16],shinies:[25,132,4],classics:[10,132,16],forms:[59,150],seen:[25,151],research:{25:10}}};
 const dust=settleRun(p,result);
 assert.ok(dust>0);assert.deepEqual(p.league,[4,107]);assert.deepEqual(p.unlocked,[4,107]);
 assert.deepEqual(p.shinies,[4]);assert.deepEqual(p.classics,[]);assert.deepEqual(p.forms,[59]);
 assert.equal(p.research[25],10);assert.ok(p.seen.includes(151));assert.deepEqual(p.biomes,{forest:1});
 const before=p.stardust;assert.equal(applyAction(p,{k:'lab',id:'reroll',lv:99}),false);assert.equal(p.stardust,before);
});
test('manual quits earn zero dust before 30 seconds and normal rewards from 30 seconds',()=>{
 const cases=[
   {time:0,how:'quit',dust:0}, {time:29.999,how:'quit',dust:0},
   {time:30,how:'quit',dust:5}, {time:30.01,how:'quit',dust:5},
   {time:10,how:'died',dust:5}, {time:10,how:'won',dust:130},
 ];
 for(const {time,how,dust} of cases){
   const p=constrainLiteProfile(createProfile('test'));
   p.stardust=12;p.totalStardust=20;
   const result={species:4,biome:'forest',mode:'standard',tier:2,stage:1,kills:200,time,level:2,victory:how==='won',end:{how}};
   assert.equal(settleRun(p,result),dust);
   assert.deepEqual([p.stardust,p.totalStardust,p.counters.runs,p.counters.kills],[12+dust,20+dust,1,200]);
 }
});
test('WeChat local routes reject removed content and restore persisted progress',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'pokebonk-lite-test-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const previous=globalThis.wx;
 globalThis.wx={env:{USER_DATA_PATH:dir},getFileSystemManager:()=>nativeFs};
 t.after(()=>{if(previous===undefined)delete globalThis.wx;else globalThis.wx=previous;});
 let token;
 const call=async(route,data,status=200)=>{
   const draft=readStore();
   const {response,dirty}=await localRoute(draft,new URL('/api'+route,'https://minigame.local'),
     data===undefined?'GET':'POST',{Authorization:token?'Bearer '+token:''},JSON.stringify(data));
   if(dirty)writeStore(draft);
   assert.equal(response.status,status,route);
   return response.data;
 };
  token=(await call('/auth/guest',{})).token;
  assert.deepEqual((await call('/profile')).profile.league,[107]);await call('/profile/starter',{id:4},409);await call('/profile/starter',{id:107});
  const first={species:107,biome:'forest',tier:0,mode:'standard',survival:true};
  const tutorial=await call('/runs',first);
  const gift=await call('/runs/'+tutorial.id+'/finish',{result:{...first,tutorial:true,stage:1,splits:[],time:3,kills:1,level:1,victory:false,end:{how:'died'}}});
  assert.deepEqual(gift.profile.league,[4,107]);assert.deepEqual(gift.profile.biomes,{forest:0});
  assert.deepEqual(await call('/coop/access'),{show:false,play:false});
  for(const route of ['/coop/rooms','/clans/board','/events/halloween26','/seasons/awards'])await call(route,undefined,404);
  const base={species:4,biome:'forest',tier:0,mode:'standard',survival:true};
  for(const overrides of [{species:25},{species:132},{biome:'desert'},{mode:'endless'},{mode:'tower'},{mode:'single-stage',tier:1},{party:'abc'}])await call('/runs',{...base,...overrides},400);
  const run=await call('/runs',base);
  const result={...base,stage:6,bosses:1,splits:[30,60,90,135,180,600],kills:100,time:600,level:30,victory:true,progress:{league:[25],shinies:[16],research:{25:5},seen:[25]}};
  await call('/runs/'+run.id+'/finish',{result:{...result,species:16}},400);
  const one=await call('/runs/'+run.id+'/finish',{result});const two=await call('/runs/'+run.id+'/finish',{result});
  assert.equal(two.profile.counters.runs,2);assert.equal(two.profile.stardust,one.profile.stardust);assert.deepEqual(two.profile.league,[4,107]);assert.deepEqual(two.profile.biomes,{forest:1});
  await call('/runs',{...base,species:16},400);
  await call('/runs',{...base,mode:'single-stage'},400);
  await call('/runs',{...base,species:132},400);
  const saved=(await call('/profile')).profile;
  assert.equal(saved.research[25],5);assert.equal(saved.stardust,one.profile.stardust);
  assert.equal(saved.times['forest-survival-0'].time,600);assert.equal(saved.counters.runs,2);
  assert.deepEqual(saved.league,[4,107]);assert.deepEqual(saved.shinies,[],'removed heroes cannot be newly unlocked through a run result');
});

test('best-time records retain the client object schema and fastest splits',()=>{
 const p=constrainLiteProfile(createProfile('timing'));
 p.times['forest-0']=700;constrainLiteProfile(p);
 assert.deepEqual(p.times['forest-0'],{time:700,splits:[]});
 const r={species:4,biome:'forest',mode:'standard',tier:0,stage:4,victory:true,kills:100,time:600,splits:[100,250,400,600],level:30};
 settleRun(p,r);assert.equal(p.times['forest-0'].time,600);assert.deepEqual(p.times['forest-0'].splits,r.splits);
 settleRun(p,{...r,time:800,splits:[200,400,600,800]});assert.equal(p.times['forest-0'].time,600);assert.deepEqual(p.times['forest-0'].splits,r.splits);
});
test('retired sanctuary GLBs are absent from the source assets',async()=>{
 for(const name of ['sanct_pillar','sanct_gate','shrine']){
  await assert.rejects(fs.access(new URL('../../resources/public/assets/models/'+name+'.glb',import.meta.url)),{code:'ENOENT'});
 }
});
