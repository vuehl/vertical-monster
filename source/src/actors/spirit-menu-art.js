let image,ready,loaded=false;
// A separate menu illustration retains detail at high-DPI display sizes.
// Registration matches the original middle 128px cell, including its feet.
export function prepareSpiritMenu(){
  return ready??=new Promise((resolve,reject)=>{
    image=new Image();
    image.onload=()=>{loaded=true;image.onload=image.onerror=null;resolve(image);};
    image.onerror=()=>{ready=null;reject(Error('青坊主高清展示图加载失败'));};
    image.src='assets/glyphs/qingfangzhu-menu-hd.png';
  });
}
export function paintSpiritMenu(ctx,x,y,size){
  if(!loaded)return false;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,205,53,844,1121,x+13/128*size,y+3/128*size,101/128*size,122/128*size);
  return true;
}
