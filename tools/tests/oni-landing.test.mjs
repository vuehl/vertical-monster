import test from 'node:test';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import chargeAtlas from '../../resources/public/config/xiaoheipang-strike.json' with {type:'json'};
import moves from '../../resources/public/data/moves.json' with {type:'json'};
import assert from 'node:assert/strict';
import {tickOniChargeSkill,chargeStep,resolveOniCharge,resumeWalkFromOniCharge} from '../../source/src/actors/small-oni-charge.js';
import {advanceOniGait} from '../../source/src/actors/small-oni-motion.js';
import {tickOniRollSkill,stepOniRoll,finishOniRollStep,oniRollDuration,sampleOniRoll} from '../../source/src/actors/small-oni-roll.js';
import {tickLoveHopSkill,stepLoveHop,finishLoveHopStep,sampleLoveHop} from '../../source/src/actors/small-oni-love.js';
import {castOniSlam,sampleOniSlam,oniSlamImpact,oniSlamDuration,oniSpinStart,oniSpinEnd,createOniPull,stepOniPull} from '../../source/src/actors/small-oni-slam.js';
import {oniSlamViewFile} from '../../source/src/actors/oni-front-flip.js';
import {updateOniLanding,oniLandingMove,oniShockwaveColor,oniShockwaveEdgeColor,oniShockwaveEdgeDuration} from '../../source/src/actors/small-oni-impact.js';
import {formMove,M_ as Move,F_ as upgradeMove,Q_ as tickMove,upgradeMoveStats} from '../../source/src/combat/skills.js';
import {gameData} from '../../source/src/data/game-database.js';
import {tutorialSkillLevel} from '../../source/src/data/first-challenge.js';
import {Player} from '../../source/src/combat/player.js';
import {BattleRun} from '../../source/src/combat/run.js';
import {oniWaveDuration,oniWaveStyle} from '../../source/src/effects/oni-wave-art.js';
import {EnemyPopulation,R} from '../../source/src/combat/enemy-population.js';
import {CrowdGrid} from '../../source/src/performance/crowd-grid.js';
import {fE as BattlePeers} from '../../source/src/network/battle-peers.js';
import {Kl as BattleEffects} from '../../source/src/effects/battle-particles.js';
import {VFX_SCALE} from '../../source/src/effects/visual-scale.js';

for(const row of moves)gameData.moves.set(row.id,row);
function readyOniMove(id){
  const move=new Move(formMove(id,107));
  move.timer=0;
  return move;
}

function fixture(){
  const hits=[],rings=[],casts=[],cracks=[],sounds=[],dust=[];
  // Targets include a collider touching the edge, one beyond it and a dying target.
  const actors={x:[10,14.7,14.9,10],z:[-2,-2,-2,-2],radius:[.25,.25,.25,.25],alive:[1,1,1,1],dying:[0,0,0,1]};
  const grid=new CrowdGrid(4);
  grid.build(4,actors.x,actors.z,actors.alive,actors.radius,actors.dying);
  const run={state:'play',enemies:{...actors,within:(x,z,r)=>grid.within(x,z,r,actors,[])},
    audio:{land:()=>sounds.push('step'),oniStomp:()=>sounds.push('stomp'),whoosh(){}},
    vfx:{ring:(...args)=>rings.push(args),slamCracks:{play:(...args)=>cracks.push(args)},dust:(...args)=>dust.push(args),ownOpacity:.9},
    coop:{cast:(...args)=>casts.push(args)},
    combat:{hit:(...args)=>{hits.push(args);return args[1];}}};
  run.time=0;
  run.terrain={inBounds:()=>true,arenaR:Infinity,solidBoxes:[],resolve(x,z,r,y,out){out.x=x;out.z=z;}};
  run.vfx.oniTugWind=()=>{};run.vfx.oniTugRibbon=()=>{};
  Object.assign(run.enemies,{run,flags:[0,0,0,0],gen:[1,1,1,1],y:[0,0,0,0],ccImmune:[],air:[],propSide:[],propPosition:{},parked:()=>false,
    oniDisplacementResponse:EnemyPopulation.prototype.oniDisplacementResponse,slideForOniSkill:EnemyPopulation.prototype.slideForOniSkill,
    isAlive:EnemyPopulation.prototype.isAlive,startOniRollPush:EnemyPopulation.prototype.startOniRollPush,stepOniRollPushes:EnemyPopulation.prototype.stepOniRollPushes,
    moveAcrossProps:EnemyPopulation.prototype.moveAcrossProps});
  const player={run,pos:{x:10,y:1,z:-2},speedNow:4,grounded:true,stats:{area:1}};
  function step(ticks=1){for(let i=0;i<ticks;i++)updateOniLanding(player,1/120,player.grounded);}
  return {player,run,hits,rings,casts,cracks,sounds,dust,step};
}

test('the giant slam samples eight 512px paintings and rotates the horn independently',async()=>{
  const atlas=fileURLToPath(new URL('../../resources/public/assets/glyphs/'+oniSlamViewFile,import.meta.url));
  const {data,info}=await sharp(atlas).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height],[2048,1472]);
  for(let heading=0;heading<8;heading++){
    const left=heading%4*512,top=Math.floor(heading/4)*736;
    function opaque(x,y,w,h){
      let count=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        if(data[4*((top+y+j)*info.width+left+x+i)+3]>150)count++;
      }
      return count;
    }
    assert.equal(opaque(0,0,512,70),0,'The scalp must never paint a second horn');
    assert.ok(opaque(0,80,512,425)>100000,'Each heading needs its own full-size scalp');
    assert.ok(opaque(128,512,256,70)>2400,'The horn tip must survive extraction');
    assert.equal(opaque(4,516,112,192),112*192,'Turning the cone end-on needs continuous gold paint');
  }
});

test('each ground contact hits nearby live enemies once and broadcasts one visual',()=>{
  const {player,step,hits,casts,rings,cracks,sounds,dust}=fixture();
  player.innateBasic=new Move(oniLandingMove);
  step(64);
  assert.equal(rings.length,0);
  assert.deepEqual(sounds,[]);
  assert.equal(player.innateBasic.timer,0);
  step();
  assert.equal(player.innateBasic.timer,oniLandingMove.cd);
  assert.deepEqual(hits,[[0,22,{type:'fighting',cls:'physical',stomp:true}],[1,22,{type:'fighting',cls:'physical',stomp:true}]]);
  assert.deepEqual(sounds,['stomp']);
  assert.deepEqual(dust,[]);
  assert.deepEqual(rings,[[10,1,-2,4.5,oniShockwaveColor,oniWaveDuration,.08,oniWaveStyle,{matchHitRadius:true}],
    [10,1.02,-2,4.5,oniShockwaveEdgeColor,oniShockwaveEdgeDuration,1,0,{matchHitRadius:true}]]);
  assert.deepEqual(casts,[['ring','fighting',4.5,'落地震荡']]);
  assert.deepEqual(cracks,[[10,1,-2,4.5,.9,'hop']]);
  step(535); // Six evenly spaced landings in five seconds.
  assert.deepEqual([rings.length,casts.length,hits.length,cracks.length],[12,6,12,6]);
});

test('the tutorial landing uses the level-six skill once on contact and starts its cooldown',()=>{
  const {player,run,step,hits,rings,casts}=fixture();
  run.tutorial=true;run.player=player;
  const move=new Move(formMove(oniLandingMove.id,107));
  player.moves=[move];
  while(move.level<6)upgradeMove(move,[{key:'area',value:.15},{key:'crit',value:.05}]);
  tickMove(run,0,move,1/30);
  step(64);
  assert.equal(hits.length,0);
  step();
  assert.deepEqual(hits.map(([target])=>target),[0,1,2]);
  for(const [,damage,info] of hits){
    assert.ok(Math.abs(damage-22*1.3*1.4*1.2)<1e-8);
    assert.deepEqual(info,{type:'fighting',cls:'physical',stomp:true,slot:0,critBonus:.25});
  }
  assert.ok(Math.abs(rings[0][3]-4.5*Math.sqrt(1.75))<1e-8);
  assert.equal(casts.length,1);
  assert.equal(move.timer,oniLandingMove.cd);
  tickMove(run,0,move,1/30);
  assert.ok(move.timer<move.cooldownTotal);
  assert.equal(hits.length,3);
});

