import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {assetSelectionChanged,dataFiles,referencedAssets,runtimeAssetKeys} from '../build/asset-selection.mjs';

test('only reachable asset literals, styles and calls to the actual icon helper select artwork',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ziling-asset-selection-'));
  t.after(()=>{assert.equal(path.dirname(dir),os.tmpdir());fs.rmSync(dir,{recursive:true,force:true});});
  const file=(name,code)=>{const f=path.join(dir,name);fs.writeFileSync(f,code);return f;};
  file('game-elements.js','export function Z(){}');
  file('used.js','import {Z as icon} from "./game-elements.js"; icon("pause"); export const src="assets/vfx/风.png?v=2";');
  file('unused.js','export const src="assets/vfx/retired.png";');
  file('art.css','/* url(assets/ui-paper/draft.webp) */ b {background:url("/assets/ui-paper/background.webp")}');
  const entry=file('entry.js','require("./used");import "./art.css"; // "assets/vfx/comment.png"\n'+
    'const Z=()=>{}; Z("unused");');
  assert.deepEqual([...referencedAssets([entry])].sort(),
    ['assets/ui-paper/background.webp','assets/ui/icons/pause.png','assets/vfx/风.png']);
});

test('release selection preserves dynamic consumers and rejects unrelated files in the same source folders',()=>{
  const keys=runtimeAssetKeys(path.resolve(import.meta.dirname,'../..'));
  for(const key of ['assets/ui/devices/portal.png','assets/ui/types/fire.png','assets/ui/icons/coin.png',
    'assets/ui-paper/attic.webp','assets/ui-paper/bookshelf.webp','assets/ui-paper/arena-journey.webp',
    'assets/env/fortress/arena-materials.webp','assets/env/fortress/arena-map.webp',
    'assets/ui-paper/challenge-success.webp','assets/ui-paper/reward-title.webp','assets/ui-paper/camp-nav-pets.png',
    'assets/glyphs/dijiang-left-up-wing.webp','assets/vfx/wind-vortex.png','assets/sfx/xp-15.wav',
    'assets/items/poke-ball.png'])
    assert.ok(keys.has(key),key);
  for(const key of ['assets/ui/icons/chat.png','assets/ui-paper/desk.webp','assets/ui-paper/album-plan.webp',
    'assets/glyphs/fortress-ranks.webp','assets/glyphs/monster-strokes.png','assets/glyphs/boss-strokes.png','assets/glyphs/atlas.png',
    'assets/vfx/dragon-summon-hd/manifest.json','assets/vfx/capture-bag/old.webp',
    'assets/env/rooftop/rooftop-graffiti.webp','assets/env/fortress/arena-floor.webp',
    'assets/env/fortress/courtyard.webp','assets/env/fortress/map.webp','assets/env/fortress/rune-arch.webp','assets/env/fortress/rune-doors.webp',
    'assets/ui-paper/an-unused-image.webp','assets/env/fortress/unreferenced.webp','assets/sfx/unreferenced.wav'])
    assert.ok(!keys.has(key),key);
  const index=Object.fromEntries([...keys,...dataFiles].map(key=>[key,'fixture']));
  assert.equal(assetSelectionChanged(index,keys),false);
  for(const key of ['assets/sfx/unreferenced.wav','data/unused.json']){
    assert.equal(assetSelectionChanged({...index,[key]:'unused'},keys),true);
  }
  const changed=new Set(keys);changed.delete('assets/ui/icons/coin.png');
  assert.equal(assetSelectionChanged(index,changed),true,'Removing a source reference invalidates an incremental build');
});

test('formal build only ships the next gate; developer build keeps the desk',()=>{
  const root=path.resolve(import.meta.dirname,'../..'),release=runtimeAssetKeys(root),dev=runtimeAssetKeys(root,true);
  const scoped=key=>key.startsWith('assets/env/desk2d/')||key.startsWith('assets/ui/devices/');
  const active=[...release].filter(scoped);
  assert.deepEqual(active,['assets/ui/devices/portal.png']);
  for(const key of dev)assert.doesNotMatch(key,/device-(?:altar|berry|marble)|ui\/devices\/(?:altar|berry|marble)\.png/);
  for(const key of ['assets/env/desk2d/furnished/desk-0.webp','assets/ui-paper/desk-map-atlas.webp',
    'assets/vfx/portal-screen.png','assets/ui/devices/bill.png','assets/env/desk2d/device-chest.png']){
    assert.ok(!release.has(key),key);assert.ok(dev.has(key),key);
  }
});
