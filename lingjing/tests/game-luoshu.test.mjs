import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meta, newGame, html, act, tick, allSquares, isMagic, steadyNow, DEEP, RING, MIDDLE, LIGHT_STEP } from '../scripts/games/luoshu.js';
import { bot } from '../scripts/games/bots/luoshu.js';
import { playOnce } from '../tools/board-bots.mjs';
import { parOf } from '../scripts/games/kit/incense.js';
import { loadContent } from '../scripts/content.mjs';

const content = loadContent();
const taskOf = (id) => content.tasks.tasks.find((t) => t.id === id);

function deepFreeze(o) {
  if (o && typeof o === 'object') { Object.values(o).forEach(deepFreeze); Object.freeze(o); }
  return o;
}

// Any magic square consistent with the givens.
function solve(state) {
  return allSquares().find((sq) => state.givens.every((i) => sq[i] === state.cells[i]));
}

function play(state, sq) {
  let s = state, won = false;
  for (let i = 0; i < 9; i++) {
    if (s.cells[i]) continue;
    ({ state: s } = act(s, { g: 'pick', n: String(sq[i]) }));
    ({ state: s, won } = act(s, { g: 'cell', i: String(i) }));
  }
  return { state: s, won };
}

test('meta shape', () => {
  assert.equal(meta.id, 'luoshu');
  assert.ok(meta.name.zh && meta.name.en && meta.how.zh && meta.how.en);
});

test('deal is deterministic from seed and JSON-serializable', () => {
  assert.deepEqual(newGame('abc', 2), newGame('abc', 2));
  const s = newGame('abc', 1);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  const seeds = new Set(Array.from({ length: 20 }, (_, k) => JSON.stringify(newGame(`s${k}`).cells)));
  assert.ok(seeds.size > 1, 'different seeds deal different boards');
});

test('givens by the deal (four when it names none), each deal solvable', () => {
  for (const n of [4, 3, 2, 0]) {
    for (let k = 0; k < 30; k++) {
      const s = newGame(`seed${k}`, 1, n === 4 ? {} : { givens: n });
      assert.equal(s.givens.length, n);
      assert.equal(s.cells.filter(Boolean).length, n);
      assert.ok(solve(s), 'at least one solution');
    }
  }
});

test('solver-driven play-through wins', () => {
  for (const givens of [4, 3, 2]) {
    const s0 = newGame('play', 1, { givens });
    const { state, won } = play(s0, solve(s0));
    assert.equal(won, true);
    assert.equal(state.won, true);
    assert.ok(isMagic(state.cells));
    const after = act(state, { g: 'cell', i: '0' });
    assert.equal(after.state, state, 'no-op after win');
    assert.equal(after.won, false);
    assert.match(html(state, 'zh'), /封印已破/);
    assert.match(html(state, 'en'), /The seal gives way/);
    assert.doesNotMatch(html(state), /data-g="pick"/);
  }
});

test('wrong full grid is not won', () => {
  const s0 = newGame('wrong', 1);
  const sq = solve(s0);
  const free = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !s0.givens.includes(i));
  const bad = sq.slice();
  [bad[free[0]], bad[free[1]]] = [bad[free[1]], bad[free[0]]];
  assert.ok(!isMagic(bad));
  const { state, won } = play(s0, bad);
  assert.equal(won, false);
  assert.equal(state.won, false);
  assert.ok(state.cells.every(Boolean), 'grid is full');
});

test('given cells cannot be changed; illegal acts return same state', () => {
  const s0 = newGame('lock', 1);
  const g = s0.givens[0];
  const r = act(s0, { g: 'cell', i: String(g) });
  assert.equal(r.state, s0);
  assert.equal(r.won, false);
  const picked = act(s0, { g: 'pick', n: String(s0.cells[g]) });
  assert.equal(picked.state, s0, 'cannot pick a used number');
  assert.equal(act(s0, { g: 'nope' }).state, s0);
  const empty = s0.cells.indexOf(0);
  const asked = act(s0, { g: 'cell', i: String(empty) }).state;
  assert.equal(asked.cells[empty], 0, 'no pick → no place');
});

