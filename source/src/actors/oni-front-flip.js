// Pitch the painted body around its horizontal axis. The side drawing gives
// each horizontal slice its depth, including the forward curve of the horn.
import {oniSlamTurns} from './small-oni-slam.js';

export const oniSlamViewFile='xiaoheipang-slam-hd.webp';
const flipFrames=24,fadeFrames=4;
const flipTiles=flipFrames+2*fadeFrames;
export const slamTiles=flipTiles+2,flipColumns=8,flipScale=1.5;
export function slamTile(frame,stance){
  return frame.sweep?flipTile(frame.turns):flipTiles+stance;
}
export function flipPhase(tile){
  if(tile>=flipTiles)return 0;
  if(tile<flipFrames)return tile;
  return tile<flipFrames+fadeFrames?tile-flipFrames:(flipFrames-(flipTiles-1-tile))%flipFrames;
}

export function flipTile(turns){
  const step=Math.round(turns*flipFrames),remaining=oniSlamTurns*flipFrames-step;
  if(step<fadeFrames)return flipFrames+step;
  if(remaining<fadeFrames)return flipTiles-1-remaining;
  return step%flipFrames;
}

// A head and its tapered wake lie on a helix around the same X axis as the
// body. Positive pitch carries the wind down the face and up behind the back.
function windRibbon(angle,offset,fromX,toX,radius,arc,thickness,flare){
  const points=[];
  for(let i=0;i<=48;i++){
    const t=i/48,x=fromX+(toX-fromX)*t;
    const a=angle+offset-(1-t)*arc;
    const r=radius*(1-.44*x*x)*(1+.065*Math.sin(4*t));
    const z=r*Math.sin(a),perspective=1+.16*z;
    const taper=Math.sin(Math.PI*t);
    points.push({x:x*perspective+flare*z*taper,y:-r*Math.cos(a)*perspective,z,
      width:thickness*taper**.65*(.17+1.1*t)});
  }
  for(let i=0;i<points.length;i++){
    const p=points[i],before=points[Math.max(0,i-1)],after=points[Math.min(i+1,points.length-1)];
    const dx=after.x-before.x,dy=after.y-before.y,length=Math.hypot(dx,dy);
    p.nx=-dy/length*p.width;p.ny=dx/length*p.width;
  }
  return points;
}

