import test from 'node:test';
import assert from 'node:assert/strict';
import {applyFrogFootfallShake,emitFrogFootfalls} from '../../source/src/effects/frog-foot-dust.js';

test('walk dust lands at distinct paws and drifts backward once per contact',()=>{
  const puffs=[];
  const kit={
    bx:4,bz:2,i:0,E:{species:[149],scale:[2.6],fx:[1],fz:[0]},
    crawlMotion:{a:1,b:0,c:0,d:1},
    run:{
      terrain:{surface:()=>2},
      sprites:{dirRow:()=>2,frogBillboardSize:()=>19.227},
      vfx:{norm:{available:()=>2,spawn:puff=>puffs.push(puff)}},
    },
  };
  const advance=(start,end)=>emitFrogFootfalls(kit,start/71,end/71,.1,0);
  kit.run.realTime=1;
  advance(15,17);assert.equal(puffs.length,0);
  advance(17,19);assert.equal(puffs.length,2);
  assert.equal(kit.footfallAt,1);assert.equal(kit.footfallSide,1);
  kit.run.realTime=2;
  advance(19,40);assert.equal(puffs.length,2);
  assert.equal(kit.footfallAt,1);
  advance(40,54);assert.equal(puffs.length,4);
  assert.equal(kit.footfallAt,2);assert.equal(kit.footfallSide,-1);
  advance(70,73);assert.equal(puffs.length,4);
  advance(2,20);assert.equal(puffs.length,6);
  assert.ok(puffs[0].x>kit.bx&&puffs[2].x<kit.bx);
  assert.ok(puffs.every(p=>[p.x,p.y,p.z,p.vx,p.vz].every(Number.isFinite)));
  assert.ok(puffs.every(p=>p.z===kit.bz));
  assert.ok(puffs.every(p=>p.vx<0&&p.y>2&&p.y<2.4&&p.life<1&&p.endSize>p.size));
  kit.run.vfx.norm.available=()=>0;
  kit.run.realTime=3;
  advance(50,52);assert.equal(puffs.length,6);
  assert.equal(kit.footfallAt,3);
  kit.run.realTime=4;advance(48,89);
  assert.equal(kit.footfallSide,1);assert.equal(kit.footfallAt,4);
  kit.run.realTime=5;advance(18,19);
  assert.equal(kit.footfallAt,4,'a contact on the start boundary was already processed');
  advance(18,195);
  assert.equal(kit.footfallSide,-1);assert.equal(kit.footfallAt,5);
});

test('contact applies one screen-space pulse at all frame rates and respects shake settings',()=>{
  const kit={footfallAt:1,footfallSide:1,crawling:true};
  let x,y;
  const settings={shakeOn:true,screenShake:1};
  const run={boss:{kit},state:'play',meta:{profile:{settings}},
    r:{canvas:{getBoundingClientRect:()=>({height:780})},camera:{
      projectionMatrix:{elements:{5:2/780,15:1}},translateX:dx=>x+=dx,translateY:dy=>y+=dy}},
  };
  const draw=(age,secondsSinceTick=0)=>{
    x=y=0;run.realTime=1+age;applyFrogFootfallShake(run,run.realTime+secondsSinceTick);
    return [x,y];
  };
  for(const fps of [15,30,60]){
    const motion=Array.from({length:Math.ceil(fps*.21)},(_,frame)=>draw(frame/fps)[1]);
    assert.equal(motion[0],5);
    assert.ok(motion.some(offset => offset < -1));
    assert.equal(motion.at(-1),0);
  }
  const betweenTicks=draw(0,1/60);
  assert.ok(betweenTicks[1]>1&&betweenTicks[1]<5);
  assert.deepEqual(betweenTicks,draw(1/60));
  assert.equal(draw(0)[0],-1);kit.footfallSide=-1;assert.equal(draw(0)[0],1);
  settings.screenShake=.5;assert.equal(draw(0)[1],2.5);
  settings.screenShake=0;assert.deepEqual(draw(0),[0,0]);
  settings.screenShake=1;settings.shakeOn=false;assert.deepEqual(draw(0),[0,0]);
  settings.shakeOn=true;kit.crawling=false;assert.deepEqual(draw(0),[0,0]);
  kit.crawling=true;run.state='paused';assert.deepEqual(draw(0),[0,0]);
  run.state='play';run.boss=null;assert.deepEqual(draw(0),[0,0]);
});
