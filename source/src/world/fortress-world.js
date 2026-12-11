import {followOniMotion} from '../actors/small-oni-motion.js';
import {updateDeathpit} from './deathpit-props.js';
import {initFortress,fortressRooms} from './fortress-court.js';
import {deskCamera,disposeDeskArt} from './desk2d.js';
import {applyPaperDaylight} from './paper-light.js';
import {applyCyberPCLight,updateCyberPC} from './cyber-pc-world.js';
export const paperStages=fortressRooms;
export const createPaperAssets=()=>null;
export function disposePaperAssets(){}
export function applyPaperLight(run){
  if(run.terrain?.cyberPC)return applyCyberPCLight(run);
  applyPaperDaylight(run);
}
export function updateWorkshopScene(run,dt){
  if(run.terrain.cyberPC)return updateCyberPC(run,dt);
  updateDeathpit(run.terrain,dt);
}
export const buildPaperWorld=initFortress;
export async function buildPaperWorldAsync(terrain,options){
  if(!terrain.deskReady)initFortress(terrain);
  await terrain.deskReady;
  options?.check?.();
  return {steps:terrain.group.children.length};
}
export function disposePaperWorld(terrain){
  if(terrain.cyberPC){
    terrain.cyberPC.restore?.();
    terrain.workshopShadowLight=null;
    terrain.cyberPC=null;
    terrain.group.traverse(mesh=>{if(mesh.isInstancedMesh||mesh.isPointLight)mesh.dispose();});
  }
  terrain.deskCamera?.updateProjectionMatrix();
  disposeDeskArt(terrain);
  terrain.deskAtlas.art=null;
  terrain.deathpit=null;
  terrain.arenaScene=null;
  terrain.group.removeFromParent();
  terrain.group.clear();
}
export function updatePaperCamera(run,dt,p=run.player.pos){
  followOniMotion(run,dt,p);
  run.trauma=Math.max(0,(run.trauma||0)-Math.max(0,dt)*2.4);
  deskCamera(run,undefined,0,run.camTarget);
}
