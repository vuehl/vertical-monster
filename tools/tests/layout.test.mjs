import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom/worker';
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import path from 'node:path';
import {gameViewport} from '../../platform/viewport.mjs';
import {bootAssets} from '../build/boot-assets.mjs';

// Exercise the same Yoga layout used in the minigame, with deterministic
// glyph widths. Bundling uses the build tools' installed runtime dependencies.
const bundle=buildSync({entryPoints:[path.resolve(import.meta.dirname,'../../platform/layout.mjs')],
  bundle:true,platform:'node',format:'cjs',write:false,nodePaths:[path.join(import.meta.dirname,'../node_modules')]}).outputFiles[0].text;
const module={exports:{}};
runInNewContext(bundle,{module,exports:module.exports,require:createRequire(import.meta.url),TextDecoder,TextEncoder,Buffer,console});
const {createLayout}=module.exports;

test('four challenge slots keep the same order around the ultimate in manual and auto mode',()=>{
  const assets=bootAssets(path.resolve(import.meta.dirname,'../..'));
  const rules=JSON.parse(assets['engine/styles.json']);
  const buttons=Array.from({length:4},(_,i)=>'<button class="tc-btn zx-skill-slot" data-skill-slot="'+i+'"></button>').join('');
  for(const [auto,offsets] of [
    [false,[[13,213],[13,47],[85,89],[85,172]]],
    [true,[[77,164],[30,88],[58,103],[77,133]]],
  ]){
    const controls='zx-field-controls'+(auto?'':' manual-skills');
    const classes='zx-skill-slots'+(auto?' compact-auto':'');
    const {document}=parseHTML('<html class="zixing"><body><div id="ui"><div class="tc on"><div class="'+controls+'"><div class="challenge-cast-dock"><div class="'+classes+'">'+buttons+'</div></div></div></div></div></body></html>');
    const view={w:390,h:746};
    const layout=createLayout(document,view,{getContext:()=>({measureText:()=>({width:0})})},{regular:'test',bold:'test'},
      {rules,layout:{views:[{...view,screens:{}}],styles:[]}});
    layout.refresh();
    const parent=layout.box(document.querySelector('.zx-skill-slots'));
    const actual=[...document.querySelectorAll('[data-skill-slot]')].map(el=>{
      const box=layout.box(el);
      assert.deepEqual([box.w,box.h],auto?[20,20]:[44,44]);
      return [Math.round(parent.x+parent.w-box.x-box.w),Math.round(box.y-parent.y)];
    });
    assert.deepEqual(actual,offsets,'auto '+auto);
  }
});

function fixture(width){
  const {document}=parseHTML(`<html class="zixing"><body><div id="card" style="display:flex;flex-direction:column;text-align:center;padding:12px">
    <strong id="title">岩石沙漠</strong><small id="caption">暂未开放</small>
    <p id="description">这段说明需要在小屏幕换行后仍然保持居中显示，不能退回左侧。不同宽度的手机都应该显示完整的说明内容，第二行也应该围绕同一个中心对齐。</p>
    <div style="display:flex;align-items:center"><i style="width:44px;height:44px;flex:none"></i>
      <div style="display:flex;flex-direction:column;flex:1"><b id="row-title">伤害</b><small id="row-caption">当前 → 下一级</small></div>
    </div>
    <span id="right" style="text-align:right">00:02</span>
    <span id="explicit" style="display:flex;justify-content:flex-start">操作</span>
  </div></body></html>`);
  const ctx={measureText:text=>({width:[...text].length*10})};
  const layout=createLayout(document,{w:width,h:746},{getContext:()=>ctx},{regular:'test',bold:'test'},
    {rules:[],layout:{views:[{w:width,h:746,screens:{}}],styles:[]}});
  layout.refresh();
  const boxes=id=>{const el=document.getElementById(id);return [layout.box(el),layout.box(el.firstChild)];};
  return {boxes};
}

test('native card labels inherit centering across inline tags, nested rows and wrapped text',()=>{
  for(const width of [320,390,430]){
    const {boxes}=fixture(width);
    for(const id of ['title','caption','description','row-title','row-caption']){
      const [label,text]=boxes(id);
      assert.ok(Math.abs(text.x+text.w/2-label.x-label.w/2)<=1,`${width}: ${id} is not centered`);
    }
    const [,description]=boxes('description');
    assert.ok(description.h>24,'Fixture must cover wrapped text');
  }
});

test('native text alignment preserves right-aligned counters and explicit flex controls',()=>{
  const {boxes}=fixture(390);
  const [counter,text]=boxes('right');
  assert.ok(Math.abs(text.x+text.w-counter.x-counter.w)<=1);
  const [control,label]=boxes('explicit');
  assert.ok(Math.abs(control.x-label.x)<=1,'Explicit flex justification must take precedence');
});

