// 填入微信流量主后台的激励视频广告位 ID 后重新构建。
const reviveAdUnitId = '';

export function createReviveAd(api, development, adUnitId = reviveAdUnitId) {
  if (!adUnitId && !development) {
    try { development = api.getAccountInfoSync?.().miniProgram?.envVersion === 'develop'; } catch {}
  }
  if (!adUnitId && development) {
    let close;
    return {
      preview: true,
      show(tick) {
        close?.(false);
        return new Promise(resolve => {
          let remaining = 3;
          tick(remaining);
          const timer = setInterval(() => {
            if (--remaining > 0) tick(remaining);
            else close(true);
          }, 1000);
          close = completed => {
            clearInterval(timer);
            close = null;
            resolve(completed);
          };
        });
      },
      skip() { close?.(false); },
    };
  }
  let video;
  return {
    async show() {
      if (!adUnitId || !api.createRewardedVideoAd) throw Error('Rewarded video unavailable');
      video ??= api.createRewardedVideoAd({adUnitId, disableFallbackSharePage: true});
      return new Promise((resolve, reject) => {
        let finished = false;
        const finish = (completed, error) => {
          if (finished) return;
          finished = true;
          clearTimeout(timeout);
          video.offClose(onClose);
          video.offError(onError);
          if (error) reject(error);
          else resolve(completed);
        };
        const onClose = result => finish(result?.isEnded === true);
        const onError = error => finish(false, error || Error('Rewarded video failed'));
        // Bound loading only. Playback may take longer and requires an explicit close.
        const timeout = setTimeout(() => onError(Error('Rewarded video timeout')), 15000);
        video.onClose(onClose);
        const play = async () => {
          try {
            await video.show();
          } catch {
            if (finished) return;
            await video.load();
            if (!finished) await video.show();
          }
          clearTimeout(timeout);
          if (!finished) video.onError(onError);
        };
        play().catch(onError);
      });
    },
  };
}
