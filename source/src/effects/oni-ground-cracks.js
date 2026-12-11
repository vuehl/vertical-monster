import {K as Mesh,et as PlaneGeometry,y as BufferGeometry,v as BufferAttribute,w as Color,ct as ShaderMaterial,b as CanvasTexture,ot as SRGB} from '../vendor/three-DmSYIDKK.js';
import {oniCrackArt,oniCrackLife,crackReach,crackOpacity,hairlineArt,hairlineScale,hairlineLife,hairlineReach,hairlineOpacity} from './oni-crack-art.js';
import {craterFaces,innerFaceCount,craterSettle,mouthPath} from './oni-crater.js';
import {oniSlamWidthScale,oniSlamDepthRatio} from '../actors/small-oni-slam.js';
import {groundEffectDepth} from './ground-area.js';

function mouthTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const c=canvas.getContext('2d');c.translate(64,64);c.scale(.64,.64);
  mouthPath(c);c.fillStyle='white';c.fill();
  return new CanvasTexture(canvas);
}

function makeCraterRelief(radius,depth,surface,uniforms){
  const xyz=[],rgb=[],relief=[],inside=[],indices=[],color=new Color();
  craterFaces.forEach((face,i)=>{
    const start=relief.length;
    const vertices=face.points.map(([x,h,z])=>[x*radius/100,h*depth/100,z*depth/100]);
    const ground=vertices.map(([x,,z])=>surface(x,z));
    if(ground.some(y=>y==null))return;
    color.set(face.color);
    vertices.forEach(([x,h,z],j)=>{
      xyz.push(x,ground[j],z);rgb.push(color.r,color.g,color.b);
      relief.push(h);inside.push(i<innerFaceCount?1:0);
    });
    for(let j=1;j+1<vertices.length;j++)indices.push(start,start+j+1,start+j);
  });
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Float32Array(xyz),3));
  g.setAttribute('pigment',new BufferAttribute(new Float32Array(rgb),3));
  g.setAttribute('relief',new BufferAttribute(new Float32Array(relief),1));
  g.setAttribute('interior',new BufferAttribute(new Float32Array(inside),1));g.setIndex(indices);
  const m=new ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 pigment;attribute float relief,interior;
      uniform float settle;uniform vec2 radii;varying vec3 ink;varying vec2 foot,local;varying float wall;
      void main(){vec3 p=position;p.y+=relief*settle;
        vec3 sight=projectionMatrix[2][3]<-.5?normalize(cameraPosition-(modelMatrix*vec4(p,1.)).xyz):
          vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        vec3 contact=p-sight*(relief*settle/max(.12,sight.y));
        foot=contact.xz/radii;local=position.xz/radii;ink=pigment;wall=interior;
        // Keep the real perspective of the buried wall while depth testing at the ground.
        // This lets the existing terrain occlude the mark at a ledge without covering its pit.
        if(interior>.5)p=mix(contact,p,.001);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float alpha,reach;uniform sampler2D mouth;
      varying vec3 ink;varying vec2 foot,local;varying float wall;
      void main(){float a=alpha*(1.-smoothstep(reach-.045,reach,length(local)));
        if(wall>.5)a*=texture2D(mouth,.5+foot*vec2(.5,-.5)).a;
        if(a<.008)discard;gl_FragColor=vec4(ink,a);}`});
  const mesh=new Mesh(g,m);mesh.name='oni-crater-walls-and-plates';mesh.renderOrder=.39;
  return mesh;
}

export class OniGroundCracks{
  constructor(parent,run){
    this.parent=parent;this.run=run;this.marks=[];
  }
  play(x,y,z,radius,opacity,kind='slam'){
    const terrain=this.run.terrain;
    if(!terrain.frozen&&terrain.inWater(x,z)&&y<=terrain.surface(x,z)+.1)return;
    const hop=kind==='hop';
    if(hop&&!this.hairlines){
      this.hairlines=new CanvasTexture(hairlineArt());this.hairlines.colorSpace=SRGB;
    }else if(!hop&&!this.texture){
      this.texture=new CanvasTexture(oniCrackArt());this.texture.colorSpace=SRGB;
      this.mouth=mouthTexture();
    }
    const r=hop?Math.min(radius*hairlineScale,3.1):Math.min(radius*.9,12*oniSlamWidthScale);
    const depth=(hop?r:r*oniSlamDepthRatio)*groundEffectDepth(terrain),grid=hop?6:16;
    const geometry=new PlaneGeometry(2*r,2*depth,grid,grid).rotateX(-Math.PI/2);
    if(hop)geometry.rotateY(Math.sin(x*3.1+z*4.7)*Math.PI);
    const pos=geometry.attributes.position,valid=[];
    // Sample the surface the player actually hit, including raised props.
    // Drop cells that would bridge a ledge onto a different desk surface.
    function surface(dx,dz){
      const px=x+dx,pz=z+dz;
      const ground=Math.max(terrain.surface(px,pz),terrain.propTop(px,pz,0,y+.15));
      return terrain.zxPaper&&Math.abs(ground-y)>=.2?null:ground-y;
    }
    for(let i=0;i<pos.count;i++){
      const ground=surface(pos.getX(i),pos.getZ(i));valid[i]=ground!=null;pos.setY(i,ground??0);
    }
    const indices=[],source=geometry.index.array;
    for(let i=0;i<source.length;i+=3){
      const a=source[i],b=source[i+1],c=source[i+2];
      if(valid[a]&&valid[b]&&valid[c])indices.push(a,b,c);
    }
    geometry.setIndex(indices);
    const uniforms={art:{value:hop?this.hairlines:this.texture},mouth:{value:this.mouth},radii:{value:[r,depth]},settle:{value:craterSettle(0)},reach:{value:hop?hairlineReach(0):crackReach(0)},alpha:{value:opacity}};
    const material=new ShaderMaterial({transparent:true,depthWrite:false,uniforms,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`varying vec2 where;
        void main(){where=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 where;uniform sampler2D art;uniform float reach,alpha;
        void main(){vec4 c=texture2D(art,where);
          c.a*=alpha*(1.-smoothstep(reach-.045,reach,length(where-.5)*2.));
          if(c.a<.008)discard;gl_FragColor=c;}`});
    const mesh=new Mesh(geometry,material);mesh.name=hop?'oni-hop-hairlines':'oni-slam-ground-cracks';
    mesh.renderOrder=.35;mesh.position.set(x,y+.075,z);this.parent.add(mesh);
    const relief=hop?null:makeCraterRelief(r,depth,surface,uniforms);
    if(relief){relief.position.copy(mesh.position);this.parent.add(relief);}
    this.marks.push({mesh,relief,age:0,opacity});
  }
  update(dt){
    for(let i=this.marks.length-1;i>=0;i--){
      const mark=this.marks[i];mark.age+=dt;
      if(mark.age>=(mark.relief?oniCrackLife:hairlineLife)){this.remove(i);continue;}
      const u=mark.mesh.material.uniforms;
      if(!mark.relief){
        u.reach.value=hairlineReach(mark.age);u.alpha.value=mark.opacity*hairlineOpacity(mark.age);
        continue;
      }
      u.reach.value=crackReach(mark.age);u.alpha.value=mark.opacity*crackOpacity(mark.age);
      u.settle.value=craterSettle(mark.age);
    }
  }
  remove(i){
    const mark=this.marks[i];
    for(const mesh of [mark.mesh,mark.relief])if(mesh){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();}
    this.marks.splice(i,1);
  }
  clear(){
    while(this.marks.length)this.remove(this.marks.length-1);
    this.texture?.dispose();this.texture=null;this.mouth?.dispose();this.mouth=null;
    this.hairlines?.dispose();this.hairlines=null;
  }
}
