import {fortressFacilities} from '../source/src/data/scene-profile.js';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {brotliDecompressSync} from 'node:zlib';
import sharp from 'sharp';
import index from '../minigame/assets.js';
import codec from '../platform/resource-codec.js';
import {restoreSprite} from './build/sprite-png.mjs';
import {unpackStream} from './build/resource-stream.mjs';
import {actorMetrics} from '../source/src/actors/actor-metrics.js';
import {monsterArtRoster,jizhiwaBoss} from '../source/src/data/monster-roster.js';
import {assetPolicyVersion,compressedFireAtlases,windClarityAtlases,excludedAssetReason,musicTracks,requiredItemIcons} from './build/asset-policy.mjs';
import {dataFiles,runtimeAssetKeys} from './build/asset-selection.mjs';
import {verifyAssetPackages} from './build/preview-files.mjs';
import {biomes,events,roster,vitamins} from '../source/src/data/catalogs.js';
import {facilityIconFile,isActiveItem} from '../source/src/data/active-content.js';
import {resolveItemIcon} from '../source/src/data/item-icons.js';
import {glyphSpeciesFromImage} from '../source/src/data/zixing-identity.js';
import {runtimeData,runtimeSpecies} from './build/runtime-data.mjs';
import {isAtlasIcon} from './build/icon-atlases.mjs';
import {portalScreenAtlas} from '../source/src/effects/portal-screen-atlas.js';
const root=path.resolve(import.meta.dirname,'..'), pub=path.join(root,'resources/public');
const packs={};
const digest=b=>createHash('sha256').update(b).digest('hex');
verifyAssetPackages(root);
const required=runtimeAssetKeys(root);
assert.deepEqual(Object.keys(index.files).filter(key=>key.startsWith('assets/')||key.startsWith('data/')).sort(),
  [...required,...dataFiles].sort(),'Archive selection must match the game and its dynamic resource catalogs');
assert.equal(index.policyVersion,assetPolicyVersion,'Rebuild the changed asset policy');
assert.deepEqual(biomes.map(b=>b.id),['forest'],'Review asset exclusions if a map opens');
assert.deepEqual(roster.map(p=>p.id),[4,107]);
assert.deepEqual(Object.keys(index.files).filter(key=>key.startsWith('assets/glyphs/hero-actions/')).sort(),
  [],'Retired text-character animations must not ship');
