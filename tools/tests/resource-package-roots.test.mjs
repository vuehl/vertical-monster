import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {packStream} from '../build/pack-resources.mjs';
import {addBootAssets} from '../build/boot-assets.mjs';
import {readAssetIndex,stageResourcePackages,finalizeResourcePackages} from '../build/resource-package-roots.mjs';
import codec from '../../platform/resource-codec.js';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,16);
const snapshot=dir=>Object.fromEntries(fs.readdirSync(dir,{recursive:true}).sort()
  .filter(file=>fs.statSync(path.join(dir,file)).isFile()).map(file=>[file,hash(fs.readFileSync(path.join(dir,file)))]));
function fixture(t){
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'ziling-package-roots-'));
  t.after(()=>{assert.equal(path.dirname(base),os.tmpdir());fs.rmSync(base,{recursive:true,force:true});});
  const out=path.join(base,'minigame'),work=path.join(base,'staging');
  fs.mkdirSync(path.join(out,'play'),{recursive:true});
  fs.writeFileSync(path.join(out,'play/game.js'),'// Gameplay\n');
  const config={deviceOrientation:'portrait',subpackages:[{name:'play',root:'play'},
    ...['text','world'].map(name=>({name,root:'packs/'+name}))]};
  const info={packs:{},rawSizes:{},files:{}};
  const save=(dir=work)=>fs.writeFileSync(path.join(dir,'assets.js'),'module.exports = '+JSON.stringify(info)+';\n');
  function pack(name,text){
    const data=Buffer.from(text),file=hash(data)+'.bin';
    const {bytes,rawSize}=packStream({[file]:data},name),dir=path.join(work,'packs',name);
    fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'assets.bin'),bytes);
    info.packs[name]=hash(bytes);info.rawSizes[name]=rawSize;info.files[name]=name+'/'+file;
    save();return bytes;
  }
  pack('text','text before rebuild');pack('world','world');
  return {out,work,config,info,save,pack,stage:()=>stageResourcePackages(out,work),
    publish:()=>finalizeResourcePackages(out,config,work)};
}
function checkPackage(out,info,name){
  assert.equal(info.packRoots[name],'packs/'+name);
  assert.equal(hash(fs.readFileSync(path.join(out,codec.resourceArchive(info,name)))),info.packs[name]);
  const GameGlobal={};
  vm.runInNewContext(fs.readFileSync(path.join(out,info.packRoots[name],'game.js'),'utf8'),{GameGlobal});
  assert.equal(GameGlobal.pokebonkResourcePackages[name],info.packs[name]);
}

test('publish stable entries, immutable archives and only packages with runtime resources',t=>{
  const f=fixture(t);
  f.config.subpackages.push({name:'dragon_summon',root:'packs/dragon_summon'});
  const info=f.publish(),game=JSON.parse(fs.readFileSync(path.join(f.out,'game.json')));
  assert.deepEqual(game.subpackages.map(pkg=>pkg.root),['play','packs/text','packs/world']);
  for(const name of ['text','world'])checkPackage(f.out,info,name);
  assert.equal(fs.existsSync(path.join(f.out,'packs/dragon_summon')),false);
});

test('staging outside the upload tree and repeated incremental builds leave identical output',t=>{
  const f=fixture(t);f.publish();
  const before=snapshot(f.out);
  assert.equal(f.stage(),true);assert.deepEqual(snapshot(f.out),before);
  addBootAssets(f.work,{'assets/ui-paper/new.webp':Buffer.from('new picture')});
  assert.deepEqual(snapshot(f.out),before,'Even an interrupted build leaves the published project usable');
  const next=f.publish();checkPackage(f.out,next,'text');
  assert.notEqual(next.packs.text,f.info.packs.text);
  assert.equal(before['game.json'],snapshot(f.out)['game.json']);
  assert.equal(fs.existsSync(path.join(f.out,'packs/text/assets-'+f.info.packs.text+'.bin')),false);
  const after=snapshot(f.out);assert.equal(f.stage(),true);f.publish();f.publish();
  assert.deepEqual(snapshot(f.out),after);
});

