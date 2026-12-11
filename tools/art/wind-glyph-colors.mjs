import {windGlyphFill} from '../../source/src/data/starter-characters.js';

// Use 风's #87bbff fill for both evolution routes. Keep alpha and dark ink.
export function blueWindPixels(pixels,width,regions){
  let changed=false;
  for(const {left,top,width:w,height:h} of regions){
    for(let y=top;y<top+h;y++)for(let x=left;x<left+w;x++){
      const i=(y*width+x)*4;
      if(!pixels[i+3]||pixels[i]<=pixels[i+2])continue;
      const fill=(pixels[i]-pixels[i+2])/(255-51);
      pixels[i]=Math.round(pixels[i]+(windGlyphFill[0]-255)*fill);
      pixels[i+1]=Math.round(pixels[i+1]+(windGlyphFill[1]-89)*fill);
      pixels[i+2]=Math.round(pixels[i+2]+(windGlyphFill[2]-51)*fill);
      changed=true;
    }
  }
  return changed;
}
