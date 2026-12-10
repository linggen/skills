// The story's small games placed from the levels table (content.mjs placeStory — Hanli 2026-12-09: 「需求是每次调整时代价最小,
// 尽量动态, 比如我要你在古7某处加一个小游戏, 你能只改动图谱表就能加进去」; doc/design.md § The 图谱 — maintenance mode). A board's
// place in the story is its row's `story` cell; the scenes' boards, offers, exits' waits and refusals, the text's breaks and the
// task's game are derived at load.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { lint, loadChapters, loadContent, placeStory, playedChapters, worldDir } from '../scripts/content.mjs';
import { fitWorld, newState } from '../scripts/state.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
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

test('the proof of step 3: the chapters and tasks after load are exactly what the hand-written files gave on c8d607c1b', () => {
  // A one-time lock (tests/fixtures/place-story-snapshot.json.gz, captured from c8d607c1b before anything changed): the
  // derivation reproduces every scene's boards, offers, exits, text breaks and every task's game, deal and refusal. Key order
  // is not held. Any deliberate change to the story or its tasks after step 3 makes it stale: that commit retires it.
  const was = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./fixtures/place-story-snapshot.json.gz', import.meta.url))));
  const now = JSON.parse(JSON.stringify({ chapters: content.chapters, tasks: content.tasks }));
  assert.deepStrictEqual(now, was);
});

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
  two.levels.find((r) => r.id === 'bread.two').story = { task: 'bread-share', scene: '00-cave' };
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
  assert.deepEqual([cut.task('xiuxian-xue').cut, cut.task('xiuxian-xue').game, cut.task('xiuxian-xue').deal], ['2026-12-09', 'sadoushou', { lv: 'zl-xiuxian-xue' }]);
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
  assert.deepEqual(p.task('xiuxian-xue').deal, { lv: 'zl-xiuxian-xue' });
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
  const rows = moved('xiuxian-xue', { scene: '00-sleep' }).levels.map((r) => (r.story?.task === 'xiuxian-xue' ? { ...r, story: { ...r.story, hui: 'h03' } } : r));
  const [w] = kitWrites(rows);
  assert.match(w.file, /levels\/sadoushou\.json$/);
  const lv = JSON.parse(w.text).levels.find((l) => l.id === 'zl-xiuxian-xue');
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
