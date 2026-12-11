import {glyphCanvas} from '../actors/paper-glyph-art.js';
import {slamCardFragments} from '../effects/ultimate-cast-layout.js';

// Each atlas has one 480px portrait at the top left, a 960 × 288 painted strip, then
// four 128px brush glyphs. The skill definition supplies the displayed name.
const cards={
  'oni-slam':{src:'assets/ui-paper/oni-slam-cutin.webp',glyphs:'回旋重砸',duration:.94,
    height:378,top:98,bottom:272,flare:91.5,tilt:-.045,edge:'#e3a94b',light:'#fff1b6',ink:'#201b1c'},
  'spirit-burst':{src:'assets/ui-paper/spirit-burst-cutin.webp',glyphs:'火力全开',duration:1.08,
    height:450,top:196,bottom:386.5,flare:0,tilt:-.14,edge:'#3cbde9',light:'#dcfcff',ink:'#0c1b38'},
};
const width=800,images=new Map();
const unit=n=>Math.max(0,Math.min(1,n));
const easeOut=n=>1-(1-unit(n))**3;

export function prepareHeroCutIn(theme){
  const card=cards[theme];
  if(!card)return null;
  if(!images.has(theme)){
    const image=new Image();
    const art={card,image,plate:null};
    images.set(theme,art);
    image.onload=()=>{
      const plate=makeBackplate(card,image);
      if(window.prepareHeroCutInTexture){
        art.sheet=makeCutInSheet(card,image,plate);
        window.prepareHeroCutInTexture(art.sheet);
      }else art.plate=plate;
    };
    image.onerror=()=>images.delete(theme);
    image.src=card.src;
  }
  return images.get(theme);
}

function polygon(c,points,fill){
  c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
}
function band(c,{top,bottom,flare},inset,fill){
  polygon(c,[[-3,top+inset],[width+3,top+inset],[width+3,bottom+flare-inset],[-3,bottom-inset]],fill);
}
function makeBackplate(card,image){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=card.height;
  const c=canvas.getContext('2d');
  const {top,bottom,flare,edge,light,ink}=card;
  c.save();c.transform(1,card.tilt,0,1,0,0);
  band(c,card,-8,ink);band(c,card,-4,edge);
  c.save();band(c,card,0);c.clip();
  c.fillStyle=ink;c.fillRect(-3,top,width+6,bottom+flare-top);
  if(image)c.drawImage(image,0,480,960,288,-3,top,width+6,bottom+flare-top);
  c.restore();
  // An uneven glint keeps the two bevels separate at phone resolution.
  polygon(c,[[0,top-6],[215,top-9],[548,top-5],[800,top-6],[584,top-2],[177,top-5]],light);
  polygon(c,[[0,bottom+4],[width,bottom+flare+3],[width,bottom+flare+6],[0,bottom+7]],light);
  c.restore();
  // Mask the finished plate once so overlapping paint and bevels stay translucent.
  // Leave the centre especially clear for the airborne slam.
  const mask=c.createLinearGradient(0,0,width,0);
  for(const [at,alpha] of [[0,.54],[.28,.50],[.42,.16],[.60,.16],[.78,.47],[1,.54]]){
    mask.addColorStop(at,'rgba(0,0,0,'+alpha+')');
  }
  c.globalCompositeOperation='destination-in';
  c.fillStyle=mask;c.fillRect(0,0,width,card.height);
  return canvas;
}

function glint(c,x,y,size,color){
  c.save();c.translate(x,y);
  polygon(c,[[-size,0],[-3,-2],[0,-size*.37],[3,-2],[size,0],[3,2],[0,size*.37],[-3,2]],color);
  c.restore();
}
function railGlint(c,card,x){
  polygon(c,[[x-120,0],[x,-3],[x+92,0],[x,3]],'#edffff');
  glint(c,x,0,26,card.light);
}
function spiritRail(c,card,motion,calm){
  c.save();c.globalAlpha*=.58;c.transform(1,card.tilt,0,1,0,card.bottom);
  polygon(c,[[0,-5],[600,-8],[800,-3],[800,7],[140,8],[0,5]],'#2483d3');
  polygon(c,[[0,-1],[558,-4],[800,1],[608,3],[0,3]],card.light);
  polygon(c,[[240,14],[800,9],[800,12],[387,16]],'#67ddff');
  if(!calm)railGlint(c,card,70+650*motion);
  c.restore();
}
function slamDebris(c,card,motion){
  c.save();c.globalAlpha*=.62;
  for(const [x,y,size] of slamCardFragments){
    c.save();c.translate(x+(x-630)*motion*.22,y+(y-187)*motion*.35);
    c.rotate((motion-.3)*1.4+x);
    polygon(c,[[-size,-2],[0,-size*.55],[size,0],[2,size*.65]],'#584031');
    polygon(c,[[-size,-2],[0,-size*.55],[size,0],[-2,-1]],card.edge);
    c.restore();
  }
  c.restore();
}

