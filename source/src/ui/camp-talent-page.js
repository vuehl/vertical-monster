import {playMilestone} from './milestone-feedback.js';
import {box,campBack,campSheet,goldButton,label,place} from './camp-pages.js';
import {currencyLine} from './camp-currency.js';
import {drawSkillIcon} from './skill-art.js';
import {heroRank} from '../data/companion-progress.js';
import {monsterForSpecies} from '../data/monster-roster.js';
import {talentBatch,pendingTalentForm,stageNodeCount,talentMultiplier,talentNode,talentProgress} from '../data/talent-rules.js';

const cream='#fff0cf',ink='#503941',gold='#ffcf70',tau=Math.PI*2;
const ranks=['一阶','二阶','三阶'];
function portrait(c,sheet,hero,rank,x,y,size){
  if(!sheet)return;
  const cell=sheet.width/3,col=hero===4?rank:rank-1,row=hero===4?0:1;
  c.drawImage(sheet,col*cell,row*cell,cell,cell,x-size/2,y-size/2,size,size);
}
function circle(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
}
// Each strip samples the painted ribbon of the approved illustration. Endpoints
// sit under the node art so the connectors remain continuous at every height.
function trail(c,sheet,a,b,lit,shape){
  const y=lit?340:0;
  if(!sheet)return;
  if(shape==='fork'){
    c.drawImage(sheet,325,y+215,322,90,a.x,a.y-25,b.x-a.x,45);
  }else if(shape==='crest'){
    const scale=(b.x-a.x)/62;
    c.drawImage(sheet,188,y,242,204,a.x-25*scale,b.y,121*scale,a.y-b.y);
  }else{
    c.save();c.translate(a.x,0);c.scale(b.x>=a.x?1:-1,1);
    c.drawImage(sheet,0,y,184,328,-34,b.y,92,a.y-b.y);c.restore();
  }
}
function nodeShape(c,x,y,s,branch,fill,edge){
  c.beginPath();
  if(branch){
    for(let i=0;i<6;i++){const a=i*tau/6-Math.PI/2,px=x+Math.cos(a)*s*.56,py=y+Math.sin(a)*s*.52;
      if(i)c.lineTo(px,py);else c.moveTo(px,py);}
    c.closePath();
  }else c.roundRect(x-s/2,y-s/2,s,s,s*.21);
  c.fillStyle=fill;c.fill();c.lineWidth=1.5;c.strokeStyle=edge;c.stroke();
}
function tile(c,n,s,st,selected){
  const {x,y,branch}=n;
  const rim=st.lit?'#d6e8a1':st.ready?'#ffce71':'#a88d87';
  c.save();if(selected){c.shadowColor='#ffc04a';c.shadowBlur=11;}
  nodeShape(c,x,y+2,s+3,branch,'#493242','#45313c');
  nodeShape(c,x,y,s,branch,rim,selected?'#fff0b3':rim);c.restore();
  const color=c.createLinearGradient(0,y-s/2,0,y+s/2);
  color.addColorStop(0,st.lit?'#42673e':st.ready?'#98602e':'#514450');
  color.addColorStop(1,st.lit?'#81a74f':st.ready?'#e99a42':'#786777');
  nodeShape(c,x,y,s-6,branch,color,'#6c4850');
  c.save();c.globalAlpha=st.lit||st.ready?1:.63;drawSkillIcon(c,n.icon,x-s*.32,y-s*.32,s*.64);c.restore();
  if(st.lit){circle(c,x+s*.39,y+s*.37,9,'#efda8d');circle(c,x+s*.39,y+s*.37,7,'#558044');label(c,'✓',x+s*.39,y+s*.37,12,cream);}
}
function detailFrame(c,x,y,w,h,tipX,tipY,branch){
  const pointer=branch?(tipY>y+h?'bottom':'top'):'left';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const px=clamp(tipX,x+22,x+w-22),py=clamp(tipY,y+20,y+h-20);
  // Insert the pointer into the perimeter of each layer, including its inner trim.
  function outline(inset,drop,fill,stroke){
    const l=x+inset,r=x+w-inset,t=y+inset+drop,b=y+h-inset+drop,k=12-inset;
    c.beginPath();c.moveTo(l+k,t);
    if(pointer==='top'){c.lineTo(px-9+inset,t);c.lineTo(px,y-8+inset+drop);c.lineTo(px+9-inset,t);}
    c.lineTo(r-k,t);c.quadraticCurveTo(r,t,r,t+k);c.lineTo(r,b-k);c.quadraticCurveTo(r,b,r-k,b);
    if(pointer==='bottom'){c.lineTo(px+9-inset,b);c.lineTo(px,y+h+8-inset+drop);c.lineTo(px-9+inset,b);}
    c.lineTo(l+k,b);c.quadraticCurveTo(l,b,l,b-k);
    if(pointer==='left'){c.lineTo(l,py+9-inset+drop);c.lineTo(x-9+inset,py+drop);c.lineTo(l,py-9+inset+drop);}
    c.lineTo(l,t+k);c.quadraticCurveTo(l,t,l+k,t);c.closePath();
    c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke();}
  }
  outline(0,3,'#44303d');outline(0,0,'#ead6b3','#805e51');outline(3,0,'#fff0d9','#dabb9c');
}
function star(c,x,y,r,color){
  c.beginPath();for(let i=0;i<8;i++){const a=i*tau/8,rr=i%2?r*.25:r;
    if(i)c.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr);else c.moveTo(x+rr,y);}
  c.closePath();c.fillStyle=color;c.fill();
}
// Collapse the old form into a warm core, release a radial wave, then hold the new form.
function reveal(c,art,hero,rank,w,h,elapsed){
  const x=w/2,y=h*.45,burst=Math.max(0,elapsed-.55),charge=Math.min(1,elapsed/.55);
  c.save();c.fillStyle='#211529';c.fillRect(0,0,w,h);
  const glow=c.createRadialGradient(x,y,0,x,y,153);
  glow.addColorStop(0,'rgba(255,213,128,.72)');glow.addColorStop(.53,'rgba(209,139,83,.27)');glow.addColorStop(1,'rgba(172,115,92,0)');
  circle(c,x,y,153,glow);
  if(burst>0){
    c.save();c.translate(x,y);c.rotate(burst*.09);const rays=c.createRadialGradient(0,0,16,0,0,202);rays.addColorStop(0,'rgba(255,229,165,.34)');rays.addColorStop(.58,'rgba(255,211,125,.12)');rays.addColorStop(1,'rgba(255,211,125,0)');c.fillStyle=rays;
    for(let i=0;i<14;i++){c.rotate(tau/14);c.beginPath();c.moveTo(0,0);c.lineTo(202,-7);c.lineTo(192,10);c.fill();}c.restore();
    if(burst<.7){c.beginPath();c.arc(x,y,30+175*burst/.7,0,tau);c.lineWidth=4*(1-burst/.7)+1;c.strokeStyle='rgba(255,225,155,'+(1-burst/.7)+')';c.stroke();}
  }
  const size=burst?145+22*Math.sin(Math.min(1,burst/.4)*Math.PI):128-38*charge;
  portrait(c,art,hero,burst?rank+1:rank,x,y,size);
  for(let i=0;i<20;i++){
    const a=i*2.399+.2,dist=burst?28+Math.min(1,burst/.8)*(54+(i%5)*20):108*(1-charge)+8;
    star(c,x+Math.cos(a)*dist,y+Math.sin(a)*dist,2+i%3,'#ffe5a2');
  }
  if(burst&&burst<.17){c.fillStyle='rgba(255,235,183,'+(.72*(1-burst/.17))+')';c.fillRect(0,0,w,h);}
  if(burst>.12){const alpha=Math.min(1,(burst-.12)*5);c.globalAlpha=alpha;
    label(c,'进阶成功',x,y+104,34,'#78442c');label(c,'进阶成功',x,y+101,34,'#ffdf8c');
    label(c,monsterForSpecies(hero).name+'  ·  '+ranks[rank],x,y+135,17,cream);}
  c.restore();
}

