import {I as Group,K as Mesh,H as InstancedMesh,y as Geometry,v as Attribute,E as CylinderGeometry,et as PlaneGeometry,ct as ShaderMaterial} from '../vendor/three-DmSYIDKK.js';
import {beveledBoxGeometry,tubeGeometry} from '../effects/handcrafted-geometry.js';
const TAU=Math.PI*2;
export const transitPeriod=32;
const curve=10*Math.PI,routeLength=410+curve*4;
// The foreground return is far beyond the roof. Only the left approach and
// rear bend frame the arena, rather than encircling it like a roller coaster.
function routePoint(distance){
  let s=((distance%routeLength)+routeLength)%routeLength;
  if(s<125)return {x:-35,y:6,z:-35+s};s-=125;
  if(s<curve){const a=Math.PI-s/20;return {x:-15+Math.cos(a)*20,y:6,z:90+Math.sin(a)*20};}s-=curve;
  if(s<80)return {x:-15+s,y:6,z:110};s-=80;
  if(s<curve){const a=Math.PI/2-s/20;return {x:65+Math.cos(a)*20,y:6,z:90+Math.sin(a)*20};}s-=curve;
  if(s<125)return {x:85,y:6,z:90-s};s-=125;
  if(s<curve){const a=-s/20;return {x:65+Math.cos(a)*20,y:6,z:-35+Math.sin(a)*20};}s-=curve;
  if(s<80)return {x:65-s,y:6,z:-55};s-=80;
  const a=-Math.PI/2-s/20;return {x:-15+Math.cos(a)*20,y:6,z:-35+Math.sin(a)*20};
}
export function transitPoint(angle){return routePoint(angle/TAU*routeLength);}
function routePose(distance){const p=routePoint(distance),q=routePoint(distance+.1),d=Math.hypot(q.x-p.x,q.z-p.z);return {...p,dx:(q.x-p.x)/d,dz:(q.z-p.z)/d};}
export function createTransitLoop(t,mats){
  const own=o=>(t.deskOwned.push(o),o),root=new Group();root.name='looping-suspended-trams';t.group.add(root);
  const box=own(beveledBoxGeometry(.12,true)),cylinder=own(new CylinderGeometry(1,1,1,18)),xf=new Group();
  const positions=[],indices=[];
  for(let i=0;i<=180;i++){
    const p=routePose(i/180*routeLength);
    for(const [side,dy] of [[-2.4,1],[2.4,1],[2.4,-.8],[-2.4,-.8]])positions.push(p.x+side*p.dz,20.2+dy,p.z-side*p.dx);
    if(i<180)for(let j=0;j<4;j++){const a=i*4+j,b=i*4+(j+1)%4;indices.push(a,a+4,b,b,a+4,b+4);}
  }
  const deck=own(new Geometry());deck.setAttribute('position',new Attribute(new Float32Array(positions),3));deck.setIndex(indices);deck.computeVertexNormals();root.add(new Mesh(deck,mats.rail));
  // Two thick load-bearing rails sweep across the foreground and behind the roof.
  for(const offset of [-1.5,1.5]){
    const points=[];for(let i=0;i<=180;i++){const p=routePose(i/180*routeLength);points.push([p.x+offset*p.dz,21,p.z-offset*p.dx]);}
    const rail=new Mesh(own(tubeGeometry(points,.56,6)),mats.rail);root.add(rail);
  }
  const ties=new InstancedMesh(box,mats.rail,62);
  for(let i=0;i<62;i++){
    const p=routePose(i/62*routeLength);xf.position.set(p.x,21,p.z);xf.rotation.set(0,Math.atan2(p.dx,p.dz),0);xf.scale.set(4.1,.35,.6);xf.updateMatrix();ties.setMatrixAt(i,xf.matrix);
  }root.add(ties);
  const beamMaterial=own(new ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:2,toneMapped:false,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;void main(){float w=.08+(1.-v.y)*.42;float a=pow(max(0.,1.-abs(v.x-.5)/w),2.)*v.y*(1.-v.y);gl_FragColor=vec4(.75,1.,.48,a*.6);}'}));
  const cone=own(new PlaneGeometry(1,1));
  const trains=[];
  const phases=[12,470,115,235,350];
  for(let index=0;index<phases.length;index++){
    const train=new Group(),parts=new Map();train.scale.set(1.4,1,1.55);root.add(train);trains.push(train);
    const add=(geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>{
      const key=geo.id+'/'+mat.id;if(!parts.has(key))parts.set(key,{geo,mat,items:[]});
      xf.position.set(x,y,z);xf.rotation.set(rx,ry,rz);xf.scale.set(w,h,d);xf.updateMatrix();parts.get(key).items.push(xf.matrix.clone());
    };
    const b=(m,x,y,z,w,h,d)=>add(box,m,x,y,z,w,h,d);
    b(mats.train,0,0,0,7.1,6.2,22);b(mats.dark,0,-2.1,0,7.35,1.8,22.2);
    b(mats.train,0,3.15,0,7.2,.85,21.6);b(mats.roof,0,3.6,-1,5.4,.42,17);
    b(mats.trim,0,-.8,10.8,6.2,.22,.22);b(mats.trim,0,-.8,-10.8,6.2,.22,.22);
    for(const side of [-1,1]){
      b(mats.trim,side*3.55,-.85,0,.14,.18,19.2);b(mats.trim,side*3.55,2.35,0,.13,.18,19.2);
      for(let i=0;i<5;i++){
        const z=-7.4+i*3.7;b(mats.glass,side*3.53,.9,z,.11,2.65,3.02);
        b(mats.dark,side*3.62,.9,z-1.6,.16,3.1,.13);
        b(mats.window,side*3.64,.85,z,.04,1.85,2.55);
      }
      for(const z of [-7.7,7.7]){
        add(cylinder,mats.dark,side*2.7,-3.3,z,.8,.65,.8,0,0,Math.PI/2);
        add(cylinder,mats.trim,side*3,-3.3,z,.36,.12,.36,0,0,Math.PI/2);
      }
      b(mats.dark,side*3.61,-1.7,0,.1,1.25,1.6);
      for(const z of [-.6,.6])b(mats.trim,side*3.7,-.6,z,.07,3.5,.09);
    }
    for(const z of [-10.7,10.7]){
      b(mats.glass,0,.95,z,5.75,2.85,.2);b(mats.dark,0,1,z+.12, .18,3,.2);
      b(mats.train,0,-1.8,z,6.5,1.7,.7);
      b(mats.dark,0,-2.6,z*1.02,7,.5,.6);
    }
    b(mats.window,0,2.6,10.91,3,.38,.06);
    for(const x of [-2.4,2.4]){
      add(cylinder,mats.dark,x,-1.4,11.15,.65,.24,.65,Math.PI/2);
      add(cylinder,mats.headlight,x,-1.4,11.3,.42,.05,.42,Math.PI/2);
      b(mats.pink,x,-1.5,-11.12,.42,.25,.09);
    }
    for(const z of [-6,6]){
      b(mats.rail,0,9.4,z,.45,11.5,.6);b(mats.rail,0,14.5,z,3.2,.7,2.2);
      for(const x of [-1.25,1.25])add(cylinder,mats.dark,x,14.9,z,.65,.5,.65,0,0,Math.PI/2);
    }
    b(mats.roof,0,4.1,-6,4,.65,5);b(mats.dark,0,4.6,-6,2.8,.55,3);
    for(let i=0;i<7;i++)b(mats.trim,-1.4+i*.46,4.92,-6,.08,.04,2.7);
    for(const {geo,mat,items} of parts.values()){
      const batch=new InstancedMesh(geo,mat,items.length);items.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));batch.computeBoundingSphere();train.add(batch);
    }
    const light=new Mesh(cone,beamMaterial);light.rotation.x=-Math.PI/2;light.position.set(0,-4.2,20);light.scale.set(12,23,1);train.add(light);
  }
  const update=age=>{
    for(let i=0;i<trains.length;i++){
      const p=routePose(phases[i]+age/transitPeriod*routeLength),train=trains[i];
      train.position.set(p.x,p.y+Math.sin(age/transitPeriod*TAU*8+i)*.07,p.z);train.rotation.y=Math.atan2(p.dx,p.dz);
    }
  };update(0);return {root,trains,update,period:transitPeriod};
}