test('no dead tap: an empty cell tapped with no number picked asks for one, every time (play-human 10-16)', () => {
  const s0 = newGame('ask', 1);
  const empty = s0.cells.indexOf(0);
  const once = act(s0, { g: 'cell', i: String(empty) }).state;
  assert.notEqual(html(once, 'zh'), html(s0, 'zh'), 'the first tap shows');
  assert.match(html(once, 'zh'), /先在下面选一个数/);
  const twice = act(once, { g: 'cell', i: String(empty) }).state;
  assert.notEqual(html(twice, 'zh'), html(once, 'zh'), 'and the second');
  const n = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((x) => !s0.cells.includes(x));
  const picked = act(twice, { g: 'pick', n: String(n) }).state;
  assert.doesNotMatch(html(picked, 'zh'), /is-ask/, 'a pick ends the ask');
});

test('placed cell clears on tap', () => {
  const s0 = newGame('clear', 1);
  const empty = s0.cells.indexOf(0);
  const n = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((x) => !s0.cells.includes(x));
  let { state } = act(s0, { g: 'pick', n: String(n) });
  assert.equal(state.pick, n);
  ({ state } = act(state, { g: 'cell', i: String(empty) }));
  assert.equal(state.cells[empty], n);
  ({ state } = act(state, { g: 'cell', i: String(empty) }));
  assert.equal(state.cells[empty], 0);
});

test('html has data-g buttons', () => {
  const s = newGame('html', 2);
  const out = html(s, 'zh');
  assert.equal((out.match(/<button[^>]*data-g="cell"/g) || []).length, 9);
  assert.equal((out.match(/<button[^>]*data-g="pick"/g) || []).length, 9);
  assert.match(html(s, 'en'), /data-g="pick" data-n="5"/);
});

test('act never mutates input', () => {
  const s0 = deepFreeze(newGame('frozen', 3));
  const snap = JSON.stringify(s0);
  const sq = solve(s0);
  const i = s0.cells.indexOf(0);
  const a = act(s0, { g: 'pick', n: String(sq[i]) });
  deepFreeze(a.state);
  const b = act(a.state, { g: 'cell', i: String(i) });
  deepFreeze(b.state);
  act(b.state, { g: 'cell', i: String(i) });
  assert.equal(JSON.stringify(s0), snap);
  const { won } = play(s0, sq);
  assert.equal(won, true);
  assert.equal(JSON.stringify(s0), snap);
});

test('a task\'s deal keeps numbers open: 二试 never pre-places 二 and 四 (「二四为肩」 is his to set), still solvable', () => {
  for (let k = 0; k < 60; k++) {
    const s = newGame(`gate${k}`, 1, { open: [2, 4] });
    assert.equal(s.givens.length, 4);
    for (const i of s.givens) assert.ok(![2, 4].includes(s.cells[i]), `seed gate${k}: ${s.cells}`);
    assert.equal(play(s, solve(s)).won, true);
  }
});

test('二试\'s board words are its own, not the 秘境 seal\'s; the task deals 二 and 四 open', async () => {
  const { loadContent } = await import('../scripts/content.mjs');
  const t = loadContent().tasks.tasks.find((x) => x.id === 'gate-luoshu');
  assert.deepEqual(t.deal.open, [2, 4]);
  assert.equal(t.deal.incense, true, '一炷香');
  assert.ok(t.how.zh && t.how.en && !t.how.zh.includes('封印'), t.how.zh);
});

test('a won board says its task\'s own line (done_line), not the 秘境 seal\'s 「封印已破」 — 困阵\'s eye goes down', async () => {
  const s = newGame('kz', 1, { solved: '阵眼按下去了。<光>' });
  const won = play(s, solve(s)).state;
  assert.match(html(won, 'zh'), /阵眼按下去了。&lt;光&gt;/);
  assert.doesNotMatch(html(won, 'zh'), /封印已破/);
  assert.match(html(play(newGame('kz'), solve(newGame('kz'))).state, 'zh'), /封印已破/, 'the 秘境\'s own seal keeps its word');
  const { loadContent } = await import('../scripts/content.mjs');
  const kz = loadContent().tasks.tasks.find((x) => x.id === 'mijing-zhenyan');
  assert.ok(kz.how?.zh && !kz.how.zh.includes('封印'), 'its board words are the binding\'s');
});

/* ── 洛书 is in the book's line twice and nowhere else (Hanli 2026-12-12: 「都同意, 按你建议做」; doc/design.md § Levels never
   repeat · 洛书 is no series): every place a board of game `luoshu` could be dealt from, read off the loaded content. ── */
