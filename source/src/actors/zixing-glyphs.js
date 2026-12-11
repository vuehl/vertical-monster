import {formKey,formStrip,frameTime} from '../ui/camp-forms.js';
import {glyphCanvas,glyphWordForSpecies,loadGlyphImage} from './paper-glyph-art.js';
import {createOniWalkAtlas} from './oni-walk-art.js';
import {createGlyphBatches} from './glyph-batches.js';
import {spiritDecorationMask,createSpiritDecorationMask} from './spirit-decoration-mask.js';
import {spiritBurstGlow} from './spirit-burst-glow.js';
import {applyShelfMaterial} from '../world/desk-shelf.js';
import {maskSceneInk} from '../effects/scene-ink.js';
import {actorMetrics} from './actor-metrics.js';
import {glyphBillboardSize} from './hero-actions.js';
import {frogWalkTimeline} from '../data/frog-walk.js';
import frogAtlas from '../../../resources/public/config/jizhiwa-frames.json' with {type:'json'};
import {bossGlyphFragment,frogGlyphFragment,frogLayerOrder} from './boss-glyph-art.js';
import {finalBossSpecies} from '../data/character-rules.js';
import {monsterRoster,monsterForSpecies,monsterForWord,monsterAppearance,thirdStageQingfangzhu,secondStageWind,jizhiwaBoss} from '../data/monster-roster.js';
import lanternAnimation from '../../../resources/public/config/qingxingdeng-animation.json' with {type:'json'};
import {combFrameRect,readCombSole} from './comb-walk.js';
import {oniLandingFrame,readOniPoses,sampleOniGait} from './small-oni-motion.js';
import chargeAtlas from '../../../resources/public/config/xiaoheipang-strike.json' with {type:'json'};
import {sampleOniRoll} from './small-oni-roll.js';
import {sampleLoveHop} from './small-oni-love.js';
import {chargeIsDashing,chargePose} from './small-oni-charge.js';
import {sampleOniSlam} from './small-oni-slam.js';
import {oniSlamPaint} from './oni-slam-shader.js';
import {paintOniFlipStrip,oniSlamViewFile,slamTiles,flipColumns,flipScale,slamTile} from './oni-front-flip.js';
// Source frames at takeoff and wing fold for the three flights in the 24 fps clip.
const windFlights=[[0,34],[40,74],[80,114]];
const windFrameMs=1000/(24*.8);
function windFlightAt(frame){
  return frame>=80?windFlights[2]:frame>=40?windFlights[1]:windFlights[0];
}
function windFlightPose(frame){
  const [start,contact]=windFlightAt(frame);
  const t=Math.min(1,(frame-start)/(contact-start));
  const impact=frame-contact;
  return {lift:3.1*4*t*(1-t),squash:impact===1?.5:impact===2?.15:0};
}
function sampleWindFlight(entry,row,moving,nowMs){
  const frames=entry.rows[row],lastContact=windFlights[2][1];
  if(!moving && entry.takeoffAt!=null){
    const phase=Math.max(0,(nowMs-entry.takeoffAt)/entry.frameMs)%entry.frameCount;
    const index=Math.floor(phase),pose=frames[index];
    const [,contact]=windFlightAt(index);
    entry.takeoffAt=undefined;
    if(pose.lift>0 || index>=contact){
      // Finish the final downstroke on release. Align the four-frame wingbeat
      // with the folding cels and retain the current height as the descent starts.
      const framesLeft=contact-phase;
      const tail=framesLeft<=4?lastContact-framesLeft:104+phase%4;
      entry.landing={time:nowMs,tail,lift:pose.lift};
    }
  }
  if(entry.landing){
    const {time,tail,lift}=entry.landing;
    const elapsed=Math.max(0,(nowMs-time)/entry.frameMs),phase=tail+elapsed;
    if(phase<entry.frameCount-1){
      const duration=lastContact-tail;
      const progress=duration>0?Math.min(1,elapsed/duration):1;
      const pose=frames[Math.floor(phase)];
      entry.landingPose??={};
      return Object.assign(entry.landingPose,pose,{lift:lift*(1-progress*progress)});
    }
    entry.landing=undefined;
  }
  if(!moving)return frames[0];
  entry.takeoffAt??=nowMs;
  const elapsed=Math.max(0,nowMs-entry.takeoffAt);
  return frames[Math.floor(elapsed/entry.frameMs+1e-8)%entry.frameCount];
}
// Reuse actor batches and collision data with the supplied paper cutouts.
export function installGlyphs(run,{Texture,colorSpace,species}) {
  if(run.sprites.zxGlyphs)return;
  run.sprites.zxGlyphs=true;
  const get=run.sprites.get.bind(run.sprites),clear=run.sprites.clear.bind(run.sprites);
  const batches=createGlyphBatches(run.sprites),begin=run.sprites.begin.bind(run.sprites),end=run.sprites.end.bind(run.sprites);
  run.sprites.begin=(...args)=>{begin(...args);batches.begin();};
  run.sprites.end=()=>{end();batches.flush();};
  const shadow=run.sprites.shadows.mesh.material;
  const shelfUniforms=run.sprites.shelfUniforms={uShelfActive:{value:false},uShelfDepth:{value:null},uDeskLightMask:{value:null}};
  run.sprites.setShelfDepth=(texture,lightMask)=>{
    shelfUniforms.uShelfActive.value=!!texture;
    shelfUniforms.uShelfDepth.value=texture??null;
    shelfUniforms.uDeskLightMask.value=lightMask??null;
  };
  shadow.transparent=true;shadow.blending=1;shadow.depthWrite=false;
  // Linear-space ink must stay darker than the illustrated desk's dark mat.
  shadow.fragmentShader='varying vec2 vUv; void main(){float d=length((vUv-.5)*2.); float a=(1.-smoothstep(.25,1.,d))*.34;gl_FragColor=vec4(.007,.010,.012,a);}';shadow.needsUpdate=true;
  applyShelfMaterial(shadow,shelfUniforms,'p','iS.xyz','shadow');
  run.sprites.clipFootRing=ring=>{
    applyShelfMaterial(ring.material,shelfUniforms,'(modelMatrix*vec4(position,1.)).xyz','modelMatrix[3].xyz',false);
    return ring;
  };
  let disposed=false;
  // Direction order is camera-relative: front, front-right, right, then back.
  const directionalHeroes=new Map();
  function directionalHero(id){
    if(id!==4&&id!==16)return;
    if(directionalHeroes.has(id))return directionalHeroes.get(id);
    const spirit=id===4,columns=spirit?20:30,rowsPerDirection=spirit?2:4;
    const frameCount=columns*rowsPerDirection,atlasRows=8*rowsPerDirection;
    const makeTexture=()=>{
      const t=new Texture();t.colorSpace=colorSpace;t.generateMipmaps=false;t.minFilter=t.magFilter;return t;
    };
    const texture=makeTexture();
    // Keep the source atlas for all other directions. Only this strip needs a composited wing.
    const leftUp=spirit?null:{texture:makeTexture(),animation:true};
    const rows=Array.from({length:8},(_,direction)=>Array.from({length:frameCount},(_,frame)=>{
      const x=frame%columns,y=direction*rowsPerDirection+Math.floor(frame/columns);
      const useLeftUp=!spirit && direction===5;
      const top=useLeftUp?y%rowsPerDirection:y,height=useLeftUp?rowsPerDirection:atlasRows;
      return {species:id,index:frame,directional:true,leftUp:useLeftUp,spirit,renderScale:spirit?1.24:1.63,
        ...(spirit?{}:windFlightPose(frame)),
        rect:new Float32Array([x/columns,1-(top+1)/height,(x+1)/columns,1-top/height])};
    }));
    const entry={texture,leftUp,animation:true,rows,frameCount,frameMs:spirit?125:windFrameMs,decorationMask:spirit?createSpiritDecorationMask():null};
    directionalHeroes.set(id,entry);
    return entry;
  }
  function prepareDirectionalHero(id){
    const entry=directionalHero(id);
    if(!entry||entry.texture.image)return;
    entry.loading??=Promise.all([
      loadGlyphImage(monsterForSpecies(id).file),
      entry.leftUp?loadGlyphImage('dijiang-left-up-wing.webp'):null,
    ]).then(([image,patch])=>{
      if(disposed)return;
      if(patch){
        const strip=document.createElement('canvas');strip.width=image.width;strip.height=image.height/8;
        const ctx=strip.getContext('2d');
        ctx.drawImage(image,0,5*strip.height,strip.width,strip.height,0,0,strip.width,strip.height);
        ctx.drawImage(patch,0,0);
        entry.leftUp.texture.image=strip;entry.leftUp.texture.needsUpdate=true;
      }
      entry.texture.image=image;entry.texture.needsUpdate=true;
    }).finally(()=>{entry.loading=null;});
    return entry.loading;
  }
  // Shared video textures are loaded once for every monster role.
  function enemyArt(mipmaps=false){
    const texture=new Texture();
    texture.colorSpace=colorSpace;texture.generateMipmaps=mipmaps;
    if(!mipmaps)texture.minFilter=texture.magFilter;
    return {texture,animation:true};
  }
  function prepareEnemyArt(entry,file,decode){
    if(disposed||entry.texture.image)return;
    entry.loading??=loadGlyphImage(file).then(image=>{
      if(disposed)return;
      decode?.(image);entry.texture.image=image;entry.texture.needsUpdate=true;
    }).finally(()=>{entry.loading=null;});
    return entry.loading;
  }
  const lantern=enemyArt(),smallOni=enemyArt(true),oniStrike=enemyArt(),comb=enemyArt();
  const rollingOni={...smallOni};
  const strike={...oniStrike};
  const strikeFrames=chargeAtlas.frames.map((poses,row)=>poses.map(([foot,width,height],col)=>{
    const {cell,columns}=chargeAtlas,w=cell*columns,h=cell*chargeAtlas.frames.length;
    return {width,height,rect:new Float32Array([(col*cell+.5)/w,1-(row*cell+foot+.5)/h,
      ((col+1)*cell-.5)/w,1-(row*cell+.5)/h])};
  }));
  strike.rect=strikeFrames[0][0].rect;
  const oniViews=enemyArt(),oniFlips=new Map(),residentFlips=new Set();
  function oniFlipArt(row){
    const cached=oniFlips.get(row);
    if(cached?.texture.image){
      residentFlips.delete(row);residentFlips.add(row);
      return cached;
    }
    if(!oniViews.texture.image){
      prepareEnemyArt(oniViews,oniSlamViewFile)?.catch(()=>{});
      return;
    }
    // Keep both players' most recent facing directions resident. Existing
    // render batches retain their texture objects if an old direction returns.
    if(residentFlips.size>=2){
      const oldest=residentFlips.values().next().value,old=oniFlips.get(oldest);
      for(const texture of [old.texture,old.warp]){
        texture.dispose();texture.image.width=texture.image.height=1;texture.image=null;
      }
      residentFlips.delete(oldest);
    }
    const entry=cached??enemyArt(),{art:strip,warp}=paintOniFlipStrip(oniViews.texture.image,row);
    entry.warp??=new Texture();entry.warp.image=warp;
    entry.warp.generateMipmaps=false;entry.warp.minFilter=entry.warp.magFilter;entry.warp.needsUpdate=true;
    entry.direction=row;entry.texture.image=strip;entry.texture.needsUpdate=true;
    residentFlips.add(row);
    if(cached)return entry;
    const tile=strip.width/flipColumns;
    entry.flip=true;
    entry.frames=Array.from({length:slamTiles},(_,i)=>{
      const x=i%flipColumns*tile,y=Math.floor(i/flipColumns)*tile;
      return new Float32Array([(x+.5)/strip.width,1-(y+tile-.5)/strip.height,
        (x+tile-.5)/strip.width,1-(y+.5)/strip.height]);
    });
    entry.rect=entry.frames[0];oniFlips.set(row,entry);
    return entry;
  }
  const bossArt=enemyArt();
  // The eight cutouts are packed clockwise from front in two rows of four.
  const bossViews=Array.from({length:8},(_,dir)=>{
    const x=dir%4,y=Math.floor(dir/4);
    return {rect:new Float32Array([x/4,1-(y+1)/2,(x+1)/4,1-y/2]),renderScale:thirdStageQingfangzhu.scale};
  });
  bossArt.rect=bossViews[0].rect;
  const frogArt=enemyArt(true),frogMotion=enemyArt();
  frogMotion.texture.colorSpace=''; // The two channels encode signed UV offsets.
  const frogFrames=frogAtlas.views.map(({rect:[x,y,w,h],frames},direction)=>{
    const size=frogAtlas.size;
    const rect=new Float32Array([(x+.5)/size,1-(y+h-.5)/size,(x+w-.5)/size,1-(y+.5)/size]);
    return frames.map(([width,height,sole,center,span,padCenter],index)=>({
      rect,width,height,renderScale:jizhiwaBoss.scale,motionFrame:direction*frames.length+index,
      footprint:{sole,center,width:span,padCenter},
    }));
  });
  frogArt.rect=frogFrames[0][0].rect;
  run.sprites.frogBillboardSize=(speciesId,scale)=>{
    const batch=run.sprites.getMonster(speciesId,jizhiwaBoss.name);
    return glyphBillboardSize(batch.bodyHeight(1))*scale*jizhiwaBoss.scale;
  };
  // The charge was authored at a half-span of 42 texels on the 128px collision reference.
  run.sprites.frogChargeHalfWidth=(speciesId,scale)=>run.sprites.frogBillboardSize(speciesId,scale)*.33071;
  function frogFrame(dir,seconds,moving,pose){
    const frames=frogFrames[dir];
    if(!pose){
      const step=frogWalkTimeline[Math.floor((seconds%1)*frogWalkTimeline.length)];
      return frames[moving?16+step:0];
    }
    const t=Math.max(0,Math.min(1,pose.progress));
    if(pose.kind==='charge'&&pose.stage==='move')return frames[Math.floor(t*24)%8];
    if(pose.stage==='warn')return frames[t<.5?8:9];
    if(pose.kind==='slam'&&pose.stage==='move')return frames[t<.14?10:t<.40?11:t<.68?12:13];
    if(pose.kind==='slam'&&pose.stage==='recover')return frames[t<.5?14:15];
    return frames[0];
  }
  function readCombWalk(image){
    const cell=image.width/26;
    const strip=document.createElement('canvas');strip.width=image.width;strip.height=cell;
    const ctx=strip.getContext('2d',{willReadFrequently:true});
    comb.rows=[];
    for(let y=0;y<image.height;y+=cell){
      ctx.clearRect(0,0,image.width,cell);
      ctx.drawImage(image,0,y,image.width,cell,0,0,image.width,cell);
      const rgba=ctx.getImageData(0,0,image.width,cell).data;
      const frames=Array.from({length:26},(_,col)=>{
        const x=col*cell;
        const rect=new Float32Array([(x+.5)/image.width,1-(y+cell-.5)/image.height,
          (x+cell-.5)/image.width,1-(y+.5)/image.height]);
        return {rect,sole:readCombSole(rgba,image.width,x,cell)};
      });
      comb.rows.push(frames.slice(0,13),frames.slice(13));
    }
    comb.rect=comb.rows[0][0].rect;
  }
  const lanternRows=Array.from({length:8},(_,dir)=>Array.from({length:lanternAnimation.frames},(_,frame)=>{
    const cols=lanternAnimation.columns,rows=8*lanternAnimation.rowsPerDirection;
    const x=frame%cols,y=lanternAnimation.rowsPerDirection*dir+Math.floor(frame/cols);
    return new Float32Array([x/cols,1-(y+1)/rows,(x+1)/cols,1-y/rows]);
  }));
  lantern.rect=lanternRows[0][0];
  function prepareOniWalk(){
    if(disposed||smallOni.texture.image)return;
    smallOni.loading??=Promise.all([loadGlyphImage('xiaoheipang.webp'),prepareEnemyArt(oniViews,oniSlamViewFile)]).then(([motion])=>{
      if(disposed)return;
      const {rows,heroRows}=readOniPoses(motion);
      smallOni.rows=rows;smallOni.heroRows=heroRows;smallOni.rect=rows[0][0].rect;
      smallOni.texture.image=createOniWalkAtlas(oniViews.texture.image);smallOni.texture.needsUpdate=true;
    }).finally(()=>{smallOni.loading=null;});
    return smallOni.loading;
  }
  function readOniStrikeAngles(image){
    const cell=image.height/8,cols=image.width/cell;
    oniStrike.rows=Array.from({length:8},(_,row)=>Array.from({length:cols},(_,col)=>new Float32Array([
      (col*cell+.5)/image.width,1-((row+1)*cell-.5)/image.height,
      ((col+1)*cell-.5)/image.width,1-(row*cell+.5)/image.height])));
    oniStrike.rect=oniStrike.rows[0][0];
  }
  run.sprites.getSmallOniEnemy=(id,attacking=false)=>{
    const entry=attacking?oniStrike:smallOni;
    return entry.rows && skin(get(id,false,attacking?'震震-顶角':'震震'),'震震',entry);
  };
  run.sprites.smallOniStrikeRect=(row,pitch)=>oniStrike.rows[row][Math.round(pitch*(oniStrike.rows[row].length-1))];
  const sampledGait={};
  run.sprites.smallOniFrame=(row,seconds)=>{
    const tick=seconds*24,frame=Math.floor(tick),fraction=tick-frame,poses=smallOni.rows[row];
    const from=poses[frame%120],to=poses[(frame+1)%120];
    sampledGait.rect=from.rect;
    sampledGait.width=from.width+(to.width-from.width)*fraction;
    sampledGait.height=from.height+(to.height-from.height)*fraction;
    sampledGait.lift=from.lift+(to.lift-from.lift)*fraction;
    return sampledGait;
  };
  run.sprites.getLanternEnemy=id=>{
    if(!lantern.texture.image)return null;
    return skin(get(id,false,'qingxingdeng'),'青行灯',lantern);
  };
  run.sprites.lanternFrame=(row,seconds)=>lanternRows[row][Math.floor(Math.max(0,seconds)*lanternAnimation.fps)%lanternAnimation.frames];
  function monsterEntry(actor){
    if(actor===jizhiwaBoss)return frogArt;
    if(actor===thirdStageQingfangzhu)return bossArt;
    if(actor.name==='篦齿婆')return comb;
    return actor.id===92?lantern:actor.id===107?smallOni:directionalHero(actor.walkSpecies??actor.id);
  }
  function prepareMonster(actor){
    if(actor===jizhiwaBoss){
      if(!frogArt.texture.image||!frogMotion.texture.image)
        return Promise.all([prepareEnemyArt(frogArt,actor.file),prepareEnemyArt(frogMotion,actor.motionFile)]);
      return;
    }
    if(actor===thirdStageQingfangzhu)return prepareEnemyArt(bossArt,actor.file);
    if(actor.name==='篦齿婆')return prepareEnemyArt(comb,actor.file,readCombWalk);
    if(actor.id===92)return prepareEnemyArt(lantern,'qingxingdeng.webp');
    if(actor.id===107)return prepareOniWalk();
    return prepareDirectionalHero(actor.walkSpecies??actor.id);
  }
  run.sprites.getMonster=(id,word,row=0,fading=false)=>{
    const actor=monsterForWord(word)??monsterAppearance(id);
    const base=monsterEntry(actor),leftUp=row===5&&!!base.leftUp;
    const entry=leftUp?base.leftUp:base;
    const ready=prepareMonster(actor);
    if(ready)entry.ready=ready;
    entry.rect??=base.rows?.[leftUp?row:0]?.[0]?.rect;
    return skin(get(id,false,'monster-'+actor.id+(leftUp?'-left-up':'')+(fading?'-fade':'')),actor.name,entry,false,fading);
  };
  run.sprites.monsterFrame=(word,row,seconds,moving=true,bossPose=null)=>{
    const actor=monsterForWord(word),entry=actor&&monsterEntry(actor);
    if(!entry?.texture.image)return null;
    if(entry===frogArt)return frogFrame(row,seconds,moving,bossPose);
    if(entry===bossArt)return bossViews[row];
    if(entry===comb)return {...combFrameRect(comb.rows,row,moving?seconds:0),renderScale:actor.scale};
    if(actor.id===92)return {rect:run.sprites.lanternFrame(row,seconds),renderScale:actor.scale,lift:0};
    if(actor.id===107){const pose=run.sprites.smallOniFrame(row,seconds);return {...pose,renderScale:actor.scale};}
    const windAtRest=!moving && (actor.walkSpecies??actor.id)===16;
    const index=windAtRest?0:Math.floor(seconds*1000/entry.frameMs)%entry.frameCount;
    const pose=entry.rows[row][index];
    if(actor===secondStageWind)return {rect:pose.rect,renderScale:actor.scale,lift:0};
    return {...pose,lift:actor.id===4?.18+.1*Math.sin(seconds*4):Math.min(.8,pose.lift||0),renderScale:actor.scale};
  };
  function skin(batch,override,heroEntry,player=false,fading=false){
    if(batch.zxGlyph){batch.zxGlyphRect=heroEntry?.rect??batch.zxGlyphRect;return batch;}
    const data=species(batch.sid);if(!data)return batch;
    const word=override||glyphWordForSpecies(batch.sid);
    const m=batch.material;batch.zxGlyph=word;
    const entry=heroEntry,t=entry.texture;batch.zxGlyphRect=entry.rect;
    m.uniforms.map.value.dispose();m.uniforms.map.value=t;
    m.uniforms.zxGlyph={value:t};m.uniforms.uLean.value=entry.animation?1:.65;
    const guardian=word===secondStageWind.name;
    if(guardian||entry===strike||entry===oniStrike)m.defines.SHARP_ATLAS=1;
    if(guardian){
      // All eight walk strips plant the feet two pixels above the bottom of their 96px cells.
      m.vertexShader=m.vertexShader.replace('position.y * size.y','(position.y-2./96.) * size.y');
    }
    m.uniforms.uTexel.value.set(1/1024,1/1024);
    if(t.image)m.uniforms.uTexel.value.set(1/t.image.width,1/t.image.height);
    if(entry.flip){
      m.defines.SOFT_ATLAS_EDGES=1;
      m.transparent=true;m.depthWrite=false;
      maskSceneInk(m);
      // This pose already contains the squash. Its fourth FX channel fades the
      // rim independently for each caster, including teammates in the same batch.
      m.vertexShader=m.vertexShader.replace('float sq = iFx.w;','float sq = 0.;')
        .replace('position.x * size.x',`position.x * ${flipScale} * size.x`)
        .replace('position.y * size.y',`((position.y-.5)*${flipScale}+.5) * size.y`);
    }
    if(entry===rollingOni){
      // This batch uses the squash channel for the axle angle. Plant the round
      // cheek at the contact point while turning around the body, not its feet.
      m.vertexShader=m.vertexShader.replace('float sq = iFx.w;', 'float sq = 0.;')
        .replace('vec3 world = iPos + right * (position.x * size.x) + up * (position.y * size.y);', `
          float s=sin(iFx.w), c=cos(iFx.w);
          vec2 p=(position.xy-vec2(0.,.44))*size;
          vec2 rolled=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
          float support=length(vec2(.46*size.x*s,.44*size.y*c));
          vec3 world=iPos+right*rolled.x+up*(rolled.y+support);`);
    }
    const frogCutout=entry===frogArt;
    if(frogCutout){
      batch.mesh.renderOrder=frogLayerOrder.body;
      m.uniforms.uFrogMotion={value:frogMotion.texture};
      m.uniforms.uFrogGrid={value:new Float32Array([frogFrames[0].length,frogFrames.length,frogAtlas.flowTile,frogAtlas.flowGain])};
      m.uniforms.uFrogPaws={value:new Float32Array(frogAtlas.paws)};
      // Put the visible toes at iPos. Keep z-fighting bias out of the projected XY position.
      m.vertexShader=m.vertexShader.replace('position.y * size.y','(position.y-iLook.x) * size.y')
        .replace('mv.z += 0.25 + iSize.y * 0.05;', '')
        .replace('gl_Position = projectionMatrix * mv;', 'gl_Position = projectionMatrix * mv; gl_Position.z -= .0001*gl_Position.w;');
    }else if(entry!==comb){
      // Enemy instances can use the look channels for a ground-anchored drag lean.
      // Normal appearance swatches occupy non-negative palette indices.
      m.vertexShader=m.vertexShader.replace('vWorldPos = world;',
        'if(iLook.x<0.)world+=right*(iLook.y*position.y*size.y); vWorldPos = world;')
        .replace('vLook = iLook;', 'vLook = iLook.x<0.?vec2(0.):iLook;');
    }
    if(entry===comb){
      // Roll the single silhouette around its feet; enemy instances have no player look palette.
      m.vertexShader=m.vertexShader.replace('vec3 world = iPos +',`
        vec2 foot = position.xy * size;
        float s = sin(iLook.y), c = cos(iLook.y);
        vec2 tilted = vec2(c*foot.x-s*foot.y, s*foot.x+c*foot.y);
        vec3 world = iPos +`).replace('right * (position.x * size.x) + up * (position.y * size.y)',
          'right * tilted.x + up * (tilted.y-iLook.x)')
        .replace('mv.z += 0.25 + iSize.y * 0.05;', '')
        .replace('gl_Position = projectionMatrix * mv;', 'gl_Position = projectionMatrix * mv; gl_Position.z -= .0001*gl_Position.w;')
        .replace('vLook = iLook;', 'vLook = vec2(0.);');
    }
    if(entry===oniStrike){
      // The horn cells have a quarter-body margin on every side; keep the torso on the gait pivot.
      m.vertexShader=m.vertexShader.replace('right * (position.x * size.x) + up * (position.y * size.y)',
        'right * (1.5 * position.x * size.x) + up * ((1.5 * position.y - .25) * size.y)');
    }
    batch.ready=!!t.image;
    if(entry.ready&&!batch.ready)entry.ready.then(()=>{
      if(disposed||!t.image)return;
      m.uniforms.uTexel.value.set(1/t.image.width,1/t.image.height);
      batch.ready=true;
    },error=>{if(!disposed)batch.loadError=error;});
    m.fragmentShader=m.fragmentShader.replace('uniform sampler2D map;','uniform sampler2D map; uniform sampler2D zxGlyph;').replaceAll('texture2D(map,','texture2D(zxGlyph,');
    batch.zxOriginalGlyph=player;
    // The final encounter now wears a roster monster's atlas.
    const bossRim=!entry.ghost&&batch.sid===finalBossSpecies;
    if(heroEntry?.ghost){
      batch.mesh.renderOrder=.8;
      const pigments={
        fire:'c.a*=smoothstep(.035,.10,max(c.r,max(c.g,c.b)));c.rgb=vec3(.06,.24,1.);',
        wind:'c.rgb=mix(c.rgb,vec3(.65,.92,1.),.85);',
        horn:'c.rgb=mix(c.rgb,vec3(.49,.41,.32),.27);',
        dash:'c.rgb=mix(c.rgb,vec3(1.),.8);',
      };
      m.fragmentShader=`uniform sampler2D zxGlyph; varying vec2 vUv; varying vec4 vFx;
        void main(){
          vec4 c=texture2D(zxGlyph,vUv);
          ${pigments[entry.ghost]}
          c.a*=clamp(vFx.y,0.,1.);
          if(c.a<.01)discard;
          gl_FragColor=c;
        }`;
      m.transparent=true;m.depthWrite=false;
    }else if(bossRim){
      m.fragmentShader=frogCutout?frogGlyphFragment:bossGlyphFragment;
      m.transparent=true;m.depthWrite=false;
      maskSceneInk(m);
    }else if(batch.zxOriginalGlyph&&batch.sid!==107){
      // Match the appearance swatches on both static and animated cutouts.
      const recolor=batch.id!==batch.sid?'c.rgb=c.brg;':'if(vFx.z>8.9 || (vFx.z>4.9 && vFx.z<6.5))c.rgb=c.gbr;';
      m.fragmentShader=`uniform sampler2D zxGlyph;
        varying vec2 vUv;
        varying vec4 vFx;
        varying vec4 vTint;
        void main(){
          vec4 c=texture2D(zxGlyph,vUv);
          if(c.a<.01)discard;
          ${recolor}
          c.rgb=mix(c.rgb,c.rgb*vTint.rgb*1.4+vTint.rgb*.12,vTint.w);
          c.rgb=mix(c.rgb,vec3(1.),clamp(vFx.x,0.,1.));
          c.a*=1.-clamp(-vFx.y,0.,1.);
          gl_FragColor=c;
        }`;
      m.transparent=true;m.depthWrite=false;
      maskSceneInk(m);
    }
    if(player&&batch.sid===107){
      // A smoke-ball fade is a player state, not the enemy death dissolve.
      // Keep the authored roll/charge/slam shaders and a continuous body silhouette.
      m.fragmentShader=m.fragmentShader.replace('float diss = vFx.y;','float diss = 0.;')
        .replace('gl_FragColor = vec4(col, 1.);','gl_FragColor = vec4(col, 1.-clamp(vFx.y,0.,.4));');
      m.transparent=true;m.depthWrite=false;maskSceneInk(m);
    }
    if(!player&&!entry.ghost&&!bossRim){
      // The body flashes and leaves quickly. Separate solid debris supplies
      // the break-up; never cut the character atlas into visible puzzle pieces.
      m.fragmentShader=m.fragmentShader.replace(/  \/\/ Dissolve \(death\):[\s\S]*?(?=  if \(lk > 0.5\))/, '')
        .replace('void main(){','void main(){\nfloat bodyAlpha=1.-smoothstep(.04,.26,max(vFx.y,0.));')
        .replace('vec4(col, 1.)','vec4(col, bodyAlpha)')
        .replace('vec4(oc, 1.)','vec4(oc, bodyAlpha)')
        .replace('1.6*pulse), 1.)','1.6*pulse), bodyAlpha)');
      m.transparent=fading;m.depthWrite=!fading;maskSceneInk(m);
    }
    if(entry.flip){
      const front=entry.direction,back=(front+4)%8;
      m.uniforms.uOniViews={value:oniViews.texture};
      m.uniforms.uOniWarp={value:entry.warp};
      m.uniforms.uOniWarpSize={value:new Float32Array([entry.warp.image.width,entry.warp.image.height])};
      m.uniforms.uOniTiles={value:new Float32Array([front%4,Math.floor(front/4),back%4,Math.floor(back/4)])};
      m.fragmentShader=m.fragmentShader.replace('void main(){',oniSlamPaint+'\nvoid main(){')
        .replace('vec4 c = texture2D(zxGlyph, vUv);','vec4 c = oniSlamPixel();');
    }
    if(entry.decorationMask)m.uniforms.zxSpiritDecoration={value:entry.decorationMask};
    if(player&&!entry.ghost&&monsterForSpecies(batch.sid)?.id===4){
      m.uniforms.uSpiritBurst={value:0};
      m.fragmentShader=m.fragmentShader.replace('void main(){',spiritBurstGlow(!!entry.decorationMask)+'\nvoid main(){')
        .replace('vec4 c=texture2D(zxGlyph,vUv);','vec4 c=texture2D(zxGlyph,vUv);c.a=spiritAlpha(vUv);c=spiritGlow(c);');
    }else if(entry.decorationMask){
      m.fragmentShader='uniform sampler2D zxSpiritDecoration;\n'+m.fragmentShader
        .replace(/void main\s*\(\s*\)\s*\{/,match=>match+'\n'+spiritDecorationMask);
    }
    const heroInk=player&&!entry.ghost&&!bossRim;
    applyShelfMaterial(m,shelfUniforms,'world','iPos',(heroInk||frogCutout)?'hero':true);
    const style=entry.ghost?'-ghost-'+entry.ghost:player?(batch.id===batch.sid?'-original':'-classic'):fading?'-fade':'';
    const rim=bossRim?'-boss-rim':'';
    if(rim&&!frogCutout)m.uniforms.uDeskSunHeadroom.value=.029;
    m.needsUpdate=true;batches.add(batch,t.uuid+style+rim+(guardian?'-guardian':entry===rollingOni?'-roll':entry===strike?'-charge':''),entry.ghost?96:(entry===lantern||entry===smallOni||entry===oniStrike||entry===comb)?24:1);return batch;
  }
  run.sprites.getAllyGlyph=(id,playerSpecies)=>{
    return run.sprites.getMonster(id,monsterForSpecies(playerSpecies)?.name);
  };
  const campSkins=new Map();
  run.sprites.prepareHeroForm=async (id,renderer,rank)=>{
    let key;
    if(rank&&(id===4||id===16)){
      key=formKey(id,rank);
      if(!campSkins.has(key)){
        const strip=await formStrip(id,rank);if(disposed)return;
        const texture=new Texture(strip);texture.colorSpace=colorSpace;texture.needsUpdate=true;
        campSkins.set(key,{texture,animation:true,rank,frames:strip.width/strip.height});
      }
    }
    const actor=monsterForSpecies(id)||monsterRoster[0];
    await prepareMonster(actor);
    if(id===107){
      await prepareEnemyArt(oniStrike,'xiaoheipang-strike.webp',readOniStrikeAngles);
      if(!disposed){
        renderer?.initTexture(strike.texture);renderer?.initTexture(oniViews.texture);
        const front=oniFlipArt(0);
        renderer?.initTexture(front.texture);renderer?.initTexture(front.warp);
      }
    }
    const texture=monsterEntry(actor).texture;
    if(!disposed && texture?.image)renderer?.initTexture(texture);
    return key;
  };
  run.sprites.heroFrame=(actor,id,action,nowMs,poseIndex)=>{
    const identity=monsterForSpecies(id)||monsterRoster[0];
    if(id===107 && smallOni.heroRows){
      const seconds=actor.dead||action==='faint'?0:actor.oniGaitSeconds??0;
      const row=run.sprites.dirRow(actor.facing?.x??actor.fx??0,actor.facing?.y??actor.fz??1);
      const frame=actor.oniHeroFrame??={species:id,renderScale:identity.scale};
      if(actor.revivalRise){
        sampleOniGait(smallOni.heroRows,row,0,frame);
        frame.action='idle';frame.sweep=false;frame.turns=0;
        return frame;
      }
      const rollTime=actor.oniRoll?.time??actor.oniRollTime;
      if(rollTime!=null&&!actor.dead&&action!=='faint'){
        const fx=actor.facing?.x??actor.fx??0,fz=actor.facing?.y??actor.fz??1;
        const {camRight,camFwd}=run.sprites;
        sampleOniRoll(rollTime,fx*camRight.x+fz*camRight.z,-fx*camFwd.x-fz*camFwd.z,run.sprites.cameraElevation,frame);
        const poses=smallOni.heroRows[frame.rollRow],base=poses[0];
        Object.assign(frame,{action:'roll',sweep:false,turns:0,rect:frame.rollTucked?poses[oniLandingFrame].rect:base.rect,
          width:base.width*frame.stretch,height:base.height/frame.stretch});
        const entryGait=actor.oniRoll?.entryGait??actor.oniRollEntryGait;
        if(entryGait && rollTime<.10){
          const gait=sampleOniGait(smallOni.heroRows,row,entryGait,sampledGait);
          const t=rollTime/.10,weight=1-t*t*(3-2*t);
          frame.width+=(gait.width-frame.width)*weight;frame.height+=(gait.height-frame.height)*weight;
          if(rollTime<.045)frame.rect=gait.rect;
        }
        return frame;
      }
      const chargeTime=actor.oniCharge?.time??actor.oniChargeTime;
      if(chargeTime!=null&&!strike.texture.image)prepareEnemyArt(oniStrike,'xiaoheipang-strike.webp',readOniStrikeAngles)?.catch(()=>{});
      if(chargeTime!=null&&strike.texture.image&&!actor.dead&&action!=='faint'){
        const tile=chargePose(chargeTime,actor.oniCharge?.contactTime),pose=strikeFrames[row][tile];
        // The flank view reads as a forward thrust. Preserve ink area in every direction.
        const side=Math.abs(Math.sin(row*Math.PI/4));
        const stretch=1+(tile<=5?.034*tile:.17+.04*(tile-5))*side;
        Object.assign(frame,pose,{action:'charge',sweep:false,lift:0,turns:0,
          width:pose.width*stretch,height:pose.height/stretch});
        const entryGait=actor.oniCharge?.entryGait??actor.oniChargeEntryGait;
        if(entryGait && chargeTime<.10){
          const planted=sampleOniGait(smallOni.heroRows,row,entryGait,sampledGait),idle=smallOni.heroRows[row][0];
          const weight=1-chargeTime/.10;
          frame.width*=1+(planted.width/idle.width-1)*weight;
          frame.height*=1+(planted.height/idle.height-1)*weight;
        }
        return frame;
      }
      const loveTime=actor.oniLoveHop?.time??actor.oniLoveHopTime;
      if(loveTime!=null&&!actor.dead&&action!=='faint'){
        sampleLoveHop(loveTime,frame);
        const pose=smallOni.heroRows[row][frame.pose],base=smallOni.heroRows[row][frame.pose===13?0:9];
        Object.assign(frame,{action:'love-hop',sweep:false,lift:0,turns:0,rect:pose.rect,
          width:base.width*frame.stretch,height:base.height/frame.stretch});
        return frame;
      }
      const slamTime=actor.oniSlam?.time??actor.oniSlamTime;
      if(slamTime!=null&&!actor.dead&&action!=='faint'){
        sampleOniSlam(slamTime,frame);
        const flip=oniFlipArt(row);
        const stance=smallOni.heroRows[row][frame.pose];
        frame.flipRow=flip?row:-1;
        frame.rect=flip?flip.frames[slamTile(frame,stance.index)]:stance.rect;
        if(!flip){frame.sweep=false;frame.slamRim=0;}
        frame.action='slam';return frame;
      }
      frame.sweep=false;frame.turns=0;
      sampleOniGait(smallOni.heroRows,row,seconds,frame);
      frame.action=seconds?'walk':'idle';
      return frame;
    }
    const battle=actor.run;
    const key=actor===battle?.player&&battle.shopFormKey;
    if(key&&campSkins.has(key)){
      const {rank,frames}=campSkins.get(key);
      const i=Math.floor(nowMs/frameTime(rank))%frames,flip=actor.facing.x<-.25;
      return {species:identity.id,campKey:key,action,index:i,renderScale:identity.scale,
        rect:flip?[(i+1)/frames,0,i/frames,1]:[i/frames,0,(i+1)/frames,1]};
    }
    const entry=directionalHeroes.get(identity.id);
    if(entry?.texture.image){
      const row=run.sprites.dirRow(actor.facing?.x??actor.fx??0,actor.facing?.y??actor.fz??1);
      const faint=actor.dead||action==='faint';
      const pose=faint?entry.rows[row][0]:identity.id===16&&actor.run?.player===actor
        ?sampleWindFlight(entry,row,actor.speedNow>.6,nowMs)
        :entry.rows[row][Math.floor(Math.max(0,nowMs)/entry.frameMs)%entry.frameCount];
      // Retain the action metadata used by the existing movement/render callers.
      actor.monsterHeroFrame??={};
      return Object.assign(actor.monsterHeroFrame,pose,{action:faint?'faint':action??(actor.speedNow>.6?'walk':'idle')});
    }
    return undefined;
  };
  run.sprites.getAnimatedHeroGlyph=(id,frame)=>{
    if(frame.species===107){
      if(frame.action==='roll')return skin(get(id,false,'hero-oni-roll'),'震震',rollingOni,true);
      if(frame.action==='charge')return skin(get(id,false,'hero-oni-charge'),'震震',strike,true);
      if(frame.action==='slam'&&frame.flipRow>=0)return skin(get(id,false,'hero-oni-flip-'+frame.flipRow),'震震',oniFlips.get(frame.flipRow),true);
      return skin(get(id,false,'hero-oni-walk'),'震震',smallOni,true);
    }
    const word=glyphWordForSpecies(frame.species);
    if(frame.campKey)return skin(get(id,false,'camp-'+frame.campKey),word,campSkins.get(frame.campKey),true);
    const entry=directionalHeroes.get(frame.species);
    return frame.leftUp?skin(get(id,false,'hero-left-up'),word,entry.leftUp,true)
      :skin(get(id,false,'hero-eight-way'),word,entry,true);
  };
  const hornGhost={...strike,ghost:'horn'};
  run.sprites.pushOniTrail=(actor,pos,row,scale,frame,vfx,own)=>{
    if(frame?.action!=='charge'||!vfx.crafted.allowed(own)){
      actor.oniTrail=null;return;
    }
    const t=actor.oniCharge?.time??actor.oniChargeTime;
    const trail=actor.oniTrail??={poses:[],previous:null};
    const last=trail.previous;
    if(last && t<last.t)trail.poses.length=0;
    else if(last && t>last.t && (chargeIsDashing(t)||chargeIsDashing(last.t)) &&
        Math.hypot(pos.x-last.x,pos.z-last.z)>.30){
      trail.poses.push(last);
      if(trail.poses.length>2)trail.poses.shift();
    }
    if(!last||last.t!==t){
      trail.previous={x:pos.x,y:pos.y,z:pos.z,t,row,rect:frame.rect,width:frame.width,height:frame.height};
    }
    for(const pose of trail.poses){
      const opacity=Math.max(0,1-(t-pose.t)/.085)*.36*vfx.opacity*(own?vfx.ownOpacity:1);
      if(opacity<.015)continue;
      const glyph=skin(get(107,false,'hero-oni-trail'),'震震',hornGhost);
      glyph.push(pose.x,pose.y,pose.z,'walk',0,pose.row,scale,0,opacity,0,0,1,1,1,0,false,0,pose.rect,pose.width,pose.height);
    }
  };
  run.sprites.getHeroGhostGlyph=(id,style='fire')=>{
    const identity=monsterForSpecies(id)||monsterRoster[0],entry=monsterEntry(identity);
    if(!entry?.texture.image)return null;
    const frame=entry.rows[0][0];
    const batch=skin(get(id,false,'hero-ghost-'+style),identity.name,{...entry,ghost:style,rect:frame.rect});
    batch.zxGhostScale=frame.renderScale??identity.scale;
    return batch;
  };
  run.sprites.getPlayerGlyph=(id,speciesId,pose,frame)=>{
    if(frame)return run.sprites.getAnimatedHeroGlyph(id,frame);
    return run.sprites.getMonster(id,monsterForSpecies(speciesId)?.name);
  };
  run.sprites.prepareGlyphTextures=async (renderer,room,playerSpecies=run.player?.speciesId)=>{
    const actors=[...new Set([...monsterRoster,...(room?.monsters??[])])];
    if(room?.bossMonster)actors.push(room.bossMonster);
    await Promise.all([...actors.map(prepareMonster),prepareEnemyArt(oniStrike,'xiaoheipang-strike.webp',readOniStrikeAngles)]);
    if(!disposed&&room?.bossMonster===jizhiwaBoss)renderer.initTexture(frogMotion.texture);
    for(const actor of actors){
      const entry=monsterEntry(actor);
      if(!disposed&&entry.texture.image)renderer.initTexture(entry.texture);
      if(!disposed&&entry.leftUp?.texture.image)renderer.initTexture(entry.leftUp.texture);
    }
    if(playerSpecies===107)await run.sprites.prepareHeroForm(107,renderer);
    if(!disposed)renderer.initTexture(oniStrike.texture);
  };
  const unusedWarmGlyphs=new Set();
  run.sprites.warmEnemyGlyph=(id,word)=>{
    if(disposed||!actorMetrics[id])return true;
    const actor=monsterForWord(word);
    if(!actor||!monsterEntry(actor).texture.image)return false;
    if(run.sprites.batches.has(id+':monster-'+actor.id))return true;
    if(unusedWarmGlyphs.size>=6){
      // The normal sprite-cache trim can evict an unclaimed batch under pressure.
      for(const batch of unusedWarmGlyphs){
        if(run.sprites.batches.get(batch.zxBatchKey)!==batch)unusedWarmGlyphs.delete(batch);
      }
      if(unusedWarmGlyphs.size>=6)return false;
    }
    const batch=run.sprites.getMonster(id,word);
    batch.warmOnly=true;
    unusedWarmGlyphs.add(batch);
    return true;
  };
  run.sprites.discardUnusedWarmGlyphs=()=>{
    for(const batch of unusedWarmGlyphs){
      const key=batch.zxBatchKey;
      if(run.sprites.batches.get(key)===batch){run.sprites.batches.delete(key);batch.dispose();}
    }
    unusedWarmGlyphs.clear();
  };
  run.sprites.get=(...args)=>{
    const batch=run.sprites.getMonster(args[0],args[2]);
    if(batch.warmOnly){batch.warmOnly=false;unusedWarmGlyphs.delete(batch);}
    return batch;
  };
  run.sprites.clear=()=>{
    disposed=true;for(const entry of directionalHeroes.values()){entry.texture.dispose();entry.leftUp?.texture.dispose();entry.decorationMask?.dispose();}
    for(const entry of campSkins.values())entry.texture.dispose();campSkins.clear();
    directionalHeroes.clear();unusedWarmGlyphs.clear();clear();batches.clear();
    oniViews.texture.dispose();
    for(const entry of oniFlips.values()){entry.texture.dispose();entry.warp.dispose();}
    oniFlips.clear();residentFlips.clear();
    frogMotion.texture.dispose();frogArt.texture.dispose();
    lantern.texture.dispose();smallOni.texture.dispose();oniStrike.texture.dispose();comb.texture.dispose();bossArt.texture.dispose();
    const walkAtlas=smallOni.texture.image;
    if(walkAtlas){walkAtlas.width=walkAtlas.height=1;smallOni.texture.image=null;}
  };
}

// Legacy choice/evolution dialogs also use cutouts, with no animation timer.
export function glyphPreview(id,scale=3,className='pix',name){
  const word=(monsterForWord(name)??monsterAppearance(id)).name;
  const canvas=document.createElement('canvas');canvas.className=className+' zx-glyph-icon';
  canvas.dataset.static='true';canvas.dataset.species=String(id);canvas.dataset.glyph=word;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',word);
  canvas.width=canvas.height=Math.max(48,Math.round(64*scale));
  canvas.getContext('2d').drawImage(glyphCanvas(word),0,0,canvas.width,canvas.height);
  canvas.dataset.frame='1';return canvas;
}

