import {I as Group,K as Mesh,H as InstancedMesh,_ as BoxGeometry,E as CylinderGeometry,ut as SphereGeometry,et as PlaneGeometry,ct as ShaderMaterial,
  q as BasicMaterial,WorkshopStandardMaterial as StandardMaterial,WorkshopPointLight as PointLight,w as Color,ht as Vector3} from '../vendor/three-DmSYIDKK.js';
import {beveledBoxGeometry,tubeGeometry,latheGeometry} from '../effects/handcrafted-geometry.js';
import {preparePaperBatch} from './paper-visibility.js';
import {labelTexture,weatheredMetal} from './rooftop-art.js';
import {rooftopGroundY,rooftopFloorGeometry,canopyGeometry} from './rooftop-surface.js';
import {createTransitLoop} from './rooftop-transit.js';
import {workshopShadowShader,WORKSHOP_SHADOW} from './workshop-shadows.js';
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function shadowMaterial(m){m.onBeforeCompile=s=>{workshopShadowShader(s,true);s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=mix(vec3(1.),vec3(.42,.46,.64),workshopProjectedShadow);\n#include <opaque_fragment>');};m.customProgramCacheKey=()=> 'rooftop-painted-shadow-v1';return m;}
export async function buildRooftop(t,floorPromise){
  const root=t.group,own=o=>(t.deskOwned.push(o),o),xf=new Group(),batches=new Map();
  const geo={box:own(new BoxGeometry(1,1,1)),bevel:own(beveledBoxGeometry(.055,true)),cylinder:own(new CylinderGeometry(1,1,1,24)),plane:own(new PlaneGeometry(1,1)),sphere:own(new SphereGeometry(1,12,8)),
    rim:own(latheGeometry([[.9,-.08],[1,-.08],[1,.08],[.9,.08],[.9,-.08]],32))};
  const metalMap=weatheredMetal(t);
  const material=(color,roughness=.68,metalness=.12,map=null)=>shadowMaterial(own(new StandardMaterial({color,roughness,metalness,map})));
  const neon=(color,power=1.4)=>own(new BasicMaterial({color:new Color(color).multiplyScalar(power),toneMapped:false}));
  const mats={concrete:material(0x4d555f,.9),wall:material(0x414d61,.82),dark:material(0x172c36),roof:material(0x35575b,.54,.24,metalMap),
    metal:material(0x6a9290,.48,.25,metalMap),train:material(0x5caa83,.52,.2,metalMap),rail:material(0x213b42,.5,.25),trim:material(0x90a78e,.36,.34),
    gold:material(0xae8d50),wood:material(0x786451,.83),coral:material(0x92735c,.8),glass:material(0x143d43,.19,.48),
    cyan:neon(0x49f4ce,1.8),pink:neon(0xff63ce,1.7),yellow:neon(0xffd779,1.9),window:neon(0x398b76,.8),headlight:neon(0xd6ff95,2.2)};
  const add=(g,m,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0)=>{
    const key=g.id+'/'+m.id;if(!batches.has(key))batches.set(key,{g,m,items:[]});xf.position.set(x,y,z);xf.rotation.set(rx,ry,rz);xf.scale.set(w,h,d);xf.updateMatrix();batches.get(key).items.push(xf.matrix.clone());
  };
  const box=(m,x,y,z,w,h,d,ry=0)=>add(geo.bevel,m,x,y,z,w,h,d,0,ry);
  const cyl=(m,x,y,z,r,h,rx=0)=>add(geo.cylinder,m,x,y,z,r,h,r,rx);
  const tube=(points,r,m)=>add(own(tubeGeometry(points,r,8)),m,0,0,0);
  const beam=(a,b,w,m)=>{const d=new Vector3(...b).sub(new Vector3(...a));xf.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);xf.quaternion.setFromUnitVectors(new Vector3(0,1,0),d.clone().normalize());xf.scale.set(w,d.length(),w);xf.updateMatrix();const key=geo.box.id+'/'+m.id;if(!batches.has(key))batches.set(key,{g:geo.box,m,items:[]});batches.get(key).items.push(xf.matrix.clone());};
  const label=(title,sub,x,y,z,w,h,color='#6df1bf',ry=0)=>{const m=own(new BasicMaterial({map:labelTexture(t,title,sub,color),toneMapped:false}));add(geo.plane,m,x,y,z,w,h,1,0,ry);};
  t.workshopGroundY=rooftopGroundY;t.maxH=1.2;t.minH=0;t.workshopStepHeight=1.8;
  const graffiti=new Mesh(own(rooftopFloorGeometry()),material(0xffffff,.48,.10));graffiti.name='rooftop-graffiti-floor';graffiti.receiveShadow=true;root.add(graffiti);
  // Reference layout: one rooftop square on a tall building, not a floating board.
  box(mats.wall,0,-37,0,53,73,58);box(mats.dark,0,-3.3,0,55,5.8,60);box(mats.metal,0,-.72,0,55,1.2,60);
  for(const x of [-26,26]){box(mats.rail,x,-36,29.4,1.9,70,1.3);box(mats.rail,x,-36,-29.4,1.9,70,1.3);}
  for(const y of [-13,-30,-49]){
    box(mats.rail,0,y,29.5,52,1,1);beam([-24,y,29.5],[22,y-16,29.5],.9,mats.rail);
    box(mats.dark,0,y-4,29.6,38,.3,.2);
    for(let x=-21;x<25;x+=5)box(mats.metal,x,y-6,29.6,2.8,2.6,.25);
  }
  // Raised rear landing and worn front boarding edge, as in the supplied roof.
  box(mats.train,0,-.12,29.5,54,.7,3.6);box(mats.train,0,.3,-29.2,54,1.1,2.6);
  for(let x=-24;x<26;x+=3.8){box(mats.yellow,x,.31,28.8,.14,.035,1.5);box(mats.pink,x,1.29,-24.6,.16,.05,1.6);}
  for(const z of [-28.8,28.8]){
    for(let x=-25;x<26;x+=5.1){if(z>0&&Math.abs(x)<5)continue;box(mats.rail,x,1.45,z,.15,2.9,.18);}
    if(z<0){box(mats.rail,0,2.85,z,52,.16,.16);box(mats.rail,0,1.35,z,52,.09,.13);}
    else for(const x of [-16,16])box(mats.rail,x,2.85,z,20,.16,.16);
  }
  for(const x of [-26.8,26.8])for(let z=-25;z<=26;z+=5){
    if(x>0&&Math.abs(z)<6)continue;box(mats.rail,x,1.2,z,.16,2.4,.16);box(mats.rail,x,2.4,z+1.8,.14,.14,3.8);
  }
  // Left platform equipment and the five magenta landing lamps.
  for(let z=-16;z<22;z+=7){
    box(mats.dark,-27.3,.6,z,2.6,.8,2.4);add(geo.sphere,mats.pink,-27.3,1.2,z,.85,.35,.9);
  }
  box(mats.train,-23,2.4,-28.5,4.5,3.5,2.7);box(mats.cyan,-23,3.1,-26.97,3.2,1.2,.08);
  // Large barrel-roof station hall occupies the right-hand side of the scene.
  box(mats.wall,49,-32,-25.5,29,70,73);box(mats.metal,49,2.7,-25.5,30,1.1,73);
  const roofMat=material(0x34585d,.58,.24,metalMap);roofMat.side=2;
  add(own(canopyGeometry(50,5,-61,10,20,16)),roofMat,0,0,0);
  for(let z=-60;z<=10;z+=7){
    const arc=[];for(let i=0;i<=28;i++){const a=i/28*Math.PI;arc.push([50+Math.cos(a)*16.1,5+Math.sin(a)*20.1,z]);}tube(arc,.36,mats.rail);
  }
  for(const x of [34,66]){box(mats.rail,x,2,0,.65,7,20);box(mats.metal,x,8,10,.8,6,.7);}
  box(mats.dark,50,7.4,9,30,.8,1.3);box(mats.metal,50,1.2,9,30,1,1.5);
  box(mats.dark,50,3,-60,29,6,.7);box(mats.cyan,50,5.3,-59.5,16,.28,.1);
  // Narrow service balcony: chairs, crates, vent, cables and warm task lights.
  box(mats.roof,30,-.25,13,8,.8,33);box(mats.metal,32,2.8,28.5,13,5.8,4);
  box(mats.wood,29,1.2,14,2.5,2.4,2.5);box(mats.wood,32,1.2,16,2.9,2.5,2.5);box(mats.coral,30.5,3.25,15.5,2.2,1.5,2.1);
  for(const [x,z] of [[30,20],[34,21],[29,-8]]){
    box(mats.dark,x,1,z,2,.25,2);box(mats.wood,x,1.08,z,1.8,.16,1.8);box(mats.wood,x,2.1,z-.85,1.8,1.8,.16);
    for(const dx of [-.75,.75])for(const dz of [-.7,.7])box(mats.rail,x+dx,.5,z+dz,.1,1,.1);
  }
  for(let z=-20;z<6;z+=4.2){box(mats.dark,28.5,.8,z,2.2,.6,2.1);box(mats.yellow,28.5,1.15,z,1.7,.08,1.3);}
  for(const [x,z] of [[29,-6],[32,15]]){
    tube([[x,0,z],[x,8,z],[x-3,9,z]],.12,mats.rail);cyl(mats.dark,x-3,8.7,z,.72,.4);cyl(mats.yellow,x-3,8.47,z,.55,.04);
  }
  for(const [x,z] of [[-23,-25],[30,23],[34,2]]){
    cyl(mats.coral,x,.85,z,.65,1.7);cyl(mats.dark,x,1.7,z,.67,.12);cyl(mats.trim,x,.3,z,.68,.12);
  }
  const vent=new Group();vent.position.set(37,5.8,24);root.add(vent);box(mats.dark,37,3.3,24,7.7,5.2,7.7);
  add(geo.rim,mats.metal,37,5.99,24,3.2,1,3.2);
  for(let i=0;i<5;i++){const blade=new Mesh(geo.bevel,mats.rail);blade.rotation.y=i*TAU/5;blade.position.set(Math.sin(i*TAU/5)*1.3,.15,Math.cos(i*TAU/5)*1.3);blade.scale.set(.8,.12,2.8);vent.add(blade);}
  cyl(mats.metal,37,6.2,24,.65,.25);
  // Small signs follow the station architecture; they do not become a new street scene.
  label('夜 航','NIGHT LOOP / 01',34,10.5,10.3,9,4.5,'#74ecc0');
  label('换乘','24 HOUR',-25.8,-15,30.1,4.5,13,'#f391cf');
  label('候车区','STAND BEHIND THE LINE',-11,4,-29.1,8,3,'#e4d89b');
  box(mats.dark,-11,3.9,-29.5,8.5,3.5,.5);
  for(const x of [-29.5,60])tube([[x,-62,16],[x,-8,16],[x,-3,12],[x,-3,-18]],.7,mats.rail);
  tube([[28,10,-20],[27,8,-6],[31,9,4],[32,6,13]],.055,mats.dark);
  // Support gantries carry the looping overhead rails outside the playable square.
  for(const [x,z,target] of [[-43,33,-35],[-43,-31,-35],[93,-31,85],[93,34,85]]){
    box(mats.rail,x,-14,z,1.8,73,2);beam([x,14,z],[target,21,z],.7,mats.rail);
  }
  const transit=createTransitLoop(t,mats);
  // Muted, simple roofs in deep purple haze match the reference's scale cues.
  let seed=742;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<42;i++){
    const a=i/42*TAU,r=70+rnd()*80,x=Math.cos(a)*r,z=Math.sin(a)*r,h=35+rnd()*95,w=12+rnd()*16,d=13+rnd()*17;
    box(i%3?mats.wall:mats.concrete,x,-135+h/2,z,w,h,d);
    box(mats.dark,x,-135+h+.7,z,w+1,1.4,d+1);
    for(let j=0;j<6;j++)for(let k=0;k<3;k++)box(i%6?mats.trim:mats.window,x-4+k*4,-135+h-5-j*5,z+d*.5+.1,1.6,1.4,.09);
  }
  const distant=material(0x343e59,.9);
  for(let i=0;i<10;i++){
    const x=-130+i*28,z=-120-(i%3)*27,h=95+(i%4)*23,w=16+(i%3)*7;
    box(distant,x,-135+h/2,z,w,h,22);box(mats.dark,x,-135+h+.5,z,w+1,1,23);
    for(let j=0;j<7;j++)for(let k=0;k<3;k++)box(mats.trim,x-5+k*5,-135+h-5-j*6,z+11.1,1.5,1.3,.06);
  }
  const clock={value:0},fogMaterial=own(new ShaderMaterial({transparent:true,depthWrite:false,side:2,
    uniforms:{clock},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform float clock;void main(){float edge=smoothstep(0.,.2,v.x)*smoothstep(0.,.2,1.-v.x)*smoothstep(0.,.2,v.y)*smoothstep(0.,.2,1.-v.y);float n=.5+.5*sin(v.x*11.+clock*.06)*sin(v.y*16.-clock*.04);gl_FragColor=vec4(.22,.24,.38,edge*(.1+n*.14));}'}));
  for(const [y,size] of [[-27,220],[-58,290],[-87,350]]){const fog=new Mesh(geo.plane,fogMaterial);fog.rotation.x=-Math.PI/2;fog.position.set(0,y,-8);fog.scale.set(size,size,1);root.add(fog);}
  const glowMaterial=own(new ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:2,toneMapped:false,
    uniforms:{tint:{value:new Color(0x48eaca)}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v;uniform vec3 tint;void main(){float d=length((v-.5)*2.);gl_FragColor=vec4(tint,exp(-d*d*5.)*(1.-smoothstep(.3,1.,d))*.25);}'}));
  for(const [x,z,w] of [[-29,-5,35],[15,-32,30]]){const glow=new Mesh(geo.plane,glowMaterial);glow.rotation.x=-Math.PI/2;glow.position.set(x,-3,z);glow.scale.set(w,w,1);root.add(glow);}
  const lights=[];
  for(const [color,x,y,z,power,range] of [[0x57e7cc,-17,11,-8,900,52],[0xfa65ca,-27,7,15,500,36],[0xffc26c,27,10,12,950,42]]){
    const lamp=new PointLight(color,power,range,2);lamp.position.set(x,y,z);root.add(lamp);lights.push(lamp);
  }
  for(const {g,m,items} of batches.values()){
    const mesh=new InstancedMesh(g,m,items.length);items.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.receiveShadow=m.isMeshStandardMaterial;
    mesh.castShadow=m===mats.rail||m===mats.dark;preparePaperBatch(mesh,false,true);root.add(mesh);
  }
  t.rooftop={transit,rotor:vent,clock,alarm:lights[1]};
  const map=await floorPromise;if(t.disposed)return;
  map.anisotropy=4;
  graffiti.material.map=map;graffiti.material.bumpMap=map;graffiti.material.bumpScale=.018;graffiti.material.needsUpdate=true;
  t.deskAtlas.art=map.image;
}
export function applyRooftopLight(run){
  const r=run.r,t=run.terrain,roof=t.rooftop;
  const color=r.outline.uniforms.get('uColor').value,strength=r.outline.uniforms.get('uStrength');
  // The same renderer is reused by the camp and the next run.
  const first=!roof.restore;
  if(first){
    const tint=color.clone(),amount=strength.value,bloom=r.bloom.intensity,renderer=r.renderer;
    const {toneMapping,toneMappingExposure}=renderer,shadowType=renderer.shadowMap.type;
    roof.restore=()=>{
      color.copy(tint);strength.value=amount;r.bloom.intensity=bloom;r.pickFinal();
      renderer.toneMapping=toneMapping;renderer.toneMappingExposure=toneMappingExposure;
      renderer.shadowMap.enabled=false;renderer.shadowMap.type=shadowType;r.sun.castShadow=false;
      r.sun.shadow.map?.dispose();r.sun.shadow.map=null;r.sun.shadow.autoUpdate=true;
    };
  }
  color.set(0x202e3a);strength.value=.12;
  r.bloom.intensity=run.performance?.bloom===false?0:.32;r.pickFinal();
  r.setSky(0x181d37,0x323449,0x3a3e60,115,340,1,0xbbd7df,0x303149);r.sky.visible=false;
  if(!r.scene.background?.isColor)r.scene.background=new Color();r.scene.background.set(0x252b45);
  r.setSun([-48,85,-20],.8,0xb6d7de,0,0);r.sun.color.set(0xb6d7de);r.sun.intensity=1.9;
  r.hemi.color.set(0xa1b3cc);r.hemi.groundColor.set(0x3b3554);r.hemi.intensity=1.25;
  r.shared.uLight.value.setRGB(1,1,1);r.shared.uWind.value=0;r.setAtmos(1,1,1,0,.13);r.grade.uniforms.get('uAmount').value=.04;
  r.renderer.toneMapping=4;r.renderer.toneMappingExposure=1.05;t.workshopLighting='rooftop-neon-night';
  const s=r.sun.shadow,size=run.performance?.workshopShadowSize||1024,dirty=first||s.mapSize.x!==size;
  r.renderer.shadowMap.enabled=run.performance?.worldShadows!==false;r.renderer.shadowMap.type=0;r.sun.castShadow=r.renderer.shadowMap.enabled;
  r.sun.target.position.set(0,0,0);r.sun.target.updateMatrixWorld();if(s.mapSize.x!==size){s.map?.dispose();s.map=null;s.mapSize.set(size,size);}
  const {span,near,far}=WORKSHOP_SHADOW;Object.assign(s.camera,{left:-span,right:span,top:span,bottom:-span,near,far});s.camera.updateProjectionMatrix();
  s.bias=-.00012;s.normalBias=.045;s.autoUpdate=false;s.needsUpdate=s.needsUpdate||dirty;t.workshopShadowLight=r.sun;
}
export function updateRooftopScene(run,dt){
  const {clock,transit,rotor,alarm}=run.terrain.rooftop;
  const step=clamp(Number.isFinite(dt)?dt:0,0,.1);
  clock.value+=step;transit.update(clock.value);rotor.rotation.y-=step*1.4;
  alarm.color.set(run.stageCleared?0xc2ffd9:0xff536a);
  alarm.intensity=run.stageCleared?500:550+90*Math.sin(clock.value*3);
  run.sprites.shadows.surface=rooftopGroundY;
}
