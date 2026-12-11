import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewUltimateIconReady(page,dir){
  const report={environment:'Compiled WeChat game / Chrome SwiftShader',heroes:[]};
  for(const hero of [4,107]){
    await page.evaluate(async hero=>{
      await app.toMenu();Object.assign(app.meta.profile.settings,{tips:false,showBanners:false,reduceFlashes:false,ultQuiet:true});
      if(!await app.startRun({species:hero,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
      app.halted=true;
      const r=app.run;r.state='play';r.ui.hideModal();r.godMode=true;r.stageCleared=false;
      r.enemies.clear();r.vfx.clear();r.pickups.clear();r.ult.clear();
      r.player.dead=false;r.player.pos.set(0,0,25);r.player.motionView.reset(0,0,25);
      r.camTarget.copy(r.player.pos);r.updateCamera(1);r.renderAlpha=1;
      await r.ui.prepareEntryIcons();
      inspected.doc.querySelectorAll('.run-hint,.zx-intro,.banner').forEach(n=>n.remove());
      const seal=r.ui.touch.ult.querySelector('.zx-ult-progress');
      const sample=document.createElement('canvas');sample.width=seal.width;sample.height=seal.height;
      const ctx=sample.getContext('2d',{willReadFrequently:true});
      window.ultimateIconProbe={
        seal,
        read(t){
          r.time=this.fullAt+t;r.ui.hud(r);r.ui.ultHud(r);
          ctx.clearRect(0,0,sample.width,sample.height);ctx.drawImage(seal._surface,0,0);
          return ctx.getImageData(0,0,sample.width,sample.height).data;
        },
        diff(a,b){
          const counts={face:0,rim:0,outside:0};
          for(let y=0;y<sample.height;y++)for(let x=0;x<sample.width;x++){
            const i=(y*sample.width+x)*4,radius=Math.hypot(x+.5-sample.width/2,y+.5-sample.height/2)*84/sample.width;
            if(a[i]===b[i]&&a[i+1]===b[i+1]&&a[i+2]===b[i+2]&&a[i+3]===b[i+3])continue;
            if(radius<36)counts.face++;else if(radius<41.8)counts.rim++;else counts.outside++;
          }
          return counts;
        },
        draw(t){this.read(t);r.renderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);},
      };
    },hero);
    const result=await page.evaluate(()=>{
      const r=app.run,u=r.ult,p=ultimateIconProbe;r.time=10;let ticks=0;
      while(!u.ready&&ticks<46*60){r.time+=1/60;u.update(1/60);ticks++;}
      p.fullAt=r.time;
      const a=p.read(0),b=p.read(.5),c=p.read(1),loop=p.read(2.5);
      const face=p.seal.readyFace,canvas=document.createElement('canvas');canvas.width=face.width;canvas.height=face.height;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(face._surface,0,0);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let holes=0,outside=0;
      for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
        const radius=Math.hypot(x+.5-canvas.width/2,y+.5-canvas.height/2),alpha=pixels[(y*canvas.width+x)*4+3];
        if(radius<canvas.width/2-1&&alpha<250)holes++;
        if(radius>canvas.width/2+1&&alpha>0)outside++;
      }
      const off={};
      for(const state of ['charging','active','dead','cleared','calm']){
        u.charge=state==='charging'?.35:1;u.active=state==='active'?1:0;
        r.player.dead=state==='dead';r.stageCleared=state==='cleared';r.meta.profile.settings.reduceFlashes=state==='calm';
        off[state]=p.diff(p.read(.5),p.read(1));
      }
      r.meta.profile.settings.reduceFlashes=false;r.player.dead=false;u.active=0;
      // Room completion clears the old arrival timestamp but keeps full charge.
      r.stageCleared=true;u.readyFlashAt=u.readyBlinkAt=null;p.read(3);
      r.stageCleared=false;const carry=p.diff(p.read(3),p.read(3.5));
      u.readyFlashAt=p.fullAt;u.readyBlinkAt=p.fullAt-1.4;p.draw(.5);
      return {hero:r.startSpecies,key:face.dataset.referenceUltimate,recharge:{seconds:ticks/60,rate:u.rate(),ready:u.ready},
        round:{width:canvas.width,height:canvas.height,holes,outside},
        blink:p.diff(a,b),breath:p.diff(a,c),loop:p.diff(b,loop),off,carry,
        label:r.ui.touch.ult.getAttribute('aria-label')};
    });
    assert.equal(result.key,hero===4?'fire':'slam');
    assert.ok(result.recharge.ready&&Math.abs(result.recharge.seconds-45/result.recharge.rate)<=1/60+1e-8);
    assert.equal(result.round.width,result.round.height);assert.equal(result.round.holes,0);assert.equal(result.round.outside,0);
    for(const variation of [result.blink,result.breath,result.carry]){
      assert.ok(variation.face>1000&&variation.rim>100,'both the icon and circular rim visibly blink');assert.equal(variation.outside,0);
    }
    assert.deepEqual(result.loop,{face:0,rim:0,outside:0},'the reminder repeats every two seconds');
    for(const [state,diff] of Object.entries(result.off))assert.deepEqual(diff,{face:0,rim:0,outside:0},state+' does not blink');
    assert.ok(result.label.includes('可释放'));
    await page.screenshot({path:path.join(dir,'ready-'+hero+'.png')});
    for(let frame=0;frame<16;frame++){
      const png=await page.evaluate(t=>{const p=ultimateIconProbe;p.read(t);return p.seal._surface.toDataURL('image/png');},frame/8);
      fs.writeFileSync(path.join(dir,'icon-'+hero+'-'+frame+'.png'),Buffer.from(png.split(',')[1],'base64'));
    }
    result.progress=await page.evaluate(()=>{
      const r=app.run,p=ultimateIconProbe,rows=[];
      for(const charge of [0,.25,.75,.999,1]){
        r.ult.charge=charge;r.stageCleared=true;
        const pixels=p.read(0),w=p.seal.width,unit=w/84;
        const at=(x,y)=>Array.from(pixels.slice((Math.floor(y*unit)*w+Math.floor(x*unit))*4,(Math.floor(y*unit)*w+Math.floor(x*unit))*4+3));
        let colored=0;
        for(let i=0;i<pixels.length;i+=4){
          if(pixels[i+3] && (pixels[i]!==pixels[i+1] || pixels[i+1]!==pixels[i+2]))colored++;
        }
        rows.push({charge,colored,shown:Number(p.seal.dataset.progress),top:at(42,2),right:at(82,42),bottom:at(42,82),left:at(2,42)});
      }
      r.stageCleared=false;r.ult.charge=.35;p.draw(0);return rows;
    });
    for(const row of result.progress){
      assert.equal(row.shown,row.charge);
      if(row.charge<1)assert.equal(row.colored,0,'Every visible face and rim pixel must be neutral during recharge');
      else assert.ok(row.colored>1000,'Full charge restores the coloured artwork');
    }
    assert.ok(Math.max(...result.progress[0].top)<80);
    assert.ok(result.progress[2].bottom.reduce((a,b)=>a+b)>400);
    assert.ok(result.progress.at(-1).left[0]>200);
    await page.screenshot({path:path.join(dir,'charging-'+hero+'.png')});
    result.release=await page.evaluate(()=>{
      const r=app.run,p=ultimateIconProbe;r.ult.charge=1;r.ult.readyFlashAt=p.fullAt;r.ult.readyBlinkAt=p.fullAt-1.4;p.draw(0);
      const button=r.ui.touch.ult.getBoundingClientRect(),view=inspected.doc.getElementById('game').getBoundingClientRect();
      window.tap(button.left+button.width/2-view.left,button.top+button.height/2-view.top);
      r.ult.update(0);r.input.endFrame();r.ult.castBanner=null;p.draw(.25);
      return {cast:r.ult.castAt===r.realTime,charge:r.ult.charge,flash:r.ult.readyFlashAt,blink:r.ult.readyBlinkAt,ready:r.ui.touch.ult.classList.contains('ready'),disabled:r.ui.touch.ult.getAttribute('aria-disabled'),
        cutIn:!!r.ui.root.querySelector('[data-kind="ultimate"]')};
    });
    assert.deepEqual(result.release,{cast:true,charge:0,flash:null,blink:null,ready:false,disabled:'true',cutIn:false});
    const portraits=[];
    for(const species of hero===4?[4,5,6]:[107]){
      const card=await page.evaluate(async species=>{
        const r=app.run,oni=species===107;
        const now=performance.now.bind(performance);let clock=now();
        performance.now=()=>clock;
        try{
          r.ui.clearBossArrival();r.ult.clear();r.player.setSpecies(species);
          const waitFrame=()=>new Promise(resolve=>setTimeout(resolve,65));
          const find=()=>r.ui.root.querySelector('.zx-review-arrival');
          r.ui.bossIntro(oni?107:92,false,1.4,oni?'震震':'青行灯',oni?'霸主':'召唤者',oni?'totem':'summoner');
          const enemy=find().getAttribute('aria-label');
          Object.assign(r.meta.profile.settings,{ultQuiet:false,ultPose:true});
          r.ult.charge=1;r.ult.fire();
          const panel=find(),theme=panel.dataset.theme;
          if(!theme)throw Error('No hero cut-in on the cast frame');
          const source=window.__host.files.pathFor('assets/ui-paper/'+theme+'-cutin.webp');
          for(let i=0;i<50&&!nativeImageLoads.some(img=>img.path===source&&img.width===960);i++)await waitFrame();
          clock+=320;await waitFrame();
          ultimateIconProbe.draw(.25);
          // Sample the submitted GPU artwork over transparency, with the HUD
          // and battlefield excluded. Also catch per-frame texture uploads.
          const gl=app.r.renderer.getContext(),width=800,height=oni?378:450;
          const fbo=gl.createFramebuffer(),buffer=gl.createRenderbuffer(),original=gl.drawArrays;
          const pixels=new Uint8Array(width*height*4);
          gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,width,height);
          gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,buffer);
          gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindRenderbuffer(gl.RENDERBUFFER,null);
          let submitted=0;
          gl.drawArrays=function(...args){
            const prog=gl.getParameter(gl.CURRENT_PROGRAM),active=gl.getUniformLocation(prog,'heroActive');
            if(active&&gl.getUniform(prog,active)){
              const viewport=gl.getParameter(gl.VIEWPORT);
              gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,width,height);
              gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);original.apply(this,args);
              gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);submitted++;
              gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(...viewport);
            }
            return original.apply(this,args);
          };
          const bytes=auditUploadBytes;
          try{inspected.env.drawUI(app.r.renderer);}
          finally{gl.drawArrays=original;gl.deleteFramebuffer(fbo);gl.deleteRenderbuffer(buffer);}
          if(submitted!==1||auditUploadBytes!==bytes)throw Error('Expected one resident hero card draw');
          const sample=(x,y)=>pixels.slice(((height-1-y)*width+x)*4,((height-1-y)*width+x)*4+4);
          let portrait=0,opaqueSamples=0;
          for(let y=38;y<190;y+=4)for(let x=530;x<775;x+=4){
            const [red,,blue,alpha]=sample(x,y);
            portrait=(Math.imul(31,portrait)+red*256+blue)>>>0;
            if(alpha>192)opaqueSamples++;
          }
          const rect=panel.getBoundingClientRect(),view=inspected.env;
          const stage=r.ui.root.querySelector('[data-ui-region="challenge-stage"]').getBoundingClientRect();
          const pos=r.player.pos,feet=r.ui.project(r,pos.x,pos.y,pos.z);
          ultimateIconProbe.finishCard=async()=>{
            clock+=1050;
            try{
              for(let i=0;i<12&&find()===panel;i++)await waitFrame();
              return {next:find()?.getAttribute('aria-label'),enemy};
            }finally{performance.now=now;}
          };
          return {label:panel.getAttribute('aria-label'),kind:panel.dataset.kind,theme,portrait,opaqueSamples,
            width:rect.width,height:rect.height,viewWidth:view.innerWidth,
            atlas:nativeImageLoads.some(img=>img.path===source&&img.width===960),
            clipped:sample(5,24)[3],band:[...sample(9,oni?160:228)],centreAlpha:sample(400,oni?115:148)[3],castBanner:r.ult.castBanner,
            clearOfBattle:rect.left>=-1&&rect.right<=view.innerWidth+1&&rect.top>=stage.bottom&&rect.bottom<feet.y-16};
        }catch(error){performance.now=now;throw error;}
      },species);
      assert.equal(card.label,hero===4?'火力全开 · 青坊主':'回旋重砸 · 震震');
      assert.equal(card.kind,'ultimate');assert.equal(card.castBanner,null);
      assert.equal(card.theme,hero===4?'spirit-burst':'oni-slam');
      assert.ok(Math.abs(card.width-card.viewWidth)<=1,'the banner spans the phone');
      const originalHeight=hero===4?300:252;
      assert.ok(Math.abs(card.height-card.width*originalHeight*1.5/800)<=1,'the banner is 50% thicker');
      assert.ok(card.atlas&&card.clearOfBattle);assert.equal(card.clipped,0);
      assert.ok(card.opaqueSamples>300,'the character is visible above the translucent card');
      assert.ok(card.band[3]>100&&card.band[3]<155&&card.centreAlpha>0&&card.centreAlpha<60);
      if(hero===4)assert.ok(card.band[2]>card.band[0]);
      portraits.push(card.portrait);
      if(species===hero)await page.screenshot({path:path.join(dir,hero===4?'青坊主大招.png':'震震大招.png')});
      if(species===6)await page.screenshot({path:path.join(dir,'青坊主二阶大招.png')});
      const {next,enemy}=await page.evaluate(()=>ultimateIconProbe.finishCard());
      assert.equal(next,enemy,'enemy notice resumes after the skill');
    }
    if(hero===4)assert.equal(new Set(portraits).size,1,'all monk forms use the supplied cut-in portrait');
    report.heroes.push(result);
    console.log('Ultimate icon passed:',hero,'natural recharge, circular silhouette, looping reminder, carry-over, calm mode, release and charge arc');
  }
  await page.evaluate(()=>{delete window.ultimateIconProbe;});
  fs.writeFileSync(path.join(dir,'ultimate-icon-ready.json'),JSON.stringify(report,null,2));
}
