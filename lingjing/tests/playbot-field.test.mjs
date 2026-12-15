// The play bot's field checks (tools/playbot/field.mjs): the words a field page must never show — a time left, a wilt —
// are told from the words it may (the spring's 3/6, a 年份's name, 「银月尝过一株」).
import test from 'node:test';
import assert from 'node:assert/strict';
import { countdownIn, wiltIn } from '../tools/playbot/field.mjs';

test('a countdown is found, the field\'s own numbers are not', () => {
  for (const bad of ['还有 20 分钟', '3 小时后成熟', '12 min left', '倒计时', 'ripe in 2 hours', '剩余 5 秒']) assert.ok(countdownIn(bad), bad);
  for (const ok of ['灵泉 3/6', '萝卜 五十年 ×2', '3 处可收', '练气三层 21', '银月尝过一株', '体力 1', '买 · 4 灵石']) assert.equal(countdownIn(ok), null, ok);
});

test('a wilt is found, the field\'s own words are not', () => {
  for (const bad of ['枯了', '凋谢', 'it withered', 'the 狰 starved']) assert.ok(wiltIn(bad), bad);
  for (const ok of ['狰吃了1份萝卜', '熟了', '没浇水', '有虫，停着不长']) assert.equal(wiltIn(ok), null, ok);
});

test('the lint lets 灵田\'s bubble and its walking 狰 lie over the field (a declared overlay, not a cover)', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../tools/playbot/lint.mjs', import.meta.url), 'utf8');
  const overlay = src.match(/const OVERLAY = '([^']*)'/)?.[1] ?? '';
  for (const sel of ['.lt-pop', '.lt-z']) assert.ok(overlay.split(',').map((x) => x.trim()).includes(sel), `${sel} is in the lint's OVERLAY list`);
});
