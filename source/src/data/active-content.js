import {scaleZoneTime} from './lite-rules.js';

export {isActiveItem} from './item-rules.js';

export const isContactFacility=kind=>['chest','freechest','magnet','ditto'].includes(kind);
export const facilityDwellSeconds = 0;
export const staplerDwellSeconds = 1;
export const staplerInteractionRadius = 2.6;
export const weatherDurationSeconds = 10;
export const bossSummonSeconds = 0;
export const bossSummonUnlockSeconds = run =>
  run?.terrain?.bossSite ? 0 : scaleZoneTime(run?.biome?.id === 'forest' && run.stage === 2 ? 180 : 300);
export const facilityNames = Object.freeze({
  chest: '红骰子', freechest: '免费蓝骰子', portal: '门', recovery: '回春神龛', boss: '传送门',
  magnet: '磁铁', ditto: '键帽挂件', bill: '订书机',
});
export const isActiveFacility = kind => kind!=='recovery' && Object.hasOwn(facilityNames, kind);
// Stable facility IDs are also used by saves and co-op events.
export const illustratedFacilityFiles = Object.freeze({
  chest:'chest', freechest:'freechest', boss:'boss', portal:'portal',
  magnet:'magnet', ditto:'keycap',
});
export const facilityIconFile = kind => kind==='recovery' ? 'items/full-heal.png' : 'ui/devices/' + (illustratedFacilityFiles[kind] ?? kind) + '.png';