assert.ok(!index.files['assets/glyphs/copy-strokes.png']);
assert.match(index.files['assets/glyphs/xiaoheipang-slam-hd.webp'],/^text\//,'Zhenzhen must be ready with the startup portraits');
for(const key of ['glyphs/xiaoheipang-slam-hd.webp','sfx/oni-launch.wav','sfx/oni-impact.wav'])
  assert.ok(index.files['assets/'+key],key);
assert.equal(events.length,0,'Review excluded event assets if events are enabled');
const declaredPacks=new Set(JSON.parse(fs.readFileSync(path.join(root,'game.json'))).subpackages.map(p=>p.name));
for(const pack of Object.keys(index.packs))assert.ok(declaredPacks.has(pack),'Missing subpackage '+pack);
for(const [group,expected] of Object.entries(index.packs)){
  assert.equal(index.packRoots[group],'packs/'+group);
  const generatedConfig=JSON.parse(fs.readFileSync(path.join(root,'minigame/game.json'),'utf8'));
  assert.equal(generatedConfig.subpackages.find(pkg=>pkg.name===group)?.root,index.packRoots[group]);
  const raw=fs.readFileSync(path.join(root,'minigame',codec.resourceArchive(index,group)));
  assert.equal(digest(raw).slice(0,16),expected);
  const decoded=brotliDecompressSync(raw);
  assert.equal(decoded.length,index.rawSizes[group]);
  const files=packs[group]=Object.create(null);
  unpackStream(decoded,(name,data)=>{files[name]=data;});
  const physical=new Set(Object.values(index.files).filter(ref=>ref.startsWith(group+'/')).map(ref=>ref.split('/')[1].split('#')[0]));
  for(const name of [...physical]){
    if(group==='world'&&name.endsWith('.glb')){
      physical.delete(name);physical.add('model-map.json');physical.add('model-parts.bin');
    }else if(group==='art'&&index.sprites[name]){
      physical.delete(name);physical.add(index.sprites[name]);
    }
  }
  assert.deepEqual(Object.keys(files).sort(),[...physical].sort(),'Unreferenced or missing archive contents: '+group);
  codec.expandResources(group,{
    read:(name,encoding)=>encoding?Buffer.from(files[name]).toString(encoding):files[name],
    write:(name,data,encoding)=>{files[name]=Buffer.from(data,encoding);}
  });
  if(group==='art')for(const [name,recipe] of Object.entries(index.sprites))files[name]=restoreSprite(files[recipe]);
}
function bytes(key){const [group,file]=index.files[key].split('/');return packs[group][file];}
const iconErrors={tiles:0,maxVisibleChannelError:0};
for(const [key,ref] of Object.entries(index.files)){
  if(!isAtlasIcon(key))continue;
  const [group,entry]=ref.split('/'),[page,tile]=entry.split('#');
  assert.ok(/^\d+$/.test(tile),key);
  const [left,top,width,height]=index.iconFrames[page][tile];
  const atlas=packs[group][page];
  assert.equal(digest(atlas).slice(0,16),path.basename(page,'.webp'));
  packs[group][entry]=await sharp(atlas).extract({left,top,width,height}).png().toBuffer();
  iconErrors.tiles++;
}
for(const key of windClarityAtlases){
  assert.match(index.files[key],/^wind\//,'Wind effects must not delay the default fire entry');
  const source=await sharp(path.join(pub,key)).ensureAlpha().raw().toBuffer();
  const decoded=await sharp(bytes(key)).ensureAlpha().raw().toBuffer();
  assert.equal(decoded.length,source.length,key);
  // Lossless WebP may choose any RGB underneath exactly zero alpha. Compare
  // every alpha byte and every visible RGB byte, including the faint edges.
  for(let k=0;k<source.length;k+=4)if(source[k+3]===0){source.fill(0,k,k+3);decoded.fill(0,k,k+3);}
  assert.equal(digest(decoded),digest(source),'Keep wind coverage and visible colours in the runtime pack: '+key);
}
for(const name of ['ultimate-cast.webp','nameplate-blade.webp','ultimate-cast-ink.bin']){
  const key='assets/vfx/'+name;
  assert.match(index.files[key],/^text\//,'Cast resources must be installed before the first battle');
  assert.equal(digest(bytes(key)),digest(fs.readFileSync(path.join(root,'platform',name))),key);
}
assert.ok(!Object.keys(index.files).some(key=>key.startsWith('assets/opening/')||key.startsWith('assets/vfx/capture-bag/')));
assert.ok(!Object.hasOwn(index.packs,'capture_bag'));
assert.ok(!Object.hasOwn(index.packs,'dragon_summon'));
for(const name of ['arch','east-passage','south-stairs','abyss','abyss-floor','skull-relief','arena-reference','arena-floor','courtyard','map','rune-arch','rune-doors'])assert.ok(!Object.hasOwn(index.files,'assets/env/fortress/'+name+'.webp'));
assert.ok(!Object.keys(index.files).some(key=>key.startsWith('assets/env/rooftop/')));
for(const name of ['assets/env/fortress/arena-materials.webp','assets/env/fortress/arena-map.webp','assets/ui-paper/arena-journey.webp']){
  assert.ok(index.files[name],name);assert.equal(digest(bytes(name)),digest(fs.readFileSync(path.join(pub,name))),name);
}
// This WebP encodes palette indices as pixels. Any transcoding corrupts both themes.
const chantAsset='assets/vfx/dragon-chant.webp';
const evoKey='assets/vfx/evolution-screen.webp';
const evoInput=fs.existsSync(path.join(pub,'overrides',evoKey))?path.join(pub,'overrides',evoKey):path.join(pub,evoKey);
const {data:red,info:evo}=await sharp(evoInput).extractChannel(0).raw().toBuffer({resolveWithObject:true});
const mask=brotliDecompressSync(bytes('assets/vfx/evolution-screen.r8.br'));
assert.ok(!index.files[evoKey]);assert.equal(mask.length,evo.width*evo.height);
for(let y=0;y<evo.height;y++){
  const src=(evo.height-1-y)*evo.width;
  assert.ok(mask.subarray(y*evo.width,(y+1)*evo.width).equals(red.subarray(src,src+evo.width)),'Evolution mask row '+y);
}
assert.deepEqual(Object.keys(index.files).filter(key=>key.startsWith('assets/vfx/dragon-summon-hd/')),[], 'Retired text-dragon artwork must not ship');
assert.ok(index.files[chantAsset], 'Missing summon animation data atlas');
assert.equal(digest(bytes(chantAsset)),digest(fs.readFileSync(path.join(pub,chantAsset))),
  'Keep the summon data atlas byte-for-byte');
for(const [key,ref] of Object.entries(index.files)){
  assert.equal(excludedAssetReason(key),null,'Unused asset still packaged: '+key);
  const data=bytes(key);assert.ok(data,'Missing '+key);
  if(!isAtlasIcon(key))assert.equal(digest(data).slice(0,16),path.basename(ref,path.extname(ref)));
}
assert.equal(musicTracks.length,0);
assert.deepEqual([...declaredPacks].filter(name=>name==='sound'||name.startsWith('music_')),[]);
assert.deepEqual(fs.readdirSync(path.join(root,'minigame/packs')).filter(name=>name==='sound'||name.startsWith('music_')),[],'Old generated music archives must be removed');
assert.equal(Object.keys(index.files).filter(k=>k.startsWith('assets/music/')).length,musicTracks.length);
assert.ok(index.files['assets/env/common/hazards.png'],'Combat hazards must remain');
for(const ext of ['png','json'])assert.ok(!index.files['assets/env/common/atlas.'+ext],'Retired facility billboard atlas');
const itemCatalog=JSON.parse(fs.readFileSync(path.join(pub,'data/items.json'),'utf8'));
const itemIconKey=id=>'assets/'+resolveItemIcon(itemCatalog[id]?.icon||'items/'+id+'.png');
const supplyIconIds=[...Object.keys(itemCatalog).filter(isActiveItem),...vitamins.map(v=>v.icon)];
assert.deepEqual(Object.keys(index.files).filter(key=>key.startsWith('assets/items/')).sort(),[...requiredItemIcons].sort(),
  'Ship only the current inventory, HUD and particle textures');
for(const key of requiredItemIcons){
  assert.ok(index.files[key]&&bytes(key)?.length,'Missing gameplay or shared icon: '+key);
}
assert.equal(new Set(supplyIconIds.map(id=>index.files[itemIconKey(id)])).size,supplyIconIds.length,
  'Each active item and vitamin must use its own artwork, including the two four-leaf clovers');
const excludedCatalogIcons={};
let verifiedCatalogItems=0;
for(const [id,item] of Object.entries(itemCatalog)){
  const key=itemIconKey(id);
  if(excludedAssetReason(key)){
    assert.ok(!index.files[key],'Excluded item icon still in the package: '+key);
    excludedCatalogIcons[key]=item.name;
  }else{
    assert.ok(index.files[key]&&bytes(key)?.length,'Missing retained catalog icon: '+id);
    verifiedCatalogItems++;
  }
}
const count={};
const removedSceneAssets=[
  'assets/models/cursed.glb','assets/models/greed.glb','assets/models/porygon.glb',
  'assets/models/cage.glb','assets/models/goldrock.glb',
  'assets/ui/icons/map-cursed.png','assets/ui/icons/map-cage.png','assets/ui/icons/map-rock.png'
];
for(const key of removedSceneAssets){
  assert.ok(!index.files[key],'Removed scene asset must not ship; rebuild with npm run build:assets: '+key);
}
assert.equal(Object.keys(index.files).filter(k=>k.startsWith('assets/cries/')).length,0,'Creature cries must not ship');
assert.deepEqual(Object.keys(index.files).filter(k=>k.startsWith('locale/')),[]);
assert.deepEqual(Object.keys(index.files).filter(k=>k.startsWith('data/i18n/')),[]);
assert.ok(index.files['text/ui.json']);
for(const key of ['index.html','index-0.8.13.html','legal','manifest.webmanifest','favicon.ico']){
  assert.ok(!index.files[key],'Legacy web asset must not ship: '+key);
}
assert.equal(Object.keys(index.sprites).length,0,'Actor atlases must not be reconstructed on the phone');
assert.ok(!index.files['engine/layout.bin'],'Unused desktop layout references must not ship');
// Research reads family roots even when the root is not a spawnable actor.
const sourceSpecies=JSON.parse(fs.readFileSync(path.join(pub,'data/pokemon.json'),'utf8'));
const requiredSpecies=new Set(runtimeSpecies);
for(const actor of sourceSpecies)if(runtimeSpecies.includes(actor.id))requiredSpecies.add(actor.family);
assert.deepEqual(JSON.parse(Buffer.from(bytes('data/pokemon.json'))).map(p=>p.id),
  sourceSpecies.filter(actor=>requiredSpecies.has(actor.id)).map(actor=>actor.id));
// Snapshot verified against every original walk frame before retiring the sprite sheets.
assert.equal(digest(JSON.stringify(actorMetrics)),'7cc64bc744f11178d73e6bd4aa3d55fd743f314ebed7d7d8cfda3239bc0117aa');
for(const id of [...Array.from({length:151},(_,i)=>i+1),201]){
  assert.ok(!index.files['assets/pmd/'+id+'.png'],'Legacy actor atlas must not ship: '+id);
  const bounds=actorMetrics[id];
  assert.ok(bounds && Number.isFinite(bounds.top) && bounds.foot>bounds.top && bounds.width>0,
    'Missing actor collision bounds: '+id);
}
for(const key of Object.keys(index.files))assert.equal(glyphSpeciesFromImage(key),null,'Legacy actor image must not ship: '+key);
assert.match(index.files['assets/glyphs/monster-portraits.webp'],/^text\//,'Character selection needs monster portraits in the startup package');
for(const file of [...monsterArtRoster.map(actor=>actor.file),jizhiwaBoss.motionFile,'monster-portraits.webp','dijiang-left-up-wing.webp','xiaoheipang-strike.webp']){
  const key='assets/glyphs/'+file;
  assert.ok(index.files[key],'Missing monster artwork '+file);
  assert.equal(digest(bytes(key)),digest(fs.readFileSync(path.join(pub,key))),'Preserve supplied monster artwork '+file);
}
for(const file of ['atlas','monster-strokes','boss-strokes','fire-strokes','wind-strokes'])assert.ok(!index.files['assets/glyphs/'+file+'.png']);
assert.ok(!index.files['assets/glyphs/fortress-ranks.webp']);
// Check visible color and alpha in every tile of the portal screen loop.
const fireColorError={};
for(const key of Object.keys(index.files).filter(key=>key.endsWith('.png'))){
  const category=key.split('/')[1];
  const source=fs.existsSync(path.join(pub,'overrides',key))?path.join(pub,'overrides',key):path.join(pub,key);
  const decode=b=>sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const [a,b]=await Promise.all([decode(source),decode(bytes(key))]);
  assert.deepEqual(a.info,b.info,key);
  if(isAtlasIcon(key)&&category==='items'&&a.info.width===256&&a.info.height===256){
    for(let i=0;i<a.data.length;i+=4){
      const alpha=a.data[i+3];
      if(b.data[i+3]!==alpha)throw Error('Changed alpha: '+key+' @ '+i/4);
      if(!alpha)continue;
      for(let c=0;c<3;c++){
        const error=Math.abs(b.data[i+c]-a.data[i+c]);
        if(error>4)throw Error('Changed visible colour beyond four levels: '+key+' @ '+i/4);
        iconErrors.maxVisibleChannelError=Math.max(iconErrors.maxVisibleChannelError,error);
      }
    }
  }else if(key==='assets/vfx/portal-screen.png'){
    const {rows,columns,pad}=portalScreenAtlas,w=portalScreenAtlas.width+2*pad,h=portalScreenAtlas.height+2*pad;
    assert.equal(a.info.width,columns*w);assert.equal(a.info.height,rows*h);
    let worst=0;
    for(let frame=0;frame<rows*columns;frame++){
      let error=0,weight=0;
      for(let y=0;y<h;y++){
        let i=((Math.floor(frame/columns)*h+y)*a.info.width+frame%columns*w)*4;
        for(let x=0;x<w;x++,i+=4){
          const alpha=a.data[i+3];
          if(alpha!==b.data[i+3])throw Error('Changed alpha: '+key+' @ '+i/4);
          for(let c=0;c<3;c++)error+=alpha*Math.abs(a.data[i+c]-b.data[i+c]);
          weight+=3*alpha;
        }
      }
      if(weight)worst=Math.max(worst,error/weight);
    }
    assert.ok(worst<3,'Visible colour error in '+key+': '+worst);
  }else for(let i=0;i<a.data.length;i+=4){
    if(a.data[i+3]!==b.data[i+3]||(a.data[i+3]&&a.data.readUIntBE(i,3)!==b.data.readUIntBE(i,3)))throw Error('Changed visible pixel: '+key+' @ '+i/4);
  }
  if(compressedFireAtlases.has(key))fireColorError[key]=0; // Exact visible pixels verified above.
  count[category]=(count[category]||0)+1;
}
const models=Object.keys(index.files).filter(k=>k.startsWith('assets/models/'));
assert.deepEqual(models,['assets/models/ball.glb']);
for(const key of models)assert.equal(digest(bytes(key)),digest(fs.readFileSync(fs.existsSync(path.join(pub,'overrides',key))?path.join(pub,'overrides',key):path.join(pub,key))),key);
assert.deepEqual(Object.keys(index.files).filter(k=>k.startsWith('assets/env/desk2d/')),[]);
assert.deepEqual(Object.keys(index.files).filter(k=>k.startsWith('assets/ui/devices/')).sort(),
  fortressFacilities.map(k=>'assets/'+facilityIconFile(k)).sort());
const paperDirectory='assets/ui-paper/';
const paperImages=[...required].filter(key=>key.startsWith(paperDirectory)).map(key=>key.slice(paperDirectory.length));
assert.ok(paperImages.includes('journey-desk.webp'),'Missing menu backdrop');
assert.deepEqual(Object.keys(index.files).filter(key=>key.startsWith(paperDirectory)).sort(),
  paperImages.map(name=>paperDirectory+name).sort());
for(const name of paperImages){
  const key=paperDirectory+name;
  assert.ok(index.files[key].startsWith('text/'),key);
  const override=path.join(pub,'overrides',key);
  assert.equal(digest(bytes(key)),digest(fs.readFileSync(fs.existsSync(override)?override:path.join(pub,key))),key);
}
for(const key of Object.keys(index.files).filter(k=>k.startsWith('data/')||k.startsWith('assets/env/'))) {
  const source=fs.existsSync(path.join(pub,'overrides',key))?path.join(pub,'overrides',key):path.join(pub,key);
  if(!key.endsWith('.png'))assert.equal(digest(bytes(key)),digest(runtimeData(key,fs.readFileSync(source))),key);
}
const report={mappedResources:Object.keys(index.files).length,RGBA:count,iconErrors,fireColorError,originalModels:models.length,
  deviceModels:0,illustratedDevices:fortressFacilities.filter(k=>k!=='portal').length,
  assetPolicyVersion: index.policyVersion,musicTracks:musicTracks.length,musicPackages:[],
  removedSceneAssetsVerified:removedSceneAssets.length,
  actorBoundsVerified:152,itemIconsVerified:verifiedCatalogItems,excludedCatalogIcons,cries:0,locales:['zh'],legacyActorImages:0,
  altarGlyphIncluded:!!actorMetrics[201],allArchiveHashesVerified:true};
report.runtimeSpecies=runtimeSpecies.length;
const out=path.join(root,'验收');fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'资源核验.json'),JSON.stringify(report,null,2));
console.log(report);
