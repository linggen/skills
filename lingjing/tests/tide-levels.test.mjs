// 兽潮's twenty levels a kit (worlds/jiuding/levels/tide.json, written by tools/tide-levels.mjs; Hanli 2026-10-28:
// 「塔防类的可以适当加到20个关卡, 每一种, 撒豆成兵, 守城墙, 守炉」): every 主力 塔防 kit has twenty, rising, each a new layout,
// a 大妖 every third where the kit has 结印 and a 大妖 is met, and each won again here by its human-like hand without 结印.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { kitOf } from '../scripts/rules/reveal.mjs';
import { LOW, shareBand } from '../scripts/games/tide-fair.js';
import { TIDES } from '../scripts/games/tide.js';
import { rungFair } from '../scripts/rules/shouchao.mjs';

const content = loadContent();
const T = content.tasks.tasks.find((t) => t.shouchao);
const LV = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/tide.json', import.meta.url), 'utf8'));
const tableOf = (g) => kitOf(content, g) ?? (content.games?.games ?? []).find((x) => x.id === g && Array.isArray(x.levels));
const creatures = content.creatures?.creatures ?? [];

test('every turning kit: twenty levels, rising, all new, each proven when written; a 大妖 every third where it can come', () => {
  for (const { game } of T.shouchao.rotation) {
    const lv = LV[game]?.levels ?? [];
    assert.equal(lv.length, 20, game);
    assert.equal(new Set(lv.map((l) => l.sig)).size, 20, `${game}: twenty layouts`);
    for (let i = 1; i < 20; i += 1) assert.ok(lv[i].tier > lv[i - 1].tier, `${game}: rising`);
    for (const l of lv) {
      const [won, of] = l.won.split('/').map(Number);
      const { phases } = T.shouchao, fair = rungFair(phases, phases.rungs.find((r) => r.phase === l.phase))[game];
      if (fair < LOW) { // a rung asked its own low share (撒豆冲关 from 筑基): held to it, on more plays (tools/tide-levels.mjs)
        const [least, most] = shareBand(fair);
        assert.ok(of >= 100 && won / of >= least - 1e-9 && won / of <= most + 1e-9, `${game} ${l.i}: proven ${l.won}, asked ${fair}`);
      } else assert.ok(won >= LV[game].need && won <= LV[game].most && of === LV[game].seeds, `${game} ${l.i}: proven ${l.won}, never a sure thing`);
      assert.ok(l.deal?.tide, `${game} ${l.i}: a whole deal`);
    }
    if (TIDES[game].boss) assert.ok(lv.filter((l) => l.boss).length >= 4, `${game}: 大妖 levels`);
  }
});

// Aimed at 7–8 of 10 (shouchao.phases.fair; Hanli 2026-12-06 「太简单」), a level may be lost on two fresh plays: the kit's
// share over all twenty is what holds — winnable, never a sure thing.
test('re-proven here: on two fresh plays a level the human-like hand wins most of the twenty, never all of them', () => {
  for (const { game } of T.shouchao.rotation) {
    const table = tableOf(game);
    let won = 0;
    for (const l of LV[game].levels) won += ['again-0', 'again-1'].filter((s) => TIDES[game].prove(table, l.deal, s, creatures)).length;
    assert.ok(won >= 20 && won <= 38, `${game}: ${won}/40`);
  }
});
