import {applyPaperDaylight} from './paper-light.js';
import {createSpawnPlacement} from './desk-navigation.js';
import {I as Group,H as InstancedMesh,_ as BoxGeometry,E as CylinderGeometry,T as ConeGeometry,ut as SphereGeometry,et as PlaneGeometry,y as BufferGeometry,v as BufferAttribute,b as CanvasTexture,ot as SRGB,w as Color,ht as Vector3,k as DirectionalLight,WorkshopStandardMaterial as StandardMaterial,WorkshopPointLight as PointLight} from '../vendor/three-DmSYIDKK.js';
import {preparePaperBatch} from './paper-visibility.js';
import {paperBox} from './paper-collision.js';
import {beveledBoxGeometry,latheGeometry,tubeGeometry,helixTrackGeometry,curtainGeometry} from '../effects/handcrafted-geometry.js';
import {workshopPhoto,workshopSurface,stabiliseWorkshopBump,workshopInk,workshopFloorTexture} from './workshop-materials.js';
import {workshopLampHalo} from './workshop-paint-art.js';
import {proximityBulb,updateToyProximity} from './workshop-proximity.js';
import {WORKSHOP_SHADOW} from './workshop-shadows.js';
import {buildIllustratedDesk} from './illustrated-desk-layout.js';
import {drawDeskPaper,drawDeskWall} from './workshop-desk-art.js';
import {addTabletopInlays} from './workshop-tabletop-inlays.js';

