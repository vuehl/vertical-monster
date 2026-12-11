import test from 'node:test';
import assert from 'node:assert/strict';
import {$ as Camera,ht as Vector3} from '../../source/src/vendor/three-DmSYIDKK.js';
import {deskCamera} from '../../source/src/world/desk2d.js';
import {courtBounds} from '../../source/src/world/fortress-court.js';
import {groundMotionFrame,screenToGround} from '../../source/src/world/ground-motion.js';
import {gm as Pickups} from '../../source/src/combat/field-effects.js';
import {StylizedSkillFX} from '../../source/src/effects/stylized-skill-vfx.js';
import {projectileHitFraction,sweptProjectileTargets} from '../../source/src/combat/projectile-path.js';
import {CrowdGrid} from '../../source/src/performance/crowd-grid.js';
import {CombatDebris} from '../../source/src/effects/combat-debris.js';

function pickupScene(boss=false){
  const noop=()=>{},player={pos:new Vector3(0,0,25),vel:new Vector3(),stats:{pickupRange:6},speedNow:0,xp:0,
    addXp(value){this.xp+=value;}};
  const run={player,r:{camera:new Camera(70,390/844,.1,600),scene:{add:noop},shared:{}},sprites:{},
    terrain:{fortress:true,deskBounds:courtBounds,deskExteriorSheets:[],play:26,surface:()=>0,height:()=>0,
      ...(boss?{cyberPC:{}}:{})},state:'play',survival:{},ui:{},
    performance:{pickupSimple:true,mergeInterval:1,mergeXp:100},
    meta:{profile:{settings:{pickupFx:'simple'}}},audio:{xp:noop},vfx:{burst:noop,dust:noop,text:{spawn:noop}}};
  deskCamera(run);
  return {run,player,drops:new Pickups(run),motion:groundMotionFrame(run.terrain,run.r.camera,0,0,25)};
}

test('walking near XP attracts it from the same visible radius in both rooms',()=>{
  for(const boss of [false,true])for(let angle=0;angle<Math.PI*2;angle+=Math.PI/4){
    const {player,drops,motion}=pickupScene(boss),sx=Math.cos(angle),sy=Math.sin(angle);
    const outside=screenToGround(motion,sx*6.2,sy*6.2);
    drops.spawnXp(outside.x,0,player.pos.z+outside.z,1);
    drops.age[0]=.25;drops.rest[0]=1;drops.update(1/30);
    assert.equal(drops.attract[0],0,'outside the normal pickup range');
    const nearby=screenToGround(motion,sx*5.5,sy*5.5);
    drops.x[0]=nearby.x;drops.z[0]=player.pos.z+nearby.z;
    drops.update(1/30);
    assert.equal(drops.attract[0],1,'nearby XP must attract in every direction');
    for(let i=0;i<60;i++)drops.update(1/30);
    assert.equal(player.xp,1);assert.equal(drops.count,0);
  }
});

test('distant XP flies to the hero during regular combat without sweeping distant coins',()=>{
  for(const fps of [30,60])for(const room of ['timed','boss','single']){
    const {run,player,drops}=pickupScene(room==='boss');
    if(room==='single')run.survival=null;
    drops.spawnXp(18,0,-24,2);
    drops.spawnCoin(18,0,-24,5);
    for(let i=0;i<fps/3;i++)drops.update(1/fps);
    assert.deepEqual([...drops.attract.slice(0,2)],[0,0]);
    for(let i=0;i<fps;i++)drops.update(1/fps);
    assert.equal(drops.attract[0],1);
    assert.ok(!drops.stageRewardsPending);
    for(let i=0;i<fps*2;i++)drops.update(1/fps);
    drops.spawnXp(-16,0,-24,3);
    for(let i=0;i<fps*3;i++)drops.update(1/fps);
    assert.equal(player.xp,5);
    assert.ok(drops.count===1&&drops.alive[1]&&!drops.attract[1]);
  }
});

test('attracted XP catches a running hero, including vertical and boosted travel',()=>{
  for(const fps of [30,60])for(const [vx,vz] of [[8.2,0],[0,20],[0,-20],[0,65]]){
    const {player,drops,motion}=pickupScene(),length=Math.hypot(vx,vz);
    const projected=Math.hypot(motion.a*vx+motion.b*vz,motion.c*vx+motion.d*vz);
    player.vel.set(vx,0,vz);player.speedNow=projected;
    drops.spawnXp(-vx/projected*5.5,0,player.pos.z-vz/projected*5.5,1);
    drops.age[0]=1;drops.rest[0]=1;drops.update(1/fps);
    assert.equal(drops.attract[0],1);
    for(let i=0;i<fps*1.5;i++){
      player.pos.x+=vx/fps;player.pos.z+=vz/fps;drops.update(1/fps);
    }
    assert.equal(drops.count,0,`XP fell behind at ${length} world units/s`);
    assert.equal(player.xp,1,'each orb is credited exactly once');
  }
});

