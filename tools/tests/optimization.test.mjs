import test from 'node:test';
import assert from 'node:assert/strict';
import {CrowdGrid} from '../../source/src/performance/crowd-grid.js';
import {updateCrowdBudget,compactDistantEnemies} from '../../source/src/performance/crowd-budget.js';
import {ParticleBudget,accumulateDamage,flushDamage,applyCrowdEffects} from '../../source/src/performance/effect-budget.js';
import {createMutationTargets} from '../../platform/mutation-targets.mjs';
import {parseHTML} from 'linkedom/worker';
import {crowdStep,separationBudget} from '../../source/src/performance/crowd-cadence.js';
import {performanceProfiles} from '../../source/src/performance/performance-profile.js';
import {createActorTypeLookup} from '../../source/src/actors/actor-types.js';
import {createGlyphBatches} from '../../source/src/actors/glyph-batches.js';
import {ordinaryLimit,runOrdinaryLimit,allowOrdinarySpawn,countOrdinary,naturalCreditRate} from '../../source/src/performance/spawn-budget.js';
import {SINGLE_STAGE,zoneDuration,zoneClockLabel,isSoloNormalOpening,normalOpeningWaves} from '../../source/src/data/lite-rules.js';
import {bossSummonUnlockSeconds} from '../../source/src/data/active-content.js';
import {BattleRun} from '../../source/src/combat/run.js';
import {Av as EnemyDirector} from '../../source/src/combat/enemies.js';
import {EnemyPopulation,R} from '../../source/src/combat/enemy-population.js';
import {performanceProfile} from '../../source/src/performance/performance-profile.js';
import {readDevice} from '../../platform/device.mjs';

test('ordinary waves grow to each mode ceiling, include event and elite spawns, and leave boss slots available',()=>{
  for(const [mode,stage,ceiling] of [[SINGLE_STAGE,1,120],['standard',1,120],['standard',2,200],['classic',1,120],['classic',2,200]]){
    const seconds=120;
    assert.equal(zoneDuration(mode),seconds);
    assert.equal(zoneClockLabel({mode,stageTime:.05}),'02:00');
    assert.equal(zoneClockLabel({mode,stageTime:seconds+1}),'00:00');
    let previous=0;
    for(let second=0;second<=seconds+60;second++){
      const limit=ordinaryLimit(second,stage,mode);
      assert.ok(limit>=previous && limit<=ceiling);previous=limit;
    }
    assert.ok(ordinaryLimit(0,stage,mode)<ceiling);
    assert.equal(ordinaryLimit(seconds,stage,mode),ceiling);
  }
  const enemies={n:201,count:201,alive:new Uint8Array(201).fill(1),flags:new Uint32Array(201),dying:new Float32Array(201)};
  enemies.flags[200]=4;
  const run={stage:2,stageTime:600,enemyCap:200,enemies};
  assert.equal(countOrdinary(enemies),200);
  for(const flags of [0,1,512,1024])assert.equal(allowOrdinarySpawn(run,flags),false);
  for(const flags of [2,4,128,4096,8192])assert.equal(allowOrdinarySpawn(run,flags),true);
  enemies.alive[0]=0;enemies.count--;assert.equal(allowOrdinarySpawn(run),true);
  run.stageTime=40;assert.equal(allowOrdinarySpawn(run),false);
  run.stageTime=600;run.enemyCap=60;assert.equal(allowOrdinarySpawn(run),false);
});

test('short zones halve the opening density and gradually recover the existing curve',()=>{
  assert.deepEqual([0,10,15,20,60,120].map(t=>ordinaryLimit(t,1,SINGLE_STAGE)),[7,14,26,40,108,120]);
  for(const stage of [1,2]){
    assert.deepEqual([0,10,15,20,50,100].map(t=>ordinaryLimit(t,stage,'standard')),[7,16,28,44,90,stage===1?120:200]);
    const originalPeak=6+(stage===1?3.2:2.4);
    assert.equal(naturalCreditRate(2,0,stage),originalPeak*.5);
    assert.equal(naturalCreditRate(2,10,stage),originalPeak*.5);
    assert.equal(naturalCreditRate(2,15,stage),originalPeak*.75);
    assert.equal(naturalCreditRate(2,30,stage),6);
  }
  assert.deepEqual([0,60,300,600].map(t=>ordinaryLimit(t,1,'endless')),[5,25,90,200]);
  assert.equal(naturalCreditRate(2,0,1,'endless'),1.65);
});

