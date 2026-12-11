export const oniSlamName='回旋重砸';
export const oniSlamDescription='蓄满后高高跃起，身形变大，周身泛起淡金描边。向前翻转三圈，用旋风将敌人卷到脚下，再砸向地面，造成范围伤害并留下开裂的深坑。';
export const oniSlamTurns=3;
// Measured from the two annotated ground footprints at the same camera angle.
export const oniSlamWidthScale=1.46,oniSlamDepthScale=1.74;
export const oniSlamDepthRatio=oniSlamDepthScale/oniSlamWidthScale;
export const oniSlamImpact=1.15,oniSlamDuration=1.52;
export const oniSpinStart=.34,oniSpinEnd=1.02;
export const oniSlamPeakLift=8.775;
const giantScale=2.24;
const unit=t=>Math.max(0,Math.min(1,t));
function easeBetween(t,start,end){
  const u=unit((t-start)/(end-start));
  return u*u*(3-2*u);
}

// The menu, local player and teammate all sample the same simulation clock.
export function sampleOniSlam(t,out={}){
  const rise=unit((t-.16)/.53),crest=unit((t-.69)/.29);
  const drop=unit((t-.98)/(oniSlamImpact-.98));
  const spin=unit((t-oniSpinStart)/(oniSpinEnd-oniSpinStart));
  const squash=t<.16?unit(t/.16):t>=oniSlamImpact?1-unit((t-oniSlamImpact)/.22):0;
  out.lift=oniSlamPeakLift*(1-(1-rise)**2)*(1-.09*crest*crest)*(1-drop*drop);
  out.turns=oniSlamTurns*spin*spin*(3-2*spin);
  out.sweep=spin>0&&spin<1;
  const stretch=t<oniSlamImpact?drop:0;
  // Finish growing in the air before the first turn. Keep the full silhouette
  // through contact, then ease back while the feet settle on the ground.
  const growth=easeBetween(t,.175,oniSpinStart-.055);
  const recovery=easeBetween(t,oniSlamImpact+.09,oniSlamDuration-.035);
  const enlargement=growth*(1-recovery);
  out.slamScale=1+(giantScale-1)*enlargement;
  out.slamRim=enlargement;
  out.width=out.slamScale*(1+.25*squash-.12*stretch);
  out.height=out.slamScale*(1-.28*squash+.24*stretch);
  out.pose=squash>.45?13:out.lift>0?9:0;
  return out;
}

export function castOniSlam({run,dmg,R}){
  const p=run.player;
  if(p.dead||run.state!=='play'||p.oniSlam)return;
  // The manual slam takes over at the current position, even halfway through a hop or roll.
  p.oniLoveHop=p.oniRoll=p.oniCharge=null;
  p.oniGaitSeconds=0;
  p.diving=false;p.slideT=0;
  p.vel.x=p.vel.z=0;
  const radius=7*oniSlamWidthScale*R;
  p.oniSlam={time:0,stage:run.stage,damage:dmg*2.5,radius,pull:createOniPull(radius*1.28)};
  run.coop?.cast('oni-pull','fighting',p.oniSlam.pull.radius,oniSlamName);
}

export function createOniPull(radius){
  return {radius,targets:[],pose:{}};
}

// Integrating the change in spin phase makes the slide identical at different
// physics rates. A shallow inward spiral leaves space between the enemy and the caster.
export function stepOniPull(run,field,center,previous,time,opacity){
  const begin=Math.max(previous,oniSpinStart),end=Math.min(time,oniSpinEnd);
  if(end<=begin)return;
  const span=oniSpinEnd-oniSpinStart,a=(begin-oniSpinStart)/span,b=(end-oniSpinStart)/span;
  const pressure=3.8*(b*b-a*a),dt=end-begin;
  const enemies=run.enemies,targets=enemies.within(center.x,center.z,field.radius,field.targets);
  const density=Math.max(1,Math.ceil(targets.length/14));
  const drawWind=opacity>0 && Math.floor(end*60+1e-7)>Math.floor(begin*60+1e-7);
  const hubY=drawWind?center.y+.5+.84*sampleOniSlam(end,field.pose).lift:0;
  for(const id of targets){
    const mass=enemies.oniDisplacementResponse(id);
    if(!mass)continue;
    const x=enemies.x[id],z=enemies.z[id],rx=x-center.x,rz=z-center.z,d=Math.hypot(rx,rz);
    const body=enemies.radius[id],stop=1.15+.92*body+.1*(id%4);
    if(d<=stop || d>field.radius+body)continue;
    const next=stop+(d-stop)*Math.exp(-pressure*mass),angle=.39*Math.log(d/next);
    const c=Math.cos(angle)*next/d,s=Math.sin(angle)*next/d;
    let dx=rx*(c-1)-rz*s,dz=rz*(c-1)+rx*s;
    if(enemies.slideForOniSkill(id,dx,dz,dt)){
      dx=enemies.x[id]-x;dz=enemies.z[id]-z;
    }
    const distance=Math.hypot(dx,dz);
    if(distance<.0001)continue;
    const ux=dx/distance,uz=dz/distance,weight=Math.min(1,distance/(dt*16));
    const poses=enemies.oniTugs??=new Map();
    let pose=poses.get(id);
    if(!pose){pose={};poses.set(id,pose);}
    pose.gen=enemies.gen[id];pose.at=run.time;pose.weight=weight;pose.dx=ux;pose.dz=uz;
    if(drawWind && weight>.16 && id%density===0){
      const head=((end-oniSpinStart)*3.15+id*.382)%1;
      run.vfx.oniTugRibbon(enemies.x[id],enemies.y[id]+.45+.55*body,enemies.z[id],center.x,hubY,center.z,head,weight,opacity);
    }
    const offset=(id%7)/7,beat=Math.floor((end-oniSpinStart)*13+offset);
    if(opacity>0 && weight>.14 && (id+beat)%density===0 && beat>Math.floor((begin-oniSpinStart)*13+offset)){
      run.vfx.oniTugWind(enemies.x[id],enemies.y[id],enemies.z[id],ux,uz,body,weight,id+beat,opacity);
    }
  }
}