test('oni active cooldowns stay fixed in the tutorial and regular rooms with attack speed, legacy upgrades and the flute',()=>{
  for(const tutorial of [true,false]){
    const skills=[[33,'oniCharge',2],[49002,'oniLoveHop',4],[49003,'oniRoll',8]];
    const {player,run}=fixture();
    Object.assign(run,{player,tutorial,stage:1,aimTarget:()=>0});
    Object.assign(player,{vel:{},facing:{x:1,y:0,set(){}},oniSteering:true,
      items:new Map([['poke-flute',1]]),gainLevel(){},addBuff(){}});
    player.stats.attackSpeed=2.7;
    for(const [id,action,seconds] of skills){
      const move=readyOniMove(id);
      player.moves=[move];
      while(tutorial&&move.level<tutorialSkillLevel)upgradeMove(move,upgradeMoveStats(move,1));
      assert.ok(!move.def.upgradeStats.includes('cd'));
      move.mods.cd=.5; // A saved move can still carry an old cooldown upgrade.
      for(const automatic of [true,false]){
        run.autoSkills=automatic;
        move.timer=0;
        tickMove(run,0,move,0);
        assert.ok(player[action]);
        assert.equal(move.cooldownTotal,seconds);
        Player.prototype.onUltimate.call(player);
        assert.equal(move.timer,seconds);
        player[action]=null;
        tickMove(run,0,move,seconds-.125,automatic);
        assert.equal(move.timer,.125);
        assert.ok(!player[action]);
        tickMove(run,0,move,.125,automatic);
        if(!automatic){
          assert.equal(move.timer,0);
          tickMove(run,0,move,0);
        }
        assert.ok(player[action]);
        player[action]=null;
      }
    }
  }
});

function autoSkillFixture(tutorial){
  const {player,run,casts}=fixture(),starts=[],ends=[];
  Object.setPrototypeOf(run,BattleRun.prototype);
  Object.assign(run,{player,tutorial,stage:1,autoSkills:true,aimTarget:()=>0,shake(){},hideOwnFx:true,
    oniOpeningCasts:new Set(),oniNextSkillAt:0,tutorialOniNext:33});
  Object.assign(run.audio,{jump(){},oniHorn(){}});
  Object.assign(player,{speciesId:107,oniSteering:true,vel:{},facing:{x:1,y:0,set(x,z){this.x=x;this.y=z;}},
    innateBasic:tutorial?null:new Move(oniLandingMove),moveSlots:tutorial?4:3});
  const ids=tutorial?[oniLandingMove.id,33,49002,49003]:[49003,49002,33];
  player.moves=ids.map(readyOniMove);
  player.stats.attackSpeed=2;
  const current=()=>player.oniCharge??player.oniLoveHop??player.oniRoll;
  function tick(dt){
    run.time+=dt;
    const {x,z}=player.pos,before=current();
    if(player.oniCharge)resolveOniCharge(player,dt,x,z);
    else if(player.oniLoveHop){
      stepLoveHop(player,dt);
      player.grounded=player.oniLoveHop.heightAboveGround===0;
      finishLoveHopStep(player);
    }else if(player.oniRoll){
      stepOniRoll(player,dt);
      finishOniRollStep(player,x,z);
    }else updateOniLanding(player,dt,player.grounded);
    if(before && !current())ends.push([player.moves[before.slot].def.id,run.time]);
    run.tickPlayerMoves(dt);
    if(run.queuedSkill)run.releaseQueuedSkill();
    const action=current();
    if(action?.time===0)starts.push([player.moves[action.slot].def.id,run.time]);
  }
  return {player,run,starts,ends,casts,tick};
}

test('the first three automatic casts start two seconds apart even after waiting for a target',()=>{
  for(const tutorial of [false,true])for(const hz of [30,60,120]){
    const {run,starts,tick}=autoSkillFixture(tutorial),dt=1/hz;
    run.aimTarget=()=>-1;
    for(let i=0;i<hz*5;i++)tick(dt);
    assert.deepEqual(starts,[]);
    assert.equal(run.oniOpeningCasts.size,0);
    run.aimTarget=()=>0;
    for(let i=0;i<hz*9;i++)tick(dt);
    const first=starts.slice(0,3);
    assert.equal(new Set(first.map(([id])=>id)).size,3);
    assert.ok(first[0][1]>5);
    for(let i=1;i<3;i++)assert.ok(first[i][1]-first[i-1][1]>=2-1e-8,JSON.stringify(first));
    if(!tutorial)assert.ok(starts.slice(3).some(([,at],i)=>at-starts[i+2][1]<2-.01),'normal rooms resume independent cooldowns');
  }
});

test('automatic tutorial skills leave 1.5 seconds after each completed charge, four-hop sequence and roll',()=>{
  for(const hz of [30,60,120]){
    const {starts,ends,tick,casts}=autoSkillFixture(true),dt=1/hz;
    for(let i=0;i<hz*24 && starts.length<7;i++)tick(dt);
    assert.deepEqual(starts.map(([id])=>id),[33,49002,49003,33,49002,49003,33]);
    assert.deepEqual(ends.map(([id])=>id),[33,49002,49003,33,49002,49003]);
    for(const [i,[,end]] of ends.entries()){
      const rest=starts[i+1][1]-end;
      assert.ok(rest>=1.5-1e-8 && rest<=2,JSON.stringify({hz,id:starts[i][0],rest}));
    }
    assert.equal(casts.filter(([kind,,,name])=>kind==='ring'&&name==='爱的跳跳').length,8);
  }
});

test('a queued manual follow-up respects tutorial recovery even after switching modes',()=>{
  for(const hz of [30,60,120]){
    const {player,run,tick,starts,ends}=autoSkillFixture(true),dt=1/hz;
    tick(0);
    assert.ok(player.oniCharge);
    run.autoSkills=false;
    player.moves[2].timer=.3;
    for(let i=0;i<hz*3 && !player.oniLoveHop;i++){
      run.tapSkill(2);
      assert.equal(run.queuedSkill,player.moves[2]);
      tick(dt);
    }
    assert.ok(player.oniLoveHop && !run.queuedSkill);
    const manualRest=starts[1][1]-ends[0][1];
    assert.ok(manualRest>=1.5-1e-8 && manualRest<=1.5+dt);
    assert.equal(player.moves[1].timer,0,'the horn cooled down while waiting');
    run.autoSkills=true;
    for(let i=0;i<hz*5 && starts.length<3;i++)tick(dt);
    const autoRest=starts[2][1]-ends[1][1];
    assert.ok(autoRest>=1.5-1e-8 && autoRest<=2);
  }
});

test('a ready manual skill can still follow the first charge immediately in a regular room',()=>{
  const {player,run,tick}=autoSkillFixture(false);
  run.tickPlayerMoves(0);
  run.autoSkills=false;
  const slot=player.moves.findIndex(m=>m.def.id===49002);
  run.tapSkill(slot);
  assert.equal(run.queuedSkill,player.moves[slot]);
  for(let i=0;i<38;i++)tick(1/60);
  assert.ok(run.time<run.oniNextSkillAt && player.oniLoveHop);
  assert.deepEqual([...run.oniOpeningCasts],[33]);
});