const LUOSHU_BOARDS = ['gate-luoshu', 'shuidi-jiugong']; // 二试 (00-luoshu) · 水底九宫锁 (01-deep)
function luoshuPlaces(content) {
  const tasks = content.tasks.tasks.filter((t) => t.game === 'luoshu').map((t) => t.id);
  const places = tasks.map((id) => `task ${id}`);
  if (content.games.series?.luoshu) places.push('series.luoshu');
  for (const r of content.games.games) if (r.id === 'luoshu' && !tasks.includes(r.task)) places.push(`games.json row → ${r.task}`);
  for (const h of content.happenings?.happenings ?? []) for (const d of h.deals ?? []) if (tasks.includes(d.task)) places.push(`happening ${h.id}`);
  for (const [id, g] of Object.entries(content.tale?.games ?? {})) if (g.page === 'luoshu') places.push(`tale ${id}`);
  for (const r of content.levels?.levels ?? []) if (r.game === 'luoshu' && !tasks.includes(r.story?.task)) places.push(`levels ${r.id}`);
  return places.sort();
}
test('洛书 appears only at its story boards: 二试 and the 水底 lock — one more place fails this', async () => {
  const { loadContent } = await import('../scripts/content.mjs');
  const content = loadContent();
  const want = LUOSHU_BOARDS.map((id) => `task ${id}`).sort();
  assert.deepEqual(luoshuPlaces(content), want);
  for (const id of LUOSHU_BOARDS) assert.ok(content.levels.levels.some((r) => r.game === 'luoshu' && r.story?.task === id && !r.story.cut), `${id} is a story cell`);
  const { readFileSync } = await import('node:fs');
  const qiyu = JSON.stringify(JSON.parse(readFileSync(new URL('../worlds/jiuding/qiyu.json', import.meta.url), 'utf8')));
  assert.doesNotMatch(qiyu, /luoshu/, 'no 奇遇 deals it');
  // a third place, each way one could come back, is caught
  const seeded = [
    (c) => { c.happenings.happenings[0].deals.push({ task: 'gate-luoshu' }); },
    (c) => { c.tasks.tasks.push({ id: 'luoshu', kind: 'board', game: 'luoshu', period: 'day', hosted: true }); },
    (c) => { c.games.series.luoshu = { score: 'blanks', levels: [] }; },
    (c) => { c.tale.games.luoshu = { page: 'luoshu', retired: true }; },
  ];
  for (const seed of seeded) {
    const c = loadContent();
    seed(c);
    assert.notDeepEqual(luoshuPlaces(c), want, String(seed));
  }
});

/* ── 二试 as the book plays it (三:127–137; Hanli 2026-12-12; tasks/world.json gate-luoshu) ── */
const GATE = taskOf('gate-luoshu').deal;

test('二试\'s 一炷香: the stones set or lifted burn it; out unwon, only 重来 plays on, and 重来 lights it again', () => {
  const s0 = newGame('incense', 1, GATE);
  assert.equal(s0.par, parOf(5), 'five cells to set: parOf(5)');
  assert.match(html(s0, 'zh'), new RegExp(`一炷香 · 还剩 ${s0.par} 步`));
  // swap two stones back and forth, as the ones who cried did (三:129), until it is out
  const i = s0.cells.indexOf(0), n = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((x) => !s0.cells.includes(x));
  let s = s0;
  for (let k = 0; k < 40 && !s.out; k++) s = s.cells[i] ? act(s, { g: 'cell', i }).state : act(act(s, { g: 'pick', n }).state, { g: 'cell', i }).state;
  assert.equal(s.out, true);
  assert.equal(s.moves, s.par);
  assert.match(html(s, 'zh'), /香灭了。重来一局。/);
  assert.doesNotMatch(html(s, 'zh'), /data-g="pick"/, 'no stone to take while it is out');
  assert.equal(act(s, { g: 'pick', n: 1 }).state, s, 'out: nothing but 重来');
  assert.equal(meta.restart(s), true);
  const again = act(s, { g: 'restart' }).state;
  assert.equal(again.out, undefined);
  assert.equal(again.moves, 0);
  assert.deepEqual(again.cells, s0.cells, 'the same deal again');
  assert.equal(meta.restart(s0), false, 'nothing to start over before a stone is set');
});

