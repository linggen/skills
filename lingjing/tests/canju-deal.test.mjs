// 象棋残局 deals by how far he has come (Hanli 2026-12-01, shown the one-move 白脸将 at 筑基 · 小成 with the first volume
// done: 「好像重复的, 没有新意, 残局可以越来越复杂」; 2026-12-06: 「其他游戏也要一个系列统一改. 难度递进」 · 「按境界算吧」; the review's
// 一期, 2026-12-12: 「越往后, 花样越多, 难度越高」 · 「确保玩家筑基中, 不至于抽到练气初的游戏」). The series (games.json
// `series.xiangqi`) is a ladder of levels, each a mate pattern to learn or the old book's boards of the patterns met, of at
// most its `cap` pieces; rules/series.mjs levelFor deals the level by his realm's phase, and rules/canju.mjs then picks the
// puzzle of it he has solved least — none repeats while another of the level is left — by the save, the day and the task.
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseAt, phaseScale } from '../scripts/state.mjs';
import { look, move, VERBS } from '../scripts/rules.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { canjuDeal, canjuWon } from '../scripts/rules/canju.mjs';
import { levelFor, ownTaught, seriesOf } from '../scripts/rules/series.mjs';
import { html, newGame } from '../scripts/games/xiangqi.js';
import { HOLDS, MATES, PUZZLES, piecesOf } from '../scripts/games/xiangqi-puzzles.js';
import { teachingBoards } from '../scripts/rules/series.mjs';

const content = loadContent();
const NOW = new Date('2026-10-27T09:00:00-03:00');
const DAILY = content.tasks.tasks.find((t) => t.id === 'xiangqi');
const SERIES = seriesOf(content, 'xiangqi'), LEVELS = SERIES.levels;
// every board of the game: the puzzles (mate in n) and the holds (守和), a hold as deep as the mate it is graded as
const byId = Object.fromEntries([...Object.values(PUZZLES).flat(), ...HOLDS.map((h) => ({ ...h, n: h.depth }))].map((p) => [p.id, p]));
const scale = phaseScale(content), phaseIdx = (id) => scale.findIndex((p) => p.id === id);
const save = (tier, step, extra = {}) => ({ ...newState(content, 'zh', NOW), tier, step, ...extra });
const dealt = (s, now = NOW) => byId[canjuDeal(content, s, DAILY, now).puzzle];
const levelOf = (s) => levelFor(content, s, 'xiangqi', { place: DAILY.id, now: NOW });
const day = (k) => new Date(NOW.getTime() + k * 86400_000);
const deepest = (l) => Math.max(...l.puzzles.map((id) => byId[id].n));

test('the ladder: every level named in both tongues, its puzzles of the game, none on more than its `cap` pieces, its `mates` its puzzles\' patterns', () => {
  assert.ok(LEVELS.length >= 12, `${LEVELS.length} levels`);
  for (const l of LEVELS) {
    assert.match(l.id, /^canju-[a-z0-9]+$/);
    assert.ok(l.name?.zh && l.name?.en && !/canju/.test(l.name.zh), `${l.id}: a Chinese name`);
    assert.ok(l.puzzles.length >= 1, l.id);
    for (const id of l.puzzles) {
      assert.ok(byId[id], `${l.id}: ${id} is a puzzle of the game`);
      assert.ok(piecesOf(byId[id]) <= l.cap, `${l.id}: ${id} has ${piecesOf(byId[id])} pieces, its cap ${l.cap}`);
    }
    const mates = Object.keys(MATES).filter((k) => l.puzzles.some((id) => byId[id].mate === k));
    assert.deepEqual(l.mates, mates, `${l.id}: its elements are its puzzles' patterns, in MATES' order`);
  }
});

test('the boards grow: no level\'s piece cap is higher than the next level\'s, the grades never fall and the scores rise', () => {
  for (let i = 1; i < LEVELS.length; i += 1) {
    const [a, b] = [LEVELS[i - 1], LEVELS[i]];
    assert.ok(a.cap <= b.cap, `${a.id} cap ${a.cap} > ${b.id} cap ${b.cap}`);
    assert.ok(phaseIdx(a.grade) <= phaseIdx(b.grade), `${a.id} ${a.grade} above ${b.id} ${b.grade}`);
    assert.ok(a.score < b.score, `${a.id} ${a.score} not below ${b.id} ${b.score}`);
  }
});

