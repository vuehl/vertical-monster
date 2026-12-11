import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from 'linkedom/worker';
import {installSurfaces} from '../../platform/surfaces.mjs';
import {paint} from '../../platform/paint.mjs';
import {journeyScene} from '../../source/src/ui/journey-scene.js';

function fixture(t,resolvePath,loadIcon){
  const previous=globalThis.wx,images=[],requests=[],draws=[];
  const context=new Proxy({drawImage:(...args)=>draws.push(args)},{get:(obj,key)=>obj[key]??(()=>{})});
  globalThis.wx={createImage(){const image={width:40,height:32};images.push(image);return image;},
    createOffscreenCanvas:()=>({width:1,height:1,getContext:()=>context})};
  t.after(()=>{globalThis.wx=previous;});
  const {document:doc}=D.parseHTML('<html><body><canvas id="game"></canvas></body></html>');
  const view={x:0,y:0,w:100,h:100,width:100,height:100};
  const api=installSurfaces(D,doc,{canvas:{},files:{loadIcon,resolvePath:src=>{
    requests.push(src);return resolvePath?resolvePath(src):Promise.resolve('/local/'+src);
  }}},{platform:'devtools'});
  const draw=(img,options={})=>paint({context},[{el:img,tag:'img',x:0,y:0,w:32,h:32,
    opacity:1,s:{},clip:{x:0,y:0,r:100,b:100},...options}],view,1);
  return {doc,images,requests,draws,draw,...api};
}

test('unused, transparent and clipped UI images never request or decode files',async t=>{
  const f=fixture(t),img=f.doc.createElement('img');img.src='portrait.png';
  f.draw(img);assert.equal(f.images.length,0,'Detached cards must stay unloaded');
  f.doc.body.append(img);f.draw(img,{opacity:0});f.draw(img,{x:110});
  assert.deepEqual(f.requests,[]);assert.equal(f.images.length,0);
  f.draw(img);f.draw(img);
  assert.deepEqual(f.requests,['portrait.png']);assert.equal(f.images.length,1,'Repeated frames coalesce');
  await Promise.resolve();assert.equal(f.images[0].src,'/local/portrait.png');
  f.images[0].onload();f.draw(img);
  assert.ok(img.complete);assert.equal(img.naturalWidth,40);assert.equal(f.draws.length,1);
  assert.equal(f.draws[0][0],f.images[0],'Visible pictures use the decoded native image');
});

test('standalone Image loads eagerly for atlases and WebGL textures',async t=>{
  const f=fixture(t),img=new f.Image();let loaded=false;
  img.onload=()=>{loaded=true;};img.src='atlas.png';
  assert.deepEqual(f.requests,['atlas.png']);assert.equal(f.images.length,1);
  await Promise.resolve();f.images[0].onload();
  assert.ok(loaded&&img.complete);assert.equal(img.naturalHeight,32);
});

test('drafts reuse decoded stock on their first paint and retry a failed warmup',async t=>{
  const f=fixture(t),src='assets/ui-paper/upgrade-legendary.webp';
  f.prepareDraftPrints();f.prepareDraftPrints();
  await Promise.resolve();
  const first=f.images.find(image=>image.src==='/local/'+src);
  assert.equal(f.requests.filter(path=>path===src).length,1);
  for(const image of f.images)if(image===first)image.onerror();else image.onload();
  await new Promise(resolve=>setImmediate(resolve));
  const make=()=>{const img=f.doc.createElement('img');img.src=src;f.doc.body.append(img);f.draw(img);return img;};
  const a=make(),b=make();await Promise.resolve();
  const retry=f.images.at(-1);retry.onload();await new Promise(resolve=>setImmediate(resolve));
  assert.ok(a.complete&&b.complete);a.src='';
  const c=make();
  assert.ok(c.complete&&c._surface===b._surface&&c._surface===retry);
  assert.equal(f.requests.filter(path=>path===src).length,2);
});

