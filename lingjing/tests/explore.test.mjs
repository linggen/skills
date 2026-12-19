// Layers 1 and 2 of the game's tests (tools/explore.mjs; Hanli, 2026-10-15: 「游戏的分支太多,
// 我们应该怎么测试呢」). Layer 1: 卷一's whole state space from a fresh save — every exit, every
// grade of every board and its skip, every scene fight won and lost-then-retried — the
// health check clean at every save, every scene reached, every exit taken, and 卷一's end
// still ahead of every save. Layer 2: whole plays by policy — all-win, all-skip,
// lose-then-retry, and fifty random players — each ends 卷一 clean, the realm at each 回's
// end inside the book's band.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, stepOfLayer } from '../scripts/state.mjs';
import { rankOf } from '../scripts/rules/cap.mjs';
import { coverage, explore, keyOf, playBoard, readsOf, sweep } from '../tools/explore.mjs';
import { resolve } from '../scripts/rules.mjs';
import { TO_VALLEY, walk } from './prologue.mjs';
import { slowTest } from './_slow.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '0';
const content = loadContent();
const NOW = new Date('2026-09-29T09:00:00');

test('Layer 1: 卷一 explored — 100% of scenes and exits, every grade and fight, no problem, the end ahead of every save', () => {
  const r = explore(content);
  const cov = coverage(r);
  assert.equal(r.cut, false, 'the explorer ran to its end');
  assert.ok(r.reachedEnd, '卷一\'s end is reached');
  assert.deepEqual(cov.scenes.missing, [], 'scenes never reached');
  assert.deepEqual(cov.exits.missing, [], 'exits never taken');
  assert.deepEqual(cov.boards.missing, [], 'boards never played');
  assert.deepEqual(cov.grades.missing, [], 'board outcomes never played');
  assert.deepEqual(cov.fights.missing, [], 'fight outcomes never played');
  assert.deepEqual(r.problems.map(p => `${p.id} @ ${p.at}: ${p.text}`), []);
});

test('a board left with no grade leaves every graded exit to him: 00-cave\'s 喂饼 skipped, both 分它一半 and 留着 stand', () => {
  // The bug the explorer found (2026-10-15): skip 喂饼 and both exits, each waiting on a grade, were shut.
  let at = walk(newState(content, 'zh', NOW), TO_VALLEY.slice(0, TO_VALLEY.findIndex(([, a]) => a?.exit === 'share')), content, NOW);
  assert.equal(at.scene, '00-cave');
  for (const id of ['cave-fire', 'bread-share']) at = playBoard(content, at, id, 'skip', NOW); // 守火 first (2026-10-21)
  assert.equal(at.grades?.['bread-share'], undefined);
  for (const exit of ['share', 'keep']) assert.equal(resolve(at, content, { now: NOW, quests: [] }, { exit }).result.ok, true, exit);
});

const caps = content.ladder.caps.hui;
const storyRank = hui => { const c = caps[hui]; const at = c?.story ?? c; return at ? rankOf(content, at.tier, stepOfLayer(content, at.tier, at.layer)) : Infinity; };
function played(policy, seed = 1) {
  const r = sweep(content, policy, { seed });
  assert.equal(r.ended, true, `${policy}#${seed} ended 卷一: ${JSON.stringify(r.problems)}`);
  assert.deepEqual(r.problems.map(p => `${p.id} @ ${p.at}: ${p.text}`), [], `${policy}#${seed}`);
  for (const x of r.ranks) assert.ok(rankOf(content, x.tier, x.layer) <= storyRank(x.hui), `${policy}#${seed}: ${x.hui} left at ${x.tier}:${x.layer}, past the book`);
  return r;
}

test('Layer 2: all-win, all-skip and lose-then-retry each end 卷一 clean, the realm per 回 inside the book', () => {
  const ranks = ['all-win', 'all-skip', 'lose-retry'].map(p => played(p).ranks.map(x => `${x.hui}:${x.tier}:${x.layer}`));
  // The story carries every player the same way: no task done or skipped moves the book's rank.
  assert.deepEqual(ranks[1], ranks[0]);
  assert.deepEqual(ranks[2], ranks[0]);
  assert.ok(ranks[0].includes('h09:foundation:0'), '卷一 ends at 筑基');
});

