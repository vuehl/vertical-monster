export function mainGate(stage){
  return {kind:'next',side:'top',icon:'next',label:'下一关',detail:'进入第 '+(stage+1)+' 关',color:0x56ecff};
}

export function openNextGate(run){
  return run.interactables.list.find(f=>f.kind==='portal' && f.data?.exit?.kind==='next' && !f.locked)??null;
}

// Reserve the next first-time interaction even while the clear rewards are
// being dealt. Standing on the gate must not bypass the pending lesson.
export function survivalGuideTarget(run){
  const room=run.survival,seen=run.hints?.seen;
  if(!room || !run.stageCleared || room.selected || !seen || (!run.scanId && run.meta.profile.settings.tips===false))return null;
  if(room.guidePickup && (room.guidePickup===room.petEgg || room.guidePickup===room.recoveryShrine))return null;
  if(room.petEgg?.guide && run.survivalSettlementPending && !seen.has('G'))return room.petEgg;
  if(!room.exitsOpen || room.boss)return null;
  if(room.recoveryShrine && !seen.has('J'))return room.recoveryShrine;
  if(run.stage===1 && !seen.has('N'))return openNextGate(run);
  return null;
}

export function visibleSurvivalGuide(run){
  if(!run.stageCleared || run.state!=='play' || run.disposed || run.changingZone || run.player.dead || run.ui.hasModal?.())return null;
  if(!run.survival?.settlementPending && (run.pendingLevels || run.pendingBlessings?.length ||
      run.evoHold>0 || run.ult?.castPending))return null;
  if(!run.survival?.settlementPending && !run.survival?.rewarded)return null;
  const target=survivalGuideTarget(run);
  return target?.kind==='petEgg' || target?.model ? target : null;
}

export function dismissSurvivalGuide(run,target){
  if(!target || visibleSurvivalGuide(run)!==target)return;
  const room=run.survival,gate=target.kind==='portal',egg=target.kind==='petEgg';
  run.hints.learn(gate?'N':egg?'G':'J');
  if(!gate)room.guidePickup=target;
  if(egg){
    target.age=0;
  }else{
    const reach=target.r+.8;
    target.waitForExit=Math.hypot(run.player.pos.x-target.x,run.player.pos.z-target.z)<=reach;
  }
}
