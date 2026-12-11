import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {brotliDecompressSync} from 'node:zlib';
import postcss from 'postcss';
import {packStream} from './pack-resources.mjs';
import {resourceEntries,unpackStream} from './resource-stream.mjs';
import codec from '../../platform/resource-codec.js';
import {zixingStyle} from '../../source/src/ui/zixing-style.js';
import {runtimeAssetKeys} from './asset-selection.mjs';
import {readAssetIndex} from './resource-package-roots.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex').slice(0,16);

export function writeBootPoster(out,poster){
  const file=path.join(out,'boot-poster.js');
  const code='module.exports = '+JSON.stringify({src:'data:image/webp;base64,'+poster.toString('base64')})+';\n';
  if(fs.existsSync(file)&&fs.readFileSync(file,'utf8')===code)return;
  const pending=file+'.'+process.pid+'.tmp';
  try{
    fs.writeFileSync(pending,code);
    fs.renameSync(pending,file);
  }finally{fs.rmSync(pending,{force:true});}
}

// Source-art cleanup can leave the checked-in text package as the only copy
// of a UI image. Reuse its indexed bytes when rebuilding the UI stylesheet.
function packedPaperArt(out){
  const index=readAssetIndex(out);
  const bytes=fs.readFileSync(path.join(out,codec.resourceArchive(index,'text')));
  if(hash(bytes)!==index.packs.text)throw Error('界面资源包与清单不一致');
  const entries=new Map(resourceEntries(brotliDecompressSync(bytes)));
  return key=>{
    const ref=index.files[key],data=ref?.startsWith('text/')&&entries.get(ref.slice(5));
    if(!data||ref!=='text/'+hash(data)+path.extname(key))throw Error('缺少界面原图或已打包资源 '+key);
    return Buffer.from(data);
  };
}

export function bootAssets(root,required=runtimeAssetKeys(root),published=path.join(root,'minigame')) {
  const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
  const css=read('source/src/ui/base.css')+'\n'+read('source/src/ui/portrait.css')+'\n' + zixingStyle;
  const rules=[];
  postcss.parse(css).walkRules(rule=>{
    let media='';
    for(let p=rule.parent;p;p=p.parent){if(p.type==='atrule'&&p.name!=='media')return;if(p.name==='media')media=p.params;}
    const declarations=rule.nodes.filter(x=>x.type==='decl').map(d=>[d.prop,d.value+(d.important?'!important':'')]);
    for(const sel of rule.selectors){
      if(/::|:(hover|focus-visible|focus-within|active)\b/.test(sel))continue;
      const last=sel.split(/[\s>+~]+/).at(-1);
      const key=(last.split(/[:[]/)[0].match(/[.#][\w-]+/g)||[]).at(-1)||last.match(/^[a-z][\w-]*/i)?.[0]||'*';
      const weight=(sel.match(/#[\w-]+/g)||[]).length*100+(sel.match(/[.:[\]]/g)||[]).length*10+(sel.match(/(?:^|[\s>+~])[a-z][\w-]*/gi)||[]).length;
      rules.push([sel,declarations,key,media,weight,rules.length]);
    }
  });
  const assets={'engine/styles.json':Buffer.from(JSON.stringify(rules)),
    'fonts/cast-title.ttf':fs.readFileSync(path.join(root,'resources/public/fonts/cast-title.ttf'))};
  assets['fonts/cast-title-glyphs.webp']=fs.readFileSync(path.join(root,'platform/cast-title-glyphs.webp'));
  // WeChat's preview packager filters loose WebP files. Install the cast assets
  // from the same versioned archive that supplies the HUD and its font.
  for(const name of ['ultimate-cast.webp','nameplate-blade.webp','ultimate-cast-ink.bin']){
    if(required.has('assets/vfx/'+name))assets['assets/vfx/'+name]=fs.readFileSync(path.join(root,'platform',name));
  }
  let packed;
  for(const key of required){
    if(!key.startsWith('assets/ui-paper/'))continue;
    const override=path.join(root,'resources/public/overrides',key);
    const file=fs.existsSync(override)?override:path.join(root,'resources/public',key);
    assets[key]=fs.existsSync(file)?fs.readFileSync(file):(packed??=packedPaperArt(published))(key);
  }
  return assets;
}

// Keep incremental builds in sync with the full asset build.
// Put the UI data there too, so it needn't be downloaded before game.js runs.
export function addBootAssets(out, assets) {
  const manifestPath = path.join(out,'assets.js');
  const info = readAssetIndex(out);
  const files = Object.entries(assets).map(([key,data])=>({key,data,name:hash(data)+path.extname(key)}));
  const archive = path.join(out,'packs/text/assets.bin');
  const packed = fs.readFileSync(archive);
  const removed=Object.keys(info.files).filter(key=>
    (key.startsWith('assets/ui-paper/')||key.startsWith('assets/opening/'))&&!Object.hasOwn(assets,key));
  if (!removed.length && hash(packed)===info.packs.text && files.every(({key,name})=>info.files[key]==='text/'+name)) return;
  const entries = Object.create(null);
  unpackStream(brotliDecompressSync(packed), (name,bytes)=>{entries[name]=bytes;});
  for(const key of removed){
    const previous=info.files[key];
    delete info.files[key];
    if(!Object.values(info.files).includes(previous))delete entries[previous.slice('text/'.length)];
  }
  for (const {key,data,name} of files) {
    const previous = info.files[key];
    entries[name]=data;
    info.files[key]='text/'+name;
    if (previous && !Object.values(info.files).includes(previous)) delete entries[previous.slice('text/'.length)];
  }
  const {bytes,rawSize}=packStream(entries,'text');
  info.packs.text=hash(bytes);
  info.rawSizes.text=rawSize;
  fs.writeFileSync(archive+'.next',bytes);
  fs.renameSync(archive+'.next',archive);
  fs.writeFileSync(manifestPath+'.next','module.exports = '+JSON.stringify(info)+';\n');
  fs.renameSync(manifestPath+'.next',manifestPath);
}