test('boss health updates keep the bar and percentage at their full-layout positions',()=>{
  const {document}=parseHTML(`<html class="zixing"><body><div style="padding:12px">
    <b>守护者</b><div data-ui-layer="boss-health" style="position:relative;height:9px;margin-top:4px">
      <i style="position:absolute;inset:0;transform-origin:left"></i>
      <b style="position:absolute;top:-22px;right:0;font-style:italic">100.0%</b>
    </div></div></body></html>`);
  const width=390,height=746,ctx={measureText:text=>({width:text.length*10})};
  const layout=createLayout(document,{w:width,h:height},{getContext:()=>ctx},{regular:'test',bold:'test'},
    {rules:[],layout:{views:[{w:width,h:height,screens:{}}],styles:[]}});
  const bar=document.querySelector('[data-ui-layer="boss-health"]'),fill=bar.firstElementChild,label=bar.lastElementChild;
  const capture=()=>layout.refresh().filter(box=>bar.contains(box.el));
  let parts=capture();
  assert.match(layout.font(layout.box(label.firstChild).s),/^italic bold /,'Native percentage text inherits the italic face');
  const barTop=layout.box(bar).y,labelTop=layout.box(label).y;
  for(const fraction of [.75,.5,.25,0]){
    fill.style.transform='scaleX('+fraction+')';
    label.textContent=(fraction*100).toFixed(1)+'%';
    parts=layout.refreshSubtree(bar,parts);
    assert.equal(layout.box(bar).y,barTop);
    assert.equal(layout.box(label).y,labelTop);
    assert.equal(layout.box(fill).w,layout.box(bar).w*fraction);
  }
  capture();
  assert.equal(layout.box(bar).y,barTop);
});

test('registered top HUD region can paint above the common safe area without moving other controls',()=>{
  const {document}=parseHTML('<html class="zixing"><body><div data-ui-region="hud-top" style="position:absolute;left:12px;top:8px;height:26px;display:flex">关卡 · 1/3区</div><button style="position:absolute;top:60px;height:40px">暂停</button></body></html>');
  const region={x:12,y:-26,w:160,h:26},ctx={measureText:text=>({width:[...text].length*10})};
  const layout=createLayout(document,{w:320,h:470,regions:{'hud-top':region}},{getContext:()=>ctx},{regular:'test',bold:'test'},
    {rules:[],layout:{views:[{w:320,h:470,screens:{}}],styles:[]}});
  layout.refresh();const strip=layout.box(document.querySelector('div')),label=layout.box(document.querySelector('div').firstChild),button=layout.box(document.querySelector('button'));
  assert.equal(strip.x,region.x);assert.equal(strip.y,region.y);assert.ok(strip.w<=region.w);
  assert.deepEqual({...strip.clip},{x:12,y:-26,r:172,b:0});assert.equal(label.clip.y,-26);
  assert.equal(button.y,60);assert.equal(button.clip.y,0);
});

test('stage label shares the capsule center even when the general safe area starts lower',()=>{
  for(const width of [320,390,430])for(const [safeTop,menuTop,screenTop] of [[36,28,0],[44,8,0],[59,50,24]]){
    const menu={left:width-106,right:width-16,top:menuTop+screenTop,bottom:menuTop+screenTop+32};
    const view=gameViewport({windowWidth:width,windowHeight:844,screenTop,safeArea:{left:0,top:safeTop+screenTop,right:width,bottom:810+screenTop}},menu);
    const strip=view.regions['hud-top'],stack=view.regions['hud-stack'];
    assert.equal(strip.y+view.y+strip.h/2,menuTop+16);
    assert.ok(strip.x+strip.w+view.x+44<=menu.left);
    assert.equal(stack.y-(strip.y+strip.h),3,'Profile and map follow the capsule caption without a second safe-area gap');
    assert.ok(stack.y+view.y>=menuTop+32,'The portrait stays below the system capsule');
  }
  const view=gameViewport({windowWidth:390,windowHeight:844});
  assert.equal(view.regions['hud-top'].y,8);assert.equal(view.regions['hud-stack'].y,37);
});

test('the 44px pause target sits below the iPhone cutout and the WeChat capsule',()=>{
  for(const [width,height,top,inset,screenTop] of [[320,568,20,0,0],[390,844,47,34,0],[393,852,59,34,0],[430,932,59,34,24]]){
    for(const capsule of [null,{top:0,bottom:0,left:0,right:0},{top:top+4,bottom:top+36,left:width-105,right:width-12}]){
      for(const safeArea of [null,{left:0,right:width,top,bottom:height+screenTop-inset}]){
        const view=gameViewport({windowWidth:width,windowHeight:height,statusBarHeight:top,screenTop,safeArea},capsule);
        const target=view.regions['challenge-pause'],left=view.x+target.x,y=view.y+target.y;
        assert.equal(target.w,44);assert.equal(target.h,44);
        assert.ok(left>=0&&left+target.w<=width);
        assert.ok(y>=Math.max(top,capsule?.bottom??0)-screenTop+4&&y+target.h<=height-inset);
      }
    }
  }
});

test('a HUD group hidden between frames drops its layout and cannot intercept a gate touch',()=>{
  const {document}=parseHTML('<html><body><div id="sign" style="width:90px;height:36px"><b>下一关</b></div></body></html>');
  const layout=createLayout(document,{w:390,h:844},{getContext:()=>({measureText:t=>({width:t.length*10})})},
    {regular:'test',bold:'test'},{rules:[],layout:{views:[{w:390,h:844,screens:{}}],styles:[]}});
  const sign=document.getElementById('sign');
  const parts=layout.refresh().filter(b=>sign.contains(b.el));assert.ok(parts.length);
  sign.style.display='none';assert.equal(layout.refreshSubtree(sign,parts).length,0);
  assert.ok(!layout.box(sign));assert.ok(!sign.contains(layout.hit(10,10)));
  layout.setOverlay(sign);assert.equal(layout.refreshOverlay().length,0);
  sign.style.display='flex';assert.ok(layout.refreshOverlay().length);
});
