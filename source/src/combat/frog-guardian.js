import {playerHitFraction} from './projectile-path.js';
import {groundEffectDepth} from '../effects/ground-area.js';
import {frogElectricBallShape} from '../effects/barrage-art.js';
import {frogChargeCircuitShape,frogQuakeRingStyle} from '../effects/frog-quake-art.js';
import {emitFrogFootfalls} from '../effects/frog-foot-dust.js';
import {frogWalkTimeline} from '../data/frog-walk.js';
import {tutorialBossHealthFraction} from '../data/first-challenge.js';
import {frogTaunts} from '../data/survival-health.js';
import {groundMotionFrame,groundMotionLength} from '../world/ground-motion.js';

const slam = {kind:'slam', warn:.50, move:.85, recover:.42, radius:3.6, warningScale:3, reach:16};
const slamWaveRadius=slam.radius*slam.warningScale;
const charge = {kind:'charge', warn:.68, move:.70, recover:.36, reach:19, warningLengthScale:1.5};
const crawlCycleSeconds=frogWalkTimeline.length/24;
// The side-view toe reaches 23.9 atlas pixels. The two paws support
// the body for 37 and 41 ticks respectively, averaging 39 ticks per step.
const crawlCyclePixels=23.9*frogWalkTimeline.length/39;
const minmax = (value, low, high) => Math.max(low, Math.min(value, high));

