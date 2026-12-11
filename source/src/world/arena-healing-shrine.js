import {I as Group,ht as Vector3} from '../vendor/three-DmSYIDKK.js';
import {ArenaBatch} from './arena-mesh.js';

// Cut the jade heart around a raised center so its silhouette reads from above.
function jadeHeart(){
  const mesh=new ArenaBatch(false);
  const outline=[[-.98,.26],[-.86,.64],[-.49,.8],[-.21,.72],[0,.48],[.26,.72],[.53,.8],[.88,.62],[1,.27],[.86,-.1],[0,-.9],[-.83,-.12]];
  const facets=[0x85ffe1,0xc5ffed,0x85ffe1,0x54e6af,0x68ffd0,0xc3ffed,0x94ffe0,0x36dfb0,0x23bf99,0x16b18e,0x31daaa,0x60edba];
  for(const [i,[x,y]] of outline.entries()){
    const [nx,ny]=outline[(i+1)%outline.length];
    const a=[x,y,0],b=[nx,ny,0];
    mesh.tri(a,b,[-.12,.09,.51],facets[i]);
    mesh.tri(b,a,[0,.06,-.34],0x228d76);
  }
  return mesh.mesh('jade-heart');
}

export function buildHealingShrine(owner){
  const root=new Group(), body=new ArenaBatch(), lamps=new ArenaBatch(false);
  const iron=0x273245,slate=0x536478,brass=0xd89e51,edge=0xffdb88;
  const enamel=0x277e81,light=0x51f4cd,white=0xd3fff3;
  root.name='arena-healing-shrine';
  function add(mesh){owner.deskOwned.push(mesh.geometry);root.add(mesh);return mesh;}
  // Octagonal plinth, inset illuminated band and brass-capped offering table.
  const tier=(y,r,h,color)=>body.tube([[0,y,0],[0,y+h,0]],r,color,8);
  tier(.04,2.73,.31,iron);tier(.35,2.6,.12,brass);tier(.47,2.4,.26,slate);
  tier(.73,2.22,.09,edge);tier(.82,2.12,.12,iron);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    lamps.box([2.30*Math.sin(a+Math.PI/8),.60,2.30*Math.cos(a+Math.PI/8)],[1.04,.095,.08],light,a+Math.PI/8);
    body.bevel([1.87*Math.sin(a),.98,1.87*Math.cos(a)],[.24,.11,.24],brass,.03,a);
  }
  body.bevel([0,1.17,.12],[2.62,.48,1.75],enamel);
  body.bevel([0,1.46,.12],[2.97,.19,2.07],brass,.06);
  body.bevel([0,1.59,.12],[2.75,.12,1.85],iron,.045);
  lamps.box([0,1.23,1.01],[1.68,.10,.06],light);
  for(const s of [-1,1]){
    // Rear pillars and two low votive lanterns at the lip of the steps.
    const x=1.64*s;
    body.tube([[x,.87,-.95],[x,3.93,-.95]],.23,enamel,8);
    for(const y of [1.03,1.38,3.39,3.75])body.tube([[x,y,-.95],[x,y+.14,-.95]],.30,brass,8);
    lamps.box([x,2.37,-.715],[.07,1.55,.04],light);
    const u=1.76*s;
    body.bevel([u,1.04,1.01],[.6,.38,.6],iron);
    lamps.bevel([u,1.53,1.01],[.44,.69,.44],white);
    for(const y of [1.24,1.86])body.bevel([u,y,1.01],[.62,.14,.62],brass,.055);
    body.tube([[u,1.93,1.01],[u,2.21,1.01]],[.32,.03],iron,4);
    // Swept eaves rise at the ends. Each roof panel slopes towards the viewer.
    const ridge=[[0,5.16],[1.28,4.58],[2.23,4.39],[2.91,4.67]];
    for(let i=1;i<ridge.length;i++){
      const [x0,h0]=ridge[i-1],[x1,h1]=ridge[i];
      for(const side of [-1,1]){
        const a=[s*x0,h0,-1],b=[s*x1,h1,-1],c=[s*x1,h1-.51,-1+side*1.17],d=[s*x0,h0-.51,-1+side*1.17];
        body.quad(a,b,c,d,slate);body.tube([d,c],.105,brass,6);
        body.tube([a,b],.10,iron,6);body.tube([b,c],.067,iron,5);
      }
    }
    body.tube([[s*2.52,4.05,.12],[s*2.52,3.26,.12]],.038,brass);
    lamps.sphere([s*2.52,3.36,.12],.21,light,5,8,[1,1.5,1]);
    body.tube([[s*2.52,3.07,.12],[s*2.52,2.66,.12]],[.045,.115],enamel,6);
  }
  body.bevel([0,3.81,-.87],[5.05,.29,.63],enamel,.08);
  body.bevel([0,4.05,-.83],[4.83,.16,.79],brass,.06);
  lamps.box([0,3.75,-.53],[2.79,.09,.06],light);
  body.tube([[0,5.12,-1],[0,5.66,-1]],[.27,.01],brass,6);
  add(body.mesh('shrine-bronze-and-steel'));
  const glow=add(lamps.mesh('shrine-lanterns'));
  const heart=add(jadeHeart());
  heart.position.set(0,2.81,.69);
  heart.rotation.x=-.66;
  heart.scale.setScalar(1.18);
  root.userData.displayHeight=5.6;
  root.userData.footprintRadius=2.72;
  root.userData.labelAnchor=new Vector3(0,5.82,-1.3);
  root.userData.updateShrine=time=>{
    glow.material.color.setScalar(.96+.16*Math.sin(time*3));
    heart.position.y=2.81+.14*Math.sin(time*3);
    heart.rotation.y=.32*Math.sin(time*2);
  };
  return root;
}
