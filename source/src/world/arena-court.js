import {y as BufferGeometry,v as Attribute,K as Mesh,q as Material,ct as ShaderMaterial,et as PlaneGeometry} from '../vendor/three-DmSYIDKK.js';
import {ArenaBatch} from './arena-mesh.js';
import {buildDeathpitProps} from './deathpit-props.js';
import {steelFloorGeometry} from './arena-steel-floor.js';
import {arenaHalfDepth,arenaCenterZ} from './arena-framing.js';
// Original portrait camera and play area. A native steel deck shares the
// painted-metal atlas and broad bevels of the surrounding arena machinery.
export const arenaLayout={halfWidth:26,halfDepth:arenaHalfDepth,centerZ:arenaCenterZ,goals:[[-29,0],[29,0]],scoreboard:[0,12,-31],referenceSize:[1440,720]};

function own(owner,geo,mat,name){const mesh=new Mesh(geo,mat);mesh.name=name;owner.group.add(mesh);owner.deskOwned.push(geo,mat);return mesh;}

export function buildArenaCourt(t,materials=null){
  const metal=new ArenaBatch(),trim=new ArenaBatch(),wire=new ArenaBatch(),wood=new ArenaBatch(),crateArt=new ArenaBatch(),bulbs=new ArenaBatch(false);
  const steel=0x596067,dark=0x282e34,yellow=0xc49a4d,cream=0xd0c9ac,red=0xad5842,blue=0x4c779b;
  const grey=0x797c75;let seed=318;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Broad base bevels frame the assembled steel deck.
  metal.bevel([0,-1.2,0],[57,2,62],0x464848,.6);
  const fg=steelFloorGeometry(),fm=new Material({map:materials,vertexColors:true,fog:false,toneMapped:false});
  const rangeStrength=fm.userData.arenaRangeStrength={value:1};
  fm.onBeforeCompile=shader=>{
    shader.uniforms.uArenaRangeStrength=rangeStrength;
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      varying vec2 vArenaFloorWorld;`).replace('#include <begin_vertex>',`#include <begin_vertex>
      vArenaFloorWorld=(modelMatrix*vec4(transformed,1.)).xz;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec2 vArenaFloorWorld;
      uniform float uArenaRangeStrength;
      float arenaLightPool(vec2 p,vec2 center,vec2 radius){
        vec2 q=(p-center)/radius;
        float reach=clamp(1.-dot(q,q),0.,1.);
        return reach*reach*(3.-2.*reach);
      }`);
    // Keep the dark finish, then illuminate its pigment with broad source-aligned
    // pools. Texture and seams remain visible in the light; there is no flat
    // additive sheet, shadow decal, bloom pass or global exposure change.
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        // Two smooth mirrored samples keep the existing painted-metal strokes
        // at material scale without visible tiles or a new bitmap art style.
        vec2 steelUVa=abs(mod(vArenaFloorWorld*vec2(.113,.097),2.)-1.);
        vec2 steelUVb=abs(mod(mat2(.8,.6,-.6,.8)*vArenaFloorWorld*.073+vec2(.37,.81),2.)-1.);
        vec4 steelA=texture2D(map,vec2(.14,.69)+steelUVa*vec2(.20,.23));
        vec4 steelB=texture2D(map,vec2(.14,.69)+steelUVb*vec2(.20,.23));
        diffuseColor*=mix(steelA,steelB,.38);
      #endif
      float pigmentLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      vec3 floorPigment=mix(diffuseColor.rgb,vec3(pigmentLuma),.30);
      vec3 floorBase=floorPigment*vec3(.72,.90,1.22)*(.62/(1.+.8*pigmentLuma));
      vec2 fp=vec2(vArenaFloorWorld.x,(vArenaFloorWorld.y-${arenaCenterZ.toFixed(1)})/2.);
      float warm=arenaLightPool(fp,vec2(-22.,-18.),vec2(14.5,16.))
                +arenaLightPool(fp,vec2(22.,-18.),vec2(14.5,16.))
                +arenaLightPool(fp,vec2(-22.,18.),vec2(14.5,16.))
                +arenaLightPool(fp,vec2(22.,18.),vec2(14.5,16.));
      float rose=.75*arenaLightPool(fp,vec2(-25.,0.),vec2(10.,14.))
                 +.35*arenaLightPool(fp,vec2(-24.,-27.),vec2(11.,8.))
                 +.22*arenaLightPool(fp,vec2(-24.,28.),vec2(10.,7.));
      float cyan=.75*arenaLightPool(fp,vec2(25.,0.),vec2(10.,14.))
                 +.35*arenaLightPool(fp,vec2(24.,-27.),vec2(11.,8.))
                 +.42*arenaLightPool(fp,vec2(24.,27.),vec2(10.,8.));
      vec3 irradiance=vec3(1.8,1.12,.46)*warm+vec3(1.4,.18,.85)*rose+vec3(.10,.62,.90)*cyan;
      vec3 lift=floorBase*irradiance*uArenaRangeStrength;
      float lightLuma=dot(lift,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=floorBase+lift/(1.+2.*lightLuma);`);
  };
  own(t,fg,fm,'arena-steel-floor');
  const floorRim=(x,z,w,d)=>{metal.bevel([x,-.15,z],[w,.48,d],0x7d8175,.1);trim.box([x,.1,z],[w,.035,d],0xafa68c);};
  floorRim(-27,0,.32,58);floorRim(27,0,.32,58);floorRim(0,-29,54,.32);floorRim(0,29,54,.32);
  // Continuous steel, bevels, perimeter fasteners and rim share one mesh/material.
  // Geometry is authored at +/-26, +/-28, then extended with the room bounds.
  function fence(a,b,team,height=5.1){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),ux=dx/len,uz=dz/len,yaw=-Math.atan2(dz,dx);
    const at=(u,y,inset=0)=>[a[0]+ux*u-uz*inset,y,a[1]+uz*u+ux*inset];
    metal.bevel(at(len/2,.53),[len,1.15,1.05],team,.14,yaw);
    trim.bevel(at(len/2,1.16),[len,.22,1.17],grey,.065,yaw);
    metal.tube([at(.1,1.18),at(.1,height-.6),at(.32,height-.22),at(.72,height),at(len-.72,height),at(len-.32,height-.22),at(len-.1,height-.6),at(len-.1,1.18)],.105,0x999789,8);
    // Fine crossed wire diamonds, clipped in panel coordinates.
    for(const direction of [-1,1])for(let k=-height;k<len+height;k+=.56){
      let lo=Math.max(.22,k-direction*(height-1.3)),hi=Math.min(len-.22,k);
      if(direction<0){lo=Math.max(.22,k);hi=Math.min(len-.22,k+(height-1.3));}
      if(hi<=lo)continue;
      const y1=1.3+direction*(k-lo),y2=1.3+direction*(k-hi);
      wire.tube([at(lo,y1),at(hi,y2)],.022,0x92948a,4);
    }
    for(const u of [.37,len-.37])trim.sphere(at(u,.52,.57),.10,0xb6ada0,4,6);
  }
  // Leave the centre clear for the working roller shutter beneath the marquee.
  for(const s of [-1,1])for(let i=0;i<3;i++)fence([s*(5.4+i*7.2),-29.8],[s*(5.4+(i+1)*7.2),-29.8],i===0?yellow:grey);
  for(const s of [-1,1])for(const [start,end] of [[-29,-20],[-20,-11],[11,20],[20,29]])fence([s*28,start],[s*28,end],s<0?red:blue,4.6);
  for(const [a,b] of [[-27,-6],[6,27]])for(let i=0;i<3;i++)fence([a+(b-a)*i/3,30.3],[a+(b-a)*(i+1)/3,30.3],a<0?red:blue,3.3);
  // Low foreground barrier has a central exit gap; it never masks the player.
  const glows=[];
  function lightBank(s,z,height,angle){
    const x=s*30.2;
    // Angled floodlight face is visible from the fixed elevated game camera.
    const at=(u,v,depth=0)=>[x+u,y0+v*.83+depth*.55,z-v*.55+depth*.83],y0=height;
    for(let column=0;column<4;column++)for(let row=0;row<3;row++){
      const u=(column-1.5)*1.4,v=(row-1)*1.5,p=at(u,v);
      metal.bevel(p,[1.28,1.24,.95],0x333a3d,.15,angle);
      const q=at(u,v,.58);bulbs.sphere(q,.37+rand()*.08,row%2?0xffedbb:0xfff4da,8,12,[1,.85,.5]);
      glows.push([q[0],q[1],q[2],2.7]);
    }
    metal.bevel([x,height-2.8,z+.7],[7.1,.48,2.4],yellow,.1);
    for(const offset of [-2.5,2.5])metal.tube([[x+offset,1,z+2],[x+offset,height+2.3,z+2]],.22,0x4f5658);
    metal.tube([[x-3.5,height-1.9,z+.8],[x+3.5,height-1.9,z+.8]],.16,0x96958a);
  }
  for(const s of [-1,1])for(const z of [-18,18])lightBank(s,z,z<0?14:12,s*.08);
  // Wooden crates and metal barrels, placed as in the reference perimeter.
  function crate(x,z,y=0,size=3.6,yaw=0){
    const cy=y+size/2;
    crateArt.box([x,cy,z],[size,size,size*.84],0xd1c5aa,yaw);
    const local=(u,v,w)=>[x+u*Math.cos(yaw)+w*Math.sin(yaw),cy+v,z-u*Math.sin(yaw)+w*Math.cos(yaw)];
    for(const v of [-size/2+.16,size/2-.16])for(const w of [-size*.42,size*.42])wood.bevel(local(0,v,w),[size+.12,.28,.22],0x8f7954,.05,yaw);
    for(const u of [-size/2+.16,size/2-.16])for(const w of [-size*.42,size*.42])wood.bevel(local(u,0,w),[.26,size,.24],0x8f7954,.05,yaw);
    for(const u of [-1,1])for(const v of [-1,1])trim.sphere(local(u*(size/2-.17),v*(size/2-.17),size*.42+.13),.06,0x3b3930,4,6);
    wood.tube([local(-size*.36,-size*.34,size*.42+.12),local(size*.36,size*.34,size*.42+.12)],.12,0x9e8056,5);
  }
  function barrel(x,z,team,y=0){
    metal.tube([[x,y+.15,z],[x,y+3.6,z]],1.15,team,14);
    for(const h of [.23,.65,3,3.55])metal.tube([[x,y+h-.07,z],[x,y+h+.07,z]],1.2,steel,14);
    metal.tube([[x,y+3.6,z],[x,y+3.66,z]],1.02,0x414749,14);
    trim.tube([[x+.45,y+3.67,z+.25],[x+.45,y+3.73,z+.25]],.18,0x92907a,8);
  }
  for(const s of [-1,1]){
    crate(s*22,-30.8,0,3.8,s*.12);crate(s*22.7,-31.2,3.8,3.2,-s*.05);crate(s*25.3,-33,0,3.1,s*.3);
    barrel(s*18.5,-32,s<0?red:blue);barrel(s*34,27,s<0?blue:red);
    crate(s*25,32.8,0,5,s*.12);crate(s*33,18,0,4.8,s*.18);crate(s*34,-26,0,4,s*.05);
    for(let j=0;j<3;j++)crate(s*(12+j*6),-43,0,4.8,s*.16+j*.11);
  }
  // Background catwalks, pipework and bundled cables create the enclosed hangar.
  metal.bevel([0,-2,-44],[89,3,19],0x24292b,.7);
  for(const s of [-1,1])metal.bevel([s*42,-2,0],[20,3,108],0x282b2d,.6);
  for(let i=0;i<48;i++)wood.bevel([-47+i*2,8,-37],[1.88,.55,5.8],i%3?0x786b54:0x8c7c61,.08);
  metal.tube([[-48,7.15,-34.5],[48,7.15,-34.5]],.4,0x424d4b,10);
  for(const x of [-35,-18,18,35])metal.tube([[x,0,-36],[x,7,-36]],.32,0x606659);
  for(const x of [-33,-14,14,33]){
    const points=Array.from({length:25},(_,i)=>{const a=i/24*Math.PI;return [x+Math.cos(a)*2.4,8-Math.sin(a)*3.8,-33.7];});metal.tube(points,.16,0x434b4b,6);
  }
  for(const s of [-1,1]){
    metal.tube([[s*38,-1,34],[s*38,4,27],[s*40,6,14],[s*40,7,-24],[s*37,12,-32]],.72,0x515b5b,12);
    metal.tube([[s*39,0,33],[s*39,4,24],[s*41,4,12],[s*41,5,-23],[s*39,10,-31]],.18,0x292e32,7);
    for(const z of [-22,-9,5,22])metal.bevel([s*40,5.8,z],[2,.55,1.1],0x6b6656,.08);
    for(const z of [-40,-22,10,37]){
      metal.bevel([s*47,8,z],[4,21,3],0x383d3e,.3);
      wood.bevel([s*45,7,z],[.5,18,1.1],0x785f3d,.1);
    }
  }
  // Rear warehouse wall and inset structural panels fill the dark backdrop.
  metal.bevel([0,9,-49],[103,25,1.8],0x343b42,.2);
  for(let i=0;i<8;i++){
    const x=-43.8+i*12.5;
    metal.bevel([x,8,-47.8],[11.9,17,.8],i%2?0x41454a:0x394147,.18);
    wood.bevel([x-5.5,9,-47.2],[.9,20,.7],0x8d714d,.1);
    for(let j=0;j<5;j++)metal.box([x,2+j*3,-47.3],[10.5,.13,.3],0x252e35);
    metal.tube([[x-4.5,1,-47],[x+4.5,17,-47]],.24,0x566063,6);
  }
  for(const x of [-32,-17,20,35]){
    metal.tube([[x,1,-40],[x,5,-40],[x+2,9,-42],[x+2,18,-43]],1.1,0x364246,14);
    for(const y of [3,15])metal.tube([[x+(y>10?2:0),y-.15,-40-(y>10?3:0)],[x+(y>10?2:0),y+.15,-40-(y>10?3:0)]],1.22,0x616864,14);
  }
  // A maintained indoor competition ring: no vegetation along the floor,
  // fences, entrance or machinery. The perimeter remains industrial scenery.
  const metalUV=[.015,.515,.485,.985],woodUV=[.515,.515,.985,.985];
  metal.install(t,'arena-bevelled-steel-and-goals',materials,{},metalUV);trim.install(t,'arena-trim-and-fasteners',materials,{},metalUV);wire.install(t,'arena-chain-link-net');wood.install(t,'arena-timber-and-catwalk',materials,{},woodUV);crateArt.install(t,'arena-painted-crate-surfaces',materials,{},woodUV);bulbs.install(t,'arena-warm-floodlights');
  // One additive batch for all soft lamp haloes. No real-time point lights.
  const p=[],uv=[];
  for(const [x,y,z,r] of glows)for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){p.push(x+a*r,y+b*r*.588,z-b*r*.809+.2);uv.push((a+1)/2,(b+1)/2);}
  const haloGeo=new BufferGeometry();haloGeo.setAttribute('position',new Attribute(new Float32Array(p),3));haloGeo.setAttribute('uv',new Attribute(new Float32Array(uv),2));
  const haloMat=new ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:2,toneMapped:false,fog:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;void main(){float d=length(st-.5)*2.;float a=pow(max(0.,1.-d),2.)*.66;gl_FragColor=vec4(1.,.31,.045,a);}'});
  own(t,haloGeo,haloMat,'arena-lamp-haloes');
  // Floor range lighting is evaluated in the ground material above, so its
  // falloff follows world positions and never paints over characters or HUD.
  const bgGeo=new PlaneGeometry(400,400);bgGeo.rotateX(-Math.PI/2);const bgMat=new Material({color:0x25272c,fog:false,toneMapped:false});
  const bg=own(t,bgGeo,bgMat,'arena-dark-hangar');bg.position.y=-4;
  buildDeathpitProps(t,materials);
  t.arenaScene={materials,layout:arenaLayout};
}
