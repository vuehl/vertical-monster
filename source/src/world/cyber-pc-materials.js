import {ct as ShaderMaterial,WorkshopStandardMaterial as StandardMaterial,w as Color} from '../vendor/three-DmSYIDKK.js';
import {workshopShadowShader} from './workshop-shadows.js';

const vertex=`varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;
void main(){vUv=uv;vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
vec4 mv=modelViewMatrix*p;vView=-mv.xyz;vNormal=normalize(normalMatrix*n);gl_Position=projectionMatrix*mv;}`;
const spectrum=`vec3 spectrum(float a){return mix(vec3(.035,.65,1.),vec3(.72,.035,1.),.5+.5*sin(a*6.283185));}`;

export const powerUpSweepFragment=`
  varying vec2 v;
  uniform float age,overclock;
  uniform vec3 color;

  float trace(float offset,float width){
    return 1.-smoothstep(width,width+.0025,abs(offset));
  }
  void main(){
    float d=length(v),r=age*.58;
    float fade=1.-smoothstep(1.5,2.6,age);
    if(overclock<.5){
      float edge=1.-smoothstep(.007,.045,abs(d-r));
      gl_FragColor=vec4(color,edge*.16*fade);
      return;
    }
    float inset=r-d;
    float band=clamp(r*.16,.018,.078);
    if(inset<-.009||inset>band+.007||fade<=0.)discard;

    float turn=atan(v.y,v.x)/6.2831853+.5;
    float cell=fract(turn*12.);
    float pitch=max(r,.025)*.523599;
    float scanner=abs(fract(turn*3.-age*.50+.18)-.5)*2.;
    float light=1.-smoothstep(.025,.26,scanner);
    float rim=trace(inset,.0021+.0008*light)*smoothstep(.018,.065,min(cell,1.-cell));

    // Copper traces step inward at a bevel before meeting the readout pad.
    float bevel=clamp((cell-.18)/.13,0.,1.)-clamp((cell-.60)/.10,0.,1.);
    float lane=band*(.32+.34*bevel);
    float route=trace(inset-lane,.0029)*smoothstep(.055,.10,cell)*(1.-smoothstep(.77,.83,cell));
    vec2 pad=vec2((cell-.81)*pitch,inset-.32*band);
    float diamond=abs(pad.x)*.90+abs(pad.y);
    float node=trace(diamond-min(.010,band*.16),.0023);
    // Alternate long and short ticks. The passing scan lights one cluster
    // at a time, leaving the rest of the floor clear during the attack.
    float stepId=floor(cell*6.);
    float tickX=abs(fract(cell*6.)-.5)*pitch/6.;
    float tickEnd=band*(.22+.16*mod(stepId,2.));
    float tick=(1.-smoothstep(.002,.005,tickX))*smoothstep(.002,.006,inset)
      *(1.-smoothstep(tickEnd,tickEnd+.003,inset));
    float secondary=smoothstep(.06,.20,r);
    float rail=max(rim*(.72+.28*light),max(route*.83,node)*secondary);
    float signal=max(rail,tick*.82*secondary);
    float fringe=(1.-smoothstep(.003,.014,abs(inset)))*.053;
    float alpha=max(fringe,signal*(.28+.13*light))*fade;
    if(alpha<.004)discard;
    vec3 glow=mix(vec3(.72,.035,.07),color,max(route,tick*.72));
    glow=mix(glow,vec3(1.,.49,.43),max(node*.76,light*signal));
    gl_FragColor=vec4(glow,alpha);
  }`;

export function cyberMetal(own,color,roughness=.36,metalness=.38,extra={}){
  const m=own(new StandardMaterial({color,roughness,metalness,...extra}));
  m.onBeforeCompile=shader=>{
    workshopShadowShader(shader,true);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight*=mix(vec3(1.),vec3(.44,.55,.72),workshopProjectedShadow);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey=()=> 'cyber-metal-soft-shadow-1';return m;
}
export function rgbMaterial(own,clock,{fluid=false,power=1.7,offset=0}={}){
  return own(new ShaderMaterial({toneMapped:false,transparent:fluid,depthWrite:!fluid,
    uniforms:{time:clock,power:{value:power},offset:{value:offset},alert:{value:0}},vertexShader:vertex,
    fragmentShader:`varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;uniform float time,power,offset,alert;
    ${spectrum}
    void main(){float along=${fluid?'vUv.y':'vUv.x'};float phase=along*.8+offset-time*.055;
      vec3 c=spectrum(phase);c=mix(c,vec3(1.,.065,.15),alert*.65);
      float stream=pow(max(0.,sin(along*50.-time*3.7)),18.);
      float fresnel=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.);
      float strength=${fluid?'.56+.40*fresnel+stream*.7':'1.+.3*pow(max(0.,sin(along*15.-time*.8)),6.)'};
      gl_FragColor=vec4(c*power*strength,${fluid?'.55+.2*fresnel':'1.'});
    }`}));
}
export function glassMaterial(own,clock){
  return own(new ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,side:2,
    uniforms:{time:clock},vertexShader:vertex,
    fragmentShader:`varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;uniform float time;
    void main(){float f=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.6);
      float streak=pow(max(0.,cos(vUv.x*6.283+1.2)),28.);
      gl_FragColor=vec4(mix(vec3(.09,.27,.4),vec3(.62,.9,1.),f)+streak*.7,.045+f*.37+streak*.2);
    }`}));
}
export function glowMaterial(own,color,opacity=.22){
  return own(new ShaderMaterial({transparent:true,depthWrite:false,blending:2,toneMapped:false,
    uniforms:{color:{value:new Color(color)},opacity:{value:opacity}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}',
    fragmentShader:'varying vec2 vUv;uniform vec3 color;uniform float opacity;void main(){float d=length(vUv*2.-1.);float a=pow(max(0.,1.-d),2.);gl_FragColor=vec4(color,a*opacity);}'}));
}
export function lcdMaterial(own,clock){
  return own(new ShaderMaterial({toneMapped:false,uniforms:{time:clock},vertexShader:vertex,
    fragmentShader:`varying vec2 vUv;uniform float time;${spectrum}
    void main(){vec2 p=vUv*2.-1.;float r=length(p*vec2(1.15,1.));float a=atan(p.y,p.x);
      float circle=1.-smoothstep(.015,.04,abs(r-.61));
      float ticks=step(.75,fract((a+3.14159)*12.))*step(.67,r)*(1.-step(.73,r));
      float rotor=pow(max(0.,cos(a-time*.6)),7.)*circle;
      float grid=(1.-smoothstep(.02,.06,abs(fract(vUv.x*16.)-.5)))*.04;
      vec3 c=vec3(.01,.04,.09)+spectrum(a/6.28)*circle*.55+vec3(.25,.8,1.)*(ticks*.5+rotor*.65+grid);
      float cross=(1.-smoothstep(.015,.03,min(abs(p.x),abs(p.y))))*(1.-smoothstep(.2,.26,r));
      c+=vec3(.2,.7,1.)*cross;gl_FragColor=vec4(c*(.96+.04*sin(vUv.y*400.)),1.);
    }`}));
}
