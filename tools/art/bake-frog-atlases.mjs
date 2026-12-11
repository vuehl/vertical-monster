import {execFileSync} from 'node:child_process';
import path from 'node:path';

const args=[path.join(import.meta.dirname,'bake-frog-atlases.py'),...process.argv.slice(2)];
if(process.env.POKEBONK_PYTHON){
  execFileSync(process.env.POKEBONK_PYTHON,args,{stdio:'inherit'});
}else{
  try{
    execFileSync('uv',['run','--script',...args],{stdio:'inherit'});
  }catch(error){
    if(error.code!=='ENOENT')throw error;
    const windows=process.platform==='win32';
    execFileSync(windows?'py':'python3',windows?['-3.13',...args]:args,{stdio:'inherit'});
  }
}
