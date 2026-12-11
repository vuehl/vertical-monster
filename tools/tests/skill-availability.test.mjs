import test from 'node:test';
import assert from 'node:assert/strict';
import {loadSkillCatalog} from '../guides/skill-catalog.mjs';
import {restoreProgress} from '../../source/src/network/coop-resume.js';
import {CanvasPath} from '../../platform/path.mjs';
import {activeFusionIds} from '../../source/src/data/skill-availability.js';
import {shopMoves} from '../../source/src/ui/camp-pages.js';
import {drawSkillIcon,shopSkillKey} from '../../source/src/ui/skill-art.js';
import {prepareUltimateArt} from '../../source/src/ui/ultimate-reference-art.js';

const {ctx, config, evaluate, between} = await loadSkillCatalog();
evaluate(between('function drawOfferPage(', 'function Gb('));
const removed = [239, 10, 163, 225, 257, 337, 394, 424, 50024, 50079, 50093, 50105];
const windRemoved = [52, 53, 50080, 50099];
const catalog = species => {
  const fire = species < 7;
  const c = ctx.Vb(species, config.Bt.find(s => s.id === (fire ? 4 : 16)), [fire ? 'fire' : 'flying'], () => true);
  return [...c.kit, ...c.line, ...c.shared, ...(c.any ?? [])];
};

test('the shop, ordinary moves and fusions all have drawable WeChat skill art', async t => {
  const previous=globalThis.Path2D;
  const previousImage=globalThis.Image;
  globalThis.Path2D=CanvasPath;
  globalThis.Image=class{set src(value){assert.equal(value,'/assets/ui/ultimate-icons.png');this.complete=true;this.naturalWidth=551;queueMicrotask(()=>this.onload());}};
  t.after(()=>{
    if(previous)globalThis.Path2D=previous;else delete globalThis.Path2D;
    if(previousImage)globalThis.Image=previousImage;else delete globalThis.Image;
  });
  await prepareUltimateArt();
  const icons=new Set(activeFusionIds);
  for(const hero of [4,16]){
    for(const [id,name] of shopMoves[hero]){
      if(id)assert.equal(name,ctx.formMove(id,hero).name);
      icons.add(shopSkillKey(hero,id));
    }
    for(const {id} of catalog(hero))assert.ok(icons.has(id),String(id));
  }
  let depth=0,fills=0;
  const canvas={
    save(){depth++;},restore(){depth--;},translate(){},rotate(){},scale(){},
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    fill(path){assert.ok(path.ops.length);fills++;},stroke(path){assert.ok(path.ops.length);},
    clip(path){assert.ok(path.ops.length);},drawImage(image,x,y,w,h){assert.ok(x>=0&&y>=0&&x+w<=551&&y+h<=280);fills++;},
  };
  assert.deepEqual(shopMoves[107].map(([id])=>id),['hop',33,49002,49003,0]);
  for(const [id,name] of shopMoves[107]){
    if(typeof id==='number'&&id)assert.equal(name,ctx.formMove(id,107).name);
    icons.add(shopSkillKey(107,id));
  }
  assert.equal(icons.size,22);
  for(const key of icons){
    fills=0;
    assert.ok(drawSkillIcon(canvas,key,0,0,76),String(key));
    assert.ok(fills>0);assert.equal(depth,0);
  }
  assert.equal(drawSkillIcon(canvas,239,0,0,76),false);
});

test('removed skills cannot resolve or enter either starter family through shared or learned moves', () => {
  for (const id of removed) assert.equal(ctx.O_(id), null, String(id));
  for (const species of [4, 5, 6, 16, 17, 18, 58, 59]) {
    assert.ok(catalog(species).every(m => !removed.includes(m.id)), String(species));
  }
  for (const species of [4, 5, 6]) {
    assert.deepEqual(catalog(species).map(m => m.id).sort((a,b) => a-b), [52, 83, 126, 488, 517]);
    assert.equal(ctx.formMove(53,species),null,'flamethrower is removed from every fire form');
    assert.equal(ctx.formMove(403, species), null);
  }
});

