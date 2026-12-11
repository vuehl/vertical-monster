import {equipPet} from '../data/companion-progress.js';
import {rankOf} from '../data/camp-progress.js';
import {oniGaitFps,oniLandingFrame} from '../actors/small-oni-motion.js';
import {oniRollDuration} from '../actors/small-oni-roll.js';
import {Bt as roster} from '../data/config.js';
import {dt as Texture,ot as SRGB} from '../vendor/three-DmSYIDKK.js';
import {BattleRun} from './run.js';
import {shopBillboardRatio,shopFloorRatio} from '../ui/camp-framing.js';
import {glyphBillboardSize,playerGlyphScale} from '../actors/hero-actions.js';
import {monsterForSpecies} from '../data/monster-roster.js';
import {Xl,Nl} from '../effects/battle-particles.js';
const noop=()=>{};
// The painted stall is behind real battle actors and their skill effects.
async function loadShopBackdrop(){
  const image=new Image();
  const loaded=new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('商铺背景载入失败'));});
  image.src='assets/ui-paper/shop-stage.webp';await loaded;
  const texture=new Texture(image);texture.colorSpace=SRGB;texture.needsUpdate=true;
  return texture;
}
export class ShopPreview {
  constructor(app){this.app=app;this.queue=Promise.resolve();this.owner=null;this.run=null;this.active=false;}
  select(species,move,owner,ready){
    this.owner=owner;this.active=false;
    this.queue=this.queue.then(async()=>{
      if(this.owner!==owner)return;
      if(!this.run){
        await window.prepareForest?.(undefined,{wind:true});
        if(this.owner!==owner)return;
        const meta=Object.create(this.app.meta);
        meta.profile=structuredClone(this.app.meta.profile);
        if(meta.profile.growth)equipPet(meta.profile.growth,{kind:'equip',pet:null});
        Object.assign(meta.profile.settings,{damageNumbers:false,ultQuiet:true,shakeOn:false,hideOwnFx:false,fxOpacity:1,ownFxOpacity:1});
        Object.assign(meta,{save:noop,count:noop,addResearch:noop,checkpoint:noop});
        const input=Object.create(this.app.input);Object.assign(input,{hit:()=>false,mouseClicked:[],pressed:new Set()});
        const hud={toast:noop,banner:noop,popup:noop,effectivePopup:noop,clearWorldNotices:noop,setPrompt:noop,stageIntro:noop};
        const audio=new Proxy({ctx:null,running:false,move:()=>true},{get:(o,key)=>key in o?o[key]:noop});
        this.run=new BattleRun(this.app.r,input,audio,hud,meta,{species,biome:'forest',seed:53090,tier:0,boosts:[],mode:'standard',shopPreview:true,effectAtlas:await Nl()});
        await this.run.initialized;
        const r=this.run;r.nextCp=Infinity;r.godMode=true;r.state='play';r.aimMode='auto';
        r.director.update=r.events.update=r.minibosses.update=r.hints.tick=noop;
        // The targets stand still between hits, but their hit reactions play out as in battle.
        const enemies=r.enemies;
        enemies.update=(dt=0)=>{
          enemies.stepOniRollPushes(dt);
          const home=this.rollTarget;
          if(home && dt>0 && enemies.isAlive(home.id)){
            // Let the lantern recoil, then float back into the path for the next pass.
            const keep=Math.exp(-7*dt),id=home.id;
            enemies.x[id]=home.x+(enemies.x[id]-home.x)*keep;
            enemies.z[id]=home.z+(enemies.z[id]-home.z)*keep;
            enemies.y[id]=r.terrain.surface(enemies.x[id],enemies.z[id]);
          }
          for(let id=enemies.firstAlive;id<enemies.n;id++){
            if(enemies.isAlive(id))enemies.stepPoseTimers(id,dt);
          }
          enemies.grid.build(enemies.n,enemies.x,enemies.z,enemies.alive,enemies.radius,enemies.dying,enemies.firstAlive);
        };
        this.origin=r.player.pos.clone();
        r.shopHopOrigin=this.origin;
        this.backdrop=await loadShopBackdrop();
        this.previousBackground=r.r.scene.background;r.r.scene.background=this.backdrop;
        this.skyVisible=r.r.sky.visible;
        r.r.sky.visible=false;r.terrain.group.visible=false;
        r.interactables.group.visible=false;r.interactables.render=r.interactables.update=noop;
      }
      if(this.owner!==owner)return;
      const r=this.run,p=r.player,profile=this.app.meta.profile;
      // The demo is reused across purchases. Select art from the live save each time.
      const rank=rankOf(profile,species);
      r.ult.clear();r.enemies.clear();r.projectiles.clear();r.zones.clear();r.vfx.clear();
      r.timers.length=r.anims.length=r.ghosts.length=0;p.moves=Array(4).fill(null);p.buffs.clear();
      if(p.speciesId!==species){
        p.roster=roster.find(actor=>actor.id===species);
        p.setSpecies(species);p.evoStage=0;p.growth=0;p.recompute();
      }
      const oni=species===107;
      this.move=move;
      const showFireBurst=species===4 && this.move===0;
      p.moveSlots=oni?1:3;p.grounded=true;p.slideT=p.speedNow=0;
      r.oniCameraStage=null;
      p.pos.copy(this.origin);p.vel.set(0,0,0);p.facing.set(.15,1);r.camTarget.copy(p.pos);r.camDist=9;
      // The combat room normally limits spawns to its first wave. Keep the
      // showroom target visually distinct even when 震震 is the active hero.
      const targetSpecies=oni?92:107;
      if(r.survival)r.survival.monsters=[monsterForSpecies(targetSpecies)];
      const targets=oni && move===0?[[-6,-2],[5,3],[3,-5]]:showFireBurst?[[6,1.3]]:move===488?[[3.8,1],[-4,1.6],[2.2,-3.5]]:move?[[3.6,1.3]]:[];
      this.rollTarget=null;
      for(const [x,z] of targets){
        const e=r.enemies,k=e.spawn(targetSpecies,p.pos.x+x,p.pos.z+z,1,1,0);
        if(k<0)continue;
        e.hp[k]=e.maxHp[k]=1e8;e.y[k]=r.terrain.surface(e.x[k],e.z[k]);
        if(oni && move===49003)this.rollTarget={id:k,x:e.x[k],z:e.z[k]};
      }
      r.enemies.update();r.lockTarget=-1;
      // Firepower boosts equipped attacks. Give the demo its normal opening fire shot.
      const attack=showFireBurst?52:move;
      if(attack && attack!=='hop' && !p.addMove(attack))throw Error('未找到该角色的技能');
      const m=p.moves[0];if(m)m.timer=0;
      const [key]=await Promise.all([r.sprites.prepareHeroForm(species,undefined,rank),oni?null:r.vfx.crafted.prepareMoveTexture(m?.def.effectKey||m?.def.key||(species===4?'fire-ultimate':'wind-ultimate'))]);
      if(this.owner!==owner)return;
      r.shopFormKey=key;
      const glyph=r.sprites.getAnimatedHeroGlyph(Xl(species,r.skinLook),{species,campKey:key});
      const strip=glyph.material.uniforms.map.value.image;
      const worldSpan=glyphBillboardSize(glyph.bodyHeight())*playerGlyphScale*monsterForSpecies(species).scale;
      this.previewWidth=worldSpan/shopBillboardRatio(species,move,strip);
      this.nextHop=0;
      this.nextUltimate=0;this.active=true;ready();
    }).catch(error=>{
      this.drop();if(this.owner===owner)this.app.notice('演示加载失败，点击技能重试');console.error('商店技能演示',error);
    });
  }
  draw(dt){
    const r=this.run;if(!this.active||!r)return false;
    if(this.move==='hop'&&(this.nextHop-=dt)<=0){
      r.player.oniGaitSeconds=(oniLandingFrame-7)/oniGaitFps;
      this.nextHop=1.15;
    }
    if(this.move===0&&(this.nextUltimate-=dt)<=0){r.ult.fire();this.nextUltimate=Math.max(3,r.ult.active+1);}
    const previousHop=r.player.oniLoveHop,previousRoll=r.player.oniRoll;
    r.realTime+=dt;r.stageTime=0;r.simulate(dt);
    if(previousHop && !r.player.oniLoveHop)r.player.moves[0].timer=.75;
    if(this.rollTarget && r.player.oniRoll && r.player.oniRoll!==previousRoll){
      r.player.moves[0].timer=oniRollDuration+.75;
    }
    r.r.camera.clearViewOffset();r.updateCamera(dt);
    const safe=window.entryViewport?.(),aspect=(safe?.width||window.innerWidth)/(safe?.height||window.innerHeight);
    const camera=r.r.camera;camera.updateMatrixWorld();
    const anchor=this.origin.clone().applyMatrix4(camera.matrixWorldInverse);
    const screenHeight=safe?.height||window.innerHeight;
    const width=this.previewWidth,height=width/aspect;
    const stageHeight=(safe?.h||window.innerHeight)*Number(this.owner.dataset.shopStageHeight);
    const inset=safe?.y||0;
    this.backdrop.repeat.y=screenHeight/(stageHeight+inset);
    this.backdrop.offset.y=1-this.backdrop.repeat.y;
    const floorY=(inset+stageHeight*shopFloorRatio)/screenHeight;
    const left=anchor.x-width*.50,top=anchor.y+height*floorY;
    camera.projectionMatrix.makeOrthographic(left,left+width,top,top-height,camera.near,camera.far,camera.coordinateSystem);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    r.renderWorld(dt);if(r.playerFootRing)r.playerFootRing.visible=false;
    r.vfx.update(dt);r.r.render(dt);return true;
  }
  drop(){this.active=false;if(this.run){const r=this.run;this.run=null;
    if(this.backdrop){
      r.r.scene.background=this.previousBackground;r.r.sky.visible=this.skyVisible;
      this.backdrop.dispose();this.backdrop.image.src='';this.backdrop=null;
    }
    this.app.r.camera.clearViewOffset();r.dispose();}}
  stop(){this.owner=null;this.active=false;this.queue=this.queue.then(()=>this.drop());return this.queue;}
}

