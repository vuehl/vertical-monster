// Ground velocity measured in screen directions, relative to one horizontal
// world unit at this point. A shallow camera must not slow vertical input.
// Use the actual lens so the cyber room also works near its camera stop.
export function groundMotionFrame(terrain,camera,x,y,z,out={}) {
  out.a=out.d=1;out.b=out.c=0;
  if(!terrain?.fortress || !camera)return out;
  const v=camera.matrixWorldInverse.elements,p=camera.projectionMatrix.elements;
  let a=v[0],b=v[8],c=-v[1],d=-v[9];
  if(p[15]===0){
    const depth=-(v[2]*x+v[6]*y+v[10]*z+v[14]);
    if(depth<=.1)return out;
    const sx=(v[0]*x+v[4]*y+v[8]*z+v[12])/depth;
    const sy=(v[1]*x+v[5]*y+v[9]*z+v[13])/depth;
    a+=sx*v[2];b+=sx*v[10];c-=sy*v[2];d-=sy*v[10];
  }
  const horizontal=Math.hypot(a,c);
  if(horizontal<1e-6 || Math.abs(a*d-b*c)<1e-4)return out;
  out.a=a/horizontal;out.b=b/horizontal;out.c=c/horizontal;out.d=d/horizontal;
  return out;
}

export function groundMotionLength(frame,x,z) {
  return Math.hypot(frame.a*x+frame.b*z,frame.c*x+frame.d*z);
}

export function screenToGround(frame,x,y,out={}) {
  const det=frame.a*frame.d-frame.b*frame.c;
  out.x=(frame.d*x-frame.b*y)/det;
  out.z=(frame.a*y-frame.c*x)/det;
  return out;
}

// Follow the world-space path to the target, retaining the intended speed of
// strafes and charges, but remove the lens's direction-dependent slowdown.
export function groundPursuitScale(frame,x,z) {
  const projected=groundMotionLength(frame,x,z);
  return projected>1e-6?Math.hypot(x,z)/projected:1;
}
