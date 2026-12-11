import {canStartOniSkill,finishOniSkill,oniPushOffSeconds} from './small-oni-motion.js';
import {moveCooldown} from '../combat/stat-multipliers.js';

export const oniChargeName='顶角撞击';
export const oniChargeDescription='敌人靠近时自动用角撞伤并击退沿途敌人。蓄力和收招期间可继续移动，冲刺跟随摇杆方向。';
const strideScale=1.5, chargeRange=8*strideScale;
// The reference holds the crouch for 15 frames, then crosses the lane in seven.
const windup=15/60, dash=7/60, hold=3/60, recover=.18;
const dashEnd=windup+dash, end=dashEnd+hold+recover;
const travel=[0,.018,.065,.155,.315,.53,.765,1];
const clamp01=t=>Math.min(1,Math.max(0,t));
function dashFraction(time){
  const frame=clamp01((time-windup)/dash)*(travel.length-1);
  const index=Math.min(travel.length-2,Math.floor(frame));
  return travel[index]+(travel[index+1]-travel[index])*(frame-index);
}
function offset(time,distance){
  if(time<=windup){
    const t=clamp01(time/windup);
    return -Math.min(.95,distance*.15)*t*t*(3-2*t);
  }
  const fraction=dashFraction(time);
  return distance*fraction-Math.min(.95,distance*.15)*(1-fraction);
}
export const chargeIsDashing=time=>time>=windup && time<=dashEnd;


export function tickOniChargeSkill(run,slot,move,dt){
  const p=run.player;
  move.timer-=dt;
  if(move.timer>0||!canStartOniSkill(run))return;
  const target=run.aimTarget(chargeRange);
  if(target<0&&run.autoSkills!==false){move.timer=.12;move.waitingForTarget=true;return;}
  const dx=target<0?p.facing.x*chargeRange:run.enemies.x[target]-p.pos.x;
  const dz=target<0?p.facing.y*chargeRange:run.enemies.z[target]-p.pos.z,len=Math.hypot(dx,dz);
  const aimAtTarget=!p.oniSteering && len>.01;
  p.oniCharge={time:0,steered:!!p.oniSteering,entryGait:p.oniGaitSeconds??0,stage:run.stage,dx:aimAtTarget?dx/len:p.facing.x,dz:aimAtTarget?dz/len:p.facing.y,
    distance:Math.min(chargeRange,strideScale*Math.max(1,len+.3)),radius:.85*Math.sqrt(p.stats.area*move.mods.area),
    damage:move.def.dmg*1.3*move.mods.dmg*(1+.04*(move.level-1)),slot,crit:move.mods.crit,advanced:0,hit:new Set()};
  p.facing.set(p.oniCharge.dx,p.oniCharge.dz);
  p.slideT=0;p.oniGaitSeconds=0;
  move.timer=moveCooldown(move.def,move.mods,p.stats.attackSpeed);move.waitingForTarget=false;
  return true;
}

// The horn has recoiled halfway. Its tucked pose can lead directly into the next hop.
export function resumeWalkFromOniCharge(player){
  if(player.oniCharge.time<dashEnd+hold+recover*.5)return;
  finishOniSkill(player,'oniCharge',oniPushOffSeconds);
}

// Feed this displacement through the same obstacle solver as normal walking.
export function chargeStep(charge,dt){
  // A controlled burst is added to walking. Walking during anticipation or
  // being pushed must not spend the horn's travel before it even launches.
  if(charge.steered)return charge.distance*(dashFraction(charge.time+dt)-dashFraction(charge.time));
  const step=offset(charge.time+dt,charge.distance)-offset(charge.time,charge.distance);
  // A wall can cancel the backswing. Still finish at the intended point.
  return step>0?Math.min(step,Math.max(0,charge.distance-charge.advanced)):step;
}
function chargeStreaks(vfx,c,x,y,z){
  for(const [side,height,length] of [[-.56,1.15,2.1],[-.27,2.7,3.4],[.26,2.1,2.8],[.51,.85,1.8]]){
    const sx=x-c.dx*.65-c.dz*side,sz=z-c.dz*.65+c.dx*side;
    vfx.beams.spawn(sx,y+height,sz,sx-c.dx*length,y+height+.04,sz-c.dz*length,.05,0xfff2d9,.075,.78);
  }
}

function impactSparks(vfx,c,x,y,z){
  // An asymmetric flash on the struck side of the horn, with a short white core.
  for(const [forward,side,up] of [[2.3,.35,.28],[1.15,-.9,1.0],[.55,.65,1.7],
    [.2,-.35,-.8],[-.45,-1.35,.26],[-.6,.9,.72],[.95,.8,-.55]]){
    const dx=c.dx*forward-c.dz*side,dz=c.dz*forward+c.dx*side;
    vfx.beams.spawn(x,y,z,x+dx,y+up,z+dz,.14,0xffce83,.105,.95);
    vfx.beams.spawn(x,y,z,x+dx*.54,y+up*.54,z+dz*.54,.09,0xfff6db,.07,1);
  }
  vfx.dust(x,y-2.1,z,0xdbbf96,7,3);
}

export function resolveOniCharge(p,dt,fromX,fromZ){
  const c=p.oniCharge,run=p.run;
  if(!c)return;
  const next=c.time+dt,{x,y,z}=p.pos,dx=x-fromX,dz=z-fromZ;
  const advance=dx*c.dx+dz*c.dz;
  c.advanced+=advance;
  if(c.time<windup && next>=windup){
    run.audio.oniHorn('launch');
    if(!run.hideOwnFx)run.vfx.dust(fromX,y,fromZ,0xc7ab81,5,3);
  }
  if(next>=windup && c.time<dashEnd && advance>.00001){
    const span=dx*dx+dz*dz;
    if(!run.hideOwnFx&&(c.lastTrail==null||next-c.lastTrail>=1/40)){
      chargeStreaks(run.vfx,c,x,y,z);
      c.lastTrail=next;
    }
    for(const i of run.enemies.within((x+fromX)/2,(z+fromZ)/2,Math.sqrt(span)/2+c.radius)){
      if(c.hit.has(i))continue;
      const ex=run.enemies.x[i]-fromX,ez=run.enemies.z[i]-fromZ;
      const u=clamp01((ex*dx+ez*dz)/span),radius=run.enemies.radius[i];
      if(Math.hypot(ex-u*dx,ez-u*dz)>c.radius+radius)continue;
      if(!c.hit.size){
        c.contactTime=next;
        if(!c.steered)run.hitstop(4/60);
        run.shake(.46,x,z);run.audio.oniHorn('impact');
      }
      c.hit.add(i);
      if(!run.hideOwnFx)impactSparks(run.vfx,c,run.enemies.x[i]-c.dx*radius*.65,y+2.85*p.renderScale,run.enemies.z[i]-c.dz*radius*.65);
      run.combat.hit(i,c.damage,{type:'fighting',cls:'physical',slot:c.slot,critBonus:c.crit,dirX:c.dx,dirZ:c.dz,knock:2.8,status:'knock'});
    }
  }
  c.time=next;
  if(next>=end)finishOniSkill(p,'oniCharge');
}

export function chargePose(time,contactTime){
  if(time<windup)return Math.min(5,Math.floor(time/windup*6));
  if(time<dashEnd&&contactTime==null)return Math.min(9,6+Math.floor((time-windup)/dash*4));
  return Math.max(0,9-Math.floor(clamp01((time-dashEnd-hold)/recover)*10));
}
