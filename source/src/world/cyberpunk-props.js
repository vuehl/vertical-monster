// A neon retrofit of the existing boxing warehouse, using native geometry only.
// Light is confined to perimeter hardware; no bloom pass or light over the lane.
import {I as Group,K as Mesh,y as BufferGeometry,v as Attribute,ct as ShaderMaterial,et as PlaneGeometry,w as Color} from '../vendor/three-DmSYIDKK.js';
import {ArenaBatch} from './arena-mesh.js';
const TAU=Math.PI*2,cyan=0x4bdbe9,pink=0xe96ab6,steel=0x718592,dark=0x273546;
const metalUV=[.015,.515,.485,.985];
function arc(batch,x,y,z,r,a,b,color,width=.09){
  const count=Math.ceil(Math.abs(b-a)*8);
  for(let i=0;i<count;i++){
    const p=a+(b-a)*i/count,q=a+(b-a)*(i+1)/count;
    const at=(v,rr)=>[x+Math.cos(v)*rr,y+Math.sin(v)*rr,z];
    batch.quad(at(p,r-width),at(p,r+width),at(q,r+width),at(q,r-width),color);
  }
}
const glyphs={
  P:[[[0,0],[0,1],[.65,1],[.65,.5],[0,.5]]],
  I:[[[0,1],[.65,1]],[[.325,1],[.325,0]],[[0,0],[.65,0]]],
  T:[[[0,1],[.7,1]],[[.35,1],[.35,0]]],
  0:[[[.1,0],[.55,0],[.65,.2],[.65,.8],[.55,1],[.1,1],[0,.8],[0,.2],[.1,0]]],
  1:[[[0,.8],[.3,1],[.3,0]],[[0,0],[.6,0]]],
  2:[[[0,.8],[.12,1],[.54,1],[.65,.8],[.65,.6],[0,0],[.65,0]]],
};
function label(batch,text,x,y,z,h,color){
  for(const ch of text){for(const line of glyphs[ch])batch.tube(line.map(([a,b])=>[x+a*h,y+b*h,z]),h*.055,color,6);x+=h*.95;}
}
export function buildCyberpunkProps(t,materials){
  const body=new ArenaBatch(),core=new ArenaBatch(false),glow=new ArenaBatch(false),wash=new ArenaBatch(false);
  const state={screens:[],drones:[],flow:null};
  const install=(batch,name,parent=t.group,map=null)=>batch.install({group:parent,deskOwned:t.deskOwned},name,map,{},map?metalUV:null);
  // Small ribbons soften the edges of the physical neon tubes. Their pulse is
  // deliberately slow and bounded; it never changes the floor or actor exposure.
  function strip(points,color,width=.45){
    core.tube(points,width*.22,color,6);
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],d=b.map((n,j)=>n-a[j]);
      let side=[d[1]*.8-d[2]*.6,-d[0]*.8,d[0]*.6],len=Math.hypot(...side);
      if(len<1e-6){side=[1,0,0];len=1;}
      side=side.map(n=>n/len*width);
      const at=(p,s)=>p.map((n,j)=>n+side[j]*s);
      glow.quad(at(a,-1),at(a,1),at(b,1),at(b,-1),color);
    }
  }
  // Armored service towers and cable spines establish the warehouse silhouette.
  for(const s of [-1,1]){
    const color=s<0?pink:cyan;
    // Local colored reflections on the rear wall and cage cladding give the
    // neon a physical setting without illuminating the playable floor.
    const bx=s*33;
    wash.quad([bx-10,3,-46.7],[bx+10,3,-46.7],[bx+10,22,-46.7],[bx-10,22,-46.7],color);
    wash.quad([s*32.67,.8,-9],[s*32.67,.8,9],[s*32.67,9.2,9],[s*32.67,9.2,-9],color);
    for(const [x,z] of [[s*37,-36],[s*40,19]]){
      body.bevel([x,9,z],[3.5,18,2.7],dark,.4);
      body.bevel([x,9,z+1.5],[2.8,15.8,.35],0x46556a,.2);
      for(const y of [2,7,12,17])body.bevel([x,y,z+1.75],[3.6,.45,.5],steel,.12);
      strip([[x-.85,1.2,z+1.8],[x-.85,15.4,z+1.8],[x+.8,17,z+1.8]],color,.42);
      for(let i=0;i<4;i++)core.box([x+.75,4+i*.65,z+1.8],[.45,.2,.1],color);
    }
    body.tube([[s*35,17,-35],[s*35,18,-24],[s*35,16,-8],[s*35,16,8]],.48,dark,8);
    strip([[s*34.7,17.4,-35],[s*34.7,18.4,-24],[s*34.7,16.4,-8],[s*34.7,16.4,8]],color,.34);
    // Canopy rails, door jambs and short curb lights stop at the existing exits.
    strip([[s*29.1,10.8,-9],[s*29.1,10.8,9]],color,.44);
    for(const z of [-9.5,9.5])strip([[s*28.85,1,z],[s*28.85,7.8,z]],color,.3);
    for(const [a,b] of [[-27,-21],[-19,-11],[11,19],[21,27]])strip([[s*27.55,.16,a],[s*27.55,.16,b]],color,.25);
    strip([[s*6.5,1.36,30.45],[s*25.5,1.36,30.45]],color,.24);
    // Small electronic rings are mounted on the existing exhaust fan housings.
    for(let j=0;j<3;j++)arc(core,s*20,11.3,-31.5,3.85,j*TAU/3+.16,(j+1)*TAU/3-.16,color,.065);
    core.sphere([s*20,11.3,-31.48],.27,color,6,10,[1,1,.4]);
    // Vertical club signs and seven-segment bay IDs use real raised strokes.
    body.bevel([s*29.6,16,-34],[4.5,9.6,.85],dark,.35);
    body.bevel([s*29.6,16,-33.45],[3.8,8.9,.18],0x182838,.2);
    strip([[s*29.6-1.9,11.8,-33.2],[s*29.6-1.9,20.2,-33.2],[s*29.6+1.9,20.2,-33.2]],color,.3);
    for(const [ch,y] of [['P',17.7],['I',15.2],['T',12.7]])label(core,ch,s*29.6-.68,y,-33.1,1.8,color);
    label(core,s<0?'01':'02',s*30.2-1.6,8.3,-9.95,1.65,color);
  }
  // Neon accents follow the round marquee, retaining its bulbs and mechanical
  // fist animation rather than replacing the distinctive layered sign.
  const badge=t.group.getObjectByName('deathpit-round-ko-badge');
  if(badge){
    const accents=new ArenaBatch(false);
    arc(accents,0,0,.88,4.63,.15,Math.PI-.12,cyan,.07);
    arc(accents,0,0,.88,4.63,Math.PI+.15,TAU-.12,pink,.07);
    install(accents,'cyber-marquee-neon-inlay',badge);
  }
  const board=t.group.getObjectByName('deathpit-mechanical-marquee');
  if(board){
    const accents=new ArenaBatch(false);
    accents.tube([[-7.6,4.15,1.15],[7.55,4.15,1.15],[7.55,-4.1,1.15]],.065,cyan,6);
    accents.tube([[-7.6,-4.1,1.15],[4.4,-4.1,1.15]],.065,pink,6);
    install(accents,'cyber-marquee-neon-frame',board);
  }
  // Armored cargo covers selected wooden crates, keeping the salvaged setting.
  for(const s of [-1,1])for(const [xx,z,size] of [[25,32.8,5],[22,-30.8,3.8]]){
    const x=s*xx,y=size*.5,yaw=s*.12,color=s<0?pink:cyan;
    body.bevel([x,y,z],[size*1.01,size*.96,size*.87],dark,.28,yaw);
    body.bevel([x,size+.12,z],[size*1.04,.28,size*.94],0x42566a,.11,yaw);
    const at=(u,v,w)=>[x+u*Math.cos(yaw)+w*Math.sin(yaw),y+v,z-u*Math.sin(yaw)+w*Math.cos(yaw)];
    for(const u of [-.36,.36])body.bevel(at(u*size,0,size*.45),[.35,size*.9,.28],steel,.08,yaw);
    body.bevel(at(0,0,size*.45),[size*.46,size*.42,.2],0x3a4f60,.14,yaw);
    strip([at(-size*.26,-size*.28,size*.5),at(size*.26,-size*.28,size*.5)],color,.24);
    for(let i=0;i<4;i++)core.box(at(-.5+i*.33,.2,size*.57),[.12,.65,.06],color,yaw);
  }
  // Two holographic telemetry kiosks: translucent displays, moving waveforms
  // and a gentle scan line. Everything remains beyond the combat boundaries.
  for(const s of [-1,1]){
    const x=s*32,z=s<0?-25:24,color=s<0?pink:cyan;
    body.bevel([x,3,z],[3.8,5.7,3.1],dark,.35);
    body.bevel([x,5.8,z],[4.4,.6,3.5],steel,.18);
    strip([[x-1.55,5.85,z+1.65],[x+1.55,5.85,z+1.65]],color,.25);
    const geo=new PlaneGeometry(4.1,4.2),mat=new ShaderMaterial({transparent:true,depthWrite:false,side:2,fog:false,toneMapped:false,
      uniforms:{uTime:{value:0},uColor:{value:new Color(color)}},
      vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform float uTime;uniform vec3 uColor;varying vec2 st;
      void main(){
        float frame=1.-smoothstep(.018,.028,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
        float grid=(1.-step(.06,fract(st.x*8.)))+(1.-step(.06,fract(st.y*8.)));
        float wave=1.-smoothstep(.008,.024,abs(st.y-.54-sin(st.x*16.+uTime*1.6)*.11));
        float bar=step(.1,st.x)*step(st.x,.3+.5*(.5+.5*sin(uTime*.65)))*step(.12,st.y)*step(st.y,.18);
        float scan=1.-smoothstep(0.,.035,abs(st.y-fract(uTime*.14)));
        float ink=frame*.7+grid*.055+wave*.55+bar*.6+scan*.13;
        gl_FragColor=vec4(vec3(.012,.025,.04)+uColor*ink,.40+min(.5,ink));
      }`});
    const mesh=new Mesh(geo,mat);mesh.name='cyber-holographic-telemetry';mesh.position.set(x,8.5,z+.4);mesh.rotation.y=s*-.15;t.group.add(mesh);t.deskOwned.push(geo,mat);state.screens.push(mat);
  }
  // Suspended security eyes bob and turn slowly above the rear service zone.
  for(const s of [-1,1]){
    const node=new Group();node.name='cyber-hover-camera';node.position.set(s*30.5,15,-30.7);t.group.add(node);
    const art=new ArenaBatch(),lights=new ArenaBatch(false),color=s<0?pink:cyan;
    art.sphere([0,0,0],1.05,dark,8,12,[1.45,.75,1]);
    art.tube([[-1.9,0,0],[1.9,0,0]],.18,steel,8);
    for(const x of [-1.7,1.7]){art.tube([[x,.35,0],[x,-.5,0]],[.45,.3],steel,10);lights.tube([[x,-.5,0],[x,-.85,0]],[.24,.12],color,9);}
    art.sphere([0,0,.88],.55,steel,6,10,[1,1,.45]);lights.sphere([0,0,1.12],.37,color,6,10,[1,1,.3]);
    install(art,'cyber-security-eye-body',node,materials);install(lights,'cyber-security-eye-emitter',node);
    state.drones.push({node,x:s*30.5,y:15,phase:s<0?0:2.4});
  }
  install(body,'cyber-armored-service-architecture',t.group,materials);install(core,'cyber-perimeter-neon-tubes');
  const wallGeo=new BufferGeometry();
  for(const [key,data,size] of [['position',wash.p,3],['color',wash.c,3],['uv',wash.uv,2]])wallGeo.setAttribute(key,new Attribute(new Float32Array(data),size));
  const wallMat=new ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:2,fog:false,toneMapped:false,vertexColors:true,
    vertexShader:'varying vec2 st;varying vec3 ink;void main(){st=uv;ink=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;varying vec3 ink;void main(){vec2 q=(st-.5)*2.;float soft=max(0.,1.-dot(q,q));gl_FragColor=vec4(ink,soft*soft*.21);}'});
  const wall=new Mesh(wallGeo,wallMat);wall.name='cyber-local-wall-light';t.group.add(wall);t.deskOwned.push(wallGeo,wallMat);
  const geo=new BufferGeometry();
  for(const [key,data,size] of [['position',glow.p,3],['color',glow.c,3],['uv',glow.uv,2]])geo.setAttribute(key,new Attribute(new Float32Array(data),size));
  const mat=new ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:2,fog:false,toneMapped:false,vertexColors:true,uniforms:{uTime:{value:0}},
    vertexShader:'varying vec2 st;varying vec3 ink;varying float along;void main(){st=uv;ink=color;along=dot(position,vec3(.11,.09,.16));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float uTime;varying vec2 st;varying vec3 ink;varying float along;void main(){float soft=pow(max(0.,1.-abs(st.x*2.-1.)),2.);float flow=.75+.25*sin(along-uTime*.65);gl_FragColor=vec4(ink,soft*flow*.26);}'});
  const mesh=new Mesh(geo,mat);mesh.name='cyber-soft-conduit-glow';t.group.add(mesh);t.deskOwned.push(geo,mat);state.flow=mat;
  return state;
}
export function setCyberpunkTime(state,time){
  if(!state)return;
  state.flow.uniforms.uTime.value=time;
  for(const mat of state.screens)mat.uniforms.uTime.value=time;
  for(const a of state.drones){
    a.node.position.x=a.x+Math.sin(time*.45+a.phase)*.65;
    a.node.position.y=a.y+Math.sin(time*1.1+a.phase)*.38;
    a.node.rotation.y=Math.sin(time*.6+a.phase)*.35;
    a.node.rotation.z=Math.sin(time*.9+a.phase)*.055;
  }
}
