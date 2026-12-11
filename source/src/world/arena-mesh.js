// Small, batched meshes for the painted metal arena. No runtime canvas assets.
import {y as BufferGeometry,v as Attribute,K as Mesh,q as Material,ht as Vector3,w as Color} from '../vendor/three-DmSYIDKK.js';
const up=new Vector3(0,1,0),sun=new Vector3(-.35,.85,.4).normalize();
// Each room builds over 100,000 triangles. Reuse the two edge vectors and
// write UVs directly so they don't create temporary arrays for every face.
const normal=new Vector3(),edge=new Vector3(),unitUV=[[0,0],[1,0],[1,1],[0,1]];
const colors=new Map(),vec=p=>new Vector3(...p);
const color=h=>{if(!colors.has(h))colors.set(h,new Color(h));return colors.get(h);};
export class ArenaBatch {
  constructor(lit=true){this.p=[];this.c=[];this.uv=[];this.lit=lit;}
  tri(a,b,c,hex=0xffffff,uv=null){
    let light=1;
    if(this.lit){
      normal.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      edge.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
      light=.49+.51*Math.max(0,normal.cross(edge).normalize().dot(sun));
    }
    const col=color(hex),r=col.r*light,g=col.g*light,blue=col.b*light;
    this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);
    this.c.push(r,g,blue,r,g,blue,r,g,blue);
    const u=uv??unitUV;
    this.uv.push(u[0][0],u[0][1],u[1][0],u[1][1],u[2][0],u[2][1]);
  }
  quad(a,b,c,d,hex=0xffffff,uv=null){const u=uv??unitUV;this.tri(a,b,c,hex,u);this.tri(a,c,d,hex,[u[0],u[2],u[3]]);}
  box(center,size,hex,yaw=0,rect=null){
    const [x,y,z]=center,[w,h,d]=size,co=Math.cos(yaw),si=Math.sin(yaw);
    const p=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(([a,b,c])=>[x+a*w/2*co+c*d/2*si,y+b*h/2,z-a*w/2*si+c*d/2*co]);
    const uv=rect&&[[rect[0]/1440,1-rect[3]/720],[rect[2]/1440,1-rect[3]/720],[rect[2]/1440,1-rect[1]/720],[rect[0]/1440,1-rect[1]/720]];
    for(const [a,b,c,d] of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])this.quad(p[a],p[b],p[c],p[d],hex,uv);
    return p;
  }
  bevel(center,size,hex,b=.12,yaw=0){
    const [x,y,z]=center,[w,h,d]=size,co=Math.cos(yaw),si=Math.sin(yaw),off=Math.min(b,w/4,d/4,h/4);
    const ring=(ww,dd,yy)=>[[-ww/2+off,-dd/2],[ww/2-off,-dd/2],[ww/2,-dd/2+off],[ww/2,dd/2-off],[ww/2-off,dd/2],[-ww/2+off,dd/2],[-ww/2,dd/2-off],[-ww/2,-dd/2+off]].map(([a,c])=>[x+a*co+c*si,yy,z-a*si+c*co]);
    const rings=[ring(w-off*2,d-off*2,y-h/2),ring(w,d,y-h/2+off),ring(w,d,y+h/2-off),ring(w-off*2,d-off*2,y+h/2)];
    for(let k=0;k<3;k++)for(let i=0;i<8;i++){const j=(i+1)%8;this.quad(rings[k][i],rings[k+1][i],rings[k+1][j],rings[k][j],hex);}
    for(let i=0;i<8;i++){const j=(i+1)%8;this.tri([x,y+h/2,z],rings[3][j],rings[3][i],hex);this.tri([x,y-h/2,z],rings[0][i],rings[0][j],hex);}
  }
  tube(points,radius,hex,sides=7){
    const radii=Array.isArray(radius)?radius:points.map(()=>radius),rings=[];
    for(let i=0;i<points.length;i++){
      const tangent=vec(points[Math.min(i+1,points.length-1)]).sub(vec(points[Math.max(0,i-1)])).normalize();
      const side=tangent.clone().cross(Math.abs(tangent.y)>.95?new Vector3(1,0,0):up).normalize(),bin=tangent.clone().cross(side).normalize();
      rings.push(Array.from({length:sides},(_,j)=>vec(points[i]).addScaledVector(side,Math.cos(j*2*Math.PI/sides)*radii[i]).addScaledVector(bin,Math.sin(j*2*Math.PI/sides)*radii[i]).toArray()));
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++)this.quad(rings[i][j],rings[i][(j+1)%sides],rings[i+1][(j+1)%sides],rings[i+1][j],hex);
    for(let j=0;j<sides;j++){this.tri(points[0],rings[0][(j+1)%sides],rings[0][j],hex);this.tri(points.at(-1),rings.at(-1)[j],rings.at(-1)[(j+1)%sides],hex);}
  }
  sphere(center,r,hex,rings=6,sides=10,scale=[1,1,1]){
    const at=(j,i)=>{const a=j*Math.PI/rings,b=i*Math.PI*2/sides;return [center[0]+r*Math.sin(a)*Math.cos(b)*scale[0],center[1]+r*Math.cos(a)*scale[1],center[2]+r*Math.sin(a)*Math.sin(b)*scale[2]];};
    for(let j=0;j<rings;j++)for(let i=0;i<sides;i++)this.quad(at(j,i),at(j,i+1),at(j+1,i+1),at(j+1,i),hex);
  }
  mesh(name,map=null,extra={},uvRegion=null){
    if(!this.p.length)return null;
    const geometry=new BufferGeometry();geometry.setAttribute('position',new Attribute(new Float32Array(this.p),3));geometry.setAttribute('color',new Attribute(new Float32Array(this.c),3));
    if(map){
      const coords=uvRegion?this.uv.map((v,i)=>i%2?uvRegion[1]+v*(uvRegion[3]-uvRegion[1]):uvRegion[0]+v*(uvRegion[2]-uvRegion[0])):this.uv;
      geometry.setAttribute('uv',new Attribute(new Float32Array(coords),2));
    }
    geometry.computeBoundingSphere();
    const material=new Material({vertexColors:true,map,side:2,fog:false,toneMapped:false,...extra});
    const mesh=new Mesh(geometry,material);mesh.name=name;return mesh;
  }
  install(owner,...args){
    const mesh=this.mesh(...args);
    if(mesh){owner.group.add(mesh);owner.deskOwned.push(mesh.geometry,mesh.material);}
    return mesh;
  }
}
