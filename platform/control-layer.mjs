import {paint} from './paint.mjs';
import {footHealthPixels} from './foot-health.mjs';
export const heroCutInSlot=29;

// A fixed HUD group owns its layout and pixels. Text, skill levels and button
// state changes rebuild only this subtree and upload only this small texture.
export function createHUDLayer(makeCanvas,id,slot){
  let canvas,context,root,parts=[],bounds=null,dirty=true,layoutDirty=false;
  const owns=el=>!!el?.closest?.('[data-ui-layer="'+id+'"]');
  function refreshParts(layout){
    parts=layout.refreshSubtree(root.el,parts);
    root=parts[0];bounds=null;layoutDirty=false;
  }
  return {
    id,owns,
    invalidate(){dirty=layoutDirty=true;},
    invalidatePixels(){dirty=true;},
    refreshIfDirty(layout){
      // refreshSubtree replaces entries in the shared list. Remove expired
      // children before that list is partitioned for a pixel-only repaint.
      if(layoutDirty&&root&&root.el.isConnected&&layout.box(root.el)===root)refreshParts(layout);
    },
    capture(boxes){
      root=boxes.find(b=>b.el.dataset?.uiLayer===id);
      parts=boxes;bounds=null;layoutDirty=false;dirty=true;
    },
    draw(layout,view,scale,enabled){
      if(!enabled||!root||!root.el.isConnected||root.opacity<=0)return null;
      if(layoutDirty)refreshParts(layout);
      // Zero-sized overlay anchors must not enlarge their children's texture.
      // Layout/mutations invalidate bounds. Stable frames reuse the same
      // rectangle without allocating five arrays for each HUD tile.
      if(!bounds){
        let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
        for(const b of parts)if(b.opacity>0&&b.w>0&&b.h>0){
          left=Math.min(left,b.x);top=Math.min(top,b.y);
          right=Math.max(right,b.x+b.w);bottom=Math.max(bottom,b.y+b.h);
        }
        if(left===Infinity)return null;
        bounds={left,top,right,bottom};
      }
      const pad=4,{left,top,right,bottom}=bounds;
      const x=Math.floor((left+view.x-pad)*scale),y=Math.floor((top+view.y-pad)*scale);
      const width=Math.ceil((right-left+pad*2)*scale),height=Math.ceil((bottom-top+pad*2)*scale);
      if(!canvas){canvas=makeCanvas();context=canvas.getContext('2d');}
      const changed=dirty||canvas.width!==width||canvas.height!==height;
      if(changed){
        if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
        paint({...layout,context},parts,{width:width/scale,height:height/scale,x:view.x-x/scale,y:view.y-y/scale},scale);dirty=false;
      }
      return {canvas,x,y,width,height,changed,slot};
    },
    get canvas(){return canvas;},
  };
}

export function createArrivalLayer(){
  let parts=[],anchor,box,canvas,dirty=false;
  function capture(boxes){
    parts=boxes;anchor=boxes.find(b=>b.el.dataset?.uiLayer==='arrival-slot');
    box=boxes.find(b=>b.el.arrivalFrame);dirty=false;
    if(!box)canvas=null;
  }
  function refreshIfDirty(layout){
    if(dirty&&anchor?.el.isConnected&&layout.box(anchor.el)===anchor)capture(layout.refreshSubtree(anchor.el,parts));
  }
  return {
    id:'boss-arrival',invalidate(){dirty=true;},capture,refreshIfDirty,
    draw(layout,view,scale,enabled,now){
      if(!enabled)return null;
      refreshIfDirty(layout);
      if(!box?.el.isConnected||!box.w||!box.h||!box.opacity)return null;
      const frame=box.el.arrivalFrame(now),visible=frame.visible;
      if(visible<=0||frame.opacity<=0)return null;
      const next=frame.canvas||box.el._surface,changed=!frame.hero&&(frame.changed||canvas!==next);
      canvas=next;
      return {canvas,slot:frame.hero?heroCutInSlot:28,hero:frame.hero,changed,opacity:box.opacity*frame.opacity,
        x:(box.x+view.x)*scale,y:(box.y+view.y)*scale,width:box.w*scale*visible,height:box.h*scale,
        sourceRect:visible<1?{x:canvas.width*(1-visible),y:0,width:canvas.width*visible,height:canvas.height}:null};
    },
    get canvas(){return canvas;},
  };
}

