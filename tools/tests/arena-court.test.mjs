import test from 'node:test';
import assert from 'node:assert/strict';
import {buildArenaCourt} from '../../source/src/world/arena-court.js';
import {buildArenaGate} from '../../source/src/world/arena-gate.js';
import {disposeDeskArt,disposeDeskDevice} from '../../source/src/world/desk2d.js';
import {survivalRoom} from '../../source/src/combat/survival.js';
import {setDeathpitTime,updateDeathpit} from '../../source/src/world/deathpit-props.js';
import {I as Group,ht as Vector3} from '../../source/src/vendor/three-DmSYIDKK.js';

test('the same shutter opens in place, freezes on pause and releases each mesh with the room',()=>{
  const owner={deskOwned:[],deskTextures:new Map()};
  const exits=[1,3,4,5].map(stage=>survivalRoom(stage,0).exits[0]);
  for(const exit of exits){
    const gate=buildArenaGate(owner,exit),mesh=name=>gate.getObjectByName('arena-'+name);
    const {setGateLocked,updateGate,labelAnchor}=gate.userData,anchor=labelAnchor.clone();
    const shutter=mesh('shutter'),lock=mesh('lock'),light=mesh('passage'),arrows=mesh('approach-arrows');
    assert.equal(gate.name,'arena-gate-'+exit.icon);
    assert.equal(Math.sign(labelAnchor.z),exit.side==='top'?-1:1);
    const arrow=mesh('exit-arrow');
    assert.equal(arrow.visible,false);
    assert.ok(lock.visible&&shutter.visible&&!light.visible&&!arrows.visible);
    updateGate(1);assert.equal(shutter.scale.y,1);
    setGateLocked(false);updateGate(.21);
    assert.ok(!lock.visible&&light.visible&&arrows.visible);
    assert.ok(Math.abs(shutter.scale.y-.5)<1e-6);
    const elapsed=light.material.uniforms.time.value;
    setGateLocked(false);updateGate(0);
    assert.equal(light.material.uniforms.time.value,elapsed);
    updateGate(.21);assert.equal(shutter.visible,false);
    assert.deepEqual(labelAnchor,anchor);
    const brightness=arrow.material.uniforms.brightness;
    assert.ok(arrow.visible&&arrow.position.y>0&&arrow.position.y<.3);
    assert.deepEqual(arrow.position.toArray(),[0,.12,8.35]);
    assert.ok(new Vector3(0,1,0).applyEuler(arrow.rotation).z<-.999);
    updateGate(.08);
    assert.ok(brightness.value<.21);
    const dim=brightness.value;
    updateGate(0);assert.equal(brightness.value,dim);
    updateGate(.5);
    assert.ok(brightness.value>.99);
    assert.deepEqual(arrow.position.toArray(),[0,.12,8.35]);
    setGateLocked(true);assert.ok(!arrow.visible&&lock.visible&&shutter.visible&&!light.visible&&!arrows.visible);
    let count=0,disposed=0;
    gate.traverse(m=>{
      if(!m.isMesh)return;
      assert.ok(owner.deskOwned.includes(m.geometry));
      m.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(m.geometry.boundingSphere.radius));
      count++;m.material.addEventListener('dispose',()=>disposed++);
    });
    disposeDeskDevice(gate);assert.equal(disposed,count);
  }
  disposeDeskArt(owner);assert.equal(owner.deskOwned.length,0);
});

