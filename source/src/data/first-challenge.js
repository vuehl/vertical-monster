import {frogTaunts} from './survival-health.js';

const tutorialBossBands = [
  {hp:10_000, barEnd:frogTaunts[0].at},
  {hp:20_000, barEnd:frogTaunts[1].at},
  {hp:300_000, barEnd:0},
];
const tutorialBossHp = tutorialBossBands.reduce((total, band) => total + band.hp, 0);

export function tutorialBossHealthFraction(hp) {
  let damage = Math.max(0, tutorialBossHp - hp);
  let barStart = 1;
  for (const band of tutorialBossBands) {
    if (damage <= band.hp) return barStart + (band.barEnd - barStart) * (damage / band.hp);
    damage -= band.hp;
    barStart = band.barEnd;
  }
  return 0;
}

export const tutorialRooms = [
  {duration:30, limit:100, ordinaryTypes:4},
  {duration:35, limit:130, ordinaryTypes:4, encounters:[{kind:'elite',at:10}]},
  {bossHp:tutorialBossHp},
];
export const tutorialSkillLevel = 6;
export const tutorialUpgradeLimit = 2;
export const tutorialGift = Object.freeze({hero:4, pet:2001, crystals:10, stardust:50});

// Old local saves have battle history. A restored cloud save can contain only
// currency, research, or a collection. Either is evidence of a returning player.
export function hasJourneyProgress(p) {
  return !!(p.firstJourneyPlayed || p.runs?.length || p.counters?.runs > 0 ||
    p.totalStardust > 0 || p.stardust > 0 || p.biomes?.forest > 0 ||
    p.growth?.pets?.length || p.growth?.dijiangPurchased || p.growth?.zhenzhenPurchased ||
    Object.values(p.growth?.crystals ?? {}).some(amount => amount > 0) ||
    p.played?.length || p.shinies?.length || p.classics?.length ||
    Object.keys(p.times ?? {}).length || Object.values(p.lab ?? {}).some(level => level > 0));
}
