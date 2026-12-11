import {paint} from './paint.mjs';

// The heading, each card and the footer move independently. Pack their
// resting artwork into one texture; a reveal only changes the quads.
export function createDraftLayer(canvas){
  const ctx=canvas.getContext('2d');
  let tiles=[],washBox=null,upload=false;
  function prepare(layout,boxes,view,scale){
    const wrap=boxes[0].el,owners=new Map(),groups=new Map();
    for(const el of wrap.querySelectorAll('.exp-heading,.exp-sub,.exp-card,.exp-footer,.exp-purse'))groups.set(el,[]);
    washBox=null;
    for(const box of boxes){
      if(box.el===wrap.rewardReveal?.wash)washBox=box;
      const group=groups.get(box.el)||owners.get(box.el.parentNode);
      if(group){group.push(box);owners.set(box.el,group);}
    }
    tiles=[];
    let x=0,y=0,rowHeight=0,atlasWidth=0;
    const rowWidth=Math.ceil(view.width*scale);
    for(const [el,parts] of groups){
      if(!parts.length)continue;
      const root=parts[0];
      let left=root.x,top=root.y,right=left+root.w,bottom=top+root.h;
      for(const b of parts){
        left=Math.min(left,Math.max(b.x,b.clip.x));top=Math.min(top,Math.max(b.y,b.clip.y));
        right=Math.max(right,Math.min(b.x+b.w,b.clip.r));bottom=Math.max(bottom,Math.min(b.y+b.h,b.clip.b));
      }
      // Include the selected card's translated print and soft border.
      const pad=el.classList.contains('exp-card')?10:2;
      const px=Math.floor((left+view.x-pad)*scale),py=Math.floor((top+view.y-pad)*scale);
      const width=Math.ceil((right+view.x+pad)*scale)-px,height=Math.ceil((bottom+view.y+pad)*scale)-py;
      if(x&&x+width>rowWidth){x=0;y+=rowHeight;rowHeight=0;}
      const sourceRect={x,y,width,height};
      tiles.push({el,parts,sourceRect,x:px,y:py,width,height,
        cx:(root.x+root.w/2+view.x)*scale,cy:(root.y+root.h/2+view.y)*scale});
      x+=width;rowHeight=Math.max(rowHeight,height);atlasWidth=Math.max(atlasWidth,x);
    }
    if(canvas.width!==atlasWidth)canvas.width=Math.max(1,atlasWidth);
    if(canvas.height!==y+rowHeight)canvas.height=Math.max(1,y+rowHeight);
    for(const tile of tiles){
      const at=tile.sourceRect;
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.beginPath();ctx.rect(at.x,at.y,at.width,at.height);ctx.clip();
      paint({...layout,context:ctx},tile.parts,{...view,width:canvas.width/scale,height:canvas.height/scale,
        x:view.x+(at.x-tile.x)/scale,y:view.y+(at.y-tile.y)/scale},scale);
      ctx.restore();
    }
    upload=true;
  }
  function layers(reveal,viewScale,alpha){
    const result=[];
    if(washBox&&reveal){
      const b=washBox;
      // The wash spans the physical window, including safe-area gutters.
      result.push({canvas:reveal.wash._surface,slot:25,x:0,y:0,width:b.w*viewScale,height:b.h*viewScale,
        opacity:reveal.poses.get(reveal.wash)?.opacity??0,changed:upload});
    }
    for(const tile of tiles){
      const pose=reveal?.poses.get(tile.el);
      const zoom=pose?.zoom??1,opacity=pose?.opacity??1;
      result.push({canvas,slot:4,sourceRect:tile.sourceRect,changed:upload,opacity:opacity*alpha,
        x:tile.cx+(tile.x-tile.cx)*zoom,y:tile.cy+(tile.y-tile.cy)*zoom+((pose?.dy??0)+8*(1-alpha))*viewScale,
        width:tile.width*zoom,height:tile.height*zoom});
      upload=false;
    }
    return result;
  }
  return {prepare,layers};
}
