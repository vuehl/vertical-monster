import assert from 'node:assert/strict';
import path from 'node:path';
import sharp from 'sharp';

// Hold a packed-game frame still and compare the same atlas pose with the
// former flat billboard, the corrected shader and a depth-free reference.
export async function reviewArenaFireDepth({page,dir}){
  await page.evaluate(async()=>{
    app.meta.profile.settings.showBanners=false;
    if(!await app.startRun({species:4,biome:'forest',mode:'standard',tier:0,boosts:[]}))throw app.lastStartError;
    app.halted=true;
    const r=app.run,f=r.vfx.crafted.fireJet.reference;
    if(!await f.ready)throw Error('Missing fire atlas');
    const m=f.mesh.material,shader=m.vertexShader;
    const old=shader.replace('gl_Position=projectFire(p);','gl_Position=projectionMatrix*p;');
    if(old===shader)throw Error('Missing fire depth correction');
    window.drawFlame=(variant,z,angle)=>{
      if(variant==='floor'){
        r.player.pos.set(0,0,z);r.player.motionView.reset(0,0,z);
        r.camTarget.copy(r.player.pos);r.updateCamera(1);r.renderWorld(0);
        f.clear();
        const e={key:{def:{key:'flamethrower'}},x:0,y:1,z,angle,artLength:6.5,fireTouched:true,own:true};
        f.update(.01,[e]);f.update(.42,[e]);
        if(!f.mesh.count)throw Error('Missing fire instance');
      }
      f.mesh.visible=variant!=='floor';
      m.depthTest=variant!=='reference';
      const target=variant==='before'?old:shader;
      if(m.vertexShader!==target){m.vertexShader=target;m.needsUpdate=true;}
      app.r.render(0);
    };
  });
  let reproduced=false;
  for(const [key,z,angle] of [['north',-6,Math.PI/2],['center',0,Math.PI/2],['south',6,Math.PI/2],['diagonal',0,Math.PI/3],['up',0,-Math.PI/2]]){
    const frames={};
    for(const variant of ['floor','before','reference','after']){
      await page.evaluate((...args)=>drawFlame(...args),variant,z,angle);
      const img=await page.screenshot({path:path.join(dir,'fire-'+key+'-'+variant+'.png')});
      frames[variant]=await sharp(img).removeAlpha().raw().toBuffer();
    }
    const count=k=>{
      const base=frames.floor,frame=frames[k];
      let changes=0;
      for(let i=0;i<base.length;i+=3){
        if(Math.abs(frame[i]-base[i])+Math.abs(frame[i+1]-base[i+1])+Math.abs(frame[i+2]-base[i+2])>60)changes++;
      }
      return changes;
    };
    const before=count('before'),after=count('after'),ref=count('reference');
    console.log(key,{before,after,ref});
    assert.ok(ref>500&&after>=ref*.96,key+' fire cut off by arena floor');
    if(key==='center'&&before<ref*.9)reproduced=true;
  }
  assert.ok(reproduced,'Old central floor clipping was not reproduced');
}
