export const survivalStages = [
  {duration:30},
  {duration:30},
  {duration:null, guardian:true, limit:11}, // One guardian and up to ten small monsters.
  {duration:45, encounters:[{kind:'summoner',at:10}]},
  {duration:45, encounters:[{kind:'summoner',at:10},{kind:'totem',at:20}]},
  {duration:null, limit:1},
];
export const SURVIVAL_STAGES = survivalStages.length;
export const survivalStageCount = () => SURVIVAL_STAGES;
export const survivalDuration = stage => survivalStages[stage-1].duration;
export const survivalDensity = 1.8;
const firstRoomCaps = [10,15,20];
export const survivalEnemyLimit = (stage,tier=0) => survivalStages[stage-1].limit ??
  Math.round(survivalDensity * ((firstRoomCaps[tier] ?? firstRoomCaps[0]) + 5*(stage-1)));
// Count the exit reward in the room's choice budget. Extra XP still grants
// quiet training instead of queuing another pause, including the final sweep.
export const survivalChoiceLimit = stage => stage<=3?2:3;
export const survivalUpgradeLimit = (stage,boss=false) => survivalChoiceLimit(stage)-(boss?0:1);
// A result queued by a previous release still belongs to its eight-room ticket.
export const ticketStageCount = (ticket,tier) =>
  ticket.stageCount ?? (ticket.id && ticket.started!=null ? 8 : survivalStageCount(tier));

export function isSurvivalClear(result,total) {
  return result.survival && result.victory && result.stage===total && result.bosses>=1 &&
    Array.isArray(result.splits) && result.splits.length===total && result.splits.every(Number.isFinite) &&
    (!result.end?.how || ['won','victory'].includes(result.end.how));
}
