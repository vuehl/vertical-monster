// Cartoon fight-club scenery built from the existing arena materials. No new
// raster artwork. Animation is driven by game time, with no timers or listeners.
import {I as Group,K as Mesh,y as BufferGeometry,v as Attribute,ct as ShaderMaterial} from '../vendor/three-DmSYIDKK.js';
import {ArenaBatch} from './arena-mesh.js';
import {buildCyberpunkProps,setCyberpunkTime} from './cyberpunk-props.js';
const TAU=Math.PI*2,metalUV=[.015,.515,.485,.985];
const steel=0x84928d,dark=0x333f42,red=0xb45443,cream=0xd8ccb0,gold=0xc39c57;
const strokeFont={
  F:[[[0,0],[0,1],[.65,1]],[[0,.52],[.5,.52]]],
  I:[[[.05,1],[.65,1]],[[.35,1],[.35,0]],[[.05,0],[.65,0]]],
  G:[[[.65,.85],[.5,1],[.15,1],[0,.8],[0,.2],[.15,0],[.65,0],[.65,.45],[.35,.45]]],
  H:[[[0,0],[0,1]],[[.65,0],[.65,1]],[[0,.5],[.65,.5]]],
  T:[[[0,1],[.7,1]],[[.35,1],[.35,0]]],
  1:[[[.08,.75],[.35,1],[.35,0]],[[.05,0],[.65,0]]],
  3:[[[0,1],[.5,1],[.65,.8],[.5,.52],[.24,.52]],[[.5,.52],[.68,.28],[.5,0],[0,0]]],
};
function lettering(batch,text,x,y,z,size,color){
  for(const ch of text){
    if(ch===' '){x+=size*.45;continue;}
    for(const stroke of strokeFont[ch])batch.tube(stroke.map(([a,b])=>[x+a*size,y+b*size,z]),size*.075,color,7);
    x+=size*.98;
  }
}
// Stable frames for strokes in the sign's face plane. A fixed depth axis avoids
// the seam/twist that a generic 3D tube can show at vertical letter strokes.
function faceStroke(batch,points,radius,hex,sides=9){
  const first=points[0],last=points.at(-1),closed=Math.hypot(first[0]-last[0],first[1]-last[1])<1e-6;
  const path=closed?points.slice(0,-1):points,n=path.length;
  const rings=path.map((p,i)=>{
    const a=path[closed?(i+n-1)%n:Math.max(0,i-1)],b=path[closed?(i+1)%n:Math.min(n-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)||1;
    return Array.from({length:sides},(_,j)=>{const angle=j*TAU/sides,q=Math.cos(angle)*radius;return [p[0]+dy/length*q,p[1]-dx/length*q,p[2]+Math.sin(angle)*radius];});
  });
  for(let i=0;i<(closed?n:n-1);i++)for(let j=0;j<sides;j++)batch.quad(rings[i][j],rings[i][(j+1)%sides],rings[(i+1)%n][(j+1)%sides],rings[(i+1)%n][j],hex);
  if(!closed)for(let j=0;j<sides;j++){batch.tri(path[0],rings[0][(j+1)%sides],rings[0][j],hex);batch.tri(path[n-1],rings[n-1][j],rings[n-1][(j+1)%sides],hex);}
}
function ring(batch,center,radius,tube,hex,n=28){
  faceStroke(batch,Array.from({length:n+1},(_,i)=>[center[0]+Math.cos(i*TAU/n)*radius,center[1]+Math.sin(i*TAU/n)*radius,center[2]]),tube,hex,8);
}
function chain(batch,x,top,z,length,scale=1){
  const n=Math.max(1,Math.floor(length/(.48*scale)));
  for(let i=0;i<n;i++){
    const cy=top-i*.48*scale,odd=i%2;
    const p=Array.from({length:13},(_,j)=>{const a=j*TAU/12;return [x+(odd?Math.cos(a)*.07:Math.cos(a)*.22)*scale,cy+Math.sin(a)*.32*scale,z+(odd?Math.cos(a)*.22:Math.cos(a)*.07)*scale];});
    batch.tube(p,.045*scale,steel,5);
  }
}
function skull(batch,x,y,z,s=1){
  batch.sphere([x,y+.15*s,z],s,cream,7,12,[.85,1,.45]);
  for(const dx of [-.34,.34])batch.sphere([x+dx*s,y+.2*s,z+.42*s],.28*s,0x263337,5,8,[1,.92,.25]);
  batch.tri([x,y-.04*s,z+.47*s],[x-.14*s,y-.36*s,z+.46*s],[x+.14*s,y-.36*s,z+.46*s],0x263337);
  for(let i=0;i<4;i++)batch.bevel([x+(i-1.5)*.24*s,y-.72*s,z+.15*s],[.2*s,.38*s,.46*s],cream,.06*s);
}
function glove(batch,x,y,z,s=1,color=red){
  batch.sphere([x,y,z],s,color,8,12,[1,.95,.7]);
  batch.sphere([x+s*.72,y-s*.45,z+s*.16],s*.45,color,6,10,[.7,1.15,.95]);
  batch.bevel([x-s*.08,y-s*1.02,z],[s*1.15,s*.55,s*.95],0xbfb8a4,s*.13);
  for(let i=0;i<3;i++)batch.tube([[x-s*.5,y+s*(.35-i*.18),z+s*.62],[x+s*.2,y+s*(.35-i*.18),z+s*.67]],s*.035,0xcf8970,5);
}

export function buildDeathpitProps(t,materials=null){
  const structure=new ArenaBatch(),details=new ArenaBatch();
  const state=t.deathpit={time:0,rotors:[],bags:[],gates:[],pistons:[],beacons:[],steam:[],marquee:null,movingCount:0};
  const install=(batch,name,parent=t.group,map=materials)=>batch.install({group:parent,deskOwned:t.deskOwned},name,map,{},map?metalUV:null);
  const pivot=(name,x,y,z)=>{const g=new Group();g.name=name;g.position.set(x,y,z);t.group.add(g);return g;};

  // A layered mechanical marquee: an oversized tilted round badge overlaps a
  // boxing automaton and a little hanging tag, echoing the old sign silhouette.
  // Every surface is native geometry with the existing painted-metal material.
  {
    for(const x of [-11.6,11.6])structure.bevel([x,11,-33.5],[.85,21,1.2],steel,.12);
    structure.tube([[-12,20,-33.5],[-9,23,-33.5],[11.6,21,-33.5]],.23,dark,8);
    chain(details,-9,23,-33.3,3,.9);chain(details,10.5,21.1,-33.3,2,.9);
    const board=pivot('deathpit-mechanical-marquee',5.1,14,-32.65),panel=new ArenaBatch();
    board.rotation.z=-.035;
    panel.bevel([0,0,0],[17.2,10.3,1.1],dark,.45);
    panel.bevel([0,0,.63],[16.6,9.7,.28],0xa8734e,.25);
    panel.bevel([0,0,.85],[15.8,8.9,.24],0x415358,.2);
    panel.bevel([0,1.55,1.05],[14.8,4.6,.18],0x263c41,.2);
    // Boxing ropes, side sprockets and feet make the moving scene read as a toy
    // bout housed in an old mechanical fairground sign.
    for(const y of [.1,1,2])panel.tube([[-6.7,y,1.25],[6.7,y,1.25]],.045,0x9d987f,6);
    for(const x of [-7.1,7.1]){
      panel.bevel([x,1.2,1.3],[.35,4,.35],red,.08);
      ring(panel,[x,1.1,1.65],.62,.15,gold,16);
    }
    for(const x of [-7.75,7.75])for(const y of [-4.2,4.2])panel.sphere([x,y,1.08],.19,cream,5,8);
    for(const x of [-5,0,5]){
      panel.bevel([x,-2.75,1.08],[4.3,2.6,.3],0x987653,.16);
      panel.bevel([x,-2.75,1.28],[3.92,2.24,.16],0x2d4145,.12);
    }
    skull(panel,-5,-2.6,1.53,.8);
    lettering(panel,'13',-1.05,-3.42,1.53,1.45,cream);
    panel.tube([[5,-2,1.6],[5,-3,1.6]],[.32,.73],gold,14);
    panel.tube([[4.2,-3.15,1.6],[5.8,-3.15,1.6]],.12,cream,8);
    panel.sphere([5,-3.38,1.6],.18,gold,5,8);
    const stage=new Group();stage.position.set(0,1.6,1.65);board.add(stage);
    const fists=[];
    for(const s of [-1,1]){
      const arm=new Group();arm.name='deathpit-sign-boxing-glove';arm.position.x=s*3.3;stage.add(arm);
      const art=new ArenaBatch();glove(art,0,0,0,1.55,s<0?0xc46650:0x63909e);
      arm.rotation.z=s*Math.PI/2;install(art,'deathpit-marquee-glove',arm);fists.push(arm);
      panel.tube([[s*6.5,1.6,1.55],[s*4.6,1.6,1.55]],.17,steel,8);
    }
    install(panel,'deathpit-marquee-automaton-case',board);
    const impact=new Group();impact.name='deathpit-marquee-impact';impact.position.z=.15;stage.add(impact);
    const flash=new ArenaBatch(false);
    const points=Array.from({length:16},(_,i)=>{const a=i*TAU/16,r=i%2?.65:1.65;return [Math.cos(a)*r,Math.sin(a)*r,0];});
    for(let i=0;i<16;i++)flash.tri([0,0,0],points[i],points[(i+1)%16],0xe5bb69);
    install(flash,'deathpit-marquee-impact-star',impact,null);

    const badge=pivot('deathpit-round-ko-badge',-7,16.2,-30.4),enamel=new ArenaBatch();
    badge.rotation.z=.13;
    enamel.tube([[0,0,-.55],[0,0,.25]],5.9,dark,48);
    enamel.tube([[0,0,.28],[0,0,.6]],5.53,0x94617e,48);
    enamel.tube([[0,0,.63],[0,0,.8]],5.05,0x653d5d,48);
    ring(enamel,[0,0,.81],4.76,.11,0xdd9a73,48);
    ring(enamel,[0,0,.5],5.58,.17,gold,48);
    // Rounded, raised K.O. lettering instead of the previous block-pixel font.
    const glyphs=new ArenaBatch(),k=[[[-3.05,-1.7],[-3.05,2.05]],[[-.7,2.05],[-3.05,-.1],[-.6,-1.7]]];
    const oval=Array.from({length:29},(_,i)=>{const a=i*TAU/28;return [1.65+Math.cos(a)*1.37,.15+Math.sin(a)*1.87];});
    for(const [z,r,color,dy] of [[.9,.56,0x744b43,-.16],[1.12,.38,0xf0d7b9,0]]){
      for(const path of [...k,oval])faceStroke(glyphs,path.map(([x,y])=>[x,y+dy,z]),r,color,10);
      for(const x of [-.2,3.85])glyphs.sphere([x,-1.75+dy,z],r*.8,color,6,9);
    }
    enamel.bevel([0,-3.3,.95],[5.6,.22,.18],0x7e4943,.07);
    for(const x of [-2.3,0,2.3])enamel.sphere([x,-3.8,1],.18,gold,5,8);
    // A crown of small bent metal fins retains the irregular, hand-built outline.
    for(let j=0;j<9;j++){
      const a=.18+j*Math.PI/10;
      enamel.tube([[Math.cos(a)*5.8,Math.sin(a)*5.8,0],[Math.cos(a)*6.35,Math.sin(a)*6.35,-.12]],.09,steel,6);
    }
    install(enamel,'deathpit-raised-ko-lettering',badge);
    install(glyphs,'deathpit-cream-ko-letters',badge,null);
    const lamps=Array.from({length:3},()=>new ArenaBatch(false));
    for(let i=0;i<42;i++){
      const a=i*TAU/42,x=Math.cos(a)*5.78,y=Math.sin(a)*5.78;
      lamps[i%3].sphere([x,y,.75],.21,0xffe1a7,6,9);
    }
    const bulbMaterials=lamps.map((batch,i)=>install(batch,'deathpit-sign-warm-bulbs-'+i,badge,null).material);
    const tag=pivot('deathpit-hanging-fight-tag',5.7,9.1,-30.4),tagArt=new ArenaBatch();
    chain(tagArt,-3.8,0,0,1.2,.7);chain(tagArt,3.8,0,0,1.2,.7);
    tagArt.bevel([0,-1.7,0],[10.2,2.1,.45],dark,.25);
    tagArt.bevel([0,-1.7,.28],[9.8,1.7,.15],0x9a5145,.2);
    lettering(tagArt,'FIGHT',-2.65,-2.25,.48,1.1,cream);
    for(const x of [-4.4,4.4])tagArt.sphere([x,-1.7,.5],.15,gold,5,8);
    install(tagArt,'deathpit-fight-tag',tag);
    state.marquee={fists,impact,tag,bulbMaterials};
  }

  // Two holding cages replace the sports goal mouths. Their grilles move slowly
  // outside the unchanged collision area; they do not open or close game exits.
  for(const s of [-1,1]){
    const team=s<0?red:0x4f7b96,x=s*30.2;
    structure.bevel([x,.3,0],[5.4,.9,20.2],0x475455,.2);
    structure.bevel([s*33.2,4.7,0],[.9,9,19.5],0x263237,.25);
    structure.bevel([x,10.1,0],[3,1.35,20.3],team,.28);
    for(const z of [-9.5,9.5]){
      structure.bevel([x,5.2,z],[1.5,10.5,1.6],dark,.2);
      structure.bevel([s*29.3,3.8,z],[.7,6.2,1.1],team,.25);
      for(const h of [2,4,6])details.bevel([s*28.9,h,z],[.12,.2,1.3],cream,.035);
    }
    for(const z of [-7.7,7.7])structure.tube([[s*31.4,.5,z],[s*31.4,10.5,z]],.24,steel,8);
    const gate=pivot('deathpit-moving-cage-'+s,s*30,1,0),bars=new ArenaBatch();
    for(let z=-8.3;z<=8.3;z+=1.15)bars.tube([[0,0,z],[0,7.8,z]],.115,0x829086,7);
    for(const y of [.2,4.1,7.7])bars.bevel([0,y,0],[.38,.33,17.3],steel,.08);
    install(bars,'deathpit-cage-grille',gate);state.gates.push({node:gate,phase:s<0?0:2.7,base:1});
    // Three ropes retain boxing-ring visual language along the solid wings.
    for(const zsign of [-1,1])for(const h of [1.8,2.8,3.8])structure.tube([[s*28.5,h,zsign*11],[s*28.5,h-.15,zsign*15],[s*28.5,h,zsign*19]],.08,team,6);
    for(const zsign of [-1,1]){
      structure.bevel([s*28.7,2,zsign*12.2],[.8,4.1,.9],team,.15);
      for(const yy of [1,2.5,4])details.box([s*28.22,yy,zsign*12.2],[.1,.25,.86],cream);
    }
  }

  // Oversized exhaust fans, protected by ring cages and mounted to the rear wall.
  for(const [x,phase] of [[-20,0],[20,1.6]]){
    const y=11.3,z=-32.4;
    structure.bevel([x,y,z-1],[9.1,9.1,1.8],dark,.65);
    ring(structure,[x,y,z+.1],4,.42,gold,32);ring(structure,[x,y,z+.28],3.55,.15,steel,32);
    const rotor=pivot('deathpit-fan-rotor',x,y,z+.1),blade=new ArenaBatch();
    for(let i=0;i<5;i++){
      const a=i*TAU/5,at=(r,b,d)=>[Math.cos(a+b)*r,Math.sin(a+b)*r,d];
      blade.quad(at(.65,-.12,.15),at(3.28,-.06,0),at(3.16,.48,.22),at(.9,.42,.45),0x809690);
      blade.quad(at(.65,-.12,.15),at(.9,.42,.45),at(.9,.42,.2),at(.65,-.12,-.1),0x4d6668);
    }
    blade.sphere([0,0,.35],.68,0xb9aa87,7,12,[1,1,.7]);install(blade,'deathpit-fan-blades',rotor);
    state.rotors.push({node:rotor,speed:x<0?1.45:-1.7,phase});
    for(const a of [0,Math.PI/4,Math.PI/2,Math.PI*.75])structure.tube([[x-Math.cos(a)*3.7,y-Math.sin(a)*3.7,z+.8],[x+Math.cos(a)*3.7,y+Math.sin(a)*3.7,z+.8]],.055,dark,6);
  }

  // Two chained heavy bags. The whole chain and bag rotate around the overhead
  // hanger, so the attachment stays fixed while the leather body swings.
  for(const [s,z,phase] of [[-1,-12,0],[1,12,1.8]]){
    const x=s*33;
    structure.bevel([x,6.5,z-2.4],[1.2,13,1.2],dark,.15);
    structure.bevel([x,13,z-.6],[1.25,.65,5.2],steel,.12);
    const node=pivot('deathpit-swinging-bag',x,12.8,z),bag=new ArenaBatch();
    chain(bag,0,-.2,0,3.4,1.15);
    bag.tube([[0,-3.5,0],[0,-7.8,0]],[1.05,1.08],s<0?0xa85d4c:0x6c7c77,16);
    bag.sphere([0,-3.5,0],1.05,s<0?0xa85d4c:0x6c7c77,6,12,[1,.5,1]);
    bag.sphere([0,-7.8,0],1.08,s<0?0xa85d4c:0x6c7c77,6,12,[1,.52,1]);
    for(const h of [-4.2,-6.9])bag.tube([[0,h-.16,0],[0,h+.16,0]],1.1,0xc6b89c,16);
    for(let j=0;j<9;j++)bag.tube([[-.13,-4.5-j*.21,1.04],[.13,-4.65-j*.21,1.04]],.035,cream,5);
    install(bag,'deathpit-padded-heavy-bag',node);state.bags.push({node,phase});
  }

  // A wind-up punching machine: exposed crank drives a short reciprocating fist.
  {
    const s=1,x=34,z=-18;
    structure.bevel([x,1.8,z],[4.3,3.6,5.6],dark,.4);
    structure.bevel([x,4.4,z],[3.5,2.2,4.6],0xb19359,.35);
    for(const dz of [-1.2,1.2])structure.tube([[x-2,4.7,z+dz],[x+.8,4.7,z+dz]],.25,steel,10);
    const node=pivot('deathpit-piston-fist',x-1.4,4.7,z),fist=new ArenaBatch();
    fist.tube([[.2,0,0],[-2.4,0,0]],.4,0xc4c3a9,10);
    glove(fist,-2.4,.1,0,1.35,red);
    install(fist,'deathpit-boxing-machine-fist',node);state.pistons.push({node,base:x-1.4,phase:1.2});
    const rotor=pivot('deathpit-punch-crank',x,4.7,z+2.5),crank=new ArenaBatch();
    ring(crank,[0,0,0],1.45,.22,red,24);crank.tube([[-1.45,0,0],[1.45,0,0]],.15,gold,6);crank.sphere([.6,.6,.2],.24,cream,5,8);
    install(crank,'deathpit-crank-wheel',rotor);state.rotors.push({node:rotor,speed:2,phase:1.2});
  }

  // An enclosed grinder gives the back-of-house area a dangerous, busy silhouette.
  {
    const x=-33,z=20,y=4.7;
    structure.bevel([x,2.2,z],[5,4.2,4.2],dark,.4);
    structure.bevel([x,y,z-1],[6.5,6.5,1.5],0x696c5b,.4);
    const rotor=pivot('deathpit-caged-grinder',x,y,z),gear=new ArenaBatch();
    ring(gear,[0,0,0],2,.42,0x999b84,32);
    for(let j=0;j<16;j++){
      const a=j*TAU/16,at=(r,d)=>[Math.cos(a+d)*r,Math.sin(a+d)*r,.08];
      gear.quad(at(2,-.08),at(2.65,-.055),at(2.56,.1),at(2,.14),0xb5b195);
    }
    for(const a of [0,Math.PI/3,Math.PI*2/3])gear.tube([[-1.8*Math.cos(a),-1.8*Math.sin(a),0],[1.8*Math.cos(a),1.8*Math.sin(a),0]],.15,steel,6);
    install(gear,'deathpit-grinder-wheel',rotor);state.rotors.push({node:rotor,speed:-1.8,phase:.4});
    for(const dx of [-2.5,-1.3,0,1.3,2.5])structure.tube([[x+dx,y-2.7,z+.7],[x+dx,y+2.7,z+.7]],.08,dark,6);
    skull(details,x,y-3.25,z+2.18,.6);
  }

  // A pair of brass round bells on the rear structure, gently rocking clappers.
  for(const x of [-10,10]){
    structure.tube([[x,19,-35],[x,21,-35],[x+1,22,-35]],.18,steel,7);
    const bell=pivot('deathpit-round-bell',x,19,-35),bellArt=new ArenaBatch();
    bellArt.tube([[0,0,0],[0,-1.25,0]],[.42,1.0],gold,14);
    bellArt.tube([[0,-1.3,0],[0,-1.48,0]],1.1,0xbba46f,14);
    bellArt.sphere([0,-1.55,0],.24,dark,5,8);
    install(bellArt,'deathpit-brass-bell',bell);state.bags.push({node:bell,phase:x*.2,small:true});
  }

  // Barbed wire and cartoon skull warning plaques stay beyond the walk limits.
  for(const s of [-1,1]){
    const x=s*27.9;
    for(const [a,b] of [[-28,-21],[21,28]]){
      const p=Array.from({length:49},(_,i)=>{const z=a+(b-a)*i/48;return [x+Math.cos(i*TAU/8)*.35,5+Math.sin(i*TAU/8)*.35,z];});
      details.tube(p,.033,0x606d6a,4);
      for(let k=a;k<b;k+=1.8)details.tube([[x-.32,4.7,k-.15],[x+.32,5.35,k+.15]],.032,steel,4);
    }
    for(const z of [-24,24]){
      const xx=s*29.3;
      structure.bevel([xx,2.2,z],[2.3,2.8,.25],0x6b5d40,.2);
      skull(details,xx,2.45,z+.2,.58);
    }
  }

  // Slow revolving warning beacons: warm main floodlights remain unchanged.
  for(const [x,z,phase] of [[-28,-25,0],[28,25,2.1]]){
    structure.bevel([x,6.5,z],[1.5,.4,1.4],dark,.1);
    const node=pivot('deathpit-warning-beacon',x,6.8,z),lamp=new ArenaBatch(false);
    lamp.sphere([0,.43,0],.65,0xff683f,7,12,[.8,1,.8]);
    lamp.box([0,.4,.42],[.25,.7,.07],0xffe5a1);
    const mesh=install(lamp,'deathpit-beacon-lamp',node,null);
    state.beacons.push({node,material:mesh.material,phase});
  }

  // Soft intermittent vent steam, all geometry/shader based and owned by zone.
  for(const [x,z,phase] of [[-29,-22,.4],[29,22,2.7]]){
    structure.tube([[x,0,z],[x,.8,z],[x+.5,1.3,z]],.4,steel,10);
    const p=[],uv=[],seeds=[];
    for(let i=0;i<5;i++)for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){p.push(x+a*.7,1.5+b*.7,z);uv.push((a+1)/2,(b+1)/2);seeds.push(i/5);}
    const geo=new BufferGeometry();geo.setAttribute('position',new Attribute(new Float32Array(p),3));geo.setAttribute('uv',new Attribute(new Float32Array(uv),2));geo.setAttribute('aSeed',new Attribute(new Float32Array(seeds),1));
    const mat=new ShaderMaterial({transparent:true,depthWrite:false,side:2,fog:false,toneMapped:false,uniforms:{uTime:{value:phase}},
      vertexShader:'uniform float uTime;attribute float aSeed;varying vec2 st;varying float life;void main(){st=uv;life=fract(uTime*.26+aSeed);vec3 p=position;p.y+=life*4.;p.x+=(st.x-.5)*life*2.+sin(life*5.+aSeed*6.)*.65;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader:'varying vec2 st;varying float life;void main(){float r=length((st-.5)*2.);float a=pow(max(0.,1.-r),1.8)*sin(life*3.14159)*.18;gl_FragColor=vec4(.72,.78,.72,a);}'});
    const mesh=new Mesh(geo,mat);mesh.name='deathpit-vent-steam';mesh.frustumCulled=false;t.group.add(mesh);t.deskOwned.push(geo,mat);state.steam.push({material:mat,phase});
  }
  install(structure,'deathpit-cage-architecture');install(details,'deathpit-chain-and-boxing-detail');
  state.cyber=buildCyberpunkProps(t,materials);
  state.movingCount=state.rotors.length+state.bags.length+state.gates.length+state.pistons.length+state.beacons.length+state.steam.length+9;
  setDeathpitTime(t,0);
}

export function setDeathpitTime(terrain,time){
  const s=terrain?.deathpit;if(!s||terrain.disposed)return;
  s.time=Math.max(0,Number.isFinite(time)?time:0);
  setCyberpunkTime(s.cyber,s.time);
  for(const a of s.rotors)a.node.rotation.z=s.time*a.speed+a.phase;
  for(const a of s.bags){a.node.rotation.z=Math.sin(s.time*(a.small?1.8:1.45)+a.phase)*(a.small?.055:.20);a.node.rotation.x=Math.sin(s.time*1.1+a.phase)*.065;}
  for(const a of s.gates)a.node.position.y=a.base+(.5+.5*Math.sin(s.time*.7+a.phase))*1.25;
  for(const a of s.pistons)a.node.position.x=a.base-(.5+.5*Math.sin(s.time*2+a.phase))*1.35;
  for(const a of s.beacons){a.node.rotation.y=s.time*1.7+a.phase;const glow=.68+.32*Math.sin(s.time*2+a.phase);a.material.color.setScalar(glow);}
  for(const a of s.steam)a.material.uniforms.uTime.value=s.time+a.phase;
  if(s.marquee){
    const m=s.marquee,beat=(Math.sin(s.time*2.1)+1)/2,punch=beat*beat*beat;
    m.fists[0].position.x=-3.3+punch*1.75;m.fists[1].position.x=3.3-punch*1.75;
    m.fists[0].rotation.z=-Math.PI/2-punch*.08;m.fists[1].rotation.z=Math.PI/2+punch*.08;
    m.impact.scale.setScalar(.28+punch*.9);m.impact.visible=punch>.72;
    m.tag.rotation.z=-.08+Math.sin(s.time*1.25)*.045;
    for(let i=0;i<m.bulbMaterials.length;i++)m.bulbMaterials[i].color.setScalar(.75+.25*Math.sin(s.time*2.1-i*TAU/3));
  }
}
export function updateDeathpit(terrain,dt){
  if(!terrain?.deathpit||terrain.disposed)return;
  const delta=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
  if(delta)setDeathpitTime(terrain,terrain.deathpit.time+delta);
}
