import {paintGatePassage} from './camp-gate-passage.js';
import {formStrip,frameTime} from './camp-forms.js';
import {portraitBounds,portraitTilt,campHeroSize,campIdleBounds} from './camp-framing.js';
import {monsterForSpecies} from '../data/monster-roster.js';
import {drawAppearanceGlyph,tintGlyph} from './collection-art.js';
import {paintLoadingBackdrop,loadingBackdropColor} from './menu-scene.js';
import {campPortalLayout,createCampMagic} from './camp-magic.js';

// Each shot anchors the portrait ring to the same point on the desk.
const shots={home:0,choose:1,map:1};
const showsIdlePortrait=shot=>shot==='home'||shot==='choose'||shot==='map';
const mix=(from,to,t)=>from+(to-from)*t;
const reduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const ease=t=>t*t*(3-2*t);
const portraitLayerScale=1.6;

function animate(ms,draw,valid){
  const start=performance.now();
  return new Promise(resolve=>{
    let finished=false;
    function finish(ok){finished=true;clearTimeout(fallback);resolve(ok);}
    function frame(force=false){
      if(finished)return;
      if(!valid())return finish(false);
      const t=force||reduced()||document.hidden?1:Math.min(1,(performance.now()-start)/ms);
      draw(t);
      if(t===1)return finish(true);
      window.requestAnimationFrame(()=>frame());
    }
    const fallback=setTimeout(()=>frame(true),ms+100);
    frame();
  });
}

