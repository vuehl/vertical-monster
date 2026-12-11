import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviveAd} from '../../platform/revive-ad.mjs';

function fixture(){
  const closes=new Set(),errors=new Set();
  const video={
    onClose:fn=>closes.add(fn), offClose:fn=>closes.delete(fn),
    onError:fn=>errors.add(fn), offError:fn=>errors.delete(fn),
    show:async()=>{},load:async()=>{},
  };
  const ad=createReviveAd({createRewardedVideoAd(config){
    assert.deepEqual(config,{adUnitId:'adunit-test',disableFallbackSharePage:true});
    return video;
  }},false,'adunit-test');
  return {ad,closes,errors,video};
}

test('only an explicit completed close earns a revive, with no listeners left between plays',async()=>{
  const {ad,closes,errors}=fixture();
  for(const result of [undefined,{}, {isEnded:false},{isEnded:true}]){
    const pending=ad.show();
    await Promise.resolve();
    assert.equal(closes.size,1);
    for(const close of closes)close(result);
    assert.equal(await pending,result?.isEnded===true);
    assert.equal(closes.size+errors.size,0);
  }
});

test('failed show reloads once and playback errors allow another attempt',async()=>{
  const {ad,closes,errors,video}=fixture();
  let shows=0,loads=0;
  video.show=async()=>{if(++shows===1)throw Error('cold');};
  video.load=async()=>{loads++;};
  const pending=ad.show();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual([shows,loads,errors.size],[2,1,1]);
  for(const error of errors)error(Error('interrupted'));
  await assert.rejects(pending,/interrupted/);
  assert.equal(closes.size+errors.size,0);
  video.show=async()=>{throw Error('unavailable');};
  await assert.rejects(ad.show(),/unavailable/);
  assert.equal(closes.size+errors.size,0);
});

test('preview is limited to development without an ad unit',async()=>{
  const api=envVersion=>({getAccountInfoSync:()=>({miniProgram:{envVersion}})});
  for(const env of ['trial','release',undefined]){
    const ad=createReviveAd(api(env),false,'');
    assert.ok(!ad.preview);
    await assert.rejects(ad.show(),/unavailable/);
  }
  const ad=createReviveAd(api('develop'),false,'');
  assert.ok(ad.preview);
  const pending=ad.show(()=>{});
  ad.skip();
  assert.equal(await pending,false);
  assert.ok(!createReviveAd(api('develop'),true,'adunit-test').preview);
});
