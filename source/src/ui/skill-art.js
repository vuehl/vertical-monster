import {drawSlamMark} from './oni-slam-icon.js';
import {referenceUltimate,prepareUltimateArt,drawReferenceUltimate} from './ultimate-reference-art.js';
import {oniLandingMove} from '../actors/small-oni-impact.js';

// Paths use a 100-unit view box and the commands shared by CanvasPath and
// browser Path2D. Draw once at the destination resolution, including on cards.
const shapes=new Map();
function path(d){
  if(!shapes.has(d))shapes.set(d,new Path2D(d));
  return shapes.get(d);
}

function flame({paint,body,light,shine}){
  paint('M48 4 C74 19 57 39 73 42 C80 39 82 33 81 27 C104 67 80 94 51 95 C21 96 2 67 21 37 C20 51 31 51 34 42 C39 28 55 24 48 4 Z',body);
  paint('M51 89 C29 90 19 70 28 55 C32 63 42 62 41 51 C41 42 52 37 55 27 C67 44 53 55 64 61 C71 64 78 56 78 51 C85 69 72 89 51 89 Z',light,0);
  paint('M52 89 C40 88 35 78 43 68 C43 74 49 75 51 67 L56 55 C57 69 72 71 64 83 C61 87 57 89 52 89 Z',shine,0);
}

function tornado({paint,body,light,shine,ink}){
  paint('M16 37 C5 29 6 15 37 10 C65 4 96 12 94 26 C93 36 80 43 70 46 C90 56 69 66 61 68 C70 79 48 84 39 95 C34 88 36 80 41 74 C20 74 18 62 31 54 C14 55 6 47 16 37 Z',body);
  paint('M13 26 C13 11 76 6 87 21 C93 33 56 40 29 37 C49 35 77 29 73 23 C69 17 35 18 30 24 C29 28 43 29 56 26 C37 35 13 34 13 26 Z',shine,0);
  paint('M18 43 C36 46 64 43 81 35 C71 47 46 55 27 50 C20 49 18 46 18 43 Z M29 64 C44 67 65 58 75 51 C71 64 38 77 29 64 Z M42 84 L58 72 L46 75 Z',light,0);
  paint('M21 57 C33 59 56 54 68 48 M38 76 C44 76 54 72 61 68',null,3,ink);
}

function wing({paint,body,light,shine,ink}){
  paint('M9 89 C11 65 12 49 27 38 C40 28 65 29 91 7 C92 21 86 35 74 43 L91 37 C88 52 75 64 61 67 L76 66 C66 82 46 80 35 80 C25 80 19 87 17 93 Z',body);
  paint('M15 80 C15 55 24 40 44 36 C63 32 77 25 85 19 C76 42 54 46 39 52 C28 56 23 66 15 80 Z',shine,0);
  paint('M24 74 C39 50 60 57 81 45 C72 61 50 63 39 67 Z M32 76 L65 70 C57 76 42 76 32 76 Z',light,0);
  paint('M44 54 C56 51 68 47 76 41 M41 69 L62 66',null,3,ink);
}

function feather({paint,body,light,shine,ink}){
  paint('M25 73 C14 46 37 14 85 7 C86 19 79 35 71 42 L61 45 L71 46 C65 62 49 78 31 76 L15 92 L9 88 Z',body);
  paint('M29 63 C29 40 45 23 77 14 C64 22 48 36 29 63 Z',shine,0);
  paint('M31 70 C46 59 51 47 66 33 C60 44 57 47 52 52 L63 50 C54 65 42 71 31 70 Z',light,0);
  paint('M15 87 C34 65 43 47 64 32',null,3,ink);
}

function pinwheel({paint,body,light,shine,rotate}){
  for(let i=0;i<3;i++)rotate(i*120,()=>{
    paint('M47 54 C15 49 22 11 54 7 C71 4 90 17 94 36 C81 24 65 24 52 33 C43 39 43 48 47 54 Z',body,3.5);
    paint('M33 44 C27 22 53 2 77 19 C55 14 40 25 33 44 Z',shine,0);
    paint('M41 48 C36 30 62 18 81 26 C63 22 43 34 41 48 Z',light,0);
  });
}

