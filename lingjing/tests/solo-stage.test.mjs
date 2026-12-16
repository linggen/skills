// A game up takes the stage alone (Hanli, 2026-10-26, at 沉鼎观 · 药园 with the 游戏厅 test save:
// 「Mac上游戏界面需要独占UI, 不能被其他UI给挤出去」). The 兽潮 board stood under the scene's choices, the
// 射鹿 再试一回 inside them, a second 再试一回 card and the tray — and its bottom fell under the footer.
// One rule (queue.js gameAlone, the page's soloSlots): a board up is the whole of main, the tray goes with it.
// No board offers itself again since 11-03 (留 keeps it for later).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look, playTo, VERBS } from '../scripts/rules.mjs';
import { toldUpTo } from '../scripts/rules/progress.mjs';
import { gameAlone, onStage } from '../scripts/queue.js';
import { sceneGame, stageCards, stageSlots } from '../scripts/stage.mjs';
import { WORDS, cardHtml, panelActsHtml } from '../scripts/cards.js';

const content = loadContent();
const START = new Date(2026, 9, 25, 9, 0);
const NOW = new Date(2026, 9, 26, 10, 0);
const PAGE = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8');

/* The builder's moment: 药园 at 古四, its 巡夜 over and its passage told, 射鹿 left on an earlier day, 兽潮 open. */
function yaoyuan(drawn = null) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  let s;
  try { s = playTo(content, newState(content, 'zh', START), 'wm-yaoyuan', { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
  s = toldUpTo(content, s);
  s.tell_owed = [];
  s.quests = { ...(s.quests ?? {}), 'guan-shouchao': { done_at: START.toISOString() } }; // 兽潮's first night (the 执事堂's errand) held
  s.told_scenes = [...new Set([...(s.told_scenes ?? []), s.scene])];
  s.tasks = { ...s.tasks, 'yaoyuan-xunye': { status: 'done' }, 'yaoyuan-luobo': { status: 'done' } }; // and the 萝卜 (2026-10-26)
  s.skipped = [{ task: 'deer-wind', scene: null, line: null, day: '2026-10-24' }];
  s.stamina = 100;
  // A round of the 小游戏抽屉 open on `drawn` (rules/drawer.mjs), as its play leaves it.
  if (drawn) s = VERBS.drawer({ ...s, drawer: { seq: 0, plays: {}, closes: {}, round: null, offer: { id: drawn, seq: 0 } } }, content, { now: NOW, quests: [] }, { action: 'play' }).state;
  return look(s, content, { now: NOW, quests: [] });
}
const page = (l) => ({ look: l, lang: 'zh', words: WORDS.zh, content: {}, reading: null });
const replays = (html) => (html.match(/data-replay-play=|再试一回/g) ?? []).length;

test('gameAlone: a board up is the whole of main; the one he opened first; none up, nothing changes', () => {
  const board = { card: 'board', id: 'shouchao' }, first = { card: 'board', id: 'yaoyuan-kanlu' };
  const cards = [{ card: 'meet', id: 'zheng' }, { card: 'panel' }, first, board];
  const up = (c) => c.card === 'board';
  assert.deepEqual(gameAlone(cards, { up }), [first]);
  assert.deepEqual(gameAlone(cards, { up, chosen: 'shouchao' }), [board], 'the board he opened from the tray');
  assert.equal(gameAlone(cards, { up: () => false }), null);
  // queue.js onStage reads the same: never a game and the box, nor a game and anything else.
  const at = onStage({ cards, ahead: false, playing: true });
  assert.deepEqual([at.cards, at.box], [[first], false]);
  // …and the 2026-10-01 rule stands: with the book ahead the board waits for its passage, the scene card stands.
  assert.ok(!onStage({ cards, ahead: true }).cards.some(up));
});

test('the page: stageNow ends in soloSlots, the tray and the header go with it, the box steps aside', () => {
  assert.match(PAGE, /return soloSlots\(slots, queued\);/);
  assert.match(PAGE, /const alone = gameAlone\(cards, \{ up: \(c\) => c\.card === 'board' && boardOpenNow\(c\.id\) && \(inMain\.has\(c\) \|\| c\.id === view\.opened\?\.id\), chosen: view\.opened\?\.id \?\? null \}\) \?\? \(drawn \? \[drawn\] : null\);/);
  // …or the drawer's round card (a board, a fight) he opened: it stands alone as an opened board does.
  assert.match(PAGE, /const drawn = drawnStage\(cards\);/);
  assert.match(PAGE, /return \{ \.\.\.slots, header: \[\], main: alone,/);
  assert.match(PAGE, /const solo = Boolean\(slots\?\.solo\) \|\| momentUp\(\);\n {2}document\.body\.classList\.toggle\('solo', solo\);/);
  assert.match(PAGE, /\$\('tray'\)\.innerHTML = !solo && stands\(headLook\(\), 'tray'\)/);
  // The box yields to the board in main (gameUp reads the soloed slots).
  // …and to the pool's beast called up beside a scene (11-05): its 出手 is the top thing there.
  assert.match(PAGE, /const gameUp = \(slots\) => Boolean\(slots\?\.main\?\.some\?\.\(\(c\) => \(c\.card === 'board' && boardOpenNow\(c\.id\)\) \|\| \(besidePool\(c\) && slots\.main\[0\] === c\) \|\| c === drawnStage\(slots\.main\)\)\);/);
});

test('兽潮 is not the scene\'s game: dealt by the drawer, it waits behind the scene card (the drawer\'s 开局), never up beside it', () => {
  const l = yaoyuan('shouchao');
  assert.ok(l.scene?.panel);
  assert.ok(l.tasks.some((t) => t.id === 'shouchao' && t.tide));
  assert.equal(sceneGame(l, { card: 'board', id: 'shouchao' }), false);
  const slots = stageSlots(l, stageCards(l));
  assert.ok(!slots.main.some((c) => c.card === 'board'), 'no board in main beside the scene card');
  assert.ok(slots.main.some((c) => c.card === 'panel'));
});

test('no board offers itself again (留 and 收着 gone 2026-12-09): no replay card, no 再试一回 among the choices', () => {
  const l = yaoyuan();
  assert.equal(l.replay, undefined);
  const stage = stageCards(l).map((c) => cardHtml(c, page(l))).join('');
  assert.equal(replays(stage), 0);
  assert.equal(replays(panelActsHtml(page(l), { inBox: true })), 0);
});

test('a game alone never greys the page: the passage\'s lock reads the box, which steps aside for the game; its own controls are never locked', async () => {
  const { storyHolds } = await import('../scripts/dialogue.js');
  const r = { items: [{ of: 'scene', id: 'x', beats: { zh: [{ text: '一' }, { text: '二' }] } }], i: 0, j: 0 };
  // The 10-16 rule (「读剧情…把其他都lock」): mid-passage with the box on show, the page's other ways are dimmed…
  assert.equal(storyHolds(r, { shown: true }), true);
  // …but the box put away (a board up alone, queue.js boxGivesWay `game`) holds nothing.
  assert.equal(storyHolds(r, { shown: false }), false);
  assert.match(PAGE, /const on = storyHolds\(readingHere\(\), \{ shown: Boolean\(\$\('dlg'\)\?\.querySelector\('\.story'\)\),/);
  assert.match(PAGE, /if \(boxYields\(slots\)\) return log;/);
  // What the lock dims: the footer, the header, the tray — never the box (回看, 自动 · 全文 · 跳过, its choices).
  assert.match(PAGE, /const STORY_LOCKED = '#footRow, #footChips, #headCards, \.tray';/);
  // A game alone keeps the notes off the stage too (live 10-26: 交差's note over 兽潮 cut its foot off).
  assert.match(PAGE, /const toasts = slots\.main\.some\(\(c\) => c\.card === 'closed'\) \|\| slots\.solo \? '' : toastsHtml\(\);/);
});
