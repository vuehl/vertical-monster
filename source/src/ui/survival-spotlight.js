import {dismissSurvivalGuide} from '../combat/fortress-gates.js';

function focusBounds(run,target,w,h){
  if(target.kind==='petEgg'){
    const p=run.ui.project(run,target.x,0,target.z);
    // The marker centers the egg 20 CSS pixels above its ground projection.
    return {x:Math.round(p.x)-35,y:Math.round(p.y)-55,w:70,h:70,r:17};
  }
  const gate=target.kind==='portal';
  const point=(dx,dy,dz)=>run.ui.project(run,target.x+dx,target.y+dy,target.z+dz);
  const top=gate?point(-5.6,7.5,-5.3):point(-3,5.65,-1.2);
  const bottom=gate?point(5.6,.02,11):point(3,0,2.72);
  const left=Math.max(6,Math.floor(Math.min(top.x,bottom.x)-9));
  const right=Math.min(w-6,Math.ceil(Math.max(top.x,bottom.x)+9));
  const y=Math.max(8,Math.floor(top.y-9)),end=Math.min(h-8,Math.ceil(bottom.y+8));
  if(right<=left || end<=y)return null;
  return {x:left,y,w:right-left,h:end-y,r:Math.min(17,(right-left)/2,(end-y)/2)};
}

const captions={
  portal:'请沿着黄色箭头进入传送门',
  recovery:'回满生命、护盾和大招',
  petEgg:'轻点孵化金蛋，查看宠物属性',
};

function paintMask(canvas,w,h,dpr,b,kind){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width/w,canvas.height/h);
  ctx.fillStyle='rgba(14,21,32,.43)';ctx.fillRect(0,0,w,h);
  // Feather the edge into the scenery and leave the whole target undimmed.
  for(const [pad,alpha] of [[5,.30],[3,.17],[1,.07],[0,0]]){
    ctx.save();ctx.beginPath();
    ctx.roundRect(b.x-pad,b.y-pad,b.w+pad*2,b.h+pad*2,b.r+pad);
    ctx.clip();ctx.clearRect(0,0,w,h);
    if(alpha){ctx.fillStyle='rgba(14,21,32,'+alpha+')';ctx.fillRect(0,0,w,h);}
    ctx.restore();
  }
  ctx.beginPath();ctx.roundRect(b.x-.5,b.y-.5,b.w+1,b.h+1,b.r+.5);
  ctx.strokeStyle='rgba(255,244,209,.57)';ctx.lineWidth=1;ctx.stroke();
  const font=w<350?13:14;
  ctx.font='500 '+font+'px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const label=captions[kind],half=ctx.measureText(label).width/2+7;
  const x=Math.max(half,Math.min(w-half,b.x+b.w/2));
  const y=b.y+b.h+32<h-8?b.y+b.h+25:b.y-22;
  ctx.fillStyle='#fffbeb';ctx.shadowColor='rgba(9,16,25,.92)';
  ctx.shadowBlur=4;ctx.shadowOffsetY=1;ctx.fillText(label,x,y);
}

const arrowW=30,arrowH=24;
function paintArrow(canvas){
  canvas.width=arrowW*2;canvas.height=arrowH*2;
  const ctx=canvas.getContext('2d');ctx.scale(2,2);
  ctx.beginPath();ctx.moveTo(4,5);ctx.quadraticCurveTo(4,3,6,4);
  ctx.lineTo(15,8);ctx.lineTo(24,4);ctx.quadraticCurveTo(26,3,26,5);
  ctx.lineTo(26,9);ctx.quadraticCurveTo(26,10,25,11);
  ctx.lineTo(16.5,19);ctx.quadraticCurveTo(15,20.5,13.5,19);
  ctx.lineTo(5,11);ctx.quadraticCurveTo(4,10,4,9);ctx.closePath();
  ctx.fillStyle='#ffe38a';ctx.shadowBlur=3;ctx.shadowColor='#372a16';ctx.shadowOffsetY=1;ctx.fill();
}

