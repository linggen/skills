// 观里的事 left 灵境 with every reader (Hanli 2026-12-16: 「奇遇和观里的事儿感觉也可以删了」, then 「都删，传印挂到剧情」): no module,
// no data, no tray row, no 主页 step, no 事 heading, no footer chip, no happening-dealt board. A save made before holds `happen`
// (the happenings gone to, the games and kinds played through them) and boards a happening had dealt, offered: it loads and
// ignores them. What was not 观里的事 stays: 变着花样 (rules/variety.mjs), the forms of 妖兽出没 and 切磋 (rules/forms.mjs), and
// 师父传印 at the 讲堂 (tests/seals.test.mjs: the story opens it).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { fitWorld, migrate } from '../scripts/state.mjs';
import { look, task } from '../scripts/rules.mjs';
import { ASIDE_KINDS, PLAY_KINDS } from '../scripts/rules/aside.mjs';
import { FOOTER } from '../scripts/stage.mjs';

const content = loadContent();
const here = rel => new URL(`../${rel}`, import.meta.url);
const NOW = new Date('2026-10-27T07:00:00-03:00');
const ctx = () => ({ now: NOW, quests: [] });
const raw = JSON.parse(fs.readFileSync(here('tests/fixtures/saves/zhishi-09year.json'), 'utf8'));
const iso = NOW.toISOString();

test('no module, no data, no tool, no registry kind, no footer chip', () => {
  for (const f of ['scripts/rules/happenings.mjs', 'tools/happenings-sim.mjs', 'worlds/jiuding/happenings.json', 'worlds/jiuding/tasks/happenings.json']) assert.ok(!fs.existsSync(here(f)), f);
  assert.equal(content.happenings, undefined, 'the content carries none');
  assert.ok(!PLAY_KINDS.some(k => k.kind === 'happening') && !ASIDE_KINDS.some(k => k.kind === 'happening'));
  assert.ok(!FOOTER.includes('hour'), 'the 时辰 chip stood only for them');
  const reg = JSON.parse(fs.readFileSync(here('worlds/jiuding/games.json'), 'utf8'));
  assert.ok(!(reg.tupu?.task_files ?? []).includes('happenings'));
});

test('what was not theirs stays: 变着花样 and the forms have their own files, the kept boards their own rows', () => {
  assert.deepEqual(content.variety.at, [3, 5]);
  assert.deepEqual(content.forms.yaoshou.order, ['duel', 'wave']);
  for (const id of ['yaoshou-wave', 'chuanyin-lesson', 'chuanyin-drill', 'chuanyin-step']) assert.ok(content.tasks.tasks.some(t => t.id === id), id);
  // The four boards only a happening dealt (挑水 · 碾药 · 草人 · 送信) went with the last cleanup (2026-12-16): no task row of theirs.
  for (const id of ['jingtai-tiaoshui-gu', 'danfang-nianyao-gu', 'jiangtang-shifa', 'xunshan-songxin']) assert.ok(!content.tasks.tasks.some(t => t.id === id), `${id} is gone`);
});

/* A save as it was: `happen`, and the boards a happening had dealt played (a day's record each, and a play counted). */
const yesterday = new Date(NOW.getTime() - 24 * 3600_000).toISOString();
const oldSave = () => {
  const s = structuredClone(raw.state ?? raw);
  s.happen = { at: { 'shanmen-yanwu': iso, 'jiangtang-zaoke': iso }, games: { 'jiangtang-shifa': iso, 'chuanyin-lesson': iso }, kinds: { zhazhai: iso, jieyin: iso }, last: 'chuanyin-lesson' };
  const played = ['jiangtang-shifa', 'xunshan-songxin', 'danfang-nianyao-gu', 'jingtai-tiaoshui-gu'];
  s.tasks = { ...s.tasks, ...Object.fromEntries(played.map(id => [id, { status: 'done', period: '2026-10-26', done_at: yesterday }])) };
  s.pool_won = { ...s.pool_won, ...Object.fromEntries(played.map(id => [id, yesterday])) };
  return s;
};

test('a save holding `happen` and boards a happening dealt loads and looks; the record is let go, no row of theirs is shown', () => {
  const s = fitWorld(migrate(oldSave()), content);
  assert.ok(!('happen' in s), 'the record is let go');
  const l = look(s, content, ctx());
  assert.equal(l.ok, true);
  assert.ok(!(l.tray ?? []).some(e => e.happening || String(e.id).startsWith('hap:')) && l.tray_hour === undefined);
  assert.ok(!JSON.stringify(l.home ?? {}).includes('"happening"'), 'no 主页 step of theirs');
  assert.ok(!(l.agenda ?? []).some(i => i.key === 'happen:happen'), 'no heading');
});

test('a board a happening had dealt is dealt nowhere now: not shown, and handing one in with no win refuses and never throws, the save untouched', () => {
  const s = fitWorld(migrate(oldSave()), content), before = JSON.stringify(s);
  const l = look(s, content, ctx());
  for (const id of ['jiangtang-shifa', 'xunshan-songxin', 'danfang-nianyao-gu', 'jingtai-tiaoshui-gu']) {
    assert.ok(!(l.tasks ?? []).some(x => x.id === id), `${id}: not offered`);
    assert.equal(task(s, content, ctx(), { action: 'done', id }).result.ok, false, `${id}: refused`);
  }
  assert.equal(JSON.stringify(s), before);
});