test('turning automatic casts back on uses a ready skill when the next roll is still cooling',()=>{
  const {player,run,starts,ends,tick}=autoSkillFixture(true),dt=1/60;
  for(let i=0;i<600 && starts.length<3;i++)tick(dt);
  assert.ok(player.oniRoll);
  run.autoSkills=false;
  for(let i=0;i<150 && player.oniRoll;i++)tick(dt);
  run.tapSkill(2);
  for(let i=0;i<120 && !player.oniLoveHop;i++)tick(dt);
  assert.ok(player.oniLoveHop);
  run.autoSkills=true;
  for(let i=0;i<240 && starts.length<5;i++)tick(dt);
  assert.deepEqual(starts.map(([id])=>id),[33,49002,49003,49002,33]);
  const rest=starts[4][1]-ends[3][1];
  assert.ok(rest>=1.5-1e-8 && rest<=2);
  assert.ok(player.moves[3].timer>0);
});

test('continuous movement lands on the same beat across clock wraps and frame rates',()=>{
  for(const hz of [24,30,60,120]){
    const player={},contacts=[];
    for(let tick=1;tick<=10*hz;tick++){
      if(advanceOniGait(player,1/hz,true))contacts.push(tick);
    }
    const expected=Array.from({length:12},(_,i)=>Math.ceil((13+20*i)*hz/24));
    assert.deepEqual(contacts,expected);
  }
  assert.equal(advanceOniGait({},10,true),12);
});

test('survival raises the basic landing cadence slightly at each simulation frame rate',()=>{
  for(const fps of [30,60,120]){
    const {player,run,casts}=fixture();run.survival={};
    for(let i=0;i<fps*10;i++)updateOniLanding(player,1/fps,true);
    assert.equal(casts.length,13,'ten seconds gains one attack, without speeding up movement');
    assert.deepEqual(player.pos,{x:10,y:1,z:-2});
  }
});

test('a large co-op landing wave keeps its full radius in peer culling and rendering',()=>{
  const {player,run,step}=fixture();
  const margins=[],worldRadii=[];
  player.stats.area=25;
  const effects=Object.assign(Object.create(BattleEffects.prototype),{
    slamCracks:run.vfx.slamCracks,
    rings:{spawn(x,y,z,start,end){worldRadii.push(end*VFX_SCALE);}},
  });
  const receiver=Object.assign(Object.create(BattlePeers.prototype),{
    run:{stage:1,realTime:0,vfx:effects,sprites:{visible(x,y,z,margin){
      margins.push(margin);
      return margin>=22; // Only the far edge of this wave intersects the view.
    }}},
  });
  Object.assign(run,{stage:1,player,lastAim:{x:1,z:0}});
  run.coop=Object.assign(Object.create(BattlePeers.prototype),{
    run,broadcast(packet){receiver.castFx({stage:1},packet);},
  });
  step(65);
  assert.deepEqual(margins,[22.5]);
  assert.deepEqual(worldRadii,[22.5,22.5]);
});

test('an empty hop settles with one quiet footstep and light dust on the first grounded pose after the pause',()=>{
  const {player,run,step,rings,sounds,dust,casts,cracks}=fixture();
  run.enemies.within=()=>[];
  player.speedNow=0;step(600);
  assert.equal(rings.length,0);
  player.speedNow=4;step(45);
  player.speedNow=0;run.state='paused';step(600);
  assert.equal(rings.length,0);
  run.state='play';step(19);
  assert.deepEqual(sounds,[]);assert.deepEqual(dust,[]);
  step();
  assert.deepEqual(sounds,['step']);
  assert.deepEqual(dust,[[10,1,-2,0xd8c6a9,2,1.2]]);
  step(600);
  assert.deepEqual([rings.length,casts.length,cracks.length,sounds.length,dust.length],[0,0,0,1,1]);
});

test('standing beside a hovering enemy attacks automatically, while sleep and freeze suppress new hops',()=>{
  for(const hz of [30,60,120]){
    const {player,run,hits,rings}=fixture();player.speedNow=0;
    run.enemies.y.fill(.3);
    for(const status of ['sleep','frozen']){
      player[status]=1;
      for(let i=0;i<2*hz;i++)updateOniLanding(player,1/hz,true);
      assert.equal(hits.length,0);player[status]=0;
    }
    for(let i=0;i<2*hz;i++)updateOniLanding(player,1/hz,true);
    assert.equal(hits.length,4);assert.equal(rings.length,4);
  }
});

test('a physical landing supersedes the gait edge, with no hit while airborne or dead',()=>{
  const {player,step,rings,hits}=fixture();
  step(64); // One simulation step before the gait landing.
  player.grounded=false;updateOniLanding(player,1/120,true);
  assert.equal(rings.length,0);
  player.grounded=true;player.stats.area=4;
  updateOniLanding(player,1/120,false);
  assert.equal(rings.length,2);
  assert.equal(rings[0][3],9);
  assert.deepEqual(hits.map(hit=>hit[0]),[0,1,2]);
  step(64);
  player.dead=true;step(120);
  assert.equal(rings.length,2);
});

test('each of the four love-hop landings chooses its sound and effects at contact, including shield hits and misses',()=>{
  const {player,run,sounds,dust,casts}=fixture(),beats=[],flashes=[],poses=[],shakes=[];
  Object.assign(run,{player,stage:1,autoSkills:false,aimTarget:()=>-1,shake:()=>shakes.push(player.oniLoveHop.beat)});
  Object.assign(player,{vel:{},facing:{set(){}}});
  Object.assign(run.audio,{oniHorn(){},jump(){},oniStomp(){sounds.push('stomp');beats.push(player.oniLoveHop.beat);}});
  run.vfx.beams={spawn(){}};run.vfx.loveHopLanding=()=>flashes.push(player.oniLoveHop.beat);
  run.enemies.shield=[0,0];
  run.enemies.within=()=>[[],[0,1],[0],[1]][player.oniLoveHop.beat];
  run.combat.hit=(target,damage)=>{
    const h=player.oniLoveHop;
    assert.ok(h.touchdown && player.grounded && h.heightAboveGround===0);
    if(h.beat===2)return 0; // An invulnerable target.
    poses.push([h.beat,target]);
    if(h.beat===3){run.enemies.shield[target]=0;return 0;}
    return damage;
  };
  tickLoveHopSkill(run,2,readyOniMove(49002),0);
  for(let i=0;player.oniLoveHop&&i<200;i++){
    stepLoveHop(player,1/60);
    const h=player.oniLoveHop;
    if(h.beat===3)run.enemies.shield[1]=50;
    player.grounded=h.heightAboveGround===0;
    const before=sounds.length;
    finishLoveHopStep(player);
    assert.equal(sounds.length-before,Number(h.touchdown));
  }
  assert.deepEqual(sounds,['step','stomp','step','stomp']);
  assert.deepEqual(poses,[[1,0],[1,1],[3,1]]);
  assert.deepEqual(beats,[1,3]);assert.deepEqual(flashes,beats);assert.deepEqual(shakes,beats);
  assert.equal(dust.length,2);
  assert.deepEqual(casts.map(packet=>packet[3]),['爱的跳跳','爱的跳跳']);
});

test('a missed ultimate lands softly without the ground fracture or the impact camera shake',()=>{
  const {player,run,rings,cracks,sounds,casts,dust,step}=fixture();
  Object.assign(run,{player,stage:1,realTime:10,shake:()=>assert.fail('miss shook the camera')});
  player.vel={};run.enemies.within=()=>[];
  castOniSlam({run,dmg:40,R:1});player.oniSlam.time=oniSpinEnd;
  step(18);
  assert.deepEqual(sounds,['step']);
  assert.deepEqual([dust.length,rings.length,cracks.length],[1,0,0]);
  assert.deepEqual(casts.map(packet=>packet[0]),['oni-pull']);
  assert.equal(player.oniSlam.impactAt,undefined);
});

