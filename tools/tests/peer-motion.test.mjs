import assert from 'node:assert/strict';
import test from 'node:test';
import {acceptPeerSample,advancePeerMotion} from '../../source/src/network/peer-motion.js';
import {UT,WT} from '../../source/src/combat/encounters.js';

test('walking teammates transmit a landing frame with or without a shield',()=>{
  const writer=new UT(),coop={run:{enemies:{}}};
  for(const [frame,bonus] of [[84,0],[130,12],[undefined,0],[undefined,18]]){
    const player={x:1,y:0,z:2,hpNow:10,maxHp:10,level:1,bonus,oniHalfFrame:frame,windRush:frame==null};
    writer.begin(1,player,null,1);
    const packet=writer.finish([],coop);
    const snap=WT(packet.slice().buffer);
    assert.equal(snap.player.windRush,frame==null);
    assert.equal(snap.player.oniHalfFrame,frame);
    assert.equal(snap.player.bonus,bonus);
  }
});

test('remote gait interpolates across a loop and stops without inventing another hop',()=>{
  const peer={buf:[],x:0,y:0,z:0,stage:1};
  function sample(ts,phase){acceptPeerSample(peer,{ts,x:0,y:0,z:0,face:0,oniHalfFrame:phase},1,ts);}
  sample(0,238);sample(.1,3);
  peer.cursor=.05;advancePeerMotion(peer,0,0);
  assert.ok(peer.oniGaitSeconds<.04);
  sample(.2,84);sample(.3,0);
  peer.cursor=.3;advancePeerMotion(peer,0,0);
  assert.equal(peer.oniGaitSeconds,0);
});

test('15 Hz snapshots under jitter, delay burst and a skipped packet',()=>{
  const peer={buf:[],x:0,y:0,z:0,stage:1},packets=[];
  for(let i=0;i<75;i++){
    if(i===22)continue;
    const ts=i/15,arrival=ts+.04+([0,.02,0,.01][i%4])+(i===48?.12:0);
    packets.push({ts,arrival,x:ts*8,y:0,z:0,face:0});
  }
  packets.sort((a,b)=>a.arrival-b.arrival);
  let previous=0,cursor=-Infinity;
  for(let frame=0;frame<290;frame++){
    const now=frame/60;
    while(packets.length&&packets[0].arrival<=now){
      const sample=packets.shift();acceptPeerSample(peer,sample,1,sample.arrival);
    }
    advancePeerMotion(peer,now,1/60);
    if(!peer.buf.length)continue;
    assert.ok(peer.cursor>=cursor);cursor=peer.cursor;
    assert.ok(peer.x>=previous-.01 && peer.x-previous<.6,'continuous movement');
    if(now>.5)assert.ok(now*8-peer.x<2.8,'bounded display lag');
    previous=peer.x;
  }
  // A new stage or teleport resets the path, with no slide across the map.
  const ts=6;
  acceptPeerSample(peer,{ts,x:-70,y:2,z:-30,face:1},2,ts+.04);peer.stage=2;
  advancePeerMotion(peer,ts+.04,1/60);assert.equal(peer.x,-70);
});

test('a teammate transitions from an airborne sample into a planted charge, then resumes the hop',()=>{
  const peer={buf:[],stage:1};
  for(const [ts,charge,oniHalfFrame] of [[0,false,24],[.05,true,0],[.55,true,24],[.6,false,9]]){
    acceptPeerSample(peer,{ts,charge,oniHalfFrame,x:0,y:0,z:0,face:0},1,ts);
  }
  for(const time of [0,.05,.3]){peer.cursor=time;advancePeerMotion(peer,0,0);}
  assert.equal(peer.oniChargeEntryGait,13/24);
  peer.cursor=.6;advancePeerMotion(peer,0,0);
  assert.equal(peer.oniChargeTime,null);
  assert.equal(peer.oniGaitSeconds,9/48);
});

test('the teammate circle roll blends from planted gait and releases its cast clock after both laps',()=>{
  const peer={buf:[],stage:1};
  for(const [ts,roll,oniHalfFrame] of [[0,false,84],[.1,true,0],[1.1,true,48],[2.2,false,0]]){
    acceptPeerSample(peer,{ts,roll,oniHalfFrame,x:0,y:0,z:0,face:0},1,ts);
  }
  peer.cursor=0;advancePeerMotion(peer,0,0);
  peer.cursor=.6;advancePeerMotion(peer,0,0);
  assert.equal(peer.oniRollEntryGait,13/24);
  assert.equal(peer.oniRollTime,.5);assert.equal(peer.oniGaitSeconds,0);
  peer.cursor=2.2;advancePeerMotion(peer,0,0);
  assert.equal(peer.oniRollTime,null);
});

test('a 20 Hz teammate keeps up with the fast section of the roll',()=>{
  const peer={buf:[],stage:1},radius=5.75,step=.05;
  for(let i=0;i<=8;i++){
    const ts=i*step,angle=ts*4*Math.PI/1.7;
    acceptPeerSample(peer,{ts,roll:true,oniHalfFrame:Math.round(ts*48),face:0,
      x:radius*Math.cos(angle),y:0,z:radius*Math.sin(angle)},1,ts);
  }
  for(let i=1;i<=8;i++){
    const x=peer.x,z=peer.z;
    peer.cursor=i*step;advancePeerMotion(peer,0,step);
    const stride=Math.hypot(peer.x-x,peer.z-z);
    assert.ok(stride>1.6 && stride<2.13,'rolling uses the skill speed at this frame rate');
  }
});

test('the teammate spin uses the cast clock and returns to the walking clock at recovery',()=>{
  const peer={buf:[],stage:1};
  for(const [ts,slam,oniHalfFrame] of [[0,false,120],[.1,true,0],[.6,true,24],[1.1,true,48],[1.7,false,0]]){
    acceptPeerSample(peer,{ts,slam,oniHalfFrame,x:0,y:0,z:0,face:0},1,ts);
  }
  peer.cursor=.05;advancePeerMotion(peer,0,0);assert.equal(peer.oniSlamTime,null);
  peer.cursor=.85;advancePeerMotion(peer,0,0);assert.equal(peer.oniSlamTime,.75);
  peer.cursor=1.7;advancePeerMotion(peer,0,0);assert.equal(peer.oniSlamTime,null);
  assert.equal(peer.oniGaitSeconds,0);
});