export function journeyScene(){
  const node=document.createElement('canvas'),actor=document.createElement('canvas');
  node.className='journey-scene';node.dataset.static='true';node.setAttribute('aria-hidden','true');
  node.dataset.journeyBackdrop='true';
  let desk=null,deskLoad=null,pose=shots.home,target='',identity='',word='',motion=0,presentation=0,leaving=false;
  let poster=null,posterLoad=null,magic=null,gatePage=null;
  let moving=false,blending=false,actorLayer=null,actorBounds;
  let idle=null,idleSheet=null,webFrame=0;
  function releaseIdle(){
    clearImage(idle?.image);
    shrink(idleSheet);shrink(idle?.layer);
    idle=idleSheet=null;
  }
  function prepareIdle(id,look,rank){
    const monster=monsterForSpecies(id);
    const catalog=monster?.id===4?{columns:20,count:40,frameMs:125}:monster?.id===16?{columns:30,count:120,frameMs:1000/(24*.8)}:null;
    if(idle&&idle.id===id&&idle.look===look&&idle.rank===rank)return;
    releaseIdle();
    if(!catalog && !(id===107 && rank))return;
    const state=idle={id,look,rank,frame:-1,...catalog};
    if(rank){
      Object.assign(state,{columns:8,count:8,frameMs:frameTime(rank)});
      formStrip(id,rank).then(strip=>{
        if(state!==idle)return;
        idleSheet=document.createElement('canvas');idleSheet.width=strip.width;idleSheet.height=strip.height;
        idleSheet.getContext('2d').drawImage(strip,0,0);state.bounds=portraitBounds(idleSheet,8,8);paint();
      }).catch(()=>{if(state===idle)idle=null;});
      return;
    }
    const image=state.image=new Image();
    image.onload=()=>{
      if(idle!==state)return;
      // Reuse the battle atlas, retaining only its front-facing strip here.
      const strip=document.createElement('canvas');
      strip.width=image.width;strip.height=image.height/8;
      strip.getContext('2d').drawImage(image,0,0,strip.width,strip.height,0,0,strip.width,strip.height);
      clearImage(image);state.image=null;
      idleSheet=look==='shiny'||look==='classic'?tintGlyph(strip,look):strip;
      state.bounds=campIdleBounds(id,idleSheet);
      paint();
    };
    image.onerror=()=>{if(idle===state)idle=null;};
    image.src='assets/glyphs/'+monster.file;
  }
  let backdropPath;
  function prepareDesk(shot){
    const path=shot==="home"?"camp-portal":"journey-desk";
    if(path!==backdropPath){clearImage(desk||deskLoad);desk=deskLoad=null;backdropPath=path;}
    if(desk||deskLoad)return;
    const image=deskLoad=new Image();
    image.onload=()=>{if(deskLoad===image){desk=image;deskLoad=null;paint();}};
    image.onerror=()=>{if(deskLoad===image)deskLoad=null;};
    image.src='assets/ui-paper/'+path+'.webp';
  }
  function preparePoster(){
    if(poster||posterLoad)return;
    const image=new Image();posterLoad=image;
    image.onload=()=>{if(posterLoad===image){poster=image;posterLoad=null;paint();}};
    image.onerror=()=>{if(posterLoad===image)posterLoad=null;};
    image.src='assets/ui-paper/loading-poster.webp';
  }
  function clearImage(image){
    if(!image)return;
    image.onload=image.onerror=null;
    image.src='';
  }
  function shrink(canvas){
    if(!canvas)return;
    if(canvas.width!==1)canvas.width=1;
    if(canvas.height!==1)canvas.height=1;
  }
  function releaseMenuArt(){
    clearImage(desk||deskLoad);desk=deskLoad=null;
    releaseIdle();
    shrink(actorLayer);shrink(actor);
    actorLayer=actorBounds=null;
    magic?.dispose();magic=null;
    identity=word='';
  }
  function releaseDetached(){
    if(!node.parentNode||node.isConnected)return;
    ++motion;++presentation;
    node.parentNode._journeyCamera=node.parentNode._journeyIdle=null;
    node.remove();
    releaseMenuArt();
    clearImage(poster||posterLoad);poster=posterLoad=node._loadingPoster=null;
    shrink(node);
  }
  function drawActor(ctx,cx,cy,size,frame){
    const floorY=cy+size*.30;
    ctx.save();ctx.translate(cx,floorY);ctx.scale(1,.50);
    ctx.beginPath();ctx.arc(0,0,size*.36,0,Math.PI*2);
    if(node.dataset.shot==='home'){
      ctx.fillStyle='rgba(55,24,83,.22)';ctx.fill();
    }else{ctx.lineWidth=size*.065;ctx.strokeStyle='rgba(216,246,228,.86)';ctx.stroke();}
    ctx.restore();
    const bounds=frame?idle.bounds:actorBounds;
    const pose=bounds.poses[frame?.index??0];
    const naturalScale=frame?.renderScale??1;
    const span=size*Math.min(naturalScale,.60/(bounds.width||1));
    // The front rim stays visible below the feet. The whole figure is centered
    // horizontally, including poses whose lowest stroke is off to one side.
    ctx.save();ctx.translate(cx-span*pose.centerX,floorY+size*.05-span*pose.bottom);ctx.rotate(portraitTilt);
    if(frame){
      const cell=idleSheet.width/idle.columns,tile=frame.index;
      ctx.drawImage(idleSheet,tile%idle.columns*cell,Math.floor(tile/idle.columns)*cell,cell,cell,
        -span/2,-span/2,span,span);
    }else ctx.drawImage(actor,-span/2,-span/2,span,span);
    ctx.restore();
  }
  function idleLayer(now){
    const frame={index:Math.floor(now/idle.frameMs)%idle.count};
    if(idle.frame!==frame.index){
      if(!idle.layer){
        idle.layer=document.createElement('canvas');
        idle.layer.width=idle.layer.height=Math.ceil(actor.width*portraitLayerScale);
      }
      const tile=idle.layer,ctx=tile.getContext('2d');
      ctx.clearRect(0,0,tile.width,tile.height);
      drawActor(ctx,tile.width/2,tile.height/2,actor.width,frame);
      idle.frame=frame.index;
    }
    return idle.layer;
  }
  function paint(){
    // A late portrait load or resize must not replace the camera during the gate animation.
    if(!node.isConnected||node.parentNode===gatePage)return;
    const w=Math.max(1,window.innerWidth),h=Math.max(1,window.innerHeight);
    const d=Math.min(2,window.devicePixelRatio||1),margin=window.nativeUI?96:0;
    // Center the portrait in the space between the header and the album (.journey-air).
    const compact=h<=680;
    const airHeight=compact?Math.max(66,h*.19):Math.min(w*.45,h*.274);
    const camp=node.dataset.shot==="home";
    const size=camp?campHeroSize(w,h):Math.min(w*.345,h*.21,airHeight/1.3);
    const portal=camp?campPortalLayout(w,h,window.entryViewport?.()):null;
    const cx=portal?.cx??w*.5,cy=camp?portal.floorY-size*.35:mix(h*.477,(compact?54:62)+airHeight/2,pose);
    const scale=camp?portal.scale:Math.max(w/390,(h+margin)/844)*mix(2.26,2.10,pose);
    const artW=camp?portal.width:390*scale,artH=camp?portal.height:844*scale;
    const x=camp?portal.x:cx-scale*mix(172,174,pose),y=camp?portal.y:cy-scale*370;
    const page=node.parentNode;
    page._journeyIdle=null;
    // The native compositor draws the poster across the physical viewport.
    // Only the web fallback needs a second full-screen canvas for it.
    if(window.nativeUI&&node.dataset.shot==='entry'){
      page._journeyCamera=null;node._loadingPoster=poster;
      shrink(node);window.invalidateUI?.();return;
    }
    const showIdle=word&&idleSheet&&showsIdlePortrait(node.dataset.shot)&&!reduced();
    if(window.nativeUI&&camp&&desk){
      if(word&&!showIdle&&!actorLayer){
        actorLayer=document.createElement('canvas');actorLayer.width=actorLayer.height=Math.ceil(actor.width*portraitLayerScale);
        drawActor(actorLayer.getContext('2d'),actorLayer.width/2,actorLayer.height/2,actor.width);
      }
      magic??=createCampMagic();page._journeyCamera=null;
      page._journeyIdle=now=>{
        const fx=magic.draw(now,reduced()||window.__zixingApp?.meta?.profile?.settings?.reduceFlashes);
        return {desk,x,y,width:artW,height:artH,cx,cy,size:size*portraitLayerScale,
          actor:showIdle?idleLayer(now):actorLayer,frame:showIdle?idle.frame:0,
          fx:{canvas:fx.canvas,frame:fx.frame,x:x+fx.crop.x*scale,y:y+fx.crop.y*scale,width:fx.crop.width*scale,height:fx.crop.height*scale}};
      };
      window.invalidateUI?.();return;
    }
    if(window.nativeUI&&showIdle&&!moving&&!blending&&desk){
      page._journeyCamera=null;
      const camera={desk,x,y,width:artW,height:artH,cx,cy,size:size*portraitLayerScale};
      let last;
      page._journeyIdle=now=>{
        const actor=idleLayer(now);
        if(!last||last.frame!==idle.frame)last={...camera,actor,frame:idle.frame};
        return last;
      };
      window.invalidateUI?.();
      return;
    }
    if(window.nativeUI&&(moving||blending)&&desk&&node.dataset.shot!=='entry'){
      if(word&&!showIdle&&!actorLayer){
        actorLayer=document.createElement('canvas');
        actorLayer.width=actorLayer.height=Math.ceil(actor.width*portraitLayerScale);
        drawActor(actorLayer.getContext('2d'),actorLayer.width/2,actorLayer.height/2,actor.width);
      }
      // The native compositor can move these two textures without repainting the album.
      const portrait=showIdle?idleLayer(performance.now()):word&&actorLayer;
      page._journeyCamera={desk,x,y,width:artW,height:artH,actor:portrait,
        frame:showIdle?idle.frame:undefined,cx,cy,size:size*portraitLayerScale};
      return;
    }
    page._journeyCamera=null;
    const pw=Math.round((w+2*margin)*d),ph=Math.round((h+2*margin)*d);
    if(node.width!==pw||node.height!==ph){node.width=pw;node.height=ph;}
    if(node.dataset.sceneMargin!==String(margin))node.dataset.sceneMargin=String(margin);
    const ctx=node.getContext('2d');
    ctx.setTransform(d,0,0,d,margin*d,margin*d);
    if(node.dataset.shot==='entry'){
      node._loadingPoster=poster;
      ctx.fillStyle=loadingBackdropColor;ctx.fillRect(-margin,-margin,w+2*margin,h+2*margin);
      paintLoadingBackdrop(ctx,w,h,poster);
      window.invalidateUI?.();return;
    }
    ctx.fillStyle='#E5E6D8';ctx.fillRect(-margin,-margin,w+2*margin,h+2*margin);
    if(desk?.width&&desk.complete!==false)ctx.drawImage(desk,x,y,artW,artH);
    if(camp&&desk){
      magic??=createCampMagic();const fx=magic.draw(performance.now(),reduced()||window.__zixingApp?.meta?.profile?.settings?.reduceFlashes);
      ctx.drawImage(fx.canvas,x+fx.crop.x*scale,y+fx.crop.y*scale,fx.crop.width*scale,fx.crop.height*scale);
    }
    if(showIdle){
      const layer=idleLayer(performance.now());
      const side=size*portraitLayerScale;
      ctx.drawImage(layer,cx-side/2,cy-side/2,side,side);
      if(!window.nativeUI&&!moving&&!webFrame)webFrame=window.requestAnimationFrame(()=>{webFrame=0;paint();});
    }else if(word)drawActor(ctx,cx,cy,size);
    if(camp&&!window.nativeUI&&!reduced()&&!webFrame)webFrame=window.requestAnimationFrame(()=>{webFrame=0;paint();});
    window.invalidateUI?.();
  }
  function moveTo(name,instant=false){
    if(!instant&&shots[target]===shots[name]){target=name;return;}
    const ticket=++motion,from=pose,to=shots[name];target=name;
    if(instant){moving=false;pose=to;return;}
    return animate(520,t=>{moving=t<1;pose=mix(from,to,ease(t));paint();},()=>ticket===motion&&node.isConnected);
  }
  function fade(page,from,to,ms){
    const ticket=++presentation,controls=Array.from(page.children).filter(el=>el!==node);
    return animate(ms,t=>{
      const value=from+(to-from)*ease(t);
      if(window.nativeUI){
        page._journeyFade=value===1?null:{scene:1,controls:value};
        // Once the camera arrives, fade ticks keep the idle animation playing.
        if(blending!==(t<1)||(!moving&&page._journeyCamera?.frame!=null)){blending=t<1;paint();}
      }else for(const el of controls)el.style.opacity=t===1&&to===1?'':String(value);
      if(!page._journeyCamera)window.invalidateUI?.();
    },()=>ticket===presentation&&node.parentNode===page&&page.isConnected);
  }
  async function travel(name,open){
    const page=node.parentNode;
    if(!page?.isConnected)return open();
    if(leaving)return;
    leaving=true;page.style.pointerEvents='none';
    const previous=page.dataset.page;
    try{
      const camera=name!=='entry'&&moveTo(name);
      const hidden=await fade(page,page._journeyFade?.controls??1,0,130);
      if(!hidden)return;
      // Building and laying out all the album cards mid-zoom can skip several frames.
      if(previous==='home'&&name==='choose'&&camera&&!await camera)return;
      if(node.parentNode===page&&page.isConnected&&page.dataset.page===previous)return open();
    }finally{
      leaving=false;
      if(page.isConnected&&page.dataset.page===previous){
        page.style.pointerEvents='';moveTo(previous);fade(page,0,1,140);
      }
    }
  }
  function mount(page,c,look,rank){
    const shot=page.classList.contains('zx-loading-screen')?'entry':page.dataset.page;
    const sameScene=node.parentNode===page,changed=shot!==node.dataset.shot;
    ++presentation;blending=false;
    page._journeyFade=null;
    page.classList.add('journey-prep');page.dataset.paperSurface='flat';
    if(!sameScene)page.insertBefore(node,page.firstChild);
    if(shot==='entry')releaseMenuArt();else prepareDesk(shot);
    const key=(c?.word||'')+'/'+(look||'');
    if(identity!==key){
      word=c?.word||'';
      if(word){
        drawAppearanceGlyph(actor,word,c.tone,look,true);
        actorBounds=portraitBounds(actor);
      }
      actorLayer=null;identity=key;
    }
    node.dataset.word=word;node.dataset.look=look||'normal';node.dataset.shot=shot;
    if(changed&&idle)idle.frame=-1;
    if(showsIdlePortrait(shot)&&c&&!reduced())prepareIdle(c.id,look,rank);
    if(shot==='map'||shot==='entry')preparePoster();
    if(shot==='entry'){++motion;moving=false;}
    else moveTo(shot,!sameScene);
    paint();
    if(sameScene&&changed&&shot!=='entry')fade(page,0,1,235);
  }
  window.addEventListener('resize',paint);
  async function enterGate(open){
    const page=node.parentNode;
    if(!page?.isConnected||page.dataset.page!=='home')return open();
    if(leaving)return;
    leaving=true;page.style.pointerEvents='none';
    const idleCamera=page._journeyIdle,controls=[...page.children].filter(el=>el!==node);
    const w=window.innerWidth,h=window.innerHeight,view=window.entryViewport?.()||{};
    const layout=campPortalLayout(w,h,view),size=campHeroSize(w,h);
    const calm=reduced()||window.__zixingApp?.meta?.profile?.settings?.reduceFlashes;
    const shot=!calm&&desk?document.createElement('canvas'):null;
    const x=-(view.x||0),y=-(view.y||0),width=view.width||w,height=view.height||h;
    const density=Math.min(1.5,window.devicePixelRatio||1);
    let ctx,frame=0;
    try{
      if(shot){
        gatePage=page;
        shot.width=Math.ceil(width*density);shot.height=Math.ceil(height*density);ctx=shot.getContext('2d');
        magic??=createCampMagic();
        if(window.nativeUI){
          page._journeyIdle=()=>({desk,x:layout.x,y:layout.y,width:layout.width,height:layout.height,
            fx:{canvas:shot,x,y,width,height,frame}});
        }else{
          Object.assign(shot.style,{position:'absolute',pointerEvents:'none',left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
          page.insertBefore(shot,node.nextSibling);
        }
        if(!actorLayer&&word){
          actorLayer=document.createElement('canvas');actorLayer.width=actorLayer.height=Math.ceil(actor.width*portraitLayerScale);
          drawActor(actorLayer.getContext('2d'),actorLayer.width/2,actorLayer.height/2,actor.width);
        }
      }
      const ok=await animate(shot?1180:140,t=>{
        if(shot){
          const now=performance.now();
          ctx.setTransform(density,0,0,density,-x*density,-y*density);
          paintGatePassage(ctx,layout,desk,magic,idleSheet?idleLayer(now):actorLayer,size,t,now);
          frame++;
        }
        const alpha=1-ease(Math.min(1,t*(shot?4:1)));
        if(window.nativeUI)page._journeyFade={scene:1,controls:alpha};
        else for(const control of controls)control.style.opacity=String(alpha);
        window.invalidateUI?.();
      },()=>page.isConnected&&node.parentNode===page&&page.dataset.page==='home');
      if(ok)return open();
    }finally{
      gatePage=null;leaving=false;page.style.pointerEvents='';page._journeyFade=null;
      for(const control of controls)control.style.opacity='';
      if(page.isConnected&&node.parentNode===page&&page.dataset.page==='home'){page._journeyIdle=idleCamera;paint();}
      if(shot){shot.remove();shrink(shot);}
    }
  }
  return {mount,travel,enterGate,releaseDetached};
}
