// The story's small games placed from the levels table (content.mjs placeStory — Hanli 2026-12-09: 「需求是每次调整时代价最小,
// 尽量动态, 比如我要你在古7某处加一个小游戏, 你能只改动图谱表就能加进去」; doc/design.md § The 图谱 — maintenance mode). A board's
// place in the story is its row's `story` cell; the scenes' boards, offers, exits' waits and refusals, the text's breaks and the
// task's game are derived at load.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { lint, loadChapters, loadContent, placeStory, playedChapters, worldDir } from '../scripts/content.mjs';
import { fitWorld, newState } from '../scripts/state.mjs';
import { playTo, toldUpTo } from '../scripts/rules/progress.mjs';
import { resolve, task as taskVerb, win } from '../scripts/rules.mjs';
import { look } from '../scripts/rules/look.mjs';
import { tellOf } from '../scripts/rules/tell.mjs';
import { defaultWordLevels } from '../tools/tupu.mjs';
import { kitWrites } from '../tools/levels-table.mjs';

const DIR = worldDir('jiuding');
const LEVELS = JSON.parse(fs.readFileSync(path.join(DIR, 'levels.json'), 'utf8'));
const content = loadContent();
const NOW = new Date(2026, 11, 9);

/* The files as written, placed by a levels table (the real one, or one changed by a test). */
function placed(levels = LEVELS) {
  const chapters = loadChapters(path.join(DIR, 'chapters'));
  const tasks = fs.readdirSync(path.join(DIR, 'tasks')).filter((f) => f.endsWith('.json')).sort()
    .flatMap((f) => JSON.parse(fs.readFileSync(path.join(DIR, 'tasks', f), 'utf8')).tasks ?? []);
  const wrong = placeStory(chapters, levels, tasks);
  const scene = (id) => Object.values(chapters).find((ch) => ch.scenes[id])?.scenes[id];
  return { chapters, tasks, wrong, scene, task: (id) => tasks.find((t) => t.id === id) };
}
/* The levels table with one task's cell changed. */
function moved(task, cell) {
  const levels = structuredClone(LEVELS);
  const row = levels.levels.find((r) => r.story?.task === task);
  row.story = { ...row.story, ...cell };
  for (const k of Object.keys(row.story)) if (row.story[k] === undefined) delete row.story[k];
  return levels;
}
/* The world as played with that table. */
function worldWith(levels) {
  const p = placed(levels);
  return { ...content, chapters: playedChapters(p.chapters, content.book), tasks: { ...content.tasks, tasks: p.tasks } };
}

test('nothing in the files is wrong for placeStory, and the lint says so', () => {
  assert.deepEqual(content.story_wrong, []);
  assert.deepEqual(lint(content).filter((p) => p.startsWith('placeStory')), []);
});

test('the lock: a scene file that writes a board, offers, a story_after or an exit\'s needs.task is refused; so is a placed task with its own game', () => {
  const chapters = { c: { scenes: { s: { id: 's', story: { zh: '甲', en: 'A' }, show: [{ card: 'board', id: 't' }], offers: { tasks: ['t'] }, story_after: { zh: '乙', en: 'B' },
    exits: [{ id: 'on', next: 's', needs: { task: 't' }, refuse: { zh: '不', en: 'No' } }] } } } };
  const wrong = placeStory(chapters, { levels: [{ id: 'g.t', game: 'g', story: { task: 't', scene: 's' } }] }, [{ id: 't', game: 'g', deal: { lv: 't' } }]);
  for (const say of ['writes a board in show', 'writes offers.tasks', 'writes story_after', 'writes needs.task', 'writes its game or deal.lv']) assert.ok(wrong.some((w) => w.includes(say)), say);
  // the content lint reports them
  assert.ok(lint({ ...content, story_wrong: ['scene s: writes a board in show'] }).some((p) => p.startsWith('placeStory')));
});

