import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {monsterForSpecies} from '../../source/src/data/monster-roster.js';
import {earnTestStarter} from './starter-fixture.mjs';
import {reviewMonsterRoster} from './monster-roster-regression.mjs';

export async function reviewCharacters(page,dir){
  const report=[];
  for(const [species,forms] of [[4,[4,5,6]],[16,[16,17,18,58,59]]]){
    await page.evaluate(earnTestStarter,species);
    const rows=await page.evaluate(async({species,forms})=>{
      app.toMenu();
      if(!await app.startRun({species,biome:'forest',tier:0,boosts:[],mode:'standard'}))throw app.lastStartError;
      app.halted=true;
      const r=app.run,p=r.player,rows=[];
      // Permanent forms keep their creature and their own kit. Promotion and settlement are covered by test:growth.
      for(const form of forms){
        p.setSpecies(form);await r.sprites.prepareHeroForm(form);
        const pose=r.sprites.heroFrame(p,form,'walk',1000);
        const batch=r.sprites.getPlayerGlyph(form,form,null,pose);
        rows.push({form,name:batch.zxGlyph,ready:batch.ready,animated:!!pose?.rect,ultimate:r.ult.name});
      }
      if(p.speciesId===59){
        const before=p.stats.moveSpeed;
        r.ult.def.cast({run:r});
        if(Math.abs(p.stats.moveSpeed/before-3)>1e-6)throw Error('Wind promotion lost its speed bonus');
      }
      return rows;
    },{species,forms});
    assert.equal(rows.length,forms.length);
    for(const row of rows){
      assert.equal(row.name,monsterForSpecies(species).name);
      assert.ok(row.animated&&row.ready);
      assert.equal(row.ultimate,({4:'一点火苗',5:'一点火苗',6:'一点火苗',16:'阵风',17:'刮倒一片',18:'刮倒一片',58:'跑得没影',59:'跑得没影'})[row.form]);
    }
    report.push(...rows);
  }
  await reviewMonsterRoster(page,dir);
  fs.writeFileSync(path.join(dir,'characters.json'),JSON.stringify(report,null,2));
}
