import {monsterArtRoster,monsterForWord,monsterAppearance} from '../data/monster-roster.js';
import {restoreOniPortrait,paintIntactOni} from './oni-walk-art.js';
import {prepareSpiritMenu,paintSpiritMenu} from './spirit-menu-art.js';

let portraits,ready;
let intactOni,intactOniImage;
const cache=new Map();
export function releaseGlyphCanvasCache(){cache.clear();}
export function loadIntactOni(){
  return intactOni??=readGlyphImage('xiaoheipang-slam-hd.webp')
    .then(image=>{intactOniImage=image;return image;})
    .catch(error=>{intactOni=null;throw error;});
}

function readGlyphImage(filename){
  return new Promise((resolve,reject)=>{
    const image=new Image();let done=false;
    const finish=error=>{
      if(done)return;done=true;clearTimeout(timer);image.onload=image.onerror=null;
      if(error)reject(error);else resolve(image);
    };
    const timer=setTimeout(()=>finish(Error('怪物图集读取超时：'+filename)),12000);
    image.onload=()=>finish();image.onerror=()=>finish(Error('怪物图集加载失败：'+filename));
    image.src='assets/glyphs/'+filename;
  });
}
export function loadGlyphImage(filename){
  if(filename==='xiaoheipang-slam-hd.webp')return loadIntactOni();
  if(filename==='monster-portraits.webp')return Promise.all([readGlyphImage(filename),loadIntactOni()])
    .then(([image,views])=>restoreOniPortrait(image,views));
  return readGlyphImage(filename);
}
export function glyphAtlasReady(){
  ready??=Promise.all([loadGlyphImage('monster-portraits.webp'),prepareSpiritMenu()])
    .then(([image])=>{portraits=image;return image;},error=>{ready=null;throw error;});
  return ready;
}
export function glyphWordForSpecies(id){return monsterAppearance(id).name;}
export function drawMenuGlyph(canvas,word,large=false){
  const id=monsterForWord(word)?.id,oni=large&&id===107,spirit=large&&id===4;
  canvas.width=canvas.height=large?(oni||spirit?512:384):192;
  const ctx=canvas.getContext('2d');
  if(oni&&intactOniImage){
    ctx.imageSmoothingQuality='high';paintIntactOni(ctx,intactOniImage,0,0,0,canvas.width);
  }else if(!(spirit&&paintSpiritMenu(ctx,0,0,canvas.width)))ctx.drawImage(glyphCanvas(word),0,0,canvas.width,canvas.height);
}
export function glyphCanvas(word){
  const actor=monsterForWord(word)??monsterArtRoster[0];
  if(cache.has(actor.id))return cache.get(actor.id);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
  if(portraits){
    const index=monsterArtRoster.indexOf(actor);
    canvas.getContext('2d').drawImage(portraits,index*192,0,192,192,0,0,192,192);
    cache.set(actor.id,canvas);
  }
  return canvas;
}
