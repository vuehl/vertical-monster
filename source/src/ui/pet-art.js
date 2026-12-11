import {paintUmbrella} from './umbrella-art.js';
// Portraits are shared by the hatching card and the camp grid.
const ink='#392d3d';
function brushes(c){
  function finish(fill,stroke){
    c.fillStyle=fill;c.fill();
    if(stroke){c.lineWidth=stroke;c.strokeStyle=ink;c.stroke();}
  }
  const oval=(x,y,w,h,fill,stroke=0,turn=0)=>{
    c.beginPath();c.ellipse(x,y,w,h,turn,0,Math.PI*2);finish(fill,stroke);
  };
  const shape=(points,fill,stroke=0)=>{
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();finish(fill,stroke);
  };
  const spark=(x,y,r,color)=>shape([[x,y-r],[x+r*.28,y-r*.25],[x+r*.8,y],[x+r*.23,y+r*.21],
    [x,y+r],[x-r*.23,y+r*.21],[x-r*.8,y],[x-r*.28,y-r*.25]],color);
  return {oval,shape,spark};
}

export function paintPet(c,pet,x,y,size,redraw){
  if(pet.art==='umbrella')paintUmbrella(c,x,y,size,redraw);
}

export function paintGoldEgg(c,x,y,size){
  c.save();c.translate(x,y);c.scale(size/56,size/56);c.lineJoin='round';
  const {oval,shape,spark}=brushes(c);
  const glow=c.createRadialGradient(0,0,6,0,0,36);
  glow.addColorStop(0,'rgba(255,231,104,.92)');glow.addColorStop(1,'rgba(255,189,53,0)');
  oval(0,0,36,36,glow);oval(0,21,23,5,'rgba(64,36,17,.38)');
  oval(0,20,23,3.5,'#ffcf59');oval(0,20,18,2.4,'#ab641a');
  const gold=c.createLinearGradient(-16,-13,13,16);
  for(const [n,color] of [[0,'#fffdd3'],[.25,'#ffed76'],[.52,'#ffb923'],[.8,'#e47914'],[1,'#ffcc4c']])gold.addColorStop(n,color);
  c.beginPath();c.moveTo(0,-22);c.bezierCurveTo(14,-22,26,18,0,19);c.bezierCurveTo(-26,18,-14,-22,0,-22);
  c.fillStyle=gold;c.fill();c.lineWidth=2.5;c.strokeStyle='#703d20';c.stroke();
  c.lineWidth=1.1;c.strokeStyle='#fff2a6';c.stroke();
  oval(-6,-11,2.6,5,'#fffce0',0,.54);
  shape([[-14,5],[-8,9],[0,6],[8,9],[14,5],[13,10],[7,13],[0,10],[-7,13],[-13,10]],'#fff1a3');
  oval(0,4,5,3.6,'#834620');
  for(const [u,v] of [[-6,0],[-2.3,-3],[2.3,-3],[6,0]])oval(u,v,1.7,2.1,'#834620');
  spark(16,-14,8,'#fff9c9');spark(-19,2,4,'#fff9c9');spark(21,9,3,'#ffda63');
  c.restore();
}

// One movable HUD texture. Its pixels are cached while the projection follows
// the drop. At the edge an arrow replaces the egg, so it never implies contact.
export function petEggMarker(el,parent,run){
  let tile,last='';
  return ()=>{
    const room=run.survival,egg=room?.petEgg;
    if(!egg||run.state==='over'){
      if(tile){tile.remove();tile=null;last='';}
      return;
    }
    if(!tile){
      tile=el('canvas','zx-gold-egg',[],{width:352,height:228,'data-ui-layer':'gold-egg','data-static':'true',role:'status'});
      parent.append(tile);
    }
    const guided=run.ui.survivalGuideTarget?.()===egg;
    const player=run.player.pos,flight=!guided?Math.min(1,Math.max(0,(egg.age-.68)/.57))**2:0;
    const x=egg.x+(player.x-egg.x)*flight,z=egg.z+(player.z-egg.z)*flight;
    const point=run.ui.project(run,x,0,z),w=window.innerWidth,h=window.innerHeight;
    const ax=guided?point.x:Math.max(34,Math.min(w-34,point.x)),ay=guided?point.y:Math.max(174,Math.min(h-85,point.y));
    const off=ax!==point.x||ay!==point.y,angle=off?Math.round(Math.atan2(point.y-ay,point.x-ax)*8/Math.PI):0;
    const label='金蛋正在飞向你';
    const centerX=Math.max(88,Math.min(w-88,ax)),offset=Math.round(ax-centerX);
    const showPrompt=!guided && (off || room.guidePickup!==egg);
    const key=[showPrompt,off,angle,label,offset].join('/');
    if(key!==last){
      const c=tile.getContext('2d');c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,176,114);
      const {shape}=brushes(c);
      c.save();c.translate(offset,0);
      if(off){
        c.save();c.translate(88,80);c.rotate(angle*Math.PI/8);
        shape([[17,0],[-10,-13],[-5,0],[-10,13]],'#ffdb59',2.2);c.restore();
      }else{
        paintGoldEgg(c,88,80,56);
        if(showPrompt)shape([[81,39],[95,39],[88,48]],'#ffdc66',1.5);
      }
      c.restore();
      if(showPrompt){
        const cx=88;
        c.font='bold 12px sans-serif';c.textAlign='center';c.textBaseline='middle';
        const tw=Math.min(166,Math.ceil(c.measureText(label).width)+20);
        c.beginPath();c.roundRect(cx-tw/2,7,tw,26,10);c.fillStyle='rgba(48,32,38,.96)';c.fill();
        c.lineWidth=1.4;c.strokeStyle='#f8c157';c.stroke();c.fillStyle='#fff0ad';c.fillText(label,cx,20);
      }
      tile.setAttribute('aria-label',guided?'领取宠物金蛋':label);tile.dataset.frame=last=key;
    }
    const bob=guided||run.meta.profile.settings.reduceFlashes?0:Math.sin(egg.age*4)*3+Math.max(0,1-egg.age*2)*12;
    const transform='translate('+Math.round(centerX-88)+'px, '+Math.round(ay-100-bob)+'px)';
    if(tile.style.transform!==transform)tile.style.transform=transform;
  };
}
