import {campSheet,label} from './camp-pages.js';
import {chapterClearEmblem} from './result-emblem.js';

const cues={
  promote:{title:'进阶成功',duration:2200},
  recruit:{title:'新角色加入',duration:1400,color:'#ffd591',glow:'194,131,76'}
};
const tau=Math.PI*2;
function gleam(c,x,y,r){
  c.beginPath();c.moveTo(x,y-r);c.quadraticCurveTo(x+r*.12,y-r*.14,x+r*.8,y);
  c.quadraticCurveTo(x+r*.12,y+r*.14,x,y+r);c.quadraticCurveTo(x-r*.12,y+r*.14,x-r*.8,y);
  c.quadraticCurveTo(x-r*.12,y-r*.14,x,y-r);c.fill();
}
// The award is already committed before this transient layer is added.
// Removing the layer simply exposes the original receipt or choice cards.
export function playMilestone(host,kind,{portrait,name,render,onDone}={}){
  const cue=cues[kind];if(!cue||!host?.isConnected)return;
  const quiet=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const bounds=window.entryViewport?.(),w=360,h=w*(bounds?.height||window.innerHeight)/(bounds?.width||window.innerWidth);
  const layer=document.createElement('button');
  layer.type='button';layer.className='milestone-splash';layer.dataset.feedback=kind;layer.dataset.uiRegion='game-screen';layer.dataset.paperSurface='flat';
  layer.setAttribute('aria-label',cue.title+'，轻触继续');
  Object.assign(layer.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',minHeight:'0',margin:'0',padding:'0',
    border:'0',borderRadius:'0',display:'block',background:'transparent',zIndex:'45'});
  const cv=document.createElement('canvas');cv.width=720;cv.height=Math.round(h*2);cv.dataset.static='true';cv.dataset.uiRegion='game-screen';
  Object.assign(cv.style,{width:'100%',height:'100%',display:'block',pointerEvents:'none'});layer.append(cv);host.append(layer);
  const c=cv.getContext('2d'),start=performance.now(),duration=quiet?460:cue.duration;
  const exit=()=>{if(!layer.isConnected)return;layer.remove();window.invalidateUI?.();onDone?.();};
  layer.addEventListener('click',exit);
  function frame(){
    if(!layer.isConnected)return;
    const elapsed=performance.now()-start,t=Math.min(1,elapsed/duration);
    if(t>=1){exit();return;}
    if(render){
      c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,w,h);
      render(c,w,h,quiet?1.45:elapsed/1000);
      window.invalidateUI?.();window.requestAnimationFrame(frame);return;
    }
    const pop=quiet?1:Math.min(1,t/.28),exitAlpha=Math.min(1,(1-t)/.18),cx=w/2,cy=h*.46;
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,w,h);c.save();c.globalAlpha=exitAlpha;
    c.fillStyle='#281c30';c.fillRect(0,0,w,h);
    const glow=c.createRadialGradient(cx,cy,0,cx,cy,215);glow.addColorStop(0,'rgba('+cue.glow+',.75)');
    glow.addColorStop(.65,'rgba('+cue.glow+',.20)');glow.addColorStop(1,'rgba('+cue.glow+',0)');c.fillStyle=glow;c.fillRect(0,0,w,h);
    if(!quiet){
      c.save();c.translate(cx,cy);c.rotate(t*.22);
      const rays=c.createRadialGradient(0,0,14,0,0,220);
      rays.addColorStop(0,'rgba('+cue.glow+',.34)');rays.addColorStop(1,'rgba('+cue.glow+',0)');c.fillStyle=rays;
      for(let i=0;i<12;i++){c.rotate(tau/12);c.beginPath();c.moveTo(0,0);c.lineTo(220,-7);c.lineTo(216,8);c.closePath();c.fill();}c.restore();
      c.save();c.globalAlpha*=Math.max(0,1-t/.76)*.65;c.strokeStyle=cue.color;c.lineWidth=2.5;
      c.beginPath();c.arc(cx,cy,32+156*(1-Math.pow(1-Math.min(1,t/.76),2)),0,tau);c.stroke();c.restore();
      c.fillStyle=cue.color;
      for(let i=0;i<28;i++){
        const a=i*2.39996,r=(.35+Math.min(1,t*1.7))*(42+(i*41)%98);
        const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r-t*21;
        gleam(c,x,y,(2+i%4)*Math.min(1,pop*2));
      }
    }
    c.save();c.translate(cx,cy);const scale=.8+.2*pop+.09*Math.sin(pop*Math.PI);c.scale(scale,scale);
    if(portrait)portrait(c,0,0,116);
    label(c,cue.title,0,portrait?-86:0,30,cue.color);
    if(name)label(c,name,0,80,20,'#fff3d6');
    c.restore();c.restore();window.invalidateUI?.();window.requestAnimationFrame(frame);
  }
  frame();
}


