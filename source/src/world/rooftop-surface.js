import {y as Geometry,v as Attribute} from '../vendor/three-DmSYIDKK.js';
const clamp=x=>Math.max(0,Math.min(1,x));
// A shallow rear boarding step leaves the central graffiti square level.
export const rooftopGroundY=(x,z)=>1.2*clamp((-z-19)/4)*clamp((z+28)/2);
export function rooftopFloorGeometry(){
  const positions=[],uv=[],indices=[];
  for(let z=-28;z<28;z++)for(let x=-26;x<26;x+=2){
    const i=positions.length/3;
    for(const [px,pz] of [[x,z],[x,z+1],[x+2,z],[x+2,z+1]]){positions.push(px,rooftopGroundY(px,pz)-.025,pz);uv.push((px+26)/52,(28-pz)/56);}
    indices.push(i,i+1,i+2,i+2,i+1,i+3);
  }
  const g=new Geometry();g.setAttribute('position',new Attribute(new Float32Array(positions),3));g.setAttribute('uv',new Attribute(new Float32Array(uv),2));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function canopyGeometry(cx,y,z1,z2,rise=16,radius=16){
  const p=[],uv=[],ix=[];
  for(let i=0;i<=36;i++){
    const a=i/36*Math.PI,x=cx+Math.cos(a)*radius,h=y+Math.sin(a)*rise;
    p.push(x,h,z1,x,h,z2);uv.push(i/36,0,i/36,1);if(i<36){const n=i*2;ix.push(n,n+1,n+2,n+2,n+1,n+3);}
  }
  const g=new Geometry();g.setAttribute('position',new Attribute(new Float32Array(p),3));g.setAttribute('uv',new Attribute(new Float32Array(uv),2));g.setIndex(ix);g.computeVertexNormals();return g;
}
