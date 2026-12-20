// A won board off the story's own stage ends on something to do next (Hanli 10-27, live: 周衡's errand 「陪下一盘」 won,
// the board sat 「成了。★★☆」 under the title 「炼丹」 with 问询 and no way on).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { look, move, quest, task, win } from '../scripts/rules.mjs';
import { WORDS, cardHtml } from '../scripts/cards.js';
import * as luoshu from '../scripts/games/luoshu.js';

const content = loadContent();
const NOW = new Date('2026-10-27T07:00:00-03:00');
const ctx = { now: NOW };
const must = (fn, s, args) => { const r = fn(s, content, ctx, args); assert.ok(r.result.ok, JSON.stringify(r.result).slice(0, 200)); return r.state; };

test('the errand board won: the errand is handed in, the stage holds 交差 and the next step — not the won board', () => {
  // A save at 09-year, its 九节菖蒲 come to 褚先生's step (码柴 at the 柴房 stood here until D-7 retired it, 2026-12-19).
  let s = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/zhishi-09year.json', import.meta.url), 'utf8')).state;
  const done1 = { took: '2026-10-26', have: {}, done_at: '2026-10-26T12:00:00.000Z' };
  s = { ...s, step: 8, progress: 700, quests: { ...s.quests, 'guan-jiujie-1': done1, 'guan-jiujie-3': done1 } };
  s = must(move, s, { place: 'jiangtang' });
  s = must(quest, s, { id: 'guan-jiujie-4a', action: 'take' });
  s = must(win, s, { id: 'chuanyin-step' });
  const done = task(s, content, ctx, { action: 'done', id: 'chuanyin-step' });
  assert.ok(done.result.ok);
  assert.equal(done.result.handed?.[0]?.id, 'guan-jiujie-4a', 'the errand handed in on the win, 褚先生\'s line with it');
  assert.equal(done.result.handed[0].done, content.quests.find((q) => q.id === 'guan-jiujie-4a').done.zh);
  const l = look(done.state, content, ctx);
  const cards = l.stage.map((c) => c.card);
  assert.ok(cards.includes('handed'), '交差 on the stage');
  assert.ok(cards.includes('goal'), 'and what waits next');
  assert.ok(!l.stage.some((c) => c.card === 'board' && c.id === 'chuanyin-step'), 'the won board is not dealt again');
});

test('a board whose task has left Look keeps its own title, never 「炼丹」', () => {
  const g = { taskId: 'luoshu', mod: luoshu, state: luoshu.newGame('t') };
  const html = cardHtml({ card: 'board', id: 'luoshu' }, { look: { tasks: [], scene: null }, lang: 'zh', words: WORDS.zh, boardFor: () => g, content: {} });
  assert.match(html, new RegExp(luoshu.meta.name.zh));
  assert.doesNotMatch(html, /炼丹/);
});

test('the page puts a won board off the story\'s stage away: the tray\'s opened board, Ling\'s Show of it, its live state', () => {
  const src = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!story\) leaveWonBoard\(taskId\);\n\s*await refresh\(\);/);
  assert.match(src, /function leaveWonBoard\(taskId\) \{[\s\S]*?keep\(\{ opened: null \}\)[\s\S]*?boards\.delete\(taskId\);/);
});
