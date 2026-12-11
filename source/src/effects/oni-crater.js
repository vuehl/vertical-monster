// The opening, broken shelves and exposed rock faces share one model in both
// views. Coordinates are hundredths of the fracture radius, with Y upward.
export const craterMouth=[[63,-13],[49,1],[52,14],[27,37],[-5,43],[-28,34],[-35,23],[-54,17],[-59,-12],[-40,-19],[-34,-41],[-7,-48],[9,-38],[31,-46],[45,-27]];
export const craterSettle=age=>1-.78*(1-Math.min(1,age/.18))**3;
const point=(xz,y=0,s=1)=>[xz[0]*s,y,xz[1]*s];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const inner=[],outer=[],plates=[];
const face=(list,color,...points)=>list.push({color,points});
const lip=craterMouth.map(p=>point(p));
const shelf=craterMouth.map((p,i)=>point(p,-15-(i*7%10),.83+(i%3)*.035));
const floor=craterMouth.map((p,i)=>[p[0]*.55-5,-48-(i*3%9),p[1]*.55-3]);
const upperTones=['#67534c','#826d60','#5c4c49','#907763','#735b51'];
const lowerTones=['#443735','#50403b','#392f31','#58483f'];
const slabHeights=[7,0,10,17,0,9,0,13,0,6,10,0,0,13,0];
const capTones=['#b6aa99','#cfbfa7','#bdad99','#a7998c'];
for(let i=0;i<lip.length;i++){
  const j=(i+1)%lip.length,a=lip[i],b=lip[j],s=shelf[i],t=shelf[j],p=floor[i],q=floor[j];
  face(inner,i%3===0?'#352b2e':'#2b262a',[-7,-58,-2],p,q);
  face(inner,lowerTones[i%4],s,t,q,p);
  face(inner,upperTones[i%5],a,b,t);
  face(inner,upperTones[(i+1)%5],a,t,s);
  // A narrow sediment band breaks up the tallest exposed wall faces.
  if(i%3!==0)face(inner,'#594940',mix(a,s,.42),mix(b,t,.57),mix(b,t,.65),mix(a,s,.49));
  const h=slabHeights[i];
  if(!h)continue;
  const faces=[];
  const baseA=mix(a,b,.08),baseB=mix(a,b,.89);
  const left=point([baseA[0],baseA[2]],h,.93),right=point([baseB[0],baseB[2]],h*.63,.95);
  const backA=point([baseA[0],baseA[2]],.5,1.23+(i%2)*.19);
  const backB=point([baseB[0],baseB[2]],1.2,1.27+(i%3)*.10);
  const corner=mix(backA,backB,.33+(i%3)*.1);corner[0]*=1.11;corner[2]*=1.11;corner[1]=2;
  const top=[backA,corner,backB,right,left];
  for(let k=0;k<top.length;k++){
    const u=top[k],v=top[(k+1)%top.length];
    face(faces,k===3?'#574942':'#756257',v,u,[u[0],0,u[2]],[v[0],0,v[2]]);
  }
  face(faces,capTones[i%4],backA,corner,right,left);
  face(faces,capTones[(i+1)%4],corner,backB,right);
  const nick=mix(left,right,.68),crease=mix(nick,corner,.31);
  face(faces,'#e2d2b9',left,nick,mix(nick,corner,.075),mix(left,backA,.12));
  face(faces,'#69594e',nick,mix(nick,right,.07),crease,mix(crease,backB,.28));
  plates.push({z:(a[2]+b[2])/2,top,faces});
}

// Keep the floor under the walls, and draw nearer plates over the far ones.
const average=(f,axis)=>f.points.reduce((sum,p)=>sum+p[axis],0)/f.points.length;
inner.sort((a,b)=>average(a,1)-average(b,1));
plates.sort((a,b)=>a.z-b.z);
for(const plate of plates)outer.push(...plate.faces);
export const craterFaces=[...inner,...outer];
export const innerFaceCount=inner.length;
export function mouthPath(c){
  c.beginPath();c.moveTo(...craterMouth[0]);
  for(let i=1;i<craterMouth.length;i++)c.lineTo(...craterMouth[i]);
  c.closePath();
}
export function paintRimShadows(c){
  for(const {top} of plates){
    c.beginPath();
    top.forEach(([x,h,z],i)=>{
      const sx=x+h*.32,sz=z+h*.56;
      if(i)c.lineTo(sx,sz);else c.moveTo(sx,sz);
    });
    c.closePath();c.fillStyle='rgba(43,33,32,.43)';c.fill();
  }
}

export function paintMenuCrater(c,radius,age){
  c.save();c.scale(radius/100,radius/100);
  const depth=craterSettle(age)*Math.sqrt(3); // Floor ellipse has a 1:2 aspect.
  function draw({points,color}){
    const xy=points.map(([x,y,z])=>[x,z-depth*y]);
    const area=xy.reduce((sum,[x,y],i)=>{
      const next=xy[(i+1)%xy.length];return sum+x*next[1]-y*next[0];
    },0);
    if(area<=0)return;
    c.beginPath();c.moveTo(...xy[0]);
    for(let i=1;i<xy.length;i++)c.lineTo(...xy[i]);
    c.closePath();c.fillStyle=color;c.fill();
  }
  c.save();mouthPath(c);c.clip();inner.forEach(draw);c.restore();
  outer.forEach(draw);c.restore();
}