test('the team shares the stage population budget through late waves',()=>{
  for(const size of [2,3])for(const stageTime of [0,60,300,600,1800]){
    const total=Array.from({length:size},(_,budgetRank)=>
      runOrdinaryLimit({stage:1,stageTime,coop:{size,budgetRank}})).reduce((a,b)=>a+b);
    assert.equal(total,ordinaryLimit(stageTime));
  }
});

test('single-stage boosts both first horde variants and midgame refills until the last sixth',()=>{
  for(const kind of ['swarm','stampede']){
    const waves=normalOpeningWaves(SINGLE_STAGE,kind,true);
    assert.deepEqual(waves.filter(w=>w.sizeScale!==1),[{t:47,kind,sizeScale:1.5}]);
    assert.ok(normalOpeningWaves('standard',kind,true).every(w=>w.sizeScale===1));
  }
  const baseRate=naturalCreditRate(12,46,1,SINGLE_STAGE);
  for(const [seconds,scale,limit] of [[46.99,1,70],[47,1.2,84],[60,1.2,108],[99.99,1.2,120],[100,1,120],[120,1,120]]){
    assert.equal(naturalCreditRate(12,seconds,1,SINGLE_STAGE),baseRate*scale);
    assert.equal(ordinaryLimit(seconds,1,SINGLE_STAGE),limit);
  }
  const run={stage:1,tier:0,stageTime:47,mode:SINGLE_STAGE,enemyCap:200};
  assert.equal(runOrdinaryLimit(run,30),114);
  run.enemyCap=90;
  assert.equal(runOrdinaryLimit(run,30),90);
  assert.equal(runOrdinaryLimit({...run,stageTime:120,enemyCap:300},30),120);
});

test('normal solo first zones space strong encounters and ease the multi-zone refill',()=>{
  const first={stage:1,tier:0,mode:'standard',stageTime:80};
  assert.equal(isSoloNormalOpening(first),true);
  assert.equal(runOrdinaryLimit(first),120);
  for(const tier of [1,2]){
    assert.equal(isSoloNormalOpening({...first,tier}),true);
    assert.equal(runOrdinaryLimit({...first,tier}),runOrdinaryLimit(first));
  }
  for(const change of [{stage:2},{coop:{size:1,budgetRank:0}}]){
    const other={...first,...change};
    assert.equal(isSoloNormalOpening(other),false);
    assert.equal(runOrdinaryLimit(other),other.stage===2?160:120);
  }
  for(const mode of ['standard',SINGLE_STAGE]){
    for(const honey of [false,true]){
      const waves=normalOpeningWaves(mode,'stampede',honey);
      assert.equal(waves.filter(w=>w.kind==='stampede').length,1);
      const times=[...waves.map(w=>w.t),zoneDuration(mode)];
      assert.ok(times.slice(1).every((t,i)=>(t-times[i])*3>=25-1e-9));
      const timed=waves.filter(w=>['alpha','totem','summoner'].includes(w.kind)).map(w=>Math.round(w.t*3));
      const original=mode===SINGLE_STAGE ? [90,170,198,254] : [75,150,200];
      assert.deepEqual(timed,honey?[original[0]-25,...original]:original);
    }
  }
  assert.deepEqual([40,60,80,100].map(stageTime=>runOrdinaryLimit({...first,stageTime})),[72,98,120,120]);
  for(const [time,factor] of [[40,1],[60,.9],[80,.8],[100,.8]]){
    assert.equal(naturalCreditRate(10,time,1,'standard',true),30*factor);
    assert.equal(naturalCreditRate(10,time,1,SINGLE_STAGE,true),naturalCreditRate(10,time,1,SINGLE_STAGE));
  }
});

