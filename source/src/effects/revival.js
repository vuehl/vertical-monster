import {I,L} from './battle-particles.js';
import {monsterForSpecies} from '../data/monster-roster.js';

export const revivalRadius=12;
const standSeconds=.32;
const spiritLight={spirit:true,tint:0x55d9e8,spark:0xb2f5ef};
const earthLight={spirit:false,tint:0xf1b752,spark:0xffdb95};

function revivalWave(fx,{x,y,z},opacity,style) {
  const base=y+.1;
  fx.ring(x,y,z,revivalRadius,style.tint,.46,.08,L.Revival,{matchHitRadius:true,opacity:opacity*(fx.calm ? .54 : .91)});

  const count=fx.calm?2:5, speed=style.spirit?1.1:4;
  for (let i=0;i<count;i++) {
    const angle=(i+.25)*2*Math.PI/count, dx=Math.cos(angle),dz=Math.sin(angle),radius=1.2+.34*(i%3);
    fx.add.spawn({x:x+dx*radius,y:base,z:z+dz*radius,vx:dx*speed,vy:(style.spirit?7:3)+i%3,vz:dz*speed,
      life:.40+.06*(i%3),size:.38,endSize:.05,shape:style.spirit?I.Twinkle:I.Spark,rot:angle,
      color:i%2?style.spark:style.tint,opacity:.8*opacity});
  }
}

export function playRevivalRise(run,actor,{x,y,z},onLaunch) {
  if(run.disposed || actor.dead || actor.gone || actor.revivalRise)return;
  const rise=actor.revivalRise={x,y,z,startedAt:run.time,bodyHeight:.28};
  const own=actor===run.player;
  if(!own || !run.hideOwnFx){
    const family=monsterForSpecies(actor.speciesId??actor.species);
    const style=family?.id===4 ? spiritLight : earthLight;
    revivalWave(run.vfx,rise,own?run.vfx.ownOpacity:1,style);
    run.vfx.revivalWisps.play(actor,rise,style);
  }
  onLaunch(rise);
  // Unfold the body about its feet and hand control back at full height.
  run.animate(standSeconds,t=>{rise.bodyHeight=1-.72*(1-t)*(1-t);},()=>{
    if(actor.revivalRise===rise)actor.revivalRise=null;
  });
}