// A frequently changing canvas (the minimap) gets a small independent texture.
export function createCanvasLayer(makeCanvas,id,{slot=1,movable=false,foreground=null,uploadPixels=false}={}){
  let canvas,context,box,parts=[],bounds,originX=0,originY=0,dirty=true,foregroundDirty=false;
  let healthState,pixels;
  const owns=el=>el?.dataset?.uiLayer===id||!!(foreground&&el?.closest?.('[data-ui-layer="'+foreground+'"]'));
  return {
    id,owns,
    invalidate(){dirty=true;},
    invalidateForeground(){foregroundDirty=dirty=true;},
    capture(boxes){
      const previous=box;
      box=boxes.find(b=>b.el.dataset?.uiLayer===id&&b.opacity>0&&b.w>0);
      if(movable){
        // A paint-only refresh may reuse a layout box after the player moved.
        if(box&&box!==previous){
          const [x,y]=offset(box.s.transform);
          originX=box.x-x;originY=box.y-y;
          // Layout can move the same canvas. Its pixels change on data-frame.
          if(box.el!==previous?.el)dirty=true;
        }
        return;
      }
      // A label overlapping the animated canvas must stay in front of it.
      // Cache both in this small tile, preserving their original paint order.
      const front=foreground?boxes.filter(b=>b.el.dataset?.uiLayer!==id&&owns(b.el.nodeType===1?b.el:b.el.parentElement)):[];
      parts=[];bounds=null;foregroundDirty=false;
      if(box){
        parts=[box,...front];
        const left=Math.min(...parts.map(b=>b.x)),top=Math.min(...parts.map(b=>b.y));
        bounds={x:left-box.x,y:top-box.y,w:Math.max(...parts.map(b=>b.x+b.w))-left,h:Math.max(...parts.map(b=>b.y+b.h))-top};
      }
      dirty=true;
    },
    draw(layout,view,scale,enabled){
      if(!enabled||!box||!box.el.isConnected||box.el.hidden)return null;
      if(foregroundDirty&&parts[1]){
        // The level badge has fixed bounds. Recenter its glyphs even at 9 → 10.
        parts=[box,...layout.refreshSubtree(parts[1].el,parts.slice(1))];foregroundDirty=false;
      }
      if(movable){
        const [dx,dy]=translation(box.el);box.x=originX+dx;box.y=originY+dy;
        // Upload the HP canvas itself. Painting through the screen clip would
        // cache an empty bar if HP changed while the player was off camera.
        const nextHealth=uploadPixels?box.el._footHealth:null;
        const changed=dirty||canvas!==box.el._surface||healthState!==nextHealth;
        canvas=box.el._surface;dirty=false;
        if(nextHealth&&changed)pixels=footHealthPixels(canvas.width,canvas.height,nextHealth,pixels);
        healthState=nextHealth;
        return {canvas,x:Math.round((box.x+view.x)*scale),y:Math.round((box.y+view.y)*scale),
          width:Math.round(box.w*scale),height:Math.round(box.h*scale),opacity:box.opacity,uploadPixels,pixels:nextHealth?pixels:null,changed,slot};
      }
      const pad=4,x=Math.floor((box.x+bounds.x+view.x-pad)*scale),y=Math.floor((box.y+bounds.y+view.y-pad)*scale);
      const width=Math.ceil((bounds.w+pad*2)*scale),height=Math.ceil((bounds.h+pad*2)*scale);
      if(!canvas){canvas=makeCanvas();context=canvas.getContext('2d');}
      const changed=dirty||canvas.width!==width||canvas.height!==height;
      if(changed){
        if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;
        paint({...layout,context},parts,{width:width/scale,height:height/scale,x:view.x-x/scale,y:view.y-y/scale},scale);dirty=false;
      }
      return {canvas,x,y,width,height,changed,slot};
    },
    get canvas(){return canvas;},
  };
}

