// Shared boundaries for the standalone forest edition.
import {isActiveItem} from './item-rules.js';
import {starterForSpecies,starterSpecies,starterWords as heroWords,smallOniSpecies} from './starter-characters.js';
import {hasJourneyProgress,tutorialGift} from './first-challenge.js';
import {survivalDebutHp,survivalStatScale} from './survival-health.js';
import {normalizeGrowth,ownedHeroes} from './companion-progress.js';
import {campEquipped,normalizeCampPets} from './camp-progress.js';
import {combatPace} from './combat-pace.js';
export const LITE_SPECIES = starterSpecies;
export const LITE_BIOME = 'forest';
// The save records how many difficulties have been cleared, from 0 through 3.
export function maxUnlockedTier(profile,biome) {
  const cleared=profile.biomes?.[biome];
  return Number.isInteger(cleared) ? Math.max(0,Math.min(2,cleared)) : 0;
}
// Stage 4 identifies the sanctuary in scenery, saved runs and co-op messages.
export const FOREST_ROUTE = Object.freeze([1, 2, 4]);
export const FOREST_COMBAT_ZONES = FOREST_ROUTE.length - 1;
export {SURVIVAL_STAGES,survivalStageCount,survivalEnemyLimit} from './survival-stages.js';
export const SINGLE_STAGE = 'single-stage';
export function rosterForMode(actor,mode) {
  if (mode !== SINGLE_STAGE || !actor?.singleStageEvoLevels) return actor;
  const levels = actor.singleStageEvoLevels;
  return {...actor,evoLevels:levels,evoLevel:levels[0]};
}
export const QUIT_REWARD_MIN_SECONDS = 30;
// Encounter tables are authored on a ten-minute clock. Only wave progression
// uses that clock. Movement, cooldowns, drops and run records use game seconds.
export const WAVE_SECONDS = 600;
export const COMBAT_ZONE_SECONDS = 2 * 60;
// The forest encounter and density timings below were authored for a six-minute zone.
export const scaleZoneTime = seconds => seconds * COMBAT_ZONE_SECONDS / 360;
const firstSingleHorde = 141;
export const SINGLE_STAGE_FIRST_HORDE_AT = scaleZoneTime(firstSingleHorde);
export function zoneDuration(mode = 'standard') {
  if (mode === SINGLE_STAGE || mode === 'standard' || mode === 'classic') return COMBAT_ZONE_SECONDS;
  return WAVE_SECONDS;
}
// Multi-zone density reaches its peak at five sixths of the guardian deadline.
export const wavePace = (mode = 'standard') => WAVE_SECONDS /
  (mode === 'standard' || mode === 'classic' ? scaleZoneTime(300) : zoneDuration(mode));
const enemyStatsByTier = [
  {enemyDamage: 1, enemyHp: 1},
  {enemyDamage: 1.5, enemyHp: 1.5},
  {enemyDamage: 2, enemyHp: 2},
];
export const enemyDifficulty = tier => enemyStatsByTier[tier] ?? enemyStatsByTier[0];
// Authored HP curves factor out enemyHp at debut. Other species use it directly.
export function survivalDifficulty(tier) {
  const base=enemyDifficulty(tier);
  return {enemyDamage:base.enemyDamage*survivalStatScale, enemyHp:base.enemyHp*survivalStatScale,
    enemySpeed:combatPace.enemySpeed};
}
export function enemyDifficultyText(tier,survival=true) {
  const {enemyDamage, enemyHp} = survival ? survivalDifficulty(tier) : enemyDifficulty(tier);
  if(survival)return `首关震震 ${survivalDebutHp(107,tier)} 血，怪物伤害 ×${enemyDamage}`;
  return `怪物伤害 ×${enemyDamage}，血量 ×${enemyHp}`;
}
export function isSoloNormalOpening(run) {
  return run.stage === 1 && !run.coop &&
    (run.mode === SINGLE_STAGE || run.mode === 'standard');
}
// Leave the same fraction of the zone between each encounter and before the guardian.
export function normalOpeningWaves(mode, firstHorde, honey) {
  const waves = mode === SINGLE_STAGE
    ? [[90,'alpha'],[115,'event'],[firstSingleHorde,firstHorde,1.5],[170,'totem'],[198,'alpha'],
       [226,'elitewave'],[254,'summoner'],[282,'swarm']]
    : [[75,'alpha'],[100,'event'],[125,firstHorde],[150,'totem'],[175,'elitewave'],
       [200,'summoner'],[225,'swarm']];
  if (honey) waves.unshift([waves[0][0] - 25,'alpha']);
  return waves.map(([t,kind,sizeScale = 1]) => ({t:scaleZoneTime(t),kind,sizeScale}));
}
export const formatGameTime = seconds => Math.floor((seconds||0)/60).toString().padStart(2,'0')+':'+Math.floor((seconds||0)%60).toString().padStart(2,'0');
export function zoneClockSeconds(run) {
  if (run.survival && run.survival.duration == null) return null;
  if (run.survival) return Math.max(0, Math.ceil(run.survival.duration - run.stageTime - 1e-9));
  if (run.bossWave?.clearedAt != null) return Math.max(0, Math.floor(run.stageTime - run.bossWave.clearedAt + 1e-9));
  return run.bossSpawned ? 0 : Math.max(0, Math.ceil(zoneDuration(run.mode) - run.stageTime));
}
export const zoneClockLabel = run => run.survival && (run.survival.duration == null || run.stageCleared) ? '' :
  (run.stageCleared && !run.survival ? '+' : '') + formatGameTime(zoneClockSeconds(run));