test('the ultimate turns three times in .68s, dives in .17s and deals one landing attack',()=>{
  const {run,player,step,rings,hits,casts,cracks}=fixture();
  Object.assign(run,{player,stage:1,shake(){}});
  run.vfx.dust=()=>{};
  player.vel={x:4,z:0};
  castOniSlam({run,dmg:40,R:1});
  const width=player.oniSlam.radius;
  assert.ok(Math.abs(width-10.22)<1e-10);
  assert.equal(player.vel.x,0);
  for(const t of [.35,.5,.69,.9,1]){
    const pose=sampleOniSlam(t);
    assert.ok(pose.sweep&&pose.lift>3);
  }
  assert.equal(sampleOniSlam(.34).turns,0);
  assert.ok(Math.abs(sampleOniSlam(.68).turns-1.5)<1e-9);
  assert.ok(Math.abs(sampleOniSlam(1.02).turns-3)<1e-9);
  assert.ok(sampleOniSlam(.98).lift>4.8);
  assert.equal(sampleOniSlam(oniSlamImpact).lift,0);
  step(137);assert.equal(rings.length,0);
  player.grounded=false;step(30);assert.equal(rings.length,0);
  run.state='paused';player.grounded=true;step(120);assert.equal(rings.length,0);
  assert.deepEqual(cracks,[]);
  assert.equal(player.oniSlam.impactAt,undefined);
  run.state='play';run.realTime=3;step();
  assert.equal(player.oniSlam.impactAt,3,'the landing shake starts on the actual ground contact');
  step(45);
  assert.equal(player.oniSlam,null);
  assert.deepEqual(casts,[['oni-pull','fighting',width*1.28,'回旋重砸'],['ring','fighting',width,'回旋重砸']]);
  assert.ok(Math.abs(rings[0][3]*rings[0][8].depthScale-12.18)<1e-10);
  assert.deepEqual(hits.map(([id,dmg,info])=>[id,dmg,info.slot]),[[0,100,8],[1,100,8],[2,100,8]]);
  assert.equal(sampleOniSlam(oniSlamDuration).width,1);
  step(65);assert.equal(rings.length,3);
  assert.deepEqual(cracks,[[10,1,-2,width,.9],[10,1,-2,4.5,.9,'hop']]);
});

test('the slam grows uniformly after takeoff, turns at full size and recovers after contact',()=>{
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
  const fullScale=2.24,peakLift=8.775;
  close(sampleOniSlam(.16).lift,0);
  close(sampleOniSlam(.69).lift,peakLift);
  close(sampleOniSlam(.98).lift,peakLift*.91);
  for(const hz of [20,30,60,120]){
    let partial=0,fullBeforeSpin=false,previous=1;
    for(let i=0;i<=Math.ceil(oniSlamDuration*hz);i++){
      const t=i/hz,pose=sampleOniSlam(t),scale=pose.slamScale;
      assert.ok(pose.lift>=0 && pose.lift<=peakLift);
      assert.ok(scale>=1 && scale<=fullScale);
      close(pose.slamRim,(scale-1)/(fullScale-1));
      if(t<=.175)assert.equal(scale,1);
      if(t<oniSpinStart){
        assert.equal(pose.turns,0);assert.ok(scale>=previous);
        if(scale>1){
          assert.ok(pose.lift>0);close(pose.width,scale);close(pose.height,scale);
          if(scale<fullScale)partial++;
        }
        if(scale===fullScale)fullBeforeSpin=true;
      }else if(t<=oniSlamImpact+.09)assert.equal(scale,fullScale);
      if(t>oniSlamImpact+.09){assert.equal(pose.lift,0);assert.ok(scale<=previous);}
      previous=scale;
    }
    assert.ok(partial>=2);assert.equal(previous,1);
    assert.ok(fullBeforeSpin,'show the full-size upright silhouette before the first turn');
  }
  close(sampleOniSlam(.32).width,fullScale);assert.equal(sampleOniSlam(.32).sweep,false);
  const dive=sampleOniSlam(1.07),drop=(1.07-.98)/.17;
  close(dive.width,fullScale*(1-.12*drop));close(dive.height,fullScale*(1+.24*drop));
  const impact=sampleOniSlam(oniSlamImpact);
  close(impact.width,fullScale*1.25);close(impact.height,fullScale*.72);
  assert.equal(sampleOniSlam(oniSlamDuration).height,1);
});

test('the airborne spin accelerates enemies inward on a curved path and the impact hits the gathered group',()=>{
  const results=[];
  for(const hz of [20,30,60,120]){
    const {run,player,hits}=fixture(),e=run.enemies,dt=1/hz,wind=[];
    Object.assign(run,{player,stage:1,shake(){}});player.vel={};run.vfx.dust=()=>{};
    for(const [i,offset] of [12.5,-8.5,15,0].entries()){e.x[i]=player.pos.x+offset;e.z[i]=player.pos.z;}
    const grid=new CrowdGrid(4);e.within=(x,z,r,out=[])=>grid.within(x,z,r,e,out);
    run.vfx.oniTugWind=(x,y,z,dx,dz)=>wind.push((player.pos.x-x)*dx+(player.pos.z-z)*dz);
    castOniSlam({run,dmg:40,R:1});let last=12.5,early,fast=0,atSpinEnd;
    for(let tick=1;tick<=Math.ceil(1.21*hz);tick++){
      grid.build(4,e.x,e.z,e.alive,e.radius,e.dying);
      run.time=tick*dt;updateOniLanding(player,dt,true);
      const d=Math.hypot(e.x[0]-player.pos.x,e.z[0]-player.pos.z),speed=(last-d)/dt;
      if(run.time<=oniSpinStart)assert.equal(d,12.5);
      if(early===undefined&&speed>0)early=speed;
      if(run.time>.48&&run.time<.78)fast=Math.max(fast,speed);
      if(run.time<oniSlamImpact-1e-8)assert.equal(hits.length,0);
      if(run.time>=oniSpinEnd){if(atSpinEnd===undefined)atSpinEnd=d;else assert.equal(d,atSpinEnd);}
      last=d;
    }
    assert.ok(fast>16 && fast>early*3);assert.ok(atSpinEnd<2);
    assert.ok(e.z[0]>player.pos.z+.65,'the wake curves toward the center');
    assert.equal(e.x[2],player.pos.x+15,'out of range');assert.equal(e.x[3],player.pos.x,'dying');
    assert.ok(wind.length>=6 && wind.every(v=>v>0));
    assert.deepEqual(hits.map(h=>h[0]).sort(),[0,1]);
    results.push([e.x[0],e.z[0]]);
  }
  for(const [x,z] of results)assert.ok(Math.hypot(x-results[0][0],z-results[0][1])<1e-8);
});

