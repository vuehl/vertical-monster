import {B as InstancedBufferAttribute,H as InstancedMesh,ct as ShaderMaterial,et as PlaneGeometry,j as DynamicDrawUsage,b as CanvasTexture,ot as SRGB,w as Color} from '../vendor/three-DmSYIDKK.js';
import {groundMotionFrame,screenToGround} from '../world/ground-motion.js';

const CAPACITY=320;
const pigments={
  '震震':[0x76717d,0x504957,0xd2a244],
  '青行灯':[0x59b9ab,0x397e78,0x8a739c],
  '篦齿婆':[0xa96d4e,0x754e41,0xcf6b63],
  '青坊主':[0x65bdbb,0x854e98,0xc49a50],
  '机智蛙':[0x89a778,0xe434cd,0x5accd2],
  '三阶青坊主':[0x65bdbb,0x854e98,0xc49a50],
  '帝江':[0xbb6b50,0xdca45c,0x817374],
};
const neutral=[0x87808e,0x615a6b,0xa295aa];
// Store the dark red pigments in linear RGB, like the other particle pools.
// Feeding sRGB channel values directly into the scene target lifts them to pink.
const deathPigments=[0xad1019,0x77050e,0xc52325].map(ink=>new Color(ink));

// Independent inked chips, not samples of eyes, faces or other sprite parts.
// Three reusable silhouettes are generated once for the entire battle.
function debrisTexture(){
  const canvas=document.createElement('canvas');canvas.width=192;canvas.height=64;
  const c=canvas.getContext('2d');
  const shapes=[
    [[-25,-6],[-15,-20],[-4,-15],[5,-26],[17,-19],[14,-5],[25,4],[16,20],[2,16],[-10,25],[-22,14],[-16,3]],
    [[-24,-17],[-7,-26],[0,-12],[14,-18],[25,-5],[15,7],[21,21],[4,18],[-6,25],[-9,10],[-25,7]],
    [[-27,-5],[-13,-12],[-9,-26],[8,-18],[12,-4],[26,4],[13,11],[10,26],[-4,17],[-18,22],[-16,7]],
  ];
  shapes.forEach((points,i)=>{
    c.save();c.translate(i*64+32,32);c.lineJoin='miter';c.miterLimit=2;c.lineWidth=5;
    c.beginPath();points.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    c.fillStyle='#ffffff';c.fill();c.strokeStyle='#100d12';c.stroke();c.restore();
  });
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGB;texture.generateMipmaps=false;
  texture.minFilter=texture.magFilter=1006;texture.name='solid-combat-debris';return texture;
}

