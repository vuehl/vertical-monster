// The coordinate atlas stores geometric surfaces. Read its discrete layer ID
// before filtering the coordinates so a texel on the horn cannot sample the scalp.
export const oniSlamPaint=`
uniform sampler2D uOniViews;
uniform sampler2D uOniWarp;
uniform vec2 uOniWarpSize;
uniform vec4 uOniTiles;
float oniLayer(vec4 field){
  return field.b>.47?2.:step(.5,field.g);
}
vec4 oniLayerSample(vec2 tile,vec2 uv,float horn){
  if(horn>.5&&(uv.y>=.4375||uv.x<.25||uv.x>.75))return vec4(0.);
  vec2 at=vec2((tile.x+uv.x)*.25,1.-.5*(tile.y+(horn+uv.y)/1.4375));
  return texture2D(uOniViews,at);
}
vec4 oniSlamPixel(){
  vec4 wind=texture2D(zxGlyph,vUv);
  vec2 position=vec2(vUv.x,2.*vUv.y-1.)*uOniWarpSize-.5;
  vec2 base=(floor(position)+.5)/uOniWarpSize,f=fract(position);
  vec2 stepUV=1./uOniWarpSize;
  vec4 a=texture2D(uOniWarp,base),b=texture2D(uOniWarp,base+vec2(stepUV.x,0.));
  vec4 c=texture2D(uOniWarp,base+vec2(0.,stepUV.y)),d=texture2D(uOniWarp,base+stepUV);
  vec4 weights=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y)*vec4(a.a,b.a,c.a,d.a);
  float coverage=dot(weights,vec4(1.));
  if(coverage<.005)return wind;
  vec4 id=vec4(oniLayer(a),oniLayer(b),oniLayer(c),oniLayer(d));
  float best=max(max(weights.x,weights.y),max(weights.z,weights.w));
  float layer=best==weights.x?id.x:best==weights.y?id.y:best==weights.z?id.z:id.w;
  weights*=1.-step(vec4(.5),abs(id-layer));
  weights/=max(dot(weights,vec4(1.)),.0001);
  float code=dot(weights,vec4(a.b,b.b,c.b,d.b))*255.,back=mod(layer,2.),horn=step(1.5,layer);
  vec2 local=clamp(.5+(vec2(vLocal.x,1.-vLocal.y)-.5)*1.5,.001,.999);
  bool upright=code<8.;
  float y=upright?mix(local.y,1.-local.y,back):dot(weights,vec4(a.r,b.r,c.r,d.r));
  vec2 tile=mix(uOniTiles.xy,uOniTiles.zw,back),uv=vec2(mix(local.x,1.-local.x,back),y);
  vec4 body;
  if(horn>.5){
    float u=dot(weights,vec4(a.g,b.g,c.g,d.g));
    vec2 materialUV=(vec2(4.5)+vec2(111.*u,191.*y))/512.;
    body=texture2D(uOniViews,vec2((tile.x+materialUV.x)*.25,1.-.5*(tile.y+(1.+materialUV.y)/1.4375)));
  }else body=oniLayerSample(tile,uv,0.);
  if(upright){
    vec4 top=oniLayerSample(tile,uv,1.);
    float below=body.a*(1.-top.a),total=top.a+below;
    body=vec4((top.rgb*top.a+body.rgb*below)/max(.0001,total),total);
  }else{
    float shade=clamp((code-mix(16.,160.,horn))/64.,0.,1.);
    vec3 ink=horn>.5?vec3(.007,.006,.008):mix(vec3(.020,.019,.022),vec3(.012,.012,.015),smoothstep(.35,.72,y));
    body.rgb=mix(ink,body.rgb,(1.-shade)*smoothstep(0.,.6,body.a));
    body.a=smoothstep(.22,.78,coverage);
  }
  float visible=body.a*(1.-wind.a),total=visible+wind.a;
  return vec4((body.rgb*visible+wind.rgb*wind.a)/max(total,.0001),total);
}`;