slowTest('Layer 2: fifty random players end 卷一 clean', () => {
  for (let seed = 1; seed <= 50; seed++) played('random', seed);
});

test('a mark or a grade splits saves only while a chapter ahead reads it: a prologue fork in the prologue, not once 外门 begins', () => {
  const reads = readsOf(content);
  const base = newState(content, 'zh', NOW);
  const at = (chapter, scene, marks) => keyOf(content, reads, { ...base, chapter, scene, marks });
  assert.ok(reads.marks.has('clenched') && reads.until.get('mark clenched') === reads.chapterAt.get('00-prologue'), 'read in the prologue alone');
  assert.notEqual(at('00-prologue', '00-linzi', ['clenched']), at('00-prologue', '00-linzi', []), 'read ahead: two saves');
  const wm = Object.keys(content.chapters['00-waimen'].scenes)[0];
  assert.equal(at('00-waimen', wm, ['clenched']), at('00-waimen', wm, []), 'read only behind: one save');
  assert.ok(reads.until.get('mark caowu-stone') >= reads.chapterAt.get('00-waimen'), '外门\'s own marks still split there');
  // a grade the same way: 00-cave's 喂饼 forks the prologue alone
  const g = (chapter, scene, grades) => keyOf(content, reads, { ...base, chapter, scene, grades });
  assert.notEqual(g('00-prologue', '00-linzi', { 'bread-share': 'half' }), g('00-prologue', '00-linzi', { 'bread-share': 'none' }));
  assert.equal(g('00-waimen', wm, { 'bread-share': 'half' }), g('00-waimen', wm, { 'bread-share': 'none' }));
});

/* The lock on the merge above (keyOf · readsOf): the explorer keeps a mark or a grade in a save's key only while a scene's
   exit ahead reads it (rules/core.mjs, the `needs` check). That is sound only while nothing else a save holds reads them in a
   way that changes where it can go. So every other reader is named here, with why it changes no road; a new one fails until
   readsOf learns it (or it is shown to change no road) and it is named. 2026-12-12 (洛书 review): a later scene reading
   二试's `ma-gezi` some other way must not be merged silently. */

// Code: each file that reads a save's marks or grades (`state.marks`, `mark_days`, `s.grades`, the page's `look.marks`), and how often.
const MARK_READERS = {
  'rules/core.mjs': [5, 'THE check (needs.grade, needs.mark, needs.no_mark, needs.day_after); its writes go through ledger.mjs'],
  'rules/errands.mjs': [2, 'the chapter goal\'s countdown words (goal.eve\'s day): words; a 差事 fork\'s chosen path (chosenPath): the errand\'s steps, never an exit; a later beat\'s variant reads through core.mjs meets'],
  'rules/tasks.mjs': [2, 'writes: a board\'s grade (its mark goes through ledger.mjs)'],
  'rules/ledger.mjs': [4, 'THE writer of marks and their days (addMark, writeChoice): exits, snubs, findings, task marks, fork paths'],
  'rules/look.mjs': [5, 'shows what core.mjs decides: an exit\'s once/snub mark, a button\'s needs, a level\'s hints (words), the page\'s copy'],
  'rules/health.mjs': [5, 'the health check: why core.mjs refuses an exit (a report, not a road)'],
  'rules/cards.mjs': [1, 'a fight\'s 望气 level from a held mark (game.sight): the fight, never which exit; the explorer plays fights by policy'],
  'rules/cap.mjs': [1, 'a realm gate passed by a stay exit\'s own mark (exit.mark with no next) — set and read by the same exit'],
  'rules/seals.mjs': [1, '结印 seals taught by a mark (chuanyin from/seed): the seals a board offers, never an exit'],
  'rules/xinshi.mjs': [1, '银月\'s question after a 差事 fork\'s mark (xinshi.json after_mark, D-1): the day\'s question, never an exit'],
  'state.mjs': [1, 'a retired scene\'s save moved on by a mark (chapter.json `moved`): the explorer never stands on a retired scene'],
  'lingjing.js': [3, 'the page: its exit pick (markMet, as core.mjs) and a game\'s moves gated by learned seals (deal.marks)'],
};
// Content: each story-set mark (an exit's `mark`, a board's task `marks`) named anywhere but an exit's needs or its setter.
const MARKS_READ_ELSEWHERE = {
  xiangke: 'a 大比 bout\'s hint line (games.json levels[].hints): words',
  'xiangke-rough': 'the same hint, the rough lesson',
  diche: '阿禾\'s 底册 hint on a bout (games.json levels[].hints): words',
  'qiajue-tight': 'the 讲堂\'s seal lesson (chuanyin seed/from, handkit moves from): seals, never an exit',
  'qiajue-loose': 'the same lesson, held loose',
  'dabi-eve': '外门\'s goal countdown (chapter.json goal.eve, rules/errands.mjs goalOf): words',
  'y-dabi': '09-dabi\'s retired save moved on (chapter.json `moved`), inside 筑基 where y-dabi is read anyway',
  'ma-gezi': '孙二狗\'s 差事, its third path 〔两清〕 (quests/xu.json xu-sun-charm fork `needs`, D-2): an errand\'s path, never an exit or a scene',
};