// The shop uses distinct keys for the basic attack, shared moves and ultimates.
const marks={
  hop({paint,body,light,shine}){
    paint('M7 62 C7 40 93 40 93 62 C93 88 7 88 7 62 Z M24 62 C24 72 76 72 76 62 C76 54 24 54 24 62 Z',body);
    paint('M39 9 L61 9 L61 33 L78 29 L50 60 L22 29 L39 33 Z',light);
    paint('M8 34 L24 49 L11 45 Z M92 34 L76 49 L89 45 Z',shine,0);
  },
  horn({paint,body,light,shine}){
    paint('M10 65 C44 59 66 42 84 8 C93 60 57 89 19 91 Z',body);
    paint('M18 68 C49 61 72 38 79 25 C71 50 49 71 20 79 Z',light,0);
    paint('M6 29 L52 24 L40 34 Z M7 48 L38 42 L28 50 Z',shine,0);
  },
  49002({paint,body,light,shine,spark}){
    paint('M50 73 C31 60 9 48 9 29 C9 7 38 4 50 23 C62 4 91 7 91 29 C91 48 69 60 50 73 Z','#ff7486');
    paint('M17 31 C16 15 32 14 36 22 C28 21 23 26 23 34 Z',shine,0);
    paint('M12 72 L38 78 L50 87 L62 78 L88 72 L73 89 L27 89 Z',light);spark(83,60,8);
  },
  49003({paint,body,light,spark}){
    paint('M89 35 C70 4 20 12 12 50 C6 92 64 104 81 73 C99 38 52 17 36 46 C26 65 52 77 60 58 C56 62 44 58 50 50 C63 39 78 66 56 74 C29 83 15 47 43 32 C58 23 71 28 77 37 L65 40 L94 54 L95 23 Z',body);
    paint('M18 28 L4 29 L31 13 L53 8 Z',light,0);spark(17,83,8);
  },
  slam:drawSlamMark,
  fire:flame,wind:pinwheel,
  52({paint,body,light,shine,spark}){
    paint('M7 82 C20 52 39 53 29 34 C40 35 43 40 45 44 C52 29 43 23 63 14 C84 5 100 29 87 51 C74 72 59 58 47 77 L48 65 C34 78 25 68 7 82 Z',body);
    paint('M19 73 C34 60 46 64 51 46 C56 30 64 20 74 25 C88 32 81 52 65 54 C51 57 39 68 19 73 Z',light,0);
    paint('M49 57 C63 41 56 36 69 33 C81 33 73 49 64 49 Z',shine,0);
    spark(20,27,7);spark(75,77,9);
  },
  83:tornado,
  53({paint,body,light,shine,spark}){
    paint('M5 71 C18 53 32 49 38 34 L42 40 C52 27 65 28 70 12 C81 17 79 26 78 31 L91 24 C98 43 86 51 83 53 L94 53 C92 64 80 73 62 70 L70 79 C46 80 35 65 5 71 Z',body);
    paint('M12 68 C31 52 56 52 68 29 L69 40 L84 35 C82 52 67 50 67 56 L82 59 C61 73 46 55 12 68 Z',light,0);
    paint('M13 67 L57 48 L54 54 L69 51 L56 60 Z',shine,0);
    spark(27,26,8);spark(82,83,6);
  },
  126({paint,body,light,shine}){
    paint('M49 3 L61 31 L92 23 L78 39 L96 43 L67 55 L87 90 L65 79 L52 65 L33 86 L11 93 L33 56 L4 43 L21 40 L10 26 L40 32 Z',body);
    paint('M50 16 L57 40 L81 34 L61 49 L76 76 L50 56 L24 79 L40 50 L20 37 L44 41 Z',light,0);
    paint('M48 32 L54 44 L69 43 L55 50 L63 63 L50 54 L37 64 L44 50 L33 44 L47 45 Z',shine,0);
  },
  517(a){
    const {paint,body,light,place}=a;
    paint('M6 82 C10 62 3 45 23 29 C18 49 36 43 40 64 L74 51 L90 24 C85 47 98 63 90 82 C66 95 29 94 6 82 Z',body);
    paint('M11 77 L20 51 L32 72 L77 66 L87 49 L85 77 L50 86 Z',light,0);
    place(10,-1,.81,flame);paint('M7 85 L31 76 L60 77 L93 84 L52 93 Z','#81322c',3);
    paint('M13 84 L39 81 L48 85 L80 83 L54 89 L39 86 Z',light,0);
  },
  488({paint,body,light,shine}){
    paint('M5 35 L43 33 L28 15 L68 29 L61 11 L96 47 L57 89 L63 72 L17 83 L36 62 L6 64 L29 49 Z',body);
    paint('M14 41 L54 41 L44 28 L84 47 L41 72 L52 56 L17 60 L43 49 Z',light,0);
    paint('M26 46 L55 45 L54 40 L75 48 L51 59 L56 51 Z',shine,0);
  },
  98({paint,body,light,shine,spark}){
    paint('M6 46 L27 24 L46 24 L57 8 L91 8 L61 40 L84 40 L21 94 L37 58 L9 65 L22 48 Z',body);
    paint('M58 14 L81 13 L48 45 L71 45 L32 79 L47 51 L25 56 Z',shine,0);
    paint('M14 41 L29 31 L36 31 L28 40 Z M13 77 L19 68 L30 66 Z',light,0);
    spark(78,71,10);
  },
  33({paint,body,light,shine}){
    paint('M6 34 L33 36 L30 9 L50 26 L65 6 L67 30 L92 19 L80 44 L96 53 L77 60 L87 85 L63 74 L54 94 L42 72 L12 84 L26 61 L5 54 L24 47 Z',body);
    paint('M21 40 L42 43 L39 26 L55 41 L76 34 L66 48 L81 54 L61 58 L55 79 L45 60 L28 70 L37 53 Z',light,0);
    paint('M7 56 L46 44 L54 36 L65 49 L55 61 L38 57 L12 68 L27 57 Z',shine,3);
  },
  17:wing,
  403({paint,body,light,shine,spark}){
    paint('M11 35 C32 8 60 0 81 17 C102 33 93 68 63 84 C44 95 25 96 6 88 C47 81 64 57 61 39 C58 21 35 20 11 35 Z',body);
    paint('M20 27 C43 9 80 7 83 37 C85 62 58 82 27 88 C62 75 79 50 70 30 C64 18 45 14 20 27 Z',shine,0);
    paint('M13 74 C39 64 48 53 49 38 C57 57 38 72 13 74 Z',light,3);
    spark(29,45,10);
  },
  332(a){
    a.place(-2,0,.68,feather);a.place(31,33,.68,feather);a.place(10,8,.89,feather);
  },
  49001:tornado,
  50001(a){a.place(-5,22,.78,flame);a.place(36,22,.7,flame);a.place(10,0,.83,tornado);},
  50080({paint,body,light,shine,rotate}){
    for(let i=0;i<8;i++)rotate(45*i,()=>paint('M37 27 L55 4 L54 28 Z',body,3));
    paint('M50 18 C93 18 93 82 50 82 C7 82 7 18 50 18 Z',light);
    paint('M27 51 C25 27 51 19 66 32 C50 28 35 35 27 51 Z',shine,0);
  },
  50006(a){a.place(-3,8,.74,tornado);a.place(25,30,.76,wing);},
  50106(a){a.place(-2,2,.69,tornado);a.place(31,28,.72,tornado);},
};
marks[oniLandingMove.id]=marks.hop;

