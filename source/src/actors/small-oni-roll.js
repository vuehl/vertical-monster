import {canStartOniSkill,finishOniSkill} from './small-oni-motion.js';
import {moveCooldown} from '../combat/stat-multipliers.js';
import {combatPace} from '../data/combat-pace.js';
import {groundPursuitScale} from '../world/ground-motion.js';
import {sweptWindTargets as sweptTargets} from '../combat/wind-tornado.js';

export const oniRollName='黑胖滚滚';
export const oniRollDescription='震震侧身翻滚，撞伤并击退沿途敌人。摇杆可实时调整滚动方向，松手后沿最后方向完成本次翻滚。';

const turn=2*Math.PI,laps=2,lapSeconds=.92,travelRamp=.14;
const travelStart=.085,travelEnd=travelStart+laps*lapSeconds;
const tipEnd=.30,riseStart=travelEnd-.18,riseEnd=travelEnd+.14;
export const oniRollDuration=travelEnd+.27;
const radii=[5.75,4.6,3.5,2.4];
const peakAngularSpeed=turn*laps/(travelEnd-travelStart-travelRamp);
export const oniRollMaxSpeed=peakAngularSpeed*radii[0];
const unit=t=>Math.max(0,Math.min(1,t));
const smooth=t=>t*t*(3-2*t);
const ease=(time,start,end)=>smooth(unit((time-start)/(end-start)));
function pulse(time,start,end){
  const t=unit((time-start)/(end-start));
  return 16*t*t*(1-t)*(1-t);
}

// Integrate a smooth acceleration ramp at either end; carry full speed through the first lap.
function easedDistance(seconds,ramp){
  const u=seconds/ramp;
  return ramp*u*u*u*(1-.5*u);
}
function travelFraction(time,start,end,ramp){
  if(time<=start)return 0;
  if(time>=end)return 1;
  const elapsed=time-start,duration=end-start,area=duration-ramp;
  if(elapsed<ramp)return easedDistance(elapsed,ramp)/area;
  if(end-time<ramp)return 1-easedDistance(end-time,ramp)/area;
  return (elapsed-.5*ramp)/area;
}

// Tip and recover while the body is already turning. Sample the eight ink views
// around its long axis, with a little follow-through past upright as the feet plant.
export function sampleOniRoll(time,screenRight,towardCamera,elevation,out){
  const bank=ease(time,.04,tipEnd)*(1-ease(time,riseStart,riseEnd));
  const preload=pulse(time,0,.18),plant=pulse(time,travelEnd-.035,travelEnd+.155);
  const spring=pulse(time,travelEnd+.075,oniRollDuration);
  const tilt=bank*Math.PI/2;
  const spin=10*turn*travelFraction(time,.045,travelEnd+.11,.22);
  const horizontal=Math.sqrt(Math.max(0,1-elevation*elevation));
  const front=towardCamera*horizontal;
  const side=-screenRight*horizontal*Math.cos(tilt)-elevation*Math.sin(tilt);
  const c=Math.cos(spin),s=Math.sin(spin);
  const view=Math.atan2(front*s-side*c,front*c+side*s);
  const transition=time<tipEnd?-1:time>=riseStart?1:0;
  let axle=Math.atan2(-towardCamera,screenRight*elevation);
  // Keep the same side of the +/- pi seam for the entire partial tilt.
  if(transition && transition===out.rollTransition && time>=out.rollSampleTime){
    const delta=axle-out.rollAxle;
    axle=out.rollAxle+Math.atan2(Math.sin(delta),Math.cos(delta));
  }
  out.rollTransition=transition;out.rollSampleTime=time;out.rollAxle=axle;
  out.rollRow=(Math.round(view/(Math.PI/4))+8)%8;
  out.rollAngle=axle*(bank-.045*preload-.055*spring);
  out.stretch=1+.075*bank+.13*preload+.115*plant-.045*spring;
  out.lift=.055*pulse(time,.14,.34)+.075*spring;
  out.rollTucked=preload>.55||plant>.55;
}

// n points from the caster to the center. Its perpendicular is the initial tangent.
// At both ends use the recorded origin exactly, including on a fractional simulation step.
function circlePoint(plan,revolutions,out){
  const angle=turn*(revolutions%1),c=Math.cos(angle),s=Math.sin(angle);
  const inward=plan.radius*(1-c),along=plan.radius*s;
  out.x=plan.originX+inward*plan.nx+along*plan.nz;
  out.z=plan.originZ+inward*plan.nz-along*plan.nx;
  out.dx=plan.nz*c+plan.nx*s;out.dz=-plan.nx*c+plan.nz*s;
}