test('arena owns its meshes and retains raised geometry outside the walkable floor',()=>{
  const terrain={group:new Group(),deskOwned:[]};buildArenaCourt(terrain,null);
  const owned=new Set(terrain.deskOwned);let vertices=0,maxY=-Infinity;
  const names=[];terrain.group.updateMatrixWorld(true);
  terrain.group.traverse(mesh=>{
    names.push(mesh.name);if(!mesh.isMesh)return;
    assert.ok(owned.has(mesh.geometry)&&owned.has(mesh.material),mesh.name);
    const p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const v=new Vector3(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(mesh.matrixWorld);
      assert.ok(Number.isFinite(v.x+v.y+v.z));maxY=Math.max(maxY,v.y);
      assert.ok(!(Math.abs(v.x)<24&&Math.abs(v.z)<8&&v.y>.1),'The three central pads must be removed, leaving the fight lane open');
    }
    vertices+=p.count;
  });
  for(const name of ['arena-steel-floor','arena-chain-link-net','deathpit-cage-architecture','arena-warm-floodlights','cyber-armored-service-architecture','cyber-perimeter-neon-tubes','cyber-holographic-telemetry'])assert.ok(names.includes(name),name);
  for(const old of ['arena-hazard-pads','arena-blue-centre-orb','arena-reference-scoreboard','arena-perimeter-leaves'])assert.ok(!names.includes(old));
  assert.ok(maxY>18);assert.ok(vertices<450000,'Geometry must stay within the mobile budget');
  const floor=terrain.group.children.find(m=>m.name==='arena-steel-floor');
  assert.equal(floor.geometry.userData.tiled,false);
  const uv=floor.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=0&&uv.getY(i)<=1,'Floor cannot sample foreground props or wrap past its texture');
  for(const r of terrain.deskOwned)r.dispose();
});

test('moving scenery uses elapsed game time, stays bounded and stops on disposal',()=>{
  const t={group:new Group(),deskOwned:[]};buildArenaCourt(t,null);
  const state=t.deathpit,resources=t.deskOwned.length;
  const snapshot=()=>[...state.rotors.map(a=>a.node.rotation.z),...state.bags.map(a=>a.node.rotation.z),...state.gates.map(a=>a.node.position.y),...state.pistons.map(a=>a.node.position.x),...state.beacons.map(a=>a.node.rotation.y),...state.steam.map(a=>a.material.uniforms.uTime.value),...state.marquee.fists.map(a=>a.position.x),state.marquee.tag.rotation.z,...state.marquee.bulbMaterials.map(a=>a.color.r),state.cyber.flow.uniforms.uTime.value,...state.cyber.screens.map(a=>a.uniforms.uTime.value),...state.cyber.drones.flatMap(a=>[a.node.position.x,a.node.position.y,a.node.rotation.y])];
  const initial=snapshot();for(let i=0;i<60;i++)updateDeathpit(t,1/60);const after=snapshot();assert.notDeepEqual(after,initial);
  setDeathpitTime(t,0);for(let i=0;i<24;i++)updateDeathpit(t,1/24);const at24=snapshot();
  after.forEach((v,i)=>assert.ok(Math.abs(v-at24[i])<1e-10));
  assert.equal(resources,t.deskOwned.length,'Animation cannot allocate new GPU resources per frame');
  updateDeathpit(t,0);assert.deepEqual(snapshot(),at24);
  for(const time of [0,1,10,1000]){
    setDeathpitTime(t,time);
    for(const a of state.bags)assert.ok(Math.abs(a.node.rotation.z)<=.21);
    for(const a of state.gates)assert.ok(a.node.position.y>=1&&a.node.position.y<=2.25);
    for(const a of state.pistons)assert.ok(a.node.position.x>=a.base-1.35&&a.node.position.x<=a.base);
    for(const a of state.marquee.fists)assert.ok(Math.abs(a.position.x)>=1.55-1e-10&&Math.abs(a.position.x)<=3.3);
    assert.ok(Math.abs(state.marquee.tag.rotation.z)<=.125);
    for(const a of state.cyber.drones){assert.ok(Math.abs(a.node.position.x)>29);assert.ok(Math.abs(a.node.position.y-a.y)<=.38+1e-10);}
  }
  const last=snapshot();t.disposed=true;updateDeathpit(t,1/30);assert.deepEqual(snapshot(),last);
  assert.ok(state.movingCount>=12);
  for(const r of t.deskOwned)r.dispose();
});

