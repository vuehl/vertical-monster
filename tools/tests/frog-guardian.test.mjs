import assert from 'node:assert/strict';
import test from 'node:test';
import {createBossEncounters} from '../../source/src/combat/boss-encounters.js';
import {survivalRoom} from '../../source/src/combat/survival.js';
import {BarrageArt,frogElectricBallShape} from '../../source/src/effects/barrage-art.js';
import {frogLayerOrder} from '../../source/src/actors/boss-glyph-art.js';

test('radial shots sort around the moving frog using the horizontal camera axis',()=>{
  const art=new BarrageArt({add(){}},12), frog={bx:5,bz:-3};
  const put=(x,z,dx,dz,radial=true)=>art.pushHead(x,2,z,1,.2,0,1,dx,0,dz,radial);
  art.begin(frog,{x:1,z:0});
  put(6,-3,1,0);
  put(4,-3,-1,0);
  put(5,-3,1,0); // Rear-facing shot still at its point of emission.
  put(6,-3,1,0,false);
  art.end();
  assert.deepEqual([art.rear.mesh.count,art.head.mesh.count],[2,2]);
  assert.ok(art.rear.mesh.renderOrder<frogLayerOrder.body && art.head.mesh.renderOrder>frogLayerOrder.body);
  assert.equal(art.rear.mesh.material.depthTest,false);
  frog.bz=-5;
  art.begin(frog,{x:0,z:-1});
  put(6,-4,0,-1); // This shot is now in front of the moving boss.
  art.end();
  assert.equal(art.rear.mesh.visible,false);
  assert.equal(art.head.mesh.count,1);
  art.dispose();
});
import {frogChargeCircuitShape,frogQuakeRingStyle} from '../../source/src/effects/frog-quake-art.js';

function duel(species=149, survivalBoss=true, tutorial=false) {
  const hits=[], warnings=[], impacts=[];
  const animations=[];
  const noop=()=>{};
  const {Iy:Boss}=createBossEncounters({k:{get:()=>({name:'test'})},I:{Ring:3,Bubble:6},Ni:{},
    F:{pick:items=>items[0],range:(lo,hi)=>(lo+hi)/2},R:{Flying:16,Boss:4},Bv:0,Vv:0,Av:{BOSS_ZONE_HP:[1]}});
  const enemies={typesOf:()=>['dragon'],spawn:()=>0,species:[species],flags:[20],gen:[1],
    glyphWords:['boss'],radius:[1],scale:[2],hp:[100],maxHp:[100],dmg:[10],fx:[1],fz:[0]};
  for(const name of ['x','y','z','vx','vy','vz','kx','kz','air','gnd','atkAnim']) enemies[name]=[0];
  const pos={x:8,y:0,z:0};
  const room=tutorial?survivalRoom(3,1,null,107,0,true):{boss:survivalBoss,bossHp:100};
  const run={enemies,stage:1,roars:0,time:0,survival:room,tutorial,director:{pace:1},
    terrain:{fortress:true,deskBounds:{x:22,z:27,centerZ:3},surface:()=>0,height:()=>0},
    animate:(_,step)=>animations.push(step),player:{pos,radius:.5,hurt:(damage)=>{hits.push(damage);return true},wound:noop},
    sprites:{get:noop,monsterFrame:noop,dirRow:()=>2,camRight:{x:1,z:0},frogBillboardSize:()=>7.5,frogChargeHalfWidth:(_species,scale)=>2.5*scale},introBoss:noop,shake:noop,
    audio:{bossStart:noop,click:noop,whoosh:noop,boom:noop},
    vfx:{norm:{available:()=>3,spawn:noop},enemyCircle:(...a)=>warnings.push(a),enemyLine:(...a)=>warnings.push(a),dust:noop,
      ring:(...a)=>impacts.push(a)}};
  run.boss=new Boss(run);
  run.boss.spawn(species,0,0,true,{kit:true,hp:100,dmg:1});
  return {kit:run.boss.kit,enemies,pos,hits,warnings,impacts,animations};
}

