import {followOniMotion} from '../actors/small-oni-motion.js';
import {initDesk,isDeskStage,deskCamera,disposeDeskArt} from './desk2d.js';
import {initFortress} from './fortress-court.js';
// Indoor stationery theme park. Shared GPU assets survive area changes.
import {ht as Vector3} from '../vendor/three-DmSYIDKK.js';
import {runLoadingSteps} from '../performance/loading-work.js';
import {createWorkshopAssets,workshopWorldSteps,applyWorkshopLight,updateWorkshopScene as updateWorkshop} from './workshop-world.js';
import {disposeForegroundLights} from './workshop-foreground-lights.js';
import {applyPaperLight as applyFortressLight,updateWorkshopScene as updateFortress,disposePaperWorld as disposeFortress} from './fortress-world.js';
export function updateWorkshopScene(run,dt,sprites){
  if(run.terrain?.fortress)return updateFortress(run,dt);
  updateWorkshop(run,dt,sprites);
}
export const paperStages=['同事的办公桌','玩具梦工厂','四驱幻想城','星灯书庭'];
export const PAPER_CAMERA={yaw:0,pitch:Math.PI*.30,distance:42,fov:37};
export const createPaperAssets=createWorkshopAssets;
export function disposePaperAssets(assets){
  if(!assets||assets.disposed)return;assets.disposed=true;
  for(const value of Object.values(assets))if(value?.isBufferGeometry)value.dispose();
  for(const mat of assets.mats.values())mat.dispose();
  for(const texture of assets.textures.values())texture.dispose();
  assets.mats.clear();assets.textures.clear();assets.colors.clear();
  assets.photos?.clear();if(assets.photoJobs)assets.photoJobs.length=0;
}
export function disposePaperWorld(terrain){
  if(terrain.fortress)return disposeFortress(terrain);
  terrain.deskCamera?.updateProjectionMatrix();
  // The run still references the old terrain while the next zone is built.
  // Texture.dispose() releases WebGL storage but retains the decoded image.
  if(terrain.deskOwned){
    disposeDeskArt(terrain);
    terrain.deskExteriorSheets.length=0;
    if(terrain.deskAtlas.art)terrain.deskAtlas.art.src='';
    terrain.deskAtlas.art=null;
    terrain.shelfDepth=null;
  }
  disposeForegroundLights(terrain);
  const sun=terrain.workshopShadowLight;
  if(sun){
    sun.castShadow=false;sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();
    sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.autoUpdate=true;
    terrain.workshopShadowRenderer.shadowMap.enabled=false;
    terrain.workshopShadowLight=null;terrain.workshopShadowRenderer=null;
  }
  terrain.group.traverse(mesh=>{if(mesh.isInstancedMesh)mesh.dispose();if(mesh.isPointLight)mesh.dispose();});
  terrain.group.parent?.remove(terrain.group);terrain.group.clear();
  if(terrain.ownsPaperAssets)disposePaperAssets(terrain.paperAssets);
  terrain.workshopPointLights=[];terrain.workshopLamps=[];terrain.workshopGlows=[];terrain.workshopFillLight=null;terrain.mats=[];terrain.textures=[];
}
export function buildPaperWorld(terrain){if(terrain.biome.fortress){initFortress(terrain);return;}if(isDeskStage(terrain)){initDesk(terrain);return;}for(const _ of workshopWorldSteps(terrain)){} }
export async function buildPaperWorldAsync(terrain,options){if(terrain.biome.fortress||isDeskStage(terrain)){if(!terrain.deskReady)(terrain.biome.fortress?initFortress:initDesk)(terrain);await terrain.deskReady;options?.check?.();return {steps:terrain.group.children.length};}return runLoadingSteps(workshopWorldSteps(terrain),options);}
export function applyPaperLight(run){
  if(run.terrain?.fortress)return applyFortressLight(run);
  applyWorkshopLight(run);
}
const focus=new Vector3();
export function updatePaperCamera(run,dt,p=run.player.pos){
  const c=run.r.camera;
  followOniMotion(run,dt,p);
  run.trauma=Math.max(0,(run.trauma||0)-Math.max(0,dt)*2.4);
  if(run.terrain.desk2d){
    deskCamera(run,undefined,0,run.camTarget);
    return;
  }
  run.camYaw=PAPER_CAMERA.yaw;run.camPitch=PAPER_CAMERA.pitch;run.camDist=PAPER_CAMERA.distance;
  const distance=PAPER_CAMERA.distance*Math.max(1,.46/Math.max(.25,c.aspect));
  focus.set(run.camTarget.x,run.camTarget.y+.5,run.camTarget.z);
  c.position.set(focus.x,focus.y+Math.sin(PAPER_CAMERA.pitch)*distance,focus.z+Math.cos(PAPER_CAMERA.pitch)*distance);
  // Keep the camera on the inside of the tall southern boundary. As the player
  // approaches it, the view naturally becomes more overhead, rather than
  // looking through a bookcase or removing the visible boundary behind them.
  if(run.terrain.workshopBoundary?.style==='giant-desk-objects'){
    const inner=run.terrain.workshopBoundary.inner;
    c.position.x=Math.max(-inner+1,Math.min(inner-1,c.position.x));
    c.position.z=Math.min(c.position.z,inner-2);
    run.camPitch=Math.atan2(c.position.y-focus.y,c.position.z-focus.z);
  }
  c.lookAt(focus);if(c.fov!==PAPER_CAMERA.fov){c.fov=PAPER_CAMERA.fov;c.updateProjectionMatrix();}
  run.camLift=0;
}
