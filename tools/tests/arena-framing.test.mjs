import test from 'node:test';
import assert from 'node:assert/strict';
import {$ as Camera,ht as Vector3,I as Group} from '../../source/src/vendor/three-DmSYIDKK.js';
import {courtBounds,fortressDoorSites} from '../../source/src/world/fortress-court.js';
import {extendArenaDepth} from '../../source/src/world/arena-framing.js';
import {deskCamera} from '../../source/src/world/desk2d.js';
import {createDeskNavigation,createSpawnPlacement} from '../../source/src/world/desk-navigation.js';

test('the longer court preserves the north entrance and has floor past the former south limit',()=>{
  const terrain={group:new Group(),deskAtlas:{x:27,z:29}};
  extendArenaDepth(terrain);terrain.group.updateMatrixWorld(true);
  const worldZ=z=>new Vector3(0,0,z).applyMatrix4(terrain.group.matrixWorld).z;
  assert.equal(worldZ(-28),-28);
  assert.equal(fortressDoorSites().top.z,-25.2);
  assert.equal(worldZ(28),courtBounds.centerZ+courtBounds.z);
  assert.ok(worldZ(28)>75);
  assert.equal(terrain.deskAtlas.centerZ-terrain.deskAtlas.z,worldZ(-29));
});

test('both phone lenses keep the south boundary near the bottom and the walking hero visible',()=>{
  for(const [width,height] of [[320,568],[390,844],[430,932]])for(const boss of [false,true]){
    const camera=new Camera(70,width/height,.1,600),player={pos:new Vector3(0,0,boss?-2:-10)};
    const terrain={fortress:true,deskBounds:courtBounds,deskExteriorSheets:[],...(boss?{cyberPC:{}}:{})};
    const run={r:{camera},terrain,player,state:'play',ui:{}};
    const frame=z=>{player.pos.z=z;deskCamera(run);camera.updateMatrixWorld();};
    frame(player.pos.z);
    const initial=camera.position.clone(),projection=camera.projectionMatrix.clone();
    frame(player.pos.z+5);assert.ok(Math.abs(camera.position.z-initial.z-5)<1e-6,'Entry must retain normal camera tracking');
    const south=courtBounds.centerZ+courtBounds.z;
    frame(south-2);
    assert.deepEqual(camera.projectionMatrix,projection,'Walking must not change the accepted zoom or lens');
    const edge=new Vector3(0,0,south+2).project(camera),hero=player.pos.clone().project(camera);
    assert.ok(edge.y<-.90&&edge.y>=-1.00001,`${width}/${boss}: floor edge at ${edge.y}`);
    assert.ok(hero.y<0&&hero.y>-.97,`${width}/${boss}: hero at ${hero.y}`);
    const held=camera.position.z;frame(south-3);assert.equal(camera.position.z,held);
  }
});

test('normal and boss rooms have identical projection and angles at the same position',()=>{
  for(const [w,h] of [[320,568],[390,844],[430,932]])for(const z of [-10,25,82]){
    const frames=[false,true].map(boss=>{
      const camera=new Camera(70,w/h,.1,600),player={pos:new Vector3(0,0,z)};
      const terrain={fortress:true,deskBounds:courtBounds,deskExteriorSheets:[],...(boss?{cyberPC:{}}:{})};
      const run={r:{camera},terrain,player,state:'play',ui:{}};deskCamera(run);
      return {projection:camera.projectionMatrix.toArray(),view:camera.matrixWorldInverse.toArray(),pitch:run.camPitch};
    });
    assert.deepEqual(frames[0],frames[1]);assert.equal(frames[0].projection[15],1);
  }
});

test('offset navigation routes around obstacles and places enemies in the extended floor',()=>{
  const terrain={desk2d:true,deskBounds:courtBounds,play:26,arenaR:Infinity,spawn:{x:0,z:-10},height:()=>0,
    inBounds:(x,z,r=0)=>Math.abs(x)<26-r&&Math.abs(z-28)<56-r,
    hitProp:(x,y,z,r)=>Math.abs(x)<5+r&&Math.abs(z-61)<2+r};
  const steer=createDeskNavigation(terrain),direction={x:0,z:1};
  let x=0,z=48,detoured=false;
  for(let i=0;i<1500&&Math.hypot(x,75-z)>.3;i++){
    steer.advance();const d=Math.hypot(x,75-z);direction.x=-x/d;direction.z=(75-z)/d;
    const routed=steer(x,z,0,75,.5,direction);
    if(routed)detoured=true;
    const nx=x+direction.x*.1,nz=z+direction.z*.1;
    if(!terrain.hitProp(nx,0,nz,.5)){x=nx;z=nz;}
  }
  assert.ok(detoured&&Math.hypot(x,75-z)<.3,`pursuit stopped at ${x}, ${z}`);
  const place=createSpawnPlacement(terrain),out={};
  assert.ok(place(3,74,.5,out));
  assert.ok(out.z>70&&terrain.inBounds(out.x,out.z,.5));
});