const TAU=Math.PI*2;
const sunDirection=new Vector3(-50,85,38).normalize(),sunRight=new Vector3(38,0,50).normalize();
const sunUp=new Vector3().crossVectors(sunDirection,sunRight),shadowCentre=new Vector3();
const palette=['#d26349','#2f9297','#e4b653','#8171ac','#c16a8b','#81a56f'];
function torusGeometry(radius=1,tube=.12,segments=48,sides=8){
  const g=new BufferGeometry(),p=[],n=[],uv=[],indices=[];
  for(let i=0;i<=segments;i++)for(let j=0;j<=sides;j++){
    const a=i/segments*TAU,b=j/sides*TAU,cb=Math.cos(b),sb=Math.sin(b);
    p.push((radius+tube*cb)*Math.cos(a),tube*sb,(radius+tube*cb)*Math.sin(a));
    n.push(cb*Math.cos(a),sb,cb*Math.sin(a));uv.push(i/segments,j/sides);
    if(i<segments&&j<sides){const k=i*(sides+1)+j;indices.push(k,k+sides+1,k+1,k+1,k+sides+1,k+sides+2);}
  }
  g.setAttribute('position',new BufferAttribute(new Float32Array(p),3));g.setAttribute('normal',new BufferAttribute(new Float32Array(n),3));g.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));g.setIndex(indices);return g;
}
export function createWorkshopAssets(){
  return {boxes:new BoxGeometry(1,1,1),bevels:beveledBoxGeometry(),smallBevels:beveledBoxGeometry(.07,true),planes:new PlaneGeometry(1,1),
    cylinders:new CylinderGeometry(1,1,1,28),cones:new ConeGeometry(1,1,24),spheres:new SphereGeometry(1,20,12),rings:torusGeometry(1,.075,36,8),
    spool:latheGeometry([[0,-.5],[.82,-.5],[.98,-.44],[1,-.34],[.94,-.24],[.56,-.16],[.47,-.1],[.47,.1],[.56,.16],[.94,.24],[1,.34],[.98,.44],[.82,.5],[0,.5]]),
    road:helixTrackGeometry(8,.12,.12,.55,96,3.8),
    roadInner:tubeGeometry(Array.from({length:97},(_,i)=>{const a=i/96*TAU*.55;return [Math.cos(a)*6.12,.4,Math.sin(a)*6.12];}),.13),
    roadOuter:tubeGeometry(Array.from({length:97},(_,i)=>{const a=i/96*TAU*.55;return [Math.cos(a)*9.88,.4,Math.sin(a)*9.88];}),.13),
    tape:latheGeometry([[.63,-.5],[.98,-.5],[1,-.44],[1,.44],[.98,.5],[.63,.5],[.63,-.5]]),
    shade:latheGeometry([[0,.6],[.15,.6],[.3,.5],[.55,.35],[.86,-.1],[1,-.45],[.94,-.5],[.85,-.45],[.47,.05],[.2,.16],[0,.17]]),
    curtain:curtainGeometry(),
    cup:latheGeometry([[0,-.5],[.92,-.5],[1,-.43],[1,.4],[.97,.5],[.87,.5],[.84,.43],[.84,-.34],[0,-.34]]),
    lampArm:tubeGeometry(Array.from({length:65},(_,i)=>{const t=i/64,u=1-t;return [-3*u*u*t+1.8*u*t*t+4*t*t*t,.6*u*u*u+24*u*u*t+45*u*t*t+14*t*t*t,0];}),.2,12),
    mats:new Map(),textures:new Map(),colors:new Map(),photos:new Map(),photoJobs:[],photoFailures:[]};
}
export function* workshopWorldSteps(terrain){
  const root=terrain.group,stage=terrain.biome.zxStage||1;
  terrain.zxPaper=true;terrain.zxStage=stage;root.name='stationery-wonderland';terrain.hasWater=false;terrain.isLava=false;terrain.frozen=false;
  terrain.minH=terrain.maxH=0;terrain.heights.fill(0);terrain.pathMask.fill(0);
  terrain.spawn.set(terrain.mapRules.spawn.x,0,terrain.mapRules.spawn.z);
  terrain.placeSpawn=createSpawnPlacement(terrain);
  terrain.landmarks=[];terrain.zxProps=[];terrain.workshopLamps=[];terrain.workshopGlows=[];
  terrain.ownsPaperAssets=!terrain.paperAssets;const assets=terrain.paperAssets??=createWorkshopAssets();
  const {boxes,bevels,planes,cylinders,cones,spheres,rings,mats,textures,colors}=assets;
  const batches=new Map(),transform=new Group(),groundSurfaces=[];
  const groundCells=new Map();
  terrain.workshopGroundSurfaces=groundSurfaces;
  // Movement and pathfinding use this same step height on the illustrated desk.
  terrain.workshopStepHeight=1.8;
  terrain.workshopLightStrands=[];terrain.workshopShadowStyle='illustrated-contact-shadows';
  function groundY(x,z){
    const surfaces=groundCells.get(terrain.cellKey(x,z));
    if(!surfaces)return 0;
    let y=0;
    for(const p of surfaces){const dx=x-p.x,dz=z-p.z;if(Math.abs(p.cos*dx-p.sin*dz)<p.w/2&&Math.abs(p.sin*dx+p.cos*dz)<p.d/2)y=Math.max(y,p.y);}
    return y;
  }
  function groundSurface(x,z,w,d,a,y,kind){
    const cos=Math.cos(a),sin=Math.sin(a),surface={x,z,w,d,a,y,kind,cos,sin};
    groundSurfaces.push(surface);terrain.maxH=Math.max(terrain.maxH,y);
    const halfX=(Math.abs(cos)*w+Math.abs(sin)*d)/2,halfZ=(Math.abs(sin)*w+Math.abs(cos)*d)/2;
    for(let col=Math.floor((x-halfX)/8);col<=Math.floor((x+halfX)/8);col++){
      for(let row=Math.floor((z-halfZ)/8);row<=Math.floor((z+halfZ)/8);row++){
        const key=terrain.cellKey(col*8,row*8);
        if(!groundCells.has(key))groundCells.set(key,[]);
        groundCells.get(key).push(surface);
      }
    }
  }
  terrain.workshopGroundY=groundY;
  function color(c){if(!colors.has(c))colors.set(c,new Color(c));return colors.get(c);}
  function mat(key,options){if(!mats.has(key))mats.set(key,stabiliseWorkshopBump(new StandardMaterial(options)));return mats.get(key);}
  const solid=mat('workshop-plastic',{color:0xffffff,roughness:.36,metalness:0});
  const metal=mat('workshop-metal',{color:0xb4c3c4,roughness:.28,metalness:.58});
  const rubber=mat('workshop-rubber',{color:0x13273c,roughness:.9});
  const woodMaterial=workshopSurface(assets,'maple-joinery',{photo:'maple',color:0xffedce,roughness:.49,bump:.018});
  woodMaterial.map.wrapS=woodMaterial.map.wrapT=1000;
  const brass=mat('aged-brass',{color:0xd8b66c,roughness:.32,metalness:.5});
  const cloth=c=>workshopSurface(assets,'bookcloth-'+c,{photo:'linen',color:c,roughness:.91,bump:.045});
  const paperMaterial=workshopSurface(assets,'paper-edges',{photo:'paper',color:0xf1f8ff});
  const redCover=workshopSurface(assets,'gilt-storybook',{photo:'storybook',roughness:.83,bump:.027});
  function texture(key,w,h,draw){
    if(textures.has(key))return textures.get(key);
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'),w,h);
    const t=new CanvasTexture(canvas);t.colorSpace=SRGB;t.anisotropy=4;textures.set(key,t);return t;
  }
  const texMat=(key,t,roughness=.8)=>mat(key,{color:0xffffff,map:t,roughness,metalness:0});
  function mesh(g,geo,material,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
    transform.position.set(x,y,z);transform.scale.set(sx,sy,sz);transform.rotation.set(rx,ry,rz);transform.updateMatrix();g.updateWorldMatrix(true,false);
    const tint=typeof material==='string'?color(material):null,m=tint?solid:material,key=geo.uuid+'/'+m.uuid;
    let b=batches.get(key);if(!b)batches.set(key,b={geo,material:m,matrices:[],colors:[]});
    b.matrices.push(transform.matrix.clone().premultiply(g.matrixWorld));if(tint)b.colors.push(tint);
  }
  const box=(g,x,y,z,w,h,d,c)=>mesh(g,boxes,c,x,y,z,w,h,d);
  const ball=(g,x,y,z,rx,ry,rz,c)=>mesh(g,spheres,c,x,y,z,rx,ry,rz);
  const cyl=(g,x,y,z,r,h,c,rx=0,rz=0)=>mesh(g,cylinders,c,x,y,z,r,h,r,rx,0,rz);
  const ring=(g,x,y,z,r,c,rx=0,rz=0)=>mesh(g,rings,c,x,y,z,r,r,r,rx,0,rz);
  const plane=(g,x,y,z,w,d,m,angle=0)=>mesh(g,planes,m,x,y,z,w,d,1,-Math.PI/2,0,angle);
  function roundedBox(g,x,y,z,w,h,d,c,r=.22){
    const geometry=Math.max(w,h,d)<=3?assets.smallBevels:bevels;
    mesh(g,geometry,c,x,y,z,w,h,d);
  }
  function group(x,z,angle=0){const g=new Group();g.position.set(x,0,z);g.rotation.y=angle;root.add(g);return g;}
  function prop(kind,x,z,w,d,h,angle=0){
    const g=group(x,z,angle),baseY=groundY(x,z);
    const boundary=kind.startsWith('boundary-'),walkable=!boundary&&h<=terrain.workshopStepHeight;
    g.position.y=baseY;
    terrain.zxProps.push({kind,x,z,w,d,h,angle,baseY,walkable});
    const top=baseY+h;
    if(walkable)groundSurface(x,z,w,d,angle,top,kind);
    else terrain.addCollider(paperBox(x,z,w,d,top+.2,angle,boundary?undefined:top));
    terrain.reserve(x,z,Math.hypot(w,d)/2+1);
    terrain.landmarks.push({kind:'meadow',x,z,r:Math.hypot(w,d)/2});return g;
  }
  function glow(c,reactive=false){const key=(reactive?'sensor-glow-':'glow-')+c,m=mat(key,{color:c,emissive:c,emissiveIntensity:reactive?3.4:.12});if(reactive&&!m.userData.proximity)proximityBulb(m,assets);if(!terrain.workshopGlows.includes(m))terrain.workshopGlows.push(m);return m;}
  function lamp(g,x,y,z,c='#ffdaac',radius=.3,power=42,reactive=false){
    ball(g,x,y,z,radius,radius*1.25,radius,glow(c,reactive));
    const world=new Vector3(x,y,z);g.localToWorld(world);terrain.workshopLamps.push({x:world.x,y:world.y,z:world.z,color:c,power,reactive,radius});
  }
  function cable(g,points,c='#263346',radius=.055){
    for(let i=1;i<points.length;i++){
      const a=new Vector3(...points[i-1]),b=new Vector3(...points[i]),mid=a.clone().add(b).multiplyScalar(.5),delta=b.sub(a);
      transform.position.copy(mid);transform.scale.set(radius,delta.length()+radius*2,radius);transform.quaternion.setFromUnitVectors(new Vector3(0,1,0),delta.normalize());transform.updateMatrix();g.updateWorldMatrix(true,false);
      const m=typeof c==='string'?solid:c,tint=typeof c==='string'?color(c):null,key=cylinders.uuid+'/'+m.uuid;
      let batch=batches.get(key);if(!batch)batches.set(key,batch={geo:cylinders,material:m,matrices:[],colors:[]});batch.matrices.push(transform.matrix.clone().premultiply(g.matrixWorld));if(tint)batch.colors.push(tint);
    }
  }
  function fairyString(g,x1,z1,x2,z2,y,count=14){
    const points=[];for(let i=0;i<=count;i++){const t=i/count,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t,yy=y-Math.sin(t*Math.PI)*1.4;points.push([x,yy,z]);
      if(i&&i<count){cyl(g,x,yy-.16,z,.075,.24,'#554a3e');lamp(g,x,yy-.38,z,['#73dbe7','#f4a5c0','#b6a7ee','#a4dfbf','#ffe0a0'][i%5],.16,42,true);}}
    cable(g,points);
    terrain.workshopLightStrands.push({attachment:'fixture',points:points.map(p=>{const v=new Vector3(...p);g.localToWorld(v);return v.toArray();}),segmentCount:count});
  }
  const wood=workshopFloorTexture(assets);wood.repeat.set(terrain.world/62,terrain.world/48);
  const floorMat=mat('maple-desktop',{map:wood,color:0xffffff,roughness:1});
  plane(root,0,0,0,terrain.world+20,terrain.world+20,floorMat);
  addTabletopInlays({terrain,root,plane,texture,texMat});
  box(root,0,-1.4,0,terrain.world+20,2.5,terrain.world+20,woodMaterial);
  // The continuous desktop uses seamless painted grain. Raised seam strips
  // produced dark, jagged lines across the playfield and cast tiny shadows.
  const deskMat=workshopSurface(assets,'teal-desk-pad',{photo:'linen',color:0x779b96,roughness:.64,bump:.008});
  function island(x,z,w,d,a=0){
    const g=group(x,z,a);roundedBox(g,0,.035,0,w,.07,d,cloth('#567d79'));
    roundedBox(g,0,.067,0,w-.65,.025,d-.65,deskMat);
    // A broad stitched rim reads as a desk mat, without a busy cutting grid.
    const rim=texture('desk-pad-stitches',512,512,c=>{c.clearRect(0,0,512,512);c.strokeStyle='#c0d3b25c';c.lineWidth=2;c.setLineDash([6,8]);c.strokeRect(18,18,476,476);});
    plane(g,0,.088,0,w-.9,d-.9,mat('desk-pad-stitches',{map:rim,transparent:true,depthWrite:false}));
    groundSurface(x,z,w,d,a,.09,'cloth');return g;
  }
  function notebook(x,z,w=25,d=28,a=0,height=.3){
    const g=group(x,z,a),base=groundY(x,z);g.position.y=base;
    roundedBox(g,0,.045,0,w+.7,.09,d+.7,cloth('#6a8494'),.4);
    const drawPaper=(c,width=1024,height=1024)=>{
      c.save();c.scale(width/512,height/512);c.fillStyle='#dcefff';c.fillRect(0,0,512,512);
      const photo=assets.photos.get('paper')?.texture.image;if(photo?.width>32)c.drawImage(photo,0,0,512,512);
      c.strokeStyle='#7ea6c25c';c.lineWidth=.7;
      for(let y=35;y<512;y+=27){c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();}
      c.strokeStyle='#82a9c9';c.lineWidth=2;c.beginPath();c.moveTo(54,0);c.lineTo(54,512);c.stroke();
      
      // Child-made corner stickers and crayon sketches leave the battle centre clear.
      c.save();c.translate(427,84);c.rotate(.12);c.fillStyle='#ef9e4c';c.fillRect(-42,-26,84,52);c.restore();
      for(let j=0;j<4;j++){c.strokeStyle=['#df795b','#dcb656','#68a9a0','#658caf'][j];c.lineWidth=5;c.beginPath();c.arc(100,470,47-j*7,Math.PI,TAU);c.stroke();}
      for(const [x,y] of [[440,400],[472,443],[424,470]]){c.fillStyle='#d8a24b';c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?5:12;c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}c.closePath();c.fill();}
      c.restore();
    };
    const pageTex=texture('warm-notebook-page',1024,1024,drawPaper);
    if(!pageTex.userData.paperPhoto){pageTex.userData.paperPhoto=true;assets.photoJobs.push(workshopPhoto(assets,'paper').ready.then(()=>{if(!assets.disposed){drawPaper(pageTex.image.getContext('2d'));pageTex.needsUpdate=true;}}));}
    roundedBox(g,0,(height+.08)/2,0,w,height-.08,d,paperMaterial);plane(g,0,height+.012,0,w-.25,d-.25,texMat('notebook-paper',pageTex,.94));
    groundSurface(x,z,w+.7,d+.7,a,base+height+.012,'notebook');
    for(let i=0;i<11;i++){ring(g,-w/2+.2,height+.04,-d/2+2+i*(d-4)/10,.48,brass,0,Math.PI/2);}
    // A narrow fabric bookmark lies over one corner, away from the open page.
    box(g,w*.32,height+.03,d*.43,.5,.035,3.6,cloth('#b88d64'));
  }
  function paperPile(x,z,w,d,a=0,height=.24,variant='sketch'){
    const page=texture('desk-paper-'+variant,768,1024,(c,w,h)=>drawDeskPaper(c,w,h,variant));
    for(let i=0;i<3;i++){
      const xx=x+(i-1)*.7,zz=z+(1-i)*.45,angle=a+[-.055,.035,0][i],g=group(xx,zz,angle),top=height*(i+1)/3;
      roundedBox(g,0,top-height/6,0,w,height/3,d,paperMaterial);
      plane(g,0,top+.012,0,w-.12,d-.12,texMat('desk-paper-'+variant,page));
      groundSurface(xx,zz,w,d,angle,top+.012,'loose-paper');
      if(i===2){
        plane(g,-w*.36,top+.025,-d*.44,3.1,1.25,cloth('#c8ad7b'),-.12);
        plane(g,w*.38,top+.025,d*.44,2.8,1.1,cloth('#c8ad7b'),.18);
      }
    }
  }
  function sketchbook(x,z,w,d,a=0,height=.4){
    const g=group(x,z,a),cover=cloth('#9a7759');
    roundedBox(g,0,.04,0,w+.55,.08,d+.55,cover);
    roundedBox(g,0,height/2,0,w,height-.12,d,paperMaterial);
    roundedBox(g,0,height-.035,0,w+.55,.07,d+.55,cover);
    const label=texture('sketchbook-cover',512,512,c=>{
      c.clearRect(0,0,512,512);c.strokeStyle='#eadbb7';c.lineWidth=3;c.strokeRect(80,132,352,240);
      c.beginPath();c.moveTo(160,307);c.lineTo(241,201);c.lineTo(292,268);c.lineTo(328,237);c.lineTo(372,307);c.stroke();
      c.beginPath();c.arc(335,194,18,0,TAU);c.stroke();
    });
    plane(g,0,height+.015,0,w*.75,d*.65,mat('sketchbook-cover',{map:label,transparent:true,depthWrite:false}));
    box(g,w*.32,height+.016,0,.55,.03,d+.6,cloth('#667b70'));
    groundSurface(x,z,w+.55,d+.55,a,height+.032,'sketchbook');
  }
  function penBody(g,c,s=1,clear=false){
    const barrel=clear?'#d4dedc':c,grip='#354e5b',silver='#c5d1cc';
    mesh(g,cylinders,barrel,0,0,.1*s,.42*s,8.1*s,.42*s,Math.PI/2);
    // A printed ink reservoir on the pale barrel suggests the reference's
    // transparent gel pen without transparent 3D surfaces or specular glare.
    if(clear)box(g,0,.418*s,.15*s,.15*s,.035*s,6.5*s,'#738d93');
    mesh(g,cylinders,grip,0,0,-3.7*s,.45*s,1.7*s,.45*s,Math.PI/2);
    for(const zz of [-3.1,-3.55,-4])mesh(g,cylinders,'#53717b',0,0,zz*s,.456*s,.06*s,.456*s,Math.PI/2);
    mesh(g,cones,silver,0,0,-4.95*s,.40*s,.8*s,.40*s,-Math.PI/2);
    mesh(g,cylinders,'#314551',0,0,-5.5*s,.09*s,.35*s,.09*s,Math.PI/2);
    mesh(g,cylinders,silver,0,0,4.2*s,.44*s,.35*s,.44*s,Math.PI/2);
    mesh(g,cylinders,clear?'#708e9a':c,0,0,4.65*s,.38*s,.55*s,.38*s,Math.PI/2);
    mesh(g,cylinders,silver,0,0,5.15*s,.27*s,.45*s,.27*s,Math.PI/2);
    // Raised pocket clip, its dark undercut and a broad painted highlight.
    roundedBox(g,.27*s,.46*s,2.95*s,.28*s,.22*s,2.75*s,silver,.08*s);
    box(g,.26*s,.35*s,2.7*s,.29*s,.08*s,2.2*s,grip);
    box(g,-.12*s,.405*s,.3*s,.10*s,.025*s,5.2*s,clear?'#f0f1de':'#a7ceca');
  }
  function ballpoint(x,z,a,c='#3b8f9b',s=1){
    const clear=c==='#d2aa64'||c==='#d2ac68';
    const g=prop(clear?'gel-pen':'ballpoint-pen',x,z,1.1*s,12*s,1.1*s,a),body=new Group();
    body.position.y=.48*s;g.add(body);penBody(body,c,s,clear);
  }
  function bookStack(x,z,s=1,a=0){
    const g=prop('giant-storybook-stack',x,z,17*s,23*s,13.2*s,a);
    for(let i=0;i<4;i++){
      const b=new Group();b.position.set([-.4,.55,-.2,.3][i]*s,i*3.12*s,[.2,-.45,.4,-.2][i]*s);b.rotation.y=[-.07,.075,-.1,.025][i];g.add(b);
      const c=['#2e737a','#ae5545','#caa153','#625778'][i],cover=cloth(c);
      roundedBox(b,0,.22*s,0,14.8*s,.44*s,20.2*s,cover);
      roundedBox(b,.2*s,1.65*s,.05*s,14.15*s,2.5*s,19.5*s,paperMaterial);
      // Page signatures live in the paper material. Thin stacked geometry
      // aliases against its own shadow at the phone camera distance.
      roundedBox(b,0,3.03*s,0,14.8*s,.43*s,20.2*s,cover);
      if(i===1||i===3)plane(b,0,3.252*s,0,14.2*s,19.6*s,redCover);
      roundedBox(b,-7.28*s,1.64*s,0,.68*s,3.15*s,20.2*s,cover);
      for(const zBand of [-8,-6.7,6.7,8]){
        roundedBox(b,-7.65*s,1.65*s,zBand*s,.12*s,2.6*s,.12*s,brass);
        box(b,0,3.26*s,zBand*s,13.7*s,.025*s,.04*s,brass);
      }
      // A cloth bookmark hangs loosely over the front page block.
      box(b,3.8*s,2.95*s,9.4*s,1.05*s,.08*s,4.5*s,cloth(i%2?'#7b9278':'#b06b56'));
    }
  }
  function eraser(x,z,a=0){const g=prop('eraser',x,z,2.4,3.6,.96,a);g.scale.setScalar(.6);roundedBox(g,0,.8,0,4,1.6,6,'#edb8a6',.6);roundedBox(g,0,.82,-.4,4.1,1.65,2.8,'#157e91',.3);}
  function yoYo(x,z,s=1,angle=-.38){
    const g=prop('yo-yo',x,z,6*s,6*s,3.9*s,angle);
    mesh(g,assets.spool,cloth('#b15d47'),0,1.95*s,0,3*s,3.9*s,3*s);
    cyl(g,0,3.9*s,0,2.15*s,.06*s,woodMaterial);ring(g,0,3.94*s,0,2.18*s,brass);
    cyl(g,0,3.96*s,0,.55*s,.1*s,brass);
    const points=Array.from({length:65},(_,i)=>{const t=i/64;return [(3+7*t)*s,.13,(Math.sin(t*TAU)*2.2+1.8+t*4)*s];});
    points.unshift([0,1.95*s,0]);cable(g,points,'#d5c4a0',.035*s);
  }
  function raceCar(g,x,z,s=1){
    const car=new Group();car.position.set(x,0,z);car.rotation.y=-.2;g.add(car);
    const enamel=mat('racer-enamel',{color:0xb64e39,roughness:.45,metalness:.07}),blue=mat('racer-blue',{color:0x315c70,roughness:.48,metalness:.06});
    roundedBox(car,0,.8*s,0,3.1*s,.7*s,5.3*s,enamel,.4);roundedBox(car,0,1.5*s,.2*s,2.1*s,.9*s,2.1*s,blue,.4);
    roundedBox(car,0,1.85*s,-.2*s,1.8*s,.35*s,1.3*s,mat('windscreen',{color:0x273b47,roughness:.2,metalness:.12}));
    roundedBox(car,0,1*s,-2.55*s,3.8*s,.25*s,.5*s,blue);roundedBox(car,0,1.5*s,2.4*s,3.7*s,.22*s,.65*s,blue);
    roundedBox(car,0,1.18*s,-1.6*s,.32*s,.04*s,1.4*s,'#e8d5ad');
    cyl(car,0,.64*s,0,.13*s,3.6*s,brass,0,Math.PI/2);
    for(const xx of [-1,1])for(const zz of [-1,1]){
      cyl(car,xx*1.65*s,.72*s,zz*1.65*s,.72*s,.55*s,rubber,0,Math.PI/2);cyl(car,xx*1.96*s,.72*s,zz*1.65*s,.42*s,.06*s,brass,0,Math.PI/2);
      ring(car,xx*2*s,.72*s,zz*1.65*s,.31*s,metal,0,Math.PI/2);
      for(let i=0;i<18;i++){const a=i/18*TAU;mesh(car,bevels,rubber,xx*1.65*s,(.72+Math.cos(a)*.71)*s,(zz*1.65+Math.sin(a)*.71)*s,.58*s,.05*s,.12*s,a);}
      cyl(car,xx*1.75*s,1.1*s,zz*2.45*s,.18*s,.18*s,brass);
    }
    for(const xx of [-1,1])lamp(car,xx*1.12*s,1.02*s,-2.65*s,'#ffe4b4',.14*s,3.5);
  }
  function racePark(x,z,s=1,angle=-.52){
    const g=group(x,z,angle);g.position.y=groundY(x,z)+.12;
    mesh(g,assets.road,mat('race-track',{color:0x476f91,roughness:.65}),0,0,0,s,s,s);
    mesh(g,assets.roadInner,cloth('#d4bc8d'),0,0,0,s,s,s);mesh(g,assets.roadOuter,cloth('#c0a371'),0,0,0,s,s,s);
    raceCar(g,-7*s,4*s,s);
    // Only the car is solid; the track itself remains part of the playfield.
    const carPoint=new Vector3(-7*s,0,4*s);g.localToWorld(carPoint);terrain.zxProps.push({kind:'mini-4wd',x:carPoint.x,z:carPoint.z,w:4.2*s,d:6.2*s,h:2.1*s,angle:angle-.2,baseY:g.position.y});terrain.addCollider(paperBox(carPoint.x,carPoint.z,4.2*s,6.2*s,g.position.y+2.2*s,angle-.2,g.position.y+2.1*s));terrain.reserve(carPoint.x,carPoint.z,4*s);
  }
  function penCup(x,z,s=1,angle=.16){
    const g=prop('pen-cup',x,z,5.6*s,5.6*s,11.5*s,angle);
    mesh(g,assets.cup,cloth('#ae6551'),0,2.5*s,0,2.4*s,5*s,2.4*s);ring(g,0,5*s,0,2.3*s,brass);
    for(let i=0;i<22;i++){const a=i/22*TAU;ball(g,Math.cos(a)*2.42*s,.4*s,Math.sin(a)*2.42*s,.04*s,.05*s,.04*s,'#d9bd8f');}
    for(let i=0;i<6;i++){
      const a=i*2.4,holder=new Group();holder.position.set(Math.cos(a)*1.3*s,7*s,Math.sin(a)*1.3*s);holder.rotation.x=-Math.PI/2;holder.rotation.z=(i%3-1)*.06;g.add(holder);
      penBody(holder,['#438b95','#4e6280','#b67888'][i%3],.72*s,i%2===0);
    }
  }
  function handheld(x,z,s=1,angle=-.12){
    const g=prop('brick-game',x,z,3.5*s,6.3*s,1.1*s,angle);
    roundedBox(g,0,.55*s,0,3.5*s,1.1*s,6.3*s,'#e7bb62',.4*s);
    const screen=texture('brick-game-lcd',256,384,c=>{
      c.fillStyle='#84985a';c.fillRect(0,0,256,384);c.strokeStyle='#4b633f';c.lineWidth=2;
      for(let y=15;y<370;y+=24)for(let x=15;x<240;x+=24)c.strokeRect(x,y,18,18);
      c.fillStyle='#304937';for(const [x,y] of [[3,12],[4,12],[5,12],[5,11],[7,12],[7,11],[7,10],[8,10],[2,10],[3,10],[3,9],[4,9]])c.fillRect(15+x*24,15+y*24,18,18);
      
    });
    roundedBox(g,0,1.13*s,-1.1*s,2.8*s,.18,3.1*s,'#285563',.2);
    plane(g,0,1.24*s,-1.1*s,2.35*s,2.55*s,texMat('brick-game-screen',screen,.55));
    roundedBox(g,-.75*s,1.2*s,1.65*s,.45*s,.3,1.5*s,'#284150',.1);roundedBox(g,-.75*s,1.2*s,1.65*s,1.5*s,.3,.45*s,'#284150',.1);
    for(const [xx,zz] of [[.7,1.3],[1.1,2.1]])cyl(g,xx*s,1.2*s,zz*s,.3*s,.25,'#d96067');
  }
  function tapeRoll(x,z,s=1,a=0){
    const g=prop('masking-tape',x,z,6*s,6*s,1.8*s,a);
    mesh(g,assets.tape,paperMaterial,0,.9*s,0,3*s,1.8*s,3*s);
    ring(g,0,1.8*s,0,2.92*s,cloth('#d6b67d'));ring(g,0,1.8*s,0,1.92*s,woodMaterial);
    roundedBox(g,3.2*s,.15,1.2*s,5*s,.12,2.1*s,cloth('#d9bb84'));
  }
  function deskLamp(x,z,s=1,a=0){
    const g=prop('desk-lamp',x,z,5*s,5*s,16*s,a),paint=mat('lamp-paint',{color:0x328b89,roughness:.31,metalness:.14});
    mesh(g,assets.spool,paint,0,.45*s,0,2.6*s,.9*s,2.6*s);
    mesh(g,assets.lampArm,paint,0,0,0,s,s,s);
    mesh(g,assets.shade,paint,4*s,14*s,0,3.2*s,3.2*s,3.2*s);
    lamp(g,4*s,13.3*s,0,'#ffe0a8',.4*s,115);
    cyl(g,.8*s,.6*s,1.7*s,.28*s,.16*s,brass);
  }
  function penCase(x,z,a=-.2){
    const g=prop('pen-case',x,z,18,17,10.3,a),enamel=cloth('#577d84'),inside=cloth('#c6c7ae');
    roundedBox(g,0,.45,1.5,17,.9,10.5,enamel);
    roundedBox(g,0,.96,1.5,15.9,.2,9.4,inside);
    for(const side of [-1,1])roundedBox(g,side*8.1,1.25,1.5,.65,1.5,10.5,enamel);
    for(const zz of [-3.4,6.4])roundedBox(g,0,1.25,zz,16.2,1.5,.65,enamel);
    const lid=new Group();lid.position.set(0,1.25,-3.5);lid.rotation.x=1.04;g.add(lid);
    roundedBox(lid,0,0,-4.9,17,.55,10,enamel);roundedBox(lid,0,.31,-4.9,15.6,.12,8.6,inside);
    roundedBox(lid,0,.39,-4.9,10,.03,4.5,cloth('#728c84'));
    for(let i=0;i<4;i++){
      const holder=new Group();holder.position.set(0,1.44,-1.6+i*1.85);holder.rotation.y=Math.PI/2;g.add(holder);
      penBody(holder,['#4a808d','#b7798d','#517d87','#657b9b'][i],1.1,i%2===0);
    }
    roundedBox(g,6.8,1.52,4.1,1.35,.7,2.5,'#d8ad98');
    for(const xx of [-5.5,5.5])cyl(g,xx,1.24,-3.6,.3,1.4,metal,0,Math.PI/2);
  }
  function ruler(x,z,a=-.55){
    const g=prop('wooden-ruler',x,z,2.4,19,.3,a);
    roundedBox(g,0,.15,0,2.4,.3,19,woodMaterial);
    for(let i=0;i<37;i++)box(g,.85-(i%4===0?.62:.35),.31,-8.5+i*.47,i%4===0?1.25:.7,.018,.045,'#65766e');
    ring(g,0,.32,8.2,.26,'#65766e');
  }
  function threadSpool(x,z,a=.15){
    const g=prop('thread-spool',x,z,5,5,5.4,a);
    mesh(g,assets.spool,woodMaterial,0,2.7,0,2.4,5.4,2.4);
    const thread=texture('small-spool-thread',256,256,c=>{
      c.fillStyle='#a38691';c.fillRect(0,0,256,256);c.strokeStyle='#c8b0b2';c.lineWidth=1;
      for(let y=4;y<256;y+=9){c.beginPath();c.moveTo(0,y);c.lineTo(256,y-2);c.stroke();}
    });
    cyl(g,0,2.7,0,1.55,3.6,texMat('small-spool-thread',thread));
    cyl(g,0,5.43,0,.44,.05,'#576d70');
  }
  function binderClips(x,z,a=-.28){
    const g=prop('binder-clips',x,z,4.8,4.8,2.9,a);
    for(const [xx,zz,turn,c] of [[-1,-.6,.15,'#586f79'],[1.05,1.1,-.4,'#8b786c']]){
      const clip=new Group();clip.position.set(xx,0,zz);clip.rotation.y=turn;g.add(clip);
      roundedBox(clip,0,.65,0,2.1,1.2,1.35,c);
      box(clip,0,.15,.74,1.8,.18,.2,'#384c57');
      for(const side of [-1,1])cable(clip,[[-.65,.85,side*.62],[-.65,2.4,side*1.1],[-.43,2.7,side*1.13],[.43,2.7,side*1.13],[.65,2.4,side*1.1],[.65,.85,side*.62]],metal,.06);
    }
  }
  yield* buildIllustratedDesk({terrain,stage,assets,group,prop,mesh,box,roundedBox,ball,cyl,ring,plane,cable,texture,texMat,mat,groundSurface,groundY,bookStack,ballpoint,eraser,tapeRoll,penCup,deskLamp,notebook,paperPile,handheld});
  root.clear();
  const inkBatches=new Map();
  for(const {geo,material,matrices,colors:instanceColors} of batches.values()){
    const batch=new InstancedMesh(geo,material,matrices.length);matrices.forEach((m,i)=>batch.setMatrixAt(i,m));batch.instanceMatrix.needsUpdate=true;
    instanceColors.forEach((c,i)=>batch.setColorAt(i,c));if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    batch.castShadow=geo!==planes&&!material.userData.proximity;
    batch.receiveShadow=material.isMeshStandardMaterial;
    batch.matrixAutoUpdate=false;batch.computeBoundingSphere();preparePaperBatch(batch);root.add(batch);
    if(geo!==planes&&geo!==boxes&&geo!==rings){
      let instances=inkBatches.get(geo);
      if(!instances)inkBatches.set(geo,instances={matrices:[],colors:[]});
      const baseColor=material.color||color('#9d9aa0');
      for(let i=0;i<matrices.length;i++){
        instances.matrices.push(matrices[i]);
        instances.colors.push(instanceColors[i]||baseColor);
      }
    }
    yield;
  }
  for(const [geo,{matrices,colors:inkColors}] of inkBatches){
    const ink=new InstancedMesh(geo,workshopInk(assets),matrices.length);
    matrices.forEach((matrix,i)=>{ink.setMatrixAt(i,matrix);ink.setColorAt(i,inkColors[i]);});
    ink.instanceMatrix.needsUpdate=true;ink.instanceColor.needsUpdate=true;
    ink.name='painted-prop-contour';ink.matrixAutoUpdate=false;ink.computeBoundingSphere();
    preparePaperBatch(ink,false,true);root.add(ink);
    yield;
  }
  const sensorLamps=terrain.workshopLamps.filter(l=>l.reactive);
  if(sensorLamps.length){
    const halos=new InstancedMesh(planes,workshopLampHalo(assets),sensorLamps.length);
    sensorLamps.forEach((lamp,i)=>{
      transform.position.set(lamp.x,lamp.y,lamp.z);transform.rotation.set(0,0,0);
      transform.scale.setScalar(Math.max(.65,lamp.radius*9));transform.updateMatrix();
      halos.setMatrixAt(i,transform.matrix);halos.setColorAt(i,new Color(lamp.color));
    });
    halos.instanceMatrix.needsUpdate=true;halos.name='steady-lamp-halos';halos.renderOrder=3;
    halos.computeBoundingSphere();preparePaperBatch(halos);root.add(halos);
  }
  // Four fixed accent lights keep the mobile shader bounded.
  terrain.workshopPointLights=Array.from({length:4},()=>{const light=new PointLight(0xffd5a0,0,58,2);light.castShadow=false;root.add(light);return light;});
  const lamps=[];
  for(const lamp of terrain.workshopLamps){
    if(lamps.some(other=>Math.hypot(other.x-lamp.x,other.z-lamp.z)<=10))continue;
    const light=terrain.workshopPointLights[lamps.length];
    light.position.set(lamp.x,lamp.y,lamp.z);light.color.set(lamp.color);
    light.intensity=(lamp.power||42)*.035;light.distance=42;
    lamps.push(lamp);
    if(lamps.length===terrain.workshopPointLights.length)break;
  }
  terrain.workshopFillLight=new DirectionalLight(0x8acfe8,.55);terrain.workshopFillLight.position.set(20,35,-40);root.add(terrain.workshopFillLight);
  terrain.mats=[...mats.values()];terrain.textures=[...textures.values()];
  terrain.isFlatOpen=(x,z)=>{
    const y=groundY(x,z);
    return !terrain.hitProp(x,y+.3,z,.6)&&!terrain.inSolid(x,z)&&
      [[-1,0],[1,0],[0,-1],[0,1]].every(([dx,dz])=>Math.abs(groundY(x+dx,z+dz)-y)<.1);
  };
}

