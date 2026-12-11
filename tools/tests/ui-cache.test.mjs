import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createUIFrameCache} from '../../platform/ui-cache.mjs';
import {createCanvasLayer,createControlLayer} from '../../platform/control-layer.mjs';

function fixture(animated=false,staticArt=false){
  const counts={layouts:0,paints:0},cache=createUIFrameCache();
  const layout={refresh:()=>{counts.layouts++;return animated?[{tag:'canvas',el:{dataset:{static:String(staticArt)}},opacity:1,x:0,y:0,w:10,h:10,clip:{x:0,y:0,r:100,b:100}}]:[];}};
  return {cache,counts,draw:(now,state)=>cache.draw(now,state,layout,()=>counts.paints++)};
}
test('an unchanged menu reuses its layout and uploaded pixels',()=>{
  const f=fixture();for(let t=0;t<1000;t+=16)f.draw(t);
  assert.deepEqual(f.counts,{layouts:1,paints:1});
});
test('animated portraits repaint without rebuilding menu layout',()=>{
  const f=fixture(true);for(let t=0;t<=960;t+=16)f.draw(t);
  assert.deepEqual(f.counts,{layouts:1,paints:13});
});

test('static canvas artwork stays cached until explicitly invalidated',()=>{
  const f=fixture(true,true);for(let t=0;t<1000;t+=16)f.draw(t);
  assert.deepEqual(f.counts,{layouts:1,paints:1});
  f.cache.invalidate(false,true);f.draw(1000);
  assert.deepEqual(f.counts,{layouts:1,paints:2});
});
test('iOS foot health follows the player without canvas readback or an upload on movement',()=>{
  const surface={width:176,height:40,getContext(){throw Error('Unexpected health canvas readback');}};
  const el={isConnected:true,dataset:{uiLayer:'health'},style:{},_surface:surface,
    _footHealth:{fraction:1,current:80,maximum:80,bonus:0}};
  const layer=createCanvasLayer(()=>surface,'health',{slot:2,movable:true,uploadPixels:true});
  layer.capture([{el,x:10,y:15,w:68,h:16,opacity:1,s:{}}]);
  const draw=()=>layer.draw(null,{x:0,y:0},1,true);
  const full=draw();assert.equal(full.changed,true);assert.equal(full.pixels.length,176*40*4);
  el.style.transform='translate(12px, 5px)';
  const moved=draw();assert.equal(moved.changed,false);assert.deepEqual([moved.x,moved.y],[22,20]);
  assert.equal(moved.pixels,full.pixels);
  el._footHealth={fraction:.2,current:16,maximum:80,bonus:0};
  assert.equal(draw().changed,true);
  el.hidden=true;assert.equal(draw(),null);
  el.hidden=false;el._footHealth={fraction:1,current:80,maximum:80,bonus:0};
  assert.equal(draw().changed,true);
});
test('dragging the stick at a safe-area edge crops the same two textures',()=>{
  let paints=0;
  const context={
    setTransform(){},clearRect(){paints++;},translate(){},save(){},beginPath(){},rect(){},clip(){},restore(){},
  };
  const layer=createControlLayer(()=>({getContext:()=>context}));
  const clip={x:0,y:0,r:80,b:80};
  const knob={style:{},dataset:{}};
  const base={isConnected:true,firstElementChild:knob,dataset:{uiLayer:'stick'},
    classList:{contains:name=>name==='on'},style:{left:'5px',top:'75px'}};
  const box=(el,size)=>({w:size,h:size,tag:'div',s:{},clip,el});
  layer.capture([box(base,40),box(knob,16)]);
  const draw=()=>layer.draw({},{x:3,y:4},2,true);
  const [disc,thumb]=draw();
  assert.deepEqual(disc.sourceRect,{x:38,y:0,width:58,height:58});
  assert.equal(disc.x,6);
  assert.equal(disc.y+disc.height,168);
  for(let dx=0;dx<=10;dx++){
    knob.style.transform='translate('+dx+'px, '+dx+'px)';
    draw();
    assert.equal(thumb.changed,false);
    assert.equal(thumb.y+thumb.height,168);
  }
  assert.equal(paints,2);
});
test('HUD mutations coalesce, while input and screen changes flush immediately',()=>{
  const f=fixture();f.draw(0,'play');
  for(let t=16;t<80;t+=16){f.cache.invalidate();f.draw(t,'play');}
  assert.equal(f.counts.layouts,1);
  f.draw(80,'play');assert.equal(f.counts.layouts,2);
  f.cache.invalidate(true,true);f.draw(81,'play');assert.equal(f.counts.layouts,3);
  f.draw(82,'paused');assert.equal(f.counts.layouts,4);
  f.cache.invalidate(false,true);f.draw(83,'paused');assert.deepEqual(f.counts,{layouts:4,paints:5});
});
