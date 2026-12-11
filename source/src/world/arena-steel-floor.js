import {y as BufferGeometry,v as Attribute} from '../vendor/three-DmSYIDKK.js';
import {ArenaBatch} from './arena-mesh.js';

// One continuous steel fighting surface: no tiled grid, repeated panel joints,
// centre markings or visual ruler. Assembly detail is confined to the perimeter.
// Native thickness and bevels stay below the original Y=0 walk plane; tiny
// countersunk heads remain below .04 and never add gameplay collision.
export function steelFloorGeometry(){
  const b=new ArenaBatch();
  function ring(x,y,z,w,d,cut){
    return [[-w/2+cut,-d/2],[w/2-cut,-d/2],[w/2,-d/2+cut],[w/2,d/2-cut],[w/2-cut,d/2],[-w/2+cut,d/2],[-w/2,d/2-cut],[-w/2,-d/2+cut]].map(([a,c])=>[x+a,y,z+c]);
  }
  function uv(points){return points.map(p=>[(p[0]+27)/54,(29-p[2])/58]);}
  function strip(x,z,w,d,hex,y=-.018,yaw=0){b.box([x,y-.012,z],[w,.024,d],hex,yaw);}
  function solidPlate(x,z,w,d,cut,color,y=-.035,bevel=.12){
    const lower=ring(x,-.30,z,w,d,cut),lip=ring(x,y-.12,z,w,d,cut);
    const face=ring(x,y,z,w-bevel*2,d-bevel*2,Math.max(.05,cut-bevel*.5)),p=[x,y,z];
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      b.quad(lower[i],lip[i],lip[j],lower[j],0x617076,uv([lower[i],lip[i],lip[j],lower[j]]));
      b.quad(lip[i],face[i],face[j],lip[j],0xc9cbb4,uv([lip[i],face[i],face[j],lip[j]]));
      b.tri(p,face[j],face[i],color,uv([p,face[j],face[i]]));
    }
  }
  function belt(w,d,cut,width,y,color){
    const outer=ring(0,y-.09,0,w,d,cut),rim=ring(0,y,0,w-.14,d-.14,cut-.04);
    const inner=ring(0,y,0,w-width*2,d-width*2,cut-width*.56),well=inner.map(([x,,z])=>[x,y-.09,z]);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      b.quad(outer[i],rim[i],rim[j],outer[j],0xc5c7ac,uv([outer[i],rim[i],rim[j],outer[j]]));
      b.quad(rim[i],inner[i],inner[j],rim[j],color,uv([rim[i],inner[i],inner[j],rim[j]]));
      b.quad(inner[i],well[i],well[j],inner[j],0x56676b,uv([inner[i],well[i],well[j],inner[j]]));
    }
  }
  function bolt(x,z){
    const n=6,r=.105,outer=[],inner=[];
    for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2;outer.push([x+Math.cos(a)*r,.002,z+Math.sin(a)*r]);inner.push([x+Math.cos(a)*r*.68,.028,z+Math.sin(a)*r*.68]);
    }
    for(let i=0;i<n;i++){const j=(i+1)%n;b.quad(outer[i],inner[i],inner[j],outer[j],0xbcb9a0);b.tri([x,.028,z],inner[j],inner[i],0xa5b0aa);}
    strip(x,z,.10,.025,0x435258,.033);
  }
  // A single dark chassis and an uninterrupted octagonal steel top. Broad
  // chamfers and the heavier apron give it the same physical form as the cages.
  solidPlate(0,0,54,58,.65,0x889b9e,-.12,.22);
  solidPlate(0,0,46,50,3.8,0xb6c3c3,-.035,.22);
  belt(46.8,50.8,4.05,.65,.001,0xa4a68e);
  belt(53.8,57.8,.65,.36,-.047,0x9fa995);

  // Perimeter fittings do not continue across the fighting floor. There are
  // no equidistant fasteners, yard lines, checkerboards or small repeating tiles.
  for(const s of [-1,1]){
    for(const z of [-22.1,22.1]){
      const yaw=(z<0?-1:1)*s*Math.PI/4;
      strip(s*21.7,z,2.35,.88,0xb29e70,.013,yaw);
      const dx=Math.cos(yaw)*.76,dz=-Math.sin(yaw)*.76;
      bolt(s*21.7-dx,z-dz);bolt(s*21.7+dx,z+dz);
    }
    strip(s*23.25,s*2.5,1.15,1.62,0x9eaa9f,.013);
    bolt(s*23.25,s*2.5-.48);bolt(s*23.25,s*2.5+.48);
    // Two long recessed vents on each side, outside the octagonal stage.
    for(const z of [-12.3,11.1]){
      solidPlate(s*25.25,z,2.05,7.4,.32,0x657a80,-.07,.14);
      for(const dx of [-.48,0,.48]){
        strip(s*25.25+dx,z,.14,5.9,0x324b55,-.046);
        strip(s*25.25+dx-.09,z,.034,5.9,0xb2b9a5,-.025);
      }
      bolt(s*25.25,z-3.3);bolt(s*25.25,z+3.3);
    }
  }
  // The bridge meets the north shutter beneath the K.O. sign.
  solidPlate(0,-27,5.4,3.45,.42,0xa6b6b5,-.06,.17);
  for(const x of [-1.9,1.9])bolt(x,-27.8);

  const g=new BufferGeometry();
  g.setAttribute('position',new Attribute(new Float32Array(b.p),3));
  g.setAttribute('color',new Attribute(new Float32Array(b.c),3));
  g.setAttribute('uv',new Attribute(new Float32Array(b.uv.map((v,i)=>i%2?.515+v*.47:.015+v*.47)),2));
  g.computeBoundingSphere();g.userData={floorStyle:'continuous-steel-stage',tiled:false,centralSurface:[46,50],topHeight:-.035,detailPlacement:'perimeter-only'};
  return g;
}