test('at character level one the first draw and rerolls cover every ordinary fire and wind move', () => {
  ctx.m=[];
  ctx.F={shuffle:list=>list};
  for(const species of [4,5,6,16,17,18,58,59]){
    const fire=species<7,opening=fire?52:98;
    const player={speciesId:species,level:1,types:[fire?'fire':'flying'],
      roster:config.Bt.find(row=>row.id===(fire?4:16)),moves:[],vitamins:new Map(),
      freeMoveSlot:()=>1,ownedMoveIds:()=>new Set([opening])};
    const run={player,meta:{inLeague:()=>true},banished:new Set()};
    const expected=fire?[83,126,488,517]:[17,33,332,403,49001];
    assert.ok(catalog(species).every(move=>move.level===1));
    const draws=[...ctx.Ub(run,3),...ctx.Ub(run,3)];
    assert.deepEqual([...new Set(draws.map(offer=>offer.id))].sort((a,b)=>a-b),expected);
  }
});

test('each wind form learns six moves and has exactly four unordered fusion pairs', () => {
  evaluate(between('var M_ = class', 'function P_('));
  evaluate(between('function Tx(', 'function Ax('));
  const ids = [98,33,49001,17,332,403];
  const pairs = new Map([['17:403','残气乱刮'],['332:403','残气乱刮'],
    ['33:98','卷着打转'],['98:49001','卷着打转']]);
  for (const species of [16,17,18,58,59]) {
    const defs = ids.map(id => ctx.formMove(id,species));
    assert.deepEqual(defs.map(d => d.name), ['电光一闪','撞击','起风','翅膀攻击','羽毛舞','空气斩']);
    assert.equal(defs[2].arch,'vortex');
    assert.equal(defs[4].count,3);
    for (const a of defs) for (const b of defs) {
      const pair = [a.id,b.id].sort((x,y) => x-y).join(':');
      assert.equal(ctx._S(a,b,species)?.name,pairs.get(pair));
    }
    const player = {speciesId:species,roster:config.Bt.find(r=>r.id===16),
      moves:defs.map(def=>({def,level:4,parents:[]}))};
    const choices = ctx.yS({player,banished:new Set()});
    assert.equal(choices.length,4);
    assert.ok(choices.every(row=>row.ready));
    for (const {a,b,r} of choices) {
      const moves=[defs[a],defs[b]].map(def=>Object.assign(new ctx.M_(def),{level:4}));
      const run={player:{speciesId:species,moves,forgetMove(slot){moves[slot]=null;}},fusions:[]};
      const fused=ctx.bS(run,{a:0,b:1,r});
      assert.deepEqual(moves,[fused,null]);
      assert.equal(fused.def.name,r.name);
      assert.deepEqual([...fused.parents],[defs[a].id,defs[b].id]);
      assert.deepEqual(run.fusions,[r.key]);
    }
    for(const id of [16,97,297,239,542,50088]) assert.equal(ctx.formMove(id,species),null);
  }
});

test('Flame Stampede is a selectable ordinary fire skill, upgrades normally and stays out of wind saves', () => {
  ctx.m=[];ctx.F={shuffle:list=>list};
  for(const species of [4,5,6,16,17,18,58,59]){
    const fire=species<7,def=ctx.formMove(488,species);
    assert.equal(Boolean(def),fire);
    assert.equal(catalog(species).some(m=>m.id===488&&m.level===1),fire);
    if(!fire)continue;
    assert.equal(def.name,'烈焰狂奔');assert.equal(def.type,'fire');assert.equal(def.fusion,undefined);
    assert.equal(typeof def.castRecipe.cast,'function');assert.ok(def.dmg>0);
    const p={speciesId:species,types:['fire'],roster:config.Bt.find(s=>s.id===4),level:1,
      freeMoveSlot:()=>0,ownedMoveIds:()=>new Set(),moves:[],vitamins:new Map()};
    const run={player:p,director:{normalOpening:false},meta:{inLeague:()=>true},banished:new Set(catalog(species).filter(m=>m.id!==488).map(m=>'m'+m.id))};
    assert.ok(ctx.Ub(run,3).some(o=>o.id===488));
    Object.assign(p,{moveSlots:4,moveCap:8,moves:[{def,level:1}]});
    assert.ok(ctx.canUpgradeMove(p,0));p.speciesId=16;assert.ok(!ctx.canUpgradeMove(p,0));
  }
  assert.equal(ctx.fS('fu-58'),-1,'The old fusion remains retired');
  assert.ok(ctx.O_(488),'Species-independent catalog lookup still resolves');
  for(const species of [1,7,25,132])assert.equal(ctx.formMove(488,species),null,'Stampede is fire-family only');
});

