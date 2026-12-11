// Keep the supplied atlas unchanged. Circular canvas paths regularize its
// hand-painted perimeter without adding another decorative frame.
const frames={
  fire:{x:35,y:41,w:228,h:227},
  slam:{x:288,y:41,w:227,h:227},
};
let atlas,loading,outline,artClip;
export const referenceUltimate=key=>Object.hasOwn(frames,key);
export function prepareUltimateArt(){
  if(!loading)loading=new Promise((resolve,reject)=>{
    atlas=new Image();
    atlas.onload=()=>resolve(atlas);
    atlas.onerror=()=>reject(new Error('Ultimate icon atlas failed to load'));
    atlas.src='/assets/ui/ultimate-icons.png';
  });
  return loading;
}
export function drawReferenceUltimate(ctx,key,x,y,side){
  if(!atlas?.complete||!atlas.naturalWidth)return false;
  const f=frames[key];
  if(!outline){
    outline=new Path2D();outline.arc(42,42,42,0,Math.PI*2);outline.closePath();
    // Stay inside the painted edge so the grey atlas surround cannot leak in.
    artClip=new Path2D();artClip.arc(42,42,40.4,0,Math.PI*2);artClip.closePath();
  }
  ctx.save();ctx.translate(x,y);ctx.scale(side/84,side/84);
  ctx.fillStyle='#292a28';ctx.fill(outline);
  ctx.clip(artClip);ctx.drawImage(atlas,f.x,f.y,f.w,f.h,0,0,84,84);ctx.restore();
  return true;
}
