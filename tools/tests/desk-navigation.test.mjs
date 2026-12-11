import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createDeskNavigation,createSpawnPlacement} from '../../source/src/world/desk-navigation.js';
import {paperBox,hitsPaperBox,resolvePaperBox,moveEnemyPastProps} from '../../source/src/world/paper-collision.js';
import {deskPixelsPerUnit as scale,deskTilt} from '../../source/src/world/desk-framing.js';
const layout=JSON.parse(fs.readFileSync(new URL('../../resources/public/config/desk2d-layout.json',import.meta.url)));

function terrainFor(kind){
  const rects=layout.rects.filter(r=>r[0]===kind);
  const left=Math.min(...rects.map(r=>r[1])),right=Math.max(...rects.map(r=>r[3]));
  const top=Math.min(...rects.map(r=>r[2])),bottom=Math.max(...rects.map(r=>r[4]));
  const boxes=rects.map(([,l,t,r,b])=>paperBox((l+r-left-right)/2/scale,(t+b-top-bottom)/2/scale/deskTilt,(r-l)/scale,(b-t)/scale/deskTilt,1000,0));
  const hw=(right-left)/2/scale,hd=(bottom-top)/2/scale/deskTilt;
  return {hw,hd,deskBounds:{x:hw+10,z:hd+10},inBounds(x,z,r=0){return Math.abs(x)<hw+10-r&&Math.abs(z)<hd+10-r;},
    hitProp(x,y,z,r){return boxes.some(b=>hitsPaperBox(b,x,z,r));},
    resolve(x,z,r,y,out){out.x=x;out.z=z;for(const b of boxes)resolvePaperBox(b,out,r);return out;},propTop(){return -Infinity;}};
}

test('first desk routes share a bounded floor-scan budget across body sizes',()=>{
  let checks=0;
  const terrain={deskBounds:{x:50,z:36},inBounds(){checks++;return true;},hitProp:()=>false};
  const steer=createDeskNavigation(terrain),direction={};
  for(const radius of [.45,1,2])steer(-10,0,10,0,radius,direction);
  assert.equal(checks,0);
  const cellsPerSize=(Math.ceil(100/.75)+1)*(Math.ceil(72/.75)+1);
  let total=0;
  for(let tick=0;tick<100&&total<cellsPerSize*3;tick++){
    checks=0;steer.advance();
    assert.ok(checks<=1024,'A movement step scanned too many desk cells');
    total+=checks;
  }
  assert.equal(total,cellsPerSize*3);
});

test('monsters traverse actual stepped prop silhouettes from both sides at 30/60 FPS',()=>{
  for(const kind of ['bottle','medicine','hushoushuang','keyboard','mouse']){
    const t=terrainFor(kind),steer=createDeskNavigation(t);
    for(const radius of [.45,1,2])for(const fps of [30,60])for(const reverse of [-1,1]){
      let x=reverse*(t.hw+radius+2),z=0,side=0;
      const goalX=-x,goalZ=0,out={},dir={},speed=6;
      for(let frame=0;frame<fps*30&&Math.hypot(goalX-x,goalZ-z)>.25;frame++){
        const d=Math.hypot(goalX-x,goalZ-z);
        dir.x=(goalX-x)/d;dir.z=(goalZ-z)/d;
        steer.advance();
        steer(x,z,goalX,goalZ,radius,dir);
        moveEnemyPastProps(t,x,z,x+dir.x*speed/fps,z+dir.z*speed/fps,radius,0,speed/fps,side,out);
        x=out.x;z=out.z;side=out.side;
        assert.ok(!t.hitProp(x,0,z,radius-.001),kind+' must not penetrate props');
      }
      assert.ok(Math.hypot(goalX-x,goalZ-z)<.3,`${kind} radius=${radius} fps=${fps} reverse=${reverse} stuck at ${x},${z}`);
    }
  }
});

test('straight pursuits shortcut clear floor and still detect single blocked cells inside long spans',()=>{
  const step=.75,extent=24,goal={x:1.5,z:.75},radius=.5;
  const blocked=(x,z)=> (x===-6&&z===-3) || (x===8.25&&z===2.25) || (x===0&&z===9);
  const terrain={deskBounds:{x:extent,z:extent},inBounds:()=>true,hitProp:(x,y,z)=>blocked(x,z)};
  const steer=createDeskNavigation(terrain),out={};
  steer(-18,-18,goal.x,goal.z,radius,out);
  for(let i=0;i<12;i++)steer.advance();
  // Request the distance field with a known blocked straight route first.
  steer(-13.5,-6.75,goal.x,goal.z,radius,out);
  for(let i=0;i<12;i++)steer.advance();
  let blockedRoutes=0,clearRoutes=0;
  for(let x=-21;x<=21;x+=1.5)for(let z=-21;z<=21;z+=1.5){
    if(blocked(x,z))continue;
    const n=Math.max(1,Math.ceil(Math.hypot(goal.x-x,goal.z-z)/(step*.4)));
    let obstructed=false;
    for(let s=0;s<=n;s++){
      const px=Math.round((extent+x+(goal.x-x)*s/n)/step)*step-extent;
      const pz=Math.round((extent+z+(goal.z-z)*s/n)/step)*step-extent;
      if(blocked(px,pz)){obstructed=true;break;}
    }
    assert.equal(steer(x,z,goal.x,goal.z,radius,out),obstructed,`pursuit from ${x}, ${z}`);
    if(obstructed)blockedRoutes++;else clearRoutes++;
  }
  assert.ok(blockedRoutes>10&&clearRoutes>500);
});

test('spawn placement rejects sealed pockets and gaps too narrow for a monster',()=>{
  const boxes=[paperBox(0,-6,2,8,100,0),paperBox(0,6,2,8,100,0)];
  const terrain={play:10,desk2d:true,arenaR:Infinity,spawn:{x:-6,z:0},height:()=>0,
    inBounds:(x,z,r)=>Math.abs(x)<10-r&&Math.abs(z)<10-r,
    hitProp:(x,y,z,r)=>boxes.some(box=>hitsPaperBox(box,x,z,r))};
  const place=createSpawnPlacement(terrain),out={};
  assert.ok(place(6,0,.5));
  assert.ok(!place(6,0,2));
  assert.ok(place(6,0,2,out)&&out.x<0&&!terrain.hitProp(out.x,0,out.z,2));
  boxes.push(paperBox(0,0,2,4,100,0));
  const sealed=createSpawnPlacement(terrain);
  assert.equal(sealed(6,0,.5),false);
  assert.ok(sealed(6,0,.5,out)&&out.x<0);
});