export const runRecordKey = run => run.biome + '-' + (run.tutorial ? 'tutorial' : run.mode === SINGLE_STAGE ? SINGLE_STAGE : (run.survival ? 'survival-' : '') + (run.tier ?? 0));
export const isLiteSpecies = id => LITE_SPECIES.includes(Number(id));
export const defaultStarter = LITE_SPECIES[0];
export function playableStarter(id) {
  const migrated = Number(id) === 7 ? 16 : starterForSpecies(id).id;
  return isLiteSpecies(migrated) ? migrated : defaultStarter;
}
export const isLiteFamily = id => Object.hasOwn(heroWords, Number(id));
export function heroAppearanceOwned(profile,id,look) {
  if(!isLiteSpecies(id) || !['shiny','classic'].includes(look)) return false;
  const captures=profile?.[look==='shiny'?'shinies':'classics']??[];
  return captures.some(form=>isLiteFamily(form) && starterForSpecies(form).id===Number(id));
}
export function validLiteRun(run) {
  return !!run && isLiteSpecies(run.species) && run.biome === LITE_BIOME &&
    (!run.mode || run.mode === 'standard' || run.mode === 'classic' || (run.mode === SINGLE_STAGE && (run.tier ?? 0) === 0)) &&
    (!run.party || (run.mode === 'standard' && /^room-[a-f0-9]{32}$/.test(run.party) &&
      Number.isInteger(run.coopSeed) && run.coopSeed > 0 && run.coopSeed < 2 ** 31)) &&
    Number.isInteger(run.tier ?? 0) && (run.tier ?? 0) >= 0 && (run.tier ?? 0) <= 2;
}
const retiredSodas = new Set(['revive', 'max-revive']);
export function constrainLiteProfile(p) {
  p.tutorialStep ??= hasJourneyProgress(p) ? 'complete' : 'battle';
  if (p.settings) delete p.settings.autoUlt;
  if (Array.isArray(p.itemsOff)) p.itemsOff=p.itemsOff.filter(isActiveItem);
  if (Array.isArray(p.itemsOwned)) p.itemsOwned=p.itemsOwned.filter(key=>!retiredSodas.has(key));
  for (const key of retiredSodas) delete p.bag?.[key];
  const discoveries=[...(p.campPets?.retired??[]),...(p.growth?.pets??[])].filter(id=>[107,92,1001].includes(id));
  const carried=campEquipped(p);
  p.growth = normalizeGrowth(p.growth);
  normalizeCampPets(p,carried);
  if(p.tutorialStep==='equip'){
    // Finish the retired equipment lesson once, preserving later player choices.
    if(!p.growth.equippedPet && p.growth.pets.includes(tutorialGift.pet)){
      p.growth.equippedPet=tutorialGift.pet;
      p.pendingTutorialPetEquip=true;
    }
    p.tutorialStep='complete';
  }
  const firstBattle=p.tutorialStep==='battle';
  p.starter = firstBattle ? smallOniSpecies : defaultStarter;
  p.league = firstBattle ? [smallOniSpecies] : ownedHeroes(p.growth);
  p.unlocked = [...p.league];
  p.lastSpecies = playableStarter(p.lastSpecies || p.starter);
  if(!p.league.includes(p.lastSpecies))p.lastSpecies=p.starter||defaultStarter;
  p.lastBiome = LITE_BIOME;
  p.biomes = {forest: p.biomes?.forest ?? 0};
  p.times ??= {};
  for(const [key,value] of Object.entries(p.times)) {
    if(!key.startsWith('forest-')){delete p.times[key];continue;}
    if(typeof value==='number')p.times[key]={time:value,splits:[]};
    else if(value && !Array.isArray(value.splits))value.splits=[];
  }
  p.team = (p.team ?? []).map(id => Number(id) === 7 ? 16 : Number(id)).filter(id=>p.league.includes(id));
  // Keep historical monster discoveries that the active playable roster filters out.
  const archived=[...(p.forms??[]),...Object.keys(p.captured??{})].map(Number)
    .filter(id=>[92,93,94,1001].includes(id));
  if(archived.length||discoveries.length)p.bestiaryHistory=[...new Set([...(p.bestiaryHistory??[]),...archived,...discoveries])];
  for (const key of ['shinies', 'classics', 'forms']) p[key] = (p[key] ?? []).filter(isLiteFamily);
  p.captured = Object.fromEntries(Object.entries(p.captured ?? {}).filter(([id]) => isLiteFamily(id)));
  return p;
}