test('a hidden or peer-cast pull respects obstacles, control resistance and authoritative ownership',()=>{
  const {run,player}=fixture(),e=run.enemies,pos=player.pos;
  e.within=(x,z,r,out=[])=>{out.length=0;out.push(0,1,2);return out;};
  const reset=()=>{e.x=[pos.x+9,pos.x+9,pos.x+9];e.z=[pos.z,pos.z,pos.z];e.flags=[0,R.Boss,R.Object];};
  reset();run.terrain.solidBoxes=[{}];run.terrain.inSolid=(x,z)=>x<=pos.x+6;
  stepOniPull(run,createOniPull(13),pos,oniSpinStart,oniSpinEnd,0);
  assert.ok(e.x[0]>=pos.x+6 && e.x[0]<pos.x+6.5,'cannot pull through a solid wall');
  assert.ok(e.x[1]>e.x[0] && e.x[1]<pos.x+9,'boss resists the pull');
  assert.equal(e.x[2],pos.x+9);
  reset();run.stage=1;run.terrain.solidBoxes=[];e.flags[1]=R.Remote;e.ccImmune[2]=1;
  const peer={stage:1},net=Object.assign(Object.create(BattlePeers.prototype),{run,peers:new Map([[1,peer]])});
  run.coop=net;run.vfx.opacity=0;
  const packet={st:1,k:'oni-pull',ty:'fighting',pos:[pos.x,pos.y,pos.z],r:13,move:'回旋重砸'};
  net.castFx(peer,{...packet,st:2});assert.ok(!peer.oniWind);
  net.castFx(peer,packet);net.stepOniSkills(oniSpinStart);assert.equal(e.x[0],pos.x+9);
  net.stepOniSkills(oniSpinEnd-oniSpinStart);
  assert.ok(e.x[0]<pos.x+3);assert.equal(e.x[1],pos.x+9);assert.equal(e.x[2],pos.x+9);
  assert.equal(peer.oniWind,null);
  reset();e.flags[1]=R.Remote;e.kx=[0,0,0];e.kz=[0,0,0];net.monsters={};
  stepOniPull(run,createOniPull(13),pos,.45,.55,0);
  assert.ok(e.kx[0]<0 && e.kz[0]>0);assert.equal(e.kx[1],0);
});

test('slam range includes touching colliders on both axes and on the curved edge',()=>{
  const {run,player,step,hits}=fixture(),width=10.22,depth=12.18,body=.5;
  const c=Math.cos(.8),s=Math.sin(.8),normal=Math.hypot(c/width,s/depth);
  const diagonal=r=>[width*c+r*c/width/normal,depth*s+r*s/depth/normal];
  const centers=[[width+.499,0],[width+.501,0],[0,depth+.499],[0,depth+.501],diagonal(.499),diagonal(.501)];
  const targets=run.enemies;
  targets.x=centers.map(([x])=>player.pos.x+x);targets.z=centers.map(([,z])=>player.pos.z+z);
  targets.radius=centers.map(()=>body);targets.alive=centers.map(()=>1);targets.dying=centers.map(()=>0);
  const grid=new CrowdGrid(centers.length);grid.build(centers.length,targets.x,targets.z,targets.alive,targets.radius);
  targets.within=(x,z,r)=>grid.within(x,z,r,targets,[]);
  Object.assign(run,{player,stage:1,shake(){},hideOwnFx:true});player.vel={x:0,z:0};
  castOniSlam({run,dmg:40,R:1});player.oniSlam.time=oniSpinEnd;step(18);
  assert.deepEqual(hits.map(([id])=>id).sort(),[0,2,4]);
});

test('a teammate sees one ground fracture at the transmitted slam contact',()=>{
  const {run,cracks}=fixture();
  Object.assign(run,{stage:1,realTime:0,sprites:{visible:()=>true}});run.vfx.opacity=.7;
  const receiver=Object.assign(Object.create(BattlePeers.prototype),{run});
  const peer={stage:1,fx:0,fz:1};
  const packet={st:1,k:'ring',ty:'fighting',pos:[2,1,8],r:7};
  receiver.castFx(peer,{...packet,move:'落地震荡'});
  receiver.castFx(peer,{...packet,move:'回旋重砸',st:2});
  assert.deepEqual(cracks,[[2,1,8,7,.7,'hop']]);
  receiver.castFx(peer,{...packet,move:'回旋重砸'});
  assert.deepEqual(cracks,[[2,1,8,7,.7,'hop'],[2,1,8,7,.7]]);
});

test('a teammate sees the love-hop skill name at takeoff and its landing effect only on a hit packet',()=>{
  const {run}=fixture(),landings=[],peer={stage:1,fx:0,fz:1};
  Object.assign(run,{stage:1,realTime:0,sprites:{visible:()=>true}});
  run.vfx.loveHopLanding=(...args)=>landings.push(args);
  const receiver=Object.assign(Object.create(BattlePeers.prototype),{run});
  const packet={st:1,move:'爱的跳跳',ty:'fighting',pos:[2,1,8],r:4.4};
  receiver.castFx(peer,{...packet,k:'oni-hop-start'});
  assert.equal(peer.castName,'爱的跳跳');assert.deepEqual(landings,[]);
  receiver.castFx(peer,{...packet,k:'ring'});
  assert.equal(landings.length,1);
});

test('a ready horn strike lets the hop land, then hands its recoil into the next stride',()=>{
  for(const hz of [30,60,120]){
    const {player,run,rings}=fixture();
    Object.assign(run,{player,stage:1,aimTarget:()=>0});
    Object.assign(player,{facing:{set(){}},stats:{area:1,attackSpeed:1},oniGaitSeconds:8/24});
    const move=readyOniMove(33);
    const dt=1/hz;
    while(!rings.length){
      tickOniChargeSkill(run,0,move,dt);
      assert.ok(!player.oniCharge && move.timer<=0);
      updateOniLanding(player,dt,true);
    }
    tickOniChargeSkill(run,0,move,dt);
    assert.ok(player.oniCharge.entryGait*24>=13-1e-8);
    player.oniCharge.time=.40;
    resumeWalkFromOniCharge(player);
    assert.ok(player.oniCharge,'preserves contact pose');
    player.oniCharge.time=.52;
    resumeWalkFromOniCharge(player);
    assert.equal(player.oniCharge,null);
    assert.equal(player.oniGaitSeconds*24,4);
    for(let i=0;i<hz*.8;i++)updateOniLanding(player,dt,true);
    assert.equal(rings.length,4);
  }
});

test('releasing the stick completes the landing squash and settles exactly once',()=>{
  const actor={oniGaitSeconds:12/24};
  assert.equal(advanceOniGait(actor,1/24,false),1);
  assert.equal(advanceOniGait(actor,1/24,false),0);
  assert.equal(actor.oniGaitSeconds,14/24);
  assert.equal(advanceOniGait(actor,1,false),0);
  assert.equal(actor.oniGaitSeconds,0);
  actor.oniGaitSeconds=3/24;
  assert.equal(advanceOniGait(actor,1/24,false),0);
  assert.equal(actor.oniGaitSeconds,2/24);
  assert.equal(advanceOniGait(actor,1,false),0);
  assert.equal(actor.oniGaitSeconds,0);
});

test('horn charge hits once along actual movement and cannot reach through a wall',()=>{
  for(const [targetX,endX] of [[15,17.95],[21,22]])for(const hz of [30,60,120])for(const wall of [false,true]){
    const {player,run,hits}=fixture();
    const sounds=[],stops=[];
    Object.assign(run,{player,stage:1,aimTarget:range=>targetX-10<=range?0:-1,hideOwnFx:true,shake(){},
      hitstop:t=>stops.push(t),audio:{oniHorn:phase=>sounds.push(phase)}});
    run.enemies={x:[targetX,12],z:[-2,-2],radius:[.3,.3],within:()=>[0,1]};
    Object.assign(player,{facing:{set(){}},grounded:true,stats:{area:1,attackSpeed:1}});
    const move=readyOniMove(33);
    tickOniChargeSkill(run,0,move,1/hz);
    assert.ok(player.oniCharge);assert.equal(move.timer,2);
    let minX=player.pos.x;
    while(player.oniCharge){
      const start=player.pos.x;
      player.pos.x=Math.min(wall?12:Infinity,start+chargeStep(player.oniCharge,1/hz));
      minX=Math.min(minX,player.pos.x);
      resolveOniCharge(player,1/hz,start,player.pos.z);
    }
    assert.ok(minX<9.1,'winds up away from the target');
    assert.deepEqual(sounds,['launch','impact']);assert.deepEqual(stops,[4/60]);
    assert.deepEqual(hits.map(hit=>hit[0]),wall?[1]:[1,0]);
    assert.ok(Math.abs(player.pos.x-(wall?12:endX))<1e-6);
  }
});

