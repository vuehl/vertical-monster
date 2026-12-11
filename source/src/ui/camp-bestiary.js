import {box,campBack,campSheet,label,place} from './camp-pages.js';
import {monsterForSpecies} from '../data/monster-roster.js';
import {firstHeroForm} from '../data/companion-progress.js';

const spreadWidth=720;
// In atlas column order: family ID, scroll position and portrait size.
const spots=[
  [4,122,.33,153],[107,240,.72,130],[92,286,.18,88],
  [16,466,.32,123],[1001,596,.66,113],
];
export function collectedMonsterIds(p){
  const discovered=[...(p.league||[]),...(p.forms||[]),...(p.bestiaryHistory||[]),...Object.keys(p.captured||{})];
  if(p.growth?.dijiangPurchased)discovered.push(16);
  for(const [hero,entry] of Object.entries(p.growth?.heroes||{})){
    if(entry.form!==firstHeroForm(Number(hero)) && monsterForSpecies(entry.form)?.id===Number(hero))discovered.push(entry.form);
  }
  return new Set(discovered.map(id=>monsterForSpecies(id)?.id).filter(Boolean));
}

export function bestiaryEntry(v,open){
  v.paint(()=>{
    const icon=campSheet('assets/ui-paper/bestiary-book.webp',v.refresh);
    if(icon)v.ctx.drawImage(icon,307,6,34,36);
    label(v.ctx,'图鉴',324,48,13,'#fff0ce');
  });
  v.hit('bestiary','妖怪图鉴',299,2,52,54,open);
}

export function showBestiary(v,el,profile,back){
  const {ctx:c,w,h}=v,owned=collectedMonsterIds(profile);
  const top=53,height=h-top-42,max=spreadWidth-w;
  const sizeScale=Math.min(1,height/490);
  const entries=spots.map(([id,x,y,side],tile)=>({actor:monsterForSpecies(id),tile,x,y:y*height,side:side*sizeScale}));
  let offset=0,selected=null,drag=null;
  v.root.style.background='#241936';
  const field=place(el('div','bestiary-drag',[],{role:'region','aria-label':'妖怪图鉴长卷，可左右滑动'}),0,top/h*100,100,height/h*100);
  field.style.touchAction='none';v.root.append(field);
  function draw(){
    const bg=campSheet('assets/ui-paper/bestiary-landscape.webp',v.refresh);
    const atlas=campSheet('assets/ui-paper/bestiary-roster.webp',v.refresh);
    const title=campSheet('assets/ui-paper/bestiary-title.webp',v.refresh);
    box(c,0,0,w,h,0,'#251931');
    if(bg)c.drawImage(bg,-offset,0,spreadWidth,h);
    c.save();c.beginPath();c.rect(0,top,w,height);c.clip();
    for(const {actor,tile,x,y,side} of entries){
      const cx=x-offset,cy=top+y;
      if(cx+side/2<0||cx-side/2>w)continue;
      if(atlas){
        const cell=atlas.height/2;
        c.drawImage(atlas,tile*cell,owned.has(actor.id)?0:cell,cell,cell,cx-side/2,cy-side/2,side,side);
      }
      const caption=actor.name+(selected===actor.id?(owned.has(actor.id)?' · 已收集':' · 未收集'):'');
      c.font='bold 12px sans-serif';
      const width=c.measureText(caption).width+16,base=cy+side/2+2;
      box(c,cx-width/2,base,width,20,10,'rgba(46,29,49,.92)','#a98a6e');
      label(c,caption,cx,base+10,12,'#fff0cd');
    }
    c.restore();
    if(title)c.drawImage(title,73,6,214,39);else label(c,'妖怪图鉴',180,26,25,'#ffe7b2');
    const shade=c.createLinearGradient(0,h-51,0,h);shade.addColorStop(0,'rgba(38,23,49,0)');shade.addColorStop(1,'#28182e');
    box(c,0,h-51,w,51,0,shade);label(c,'左右滑动查看',180,h-24,14,'#ffe8b7');
    label(c,'←',110,h-24,19,offset>0?'#ffdc8c':'#98827a');label(c,'→',250,h-24,19,offset<max?'#ffdc8c':'#98827a');
    box(c,122,h-9,116,2,1,'#64516b');box(c,122+offset/spreadWidth*116,h-10,w/spreadWidth*116,3,1.5,'#e5c07e');
  }
  function pan(x){
    offset=Math.min(max,Math.max(0,x));selected=null;v.refresh();
  }
  field.addEventListener('pointerdown',e=>{
    if(drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:offset,moved:false};
    field.setPointerCapture?.(e.pointerId);
  });
  field.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=(e.clientX-drag.x)*w/field.getBoundingClientRect().width;
    if(Math.abs(dx)>3)drag.moved=true;
    if(drag.moved)pan(drag.start-dx);
  });
  field.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const tap=!drag.moved&&Math.abs(e.clientY-drag.y)<10;drag=null;
    if(!tap)return;
    const b=field.getBoundingClientRect(),x=(e.clientX-b.x)*w/b.width+offset,y=(e.clientY-b.y)*height/b.height;
    const entry=entries.find(e=>Math.abs(x-e.x)<=e.side/2 && y>=e.y-e.side/2 && y<=e.y+e.side/2+22);
    selected=entry?.actor.id??null;v.refresh();
  });
  field.addEventListener('pointercancel',()=>{drag=null;});
  v.hit('bestiary-left','向左浏览',76,h-45,67,44,()=>pan(offset-w));
  v.hit('bestiary-right','向右浏览',218,h-45,67,44,()=>pan(offset+w));
  v.paint(draw);campBack(v,'bestiary-back',back);v.refresh();
}
