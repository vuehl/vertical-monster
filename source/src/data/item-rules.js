// IDs distinguish identically named items. Water Stone has artwork but no held-item definition.
const activeItemIds=new Set([
  'rare-candy', 'master-ball', 'dawn-stone', 'tm-case', 'poke-flute',
  'shiny-stone', 'dusk-stone', 'comet-shard', 'water-stone', 'expert-belt', 'assault-vest',
  'star-piece', 'stick', 'bicycle', 'full-heal', 'razor-claw', 'rocky-helmet',
  'big-root', 'repel', 'lucky-punch',
]);
export const isActiveItem = id => activeItemIds.has(id);
export const grantsPlayerLevel = key => key === 'rare-candy' || key === 'tm-case';
export const vitaminKindLimit = 6;

// Repeated mustard raises the chance, never the multiplier.
export const mustardMultiplier = 4;
export const mustardChance = count => Math.min(1, count * 0.05);
export const mustardText = count => '攻击有 ' + Math.round(mustardChance(count)*100) + '% 的概率造成 ' + mustardMultiplier + ' 倍伤害。';
