// Shared by the device installer and the package verifier.
const packedInputs={world:['model-parts.bin','model-map.json'],text:[]};
// Keep the DevTools entry path stable. A device with an older mounted package
// cannot accidentally read its payload using the new revision's filename.
function resourceArchive(info,name){
  const revision=info.packs[name],root=info.packRoots&&info.packRoots[name];
  if(!/^[a-z0-9_]+$/.test(name)||!/^[a-f0-9]{16}$/.test(revision)||root!=='packs/'+name)
    throw Error('资源分包版本路径无效 '+name);
  return root+'/assets-'+revision+'.bin';
}
function restoreModel(pool,recipe){
  if(!Array.isArray(recipe))throw Error('模型资源索引缺失');
  let size=0;
  for(const [offset,length] of recipe){
    if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<0||offset+length>pool.byteLength)throw Error('模型资源索引损坏');
    size+=length;
  }
  const output=new Uint8Array(size);let position=0;
  for(const [offset,length] of recipe){output.set(pool.subarray(offset,offset+length),position);position+=length;}
  return output.buffer;
}
function* expandedResources(group, io) {
  if(group==='world'){
    const parts=io.read('model-parts.bin'),pool=parts instanceof Uint8Array?parts:new Uint8Array(parts);
    const recipes=JSON.parse(io.read('model-map.json','utf8'));
    for(const [file,recipe] of Object.entries(recipes)){
      yield [file,restoreModel(pool,recipe)];
    }
  }
}
function expandResources(group,io){
  for(const entry of expandedResources(group,io))io.write(...entry);
  return packedInputs[group]||[];
}
async function expandResourcesAsync(group,io,{budgetMs=6,yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0)),now=Date.now}={}){
  let start=now(),count=0;
  for(const entry of expandedResources(group,io)){
    io.write(...entry);count++;
    // Bound both elapsed work and the number of large GLB copies per task.
    if(count>=4||now()-start>=budgetMs){await yieldTask();start=now();count=0;}
  }
  return packedInputs[group]||[];
}
module.exports={expandResources,expandResourcesAsync,packedInputs,restoreModel,resourceArchive};
