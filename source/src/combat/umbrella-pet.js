import {K as Mesh,et as PlaneGeometry,q as BasicMaterial,dt as Texture,ot as SRGB,ct as ShaderMaterial} from '../vendor/three-DmSYIDKK.js';
import {createUmbrellaSeeker} from '../actors/umbrella-seeker.js';
import {umbrellaAtlas,prepareUmbrellaArt} from '../ui/umbrella-art.js';
import {glyphBillboardSize,playerGlyphScale} from '../actors/hero-actions.js';
import {R} from './enemy-population.js';

function sprite(run){
  let atlas=run.umbrellaPetAtlas;
  if(!atlas){
    const texture=new Texture();texture.colorSpace=SRGB;texture.generateMipmaps=false;texture.minFilter=texture.magFilter=1006;
    atlas=run.umbrellaPetAtlas={texture,refs:0,ready:false,disposed:false};
    prepareUmbrellaArt().then(image=>{if(!atlas.disposed){texture.image=image;texture.needsUpdate=true;atlas.ready=true;}}).catch(()=>{});
  }
  atlas.refs++;
  const geometry=new PlaneGeometry(1,1);geometry.translate(0,umbrellaAtlas.foot-.5,0);
  const material=new BasicMaterial({map:atlas.texture,transparent:true,depthWrite:false,toneMapped:false});
  const mesh=new Mesh(geometry,material);mesh.name='battle-pet-umbrella';mesh.renderOrder=1;
  // Sample the current frame's alpha for a soft outer glow, keeping the original
  // sprite untouched. Bounds prevent adjacent atlas frames leaking into the halo.
  const bounds=new Float32Array(4),strength={value:0};
  const glowMaterial=new ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,blending:2,
    uniforms:{map:{value:atlas.texture},bounds:{value:bounds},strength},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2D map;uniform vec4 bounds;uniform float strength;varying vec2 vUv;
      float ink(vec2 p){return texture2D(map,p).a*step(bounds.x,p.x)*step(bounds.y,p.y)*step(p.x,bounds.z)*step(p.y,bounds.w);}
      float blur(float radius){
        vec2 d=vec2(radius/2048.0,radius/1536.0);
        return (ink(vUv+vec2(d.x,0.0))+ink(vUv-vec2(d.x,0.0))+ink(vUv+vec2(0.0,d.y))+ink(vUv-vec2(0.0,d.y))+
          ink(vUv+d*.7071)+ink(vUv-d*.7071)+ink(vUv+vec2(d.x,-d.y)*.7071)+ink(vUv+vec2(-d.x,d.y)*.7071))*.125;
      }
      void main(){
        float nearGlow=blur(3.0),farGlow=blur(8.0);
        float alpha=min(.72,nearGlow*.72+farGlow*.55)*(1.0-ink(vUv))*strength;
        if(alpha<.002)discard;
        gl_FragColor=vec4(mix(vec3(.65,0.0,.025),vec3(1.0,.035,.06),nearGlow),alpha);
      }`});
  const glow=new Mesh(geometry,glowMaterial);glow.name='umbrella-spin-glow';glow.renderOrder=.99;glow.visible=false;mesh.add(glow);
  run.vfx.combatLayer.add(mesh);let last=-1;
  return {mesh,atlas,glow,strength,frame(index){
    if(last===index)return;last=index;
    const x=index%8,y=Math.floor(index/8),uv=geometry.attributes.uv;
    for(let i=0;i<4;i++)uv.setXY(i,(x+(i%2?255.5:.5)/256)/8,1-(y+(i<2?.5:255.5)/256)/6);
    bounds.set([(x+.5/256)/8,1-(y+255.5/256)/6,(x+255.5/256)/8,1-(y+.5/256)/6]);
    uv.needsUpdate=true;
  },dispose(){mesh.removeFromParent();glowMaterial.dispose();material.dispose();geometry.dispose();
    if(!--atlas.refs){atlas.disposed=true;atlas.texture.dispose();if(run.umbrellaPetAtlas===atlas)delete run.umbrellaPetAtlas;}
  }};
}

// Measure the current hero's standing ink once, so the pet remains 60% as tall
// with either hero. Every attack frame keeps that same scale and foot anchor.
function standingHeight(run){
  const id=run.player.speciesId,cache=run.umbrellaHeroHeights??=new Map();
  if(cache.has(id))return cache.get(id);
  const actor={run,facing:{x:0,y:1},oniGaitSeconds:0,speedNow:0};
  const frame=run.sprites.heroFrame?.(actor,id,'idle',0);
  const batch=frame?run.sprites.getAnimatedHeroGlyph(id,frame):run.sprites.get(id);
  const image=batch.material?.uniforms?.zxGlyph?.value?.image;
  let fraction=.72;
  if(image&&frame?.rect){
    const [u0,v0,u1,v1]=frame.rect;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.drawImage(image,Math.min(u0,u1)*image.width,(1-Math.max(v0,v1))*image.height,
      Math.abs(u1-u0)*image.width,Math.abs(v1-v0)*image.height,0,0,128,128);
    const data=c.getImageData(0,0,128,128).data;let top=128,bottom=-1;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++)if(data[(y*128+x)*4+3]>8){top=Math.min(top,y);bottom=Math.max(bottom,y);}
    if(bottom>=top)fraction=(bottom-top+1)/128;
    canvas.width=canvas.height=1;
  }
  const height=glyphBillboardSize(batch.bodyHeight(1))*playerGlyphScale*(frame?.renderScale??1)*(frame?.height??1)*fraction;
  if(image)cache.set(id,height);return height;
}

export class UmbrellaPet{
  constructor(pet,run){
    this.pet=pet;this.run=run;this.art=sprite(run);pet.mesh=this.art.mesh;
    this.angle=0;this.time=0;this.indices=[];this.stage=-1;this.glow=this.previousGlow=0;
    this.breath=this.previousBreath=0;
  }
  update(manager,dt,index){
    const run=this.run,p=run.player,vel=p.vel;
    if(vel.x*vel.x+vel.z*vel.z>.01)this.goal=Math.atan2(-vel.z,-vel.x);
    this.goal??=Math.atan2(-p.facing.y,-p.facing.x);
    if(!this.pose)this.angle=this.goal;
    const delta=Math.atan2(Math.sin(this.goal-this.angle),Math.cos(this.goal-this.angle));
    this.angle+=delta*(1-Math.exp(-10*dt));this.time+=dt;
    const angle=this.angle+(index===0?.68:-.68),radius=3*Math.max(1,p.renderScale||1);
    const home={x:p.pos.x+radius*Math.cos(angle),z:p.pos.z+radius*Math.sin(angle)};
    if(this.stage!==run.stage){
      this.stage=run.stage;
      this.seeker=createUmbrellaSeeker({homeX:0,homeZ:0});
      this.pose=this.previous=this.seeker.update(0,home,[]);
      this.glow=this.previousGlow=0;
      this.breath=this.previousBreath=0;
    }
    const f=this.pet.fighter,targets=[];
    if(f){
      for(const id of run.enemies.within(home.x,home.z,22,this.indices)){
        if(run.enemies.isAlive(id)&&!(run.enemies.flags[id]&R.Capture)&&!manager.isDown(id))
          targets.push({id,alive:true,x:run.enemies.x[id],z:run.enemies.z[id]});
      }
      f.timer-=dt;
      if(this.pose.phase==='idle'&&f.timer<=0&&this.art.atlas.ready){
        if(targets.length){this.seeker.start(home,targets);f.timer=manager.cooldown(f);run.audio.whoosh();}
        else f.timer=.2;
      }
    }
    this.previous=this.pose;this.pose=this.seeker.update(dt,home,targets);
    this.previousGlow=this.glow;
    const rotating=this.pose.phase==='chase'||this.pose.phase==='spin'||this.pose.aligning;
    this.glow+=((rotating?1:0)-this.glow)*(1-Math.exp(-dt/(rotating?.045:.09)));
    this.previousBreath=this.breath;
    const breathing=this.pose.phase==='idle'?.14*(1-Math.cos(this.time*Math.PI*2/2.4)):0;
    this.breath+=(breathing-this.breath)*(1-Math.exp(-12*dt));
    if(f){
      f.x=this.pose.x;f.z=this.pose.z;f.y=run.terrain.surface(f.x,f.z)+this.pose.lift;
      const id=this.pose.strikeId;
      if(id!=null&&run.enemies.isAlive(id)&&!(run.enemies.flags[id]&R.Capture)&&!manager.isDown(id)){
        run.combat.hit(id,manager.power(f),{type:f.types[0],cls:'physical',slot:f.slot,knock:1.2});
        run.vfx.flash(run.enemies.x[id],run.enemies.y[id]+run.enemies.hgt[id]*.45,run.enemies.z[id],0xffd482,.8,.11);
      }
    }
  }
  render(run){
    const mesh=this.art.mesh,pose=this.pose;
    mesh.visible=!!pose&&this.art.atlas.ready;if(!mesh.visible)return;
    const a=Math.max(0,Math.min(1,run.renderAlpha??1)),previous=this.previous??pose;
    const mix=key=>previous[key]+(pose[key]-previous[key])*a;
    const breath=this.previousBreath+(this.breath-this.previousBreath)*a;
    const x=mix('x'),z=mix('z'),lift=mix('lift')+breath,ground=run.terrain.surface(x,z);
    const size=standingHeight(run)*.60/umbrellaAtlas.standingHeight*(run.player.renderScale||1);
    mesh.position.set(x,ground+.08+lift,z);mesh.quaternion.copy(run.r.camera.quaternion);mesh.rotateZ(-mix('bank'));
    mesh.scale.setScalar(size);this.art.frame(pose.frame);
    this.art.strength.value=this.previousGlow+(this.glow-this.previousGlow)*a;
    this.art.glow.visible=this.art.strength.value>.01;
    run.sprites.shadows.push(x,ground,z,.72/(1+lift*.35));
  }
  dispose(){this.art.dispose();this.pose=this.previous=null;}
}