test('guardian fights stop the countdown and survival starts at the kill, including early summons',()=>{
  const run={mode:SINGLE_STAGE,biome:{id:'forest'},stage:1,stageTime:0};
  assert.equal(bossSummonUnlockSeconds(run),100);
  assert.equal(bossSummonUnlockSeconds({...run,stage:2}),60);
  assert.equal(bossSummonUnlockSeconds({...run,stage:4,terrain:{bossSite:{}}}),0);
  run.bossSpawned=true;run.stageTime=100;
  assert.equal(zoneClockLabel(run),'00:00');
  run.stageTime=135;
  assert.equal(zoneClockLabel(run),'00:00');
  run.stageCleared=true;run.bossWave={spawnedAt:100,ordinaryCount:17,clearedAt:135};
  assert.equal(zoneClockLabel(run),'+00:00');
  run.stageTime=200.9;
  assert.equal(zoneClockLabel(run),'+01:05');
  assert.equal(runOrdinaryLimit(run,30),200);
  assert.equal(runOrdinaryLimit({...run,coop:{size:2,budgetRank:1}}),100);
});

test('only a successful guardian spawn freezes wave time and consumes the summon',()=>{
  let attempts=0;
  const run={stage:1,stageTime:120,stageBossSpecies:149,biome:{id:'forest'},audio:{},
    terrain:{randomPoint:()=>({x:0,z:0})},boss:{spawn:()=>++attempts===1?-1:0}};
  const spawn=()=>BattleRun.prototype.spawnBoss.call(run,0,0,'auto');
  assert.equal(spawn(),false);assert.ok(!run.bossSpawned&&!run.bossWave);
  assert.equal(spawn(),true);assert.equal(spawn(),false);
  assert.deepEqual(run.bossWave,{spawnedAt:120,clearedAt:null});
  assert.equal(attempts,2);
});

test('a queued guardian keeps the first trigger and retries placement after the last upgrade',()=>{
  const altar={used:false},attempts=[];
  const run={
    state:'play',pendingLevels:1,evoHold:0,ult:{},interactables:{dim:node=>assert.equal(node,altar)},
    spawnBoss(...args){attempts.push(args);return attempts.length===2;},
  };
  const request=BattleRun.prototype.requestBossSummon.bind(run),start=BattleRun.prototype.startPendingBoss.bind(run);
  assert.ok(request(3,8,'manual',{altar}));
  assert.equal(request(2,9,'auto'),false);
  start();run.state='modal';start();
  run.pendingLevels=0;run.state='play';run.evoHold=.1;start();
  assert.equal(attempts.length,0);
  run.evoHold=0;start();
  assert.ok(run.pendingBossSummon);assert.equal(altar.used,false);
  start();start();
  assert.deepEqual(attempts,[[3,8,'manual',false],[3,8,'manual',false]]);
  assert.equal(altar.used,true);assert.equal(run.pendingBossSummon,null);
});

test('cleared zones reach 120 at ten seconds and add 30 per ten seconds up to 200 across the team',()=>{
  for(const mode of [SINGLE_STAGE,'standard','classic'])for(const size of [1,2,3,4]){
    for(const [elapsed,target] of [[0,0],[.25,3],[1,12],[5,60],[9.99,119],[10,120],[19.99,120],[20,150],[29.99,150],[30,180],[39.99,180],[40,200],[90,200]]){
      const limits=Array.from({length:size},(_,budgetRank)=>runOrdinaryLimit({mode,stage:1,stageTime:20+elapsed,
        stageCleared:true,bossWave:{spawnedAt:1,clearedAt:20,ordinaryCount:1},coop:size===1?null:{size,budgetRank}},40));
      assert.equal(limits.reduce((sum,limit)=>sum+limit),target);
      assert.ok(Math.max(...limits)-Math.min(...limits)<=1);
    }
  }
  const enemies={n:150,count:150,alive:new Uint8Array(150).fill(1),flags:new Uint32Array(150),dying:new Float32Array(150)};
  const run={stageTime:42,bossWave:{clearedAt:20},enemies};
  enemies.flags[0]=R.Summoner;
  assert.equal(allowOrdinarySpawn(run),false);
  enemies.dying[1]=.35;
  assert.equal(allowOrdinarySpawn(run),true);
  enemies.dying[1]=0;enemies.flags[1]=R.Object;
  assert.equal(allowOrdinarySpawn(run),true);
  const director=Object.assign(Object.create(EnemyDirector.prototype),{run});
  assert.equal(director.postBossAllowance(),4);
  director.postBossSpawnsLeft=0;
  assert.equal(director.postBossAllowance(),0);
  run.stageTime+=30;
  assert.equal(director.postBossAllowance(),4);
});

