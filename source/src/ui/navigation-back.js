// Logical units on the same 360-wide safe area as the camp canvas.
export const backBounds={left:6,bottom:5,width:55,height:44};

export function drawBackFace(c,x,y){
  c.save();c.translate(x,y);
  function plate(dy,color){
    c.beginPath();c.roundRect(6,6+dy,43,30,10);c.fillStyle=color;c.fill();
  }
  plate(2,'#523842');plate(0,'#f7e6c6');c.strokeStyle='#a57c57';c.lineWidth=1.5;c.stroke();
  c.beginPath();c.moveTo(19,18);c.lineTo(30,18);
  c.bezierCurveTo(39,18,37,29,28,29);c.lineTo(24,29);
  c.strokeStyle='#704832';c.lineWidth=3.5;c.lineCap='round';c.stroke();
  c.beginPath();c.moveTo(17,18);c.lineTo(25,11);c.lineTo(25,25);c.closePath();c.fillStyle='#704832';c.fill();c.restore();
}

export function dockBack(root,button,label){
  const {left,bottom,width,height}=backBounds,scale=(window.entryViewport?.().w||window.innerWidth)/360;
  const art=document.createElement('canvas');art.width=width*2;art.height=height*2;
  art.dataset.static='true';art.setAttribute('aria-hidden','true');
  Object.assign(art.style,{width:'100%',height:'100%',pointerEvents:'none',display:'block'});
  const c=art.getContext('2d');c.scale(2,2);drawBackFace(c,0,0);
  button.setAttribute('aria-label',label||button.getAttribute('aria-label')||'返回');button.dataset.paperSurface='flat';
  button.className='game-nav-back';button.replaceChildren(art);
  Object.assign(button.style,{position:'absolute',left:left*scale+'px',bottom:bottom*scale+'px',
    width:width*scale+'px',height:height*scale+'px',minWidth:'0',minHeight:'0',padding:'0',margin:'0',border:'0',
    display:'block',background:'transparent',boxShadow:'none',zIndex:'8'});
  root.append(button);
}
