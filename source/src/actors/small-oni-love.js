import {canStartOniSkill,finishOniSkill} from './small-oni-motion.js';
import {resolveOniFootfall} from './small-oni-impact.js';
import {moveCooldown} from '../combat/stat-multipliers.js';

export const loveHopName='爱的跳跳';
export const loveHopDescription='连续跃起下砸四次，每次落地震伤周围敌人。摇杆实时控制跳跃方向，空中也能转向；松手后在当前位置落下。';
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>t*t*(3-2*t);
// Three ticks per authored 60 Hz frame keep the shortened dives exact.
const ticksPerFrame=3,ticksPerSecond=60*ticksPerFrame;
const diveTicks=5*ticksPerFrame/1.5;
const contactTicks=3*ticksPerFrame,finalRecoveryTicks=8*ticksPerFrame;

function jumpTiming(takeoff,riseFrames,hangFrames){
  const crest=takeoff+riseFrames*ticksPerFrame,drop=crest+hangFrames*ticksPerFrame;
  return {takeoff,crest,drop,impact:drop+diveTicks};
}
const jumps=[jumpTiming(6*ticksPerFrame,18,7)];
while(jumps.length<4){
  const last=jumps[jumps.length-1];
  jumps.push(jumpTiming(last.impact+contactTicks,11,0));
}
const endTick=jumps[jumps.length-1].impact+finalRecoveryTicks;
const duration=endTick/ticksPerSecond;
function clock(t){
  const tick=Math.min(endTick,Math.max(0,t*ticksPerSecond)),nearest=Math.round(tick);
  return Math.abs(tick-nearest)<1e-8 ? nearest : tick;
}
function beatAt(tick){
  let beat=0;
  while(beat+1<jumps.length && tick>=jumps[beat+1].takeoff)beat++;
  return beat;
}
const riseAt=(tick,jump)=>clamp((tick-jump.takeoff)/(jump.crest-jump.takeoff));

const fallAt=(tick,jump)=>clamp((tick-jump.drop)/(jump.impact-jump.drop));
const descent=fall=>fall*(.70+.30*fall);

function travelAt(tick,beat){
  const jump=jumps[beat];
  return beat===0 ? descent(fallAt(tick,jump)) : smooth(riseAt(tick,jump));
}

function samplePose(tick,beat,out){
  const jump=jumps[beat],rise=riseAt(tick,jump),fall=fallAt(tick,jump);
  // Keep speed at the crest of a rebound, so the silhouette reverses on the very next frame.
  const ascent=beat===0 ? 1-(1-rise)**2 : rise*(1.4-.4*rise);
  out.heightAboveGround=(7+beat*.22)*ascent*(1-descent(fall));
  if(tick<jump.takeoff)out.stretch=1+.20*smooth(tick/jump.takeoff);
  else if(tick<jump.crest)out.stretch=1+.20*(1-rise)-.10*Math.sin(Math.PI*rise);
  else if(tick<jump.impact)out.stretch=1-.18*fall;
  else{
    const last=beat===jumps.length-1;
    const recovery=smooth(clamp((tick-jump.impact)/(last?finalRecoveryTicks:contactTicks)));
    // Each intermediate landing stays compressed enough to push off immediately.
    out.stretch=1.30-(last ? .30 : .10)*recovery;
  }
  out.pose=tick<=jump.takeoff||tick>=jump.impact?13:9;
  return out;
}

export function sampleLoveHop(t,out={}){
  const tick=clock(t);
  return samplePose(tick,beatAt(tick),out);
}

export function tickLoveHopSkill(run,slot,move,dt){
  const p=run.player;
  move.timer-=dt;
  if(move.timer>0||!canStartOniSkill(run))return;
  const needsTarget=run.autoSkills!==false||!!run.shopHopOrigin;
  const target=needsTarget?run.aimTarget(9):-1;
  if(needsTarget&&target<0){move.timer=.12;move.waitingForTarget=true;return;}
  p.oniLoveHop={time:0,beat:-1,steered:true,stage:run.stage,originX:p.pos.x,originY:p.pos.y,originZ:p.pos.z,
    radius:move.def.area*Math.sqrt(move.mods.area*p.stats.area),
    damage:move.def.dmg*1.3*move.mods.dmg*(1+.04*(move.level-1)),crit:move.mods.crit,slot};
  if(run.shopHopOrigin){
    const dx=run.enemies.x[target]-p.pos.x,dz=run.enemies.z[target]-p.pos.z,len=Math.hypot(dx,dz);
    Object.assign(p.oniLoveHop,{steered:false,finalLanding:run.shopHopOrigin,
      angle:len>.01?Math.atan2(dz,dx):Math.atan2(p.facing.y,p.facing.x),spread:Math.max(3.8,Math.min(6.3,len))});
  }
  p.oniGaitSeconds=0;p.slideT=0;p.diving=false;
  move.waitingForTarget=false;move.timer=moveCooldown(move.def,move.mods,p.stats.attackSpeed);
  return true;
}