test('a scheduled encounter at capacity replaces a distant ordinary enemy and preserves the current target',()=>{
  const enemies=Object.assign(Object.create(EnemyPopulation.prototype),{
    run:{player:{pos:{x:5,z:0}},lockTarget:4},firstAlive:0,n:7,alive:[1,1,1,1,1,1,1],
    flags:[0,0,R.Boss,R.Remote,0,R.Elite,0],dying:[0,0,0,0,0,0,.1],x:[4,30,99,95,92,38,90],z:[0,0,0,0,0,0,0],
    free:[],count:6,mass:6,wt:Array(7).fill(1),
  });
  assert.equal(enemies.retireFarthestOrdinary(),true);
  assert.deepEqual(enemies.free,[5]);assert.equal(enemies.count,5);
});

test('cleared single-stage deaths win, other solo deaths wait for a revive decision',()=>{
  for(const [mode,stageCleared,won] of [[SINGLE_STAGE,true,true],[SINGLE_STAGE,false,false],['standard',true,false],['standard',false,false]]){
    const results=[],run={mode,stageCleared,stage:1,player:{dead:true},audio:{defeat(){}},offerRevive:BattleRun.prototype.offerRevive,
      later:(_delay,fn)=>fn(),finish:win=>results.push(win),ui:{showRevive:r=>results.push(r.state)}};
    BattleRun.prototype.onPlayerDeath.call(run);
    assert.deepEqual(results,[won?true:'modal']);
    if(!won)assert.equal(run.timeScale,1);
  }
});

test('Android bounds scene resolution and shadow size within the player-selected preset',()=>{
  assert.deepEqual(readDevice({getDeviceInfo:()=>({platform:'iOS'})}),{platform:'ios'});
  assert.deepEqual(readDevice({getDeviceInfo(){throw Error();},getSystemInfoSync:()=>({platform:'ios'})}),{platform:'ios'});
  assert.deepEqual(readDevice({}),{platform:''});
  for(const platform of ['ios','android','devtools'])for(const quality of ['low','medium','high']){
    const settings={quality},profile=performanceProfile(settings,{platform});
    const preset=performanceProfiles[quality];
    if(platform==='android' && quality!=='low'){
      const {pixelBudget,maxPixelRatio,workshopShadowSize,fireImpactBudget,...visuals}=profile;
      assert.equal(fireImpactBudget,quality==='high'?8:6);
      assert.equal(maxPixelRatio,quality==='high'?2:1.5);
      assert.ok(pixelBudget<preset.pixelBudget && workshopShadowSize<preset.workshopShadowSize);
      assert.deepEqual({...visuals,pixelBudget:preset.pixelBudget,maxPixelRatio:preset.maxPixelRatio,workshopShadowSize:preset.workshopShadowSize},preset);
    }else assert.equal(profile,preset);
    assert.equal(profile.dynamicResolution,false);assert.equal(profile.lockVisualQuality,true);
    assert.equal(settings.quality,quality);
    settings.batterySaver=true;assert.equal(performanceProfile(settings,{platform}),profile);
    delete settings.batterySaver;assert.equal(performanceProfile(settings,{platform}),profile);
  }
});

test('multi-second stalls do not alter any selected preset or its crowd limit',()=>{
  for(const performance of Object.values(performanceProfiles)){
    const run={performance,state:'play',timeScale:1,fpsCap:60,enemies:{count:200,n:0},liveCap:200,liveMax:200,liveMin:60};
    for(let t=0;t<30000;t+=2200)updateCrowdBudget(run,t);
    assert.equal(run.liveCap,200);assert.equal(run.crowdSample,null);
  }
});

test('crowd size never reduces preset particle, text or ground budgets',()=>{
  const vfx={add:{n:2400},norm:{n:1600},text:{items:Array(160).fill(1)},particleBudget:{},rings:{n:200},ground:{n:250},projectiles:{n:400}};
  applyCrowdEffects(vfx,performanceProfiles.high,600);
  assert.deepEqual([vfx.add.n,vfx.norm.n,vfx.text.items.length,vfx.particleBudget.limit],[2400,1600,160,24]);
  assert.deepEqual([vfx.rings.n,vfx.ground.n,vfx.projectiles.n],[200,250,400]);
  applyCrowdEffects(vfx,performanceProfiles.high,100);
  assert.deepEqual([vfx.add.limit,vfx.norm.limit,vfx.text.limit],[3000,1800,160]);
  applyCrowdEffects(vfx,performanceProfiles.medium,600);
  assert.deepEqual([vfx.add.limit,vfx.norm.limit,vfx.text.limit],[800,440,60]);
  applyCrowdEffects(vfx,performanceProfiles.low,1000);
  assert.deepEqual([vfx.add.limit,vfx.norm.limit,vfx.text.limit],[320,180,24]);
});

