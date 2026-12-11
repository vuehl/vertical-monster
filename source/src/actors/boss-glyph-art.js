// Actors use order 1. These adjacent transparent layers place only the frog's
// silhouette over its rear projectiles, with no depth test against the floor.
export const frogLayerOrder = {rearBarrage: 1.01, body: 1.02};

// Keep magnified ink strokes crisp, with a smooth transition at each texel edge.
export const bossAtlasSampling = `
vec2 bossAtlasUv(vec2 uv,vec2 texel){
  vec2 pixel=uv/texel-.5;
  vec2 blend=clamp((fract(pixel)-.5)/clamp(fwidth(pixel),.5,1.)+.5,0.,1.);
  return (floor(pixel)+blend+.5)*texel;
}`;

// 最终首领的环境光与金色边缘着色器 (Linear RGB)
// 融合要点：暗部吸收千禧青瓷/暗室冷青环境光 + 金角/额纹/黄眼自发光脉冲梦境辉光
//           + Alpha 梯度右上方梦核逆光 Rim Light + 外部幽青/暗金柔焦光晕 + 底部接地 AO
export const bossGlyphFragment = `
uniform sampler2D zxGlyph;
uniform vec2 uTexel;
uniform float uTime;
varying vec2 vUv;
varying vec4 vFx;
varying vec4 vTint;
varying vec4 vRect;
varying vec2 vLocal;
varying vec3 vWorldPos;

vec4 sampleCell(vec2 uv){
  if(uv.x<vRect.x||uv.y<vRect.y||uv.x>vRect.z||uv.y>vRect.w)return vec4(0.);
  return texture2D(zxGlyph,uv);
}
float goldWeight(vec3 c){
  return smoothstep(.32,.88,c.r+c.g*.82-c.b*2.1)*smoothstep(.16,.52,c.r);
}
void main(){
  vec4 c=sampleCell(vUv);
  float fade=(1.-clamp(-vFx.y,0.,1.))*(1.-smoothstep(.04,.26,max(vFx.y,0.)));
  float pulse=.86+.14*sin(uTime*2.4+vWorldPos.x*.35);

  // 1. 本体外部透明区：生成幽青阈限压迫光雾 + 金角/鬼眼梦境溢光 (Halation)
  if(c.a<.04){
    vec2 r1=uTexel*6.5;
    vec2 r2=uTexel*13.5;
    vec4 s1=sampleCell(vUv+vec2(r1.x,0.))+sampleCell(vUv-vec2(r1.x,0.))
           +sampleCell(vUv+vec2(0.,r1.y))+sampleCell(vUv-vec2(0.,r1.y));
    vec4 s2=sampleCell(vUv+vec2(r2.x,r2.y))+sampleCell(vUv+vec2(-r2.x,r2.y))
           +sampleCell(vUv+vec2(r2.x,-r2.y))+sampleCell(vUv+vec2(-r2.x,-r2.y));
    float haloA=(s1.a*.18+s2.a*.11);
    // 脚底略收敛光晕，防止脚下发虚
    haloA*=smoothstep(.04,.26,vLocal.y);
    if(haloA<.012)discard;
    vec3 avgRgb=(s1.rgb*s1.a+s2.rgb*s2.a*.6)/max(.001,s1.a+s2.a*.6);
    float gHalo=goldWeight(avgRgb);
    // 幽青千禧压迫雾晕 + 金角处暖金溢光
    vec3 dreadCyan=vec3(.07,.24,.26);
    vec3 goldBloom=vec3(.96,.68,.16);
    vec3 haloCol=mix(dreadCyan,goldBloom,clamp(gHalo*1.35,0.,1.));
    haloCol=mix(haloCol,vec3(1.),clamp(vFx.x,0.,1.)*.5);
    float outA=clamp(haloA*(.34+.22*gHalo)*pulse,0.,.42)*fade;
    gl_FragColor=vec4(haloCol,outA);
    return;
  }

  vec3 col=c.rgb;
  float luma=dot(col,vec3(.2126,.7152,.0722));
  float gMask=goldWeight(col);

  // 2. 暗部深度融入千禧冷青/墨绿环境阴影，赋予黑金鬼体饱满立体反光
  float darkArea=1.-smoothstep(.015,.22,luma);
  vec3 liminalEnv=vec3(.024,.068,.076);
  col=mix(col,col*vec3(.78,1.02,1.08)+liminalEnv,darkArea*.56);

  // 3. 世界空间千禧斑驳树影与荧光灯微弱呼吸联动
  float dapple=.94+.07*sin(vWorldPos.x*.72+uTime*.85)*cos(vWorldPos.z*.68-uTime*.65);
  col*=mix(dapple,1.0,gMask);

  // 4. 金角、额纹、凶戾双黄眼：梦核自发光呼吸微辉
  col+=vec3(.68,.42,.05)*gMask*(.46+.28*pulse);

  // 5. Alpha 梯度定向边缘逆光 (右上方梦境冷白过曝强光 + 左下方深青走廊反光)
  vec2 stepUv=uTexel*4.2;
  float aTR=sampleCell(vUv+vec2(stepUv.x,stepUv.y)).a;
  float aBL=sampleCell(vUv-vec2(stepUv.x,stepUv.y)).a;
  float aT =sampleCell(vUv+vec2(0.,stepUv.y*1.2)).a;
  float rimKey=clamp(c.a-min(aTR,aT),0.,1.)*smoothstep(.16,.88,vLocal.y);
  float rimBounce=clamp(c.a-aBL,0.,1.)*smoothstep(.04,.75,vLocal.y);
  col+=vec3(.58,.88,.84)*rimKey*(.56+.18*pulse);
  col+=vec3(.11,.34,.36)*rimBounce*.48;

  // 6. 脚底厚重接触 AO（牢牢踩在千禧水磨石/瓷砖上）
  float groundAO=mix(.74,1.02,smoothstep(.04,.34,vLocal.y));
  col*=mix(groundAO,1.0,gMask*.8);

  // 7. 保留异常染色与受击闪白
  col=mix(col,col*vTint.rgb*1.4+vTint.rgb*.12,vTint.w);
  col=mix(col,vec3(1.),clamp(vFx.x,0.,1.));
  gl_FragColor=vec4(col,c.a*fade);
}`;

