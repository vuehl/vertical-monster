import {chineseText as c} from './chinese-text.js';

export const statDefinitions = {
  maxHp: [c(`PS máx.`), `flat`],
  regen: [c(`Regeneración/s`), `flat`],
  armor: [c(`Armadura`), `flat`],
  evasion: [c(`Evasión`), `pctpts`],
  shieldMax: [c(`Escudo`), `flat`],
  moveSpeed: [c(`Velocidad`), `mult`],
  damage: [c(`Daño`), `mult`],
  physical: [c(`Daño físico`), `mult`],
  special: [c(`Daño especial`), `mult`],
  attackSpeed: [c(`Vel. de ataque`), `mult`],
  projectiles: [c(`Proyectiles`), `flat`],
  area: [c(`Área`), `mult`],
  duration: [c(`Duración`), `mult`],
  projSpeed: [c(`Vel. proyectil`), `mult`],
  critChance: [c(`Prob. crítico`), `pctpts`],
  critDamage: [c(`Daño crítico`), `mult`],
  lifesteal: ['吸血概率', `pctpts`],
  thorns: [c(`Espinas`), `flat`],
  knockback: [c(`Retroceso`), `mult`],
  pickupRange: [c(`Rango recogida`), `flat`],
  xpGain: [c(`Experiencia`), `mult`],
  gold: [c(`Pokédólares`), `mult`],
  luck: [c(`Suerte`), `flat`],
  difficulty: [c(`Dificultad`), `mult`],
  eliteDamage: [c(`Daño a élites`), `mult`],
  extraJumps: [c(`Saltos extra`), `flat`],
  jumpHeight: [c(`Altura salto`), `mult`],
  statusChance: [c(`Prob. de estado`), `mult`],
  statusDamage: [c(`Daño de estado`), `mult`],
  healing: [c(`Curación`), `mult`],
  superEffective: [c(`Daño muy eficaz`), `mult`],
  flinch: [c(`Prob. retroceder`), `pctpts`],
  bounces: [c(`Rebotes`), `flat`],
  enemyAmount: [c(`Cantidad enemigos`), `mult`],
  megaCrit: [c(`Prob. megacrítico`), `pctpts`],
  overheal: [c(`Sobrecuración`), `pctpts`],
  powerup: [c(`Power-ups`), `mult`],
  eliteSpawn: [c(`Aparición de élites`), `mult`],
  slam: [c(`Daño de caída`), `mult`],
};

// Both additive percentage points and multiplicative bonuses are written as percentages on cards.
export function modifierAmount(key,add,mul){
  const percent=mul!=null||['mult','pctpts'].includes(statDefinitions[key]?.[1]);
  const value=mul!=null?mul-1:add??0;
  const amount=Number((percent?value*100:value).toFixed(2));
  return (amount>=0?'+':'')+amount+(percent?'%':'');
}