test('each puzzle on one level at most; 练气\'s levels deal mates in three or less, 筑基\'s in four or more; the six left out are the shallow crowded boards', () => {
  const seen = new Map();
  for (const l of LEVELS) for (const id of l.puzzles) {
    assert.ok(!seen.has(id), `${id} on ${seen.get(id)} and ${l.id}`);
    seen.set(id, l.id);
    const foundation = l.grade.startsWith('foundation');
    assert.ok(foundation ? byId[id].n >= 4 : byId[id].n <= 3, `${l.id} (${l.grade}): ${id} is a mate in ${byId[id].n}`);
  }
  for (const h of HOLDS) assert.ok(seen.has(h.id), `the hold ${h.id} is on a level`);
  const out = Object.keys(byId).filter((id) => !seen.has(id)).sort();
  // Each a mate in three or less on more pieces than 练气's last cap: 筑基 deals no mate that shallow, 练气 no board that crowded.
  const top = Math.max(...LEVELS.filter((l) => !l.grade.startsWith('foundation')).map((l) => l.cap));
  for (const id of out) assert.ok(byId[id].n <= 3 && piecesOf(byId[id]) > top, `${id} left out: a mate in ${byId[id].n} on ${piecesOf(byId[id])}`);
  assert.deepEqual(out, ['sq017-1', 'sq017-3', 'sq043-3', 'sq092-3', 'sq111-2', 'sq112-2'], 'the ones left out (a change here is deliberate)');
});

test('each mate pattern first appears at its own level — the first level holding it is named for it — in the order the series declares', () => {
  const first = new Map();
  for (const l of LEVELS) for (const k of l.mates) if (!first.has(k)) first.set(k, l);
  assert.deepEqual([...first.keys()], SERIES.order, 'taught in the registry\'s order');
  assert.deepEqual(SERIES.order, Object.keys(MATES), 'the order is MATES\'');
  for (const [k, l] of first) {
    assert.ok(l.name.zh.includes(MATES[k].zh), `${k} (${MATES[k].zh}) first met on ${l.id} 「${l.name.zh}」`);
    assert.equal(ownTaught(content, 'xiangqi').get(k), phaseIdx(l.grade), `${k} taught at ${l.grade}`);
  }
});

// A level that brings a pattern holds no other: the first board he plays there — dealt by the place (canjuDeal) or by the
// seed (the 秘境 and 游戏厅: newGame) — is the pattern its name says; the patterns met before are the 残谱 · 古谱 levels'.
test('a level that brings a pattern deals only the patterns it names, whichever puzzle the place or the seed picks', () => {
  const met = new Set();
  for (const l of LEVELS) {
    const brings = l.mates.filter(k => !met.has(k));
    l.mates.forEach(k => met.add(k));
    if (!brings.length) { assert.ok(/残谱|古谱/.test(l.name.zh), `${l.id}: brings nothing, so it is a 残谱 · 古谱 level`); continue; }
    for (const id of l.puzzles) assert.ok(brings.includes(byId[id].mate), `${l.id} 「${l.name.zh}」 holds ${id}, a ${byId[id].mate}`);
    for (let k = 0; k < 40; k += 1) assert.ok(brings.includes(byId[newGame(`first-${k}`, 1, { puzzles: l.puzzles, name: l.name }).puzzle].mate), l.id);
  }
});

// 象棋 stays branch-only (Hanli 2026-12-13, the review's § 6 (1)): the book has no game of it, so no scene plays a board of it —
// the ladder is met at the places that host it, the 秘境's room and the 游戏厅, never in the reading.
test('象棋 is branch-only: no story board plays it; its boards are a place\'s or the 秘境\'s', () => {
  assert.deepEqual(teachingBoards(content, 'xiangqi'), [], 'no scene of the story plays 象棋');
  const boards = content.tasks.tasks.filter((t) => t.game === 'xiangqi');
  for (const t of boards) assert.ok(t.hosted || t.mijing, `${t.id}: a place's board or the 秘境's, never the story's`);
  assert.deepEqual((content.levels?.levels ?? []).filter((r) => r.game === 'xiangqi' && r.story && !r.story.cut).map((r) => r.id), [], 'no story cell of the levels table');
});