function clearLap(player,plan){
  const terrain=player.run.terrain,body=player.radius,point={};
  const steps=Math.ceil(turn*plan.radius/.45),margin=body+.06;
  let feet=player.pos.y;
  for(let i=1;i<=steps;i++){
    circlePoint(plan,i/steps,point);
    const {x,z}=point;
    if(!terrain.inBounds(x,z,2)||Math.hypot(x,z)>terrain.arenaR-.3)return false;
    const floor=Math.max(terrain.height(x,z),terrain.propTop(x,z,body,feet+.0001));
    if(Math.abs(floor-feet)>(terrain.workshopStepHeight??.6)||terrain.hitProp(x,floor,z,margin,true))return false;
    feet=floor;
  }
  return true;
}

function planLap(player,target,reach){
  const {enemies}=player.run,ex=enemies.x[target]-player.pos.x,ez=enemies.z[target]-player.pos.z;
  const distance=Math.hypot(ex,ez);
  const dx=distance>.001?ex/distance:player.facing.x,dz=distance>.001?ez/distance:player.facing.y;
  const plan={originX:player.pos.x,originY:player.pos.y,originZ:player.pos.z};
  // A chord through the enemy admits two possible centers. Try both before tightening the lap.
  for(const radius of radii){
    if(distance>2*radius+reach+enemies.radius[target])continue;
    const along=Math.min(1,distance/(2*radius)),side=Math.sqrt(1-along*along);
    plan.radius=radius;
    for(const sign of [1,-1]){
      plan.nx=dx*along-dz*side*sign;plan.nz=dz*along+dx*side*sign;
      if(clearLap(player,plan))return plan;
      if(side===0)break;
    }
  }
  return null;
}

export function tickOniRollSkill(run,slot,move,dt){
  const p=run.player;
  move.timer-=dt;
  if(move.timer>0||!canStartOniSkill(run))return;
  const reach=move.def.area*Math.sqrt(move.mods.area*p.stats.area);
  const manual=run.autoSkills===false,directed=manual||!!p.oniSteering;
  const target=manual?-1:run.aimTarget(2*radii[0]+reach);
  if(!manual&&target<0){move.timer=.15;move.waitingForTarget=true;return;}
  const plan=directed?
    {originX:p.pos.x,originY:p.pos.y,originZ:p.pos.z,radius:radii[0],nx:-p.facing.y,nz:p.facing.x}:
    planLap(p,target,reach);
  if(!plan){move.timer=.4;move.waitingForTarget=true;return;}
  const entryAngle=Math.atan2(p.facing.y,p.facing.x),align=Math.atan2(-plan.nx,plan.nz)-entryAngle;
  p.oniRoll={...plan,time:0,steered:directed,entryAngle,turnIn:Math.atan2(Math.sin(align),Math.cos(align)),entryGait:p.oniGaitSeconds??0,stage:run.stage,reach,slot,crit:move.mods.crit,
    damage:move.def.dmg*1.3*move.mods.dmg*(1+.04*(move.level-1)),
    contacts:new Map(),contactStep:0,candidates:[],point:{},trail:null};
  if(manual){
    const {x,y:z}=p.facing;
    const speed=combatPace.playerSpeed*(p.stats.moveSpeed??1)*(p.groundMotion?groundPursuitScale(p.groundMotion,x,z):1);
    p.oniRoll.steerVX=x*speed;p.oniRoll.steerVZ=z*speed;
  }
  p.vel.y=0;p.slideT=0;p.diving=false;p.oniGaitSeconds=0;
  move.timer=moveCooldown(move.def,move.mods,p.stats.attackSpeed);move.waitingForTarget=false;
  return true;
}

// Feed only requested displacement to the player's usual wall and floor solver.
export function stepOniRoll(player,dt,walkX=0,walkZ=0){
  const roll=player.oniRoll,previous=roll.time;
  roll.time=Math.min(oniRollDuration,previous+dt);
  const progress=travelFraction(roll.time,travelStart,travelEnd,travelRamp);
  if(Math.hypot(walkX,walkZ)>.000001&&dt>0){
    roll.steered=true;roll.steerVX=walkX/dt;roll.steerVZ=walkZ/dt;
  }
  if(roll.steered){
    // Input already uses the ground projection shared with ordinary walking.
    // Direct each step along that input; never pull back to the old orbit after
    // a turn, release or collision. Coast along the last direction on release.
    const elapsed=(progress-travelFraction(previous,travelStart,travelEnd,travelRamp))*(travelEnd-travelStart-travelRamp);
    const active=dt>0?Math.min(1,elapsed/dt):0;
    roll.stepX=walkX*(1-active)+(roll.steerVX??0)*elapsed*2.4;
    roll.stepZ=walkZ*(1-active)+(roll.steerVZ??0)*elapsed*2.4;
    const distance=Math.hypot(roll.stepX,roll.stepZ);
    if(distance>.000001)player.facing.set(roll.stepX/distance,roll.stepZ/distance);
  }else{
    const revolutions=laps*progress;
    circlePoint(roll,revolutions,roll.point);
    const dx=roll.point.x-player.pos.x,dz=roll.point.z-player.pos.z;
    const maxStep=peakAngularSpeed*roll.radius*dt,distance=Math.hypot(dx,dz);
    const scale=distance>maxStep?maxStep/distance:1;
    roll.stepX=dx*scale;roll.stepZ=dz*scale;
    const aligned=ease(roll.time,0,.21)*(1-ease(roll.time,travelEnd-.035,riseEnd));
    const angle=roll.entryAngle+roll.turnIn*aligned+turn*revolutions;
    player.facing.set(Math.cos(angle),Math.sin(angle));
  }
  if(previous<travelStart&&roll.time>=travelStart)player.run.audio.whoosh();
  if(previous<travelEnd&&roll.time>=travelEnd)player.run.audio.land();
}

