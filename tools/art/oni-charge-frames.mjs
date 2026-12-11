import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

function silhouette(image,x,y,cell){
  let alpha=0,bottom=0;
  for(let row=0;row<cell;row++)for(let col=0;col<cell;col++){
    const coverage=image.data[((y+row)*image.info.width+x+col)*4+3];
    alpha+=coverage;
    if(coverage)bottom=row;
  }
  if(!alpha)throw Error('Empty horn charge or standing frame');
  return {alpha,bottom};
}

// Different transparent margins in the two sheets must not change the actor's
// mass or lift it off the ground. Compute once on the host, never on the phone.
export async function writeOniChargeFrames(root){
  const pub=path.join(root,'resources/public');
  const [walk,strike]=await Promise.all(['xiaoheipang.webp','xiaoheipang-strike.webp'].map(name=>
    sharp(path.join(pub,'assets/glyphs',name)).ensureAlpha().raw().toBuffer({resolveWithObject:true})));
  const directions=8,walkCell=(walk.info.height-directions)/directions,cell=strike.info.height/directions;
  const columns=strike.info.width/cell;
  if(!Number.isInteger(walkCell)||!Number.isInteger(cell)||columns!==10)throw Error('Unexpected small oni atlas layout');
  const frames=Array.from({length:directions},(_,row)=>{
    // The last eight scanlines of the walk sheet store pose and stretch for each direction.
    const meta=(walkCell*directions+row)*walk.info.width*4;
    const width=walk.data[meta]/144,height=walk.data[meta+1]/144;
    const idle=silhouette(walk,(walk.data[meta+2]>>7)*walkCell,row*walkCell,walkCell);
    return Array.from({length:columns},(_,col)=>{
      const pose=silhouette(strike,col*cell,row*cell,cell);
      const ratio=Math.sqrt(idle.alpha/pose.alpha);
      const foot=Math.min(cell-1,pose.bottom+Math.round((walkCell-1-idle.bottom)/ratio));
      const unit=ratio/(walkCell-1);
      return [foot,+(width*unit*(cell-1)).toFixed(5),+(height*unit*foot).toFixed(5)];
    });
  });
  const dest=path.join(pub,'config/xiaoheipang-strike.json');
  const json=JSON.stringify({cell,columns,frames})+'\n';
  if(!fs.existsSync(dest)||fs.readFileSync(dest,'utf8')!==json)fs.writeFileSync(dest,json);
}