// The 筑基大成 finale (Hanli 2026-12-13): the hold 七星聚会, the ladder's last rung — what it brings is 守和, not a mate.
test('the last rung is the hold 七星聚会 at 筑基大成, after every mate; it is played to a draw, not a mate', () => {
  const last = LEVELS[LEVELS.length - 1];
  assert.equal(last.id, 'canju-qixing');
  assert.equal(last.grade, 'foundation-da');
  assert.deepEqual(last.puzzles, HOLDS.map((h) => h.id));
  assert.deepEqual(last.mates, ['shouhe']);
  assert.ok(LEVELS.slice(0, -1).every((l) => !l.puzzles.some((id) => HOLDS.some((h) => h.id === id))), 'no other level deals a hold');
  // a 筑基大成 save that has played the other two levels of its phase is dealt it, and the page plays a hold
  const s = save('foundation', 7, { series: { xiangqi: { seen: LEVELS.filter((l) => l.grade === 'foundation-da' && l.id !== last.id).map((l) => l.id) } } });
  assert.equal(levelOf(s).id, last.id);
  const g = newGame('x', 1, { puzzle: dealt(s).id, name: last.name });
  assert.equal(g.puzzle, 'qixing');
  assert.equal(g.hold, 43);
  assert.match(html(g, 'zh'), /守和 · 七星聚会<\/span>红先守和：撑满 43 步不被将死/);
});

test('two levels or more of its own at every phase from 练气零层 to 筑基大成, and the level follows his phase', () => {
  const ids = ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao', 'foundation-zhong', 'foundation-da'];
  for (const id of ids) assert.ok(LEVELS.filter((l) => l.grade === id).length >= 2, `${id}: ${LEVELS.filter((l) => l.grade === id).length}`);
  // A fresh save at each phase: a level of its own phase first, its lowest score.
  for (const [tier, step] of [['qi', 0], ['qi', 1], ['qi', 5], ['qi', 8], ['foundation', 0], ['foundation', 4], ['foundation', 7]]) {
    const P = scale[phaseAt(content, tier, step)].id, L = levelOf(save(tier, step));
    assert.equal(L.grade, P, `${tier} ${step}: ${L.id}`);
    assert.equal(L.id, LEVELS.find((l) => l.grade === P).id, `${P}: the first of its own`);
    assert.ok(L.puzzles.includes(dealt(save(tier, step)).id), `${P}: the puzzle is the level's`);
  }
  assert.equal(levelOf(save('qi', 0)).id, 'canju-baimian', 'a new save: 白脸将');
  assert.ok(dealt(save('foundation', 0)).n >= 4, '筑基小成: never a mate shallower than four (Hanli 12-01: 白脸将 at 筑基)');
});

test('a fresh save climbing every 层 of 练气 and 筑基 meets deeper mates or bigger boards, never a mate deeper than his phase allows', () => {
  const reach = [];
  for (const [tier, steps] of [['qi', 9], ['foundation', 9]]) for (let st = 0; st < steps; st += 1) reach.push(levelOf(save(tier, st)));
  for (let i = 1; i < reach.length; i += 1) assert.ok(reach[i].score >= reach[i - 1].score, `${reach[i - 1].id} → ${reach[i].id}`);
  assert.ok(reach.slice(0, 9).every((l) => deepest(l) <= 3), '练气: mates in three or less');
});

test('a board that is not a place\'s deals nothing here: the 秘境 room and the 游戏厅 lay the level\'s puzzles (its knob), a story board its own', () => {
  const mijing = content.tasks.tasks.find((t) => t.id === 'mijing-zhen-xiangqi');
  assert.deepEqual(canjuDeal(content, save('foundation', 0), mijing, NOW), {});
  assert.deepEqual(SERIES.knob, ['puzzles', 'name']);
  assert.equal(newGame('x', 1, { puzzle: 'chema' }).puzzle, 'chema', 'a story board names its puzzle outright');
  const L = LEVELS.find((l) => l.id === 'canju-gupu5'), got = new Set();
  for (let k = 0; k < 40; k += 1) {
    const g = newGame(`seed-${k}`, 1, { puzzles: L.puzzles, name: L.name });
    assert.ok(L.puzzles.includes(g.puzzle), `${g.puzzle} is the level's`);
    got.add(g.puzzle);
  }
  assert.ok(got.size >= 4, 'the seed picks among them');
  assert.deepEqual(newGame('x', 1, { puzzles: L.puzzles }), newGame('x', 1, { puzzles: L.puzzles }), 'the same seed, the same board');
});