test('a blocked backswing cannot extend the dash, and an escaped target produces no impact',()=>{
  for(const hz of [30,60,120]){
    const {player,run,hits}=fixture(),sounds=[];
    Object.assign(run,{player,stage:1,aimTarget:()=>0,hideOwnFx:true,
      enemies:{x:[15],z:[-2],radius:[.3],within:()=>[]},
      audio:{oniHorn:phase=>sounds.push(phase)}});
    Object.assign(player,{facing:{set(){}},stats:{area:1,attackSpeed:1}});
    tickOniChargeSkill(run,0,readyOniMove(33),1/hz);
    while(player.oniCharge){
      const x=player.pos.x;
      player.pos.x=Math.max(10,x+chargeStep(player.oniCharge,1/hz));
      resolveOniCharge(player,1/hz,x,player.pos.z);
    }
    assert.ok(Math.abs(player.pos.x-17.95)<1e-6);
    assert.deepEqual(hits,[]);assert.deepEqual(sounds,['launch']);
  }
});

test('a steered horn strike faces the thumb from startup and keeps its burst after a walking windup',()=>{
  for(const hz of [30,60,120]){
    const {player,run}=fixture();
    Object.assign(run,{player,stage:1,aimTarget:()=>0,enemies:{x:[10],z:[-1]}});
    Object.assign(player,{oniSteering:true,stats:{area:1,attackSpeed:1},
      facing:{x:0,y:-1,set(x,z){this.x=x;this.y=z;}}});
    const dt=1/hz;
    tickOniChargeSkill(run,0,readyOniMove(33),dt);
    const charge=player.oniCharge;
    assert.deepEqual([charge.dx,charge.dz],[0,-1],'ignore the target behind the moving hero');
    let burst=0;
    while(charge.time<.5){
      const stride=chargeStep(charge,dt);
      assert.ok(stride>=0,'no automatic backstep while the thumb is held');
      burst+=stride;
      charge.advanced+=10*dt+stride;
      charge.time+=dt;
    }
    assert.ok(Math.abs(burst-charge.distance)<1e-6,'walking does not consume the dash');
  }
});

test('love hop keeps four timed impacts without choosing an automatic direction when the stick is idle',()=>{
  const dropFrames=[31,145/3,197/3,83],diveFrames=5/1.5;
  const takeoffFrames=[6,112/3,164/3,72];
  for(const hz of [20,24,30,60,120,180]){
    const sounds=[],landings=[],hits=[],takeoffs=[];
    const player={pos:{x:0,y:0,z:0},radius:.6,grounded:true,stats:{area:1,attackSpeed:1},vel:{},facing:{set(){}}};
    const run=player.run={player,state:'play',stage:1,aimTarget:()=>0,
      enemies:{x:[2],z:[0],within:(x,z,r)=>Math.hypot(x-2,z)<=r?[0]:[]},
      terrain:{inBounds:()=>true,walkClear:()=>true},hideOwnFx:true,
      shake(){},audio:{jump:()=>takeoffs.push(player.oniLoveHop.time*60),oniHorn:k=>sounds.push(k),oniStomp:()=>sounds.push('impact')},combat:{hit:(i,d,opts)=>{hits.push([i,opts.slot]);return d;}}};
    const move=readyOniMove(49002);
    player.oniGaitSeconds=9/24;
    tickLoveHopSkill(run,2,move,1/hz);assert.ok(!player.oniLoveHop);
    player.oniGaitSeconds=13/24;tickLoveHopSkill(run,2,move,1/hz);
    while(player.oniLoveHop){
      stepLoveHop(player,1/hz);
      const h=player.oniLoveHop;player.pos.x+=h.stepX;player.pos.z+=h.stepZ;
      player.pos.y=h.heightAboveGround;player.grounded=player.pos.y===0;
      assert.deepEqual([player.pos.x,player.pos.z],[0,0],'no input means no automatic landing orbit');
      if(h.touchdown)landings.push([Math.round(player.pos.x)||0,Math.round(player.pos.z)||0,player.grounded]);
      finishLoveHopStep(player);
    }
    assert.deepEqual(landings,Array.from({length:4},()=>[0,0,true]));
    assert.equal(takeoffs.length,takeoffFrames.length);
    takeoffs.forEach((frame,i)=>assert.ok(frame>=takeoffFrames[i]-1e-7&&frame<takeoffFrames[i]+60/hz+1e-7));
    assert.deepEqual(hits,Array.from({length:4},()=>[0,2]));
    assert.deepEqual(sounds,['launch','impact','launch','impact','launch','impact','launch','impact']);
  }
  const height=frame=>sampleLoveHop(frame/60).heightAboveGround;
  for(let frame=24;frame<=31;frame++)assert.ok(Math.abs(height(frame)-7)<1e-7);
  for(const [i,drop] of dropFrames.entries()){
    if(i>0){
      const takeoff=takeoffFrames[i];
      assert.equal(height(takeoff-3),0);
      for(let f=1;f<=11;f++)assert.ok(height(takeoff+f)>height(takeoff+f-1));
      assert.ok(height(drop)-height(drop-1)>.35);
    }
    const peak=7+i*.22;
    for(const fraction of [0,.25,.5,.75,.99,1]){
      const expectedHeight=peak*(1-fraction*(.70+.30*fraction));
      assert.ok(Math.abs(height(drop+fraction*diveFrames)-expectedHeight)<1e-7);
    }
    assert.equal(height(drop+diveFrames),0);
  }
});

test('love hop can turn in midair, stops horizontal travel on release and retains four actual landings',()=>{
  for(const hz of [30,60,120]){
    const p={pos:{x:0,y:0,z:0},facing:{set(x,z){this.x=x;this.y=z;}},
      run:{hideOwnFx:true,audio:{jump(){},oniHorn(){}}},oniLoveHop:{time:0,beat:-1,steered:true}};
    const dt=1/hz,landings=[];let turnedInAir=false,stoppedInAir=false;
    for(let i=0;i<Math.ceil(1.58*hz);i++){
      const time=i*dt,[x,z]=time<.25?[1,0]:time<.45?[0,-1]:time<.68?[-1,0]:[0,0];
      stepLoveHop(p,dt,x*4*dt,z*4*dt);
      const h=p.oniLoveHop;
      if(x||z){
        assert.ok(h.stepX*x+h.stepZ*z>0);
        assert.ok(Math.abs(h.stepX*z-h.stepZ*x)<1e-8,'direction changes take effect without sideways drift');
        if(z&&h.heightAboveGround>1)turnedInAir=true;
      }else{
        assert.deepEqual([h.stepX,h.stepZ],[0,0]);
        if(h.heightAboveGround>1)stoppedInAir=true;
      }
      p.pos.x+=h.stepX;p.pos.z+=h.stepZ;
      if(h.touchdown)landings.push({...p.pos});
    }
    assert.ok(turnedInAir&&stoppedInAir);
    assert.equal(landings.length,4);
    assert.ok(Math.abs(landings[0].z)>.5,'the first impact occurs at the steered location');
    assert.deepEqual(landings[2],landings[3],'released later jumps remain at the final player-selected position');
  }
});

test('a retired cast packet does not announce or draw a skill for an old teammate',()=>{
  const peer={stage:1};
  const net=Object.assign(Object.create(BattlePeers.prototype),{run:{stage:1}});
  net.castFx(peer,{t:'fx',k:'oni-headbutt',move:'头槌',st:1,pos:[0,0,0],ax:1,az:0,reach:9,r:3.65});
  assert.deepEqual(peer,{stage:1});
});