const offset=transform=>{
  const values=/translate\(\s*([-\d.e+]+)px\s*,\s*([-\d.e+]+)px\s*\)/i.exec(transform||'');
  return values?[Number(values[1]),Number(values[2])]:[0,0];
};
const translation=el=>offset(el?.style.transform);
// Keep the base and thumb in separate textures. An ordinary drag only moves
// their viewports. Clip the cached textures at the safe-area edge on the GPU.
function stickPart(makeCanvas,slot){
  const sourceRect={x:0,y:0,width:0,height:0};
  const tile={slot,canvas:null,sourceRect};
  let context,lastScale,lastWidth,lastHeight;
  return {
    tile,
    draw(layout,box,view,scale,dirty){
      const pad=4,width=Math.ceil((box.w+pad*2)*scale),height=Math.ceil((box.h+pad*2)*scale);
      const left=box.x-pad,top=box.y-pad;
      tile.changed=dirty||scale!==lastScale||box.w!==lastWidth||box.h!==lastHeight;
      if(tile.changed){
        if(!tile.canvas){tile.canvas=makeCanvas();context=tile.canvas.getContext('2d');}
        if(tile.canvas.width!==width)tile.canvas.width=width;
        if(tile.canvas.height!==height)tile.canvas.height=height;
        const clip={x:0,y:0,r:width/scale,b:height/scale};
        paint({...layout,context},[{...box,x:pad,y:pad,clip,opacity:1}],
          {width:width/scale,height:height/scale,x:0,y:0},scale);
        lastScale=scale;lastWidth=box.w;lastHeight=box.h;
      }
      sourceRect.x=Math.max(0,(box.clip.x-left)*scale);
      sourceRect.y=Math.max(0,(box.clip.y-top)*scale);
      const right=Math.min(width,(box.clip.r-left)*scale);
      const bottom=Math.min(height,(box.clip.b-top)*scale);
      sourceRect.width=tile.width=Math.max(0,right-sourceRect.x);
      sourceRect.height=tile.height=Math.max(0,bottom-sourceRect.y);
      tile.x=(left+view.x)*scale+sourceRect.x;
      tile.y=(top+view.y)*scale+sourceRect.y;
    },
  };
}

export function createControlLayer(makeCanvas){
  const basePart=stickPart(makeCanvas,0),knobPart=stickPart(makeCanvas,31);
  const layers=[basePart.tile,knobPart.tile],hidden=[];
  let base,knob,dirty=true;
  return {
    owns(el){return !!el?.closest?.('[data-ui-layer="stick"]');},
    capture(boxes){
      const next=boxes.find(b=>b.el.dataset?.uiLayer==='stick'&&b.w>0);
      dirty ||= next!==base;
      base=next;
      knob=base&&boxes.find(b=>b.el===base.el.firstElementChild);
    },
    draw(layout,view,scale,enabled){
      if(!enabled||!knob||!base.el.isConnected||!base.el.classList.contains('on'))return hidden;
      base.x=(parseFloat(base.el.style.left)||0)-base.w/2;
      base.y=(parseFloat(base.el.style.top)||0)-base.h/2;
      const [dx,dy]=translation(knob.el);
      knob.x=base.x+(base.w-knob.w)/2+dx;
      knob.y=base.y+(base.h-knob.h)/2+dy;
      basePart.draw(layout,base,view,scale,dirty);
      knobPart.draw(layout,knob,view,scale,dirty);
      dirty=false;
      return layers;
    },
    get canvas(){return basePart.tile.canvas;},
    get knobCanvas(){return knobPart.tile.canvas;},
  };
}
