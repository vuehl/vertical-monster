import {monsterRoster} from '../../source/src/data/monster-roster.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const iphoneCases={
  se:{model:'iPhone SE (2nd generation)',viewport:{width:375,height:667,deviceScaleFactor:2},lock30:true,warning:'before'},
  13:{model:'iPhone 13',viewport:{width:390,height:844,deviceScaleFactor:3},lock30:true,warning:'pending'},
  14:{model:'iPhone 14',viewport:{width:390,height:844,deviceScaleFactor:3},lock30:true,warning:'ready'},
  max:{model:'iPhone 15 Pro Max',viewport:{width:430,height:932,deviceScaleFactor:3},lock30:false,warning:'active'},
};

export async function reviewIOSLateGame(page,dir,device){
  const result=await page.evaluate(async warning=>{
    const run=app.run,renderer=app.r.renderer,env=inspected.env,gl=renderer.getContext();
    const terrain=run.terrain;
    const maps=terrain.deskOwned.filter(value=>value.isTexture);
    const deskBytes=maps.reduce((sum,map)=>sum+map.image.width*map.image.height*4,0);
    // Keep native handles across the transition to check the explicit release,
    // independently of when the desktop garbage collector happens to run.
    const deskImages=[terrain.deskAtlas.art,...maps.map(map=>map.image)].map(image=>image._surface);
    if(!deskImages.every(image=>image.getAttribute('src')))throw Error('Expected live native desk images');
    const evo=run.vfx.upgrade.screen.texture;
    const evoPixels=evo.image.width*evo.image.height;
    const evoSourceBytes=evo.image.data.byteLength;
    const warn=()=>fixtureMemoryWarning({level:10});
    if(warning==='before')warn();
    run.director.update=()=>{};
    run.nextCp=Infinity;run.queueLevelUp=()=>{};
    run.capture.update=()=>{};run.enemies.clear();
    run.stageTime=run.time=300;
    // Stress the shared encounter renderer outside the timed room's population cap.
    run.survival=null;
    const site=run.terrain.bossSite;
    for(let i=0;i<200;i++){
      const a=i*2.39996,r=6+i%40*.2;
      const id=run.enemies.spawn(16,site.x+Math.cos(a)*r,site.z+Math.sin(a)*r,1e7,1,131072);
      if(id<0)throw Error('Could not seed late wave');
      run.enemies.flags[id]&=~131072;
    }
    const crowd=run.enemies.count;
    let soakSeconds=0;
    if(warning==='pending'){
      // Keep the stationary test player alive while exercising real enemy AI and attacks.
      run.player.iframes=1e5;
      run.player.hp=run.player.maxHp=1e9;
      run.stageTime=run.time=0;
      for(let frame=0;frame<6000;frame++){
        run.update(1/30);
        if(frame%150===0){
          app.r.render(1/30);env.drawUI(renderer);
          await new Promise(resolve=>setTimeout(resolve,0));
        }
      }
      soakSeconds=run.stageTime;
      if(run.state!=='play'||soakSeconds<195)throw Error('Late-wave simulation stalled at '+soakSeconds+' ('+run.state+')');
      run.stageTime=run.time=300;
    }
    run.update(1/30);
    if(warning==='ready')warn();
    const id=run.boss.spawn(149,site.x,site.z,true,{kit:true});
    if(id<0||!run.dragonDuel)throw Error('Guardian summon failed');
    if(warning==='pending')warn();
    const name=run.enemies.glyphWords[id],atlas=run.sprites.getMonster(149,name).material.uniforms.zxGlyph.value;
    if(!atlas.image)throw Error('Missing creature atlas for '+name);
    const phases=new Set();
    let matchingPixels=null;
    function readScene(){
      app.r.render(0);
      const {drawingBufferWidth:w,drawingBufferHeight:h}=gl;
      const pixels=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      return pixels;
    }
    for(let i=0;i<240;i++){
      run.update(1/30);
      if(warning==='active'&&matchingPixels===null&&run.state==='cinematic'&&i>3){
        const before=readScene();
        warn();
        const after=readScene();
        if(!before.some((value,i)=>i%4===0&&value!==before[0]))throw Error('Empty summon frame');
        if(!after.every((value,i)=>value===before[i]))throw Error('Memory warning changed the rendered summon frame');
        matchingPixels=after.length/4;
      }
      let first=false;
      const phase=run.hiddenSummonBoss===id?'chant':run.state==='cinematic'?'reveal':'battle';
      if(!phases.has(phase)){phases.add(phase);first=true;}
      if(first||i%10===0){app.r.render(1/30);env.drawUI(renderer);await new Promise(resolve=>setTimeout(resolve,0));}
    }
    const battle={state:run.state,boss:run.boss.name,alive:run.boss.live(run.boss.bossIndex),enemies:run.enemies.count};
    const sameAtlas=atlas===run.sprites.getMonster(149,name).material.uniforms.zxGlyph.value&&!!atlas.image;
    const createTerrain=run.createStageTerrain;
    let clearedDeskSources=0;
    run.createStageTerrain=function(...args){
      clearedDeskSources=deskImages.filter(image=>image.getAttribute('src')==='').length;
      return createTerrain.apply(this,args);
    };
    try{await run.changeZone();}
    finally{delete run.createStageTerrain;}
    app.r.render(0);env.drawUI(renderer);
    return {model:env.nativeDevice.model,platform:env.nativeDevice.platform,crowd,soakSeconds,phases:[...phases],matchingPixels,sameAtlas,battle,
      stage:run.stage,state:run.state,deskBytes,deskImageCount:deskImages.length,clearedDeskSources,retainedDeskImages:maps.filter(m=>m.image).length,
      evoPixels,evoSourceBytes,evoFormat:evo.format,glError:gl.getError()};
  },device.warning);
  assert.equal(result.model,device.model);
  assert.equal(result.platform,'ios');assert.equal(result.crowd,200);
  assert.deepEqual(result.phases,['chant','reveal','battle']);assert.equal(result.sameAtlas,true);
  if(device.warning==='active')assert.ok(result.matchingPixels>0);
  const {boss,...battle}=result.battle;assert.ok(monsterRoster.some(actor=>actor.name===boss));
  assert.deepEqual(battle,{state:'play',alive:true,enemies:1});
  assert.equal(result.stage,2);assert.equal(result.state,'play');
  assert.ok(result.deskBytes>0&&result.evoPixels>0);
  assert.equal(result.evoFormat,1028); // Three.js RedFormat
  assert.equal(result.evoSourceBytes,result.evoPixels);
  assert.equal(result.retainedDeskImages,0);assert.equal(result.glError,0);
  assert.equal(result.clearedDeskSources,result.deskImageCount);
  const report={environment:'Desktop Chrome SwiftShader with WeChat iOS API fixtures',...device,...result};
  fs.writeFileSync(path.join(dir,'ios-late-game.json'),JSON.stringify(report,null,2));
  console.log(report);
}
