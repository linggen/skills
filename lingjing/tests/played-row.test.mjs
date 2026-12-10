// A board pays by the row it was played as (live 2026-11-02, the deployer's smoke run: the story dash board `cliff-shangya`
// paid as 打地鼠, not 躲避障碍 — games.json keeps the rows its game was replaced from, and the pay took the first row naming
// the task). rules/playpay.mjs playedRow: the row the page played (`row`, a games.json row or level id — an `alt` on a
// device with a camera), else the task's own `game`, else its live row — a story board's by its cell in the levels table
// (scripts/story-cell.mjs). content.mjs lints rows of different mechanics that share a task off the story (but for the
// replaced, the cut and the task's `alt`), and a cell that names a game with no live row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lint, loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { VERBS } from '../scripts/rules.mjs';
import { namedRow, playGrant, playedRow } from '../scripts/rules/playpay.mjs';

const content = loadContent();
const NOW = new Date('2026-11-02T12:00:00');
const task = id => content.tasks.tasks.find(t => t.id === id);
const s = { ...newState(content, 'zh', NOW), tier: 'qi', step: 8, progress: 0 };

test('cliff-shangya pays as the 躲避障碍 it is played as — never the 打地鼠 or 塔防 it was replaced from', () => {
  const rows = [...content.games.history, ...content.games.games].filter(g => g.task === 'cliff-shangya');
  assert.ok(rows.length > 1 && rows[0].mechanic !== '躲避障碍', 'the trap: an older row (history) names the task first');
  assert.equal(playedRow(content, 'cliff-shangya', task('cliff-shangya')).mechanic, '躲避障碍');
  const g = playGrant(content, s, 'cliff-shangya', task('cliff-shangya'), NOW);
  assert.equal(g.kind, '躲避障碍');
  const pp = content.balance.play_pay;
  assert.equal(g.minutes, pp.minutes?.['躲避障碍'] ?? pp.minutes?.default ?? 0);
  // Every live board pays by its task's own game's row.
  for (const t of content.tasks.tasks.filter(x => x.game && content.games.games.some(r => r.task === x.id && !r.replaced && !r.cut))) {
    assert.equal(playedRow(content, t.id, t).id, t.game, t.id);
  }
});

test('an alt played on a device with a camera pays by its own row; the win writes the row down, a name no row holds is not kept', () => {
  const t = task('qianye-qiajue');
  assert.equal(playGrant(content, s, t.id, t, NOW).kind, '投掷', 'its own board: 讲堂试法');
  assert.equal(playGrant(content, s, t.id, t, NOW, null, { row: 'jieyin' }).kind, '结印', 'played as the 结印 alt');
  assert.equal(playGrant(content, { ...s, play_rows: { [t.id]: 'jieyin' } }, t.id, t, NOW).kind, '结印', 'as the win wrote it');
  assert.equal(namedRow(content, t.id, 'nope'), null);
  // The win verb keeps the row (page-only; at the beat's scene).
  const sc = content.chapters['00-waimen'].scenes['wm-qianye'];
  const at = { ...s, chapter: '00-waimen', scene: 'wm-qianye', place: sc.at, ended: ['00-prologue'], tasks: { [t.id]: { status: 'offered' } } };
  const won = VERBS.win(at, content, { now: NOW, quests: [] }, { id: t.id, row: 'jieyin' });
  assert.equal(won.result.ok, true, JSON.stringify(won.result));
  assert.deepEqual(won.state.play_rows, { [t.id]: 'jieyin' });
  assert.equal(VERBS.win(at, content, { now: NOW, quests: [] }, { id: t.id, row: 'nope' }).state.play_rows, undefined);
});

test('the lint: off the story, rows of different mechanics sharing a task are refused — but the replaced, the cut and the task\'s alt', () => {
  assert.deepEqual(lint(content).filter(p => p.startsWith('games ') || p.startsWith('levels ')), []);
  // A place's board (山门's 药园 · 捉虫, off the story): a second live row of another mechanic naming it is refused.
  const games = [...content.games.games, { id: 'dash', task: 'yaoyuan-zhuochong', mechanic: '躲避障碍' }];
  const bad = lint({ ...content, games: { ...content.games, games } }).filter(p => p.startsWith('games yaoyuan-zhuochong'));
  assert.equal(bad.length, 1, JSON.stringify(bad));
  assert.match(bad[0], /rain \(打地鼠\).*dash \(躲避障碍\)/);
});

test('a story board is its cell\'s (story-cell.mjs): a row of another game naming it neither changes the pay nor fails the lint; a cell naming a game with no live row does', () => {
  // the old 接雨 row of cliff-shangya, made live again: the cell still places the board as 几何冲刺
  const old = content.games.history.find(g => g.task === 'cliff-shangya' && g.id === 'rain');
  const world = { ...content, games: { ...content.games, games: [...content.games.games, (({ replaced, cut, ...r }) => r)(old)], history: content.games.history.filter(g => g !== old) } };
  assert.deepEqual(lint(world).filter(p => p.startsWith('games cliff-shangya')), []);
  assert.equal(playedRow(world, 'cliff-shangya', task('cliff-shangya')).mechanic, '躲避障碍');
  const levels = structuredClone(content.levels);
  levels.levels.find(r => r.story?.task === 'cliff-shangya').game = 'nosuch';
  assert.ok(lint({ ...content, levels }).some(p => p.startsWith('levels dash.shangya-climb') && p.includes('no live row')));
});
