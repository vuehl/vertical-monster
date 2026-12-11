import fs from 'node:fs';
import path from 'node:path';
import {parse} from '../../source/tools/vendor/acorn.mjs';
import layout from '../../resources/public/config/desk2d-layout.json' with {type:'json'};
import exterior from '../../resources/public/config/desk-exterior.json' with {type:'json'};
import audio from '../../resources/public/config/combat-audio.json' with {type:'json'};
import types from '../../resources/public/data/types.json' with {type:'json'};
import {deskAtlasFile,deskBattleLayers} from '../../source/src/world/desk-stage-layout.js';
import {fortressFacilities} from '../../source/src/data/scene-profile.js';
import {billLayers} from '../../source/src/effects/bill-layers.js';
import {monsterArtRoster,jizhiwaBoss} from '../../source/src/data/monster-roster.js';
import {facilityNames,facilityIconFile,illustratedFacilityFiles} from '../../source/src/data/active-content.js';
import {buttonSoundFiles} from '../../source/src/ui/button-audio.js';
import {excludedAssetReason,requiredItemIcons} from './asset-policy.mjs';

// These are the JSON tables read by game-database.load().
export const dataFiles=['pokemon','moves','learnsets','abilities','types','items','sprites'].map(name=>'data/'+name+'.json');
const literal=node=>node?.type==='Literal'?node.value:
  node?.type==='TemplateLiteral'&&!node.expressions.length?node.quasis[0].value.cooked:null;

// Follow local runtime imports. Art tools, tests, comments and unused source
// modules must never turn a file in the source library into a shipped asset.
export function referencedAssets(entryFiles,resolveFile=file=>file){
  const keys=new Set(),visited=new Set();
  function addURL(value){
    if(typeof value!=='string')return;
    const match=/^\/?(?:assets\/)?((?:ui(?:-paper)?|env|models|vfx|glyphs|items|sfx)\/[^\\\u0000-\u001f"'<>?#]+\.(?:png|webp|glb|bin|r8\.br|wav|m4a))$/.exec(value.split(/[?#]/,1)[0]);
    if(match&&!match[1].split('/').includes('..')&&!/^ui\/.*\.(wav|m4a)$/.test(match[1]))keys.add('assets/'+match[1]);
  }
  function cssURLs(css){for(const match of css.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g))addURL(match[1]);}
  function visit(file){
    file=resolveFile(file);
    if(visited.has(file)||/[\\/]vendor[\\/]/.test(file))return;
    visited.add(file);
    const code=fs.readFileSync(file,'utf8');
    if(file.endsWith('.css')){cssURLs(code.replace(/\/\*[\s\S]*?\*\//g,''));return;}
    const tree=parse(code,{sourceType:'module',ecmaVersion:'latest'}),iconFunctions=new Set();
    for(const node of tree.body){
      if(node.type==='ImportDeclaration'&&node.source.value.endsWith('/game-elements.js')){
        for(const spec of node.specifiers)if(spec.imported?.name==='Z')iconFunctions.add(spec.local.name);
      }
    }
    function dependency(spec){
      if(typeof spec!=='string'||!spec.startsWith('.'))return;
      const target=path.resolve(path.dirname(file),spec);
      if(/\.(?:m?js|css)$/.test(spec))visit(target);
      else if(!path.extname(spec)&&fs.existsSync(target+'.js'))visit(target+'.js');
    }
    const pending=[tree];
    while(pending.length){
      const node=pending.pop();
      if(node.source)dependency(literal(node.source));
      if(node.type==='CallExpression'){
        const arg=literal(node.arguments[0]);
        if(node.callee.name==='require')dependency(arg);
        if(iconFunctions.has(node.callee.name)&&typeof arg==='string')addURL('ui/icons/'+arg+'.png');
      }
      const value=literal(node);
      if(typeof value==='string'){addURL(value);if(value.includes('url('))cssURLs(value);}
      else if(node.type==='TemplateElement'&&node.value.cooked?.includes('url('))cssURLs(node.value.cooked);
      for(const child of Object.values(node)){
        if(Array.isArray(child)){for(const n of child)if(n?.type)pending.push(n);}
        else if(child?.type)pending.push(child);
      }
    }
  }
  for(const file of entryFiles)visit(file);
  return keys;
}

export function runtimeAssetKeys(root,development=false,legacyScenes=development){
  const files=['source/src/game.js','platform/host.mjs','platform/boot-screen.js','platform/files.js',
    'game.js','source/src/ui/base.css','source/src/ui/portrait.css'];
  if(development)files.push('tools/developer/panel.mjs');
  const world=path.join(root,'source/src/world/paper-world.js');
  const keys=referencedAssets(files.map(file=>path.join(root,file)),file=>
    !legacyScenes && file===world?path.join(path.dirname(world),'fortress-world.js'):file);
  const add=(prefix,names)=>{for(const name of names)keys.add('assets/'+prefix+'/'+name);};
  // These loaders construct URLs from identifiers instead of literal paths.
  for(const key of requiredItemIcons)keys.add(key);
  add('sfx',[...Object.values(audio.files),...Object.values(buttonSoundFiles)]);
  add('ui/types',types.types.map(name=>name+'.png'));
  for(const name of (legacyScenes?Object.keys(facilityNames):fortressFacilities))keys.add('assets/'+facilityIconFile(name));
  add('glyphs',[...monsterArtRoster.map(actor=>actor.file),jizhiwaBoss.motionFile,'monster-portraits.webp','dijiang-left-up-wing.webp','xiaoheipang-strike.webp','xiaoheipang-slam-hd.webp']);
  add('models',['ball.glb']);
  // The camp changes the background, navigation art and card frames by name.
  add('ui-paper',['camp-portal.webp','journey-desk.webp','chapter-victory.webp','challenge-defeat.webp',
    ...['lab','shop','challenge','pets'].map(name=>'camp-nav-'+name+'.png'),
    ...['title','common','uncommon','rare','epic','legendary'].map(name=>'upgrade-'+name+'.webp')]);
  add('ui-paper',['album-tab.webp','album-tab-on.webp','header-sail.webp','header-wave.webp']);
  if(legacyScenes){
    const desk=[1,4].flatMap(stage=>deskBattleLayers(stage,layout).flatMap(layer=>layer.parts.map(([file])=>file)));
    add('env/desk2d',[...desk,...exterior.parts.map(([file])=>file),
      ...Object.values(billLayers),...Object.values(illustratedFacilityFiles).map(file=>'device-'+file+'.png'),
      'device-magnet-shadow.png','desk-light-mask.webp','shelf-depth-bare.png','shelf-depth.png']);
    add('ui-paper',[deskAtlasFile(1),deskAtlasFile(4)]);
  }
  return new Set([...keys].filter(key=>!excludedAssetReason(key,legacyScenes)));
}

export function assetSelectionChanged(files,required){
  if(!files)return true;
  const installed=Object.keys(files).filter(key=>key.startsWith('assets/')||key.startsWith('data/'));
  return installed.length!==required.size+dataFiles.length||[...required,...dataFiles].some(key=>!Object.hasOwn(files,key));
}
