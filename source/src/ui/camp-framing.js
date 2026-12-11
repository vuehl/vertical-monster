export const portraitTilt=0;
export const campHeroSize=(width,height)=>Math.min(width*.40,height*.21)*1.1;
export const shopFloorRatio=.54;
// The oni form strip draws the battle sprite inside each cell at this scale and baseline.
export const oniFormScale=.77,oniFormBaseline=.91;
const shopStripWidths=new WeakMap();
export function shopBillboardRatio(id,move,strip){
  if(id===107){
    const viewWidth=move===49003?29:move?25:24;
    return .18*24/viewWidth;
  }
  if(!shopStripWidths.has(strip)){
    const frames=strip.width/strip.height;
    shopStripWidths.set(strip,portraitBounds(strip,frames,frames).width||1);
  }
  return .14/shopStripWidths.get(strip);
}
const idleBounds=new Map();
export function campIdleBounds(id,image){
  if(!idleBounds.has(id)){
    const spirit=id===4;
    idleBounds.set(id,portraitBounds(image,spirit?20:30,spirit?40:120));
  }
  return idleBounds.get(id);
}
// Measure the upright silhouette so asymmetric strokes and transparent atlas
// margins do not pull the standing figure to one side of its ground ring.
export function portraitBounds(image,columns=1,count=1){
  const span=80,cell=116,sourceCell=image.width/columns,sample=document.createElement('canvas');
  sample.width=columns*cell;sample.height=Math.ceil(count/columns)*cell;
  const ctx=sample.getContext('2d');
  for(let tile=0;tile<count;tile++){
    const col=tile%columns,row=Math.floor(tile/columns);
    ctx.save();ctx.translate((col+.5)*cell,(row+.5)*cell);ctx.rotate(portraitTilt);
    ctx.drawImage(image,col*sourceCell,row*sourceCell,sourceCell,sourceCell,-span/2,-span/2,span,span);
    ctx.restore();
  }
  const pixels=ctx.getImageData(0,0,sample.width,sample.height).data;
  const poses=Array.from({length:count},(_,tile)=>{
    const left=tile%columns*cell,top=Math.floor(tile/columns)*cell;
    let bottom=-1,minX=cell,maxX=-1;
    for(let y=0;y<cell;y++){
      for(let x=0;x<cell;x++){
        if(pixels[((top+y)*sample.width+left+x)*4+3]<64)continue;
        bottom=y;
        minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      }
    }
    return bottom<0?{centerX:0,bottom:.5,width:0}:{
      centerX:((minX+maxX+1)/2-cell/2)/span,bottom:(bottom+1-cell/2)/span,width:(maxX-minX+1)/span,
    };
  });
  // One fit for the entire idle cycle preserves the size of the animated sprite.
  return {poses,width:Math.max(...poses.map(pose=>pose.width))};
}
