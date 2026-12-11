import {groundMotionLength,screenToGround} from '../world/ground-motion.js';
const turn = Math.PI * 2;
const flatMotion={a:1,b:0,c:0,d:1};
export const combMaxCyclesPerSecond=1.85;
export const combStrideLength=1.75;
// The GIF repeats after one second. Each entry is one 10 ms GIF clock tick.
const columns = [0,1,2,3,4,5,6,5,4,3,2,1,0,7,8,9,10,11,12,11,10,9,8,7];
const gait = columns.flatMap((column,frame) => Array(frame % 6 === 2 ? 5 : 4).fill(column));

export function combFrameRect(rows, octant, phase) {
  const yaw = (Math.round(octant * 4) % 32 + 32) % 32;
  return rows[yaw][gait[Math.floor(phase * 100) % 100]];
}

// Steer the walking velocity itself so the comb moves into a turn facing forward.
export function steerCombVelocity(enemies, id, dx, dz, speed, response, dt, motion=flatMotion) {
  const sx=motion.a*dx+motion.b*dz,sz=motion.c*dx+motion.d*dz;
  const fx=motion.a*enemies.fx[id]+motion.b*enemies.fz[id],fz=motion.c*enemies.fx[id]+motion.d*enemies.fz[id];
  const facing = Math.atan2(fz,fx);
  const target = dx || dz ? Math.atan2(sz,sx) : facing;
  let delta = Math.atan2(Math.sin(target-facing), Math.cos(target-facing));
  if (Math.abs(delta)>Math.PI-.01) delta = id%2 ? -Math.PI : Math.PI;
  const step = Math.sign(delta) * Math.min(Math.abs(delta), 3.8*dt);
  const heading = facing + step;
  const desired = speed * Math.hypot(dx,dz) * (.12+.88*Math.max(0,Math.cos(delta-step)));
  const current = groundMotionLength(motion,enemies.vx[id],enemies.vz[id]);
  const strideSpeed = current+(desired-current)*Math.min(1,response*dt);
  const world=screenToGround(motion,Math.cos(heading),Math.sin(heading),enemies.combDirection??={});
  const length=Math.hypot(world.x,world.z);
  enemies.fx[id]=world.x/length;
  enemies.fz[id]=world.z/length;
  enemies.vx[id]=strideSpeed*world.x;
  enemies.vz[id]=strideSpeed*world.z;
}

export function advanceCombWalk(previous, generation, target, walking, now, offset, x, z, scale, motion=flatMotion) {
  if (!previous || previous.generation !== generation || now - previous.time > .5) {
    previous = {generation,time:now,heading:target,phase:offset%1,weight:0,turnSign:1,x,z};
  }
  const state = previous, dt = Math.max(0, Math.min(.10, now - state.time));
  state.time = now;
  const cycleDistance=combStrideLength*scale;
  const distance=groundMotionLength(motion,x-state.x,z-state.z);
  state.x=x;state.z=z;
  // Local feet follow the simulated trajectory. The angular bound also smooths network snapshots.
  let delta = Math.atan2(Math.sin(target - state.heading), Math.cos(target - state.heading));
  if (Math.abs(delta) > Math.PI - .015) delta = Math.abs(delta) * state.turnSign;
  if (Math.abs(delta) > .025) state.turnSign = Math.sign(delta);
  const step = Math.min(Math.abs(delta), 9 * dt);
  state.heading += Math.sign(delta) * step;
  if(walking && distance>0 && distance<cycleDistance*.75){
    // Projection compensation and knockback must not fast-forward the GIF.
    state.phase=(state.phase+Math.min(distance/cycleDistance,dt*combMaxCyclesPerSecond))%1;
    state.lastStep=now;
  }
  const moving=walking && now-(state.lastStep??-1)<.11;
  state.weight+=((moving?1:0)-state.weight)*(1-Math.exp(-16*dt));
  if(!moving) state.phase+=(Math.round(state.phase*2)/2-state.phase)*(1-Math.exp(-12*dt));
  const wave=Math.sin(turn*state.phase);
  state.roll=(.14*Math.cos(state.heading)*wave-.045*Math.sin(state.heading)*Math.sin(2*turn*state.phase))*state.weight;
  // During support the toes briefly hold their spot; the body catches up at the transfer.
  const half=(2*state.phase)%1;
  const flight=Math.max(0,Math.min(1,(half-.18)/.68));
  state.lift=.38*scale*4*flight*(1-flight)*state.weight;
  state.compression=Math.exp(-(((half-.055)/.11)**2))*state.weight;
  const transfer=Math.max(0,Math.min(1,(half-.27)/.63));
  state.travelOffset=(transfer*transfer*(3-2*transfer)-half)*cycleDistance*.22*state.weight;
  return state;
}

// The alpha edge defines the sole of each pose. Use the lower convex hull so
// a tilted comb can pivot on an outer tooth as well as on its central teeth.
export function readCombSole(rgba, stride, left, cell) {
  const hull=[];
  for(let col=0;col<cell;col++){
    let row=cell-1;
    while(row>=0 && rgba[(row*stride+left+col)*4+3]<128)row--;
    if(row<0)continue;
    const x=col/(cell-1)-.5, y=1-(row+.45)/(cell-1);
    while(hull.length>=4){
      const n=hull.length,ax=hull[n-4],ay=hull[n-3],bx=hull[n-2],by=hull[n-1];
      if((bx-ax)*(y-ay)>(by-ay)*(x-ax))break;
      hull.length-=2;
    }
    hull.push(x,y);
  }
  return hull;
}

export function plantCombFoot(state,sole,width,height){
  const s=Math.sin(state.roll),c=Math.cos(state.roll);
  let low=Infinity, left=0, right=0;
  for(let i=0;i<sole.length;i+=2){
    const x=sole[i]*width,y=sole[i+1]*height;
    const tipY=s*x+c*y, tipX=c*x-s*y;
    if(tipY<low-.0001){low=tipY;left=right=tipX;}
    else if(Math.abs(tipY-low)<.0001){left=Math.min(left,tipX);right=Math.max(right,tipX);}
  }
  state.soleY=Number.isFinite(low)?low:0;
  state.soleX=(left+right)*.5;
}
