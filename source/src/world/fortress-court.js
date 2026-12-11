import sizes from '../../../resources/public/config/desk2d-devices.json' with {type:'json'};
import {createSpawnPlacement} from './desk-navigation.js';
import {deskTexture} from './desk2d.js';
import {arenaLayout,buildArenaCourt} from './arena-court.js';
import {buildCyberPC} from './cyber-pc-world.js';
import {extendArenaDepth} from './arena-framing.js';

export const fortressRooms=['地下开场','铁笼交锋','重拳试炼','齿轮禁区','聚光死斗','链锁擂台','决胜前夜','霓虹擂台','巅峰对决'];
export const courtBounds={x:arenaLayout.halfWidth,z:arenaLayout.halfDepth,centerZ:arenaLayout.centerZ};
// +Z is down. The final duel has no gates.
export function fortressDoorSites(bounds=courtBounds){
  return {top:{x:0,z:(bounds.centerZ??0)+2.8-bounds.z}};
}
export function initFortress(t){
  const bounds=t.deskBounds={...courtBounds},boss=t.biome.fortressBoss;
  t.fortress=t.desk2d=t.zxPaper=true;t.zxStage=t.biome.zxStage;
  t.hasWater=t.frozen=t.isLava=false;t.waterLevel=-99;t.minH=t.maxH=0;t.play=bounds.x;
  t.heights.fill(0);t.pathMask.fill(0);t.landmarks=[];t.zxProps=[];t.shelfBarriers=[];
  t.deskExteriorSheets=[];t.deskOwned=[];t.deskTextures=new Map();t.deskFadeMaterials={cup:[],zhi:[]};
  t.facilitySites=[];t.workshopGroundY=()=>0;
  t.inBounds=(x,z,r=0)=>Math.abs(x)<bounds.x-r&&Math.abs(z-(bounds.centerZ??0))<bounds.z-r;
  t.isFlatOpen=(x,z)=>t.inBounds(x,z,1);t.fitsFacilitySurface=()=>true;t.blocksFacility=()=>false;
  t.crossesNpcProp=()=>false;t.canReachDeskPoint=(x,z)=>t.inBounds(x,z,1);
  t.placeSpawn=createSpawnPlacement(t);t.deviceFootprint=kind=>sizes[kind]?.footprintRadius??1.6;
  if(boss){
    t.arenaR=Math.hypot(bounds.x,bounds.z+Math.abs(bounds.centerZ??0))+2;
    // The south approach keeps the larger gap on screen below the boss HUD.
    t.bossSite={x:0,z:t.biome.tutorial ? bounds.centerZ : -10,scale:.5};
    const openingDistance=t.biome.tutorial ? 28 : 8;
    t.spawn.set(t.bossSite.x,0,t.bossSite.z+openingDistance);
    buildCyberPC(t);
    extendArenaDepth(t);
    t.deskReady=Promise.resolve();
    return;
  }
  t.spawn.set(0,0,-10);
  t.group.name='boxing-arena';
  t.deskAtlas={x:27,z:29,art:null};
  // The shop uses this floor for combat positions and paints its own backdrop.
  if(t.biome.shopPreview){
    t.deskReady=Promise.resolve();
    return;
  }
  t.deskReady=Promise.all([
    deskTexture(t,'/assets/env/fortress/arena-map.webp'),
    deskTexture(t,'/assets/env/fortress/arena-materials.webp'),
  ]).then(([overview,materials])=>{
    if(t.disposed)return;
    t.deskAtlas.art=overview.image;
    // The shallow battle camera sees the painted steel at an oblique angle.
    materials.anisotropy=4;
    buildArenaCourt(t,materials);
    extendArenaDepth(t);
  });
}