test('二试\'s lines come as the incense burns: the steward\'s rule, then 石蛋\'s 「吞了，就不算错」', () => {
  const s0 = newGame('say', 1, GATE);
  assert.match(html(s0, 'zh'), /都要一样。一炷香。/);
  assert.doesNotMatch(html(s0, 'zh'), /吞了，就不算错/);
  const later = { ...s0, moves: Math.ceil(s0.par * 0.3) };
  assert.match(html(later, 'zh'), /吞了，就不算错/);
  assert.match(html(later, 'en'), /doesn't count as wrong/);
});

test('葛六\'s fingers: copying them passes at once, graded `copied`; 00-luoshu forks on the grade, `copied` setting the mark ma-gezi, and goes on by `copied`', () => {
  const s0 = newGame('decoy', 1, GATE);
  assert.match(html(s0, 'zh'), /葛六的手指头还在比划/);
  assert.match(html(s0, 'zh'), /data-g="copy"/);
  const { state, won } = act(s0, { g: 'copy' });
  assert.equal(won, true);
  assert.equal(state.grade, 'copied');
  assert.ok(isMagic(state.cells));
  assert.match(html(state, 'zh'), /照着葛六的指头，摆完了。/);
  assert.equal(act(newGame('plain'), { g: 'copy' }).state.won, false, 'no decoy, nothing to copy');
  // a square set by his own hand is graded `own`: the book's way on
  const own = play(s0, solve(s0)).state;
  assert.equal(own.won, true);
  assert.equal(own.grade, 'own');
  assert.deepEqual(Object.keys(taskOf('gate-luoshu').marks), ['own', 'copied'], 'the book\'s way first');
  const exits = content.chapters['00-prologue'].scenes['00-luoshu'].exits;
  const pass = exits.find((e) => e.id === 'pass'), copied = exits.find((e) => e.id === 'copied');
  assert.deepEqual(pass.needs.grade, ['own']);
  assert.deepEqual(copied.needs.grade, ['copied']);
  assert.equal(copied.mark, 'ma-gezi', 'the debt kept for a later echo');
  assert.equal(copied.next, pass.next, 'the story goes on to the same place');
  assert.ok(pass.story.zh.startsWith('墙头上，葛六的手指头还在比划'), 'his own square opens on his eyes moved off the fingers');
  assert.deepEqual(copied.ledger.map((l) => [l.who, l.kind]), [['masan', '恩']], 'the 恩仇簿 keeps the square owed to the 马家');
});

test('the 二试 bot passes before the incense burns out', () => {
  for (let k = 0; k < 20; k++) {
    const r = playOnce({ meta, newGame, act, html }, bot, { seed: `gate-bot-${k}`, deal: GATE });
    assert.ok(r.won, `seed ${k}`);
    assert.equal(r.grade, 'own', 'it set the square itself');
  }
  let s = newGame('gate-count', 1, GATE);
  for (let a = bot(s); a; a = bot(s)) s = act(s, a).state;
  assert.ok(s.won && !s.out && s.moves < s.par, `${s.moves} of ${s.par}`);
});

/* ── 水底九宫锁 (古九, 九:467–487; tasks/world.json shuidi-jiugong) ── */
const DEEP_DEAL = taskOf('shuidi-jiugong').deal;
/* The eight round the middle set by their dots, the five in hand. */
function eightSet(seed = 'deep') {
  let s = newGame(seed, 1, DEEP_DEAL);
  const sol = allSquares()[0];
  for (const i of [0, 1, 2, 3, 5, 6, 7, 8]) s = act(act(s, { g: 'pick', n: sol[i] }).state, { g: 'cell', i }).state;
  return act(s, { g: 'pick', n: 5 }).state;
}
const holdUntilSteady = (s) => { s = act(s, { g: 'hold' }).state; for (let ms = 0; ms < 20000 && !steadyNow(s); ms += 50) s = tick(s, 50); return act(s, { g: 'release' }).state; };

test('水底: in the dark — dots, never numerals, no sums; nothing given; the breath and the heart drawn as bars', () => {
  const s = newGame('dark', 1, DEEP_DEAL);
  assert.deepEqual(s.givens, []);
  assert.ok(s.live && s.breath === s.deep.breath && s.breath >= 60000, 'one held breath, by the clock');
  const out = html(s, 'zh');
  assert.match(out, /g-luoshu-pips/);
  assert.doesNotMatch(out, /g-luoshu-sum/, 'no sums under the river');
  assert.doesNotMatch(out.replace(/aria-label="\d"/g, '').replace(/data-n="\d"/g, '').replace(/data-i="\d"/g, '').replace(/style="[^"]*"/g, ''), />\d</, 'no numeral on a stone');
  assert.match(out, /一口气/);
  assert.match(out, /data-g-hold/);
});

test('水底: a bot cannot press the five in while the heart is unsteady — the slab pushes it back and the heart jumps — and can once steady', () => {
  const s = eightSet();
  assert.ok(!steadyNow(s), 'the heart is up after eight stones');
  const pushed = act(s, { g: 'cell', i: MIDDLE }).state;
  assert.equal(pushed.cells[MIDDLE], 0, 'pushed back');
  assert.equal(pushed.pick, 5, 'the stone still in his hand');
  assert.equal(pushed.pushes, 1);
  assert.ok(pushed.luan > s.luan, 'and the heart jumps');
  assert.match(html(pushed, 'zh'), /顶回来了/);
  // pressed again at once: pushed back again
  assert.equal(act(pushed, { g: 'cell', i: MIDDLE }).state.cells[MIDDLE], 0);
  // held, the heart slows; steady, the five goes in, and nothing can be done while the ring lights
  const steady = holdUntilSteady(pushed);
  assert.ok(steadyNow(steady) && !steady.holding);
  const set = act(steady, { g: 'cell', i: MIDDLE }).state;
  assert.equal(set.cells[MIDDLE], 5);
  assert.equal(set.lit, 0, 'the ring begins');
  assert.equal(set.won, false, 'not won until it has lit');
  assert.equal(act(set, { g: 'cell', i: 0 }).state, set, 'the slab is his no more');
});

test('水底: the middle is the ninth — before the eight are set, it waits for them, and the heart is not asked', () => {
  let s = act(newGame('early', 1, DEEP_DEAL), { g: 'pick', n: 5 }).state;
  s = holdUntilSteady(s);
  const t = act(s, { g: 'cell', i: MIDDLE }).state;
  assert.equal(t.cells[MIDDLE], 0);
  assert.equal(t.pushes, 0, 'not pushed back: waited on');
  assert.equal(t.last, 1);
});

test('水底: set, the nine light from the middle out, a ring, then it is won', () => {
  let s = act(holdUntilSteady(eightSet('ring')), { g: 'cell', i: MIDDLE }).state;
  const order = [];
  while (!s.won) {
    s = tick(s, 20);
    const lit = [...html(s, 'zh').matchAll(/data-i="(\d)"/g)].map((m) => Number(m[1])).filter((i) => new RegExp(`is-lit[^>]*data-i="${i}"`).test(html(s, 'zh')));
    for (const i of lit) if (!order.includes(i)) order.push(i);
  }
  assert.deepEqual(order, RING, 'the middle first, then one by one round it');
  assert.equal(RING[0], MIDDLE);
  assert.ok(s.lit >= LIGHT_STEP * RING.length);
});

test('水底: the breath runs out unwon — only 重来, and 重来 gives the breath and the heart back', () => {
  let s = newGame('choke', 1, DEEP_DEAL);
  for (let ms = 0; ms < 200000 && !s.out; ms += 100) s = tick(s, 100);
  assert.equal(s.out, true);
  assert.equal(s.live, false);
  assert.match(html(s, 'zh'), /这一口气，用完了/);
  assert.equal(act(s, { g: 'pick', n: 1 }).state, s);
  const again = act(s, { g: 'restart' }).state;
  assert.ok(again.live && !again.out && again.breath === s.deep.breath && again.luan === DEEP.luan);
});

test('水底: the bot wins it — the eight, the five pushed back once, a held breath, the five set — well inside the breath', () => {
  for (let k = 0; k < 10; k++) {
    const r = playOnce({ meta, newGame, act, html, tick }, bot, { seed: `deep-bot-${k}`, deal: DEEP_DEAL });
    assert.ok(r.won, `seed ${k}`);
    assert.ok(r.ms < DEEP_DEAL.deep.breath * 1000, `${r.ms} ms`);
  }
});

/* ── 二试 in the story: the grade the board sends forks 00-luoshu (tests/prologue.mjs walks there) ── */
test('二试 in the story: copied, `copied` is the way on — the mark ma-gezi and a 恩 to the 马家 kept; his own square, `pass` and neither', async () => {
  const { TO_HALL, walk } = await import('./prologue.mjs');
  const { newState } = await import('../scripts/state.mjs');
  const { VERBS } = await import('../scripts/rules.mjs');
  const NOW = new Date('2026-09-28T12:00:00'), ctx = { now: NOW, quests: [] };
  const at = walk(newState(content, 'zh', NOW), TO_HALL.slice(0, TO_HALL.findIndex(([v, a]) => v === 'win' && a.id === 'gate-luoshu')), content, NOW);
  assert.equal(at.scene, '00-luoshu');
  const played = (grade) => {
    const won = VERBS.win(at, content, ctx, { id: 'gate-luoshu', grade }).state;
    return VERBS.task(won, content, ctx, { action: 'done', id: 'gate-luoshu' }).state;
  };
  const copied = played('copied');
  assert.equal(VERBS.resolve(copied, content, ctx, { exit: 'pass' }).result.ok, false, 'copied: not the book\'s way');
  const on = VERBS.resolve(copied, content, ctx, { exit: 'copied' });
  assert.equal(on.result.ok, true);
  assert.ok(on.state.marks.includes('ma-gezi'), 'the debt, for a later echo');
  const before = (at.ledger ?? []).length;
  assert.deepEqual(on.state.ledger.slice(before).map((e) => [e.who, e.kind]), [['masan', '恩']], 'one line more in the 恩仇簿');
  const own = played('own');
  assert.equal(VERBS.resolve(own, content, ctx, { exit: 'copied' }).result.ok, false);
  const pass = VERBS.resolve(own, content, ctx, { exit: 'pass' });
  assert.equal(pass.result.ok, true);
  assert.ok(!(pass.state.marks ?? []).includes('ma-gezi') && (pass.state.ledger ?? []).length === before, 'his own square owes nobody');
  assert.equal(pass.state.scene, on.state.scene);
});

test('only 水底 runs in time: the shell gives it a pause and a count-in, 二试 and a plain square none', async () => {
  const { timedOf } = await import('../scripts/games/shell.js');
  const mod = { meta, tick };
  assert.equal(timedOf(mod, DEEP_DEAL), true, 'the deal a host mounts');
  assert.equal(timedOf(mod, newGame('t', 1, DEEP_DEAL)), true, 'its state, as the story page asks');
  assert.equal(timedOf(mod, GATE), false, '二试: the incense is moves');
  assert.equal(timedOf(mod, newGame('t', 1, GATE)), false);
  assert.equal(timedOf(mod, {}), false);
});

/* One telling, not two (review 2026-12-12): 水底's board plays before the seal exit's riddle and passage, so it never says
   what that passage says — its lines are cues; the stone going in, the ring and the cold breaking are the passage's alone. */
test('水底: the board says nothing the seal passage after it tells — cues, and a done line that tells neither ring nor cold', () => {
  const t = content.tasks.tasks.find((x) => x.id === 'shuidi-jiugong');
  const seal = content.chapters['01-ji'].scenes['01-deep'].exits.find((e) => e.id === 'seal');
  const told = (lang) => `${seal.story[lang]}${content.chapters['01-ji'].scenes['01-cauldron'].story[lang]}`;
  // a line's words, its stops dropped: no run of them stands in the passage (six characters, or five words, in a row)
  const runs = (s, lang) => { const w = lang === 'zh' ? [...s.replace(/[。，、！？「」…\s]/g, '')] : s.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);
    const n = lang === 'zh' ? 6 : 5, j = lang === 'zh' ? '' : ' ';
    return w.length < n ? [] : w.slice(0, w.length - n + 1).map((_, i) => w.slice(i, i + n).join(j)); };
  const { start, hold, ...cues } = t.deal.deep.say; // start echoes the scene's own passage, told before the board; hold is a button
  for (const [k, line] of Object.entries({ ...cues, done: t.done_line })) for (const lang of ['zh', 'en']) {
    const passage = lang === 'zh' ? told(lang) : told(lang).toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ');
    for (const r of runs(line[lang], lang)) assert.ok(!passage.includes(r), `${k} (${lang}) says the passage's own 「${r}」`);
  }
  assert.doesNotMatch(t.done_line.zh, /圈|冷|亮/);
});
