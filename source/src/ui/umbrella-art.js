// Original, precomposited 48-frame pet atlas supplied by the artist.
export const umbrellaAtlas={columns:8,rows:6,cell:256,frames:48,foot:230/256,standingHeight:143/256};
let picture,loaded=false,pending;
const listeners=new Set();
export function prepareUmbrellaArt(){
  if(pending)return pending;
  pending=new Promise((resolve,reject)=>{
    picture=new Image();
    picture.onload=()=>{loaded=true;picture.onload=picture.onerror=null;resolve(picture);
      for(const redraw of listeners)redraw();listeners.clear();window.invalidateUI?.();};
    picture.onerror=()=>{pending=null;listeners.clear();reject(Error('小伞图集加载失败'));};
    picture.src='assets/glyphs/umbrella-pet.png';
  });
  return pending;
}
export function paintUmbrella(c,x,y,size,redraw){
  if(!loaded){if(redraw)listeners.add(redraw);prepareUmbrellaArt().catch(()=>{});return;}
  // Fit the opaque standing figure, keeping the original transparent edge.
  const scale=size/158,w=146*scale,h=143*scale;
  c.drawImage(picture,54,87,146,143,x+(size-w)/2,y+(size-h)/2,w,h);
}
