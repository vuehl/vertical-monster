// Return the first contact along a frame's travelled segment, including the
// target's body radius and height. A fast shot cannot skip a small target.
export function projectileHitFraction(enemies,id,x0,y0,z0,x1,y1,z1,radius){
  return cylinderHitFraction(x0,y0,z0,x1,y1,z1,enemies.x[id],enemies.y[id]+enemies.hgt[id]*.5,
    enemies.z[id],radius+enemies.radius[id],enemies.hgt[id]*.6+radius+.6);
}

export function playerHitFraction(player,x0,y0,z0,x1,y1,z1,radius){
  const {x,y,z}=player.pos;
  return cylinderHitFraction(x0,y0,z0,x1,y1,z1,x,y+.8,z,radius+player.radius,1.5);
}

function cylinderHitFraction(x0,y0,z0,x1,y1,z1,x,center,z,reach,half){
  const dx=x1-x0,dy=y1-y0,dz=z1-z0;
  const ox=x0-x,oz=z0-z;
  const a=dx*dx+dz*dz,b=ox*dx+oz*dz,c=ox*ox+oz*oz-reach*reach;
  let first=0,last=1;
  if(a>1e-10){
    const discriminant=b*b-a*c;
    if(discriminant<0)return Infinity;
    const root=Math.sqrt(discriminant);
    first=Math.max(first,(-b-root)/a);last=Math.min(last,(-b+root)/a);
  }else if(c>0)return Infinity;
  if(Math.abs(dy)>1e-10){
    const low=(center-half-y0)/dy,high=(center+half-y0)/dy;
    first=Math.max(first,Math.min(low,high));last=Math.min(last,Math.max(low,high));
  }else if(Math.abs(y0-center)>half)return Infinity;
  return first<=last?first:Infinity;
}

export function sweptProjectileTargets(enemies,x0,y0,z0,x1,y1,z1,radius,out=[]){
  const length=Math.hypot(x1-x0,z1-z0);
  enemies.within((x0+x1)/2,(z0+z1)/2,radius+length/2,out);
  let count=0;
  const contact=id=>projectileHitFraction(enemies,id,x0,y0,z0,x1,y1,z1,radius);
  for(const id of out)if(Number.isFinite(contact(id)))out[count++]=id;
  out.length=count;
  // The spatial grid is not ordered. A non-piercing shot hits the nearest body.
  if(count>1)out.sort((a,b)=>contact(a)-contact(b));
  return out;
}
