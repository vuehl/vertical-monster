import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Extract the eight original paintings clockwise, starting with the front.
// Flood only the outside paper so the white highlights and tusks stay opaque.
const input=process.argv[2];
if(!input)throw Error('Pass the eight-direction reference PNG.');
const dest=path.resolve(import.meta.dirname,'../../resources/public/assets/glyphs/xiaoheipang-slam-hd.webp');
const {data,info}=await sharp(input).flatten({background:'#fff'}).removeAlpha().raw().toBuffer({resolveWithObject:true});
const xs=[0,.364,.637,1].map(v=>Math.round(v*info.width));
const ys=[0,.349,.641,1].map(v=>Math.round(v*info.height));
const views=[[1,0],[2,0],[2,1],[2,2],[1,2],[0,2],[0,1],[0,0]];
const cell=512,hornHeight=224,tiles=[];
// Isolate the horn inside its ink outline. Preserve the original silhouette on
// white and reconstruct only the small part of the scalp hidden by the horn.
function separateHorn(original){
  const count=cell*hornHeight,selected=new Uint8Array(count),queue=new Int32Array(count);
  let head=0,tail=0;
  function colored(i){
    const j=4*i,r=original[j],g=original[j+1],b=original[j+2];
    return original[j+3]>160&&r>54&&g>29&&r>b*1.32&&g>b*1.04;
  }
  function visit(i){
    if(!selected[i]&&colored(i)){selected[i]=1;queue[tail++]=i;}
  }
  for(let i=0;i<count&&!tail;i++)visit(i);
  while(head<tail){
    const i=queue[head++],x=i%cell;
    if(x>0)visit(i-1);
    if(x+1<cell)visit(i+1);
    if(i>=cell)visit(i-cell);
    if(i+cell<count)visit(i+cell);
  }
  if(tail<6000||tail>14000)throw Error('Cannot isolate the painted horn: '+tail);
  let left=cell,right=0;
  const dist=new Float32Array(count).fill(1000);
  for(let x=0;x<cell;x++){
    let top=hornHeight,bottom=-1;
    for(let y=0;y<hornHeight;y++)if(selected[y*cell+x]){top=Math.min(top,y);bottom=y;}
    if(bottom<top)continue;
    left=Math.min(left,x);right=Math.max(right,x);
    for(let y=top;y<=bottom;y++)dist[y*cell+x]=0;
  }
  for(let i=cell+1;i<count-cell-1;i++)dist[i]=Math.min(dist[i],1+dist[i-1],1+dist[i-cell],
    Math.SQRT2+Math.min(dist[i-cell-1],dist[i-cell+1]));
  for(let i=count-cell-2;i>=cell+1;i--)dist[i]=Math.min(dist[i],1+dist[i+1],1+dist[i+cell],
    Math.SQRT2+Math.min(dist[i+cell+1],dist[i+cell-1]));
  const scalp=Buffer.from(original),horn=Buffer.alloc(count*4);
  const topAt=x=>{
    for(let y=0;y<cell;y++)if(original[4*(y*cell+x)+3]>127)return y;
    return cell;
  };
  const x0=left-15,x1=right+15,width=x1-x0;
  const y0=topAt(x0),y1=topAt(x1);
  const m0=(y0-topAt(x0-18))/18,m1=(topAt(x1+18)-y1)/18;
  for(let x=x0;x<=x1;x++){
    const t=(x-x0)/width,t2=t*t,t3=t2*t;
    const crown=(2*t3-3*t2+1)*y0+(t3-2*t2+t)*width*m0+(-2*t3+3*t2)*y1+(t3-t2)*width*m1;
    for(let y=0;y<hornHeight;y++){
      const i=y*cell+x,j=4*i,h=y-crown,d=dist[i];
      if(d>14)continue;
      const extent=h<=0?13:Math.max(6.2,13-h);
      const weight=Math.min(1,Math.max(0,extent+.5-d));
      if(!weight)continue;
      for(let k=0;k<3;k++)horn[j+k]=original[j+k];
      horn[j+3]=Math.round(original[j+3]*weight);
      const ink=Math.min(1,Math.max(0,(h-4)/2));
      const al=Math.min(1,Math.max(0,h+.5));
      for(let k=0;k<3;k++){
        const tint=(k===2?10:8)+ink*(k===2?28:27);
        scalp[j+k]=Math.round(scalp[j+k]*(1-weight)+tint*weight);
      }
      scalp[j+3]=Math.round(scalp[j+3]*(1-weight)+255*al*weight);
    }
  }
  // Unwrap the painted gold interior into a rectangular material for the
  // turning cone. Its two dark bands remain painted detail. The outer black
  // silhouette belongs only on the outside of the projected cone.
  const swatchW=112,swatchH=192;
  const rows=Array.from({length:hornHeight},()=>({lo:cell,hi:-1}));
  let tip=hornHeight,base=0;
  for(let k=0;k<tail;k++){
    const i=queue[k],x=i%cell,y=Math.floor(i/cell),row=rows[y];
    row.lo=Math.min(row.lo,x);row.hi=Math.max(row.hi,x);
    tip=Math.min(tip,y);base=Math.max(base,y);
  }
  for(let py=0;py<swatchH;py++)for(let px=0;px<swatchW;px++){
    const y=tip+2+(py+.5)/swatchH*(base-tip-4),iy=Math.floor(y),dy=y-iy;
    const dst=4*((4+py)*cell+4+px),u=(px+.5)/swatchW;
    for(let k=0;k<3;k++){
      let value=0;
      for(let j=0;j<2;j++){
        const row=rows[iy+j],inset=Math.min(2,(row.hi-row.lo)/3);
        const x=row.lo+inset+u*(row.hi-row.lo-2*inset),ix=Math.floor(x),dx=x-ix;
        const at=4*((iy+j)*cell+ix)+k;
        value+=(original[at]*(1-dx)+original[at+4]*dx)*(j?dy:1-dy);
      }
      horn[dst+k]=Math.round(value);
    }
    horn[dst+3]=255;
  }
  return {scalp,horn};
}