const progress=(time,start,length)=>Math.max(0,Math.min(1,(time-start)/length));
const ease=t=>t*t*(3-2*t);

// Screen-space art follows the settlement stamp's measured bounds during the handoff.
export function chapterVictory(host,calm,emblem=chapterClearEmblem){
  const cover=document.createElement('button'),canvas=document.createElement('canvas');
  cover.type='button';cover.dataset.feedback='chapter';cover.dataset.paperSurface='flat';
  cover.setAttribute('aria-label','跳过'+emblem.title+'演出');
  Object.assign(cover.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',minHeight:'0',padding:'0',margin:'0',border:'0',background:'transparent',zIndex:'45'});
  cover.dataset.uiRegion=canvas.dataset.uiRegion='game-screen';
  Object.assign(canvas.style,{display:'block',width:'100%',height:'100%',pointerEvents:'none'});
  canvas.dataset.static='true';cover.append(canvas);host.append(cover);
  const ctx=canvas.getContext('2d'),quiet=calm||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const started=performance.now(),hold=quiet?100:920,landing=quiet?230:1180;
  let stamp,pieces=[],readyAt,skip=false,finished=false,art;
  const load=()=>{art=campSheet(emblem.src,load);};load();
  function finish(){
    finished=true;cover.remove();
    if(stamp)stamp.style.opacity='';
    for(const el of pieces){el.style.opacity='';el.style.transform='';}
    window.refreshRewardLayout?.(host);
  }
  cover.addEventListener('click',()=>{skip=true;if(stamp)finish();});
  function frame(){
    if(!cover.isConnected)return;
    const bounds=cover.getBoundingClientRect(),dest=stamp?.getBoundingClientRect();
    if(bounds.width&&bounds.height){
      const w=360,h=w*bounds.height/bounds.width,ratio=w/bounds.width,now=performance.now();
      if(canvas.width!==720||canvas.height!==Math.round(h*2)){canvas.width=720;canvas.height=Math.round(h*2);}
      if(dest?.width&&readyAt===undefined)readyAt=Math.max(started+hold,now);
      const t=readyAt===undefined?0:progress(now,readyAt,landing);
      if(t>=1){finish();return;}
      const elapsed=(now-started)/1000,travel=ease(progress(t,.03,.70));
      const reveal=quiet?1:ease(progress(elapsed,0,.30));
      const ex=dest?.width?(dest.x+dest.width/2-bounds.x)*ratio:w/2;
      const ey=dest?.height?(dest.y+dest.height/2-bounds.y)*ratio:h*.43;
      const x=w/2+(ex-w/2)*travel,y=h*.43+(ey-h*.43)*travel;
      ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,w,h);
      ctx.save();ctx.globalAlpha=1-ease(progress(t,.28,.69));
      ctx.fillStyle='rgba(40,16,44,.57)';ctx.fillRect(0,0,w,h);
      drawVictoryLight(ctx,w,h,x,y,elapsed,quiet);
      ctx.restore();
      const pop=quiet?1:.70+.30*reveal+.10*Math.sin(Math.PI*reveal);
      const ew=268*pop*(1-travel)+(dest?.width||215)*ratio*travel;
      const eh=180*pop*(1-travel)+(dest?.height||132)*ratio*travel;
      if(stamp?.complete&&travel===1)stamp.style.opacity='1';
      if(art){
        const scale=Math.min(ew/art.width,eh/art.height),iw=art.width*scale,ih=art.height*scale;
        ctx.drawImage(art,x-iw/2,y-ih/2,iw,ih);
      }else label(ctx,emblem.title,x,y,32,'#ffe09b');
      if(!stamp&&elapsed>2)label(ctx,'正在结算',x,y+94,12,'#eedabb');
      for(const el of pieces){
        const footer=el.classList.contains('exp-footer'),show=ease(progress(t,footer?.60:.28,footer?.34:.48));
        el.style.opacity=String(show);
        if(!quiet)el.style.transform='translateY('+((1-show)*17).toFixed(1)+'px)';
      }
      window.refreshRewardLayout?.(host);
    }
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
  return function present(panel){
    host.insertBefore(panel,cover.isConnected?cover:null);
    if(finished)return;
    stamp=panel.querySelector('.exp-result-stamp');
    stamp._loadImage?.();
    pieces=[...panel.children].filter(child=>child!==stamp);
    stamp.style.opacity='0';for(const el of pieces)el.style.opacity='0';
    if(skip)finish();
  };
}

function drawVictoryLight(c,w,h,x,y,time,quiet){
  const halo=c.createRadialGradient(x,y,6,x,y,218);
  halo.addColorStop(0,'rgba(255,233,159,.83)');halo.addColorStop(.35,'rgba(238,147,48,.44)');
  halo.addColorStop(.75,'rgba(197,72,91,.20)');halo.addColorStop(1,'rgba(170,67,121,0)');
  c.fillStyle=halo;c.fillRect(0,0,w,h);
  if(quiet)return;
  c.save();c.translate(x,y);c.rotate(time*.15);
  const beams=c.createRadialGradient(0,0,26,0,0,210);
  beams.addColorStop(0,'rgba(255,231,136,.58)');beams.addColorStop(1,'rgba(255,183,75,0)');c.fillStyle=beams;
  for(let i=0;i<16;i++){c.rotate(tau/16);c.beginPath();c.moveTo(0,0);c.lineTo(208,-9);c.lineTo(208,11);c.fill();}
  c.restore();
  const wave=progress(time,.10,.67);
  if(wave>0&&wave<1){
    c.save();c.globalAlpha*=1-wave;c.strokeStyle='#fff0a8';c.lineWidth=3*(1-wave)+.5;
    c.beginPath();c.arc(x,y,30+159*(1-(1-wave)**2),0,tau);c.stroke();c.restore();
  }
  for(const [fx,fy,delay,color] of [[.17,.29,.28,'#ffcb70'],[.84,.32,.49,'#ffa7b1'],[.72,.18,.80,'#fff0a0']]){
    const burst=progress(time,delay,.70);if(!burst||burst===1)continue;
    c.save();c.globalAlpha*=Math.sin(burst*Math.PI);c.strokeStyle=c.fillStyle=color;c.lineWidth=1.7;
    for(let i=0;i<14;i++){
      const a=i*tau/14+delay,r=(i%2?37:54)*(1-(1-burst)**2),sx=w*fx,sy=h*fy+10*burst*burst;
      c.beginPath();c.moveTo(sx+r*.72*Math.cos(a),sy+r*.72*Math.sin(a));c.lineTo(sx+r*Math.cos(a),sy+r*Math.sin(a));c.stroke();
      if(i%3===0)gleam(c,sx+r*Math.cos(a),sy+r*Math.sin(a),2.3);
    }
    c.restore();
  }
  for(let i=0;i<34;i++){
    const phase=(time*(.28+(i%5)*.024)+i*.618)%1,side=i%2?1:-1;
    const px=w*.5+side*(36+(i*31)%136)+12*Math.sin(phase*6+i);
    const py=h*(.08+phase*.80),size=1.5+(i%4)*.6;
    c.save();c.globalAlpha*=Math.sin(phase*Math.PI)*.88;c.translate(px,py);c.rotate(i+time);
    c.fillStyle=['#ffe49a','#ffc25b','#e499ad'][i%3];
    if(i%4===0)gleam(c,0,0,size*1.5);else c.fillRect(-size,-1.2,size*2,2.4);
    c.restore();
  }
}

// Animate the receipt's actual heading, portrait and choices in one mounted dialog.
export function revealRewardPanel(host,kind,reduceFlashes=false){
  if(!host?.isConnected)return;
  const pet=kind==='pet',heading=host.querySelector('.exp-heading');
  const actor=pet?host.querySelector('.pet-reveal-actor'):null;
  const cards=[...host.querySelectorAll('.exp-card')];
  const supporting=[...host.querySelectorAll('.exp-sub,.exp-footer,.exp-purse,.result-ledger,.pet-reveal-light')];
  const pieces=[heading,actor,...cards,...supporting].filter(Boolean);
  const poses=!pet&&window.animateDraft?new Map():null;
  function pose(el,opacity,dy=0,zoom=1){
    if(poses){
      let state=poses.get(el);
      if(!state){state={};poses.set(el,state);}
      state.opacity=opacity;state.dy=dy;state.zoom=zoom;
    }else{
      el.style.opacity=String(opacity);
      if(dy||zoom!==1||el.style.transform)el.style.transform='translateY('+dy.toFixed(1)+'px) scale('+zoom.toFixed(3)+')';
    }
  }
  for(const el of pieces)pose(el,0);
  heading._loadImage?.();
  const wash=document.createElement('canvas'),shield=document.createElement('button');
  const viewport=window.entryViewport?.(),w=360,h=Math.round(w*(viewport?.height||window.innerHeight)/(viewport?.width||window.innerWidth));
  wash.width=w;wash.height=h;wash.dataset.static='true';
  for(const el of [wash,shield]){
    el.dataset.uiRegion='game-screen';
    Object.assign(el.style,{position:'absolute',left:'0',top:'0',width:'100%',height:'100%',margin:'0',padding:'0',border:'0',background:'transparent'});
  }
  wash.style.pointerEvents='none';wash.setAttribute('aria-hidden','true');
  host.insertBefore(wash,host.firstChild);
  if(poses)host.rewardReveal={poses,wash};
  shield.type='button';shield.dataset.feedback=kind;shield.dataset.paperSurface='flat';
  shield.setAttribute('aria-label','跳过演出');shield.style.zIndex='45';host.append(shield);
  const quiet=reduceFlashes||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const duration=quiet?280:pet?1320:1120;
  function finish(){
    if(!shield.isConnected)return;
    if(poses)delete host.rewardReveal;
    else for(const el of pieces){el.style.opacity='';el.style.transform='';}
    wash.remove();shield.remove();window.refreshRewardLayout?.(host);
  }
  shield.addEventListener('click',finish);
  const c=wash.getContext('2d'),cx=w/2,cy=h*.46;
  const rgb=pet?'100,211,171':'246,173,66';
  const glow=c.createRadialGradient(cx,cy,4,cx,cy,200);
  glow.addColorStop(0,'rgba('+rgb+',.67)');glow.addColorStop(.55,'rgba('+rgb+',.25)');glow.addColorStop(1,'rgba('+rgb+',0)');
  c.fillStyle=glow;c.fillRect(0,0,w,h);
  if(!quiet){
    c.save();c.translate(cx,cy);c.fillStyle=glow;
    for(let i=0;i<12;i++){c.rotate(tau/12);c.beginPath();c.moveTo(0,0);c.lineTo(155,-5);c.lineTo(166,6);c.closePath();c.fillStyle='rgba('+rgb+',.10)';c.fill();}
    c.restore();
    c.fillStyle=pet?'#c3ffe1':'#ffe4a1';
    for(let i=0;i<20;i++){const a=i*2.4,r=62+(i*31)%80;gleam(c,cx+r*Math.cos(a),cy+r*.65*Math.sin(a),1.5+i%3);}
  }
  let start,positions;
  const waitingSince=performance.now();
  function frame(){
    if(!shield.isConnected)return;
    const now=performance.now();
    if(!positions){
      const screen=shield.getBoundingClientRect();
      const title=heading.getBoundingClientRect(),portrait=actor?.getBoundingClientRect();
      if(!title.height||!screen.height||(actor&&!portrait.height)||(!heading.complete&&now-waitingSince<360)){
        if(now-waitingSince>900){finish();return;}
        window.requestAnimationFrame(frame);return;
      }
      const centerY=screen.y+screen.height*.46;
      positions=[[heading,centerY-(pet?83:0)-(title.y+title.height/2),pet?1.04:1.2]];
      if(actor)positions.push([actor,centerY-(portrait.y+portrait.height/2),1.38]);
      start=now;
    }
    const t=Math.min(1,(now-start)/duration);
    if(t>=1){finish();return;}
    const pop=ease(progress(t,0,.18)),travel=quiet?1:ease(progress(t,.23,.47));
    for(const [el,dy,large] of positions){
      const scale=1+(large-1)*(1-travel)-(quiet?0:.22)*(1-pop);
      pose(el,quiet?1:Math.min(1,.3+pop),dy*(1-travel),scale);
    }
    pose(wash,(quiet?.25:1)*(1-ease(progress(t,.32,.65))));
    cards.forEach((el,i)=>{
      const show=ease(progress(t,.44+i*.075,.32));
      pose(el,show,quiet?0:(1-show)*26);
    });
    for(const el of supporting){
      const footer=el.tagName.toLowerCase()==='footer';
      const show=ease(progress(t,footer?.66:.43,footer?.28:.40));
      pose(el,show,quiet?0:(1-show)*(footer?9:14));
    }
    if(!poses)window.refreshRewardLayout?.(host);
    window.requestAnimationFrame(frame);
  }
  frame();
}