test('the explore merge is locked: nothing but an exit\'s needs reads a mark or a grade on the road, each other reader named', async () => {
  const fs = await import('node:fs'), path = await import('node:path');
  const root = new URL('../scripts/', import.meta.url).pathname;
  const files = fs.readdirSync(root, { recursive: true }).filter((f) => /\.m?js$/.test(f) && !f.includes('node_modules'));
  const READ = /\b(?:state|s|st|save|look)\??\.(?:marks|mark_days|grades)\b|\{[^}=]*\b(?:marks|grades)\b[^}=]*\}\s*=\s*(?:state|s|save)\b/g;
  const code = (f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const found = Object.fromEntries(files.map((f) => [f.split(path.sep).join('/'), (code(f).match(READ) ?? []).length]).filter(([, n]) => n));
  assert.deepEqual(found, Object.fromEntries(Object.entries(MARK_READERS).map(([f, [n]]) => [f, n])),
    'a reader of a save\'s marks or grades came or went: if it changes where a save can go, tools/explore.mjs readsOf must read it too; then name it in MARK_READERS');

  const set = new Set();
  for (const ch of Object.values(content.chapters)) for (const sc of Object.values(ch.scenes ?? {})) for (const e of sc.exits ?? []) if (e.mark) set.add(e.mark);
  for (const t of content.tasks.tasks) for (const m of Object.values(t.marks ?? {})) if (m) set.add(m);
  // Keys that hold ids of other kinds, never a mark (a game named as a mark is: 寓布's `yubu`; an exit's id, its button).
  const IDS = new Set(['id', 'buttons', 'order', 'story_uses', 'clues']);
  const elsewhere = new Set();
  const walkAll = (o, p) => {
    if (Array.isArray(o)) return o.forEach((x, i) => walkAll(x, `${p}[${i}]`));
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      const q = `${p}.${k}`;
      const own = /\.exits\[\d+\]\.(?:mark|needs\.(?:mark|no_mark))$/.test(q) || /^\.tasks\.tasks\[\d+\]\.marks\.[^.]+$/.test(q);
      if (!own && !IDS.has(k)) for (const m of [v].flat()) if (typeof m === 'string' && set.has(m)) elsewhere.add(m);
      walkAll(v, q);
    }
  };
  walkAll(content, '');
  assert.deepEqual([...elsewhere].sort(), Object.keys(MARKS_READ_ELSEWHERE).sort(),
    'a story-set mark is read outside an exit\'s needs: if that changes where a save can go, tools/explore.mjs readsOf must read it too; then name it in MARKS_READ_ELSEWHERE');
  // 二试's fork in particular: copied sets ma-gezi, and only 孙二狗's 差事 reads it (a path of its fork, D-2) — a scene that reads it
  // must come through an exit's needs, and nothing else may read it unnamed.
  assert.ok(set.has('ma-gezi'));
  const gezi = [];
  for (const q of content.quests ?? []) for (const p of q.fork?.paths ?? []) if (Object.values(p.needs ?? {}).includes('ma-gezi')) gezi.push(`${q.id}/${p.id}`);
  assert.deepEqual(gezi, ['xu-sun-charm/clear'], 'ma-gezi is read by 孙二狗\'s 〔两清〕 alone');
});
