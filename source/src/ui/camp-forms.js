import {loadGlyphImage,loadIntactOni} from '../actors/paper-glyph-art.js';
import {readOniPoses} from '../actors/small-oni-motion.js';
import {oniFormScale,oniFormBaseline} from './camp-framing.js';
import {paintIntactOni} from '../actors/oni-walk-art.js';
import {prepareSpiritMenu,paintSpiritMenu} from '../actors/spirit-menu-art.js';

// Share the battle gait and paint large menu frames at the original 512px.
async function oniStrip(locked){
  const frames=locked?1:8;
  const [image,views]=await Promise.all([loadGlyphImage('xiaoheipang.webp'),loadIntactOni()]);
  const poses=readOniPoses(image).heroRows[0],cell=512;
  const front=document.createElement('canvas');front.width=front.height=cell;
  paintIntactOni(front.getContext('2d'),views,0,0,0,cell);
  const canvas=document.createElement('canvas');canvas.width=cell*frames;canvas.height=cell;
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  // Fit the whole arc above the planted feet. Scaling lift once keeps the
  // bounce smooth and leaves room for the horn in the tallest frame.
  let liftScale=.12;
  for(const pose of poses){
    if(pose.lift>0)liftScale=Math.min(liftScale,(oniFormBaseline-oniFormScale*pose.height-2/cell)/pose.lift);
  }
  for(let i=0;i<frames;i++){
    const pose=poses[Math.floor(i*poses.length/8)],w=cell*oniFormScale*pose.width,h=cell*oniFormScale*pose.height;
    ctx.drawImage(front,(i+.5)*cell-w/2,oniFormBaseline*cell-h-pose.lift*cell*liftScale,w,h);
  }
  front.width=front.height=1;
  if(locked)grayscaleFrame(ctx,cell);
  return canvas;
}

export function grayscaleFrame(ctx,cell){
  const pixels=ctx.getImageData(0,0,cell,cell),d=pixels.data;
  for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=.299*d[i]+.587*d[i+1]+.114*d[i+2];
  ctx.putImageData(pixels,0,0);
}

// One source sheet for all menus and for the battle renderer.
const strips=new Map();
let source;
export const formKey=(id,rank,locked)=>id+'-'+rank+(locked?'-gray':'');
export function formStrip(id,rank,locked=false){
  const key=formKey(id,rank,locked);
  if(strips.has(key))return strips.get(key);
  if(id===107){
    const job=oniStrip(locked).catch(error=>{strips.delete(key);throw error;});
    strips.set(key,job);return job;
  }
  source??=new Promise((resolve,reject)=>{
    const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>{source=null;reject(Error('角色形态加载失败'));};
    image.src='assets/ui-paper/camp-forms.webp';
  });
  const detailed=id===4&&rank===1;
  const job=Promise.all([source,detailed?prepareSpiritMenu():null]).then(([image])=>{
    // The first cell of the upper row is retired. Keep the original sheet intact.
    const column=id===4?rank:rank-1,frames=locked?1:8;
    const sourceCell=image.width/3,cell=detailed?512:sourceCell,canvas=document.createElement('canvas');canvas.width=cell*frames;canvas.height=cell;
    const c=canvas.getContext('2d'),x=column*sourceCell,y=id===4?0:sourceCell;
    c.imageSmoothingQuality='high';
    for(let i=0;i<frames;i++){
      const phase=i*Math.PI/4,wave=Math.sin(phase),lift=(1-Math.cos(phase))*.5;
      c.save();c.translate((i+.5)*cell,cell*.91-lift*[8,5,2][rank-1]*cell/sourceCell);
      c.scale(1+wave*.025*rank,1-wave*.018*rank);
      if(detailed)paintSpiritMenu(c,-cell*.43,-cell*.86,cell*.86);
      else c.drawImage(image,x,y,sourceCell,sourceCell,-cell*.43,-cell*.86,cell*.86,cell*.86);
      c.restore();
    }
    if(locked)grayscaleFrame(c,cell);
    return canvas;
  }).catch(error=>{strips.delete(key);throw error;});
  strips.set(key,job);return job;
}
export const frameTime=rank=>[130,105,165][rank-1];
export function paintForm(ctx,strip,rank,now,x,y,side){
  const cell=strip.height,index=Math.floor(now/frameTime(rank))%8;
  ctx.drawImage(strip,index*cell,0,cell,cell,x,y,side,side);
}
