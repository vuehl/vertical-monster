export const blinkDuration=1.4, lineAt=.26, openAt=.36, flashAt=.48, breathPeriod=1.6;
export const flashTail=blinkDuration-flashAt;
export function readyBreathPhase(time,fullAt){
  const elapsed=fullAt==null?time:Math.max(0,time-fullAt-flashTail);
  return (elapsed%breathPeriod)/breathPeriod;
}

export function applyReadyShake(run){
  const settings=run.meta.profile.settings,ult=run.ult;
  if(!ult||!settings.shakeOn||!settings.screenShake||settings.reduceFlashes)return;
  // Apply each impulse after the portrait camera resets. A slam lands on
  // ground contact, which can be later than its animation on a ledge.
  const impactAt=run.player.oniSlam?.impactAt;
  const start=impactAt??ult.castAt;
  if(run.terrain.zxPaper && start!=null){
    const landing=impactAt!=null,age=run.realTime-start;
    const duration=landing ? .32 : .44;
    if(age>=0&&age<duration){
      const strength=(1-age/duration)**2,phase=age*2*Math.PI;
      const dx=(landing?8:22)*strength*Math.cos(phase*9);
      const dy=(landing?28:-14)*strength*Math.cos(phase*7);
      shakeCameraPixels(run,dx,dy);
      return;
    }
  }
  // Blink In's arrival cue uses the decaying one-pixel shake from PixelFX core/act.js.
  if(ult.readyFlashAt==null||!ult.ready)return;
  const duration=.1,remaining=duration-(run.time-ult.readyFlashAt);
  if(remaining<=0||remaining>duration)return;
  const amplitude=remaining/duration,frame=Math.floor(remaining*60);
  const dx=Math.round(Math.sin(frame*2.4)*amplitude);
  const dy=Math.round(Math.cos(frame*3.7)*amplitude*.7);
  if(!dx&&!dy)return;
  shakeCameraPixels(run,dx,dy);
}

// Camera-local offsets in CSS pixels, shared by perspective and orthographic views.
export function shakeCameraPixels(run,dx,dy){
  const settings=run.meta.profile.settings;
  if(!settings.shakeOn||!settings.screenShake)return;
  const camera=run.r.camera, height=run.r.canvas.getBoundingClientRect().height;
  if(!height)return;
  const projection=camera.projectionMatrix.elements;
  const depth=projection[15]===0?camera.position.distanceTo(run.player.pos):1;
  const unit=2*depth/(projection[5]*height);
  const scale=unit*settings.screenShake;
  camera.translateX(-dx*scale);
  camera.translateY(dy*scale);
  camera.updateMatrixWorld?.();
}