test('cached actor types follow changing type pairs and reused slots without mutable shared results',()=>{
  const types=['fire','water','grass'],lookup=createActorTypeLookup(types);
  const slots=[[1,0],[2,3],[0,0],[0,2],[1,1]];
  for(let turn=0;turn<6;turn++)for(const pair of slots){
    const expected=pair.filter(Boolean).map(i=>types[i-1]),first=lookup(...pair);
    assert.deepEqual(first,expected);assert.equal(lookup(...pair),first);
    assert.throws(()=>first.push('ghost'),TypeError);
  }
  assert.notEqual(lookup(1,2),lookup(2,1));
});

test('shared glyph buffers survive growth mid-frame, reset between frames and outlive trimmed members',()=>{
  class Attr{constructor(array,itemSize){this.array=array;this.itemSize=itemSize;}setUsage(u){this.usage=u;return this;}clearUpdateRanges(){}addUpdateRange(s,n){this.range=[s,n];}}
  class Geometry{clone(){return new Geometry();}setAttribute(){}dispose(){}}
  class Material{uniforms={};clone(){return new Material();}dispose(){}}
  class Mesh{constructor(geometry,material){this.geometry=geometry;this.material=material;}dispose(){}}
  const scene={children:new Set(),add(m){this.children.add(m);m.parent=this;},remove(m){this.children.delete(m);m.parent=null;}};
  const make=()=>{const material=new Material(),s={material,mesh:new Mesh(new Geometry(),material),dispose(){this.mesh.geometry.dispose();}};for(const [f,n] of [['aPos',3],['aSize',2],['aUV',4],['aFx',4],['aTint',4],['aLook',2]])s[f]=new Attr(new Float32Array(n),n);scene.add(s.mesh);return s;};
  const batches=createGlyphBatches({scene}),a=make(),b=make();batches.add(a,'page');batches.add(b,'page');
  assert.equal(a.zxGroup,b.zxGroup);assert.equal(scene.children.size,1);
  const g=a.zxGroup;batches.begin();
  for(let n=0;n<1300;n++){const i=g.reserve();g.aPos.array[i*3]=n;g.aFx.array[i*4]=n/2;}
  batches.flush();assert.equal(g.mesh.count,1300);assert.equal(g.capacity,2048);
  for(let n=0;n<1300;n++){assert.equal(g.aPos.array[n*3],n);assert.equal(g.aFx.array[n*4],n/2);}
  assert.deepEqual(g.aPos.range,[0,3900]);
  a.dispose();assert.equal(scene.children.size,1);
  batches.begin();const i=b.zxGroup.reserve();g.aPos.array[i*3]=-7;batches.flush();assert.equal(g.mesh.count,1);assert.equal(g.aPos.array[0],-7);
  batches.begin();batches.flush();assert.equal(g.mesh.visible,false);
  b.dispose();assert.equal(scene.children.size,0);batches.clear();
});

test('high quality never reduces enemy density at sustained low FPS',()=>{
  const run={performance:performanceProfiles.high,state:'play',timeScale:1,fpsCap:60,enemies:{count:420,n:0},liveCap:420,liveMax:420,liveMin:120};
  for(let t=0;t<30000;t+=100)updateCrowdBudget(run,t);
  assert.equal(run.liveCap,420);assert.equal(run.crowdSample,null);
});