test('packed UI icons draw just their tile and expose its size to canvas users',async t=>{
  const page={width:128,height:64},tileCanvas={width:32,height:32};
  const region={image:page,x:96,y:32,width:32,height:32,surface:()=>tileCanvas};
  const f=fixture(t,null,()=>Promise.resolve(region)),img=f.doc.createElement('img');
  img.src='assets/ui/icons/coin.png';f.doc.body.append(img);f.draw(img);
  await Promise.resolve();f.draw(img);
  assert.equal(img.naturalWidth,32);assert.equal(img.height,32);
  assert.deepEqual(f.draws,[[page,96,32,32,32,0,0,32,32]]);
  f.doc.createElement('canvas').getContext('2d').drawImage(img,10,15);
  assert.deepEqual(f.draws[1],[tileCanvas,10,15]);
  img.src='';
  assert.equal(page.src,undefined,'Removing an icon must leave its shared atlas intact');
});

test('replaced image sources discard unused work and ignore stale async loads',async t=>{
  const pending=new Map(),f=fixture(t,src=>new Promise(resolve=>pending.set(src,resolve)));
  const img=f.doc.createElement('img');img.src='unused.png';img.src='first.png';f.doc.body.append(img);f.draw(img);
  const stale=f.images[0].onload;img.src='second.png';f.draw(img);
  assert.deepEqual(f.requests,['first.png','second.png']);
  pending.get('first.png')('/local/first.png');pending.get('second.png')('/local/second.png');await Promise.resolve();
  assert.equal(f.images[0].src,undefined);assert.equal(f.images[1].src,'/local/second.png');
  stale();assert.equal(img.complete,false);f.images[1].onload();assert.equal(img.complete,true);
  img.src='';f.draw(img);assert.equal(img._surface,null);assert.equal(f.images.length,2);
  assert.equal(f.images[1].src,'','Clearing a private image releases the native source');
});

test('native entry uses one poster, releases the detached menu and remounts after a late decode',async t=>{
  const f=fixture(t);
  const previous={document:globalThis.document,window:globalThis.window,Image:globalThis.Image};
  Object.assign(globalThis,{document:f.doc,Image:f.Image,window:{
    nativeUI:true,innerWidth:390,innerHeight:844,devicePixelRatio:3,addEventListener(){},
  }});
  t.after(()=>Object.assign(globalThis,previous));
  const scene=journeyScene(),page=f.doc.createElement('section');
  const poster='assets/ui-paper/loading-poster.webp',desk='assets/ui-paper/camp-portal.webp';
  page.classList.add('zx-loading-screen');f.doc.body.append(page);scene.mount(page);
  const background=page.firstChild;
  assert.deepEqual(f.requests,[poster]);
  await Promise.resolve();f.images[0].onload();
  assert.equal(background.width*background.height,1);
  assert.equal(background._loadingPoster._surface,f.images[0]);
  scene.releaseDetached();
  assert.ok(background.isConnected);
  page.remove();scene.releaseDetached();
  assert.equal(background.parentNode,null);assert.equal(background._loadingPoster,null);assert.equal(f.images[0].src,'');

  page.classList.remove('zx-loading-screen');page.dataset.page='home';f.doc.body.append(page);scene.mount(page);
  await Promise.resolve();
  assert.deepEqual(f.requests,[poster,desk]);
  const late=f.images[1].onload;
  page.classList.add('zx-loading-screen');scene.mount(page);
  await Promise.resolve();late();f.images[2].onload();
  assert.equal(f.images[1].src,'');
  assert.equal(background.width*background.height,1);
  assert.equal(background._loadingPoster._surface,f.images[2]);
  page.remove();scene.releaseDetached();
  assert.equal(f.images[2].src,'');assert.equal(background.parentNode,null);
});

test('visible image errors can switch to a fallback without loading hidden replacements',async t=>{
  const f=fixture(t),img=f.doc.createElement('img');f.doc.body.append(img);
  img.onerror=()=>{img.src='fallback.png';};img.src='missing.png';f.draw(img);await Promise.resolve();
  f.images[0].onerror();assert.deepEqual(f.requests,['missing.png']);
  f.draw(img,{x:110});assert.equal(f.images.length,1);
  f.draw(img);await Promise.resolve();f.images[1].onload();
  assert.deepEqual(f.requests,['missing.png','fallback.png']);assert.ok(img.complete);
});