export function drawSkillIcon(ctx,key,x,y,side){
  if(referenceUltimate(key))return drawReferenceUltimate(ctx,key,x,y,side);
  if(!Object.hasOwn(marks,key))return false;
  ctx.save();ctx.translate(x,y);ctx.scale(side/100,side/100);
  ctx.lineJoin=ctx.lineCap='round';
  const hot=key==='fire'||[52,83,53,126,517,488,50001,50080].includes(key);
  const oni=['hop','horn',oniLandingMove.id,49002,49003,'slam'].includes(key);
  const ink=oni?'#603742':hot?'#812638':'#203e73',shine=hot?'#fffbd1':'#ffffff';
  function blend(top,middle,bottom){
    const fill=ctx.createLinearGradient(26,8,61,92);
    fill.addColorStop(0,top);fill.addColorStop(.5,middle);fill.addColorStop(1,bottom);return fill;
  }
  const body=oni?blend('#fff1bf','#ffc05b','#d57732'):hot?blend('#ffb634','#ff6320','#dc2635'):blend('#b4fff4','#4ad6df','#4773e1');
  const light=hot||oni?blend('#fffaba','#ffeb52','#ff9d19'):blend('#ffffff','#b6fff9','#77dcff');
  function paint(d,color,width=4,stroke=ink){
    const p=path(d);
    if(color){ctx.fillStyle=color;ctx.fill(p);}
    if(width){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke(p);}
  }
  function rotate(angle,draw){
    ctx.save();ctx.translate(50,50);ctx.rotate(angle*Math.PI/180);ctx.translate(-50,-50);draw();ctx.restore();
  }
  function place(x,y,scale,draw){
    ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);draw(brush);ctx.restore();
  }
  function spark(x,y,r){
    place(x,y,r/10,()=>paint('M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z',shine,2.8));
  }
  const brush={ctx,paint,body,light,shine,ink,rotate,place,spark};
  marks[key](brush);
  ctx.restore();return true;
}

export const shopSkillKey=(hero,move)=>hero===107 ? (move===33?'horn':move||'slam') : move||(hero===4?'fire':'wind');

export function skillIcon(el,key,name,cls,side){
  if(!Object.hasOwn(marks,key))return null;
  const size=side*3;
  const canvas=el('canvas',cls,[],{width:size,height:size,'data-static':'true','aria-label':name,'data-skill-art':key});
  const draw=()=>drawSkillIcon(canvas.getContext('2d'),key,0,0,size);
  if(referenceUltimate(key)){
    canvas.dataset.referenceUltimate=key;
    canvas.artReady=prepareUltimateArt().then(()=>{
      draw();canvas.dataset.artReady='true';canvas.dataset.frame='reference-'+key;
      window.invalidateUI?.();
    });
  }else draw();
  return canvas;
}
