import {DeviceFxThree as T} from '../vendor/three-DmSYIDKK.js';
import frames from '../../../resources/public/config/spirit-decoration-masks.json' with {type:'json'};

// Two frame-local cutouts follow the decorative flames across all 320 cels.
// The tiny lookup is shared by the hero, enemies and motion ghosts; the source
// atlas and the character's hat, hands and animation remain intact.
export function createSpiritDecorationMask(){
  const texture=new T.DataTexture(new Uint8Array(frames.flat(2)),40,16);
  texture.generateMipmaps=false;
  texture.minFilter=texture.magFilter=1003;
  texture.needsUpdate=true;
  return texture;
}
export const spiritDecorationMask=`
  vec2 spiritFrame=floor(vec2(vUv.x,1.-vUv.y)*vec2(20.,16.));
  vec2 spiritCell=fract(vec2(vUv.x,1.-vUv.y)*vec2(20.,16.))*160.;
  vec2 spiritLookup=vec2((spiritFrame.x*2.+.5)/40.,(spiritFrame.y+.5)/16.);
  vec4 spiritLeft=texture2D(zxSpiritDecoration,spiritLookup)*255.;
  vec4 spiritRight=texture2D(zxSpiritDecoration,spiritLookup+vec2(1./40.,0.))*255.;
  if(all(greaterThanEqual(spiritCell,spiritLeft.xy-.35))&&all(lessThan(spiritCell,spiritLeft.zw+.35)))discard;
  if(all(greaterThanEqual(spiritCell,spiritRight.xy-.35))&&all(lessThan(spiritCell,spiritRight.zw+.35)))discard;
`;
