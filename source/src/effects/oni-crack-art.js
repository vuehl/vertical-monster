import {mouthPath,paintRimShadows} from './oni-crater.js';

export const oniCrackLife=1.65;
export const crackReach=age=>1.04-.69*(1-Math.min(1,age/.16))**2;
export const crackOpacity=age=>1-Math.min(1,Math.max(0,(age-1.02)/(oniCrackLife-1.02)));

// Each fork starts at a bend in its parent. Taper the cut and its sunlit lip
// together so the outer tips end as hairline fractures.
function seamPainter(ctx){
  return function seam(points,width,cleft=false){
    const left=[],rim=[],right=[];
    for(let i=0;i<points.length;i++){
      const [x,y]=points[i],p=points[Math.max(0,i-1)],q=points[Math.min(i+1,points.length-1)];
      const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);
      const w=width*(1-i/(points.length-1))*(i%2?.84:1);
      const nx=-dy*w/len,ny=dx*w/len;
      left.push([x-nx,y-ny]);right.push([x+nx,y+ny]);rim.push([x+1.72*nx,y+1.72*ny]);
    }
    function fill(a,b,color){
      ctx.beginPath();ctx.moveTo(...a[0]);
      for(let i=1;i<a.length;i++)ctx.lineTo(...a[i]);
      for(let i=b.length-1;i>=0;i--)ctx.lineTo(...b[i]);
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    }
    fill(right,rim,'#dec4a2');fill(left,right,'#42312d');
    if(cleft)fill(left,points,'#77665a');
  };
}

let art,hairlines;
export const hairlineLife=.76,hairlineScale=.58;
export const hairlineReach=age=>Math.min(1,.16+age/.09);
export const hairlineOpacity=age=>Math.max(0,Math.min(1,(hairlineLife-age)/.32));
export function hairlineArt(){
  if(hairlines)return hairlines;
  hairlines=document.createElement('canvas');hairlines.width=hairlines.height=192;
  const ctx=hairlines.getContext('2d');
  ctx.translate(96,96);ctx.scale(.96,.96);
  const seam=seamPainter(ctx);
  seam([[-4,1],[16,-7],[28,-4],[40,-15],[58,-12],[74,-24],[94,-25]],3.2);
  seam([[40,-15],[44,-27],[54,-35]],1.6);
  seam([[2,1],[-8,18],[-5,30],[-19,40],[-18,54],[-37,71]],2.9);
  seam([[-19,40],[-30,40],[-40,49]],1.5);
  seam([[-3,1],[-22,-9],[-32,-6],[-50,-18],[-63,-15],[-79,-26]],2.7);
  seam([[6,3],[21,14],[33,14],[46,28]],2);
  return hairlines;
}
export function paintHairlines(ctx,radius,age,angle){
  const r=radius*hairlineScale;
  ctx.save();ctx.rotate(angle);
  ctx.beginPath();ctx.arc(0,0,r*hairlineReach(age),0,Math.PI*2);ctx.clip();
  ctx.globalAlpha*=hairlineOpacity(age);ctx.drawImage(hairlineArt(),-r,-r,2*r,2*r);ctx.restore();
}
export function oniCrackArt(){
  if(art)return art;
  art=document.createElement('canvas');art.width=art.height=256;
  const ctx=art.getContext('2d');
  ctx.translate(128,128);ctx.scale(1.28,1.28);
  const seam=seamPainter(ctx);
  const arms=[
    [[0,0],[15,-5],[28,-2],[42,-12],[62,-10],[78,-20],[96,-18]],
    [[4,2],[18,15],[31,16],[36,30],[55,40],[61,54]],
    [[-2,1],[-7,18],[-3,32],[-15,47],[-12,67],[-25,86]],
    [[-2,0],[-21,9],[-31,21],[-51,20],[-68,33],[-87,36]],
    [[0,0],[-19,-10],[-34,-8],[-52,-22],[-70,-19],[-91,-29]],
    [[-1,-2],[-9,-17],[-5,-29],[-17,-42],[-20,-61]],
    [[2,-1],[13,-16],[15,-31],[31,-44],[35,-63],[49,-81]],
  ];
  const tips=[[56,-31],[26,43],[12,60],[-46,42],[-52,-43],[-32,-36],[49,-40]];
  arms.forEach((arm,i)=>{
    const p=arm[3],tip=tips[i],side=i%2?3:-3;
    seam([p,[(p[0]+tip[0])/2+side,(p[1]+tip[1])/2-side],tip],1.8);
    seam(arm,i%3===1?3.6:4.45);
    if(i===0||i===2||i===4||i===6)seam(arm.slice(2),i===4?8:6.4,true);
  });
  seam([[15,-5],[12,4],[18,15]],1.7);
  seam([[-19,-10],[-14,0],[-21,9]],1.5);
  seam([[-3,32],[8,24],[18,15]],1.3);
  paintRimShadows(ctx);mouthPath(ctx);ctx.fillStyle='#272226';ctx.fill();
  return art;
}
