// AI mini-games (rules/aigames.mjs; design.md § AI mini-games, Hanli 2026-10-15):
// 断案 and the player-asks 二十问 are cut (2026-10-27 / 10-28 — she guesses now, games/jinchat-play.js); 砍价 went 2026-12-14
// (tests/retired-games.test.mjs holds that an old save's haggle is let go). The model talks and judges against a rubric; these check
// what the RULES own.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { dayKey, fitWorld, newState } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { stageCards } from '../scripts/stage.mjs';
import { topics } from '../scripts/rules/guide.mjs';

process.env.LINGJING_STAMINA_LIMIT = '0';
const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const NOW = new Date('2026-10-15T09:00:00+08:00');
const ctx = (extra = {}) => ({ now: NOW, quests: [], ...extra });

/* 古七's opening: 古四's case behind him, 银月 woken for the test (she sleeps in the token through 卷一). */
const base = (() => {
  const s = playTo(content, newState(content, 'zh', NOW), '古七', { now: NOW }).state;
  const { asleep, ...c } = s.companion;
  return { ...s, companion: { ...c, awake: true } };
})();
const at = (place, extra = {}) => ({ ...base, place, scene: null, ...extra });

const run = (verb, state, args, c = ctx()) => {
  const out = VERBS[verb](state, content, c, args);
  return { s: out.state ?? state, r: out.result };
};

/* ════════ 二十问 ════════ */

/* ════════ 二十问 (player asks) — cut 2026-10-28 ════════ */

test('the player-asks 二十问 is cut (Hanli 10-28: 「最好让AI提问」 · 「AI猜可以, 但别固定30种动物」): no verb, no card, no tool; old saves drop the day, keep 录\'s animals', () => {
  assert.equal(VERBS.twenty, undefined, 'no twenty verb');
  assert.equal(look(base, content, ctx()).twenty, undefined, 'Look carries none');
  assert.ok(!stageCards(look(base, content, ctx())).some((c) => c.card === 'twenty'), 'no stage card');
  assert.ok(!topics().includes('twenty'), 'no guide topic');
  assert.ok(!fs.existsSync(path.join(ROOT, 'guide/twenty.md')));
  assert.ok(!fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8').includes('  - name: Twenty\n'), 'no Twenty tool');
  const kept = fitWorld({ ...base, animals: ['fox'], twenty: { day: dayKey(NOW), played: 1, game: { round: 1, animal: 'cat', asked: [], guesses: [], outcome: null } } }, content);
  assert.equal(kept.twenty, undefined, 'an old save lets its open game go');
  assert.deepEqual(kept.animals, ['fox'], '录 keeps what it guessed');
  // The 游戏厅's 二十问 · 银月 is the reverse form, hers to ask: a jinchat chat, no stage of its own.
  const row = content.games.games.find((g) => g.group === 'ai' && g.name?.zh === '二十问 · 银月');
  assert.equal(row?.id, 'jinchat');
  assert.equal(row.data.chat, 'yinyue-twenty');
  assert.equal(row.stage, undefined);
  assert.ok(!content.games.games.some((g) => g.id === 'twenty'));
  // The table stays only as the offline fallback.
  assert.ok(content.aigames.twenty.reverse && content.aigames.twenty.animals.length);
  assert.equal(content.aigames.twenty.pay, undefined);
});

/* ════════ 断案 — cut 2026-10-27 ════════ */

test('断案 is cut (Hanli 10-27: 「紫玉参断案也不好玩, 删了吧, 改成灯谜之类的」): no case, no verb, no card; an old save drops its cases', () => {
  assert.equal(content.aigames.cases, undefined, 'no cases in the data');
  assert.equal(look(at('zhishi'), content, ctx()).case, undefined, 'Look carries none at the 执事堂');
  assert.equal(VERBS.case, undefined, 'no case verb');
  assert.ok(!topics().includes('case'), 'no guide topic');
  assert.ok(!fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8').includes('  - name: Case\n'), 'no Case tool');
  const kept = fitWorld({ ...at('zhishi'), cases: { 'yaoyuan-shen': { day: '2026-10-20', asked: 3, clues: ['count'], tries: 0, outcome: null } } }, content);
  assert.equal(kept.cases, undefined, 'an old save lets its cases go');
  // In its place at the 执事堂: 周衡's 灯谜 on the 紫玉参, an errand of his after the same scene, its 10 灵石.
  const q = content.quests.find((x) => x.id === 'guan-zhishi-shen');
  assert.ok(q, 'the errand');
  assert.deepEqual(q.opens, { done: 'wm-diyilu' });
  assert.deepEqual(q.need, [{ kind: 'board', task: 'zhishi-shen', n: 1, at: 'zhishi' }]);
  assert.deepEqual(q.grant, { table: 'labor', ls: 3 }); // 10 灵石 then; its size in minutes of income since batch 2
});

/* ════════ The door ════════ */

test('the AI games\' pay is declared in data, under a table that caps it', () => {
  const g = content.aigames;
  for (const grant of (g.duizi?.rungs ?? []).map((r) => r.pay).filter(Boolean)) assert.ok(content.rewards.tables[grant.table], grant.table);
  assert.ok(g._pay.includes('balance'));
  assert.equal(dayKey(NOW).length, 10);
});