test('migrate historical versioned roots and br archives without changing cache revisions',t=>{
  const f=fixture(t);f.info.packRoots={};
  for(const [name,revision] of Object.entries(f.info.packs)){
    const root=f.info.packRoots[name]='packs/'+name+'-'+revision;
    fs.mkdirSync(path.join(f.out,root),{recursive:true});
    fs.copyFileSync(path.join(f.work,'packs',name,'assets.bin'),path.join(f.out,root,'assets.br'));
    fs.writeFileSync(path.join(f.out,root,'game.js'),'// previous\n');
    // Previous build versions could leave duplicates inside miniprogramRoot.
    const copy=path.join(f.out,'packs',name);fs.mkdirSync(copy);
    fs.copyFileSync(path.join(f.work,'packs',name,'assets.bin'),path.join(copy,'assets.bin'));
  }
  f.save(f.out);
  assert.equal(f.stage(),true);
  for(const root of Object.values(f.info.packRoots))assert.ok(fs.existsSync(path.join(f.out,root,'assets.br')));
  const current=f.publish();assert.deepEqual(current.packs,f.info.packs);
  for(const name of ['text','world']){
    checkPackage(f.out,current,name);
    assert.equal(fs.existsSync(path.join(f.out,f.info.packRoots[name])),false);
    assert.deepEqual(fs.readdirSync(path.join(f.out,'packs',name)).sort(),['assets-'+current.packs[name]+'.bin','game.js']);
  }
});

test('old capture packages and removed resources disappear without touching unrelated files',t=>{
  const f=fixture(t);
  f.config.subpackages.push({name:'extra',root:'packs/extra'});f.pack('extra','obsolete');f.publish();
  for(const name of ['capture_bag-e5ea0f7c24f230ff','dragon_summon','sound']){
    const dir=path.join(f.out,'packs',name);fs.mkdirSync(dir);
    for(const file of ['assets.bin','game.js'])fs.writeFileSync(path.join(dir,file),'old generated data');
  }
  const older=path.join(f.out,'packs','dreamcore-17ee57da2d39507b');fs.mkdirSync(older);
  fs.writeFileSync(path.join(older,'game.js'),'// Resource dreamcore revision 17ee57da2d39507b.\n');
  fs.writeFileSync(path.join(older,'assets.bin'),'old generated data');
  const other=path.join(f.out,'packs','unrelated-notes');fs.mkdirSync(other);fs.writeFileSync(path.join(other,'notes.txt'),'keep');
  delete f.info.files.extra;delete f.info.packs.extra;delete f.info.rawSizes.extra;f.save();
  f.publish();
  assert.deepEqual(fs.readdirSync(path.join(f.out,'packs')).sort(),['text','unrelated-notes','world']);
  assert.equal(fs.readFileSync(path.join(other,'notes.txt'),'utf8'),'keep');
});

test('a file watcher sees the current archive and each declared entry throughout publication',t=>{
  const f=fixture(t);f.publish();f.stage();f.pack('text','new text');f.pack('wind','new wind');
  f.config.subpackages.push({name:'wind',root:'packs/wind'});
  const indexed=new Set(Object.keys(snapshot(f.out)).map(file=>path.join(f.out,file))),missing=[];
  for(const method of ['mkdirSync','writeFileSync','renameSync','rmSync','unlinkSync','rmdirSync']){
    const original=fs[method];
    t.mock.method(fs,method,(...args)=>{
      const result=original(...args),from=path.resolve(args[0]);
      if(method==='writeFileSync')indexed.add(from);
      if(method==='renameSync'){indexed.delete(from);indexed.add(path.resolve(args[1]));}
      if(method==='unlinkSync'||method==='rmSync')indexed.delete(from);
      const info=readAssetIndex(f.out);
      const expected=[...Object.keys(info.packs).map(name=>codec.resourceArchive(info,name)),
        ...JSON.parse(fs.readFileSync(path.join(f.out,'game.json'))).subpackages.map(pkg=>pkg.root+'/game.js')];
      for(const file of expected)if(!indexed.has(path.join(f.out,file)))missing.push(file);
      return result;
    });
  }
  try{f.publish();assert.deepEqual(missing,[]);}finally{t.mock.restoreAll();}
});

test('missing, corrupt or unsafe resources do not replace a usable publication',t=>{
  const f=fixture(t);const info=f.publish(),before=snapshot(f.out);
  fs.writeFileSync(path.join(f.work,'packs/world/assets.bin'),'corrupt');
  assert.throws(f.publish,/differs from index: world/);assert.deepEqual(snapshot(f.out),before);
  fs.unlinkSync(path.join(f.out,codec.resourceArchive(info,'world')));assert.equal(f.stage(),false);
  info.packRoots.text='../outside';
  fs.writeFileSync(path.join(f.out,'assets.js'),'module.exports = '+JSON.stringify(info)+';\n');
  assert.throws(f.stage,/Invalid resource package root text/);
});
