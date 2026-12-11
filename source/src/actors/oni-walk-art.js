// Each 512px painting contains a scalp and a separate horn.
export function paintIntactOni(ctx,views,row,x,y,size){
  const sx=row%4*512,sy=Math.floor(row/4)*736;
  ctx.drawImage(views,sx,sy,512,512,x,y,size,size);
  // The horn layer shares its body's coordinates. Its far-left strip is a
  // material swatch for the 3D flip, not part of the visible silhouette.
  ctx.drawImage(views,sx+128,sy+512,256,224,x+size/4,y,size/2,size*224/512);
}

export function restoreOniPortrait(image,views){
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
  ctx.clearRect(3*192,0,192,192);paintIntactOni(ctx,views,0,3*192,0,192);
  return canvas;
}

const cell=256,columns=4,width=columns*cell,height=2*cell;
export const oniWalkRects=Array.from({length:8},(_,direction)=>{
  const x=direction%columns*cell,y=Math.floor(direction/columns)*cell;
  return new Float32Array([(x+.5)/width,1-(y+cell-.5)/height,(x+cell-.5)/width,1-(y+.5)/height]);
});

// Walk, hop and roll deform the same eight paintings. Store each direction
// once and leave the motion bytes out of the mipmapped colour texture.
export function createOniWalkAtlas(views){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if('imageSmoothingQuality' in ctx)ctx.imageSmoothingQuality='high';
  for(let direction=0;direction<8;direction++){
    paintIntactOni(ctx,views,direction,direction%columns*cell,Math.floor(direction/columns)*cell,cell);
  }
  return canvas;
}
