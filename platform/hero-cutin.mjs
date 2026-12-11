import {slamCardFragments} from '../source/src/effects/ultimate-cast-layout.js';

// The same printed parts used by the 2D painter stay in one texture for the
// entire cast. Sample in design pixels so the wipe and the portrait share a pivot.
export const heroCutInFragment=`uniform bool heroActive;
uniform vec4 heroLayout; // card height, rail intercept, rail slope, blue theme
uniform vec4 heroMotion; // entrance, initial pose, exit, detail motion (negative for calm)
const vec2 shards[6]=vec2[6](${slamCardFragments.map(([x,y])=>'vec2('+x+'.,'+y+'.)').join(',')});
vec4 heroPart(vec2 p,vec2 size,vec2 origin){
  if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,size)))return vec4(0.);
  vec2 texels=vec2(textureSize(ui,0));
  float k=texels.x/800.;
  return texture(ui,(origin*k+clamp(p*k,vec2(.5),size*k-.5))/texels);
}
vec4 overInk(vec4 front,vec4 back){return front+back*(1.-front.a);}
mat2 undoTurn(float angle){
  float c=cos(angle),s=sin(angle);
  return mat2(c,-s,s,c);
}
vec4 heroCutIn(vec2 uv){
  float h=heroLayout.x,enter=heroMotion.x,pose=heroMotion.y,leave=heroMotion.z,m=max(0.,heroMotion.w);
  bool blue=heroLayout.w>0.,calm=heroMotion.w<0.;
  vec2 size=vec2(800.,h),p=uv*size;
  if(!calm)p-=(blue?vec2(-60.,16.):vec2(76.,0.))*leave;
  float wipe=1.;
  if(enter<1.){
    float front=970.*enter-85.;
    float edge=blue?p.x-(800.-front+74.-148.*p.y/h):front+55.-110.*p.y/h-p.x;
    wipe=clamp(.5+edge/max(fwidth(edge),.01),0.,1.);
    if(wipe<=0.)return vec4(0.);
  }
  vec4 ink=heroPart(p,size,vec2(0.));
  vec2 foreground=vec2(0.,h),hub=vec2(630.,187.);
  if(!blue&&!calm&&p.x>410.){
    for(int i=0;i<6;i++){
      vec2 center=shards[i],d=p-center-(center-hub)*vec2(.22,.35)*m;
      if(dot(d,d)<105.){ink=overInk(heroPart(center+undoTurn(1.4*m)*d,size,foreground),ink);break;}
    }
  }
  float rail=p.y-(heroLayout.y+heroLayout.z*p.x);
  vec2 center=vec2((blue?610.:630.)+43.*pose-4.*m,187.-17.*pose);
  float side=(blue?372.:330.)*(1.+.07*pose+.014*m);
  vec2 face=undoTurn(blue?-.065*pose:-.32*pose+.037*m)*(p-center)/side+.5;
  float clipFace=blue?clamp(.5-rail/max(fwidth(rail),.01),0.,1.):1.;
  ink=overInk(heroPart(face*480.,vec2(480.),vec2(0.,2.*h))*(.8*clipFace),ink);
  // The title slides independently of the lower rail and the flying shards.
  if(blue&&rail>-18.){
    ink=overInk(heroPart(p,size,foreground),ink);
    if(!calm){
      vec2 local=vec2(p.x-(70.+650.*m),rail);
      ink=overInk(heroPart(local+vec2(122.,12.),vec2(216.,24.),vec2(518.,2.*h+20.)),ink);
    }
  }else{
    vec2 word=p+vec2(43.*pose,0.);
    if(blue||word.x<430.)ink=overInk(heroPart(word,size,foreground),ink);
  }
  return ink*(opacity*wipe);
}`;