export function applyWorkshopLight(run){
  applyPaperDaylight(run);
  for(const m of run.terrain?.workshopGlows||[])m.emissiveIntensity=m.userData.proximity?3.4:.12;
  if(run.terrain?.workshopFillLight){run.terrain.workshopFillLight.color.set(0x91ade0);run.terrain.workshopFillLight.intensity=.22;}
  updateWorkshopScene(run,0);
}
export function updateWorkshopScene(run,dt){
  const terrain=run.terrain;if(!terrain?.zxPaper||terrain.desk2d)return;
  if(run.sprites)run.sprites.shadows.surface=terrain.workshopGroundY;
  const r=run.r;
  updateToyProximity(run,dt);
  const impulse=terrain.workshopImpulse||0;
  terrain.workshopImpulse=Math.max(0,impulse-Math.max(0,dt||0)*2.5);
  const ink=terrain.paperAssets.mats.get('ink-contour');if(ink){ink.uniforms.uInkViewport.value.x=r.composer.inputBuffer.width;ink.uniforms.uInkViewport.value.y=r.composer.inputBuffer.height;}
  r.outlinePass.enabled=true;r.outline.uniforms.get('uColor').value.set(0x454755);r.outline.uniforms.get('uStrength').value=.16;
  updateWorkshopShadows(run);
  r.bloom.intensity=0;r.pickFinal();
}

