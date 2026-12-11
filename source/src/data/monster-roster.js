// Artwork identities are independent of combat species IDs and saved progress.
// Character cards and their enemy counterparts share the same artwork.
export const bichipo = Object.freeze({id:1001, name:'篦齿婆', file:'bichipo.webp', forms:[], words:[], scale:1.40, templateSpecies:104});
const wind = Object.freeze({id:16, name:'帝江', file:'dijiang-walk.webp', forms:[16,17,18,58,59], words:['风','讽','疯','飒','飙'], scale:1.63});
export const originalMonsterRoster = Object.freeze([
  Object.freeze({id:4, name:'青坊主', file:'spirit-walk.webp', forms:[4,5,6], words:['炎','焱','燚'], scale:1.24}),
  wind,
  Object.freeze({id:92, name:'青行灯', file:'qingxingdeng.webp', forms:[92,93,94], words:[], scale:1.95}),
  Object.freeze({id:107, name:'震震', file:'xiaoheipang.webp', forms:[107], words:['小黑胖'], scale:1.23}),
]);
export const monsterRoster = Object.freeze([...originalMonsterRoster,bichipo]);
// Encounter forms use their own artwork independently of player evolution.
export const thirdStageQingfangzhu = Object.freeze({id:1002, templateSpecies:6, name:'三阶青坊主', file:'qingfangzhu-stage3.webp', words:[], scale:1.45});
// The walk cells include space around the wings. Keep the guardian's body as large as the close-cropped portrait.
export const secondStageWind = Object.freeze({id:17, name:'二阶帝江', walkSpecies:wind.id, file:wind.file, words:[], scale:2});
export const jizhiwaBoss = Object.freeze({id:1003, name:'机智蛙', file:'jizhiwa-boss.webp', motionFile:'jizhiwa-motion.webp', words:[], scale:2.9});
export const monsterArtRoster = Object.freeze([...monsterRoster,thirdStageQingfangzhu,secondStageWind,jizhiwaBoss]);
export const monsterForSpecies = id => monsterRoster.find(actor=>actor.id===Number(id)||actor.forms.includes(Number(id)));
export const monsterForWord = word => monsterArtRoster.find(actor=>actor.name===word||actor.words.includes(word));
// Legacy combat/saved species without their own artwork use the same creature in battle and in portraits.
export const monsterAppearance = id => monsterForSpecies(id) ??
  originalMonsterRoster[Math.abs(Number(id)|0)%originalMonsterRoster.length];
export const monsterSpecies = actor => actor.templateSpecies ?? actor.id;
export const enemyMonsterPool = playerSpecies => {
  const hero=monsterForSpecies(playerSpecies??4)?.id??4;
  return originalMonsterRoster.filter(actor=>actor.id!==hero);
};
export function enemyMonsterName(playerSpecies,index=0){
  const pool=enemyMonsterPool(playerSpecies);
  return pool[((Math.trunc(index)%pool.length)+pool.length)%pool.length].name;
}
export function allowedEnemyMonster(word,playerSpecies,index=0){
  const actor=monsterForWord(word);
  if(actor===bichipo)return bichipo.name;
  return enemyMonsterPool(playerSpecies).includes(actor)?actor.name:enemyMonsterName(playerSpecies,index);
}
