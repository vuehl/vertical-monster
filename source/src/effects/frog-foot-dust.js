import {frogFootfalls,frogWalkTimeline} from '../data/frog-walk.js';
import {screenToGround} from '../world/ground-motion.js';
import {ROLL_DUST} from './stylized-effect-atlas.js';
import {shakeCameraPixels} from './ultimate-ready-timing.js';

export function emitFrogFootfalls(kit,oldPhase,newPhase,dx,dz){
  const length=frogWalkTimeline.length;
  const start=oldPhase*length,end=newPhase*length;
  let latest=start;
  for(const [index,contact] of frogFootfalls.entries()){
    // After a long frame, each side contributes at most one landing.
    const tick=contact.tick+Math.floor((end-contact.tick)/length)*length;
    if(tick<=start)continue;

    const {run,E,i}=kit;
    if(tick>latest){
      latest=tick;
      kit.footfallAt=run.realTime;
      kit.footfallSide=index===0?1:-1;
    }
    const view=run.sprites.dirRow(E.fx[i],E.fz[i]);
    const [u,v]=contact.pads[view];
    const pixel=run.sprites.frogBillboardSize(E.species[i],E.scale[i])/127;
    const pad=screenToGround(kit.crawlMotion,u*pixel,v*pixel);
    const remaining=(end-tick)/(end-start);
    const x=kit.bx+pad.x-dx*remaining,z=kit.bz+pad.z-dz*remaining;
    const y=run.terrain.surface(x,z);
    const pool=run.vfx.norm;
    const count=Math.min(2,pool.available(x,y+.2,z,2));
    const distance=Math.hypot(dx,dz);
    const forwardX=dx/distance,forwardZ=dz/distance;
    const side=Math.sign(u)||1;
    for(let n=0;n<count;n++){
      const back=n===0?.18:.63;
      const drift=n===0?2.5:3.3;
      const spread=side*(n===0?.52:-.35);
      pool.spawn({
        x:x-forwardX*back,y:y+.18,z:z-forwardZ*back,
        vx:-forwardX*drift+forwardZ*spread,vz:-forwardZ*drift-forwardX*spread,
        vy:n===0?.92:.68,drag:1.55,life:n===0?.68:.52,
        size:n===0?.93:.61,endSize:n===0?1.65:1.14,
        shape:ROLL_DUST,color:0xffdb9e,endColor:0xbca38b,
        opacity:n===0?.75:.56,rot:side*(n===0?.24:1.22),spin:side*.5,
      });
    }
  }
}

const footfallDuration=.18;

export function applyFrogFootfallShake(run,renderTime=run.realTime){
  const kit=run.boss?.kit;
  if(!kit?.crawling||kit.footfallAt==null||run.state!=='play')return;
  const age=renderTime-kit.footfallAt;
  if(age<0||age>=footfallDuration)return;
  // Drop the scene five screen pixels at contact, then rebound toward rest.
  const pulse=(1-age/footfallDuration)**2*Math.cos(age*2*Math.PI/.14);
  shakeCameraPixels(run,kit.footfallSide*pulse,5*pulse);
}