test('a cell naming no scene or task, two cells of one task, a tie, an `at` outside the text: each refused', () => {
  const two = structuredClone(LEVELS);
  two.levels.find((r) => !r.story && !r._ladder).story = { task: 'bread-share', scene: '00-cave' }; // any row off the story
  assert.ok(placed(two).wrong.some((w) => w.includes('bread-share is placed by')));
  assert.ok(placed(moved('xiuxian-xue', { scene: 'no-such' })).wrong.some((w) => w.includes('no-such is no scene')));
  assert.ok(placed(moved('xiuxian-xue', { at: 99 })).wrong.some((w) => w.includes('at 99 is outside')));
  assert.ok(placed(moved('futian-spar', { seq: undefined })).wrong.some((w) => w.includes('share a place')));
});

test('cut = one row: a tombstone places nothing, its task is cut as a board taken off the story always was, a save lets it go', () => {
  const levels = moved('xiuxian-xue', { cut: '2026-12-09' });
  const cut = placed(levels);
  assert.deepEqual(cut.wrong, []);
  assert.equal(cut.scene('00-xiuxian').show, undefined);
  assert.equal(cut.scene('00-xiuxian').exits[0].needs, undefined, 'its scene lets him on');
  // (its deal the row's: a branch slot since the 撒豆 rebuild, 2026-12-11 — the series deals it, no level of its own)
  assert.deepEqual([cut.task('xiuxian-xue').cut, cut.task('xiuxian-xue').game, cut.task('xiuxian-xue').deal], ['2026-12-09', 'sadoushou', placed().task('xiuxian-xue').deal]);
  const after = worldWith(levels);
  assert.deepEqual(lint(after).filter((p) => /xiuxian/.test(p)), []);
  const offered = playTo(content, newState(content, 'zh', NOW), '00-xiuxian', { now: NOW }).state;
  assert.equal(offered.tasks['xiuxian-xue']?.status, 'offered');
  assert.equal(fitWorld(structuredClone(offered), after).tasks['xiuxian-xue'], undefined, 'offered, never played: let go');
  const played = structuredClone(offered);
  played.tasks['xiuxian-xue'] = { status: 'done', period: 'once', done_at: NOW.toISOString() };
  assert.equal(fitWorld(played, after).tasks['xiuxian-xue'].status, 'done', 'played: kept for the record');
});

test('move = one row: the old scene closes over the board, the new one breaks its text at `at`, its exits wait, the refusal follows', () => {
  const before = placed();
  const was = before.scene('00-xiuxian'), sleep = before.scene('00-sleep');
  assert.equal(sleep.story.zh.split('\n\n').length, 2);
  const p = placed(moved('xiuxian-xue', { scene: '00-sleep', at: 1 }));
  assert.deepEqual(p.wrong, []);
  const a = p.scene('00-xiuxian'), b = p.scene('00-sleep');
  // the old scene: one whole text, no board, its exit free
  assert.equal(a.show, undefined);
  assert.equal(a.story_after, undefined);
  assert.equal(a.story.zh, [was.story.zh, was.story_after.zh].join('\n\n'));
  assert.equal(a.exits[0].needs, undefined);
  assert.equal(a.exits[0].refuse, undefined);
  // the new: text, the moved board, a part, the scene's own board at the end
  assert.deepEqual(b.show.map((c) => c.id), ['xiuxian-xue', 'sleep-xisui']);
  assert.deepEqual(b.offers.tasks, ['xiuxian-xue', 'sleep-xisui']);
  assert.equal(b.story.zh, sleep.story.zh.split('\n\n')[0]);
  assert.equal(b.story_after.zh, sleep.story.zh.split('\n\n')[1]);
  const bath = b.exits.find((e) => e.id === 'bath'), out = b.exits.find((e) => e.id === 'out');
  assert.equal(bath.needs.task, 'sleep-xisui', 'every exit but a stay waits for the last board');
  assert.equal(out.needs, undefined, 'a stay waits for nothing');
  // its game and deal still its row's
  assert.equal(p.task('xiuxian-xue').game, 'sadoushou');
  assert.deepEqual(p.task('xiuxian-xue').deal, before.task('xiuxian-xue').deal);
  assert.equal(p.task('xiuxian-xue').refuse, undefined, 'the refusal lives on the exits once placed');
  // moved last in the scene, its refusal goes with it
  const last = placed(moved('xiuxian-xue', { scene: '00-sleep', at: undefined, seq: 1 })).scene('00-sleep');
  assert.equal(last.exits.find((e) => e.id === 'bath').needs.task, 'xiuxian-xue');
  assert.deepEqual(last.exits.find((e) => e.id === 'bath').refuse, was.exits[0].refuse);
});

