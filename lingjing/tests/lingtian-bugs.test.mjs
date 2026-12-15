// 灵田's bugs (rules/lingtian.mjs `bugs`): a patch with bugs is cleared by one tap, a move like planting or watering — no small
// game (Hanli 2026-12-15: 「灵田里捉虫, 不要小游戏. 点一下捉走就好了」; task EiacGDxljH). Through `moved`: the field's 体力
// (rewards.json `lingtian`), the night settled, growth banked, the next bugs rolled from now; nothing a board pays.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian;
const START = new Date(2026, 9, 25, 9, 0);
const ctx = (now = START, over = {}) => ({ now, quests: [], ...over });

function playedTo(scene, from = newState(content, 'zh', START)) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, from, scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const pastYaoyuan = playedTo('wm-chaifang', playedTo('wm-yaoyuan'));
const ALLBUGS = { ...content, lingtian: { ...T, bugs: { ...T.bugs, chance: 1 } } };
const stood = (over = {}) => ({ ...pastYaoyuan, stamina: 50, stamina_at: START.toISOString(), ...over });
const run = (s, now, args, over = {}) => VERBS.lingtian(s, ALLBUGS, ctx(now, over), args);
/* A save whose first patch is planted and bugged by `now` (chance 1 always rolls them), and that moment. */
function bugged() {
  const out = run(stood(), START, { action: 'plant', patch: 0, id: 'luobo' });
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  const s = out.state;
  return { s, now: new Date(Date.parse(s.lingtian.patches[0].bug_at) + 1000) };
}

test('one tap clears the bugs: the patch is clean, its next bugs rolled from now, one 体力 as any field move, nothing a board pays', () => {
  const { s, now } = bugged();
  const out = run(s, now, { action: 'bugs', patch: 0 });
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  const p = out.state.lingtian.patches[0];
  assert.equal(p.cleared_at, now.toISOString());
  assert.ok(Date.parse(p.bug_at) >= now.getTime(), 'the next bugs come after now');
  assert.deepEqual(out.result.cleared, { patch: 0 });
  assert.equal(out.result.say, T.words.zh.cleared);
  assert.equal(out.result.lingtian.patches[0].bugs, false, 'the patch shows clean');
  assert.equal(out.state.stamina, s.stamina - 1, '体力: rewards.json stamina.cost lingtian');
  assert.equal(out.state.lingtian.last_act, now.toISOString(), 'a move in the field');
  for (const k of ['progress', 'wealth', 'tasks', 'wins', 'play_rows', 'play_stars', 'owed', 'series']) assert.deepEqual(out.state[k], s[k], k);
  assert.equal('round' in out.result, false, 'no round, no level, no seed');
});

test('refused: before the bugs come, on an empty or unknown patch, and at 0 体力 — writing nothing; the words are the field\'s', () => {
  const { s, now } = bugged();
  assert.equal(run(s, START, { action: 'bugs', patch: 0 }).result.refused, 'no-bugs', 'before they come');
  assert.equal(run(s, now, { action: 'bugs', patch: 1 }).result.refused, 'no-bugs', 'an empty patch');
  assert.equal(run(s, now, { action: 'bugs', patch: 9 }).result.refused, 'no-patch');
  assert.equal(run({ ...s, lang: 'en' }, START, { action: 'bugs', patch: 0 }).result.say, T.words.en.no_bugs);
  const dry = run({ ...s, stamina: 0, resting: true, stamina_at: now.toISOString() }, now, { action: 'bugs', patch: 0 });
  assert.deepEqual([dry.result.ok, dry.result.refused, dry.state], [false, 'no-stamina', null]);
});

test('locks: no small game is left in the field — the rules deal no rain level, the table has no round, no cost of its own', () => {
  const field = fs.readFileSync(path.join(ROOT, 'scripts/rules/lingtian.mjs'), 'utf8');
  assert.doesNotMatch(field, /levelFor|seriesPlayed|roundLevel/);
  assert.equal(T.bugs.round, undefined);
  assert.equal(content.rewards.stamina.cost.lingtian_bugs, undefined);
  const page = fs.readFileSync(path.join(ROOT, 'scripts/lingtian-page.js'), 'utf8');
  assert.doesNotMatch(page, /games\/rain\.js|ROUND_ID/);
  assert.equal(content.games.series.rain, undefined, 'the 捉虫 ladder is gone');
});