test('wind excludes fire skills while the removed cross-element fusion stays unavailable', () => {
  for (const species of [16, 17, 18, 58, 59]) {
    assert.deepEqual(catalog(species).map(m => m.id).sort((a,b) => a-b), [17,33,98,332,403,49001]);
    for (const id of windRemoved) assert.equal(ctx.formMove(id, species), null, `${species}:${id}`);
  }
  for (const species of [4, 5, 6]) {
    for (const id of [52,50080]) assert.ok(ctx.formMove(id, species), `${species}:${id} stays enabled`);
    assert.equal(ctx.formMove(50099, species),null);
  }
  assert.equal(ctx.fS('fu-t-fire'), 50080);
  assert.equal(ctx.fS('fu-r-wildfire'), -1);
});

test('wind rejects fire fusion offers and stale confirmation callbacks but keeps both wind results', () => {
  for (const species of [16, 17, 18, 58, 59]) {
    for (const ids of [[52,488], [52,53], [52,403], [53,17], [126,517], [126,403]]) {
      const defs = ids.map(id => ctx.O_(id));
      const recipe = ctx._S(...defs);
      if (ids[0] === 52 && ids[1] === 488) assert.ok(recipe, 'fire recipe stays available');
      else assert.equal(recipe,null,'removed reaction has no fallback');
      assert.equal(ctx._S(...defs, species), null);
      const run = {player:{speciesId:species,roster:null,moves:defs.map(def => ({def,level:4}))}};
      assert.equal(ctx.yS(run).length, 0);
      assert.equal(ctx.bS(run,{a:0,b:1,r:recipe}), null);
      assert.equal(run.player.moves.filter(Boolean).length, 2, 'rejected fusion preserves materials');
    }
    assert.equal(ctx._S(ctx.O_(17),ctx.O_(403),species).key, 'fu-16');
    assert.equal(ctx._S(ctx.O_(98),ctx.O_(49001),species).key, 'fu-wind-spin');
  }
  assert.equal(ctx._S(ctx.O_(52),ctx.O_(488),4).key, 'fu-t-fire');
  assert.equal(ctx._S(ctx.O_(52),ctx.O_(53),4),null);
});

test('only four stable fusion IDs resolve, and all removed save slots reject', () => {
  const expected = new Map([['fu-4',50001],['fu-16',50006],['fu-t-fire',50080],['fu-wind-spin',50106]]);
  assert.equal(ctx.lS.length,4);
  for(const [key,id] of expected){assert.equal(ctx.fS(key),id);assert.equal(ctx.O_(id).key,key);}
  for(let id=50000;id<=50106;id++) if(![...expected.values()].includes(id)) {
    assert.equal(ctx.O_(id),null,String(id));
    for(const species of [4,5,6,16,17,18,58,59]) assert.equal(ctx.formMove(id,species),null);
  }
  assert.equal(ctx.formMove(488,4).castRecipe.key,undefined,'ordinary stampede no longer depends on a retired fusion key');
});

