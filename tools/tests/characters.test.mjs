import {formCopy, moveCopy, specialNames} from '../../source/src/data/form-copy.js';
import {glyphAtlasReady,glyphCanvas,glyphWordForSpecies,releaseGlyphCanvasCache} from '../../source/src/actors/paper-glyph-art.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import {enemyWord,enemyWordPool,finalBossSpecies} from '../../source/src/data/character-rules.js';
import {bichipo,enemyMonsterPool,monsterForSpecies,monsterRoster,monsterArtRoster,thirdStageQingfangzhu} from '../../source/src/data/monster-roster.js';
import {Av as EnemyDirector} from '../../source/src/combat/enemies.js';
import {EnemyPopulation,R} from '../../source/src/combat/enemy-population.js';
import {gameData} from '../../source/src/data/game-database.js';
import {collectionRoster,collectionCharacter} from '../../source/src/ui/collection-rules.js';

test('existing spawn cards and bosses keep their three original monster choices',()=>{
  for(const hero of [4,5,6,107,16,17,18,58,59]){
    const expected=enemyMonsterPool(hero).map(actor=>actor.name);
    assert.equal(expected.length,3);
    for(const species of [19,92,107,finalBossSpecies,4,16])for(const flags of [0,1,2,4,128,512,4096,8192,65536]){
      const selected=[0,1,2].map(i=>enemyWord(species,flags,()=>(i+.5)/3,hero));
      assert.deepEqual(selected,expected);
    }
  }
});

test('Bichipo has its own ordinary wave card and replica identity across reused slots',t=>{
  const oldWords=['青坊主','帝江','青行灯','震震'];
  assert.deepEqual(enemyWordPool(0),[...oldWords,bichipo.name]);
  for(const flags of [R.Elite,R.Alpha,R.Boss,R.Totem,R.Summoner])assert.deepEqual(enemyWordPool(flags),oldWords);
  assert.equal(monsterForSpecies(bichipo.templateSpecies),undefined);
  const species=JSON.parse(fs.readFileSync(new URL('../../resources/public/data/pokemon.json',import.meta.url)))
    .find(actor=>actor.id===bichipo.templateSpecies);
  t.mock.method(gameData,'get',id=>{assert.equal(id,species.id);return species;});
  const run={stage:1,stageTime:10,mode:'standard',startSpecies:4,maxEnemies:80,enemyCap:80,diff:{enemySpeed:1},
    sprites:{get:()=>({ready:true,bodyHeight:()=>1.5,bodyWidth:()=>1.4})},terrain:{height:()=>0,resolve:(x,z)=>({x,z})}};
  const enemies=run.enemies=new EnemyPopulation(run);
  const director=Object.assign(Object.create(EnemyDirector.prototype),{
    run,pace:1,weight:1,spawnAllowance:2,credits:2,spawnedTotal:0,liveCap:80,cards:[{id:species.id,cost:1}],
    bichipoCard:{cost:1},rng:{chance:()=>enemies.count===0,weighted:cards=>cards[0]},
    spawnPoint:()=>({x:1,z:2}),hpMult:()=>1,dmgMult:()=>1,
  });
  director.spend();
  assert.equal(enemies.count,2);
  assert.equal(enemies.glyphWords[0],bichipo.name);
  assert.equal(enemies.flags[0],0);
  assert.ok(oldWords.includes(enemies.glyphWords[1]));
  enemies.kill(0);
  const reused=enemies.spawn(species.id,1,2,1,1);
  assert.equal(reused,0);assert.ok(oldWords.includes(enemies.glyphWords[reused]));
  enemies.kill(reused);
  const wireIndex=enemyWordPool(0).indexOf(bichipo.name);
  const peer=enemies.spawnProxy(species.id,0,0,0,0,1,enemyWordPool(0)[wireIndex]);
  assert.equal(peer,reused);assert.equal(enemies.glyphWords[peer],bichipo.name);
  enemies.clear();assert.equal(enemies.glyphWords[peer],undefined);
});

test('every combat species and pet has an illustrated portrait, without a text fallback during loading',async t=>{
  const draws=[];
  class Atlas {
    width=1152;height=192;
    set src(url){this.url=url;queueMicrotask(()=>this.onload());}
  }
  const savedDocument=globalThis.document,savedImage=globalThis.Image;
  globalThis.Image=Atlas;
  globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},drawImage:(...args)=>draws.push(args)})})};
  t.after(()=>{releaseGlyphCanvasCache();globalThis.document=savedDocument;globalThis.Image=savedImage;});
  const before=glyphCanvas('震震');
  assert.equal(draws.length,0,'No text or placeholder portrait gets rendered before loading');
  const sheet=await glyphAtlasReady();
  assert.equal(draws[0][0].url,'assets/glyphs/monster-portraits.webp');
  const file=new URL('../../resources/public/assets/glyphs/monster-portraits.webp',import.meta.url);
  const {width,height}=await sharp(fs.readFileSync(file)).metadata();
  assert.deepEqual([width,height],[monsterArtRoster.length*192,192]);
  for(const [index,actor] of monsterArtRoster.entries()){
    const portrait=glyphCanvas(actor.name);
    assert.deepEqual(draws.at(-1),[sheet,192*index,0,192,192,0,0,192,192]);
    assert.notEqual(portrait,before);
    assert.ok(fs.existsSync(new URL('../../resources/public/assets/glyphs/'+actor.file,import.meta.url)));
    for(const word of actor.words)assert.equal(glyphCanvas(word),portrait);
    if(monsterRoster.includes(actor))
      for(const id of [actor.id,...actor.forms])assert.equal(glyphWordForSpecies(id),actor.name);
  }
  const names=new Set(monsterRoster.map(actor=>actor.name));
  for(const {id} of JSON.parse(fs.readFileSync(new URL('../../resources/public/data/pokemon.json',import.meta.url))))
    assert.ok(names.has(glyphWordForSpecies(id)),String(id));
  assert.deepEqual(collectionRoster.map(c=>collectionCharacter(c.id,{}).word),['青坊主','震震']);
});

