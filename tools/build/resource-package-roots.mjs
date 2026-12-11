import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import codec from '../../platform/resource-codec.js';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16);
export function readAssetIndex(out){
  return JSON.parse(fs.readFileSync(path.join(out,'assets.js'),'utf8')
    .replace(/^module\.exports\s*=\s*/,'').replace(/;\s*$/,''));
}
function packageRoot(name,revision){
  if(!/^[a-z0-9_]+$/.test(name)||!/^[a-f0-9]{16}$/.test(revision))throw Error('Invalid resource package '+name);
  return 'packs/'+name;
}
function writeFile(file,bytes){
  const data=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes);
  if(fs.existsSync(file)&&data.equals(fs.readFileSync(file)))return;
  const next=file+'.'+process.pid+'.next';
  try{fs.writeFileSync(next,data);fs.renameSync(next,file);}
  finally{fs.rmSync(next,{force:true});}
}
const writeIndex=(dir,info)=>writeFile(path.join(dir,'assets.js'),'module.exports = '+JSON.stringify(info)+';\n');

// Incremental builds work outside miniprogramRoot. An interrupted build
// cannot leave a second copy of the archives in the uploaded main package.
export function stageResourcePackages(out,work){
  if(!fs.existsSync(path.join(out,'assets.js')))return false;
  const info=readAssetIndex(out);
  for(const [name,revision] of Object.entries(info.packs||{})){
    const root=packageRoot(name,revision),published=info.packRoots?.[name];
    if(published&&published!==root&&published!==root+'-'+revision)throw Error('Invalid resource package root '+name);
    // Read older exports without modifying them until the replacement is ready.
    const dir=path.join(out,published||root);
    const candidates=published===root?['assets-'+revision+'.bin']:['assets.bin','assets.br'];
    const file=candidates.map(f=>path.join(dir,f)).find(f=>fs.existsSync(f));
    if(!file)return false;
    const bytes=fs.readFileSync(file);
    if(hash(bytes)!==revision)return false;
    fs.mkdirSync(path.join(work,root),{recursive:true});
    fs.writeFileSync(path.join(work,root,'assets.bin'),bytes);
  }
  delete info.packRoots;
  writeIndex(work,info);
  return Object.keys(info.packs||{}).length>0;
}

const retired=new Set(['capture_bag','dragon_summon','sound','music_boss','music_ingame1','music_ingame2','music_ingame3','music_ingame4']);
// Only remove files produced by a packer. Do not descend into user directories.
function retireFiles(out,live,previous){
  const base=path.resolve(out,'packs');
  const managed=new Set([...Object.keys(live.packs),...previous,...retired]);
  for(const entry of fs.readdirSync(base,{withFileTypes:true})){
    const match=/^([a-z0-9_]+)(?:-[a-f0-9]{16})?$/.exec(entry.name);
    if(!entry.isDirectory()||!match)continue;
    const dir=path.resolve(base,entry.name);
    if(path.dirname(dir)!==base)throw Error('Unsafe generated package path '+dir);
    const name=match[1],active=live.packRoots[name]==='packs/'+entry.name;
    if(!managed.has(name)){
      const marker=path.join(dir,'game.js');
      if(!fs.lstatSync(marker,{throwIfNoEntry:false})?.isFile()||
        !/^\/\/ (?:Local resource subpackage\.|Resource [a-z0-9_]+ revision [a-f0-9]{16}\.)/.test(fs.readFileSync(marker,'utf8')))continue;
    }
    const keep=active?new Set(['game.js',path.basename(codec.resourceArchive(live,name)),...(name==='text'?['licenses.txt']:[])]):new Set();
    for(const file of fs.readdirSync(dir,{withFileTypes:true})){
      if(file.isFile()&&!keep.has(file.name)&&/^(?:assets(?:-[a-f0-9]{16})?\.(?:bin|br|zip)|game\.js|licenses\.txt)(?:\.(?:\d+\.)?next)?$/.test(file.name))
        fs.unlinkSync(path.join(dir,file.name));
    }
    if(!active&&!fs.readdirSync(dir).length)fs.rmdirSync(dir);
  }
}

export function finalizeResourcePackages(out,config,work){
  const info=readAssetIndex(work),roots={};
  const previous=fs.existsSync(path.join(out,'assets.js'))?Object.keys(readAssetIndex(out).packs||{}):[];
  // Preflight all assets before touching a currently usable project.
  const packages=Object.entries(info.packs).map(([name,revision])=>{
    const root=roots[name]=packageRoot(name,revision);
    const declarations=config.subpackages.filter(pkg=>pkg.name===name);
    if(declarations.length!==1||declarations[0].root!==root)throw Error('Missing or invalid resource subpackage '+name);
    const bytes=fs.readFileSync(path.join(work,root,'assets.bin'));
    if(hash(bytes)!==revision)throw Error('Resource package differs from index: '+name);
    if(!Object.values(info.files).some(ref=>ref.startsWith(name+'/')))throw Error('Empty resource subpackage '+name);
    return {name,root,revision,bytes};
  });
  info.packRoots=roots;
  const subpackages=config.subpackages.filter(pkg=>!pkg.root.startsWith('packs/')||roots[pkg.name]===pkg.root);
  for(const {name,root,revision,bytes} of packages){
    const dir=path.join(out,root);
    fs.mkdirSync(dir,{recursive:true});
    writeFile(path.join(out,codec.resourceArchive(info,name)),bytes);
    const licenses=path.join(work,root,'licenses.txt');
    if(name==='text'&&fs.existsSync(licenses))writeFile(path.join(dir,'licenses.txt'),fs.readFileSync(licenses));
    writeFile(path.join(dir,'game.js'),'// Local resource subpackage.\n'+
      '(GameGlobal.pokebonkResourcePackages || (GameGlobal.pokebonkResourcePackages = {}))['+
      JSON.stringify(name)+'] = '+JSON.stringify(revision)+';\n');
  }
  // Files for both revisions exist until the new index is visible. Editing
  // artwork changes the archive filename, never the configured game.js path.
  writeIndex(out,info);
  writeFile(path.join(out,'game.json'),JSON.stringify({...config,subpackages},null,2)+'\n');
  retireFiles(out,info,previous);
  return info;
}