test('crowd cadence keeps contact immediate and accounts for every elapsed simulation step',()=>{
  for(const profile of Object.values(performanceProfiles)){
    assert.equal(crowdStep(35,.6,1000,profile),1);
    assert.equal(crowdStep(48,4,1000,profile),1);
    assert.equal(crowdStep(100,.6,179,profile),1);
    assert.equal(crowdStep(100,.6,180,profile),2);
    assert.equal(crowdStep(100,.6,360,profile),3);
    for(const distance of [4,10,18,30])for(const fps of [30,60]){
      let pending=0,simulated=0;const step=crowdStep(distance*distance,.6,600,profile);
      for(let frame=1;frame<=fps*5;frame++){
        pending+=1/fps;
        if(frame%step!==0&&pending<.08&&step>1)continue;
        simulated+=pending;pending=0;
      }
      assert.ok(Math.abs(simulated+pending-5)<1e-10);
      assert.ok(pending<.08);
    }
    assert.equal(separationBudget(120,profile.enemySeparation),40);
    assert.equal(separationBudget(200,profile.enemySeparation),24);
    assert.ok(separationBudget(600,profile.enemySeparation)<=24);
    assert.equal(separationBudget(50,profile.enemySeparation),profile.enemySeparation);
  }
});

test('direct hit queries match the former two-pass query with live movement, large bodies, deaths and slot reuse',()=>{
  const count=1000,grid=new CrowdGrid(count),e={n:count};
  for(const key of ['x','z','radius','alive','dying'])e[key]=new Float32Array(count);
  let seed=721;const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let round=0;round<5;round++){
    for(let id=0;id<count;id++){e.x[id]=(random()-.5)*430;e.z[id]=(random()-.5)*430;e.radius[id]=.45+random()*3.55;e.alive[id]=random()>.2;e.dying[id]=random()<.1?.2:0;}
    grid.build(count,e.x,e.z,e.alive,e.radius,e.dying);
    // The index is a snapshot, but hits must read current actor positions/state.
    for(let id=0;id<count;id++){e.x[id]+=random()-.5;e.z[id]+=random()-.5;if(id%17===0)e.alive[id]=0;}
    for(let query=0;query<200;query++){
      const x=(random()-.5)*450,z=(random()-.5)*450,r=random()*50,out=[];
      const n=grid.query(x,z,r+4),expected=[...grid.result.slice(0,n)].filter(id=>e.alive[id]&&e.dying[id]<=0&&(e.x[id]-x)**2+(e.z[id]-z)**2<=(r+e.radius[id])**2);
      assert.deepEqual(grid.within(x,z,r,e,out),expected);
      const saved=[...out];grid.within(0,0,400,e,[]);assert.deepEqual(out,saved,'Nested queries must not overwrite outer targets');
    }
  }
});

test('native mutation targets follow text replacement and removals, including hidden HUD nodes',()=>{
  const {document,MutationObserver}=parseHTML('<html><body><section><div id="tile"><b>1</b></div><div data-ui-hidden="true"><i>old</i></div></section></body></html>');
  const target=createMutationTargets(document.documentElement),observer=new MutationObserver(()=>{});
  observer.observe(document.documentElement,{subtree:true,childList:true});
  const tile=document.querySelector('#tile'),label=tile.firstChild,hidden=document.querySelector('i');
  label.textContent='100';assert.ok(observer.takeRecords().every(record=>target(record)===label));
  hidden.textContent='new';assert.ok(observer.takeRecords().every(record=>target(record)===hidden));
  label.remove();assert.ok(observer.takeRecords().every(record=>target(record)===tile));
  const parent=tile.parentNode;tile.remove();assert.ok(observer.takeRecords().every(record=>target(record)===parent));
  observer.disconnect();
});

test('occupied grid queries preserve every actor and ordering across movement, death and map edges',()=>{
  const grid=new CrowdGrid(600),x=new Float32Array(600),z=x.slice(),r=x.slice().fill(.6),dying=x.slice(),alive=new Uint8Array(600);
  for(let phase=0;phase<5;phase++){
    for(let i=0;i<600;i++){
      x[i]=phase===0?Math.sin(i)*8:phase===1?Math.sin(i)*250:100+Math.sin(i)*5;
      z[i]=phase===0?Math.cos(i)*8:phase===1?Math.cos(i)*250:-100+Math.cos(i)*5;
      alive[i]=phase===4?0:+(i%7!==phase);dying[i]=i%11===0?1:0;
    }
    grid.build(600,x,z,alive,r,dying);
    if(phase===0)assert.ok(grid.buildCells<100);
    if(phase===4)assert.equal(grid.buildCells,0);
    for(const [cx,cz,reach] of [[0,0,400],[0,0,20],[100,-100,7],[-210,210,25],[900,900,1]]){
      const left=Math.max(0,Math.floor((cx-reach+210)/3)+1),right=Math.min(141,Math.floor((cx+reach+210)/3)+1);
      const top=Math.max(0,Math.floor((cz-reach+210)/3)+1),bottom=Math.min(141,Math.floor((cz+reach+210)/3)+1);
      const expected=[];
      for(let i=0;i<600;i++)if(alive[i]){const key=grid.key(x[i],z[i]),col=key%142,row=Math.floor(key/142);if(col>=left&&col<=right&&row>=top&&row<=bottom)expected.push(i);}
      expected.sort((a,b)=>grid.key(x[a],z[a])-grid.key(x[b],z[b])||a-b);
      assert.deepEqual([...grid.result.slice(0,grid.query(cx,cz,reach))],expected);
    }
  }
});