export function createSurvivalSpotlight(run,root){
  const mask=document.createElement('canvas'),arrow=document.createElement('canvas');
  const native=!!window.nativeUI,pressed=new Map();
  let target=null,bounds=null,signature='',dirty=false,arrowDirty=true;
  let panel,button,started=0;
  const current=()=>run.ui.survivalGuideTarget();
  function activate(){
    if(!target || current()!==target)return;
    pressed.clear();
    dismissSurvivalGuide(run,target);
    sync(current());
  }
  function pointer(kind,id,x,y){
    if(!target || current()!==target){pressed.clear();return;}
    if(kind==='down'){
      pressed.set(id,{target,x,y});
      return;
    }
    const start=pressed.get(id);
    if(!start)return;
    if(start.target!==target || Math.hypot(start.x-x,start.y-y)>15 || kind==='cancel'){
      pressed.delete(id);return;
    }
    if(kind==='up')activate();
  }
  if(!native){
    panel=document.createElement('div');panel.className='zx-survival-spotlight';
    panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
    button=document.createElement('button');button.type='button';
    button.setAttribute('aria-label','收起提示');
    mask.setAttribute('aria-hidden','true');arrow.setAttribute('aria-hidden','true');
    panel.append(mask,arrow,button);
    for(const kind of ['down','move','cancel','up'])panel.addEventListener('pointer'+kind,event=>{
      event.stopPropagation();event.preventDefault();
      if(kind==='down')panel.setPointerCapture?.(event.pointerId);
      pointer(kind,event.pointerId,event.clientX,event.clientY);
    });
    panel.addEventListener('keydown',event=>{
      event.preventDefault();event.stopPropagation();
      if(['Enter',' ','Escape'].includes(event.key)&&!event.repeat)activate();
    });
    button.onclick=event=>{if(event.detail===0)activate();};
  }
  function arrowFrame(now){
    const still=run.meta.profile.settings.reduceFlashes || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const breath=still ? .5 : (1-Math.cos((now-started)*Math.PI/1050))/2;
    return {x:bounds.x+(bounds.w-arrowW)/2,y:bounds.y-arrowH-5+breath*3,opacity:.78+.22*breath};
  }
  function sync(next){
    if(!next){
      if(target){
        pressed.clear();panel?.remove();signature='';target=null;bounds=null;
        mask.width=mask.height=1;
      }
      return;
    }
    const w=window.innerWidth,h=window.innerHeight,view=native?window.entryViewport():null;
    const width=view?.width??w,height=view?.height??h,ox=view?.x??0,oy=view?.y??0;
    run.r.camera.updateMatrixWorld();
    const b=focusBounds(run,next,w,h);
    if(!b){sync(null);return;}
    const changedTarget=target!==next;
    if(changedTarget){
      pressed.clear();run.ui.touch?.letGo();run.input.pressed.clear();
      target=next;started=performance.now();
      if(!native){root.append(panel);button.focus({preventScroll:true});}
    }
    const dpr=Math.min(2,window.uiPixelRatio||window.devicePixelRatio||1);
    const key=[width,height,ox,oy,dpr,b.x,b.y,b.w,b.h].join('/');
    if(changedTarget || signature!==key){
      signature=key;bounds=b;dirty=true;
      paintMask(mask,width,height,dpr,{...b,x:b.x+ox,y:b.y+oy},next.kind);
      if(next.kind!=='portal'){paintArrow(arrow);arrowDirty=true;}
      if(!native){
        panel.setAttribute('aria-label',captions[next.kind]);
        Object.assign(button.style,{left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px',borderRadius:b.r+'px'});
        arrow.hidden=next.kind==='portal';
      }
    }
    if(!native && next.kind!=='portal'){
      const a=arrowFrame(performance.now());
      arrow.style.transform='translate('+a.x+'px,'+a.y+'px)';arrow.style.opacity=String(a.opacity);
    }
  }
  return {
    sync,cancel:()=>pressed.clear(),
    touches(kind,changed,live){
      if(changed.length){
        for(const t of changed)pointer(kind,t.identifier??0,t.clientX,t.clientY);
      }else if(kind==='up'){
        // Some devices only supply the fingers still down. Accept a single
        // stationary press which has actually disappeared from that snapshot.
        if(pressed.size===1 && live){
          const [id,start]=pressed.entries().next().value;
          if(!live.some(t=>(t.identifier??0)===id))pointer('up',id,start.x,start.y);
        }else pressed.clear();
      }else if(kind==='cancel')pressed.clear();
      else for(const t of live??[])pointer(kind,t.identifier??0,t.clientX,t.clientY);
    },
    get target(){return target;},get bounds(){return bounds;},
    layers(view,scale,now){
      if(!target || current()!==target)return [];
      const tile=(canvas,x,y,w,h,slot,changed,opacity=1)=>({canvas:canvas._surface,
        x:(view.x+x)*scale,y:(view.y+y)*scale,width:w*scale,height:h*scale,slot,changed,opacity});
      const layers=[tile(mask,-view.x,-view.y,view.width,view.height,25,dirty)];dirty=false;
      if(target.kind!=='portal'){
        const a=arrowFrame(now);layers.push(tile(arrow,a.x,a.y,arrowW,arrowH,26,arrowDirty,a.opacity));arrowDirty=false;
      }
      return layers;
    }
  };
}