test('area waves originate on the terrain and do not add an upright slash',()=>{
  const rings=[],fx=Object.assign(Object.create(StylizedSkillFX.prototype),{
    run:{terrain:{surface:()=>3,height:()=>0}},allowed:()=>true,particle(){},surface(){},
    volume(){throw Error('A floor wave must not spawn an upright volume');},
    vfx:{ring(...args){rings.push(args);}},
  });
  for(const type of ['fire','water','flying','electric'])fx.nova(type,2,15,7,6);
  for(const ring of rings){
    assert.deepEqual(ring.slice(0,4),[2,3.02,7,6]);
    assert.equal(ring[8].matchHitRadius,true,'the wave boundary matches its damage radius');
  }
});

function projectileTargets(){
  // Reverse spatial order deliberately: a non-piercing shot must hit ID 1 first.
  const enemies={x:[7,2,4,5],y:[0,0,8,0],z:[0,0,0,3],hgt:[1,1,1,1],radius:[.2,.2,.2,.2],alive:[1,1,1,1],dying:[0,0,0,0]};
  const grid=new CrowdGrid(4);grid.build(4,enemies.x,enemies.z,enemies.alive,enemies.radius,enemies.dying);
  enemies.within=(x,z,r,out)=>grid.within(x,z,r,enemies,out);
  return enemies;
}

test('a fast shot crosses small bodies in order without hitting high or off-path enemies',()=>{
  const e=projectileTargets();
  assert.deepEqual(sweptProjectileTargets(e,0,.5,0,10,.5,0,.1),[1,0]);
  assert.ok(Math.abs(projectileHitFraction(e,1,0,.5,0,10,.5,0,.1)-.17)<1e-8);
  assert.equal(projectileHitFraction(e,3,0,.5,0,10,.5,0,.1),Infinity);
});

test('swept hits remain the same at 15, 30 and 60 frames per second',()=>{
  const e=projectileTargets();
  for(const fps of [15,30,60]){
    const hits=new Set();let x=0;
    while(x<9){const next=x+174/fps;for(const id of sweptProjectileTargets(e,x,.5,0,next,.5,0,.1))hits.add(id);x=next;}
    assert.deepEqual([...hits],[1,0]);
  }
});

test('sloping shots intersect height during the travelled segment, not just at its end',()=>{
  const e=projectileTargets();
  e.x[0]=5;e.y[0]=5;
  const t=projectileHitFraction(e,0,0,0,0,10,10,0,.1);
  assert.ok(t>.4&&t<.6);
  assert.equal(projectileHitFraction(e,0,0,0,0,10,0,0,.1),Infinity);
  assert.equal(projectileHitFraction(e,0,5,5,0,5,5,0,.1),0);
  assert.equal(projectileHitFraction(e,0,0,5,0,0,5,0,.1),Infinity);
});

function debrisScene(){
  const run={time:0,terrain:{surface:()=>0},player:{pos:{x:-3,z:0}},
    enemies:{x:[0],y:[0],z:[0],hgt:[2],scale:[1],gen:[1],glyphWords:['青行灯']}};
  return {run,debris:new CombatDebris(null,run,()=>.5)};
}

test('live hits shed a few chips and death makes a larger independent burst',()=>{
  const {run,debris}=debrisScene();
  assert.equal(debris.hit(0,{dirX:1,dirZ:0}),3);
  assert.equal(debris.hit(0,{dirX:1,dirZ:0}),0,'simultaneous pellets share one contact burst');
  run.time=.08;assert.equal(debris.hit(0,{},true),5);
  assert.equal(debris.death(0),9,'death is not suppressed by the contact cooldown');
  assert.equal(debris.n,17);
  assert.ok(debris.size.slice(0,3).every(s=>s<debris.size[8]));
  assert.deepEqual(new Set(debris.tile.slice(0,3)),new Set([0,1,2]));
});

test('chips travel, fall to the floor, clear promptly and respect hidden effects',()=>{
  for(const fps of [30,60]){
    const {run,debris}=debrisScene();debris.death(0,{dirX:1,dirZ:0});
    const before=debris.x[1];debris.update(.1);assert.notEqual(debris.x[1],before);
    for(let i=0;i<fps;i++){
      debris.update(1/fps);assert.ok(debris.y.slice(0,debris.n).every(y=>y>=.0549));
    }
    assert.equal(debris.n,0);run.hideOwnFx=true;assert.equal(debris.death(0),0);
    run.hideOwnFx=false;debris.hit(0);debris.clear();assert.equal(debris.n,0);assert.equal(debris.hit(0),3);
  }
});

test('simultaneous kills use a bounded shared debris pool and recycled enemies can be hit immediately',()=>{
  const {run,debris}=debrisScene();
  for(let i=0;i<100;i++)debris.death(0);
  assert.equal(debris.n,320);assert.equal(debris.x.length,320);
  debris.clear();assert.equal(debris.hit(0),3);run.enemies.gen[0]++;
  assert.equal(debris.hit(0),3);debris.update(1);assert.equal(debris.n,0);
});