function lettering(c,card,image,title,blue,offset){
  const chars=Array.from(title),size=blue?124:114,advance=blue?83:77;
  c.save();c.translate(25+offset,(card.top+card.bottom-size)/2);c.rotate(card.tilt);
  if(image&&chars.every(ch=>card.glyphs.includes(ch))){
    chars.forEach((ch,i)=>c.drawImage(image,card.glyphs.indexOf(ch)*128,768,128,128,i*advance,0,size,size));
  }else{
    const textWidth=3*advance+size;
    c.font='bold 90px "Ziling Swei",sans-serif';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=5;
    c.strokeStyle=card.ink;c.strokeText(title,4,size*.52,textWidth);
    c.fillStyle=card.light;c.fillText(title,4,size*.52,textWidth);
  }
  c.restore();
}

function cutInPixelWidth(){
  const displayWidth=Math.min(window.innerWidth,window.innerHeight*1.35);
  return Math.max(1,Math.min(width,Math.ceil(displayWidth*(window.uiPixelRatio||window.devicePixelRatio||1))));
}
// Two strips hold the plate and the foreground ink. The last row holds the
// portrait and the moving blue glint. All coordinates are in the 800px design.
function makeCutInSheet(card,image,plate){
  const sheet=document.createElement('canvas'),pixels=cutInPixelWidth(),k=pixels/width;
  sheet.width=pixels;sheet.height=Math.ceil((2*card.height+480)*k);
  const c=sheet.getContext('2d'),blue=card===cards['spirit-burst'];
  c.scale(k,k);c.drawImage(plate,0,0);
  c.save();c.translate(0,card.height);
  lettering(c,card,image,card.glyphs,blue,0);
  if(blue)spiritRail(c,card,0,true);else slamDebris(c,card,0);
  c.restore();c.translate(0,2*card.height);
  c.drawImage(image,0,0,480,480,0,0,480,480);
  if(blue){c.translate(640,32);c.globalAlpha=.58;railGlint(c,card,0);}
  return sheet;
}
function cutInMotion(progress,calm){
  const leave=unit((progress-.80)/.20)**2;
  return {enter:calm?1:easeOut(progress/.21),pose:calm?0:1-easeOut((progress-.035)/.22),
    leave,motion:calm?0:unit((progress-.12)/.72),alpha:unit(progress/.075)*(1-leave)};
}
export function heroCutInFrame(art,title,calm,p){
  if(!art.sheet||title!==art.card.glyphs)return null;
  const {enter,pose,leave,motion,alpha}=cutInMotion(p,calm);
  return {canvas:art.sheet._surface,hero:{blue:art.card===cards['spirit-burst'],height:art.card.height,
    bottom:art.card.bottom,tilt:art.card.tilt,enter,pose,leave,motion:calm?-1:motion},opacity:alpha,visible:1};
}
export function heroCutInPainter(canvas,artwork,title,word,calm){
  const {card,image}=artwork,pixels=cutInPixelWidth();
  canvas.width=pixels;canvas.height=Math.round(pixels*card.height/width);canvas.dataset.static='true';
  const c=canvas.getContext('2d'),blue=card===cards['spirit-burst'];
  c.scale(canvas.width/width,canvas.height/card.height);
  let heldArt,fallbackPlate;
  return progress=>{
    if(progress<=0)return false;
    const art=image.complete&&image.naturalWidth?image:null;
    const hold=calm&&progress>=.075&&progress<=.80;
    if(hold&&heldArt===art)return false;
    heldArt=hold?art:undefined;
    c.clearRect(0,0,width,card.height);
    const {enter,pose,leave,motion,alpha}=cutInMotion(progress,calm);
    c.save();c.globalAlpha=alpha;
    if(!calm){
      c.translate((blue?-60:76)*leave,blue?16*leave:0);
      if(enter<1){
        const front=(width+170)*enter-85;
        if(blue)polygon(c,[[width-front+74,0],[width,0],[width,card.height],[width-front-74,card.height]]);
        else polygon(c,[[0,0],[front+55,0],[front-55,card.height],[0,card.height]]);
        c.clip();
      }
    }
    const plate=art?(artwork.plate??=makeBackplate(card,art)):(fallbackPlate??=makeBackplate(card,null));
    c.drawImage(plate,0,0);
    if(!blue&&!calm)slamDebris(c,card,motion);
    c.save();c.globalAlpha*=.80;
    if(blue){
      // The hat breaks the upper edge. The robe disappears behind the lower light trail.
      polygon(c,[[0,0],[width,0],[width,card.bottom+card.tilt*width],[0,card.bottom]]);c.clip();
    }
    c.translate((blue?610:630)+43*pose-4*motion,187-17*pose);
    c.rotate(blue?-.065*pose:-.32*pose+.037*motion);
    const size=(blue?372:330)*(1+.07*pose+.014*motion);
    if(art)c.drawImage(art,0,0,480,480,-size/2,-size/2,size,size);
    else c.drawImage(glyphCanvas(word),-size/2,-size/2,size,size);
    c.restore();
    if(blue)spiritRail(c,card,motion,calm);
    lettering(c,card,art,title,blue,-43*pose);
    c.restore();
    return true;
  };
}
