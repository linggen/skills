// A first load with a scene's passage owed shows that scene's board once the passage is told (2026-12-14, 09-qulao in the
// headless story runs: no board, 筑基's map unfold pending for 17 s and more, until a reload). Two causes, each decided in
// one place and locked here:
//   1. the page drew the owed passage (`tell`, which marks it told on the save) and kept the Look it had from before. A
//      scene read through its boards stages its board only once its passage is told (rules/parts.mjs boardStaged), so the
//      old Look had no 巽四 board and no task: the box's last beat counted as the scene's choices, the scene card went, the
//      pool's 降妖 card took main and the box gave way to it — the passage never shown, the stage standing so for good.
//      lingjing.js watchTell reads Look again after a draw, the book held ahead until it lands.
//   2. with the Look right, the box's last beat held for a tap on 「还有：豺 · 斗法 ›」 alone (besideHtml), as if it were the
//      way on, and the board — the way on — waited behind the box for ever (in 全文 the chip took 「接着往下」's place, so
//      no tap went on either). The chip is passed to the box apart from the scene's choices (dialogue.js storyHtml
//      `beside`), and only those choices hold the box's last beat (lingjing.js wayInBox).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { runInNewContext } from 'node:vm';
import { loadContent } from '../scripts/content.mjs';
import { look, playTo } from '../scripts/rules.mjs';
import { newState } from '../scripts/state.mjs';
import { tellOf } from '../scripts/rules/tell.mjs';
import { toldUpTo } from '../scripts/rules/progress.mjs';
import { storyHtml } from '../scripts/dialogue.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const PAGE = read('../scripts/lingjing.js');
const fnOf = (name) => PAGE.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`))[0];

const content = loadContent();
const NOW = new Date('2026-12-14T12:00:00Z');
const ctx = { now: NOW, quests: [] };

test('rules: Look turns on the passage told — at 09-qulao the 巽四 board is staged and offered only after `tell`', () => {
  const sc = content.chapters['00-zhuji'].scenes['09-qulao'];
  const played = playTo(content, newState(content, 'zh', NOW), '09-qulao', { now: NOW }).state;
  const owed = { ...toldUpTo(content, played), place: sc.at, stamina: 100, stamina_at: NOW.toISOString(), progress: 99999, tell_owed: ['scene/09-qulao'] };
  owed.told_scenes = (owed.told_scenes ?? []).filter((x) => x !== '09-qulao');
  const board = (lk) => ({ staged: (lk.stage ?? []).some((c) => c.card === 'board' && c.id === 'qulao-fengxiang'), offered: (lk.tasks ?? []).some((t) => t.id === 'qulao-fengxiang' && t.status === 'offered') });
  const before = look(owed, content, ctx);
  assert.equal(before.tell_owed, true);
  assert.deepEqual(board(before), { staged: false, offered: false }, 'the Look a page holds before it draws the passage');
  const t = tellOf(content, owed); // what the `tell` verb writes (rules.mjs pageTell)
  const after = look({ ...owed, tell_owed: t.keep.tell_owed, told_scenes: t.keep.told_scenes }, content, ctx);
  assert.deepEqual(board(after), { staged: true, offered: true }, 'so the page must read Look again after it draws');
});

/* watchTell run on stand-ins: what it writes, what it reads, and when the book is held. */
async function watchTellWith(answer) {
  const log = [];
  const env = {
    look: { tell_owed: true, scene: { id: '09-qulao' }, run: 'r1' }, drawingTold: false,
    toldUp: () => [], write: async (verb) => { log.push(`write:${verb}`); return answer; }, readingNow: () => null, lang: () => 'zh',
    withTold: (_r, tell) => ({ items: tell }), setReading: () => log.push('setReading'),
    refresh: async () => { log.push(`refresh(drawing=${env.drawingTold})`); env.look = { scene: { id: '09-qulao' }, fresh: true }; },
    render: () => log.push(`render(drawing=${env.drawingTold})`), watchWayOn: () => log.push('watchWayOn'),
  };
  const watchTell = runInNewContext(`(async ${fnOf('watchTell')})`, env);
  await watchTell();
  return { log, env };
}

test('behaviour: a passage drawn, Look is read again — the book held ahead until it lands, then drawn', async () => {
  const { log, env } = await watchTellWith({ ok: true, tell: [{ of: 'scene', id: '09-qulao', beats: { zh: [{ text: '…' }] } }] });
  assert.deepEqual(log, ['write:tell', 'setReading', 'refresh(drawing=true)', 'render(drawing=false)', 'watchWayOn']);
  assert.equal(env.look.fresh, true, 'the Look read after the draw is the one the page goes on with');
  assert.equal(env.drawingTold, false);
});

test('behaviour: nothing drawn (or the write failed): no second read — a Look still saying owed never loops tell and look', async () => {
  for (const answer of [{ ok: true, tell: [] }, null, { ok: false }]) {
    const { log, env } = await watchTellWith(answer);
    assert.ok(!log.some((l) => l.startsWith('refresh')), JSON.stringify(answer));
    assert.equal(env.drawingTold, false, 'the hold is let go whatever came back');
    if (answer?.ok) assert.equal(env.look.tell_owed, false, 'an answered draw spends Look\'s owed mark (endingWaits, fd6617bbf)');
  }
});

test('the box\'s last beat holds for his tap only on the scene\'s choices — never on the pool\'s beast beside it', () => {
  // the one predicate, asked at both holds in storyDone (the line and 快's column)
  assert.match(PAGE, /const wayInBox = \(\) => Boolean\(\$\('dlg'\)\?\.querySelector\('\.story \.wayacts > :not\(\.beside\)'\)\);/);
  const done = fnOf('storyDone');
  assert.equal(done.match(/wayInBox\(\)/g)?.length, 2);
  assert.doesNotMatch(done, /querySelector/, 'storyDone reads the box only through wayInBox');
  // the beast's chip is the `.beside` child of .wayacts: alone there, the box goes on
  const chip = fnOf('besideHtml');
  assert.match(chip, /<button class="act quiet more beside" data-qnext=/);
  assert.match(PAGE, /storyHtml\(r, \{ lang: lang\(\), pinyin: authored\?\.storyPinyin, voice, acts, beside,/, 'the page passes it apart from the way on');
  const r = { scene: '09-qulao', run: null, items: [{ of: 'scene', id: '09-qulao', beats: { zh: [{ text: '瞿老摇摇头。' }], en: [] } }], i: 0, j: 0, base: 0, closed: false };
  const box = storyHtml(r, { beside: CHIP });
  assert.match(box, /<div class="wayacts"><button class="act quiet more beside"/, 'the chip stands as a direct child of .wayacts');
});

const CHIP = '<button class="act quiet more beside" data-qnext="duel:haunt:chai">还有：豺 · 斗法 ›</button>';
test('全文\'s column: the beast\'s chip stands beside 「接着往下」, never in its place; with the scene\'s choices, beside them', () => {
  const r = { scene: '09-qulao', run: null, items: [{ of: 'scene', id: '09-qulao', beats: { zh: [{ text: '瞿老摇摇头。' }], en: [] } }], i: 0, j: 0, base: 0, closed: false, all: { whole: true, at: 0 } };
  const alone = storyHtml(r, { beside: CHIP, speed: 'fast' });
  assert.match(alone, /class="wholecol"/);
  assert.match(alone, /<div class="onward"><button class="q" data-dlg-onward>接着往下 <span aria-hidden="true">›<\/span><\/button><button class="act quiet more beside"/, 'his tap on the last page goes on (pageTurn: data-dlg-onward)');
  assert.doesNotMatch(alone, /class="wayacts"/, 'so wayInBox finds no way on to wait for');
  const both = storyHtml(r, { acts: '<div class="paneltaps"><button data-panel-exit="listen">坐下</button></div>', beside: CHIP, speed: 'fast' });
  assert.match(both, /<div class="wayacts"><div class="paneltaps">[\s\S]*?<\/div><button class="act quiet more beside"/);
  assert.doesNotMatch(both, /data-dlg-onward/);
});

test('behaviour: storyDone at the last beat — the scene\'s choices wait for his tap, the beast\'s chip alone goes on', () => {
  const run = (hasWay, tapped) => {
    const log = [];
    const env = {
      doneWait: null, clearTimeout() {}, setTimeout() { log.push('wait'); }, pieceStood: null, readingHere: () => ({ items: [{}], closed: false }), playing: () => true,
      beatKey: () => 'k', lang: () => 'zh', atLast: () => true, $: () => ({ querySelector: (sel) => (sel === '.story .wayacts > :not(.beside)' && hasWay ? {} : null) }),
      nudgeWays: () => log.push('nudge'), piecePlays: () => false, view: {}, lines: { paused: false }, document: { body: { classList: { contains: () => false } } },
      look: {}, drawingTold: false, narrator: { sounding: false }, nextBeat: () => log.push('next'),
    };
    runInNewContext(`${PAGE.match(/const wayInBox = [^\n]*\n/)[0]}(${fnOf('storyDone')})`, env)('k', tapped);
    return log;
  };
  assert.deepEqual(run(true, false), [], 'its choices up: it waits');
  assert.deepEqual(run(true, true), ['nudge'], 'tapped: the choices flash');
  assert.deepEqual(run(false, false), ['next'], 'only 「还有：豺 · 斗法 ›」 under it: the box goes on, and the board stands');
});