// Preserve the authored frog cutout; apply local lighting with the shared ink pass.
export const frogGlyphFragment = `
uniform sampler2D zxGlyph;
uniform sampler2D uFrogMotion;
uniform vec4 uFrogGrid;
uniform vec4 uFrogPaws;
uniform vec2 uTexel;
varying vec2 vUv;
varying vec4 vFx;
varying vec4 vTint;
varying vec4 vRect;
varying vec2 vLocal;
varying vec2 vLook;
${bossAtlasSampling}
void main(){
  vec2 uv=vUv,pawUv=uv;
  float pawWeight=0.,edge=15.;
  float frame=mod(vLook.y,uFrogGrid.x);
  if(frame>.5){
    vec2 cell=vec2(frame,floor(vLook.y/uFrogGrid.x));
    vec2 topDown=vec2(vLocal.x,1.-vLocal.y);
    vec2 motionUv=(cell+(.5+topDown*(uFrogGrid.z-1.))/uFrogGrid.z)/uFrogGrid.xy;
    motionUv.y=1.-motionUv.y*.5;
    vec3 body=texture2D(uFrogMotion,motionUv).rgb*255.;
    vec2 offset=(body.rg-128.)/uFrogGrid.w;
    uv=clamp(uv+vec2(offset.x,-offset.y)*(vRect.zw-vRect.xy),vRect.xy,vRect.zw);
    float pawCode=floor((body.b+.01)/16.);
    edge=body.b-pawCode*16.;
    if(pawCode>.5&&topDown.y>.375){
      vec3 sole=texture2D(uFrogMotion,motionUv-vec2(0.,.5)).rgb;
      vec2 p=topDown+(sole.rg*255.-128.)/uFrogGrid.w;
      float key=pawCode-1.;
      bool rightPaw=key>=uFrogPaws.x;
      p=(p-vec2(rightPaw ? .36 : 0.,.375))/vec2(.64,.625);
      float slot=cell.y*uFrogPaws.x+mod(key,uFrogPaws.x);
      vec2 tile=vec2(mod(slot,uFrogPaws.y),floor(slot/uFrogPaws.y));
      vec2 at=vec2(2./3.)+(tile*(uFrogPaws.zw+4.)+2.5+clamp(p,0.,1.)*(uFrogPaws.zw-1.))*uTexel;
      pawUv=vec2(at.x,1.-at.y);
      pawWeight=sole.b*smoothstep(0.,.10,rightPaw?p.x:1.-p.x)*smoothstep(0.,.07,p.y);
    }
  }
  vec4 c=texture2D(zxGlyph,bossAtlasUv(uv,uTexel));
  if(pawWeight>0.){
    vec4 paw=texture2D(zxGlyph,pawUv);
    float a=mix(c.a,paw.a,pawWeight);
    float solid=min(smoothstep(7.5,10.,edge),max(c.a,paw.a));
    c=vec4(mix(c.rgb*c.a,paw.rgb*paw.a,pawWeight)/max(a,.001),max(a,solid));
  }
  float fade=(1.-clamp(-vFx.y,0.,1.))*(1.-smoothstep(.04,.26,max(vFx.y,0.)));
  c.a*=fade*smoothstep(5.,7.5,edge);
  if(c.a<.01)discard;
  c.rgb=mix(c.rgb,c.rgb*vTint.rgb*1.4+vTint.rgb*.12,vTint.w);
  c.rgb=mix(c.rgb,vec3(1.),clamp(vFx.x,0.,1.));
  gl_FragColor=c;
}`;
