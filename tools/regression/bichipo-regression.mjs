import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function reviewBichipo(page,dir){
  await page.waitForFunction(()=>{
    const sprites=app.run.sprites,batch=sprites.getMonster(104,'篦齿婆');
    return batch.ready&&sprites.monsterFrame('篦齿婆',0,0)?.sole?.length;
  },{timeout:30000});
  const report=await page.evaluate(()=>{
    const run=app.run,en=run.enemies,player=run.player,terrain=run.terrain;
    const name='篦齿婆',savedPlayer=player.pos.clone();
    run.state='play';run.dragonDuel=false;run.godMode=true;en.clear();
    inspected.doc.querySelectorAll('.run-hint,.zx-intro').forEach(node=>node.remove());
    const require=(condition,message)=>{if(!condition)throw Error(message);};
    const batch=run.sprites.getMonster(104,name),image=batch.material.uniforms.zxGlyph.value.image;
    const frames=[];
    for(let yaw=0;yaw<32;yaw++){
      const first=run.sprites.monsterFrame(name,yaw/4,0);
      const next=run.sprites.monsterFrame(name,yaw/4,.10);
      require(first.rect.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'Invalid atlas direction '+yaw);
      require(first.sole.length>=4&&first.sole.every(Number.isFinite),'Missing foot silhouette '+yaw);
      require(first.rect.some((v,i)=>v!==next.rect[i]),'No gait frames for direction '+yaw);
      frames.push({yaw,rect:[...first.rect],solePoints:first.sole.length/2});
    }
    const original=en.spawnBichipo(player.pos.x,player.pos.z,1,1);
    require(original>=0&&en.glyphWords[original]===name&&en.flags[original]===0,'Ordinary spawn identity');
    en.kill(original);
    const reused=en.spawn(104,player.pos.x,player.pos.z,1,1);
    require(reused===original&&en.glyphWords[reused]!==name,'Reused slot retained Bichipo');
    en.kill(reused);
    const proxy=en.spawnProxy(104,player.pos.x,player.pos.y,player.pos.z,65536,1,name);
    require(proxy===original&&en.glyphWords[proxy]===name,'Replica lost Bichipo identity');
    en.clear();
    require(en.glyphWords[proxy]===undefined,'Cleared slot retained Bichipo identity');

    // Exercise the real enemy update and rendering paths, with only one enemy
    // and manual frames so player skills cannot kill the sample mid-walk.
    const id=en.spawnBichipo(savedPlayer.x,savedPlayer.z,1,1);
    require(id>=0,'Movement sample failed to spawn');
    en.fx[id]=1;en.fz[id]=0;
    const origin={x:en.x[id],z:en.z[id]},dt=1/30;
    let distance=0,maxRoll=0,plantedFrames=0,maxPlantError=0;
    const phases=[];
    const render=()=>{
      run.renderWorld(0);
      const walk=en.combWalks[id],group=batch.zxGroup;
      require(walk&&Number.isFinite(walk.soleY),'Walking silhouette has no planted sole');
      require(group?.count===1,'Expected one visible Bichipo instance');
      for(const field of ['aPos','aSize','aUV','aFx','aLook']){
        const attribute=group[field];
        require(attribute.array.subarray(0,attribute.itemSize).every(Number.isFinite),'Non-finite '+field);
      }
      require(Math.abs(group.aLook.array[0]-walk.soleY)<1e-5,'Sole offset missing from GPU instance');
      require(Math.abs(group.aLook.array[1]-walk.roll)<1e-5,'Foot roll missing from GPU instance');
      maxPlantError=Math.max(maxPlantError,Math.abs(group.aPos.array[1]-en.y[id]));
      maxRoll=Math.max(maxRoll,Math.abs(walk.roll));plantedFrames++;
      return walk;
    };
    for(const direction of [1,-1]){
      player.pos.set(origin.x+direction*8,terrain.surface(origin.x+direction*8,origin.z),origin.z);
      for(let frame=0;frame<30;frame++){
        const x=en.x[id],z=en.z[id];
        run.time+=dt;run.realDt=dt;en.update(dt);
        distance+=Math.hypot(en.x[id]-x,en.z[id]-z);
        render();
      }
      phases.push({direction,x:en.x[id],z:en.z[id],fx:en.fx[id],fz:en.fz[id],phase:en.combWalks[id].phase});
    }
    en.frozen[id]=10;
    for(let frame=0;frame<45;frame++){run.time+=dt;en.update(dt);render();}
    const stoppedRoll=Math.abs(en.combWalks[id].roll);
    require(distance>.25&&maxRoll>.001,'The real walking sample never stepped');
    require(stoppedRoll<.005,'Frozen Bichipo did not settle its feet');
    require(maxPlantError<1e-5,'Rendered feet lifted away from the simulated ground');

    // Find a real desk prop boundary. Sweep through the same collision entry
    // point used by enemy.update, verifying the new ground walker cannot jump
    // or penetrate a prop when directed into its edge.
    let boundary;
    for(const collider of terrain.colliders){
      if(boundary)break;
      for(let direction=0;direction<8&&!boundary;direction++){
        const angle=direction*Math.PI/4,dx=Math.cos(angle),dz=Math.sin(angle);
        let previous;
        for(let d=(collider.r||4)+en.radius[id]+3;d>=0;d-=.2){
          const x=collider.x+dx*d,z=collider.z+dz*d,y=terrain.surface(x,z);
          const hit=terrain.hitProp(x,y,z,en.radius[id]);
          if(hit&&previous){boundary={from:previous,to:{x,z,y}};break;}
          previous=hit?undefined:{x,z,y};
        }
      }
    }
    require(boundary,'No desk prop boundary available for collision check');
    en.x[id]=boundary.from.x;en.z[id]=boundary.from.z;en.y[id]=boundary.from.y;
    en.air[id]=0;
    en.moveAcrossProps(id,boundary.from.x,boundary.from.z,boundary.to.x,boundary.to.z,dt,false,.2);
    require(!terrain.hitProp(en.x[id],en.y[id],en.z[id],en.radius[id]-.001),'Bichipo entered a desk prop');
    require(!en.air[id],'Bichipo jumped at the desk prop');
    const collision={from:boundary.from,target:boundary.to,resolved:{x:en.x[id],z:en.z[id]},side:en.propSide[id]};

    // Keep the final sample close to the original camera for visual inspection.
    en.clear();player.pos.copy(savedPlayer);
    const visible=[];
    for(let i=0;i<3;i++){
      const sample=en.spawnBichipo(savedPlayer.x+(i-1)*3,savedPlayer.z-4,1,1);
      require(sample>=0,'Screenshot sample failed to spawn');
      en.fx[sample]=Math.sin(i*Math.PI/3);en.fz[sample]=Math.cos(i*Math.PI/3);
      visible.push(sample);
    }
    run.renderWorld(0);app.r.render(0);inspected.env.drawUI(app.r.renderer);
    return {atlas:{width:image.width,height:image.height},frames,slots:{original,reused,proxy},
      movement:{distance,maxRoll,stoppedRoll,plantedFrames,maxPlantError,phases},collision,
      visible:visible.map(id=>({id,word:en.glyphWords[id],soleY:en.combWalks[id]?.soleY})),
      groups:[...run.sprites.glyphGroups.values()].filter(g=>g.count&&g.source.zxGlyph===name)
        .map(g=>({name:g.source.zxGlyph,count:g.count,ready:g.source.ready}))};
  });
  assert.equal(report.frames.length,32);
  assert.equal(new Set(report.frames.map(frame=>frame.rect.join(','))).size,32);
  assert.ok(report.groups.length&&report.groups.every(group=>group.ready));
  assert.ok(report.visible.every(actor=>Number.isFinite(actor.soleY)));
  await page.screenshot({path:path.join(dir,'bichipo-ground-walk.png')});
  fs.writeFileSync(path.join(dir,'bichipo-report.json'),JSON.stringify(report,null,2));
  console.log('Bichipo: 32 directions, independent spawn/replica identities, reused slots, real walking/turning, planted feet and desk collision passed.');
}