test('over the goal line the name of the level he is on, in his tongue — the story\'s boards and the plain board keep the bare goal', () => {
  const L = LEVELS.find((l) => l.id === 'canju-mahoupao');
  const g = newGame('x', 1, { puzzle: 'mahoupao', name: L.name });
  assert.match(html(g, 'zh'), /<span class="g-xiangqi-name">马后炮<\/span>红先，1 步内将死/);
  assert.match(html(g, 'en'), /Cannon behind horse<\/span>Red to move: mate in 1/);
  assert.doesNotMatch(html(newGame('x', 1, { puzzle: 'mahoupao' }), 'zh'), /g-xiangqi-name/);
});

test('no repeat while there is something new on his level; all of it won, the least won come round again', () => {
  let s = save('foundation', 4);
  const L = levelOf(s), list = L.puzzles, seen = [];
  assert.ok(list.length >= 4, `${L.id}: ${list.length}`);
  for (let k = 0; k < list.length * 2; k += 1) {
    const id = canjuDeal(content, s, DAILY, day(k)).puzzle;
    seen.push(id);
    const won = structuredClone(s);
    canjuWon(won, s, content, DAILY, { puzzle: id }, day(k));
    s = won;
  }
  assert.ok(seen.every((id) => list.includes(id)), `${L.id}'s puzzles only`);
  assert.equal(new Set(seen.slice(0, list.length)).size, list.length, 'no puzzle twice while a new one is left');
  assert.equal(new Set(seen.slice(list.length)).size, list.length, 'once each in the second cycle');
});

test('an unsolved puzzle is dealt again (a loss changes nothing) and a puzzle added later is dealt first', () => {
  const L = levelOf(save('foundation', 4));
  const s = save('foundation', 4, { puzzles_won: { xiangqi: Object.fromEntries(L.puzzles.slice(1).map((id) => [id, 1])) } });
  for (let k = 0; k < 5; k += 1) assert.equal(canjuDeal(content, s, DAILY, day(k)).puzzle, L.puzzles[0], 'the only one he has not solved');
});

test('deterministic from the save and the day; saves differ from each other', () => {
  const s = save('foundation', 4);
  const a = canjuDeal(content, structuredClone(s), DAILY, NOW), b = canjuDeal(content, JSON.parse(JSON.stringify(s)), DAILY, new Date(NOW.getTime() + 3600_000));
  assert.deepEqual(a, b, 'the same save, the same day, any hour: the same board');
  const firsts = new Set(Array.from({ length: 30 }, (_, k) => canjuDeal(content, { ...s, seed: `save-${k}` }, DAILY, NOW).puzzle));
  assert.ok(firsts.size > 3, 'different saves are dealt different boards');
  const days = new Set(Array.from({ length: 30 }, (_, k) => canjuDeal(content, s, DAILY, day(k)).puzzle));
  assert.ok(days.size > 3, 'and one save, different days');
});

// The whole way: the board at 执事堂 as a save is dealt it (the rules' Look), won as the page wins it (`win` with the
// puzzle it dealt), dealt again — another puzzle.
const world = { ...content, happenings: null };
const ctx = { now: NOW };
const run = (s, verb, args) => VERBS[verb](s, world, ctx, args);
function atZhishi(tier, step) {
  let s = playTo(world, newState(world, 'zh', NOW), 'wm-chaifang', { now: NOW, policy: 'skip' }).state;
  s = { ...s, tier: 'qi', step: 1, progress: 100, stamina: 150, stamina_at: NOW.toISOString() };
  const m = move(s, world, ctx, { place: 'zhishi' });
  assert.equal(m.result.ok, true, JSON.stringify(m.result));
  // …then he stands where the test says, the 小游戏抽屉's round on the endgame (rules/drawer.mjs: practice is the drawer's).
  const at = { ...m.state, tier, step, stamina: 150, drawer: { seq: 0, plays: {}, closes: {}, round: null, offer: { id: 'board:xiangqi', seq: 0 } } };
  const p = run(at, 'drawer', { action: 'play' });
  assert.equal(p.result.ok, true, JSON.stringify(p.result));
  return p.state;
}
const dealtBy = (s) => look(s, world, ctx).tasks.find((t) => t.id === 'xiangqi');

