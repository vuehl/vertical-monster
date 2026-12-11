// Append a single-radius rectangle without relying on native roundRect or
// arcTo. In particular, a square image clip must have a nonempty interior.
export function roundRectPath(ctx,x,y,w,h,radius=0){
  const r=Math.min(Math.max(0,radius),Math.abs(w)/2,Math.abs(h)/2);
  if(!r){ctx.rect(x,y,w,h);return;}
  const right=x+w,bottom=y+h,rx=Math.sign(w)*r,ry=Math.sign(h)*r;
  // Cubic quarter circles, with signed offsets to preserve the path winding.
  const corner=1-0.5522847498307936,cx=corner*rx,cy=corner*ry;
  ctx.moveTo(x+rx,y);
  ctx.lineTo(right-rx,y);ctx.bezierCurveTo(right-cx,y,right,y+cy,right,y+ry);
  ctx.lineTo(right,bottom-ry);ctx.bezierCurveTo(right,bottom-cy,right-cx,bottom,right-rx,bottom);
  ctx.lineTo(x+rx,bottom);ctx.bezierCurveTo(x+cx,bottom,x,bottom-cy,x,bottom-ry);
  ctx.lineTo(x,y+ry);ctx.bezierCurveTo(x,y+cy,x+cx,y,x+rx,y);
  ctx.closePath();
}

// Canvas 2D on the device accepts paths traced on the context. The desktop
// renderer also uses immutable Path2D shapes for rank shields.
export class CanvasPath {
  constructor(svg) {
    this.ops=[];
    if(typeof svg!=='string')return;
    const tokens=svg.match(/[MLHVCZ]|-?\d*\.?\d+/gi)||[];
    let x=0,y=0,i=0;
    while(i<tokens.length){
      const op=tokens[i++].toUpperCase(),n=()=>+tokens[i++];
      if(op==='M'||op==='L'){x=n();y=n();this[op==='M'?'moveTo':'lineTo'](x,y);}
      else if(op==='H'){x=n();this.lineTo(x,y);}
      else if(op==='V'){y=n();this.lineTo(x,y);}
      else if(op==='C'){const a=n(),b=n(),c=n(),d=n();x=n();y=n();this.bezierCurveTo(a,b,c,d,x,y);}
      else if(op==='Z')this.closePath();
      else throw Error('Unsupported shield path command '+op);
    }
  }
  trace(ctx){ctx.beginPath();for(const [op,args] of this.ops)ctx[op](...args);}
}
for(const op of ['moveTo','lineTo','bezierCurveTo','quadraticCurveTo','arc','closePath']) {
  CanvasPath.prototype[op]=function(...args){this.ops.push([op,args]);};
}
