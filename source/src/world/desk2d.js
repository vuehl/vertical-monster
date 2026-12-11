import {buildArenaGate} from './arena-gate.js';
import layout from '../../../resources/public/config/desk2d-layout.json' with {type:'json'};
import shelf from '../../../resources/public/config/desk2d-shelf.json' with {type:'json'};
import deviceSizes from '../../../resources/public/config/desk2d-devices.json' with {type:'json'};
import {installMagnet} from './desk-magnet-art.js';
import {illustratedFacilityFiles} from '../data/active-content.js';
import {billLayers} from '../effects/bill-layers.js';
import {installBillGaze} from '../effects/bill-gaze.js';
import {ht as Vector3,w as Color,y as BufferGeometry,v as Attribute,I as Group,et as PlaneGeometry,K as Mesh,q as BasicMaterial,dt as Texture,ot as SRGB} from '../vendor/three-DmSYIDKK.js';
import {paperBox,hitsPaperBox} from './paper-collision.js';
import {createDeskNavigation,createSpawnPlacement} from './desk-navigation.js';
import {deskBattleLayers,deskAtlasFile} from './desk-stage-layout.js';
import {deskExteriorGeometry,deskExteriorParts} from './desk-exterior.js';

import {deskPitch as pitch,deskTilt as tilt,deskPixelsPerUnit as pixelsPerUnit,deskFrame,deskPlayFrame} from './desk-framing.js';
import {arenaSouthCameraLimit} from './arena-framing.js';
const arenaPitch=24*Math.PI/180;
const xAt=px=>(px-layout.width/2)/pixelsPerUnit;
const zAt=py=>(py-layout.height/2)/(pixelsPerUnit*tilt);
const halfWidth=xAt(layout.width),halfDepth=zAt(layout.height);
// The artwork lies on one plane; ordinary props use a shallow gameplay top
// so spring shoes can lift the player across their silhouettes and land safely.
const propHeight=1.2;
export const isDeskStage=t=>!!t.mapRules.desk;
export function initDesk(t){
  const stage=t.biome.zxStage, layers=deskBattleLayers(stage,layout);
  t.desk2d=true;t.zxPaper=true;t.zxStage=stage;t.group.name='desk-map-2d';
  t.hasWater=t.frozen=t.isLava=false;t.waterLevel=-99;t.minH=t.maxH=0;
  t.heights.fill(0);t.pathMask.fill(0);t.landmarks=[];t.zxProps=[];
  t.deskBounds={x:halfWidth,z:halfDepth};t.play=halfWidth;t.workshopGroundY=()=>0;
  t.deskAtlas={...t.deskBounds,art:null};
  const {spawn,facilitySites=[],bossSite}=t.mapRules;
  t.spawn.set(xAt(spawn.x),0,zAt(spawn.z));
  if(bossSite)t.bossSite={x:xAt(bossSite.x),z:zAt(bossSite.z),scale:bossSite.scale};
  const surfaces=new Map(facilitySites.map(s=>[s.surface,[]]));
  t.facilitySites=facilitySites.map(s=>({surface:s.surface,x:xAt(s.x),z:zAt(s.z)}));
  t.inBounds=(x,z,n=0)=>Math.abs(x)<halfWidth-n&&Math.abs(z)<halfDepth-n;
  t.isFlatOpen=(x,z)=>t.inBounds(x,z,1)&&!t.hitProp(x,.3,z,1);
  t.deskOwned=[];t.deskTextures=new Map();
  t.deskExteriorSheets=[];
  t.deskFadeMaterials={cup:[],zhi:[]};
  const walkThroughProps=[];
  for(const [kind,l,rawTop,r,rawBottom] of (bossSite?[]:layout.rects)){
    const offset=kind==='mouse'?-160:0,top=rawTop+offset,b=rawBottom+offset;
    const box=paperBox(xAt((l+r)/2),zAt((top+b)/2),(r-l)/pixelsPerUnit,(b-top)/(pixelsPerUnit*tilt),propHeight,0,propHeight);
    box.kind=kind;
    if(surfaces.has(kind))surfaces.get(kind).push(box);
    else if(kind==='cup'||kind==='zhi'){
      box.playerPassable=true;walkThroughProps.push(box);t.addCollider(box);
    }
    else if(!['pen','ID-card'].includes(kind)) t.addCollider(box);
  }
  // Facility surfaces and flat paper props can be walked on; raised objects
  // lying on top of them remain in the ordinary collision grid.
  t.blocksFacility=(x,z,radius)=>walkThroughProps.some(box=>hitsPaperBox(box,x,z,radius));
  t.crossesNpcProp=(ax,az,bx,bz,radius)=>{
    const dx=(bx-ax)/2,dz=(bz-az)/2,mx=ax+dx,mz=az+dz;
    return walkThroughProps.some(box=>{
      const x=mx-box.x,z=mz-box.z,w=box.halfX+radius,h=box.halfZ+radius;
      return Math.abs(x)<=w+Math.abs(dx) && Math.abs(z)<=h+Math.abs(dz) &&
        Math.abs(dx*z-dz*x)<=w*Math.abs(dz)+h*Math.abs(dx);
    });
  };
  t.fitsFacilitySurface=(x,z,radius,surface)=>{
    for(const [name,boxes] of surfaces){
      if(name!==surface && boxes.some(box=>hitsPaperBox(box,x,z,radius)))return false;
    }
    if(!surface)return true;
    // Check the full circular footprint against every horizontal silhouette
    // strip it crosses, including concave edges and gaps between parts.
    const boxes=surfaces.get(surface);
    if(!boxes)return false;
    const top=z-radius,bottom=z+radius;
    const cuts=[top,bottom];
    for(const b of boxes)for(const edge of [b.z-b.halfZ,b.z+b.halfZ]){
      if(edge>top&&edge<bottom)cuts.push(edge);
    }
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const lo=cuts[i-1],hi=cuts[i];
      if(hi-lo<1e-8)continue;
      const mid=(hi+lo)/2, dz=Math.max(lo-z,z-hi,0);
      const dx=Math.sqrt(Math.max(0,radius*radius-dz*dz));
      if(!boxes.some(b=>Math.abs(mid-b.z)<=b.halfZ && Math.abs(x-b.x)+dx<=b.halfX+1e-8))return false;
    }
    return true;
  };
  // Exclude the space beyond the back edge of the tabletop.
  t.shelfBarriers=[];
  for(const {bounds:[l,back,r,front]} of shelf.feet){
    const foot=paperBox(xAt((l+r)/2),zAt((back+front)/2),(r-l)/pixelsPerUnit,(front-back)/(pixelsPerUnit*tilt),1000,0);
    foot.kind='shelf-foot';t.shelfBarriers.push(foot);t.addCollider(foot);
  }
  const rim=shelf.rim;
  for(let i=1;i<rim.length;i++){
    const [ax,ay]=rim[i-1],[bx,by]=rim[i],x=xAt(ax),z=zAt(ay);
    const angle=Math.atan2(zAt(by)-z,xAt(bx)-x),ux=Math.cos(angle),uz=Math.sin(angle);
    // Cover the outside half-plane up to the map bounds. A single straight
    // face lets circular bodies slide smoothly along the illustrated edge.
    const along=halfWidth*Math.abs(ux)+halfDepth*Math.abs(uz)+8;
    const normal=halfWidth*Math.abs(uz)+halfDepth*Math.abs(ux)+8;
    const edge=-uz*x+ux*z,mid=(edge-normal)/2;
    const wall=paperBox(-uz*mid,ux*mid,2*along,edge+normal,1000,-angle);
    wall.kind='desk-rim';t.shelfBarriers.push(wall);t.addCollider(wall);
  }
  t.steerDeskEnemy=createDeskNavigation(t);
  t.placeSpawn=createSpawnPlacement(t);
  t.canReachDeskPoint=(x,z)=>t.placeSpawn(x,z,1);
  t.deviceFootprint=kind=>deviceSizes[kind].footprintRadius*(kind==='boss'&&bossSite?bossSite.scale:1);
  const geometry=new PlaneGeometry(1,1);geometry.rotateX(-Math.PI/2);t.deskOwned.push(geometry);
  t.deskReady=(async()=>{
    const jobs=layers.flatMap(({name,parts},layer)=>parts.map(part=>({name,layer,part})));
    // The furnished areas share the cat and its continuation on the shelf.
    if(stage!==4)
      for(const part of deskExteriorParts)jobs.push({name:'exterior',layer:layers.length,part});
    async function load(){
      while(jobs.length&&!t.disposed){
        const {name,layer,part}=jobs.shift();
        const texture=await deskTexture(t,part[0]);
        if(t.disposed)return;
        const material=new BasicMaterial({map:texture,transparent:layer!==0&&name!=='exterior',depthWrite:false,fog:false,toneMapped:false});
        t.deskFadeMaterials[name]?.push(material);
        t.deskOwned.push(material);
        const sheet=new Mesh(geometry,material);sheet.name='desk2d/'+name;
        if(name==='exterior'){
          texture.generateMipmaps=false;texture.minFilter=texture.magFilter;
          sheet.geometry=deskExteriorGeometry(part,texture.image,xAt,zAt);
          t.deskOwned.push(sheet.geometry);
          t.deskExteriorSheets.push(sheet);
        }else{
          const [,x,y,w,h]=part;
          sheet.scale.set(w/pixelsPerUnit,1,h/(pixelsPerUnit*tilt));
          sheet.position.set(xAt(x+w/2),-.05,zAt(y+h/2));
        }
        // The outer strips overlap the floor gutter, below all foreground props.
        sheet.renderOrder=name==='exterior'?-101:-100+layer;t.group.add(sheet);
      }
    }
    const atlas=loadDeskImage('/assets/ui-paper/'+deskAtlasFile(stage)).then(image=>{
      if(!t.disposed)t.deskAtlas.art=image;
      else image.src='';
    });
    await Promise.all([atlas,...Array.from({length:4},load),deskTexture(t,'desk-light-mask.webp').then(map=>{
      if(t.disposed)return;
      map.colorSpace='';map.generateMipmaps=false;map.minFilter=map.magFilter;t.deskLightMask=map;
    }),deskTexture(t,bossSite?'shelf-depth-bare.png':'shelf-depth.png').then(map=>{
      if(t.disposed)return;
      map.colorSpace='';map.generateMipmaps=false;map.minFilter=map.magFilter;t.shelfDepth=map;
    })]);
  })();
}
function loadDeskImage(path){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.addEventListener('load',()=>resolve(image));
    image.addEventListener('error',()=>reject(Error('无法读取桌面图片 '+path)));
    image.src=path;
  });
}
export function deskTexture(t,file){
  if(!t.deskTextures.has(file))t.deskTextures.set(file,loadDeskImage(file.startsWith('/')?file:'/assets/env/desk2d/'+file).then(image=>{
    const map=new Texture(image);map.colorSpace=SRGB;map.needsUpdate=true;
    if(t.disposed)disposeDeskResource(map);else t.deskOwned.push(map);
    return map;
  }));
  return t.deskTextures.get(file);
}
function disposeDeskResource(value){
  value.dispose();
  // Each desk texture owns its image. Release the native decode as well as
  // the GL allocation before the next zone starts loading its own artwork.
  if(value.isTexture&&value.image){
    if(value.isCanvasTexture)value.image.width=value.image.height=1;
    else value.image.src='';
    value.image=null;
  }
}
export function disposeDeskArt(owner){
  for(const value of owner.deskOwned)disposeDeskResource(value);
  owner.deskOwned.length=0;
  owner.deskTextures.clear();
  owner.deskDeviceGeometries?.clear();
}
export function deskCamera(run,progress,bend=0,p=run.player.pos){
  const c=run.r.camera,t=run.terrain;
  const summon=progress===undefined && run.state==='cinematic' && run.dragonDuel ? run.cine : null;
  const target=summon??p;
  let {x=target.x,z=target.z,w,h,distance}=progress===undefined
    ?deskPlayFrame(c.aspect,halfWidth,halfDepth)
    :deskFrame(c.aspect,halfWidth,halfDepth,run.camTarget.x,run.camTarget.z,progress,bend);
  const y=progress===undefined?(summon?.y??p.y+.5):0;
  const viewPitch=t.fortress?arenaPitch:pitch;
  const vertical=Math.sin(viewPitch),horizontal=Math.cos(viewPitch);
  // Every fortress room shares the same lens, scale and 24-degree floor view.
  c.up.set(0,1,0);
  if(t.fortress&&progress===undefined&&!summon&&!run.ui?.survivalSpotlight?.target)
    z=Math.min(z,arenaSouthCameraLimit(t.deskBounds,h,viewPitch,y,distance));
  c.position.set(x,y+distance*vertical,z+distance*horizontal);c.lookAt(x,y,z);
  c.projectionMatrix.makeOrthographic(-w,w,h,-h,c.near,c.far,c.coordinateSystem);
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  c.updateMatrixWorld();
  // The long perimeter planes have large bounding spheres. Cull against the
  // actual orthographic footprint on the artwork, including a jumping focus.
  const groundZ=z-(y+.05)/Math.tan(viewPitch),depth=h/vertical;
  for(const sheet of t.deskExteriorSheets){
    const {min,max}=sheet.geometry.boundingBox;
    sheet.visible=min.x<=x+w&&max.x>=x-w&&min.z<=groundZ+depth&&max.z>=groundZ-depth;
  }
  t.deskCamera=c;run.camYaw=0;run.camPitch=viewPitch;run.camDist=distance;run.camLift=0;
}
function deskGeometry(t,key,strips,resolution=128,rows=resolution){
  t.deskDeviceGeometries??=new Map();
  if(!t.deskDeviceGeometries.has(key)){
    const points=[],uv=[];
    for(const [left,y,right] of strips){
      for(const [x,row] of [[left,y],[left,y+1],[right,y],[right,y],[left,y+1],[right,y+1]]){
        points.push(x/resolution-.5,.5-row/rows,0);uv.push(x/resolution,1-row/rows);
      }
    }
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Attribute(new Float32Array(points),3));
    geometry.setAttribute('uv',new Attribute(new Float32Array(uv),2));
    t.deskDeviceGeometries.set(key,geometry);t.deskOwned.push(geometry);
  }
  return t.deskDeviceGeometries.get(key);
}
function deskSprite(t,key,strips,size,texture,layer=0){
  const geometry=deskGeometry(t,key,strips);
  const material=new BasicMaterial({map:texture,transparent:true,alphaTest:.08,toneMapped:false,fog:false});
  const sprite=new Mesh(geometry,material);
  sprite.name=key;sprite.scale.setScalar(size);
  sprite.rotation.x=-pitch;
  const lift = size * (key === 'bill' ? 0.39 : 0.3);
  sprite.position.set(0,lift*Math.cos(pitch)+layer*.002*tilt,-lift*tilt+layer*.002*Math.cos(pitch));
  sprite.renderOrder=layer*.001;
  return sprite;
}
// Geometry and textures belong to the zone. Each placed illustration owns its materials.
export function disposeDeskDevice(root){
  root?.traverse(mesh=>{if(mesh.isMesh)mesh.material.dispose();});
}
export async function deskDevice(t,kind,tier=0,fortress=false){
  if(kind==='portal' && fortress)return t.disposed?null:buildArenaGate(t,fortress);
  const {size,height,footprintRadius,strips,frame,pickup}=deviceSizes[kind];
  const root=new Group();root.name='desk2d/device-'+kind;root.userData.displayHeight=height;
  root.userData.footprintRadius=footprintRadius;
  const aspect=frame ? frame.width/frame.height : 1;
  if(typeof __LEGACY_SCENES__!=='undefined' && __LEGACY_SCENES__ && kind==='bill'){
    const entries=await Promise.all(Object.entries(billLayers).map(async ([name,file])=>[name,await deskTexture(t,file)]));
    if(t.disposed)return null;
    const textures=Object.fromEntries(entries),frame=deviceSizes.bill.frame;
    const sprite=deskSprite(t,kind,strips,size,textures.base);
    sprite.scale.x*=frame.width/frame.height;
    root.userData.updateGaze=installBillGaze(sprite,textures,frame);
    root.add(sprite);return root;
  }
  const file='device-'+illustratedFacilityFiles[kind]+'.png';
  const [map,shadowMap]=await Promise.all([deskTexture(t,file),
    typeof __LEGACY_SCENES__!=='undefined' && __LEGACY_SCENES__ && kind==='magnet' ? deskTexture(t,'device-magnet-shadow.png') : null]);
  if(t.disposed)return null;
  const sprite=deskSprite(t,kind,strips,size,map,shadowMap?1:0);
  sprite.scale.x*=aspect;
  if(kind==='boss'){
    // Keep the countdown readable at both the ordinary and final desk scales.
    sprite.geometry.computeBoundingBox();
    const {min,max}=sprite.geometry.boundingBox;
    sprite.updateMatrix();
    root.userData.labelAnchor=new Vector3((min.x+max.x)/2,max.y,0).applyMatrix4(sprite.matrix);
  }
  if(pickup)sprite.userData.pickupGeometry=deskGeometry(t,kind+'-pickup',pickup.strips,pickup.resolution,pickup.height);
  root.add(sprite);
  if(shadowMap){
    const shadow=deskSprite(t,'magnet-shadow',deviceSizes.magnet.shadowStrips,size,shadowMap);
    shadow.scale.x*=aspect;
    root.add(shadow);
    installMagnet(root,sprite,shadow,frame);
  }
  return root;
}