test('the whole way: Look deals the rules\' puzzle of his level, the win counts it, the next deal is another', () => {
  const s = atZhishi('foundation', 0);
  const t = dealtBy(s);
  assert.ok(t, 'the endgame stands at 执事堂');
  assert.equal(t.deal.puzzle, canjuDeal(world, s, DAILY, NOW).puzzle, 'Look hands the rules\' pick to the page');
  const g = newGame('any-seed', 1, t.deal);
  assert.equal(g.puzzle, t.deal.puzzle, 'newGame deals exactly it, over the seed and the depth');
  assert.equal(g.n, 4, '筑基 一层 (小成): a mate in four');
  assert.ok(levelOf(s).puzzles.includes(g.puzzle), 'one of the level the series deals him');
  const w = run(s, 'win', { id: 'xiangqi', stars: 3, puzzle: t.deal.puzzle });
  assert.equal(w.result.ok, true, JSON.stringify(w.result));
  assert.deepEqual(w.state.puzzles_won, { xiangqi: { [t.deal.puzzle]: 1 } });
  const again = canjuDeal(world, w.state, DAILY, NOW).puzzle;
  assert.notEqual(again, t.deal.puzzle, 'the one he solved is not dealt again');
  assert.ok(w.state.series.xiangqi.seen.includes(levelOf(s).id), 'its level is played (rules/series.mjs seriesWon)');
  assert.ok(levelOf(w.state).puzzles.includes(again), 'the next deal is one of the level the series deals him now');
});

test('a win whose page named no puzzle counts the one the rules dealt', () => {
  const s = atZhishi('foundation', 0), dealt = dealtBy(s).deal.puzzle;
  const w = run(s, 'win', { id: 'xiangqi', stars: 3 });
  assert.equal(w.result.ok, true, JSON.stringify(w.result));
  assert.deepEqual(w.state.puzzles_won, { xiangqi: { [dealt]: 1 } });
});

// The 图谱 lights a pattern once a board of it is won (Hanli 2026-12-13, the review of 象棋 § 6 (3)): the `tupu` verb, the 游戏厅's one
// read, says which — off puzzles_won, in the ladder's order (rules/canju.mjs canjuMatesWon; tupu-page.js wonEntries asks it). Through
// the page's door, on a scratch data folder: it writes nothing, and a missing save stays missing.
test('a won board lights its pattern: the tupu verb names the patterns won, in the ladder\'s order, and writes nothing', () => {
  const s = atZhishi('foundation', 0), dealt = dealtBy(s).deal.puzzle;
  const w = run(s, 'win', { id: 'xiangqi', stars: 3, puzzle: dealt }).state;
  const won = { ...w, puzzles_won: { xiangqi: { ...w.puzzles_won.xiangqi, qixing: 1 } } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lj-tupu-'));
  const tupu = () => JSON.parse(execFileSync(process.execPath, [new URL('../scripts/rules.mjs', import.meta.url).pathname, 'tupu'], {
    env: { ...process.env, LINGJING_DATA: dir, LINGJING_SAVE: '', LINGJING_CLOUD: '0' }, encoding: 'utf8' }).trim().split('\n').pop());
  const files = () => fs.readdirSync(dir, { recursive: true }).sort().map((f) => [f, fs.statSync(path.join(dir, f)).mtimeMs]);
  assert.deepEqual(tupu(), { ok: true, canju_mates: [], lingtian_open: false, sealsAllowed: false }, 'no save: none won');
  assert.deepEqual(files(), [], 'and none made');
  fs.writeFileSync(path.join(dir, 'state.json'), JSON.stringify(won));
  const before = files();
  const order = (ks) => ks.sort((a, b) => SERIES.order.indexOf(a) - SERIES.order.indexOf(b));
  assert.deepEqual(tupu(), { ok: true, canju_mates: order([...new Set([byId[dealt].mate, 'shouhe'])]), lingtian_open: true, sealsAllowed: true }); // this save is played far past wm-yaoyuan: the 图谱 offers 灵田
  assert.deepEqual(files(), before, 'a read: nothing written');
  fs.rmSync(dir, { recursive: true, force: true });
});
