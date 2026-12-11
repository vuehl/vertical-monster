import {bichipo,originalMonsterRoster,enemyMonsterPool,enemyMonsterName} from './monster-roster.js';
export const finalBossSpecies = 149; // 快龙
// Stable order also serves the co-op wire format. Selection is scoped per run.
export const enemyWords = Object.freeze(originalMonsterRoster.map(actor=>actor.name));
const ordinaryWireWords = Object.freeze([...enemyWords,bichipo.name]);
export const eliteWords = enemyWords;
export const minibossWords = enemyWords;

export function enemyWordPool(flags) {
  return flags & (2 | 4 | 4096 | 8192) ? minibossWords : flags & 1 ? eliteWords : ordinaryWireWords;
}

// Announcements and older co-op packets may only identify the species.
export function enemySpeciesWord(id, flags = 0, playerSpecies = 4) {
  return enemyMonsterName(playerSpecies,id);
}

export function enemyWord(id, flags = 0, random = Math.random, playerSpecies = 4) {
  const pool = enemyMonsterPool(playerSpecies);
  return pool[Math.min(pool.length-1,Math.floor(random() * pool.length))].name;
}
