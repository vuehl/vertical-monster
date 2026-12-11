import {I as Group,K as Mesh,H as InstancedMesh,E as CylinderGeometry,ut as SphereGeometry,
  et as PlaneGeometry,q as BasicMaterial,ct as ShaderMaterial,WorkshopPointLight as PointLight,w as Color,ht as Vector3} from '../vendor/three-DmSYIDKK.js';
import {beveledBoxGeometry,latheGeometry,tubeGeometry} from '../effects/handcrafted-geometry.js';
import {groundEffectDepth} from '../effects/ground-area.js';
import {arenaDepthScale} from './arena-framing.js';
import {preparePaperBatch} from './paper-visibility.js';
import {gpuSurface,ownCyberTexture,technicalLabel} from './cyber-pc-art.js';
import {cyberMetal,rgbMaterial,glassMaterial,glowMaterial,powerUpSweepFragment} from './cyber-pc-materials.js';
import {buildCyberProps} from './cyber-pc-props.js';
import {WORKSHOP_SHADOW} from './workshop-shadows.js';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const clearSweepDepth=58;
// One physical deck at y=0. Props and coolant stay outside the original arena.
export function buildCyberPC(t){
  const stage=t.biome.fortressStage,own=o=>(t.deskOwned.push(o),o),root=t.group;
  const clock={value:0},batches=new Map(),transform=new Group();
  const geo={bevel:own(beveledBoxGeometry(.055,true)),
    cylinder:own(new CylinderGeometry(1,1,1,32)),sphere:own(new SphereGeometry(1,10,7)),plane:own(new PlaneGeometry(1,1)),
    ring:own(latheGeometry([[.94,-.05],[1,-.05],[1,.05],[.94,.05],[.94,-.05]],64))};
  const metal=(c,r,m,extra)=>cyberMetal(own,c,r,m,extra);
  const m={metal:metal(0x263345,.31,.5),dark:metal(0x111b28,.4,.35),black:metal(0x090f19,.42,.22),
    chrome:metal(0x8ca6b7,.24,.63),gold:metal(0x9e744c,.26,.65),trace:metal(0x21616b,.36,.3),
    blades:metal(0x314d6c,.24,.32,{emissive:0x071e2c,emissiveIntensity:.6,side:2}),
    ice:own(new BasicMaterial({color:new Color(0x9eeaff).multiplyScalar(1.5),toneMapped:false})),
    blue:own(new BasicMaterial({color:0x164559,toneMapped:false})),
    rgb:rgbMaterial(own,clock,{power:2.05}),rgbThin:rgbMaterial(own,clock,{power:1.45,offset:.25}),
    fluid:rgbMaterial(own,clock,{fluid:true,power:1.75,offset:.15}),glass:glassMaterial(own,clock),
    glowBlue:glowMaterial(own,0x4cbfff,.19),glowPink:glowMaterial(own,0xcf4dff,.16)};
  const add=(geometry,mat,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{
    const key=geometry.id+'/'+mat.id;if(!batches.has(key))batches.set(key,{geometry,mat,items:[]});
    transform.position.set(x,y,z);transform.scale.set(sx,sy,sz);transform.rotation.set(rx,ry,rz);transform.updateMatrix();
    batches.get(key).items.push(transform.matrix.clone());
  };
  const box=(mat,x,y,z,w,h,d,ry=0)=>add(geo.bevel,mat,x,y,z,w,h,d,0,ry);
  const cyl=(mat,x,y,z,r,h,rx=0)=>add(geo.cylinder,mat,x,y,z,r,h,r,rx);
  const mesh=(geometry,mat,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0)=>{
    const o=new Mesh(geometry,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,0);root.add(o);return o;
  };
  const pipe=(points,r,mat)=>mesh(own(tubeGeometry(points,r,10)),mat,0,0,0);
  const axis=new Vector3(0,1,0),delta=new Vector3();
  const rod=(mat,ax,ay,az,bx,by,bz,r)=>{
    delta.set(bx-ax,by-ay,bz-az);const length=delta.length();
    transform.position.set((ax+bx)/2,(ay+by)/2,(az+bz)/2);transform.scale.set(r,length,r);
    transform.quaternion.setFromUnitVectors(axis,delta.normalize());transform.updateMatrix();
    const key=geo.cylinder.id+'/'+mat.id;if(!batches.has(key))batches.set(key,{geometry:geo.cylinder,mat,items:[]});batches.get(key).items.push(transform.matrix.clone());
  };
  const label=(title,sub,x,y,z,w,h,rx=0,ry=0)=>{
    const mat=own(new BasicMaterial({map:technicalLabel(t,title,sub),toneMapped:false}));
    add(geo.plane,mat,x,y,z,w,h,1,rx,ry);
  };
  // The playable face is the top of a massive liquid-cooled graphics card.
  box(m.black,0,-4,0,59,7.8,63);box(m.chrome,0,-.7,0,58.7,.35,62.7);
  box(m.metal,0,-.3,0,58.1,.5,62.1);
  const art=gpuSurface(stage),map=ownCyberTexture(t,art,'cyber/gpu-backplate');
  const floor=metal(0xffffff,.38,.32,{map,emissive:0x365366,emissiveMap:map,emissiveIntensity:.22});
  add(geo.plane,floor,0,-.035,0,57,61,1,-Math.PI/2);
  t.deskAtlas={x:28.5,z:30.5,art};
  // Recessed RGB edges, exposed heatsink fins and milled card armour.
  for(const s of [-1,1]){
    box(m.dark,s*28.7,.05,0,.55,.65,60.5);
    box(m.rgb,s*28.2,.1,0,.16,.14,59.8);
    box(m.rgb,s*29.6,-3.2,0,.18,.3,58);
    for(let i=0;i<32;i++)box(m.chrome,s*28.6,-4.4,-28+i*1.8,2.2,3.4,.26);
    box(m.metal,s*27.9,-6.7,0,4.2,1,59);
    box(m.dark,0,.03,s*30.4,56.5,.48,.4);
    box(m.rgb,0,.08,s*30,55.5,.13,.16);
    for(let i=0;i<25;i++)box(m.chrome,-26+i*2.2,-4.5,s*30.3,.3,3.1,1.7);
    for(const z of [-25.5,25.5])cyl(m.chrome,s*24.7,-10,z,1.15,8.8);
  }
  label('N E X U S','LIQUID GRAPHICS / 01',0,-3,31.76,16,2.6);
  for(const x of [-21,21]){
    box(m.metal,x,-2.6,31.35,9,5,1.4);box(m.rgb,x,-2.7,32.1,8.2,.22,.12);
    for(const dx of [-3.2,3.2])cyl(m.chrome,x+dx,-2.7,32.12,.35,.15,Math.PI/2);
  }
  // Flush circuit traces and gold contacts around the deck.
  for(const side of [-1,1])for(let i=0;i<10;i++){
    const z=-26+i*5.6;if(side===1&&Math.abs(z)<5)continue;
    box(m.black,side*26.6,-.01,z,.7,.08,3.7);box(m.rgbThin,side*26.6,.04,z,.15,.06,2.9);
  }
  for(let i=0;i<6;i++){
    box(m.gold,27,-.015,-2.5+i,3.5,.03,.45);box(m.gold,-2.5+i,-.015,29,.45,.03,3.5);
  }
  // Reflected colour lives on the metal, without an opaque haze over the actors.
  for(const [x,z,w,d,mat] of [[-18,-23,32,26,m.glowBlue],[19,-21,29,28,m.glowPink],[-23,10,14,36,m.glowBlue],[23,11,13,36,m.glowPink],[0,26,45,14,m.glowBlue]])
    add(geo.plane,mat,x,.003,z,w,d,1,-Math.PI/2);
  const props=buildCyberProps({t,own,geo,m,add,box,cyl,mesh,pipe,rod,label,clock});
  for(const {geometry,mat,items} of batches.values()){
    const inst=new InstancedMesh(geometry,mat,items.length);inst.name='cyber/static';
    items.forEach((matrix,i)=>inst.setMatrixAt(i,matrix));inst.instanceMatrix.needsUpdate=true;
    inst.castShadow=mat.isMeshStandardMaterial&&mat!==floor;inst.receiveShadow=!!mat.isMeshStandardMaterial;
    preparePaperBatch(inst,false,true);root.add(inst);
  }
  const lights=[[-22,10,-21,0x37beff,58],[22,9,-16,0xa84bff,64],[0,-5,30,0x28c6ff,40]].map(([x,y,z,color,intensity])=>{
    const light=new PointLight(color,intensity,75,1);light.name='cyber/fixture-light';light.position.set(x,y,z);root.add(light);return light;
  });
  const packets=new InstancedMesh(geo.bevel,m.ice,44);packets.name='cyber/data-packets';packets.frustumCulled=false;root.add(packets);
  const bubbles=new InstancedMesh(geo.sphere,m.ice,42);bubbles.name='cyber/coolant-bubbles';bubbles.frustumCulled=false;root.add(bubbles);
  const wave=own(new ShaderMaterial({transparent:true,depthWrite:false,blending:2,toneMapped:false,
    uniforms:{age:{value:0},overclock:{value:1},color:{value:new Color(0xff424c)}},
    vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:powerUpSweepFragment}));
  const sweep=mesh(geo.plane,wave,0,.012,0,54,clearSweepDepth,1,-Math.PI/2);
  sweep.name='cyber/power-up-sweep';
  t.cyberPC={...props,stage,age:0,event:null,eventAge:0,clock,lights,packets,bubbles,wave,sweep,
    accents:[m.rgb,m.rgbThin,m.fluid],transform};
  root.name='cyber-liquid-gpu';
}

export function applyCyberPCLight(run){
  const r=run.r,t=run.terrain,m=t.cyberPC;
  const color=r.outline.uniforms.get('uColor').value,strength=r.outline.uniforms.get('uStrength');
  const renderer=r.renderer,shadow=r.sun.shadow,first=!m.restore;
  if(first){
    // The camp and all subsequent fights reuse this renderer.
    const tint=color.clone(),amount=strength.value,bloom=r.bloom.intensity;
    const {toneMapping,toneMappingExposure}=renderer,shadowType=renderer.shadowMap.type;
    m.restore=()=>{
      color.copy(tint);strength.value=amount;r.bloom.intensity=bloom;r.pickFinal();
      renderer.toneMapping=toneMapping;renderer.toneMappingExposure=toneMappingExposure;
      renderer.shadowMap.enabled=false;renderer.shadowMap.type=shadowType;r.sun.castShadow=false;
      shadow.map?.dispose();shadow.map=null;shadow.autoUpdate=true;
    };
  }
  color.set(0x061020);strength.value=.12;
  r.setSky(0x040916,0x0d1730,0x0b1530,70,180,1,0xb9d7ff,0x182845);
  r.sky.visible=false;if(!r.scene.background?.isColor)r.scene.background=new Color();r.scene.background.set(0x070c1a);
  r.setSun([-35,75,35],.8,0xa4d1ff,0,0);r.sun.color.set(0xa8d4ff);r.sun.intensity=2.0;
  r.hemi.color.set(0x7296c5);r.hemi.groundColor.set(0x1e274e);r.hemi.intensity=1.0;
  r.shared.uLight.value.setRGB(1,1,1);r.shared.uWind.value=0;
  r.setAtmos(1,1,1,0,.055);r.grade.uniforms.get('uAmount').value=.025;
  r.renderer.toneMapping=0;r.renderer.toneMappingExposure=1;t.workshopLighting='cyber-liquid';
  const size=run.performance?.workshopShadowSize||1024;
  const enabled=run.performance?.worldShadows!==false;
  const changed=first||shadow.mapSize.x!==size||renderer.shadowMap.enabled!==enabled;
  renderer.shadowMap.enabled=enabled;renderer.shadowMap.type=0;r.sun.castShadow=enabled;
  r.sun.target.position.set(0,0,0);r.sun.target.updateMatrixWorld();
  if(shadow.mapSize.x!==size){shadow.map?.dispose();shadow.map=null;shadow.mapSize.set(size,size);}
  const {span,near,far}=WORKSHOP_SHADOW;
  Object.assign(shadow.camera,{left:-span,right:span,top:span,bottom:-span,near,far});shadow.camera.updateProjectionMatrix();
  shadow.bias=-.00012;shadow.normalBias=.045;shadow.autoUpdate=false;shadow.needsUpdate=shadow.needsUpdate||changed;
  t.workshopShadowLight=r.sun;
  updateCyberPC(run,0);
}

export function updateCyberPC(run,dt){
  const m=run.terrain?.cyberPC;if(!m||run.terrain.disposed)return;
  const r=run.r,bloom=r.quality.bloom?(r.calmFx?.24:.42):0;
  if(r.bloom.intensity!==bloom){r.bloom.intensity=bloom;r.pickFinal();}
  const step=clamp(Number.isFinite(dt)?dt:0,0,.1),boss=!run.stageCleared;
  const event=boss?'overclock':'clear';
  if(!step&&m.event===event)return;
  m.age+=step;m.eventAge+=step;m.clock.value=m.age;
  if(m.event!==event){
    m.event=event;m.eventAge=0;
    // The deck's parent stretches in Z. Match the combat rings during the fight.
    m.sweep.scale.y=boss?m.sweep.scale.x*groundEffectDepth(run.terrain)/arenaDepthScale:clearSweepDepth;
    m.wave.uniforms.overclock.value=boss?1:0;
    m.wave.uniforms.color.value.set(boss?0xff424c:0x64ffcf);
  }
  m.wave.uniforms.age.value=m.eventAge;
  const alert=boss?.55+.15*Math.sin(m.age*2):0;
  for(const mat of m.accents)mat.uniforms.alert.value=alert;
  for(const fan of m.fans)fan.rotor.rotation.y=fan.phase-m.age*fan.speed*(boss?1.65:1);
  m.robot.position.x=-12+Math.sin(m.age*.3)*3.1;m.robot.position.y=.1+Math.abs(Math.sin(m.age*2.2))*.1;
  m.robot.rotation.y=Math.sin(m.age*.7)*.15;
  const xf=m.transform;
  // One batch for all circulating coolant bubbles, one for the GPU data traffic.
  for(let i=0;i<42;i++){
    const tank=m.reservoirs[i%2],u=(i*.127+m.age*.07)%1,a=i*2.4+m.age*.22,r=tank.radius*(.35+(i%5)*.11);
    xf.position.set(tank.x+Math.cos(a)*r,tank.bottom+u*tank.height,tank.z+Math.sin(a)*r);
    xf.rotation.set(0,0,0);xf.scale.setScalar(.075+(i%4)*.034);xf.updateMatrix();m.bubbles.setMatrixAt(i,xf.matrix);
  }
  m.bubbles.instanceMatrix.needsUpdate=true;
  for(let i=0;i<44;i++){
    const lane=i%2,a=((i/44+m.age*(boss?.034:.021))%1)*4,x=26-lane*.45,z=28.5-lane*.45;
    if(a<1)xf.position.set(-x+2*x*a,.075,-z);
    else if(a<2)xf.position.set(x,.075,-z+2*z*(a-1));
    else if(a<3)xf.position.set(x-2*x*(a-2),.075,z);
    else xf.position.set(-x,.075,z-2*z*(a-3));
    xf.rotation.set(0,a<1||a>=2&&a<3?0:Math.PI/2,0);xf.scale.set(.6,.045,.08);xf.updateMatrix();m.packets.setMatrixAt(i,xf.matrix);
  }
  m.packets.instanceMatrix.needsUpdate=true;
  m.lights[0].intensity=58+Math.sin(m.age*.8)*4;m.lights[1].intensity=64+Math.sin(m.age*.7+1)*5;
}
