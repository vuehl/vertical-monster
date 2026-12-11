import test from 'node:test';
import assert from 'node:assert/strict';
import {$ as Camera,ht as Vector3} from '../../source/src/vendor/three-DmSYIDKK.js';
import {deskCamera} from '../../source/src/world/desk2d.js';
import {courtBounds} from '../../source/src/world/fortress-court.js';
import {groundMotionFrame,groundMotionLength,groundPursuitScale,screenToGround} from '../../source/src/world/ground-motion.js';
import {Av as EnemyDirector} from '../../source/src/combat/enemies.js';

function scene(boss,width=390,height=844,x=0,z=15){
  const camera=new Camera(70,width/height,.1,600),player={pos:new Vector3(x,0,z)};
  const terrain={fortress:true,deskBounds:courtBounds,deskExteriorSheets:[],play:26,...(boss?{cyberPC:{}}:{}),
    inBounds:(x,z,r=0)=>Math.abs(x)<26-r&&Math.abs(z-28)<56-r,inWater:()=>false};
  const run={r:{camera},terrain,player,state:'play',ui:{}};
  deskCamera(run);
  return run;
}

test('all input directions project at equal speed with the ordinary and boss lenses',()=>{
  for(const boss of [false,true])for(const [width,height] of [[320,568],[390,844],[430,932]])for(const z of [0,40,64,80]){
    const run=scene(boss,width,height,0,z),p=run.player.pos,camera=run.r.camera;
    const frame=groundMotionFrame(run.terrain,camera,p.x,p.y,p.z),start=p.clone().project(camera);
    const horizontal=p.clone().add(new Vector3(.0001,0,0)).project(camera).sub(start);
    const expected=Math.hypot(horizontal.x*width,horizontal.y*height);
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4,x=Math.cos(angle),y=Math.sin(angle);
      const v=screenToGround(frame,x,y);
      const end=p.clone().add(new Vector3(v.x*.0001,0,v.z*.0001)).project(camera).sub(start);
      const sx=end.x*width,sy=-end.y*height;
      assert.ok(Math.abs(Math.hypot(sx,sy)/expected-1)<.00001,`${boss}/${width}/${z}/${i}: speed`);
      assert.ok(Math.abs(sx/expected-x)<.00001&&Math.abs(sy/expected-y)<.00001,'input direction');
    }
  }
});

test('enemy pursuit stays pointed at its target without slower vertical approaches',()=>{
  for(const boss of [false,true]){
    const run=scene(boss),camera=run.r.camera;
    for(const [x,z] of [[8,15],[-8,15],[0,-5],[0,35],[8,35]]){
      const frame=groundMotionFrame(run.terrain,camera,x,0,z),dx=-x,dz=15-z;
      const length=Math.hypot(dx,dz),scale=groundPursuitScale(frame,dx/length,dz/length);
      assert.ok(Math.abs(groundMotionLength(frame,dx/length*scale,dz/length*scale)-1)<1e-10);
      assert.ok(scale>0,'pursuit must never reverse');
    }
  }
});

test('wave spawns remain near the hero in the extended southern half, including corners',()=>{
  let seed=53;
  const rng={range:(lo,hi)=>lo+(hi-lo)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)};
  for(const [x,z] of [[0,-10],[0,50],[0,80],[23,80],[-23,80]]){
    const run=scene(false,390,844,x,z);
    const director=Object.assign(Object.create(EnemyDirector.prototype),{run,rng});
    const frame=groundMotionFrame(run.terrain,run.r.camera,x,0,z);
    let placed=0;
    for(let i=0;i<100;i++){
      const p=director.spawnPoint(14,22);
      if(!p)continue;
      placed++;
      const distance=groundMotionLength(frame,p.x-x,p.z-z);
      assert.ok(run.terrain.inBounds(p.x,p.z,5));
      assert.ok(distance>=14-1e-8&&distance<=22+1e-8,'safe and nearby spawn');
      if(z>60)assert.ok(p.z>20,'must not clamp back to the old northern square');
    }
    assert.ok(placed>95,`insufficient spawns at ${x}, ${z}: ${placed}`);
  }
});

test('legacy worlds retain their world-space movement',()=>{
  const frame=groundMotionFrame({},null,0,0,0);
  assert.deepEqual(screenToGround(frame,3,4),{x:3,z:4});
  assert.equal(groundMotionLength(frame,3,4),5);
});