export function showTalentPath(v,p,hero,section,selection,back,open,mutate,app,confirmTalents,view){
  const {ctx:c,h,w}=v,entry=p.growth.heroes[hero],step=talentProgress(p,hero),rank=heroRank(hero,entry.form);
  const wind=hero===16,pending=pendingTalentForm(p,hero);
  const length=stageNodeCount(hero),single=length===6;
  section=single?1:(section??(rank>=2?2:1));
  const offset=(section-1)*length,badgeRank=section+1,badge=ranks[badgeRank-1];
  const count=Math.max(0,Math.min(length,step-offset)),canPromote=!!pending&&section===rank;
  const next=offset+Math.min(length,Math.max(1,step-offset+1));
  selection??=single&&step===length&&!entry.talentSpark&&!pending?'spark':wind&&section===1&&entry.talentSwift?'swift':next;
  const viewTop=43,viewBottom=h-49;
  const radius=72,cx=180,cy=viewTop+radius+8;
  const goal={x:cx,y:cy+radius+3},ctaY=goal.y+6;
  const size=54,top=ctaY+95,pitch=150,base=top+pitch*(length-1);
  const maxScroll=Math.max(0,base+145-viewBottom);
  const xs=single?[80,99,80,99,80,99]:[80,99,118];
  const icons=single?[52,83,'fire',126,517,488]:[98,403,49001];
  const nodes=xs.map((x,i)=>({id:offset+i+1,x,y:base-pitch*i,icon:icons[i]}));
  const fork=single?nodes[3]:section===1?nodes[1]:null;
  const side=fork?{id:wind?'swift':'spark',x:260,y:fork.y,icon:wind?332:53,branch:true}:null;
  const all=side?[...nodes,side]:nodes,chosen=all.find(n=>n.id===selection),state=talentNode(p,hero,selection);
  const cardX=chosen.branch?155:Math.max(single?134:0,chosen.x+size/2+13),cardW=186,cardH=117,cardMin=ctaY+36,cardMax=base+122-cardH;
  const clamp=y=>Math.min(cardMax,Math.max(cardMin,y));
  let cardY=clamp(chosen.y-cardH*.5);
  if(side){
    const gap=size*.52+13,above=side.y-gap-cardH,below=side.y+gap;
    if(cardY>above&&cardY<below)cardY=above>=cardMin&&(below>cardMax||cardY-above<below-cardY)?above:below;
  }
  const summary=selection==='swift'?'二阶 · 移速路线':wind&&selection===3?'二阶 · 攻速路线':
    selection==='spark'?'支线 · 余焰':'技能伤害倍率';
  const points=talentMultiplier(p,hero),buttonY=cardY+cardH-35;
  let busy=false;
  const batch=talentBatch(p,hero,section,selection),batchBalance=p.growth.crystals[batch.key];
  let choosingRoute=false,sequence=null;
  const litBefore=new Map(all.map(n=>[n.id,talentNode(p,hero,n.id)]));
  function tileState(id){
    if(!sequence)return litBefore.get(id);
    const i=sequence.nodes.indexOf(id);
    return i>=0&&i<=sequence.index?{lit:true,ready:false}:litBefore.get(id);
  }
  const bound=y=>Math.min(maxScroll,Math.max(0,y));
  let scroll=bound(view?.scroll??0),motion=0,drag=null,dragged=false;
  const movingHits=[];
  const field=place(document.createElement('div'),0,viewTop/h*100,100,(viewBottom-viewTop)/h*100);
  field.style.touchAction='none';field.setAttribute('aria-label','上下滑动浏览天赋路线');v.root.append(field);
  function syncHits(){
    for(const hit of movingHits){
      const y=hit.y-scroll,visibleTop=Math.max(viewTop,y),visibleBottom=Math.min(viewBottom,y+hit.height);
      hit.el.style.display=visibleBottom<=visibleTop?'none':'block';
      hit.el.style.top=(visibleTop/h*100)+'%';
      hit.el.style.height=(Math.max(0,visibleBottom-visibleTop)/h*100)+'%';
    }
  }
  function setScroll(y){
    const value=bound(y);
    if(value===scroll)return;
    scroll=value;syncHits();v.root.dataset.scrollOffset=String(value);v.refresh();
  }
  function routeHit(key,title,x,y,width,height,action){
    const el=v.hit(key,title,x,y,width,height,()=>{if(!busy&&!dragged&&!(choosingRoute&&key==='talent-activate'))return action();});
    el.style.touchAction='none';
    movingHits.push({el,y,height});
  }
  function glide(to,duration,hold=0){
    const from=scroll,token=++motion;
    if(Math.abs(from-to)<1)return;
    const start=performance.now()+hold;
    function frame(){
      if(token!==motion||app.screen!==v.root||!v.root.isConnected)return;
      const t=Math.min(1,Math.max(0,(performance.now()-start)/duration));
      setScroll(from+(to-from)*t*t*(3-2*t));
      if(t<1)window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  }
  v.root.addEventListener('pointerdown',e=>{
    if(drag||busy)return;
    const rect=v.root.getBoundingClientRect(),scale=h/rect.height;
    const y=(e.clientY-rect.top)*scale;
    if(y<viewTop||y>viewBottom)return;
    ++motion;dragged=false;
    drag={id:e.pointerId,start:e.clientY,scroll,scale};
    e.target.setPointerCapture?.(e.pointerId);
  });
  v.root.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dy=(drag.start-e.clientY)*drag.scale;
    if(Math.abs(dy)>5)dragged=true;
    if(dragged)setScroll(drag.scroll+dy);
  });
  function endDrag(e){if(drag?.id===e.pointerId)drag=null;}
  v.root.addEventListener('pointerup',endDrag);
  v.root.addEventListener('pointercancel',endDrag);
  v.root.addEventListener('wheel',e=>{
    if(busy||!e.deltaY)return;
    ++motion;setScroll(scroll+e.deltaY);e.preventDefault?.();
  });
  v.root.style.background='#302239';
  v.paint(()=>{
    const bg=campSheet('assets/ui-paper/talent-night.webp',v.refresh),art=campSheet('assets/ui-paper/camp-forms.webp',v.refresh);
    const crest=campSheet('assets/ui-paper/talent-crest.webp',v.refresh);
    if(bg)c.drawImage(bg,0,0,w,h);else box(c,0,0,w,h,0,'#39283e');
    c.save();c.beginPath();c.rect(0,viewTop,w,viewBottom-viewTop);c.clip();c.translate(0,-scroll);
    const ribbon=campSheet('assets/ui-paper/talent-trails.webp',v.refresh);
    for(let i=1;i<nodes.length;i++){
      const destination=talentNode(p,hero,nodes[i].id);
      trail(c,ribbon,nodes[i-1],nodes[i],tileState(nodes[i-1].id).lit&&destination.reason!=='已选择另一条路线');
    }
    const last=nodes[nodes.length-1];trail(c,ribbon,last,goal,tileState(last.id).lit,'crest');
    if(side){const st=tileState(side.id);trail(c,ribbon,fork,side,st.ready||st.lit,'fork');}
    const d=radius*2;
    circle(c,cx,cy,radius-6,'#705773');
    portrait(c,art,hero,badgeRank,cx,cy-2,d*.87);
    if(crest)c.drawImage(crest,0,0,432,444,cx-radius-4,cy-radius-6,d+8,d+13);
    const frameTop=cy-radius-6;
    label(c,badge,cx,frameTop+(d+13)*.784,14,cream);
    label(c,'已点亮 '+count+' / '+length,cx,frameTop+(d+13)*.911,10,cream);
    if(canPromote)goldButton(c,cx-62,ctaY,124,29,'激活'+badge);
    for(const n of all)tile(c,n,size,tileState(n.id),sequence?n.id===sequence.nodes[sequence.index]:choosingRoute?(n.id===3||n.id==='swift'):n===chosen);
    if(sequence){
      const node=all.find(n=>n.id===sequence.nodes[sequence.index]),t=sequence.phase;
      c.save();c.globalAlpha=1-t;c.strokeStyle='#ffe29a';c.lineWidth=3*(1-t)+1;
      c.beginPath();c.arc(node.x,node.y,20+35*t,0,tau);c.stroke();
      for(let i=0;i<10;i++){const a=i*tau/10+t*.26,r=25+32*t;
        star(c,node.x+r*Math.cos(a),node.y+r*Math.sin(a),4*(1-t)+1,'#fff2b5');}c.restore();
    }else if(!choosingRoute){
    detailFrame(c,cardX,cardY,cardW,cardH,chosen.x,chosen.y,chosen.branch);
    const center=cardX+cardW/2;
    label(c,summary,center,cardY+15,14,ink);
    if(state.ready){
      label(c,points+'% →',center-2,cardY+35,17,ink,'right');
      label(c,(points+4)+'%',center+4,cardY+35,17,'#39743d','left');
    }else label(c,'技能伤害倍率 +4%',center,cardY+35,15,'#39743d');
    if(!state.lit)currencyLine(c,state.key,state.cost,'',center,cardY+cardH-52,14,state.crystals<state.cost?'#ad3731':ink);
    if(!state.reason)goldButton(c,cardX+26,buttonY,cardW-52,27,'点亮天赋');
    else label(c,state.reason,center,buttonY+13,13,state.reason==='晶石不足'?'#ad3731':'#796551');
    }
    c.restore();
    const balance=sequence&&state.key===batch.key?sequence.balance:p.growth.crystals[state.key];
    c.save();c.font='bold 14px sans-serif';
    const chipWidth=Math.ceil(c.measureText(String(balance)).width)+38;c.restore();
    box(c,12,10,chipWidth,27,13,'#352936');
    currencyLine(c,state.key,balance,'',12+chipWidth/2,24,14,cream);
    if(batch.nodes.length>=3&&!sequence){
      currencyLine(c,batch.key,batch.cost,'',193,24,13,cream);
      goldButton(c,228,8,121,29,choosingRoute?'取消选路':'一键点亮 · '+batch.nodes.length);
      if(choosingRoute)label(c,'点选攻速或移速路线',180,59,15,cream);
    }
    if(single)return;
    box(c,73,h-43,270,31,14,'#443342','#967456');
    for(const n of [1,2]){
      const x=75+(n-1)*134;
      if(n===section)box(c,x,h-41,132,27,12,'#edd5a9');
      label(c,n===1?'晋升二阶':'晋升三阶',x+66,h-27,13,n===section?ink:cream);
    }
  });
  function lightBatch(route){
    if(busy)return;
    const quote=talentBatch(p,hero,section,route);
    if(quote.chooseRoute){
      choosingRoute=true;glide(bound(nodes[2].y-(viewBottom+viewTop)*.40),280);
      v.refresh();return;
    }
    confirmTalents(quote,()=>playBatch(route,quote));
  }
  async function playBatch(route,quote){
    busy=true;++motion;choosingRoute=false;
    try{
      const result=await mutate({kind:'talent-batch',hero,section,route,nodes:quote.nodes});
      if(app.screen!==v.root)return;
      const began=performance.now(),startScroll=scroll,beat=440;
      const stops=result.nodes.map(id=>bound(all.find(n=>n.id===id).y-(viewBottom+viewTop)*.5));
      function frame(){
        if(app.screen!==v.root||!v.root.isConnected)return;
        const t=(performance.now()-began)/beat,index=Math.floor(t);
        if(index>=result.nodes.length){open(section,undefined,{scroll,follow:true});return;}
        const phase=t-index,from=index?stops[index-1]:startScroll;
        const move=Math.min(1,phase*3);
        setScroll(from+(stops[index]-from)*move*move*(3-2*move));
        sequence={nodes:result.nodes,index,phase:Math.max(0,(phase-.18)/.82),balance:batchBalance-(index+1)*result.cost/result.nodes.length};
        v.refresh();window.requestAnimationFrame(frame);
      }
      frame();
    }catch(error){busy=false;v.refresh();throw error;}
  }
  if(batch.nodes.length>=3)v.hit('talent-batch','一键点亮 '+batch.nodes.length+' 格，消耗 '+batch.cost+' 晶石',223,3,131,39,()=>{
    if(busy)return;
    if(choosingRoute){choosingRoute=false;v.refresh();return;}
    return lightBatch(selection);
  });
  campBack(v,'promotion-close',()=>{if(!busy)back();});
  for(const n of all){const s=Math.max(42,size+5);routeHit('talent-node-'+n.id,'查看天赋',n.x-s/2,n.y-s/2,s,s,()=>{if(choosingRoute){if(n.id===3||n.id==='swift')return lightBatch(n.id);return;}open(section,n.id,{scroll,focus:true});});}
  if(!single)for(const n of [1,2])v.hit('talent-section-'+n,n===1?'晋升二阶':'晋升三阶',73+(n-1)*135,h-48,135,44,()=>{if(!busy&&n!==section)open(n,undefined,{scroll:0,focus:true});});
  if(!state.reason)routeHit('talent-activate','点亮天赋',cardX+22,buttonY-4,cardW-44,36,async()=>{
    if(busy||choosingRoute)return;busy=true;
    try{await mutate({kind:'talent',hero,node:selection});if(app.screen===v.root)open(section,undefined,{scroll,follow:true});}
    finally{busy=false;}
  });
  if(canPromote)routeHit('talent-promote','激活'+badge,cx-67,ctaY-4,134,38,async()=>{
    if(busy)return;busy=true;
    try{await mutate({kind:'talent-promote',hero,from:entry.form,to:pending});}
    catch(error){busy=false;throw error;}
    if(app.screen!==v.root)return;
    playMilestone(v.root,'promote',{
      render:(ctx,width,height,elapsed)=>reveal(ctx,campSheet('assets/ui-paper/camp-forms.webp',v.refresh),hero,rank,width,height,elapsed),
      onDone:()=>{if(app.screen===v.root)open(single?1:2,undefined,{scroll:0,focus:true});}
    });
  });
  syncHits();
  v.refresh();
  // A node tap keeps its position unless its card would be clipped.
  // Entering or lighting a talent frames both the node and its detail card.
  const upper=Math.min(chosen.y-size/2,cardY)-12,lower=Math.max(chosen.y+size/2,cardY+cardH)+12;
  const center=bound((upper+lower-viewTop-viewBottom)/2);
  const target=canPromote&&(view?.follow||!view)?0:view?.focus
    ?bound(Math.max(lower-viewBottom,Math.min(scroll,upper-viewTop))):center;
  glide(target,view?320:820,view?0:220);

}
