import {b as CanvasTexture,ot as SRGB} from '../vendor/three-DmSYIDKK.js';
function ownCanvasTexture(owner,c){
  const texture=new CanvasTexture(c);
  texture.colorSpace=SRGB;texture.anisotropy=4;owner.deskOwned.push(texture);
  return texture;
}
export function labelTexture(owner,title,subtitle='',color='#6df1bf'){
  const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.fillStyle='#101d2a';g.fillRect(0,0,512,256);
  g.strokeStyle=color;g.lineWidth=9;g.strokeRect(14,14,484,228);g.shadowColor=color;g.shadowBlur=14;g.fillStyle=color;g.font='bold 74px sans-serif';g.textAlign='center';g.fillText(title,256,116);g.font='24px sans-serif';g.fillText(subtitle,256,184);return ownCanvasTexture(owner,c);
}
export function weatheredMetal(t){
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#b3bfb6';g.fillRect(0,0,1024,1024);
  let seed=331;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<6000;i++){
    const x=rnd()*1024,y=rnd()*1024;
    g.fillStyle=i%3?'#779a8b':'#a29068';g.globalAlpha=.08+rnd()*.2;g.beginPath();g.ellipse(x,y,.5+rnd()*2,.4+rnd()*1.4,0,0,Math.PI*2);g.fill();
  }
  for(let i=0;i<230;i++){const x=rnd()*1024,y=rnd()*1024;g.strokeStyle=i%2?'#728b80':'#d1d2bb';g.globalAlpha=.3;g.lineWidth=.6+rnd();g.beginPath();g.moveTo(x,y);g.lineTo(x+15+rnd()*70,y+rnd()*3);g.stroke();}
  g.globalAlpha=1;g.strokeStyle='#7c958b';g.lineWidth=2;g.strokeRect(3,3,1018,1018);
  return ownCanvasTexture(t,c);
}
