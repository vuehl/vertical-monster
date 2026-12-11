import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewCombatFeel(page,dir){
  await page.setViewport({width:390,height:844,deviceScaleFactor:1});
  const report={environment:'Compiled WeChat game / Chrome SwiftShader, not real-phone performance',icons:[],waves:[]};
  await page.evaluate(()=>{
    app.halted=true;app.meta.profile.settings.tips=false;
    window.feelSetup=()=>{
      const r=app.run,p=r.player;r.state='play';r.ui.hideModal();r.godMode=true;
      r.enemies.clear();r.vfx.clear();r.pickups.clear();r.projectiles.clear();r.zones.clear();r.ult.clear();
      p.pos.set(0,0,25);p.vel.set(0,0,0);p.speedNow=0;p.iframes=0;p.dead=false;
      p.motionView.reset(0,0,25);r.camTarget.copy(p.pos);r.renderAlpha=1;r.updateCamera(1);
      inspected.doc.querySelectorAll('.run-hint,.zx-intro,.banner').forEach(n=>n.remove());
    };
    window.feelDraw=()=>{
      const r=app.run;r.renderWorld(0);r.ui.hud(r);app.r.render(0);
      inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
    };
    feelSetup();feelDraw();
  });
  for(const [state,charge,active] of [['charging',.35,0],['ready',1,0],['active',1,1]]){
    const icon=await page.evaluate(({state,charge,active})=>{
      const r=app.run;r.ult.charge=charge;r.ult.active=active;r.ult.readyFlashAt=null;feelDraw();
      const canvas=inspected.doc.querySelector('.zx-ult-progress'),face=canvas.readyFace;
      const scaled=inspected.doc.createElement('canvas');scaled.width=canvas.width;scaled.height=canvas.height;
      const ctx=scaled.getContext('2d'),unit=canvas.width/84;ctx.setTransform(unit,0,0,unit,0,0);ctx.drawImage(face,5,5,74,74);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const shown=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      let added=0;
      for(let i=3;i<pixels.length;i+=4){
        const x=Math.floor(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);
        if(Math.hypot(x-canvas.width/2,y-canvas.height/2)<=38*unit&&Math.abs(pixels[i]-shown[i])>1)added++;
      }
      return {state,key:face.dataset.referenceUltimate,added};
    },{state,charge,active});
    assert.equal(icon.key,'fire');assert.equal(icon.added,0,'the outer charge ring leaves the supplied silhouette intact');
    report.icons.push(icon);await page.screenshot({path:path.join(dir,'ultimate-'+state+'.png')});
  }
  report.pickups=await page.evaluate(()=>{
    feelSetup();const r=app.run,p=r.player,q=r.pickups;const before=p.xp;
    q.spawnXp(4,0,25,1);q.spawnXp(0,0,37,1);
    q.age.fill(1,0,2);q.rest.fill(1,0,2);q.update(1/30);
    const attracted=[...q.attract.slice(0,2)];p.vel.set(0,0,-20);p.speedNow=8.2;
    for(let i=0;i<45;i++){p.pos.z-=20/30;q.update(1/30);}
    return {attracted,remaining:q.count,xpGain:p.xp-before};
  });
  assert.deepEqual(report.pickups.attracted,[1,1]);assert.equal(report.pickups.remaining,0);
  assert.ok(report.pickups.xpGain>0);
  // Enter the comb's actual unlocked room; the ordinary roster deliberately
  // substitutes first-room monsters if a later monster is requested too soon.
  await page.evaluate(async()=>{const r=app.run;r.stage=2;r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();feelSetup();feelDraw();});
  await page.waitForFunction(()=>{const s=app.run.sprites;return s.getMonster(104,'篦齿婆').ready&&s.monsterFrame('篦齿婆',0,0)?.sole?.length;});
  report.comb=await page.evaluate(()=>{
    const r=app.run,e=r.enemies,p=r.player,out=[];
    for(const fps of [30,60])for(const [name,dx,dz] of [['right',1,0],['left',-1,0],['up',0,-1],['down',0,1]]){
      feelSetup();const id=e.spawnBichipo(0,25,1,1);
      if(id<0||e.glyphWords[id]!=='篦齿婆')throw Error('Comb sample missing from its unlocked room');
      e.fx[id]=dx;e.fz[id]=dz;p.pos.set(dx*12,0,25+dz*29);
      let phase=null,cycles=0,maxRoll=0,planted=true;
      for(let i=0;i<fps;i++){
        r.time+=1/fps;r.realDt=1/fps;e.update(1/fps);r.renderWorld(0);
        const walk=e.combWalks[id];if(!walk)throw Error('Comb disappeared while walking');
        if(phase!==null)cycles+=(walk.phase-phase+1)%1;phase=walk.phase;
        maxRoll=Math.max(maxRoll,Math.abs(walk.roll));planted&&=Number.isFinite(walk.soleY);
      }
      out.push({fps,name,cycles,maxRoll,planted});
    }
    feelSetup();
    for(let i=0;i<3;i++){const id=e.spawnBichipo((i-1)*3,21,1,1);e.fx[id]=Math.sin(i*Math.PI/3);e.fz[id]=Math.cos(i*Math.PI/3);}
    feelDraw();return out;
  });
  for(const sample of report.comb){assert.ok(sample.cycles>0&&sample.cycles<=1.851);assert.ok(sample.planted&&sample.maxRoll<.151);}
  await page.screenshot({path:path.join(dir,'comb-ground-walk.png')});
  async function wave(room){
    for(const type of ['fire','water']){
      const sample=await page.evaluate(type=>{
        feelSetup();const r=app.run,fx=r.vfx.crafted,p=r.player;
        fx.nova(type,p.pos.x,10,p.pos.z,6);r.time+=.2;r.vfx.update(.2);feelDraw();
        const rings=r.vfx.rings;
        return {type,count:rings.n,height:rings.py[0],floor:r.terrain.surface(p.pos.x,p.pos.z),
          radius:rings.r1[0],depth:rings.depthScale[0],upright:fx.entries.some(e=>e.mode===5)};
      },type);
      assert.ok(sample.count>=1);assert.equal(sample.radius,6);assert.equal(sample.depth,1);
      assert.ok(Math.abs(sample.height-sample.floor)<.3);assert.equal(sample.upright,false);
      report.waves.push({room,...sample});await page.screenshot({path:path.join(dir,room+'-'+type+'-wave.png')});
    }
  }
  await wave('arena');
  await page.evaluate(async()=>{const r=app.run;r.stage=7;r.survival.selected={kind:'next'};r.survival.rewarded=true;await r.changeZone();});
  await wave('boss');
  fs.writeFileSync(path.join(dir,'combat-feel.json'),JSON.stringify(report,null,2));
  console.log('Combat feel:',JSON.stringify(report));
}