test('only survival species 149 takes the grounded frog kit',()=>{
  const {kit,enemies}=duel();
  assert.equal(kit.float,false);
  assert.equal(enemies.flags[0]&16,0);
  for(const other of [duel(151),duel(149,false)]){
    assert.equal(other.kit.float,true);
    assert.equal(other.kit.frogPose,undefined);
    assert.equal(other.enemies.flags[0]&16,16);
  }
});
test('trial frog counts damage continuously and speeds up after its second taunt',()=>{
  const {kit,enemies,impacts}=duel(149,true,true),timers=[];
  kit.run.later=(seconds,finish)=>timers.push({seconds,finish});
  const hit=amount=>{enemies.hp[0]-=amount;kit.clampHp();};
  const interval=()=>{
    kit.cd=3;
    let elapsed=0,cast=false;
    kit.attack=()=>{cast=true;return 3;};
    while(!cast && elapsed<4){kit.update(.01);elapsed+=.01;}
    assert.ok(cast);
    return elapsed;
  };
  assert.deepEqual([enemies.hp[0],kit.hpFrac],[330_000,1]);
  hit(5_000);assert.equal(kit.hpFrac,.75);
  hit(4_999);assert.equal(kit.taunt,'');
  hit(1);assert.equal(kit.hpFrac,.5);assert.match(kit.taunt,/捶两下/);
  const normal=interval();
  hit(10_000);assert.equal(kit.hpFrac,.35);
  hit(10_000);assert.equal(kit.hpFrac,.2);
  assert.equal(timers.length,1);assert.match(kit.taunt,/捶两下/);
  timers.shift().finish();assert.match(kit.taunt,/轮到我了/);
  assert.equal(interval(),normal);
  timers.shift().finish();
  assert.ok(Math.abs(interval()*1.5-normal)<.02);
  hit(150_000);assert.equal(kit.hpFrac,.1);
  hit(149_999);assert.ok(kit.hpFrac>0);hit(1);
  assert.deepEqual([enemies.hp[0],kit.hpFrac,kit.phase,kit.immune,kit.taunt,timers.length,impacts.length],[0,0,1,0,'',0,0]);
});