export class CombatDebris{
  constructor(parent,run,random=Math.random){
    this.parent=parent;this.run=run;this.random=random;this.n=0;this.limit=CAPACITY;this.opacity=1;
    this.columns=['x','y','z','vx','vy','vz','age','life','size','aspect','rot','spin','tile','red','green','blue'];
    for(const key of this.columns)this[key]=new Float32Array(CAPACITY);
    const actors=run.enemies?.x.length??2200;
    this.hitAt=new Float32Array(actors).fill(-100);this.hitGen=new Uint32Array(actors);
    this.motion={};this.velocity={};this.origin={};this.emittedHit=0;this.emittedDeath=0;
  }
  ensureMesh(){
    if(this.mesh||!this.parent)return;
    const geometry=new PlaneGeometry(1,1),attribute=()=>new InstancedBufferAttribute(new Float32Array(CAPACITY*4),4).setUsage(DynamicDrawUsage);
    this.position=attribute();this.color=attribute();this.pose=attribute();
    geometry.setAttribute('iPosition',this.position);geometry.setAttribute('iColor',this.color);geometry.setAttribute('iPose',this.pose);
    this.texture=debrisTexture();
    const material=new ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{map:{value:this.texture}},
      vertexShader:`attribute vec4 iPosition,iColor,iPose;varying vec2 vUv;varying vec4 vColor;
        void main(){float c=cos(iPose.x),s=sin(iPose.x);
          vec2 p=vec2(position.x*iPose.z,position.y);
          p=vec2(c*p.x-s*p.y,s*p.x+c*p.y)*iPosition.w;
          vec4 mv=viewMatrix*vec4(iPosition.xyz,1.);mv.xy+=p;mv.z+=.5;
          gl_Position=projectionMatrix*mv;vUv=vec2((iPose.y+uv.x)/3.,uv.y);vColor=iColor;}`,
      fragmentShader:`uniform sampler2D map;varying vec2 vUv;varying vec4 vColor;
        void main(){vec4 ink=texture2D(map,vUv);float a=ink.a*vColor.a;if(a<.01)discard;
          gl_FragColor=vec4(ink.rgb*vColor.rgb,a);}`,
    });
    this.mesh=new InstancedMesh(geometry,material,CAPACITY);this.mesh.frustumCulled=false;
    this.mesh.renderOrder=6;this.mesh.count=0;this.mesh.name='hit-and-kill-debris';this.parent.add(this.mesh);
  }
  hit(id,options={},critical=false){
    const e=this.run.enemies,now=this.run.time;
    if(this.hitGen[id]===e.gen[id]&&now-this.hitAt[id]<.065)return 0;
    this.hitGen[id]=e.gen[id];this.hitAt[id]=now;
    return this.emit(id,options,false,critical);
  }
  death(id,options={},fallback={}){return this.emit(id,options,true,!!fallback.heavy,fallback);}
  emit(id,options,death,heavy,fallback={}){
    const run=this.run,e=run.enemies,valid=id>=0&&id<e.x.length;
    if(run.hideOwnFx||this.opacity<=0)return 0;
    const x=valid?e.x[id]:fallback.x,y=valid?e.y[id]:fallback.y,z=valid?e.z[id]:fallback.z;
    if(!Number.isFinite(x+y+z)||run.sprites?.visible&&!run.sprites.visible(x,y+1,z,5))return 0;
    const height=valid?e.hgt[id]:fallback.height??1.5;
    const sizeScale=Math.max(.8,Math.min(1.7,(valid?e.scale[id]:fallback.scale)??1));
    const palette=death?deathPigments:pigments[valid?e.glyphWords[id]:null]??neutral;
    const motion=groundMotionFrame(run.terrain,run.r?.camera,x,y,z,this.motion);
    const dx=options.dirX??(x-(run.player?.pos.x??x-1)),dz=options.dirZ??(z-(run.player?.pos.z??z));
    const sx=motion.a*dx+motion.b*dz,sy=motion.c*dx+motion.d*dz;
    const angle=Math.atan2(sy,sx),random=this.random;
    const count=death?(heavy?14:9):(heavy?5:3);let emitted=0;
    this.ensureMesh();
    for(let j=0;j<count;j++){
      if(this.n>=this.limit){if(!death)break;this.remove(0);}
      const i=this.n++,theta=death?angle+j/count*Math.PI*2+(random()-.5)*.45:angle+(random()-.5)*2.5+(j===0?Math.PI:0);
      const speed=death?6+random()*6:4+random()*5;
      const screenX=Math.cos(theta)*speed+(death?Math.cos(angle)*3:0),screenY=Math.sin(theta)*speed+(death?Math.sin(angle)*3:0);
      screenToGround(motion,screenX,screenY,this.velocity);
      // Contact chips emerge at the silhouette edge so a surviving body cannot
      // conceal the entire effect. Kills burst from the center of the body.
      const edge=death?.12:.65+.25*sizeScale;
      screenToGround(motion,Math.cos(theta)*edge,Math.sin(theta)*edge,this.origin);
      this.x[i]=x+this.origin.x+(random()-.5)*.25;this.y[i]=y+Math.min(1.65,height*.5)+(random()-.5)*.3;this.z[i]=z+this.origin.z+(random()-.5)*.25;
      this.vx[i]=this.velocity.x;this.vz[i]=this.velocity.z;this.vy[i]=death?3+random()*3:1.5+random()*2;
      this.age[i]=0;this.life[i]=death?.42+random()*.16:.22+random()*.12;
      const chunkScale=death?[1.25,.85,.62][j%3]:1;
      this.size[i]=(death?.68+random()*.42:.40+random()*.24)*sizeScale*chunkScale;
      this.aspect[i]=death?.7+random()*.65:.85+random()*.25;
      this.rot[i]=random()*Math.PI*2;this.spin[i]=(random()-.5)*(death?22:16);this.tile[i]=j%3;
      const ink=palette[j%3];
      this.red[i]=death?ink.r:(ink>>16&255)/255;
      this.green[i]=death?ink.g:(ink>>8&255)/255;
      this.blue[i]=death?ink.b:(ink&255)/255;
      if(death)this.emittedDeath++;else this.emittedHit++;emitted++;
    }
    this.sync();return emitted;
  }
  remove(i){
    const last=--this.n;if(last!==i)for(const key of this.columns)this[key][i]=this[key][last];
  }
  update(dt){
    for(let i=this.n-1;i>=0;i--){
      this.age[i]+=dt;if(this.age[i]>=this.life[i]){this.remove(i);continue;}
      const drag=Math.exp(-3.2*dt);
      this.vx[i]*=drag;this.vz[i]*=drag;this.vy[i]-=28*dt;
      this.x[i]+=this.vx[i]*dt;this.y[i]+=this.vy[i]*dt;this.z[i]+=this.vz[i]*dt;this.rot[i]+=this.spin[i]*dt;
      const floor=(this.run.terrain.surface(this.x[i],this.z[i])??0)+.055;
      if(this.y[i]<floor){this.y[i]=floor;this.vy[i]=Math.abs(this.vy[i])*.2;this.vx[i]*=.65;this.vz[i]*=.65;this.spin[i]*=.6;}
    }
    this.sync();
  }
  sync(){
    if(!this.mesh)return;
    const p=this.position.array,c=this.color.array,s=this.pose.array;
    for(let i=0;i<this.n;i++){
      const offset=i*4,age=this.age[i]/this.life[i],fade=Math.max(0,Math.min(1,(1-age)/.22));
      p[offset]=this.x[i];p[offset+1]=this.y[i];p[offset+2]=this.z[i];p[offset+3]=this.size[i]*(1-.25*age);
      c[offset]=this.red[i];c[offset+1]=this.green[i];c[offset+2]=this.blue[i];c[offset+3]=fade*this.opacity;
      s[offset]=this.rot[i];s[offset+1]=this.tile[i];s[offset+2]=this.aspect[i]*(.89+.11*Math.abs(Math.cos(this.rot[i])));
    }
    this.mesh.count=this.n;this.mesh.visible=this.n>0;
    for(const a of [this.position,this.color,this.pose]){a.clearUpdateRanges();a.addUpdateRange(0,this.n*4);a.needsUpdate=true;}
  }
  clear(){this.n=0;this.hitAt.fill(-100);this.hitGen.fill(0);this.sync();}
  dispose(){this.clear();this.mesh?.removeFromParent();this.mesh?.dispose();this.mesh?.geometry.dispose();this.mesh?.material.dispose();this.texture?.dispose();this.mesh=null;}
}
