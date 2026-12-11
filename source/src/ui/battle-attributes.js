import {statDefinitions} from '../data/stat-definitions.js';
import {classDamageMultiplier, ultimateChargeRate} from '../combat/stat-multipliers.js';
import {hasWindSpeedPassive, windSpeedDamageBonus} from '../data/starter-characters.js';

// Show the most frequently checked values first. Other combat stats appear as
// soon as they differ from the character's base, including penalties and rolls.
const primary = ['damage','physical','special','critChance','critDamage','lifesteal','xpGain',
  'maxHp','attackSpeed','moveSpeed','area','armor','healing','gold','luck','pickupRange','ultCharge'];
const utility = new Set(['xpGain','gold','luck','pickupRange','difficulty','enemyAmount','eliteSpawn','powerup']);
const labels = {
  damage:'全局伤害倍率', physical:'物攻', special:'特攻',
  critChance:'暴击率', critDamage:'暴击伤害', lifesteal:'吸血概率', megaCrit:'超级暴击率',
  xpGain:'经验获取', maxHp:'最大生命', attackSpeed:'攻击速度', moveSpeed:'移动速度',
  area:'攻击范围', healing:'治疗效果', gold:'金币获取', pickupRange:'拾取范围',
  ultCharge:'大招充能速度', conditionalDamage:'条件伤害倍率', windBonus:'移速被动伤害加成',
};
export const attributeLabel = key => labels[key] ?? statDefinitions[key][0];
export const attributeValue = (stats,key) => key==='physical'||key==='special'
  ? classDamageMultiplier(stats,key) : stats[key];
const decimal = (value,digits) => String(Number(value.toFixed(digits)));
export function attributeText(key,value) {
  if(key==='maxHp')return String(Math.round(value));
  if(key==='pickupRange')return decimal(value,2)+' 厘米';
  const unit=statDefinitions[key]?.[1];
  if(unit==='flat')return decimal(value,key==='armor'?1:2);
  const pct=decimal(value*100,unit==='pctpts'?2:1)+'%';
  return key==='windBonus'?'+'+pct:pct;
}
function reading(key,base,current,label=attributeLabel(key)) {
  const before=attributeText(key,base),now=attributeText(key,current);
  return {key,label,before,now,change:before===now?0:Math.sign(current-base),utility:utility.has(key)};
}
export function attributeRows(stats,base,include=[]) {
  const rows=[];
  for(const key of [...primary,...Object.keys(statDefinitions).filter(key=>!primary.includes(key))]){
    if(stats[key]==null||base[key]==null)continue;
    const row=reading(key,attributeValue(base,key),attributeValue(stats,key));
    if(primary.includes(key)||row.change||include.includes(key))rows.push(row);
  }
  return rows;
}
export function runAttributeRows(run,typeName,include) {
  const p=run.player,base=p.baseBlock(),rows=attributeRows(p.stats,base,include);
  rows.push(reading('ultCharge',ultimateChargeRate('',null,run.tutorial?0:run.meta.lab('ult')),run.ult.rate()));
  // Hit-dependent multipliers are applied separately by combat. Do not fold
  // these into either damage class or apply the wind passive a second time.
  const conditional=p.bonusDamageMult();
  if(conditional!==1)rows.push(reading('conditionalDamage',1,conditional));
  if(hasWindSpeedPassive(p.speciesId))
    rows.push(reading('windBonus',0,windSpeedDamageBonus(p.speciesId,p.stats.moveSpeed,p.baseSpeed)));
  for(const [type,mul] of Object.entries(p.stats.typeBoost))
    if(mul!==1)rows.push(reading('type-'+type,1,mul,typeName(type)+'系伤害倍率'));
  return rows;
}