test('one burst across both taunt marks preserves excess damage and delivers the lines in order',()=>{
  const {kit,enemies}=duel(149,true,true),timers=[];
  kit.run.later=(_,finish)=>timers.push(finish);
  enemies.hp[0]-=31_500;
  kit.clampHp();kit.clampHp();
  assert.equal(enemies.hp[0],298_500);assert.ok(Math.abs(kit.hpFrac-.199)<1e-9);
  assert.match(kit.taunt,/捶两下/);assert.equal(timers.length,1);
  timers.shift()();assert.match(kit.taunt,/轮到我了/);
  timers.shift()();kit.clampHp();
  assert.deepEqual([kit.taunt,kit.phase,timers.length],['',1,0]);
});
test('formal frog taunts at actual health and speeds up both cooldowns after the second line',()=>{
  const {kit,enemies}=duel(),timers=[];
  kit.run.later=(seconds,finish)=>{assert.equal(seconds,2.4);timers.push(finish);};
  kit.run.ui={popup(){}};enemies.hgt=[2];
  kit.phase=2;enemies.hp[0]=45;
  kit.clampHp();
  assert.deepEqual([kit.hpFrac,kit.taunt,timers.length],[.66,'',0]);
  kit.phaseT=18;
  enemies.hp[0]=51;kit.clampHp();assert.equal(kit.taunt,'');
  enemies.hp[0]=50;kit.clampHp();
  assert.deepEqual([kit.taunt,kit.phase,kit.attackRate],['呱！另一边也捶两下，正舒服呢！',2,1.12]);
  timers.shift()();
  kit.phase=3;kit.phaseT=18;
  enemies.hp[0]=21;kit.clampHp();assert.equal(kit.taunt,'');
  enemies.hp[0]=20;kit.clampHp();
  assert.deepEqual([kit.taunt,kit.phase,kit.attackRate],['捶够了吧？轮到我了，可别眨眼！',3,1.3]);
  kit.cd=kit.ultT=10;
  kit.update(1);
  assert.deepEqual([kit.cd,kit.ultT],[8.7,9]);
  timers.shift()();
  kit.cd=kit.ultT=10;
  kit.update(1);
  assert.deepEqual([kit.cd,kit.ultT],[8.05,8.5]);
  kit.clampHp();
  assert.deepEqual([kit.taunt,kit.phase,timers.length],['',3,0]);
});
test('frog crawl phase follows actual ground travel and pauses during stillness or skills',()=>{
  const {kit,enemies}=duel();
  const step=kit.speed/24;
  enemies.x[0]+=step;kit.tick(.1);
  assert.ok(kit.crawling);assert.ok(Math.abs(kit.crawlPhase-1/71)<1e-8);
  kit.tick(.1);assert.equal(kit.crawling,false);assert.ok(Math.abs(kit.crawlPhase-1/71)<1e-8);
  kit.attack('teleport');kit.tick(.8);
  assert.equal(kit.crawling,false);assert.ok(Math.abs(kit.crawlPhase-1/71)<1e-8);
});
test('ordinary side-on pursuit plays the 71-tick video cycle at its recorded 24 fps',()=>{
  for(const hz of [30,60]){
    const {kit,enemies}=duel();
    const duration=71/24,samples=Math.ceil(duration*hz);
    for(let i=0;i<samples;i++){
      const dt=Math.min(1/hz,duration-i/hz);
      enemies.x[0]+=kit.speed*dt;
      kit.tick(dt);
      const phase=(Math.min((i+1)/hz,duration)/duration)%1;
      const difference=Math.abs(kit.crawlPhase-phase);
      assert.ok(Math.min(difference,1-difference)<1e-7);
    }
    assert.equal(kit.crawling,true);
  }
});
test('02 jumps to its fixed warning and damages only on landing',()=>{
  const {kit,enemies,pos,hits,warnings,impacts}=duel();
  kit.attack('psychic');
  assert.equal(kit.frogPose.stage,'warn');
  assert.deepEqual(warnings[0],[8,0,0,10.8,0xff3028,1.35]);
  kit.tick(.49); assert.equal(enemies.x[0],0);
  kit.tick(.45); assert.ok(enemies.y[0]>4); assert.ok(enemies.x[0]>2);
  assert.deepEqual(hits,[]);
  assert.equal(impacts.length,0);
  kit.tick(.42); assert.equal(enemies.y[0],0); assert.equal(enemies.x[0],8);
  assert.equal(hits.length,1); assert.equal(impacts.length,1);
  assert.deepEqual(impacts[0],[8,0,0,warnings[0][3],0xff3028,.78,0,frogQuakeRingStyle,{matchHitRadius:true}]);
  kit.tick(.5); assert.equal(kit.frogPose,null); assert.equal(hits.length,1);assert.equal(impacts.length,1);
  for(const dodge of [()=>{pos.z=18},()=>{pos.y=2}]){
    Object.assign(pos,{x:8,z:0,y:0});
    kit.attack('psychic'); dodge(); kit.tick(2);
    assert.equal(hits.length,1);
  }
});
test('frog mines hit in flight, on contact or at the end of the proximity fuse',()=>{
  for(const kind of ['flight','touch','fuse']){
    const {kit,pos,hits,warnings}=duel(),run=kit.run,held=[];
    run.vfx.flash=run.vfx.burst=run.audio.shot=()=>{};
    run.orbitals={push:(...args)=>held.push(args)};run.ui={popup(){}};
    kit.bubbleMines();
    assert.equal(kit.mines.length,5);
    const mine=kit.mines[0];kit.mines.splice(1);
    pos.x=kind==='flight'?mine.x*.5:30;
    kit.tick(.3);
    if(kind==='flight'){assert.equal(hits.length,1);assert.equal(kit.mines.length,0);continue;}
    assert.equal(hits.length,0);assert.equal(held[0][5],frogElectricBallShape);
    kit.tick(.31);pos.x=mine.x+(kind==='touch'?0:2);
    kit.tick(.01);
    if(kind==='fuse'){
      assert.equal(warnings.length,1);assert.equal(hits.length,0);
      kit.tick(.45);
    }
    assert.equal(hits.length,1);assert.equal(kit.mines.length,0);
  }
});

