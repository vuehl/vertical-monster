import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {setChineseText, chineseText} from '../../source/src/data/chinese-text.js';
import {configureGlyphNames} from '../../source/src/data/zixing-identity.js';
import {moveCopy, specialNames} from '../../source/src/data/form-copy.js';
import {configureStarterSpecies} from '../../source/src/data/starter-characters.js';
import {oniRollName,oniRollDescription,oniRollDuration} from '../../source/src/actors/small-oni-roll.js';
import {loveHopName,loveHopDescription} from '../../source/src/actors/small-oni-love.js';
import {oniChargeName,oniChargeDescription} from '../../source/src/actors/small-oni-charge.js';
import {oniLandingMove} from '../../source/src/actors/small-oni-impact.js';
import {windMoveEffect} from '../../source/src/effects/wind-move-art.js';
import {windTornadoSpeed} from '../../source/src/combat/wind-tornado.js';
import {runPlan,planIncludes,plannedUpgrade} from '../../source/src/combat/battle-plan.js';
import {retiredMoveIds, moveAvailableForSpecies, moveOfferLevel, configureSkillLearnsets} from '../../source/src/data/skill-availability.js';

export async function loadSkillCatalog() {
  const read = name => fs.readFileSync(new URL('../../' + name, import.meta.url), 'utf8');
  const json = name => JSON.parse(read(name));
  const source = ['skills', 'upgrade-offers', 'ultimate-moves', 'encounters']
    .map(name => read('source/src/combat/' + name + '.js').replace(/\r\n/g, '\n')).join('\n');
  const moves = json('resources/public/data/moves.json');
  const species = json('resources/public/data/pokemon.json');
  const learnsets = json('resources/public/data/learnsets.json');
  setChineseText(json('resources/public/text/ui.json'));
  configureGlyphNames(species);
  configureStarterSpecies(species);
  configureSkillLearnsets(learnsets);
  const config = await import('../../source/src/data/config.js');

  // Evaluate only the game's catalog definitions and pure selection functions.
  // Combat casts remain uncalled; no game, renderer, network, or save is started.
  function between(start, end) {
    const a = source.indexOf(start);
    assert.ok(a >= 0, `Missing catalog start: ${start}`);
    const b = source.indexOf(end, a + start.length);
    assert.ok(b > a, `Missing catalog end: ${end}`);
    return source.slice(a, b);
  }
  const data = {
    moves: new Map(moves.map(m => [m.id, m])),
    movesByKey: new Map(moves.map(m => [m.key, m])),
    byId: new Map(species.map(s => [s.id, s])),
    get(id) { return this.byId.get(id); },
    learnset(id) { return learnsets[id] ?? []; },
  };
  const ctx = vm.createContext({
    c: chineseText, k: data, y: config.Bt, Ye: config.Rt,
    Gs: (x, min, max) => Math.max(min, Math.min(max, x)),
    ji: entries => Object.defineProperties({}, Object.fromEntries(
      Object.entries(entries).map(([key, get]) => [key, {get, enumerable: true}]))),
    oniLandingMove,oniRollName,oniRollDescription,oniRollDuration,loveHopName,loveHopDescription,oniChargeName,oniChargeDescription,
    moveCopy, specialNames, windMoveEffect, windTornadoSpeed,
    retiredMoveIds, moveAvailableForSpecies, moveOfferLevel, runPlan, planIncludes, plannedUpgrade,
  });
  const evaluate = code => vm.runInContext(code, ctx, {timeout: 5000});
  evaluate(between('const fireStampedeRecipe =', 'export {'));
  Object.assign(ctx, await import('../../source/src/data/move-attributes.js'));
  evaluate(source.match(/const windOrbitDuration = [\d.]+;/)[0]);
  evaluate('var ' + between('t_ = ji(', 'var M_ = class'));
  evaluate(between('function Ax(e, t)', 'var lS ='));
  evaluate(between('var lS =', 'var dS ='));
  evaluate(between('var dS =', 'function yS('));
  evaluate(between('function yS(', 'function xS('));
  evaluate('var ' + between('Lb = 5.2;', 'function rewardRarityCap('));

  return {ctx, data, moves, species, learnsets, config, source, between, evaluate};
}