test('crowd governor reacts below 500 entities using real time, recovers slowly and respects 30 FPS',()=>{
  const run={state:'play',timeScale:1,fpsCap:60,enemies:{count:100,n:0},player:{pos:{x:0,z:0}},liveCap:180,liveMax:180,liveMin:60};
  for(let t=0;t<=4100;t+=50)updateCrowdBudget(run,t);
  assert.equal(run.crowdFps,20);assert.equal(run.liveCap,60);
  run.enemies.count=50;
  for(let t=4150;t<=8500;t+=1000/60)updateCrowdBudget(run,t);
  assert.equal(run.liveCap,60,'Recovery must not oscillate immediately');
  run.state='paused';updateCrowdBudget(run,9000);run.state='play';
  run.fpsCap=30;run.liveCap=180;
  for(let t=20000;t<25000;t+=1000/30)updateCrowdBudget(run,t);
  assert.equal(run.liveCap,180,'Selected 30 FPS is healthy');
});

test('distant compaction preserves HP, XP, population and specials without paying rewards',()=>{
  const e={n:8,count:8,mass:8,isAlive(i){return !!this.alive[i];},kill(i){this.alive[i]=0;this.count--;this.mass-=this.wt[i];}};
  for(const key of ['x','y','z','hgt','radius','hp','maxHp','xp','shield','wt','species','flags','alive','burn'])e[key]=new Float64Array(8);
  e.x.fill(90);e.hp.fill(5);e.maxHp.fill(10);e.xp.fill(3);e.wt.fill(1);e.species.fill(16);e.alive.fill(1);e.radius.fill(.6);
  e.flags[3]=4;e.burn[4]=1;e.x[5]=2;
  const run={enemies:e,player:{pos:{x:0,z:0}},sprites:{visible:x=>x<24},lockTarget:6,focusIdx:7};
  const totals=()=>['hp','maxHp','xp','wt'].map(key=>e[key].reduce((sum,v,i)=>sum+(e.alive[i]?v:0),0));
  const before=totals();assert.equal(compactDistantEnemies(run,1),2);assert.deepEqual(totals(),before);assert.equal(e.mass,8);
  for(const id of [3,4,5,6,7])assert.equal(e.alive[id],1);
});

test('decorative particle limits are spatial and reset; damage texts sum only compatible hits',()=>{
  const budget=new ParticleBudget(4);
  assert.equal(budget.remaining(0,0),4);assert.ok(budget.allow(0,0));assert.equal(budget.remaining(0,0),3);budget.next();
  assert.equal(Array.from({length:100},()=>budget.allow(0,0)).filter(Boolean).length,4);
  assert.equal(budget.remaining(0,0),0);assert.equal(budget.remaining(20,20),4);
  assert.equal(budget.allow(20,20),true);budget.next();assert.equal(budget.allow(0,0),true);
  const emitted=[],vfx={enabledText:true,text:{limit:24},number(...args){emitted.push(args);}};
  for(let i=0;i<100;i++)accumulateDamage(vfx,1,0,0,0,5,0xffffff,false);
  accumulateDamage(vfx,2,0,0,0,7,0xffffff,false);accumulateDamage(vfx,1,0,0,0,11,0xffffff,true);
  flushDamage(vfx,.1);assert.equal(emitted.length,0);flushDamage(vfx,.02);
  assert.deepEqual(emitted.map(v=>v[3]),[500,7,11]);assert.equal(vfx.damagePending.size,0);
});
