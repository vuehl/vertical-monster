import {vitaminKindLimit} from '../source/src/data/item-rules.js';

// The capsule's own rectangle is already a valid system-overlay row. The
// general safe-area top must not push the stage label down out of that row.
export function gameViewport(info,menu){
  const width=info.windowWidth,height=info.windowHeight,screenTop=info.screenTop||0;
  const statusBarBottom=Math.max(0,(info.statusBarHeight||0)-screenTop);
  let left=0,top=statusBarBottom<height/2?statusBarBottom:0,right=width,bottom=height;
  const safe=info.safeArea;
  if(safe){
    const x=Math.max(0,safe.left),y=Math.max(0,safe.top-screenTop);
    const r=Math.min(width,safe.right),b=Math.min(height,safe.bottom-screenTop);
    if(r-x>width/2&&b-y>height/2){left=x;top=Math.max(top,y);right=r;bottom=b;}
  }
  const pad=width<=350?10:12;
  let hudTop={x:pad,y:top+8,w:right-left-pad*2,h:26};
  if(menu&&menu.right>menu.left&&menu.right<=width+1&&menu.bottom>menu.top&&menu.bottom-screenTop<height/2){
    top=Math.max(top,menu.bottom-screenTop+4);
    const available=menu.left-left-pad-44;
    hudTop=available>=120
      ?{x:pad,y:Math.max(0,menu.top-screenTop+(menu.bottom-menu.top-26)/2),w:available,h:26}
      :{x:pad,y:top+8,w:right-left-pad*2,h:26};
  }
  hudTop.y-=top;
  // Follow the capsule caption itself; a second safe-area inset adds an
  // unwanted blank row between the caption and the portrait/map.
  const stack={x:pad,y:hudTop.y+hudTop.h+3,w:right-left-pad*2,h:156};
  stack.h=Math.max(stack.h,bottom-top-stack.y);
  const profileWidth=Math.min(187,hudTop.w),profileHeight=40*profileWidth/187;
  // The portrait and both text/icon rows share one vertical midpoint.
  const scale=profileHeight/40,firstRowCenter=9*scale,slotSize=21;
  const railX=pad+44*scale,railW=vitaminKindLimit*slotSize+(vitaminKindLimit-1)*2;
  const railOffset=profileHeight-firstRowCenter-slotSize/2;
  const systemBottom=hudTop.y+hudTop.h+4;
  const profileY=Math.max(-top,hudTop.y+hudTop.h/2-firstRowCenter,
    railX+railW>hudTop.x+hudTop.w?systemBottom-railOffset:-top);
  const profile={x:pad,y:profileY,w:profileWidth,h:profileHeight,fill:true};
  const loadoutY=profileY+railOffset,clockY=loadoutY+24,buttonY=clockY-3;
  const hint={x:stack.x+4,y:stack.y+144,w:Math.min(292,stack.w-52),h:100};
  const gameScreen={x:-left,y:-top,w:width,h:height,fill:true};
  return {w:right-left,h:bottom-top,x:left,y:top,width,height,dpr:info.pixelRatio||1,
    regions:{'challenge-stack':{...stack,y:loadoutY,h:bottom-top-loadoutY,fill:true},
      'challenge-profile':profile,
      'challenge-loadout':{x:railX,y:loadoutY,w:railW,h:21,fill:true},
      'challenge-bag':{x:pad-3,y:buttonY,w:44,h:44,fill:true},
      'challenge-pause':{x:right-left-pad-44,y:Math.max(8,buttonY),w:44,h:44,fill:true},
      'challenge-stage':{x:(width-152)/2-left,y:clockY+30,w:152,h:18,fill:true},
      'challenge-clock':{x:(width-112)/2-left,y:clockY,w:112,h:36,fill:true},'hud-top':hudTop,'hud-stack':stack,'hud-hint':hint,'game-screen':gameScreen,'capture-stage':{...gameScreen,full:true}}};
}