for(const [col,row] of views){
  const left=xs[col],top=ys[row],w=xs[col+1]-left,h=ys[row+1]-top;
  const outside=new Uint8Array(w*h),queue=new Int32Array(w*h);
  let head=0,tail=0;
  function visit(i){
    if(outside[i])return;
    const p=3*((top+Math.floor(i/w))*info.width+left+i%w);
    const r=data[p],g=data[p+1],b=data[p+2];
    if(Math.min(r,g,b)<112||Math.max(r,g,b)-Math.min(r,g,b)>32)return;
    outside[i]=1;queue[tail++]=i;
  }
  visit(0);
  while(head<tail){
    const i=queue[head++],x=i%w;
    if(x>0)visit(i-1);
    if(x+1<w)visit(i+1);
    if(i>=w)visit(i-w);
    if(i+w<w*h)visit(i+w);
  }
  const rgba=Buffer.alloc(w*h*4);
  let x0=w,y0=h,x1=0,y1=0;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x,s=3*((y+top)*info.width+x+left),dst=4*i;
    if(outside[i]&&outside[i-1]&&outside[i+1]&&outside[i-w]&&outside[i+w])continue;
    let r=data[s],g=data[s+1],b=data[s+2],a=255;
    if(outside[i]||outside[i-1]||outside[i+1]||outside[i-w]||outside[i+w]){
      // The outer ink stroke is black. Remove white-matte antialiasing.
      a=Math.max(0,Math.min(255,Math.round((253-(r+g+b)/3)*255/244)));
      r=g=b=9;
    }
    if(a<6)continue;
    rgba[dst]=r;rgba[dst+1]=g;rgba[dst+2]=b;rgba[dst+3]=a;
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  const face=await sharp(rgba,{raw:{width:w,height:h,channels:4}}).extract({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1})
    .resize({width:498,height:498,fit:'inside',kernel:'lanczos3'}).png().toBuffer({resolveWithObject:true});
  const index=tiles.length/2,dx=index%4*cell,dy=Math.floor(index/4)*(cell+hornHeight);
  const registered=await sharp({create:{width:cell,height:cell,channels:4,background:'#00000000'}})
    .composite([{input:face.data,left:Math.round((cell-face.info.width)/2),top:cell-7-face.info.height}])
    .raw().toBuffer();
  const {scalp,horn}=separateHorn(registered);
  tiles.push({input:scalp,raw:{width:cell,height:cell,channels:4},left:dx,top:dy},
    {input:horn,raw:{width:cell,height:hornHeight,channels:4},left:dx,top:dy+cell});
}
const atlas=await sharp({create:{width:4*cell,height:2*(cell+hornHeight),channels:4,background:{r:0,g:0,b:0,alpha:0}}})
  .composite(tiles).webp({quality:93,alphaQuality:100,smartSubsample:true,effort:6}).toBuffer();
await fs.writeFile(dest,atlas);
console.log(dest,atlas.length,'bytes');