test('landing wave reaches the outer warning on the deep axis and hits once',()=>{
  const {kit,pos,hits,animations}=duel();
  kit.attack('psychic');pos.z=14;
  kit.tick(1.36);
  assert.equal(hits.length,0);
  for(const progress of [.1,.25,.5,.75,1])animations[0](progress);
  assert.equal(hits.length,1);
});

test('07 winds up ten matching heads on the final frog and keeps their original orbit',()=>{
  const {kit}=duel(),heads=[];
  kit.run.later=()=>{};
  kit.run.audio.shot=()=>{};
  kit.run.orbitals={push:()=>assert.fail('The old windup stones must not be drawn twice')};
  kit.ancientPower();
  kit.tick(.3);
  kit.drawBarrageWindup({pushHead:(...args)=>heads.push(args)});
  assert.equal(heads.length,10);
  for(const [i,[x,y,z,size,age,seed,alpha,dx,dy,dz]] of heads.entries()){
    const angle=2*Math.PI*i/10+.3*3;
    assert.ok(Math.abs(x-kit.bx-Math.cos(angle)*2.6)<1e-9);
    assert.ok(Math.abs(y-kit.by-1-Math.sin(angle*2)*.4)<1e-9);
    assert.ok(Math.abs(z-kit.bz-Math.sin(angle)*2.6)<1e-9);
    assert.ok(Math.abs(age-.3)<1e-9);
    assert.deepEqual([size,seed,alpha,dx,dy,dz],[1.1*1.3,i,1,Math.cos(angle),0,Math.sin(angle)]);
  }
  kit.tick(1);
  kit.drawBarrageWindup({pushHead:()=>assert.fail('The windup ended when the shots fired')});
  assert.equal(duel(149,false).kit.drawBarrageWindup,undefined);
});
test('06D applies circuit art through the original quake projection and leaves its hit sweep intact',()=>{
  for(const isFinal of [true,false]){
    const {kit,hits,warnings,impacts}=duel(149,isFinal);
    let release,advance;
    kit.run.later=(seconds,callback)=>{assert.equal(seconds,.7);release=callback;};
    kit.run.animate=(seconds,callback)=>{assert.equal(seconds,1.2);advance=callback;};
    kit.quake();
    assert.deepEqual(warnings[0].slice(3),[5,14200954,.7]);
    assert.equal(impacts.length,0);
    release();
    for(const progress of [0,.25,.5,.75,1])advance(progress);
    assert.equal(hits.length,1);
    for(const [i,radius] of [1,7.5,14,20.5,27].entries()){
      assert.deepEqual(impacts[i],[0,0,0,radius,6965796,.05,.97,isFinal?frogQuakeRingStyle:undefined,isFinal?{matchHitRadius:true}:undefined]);
    }
  }
});