test('fire forms keep five skills and three fusion pairs after removing flamethrower', () => {
  const roster = config.Bt.find(row => row.id === 4);
  assert.equal(roster.passive, '');
  const expected = new Map([['83:517','炼狱风暴'], ['83:126','炼狱风暴'], ['52:488','灼热之阳']]);
  for (const species of [4, 5, 6]) {
    const defs = catalog(species).map(m => ctx.formMove(m.id, species));
    assert.deepEqual([52, 83, 126, 488, 517].map(id => ctx.formMove(id, species).name),
      ['火点拍', '火焰漩涡', '大字爆炎', '烈焰狂奔', '炼狱']);
    for (const a of defs) for (const b of defs) {
      const pair = [a.id, b.id].sort((x,y) => x-y).join(':');
      assert.equal(ctx._S(a,b,species)?.name, expected.get(pair));
    }
    const player = {speciesId:species, roster, moves:defs.map(def => ({def, level:4, parents:[]}))};
    const choices = ctx.yS({player, banished:new Set()});
    assert.equal(choices.length, 3);
    assert.ok(choices.every(row => row.ready));
    player.moves = [];
    const hints = ctx.yS({player, banished:new Set()});
    assert.equal(hints.length, 3);
    assert.ok(hints.every(row => !row.ready && row.need.length === 2));
  }
});

