export function bossHitsPerLife(tier = 0, tutorial = false) {
  if (tutorial) return 2;
  return tier === 0 ? 5 : 4;
}

export const frogTaunts = [
  {at:.5, text:'呱！另一边也捶两下，正舒服呢！'},
  {at:.2, text:'捶够了吧？轮到我了，可别眨眼！'},
];

export const survivalStatScale = .5;
// Authored maximum HP at each ordinary monster's first room entrance.
const openingHp = {
  107: {stage:1,hp:[35,50,70]},
  92:  {stage:2,hp:[45,60,80]},
  104: {stage:3,hp:[50,80,100]},
};
const encounterHp = {
  elite:[500,800,1000], guardian:[7000,11200,14000], totem:[2500,4000,5000],
  summoner:[2000,3500,4500], boss:[20000,40000,80000],
};
export const survivalGuardHp = (kind,tier=0) => encounterHp[kind][tier] * survivalStatScale;
export const survivalDebutHp = (species,tier=0) => openingHp[species] && openingHp[species].hp[tier] * survivalStatScale;
export const ordinaryToughness = seconds => 1.35 + 1.05 * Math.max(0,1-seconds/480);
export function enemyHpCurve(stage,minutes) {
  const scale=[1,5.5,13,20][stage-1]??20, growth=[.15,.07,.05,.05][stage-1]??.05;
  const late=Math.max(0,minutes-(stage===1?1.5:0));
  return (1+minutes*.3+late*late*growth)*scale;
}
// Director multipliers still carry spawn time, item modifiers and wave strength.
// Divide out the ordinary growth already reached at debut and the generic tier multiplier.
const debutGrowth = Object.fromEntries(Object.entries(openingHp).map(([id,{stage}])=>
  [id,enemyHpCurve(1,stage-1)*ordinaryToughness(60*(stage-1))]));
export function survivalOrdinaryBaseHp(species,tier,tierHpMultiplier) {
  const hp=survivalDebutHp(species,tier);
  return hp==null?null:hp/(debutGrowth[species]*tierHpMultiplier);
}
