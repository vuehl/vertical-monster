import {advanceOniGait,oniStrideSeconds} from './small-oni-motion.js';
import {combatPace} from '../data/combat-pace.js';
import {oniWaveDuration,oniWaveStyle} from '../effects/oni-wave-art.js';
import {oniSlamImpact,oniSlamDuration,oniSlamName,oniSlamDepthRatio,oniSpinStart,stepOniPull} from './small-oni-slam.js';

export const oniShockwaveColor=0xd9ae70;
export const oniShockwaveDuration=.36;
export const oniShockwaveScale=1.5;
export const oniShockwaveName='落地震荡';
export const oniLandingMove=Object.freeze({
  id:49005,key:'oni-landing-shockwave',name:oniShockwaveName,type:'fighting',cls:'physical',arch:'nova',
  desc:'震震弹跳移动，附近有敌人时站定也会自动弹跳攻击。踩中时震出金色冲击圈，伤害圈内敌人并留下裂纹。踩空时脚边扬起轻尘。',
  dmg:22,area:3*oniShockwaveScale,cd:oniStrideSeconds,count:1,speed:0,dur:0,pierce:0,critBonus:0,
  status:null,statusChance:0,upgradeStats:['dmg','area','crit'],
});
export const oniShockwaveEdgeColor=0xffdb86,oniShockwaveEdgeDuration=.32;

export function drawOniShockwave(vfx,x,y,z,radius,opacity){
  vfx.ring(x,y,z,radius,oniShockwaveColor,oniWaveDuration,.08,oniWaveStyle,{matchHitRadius:true});
  // A brief solid rim shows the full hit range immediately; smoke expands inside it.
  vfx.ring(x,y+.02,z,radius,oniShockwaveEdgeColor,oniShockwaveEdgeDuration,1,0,{matchHitRadius:true});
  vfx.slamCracks.play(x,y,z,radius,opacity,'hop');
}
export function drawOniSlamLanding(vfx,x,y,z,radius,opacity){
  vfx.ring(x,y,z,radius,oniShockwaveColor,oniShockwaveDuration,.08,undefined,{matchHitRadius:true,depthScale:oniSlamDepthRatio});
  vfx.slamCracks.play(x,y,z,radius,opacity);
}

// Test the target's circular collider against the ellipse. Only candidates
// in the narrow boundary band need a closest-point calculation.
function touchesSlam(dx,dz,width,depth,body){
  const distance=Math.hypot(dx/width,dz/depth);
  if(distance<=1+body/depth)return true;
  if(distance>1+body/width)return false;
  const w2=width*width,d2=depth*depth;
  let lo=0,hi=Math.hypot(width*dx,depth*dz);
  for(let i=0;i<24;i++){
    const t=(lo+hi)/2;
    if((width*dx/(w2+t))**2+(depth*dz/(d2+t))**2>1)lo=t;else hi=t;
  }
  return Math.hypot(dx*lo/(w2+lo),dz*lo/(d2+lo))<=body;
}

// Damage, the enemy's squash and the landing sound all use the same contact step.
export function resolveOniFootfall(player,radius,damage,hit,depth=radius){
  const {run,pos:{x,y,z}}=player,enemies=run.enemies;
  let landedHit=false;
  for(const target of enemies.within(x,z,depth)){
    if(depth!==radius && !touchesSlam(enemies.x[target]-x,enemies.z[target]-z,radius,depth,enemies.radius[target]))continue;
    const shield=enemies.shield?.[target]??0;
    const dealt=run.combat.hit(target,damage,hit);
    if(!landedHit && (dealt>0 || (shield>0 && enemies.shield[target]<shield))){
      landedHit=true;
      run.audio.oniStomp();
    }
  }
  if(!landedHit){
    run.audio.land();
    if(!run.hideOwnFx)run.vfx.dust(x,y,z,0xd8c6a9,2,1.2);
  }
  return landedHit;
}

// Gait contacts and terrain contacts share one attack, including the first
// grounded physics step after a real jump. Render callbacks never deal damage.
export function updateOniLanding(player,dt,wasGrounded){
  const run=player.run;
  if(player.dead){
    player.oniSlam=null;
    advanceOniGait(player,0,false,false);
    return;
  }
  if(run.state!=='play'||dt<=0)return;
  const innate=player.innateBasic;
  if(innate)innate.timer=Math.max(0,innate.timer-dt);
  const slam=player.oniSlam;
  if(slam&&slam.stage===run.stage){
    const previous=slam.time;
    // A cast above a ledge must still reach a supporting surface before it can hit.
    slam.time=Math.min(previous+dt,player.grounded||previous>=oniSlamImpact?oniSlamDuration:oniSlamImpact-.0001);
    if(previous<oniSpinStart && slam.time>=oniSpinStart)run.audio.whoosh();
    stepOniPull(run,slam.pull,player.pos,previous,slam.time,run.hideOwnFx?0:run.vfx.ownOpacity);
    if(previous<oniSlamImpact&&slam.time>=oniSlamImpact){
      const {x,y,z}=player.pos;
      const hit={type:'fighting',cls:'physical',slot:8,knock:3,stomp:true};
      if(resolveOniFootfall(player,slam.radius,slam.damage,hit,slam.radius*oniSlamDepthRatio)){
        slam.impactAt=run.realTime;
        if(!run.hideOwnFx){
          drawOniSlamLanding(run.vfx,x,y,z,slam.radius,run.vfx.ownOpacity);
          run.vfx.dust(x,y,z,oniShockwaveColor,12,4);
        }
        run.shake(.44,x,z);
        run.coop?.cast('ring','fighting',slam.radius,oniSlamName);
      }
    }
    if(slam.time>=oniSlamDuration)player.oniSlam=null;
    return;
  }
  if(slam)player.oniSlam=null;
  const landed=player.grounded&&!wasGrounded;
  const {x,y,z}=player.pos;
  const slot=run.tutorial?player.moves.findIndex(move=>move?.def.id===oniLandingMove.id):-1;
  const move=slot>=0?player.moves[slot]:null;
  const radius=oniLandingMove.area*Math.sqrt(player.stats.area*(move?.mods.area??1));
  // The basic attack is automatic at close range, even when the stick is released.
  // Airborne drawings still use their ordinary ground-plane collider.
  const ready=!(player.frozen>0||player.sleep>0);
  const nearby=ready&&player.grounded&&player.speedNow<=.6?run.enemies.within(x,z,radius):null;
  const gaitRate=run.survival?combatPace.oniAttackRate:1;
  const contacts=advanceOniGait(player,dt*gaitRate,player.speedNow>.6||!!nearby?.length,player.grounded&&!landed);
  const count=landed?1:contacts;
  if(!count)return;
  const damage=move?move.def.dmg*1.3*move.mods.dmg*(1+.04*(move.level-1)):oniLandingMove.dmg;
  const hit={type:oniLandingMove.type,cls:oniLandingMove.cls,stomp:true};
  if(move){
    hit.slot=slot;hit.critBonus=move.mods.crit;
  }
  const basic=move??innate;
  if(basic)basic.timer=oniLandingMove.cd/gaitRate;
  for(let i=0;i<count;i++){
    if(!resolveOniFootfall(player,radius,damage,hit))continue;
    if(!run.hideOwnFx)drawOniShockwave(run.vfx,x,y,z,radius,run.vfx.ownOpacity);
    run.coop?.cast('ring','fighting',radius,oniShockwaveName);
  }
}