function chooseLanding(player,h,beat){
  const terrain=player.run.terrain,a=h.angle+beat*Math.PI/2;
  h.fromX=player.pos.x;h.fromZ=player.pos.z;
  h.toX=h.fromX;h.toZ=h.fromZ;
  // Shorten an obstructed leg along the same heading. The normal movement solver still checks every step.
  const end=beat===jumps.length-1?h.finalLanding:null;
  const dx=(end?.x??h.originX+h.spread*Math.cos(a))-h.fromX;
  const dz=(end?.z??h.originZ+h.spread*Math.sin(a))-h.fromZ;
  const len=Math.hypot(dx,dz);
  if(len<.01)return;
  for(let fraction=1;fraction>=.125;fraction-=.125){
    const x=h.fromX+dx*fraction,z=h.fromZ+dz*fraction;
    if(terrain.inBounds(x,z,player.radius)&&terrain.walkClear(h.fromX,h.fromZ,dx/len,dz/len,len*fraction,player.radius)){
      h.toX=x;h.toZ=z;break;
    }
  }
  player.facing.set(dx/len,dz/len);
}

// The player consumes this motion through its usual wall and floor collision code.
export function stepLoveHop(player,dt,walkX=0,walkZ=0){
  const h=player.oniLoveHop,previous=clock(h.time);
  h.time=Math.min(duration,h.time+dt);
  const tick=clock(h.time),beat=beatAt(tick),jump=jumps[beat];
  if(h.finalLanding&&!h.steered){
    // The shop plays an unattended four-hop demo that finishes on its display mark.
    if(h.beat!==beat)chooseLanding(player,h,beat);
    const delta=travelAt(tick,beat)-travelAt(previous,beat);
    h.stepX=(h.toX-h.fromX)*delta;h.stepZ=(h.toZ-h.fromZ)*delta;
  }else{
    // Integrate flight time so short and long simulation steps travel equally.
    // Heading is the current projected input, never a preselected landing circle.
    let flight=0;
    for(const hop of jumps)flight+=Math.max(0,Math.min(tick,hop.impact)-Math.max(previous,hop.takeoff));
    const stride=1+(dt>0?.55*flight/ticksPerSecond/dt:0);
    h.stepX=walkX*stride;h.stepZ=walkZ*stride;
    const distance=Math.hypot(h.stepX,h.stepZ);
    if(distance>.000001)player.facing.set(h.stepX/distance,h.stepZ/distance);
  }
  h.beat=beat;
  samplePose(tick,beat,h);
  h.touchdown=previous<jump.impact && tick>=jump.impact;
  if(previous<jump.takeoff && tick>=jump.takeoff)player.run.audio.jump(1.3);
  if(previous<jump.drop && tick>=jump.drop)player.run.audio.oniHorn('launch');
  const streakTick=jump.drop+.6*diveTicks;
  if(previous<streakTick && tick>=streakTick && !player.run.hideOwnFx){
    const {x,y,z}=player.pos;
    for(const [side,length] of [[-.98,2.5],[.72,3.2],[1.18,1.6]]){
      player.run.vfx.beams.spawn(x+side,y+.8,z,x+side,y+.8+length,z,.055,0xffddce,.065,.82);
    }
  }
}

export function finishLoveHopStep(player){
  const h=player.oniLoveHop,run=player.run;
  if(h.touchdown&&player.grounded){
    const {x,y,z}=player.pos;
    const hit={type:'fighting',cls:'physical',slot:h.slot,critBonus:h.crit,knock:2.2,stomp:true};
    if(resolveOniFootfall(player,h.radius,h.damage,hit)){
      if(!run.hideOwnFx)run.vfx.loveHopLanding(x,y,z,h.radius,run.vfx.ownOpacity);
      run.shake(h.beat===jumps.length-1 ? .48 : .28,x,z);
      run.coop?.cast('ring','fighting',h.radius,loveHopName);
    }
  }
  if(h.time>=duration)finishOniSkill(player,'oniLoveHop');
}