function updateWorkshopShadows(run){
  const r=run.r,terrain=run.terrain,sun=r.sun,shadow=sun.shadow;
  const size=run.performance.workshopShadowSize;
  r.renderer.shadowMap.enabled=true;r.renderer.shadowMap.type=0;
  sun.castShadow=true;shadow.autoUpdate=false;
  // Only static scenery casts into this map. Reuse it while the view is still;
  // player/enemy contact shadows keep their own animation.
  const {span,near,far}=WORKSHOP_SHADOW,texel=span*2/size;
  const focus=run.camTarget||run.player?.pos||terrain.spawn;
  // The 96-unit map covers the camera with room to spare. Re-anchor on a
  // two-unit grid so walking or subpixel camera shake can reuse static shadows.
  const anchorX=Math.round(focus.x/2)*2,anchorZ=Math.round((focus.z-2.5)/2)*2;
  if(terrain.workshopShadowX===anchorX&&terrain.workshopShadowZ===anchorZ&&shadow.mapSize.x===size){
    // Weather/ultimate lighting can reset the sun between scene updates.
    if(!sun.position.equals(terrain.workshopSunPosition)){
      sun.position.copy(terrain.workshopSunPosition);sun.updateMatrixWorld();
    }
    return;
  }
  const centre=shadowCentre.set(anchorX,0,anchorZ);
  // Snap in the light's horizontal AND vertical axes. Snapping world X/Z
  // leaves diagonal sub-texel motion and makes moving shadows shimmer.
  const x=centre.dot(sunRight),y=centre.dot(sunUp);
  centre.addScaledVector(sunRight,Math.round(x/texel)*texel-x);
  centre.addScaledVector(sunUp,Math.round(y/texel)*texel-y);
  terrain.workshopShadowX=anchorX;terrain.workshopShadowZ=anchorZ;
  if(shadow.mapSize.x!==size){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(size,size);}
  Object.assign(shadow.camera,{left:-span,right:span,top:span,bottom:-span,near,far});shadow.camera.updateProjectionMatrix();
  shadow.bias=-.00008;shadow.normalBias=.035;shadow.radius=2;
  shadow.needsUpdate=true;
  sun.target.position.copy(centre);sun.target.updateMatrixWorld();
  sun.position.copy(centre).addScaledVector(sunDirection,150);sun.updateMatrixWorld();
  (terrain.workshopSunPosition??=new Vector3()).copy(sun.position);
  terrain.workshopShadowLight=sun;terrain.workshopShadowRenderer=r.renderer;
}