test('the side roll travels two fast continuous laps, hits each enemy once and returns to its cast point',()=>{
  for(const hz of [20,30,60,120]){
    const radius=5.75,hits=[],shoves=[],sounds=[],cues=[],plumes=[];
    const p={pos:{x:2,y:0,z:1},vel:{},radius:.55,grounded:true,oniGaitSeconds:0,
      facing:{x:1,y:0,set(x,z){this.x=x;this.y=z;}},stats:{area:1,attackSpeed:1}};
    const enemies={startOniRollPush(id,dx,dz){shoves.push({id,dx,dz});return true;},x:[2+radius,2+2*radius,2+radius,2,2+radius,2+2*radius+2.07],z:[1-radius,1,1+radius,1,1,1],
      radius:Array(6).fill(.4),gen:Array(6).fill(1),within(x,z,r,out){out.length=0;out.push(0,1,2,3,4,5);return out;}};
    const terrain={inBounds:()=>true,height:()=>0,propTop:()=>-Infinity,hitProp:()=>false,arenaR:Infinity};
    const cue=name=>{sounds.push(name);cues.push(p.oniRoll.time);};
    const run=p.run={player:p,enemies,terrain,state:'play',stage:1,hideOwnFx:hz===120,aimTarget:()=>0,
      vfx:{beams:{spawn(){}},dust(){},oniRollDust(...args){plumes.push(args);}},
      audio:{whoosh:()=>cue('roll'),land:()=>cue('stand')},combat:{hit:(id,d,o)=>hits.push([id,o.slot])}};
    const move=readyOniMove(49003);
    p.oniLoveHop={};tickOniRollSkill(run,2,move,1/hz);assert.ok(!p.oniRoll);p.oniLoveHop=null;
    terrain.hitProp=()=>true;tickOniRollSkill(run,2,move,1/hz);assert.ok(!p.oniRoll);
    // Blocking one half of the disk selects the other full-sized circle through the same target.
    terrain.hitProp=(x,y,z)=>x>8;move.timer=0;tickOniRollSkill(run,2,move,1/hz);
    assert.ok(p.oniRoll && Math.abs(p.oniRoll.nx)<1e-7 && p.oniRoll.nz<-.99);
    p.oniRoll=null;terrain.hitProp=()=>false;move.timer=0;
    tickOniRollSkill(run,2,move,1/hz);assert.ok(p.oniRoll);
    const travelTime=1.84,peakStepAngle=4*Math.PI/((travelTime-.14)*hz);
    const fullStep=2*radius*Math.sin(peakStepAngle/2),midTime=.085+travelTime/2;
    let distance=0,steps=0,crossedAtSpeed=false;
    while(p.oniRoll){
      const x=p.pos.x,z=p.pos.z;
      stepOniRoll(p,1/hz);p.pos.x+=p.oniRoll.stepX;p.pos.z+=p.oniRoll.stepZ;
      const step=Math.hypot(p.pos.x-x,p.pos.z-z);
      distance+=step;
      if(Math.abs(p.oniRoll.time-midTime)<=1/hz){
        assert.ok(Math.abs(step-fullStep)<1e-6,'keeps full speed through the first return');
        crossedAtSpeed=true;
      }
      assert.ok(Math.abs(Math.hypot(p.pos.x-2-radius,p.pos.z-1)-radius)<1e-7);
      finishOniRollStep(p,x,z);assert.ok(++steps<=Math.ceil(oniRollDuration*hz)+1);
    }
    assert.deepEqual([p.pos.x,p.pos.z],[2,1]);
    assert.ok(crossedAtSpeed);
    const pathLength=4*Math.PI*radius;
    // The simulation samples a circle by chords. Bound the undershoot by the longest possible step.
    assert.ok(distance<=pathLength && distance>=pathLength*Math.sin(peakStepAngle/2)/(peakStepAngle/2)-1e-6);
    assert.deepEqual(hits.sort((a,b)=>a[0]-b[0]),[[0,2],[1,2],[2,2],[3,2],[5,2]]);
    assert.equal(shoves.filter(s=>s.id===0).length,2,'each separated crossing applies one shove');
    assert.ok(shoves.every(({id,dx,dz})=>id!==4&&Math.abs(Math.hypot(dx,dz)-1)<1e-8&&
      (enemies.x[id]-2-radius)*dx+(enemies.z[id]-1)*dz>0),'only contacts are pushed and each heads outside the lane');
    assert.deepEqual(sounds,['roll','stand']);
    assert.ok(Math.abs(cues[1]-cues[0]-travelTime)<=1/hz+1e-8);
    if(run.hideOwnFx)assert.equal(plumes.length,0);
    else{
      assert.ok(plumes.length>=75 && plumes.length<=77,'evenly spaced dust through both laps');
      for(const [x,y,z,dx,dz] of plumes){
        assert.ok(Math.abs(Math.hypot(dx,dz)-1)<1e-6 && y===0);
        assert.ok(Math.abs(Math.hypot(x-2-radius,z-1)-radius)<=radius*(1-Math.cos(peakStepAngle/2))+1e-6);
      }
    }
    assert.equal(p.oniGaitSeconds,0);
  }
});

test('rolling follows live steering, keeps the last heading on release and never snaps to the old circle',()=>{
  for(const hz of [30,60,120]){
    const p={pos:{x:0,z:0},facing:{set(x,z){this.x=x;this.y=z;}},run:{audio:{whoosh(){},land(){}}},
      oniRoll:{time:0,originX:0,originZ:0,radius:5.75,nx:1,nz:0,entryAngle:0,turnIn:0,point:{}}};
    const dt=1/hz;
    let releasedTravel=0;
    for(let i=0;i<Math.ceil(oniRollDuration*hz);i++){
      const time=i*dt,[x,z]=time<.3?[1,0]:time<.6?[0,-1]:time<.9?[-1,0]:[0,0];
      stepOniRoll(p,dt,x*3*dt,z*3*dt);
      const r=p.oniRoll;
      if(x||z){
        assert.ok(r.stepX*x+r.stepZ*z>0,'each changed input takes effect on the same step');
        assert.ok(Math.abs(r.stepX*z-r.stepZ*x)<1e-8,'no residual circular sideways motion');
      }else{
        assert.ok(r.stepX<=0&&Math.abs(r.stepZ)<1e-8,'release keeps the last heading');
        releasedTravel+=Math.hypot(r.stepX,r.stepZ);
      }
      p.pos.x+=r.stepX;p.pos.z+=r.stepZ;
    }
    assert.ok(releasedTravel>6,'release finishes the remaining roll in the chosen direction');
    assert.ok(p.pos.x<-5&&p.pos.z<-2,'recovery stays at the actual endpoint');
    assert.equal(p.oniRoll.stepX,0);assert.equal(p.oniRoll.stepZ,0);
    assert.deepEqual([p.oniRoll.originX,p.oniRoll.originZ],[0,0]);
  }
});

test('taking over a roll beside a wall changes direction without catching up to a blocked path',()=>{
  const p={pos:{x:0,z:0},facing:{set(){}},run:{audio:{whoosh(){},land(){}}},
    oniRoll:{time:0,originX:0,originZ:0,radius:5.75,nx:1,nz:0,entryAngle:0,turnIn:0,point:{}}};
  const dt=1/60;
  for(let i=0;i<12;i++){stepOniRoll(p,dt);p.pos.x+=p.oniRoll.stepX;p.pos.z+=p.oniRoll.stepZ;}
  for(let i=0;i<18;i++)stepOniRoll(p,dt,3*dt,0); // Collision solver rejects this movement.
  const before={...p.pos};stepOniRoll(p,dt,0,-3*dt);
  assert.equal(p.oniRoll.stepX,0);
  assert.ok(p.oniRoll.stepZ<0&&Math.abs(p.oniRoll.stepZ)<=3*dt*2.4+1e-8);
  p.pos.x+=p.oniRoll.stepX;p.pos.z+=p.oniRoll.stepZ;
  assert.equal(p.pos.x,before.x);
  assert.ok(p.pos.z<before.z);
});