function paintWind(ctx,ribbons,front){
  function band(points,start,end,left,right,color){
    ctx.beginPath();
    for(let i=start;i<=end;i++){
      const p=points[i],x=p.x+left*p.nx,y=p.y+left*p.ny;
      if(i===start)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    for(let i=end;i>=start;i--){
      const p=points[i];ctx.lineTo(p.x+right*p.nx,p.y+right*p.ny);
    }
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  for(const points of ribbons){
    let start=0;
    for(let i=1;i<points.length;i++){
      const near=points[i].z+points[i-1].z>=0;
      if(near!==front){start=i;continue;}
      if(i+1<points.length && (points[i+1].z+points[i].z>=0)===front)continue;
      band(points,start,i,-1,1,front?'rgba(247,235,211,.16)':'rgba(247,235,211,.09)');
      band(points,start,i,-.65,.62,front?'rgba(255,246,225,.38)':'rgba(255,246,225,.25)');
      band(points,start,i,-.40,.01,front?'rgba(255,251,239,.28)':'rgba(255,251,239,.12)');
      start=i;
    }
  }
}

// The red channel points back to the original painting's vertical coordinate.
// Green selects the opposite face and blue carries the cap shade. Only geometry
// is rasterized here; the renderer samples the 512 px paintings per screen pixel.
function surfacePoint(y,cell,back,shade){
  const v=Math.max(0,Math.min(255,Math.round(255*(y+.5)/cell)));
  return v|(back?0xff00:0)|(shade<<16)|0xff000000;
}

// Only the painted body contributes to this mask. The wind can cross the rim
// without acquiring a gold edge of its own.
function paintGoldRim(art,mask,cell){
  const ink=mask.getContext('2d');
  ink.globalCompositeOperation='source-in';
  art.save();
  for(const [radius,color,opacity] of [[.043,'#ebc378',.07],[.024,'#ffe7a6',.57]]){
    ink.fillStyle=color;ink.fillRect(0,0,mask.width,mask.height);
    art.globalAlpha=opacity;
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6;
      art.drawImage(mask,cell*radius*Math.cos(angle),mask.height+cell*radius*Math.sin(angle));
    }
  }
  art.restore();
}

const viewProfiles=new WeakMap();

// Each atlas row stores the scalp followed by the original horn at its native
// vertical coordinates. Keeping the two surfaces separate also preserves the
// ink around the base when the horn passes in front of the face or behind it.
export function drawOniView(ctx,image,direction,layer,x,y,size){
  const n=image.width/4,row=image.height/2,h=layer?row-n:n;
  const inset=layer?n/4:0;
  ctx.drawImage(image,direction%4*n+inset,Math.floor(direction/4)*row+(layer?n:0),n-2*inset,h,
    x+size*inset/n,y,size*(n-2*inset)/n,size*h/n);
}

function profiles(image,cell){
  let data=viewProfiles.get(image);
  if(data)return data;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=cell;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  data=Array.from({length:8},(_,i)=>[0,1].map(layer=>{
    ctx.clearRect(0,0,cell,cell);
    drawOniView(ctx,image,i,layer,0,0,cell);
    const pixels=ctx.getImageData(0,0,cell,cell).data;
    const empty=()=>({lo:cell,hi:-1});
    const rows=Array.from({length:cell},empty),cols=Array.from({length:cell},empty);
    let top=cell,bottom=-1,left=cell,right=-1;
    for(let y=0;y<cell;y++)for(let x=0;x<cell;x++){
      if(pixels[4*(y*cell+x)+3]<88)continue;
      const row=rows[y],col=cols[x];
      row.lo=Math.min(row.lo,x);row.hi=x;
      col.lo=Math.min(col.lo,y);col.hi=y;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=y;
    }
    return {rows,cols,top,bottom,left,right};
  }));
  canvas.width=canvas.height=1;
  viewProfiles.set(image,data);return data;
}

function hornRow(profile,t){
  const y=profile.top+t*(profile.bottom-profile.top),lo=Math.floor(y),hi=Math.min(profile.bottom,lo+1);
  const a=profile.rows[lo],b=profile.rows[hi],f=y-lo;
  return {lo:a.lo+(b.lo-a.lo)*f,hi:a.hi+(b.hi-a.hi)*f,y};
}

function flipGeometry(image,direction,cell){
  const all=profiles(image,cell),front=all[direction],back=all[(direction+4)%8];
  const side=all[(direction+2)%8],opposite=all[(direction+6)%8],center=(cell-1)/2;
  const columns=Array.from({length:cell},(_,x)=>{
    let f=front[0].cols[x],b=back[0].cols[cell-1-x];
    if(f.hi<0&&b.hi<0)return null;
    if(f.hi<0)f=b;
    if(b.hi<0)b=f;
    const left=(front[0].left+cell-1-back[0].right)/2,right=(front[0].right+cell-1-back[0].left)/2;
    const sideLo=(side[0].left+cell-1-opposite[0].right)/2;
    const sideHi=(side[0].right+cell-1-opposite[0].left)/2;
    const cross=Math.sqrt(Math.max(0,1-((2*x-left-right)/(right-left+1))**2));
    return {f,b,cy:(f.lo+f.hi+b.lo+b.hi)/4,ry:(f.hi-f.lo+b.hi-b.lo+2)/4,
      cz:(sideHi+sideLo)/2-center,rz:Math.max(.5,(sideHi-sideLo+1)*cross/2)};
  });
  const horn=[];
  for(let y=front[1].top;y<=front[1].bottom;y++){
    const t=(y-front[1].top)/(front[1].bottom-front[1].top);
    const f=front[1].rows[y];
    const s=hornRow(side[1],t),o=hornRow(opposite[1],t);
    // All eight views are registered to the same floor. Mirror the opposite
    // silhouette into this coordinate system before measuring physical depth.
    const lo=(s.lo+cell-1-o.hi)/2-center,hi=(s.hi+cell-1-o.lo)/2-center;
    horn.push({y,t,cx:(f.hi+f.lo)/2,rx:(f.hi-f.lo+1)/2,cz:(hi+lo)/2,rz:(hi-lo+1)/2});
  }
  return {columns,horn};
}

function paintPhase(pixels,width,offset,geometry,phase,cell){
  const center=(cell-1)/2,angle=phase*2*Math.PI/flipFrames,c=Math.cos(angle),s=Math.sin(angle);
  const depth=new Float32Array(cell);
  for(let x=0;x<cell;x++){
    const {columns,horn}=geometry,col=columns[x],index=offset+x;
    depth.fill(-Infinity);
    if(col){
      const {f,b,cy,ry,cz,rz}=col,extent=Math.hypot(ry*c,rz*s),middle=center+(cy-center)*c+cz*s;
      const start=Math.max(0,Math.ceil(middle-extent-.5)),end=Math.min(cell-1,Math.floor(middle+extent+.5));
      for(let y=start;y<=end;y++){
        const coverage=Math.min(1,Math.max(0,extent+.5-Math.abs(y-middle)));
        const p=Math.max(-1,Math.min(1,(y-middle)/extent)),q=Math.sqrt(Math.max(0,1-p*p));
        const uy=(ry*c*p-rz*s*q)/extent,uz=(rz*s*p+ry*c*q)/extent;
        const rear=uz<0,face=rear?b:f;
        const originalY=(face.hi+face.lo+uy*(face.hi-face.lo))/2;
        depth[y]=-(cy+ry*uy-center)*s+(cz+rz*uz)*c;
        // The paper drawing has a black outline at the top and bottom. Across
        // the visible pole, blend into the ink-free scalp instead of stretching
        // that narrow outline into a black stripe across the middle of the head.
        const facing=Math.min(1,Math.max(0,(Math.abs(uz)-.23)/.52));
        const cap=Math.min(1,Math.abs(s)*2)*(1-facing*facing*(3-2*facing));
        const field=surfacePoint(originalY,cell,rear,16+Math.round(64*cap));
        pixels[index+y*width]=(field&0xffffff)|(Math.round(255*coverage)<<24);
      }
    }
    function edge(a,b,far,cap=false){
      const az=far?a.far:a.near,bz=cap?b.far:far?b.far:b.near;
      const ay=center+(a.y-center)*c+az*s,by=center+(b.y-center)*c+bz*s;
      const ad=-(a.y-center)*s+az*c,bd=-(b.y-center)*s+bz*c;
      const lo=Math.max(0,Math.round(Math.min(ay,by))),hi=Math.min(cell-1,Math.round(Math.max(ay,by)));
      for(let y=lo;y<=hi;y++){
        const t=Math.abs(by-ay)<.001?.5:Math.max(0,Math.min(1,(y-ay)/(by-ay)));
        const z=ad+(bd-ad)*t;
        if(z<depth[y])continue;
        depth[y]=z;
        const v=Math.round(255*(a.t+(b.t-a.t)*t)),u=Math.round(255*(a.u+(b.u-a.u)*t));
        const shade=Math.abs(s)*(cap&&a.t>.8?.44:far?.095:.035);
        pixels[index+y*width]=v|(u<<8)|((160+Math.round(64*shade))<<16)|0xff000000;
      }
    }
    let last=null;
    for(const row of horn){
      const nx=(x-row.cx)/row.rx;
      if(Math.abs(nx)>1){
        if(last)edge(last,last,false,true);
        last=null;continue;
      }
      const r=row.rz*Math.sqrt(Math.max(0,1-nx*nx));
      const point={y:row.y,t:row.t,u:(1+nx)/2,near:row.cz+r,far:row.cz-r};
      if(last){edge(last,point,false);edge(last,point,true);}
      else edge(point,point,false,true);
      last=point;
    }
    if(last)edge(last,last,false,true);
  }
  // Ink on the projected silhouette follows the single physical horn even
  // when its contour falls inside the originally painted face.
  for(let y=1;y<cell-1;y++)for(let x=1;x<cell-1;x++){
    const i=offset+y*width+x;
    if(((pixels[i]>>>16)&255)<150)continue;
    if([i-1,i+1,i-width,i+width].some(j=>((pixels[j]>>>16)&255)<150)){
      pixels[i]=(pixels[i]&0xff00ffff)|(214<<16);
    }
  }
}

export function paintOniFlipStrip(image,direction){
  const cell=144,artCell=72,phaseCols=6;
  const strip=document.createElement('canvas');
  strip.width=phaseCols*cell;strip.height=flipFrames/phaseCols*cell;
  const ctx=strip.getContext('2d',{willReadFrequently:true});
  const result=ctx.createImageData?ctx.createImageData(strip.width,strip.height):ctx.getImageData(0,0,strip.width,strip.height);
  const pixels=new Uint32Array(result.data.buffer,result.data.byteOffset);
  const geometry=flipGeometry(image,direction,cell);
  for(let phase=0;phase<flipFrames;phase++){
    const px=phase%phaseCols*cell,py=Math.floor(phase/phaseCols)*cell,offset=py*strip.width+px;
    if(phase===0||phase===flipFrames/2){
      for(let y=0;y<cell;y++){
        const at=offset+y*strip.width,value=surfacePoint(phase?cell-1-y:y,cell,phase!==0,0);
        pixels.fill(value,at,at+cell);
      }
    }else paintPhase(pixels,strip.width,offset,geometry,phase,cell);
  }
  ctx.putImageData(result,0,0);
  const body=document.createElement('canvas');body.width=strip.width;body.height=strip.height;
  const bodyInk=body.getContext('2d');bodyInk.drawImage(strip,0,0);
  for(const phase of [0,flipFrames/2]){
    const y=Math.floor(phase/phaseCols)*cell;
    bodyInk.save();bodyInk.translate(0,y);bodyInk.clearRect(0,0,cell,cell);
    if(phase){bodyInk.translate(cell,cell);bodyInk.scale(-1,-1);}
    const face=(direction+(phase?4:0))%8;
    drawOniView(bodyInk,image,face,0,0,0,cell);drawOniView(bodyInk,image,face,1,0,0,cell);
    bodyInk.restore();
  }
  const atlas=document.createElement('canvas'),tile=artCell*flipScale;
  const mask=document.createElement('canvas'),pad=(tile-artCell)/2;
  mask.width=flipColumns*tile;mask.height=Math.ceil(slamTiles/flipColumns)*tile;
  atlas.width=mask.width;atlas.height=2*mask.height;
  const warp=document.createElement('canvas'),density=cell/artCell;
  warp.width=mask.width*density;warp.height=mask.height*density;
  const lookup=warp.getContext('2d'),art=atlas.getContext('2d'),silhouette=mask.getContext('2d');
  lookup.scale(density,density);
  for(let i=0;i<flipTiles;i++){
    const phase=flipPhase(i),strength=i<flipFrames?1:(Math.min(i-flipFrames,flipTiles-1-i)+.25)/fadeFrames;
    const a=phase*2*Math.PI/flipFrames;
    const ribbons=[
      windRibbon(a,.35,-.57,.31,.61,4.92,.042,-.46),
      windRibbon(a,3.35,-.15,.55,.58,4.18,.032,.38),
      windRibbon(a,.04,-.64,-.21,.69,2.86,.016,-.20),
      windRibbon(a,3.65,.11,.64,.65,2.5,.013,.19),
      windRibbon(a,-.52,-.52,-.26,.65,1.43,.014,-.38),
      windRibbon(a,2.91,.24,.51,.62,1.12,.011,.30),
      windRibbon(a,1.88,-.39,.44,.64,4.42,.037,-.24),
      windRibbon(a,4.78,-.61,-.12,.66,2.70,.017,-.18),
      windRibbon(a,1.57,.20,.60,.67,1.35,.013,.22),
      windRibbon(a,5.16,-.48,.49,.62,4.38,.037,.31),
      windRibbon(a,.97,-.55,.04,.64,3.27,.030,-.32),
      windRibbon(a,4.14,.02,.59,.66,2.47,.018,.24),
      windRibbon(a,2.42,-.62,-.29,.67,1.56,.014,-.22),
      windRibbon(a,5.94,.24,.58,.64,1.06,.012,.20),
    ];
    const x=i%flipColumns*tile,y=Math.floor(i/flipColumns)*tile;
    const px=phase%phaseCols*cell,py=Math.floor(phase/phaseCols)*cell;
    lookup.drawImage(strip,px,py,cell,cell,x+pad,y+pad,artCell,artCell);
    silhouette.drawImage(body,px,py,cell,cell,x+pad,y+pad,artCell,artCell);
    art.save();art.translate(x+tile/2,y+tile/2);art.scale(artCell,artCell);
    art.globalAlpha=strength;paintWind(art,ribbons,false);
    art.globalAlpha=1;art.globalCompositeOperation='destination-out';
    art.drawImage(body,px,py,cell,cell,-.5,-.5,1,1);
    art.globalCompositeOperation='source-over';
    art.globalAlpha=strength;paintWind(art,ribbons,true);
    art.restore();
  }
  // The two upright poses share the same padding and foot anchor as the turns.
  for(let stance=0;stance<2;stance++){
    const i=flipTiles+stance,x=i%flipColumns*tile+pad,y=Math.floor(i/flipColumns)*tile+pad;
    lookup.drawImage(strip,0,0,cell,cell,x,y,artCell,artCell);
    silhouette.drawImage(body,0,0,cell,cell,x,y,artCell,artCell);
  }
  paintGoldRim(art,mask,artCell);
  for(const canvas of [body,strip,mask])canvas.width=canvas.height=1;
  return {art:atlas,warp};
}