// Only the final survival duel uses this kit. The original move keys remain
// stable for the encounter deck, repeat prevention and the preview controls.
export function frogGuardianKit(BaseKit, flyingFlag) {
  return class FrogGuardian extends BaseKit {
    frogBarrage = true;
    waveStyle = frogQuakeRingStyle;
    chargeRingShape = frogChargeCircuitShape;
    bubbleColor = 0xff2538;
    bubbleShape = frogElectricBallShape;
    float = false;
    crawlPhase = 0;
    crawling = false;
    crawlMotion = {};
    frogPose = null;
    taunt = '';
    tauntsSpoken = 0;
    constructor(run, index) {
      super(run, index);
      this.E.flags[index] &= ~flyingFlag;
      this.crawlUnitStride=run.sprites.frogBillboardSize(this.species,1)*crawlCyclePixels/127;
      this.speed=this.crawlUnitStride*this.E.scale[index]/crawlCycleSeconds;
      this.crawlX=this.bx;this.crawlZ=this.bz;
    }
    get hpFrac() {
      return this.run.tutorial ? tutorialBossHealthFraction(this.E.hp[this.i]) : super.hpFrac;
    }
    clampHp() {
      if (!this.run.tutorial) super.clampHp();
      this.tryTaunt();
    }
    tryTaunt() {
      const next = frogTaunts[this.tauntsSpoken];
      if (!next || this.taunt || this.E.hp[this.i] <= 0 || this.hpFrac > next.at) return;

      this.taunt = next.text;
      this.tauntsSpoken++;
      this.run.later(2.4, () => {
        this.taunt = '';
        if (this.dead || this.run.boss.kit !== this) return;
        if (this.tauntsSpoken === frogTaunts.length) this.attackFrequencyMultiplier = 1.5;
        else this.tryTaunt(); // A hit during the first line may have crossed the next mark.
      });
    }
    // The frontal painted stride is foreshortened to 44% of its side view.
    crawlProjection(dx,dz) {
      const right=this.run.sprites.camRight;
      const sideways=(dx*(right?.x??1)+dz*(right?.z??0))/(Math.hypot(dx,dz)||1);
      return Math.sqrt(.44**2+(1-.44**2)*Math.min(1,sideways*sideways));
    }
    steer(dt) {
      const move=super.steer(dt);
      move.speed*=this.crawlProjection(move.x,move.z);
      return move;
    }
    trackCrawl(dt,canWalk) {
      const x=this.bx,z=this.bz,dx=x-this.crawlX,dz=z-this.crawlZ;
      this.crawlX=x;this.crawlZ=z;this.crawling=false;
      if(!canWalk||this.E.air[this.i]||dt<=0||(!dx&&!dz))return;
      const motion=groundMotionFrame(this.run.terrain,this.run.r?.camera,x,this.by,z,this.crawlMotion);
      const travel=groundMotionLength(motion,dx,dz);
      if(travel<.06*dt||travel>Math.max(.35,dt*12))return;
      const stride=this.crawlUnitStride*this.E.scale[this.i]*this.crawlProjection(dx,dz);
      if(stride<.05)return;
      const previousPhase=this.crawlPhase;
      const nextPhase=previousPhase+travel/stride;
      this.crawlPhase=nextPhase%1;
      this.crawling=true;
      emitFrogFootfalls(this,previousPhase,nextPhase,dx,dz);
    }
    groundDistance(x,z) {
      const p=this.run.player.pos;
      return Math.hypot(p.x-x,(p.z-z)/groundEffectDepth(this.run.terrain));
    }
    mineFlightTime = .6;
    advanceMine(mine,previousArm,index) {
      const run=this.run, elapsed=1-Math.max(0,mine.arm)/this.mineFlightTime;
      const previous=1-previousArm/this.mineFlightTime;
      const dx=mine.x-mine.startX,dz=mine.z-mine.startZ;
      const dy=this.groundY(mine.x,mine.z)+1.1-mine.startY;
      const x=mine.startX+dx*elapsed,y=mine.startY+dy*elapsed,z=mine.startZ+dz*elapsed;
      const hit=playerHitFraction(run.player,mine.startX+dx*previous,mine.startY+dy*previous,
        mine.startZ+dz*previous,x,y,z,.8);
      if(Number.isFinite(hit)){
        const t=previous+(elapsed-previous)*hit;
        run.vfx.flash(mine.startX+dx*t,mine.startY+dy*t,mine.startZ+dz*t,this.bubbleColor,2,.12);
        this.hurt(1.1);
        return true;
      }
      if(mine.arm>0)run.orbitals.push(x,y,z,1.4+.3*elapsed,this.bubbleColor,this.bubbleShape,
        index, .4, 1, elapsed*this.mineFlightTime);
      return false;
    }
    psychic() { return this.startFrogMove(slam); }
    teleport() { return this.startFrogMove(charge); }

    drawBarrageWindup(art) {
      for(const [index,stone] of this.stones.entries()){
        const dx=Math.cos(stone.a),dz=Math.sin(stone.a);
        art.pushHead(this.bx+dx*2.6,this.by+1+Math.sin(2*stone.a)*.4,this.bz+dz*2.6,
          1.1*1.3,1.1-stone.t,index,1,dx,0,dz,true);
      }
    }

    startFrogMove(move) {
      const run = this.run, target = this.attackTarget, x = this.bx, z = this.bz;
      const distance = Math.hypot(target.x-x, target.z-z);
      const dx = distance > .001 ? (target.x-x)/distance : this.E.fx[this.i];
      const dz = distance > .001 ? (target.z-z)/distance : this.E.fz[this.i];
      let length = Math.min(move.reach, distance + (move===charge ? 3 : 0));
      // Clip along the original aim, including the shifted centre of the PC arena.
      const bounds = run.terrain.deskBounds, margin = this.E.radius[this.i]+.15;
      let floorLimit = Infinity;
      for (const [start,dir,center,extent] of [[x,dx,0,bounds.x],[z,dz,bounds.centerZ??0,bounds.z]]) {
        if (Math.abs(dir)<=.00001) continue;
        const edgeDistance = (center+Math.sign(dir)*extent-start)/dir;
        floorLimit = Math.min(floorLimit,edgeDistance);
        length = Math.min(length,edgeDistance-margin/Math.abs(dir));
      }
      length = Math.max(0, length);
      const endX = x+dx*length, endZ = z+dz*length;
      const halfWidth=move===charge ? run.sprites.frogChargeHalfWidth(this.E.species[this.i],this.E.scale[this.i]) : 0;
      this.frogPose = {kind:move.kind, stage:'warn', progress:0, dx, dz, height:0, halfWidth,
        move, x, z, length, endX, endZ, elapsed:0, traveled:0, landed:false, hit:false};
      this.lock = move.warn+move.move+move.recover;
      this.placeFrog(x,z,0);
      if (move===slam) {
        run.vfx.enemyCircle(endX,run.terrain.surface(endX,endZ),endZ,slamWaveRadius,0xff3028,move.warn+move.move);
      } else {
        const warningLength = Math.max(0,Math.min(length*charge.warningLengthScale,floorLimit));
        run.vfx.enemyLine(x,z,x+dx*warningLength,z+dz*warningLength,halfWidth,0xff3028,move.warn);
      }
      run.audio.click();
      return move===slam ? 3.3 : 3.1;
    }
    placeFrog(x,z,height) {
      const e = this.E, i = this.i, ground = this.run.terrain.surface(x,z);
      e.x[i] = x; e.z[i] = z; e.gnd[i] = ground; e.y[i] = ground+height;
      e.fx[i] = this.frogPose.dx; e.fz[i] = this.frogPose.dz;
      e.vx[i] = e.vy[i] = e.vz[i] = e.kx[i] = e.kz[i] = 0;
      e.air[i] = Number(height>0);
    }
    stepFrogMove(dt) {
      const pose = this.frogPose;
      if (!pose || this.dead) return;
      const {move} = pose, run = this.run;
      pose.elapsed += dt;
      if (pose.elapsed < move.warn) {
        pose.progress = pose.elapsed/move.warn;
        this.placeFrog(pose.x,pose.z,0);
        return;
      }
      if (pose.stage==='warn') run.audio.whoosh();
      const progress = minmax((pose.elapsed-move.warn)/move.move,0,1);
      const travel = move===slam ? progress*progress*(3-2*progress) : progress;
      const length = travel*pose.length, previous = pose.traveled;
      const x = pose.x+pose.dx*length, z = pose.z+pose.dz*length;
      pose.height = move===slam && progress<1 ? 4.8*Math.sin(Math.PI*progress**1.22) : 0;
      pose.traveled = length;
      this.placeFrog(x,z,pose.height);
      const player = run.player.pos;
      if (move===charge && !pose.hit && length>previous) {
        // Sweep the whole step. Low frame rates cannot skip a narrow hit.
        const px = player.x-pose.x, pz = player.z-pose.z;
        const along = px*pose.dx+pz*pose.dz, across = px*pose.dz-pz*pose.dx;
        if (along>=previous && along<=length && Math.abs(across)<=pose.halfWidth &&
            this.playerLow(run.terrain.surface(player.x,player.z),1.5)) {
          pose.hit = true;
          this.hurt(1.25);
        }
      }
      if (progress < 1) {
        pose.stage = 'move'; pose.progress = progress;
        return;
      }
      if (!pose.landed) {
        pose.landed = true;
        if (move===slam) {
          const floor = run.terrain.surface(x,z);
          run.vfx.ring(x,floor,z,slamWaveRadius,0xff3028,.78,0,this.waveStyle,{matchHitRadius:true});
          run.vfx.dust(x,floor+.1,z,0xcaaa79,14,6);
          run.shake(.33,x,z); run.audio.boom(.75);
          // The landing and its expanding shockwave are one attack. Sweep the
          // same eased radius as the renderer so an entire frame cannot skip it.
          let previousRadius=0;
          const sweep=progress=>{
            const radius=slamWaveRadius*(1-(1-progress)**2);
            const distance=this.groundDistance(x,z), body=run.player.radius;
            if(!pose.hit && distance+body>=previousRadius && distance-body<=Math.max(move.radius,radius)
                && this.playerLow(run.terrain.surface(player.x,player.z),1.5)){
              pose.hit=true;
              this.hurt(1.45);
            }
            previousRadius=radius;
          };
          sweep(0);
          run.animate(.78,sweep);
        } else {
          run.vfx.dust(x,this.by,z,0xad976d,6,3);
        }
      }
      pose.stage = 'recover';
      pose.progress = minmax((pose.elapsed-move.warn-move.move)/move.recover,0,1);
      if (pose.progress>=1) this.frogPose = null;
    }
    tick(dt) {
      const walking=!this.frogPose;
      this.stepFrogMove(dt);
      super.tick(dt);
      this.trackCrawl(dt,walking&&!this.frogPose&&!this.dead);
    }
    idle(dt) {
      // Once signalled, the wind-up follows the same simulation clock as its marker.
      super.idle(dt);
      this.stepFrogMove(dt);
      this.trackCrawl(dt,false);
    }
    plantFeet() {
      this.E.y[this.i] = this.run.terrain.surface(this.bx,this.bz);
      this.E.air[this.i] = this.E.vy[this.i] = 0;
      this.crawlX=this.bx;this.crawlZ=this.bz;this.crawling=false;
    }
    ultimate() {
      super.ultimate();
      this.plantFeet();
    }
    onPhase(phase) {
      this.frogPose = null;
      super.onPhase(phase);
      this.plantFeet();
    }
  };
}
