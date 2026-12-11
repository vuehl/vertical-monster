import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {collectionRoster} from '../../source/src/ui/collection-rules.js';
import {earnTestStarter} from './starter-fixture.mjs';

export async function reviewMonsterRoster(page,dir){
  const report={heroes:[],spawns:[],frames:[],errors:[]};
  // Exercise actual selection and run loading, with a fresh sprite cache per hero.
  for(const species of [4,16]){
    await page.evaluate(earnTestStarter,species);
    await page.evaluate(async species=>{
      app.toMenu();
      if(!await app.startRun({species,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError||Error('Start failed');
      app.halted=true;app.run.godMode=true;app.run.queueLevelUp=()=>{};
    },species);
    const sample=await page.evaluate(()=>{
      const r=app.run,en=r.enemies,p=r.player,room=r.survival;
      // Sample unrestricted encounter and replica skins. Restore the live room before stepping simulation.
      r.survival=null;
      en.clear();r.state='play';r.dragonDuel=false;
      const allowed=r.startSpecies===4?['帝江','青行灯','震震']:['青坊主','青行灯','震震'];
      const rows=[];
      for(const flags of [0,1,2,4,4096,8192,512,1024]){
        const names=new Set();
        for(let i=0;i<90;i++){
          const id=en.spawn(i%2?149:19,p.pos.x+5,p.pos.z+5,1,1,flags);
          if(id<0)throw Error('Spawn rejected: '+flags);
          const word=en.glyphWords[id],batch=r.sprites.get(en.species[id],false,word);
          if(!allowed.includes(word)||batch.zxStrokeFrames)throw Error('Wrong monster: '+word);
          if(!batch.ready||!batch.material.uniforms.zxGlyph.value.image)throw Error('Missing art: '+word);
          names.add(word);en.kill(id);
        }
        rows.push({flags,names:[...names].sort()});
      }
      // Visible ordinary monsters plus each boss silhouette, with front-facing art.
      for(let i=0;i<6;i++){
        const word=allowed[i%3],x=p.pos.x+(i%3-1)*5,z=p.pos.z+(i<3?-6:-13);
        const id=en.spawnProxy(19,x,r.terrain.height(x,z),z,i<3?0:4,1,word);
        en.scale[id]=i<3?1:1.8;en.fx[id]=-r.sprites.camFwd.x;en.fz[id]=-r.sprites.camFwd.z;
        en.hp[id]=en.maxHp[id]=100;en.hgt[id]=2.5;
      }
      p.facing.set(-r.sprites.camFwd.x,-r.sprites.camFwd.z);
      inspected.doc.querySelectorAll('.run-hint,.zx-intro').forEach(node=>node.remove());
      r.time=1.25;r.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
      const frames=Array.from({length:8},(_,row)=>{
        const a=r.sprites.lanternFrame(row,0),b=r.sprites.lanternFrame(row,1/24),c=r.sprites.lanternFrame(row,5);
        return {row,first:[...a],next:[...b],loop:[...c]};
      });
      for(const word of allowed)for(let row=0;row<8;row++){
        const frame=r.sprites.monsterFrame(word,row,1.25),batch=r.sprites.getMonster(19,word,row);
        if(!frame||!batch.ready||frame.rect.some(v=>v<0||v>1))throw Error('Missing direction: '+word+'/'+row);
        const image=batch.material.uniforms.zxGlyph.value.image;
        if(word==='帝江'&&image.height!==(row===5?384:3072))throw Error('Wrong wing atlas row '+row);
      }
      r.survival=room;
      return {species:r.startSpecies,allowed,rows,frames,hero:r.sprites.get(p.speciesId).zxGlyph,
        groups:[...r.sprites.glyphGroups.values()].filter(g=>g.count).map(g=>({word:g.source.zxGlyph,count:g.count,stroke:!!g.source.zxStrokeFrames})),
        textures:app.r.renderer.info.memory.textures};
    });
    assert.equal(sample.hero,species===4?'青坊主':'帝江');
    for(const row of sample.rows)assert.deepEqual(row.names,[...sample.allowed].sort());
    for(const frame of sample.frames){assert.notDeepEqual(frame.first,frame.next);assert.deepEqual(frame.first,frame.loop);}
    assert.ok(sample.groups.every(group=>!group.stroke));
    report.spawns.push(sample);
    await page.screenshot({path:path.join(dir,`monster-roster-${species}.png`)});

    // Evolution and death must retain monster artwork rather than a text glyph.
    const forms=await page.evaluate(()=>{
      const r=app.run,p=r.player,forms=r.startSpecies===4?[4,5,6]:[16,17,18,58,59];
      const rows=[];
      for(const id of forms){
        for(const dead of [false,true]){
          p.dead=dead;const frame=r.sprites.heroFrame(p,id,dead?'faint':'walk',1000);
          const batch=r.sprites.getPlayerGlyph(id,id,null,frame);
          rows.push({id,dead,directional:frame?.directional,source:frame?.species,ready:batch.ready});
        }
      }
      p.dead=false;
      return rows;
    });
    for(const row of forms){assert.ok(row.directional&&row.ready);assert.equal(row.source,species);}
    report.heroes.push(...forms);

    const boss=await page.evaluate(()=>{
      const r=app.run,room=r.survival;r.enemies.clear();r.dragonDuel=false;
      // A manual summon is a separate encounter from the scripted solo finale.
      r.survival=null;
      const id=r.boss.spawn(149,r.player.pos.x+5,r.player.pos.z-5,false,{hp:1e6});
      r.survival=room;
      if(id<0)throw Error('Manual boss summon was rejected');
      const word=r.enemies.glyphWords[id];
      const chant=r.ui.hudEl.querySelector('.zx-dragon-chant')?.getAttribute('aria-label');
      for(let frame=0;frame<150&&r.state==='cinematic';frame++)r.update(1/30);
      r.renderWorld(0);app.r.render(0);
      const batch=r.sprites.getMonster(149,word),image=batch.material.uniforms.zxGlyph.value.image;
      const frame=()=>Array.from(r.sprites.monsterFrame(word,0,r.time).rect);
      const full=frame(),hp=r.enemies.hp[id];r.enemies.hp[id]=1;
      const injured=frame();r.enemies.hp[id]=hp;r.ui.hud(r);
      return {word,chant,full,injured,portrait:r.ui.els.bossPt.querySelector('canvas')?.dataset.glyph,
        ready:batch.ready&&!!image,alive:r.boss.live(id),revealed:r.hiddenSummonBoss<0,state:r.state};
    });
    assert.ok(sample.allowed.includes(boss.word)&&boss.alive&&boss.revealed&&boss.ready);
    assert.equal(boss.portrait,boss.word);assert.deepEqual(boss.full,boss.injured);
    assert.equal(boss.chant,'万字归一');assert.equal(boss.state,'play');
    await page.screenshot({path:path.join(dir,`monster-boss-${species}.png`)});
  }
  report.selection=await page.evaluate(()=>{
    app.toMenu();app.zixing.choose();app.halted=true;
    app.r.render(0);inspected.env.drawUI(app.r.renderer);
    return [...app.screen.querySelectorAll('.zc-character')].map(card=>Number(card.dataset.species));
  });
  assert.deepEqual(report.selection,collectionRoster.map(actor=>actor.id),'Keep the current collection cards and layout');
  await page.screenshot({path:path.join(dir,'monster-selection.png')});
  fs.writeFileSync(path.join(dir,'monster-roster-report.json'),JSON.stringify(report,null,2));
  console.log('Monster roster: both playable heroes, 1,440 spawns, all enemy tiers, eight directions, evolution/death and final boss passed.');
}
