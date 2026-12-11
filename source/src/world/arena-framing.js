// The shallow portrait view needs more floor in front of the player. Keep the
// north entrance and gameplay lens in place while extending the court south.
export const arenaDepthScale=2;
export const arenaCenterZ=28;
export const arenaHalfDepth=56;

export function extendArenaDepth(terrain){
  terrain.group.scale.z=arenaDepthScale;
  terrain.group.position.z=arenaCenterZ;
  // The boss batches select instances against world-space camera planes.
  // Keep their cached bounds in the same space as the extended scene.
  terrain.group.traverse(mesh=>{
    const data=mesh.userData.paperInstances;
    if(!data)return;
    for(let i=0;i<data.total;i++){
      data.bounds[i*4+2]=data.bounds[i*4+2]*arenaDepthScale+arenaCenterZ;
      data.bounds[i*4+3]*=arenaDepthScale;
      if(data.halfExtents)data.halfExtents[i*3+2]*=arenaDepthScale;
    }
  });
  if(terrain.deskAtlas){
    terrain.deskAtlas.z*=arenaDepthScale;
    terrain.deskAtlas.centerZ=arenaCenterZ;
  }
}

// Stop following before the southern apron fills the lower half of the phone.
// Use the actual ground intersection for each lens, including the boss lens.
export function arenaSouthCameraLimit(bounds,h,pitch,focusY,distance,fov=0){
  const reach=fov
    ?distance*Math.cos(pitch)-focusY/Math.tan(pitch+fov*Math.PI/360)
      -distance*Math.sin(pitch)/Math.tan(pitch+fov*Math.PI/360)
    :h/Math.sin(pitch)-focusY/Math.tan(pitch);
  return (bounds.centerZ??0)+bounds.z+5-reach;
}