test('swap = the cell moves to another row: the same task, the same place, the other game plays', () => {
  const levels = structuredClone(LEVELS);
  const from = levels.levels.find((r) => r.story?.task === 'xiuxian-xue'), to = levels.levels.find((r) => r.id === 'sadoushou.shanmen');
  to.story = from.story; delete from.story;
  const p = placed(levels);
  assert.deepEqual(p.wrong, []);
  assert.equal(p.task('xiuxian-xue').game, 'sadoushou');
  assert.deepEqual(p.task('xiuxian-xue').deal, { lv: 'shanmen' });
  assert.deepEqual(p.scene('00-xiuxian').show, [{ card: 'board', id: 'xiuxian-xue' }]);
});

test('the kits\' story marks follow the table: none stale today, a move is written back', () => {
  assert.deepEqual(kitWrites(LEVELS.levels), []);
  // (a board with a level of its own: 火把围柴垛 — 银色的血 is a branch slot since the 撒豆 rebuild, 2026-12-11)
  const rows = moved('halfyear-huoba', { scene: '00-sleep' }).levels.map((r) => (r.story?.task === 'halfyear-huoba' ? { ...r, story: { ...r.story, hui: 'h03' } } : r));
  const [w] = kitWrites(rows);
  assert.match(w.file, /levels\/sadoushou\.json$/);
  const lv = JSON.parse(w.text).levels.find((l) => l.id === 'zl-halfyear-huoba');
  assert.equal(lv.story, '00-sleep');
  assert.equal(lv.hui, 'h03');
});

test('fitWorld after a move: played stays played, offered-not-played is let go and offered again where it stands now, not reached is untouched', () => {
  const after = worldWith(moved('xiuxian-xue', { scene: '00-sleep', at: 1 }));
  const at = (id) => playTo(content, newState(content, 'zh', NOW), id, { now: NOW }).state;
  // offered, not played: standing in the old scene when the board moved
  const offered = at('00-xiuxian');
  assert.equal(offered.tasks['xiuxian-xue']?.status, 'offered');
  const fit = fitWorld(structuredClone(offered), after);
  assert.equal(fit.tasks['xiuxian-xue'], undefined, 'let go');
  // standing in the new scene: offered there
  const there = fitWorld(structuredClone({ ...offered, scene: '00-sleep' }), after);
  assert.equal(there.tasks['xiuxian-xue']?.status, 'offered');
  // played: kept done wherever he stands
  const played = structuredClone(offered);
  played.tasks['xiuxian-xue'] = { status: 'done', period: 'once', done_at: NOW.toISOString() };
  assert.equal(fitWorld(structuredClone(played), after).tasks['xiuxian-xue'].status, 'done');
  assert.equal(fitWorld(structuredClone({ ...played, scene: '00-sleep' }), after).tasks['xiuxian-xue'].status, 'done');
  // not reached: nothing of it in the save, before or after
  const early = at('00-cave');
  assert.equal(early.tasks?.['xiuxian-xue'], undefined);
  assert.equal(fitWorld(structuredClone(early), after).tasks?.['xiuxian-xue'], undefined);
  // and on the placement as it is, fitting changes no task of a save in the old scene
  assert.deepEqual(fitWorld(structuredClone(offered), content).tasks, offered.tasks);
  // between scenes (scene null): kept while its scene is in the save's chapter, let go when it is not, kept in no known chapter
  const between = fitWorld(structuredClone({ ...offered, scene: null }), after);
  assert.equal(between.tasks['xiuxian-xue']?.status, 'offered');
  assert.equal(fitWorld(structuredClone({ ...offered, scene: null, chapter: '03-qing' }), after).tasks['xiuxian-xue'], undefined);
  assert.equal(fitWorld(structuredClone({ ...offered, scene: null, chapter: 'no-such' }), after).tasks['xiuxian-xue']?.status, 'offered');
});

