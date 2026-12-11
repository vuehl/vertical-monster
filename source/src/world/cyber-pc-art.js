import {b as CanvasTexture,ot as SRGB} from '../vendor/three-DmSYIDKK.js';

const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
function line(g,points,color,width=1){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();
  points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
}
function panel(g,x,y,w,h,cut=14){
  g.beginPath();g.moveTo(x+cut,y);g.lineTo(x+w-cut,y);g.lineTo(x+w,y+cut);
  g.lineTo(x+w,y+h-cut);g.lineTo(x+w-cut,y+h);g.lineTo(x+cut,y+h);
  g.lineTo(x,y+h-cut);g.lineTo(x,y+cut);g.closePath();
}
export function ownCyberTexture(t,c,name){
  const map=new CanvasTexture(c);map.colorSpace=SRGB;map.name=name;
  map.anisotropy=4;t.deskOwned.push(map);return map;
}
export function gpuSurface(stage){
  const c=canvas(1536,1536),g=c.getContext('2d');
  const metal=g.createLinearGradient(0,0,1536,1536);
  metal.addColorStop(0,'#324451');metal.addColorStop(.36,'#253542');metal.addColorStop(.66,'#1b2936');metal.addColorStop(1,'#394657');
  g.fillStyle=metal;g.fillRect(0,0,1536,1536);
  // Fine etched aluminium, a dark central water block, and quiet traces.
  g.fillStyle='#b0e2ff05';for(let y=0;y<1536;y+=3)g.fillRect(0,y,1536,1);
  for(let i=0;i<7;i++){
    const k=29+i*12;
    line(g,[[k,450+k],[k,180+k],[180+k,k],[1356-k,k],[1536-k,180+k],[1536-k,1070-k]],i%3===0?'#54828d':'#405b67',i%3===0?3:1.4);
    line(g,[[k,1450-k],[k,1110-k],[200+k,925-k]],'#456774',2);
    line(g,[[1536-k,1510-k],[420+k,1510-k],[290+k,1380-k]],'#496571',1.6);
  }
  g.fillStyle='#192530';g.strokeStyle='#607583';g.lineWidth=2;
  panel(g,344,390,848,756,48);g.fill();g.stroke();
  const inset=g.createLinearGradient(380,400,1120,1130);inset.addColorStop(0,'#354656');inset.addColorStop(.45,'#25313f');inset.addColorStop(1,'#1a2633');
  g.fillStyle=inset;panel(g,362,408,812,720,36);g.fill();
  g.fillStyle='#6f8d9c16';
  for(let x=382;x<1150;x+=14)g.fillRect(x,430,1,677);
  for(const y of [450,1082]){
    line(g,[[410,y],[505,y],[528,y+(y<700?22:-22)],[1002,y+(y<700?22:-22)],[1024,y],[1126,y]],'#5b7c8b',2);
    for(let i=0;i<10;i++)g.fillRect(700+i*9,y-4,4,8);
  }
  // Flush fasteners have no gameplay collision.
  for(const x of [150,1386,385,1151])for(const y of [190,1346]){
    g.fillStyle='#0c1720';g.beginPath();g.arc(x,y,13,0,Math.PI*2);g.fill();
    g.strokeStyle='#6f8492';g.lineWidth=2;g.stroke();line(g,[[x-6,y-6],[x+6,y+6]],'#94a9b4',2);
  }
  for(let row=0;row<13;row++){
    const y=260+row*79,offset=(row%3)*23;
    for(const flip of [false,true]){
      g.save();if(flip){g.translate(1536,0);g.scale(-1,1);}
      line(g,[[90,y],[160+offset,y],[213+offset,y+38],[302,y+38]],'#607f8c',1.6);
      g.fillStyle='#6da3ad';g.fillRect(296,y+34,6,8);
      for(let j=0;j<5;j++)g.fillRect(96+j*8,y+16,3,2);g.restore();
    }
  }
  g.textAlign='center';g.fillStyle='#718c9b';g.font='bold 65px sans-serif';g.fillText('N E X U S',768,720);
  g.fillStyle='#4f768b';g.font='19px monospace';g.fillText('LIQUID COOLED / GRAPHICS CORE',768,764);
  g.fillStyle='#547a8e';g.font='bold 34px monospace';g.fillText('RTX / '+String(stage).padStart(2,'0'),768,872);
  line(g,[[615,945],[920,945]],'#526f7e',2);
  g.font='17px monospace';g.fillText('CAUTION  /  HIGH ENERGY BUS',768,989);
  g.textAlign='left';g.fillStyle='#7794a4';g.font='19px monospace';g.fillText('NEXUS INDUSTRIES',106,1450);
  g.textAlign='right';g.fillText('48V  //  GPU DECK  '+String(stage).padStart(2,'0'),1430,1450);
  for(let i=0;i<35;i++)g.fillRect(112+i*6,1390,i%4===0?3:1,26);
  return c;
}
export function technicalLabel(t,title,subtitle='',color='#b1e8fa'){
  const c=canvas(512,160),g=c.getContext('2d');
  g.fillStyle='#0b1521';g.fillRect(0,0,512,160);
  g.strokeStyle='#2a5668';g.lineWidth=3;panel(g,5,5,502,150,16);g.stroke();
  g.fillStyle=color;g.textAlign='center';g.font='bold 52px sans-serif';g.fillText(title,256,77);
  g.fillStyle='#6e92ab';g.font='20px monospace';g.fillText(subtitle,256,122);
  return ownCyberTexture(t,c,'cyber/'+title);
}
