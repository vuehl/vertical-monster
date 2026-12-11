import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export async function reviewApproach({page,dir}){
  const recording=[],width=390,height=470;
  await page.exposeFunction('recordGateWalk',async()=>{
    const frame=await page.screenshot({clip:{x:0,y:28,width,height}});
    recording.push(await sharp(frame).resize(width,height).ensureAlpha().raw().toBuffer());
  });
  const measured=await page.evaluate(async()=>{
    app.meta.profile.settings.showBanners=false;
    if(!await app.startRun({species:4,biome:'forest',mode:'standard',tier:0,boosts:[]}))throw app.lastStartError;
    app.halted=true;const r=app.run,p=r.player.pos;
    r.meta.profile.settings.showBanners=false;
    r.meta.profile.settings.tips=false; // Record the ordinary walking route.
    for(let i=0;i<200&&r.state==='paused';i++)await new Promise(resolve=>setTimeout(resolve,20));
    r.stageTime=r.survival.duration;r.clearSurvivalRoom();
    const door=r.interactables.list.find(d=>d.data.exit.side==='top');
    if(!door||door.x!==0||door.z!==-25.2||r.interactables.list.some(d=>d.data.exit.side==='right'))throw Error('Expected a single northern exit');
    await door.modelReady;
    if(r.interactables.list.some(d=>d.kind!=='portal')||r.survival.selected)throw Error('Unexpected chest or premature choice');
    for(let i=0;i<450&&r.state==='play';i++)r.update(1/30);
    const picks=r.ui.modalEl?.querySelectorAll('.exp-success [data-item-choice]');
    if(picks?.length!==3||r.survival.selected)throw Error('Expected the success draft before walking: '+JSON.stringify([r.state,r.stageCleared,r.ui.modalEl?.dataset.phase,r.ui.modalEl?.dataset.choice,r.pendingLevels,r.survival.victoryPending,r.time]));
    const first=[...picks].find(card=>!['rare-candy','tm-case'].includes(card.dataset.itemChoice));
    first.click();first.click();
    for(let i=0;i<300&&!r.survival.rewarded;i++)await new Promise(resolve=>setTimeout(resolve,20));
    if(!r.survival.rewarded||r.state!=='play'||r.stage!==1)throw Error('Picking a card should leave the route open');
    const touch=r.ui.touch,drive=touch.driveStick;
    const toward=target=>input=>{
      const dx=target.x-p.x,dz=target.z-p.z,len=Math.max(1,Math.hypot(dx,dz)),c=Math.cos(r.camYaw),s=Math.sin(r.camYaw);
      input.stickX=(dx*c-dz*s)/len;input.stickY=(-dx*s-dz*c)/len;
    };
    let maxJump=0,prev,at,playerStep=.18;
    for(let i=0;i<580;i++){
      const z=-26+Math.abs(290-i)*playerStep;
      p.set(0,0,z);
      for(let k=0;k<(i===0?80:1);k++)r.updateCamera(1/30);
      const {x,z:cz}=r.r.camera.position;
      const delta=prev&&Math.hypot(x-prev.x,cz-prev.z);
      if(delta>maxJump){maxJump=delta;at={step:i,z};}
      prev={x,z:cz};
    }
    const doors=r.interactables.list.map(d=>({side:d.data.exit.side,x:d.x,z:d.z}));
    p.copy(r.terrain.spawn);r.player.vel.set(0,0,0);r.player.motionView.reset(p.x,p.y,p.z);
    r.updateCamera(1/30);
    let frames=0,maxPhysical=0,maxCamera=0,maxVertical=0;
    const record=async()=>{
      r.renderWorld(0);r.ui.hud(r);app.r.render(0);r.ui.updateWorldLabelPositions(r);
      inspected.env.drawUI(app.r.renderer);await window.recordGateWalk();
    };
    touch.driveStick=toward(door);
    try{
      for(;frames<600 && r.stage===1 && !r.changingZone && r.state==='play';frames++){
        const before=p.clone(),camera=r.r.camera.position.clone();
        r.update(1/30);
        if(r.changingZone)break;
        maxPhysical=Math.max(maxPhysical,p.distanceTo(before));
        maxVertical=Math.max(maxVertical,Math.abs(p.y-before.y));
        maxCamera=Math.max(maxCamera,r.r.camera.position.distanceTo(camera));
        if(frames<90&&frames%2===0)await record();
      }
    }finally{touch.driveStick=drive;r.input.stickX=r.input.stickY=0;}
    if(r.survival.selected!==door.data.exit||r.ui.modalEl?.querySelector('[data-item-choice]'))throw Error('Invalid gate contact after the draft');
    for(let i=0;i<500&&r.changingZone;i++)await new Promise(resolve=>setTimeout(resolve,20));
    if(r.stage!==2||r.state!=='play')throw Error('The gate must take the player directly into the next stage');
    // Resume the camera and player at the new spawn after the loading view.
    r.update(1/30);
    await record();
    return {maxJump,at,playerStep,doors,walk:{frames,maxPhysical,maxVertical,maxCamera,entered:!!r.changingZone||r.stage===2}};

  });
  console.log('Gate camera trace',JSON.stringify(measured));
  await fs.writeFile(path.join(dir,'镜头轨迹.json'),JSON.stringify(measured,null,2));
  assert.ok(measured.walk.entered && measured.walk.frames>10,'Joystick did not reach the north gate');
  assert.ok(measured.walk.maxPhysical<1 && measured.walk.maxVertical<.1 && measured.walk.maxCamera<1,'A walking frame jumped');
  assert.ok(measured.maxJump<=measured.playerStep+.01,'Camera moved farther than a walking step: '+measured.maxJump);
  await sharp(Buffer.concat(recording),{raw:{width,height:height*recording.length,channels:4,pageHeight:height}})
    .gif({loop:0,delay:recording.map((_,i)=>i===0?500:i===recording.length-1?1200:67)}).toFile(path.join(dir,'上门进入第二关.gif'));
}