/* ── step 5: a cell whose task has no row gets one made at load (content.mjs makeTasks; design § The 图谱, 「加一关 = 一行」) ── */

/* A scratch copy of the world (the art linked, not copied), the levels table changed by `edit`, and any task rows `extraTasks` written by hand. */
function scratchWorld(edit, extraTasks = []) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'place-story-'));
  const dir = path.join(tmp, 'jiuding');
  fs.cpSync(DIR, dir, { recursive: true, filter: (src) => !/[\\/]art$/.test(src) });
  fs.symlinkSync(path.join(DIR, 'art'), path.join(dir, 'art'));
  const file = path.join(dir, 'levels.json'), levels = JSON.parse(fs.readFileSync(file, 'utf8'));
  edit(levels);
  fs.writeFileSync(file, JSON.stringify(levels));
  if (extraTasks.length) fs.writeFileSync(path.join(dir, 'tasks', 'zz-by-hand.json'), JSON.stringify({ tasks: extraTasks }));
  return { dir, content: loadContent(dir), done: () => fs.rmSync(tmp, { recursive: true, force: true }) };
}
/* ONE row: an existing 撒豆布阵 side-path level (守家 has none off the story since its phase 4) gets a place at the end of 古7's 09-yishui, its task id new. */
const NEW_TASK = 'yishui-new';
const addTheRow = (levels) => {
  levels.levels.find((r) => r.id === 'sadoushou.bz-yaoyuan-chai').story = { task: NEW_TASK, scene: '09-yishui', seq: 1 };
};
const sceneIn = (c, id) => Object.values(c.chapters).map((ch) => ch.scenes[id]).find(Boolean);
/* Standing in 09-yishui, its own boards played. */
function atYishui(c) {
  let s = toldUpTo(c, playTo(c, newState(c, 'zh', NOW), '09-yishui', { now: NOW }).state);
  s = { ...s, place: sceneIn(c, '09-yishui').at };
  const ctx = { now: NOW, quests: [] };
  s = taskVerb(win(s, c, ctx, { id: 'yishui-reed', grade: 'win' }).state, c, ctx, { action: 'done', id: 'yishui-reed' }).state;
  const w = win(s, c, ctx, { id: 'yishui-pao' }); // 跑 (the reading cap, 2026-12-10)
  assert.equal(w.result.ok, true, JSON.stringify(w.result));
  const done = taskVerb(w.state, c, ctx, { action: 'done', id: 'yishui-pao' }).state;
  return tellOf(c, done)?.keep ?? done; // and the passage after it read
}

test('step 5: a new row with no task row loads — a once-board in default words, placed last, its exit refused with levels.json defaults.refuse', () => {
  const w = scratchWorld(addTheRow);
  try {
    assert.deepEqual(w.content.story_wrong, []);
    assert.deepEqual(lint(w.content), []);
    const made = w.content.tasks.tasks.find((t) => t.id === NEW_TASK);
    assert.deepEqual(made, { id: NEW_TASK, kind: 'board', period: 'once', title: { zh: '药园夜袭 · 豺', en: 'The herb garden at night · Dholes' }, stars: 3, grant: { table: 'task', units: 2.5 }, default_words: true, game: 'sadoushou' },
      'the level\'s name, once, 2.5 units, the 塔防 boards\' stars, no `how` (the game says it), no done_line; the refusal moved to the exits; the game from the row (a 撒豆布阵 board is dealt by its cell, no `deal`)');
    const sc = sceneIn(w.content, '09-yishui');
    assert.deepEqual(sc.show.map((c) => c.id), ['yishui-reed', 'yishui-pao', NEW_TASK]);
    assert.deepEqual(sc.offers.tasks, ['yishui-reed', 'yishui-pao', NEW_TASK]);
    const exit = sc.exits.find((e) => e.next);
    assert.equal(exit.needs.task, NEW_TASK);
    assert.deepEqual(exit.refuse, LEVELS.defaults.refuse);
    assert.deepEqual(defaultWordLevels(w.content, JSON.parse(fs.readFileSync(path.join(w.dir, 'levels.json'), 'utf8'))), [{ row: 'sadoushou.bz-yaoyuan-chai', task: NEW_TASK, scene: '09-yishui' }]);
  } finally { w.done(); }
});