test('the third-stage boss has eight transparent views and its own front portrait',async()=>{
  const dir=new URL('../../resources/public/assets/glyphs/',import.meta.url);
  const atlas=fs.readFileSync(new URL(thirdStageQingfangzhu.file,dir));
  const {width,height,hasAlpha}=await sharp(atlas).metadata();
  assert.ok(hasAlpha);assert.deepEqual([width,height],[1024,512]);
  const views=new Set();
  for(let i=0;i<8;i++){
    const rect={left:i%4*256,top:Math.floor(i/4)*256,width:256,height:256};
    const tile=await sharp(atlas).extract(rect).ensureAlpha().raw().toBuffer();
    assert.equal(tile[3],0);assert.equal(tile[(128*256+128)*4+3],255);
    views.add(tile.toString('base64'));
  }
  assert.equal(views.size,8);
  const front=await sharp(atlas).extract({left:0,top:0,width:256,height:256}).resize(192,192).raw().toBuffer();
  const portrait=await sharp(fs.readFileSync(new URL('monster-portraits.webp',dir)))
    .extract({left:monsterArtRoster.indexOf(thirdStageQingfangzhu)*192,top:0,width:192,height:192}).raw().toBuffer();
  // WebP may choose any RGB in fully transparent pixels.
  for(const tile of [front,portrait])for(let p=0;p<tile.length;p+=4)if(!tile[p+3])tile.fill(0,p,p+3);
  assert.ok(portrait.equals(front),'The HUD uses the exact front cutout');
  assert.ok(!monsterRoster.includes(thirdStageQingfangzhu));
});

// Historical copy still supplies the basic attack label for Ember.
const retiredNames=new Set(['抓','劈开','龙息','热风','龙爪','闪焰冲锋','火焰牙']);
test('supplied form and skill names resolve for current moves and historical labels',()=>{
  const rows=Object.entries(formCopy);
  const moves=JSON.parse(fs.readFileSync(new URL('../../resources/public/data/moves.json',import.meta.url)));
  const names=new Set(moves.map(move=>move.name));
  const translated=new Set(Object.values(JSON.parse(fs.readFileSync(new URL('../../resources/public/text/ui.json',import.meta.url)))));
  for(const name of retiredNames)assert.ok(!names.has(name),name);
  let count=0;
  assert.equal(rows.length,36);
  for(const [id,form] of rows){
    for(const [original,label] of Object.entries(form.moves)){
      assert.ok(names.has(original)||retiredNames.has(original),original);
      assert.equal(moveCopy(id,original),label);
      count++;
    }
    for(const kind of ['ultimate','fusion','passive']){
      if(!form[kind])continue;
      const [original,label]=form[kind];
      assert.ok(translated.has(original),original);
      assert.equal(specialNames[kind].get(original),label);
      count++;
    }
  }
  assert.equal(count,365);
  assert.equal(moveCopy(18,'空气斩','air-slash'),'空气斩');
  assert.equal(moveCopy(4,'火花','ember'),'火点拍');
  assert.equal(moveCopy(16,'电光一闪','quick-attack'),'电光一闪');
  assert.equal(moveCopy(132,'变身','transform'),'照影打');
  assert.equal(moveCopy(132,'烟幕'),'越学越像');
  assert.equal(moveCopy(6,'烟幕'),'烧成灰烬');
  assert.equal(moveCopy(19,'烟幕'),'烟幕');
  assert.equal(specialNames.ultimate.get('暴鲤龙之怒'),'巨浪压顶');
  assert.equal(specialNames.fusion.get('暴鲤龙之怒'),'河底翻上');
});

test('only the opening combat move uses the basic attack label of its form',()=>{
  const moves=JSON.parse(fs.readFileSync(new URL('../../resources/public/data/moves.json',import.meta.url)));
  for(const [species,form] of Object.entries(formCopy)){
    if(!form.starterAttack)continue;
    const [openingKey,tableName]=form.starterAttack;
    const basicLabel=form.moves[tableName];
    const basicMoves=moves.filter(move=>moveCopy(species,move.name,move.key)===basicLabel);
    assert.deepEqual(basicMoves.map(move=>move.key),[openingKey],form.word+' · '+basicLabel);
    const independentMove=moves.find(move=>move.name===tableName);
    if(independentMove)assert.equal(moveCopy(species,tableName,independentMove.key),tableName);
    else assert.ok(retiredNames.has(tableName));
  }
});