test('fire vortex drops the feeding jet and its line damage', () => {
  const cast=ctx.dS('fu-4').cast.toString();
  assert.ok(!/\.cone\(|feedKey|xx\(/.test(cast));
  assert.ok(cast.includes('fusionVortex') && cast.includes('fusionBurst'));
});

test('fusion menu skips unsupported pairs and still offers the surviving fire and wind recipes', () => {
  const recipe = (a, b) => ctx._S(ctx.O_(a), ctx.O_(b));
  assert.equal(recipe(52, 33), null, 'different unrelated types have no fallback fusion');
  assert.equal(recipe(33, 98).name, '卷着打转');
  assert.equal(recipe(82, 200), null, 'retired dragon fusion stays unavailable');
  assert.equal(recipe(52, 52), null, 'a skill cannot be both ingredients');
  assert.equal(recipe(517, 83).key, 'fu-4');
  assert.equal(recipe(52, 488).key, 'fu-t-fire');
  assert.equal(recipe(52, 403), null);
  assert.equal(recipe(16, 403), null);
  const run = {player: {moves: [52, 33].map(id => ({def:ctx.O_(id), level:4})), roster:null}};
  assert.equal(ctx.yS(run).length, 0);
  run.player.moves = [517, 83].map(id => ({def:ctx.O_(id), level:4}));
  assert.equal(ctx.yS(run)[0].r.key, 'fu-4');
  assert.equal(ctx.yS(run)[0].ready, true);
});

test('level-up and reroll selection can offer the new gust only to wind', () => {
  ctx.m = [];
  ctx.F = {shuffle: list => list};
  for (const species of [4, 5, 6, 16, 17, 18, 58, 59]) {
    const p = {speciesId:species, types:[species < 7 ? 'fire' : 'flying'],
      roster:config.Bt.find(s => s.id === (species < 7 ? 4 : 16)), level:1,
      freeMoveSlot:() => 0, ownedMoveIds:() => new Set(), moves:[], vitamins:new Map()};
    const run = {player:p, director:{normalOpening:false}, meta:{inLeague:() => true}, banished:new Set(catalog(species).filter(m => m.id !== 49001).map(m => 'm'+m.id))};
    for (let reroll = 0; reroll < 3; reroll++) {
      const offers = ctx.Ub(run, 3);
      assert.equal(offers.some(o => o.id === 49001), species >= 16, String(species));
      assert.ok(offers.every(o => !removed.includes(o.id)));
    }
  }
});

test('stale wind skills cannot be offered as upgrades, including already-fused fire moves', () => {
  for (const species of [16,17,18,58,59]) {
    const p = {speciesId:species,moveSlots:4,moveCap:8,moves:windRemoved.map(id=>({def:ctx.O_(id)??{id},level:1}))};
    for (let slot=0;slot<p.moves.length;slot++) assert.ok(!ctx.canUpgradeMove(p,slot));
    p.speciesId=4;
    for (let slot=0;slot<p.moves.length;slot++) assert.equal(Boolean(ctx.canUpgradeMove(p,slot)),![53,50099].includes(windRemoved[slot]));
  }
});

test('old wind loadouts drop all four scoped removals and recover the opening skill', () => {
  for (const species of [16,17,18,58,59,4,5,6]) {
    const opening=species<7?52:98;
    const p={speciesId:species,hp:10,maxHp:10,moves:[{def:ctx.formMove(opening,species)},null,null,null],
      pos:{set(){}},recompute(){},xpFor:()=>30,
      addMove(id){const def=ctx.formMove(id,this.speciesId),slot=this.moves.findIndex(m=>!m);if(!def||slot<0)return false;this.moves[slot]={def};return true;}};
    const run={player:p,coop:{},camTarget:{copy(){}},director:{timeline:[]},planEvolution:()=>null};
    const saved={v:3,stage:1,run:{nextEvo:null},player:{speciesId:species,level:25,hp:10},pos:[0,0,0],moves:windRemoved.map(id=>({id,level:4}))};
    restoreProgress(run,saved,{stage:1,time:60,stageTime:60});
    assert.deepEqual(p.moves.filter(Boolean).map(m=>m.def.id),species<7?[52,50080]:[98]);
  }
});

test('old co-op loadouts discard retired skills, upgrade Ring Wave to Gust and keep a usable opening attack', () => {
  for (const species of [4, 6, 16, 18, 59]) {
    const opening = species < 7 ? 52 : 98;
    const p = {speciesId:species, hp:10, maxHp:10, moves:[{def:ctx.formMove(opening, species)}, null, null, null],
      pos:{set(){}}, recompute(){}, xpFor:() => 30,
      addMove(id) {
        const def=ctx.formMove(id, this.speciesId), slot=this.moves.findIndex(m => !m);
        if (!def || slot < 0) return false;
        this.moves[slot]={def}; return true;
      }};
    const run={player:p, coop:{}, camTarget:{copy(){}}, director:{timeline:[]}, planEvolution:() => null};
    const data={v:3,stage:1,run:{nextEvo:null},player:{speciesId:species,level:9,hp:10},pos:[0,0,0],
      moves:[{id:10},{id:239,level:4,damageDone:77},{id:49001,level:5,damageDone:123},{id:50088}]};
    restoreProgress(run,data,{stage:1,time:60,stageTime:60});
    const kept=p.moves.filter(Boolean);
    assert.deepEqual(kept.map(m=>m.def.id),species < 7 ? [opening] : [403,49001]);
    if (species >= 16) {
      assert.equal(p.moves[1].level,4);
      assert.equal(p.moves[1].damageDone,77);
      assert.equal(p.moves[2].def.name,'起风');
      assert.equal(p.moves[2].level,5);
      assert.equal(p.moves[2].damageDone,123);
    }
  }
});

test('resuming a first-form TM Case save removes only the two old over-cap upgrades', () => {
  for (const [species,cap] of [[4,8],[5,10]]) {
    const player={speciesId:species,moveCap:cap,moves:[null],hp:10,maxHp:10,
      pos:{set(){}},recompute(){},xpFor:()=>30,
      addMove(id){this.moves[0]={def:ctx.formMove(id,species)};return true;}};
    const run={player,coop:{},camTarget:{copy(){}},director:{timeline:[]}};
    const saved={v:5,stage:1,run:{nextEvo:null},player:{speciesId:species,hp:10},
      items:[['tm-case',1]],pos:[0,0,0],moves:[{id:52,level:10,mods:{dmg:2,area:1.5},
        extra:[[{key:'area',value:.25}],[{key:'area',value:.25}]]}]};
    restoreProgress(run,saved,{stage:1,time:0,stageTime:0});
    assert.equal(player.moves[0].level,cap);
    assert.equal(player.moves[0].mods.area,cap===8?1:1.5);
    assert.ok(Math.abs(player.moves[0].mods.dmg-(cap===8?1.84:2))<1e-9);
  }
});

test('small oni chooses its three moves from level-up cards',()=>{
  const roster=config.Bt.find(actor=>actor.id===107);
  const skills=ctx.Vb(107,roster,['fighting'],()=>true);
  assert.equal(skills.kit.length,0);
  assert.deepEqual(Array.from(skills.line,m=>[m.id,m.level]),[[33,1],[49002,1],[49003,1]]);
  assert.equal(ctx.formMove(33,107).name,'顶角撞击');
  assert.equal(ctx.formMove(49002,107).name,'爱的跳跳');
  assert.equal(ctx.formMove(49002,4),null);
  assert.equal(ctx.formMove(49003,107).name,'黑胖滚滚');
  assert.equal(ctx.formMove(49003,107).area,1.86);
  assert.equal(ctx.formMove(49003,4),null);
  assert.equal(ctx.formMove(49003,16),null);
  assert.ok(ctx.retiredMoveIds.has(49004));
  assert.equal(ctx.O_(49004),null);
  assert.equal(ctx.formMove(49004,107),null);
  assert.ok(!ctx.k.moves.has(49004));
  assert.equal(ctx.formMove(49004,4),null);
  assert.equal(ctx.formMove(49004,16),null);
});

test('resuming a retired oni move frees the slot for a new level-up choice',()=>{
  const p={speciesId:107,moves:[null],maxHp:100,pos:{set(){}},recompute(){},xpFor:()=>30,
    addMove(id){const def=ctx.formMove(id,this.speciesId);if(!def||this.moves[0])return false;this.moves[0]={def};return true;}};
  const run={startSpecies:107,player:p,coop:{},camTarget:{copy(){}},director:{timeline:[]}};
  const data={v:6,stage:1,run:{},player:{speciesId:107,level:8,hp:78},pos:[0,0,0],moves:[{id:49004,level:4}]};
  restoreProgress(run,data,{stage:1,time:60,stageTime:60});
  assert.deepEqual(p.moves,[null]);assert.equal(p.level,8);assert.equal(p.hp,78);
  assert.equal(p.addMove(49004),false);assert.equal(p.addMove(49003),true);
  assert.equal(p.moves[0].def.name,'黑胖滚滚');
});

test('co-op retains chosen charges and drops the previous free level-one charge',()=>{
  for(const [v,level,expected] of [[5,1,null],[5,2,2],[6,null,null],[6,1,1],[6,3,3]]){
    const p={speciesId:107,maxHp:100,moves:[null],pos:{set(){}},recompute(){},xpFor:()=>30,
      addMove(id){this.moves[0]={def:ctx.formMove(id,107)};return true;}};
    const run={startSpecies:107,player:p,coop:{},camTarget:{copy(){}},director:{timeline:[]}};
    const saved={v,stage:1,run:{},player:{speciesId:107,hp:100,level:3},pos:[0,0,0],moves:[level?{id:33,level}:null]};
    restoreProgress(run,saved,{stage:1,time:10,stageTime:10});
    assert.equal(p.moves[0]?.level??null,expected);
  }
});

test('legacy co-op choices occupy separate slots and discard the old automatic charge',()=>{
  const p={speciesId:107,maxHp:100,moves:Array(4).fill(null),pos:{set(){}},recompute(){},xpFor:()=>30,
    addMove(id){const slot=this.moves.findIndex(m=>!m);this.moves[slot]={def:ctx.formMove(id,107)};return true;}};
  const run={startSpecies:107,player:p,coop:{},camTarget:{copy(){}},director:{timeline:[]}};
  const saved={v:5,stage:1,run:{},player:{speciesId:107,hp:78,level:5},pos:[0,0,0],
    moves:[{id:33,level:1},{id:49002,level:3},{id:49003,level:2}]};
  restoreProgress(run,saved,{stage:1,time:10,stageTime:10});
  assert.equal(p.moveSlots,3);
  assert.deepEqual(p.moves.map(m=>m&&[m.def.id,m.level]),[[49002,3],[49003,2],null,null]);
});