test('a roll contact sends the enemy outward over time, respects walls and carries a lethal hit',()=>{
  for(const hz of [20,30,60,120]){
    const {run}=fixture(),e=run.enemies,dt=1/hz;
    Object.assign(e,{x:[0,0,0,0],z:[0,0,0,0],flags:[0,R.Alpha,R.Object,0],alive:[1,1,1,1],dying:[0,0,0,0]});
    run.coop=null;
    assert.ok(e.startOniRollPush(0,1,0));
    assert.ok(e.startOniRollPush(1,0,1));
    assert.equal(e.startOniRollPush(2,-1,0),false,'scenery stays planted');
    e.ccImmune[3]=1;assert.equal(e.startOniRollPush(3,-1,0),false);
    e.dying[0]=.35;
    e.stepOniRollPushes(0);assert.equal(e.x[0],0);
    let peak=0;
    for(let i=0;i<Math.ceil(.39*hz);i++){
      e.stepOniRollPushes(dt);peak=Math.max(peak,e.oniRollPushes.get(0)?.recoil??0);
      if(i===0)assert.ok(e.x[0]>0&&e.x[0]<3,'visible movement over successive frames');
    }
    assert.ok(Math.abs(e.x[0]-6.4)<1e-8 && Math.abs(e.z[1]-6.4*.52)<1e-8);
    assert.ok(peak>.97);assert.equal(e.oniRollPushes.size,0);
    e.dying[0]=0;e.x[0]=0;run.terrain.solidBoxes=[{}];run.terrain.inSolid=x=>x>2;
    e.startOniRollPush(0,1,0);e.stepOniRollPushes(.5);
    assert.ok(e.x[0]>1.7&&e.x[0]<=2,'a long frame still stops at the wall');
    e.startOniRollPush(0,-1,0);e.gen[0]++;const before=e.x[0];
    e.stepOniRollPushes(.2);assert.equal(e.x[0],before,'a recycled actor slot inherits no motion');
  }
});

test('a co-op roll transmits the impact direction to the monster owner even on a damage-free second pass',()=>{
  const {run}=fixture(),e=run.enemies;
  const key=(e.gen[0]<<12),sent=[],damage=[];
  const peer=Object.assign(Object.create(BattlePeers.prototype),{
    pSlot:[1],pKey:[key],pHit:[],hits:new Map(),run,
    bySlot:new Map([[1,{id:'owner'}]]),room:{mesh:{sendCtl:(_,message)=>sent.push(message)}}
  });
  e.n=4;run.coop=peer;e.flags[0]=R.Remote;e.x[0]=e.z[0]=0;
  e.startOniRollPush(0,0,-1);e.stepOniRollPushes(.1);
  assert.equal(e.z[0],0,'the replica waits for the authoritative position');
  peer.hitProxy(0,9);peer.flushHits();e.flags[0]=0;
  run.coop=null;run.combat.remoteHit=(...args)=>damage.push(args);
  const sender={slot:2,x:3,z:4};
  peer.onHits(sender,sent[0].l,sent[0].roll);e.stepOniRollPushes(.4);
  assert.equal(damage.length,1);assert.equal(damage[0][1],9);
  assert.ok(Math.abs(e.z[0]+6.4)<1e-9 && Math.abs(e.x[0])<1e-9);
  peer.rollPushProxy(0,1,0);peer.flushHits();peer.onHits(sender,sent[1].l,sent[1].roll);
  e.stepOniRollPushes(.4);assert.ok(Math.abs(e.x[0]-6.4)<1e-9);
  assert.equal(damage.length,1);
  e.gen[0]++;peer.onHits(sender,sent[1].l,sent[1].roll);assert.equal(e.oniRollPushes.size,0);
});

test('the side roll tucks, turns ten times and settles upright with a grounded handoff',()=>{
  const pose={};
  sampleOniRoll(0,0,1,.94,pose);
  assert.equal(pose.rollRow,0);assert.equal(pose.stretch,1);
  let previousRow=0,totalRows=0,turnsByTip=0,turnsAtRise=0;
  for(let i=0;i<=Math.ceil(oniRollDuration*120);i++){
    const time=i/120;
    sampleOniRoll(time,0,1,.94,pose);
    const step=(pose.rollRow-previousRow+12)%8-4;
    assert.ok(Math.abs(step)<=1,'advances through neighboring ink views');
    totalRows+=step;previousRow=pose.rollRow;
    if(time<=.30)turnsByTip=totalRows;
    if(time<=1.75)turnsAtRise=totalRows;
  }
  assert.equal(totalRows,80);
  assert.ok(turnsByTip>=5 && totalRows-turnsAtRise>=5,'spin overlaps the tip and rise');
  sampleOniRoll(.09,0,1,.94,pose);assert.ok(pose.rollTucked && pose.stretch>1.12);
  sampleOniRoll(.31,0,1,.94,pose);assert.equal(pose.rollAngle,-Math.PI/2);
  sampleOniRoll(2.085,0,1,.94,pose);assert.ok(pose.rollAngle>0 && pose.lift>.035,'recovers through upright');
  sampleOniRoll(oniRollDuration,0,1,.94,pose);
  assert.ok(Math.abs(pose.rollAngle)<1e-10 && pose.lift<1e-10);assert.equal(pose.stretch,1);assert.equal(pose.rollRow,0);
  // Facing left crosses the camera angle seam during both transitions.
  for(const start of [0,1.77]){
    const frame={};let previous;
    for(let i=0;i<=20;i++){
      const heading=Math.PI+(i-10)*.018;
      sampleOniRoll(start+i/60,Math.cos(heading),Math.sin(heading),.94,frame);
      if(previous!=null){
        const d=frame.rollAngle-previous;
        assert.ok(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.36,'no side-switch in a partial tilt');
      }
      previous=frame.rollAngle;
    }
  }
});

test('all 80 horn charge poses keep the visible body area of the standing pose',async()=>{
  const atlas=async name=>sharp(fileURLToPath(new URL('../../resources/public/assets/glyphs/'+name,import.meta.url)))
    .ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const [walk,strike]=await Promise.all([atlas('xiaoheipang.webp'),atlas('xiaoheipang-strike.webp')]);
  const cell=chargeAtlas.cell,stand=(walk.info.height-8)/8;
  function coverage(image,x,y,width,height){
    let total=0;
    for(let row=0;row<height;row++){
      const start=((y+row)*image.info.width+x)*4;
      for(let col=0;col<width;col++)total+=image.data[start+col*4+3];
    }
    return total;
  }
  assert.equal(chargeAtlas.frames.length,8);
  for(const [row,poses] of chargeAtlas.frames.entries()){
    assert.equal(poses.length,10);
    const meta=4*(stand*8+row)*walk.info.width;
    const standingPixels=coverage(walk,stand*(walk.data[meta+2]>>7),row*stand,stand,stand);
    const expected=standingPixels*walk.data[meta]*walk.data[meta+1]/(144*(stand-1))**2;
    for(const [col,[foot,width,height]] of poses.entries()){
      const visible=coverage(strike,col*cell,row*cell,cell,foot+1);
      assert.equal(visible,coverage(strike,col*cell,row*cell,cell,cell),'Horn or body clipped');
      const actual=visible*width*height/((cell-1)*foot);
      assert.ok(Math.abs(actual/expected-1)<.001,'Visible area changed for direction '+row+' pose '+col);
    }
  }
});
