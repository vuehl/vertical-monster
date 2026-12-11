// A silhouette glow on the existing animated cutout, bounded to its atlas
// cell. Sample the same decoration mask so removed flames cannot glow again.
export const spiritBurstGlow=decorated=>`
uniform float uSpiritBurst;
uniform float uTime;
${decorated?'uniform sampler2D zxSpiritDecoration;':''}
varying vec4 vRect;
float spiritAlpha(vec2 uv){
  vec2 low=min(vRect.xy,vRect.zw),high=max(vRect.xy,vRect.zw);
  if(any(lessThan(uv,low))||any(greaterThan(uv,high)))return 0.;
  ${decorated?`
  vec2 frame=floor(vec2(uv.x,1.-uv.y)*vec2(20.,16.));
  vec2 cell=fract(vec2(uv.x,1.-uv.y)*vec2(20.,16.))*160.;
  vec2 lookup=vec2((frame.x*2.+.5)/40.,(frame.y+.5)/16.);
  vec4 left=texture2D(zxSpiritDecoration,lookup)*255.;
  vec4 right=texture2D(zxSpiritDecoration,lookup+vec2(1./40.,0.))*255.;
  if(all(greaterThanEqual(cell,left.xy-.35))&&all(lessThan(cell,left.zw+.35)))return 0.;
  if(all(greaterThanEqual(cell,right.xy-.35))&&all(lessThan(cell,right.zw+.35)))return 0.;
  `:''}
  return texture2D(zxGlyph,uv).a;
}
vec4 spiritGlow(vec4 ink){
  if(uSpiritBurst<=0.)return ink;
  vec2 nearStep=(vRect.zw-vRect.xy)*.028,farStep=nearStep*2.6;
  float nearA=0.,farA=0.;
  for(int i=0;i<8;i++){
    float a=float(i)*.78539816;vec2 dir=vec2(cos(a),sin(a));
    nearA+=spiritAlpha(vUv+dir*nearStep);
    farA+=spiritAlpha(vUv+dir*farStep);
  }
  float glow=(nearA*.13+farA*.055)*uSpiritBurst*(.88+.12*sin(uTime*4.));
  float outside=clamp(glow,0.,.82)*(1.-ink.a);
  float alpha=ink.a+outside;
  vec3 colour=vec3(.32,.82,1.);
  return vec4((ink.rgb*ink.a+colour*outside)/max(alpha,.001),alpha);
}`;
