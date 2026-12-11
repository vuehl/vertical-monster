// Colour the existing stock. Its alpha, embossed rim and nine-slice cuts stay
// identical to the unselected card, including the partially transparent corners.
export function gildChoiceStock(ctx,image){
  const w=image.width,h=image.height;
  ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
  const alpha=(x,y)=>x<0||x>=w||y<0||y>=h?0:data[(y*w+x)*4+3]/255;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    if(!data[i+3])continue;
    const rim=1-Math.min(alpha(x-2,y),alpha(x+2,y),alpha(x,y-2),alpha(x,y+2));
    const light=(data[i]*.30+data[i+1]*.59+data[i+2]*.11)/255;
    const mix=.28+.72*rim;
    data[i]+=(155+100*light-data[i])*mix;
    data[i+1]+=(84+143*light-data[i+1])*mix;
    data[i+2]+=(26+116*light-data[i+2])*mix;
  }
  ctx.putImageData(pixels,0,0);
}
