import {y as BufferGeometry,v as BufferAttribute,B as InstanceAttribute,H as InstancedMesh,w as Color,
  ct as ShaderMaterial,j as DynamicDraw} from '../vendor/three-DmSYIDKK.js';
import {floorDepthGLSL} from './fire-footprint.js';
import {VFX_SCALE} from './visual-scale.js';

const duration=1.04, capacity=8;

// A strip traces each path. Draw the three heads last so their silhouettes
// stay round even where the trail turns towards the camera.
function wispGeometry() {
  const positions=[],indices=[];
  const segments=24;
  for(let strand=0;strand<3;strand++){
    const first=positions.length/3;
    for(let step=0;step<=segments;step++){
      const u=step/segments;
      positions.push(u,-1,strand,u,1,strand);
      if(step<segments){
        const i=first+step*2;
        indices.push(i,i+2,i+1,i+1,i+2,i+3);
      }
    }
  }
  for(let strand=0;strand<3;strand++){
    const first=positions.length/3;
    for(const y of [-1,1])for(const x of [-1,1])positions.push(x,y,strand+3);
    indices.push(first,first+1,first+2,first+2,first+1,first+3);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(positions),3));
  geometry.setIndex(indices);
  return geometry;
}

const vertexShader=`
  ${floorDepthGLSL}
  attribute vec4 originAge;
  attribute vec2 stanceAlpha;
  attribute vec4 tintForm;
  varying vec2 brush;
  flat varying vec3 tint;
  flat varying float opacity,headType,flicker;

  vec3 flight(float t,float strand,float spirit){
    float phase=.24+2.17*strand;
    if(spirit>.5){
      // Three offset flames circle the feet, then draw inward above the shoulders.
      float angle=phase+4.55*t;
      float radius=2.38+.52*sin(3.14159*t)-1.94*smoothstep(.42,1.,t);
      float height=(3.95+.30*strand)*t+.22*sin(3.14159*t);
      return vec3(cos(angle)*radius,height,sin(angle)*radius);
    }
    // Short, low arcs travel out with the oni's ground impact.
    float angle=phase+.70*t;
    float radius=.76+3.12*t*(2.-t);
    float height=(1.06+.21*strand)*sin(3.14159*t)+.42*t;
    return vec3(cos(angle)*radius,height,sin(angle)*radius);
  }
  void main(){
    brush=position.xy;
    tint=tintForm.rgb;
    bool isHead=position.z>=3.;
    float strand=mod(position.z,3.),spirit=tintForm.w;
    headType=isHead ? 1.+spirit : 0.;
    float delay=.048*strand;
    float head=clamp((originAge.w-delay)/(${duration}-.096),0.,1.);
    float tail=max(0.,head-mix(.29,.34,spirit));
    float t=isHead ? head : mix(tail,head,brush.x);
    vec3 center=flight(t,strand,spirit);
    float lift=mix(.6,1.,stanceAlpha.x);
    center.y*=lift;
    float scale=(1.-.11*strand)*(1.-.70*smoothstep(.66,1.,head))*${VFX_SCALE};
    opacity=stanceAlpha.y*smoothstep(0.,.085,head)*(1.-smoothstep(.72,1.,head));
    flicker=sin(11.*head+strand*2.17);
    vec4 viewPoint=viewMatrix*vec4(originAge.xyz+center*${VFX_SCALE},1.);
    if(isHead){
      viewPoint.xy+=(brush+vec2(0.,.36*spirit))*vec2(.84,1.)*mix(.25,.49,spirit)*scale;
    }else{
      vec3 tangent=flight(t+.008,strand,spirit)-flight(t-.008,strand,spirit);
      tangent.y*=lift;
      vec2 direction=(mat3(viewMatrix)*tangent).xy;
      vec2 normal=vec2(-direction.y,direction.x)/max(.0001,length(direction));
      viewPoint.xy+=normal*brush.y*.32*scale;
    }
    gl_Position=projectAboveFloor(viewPoint,originAge.y);
  }`;