test('the final guardian changes only the art on each authored expanding wave',()=>{
  const moves=[
    ['bubbles',[4,4,4]],
    ['auraSphere',[]],
    ['mine',[3]],
    ['fireBlast',[2.4]],
    ['blizzard',[]],
    ['thunder',[3,3,3,3,3]],
    ['solar',[]],
    ['ancientPower',[5]],
    ['transform',[5]],
    ['ultimate',[6,5,5,5,5,5,24,36,48]],
    ['barrier',[3.5]],
    ['phase',[12,20,6,12,18]],
  ];
  for(const [move,radii] of moves){
    for(const isFinal of [true,false]){
      const {kit,enemies,impacts}=duel(149,isFinal),run=kit.run;
      const callbacks=[],contractions=[],noop=()=>{};
      let now=0;
      run.later=(delay,callback)=>callbacks.push({at:now+delay,callback});
      run.animate=(duration,step,finish)=>{step(0);run.later(duration,finish);};
      run.ui={popup:noop,banner:noop};
      Object.assign(run.audio,{power:noop,alarm:noop,shot:noop,cone:noop});
      Object.assign(run,{hitstop:noop,cry:noop,orbitals:{push:noop}});
      Object.assign(run.vfx,{burst:noop,flash:noop,lightning:noop,add:{spawn:noop},
        ground:{spawn:effect=>contractions.push(effect)}});
      Object.assign(enemies,{flash:[0],hgt:[2],within:()=>[]});
      run.terrain.lineClear=()=>true;
      kit.shot=kit.line=noop;
      if(move==='barrier'){enemies.hp[0]=90;kit.clampHp();}
      else if(move==='phase')kit.enterPhase(2);
      else if(move==='mine'){kit.mines.push({x:3,z:2,t:0,arm:0,fuse:.01});kit.tick(.1);}
      else kit[move]();
      while(callbacks.length){
        callbacks.sort((a,b)=>a.at-b.at);
        const event=callbacks.shift();
        now=event.at;event.callback();
      }
      assert.deepEqual(impacts.map(args=>args[3]),radii,move);
      const ordinaryStyle=move==='fireBlast'||move==='thunder'?0:undefined;
      for(const args of impacts){
        assert.equal(args[7],isFinal?frogQuakeRingStyle:ordinaryStyle,move);
        assert.deepEqual(args[8],isFinal&&['mine','fireBlast','thunder'].includes(move)?{matchHitRadius:true}:undefined,move);
      }
      if(move==='ultimate'){
        assert.deepEqual(contractions,[{x:0,y:.15,z:-.5,size:64,endSize:4,life:.7,color:16747224,
          shape:isFinal?frogChargeCircuitShape:3,glow:.05,rot:0}]);
        assert.deepEqual(impacts.slice(-3).map(args=>args[5]),[.6,.6,.6]);
      }
    }
  }
});
test('04 charges through the locked lane once and stops inside the arena',()=>{
  const {kit,enemies,pos,hits,warnings}=duel();
  kit.attack('teleport');
  assert.deepEqual(warnings[0],[0,0,16.5,0,5,0xff3028,.68]);
  assert.equal(kit.frogPose.length,11);
  enemies.scale[0]=.5; // The published lane stays locked through the charge.
  pos.z=warnings[0][4]-.01;
  kit.tick(.5); assert.equal(enemies.x[0],0);
  kit.tick(.45); assert.ok(enemies.x[0]>3); assert.deepEqual(hits,[]);
  kit.tick(.6); assert.equal(enemies.x[0],11); assert.equal(hits.length,1);
  kit.tick(.4); assert.equal(kit.frogPose,null); assert.equal(hits.length,1);
  pos.x=19; pos.z=0;
  kit.attack('teleport'); assert.equal(warnings[1][4],1.25);
  pos.z=warnings[1][4]+.01; kit.tick(2);
  assert.equal(hits.length,1); assert.ok(enemies.x[0]+enemies.radius[0]<22);
});

test('04 extends its warning along the locked aim up to the edge of the floor',()=>{
  const {kit,enemies,pos,hits,warnings}=duel();
  pos.x=-3; pos.z=4;
  kit.attack('teleport');
  const [x,z,endX,endZ]=warnings[0];
  assert.deepEqual([x,z],[0,0]);
  assert.ok(Math.abs(endX+7.2)<1e-9 && Math.abs(endZ-9.6)<1e-9);
  pos.x=endX; pos.z=endZ;
  kit.tick(2); assert.deepEqual(hits,[]);
  enemies.x[0]=0; enemies.z[0]=-17;
  pos.x=0; pos.z=-27;
  kit.attack('teleport');
  assert.deepEqual(warnings[1].slice(0,4),[0,-17,0,-24]);
  assert.ok(Math.abs(kit.frogPose.endZ+22.85)<1e-9);
});