const trailSpacing=.95;
function stampRollTrail(fx,trail,x,y,z,dx,dz,dust,opacity){
  fx.beams.spawn(trail.markX,trail.markY+.06,trail.markZ,x,y+.06,z,.23,0xa8835e,2.05,.57*opacity);
  if(trail.scuffs%3!==1){
    fx.beams.spawn(trail.markX-dz*.38,trail.markY+.08,trail.markZ+dx*.38,
      x-dz*.38,y+.08,z+dx*.38,.11,0xe3cdab,1.45,.7*opacity);
  }
  if(dust)fx.oniRollDust(x,y,z,dx,dz,trail.scuffs,opacity);
  trail.markX=x;trail.markY=y;trail.markZ=z;trail.scuffs++;
}

// Carry the distance since the last scuff across physics or teammate snapshots.
// Sample each actual step so the smoke follows bends even at a low frame rate.
export function traceOniRoll(fx,trail,pos,time,opacity=1){
  if(time==null||opacity<=0||(!trail&&time>=travelEnd))return null;
  const {x,y,z}=pos;
  if(!trail||time<trail.time||time-trail.time>.2||Math.hypot(x-trail.x,z-trail.z)>5){
    return {x,y,z,markX:x,markY:y,markZ:z,time,carry:0,scuffs:0};
  }
  if(time===trail.time)return trail;
  const dx=x-trail.x,dz=z-trail.z,distance=Math.hypot(dx,dz);
  if(distance>.00001){
    const ux=dx/distance,uz=dz/distance,slope=(y-trail.y)/distance;
    let at=trailSpacing-trail.carry;
    for(;at<=distance;at+=trailSpacing){
      stampRollTrail(fx,trail,trail.x+ux*at,trail.y+slope*at,trail.z+uz*at,ux,uz,true,opacity);
    }
    trail.carry=Math.max(0,distance+trailSpacing-at);
    if(time>=travelEnd && trail.carry>.04){
      stampRollTrail(fx,trail,x,y,z,ux,uz,trail.carry>=trailSpacing*.5,opacity);
    }
  }
  trail.x=x;trail.y=y;trail.z=z;trail.time=time;
  return time>=travelEnd?null:trail;
}

export function finishOniRollStep(player,fromX,fromZ){
  const roll=player.oniRoll,run=player.run,{x,y,z}=player.pos;
  roll.trail=run.hideOwnFx?null:traceOniRoll(run.vfx,roll.trail,player.pos,roll.time,run.vfx.ownOpacity);
  const travel=Math.hypot(x-fromX,z-fromZ);
  if(roll.time>=travelStart&&travel>.00001){
    const enemies=run.enemies,step=++roll.contactStep;
    const tx=(x-fromX)/travel,tz=(z-fromZ)/travel;
    const centerX=roll.originX+roll.radius*roll.nx,centerZ=roll.originZ+roll.radius*roll.nz;
    for(const target of sweptTargets(enemies,fromX,fromZ,x,z,roll.reach,roll.candidates)){
      const generation=enemies.gen[target],previous=roll.contacts.get(target);
      const first=!previous||previous.generation!==generation;
      if(first)roll.contacts.set(target,{generation,step});
      else{
        const touching=previous.step===step-1;
        previous.step=step;
        if(touching)continue;
      }
      // Push beyond the circular lane with some forward momentum. A new
      // contact on lap two can clear the lane again without paying damage twice.
      const hitX=enemies.x[target],hitZ=enemies.z[target];
      const ex=hitX-centerX,ez=hitZ-centerZ,r=Math.hypot(ex,ez);
      const dx=roll.steered?tx:(r>.001?ex/r:tz)+.45*tx,dz=roll.steered?tz:(r>.001?ez/r:-tx)+.45*tz,len=Math.hypot(dx,dz);
      const pushed=enemies.startOniRollPush(target,dx/len,dz/len);
      if(first)run.combat.hit(target,roll.damage,{type:'fighting',cls:'physical',slot:roll.slot,
        critBonus:roll.crit,dirX:dx/len,dirZ:dz/len,knock:0});
      if(pushed&&!run.hideOwnFx)run.vfx.dust(hitX,y+.12,hitZ,0xe1c39b,3,2.5);
    }
  }
  if(roll.time>=oniRollDuration)finishOniSkill(player,'oniRoll');
}