test('step 5: Look stages the made board, the exit waits for it, a win pays what a hand-written row of the same words pays, and he goes on', () => {
  const mine = scratchWorld(addTheRow);
  const hand = scratchWorld(addTheRow, [{ id: NEW_TASK, kind: 'board', period: 'once', title: { zh: '药园夜袭 · 豺', en: 'The herb garden at night · Dholes' }, stars: 3, grant: { table: 'task', units: 2.5 }, refuse: LEVELS.defaults.refuse }]);
  try {
    const ctx = { now: NOW, quests: [] };
    const out = {};
    for (const [name, c] of [['made', mine.content], ['hand', hand.content]]) {
      let s = atYishui(c);
      const row = look(s, c, ctx).tasks.find((t) => t.id === NEW_TASK);
      assert.equal(row.status, 'offered', `${name}: Look stages it`);
      assert.equal(row.game, 'sadoushou');
      const shut = resolve(s, c, ctx, { exit: 'night' });
      assert.deepEqual([shut.result.ok, shut.result.refused, shut.result.say], [false, 'needs', LEVELS.defaults.refuse.zh], `${name}: the exit waits`);
      const won = taskVerb(win(s, c, ctx, { id: NEW_TASK, grade: 'win' }).state, c, ctx, { action: 'done', id: NEW_TASK });
      out[name] = won.result.paid;
      assert.ok(won.result.paid.progress > 0 || won.result.paid.wealth > 0, `${name}: a win pays`);
      assert.equal(resolve(won.state, c, ctx, { exit: 'night' }).state.scene, '09-xie', `${name}: and he goes on`);
    }
    assert.deepEqual(out.made, out.hand, 'the made row pays exactly what the hand-written one does');
  } finally { mine.done(); hand.done(); }
});

test('step 5: a task row written in tasks/*.json is used as it is (not made over); a task id a tombstone holds is never made again; no defaults.refuse, no refusal', () => {
  const written = { id: NEW_TASK, kind: 'board', period: 'once', title: { zh: '甲', en: 'A' }, grant: { table: 'task', units: 5 } };
  const w = scratchWorld(addTheRow, [written]);
  try {
    assert.equal(w.content.tasks.tasks.filter((t) => t.id === NEW_TASK).length, 1);
    const t = w.content.tasks.tasks.find((x) => x.id === NEW_TASK);
    assert.deepEqual([t.title.zh, t.grant.units, t.default_words], ['甲', 5, undefined]);
    assert.deepEqual(defaultWordLevels(w.content, JSON.parse(fs.readFileSync(path.join(w.dir, 'levels.json'), 'utf8'))), []);
  } finally { w.done(); }
  const scene = () => ({ c: { scenes: { s: { id: 's', story: { zh: '甲\n\n乙', en: 'A\n\nB' }, exits: [{ id: 'on', next: 's' }] } } } });
  const levels = (defaults) => ({ ...(defaults ? { defaults } : {}), levels: [{ id: 'g.old', game: 'g', story: { task: 'ghost', scene: 's', cut: '2026-12-09' } }, { id: 'g.new', game: 'g', story: { task: 'ghost', scene: 's' } }] });
  assert.ok(placeStory(scene(), levels(), []).some((w) => w.includes('was cut once and its id is never made again')));
  const bare = scene(), none = placeStory(bare, { levels: [{ id: 'g.new', game: 'g', story: { task: 'fresh', scene: 's' } }] }, []);
  assert.deepEqual(none, []);
  assert.equal(bare.c.scenes.s.exits[0].refuse, undefined, 'no defaults.refuse: nothing to refuse with');
});

test('step 5: today\'s data makes no task, and no level is 待写', () => {
  assert.equal(content.tasks.tasks.filter((t) => t.default_words).length, 0);
  assert.deepEqual(defaultWordLevels(content, LEVELS), []);
  assert.ok(LEVELS.defaults.refuse.zh && LEVELS.defaults.refuse.en);
});
