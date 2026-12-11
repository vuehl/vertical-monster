import {crystalNames} from '../data/companion-progress.js';
export const currencyNames={...crystalNames,feed:'灵露'};
export function currencyIcon(c,key,x,y,size){
  c.save();c.translate(x,y);c.scale(size/20,size/20);
  function face(points,fill,stroke){
    c.beginPath();points.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.closePath();
    c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=1.1;c.strokeStyle=stroke;c.stroke();}
  }
  if(key==='feed'){
    c.beginPath();c.moveTo(10,1);c.bezierCurveTo(9,6,3,9,3,13);c.bezierCurveTo(3,21,17,21,17,13);c.bezierCurveTo(17,9,12,5,10,1);
    c.fillStyle='#59ba9b';c.fill();c.lineWidth=1.3;c.strokeStyle='#30584b';c.stroke();
    c.beginPath();c.moveTo(9,8);c.quadraticCurveTo(5,12,7,15);c.strokeStyle='#d8ffde';c.lineWidth=2;c.stroke();
  }else if(key==='high'){
    face([[1,8],[5,7],[11,16],[8,19],[3,16]],'#aa77d6','#513758');
    face([[12,12],[17,5],[19,7],[18,15],[11,19]],'#c297ed','#513758');
    face([[6,7],[11,1],[15,6],[12,17],[9,19]],'#ad75e0','#513758');
    face([[11,2],[13,6],[9,16],[8,8]],'#ead6ff');
  }else{
    face([[3,12],[8,3],[15,1],[17,8],[12,17],[5,19]],'#68c8e2','#344d6a');
    face([[8,4],[14,2],[11,7],[5,16]],'#dbf6ff');
    face([[15,3],[16,8],[11,16],[8,18],[12,9]],'#4094bd');
  }
  c.restore();
}
export function currencyLine(c,key,value,prefix,x,y,size,color,align='center'){
  c.save();c.font='bold '+size+'px sans-serif';c.textAlign='left';c.textBaseline='middle';c.fillStyle=color;
  const iconSize=size+4,gap=4,lead=prefix?c.measureText(prefix).width+gap:0;
  const width=lead+iconSize+gap+c.measureText(String(value)).width;
  const left=align==='center'?x-width/2:x;
  if(prefix)c.fillText(prefix,left,y);
  currencyIcon(c,key,left+lead,y-iconSize/2,iconSize);c.fillText(String(value),left+lead+iconSize+gap,y);c.restore();
}
export function currencyReceipt(prefix,entries){
  const canvas=document.createElement('canvas');canvas.width=540;canvas.height=50;canvas.style.width='270px';canvas.style.height='25px';
  canvas.setAttribute('aria-label',prefix+' '+entries.map(([k,n])=>currencyNames[k]+' '+n).join(' '));
  const c=canvas.getContext('2d');c.scale(2,2);c.font='bold 13px sans-serif';c.textBaseline='middle';c.fillStyle='#634e47';
  const width=entries.reduce((w,[,n])=>w+22+c.measureText(String(n)).width+7,c.measureText(prefix).width+6);
  let x=(270-width)/2;c.fillText(prefix,x,13);x+=c.measureText(prefix).width+6;
  for(const [key,n] of entries){currencyLine(c,key,n,'',x,13,13,'#634e47','left');x+=29+c.measureText(String(n)).width;}
  return canvas;
}
