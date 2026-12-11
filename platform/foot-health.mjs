// A moving health bar on iOS uploads plain RGBA bytes. Its position can then
// change every frame without reading or transferring a native 2D canvas.
const digits={
  '0':'111101101101111','1':'010110010010111','2':'111001111100111',
  '3':'111001111001111','4':'101101111001001','5':'111100111001111',
  '6':'111100111101111','7':'111001010010010','8':'111101111101111',
  '9':'111101111001111','+':'000010111010000',
};
const outline=[82,60,48,255],empty=[104,91,78,255],green=[172,217,121,255],
  low=[245,131,102,255],shield=[174,228,233,255],cream=[255,250,228,255],ink=[61,51,44,255];

export function footHealthPixels(width,height,{fraction,current,maximum,bonus},reuse){
  const length=width*height*4;
  const pixels=reuse?.length===length?reuse:new Uint8Array(length);
  pixels.fill(0);
  const points=Math.max(0,Number(bonus)||0);
  const life=Math.min(1,Math.max(0,fraction)),extra=points/(Math.max(1,maximum)+points);
  const fill=(1-extra)*life,lifeInk=life<.3?low:green;
  // Coverage at the two rounded ends is symmetric. The clear margin leaves
  // the bar visibly separated from the feet at every screen scale.
  for(let y=0;y<height;y++){
    const dy=Math.abs((y+.5)*20/height-10);
    if(dy>=8)continue;
    const edge=8-Math.sqrt(64-dy*dy);
    const inner=dy<6?8-Math.sqrt(36-dy*dy):44;
    for(let x=0;x<width;x++){
      const px=(x+.5)*88/width,inset=Math.min(px,88-px);
      if(inset<edge)continue;
      const progress=(px-2)/84;
      let color=outline;
      if(inset>=inner)color=progress<fill?lifeInk:progress<fill+extra?shield:empty;
      pixels.set(color,(y*width+x)*4);
    }
  }
  const text=String(current)+(bonus?' +'+bonus:'');
  const dot=Math.max(1,Math.floor(Math.min(height/9,(width-8)/(text.length*4-1))));
  const left=Math.floor((width-dot*(text.length*4-1))/2),top=Math.floor((height-dot*5)/2);
  for(const border of [1,0]){
    const color=border?cream:ink;
    for(let i=0;i<text.length;i++){
      const glyph=digits[text[i]];
      if(!glyph)continue;
      for(let bit=0;bit<15;bit++){
        if(glyph[bit]!=='1')continue;
        const x0=left+(i*4+bit%3)*dot,y0=top+Math.floor(bit/3)*dot;
        for(let y=y0-border;y<y0+dot+border;y++)
          for(let x=x0-border;x<x0+dot+border;x++)
            if(x>=0&&x<width&&y>=0&&y<height)pixels.set(color,(y*width+x)*4);
      }
    }
  }
  return pixels;
}
