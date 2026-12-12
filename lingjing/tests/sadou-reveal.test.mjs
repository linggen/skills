// 撒豆冲关 off the story sends only the beasts the book has shown him (Hanli 2026-10-21, 「按你的建议来」: the beasts of the
// 回 he has reached; 鬿雀 only from 古八, h09). Since the 撒豆 rebuild (2026-12-11) its series deals it everywhere — 拾遗, 奇遇,
// the 秘境's room, the boards (games.json series.sadou, rules/series.mjs levelFor) — and declares `shown: "beasts"`: a level is
// dealt only once every beast it sends is open to him (rules/reveal.mjs beastOpen), never with one stood aside. Locked here on
// the path Look hands the page (rules/look.mjs dealOf), at every scene of the 秘境's 回 and each phase he can stand at there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { dealOf } from '../scripts/rules/look.mjs';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { seriesOf, windowOf } from '../scripts/rules/series.mjs';
import { levelAsked, levelDealt } from '../scripts/games/sadou.js';
import { creatureRow } from '../scripts/games/kit/roots.js';

const content = loadContent();
const kit = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/sadou.json', import.meta.url), 'utf8'));
const NOW = new Date(2026, 11, 11, 9, 0);
const scale = phaseScale(content), at = (id) => scale.findIndex((p) => p.id === id);
const task = (id) => content.tasks.tasks.find((t) => t.id === id);
const kinds = (level) => new Set([...level.track.filter((t) => t.type === 'horde').flatMap((t) => t.beasts.map(([b]) => b)), level.boss.beast]);
/* A save standing in a scene (its 回 the one reached), at phase P. */
function save(chapter, scene, P) {
  const tier = content.ladder.tiers.find((t) => t.id === scale[P].tier);
  let step = 0; while (step < tier.thresholds.length && phaseAt(content, tier.id, step) !== P) step += 1;
  return { ...newState(content, 'zh', NOW), chapter, scene, done_scenes: [], tier: tier.id, step };
}
const gu5 = (P) => save('00-waimen', 'wm-mijing', P); // h07: the 秘境 — 犰狳 and 合窳, not 鬿雀, not 豺 · 当康
const gu8 = (P) => save('00-zhuji', '09-qulao', P); // h09: 鬿雀

test('every beast 撒豆冲关 plays has a 回 (creatures.json `hui`), so none is sent before the book shows it', () => {
  for (const k of Object.keys(kit.beasts).filter((k) => !k.startsWith('_'))) {
    assert.ok(creatureRow(content.creatures.creatures, k)?.hui, k); // 冰夷双龙: foe-shuanglong's 回 (its 图谱 entry draws it)
  }
  assert.deepEqual(['yezhu', 'qiuyu', 'heyu', 'qique', 'chai', 'longzhi'].map((k) => beastOpen(content, gu5(0), k)), [true, true, true, false, false, true]);
  assert.ok(beastOpen(content, gu8(0), 'qique'));
  assert.equal(seriesOf(content, 'sadou').shown, 'beasts');
});

test('古五\'s 秘境 (h07), at every phase he may stand there: 拾遗 and 奇遇 deal a level whose every beast he has met — no 鬿雀, no 豺 — as made', () => {
  for (let P = at('qi-zero'); P <= at('qi-da'); P += 1) {
    for (const id of ['mijing-gather', 'qiyu-sadou']) {
      const s = gu5(P), deal = dealOf(content, task(id), s, NOW).deal;
      if (!deal.lv) { assert.equal(windowOf(content, s, 'sadou').levels.length, 0, `${id} at ${scale[P].id}: sits out only when nothing fits`); continue; }
      const level = levelDealt(kit, deal, '');
      assert.equal(deal.over, undefined, `${id}: never a beast stood aside`);
      for (const k of kinds(level)) assert.ok(beastOpen(content, s, k), `${id} at ${scale[P].id}: ${level.id} sends ${k}`);
    }
  }
  // 中成 in 古五: its own rungs send 豺 · 当康 (古七), so the window falls to 小成's
  assert.deepEqual(windowOf(content, gu5(at('qi-zhong')), 'sadou').levels.map((l) => l.grade), ['qi-xiao', 'qi-xiao', 'qi-xiao', 'qi-xiao', 'qi-xiao']);
});

test('古八 (h09) on, at 大成: 鬿雀 may come', () => {
  const window = windowOf(content, gu8(at('qi-da')), 'sadou').levels.map((l) => kit.levels.find((x) => x.id === l.id));
  assert.ok(window.some((l) => kinds(l).has('qique')), window.map((l) => l.id).join(' '));
});

test('冰夷双龙 waits for 漳水 (h10): at 古八 (h09), 筑基 or not, no 漳水 rung is dealt', () => {
  for (const P of [at('foundation-xiao'), at('foundation-zhong'), at('foundation-da')]) {
    const ids = windowOf(content, gu8(P), 'sadou').levels.map((l) => l.id);
    assert.ok(!ids.some((id) => id.startsWith('cg-zhangshui')), `${scale[P].id}: ${ids}`);
  }
  assert.ok(!beastOpen(content, gu8(at('foundation-da')), 'shuanglong'));
});

test('the 游戏厅 (no `over`) plays the ladder as made', () => {
  kit.levels.forEach((l, i) => assert.equal(levelDealt(kit, {}, `?lv=${i + 1}`), levelAsked(kit, {}, `?lv=${i + 1}`)));
});
