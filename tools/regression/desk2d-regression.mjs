import assert from 'node:assert/strict';
import layout from '../../resources/public/config/desk2d-layout.json' with {type:'json'};
import {deskBattleLayers} from '../../source/src/world/desk-stage-layout.js';
import path from 'node:path';
import fs from 'node:fs/promises';
import {verifyBillGaze} from './bill-gaze-regression.mjs';
import {verifyDeskShelf} from './desk-shelf-regression.mjs';
import {verifyDeskNavigation} from './desk-navigation-regression.mjs';
export async function verifyDesk(page,dir){
 await page.evaluate(()=>{window.holdHomeStatus=false;window.releaseHomeStatus?.();releaseOptionalDownloads();releaseTextDownload();});
 await page.waitForFunction(()=>window.app?.screen?.querySelector('button')||window.problem,{timeout:35000});
 const click=async(selector,match)=>{const el=await page.waitForFunction((sel,txt)=>[...app.screen.querySelectorAll(sel)].find(el=>!txt||el.textContent.includes(txt)),{timeout:15000},selector,match);await el.evaluate(el=>el.click());await el.dispose();};
 console.log('Home',await page.evaluate(()=>app.screen.textContent.slice(0,250)));
 if(await page.evaluate(()=>!!app.screen.querySelector('.auth-body button')))await click('.auth-body button');
 // Device placement and interaction checks need the populated single-stage desk.
 const mode=process.argv.includes('--desk-route-only')?'standard':'single-stage';
 await page.evaluate(async mode=>{
   if(!app.meta.account)await app.meta.load(await app.backend.guest());
   await inspected.env.prepareForest();
   if(!await app.startRun({species:4,biome:'forest',tier:0,boosts:[],mode}))
     throw app.lastStartError||Error('Could not start the desk route');
 },mode);
 await page.waitForFunction(()=>app.run?.terrain?.desk2d&&app.run.time>.1,{timeout:30000});
 if(process.argv.includes('--desk-exterior-only')){
   const {verifyDeskExterior}=await import('./desk-exterior-regression.mjs');
   await verifyDeskExterior(page,dir);
   return;
 }
 if(process.argv.includes('--desk-pickups-only')){
   const pickup=await page.evaluate(()=>{
     const r=app.run,f=r.interactables,p=r.player;
     app.halted=true;
     const caption=r.ui.root.querySelector('.zx-stage-caption').getAttribute('aria-label');
     const level=p.level;
     // Use the normal chest dialog with a deterministic item pool.
     const pool=r.meta.itemInPool,stage=r.stage;
     r.stage=6;
     r.meta.itemInPool=key=>key==='tm-case';
     try{r.rollChestItem(false);}finally{r.meta.itemInPool=pool;r.stage=stage;}
     const dialog=r.ui.modalEl;
     const item=dialog.querySelector('.zx-loot-name h3').textContent;
     dialog.querySelector('[data-item-action="take"]').click();
     return {caption,item,levels:p.level-level,queued:r.pendingLevels,moveCap:p.moveCap};
   });
   const {caption,...effects}=pickup;
   assert.match(caption,/^同事的办公桌 · 1\/1区/);
   assert.deepEqual(effects,{item:'蛋白粉',levels:1,queued:1,moveCap:8});
   await page.waitForFunction(()=>{
     const r=app.run;r.update(1/30);
     return r.state==='modal' && r.ui.modalEl.querySelector('.zx-upgrade [data-offer]');
   },{timeout:5000,polling:50});
   await page.evaluate(()=>app.run.ui.modalEl.querySelector('.zx-upgrade [data-offer]').click());
   await page.waitForFunction(()=>app.run.pendingLevels===0&&app.run.state==='play',{timeout:5000});
   console.log('Desk caption and protein powder upgrade passed',pickup);
   return;
 }
 if(process.argv.includes('--desk-route-only')){
   const area=await page.evaluate(async()=>{
     const r=app.run;app.halted=true;r.state='play';r.godMode=true;
     const scenery=()=>{
       const t=r.terrain;
       return JSON.stringify({
         tiles:t.group.children.map(m=>JSON.stringify([m.name,m.position.toArray(),m.scale.toArray(),m.renderOrder])).sort(),
         colliders:t.colliders,spawn:t.spawn.toArray(),atlas:t.deskAtlas.art.src,
       });
     };
     const placements=()=>r.interactables.list.map(({kind,x,z})=>({kind,x,z}));
     const before=scenery(), first=placements();
     await r.enterPortal();
     r.updateCamera(0);r.ui.hud(r);r.renderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
     return {stage:r.terrain.zxStage,sameScenery:before===scenery(),first,second:placements(),
       spawnFree:r.terrain.canReachDeskPoint(r.player.pos.x,r.player.pos.z),
       sitesClear:r.terrain.facilitySites.every(s=>r.interactables.fitsOnDesk(s.x,s.z,6.5,s.surface))};
   });
   assert.equal(area.stage,2);assert.ok(area.sameScenery&&area.spawnFree&&area.sitesClear);
   for(const [layout,dice] of [[area.first,2],[area.second,1]]){
     for(const [kind,count] of [['chest',dice],['freechest',dice]])
       assert.equal(layout.filter(f=>f.kind===kind).length,count);
   }
   const otherKinds=layout=>layout.map(f=>f.kind).filter(k=>!['chest','freechest'].includes(k)).sort();
   assert.deepEqual(otherKinds(area.first),otherKinds(area.second));
   for(const kind of ['boss','bill']){
     const first=area.first.find(f=>f.kind===kind),second=area.second.find(f=>f.kind===kind);
     assert.ok(first&&second);assert.notDeepEqual(first,second);
   }
   await page.screenshot({path:path.join(dir,'desk-route-area-2.png')});
   const final=await page.evaluate(async()=>{
     const r=app.run;r.hints.seen.add('g');await r.enterPortal();
     const f=r.interactables,[door]=f.list;
     const sample=()=>{
       r.update(0);r.ui.hud(r);f.render();
       return [door.dock.seconds,r.ui.root.querySelector('.zx-hud-clock').textContent,door.dock.state,r.bossSpawned];
     };
     if(!door?.dock)throw Error('Missing final desk clock');
     const start=sample();
     for(let i=0;i<65;i++)r.update(1/30);
     const elapsed=sample();
     r.renderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);
     return {stage:r.terrain.zxStage,kinds:f.list.map(o=>o.kind),layers:[...new Set(r.terrain.group.children.map(m=>m.name))].sort(),
       start,elapsed,covers:r.sanctuary.covers.length,reachable:r.terrain.canReachDeskPoint(door.x,door.z)};
   });
   assert.deepEqual(final,{stage:4,kinds:['boss'],layers:['desk2d/desk','desk2d/shelf'],
     start:[0,'00:00','idle',false],elapsed:[2,'00:02','idle',false],covers:0,reachable:true});
   await page.waitForFunction(()=>!app.run.ui.root.querySelector('.zx-intro'));
   await page.evaluate(()=>{const r=app.run;r.renderWorld(0);app.r.render(0);inspected.env.invalidateUI();inspected.env.drawUI(app.r.renderer);});
   await page.screenshot({path:path.join(dir,'desk-route-final.png')});
   assert.deepEqual(await page.evaluate(()=>{
     const r=app.run,f=r.interactables,[door]=f.list;
     r.player.pos.set(door.x,door.y,door.z);f.update(1/30,1/30);f.render();
     return [door.used,r.boss.alive,r.boss.name===r.enemies.glyphWords[r.boss.bossIndex],door.dock.state];
   }),[true,true,true,'playing']);
   const victory=await page.evaluate(async()=>{
     const r=app.run;
     for(let frame=0;frame<360&&r.state==='cinematic';frame++)r.update(1/60);
     const kit=r.boss.kit;
     kit.enterPhase(2);kit.enterPhase(3);
     r.combat.killEnemy(r.boss.bossIndex,{type:'normal'});
     const portal=r.interactables.list.find(f=>f.kind==='portal');
     await portal.modelReady;
     return {cleared:r.stageCleared,phase:kit.phase,portal:portal.model.name};
   });
   assert.deepEqual(victory,{cleared:true,phase:3,portal:'desk2d/device-portal'});
   console.log('Desk route, clock and manual final boss passed',area,final);
   return;
 }
 if(process.argv.includes('--bill-gaze-only')){
   await page.evaluate(()=>{app.halted=true;app.run.state='paused';});
   await verifyBillGaze(page,dir,'desk');
   await page.evaluate(async()=>{await app.run.changeZone();app.run.state='paused';});
   await verifyBillGaze(page,dir,'stage2');
   return;
 }
 const placement=await page.evaluate(()=>{
   const r=app.run,t=r.terrain,f=r.interactables;
   const {width,height}=window.deskArtSize;
   const spawn={x:Math.round((t.spawn.x/t.deskBounds.x+1)*width/2),z:Math.round((t.spawn.z/t.deskBounds.z+1)*height/2)};
   const sites=t.facilitySites.map(s=>{
     const occupants=f.list.filter(b=>b.x===s.x&&b.z===s.z);
     const radius=4.5;
     return {surface:s.surface,kinds:occupants.map(b=>b.kind),clear:f.fitsOnDesk(s.x,s.z,radius,s.surface),
       walkable:!t.hitProp(s.x,0,s.z,r.player.radius),spawnDistance:Math.hypot(s.x-t.spawn.x,s.z-t.spawn.z)};
   });
   const boss=f.list.find(b=>b.kind==='boss');
   return {spawn,sites,bossDefault:f.fitsOnDesk(boss.x,boss.z,6.5)&&Math.hypot(boss.x-t.spawn.x,boss.z-t.spawn.z)>=(t.play-9)*.55};
 });
 assert.deepEqual(placement.spawn,{x:1820,z:1320});
 assert.equal(placement.sites.length,2);
 assert.ok(placement.bossDefault&&placement.sites.every(s=>s.kinds.length<=1&&s.kinds[0]!=='boss'&&s.clear&&s.walkable&&s.spawnDistance>=14),JSON.stringify(placement));
 console.log('Desk placement',placement);
 await verifyDeskNavigation(page);
 if(process.argv.includes('--desk-navigation-only'))return;
 const seedChecks=await page.evaluate(()=>{
   const run=app.run,live=run.interactables,t=run.terrain;
   const terrain=Object.create(t),probe=Object.create(live);
   probe.run={terrain,player:run.player,stage:run.stage,r:run.r};probe.add=(kind,x,z,options)=>{
     const r=({boss:4,bill:3.4}[kind]??2.6);
     const f={kind,x,z,r};probe.list.push(f);return f;
   };
   let seedsUsingExtension=0;
   for(let seed=1;seed<=64;seed++){
     terrain.seed=seed;probe.list=[];probe.populate();
     const inExtension=f=>(f.z/t.deskBounds.z+1)*window.deskArtSize.height/2>2892;
     if(probe.list.some(inExtension))seedsUsingExtension++;
     if(!probe.pickupSites.some(inExtension))throw Error('No refill sites in the new desk area for seed '+seed);
     for(const s of terrain.facilitySites){
       const match=probe.list.filter(f=>f.x===s.x&&f.z===s.z);
       if(match.length>1||match[0]?.kind==='boss')throw Error('指定点分配失败 '+seed+' / '+s.surface);
     }
     for(const [kind,count] of [['chest',2],['freechest',2]])
       if(probe.list.filter(f=>f.kind===kind).length!==count)throw Error('Wrong opening count for '+kind);
     for(const f of probe.list){
       if(['chest','freechest'].includes(f.kind)&&!probe.chestOutsideEntryView(f.x,f.z))throw Error('Initial gacha is in view '+seed);
       if(!terrain.canReachDeskPoint(f.x,f.z))throw Error('Unreachable facility '+seed);
       for(const other of probe.list)if(other!==f && Math.hypot(f.x-other.x,f.z-other.z)<16)throw Error('Crowded facilities '+seed);
       const surface=terrain.facilitySites.find(s=>s.x===f.x&&s.z===f.z)?.surface;
       if(!probe.fitsOnDesk(f.x,f.z,f.kind==='boss'?6.5:4.5,surface))throw Error('设施轮廓越界 '+seed);
     }
   }
   if(!seedsUsingExtension)throw Error('No initial facilities reached the new desk area');
   return {seeds:64,seedsUsingExtension};
 });
 console.log('Verified placement seeds:',seedChecks);
 const stats=await page.evaluate(()=>{
   const r=app.run,t=r.terrain;r.state='paused';const p=r.player.pos,cam=r.r.camera;
   const original=p.clone(),bounds=t.deskBounds;
   const centerError=()=>{
     cam.updateMatrixWorld();
     const focus=p.clone().setY(p.y+.5).project(cam);
     return Math.hypot(focus.x,focus.y);
   };
   let maxCenterError=0;
   for(const sx of [-1,1])for(const sz of [-1,1]){
     for(const y of [0,3]){
       p.set((bounds.x-2)*sx,y,(bounds.z-2)*sz);r.trauma=1;r.updateCamera(1/60);
       maxCenterError=Math.max(maxCenterError,centerError());
     }
   }
   p.copy(original);
   const {charge,readyFlashAt}=r.ult;
   r.ult.charge=1;r.ult.readyFlashAt=r.time-.001;
   r.update(0);
   maxCenterError=Math.max(maxCenterError,centerError());
   Object.assign(r.ult,{charge,readyFlashAt});
   r.updateCamera(1);r.renderWorld(0);r.r.render(0);
   // Sample the actual cable crossing near the mouse, then walk into its silhouette.
   const {width,height}=window.deskArtSize;
   const pixel=(x,y)=>({x:(x/width*2-1)*bounds.x,z:(y/height*2-1)*bounds.z});
   function walk(ax,ay,bx,by){
     const start=pixel(ax,ay),goal=pixel(bx,by),out={...start},steps=100;
     const dx=(goal.x-start.x)/steps,dz=(goal.z-start.z)/steps;
     for(let i=0;i<steps;i++)t.resolve(out.x+dx,out.z+dz,r.player.radius,0,out,true);
     return Math.hypot(out.x-goal.x,out.z-goal.z);
   }
   const cableError=walk(4485,1720,4485,1880);
   const paperError=walk(800,3230,800,2800),penError=walk(4140,2670,4358,2670);
   if(paperError>.001||penError>.001)throw Error('Tissue pack or pen collision mismatch '+JSON.stringify({paperError,penError}));
   const mouseBlocked=walk(4040,2500,4020,2200);
   const passageError=walk(3850,2460,4280,2460);
   if(passageError>.001)throw Error('Mouse lower passage is blocked');
   return {cableError,mouseBlocked,stage:t.zxStage,layers:[...new Set(t.group.children.map(c=>c.name))],colliders:t.colliders.length,spawnFree:!t.hitProp(p.x,.3,p.z,1),maxCenterError,wireBlocked:t.colliders.some(c=>c.kind==='wires'),facilities:r.interactables.list.every(f=>f.model?.name.startsWith('desk2d/device-')&&(f.kind!=='boss'||!!f.dock))};
 });
 assert.ok(stats.maxCenterError<1e-6,'The player stays centered at all four corners, while airborne and during the ultimate-ready cue');
 assert.deepEqual(stats.layers.sort(),[...deskBattleLayers(1,layout).map(l=>'desk2d/'+l.name),'desk2d/exterior'].sort());assert.ok(stats.cableError<.001&&stats.mouseBlocked>1&&stats.spawnFree&&stats.facilities&&!stats.wireBlocked,JSON.stringify(stats));console.log(stats);
 await page.screenshot({path:path.join(dir,'stage1.png')});
 if(process.argv.includes('--desk-placement-only')){
   await page.evaluate(async()=>{
     const run=app.run;run.state='play';await run.changeZone();
     const terrain=run.terrain,blocked=terrain.colliders.find(c=>c.paperBox&&!c.off);
     if(run.stage!==2||!blocked)throw Error('Expected a workshop obstacle in zone two');
     const {pos}=run.player,cam=run.r.camera;
     const original=pos.clone(),edge=(terrain.workshopBoundary?.inner??terrain.play)-1;
     pos.set(edge,2,edge);run.updateCamera(1/60);cam.updateMatrixWorld();
     const focus=pos.clone().setY(pos.y+.5).project(cam);
     if(Math.hypot(focus.x,focus.y)>=1e-6)throw Error('The workshop camera lost the player at the map edge');
     pos.copy(original);run.updateCamera(1/60);
     const id=run.enemies.spawn(19,blocked.x,blocked.z,1,1,2);
     if(id<0||!terrain.placeSpawn(run.enemies.x[id],run.enemies.z[id],run.enemies.radius[id]))throw Error('Blocked workshop spawn');
   });
   return;
 }
 if(process.argv.includes('--desk-layout-only'))return;
 await verifyDeskShelf(page,dir);
 assert.ok(await page.evaluate(()=>app.run.interactables.list.every(f=>!f.halo&&!f.chargeRing?.visible)),
   'Idle facilities should have no ground track');
 await verifyBillGaze(page,dir,'desk');
 await page.evaluate(async()=>{app.run.state='play';await app.run.changeZone();});
 assert.ok(await page.evaluate(()=>app.run.stage===2&&app.run.terrain.desk2d));
 assert.ok(await page.evaluate(()=>{
   const r=app.run;r.renderWorld(0);
   return [...r.sprites.glyphGroups.values()].every(g=>g.material.uniforms.uShelfActive.value&&g.material.uniforms.uShelfDepth.value===r.terrain.shelfDepth);
 }));
 await verifyBillGaze(page,dir,'stage2');
}
