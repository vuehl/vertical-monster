import {I as Group,K as Mesh,et as PlaneGeometry,ct as ShaderMaterial,
  ht as Vector3,w as Color} from '../vendor/three-DmSYIDKK.js';
import {ArenaBatch} from './arena-mesh.js';

const ink=0x23344c,steel=0x8095aa,trim=0xdce9ea,brass=0xffc36b;
const steelUV=[.015,.515,.485,.985];
const cyan=0x59edff,pink=0xff66b8,warning=0xff754f;
const vertexShader=`varying vec2 st;
  void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

// The portal stays behind the shutter. Nested, clipped light strips recede
// into the opening while a separate flat wash lights the walkable threshold.
function passage(tint,time){
  return new ShaderMaterial({toneMapped:false,fog:false,uniforms:{tint,time},vertexShader,
    fragmentShader:`uniform vec3 tint;uniform float time;varying vec2 st;
    void main(){
      vec2 p=abs(st*2.-1.);
      float r=max(max(p.x,p.y),.60*(p.x+p.y));
      float pulse=fract(2.8*r+time*.62);
      float rib=1.-smoothstep(.015,.073,abs(pulse-.5));
      float rim=smoothstep(.73,1.,r);
      float floorLight=pow(1.-st.y,3.);
      float glow=.035+.12*r*r+.55*rim+.38*rib*r+.32*floorLight;
      vec3 col=mix(vec3(.025,.055,.16),tint,glow);
      gl_FragColor=vec4(col+vec3(.4,.74,.78)*pow(rim,4.),1.);
    }`});
}

export function buildArenaGate(owner,exit){
  const root=new Group(),face=new Group();
  const dir=-1,kind=exit.icon,tint={value:new Color(cyan)},time={value:0};
  const sill=-3.35,lean=.19;
  face.position.set(0,.1,sill);face.rotation.x=-lean;root.add(face);
  root.name='arena-gate-'+kind;
  root.userData.displayHeight=7.5;root.userData.footprintRadius=1.5;
  root.userData.labelAnchor=new Vector3(0,8.1*Math.cos(lean),sill-8.1*Math.sin(lean)-.5);
  // Device materials are released by disposeDeskDevice. The room owns geometry.
  function add(parent,mesh,name){
    mesh.name=name;parent.add(mesh);owner.deskOwned.push(mesh.geometry);return mesh;
  }
  const metal=batch=>batch.mesh('',owner.arenaMaterials??null,{},steelUV);
  const frame=new ArenaBatch(),neon=new ArenaBatch(false),status=new ArenaBatch(false);
  const shutter=new ArenaBatch(),bolt=new ArenaBatch(false),deck=new ArenaBatch(),rails=new ArenaBatch(false);
  const height=5.45;
  frame.bevel([0,6,0],[10.8,1.36,1.7],ink,.25);
  frame.bevel([0,6.53,0],[10.1,.4,1.72],steel,.1);
  frame.bevel([0,6.74,0],[7.25,.16,1.32],ink,.04);
  frame.bevel([0,.12,0],[10.6,.32,1.55],steel,.08);
  for(const side of [-1,1]){
    const x=4.52*side,color=side<0?pink:cyan;
    for(let i=0;i<5;i++)frame.bevel([side*(.65+i*.57),6.86,0],[.29,.16,1.18],steel,.04);
    frame.bevel([x,6.62,0],[1.43,.34,1.91],steel,.08);
    neon.box([x,6.8,.02],[.95,.03,.21],color);
    frame.bevel([x,3.12,0],[1.75,6.25,1.66],ink,.25);
    frame.bevel([x,3.23,.72],[1.28,5.62,.66],steel,.16);
    frame.bevel([x,.65,.1],[2.14,1.28,2.25],steel,.18);
    frame.bevel([x,5.78,.12],[1.98,1.44,2.08],steel,.16);
    frame.bevel([x,3.12,1.04],[.95,3.36,.18],ink,.04);
    for(const y of [1.72,2.49,3.26,4.03]){
      frame.quad([x-.4,y,1.15],[x+.4,y+.25,1.15],[x+.4,y+.65,1.15],[x-.4,y+.4,1.15],brass);
    }
    for(const y of [.7,5.88]){
      frame.tube([[x,y,1.06],[x,y,1.22]],.27,ink,8);
      frame.tube([[x,y,1.22],[x,y,1.26]],.15,trim,6);
    }
    neon.tube([[side*5.29,1.3,.72],[side*5.29,4.96,.72]],.09,color,6);
    status.tube([[side*3.6,.36,.83],[side*3.6,4.68,.83],[side*3.06,5.29,.83],[side*.85,5.29,.83]],.105,0xffffff,6);
    const end=-dir*2.6;
    deck.bevel([side*3.58,.055,(end+sill)/2],[.42,.19,Math.abs(sill-end)],steel,.06);
    rails.box([side*3.58,.162,(end+sill)/2],[.105,.02,Math.abs(sill-end)-.25],color);
  }
  // A ribbed metal shutter with a bright, unambiguous closed padlock.
  shutter.box([0,-height/2,.05],[7.34,height,.36],ink);
  for(let i=0;i<7;i++){
    const y=-.41-i*.75;
    shutter.bevel([0,y,.26],[7.24,.68,.28],i%2?0x738097:0x8491ae,.07);
    shutter.box([0,y+.24,.41],[7.03,.06,.05],trim);
  }
  shutter.bevel([0,-2.81,.42],[2.56,2.46,.36],ink,.14);
  bolt.tube([[-.4,2.6,.67],[-.4,3.1,.67],[-.24,3.33,.67],[.22,3.33,.67],[.4,3.1,.67],[.4,2.6,.67]],.115,warning,7);
  bolt.bevel([0,2.39,.68],[1.34,.96,.2],warning,.09);
  bolt.box([0,2.4,.8],[.22,.48,.06],ink);
  frame.tube([[0,6.04,.75],[0,6.04,1.18]],1.08,brass,8);
  frame.tube([[0,6.04,1.18],[0,6.04,1.26]],.93,ink,8);
  neon.tube([[-.58,5.87,1.35],[0,6.47,1.35],[.58,5.87,1.35]],.15,cyan,7);
  deck.bevel([0,-.14,(sill-dir*2.7)/2],[7.4,.35,Math.abs(sill)+2.7],0x4a627d,.08);
  for(let i=0;i<Math.abs(sill)+2;i++){
    const z=dir*(i-2.4);
    deck.box([0,.044,z],[6.74,.015,.05],ink);
    for(const side of [-1,1]){
      deck.box([side*2.63,.05,z+dir*.46],[.32,.025,.52],ink);
      deck.box([side*3.04,.05,z+dir*.46],[.12,.025,.48],i%2?trim:brass);
    }
  }
  add(root,metal(deck),'arena-threshold');
  // The rails are horizontal in world space, independent of the tilted header.
  add(root,rails.mesh(),'arena-approach-rails');
  add(face,metal(frame),'arena-steel-frame');add(face,neon.mesh(),'arena-neon-trim');
  const lights=add(face,status.mesh(),'arena-gate-status');
  const lock=add(face,bolt.mesh(),'arena-lock');
  const door=add(face,metal(shutter),'arena-shutter');door.position.y=height;
  const portal=add(face,new Mesh(new PlaneGeometry(7.4,height),passage(tint,time)),'arena-passage');
  portal.position.set(0,height/2,-.22);
  const guide=add(root,new Mesh(new PlaneGeometry(6.9,6.1),new ShaderMaterial({
    vertexShader,transparent:true,blending:2,depthWrite:false,toneMapped:false,fog:false,uniforms:{time,tint},
    fragmentShader:`uniform vec3 tint;uniform float time;varying vec2 st;
    void main(){
      vec2 p=st*2.-1.;
      float wave=st.y+.25*abs(p.x);
      float a=abs(fract(3.*wave+.1)-.5);
      float arrow=(1.-smoothstep(.10,.15,a))*(1.-smoothstep(.43,.46,abs(p.x)))*step(wave,.98);
      float flow=.66+.34*cos(6.283*(wave-time*.82));
      float wash=max(0.,1.-dot(p,p)*.68);
      gl_FragColor=vec4(tint+.3*arrow,.19*wash*wash+arrow*flow);
    }`})),'arena-approach-arrows');
  guide.rotation.x=-Math.PI/2;guide.position.set(0,.083,dir*.55);
  // Fixed on the centerline of the approach, just below the blue threshold.
  const arrow=add(root,new Mesh(new PlaneGeometry(3.55,5.25),new ShaderMaterial({
    vertexShader,transparent:true,depthWrite:false,toneMapped:false,fog:false,uniforms:{brightness:{value:1}},
    fragmentShader:`uniform float brightness;varying vec2 st;
    void main(){
      vec2 p=st*2.-1.;
      float x=abs(p.x);
      float head=max(x+.94*p.y-.74,-p.y-.10);
      float stem=max(x-.23,abs(p.y+.39)-.41);
      float edge=min(head,stem);
      vec3 gold=mix(vec3(1.,.75,.01),vec3(1.,.97,.25),.4+.38*p.y+.2*brightness);
      vec3 ink=mix(gold,vec3(.25,.12,.01),smoothstep(-.035,.015,edge));
      gl_FragColor=vec4(ink,brightness*(1.-smoothstep(.055,.09,edge)));
    }`})),'arena-exit-arrow');
  arrow.rotation.x=-Math.PI/2;
  arrow.position.set(0,.12,8.35);
  arrow.renderOrder=guide.renderOrder+1;
  let locked,openness=0;
  root.userData.setGateLocked=value=>{
    if(locked===value)return;
    locked=value;
    lock.visible=locked;portal.visible=guide.visible=arrow.visible=!locked;
    lights.material.color.copy(tint.value);
    if(locked){
      lights.material.color.setHex(warning);
      time.value=0;arrow.material.uniforms.brightness.value=1;
      openness=0;door.visible=true;door.scale.y=1;
    }
  };
  root.userData.updateGate=(dt,lesson)=>{
    if(locked)return;
    arrow.visible=!lesson || lesson==='portal';
    if(!(dt>0))return;
    time.value+=dt;
    arrow.material.uniforms.brightness.value=lesson==='portal'
      ? .78+.22*Math.cos(time.value*Math.PI)
      : .6+.4*Math.cos(time.value*2*Math.PI);
    if(openness<1){
      openness=Math.min(1,openness+dt/.42);
      door.scale.y=1-openness*openness*(3-2*openness);
      door.visible=openness<1;
    }
    lights.material.color.copy(tint.value).multiplyScalar(.88+.12*Math.sin(time.value*4));
  };
  root.userData.setGateLocked(true);
  return root;
}
