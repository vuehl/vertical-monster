// Bake the original paintings into a single background draw for the mobile battlefield.
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import {artImage} from './art-source.mjs';
const root=path.resolve(import.meta.dirname,'../..'),art=path.join(root,'resources/art/fortress');
const pub=path.join(root,'resources/public/assets'),out=path.join(pub,'env/fortress');
await fs.mkdir(out,{recursive:true});
const uri=async(name,width,trim=false)=>{
  let image=sharp(artImage(path.join(art,name+'.png')));
  if(trim)image=image.trim({threshold:10});
  return 'data:image/png;base64,'+(await image.resize({width}).png().toBuffer()).toString('base64');
};
const floor=await uri('slate',384),wall=await uri('parapet',560,true),vista=await uri('vista',1360);
const W=1536,H=1664,left=324,right=1212,top=450,bottom=1226;
let seed=3721;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const sprite=(href,x,y,w,h,more='')=>'<image xlink:href="'+href+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="none" '+more+'/>';
const silhouette=(y,color,n)=>{
  let d='M0 1664 L0 '+y;
  for(let x=0;x<=W;x+=W/n){const t=y+Math.round(rand()*46);
    d+=' L'+x+' '+t+' v-19 h9 v15 h13 v-26 l8 -8 8 8 v28 h18 v-9 h9 v15';}
  return '<path fill="'+color+'" d="'+d+' L1536 1664Z"/>';
};
const slab='M352 450 H1184 L1212 478 V1198 L1184 1226 H352 L324 1198 V478Z';
const north='<g>'+[0,1,2,3].map(i=>sprite(wall,313+i*226,399,228,64)).join('')+'</g>';
const rail=(x)=>Array.from({length:21},(_,i)=>{
  const y=463+i*36;
  return '<path d="M'+x+' '+y+'l10 -5 10 5 0 33 -10 6 -10 -6z" fill="'+(i%4?'#525576':'#737494')+'" stroke="#312c49" stroke-width="2"/>'+
    '<path d="M'+(x+4)+' '+(y+1)+'l6 -3 6 3 -6 4z" fill="#9996ae"/>';
}).join('');
const rune=(x,y,s)=>'<g transform="translate('+x+' '+y+') scale('+s+')" fill="none" stroke="#b1b4cb" stroke-width="1.5" opacity=".32"><path d="M0 -12 8 0 0 12 -8 0z M-15 0h8M7 0h8M0 -6v12"/></g>';
const runes=Array.from({length:19},(_,i)=>rune(356+i*45,486,.66)+rune(356+i*45,1194,.66)).join('');
const sky=Array.from({length:158},()=>{const x=rand()*W,y=rand()*H,r=.4+rand()*1.5;return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#c2acd9" opacity="'+(.2+rand()*.36)+'"/>';}).join('');
const debris=Array.from({length:36},(_,i)=>{
  const x=355+rand()*826,y=475+rand()*709,s=.48+rand()*.72;
  const sprigs=i%3===0?'<path d="M1 1l-6-10 4 2 3 8 2-15 2 2 -1 15 6-9 -3 8 7-4 -7 7z" fill="#a08b65" stroke="#50404b"/>':'';
  return '<g transform="translate('+x+' '+y+') scale('+s+')" opacity=".62"><path d="M-12 2l5 -4 4 4 -1 2h-8z M1 4l7 -7 7 6 -2 3z" fill="#676381" stroke="#302d46"/><path d="M-12 2l5-4 2 2m7 4 6-7 3 3" fill="none" stroke="#8f859c"/>'+sprigs+'</g>';
}).join('');
const scene='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'"><defs>'+
  '<linearGradient id="night" x2=".15" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#141221"/><stop offset=".31" stop-color="#423455"/><stop offset=".61" stop-color="#282033"/><stop offset="1" stop-color="#161424"/></linearGradient>'+
  '<pattern id="stone" width="166" height="153" patternUnits="userSpaceOnUse">'+sprite(floor,0,0,166,153)+'</pattern>'+
  '<radialGradient id="lamp"><stop stop-color="#ac65e7" stop-opacity=".30"/><stop offset="1" stop-color="#8245c1" stop-opacity="0"/></radialGradient>'+
  '<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#372844" stop-opacity=".40"/><stop offset=".27" stop-color="#9c6d91" stop-opacity=".10"/><stop offset=".72" stop-color="#56436f" stop-opacity=".05"/><stop offset="1" stop-color="#262138" stop-opacity=".32"/></linearGradient></defs>'+
  '<rect width="100%" height="100%" fill="url(#night)"/>'+sky+silhouette(328,'#362a46',22)+silhouette(371,'#282539',17)+sprite(vista,0,-294,W,768)+
  '<path d="'+slab+'" transform="translate(0 22)" fill="#1d1a2a" stroke="#191823" stroke-width="10"/><path d="'+slab+'" fill="url(#stone)" stroke="#5c5474" stroke-width="9"/><path d="'+slab+'" fill="url(#edge)"/>'+
  '<path d="M362 477h812l15 16v691l-16 18H361l-17-18V494Z" fill="none" stroke="#9e8b9d" opacity=".45" stroke-width="3"/>'+runes+
  '<g transform="translate(768 822) scale(1 .83)" fill="none" stroke="#ac97b4" opacity=".29"><circle r="79" stroke-width="2.5"/><circle r="70"/><path d="M0 -92 13 -24 83 0 13 24 0 92 -13 24 -83 0 -13 -24z M0 -68l45 68 -45 68 -45 -68z"/><circle r="14"/></g>'+
  debris+rail(left-3)+rail(right-17)+north+Array.from({length:4},(_,i)=>'<ellipse cx="'+(482+i*226)+'" cy="469" rx="67" ry="42" fill="url(#lamp)"/>').join('')+
  '<path d="M335 1204l21 17h823l22-17 -9 19 -14 9H354l-20-12z" fill="#615571" stroke="#282034" stroke-width="3"/></svg>';
const image=await sharp(Buffer.from(scene)).png().toBuffer();
await sharp(image).webp({quality:80,effort:6}).toFile(path.join(out,'courtyard.webp'));
await sharp(image).extract({left:320,top:432,width:896,height:800}).resize(336,300).webp({quality:72}).toFile(path.join(out,'map.webp'));
await sharp(artImage(path.join(art,'rune-arch.png'))).trim({threshold:12}).resize({width:512}).webp({quality:88,alphaQuality:96}).toFile(path.join(out,'rune-arch.webp'));
await sharp(path.join(art,'rune-doors.svg')).resize({width:384}).webp({quality:88}).toFile(path.join(out,'rune-doors.webp'));
const arch=await sharp(artImage(path.join(art,'arch.png'))).trim({threshold:12}).resize({width:74}).png().toBuffer();
const thumb=await sharp(image).extract({left:414,top:376,width:866,height:422}).resize(640,312).png().toBuffer();
await sharp(thumb).composite([{input:arch,left:550,top:192}]).webp({quality:83}).toFile(path.join(pub,'ui-paper/fortress-journey.webp'));
