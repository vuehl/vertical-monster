import {I as Group,K as Mesh,H as InstancedMesh,y as BufferGeometry,v as Attribute} from '../vendor/three-DmSYIDKK.js';
import {lcdMaterial} from './cyber-pc-materials.js';

const TAU=Math.PI*2;
function sweptBlade(){
  const outline=[[.2,-.18],[.49,-.32],[.86,-.29],[1,-.05],[.94,.17],[.64,.28],[.3,.22]],points=[],indices=[];
  for(const y of [-.022,.022])for(const [r,a] of outline)points.push(Math.cos(a)*r,y,Math.sin(a)*r);
  const n=outline.length;
  for(let i=1;i<n-1;i++){indices.push(0,i+1,i,n,n+i,n+i+1);}
  for(let i=0;i<n;i++){const j=(i+1)%n;indices.push(i,j,n+i,j,n+j,n+i);}
  const g=new BufferGeometry();g.setAttribute('position',new Attribute(new Float32Array(points),3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function bezier(a,b,c,d,count=36){
  return Array.from({length:count+1},(_,i)=>{const u=i/count,v=1-u;return a.map((p,k)=>v*v*v*p+3*v*v*u*b[k]+3*v*u*u*c[k]+u*u*u*d[k]);});
}
export function buildCyberProps(b){
  const {t,own,geo,m,add,box,cyl,mesh,pipe,label,clock}=b,root=t.group;
  const fans=[],tubePaths=[],reservoirs=[];
  const screw=(x,y,z,front=false)=>{
    add(geo.cylinder,m.chrome,x,y,z,.42,.18,.42,front?Math.PI/2:0);
    box(m.black,x,y+(front?0:.11),z+(front?.11:0),.42,front?.08:.025,front?.025:.08);
  };
  // The chassis is a deep shell, not a wall painted behind the floor.
  box(m.black,0,-16,-2,126,5,146);
  box(m.metal,0,7,-55,118,52,2.5);
  for(const x of [-58,58]){
    box(m.chrome,x,6,-46,2.3,54,7);
    box(m.dark,x,28,-13,3.1,2.4,90);
    box(m.metal,x,-11,-2,4.2,2.7,130);
    box(m.rgb,x,24,-12,.22,.25,82);
    for(let i=0;i<20;i++)box(m.dark,x*.92,-13,-58+i*6,8,.4,1.9);
  }
  box(m.dark,0,28,-55,118,3.5,5);
  box(m.rgb,0,26.1,-52.3,112,.24,.25);
  for(let x=-50;x<=50;x+=5.5){
    for(let y=-8;y<25;y+=4.3)box(m.black,x,y,-53.6,2.5,2.6,.16);
    box(m.blue,x,27,-52.5,2,.28,.3);
  }
  // Thin tracks on a second PCB, a full storey below the GPU platform.
  for(let i=0;i<18;i++){
    const x=-54+i*6.3;
    box(m.trace,x,-13.35,0,.12,.05,113-i%4*7);
    box(m.trace,0,-13.34,-52+i*6.4,110,.04,.13);
  }
  for(const x of [-48,48])for(const z of [-41,8,39]){
    box(m.metal,x,-11.1,z,12,4,15);
    for(let i=0;i<9;i++)box(m.chrome,x-5+i*1.2,-7.4,z,.5,4,14);
    box(m.rgb,x,-5.3,z,10,.14,.24);
  }
  const blade=own(sweptBlade()),xf=new Group();
  function fan(x,y,z,r,phase=0,flat=false){
    if(!flat){
      box(m.metal,x,y,z-1.2,r*2.32,r*2.32,2.7);
      for(const dx of [-1,1])for(const dy of [-1,1])screw(x+dx*r*.98,y+dy*r*.98,z+.23,true);
    }
    const assembly=new Group();assembly.name='cyber/ARGB-fan';assembly.position.set(x,y,z+.5);assembly.rotation.x=flat?0:Math.PI/2+.12;root.add(assembly);
    const part=(geometry,mat,sx,sy,sz,dy=0)=>{const o=new Mesh(geometry,mat);o.scale.set(sx,sy,sz);o.position.y=dy;assembly.add(o);return o;};
    part(geo.ring,m.chrome,r*1.08,10,r*1.08,-.55);
    part(geo.ring,m.rgb,r,3.2,r,.04);
    part(geo.ring,m.rgbThin,r*.82,.65,r*.82,.18);
    part(geo.ring,m.black,r*1.035,2.1,r*1.035,.17);
    const rotor=new Group();rotor.name='cyber/fan-rotor';rotor.position.y=-.08;rotor.rotation.y=phase;assembly.add(rotor);
    const blades=new InstancedMesh(blade,m.blades,9);
    for(let i=0;i<9;i++){
      xf.position.set(0,0,0);xf.scale.set(r*.89,r,r*.89);xf.rotation.set(0,i*TAU/9,0);xf.updateMatrix();blades.setMatrixAt(i,xf.matrix);
    }
    blades.instanceMatrix.needsUpdate=true;rotor.add(blades);
    const hub=new Mesh(geo.cylinder,m.metal);hub.scale.set(r*.23,.65,r*.23);hub.position.y=.35;rotor.add(hub);
    const cap=new Mesh(geo.ring,m.rgbThin);cap.scale.set(r*.205,1.2,r*.205);cap.position.y=.7;rotor.add(cap);
    const dash=new Mesh(geo.bevel,m.chrome);dash.scale.set(r*.22,.06,r*.045);dash.position.y=.76;rotor.add(dash);
    fans.push({rotor,phase,speed:1.55+phase*.12});
    if(!flat){
      add(geo.plane,m.glowBlue,x,y,z+2.1,r*2.9,r*2.9,1);
      for(const s of [-1,1])box(m.rgbThin,x+s*r*1.08,y,z+.35,.13,r*1.65,.12);
    }
  }
  fan(-22,2.3,-38.5,9.7,0);fan(0,2.3,-39.5,9.7,1.6);fan(22,2.3,-38.5,9.7,3.3);
  // A front intake below the card and an offset vent give the case multiple levels.
  fan(-39,-9,30,8.6,2.1,true);fan(38,-9,30,8.6,4.1,true);
  // A water-block display faces the player just beyond the north combat edge.
  box(m.black,0,1.9,-32,13,6,6.2);
  box(m.chrome,0,2.1,-31.7,11.8,5.3,5.8);
  box(m.metal,0,2.2,-31.2,11.4,4.9,5.9);
  box(m.rgbThin,0,4.8,-31.2,10.6,.15,5.3);
  const screen=mesh(geo.plane,lcdMaterial(own,clock),0,2.6,-28.21,7.7,3.9,1);
  screen.name='cyber/pump-live-display';
  label('NEXUS','LIQUID ENGINE / 48 V',0,5.1,-31.1,8.5,2,-Math.PI/2);
  for(const x of [-5,5]){box(m.rgb,x,2.4,-28.16,.15,3.6,.12);for(const y of [.5,4])screw(x,y,-28.1,true);}
  // Brushed DIMM heat spreaders, with continuous RGB diffusers and tiny status LEDs.
  for(let i=0;i<4;i++){
    const x=30.9+i*3.25,z=-6+i*.3,h=12+(i%2)*1.7;
    box(m.black,x,-1,z,2.6,2,28);
    box(m.metal,x,h/2-1,z,1.5,h,25);
    box(m.chrome,x-.83,h*.53,z,.16,h*.66,23);
    box(m.rgb,x,h-1,z,1.7,.45,24.6);
    for(let j=0;j<8;j++){
      box(m.dark,x-.95,h*.4,z-10+j*3,.28,h*.4,1.8);
      box(m.gold,x-.9,-.2,z-10+j*3,.15,1.2,1.1);
    }
    for(const dz of [-13,13])box(m.chrome,x,.0,z+dz,2.4,2.3,1.1);
  }
  // Two high memory banks behind the board catch light over the rear edge.
  for(const x of [-17,17]){
    box(m.dark,x,1.8,-31.9,14,5,3.6);box(m.chrome,x,2.9,-32,13,.5,3.8);
    box(m.rgb,x,4,-31.8,13,.35,2.8);
    for(let i=0;i<7;i++){box(m.black,x-5.8+i*1.9,1.7,-29.9,1.25,2.7,.3);box(m.gold,x-5.8+i*1.9,-.2,-30,1,1,.2);}
  }
  function reservoir(x,z,h){
    const bottom=-3.5,r=3.4;
    cyl(m.black,x,bottom-.7,z,r*1.25,1.9);
    cyl(m.chrome,x,bottom+.2,z,r*1.04,.6);
    cyl(m.rgb,x,bottom+.7,z,r*.96,.27);
    cyl(m.black,x,bottom+h,z,r*1.2,1.5);
    cyl(m.chrome,x,bottom+h+.85,z,r*1.04,.24);
    cyl(m.rgb,x,bottom+h-.8,z,r,.3);
    mesh(geo.cylinder,m.glass,x,bottom+h/2,z,r,h-1.4,r);
    mesh(geo.cylinder,m.fluid,x,bottom+h/2-.4,z,r*.78,h-2.3,r*.78);
    const spiral=Array.from({length:121},(_,i)=>{const u=i/120,a=u*TAU*3.3;return [x+Math.cos(a)*r*.52,bottom+1.2+u*(h-3),z+Math.sin(a)*r*.52];});
    pipe(spiral,.1,m.rgbThin);
    for(const side of [-1,1])box(m.chrome,x+side*r*1.09,bottom+h/2,z,.25,h+1,.3);
    for(let k=0;k<9;k++)box(m.ice,x+r*.4,bottom+2+k*(h-4)/9,z+r*.96,.58,.06,.07);
    label('FLOW','ACTIVE COOLANT',x,bottom+h+1,z,5,1.2,-Math.PI/2);
    reservoirs.push({x,z,bottom:bottom+1.3,height:h-3,radius:r*.65});
  }
  reservoir(-34,-12,20);reservoir(37,-30,17);
  function coolant(segments,r=.9){
    const points=segments.flatMap((p,i)=>bezier(...p).slice(i?1:0));tubePaths.push(points);
    pipe(points,r*.58,m.fluid);pipe(points,r,m.glass);
    for(const at of [0,points.length-1]){
      const p=points[at],q=points[at===0?1:at-1],axis=p.map((n,k)=>n-q[k]);
      b.rod(m.chrome,p[0],p[1],p[2],p[0]+axis[0]*2.2,p[1]+axis[1]*2.2,p[2]+axis[2]*2.2,r*1.25);
    }
  }
  coolant([
    [[-34,15,-12],[-34,19,-17],[-28,13,-28],[-21,9,-31]],
    [[-21,9,-31],[-14,6,-33],[-10,7,-31],[-5.9,3,-32]]
  ],1.03);
  coolant([
    [[5.9,3,-32],[11,7,-33],[24,6,-30],[30,10,-29]],
    [[30,10,-29],[35,14,-29],[37,14,-31],[37,12.4,-30]]
  ],1.0);
  coolant([
    [[-34,-2,-12],[-36,-4,3],[-32,2,19],[-32,7,26]],
    [[-32,7,26],[-32,9,35],[-24,2,36],[-19,-4,32]]
  ],1.13);
  coolant([
    [[37,-2,-30],[44,-3,-17],[46,8,7],[36,6,18]],
    [[36,6,18],[34,4,25],[27,-3,32],[20,-4,32]]
  ],.98);
  // Thick braided power looms and milled couplings, with luminous cable combs.
  for(let lane=0;lane<5;lane++){
    const points=bezier([30+lane*.72,0,17],[46+lane*.72,2,18],[49+lane*.72,-6,37],[30+lane*.72,-11,54],52);
    pipe(points,.31,m.black);if(lane===0||lane===4)pipe(points,.12,m.rgbThin);
  }
  for(let i=0;i<6;i++)box(m.chrome,34+i*1.4,-.1-i*.8,24+i*3.3,4.5,.4,.75,.35);
  box(m.metal,32,1.3,18,7,5,9);label('12VHPWR','POWER LINK',32,4,18,6.1,1.9,-Math.PI/2);
  for(let i=0;i<5;i++)box(m.gold,29.7+i*1.05,1,13.4,.5,1.2,.35);
  // Capacitors, coils, small switches and service details establish the tiny scale.
  for(const [x,z,r,h] of [[-30,-24,1.8,6],[-32,4,2.5,7],[-30,16,2,4],[32,25,2.5,6],[-41,-29,2.2,7]]){
    cyl(m.black,x,h/2-3,z,r,h);cyl(m.chrome,x,h-2.9,z,r*.92,.19);
    box(m.dark,x,h-2.78,z,r*1.4,.05,.12);box(m.dark,x,h-2.78,z,.12,.05,r*1.4);
    box(m.rgbThin,x-r*.8,h*.5-3,z+r*.6,.13,h*.7,.15);
  }
  for(const side of [-1,1])for(let i=0;i<5;i++){
    const x=side*(44+i%2*5),z=-30+i*13;
    box(m.dark,x,-10,z,5.5,3,7.5);
    for(let k=0;k<5;k++)for(const s of [-1,1])box(m.chrome,x+s*3,-11,z-2.7+k*1.3,.75,.3,.5);
    box(m.rgbThin,x,-8.4,z,3.8,.13,.3);
  }
  for(const z of [8,23]){
    const points=Array.from({length:100},(_,i)=>{const u=i/99,a=u*TAU*5;return [-39+Math.cos(a)*2.6,-6+Math.sin(a)*2.6,z+u*9];});
    pipe(points,.24,m.gold);
  }
  // A tiny service robot patrols the back rim; mechanics remain decorative.
  const robot=new Group();robot.name='cyber/service-robot';robot.position.set(-12,0,-31);root.add(robot);
  const part=(g,mat,x,y,z,sx,sy,sz)=>{const o=new Mesh(g,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);robot.add(o);return o;};
  part(geo.bevel,m.chrome,0,1.1,0,2.8,1.5,2.1);part(geo.bevel,m.black,0,1.3,1.05,2.3,.75,.12);
  for(const x of [-.55,.55])part(geo.bevel,m.rgbThin,x,1.4,1.15,.35,.18,.1);
  for(const x of [-1.35,1.35])for(const z of [-.63,.63])part(geo.cylinder,m.black,x,.35,z,.32,.8,.32);
  part(geo.cylinder,m.chrome,0,2.2,0,.08,.9,.08);part(geo.sphere,m.ice,0,2.7,0,.2,.2,.2);
  return {fans,tubePaths,reservoirs,robot,screen};
}