const fragmentShader=`
  varying vec2 brush;
  flat varying vec3 tint;
  flat varying float opacity,headType,flicker;
  void main(){
    float edge;
    vec3 color;
    if(headType>1.5){
      // A bent tongue and a shorter side lick grow out of a single round ember.
      float h=clamp((brush.y+.38)/1.30,0.,1.);
      float bend=.43*h*h-(.20+.10*flicker)*sin(4.6*h);
      float tongue=min(.52*(1.-h)-abs(brush.x-bend),min(brush.y+.39,.92-brush.y));
      float fork=clamp((brush.y+.39)/.95,0.,1.);
      float lick=min(.31*(1.-fork)-abs(brush.x+.24+.32*fork),min(brush.y+.39,.56-brush.y));
      float bowl=.48-length((brush-vec2(-.02,-.36))*vec2(.83,1.06));
      edge=max(bowl,max(tongue,lick));
      float rim=max(.012,.55*fwidth(edge));
      color=mix(tint*vec3(.19,.38,.61),tint,smoothstep(.07-rim,.17+rim,edge));
      float pearl=length((brush-vec2(-.04,-.36))*vec2(.84,1.));
      float pearlAA=max(.01,.55*fwidth(pearl));
      color=mix(color,mix(tint,vec3(1.),.70),1.-smoothstep(.27-pearlAA,.27+pearlAA,pearl));
      color=mix(color,vec3(1.,.77,.35),1.-smoothstep(.175-pearlAA,.175+pearlAA,pearl));
    }else if(headType>.5){
      vec2 p=abs(brush);
      edge=.88-max(p.x,p.y)-2.5*min(p.x,p.y);
      color=mix(tint,vec3(1.,.90,.61),smoothstep(.05,.59,edge));
    }else{
      float u=brush.x;
      float width=(.025+.82*u*u)*(1.-.72*smoothstep(.80,1.,u));
      float offset=brush.y-.13*sin(6.28318*u);
      edge=width-abs(offset);
      float lineAA=max(.014,.55*fwidth(offset));
      float spine=1.-smoothstep(.06-lineAA,.15+lineAA,abs(offset+.22*width));
      color=mix(tint*.53,mix(tint,vec3(1.),.29),spine);
    }
    float aa=max(.012,.55*fwidth(edge));
    float alpha=smoothstep(-aa,aa,edge)*opacity;
    if(alpha<.008)discard;
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
  }`;

export class RevivalWisps {
  constructor(fx) {
    this.fx=fx;
    this.active=[];
    const geometry=wispGeometry();
    this.origin=new InstanceAttribute(new Float32Array(capacity*4),4).setUsage(DynamicDraw);
    this.pose=new InstanceAttribute(new Float32Array(capacity*2),2).setUsage(DynamicDraw);
    this.tint=new InstanceAttribute(new Float32Array(capacity*4),4).setUsage(DynamicDraw);
    geometry.setAttribute('originAge',this.origin);
    geometry.setAttribute('stanceAlpha',this.pose);
    geometry.setAttribute('tintForm',this.tint);
    const material=new ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false,toneMapped:false});
    this.mesh=new InstancedMesh(geometry,material,capacity);
    this.mesh.name='revival-wisps';
    this.mesh.frustumCulled=false;
    this.mesh.renderOrder=.9;
    this.clear();
    fx.combatLayer.add(this.mesh);
  }
  play(actor,rise,style) {
    this.active.push({actor,rise,style,terrain:this.fx.run.terrain,color:new Color(style.tint)});
    this.update();
  }
  update() {
    if(!this.active.length)return;
    const {fx,mesh}=this,run=fx.run;
    let count=0;
    for(let i=this.active.length-1;i>=0;i--){
      const {actor,rise,style,terrain,color}=this.active[i],own=actor===run.player;
      const age=Math.max(0,run.time-rise.startedAt);
      if(age>=duration || actor.dead || actor.gone || terrain!==run.terrain){
        this.active.splice(i,1);
        continue;
      }
      const alpha=fx.opacity*(own ? fx.ownOpacity : 1)*(fx.calm ? .65 : .98);
      if((own && run.hideOwnFx) || alpha<=0 || count===capacity)continue;
      this.origin.setXYZW(count,rise.x,rise.y+.12,rise.z,age);
      this.pose.setXY(count,rise.bodyHeight,alpha);
      this.tint.setXYZW(count,color.r,color.g,color.b,Number(style.spirit));
      count++;
    }
    mesh.count=count;
    mesh.visible=count>0;
    if(count)for(const attribute of [this.origin,this.pose,this.tint]){
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0,count*attribute.itemSize);
      attribute.needsUpdate=true;
    }
  }
  clear() {
    this.active.length=0;
    this.mesh.count=0;
    this.mesh.visible=false;
  }
  dispose() {
    this.clear();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
