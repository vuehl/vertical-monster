// Import the supplied 3×3 turn sheet. The middle cell is empty.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {monsterArtRoster,thirdStageQingfangzhu} from '../../source/src/data/monster-roster.js';

const input=process.argv[2];
if(!input)throw Error('请传入三阶青坊主的八方向原图');
const dest=path.resolve(import.meta.dirname,'../../resources/public/assets/glyphs');
const {width,height}=await sharp(input).metadata();
const cell=256,pad=14,views=[1,2,5,8,7,6,3,0];
async function cutout(view){
  const edge=(i,extent)=>Math.round(i*extent/3);
  const col=view%3,row=Math.floor(view/3),left=edge(col,width),top=edge(row,height);
  const w=edge(col+1,width)-left,h=edge(row+1,height)-top;
  const rgba=await sharp(input).extract({left,top,width:w,height:h}).toColourspace('srgb').ensureAlpha().raw().toBuffer();
  // Flood only the pale backdrop connected to the edges. Keep the white of the eye.
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
  let head=0,tail=0;
  function visit(i){
    if(seen[i])return;
    seen[i]=1;
    const p=4*i;
    if(rgba[p+3] && Math.min(rgba[p],rgba[p+1],rgba[p+2])<220)return;
    rgba.fill(0,p,p+4);queue[tail++]=i;
  }
  for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}
  for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1);}
  while(head<tail){
    const i=queue[head++],x=i%w;
    if(x>0)visit(i-1);
    if(x<w-1)visit(i+1);
    if(i>=w)visit(i-w);
    if(i+w<w*h)visit(i+w);
  }
  // The ink outline was antialiased on white. Remove that matte on its outermost pixels.
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const p=4*(y*w+x);
    if(!rgba[p+3] || [p-4,p+4,p-4*w,p+4*w].every(q=>rgba[q+3]))continue;
    const lo=Math.min(rgba[p],rgba[p+1],rgba[p+2]),hi=Math.max(rgba[p],rgba[p+1],rgba[p+2]);
    if(lo<=32 || hi-lo>36)continue;
    const alpha=(255-lo)/(255-32);
    for(let c=0;c<3;c++)rgba[p+c]=Math.round(Math.max(0,255-(255-rgba[p+c])/alpha));
    rgba[p+3]=Math.round(255*alpha);
  }
  let x0=w,x1=-1,y0=h,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(rgba[4*(y*w+x)+3]){
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  if(x1<x0||y1<y0)throw Error('原图缺少方向 '+view);
  const rect={left:x0,top:y0,width:x1-x0+1,height:y1-y0+1};
  const image=await sharp(rgba,{raw:{width:w,height:h,channels:4}}).extract(rect).png().toBuffer();
  return {image,width:rect.width,height:rect.height};
}
const figures=await Promise.all(views.map(cutout));
const scale=(cell-2*pad)/Math.max(...figures.map(f=>Math.max(f.width,f.height)));
const tiles=await Promise.all(figures.map(async(f,i)=>{
  const w=Math.round(f.width*scale),h=Math.round(f.height*scale);
  return {input:await sharp(f.image).resize(w,h,{fit:'fill'}).png().toBuffer(),
    left:i%4*cell+Math.round((cell-w)/2),top:Math.floor(i/4)*cell+cell-pad-h};
}));
const blank=(width,height)=>sharp({create:{width,height,channels:4,background:'#0000'}});
const atlas=await blank(4*cell,2*cell).composite(tiles).webp({quality:90,alphaQuality:100,smartSubsample:true,effort:5}).toBuffer();
await fs.writeFile(path.join(dest,thirdStageQingfangzhu.file),atlas);

// Derive the health-bar and map portrait from the same front view. Retain the other portraits.
const portraitFile=path.join(dest,'monster-portraits.webp'),existing=await fs.readFile(process.argv[3]??portraitFile),size=192;
const stripWidth=monsterArtRoster.length*size,strip=Buffer.alloc(stripWidth*size*4);
for(const [i,actor] of monsterArtRoster.entries()){
  const tile=actor===thirdStageQingfangzhu
    ?sharp(atlas).extract({left:0,top:0,width:cell,height:cell}).resize(size,size)
    :sharp(existing).extract({left:i*size,top:0,width:size,height:size});
  const raw=await tile.ensureAlpha().raw().toBuffer();
  for(let y=0;y<size;y++)raw.copy(strip,(y*stripWidth+i*size)*4,y*size*4,(y+1)*size*4);
}
await sharp(strip,{raw:{width:stripWidth,height:size,channels:4}}).webp({lossless:true}).toFile(portraitFile);
