import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceCombWalk,combFrameRect,combMaxCyclesPerSecond,combStrideLength,plantCombFoot,readCombSole,steerCombVelocity} from '../../source/src/actors/comb-walk.js';
import {groundMotionLength,screenToGround} from '../../source/src/world/ground-motion.js';

test('projected vertical travel does not fast-forward the comb gait',()=>{
  const motion={a:1,b:0,c:0,d:Math.sin(24*Math.PI/180)};
  for(const hz of [30,60])for(const speed of [2,4,9]){
    const phases=[];
    for(const [sx,sy] of [[1,0],[0,1],[0,-1],[Math.SQRT1_2,Math.SQRT1_2]]){
      const v=screenToGround(motion,sx*speed,sy*speed);
      let state=advanceCombWalk(null,1,0,true,0,0,0,0,1,motion),cycles=0;
      for(let i=1;i<=hz;i++){
        const old=state.phase;
        state=advanceCombWalk(state,1,0,true,i/hz,0,v.x*i/hz,v.z*i/hz,1,motion);
        cycles+=(state.phase-old+1)%1;
      }
      assert.ok(cycles<=combMaxCyclesPerSecond+1e-8,'GIF must have a bounded cadence');
      phases.push(cycles);
    }
    assert.ok(Math.max(...phases)-Math.min(...phases)<1e-8,'same visible speed means same gait');
  }
});

test('comb steering preserves visible speed and a smooth turn under the shallow camera',()=>{
  const motion={a:1,b:0,c:0,d:Math.sin(24*Math.PI/180)};
  for(const hz of [30,60]){
    const enemy={fx:[1],fz:[0],vx:[4],vz:[0]};let heading=0;
    for(let i=0;i<hz;i++){
      steerCombVelocity(enemy,0,0,1,4,10,1/hz,motion);
      const next=Math.atan2(motion.d*enemy.vz[0],enemy.vx[0]);
      assert.ok(next-heading<=3.80001/hz,'turn speed stays bounded in screen space');
      assert.ok(groundMotionLength(motion,enemy.vx[0],enemy.vz[0])<=4.00001);
      heading=next;
    }
    assert.ok(Math.abs(heading-Math.PI/2)<1e-8);
    assert.ok(groundMotionLength(motion,enemy.vx[0],enemy.vz[0])>3.98);
  }
});

test('walking velocity and sprite face the same way throughout a 180-degree turn',()=>{
  for(const hz of [15,30,60]){
    const enemy={fx:[1],fz:[0],vx:[4],vz:[0]};
    let x=0,z=0;
    let state=advanceCombWalk(null,3,0,true,0,0,x,z,1);
    for(let i=1;i<=hz;i++){
      const oldHeading=state.heading;
      steerCombVelocity(enemy,0,-1,0,4,10,1/hz);
      x+=enemy.vx[0]/hz; z+=enemy.vz[0]/hz;
      const heading=Math.atan2(enemy.vz[0],enemy.vx[0]);
      state=advanceCombWalk(state,3,heading,true,i/hz,0,x,z,1);
      assert.ok(Math.abs(state.heading-oldHeading)<=6.201/hz);
      assert.ok(Math.cos(state.heading-heading)>.99999);
    }
    assert.ok(enemy.fx[0]<-.999);
    steerCombVelocity(enemy,0,0,0,4,10,1/hz);
    assert.ok(enemy.fx[0]<-.999);
    const fresh=advanceCombWalk(state,4,-.8,false,1.01,0,48,5,1);
    assert.equal(fresh.heading,-.8);assert.equal(Math.abs(fresh.roll),0);
  }
});

test('footfalls follow distance, cease when blocked and settle on level teeth',()=>{
  function stride(seconds){
    let state=advanceCombWalk(null,1,0,true,0,0,0,0,1);
    for(let i=1;i<=60*seconds;i++)
      state=advanceCombWalk(state,1,0,true,i/60,0,2.75*i/(60*seconds),0,1);
    return state;
  }
  const fast=stride(1),slow=stride(2);
  assert.ok(Math.abs(fast.phase-(2.75/combStrideLength)%1)<1e-5);
  assert.ok(Math.abs(slow.phase-fast.phase)<1e-5);
  for(let i=1;i<=120;i++)advanceCombWalk(slow,1,0,true,2+i/60,0,2.75,0,1);
  assert.ok(slow.weight<.001);
  assert.ok(Math.abs(slow.roll)<.001);
});

test('the supporting tooth switches sides while its lowest edge stays on the ground',()=>{
  const cell=12,rgba=new Uint8ClampedArray(cell*cell*4);
  for(let x=2;x<=9;x++)rgba[(4*cell+x)*4+3]=255;
  for(const x of [2,9])rgba[(9*cell+x)*4+3]=255;
  const sole=readCombSole(rgba,cell,0,cell);
  for(const roll of [-.21,0,.21]){
    const pose={roll};
    plantCombFoot(pose,sole,3,4);
    const teeth=[2,9].map(x=>{
      const localX=(x/(cell-1)-.5)*3,localY=(1-9.45/(cell-1))*4;
      return Math.sin(roll)*localX+Math.cos(roll)*localY-pose.soleY;
    });
    assert.ok(Math.abs(Math.min(...teeth))<1e-7);
    if(roll)assert.equal(Math.sign(pose.soleX),-Math.sign(roll));
  }
});

test('all 32 headings sample the same GIF poses and delays across the loop',()=>{
  const rows=Array.from({length:32},(_,row)=>Array.from({length:13},(_,col)=>row*13+col));
  const cols=[0,1,2,3,4,5,6,5,4,3,2,1,0,7,8,9,10,11,12,11,10,9,8,7];
  for(let yaw=0;yaw<32;yaw++){
    let ms=0;
    for(const [i,col] of cols.entries()){
      const end=ms+(i%6===2?50:40);
      for (const sample of [ms+1,end-1])
        assert.equal(combFrameRect(rows,yaw/4-8,sample/1000),rows[yaw][col]);
      ms=end;
    }
    assert.equal(combFrameRect(rows,yaw/4,1),rows[yaw][0]);
  }
});
