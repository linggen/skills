import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { arcadeLevels, arcadeLevelDeal } from '../scripts/arcade-board.js';
import { seriesLevels } from '../scripts/rules/series.mjs';

const reg = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url)));

test('featured series chips follow the rules and deal the selected level', () => {
  for (const id of ['dash', 'fighter', 'wuziqi', 'zhazhai']) {
    const row = reg.games.find(g => g.id === id && !g.task && !g.replaced) ?? { id };
    const expected = seriesLevels({ games: reg }, id);
    const levels = arcadeLevels(reg, row);
    assert.deepEqual(levels.map(x => x.lv), expected.map(x => x.level.id), id);
    for (const { lv } of levels) {
      const deal = arcadeLevelDeal(reg, row, lv);
      const level = expected.find(x => x.level.id === lv).level;
      if (reg.series[id].knob) for (const key of reg.series[id].knob) assert.equal(deal[key], level[key]);
      else if (reg.series[id].from) assert.equal(deal.lv, lv);
      else assert.equal(deal.levels[0].id, lv);
    }
  }
});
