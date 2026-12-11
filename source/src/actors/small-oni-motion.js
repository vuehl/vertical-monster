import {oniWalkRects} from './oni-walk-art.js';

export const oniGaitFrames=120,oniGaitFps=24;
// Reuse the artist's anticipation, flight and recovery poses for every hop.
// Six identical strides fit the existing 120-frame multiplayer clock.
const sourceFrames=[0,2,4,6,7,8,45,47,50,53,56,60,64,65,111,112,113,115,116,118];
const stride=sourceFrames.length,takeoff=5;
export const oniStrideSeconds=stride/oniGaitFps;
export const oniLandingFrame=13;
export const tutorialOniRecoverySeconds=1.5;
const contactIndex=tick=>Math.floor((tick-oniLandingFrame+1e-8)/stride);

// A horn strike can use the compression after a landing, or start from rest.
export function oniFeetReadyForCharge(seconds=0){
  const phase=seconds*oniGaitFps%stride;
  return seconds===0 || phase>=oniLandingFrame-1e-8;
}
export function finishOniSkill(player,action,gaitSeconds=0){
  player[action]=null;
  player.oniGaitSeconds=gaitSeconds;
  const run=player.run;
  if(run.tutorial)run.oniNextSkillAt=run.time+tutorialOniRecoverySeconds;
}
export function tutorialOniSkillWait(run){
  if(!run.tutorial)return 0;
  const p=run.player;
  if(p.oniCharge || p.oniLoveHop || p.oniRoll)return tutorialOniRecoverySeconds;
  const remaining=(run.oniNextSkillAt??0)-run.time;
  return remaining>1e-9?remaining:0;
}
export function canStartOniSkill(run){
  const p=run.player;
  return run.state==='play' && !run.coop?.inputBlocked && !p.dead && !p.revivalRise && p.grounded &&
    !p.oniSlam && (run.tutorial ? !tutorialOniSkillWait(run) : !p.oniCharge && !p.oniLoveHop && !p.oniRoll) &&
    (run.autoSkills===false || oniFeetReadyForCharge(p.oniGaitSeconds));
}
export const oniPushOffSeconds=(takeoff-1)/oniGaitFps;

export function advanceOniGait(actor,dt,moving,grounded=true){
  const previous=(actor.oniGaitSeconds??0)*oniGaitFps;
  const phase=previous%stride;
  const next=previous+Math.max(0,dt)*oniGaitFps;
  if(!grounded){
    actor.oniGaitSeconds=0;
    return 0;
  }
  if(!moving){
    // Ease out of an unlaunched crouch, or finish landing and settling on the ground.
    if(phase<=takeoff+1e-8){
      actor.oniGaitSeconds=Math.max(0,phase-Math.max(0,dt)*oniGaitFps)/oniGaitFps;
      return 0;
    }
    const rest=previous-phase+stride;
    if(next>=rest-1e-8){
      actor.oniGaitSeconds=0;
      return contactIndex(rest)-contactIndex(previous);
    }
  }
  actor.oniGaitSeconds=(next%oniGaitFrames)/oniGaitFps;
  return contactIndex(next)-contactIndex(previous);
}

// The last eight scanlines store one texel per source frame. Use those
// measurements for motion and the separate painted atlas for colour.
export function readOniPoses(image){
  const frameCount=oniGaitFrames;
  const strip=document.createElement('canvas');
  strip.width=frameCount;
  strip.height=8;
  const ctx=strip.getContext('2d');
  ctx.drawImage(image,0,image.height-8,frameCount,8,0,0,frameCount,8);
  const data=ctx.getImageData(0,0,frameCount,8).data;
  const rows=oniWalkRects.map((rect,row)=>Array.from({length:frameCount},(_,frame)=>{
    const i=(row*frameCount+frame)*4,pose=data[i+2];
    return {index:pose>>7,rect,width:data[i]/144,height:data[i+1]/144,lift:(pose&127)*.027};
  }));
  const heroRows=rows.map(poses=>{
    const peak=poses[sourceFrames[(takeoff+oniLandingFrame)/2]].lift;
    return sourceFrames.map((source,frame)=>{
      const flight=(frame-takeoff)/(oniLandingFrame-takeoff);
      const lift=flight>0&&flight<1?4*peak*flight*(1-flight):0;
      return {...poses[source],lift};
    });
  });
  return {rows,heroRows};
}

export function sampleOniGait(rows,row,seconds,out={}){
  const tick=Math.max(0,seconds)*oniGaitFps,frame=Math.floor(tick),fraction=tick-frame;
  const poses=rows[row],from=poses[frame%stride],to=poses[(frame+1)%stride];
  out.rect=from.rect;
  out.width=from.width+(to.width-from.width)*fraction;
  out.height=from.height+(to.height-from.height)*fraction;
  out.lift=from.lift+(to.lift-from.lift)*fraction;
  return out;
}

export function followOniMotion(run,dt,p){
  // A lethal hit can interrupt a jump high above the arena. Keep the last
  // battle framing through the death animation, revive prompt and report.
  if(run.player?.dead&&!run.coop)return;
  // Keep the ground path in view during a jumping sequence or a complete roll.
  const motion=run.player?.oniLoveHop??run.player?.oniRoll;
  if(motion && !motion.steered && run.state==='play'){
    run.camTarget.set(motion.originX+(p.x-motion.originX)*.22,motion.originY,motion.originZ+(p.z-motion.originZ)*.22);
    run.oniCameraStage=run.stage;
  }else if(motion?.steered && run.state==='play'){
    run.oniCameraStage=null;run.camTarget.set(p.x,motion.originY,p.z);
  }else if(run.oniCameraStage===run.stage && run.oniCameraStage!=null && run.state==='play'){
    run.camTarget.lerp(p,1-Math.exp(-Math.max(0,dt)*13));
    if(run.camTarget.distanceToSquared(p)<.001)run.oniCameraStage=null;
  }else{
    run.oniCameraStage=null;run.camTarget.copy(p);
  }
}
