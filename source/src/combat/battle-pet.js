import {K as Mesh,et as PlaneGeometry,q as BasicMaterial,b as CanvasTexture,ot as SRGB} from '../vendor/three-DmSYIDKK.js';
import {paintPet} from '../ui/pet-art.js';
import {UmbrellaPet} from './umbrella-pet.js';

function petSprite(run,pet){
  const image=document.createElement('canvas');
  image.width=image.height=128;
  paintPet(image.getContext('2d'),pet,0,0,128);
  const texture=new CanvasTexture(image);texture.colorSpace=SRGB;
  const mesh=new Mesh(new PlaneGeometry(2.25,2.25),new BasicMaterial({
    map:texture,transparent:true,depthWrite:false,toneMapped:false,
  }));
  mesh.name='battle-pet-'+pet.id;
  mesh.renderOrder=1;
  run.vfx.combatLayer.add(mesh);
  return mesh;
}

// The original marble eased around the player on turns and hovered in place
// when stationary. Equipped pets can attack as soon as a target is available.
export class BattlePet{
  constructor(pet,run){
    this.pet=pet;
    const facing=run.player.facing;
    this.angle=this.previousAngle=this.goal=Math.atan2(-facing.y,-facing.x);
    this.time=this.previousTime=this.shown=0;this.turn=1;
    if(pet.art==='umbrella')this.umbrella=new UmbrellaPet(this,run);
  }
  update(manager,dt,index){
    const run=manager.run,player=run.player;
    if(run.state!=='play'||player.dead)return;
    if(!this.fighter){
      const p=player.pos,mesh=this.mesh;
      const x=mesh?.position.x??p.x,z=mesh?.position.z??p.z;
      this.fighter=manager.make(this.pet.combatSpecies,x,run.terrain.surface(x,z),z);
      this.fighter.name=this.pet.name;
      this.fighter.timer=0;
    }
    if(this.umbrella){this.umbrella.update(manager,dt,index);return;}
    if(this.fighter){
      manager.updateAlly(this.fighter,index,dt);
      return;
    }
    const {x,z}=player.vel;
    if(x*x+z*z>.01)this.goal=Math.atan2(-z,-x);
    this.previousAngle=this.angle;this.previousTime=this.time;this.time+=dt;
    let delta=Math.atan2(Math.sin(this.goal-this.angle),Math.cos(this.goal-this.angle));
    if(Math.abs(Math.abs(delta)-Math.PI)<.0001)delta=Math.PI*this.turn;
    if(Math.abs(delta)>.0001)this.turn=Math.sign(delta);
    this.angle+=Math.max(-8*dt,Math.min(8*dt,delta*(1-Math.exp(-10*dt))));
  }
  render(run,index){
    const visible=!run.player.dead && !['capturing','evolving','cinematic','transition','over'].includes(run.state);
    if(!visible){if(this.mesh)this.mesh.visible=false;return;}
    if(this.umbrella){this.umbrella.render(run);return;}
    const mesh=this.mesh??=petSprite(run,this.pet);
    mesh.visible=true;
    if(this.fighter){
      const f=this.fighter;
      mesh.position.set(f.x,f.y+1,f.z);
    }else{
      const alpha=Math.max(0,Math.min(1,run.renderAlpha??1));
      this.shown=Math.max(this.shown,this.previousTime+(this.time-this.previousTime)*alpha);
      const t=this.time>this.previousTime?(this.shown-this.previousTime)/(this.time-this.previousTime):1;
      const angle=this.previousAngle+(this.angle-this.previousAngle)*t+(index===0 ? .68 : -.68);
      const r=3*Math.max(1,run.player.renderScale||1),p=run.visiblePlayerPosition();
      mesh.position.set(p.x+r*Math.cos(angle),p.y+1.9+.7*Math.sin(this.shown*3.6+index),p.z+r*Math.sin(angle));
    }
    mesh.quaternion.copy(run.r.camera.quaternion);
    const {x,y,z}=mesh.position;
    const ground=Math.max(run.terrain.surface(x,z),run.terrain.propTop(x,z,.35,y-.55));
    run.sprites.shadows.push(x,ground,z,Math.max(.35,.95/(1+Math.max(0,y-ground)*.15)));
  }
  dispose(){
    if(this.umbrella){this.umbrella.dispose();this.umbrella=null;this.mesh=null;return;}
    if(!this.mesh)return;
    this.mesh.removeFromParent();this.mesh.material.map.dispose();
    this.mesh.material.dispose();this.mesh.geometry.dispose();this.mesh=null;
  }
}
