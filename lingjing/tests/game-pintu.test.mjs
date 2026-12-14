// 拼图 (games/pintu.js) — the jigsaw in 七巧's place (Hanli 2026-10-27: 「七巧板的游戏删了吧, 换成别的. 感觉想给3岁小孩玩的」):
// every deal can be made whole, the first meeting is two trades, the ladder climbs one new thing a phase (review § 5 一期,
// 2026-12-12: 一炷香, the picture put away, 6×6 — Hanli 「越往后, 花样越多, 难度越高」), the picture is the place's own or the
// errand's thing (games.json pintu `pics`), and 七巧 is gone from play with no save left holding a board it cannot win.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { meta, newGame, act, tick, html, sounds, least, fewestOf, shapeOf, picsOf, windowOf, PICS, ensureCss, piecesOf, pinsOf, clothColour } from '../scripts/games/pintu.js';
import { coversOf, heldOf, mended } from '../scripts/games/pintu-mend.js';
import { bot } from '../scripts/games/bots/pintu.js';
import { parOf, starsFor } from '../scripts/games/kit/incense.js';
import { loadContent } from '../scripts/content.mjs';
import { everyJuan } from './prologue.mjs';
import { fitWorld, newState, phaseScale } from '../scripts/state.mjs';
import { look, tale } from '../scripts/rules.mjs';
import { allPlaces } from '../scripts/rules/world.mjs';
import { playTo, toldUpTo } from '../scripts/rules/progress.mjs';
import { storyCellOf } from '../scripts/story-cell.mjs';
import { scenePhase, teachingBoards } from '../scripts/rules/series.mjs';
import { placeArtOf } from '../scripts/placeart.js';
import { boardFiles, tableArt } from '../tools/phone-board.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const out = (s) => s.tiles.filter((t, i) => t.id !== i).length;
const turned = (s) => s.tiles.filter((t) => t.r).length;
const content = loadContent();
const SERIES = content.games.series.pintu, LADDER = SERIES.levels;
const knob = (l) => Object.fromEntries(SERIES.knob.filter((k) => l[k] != null).map((k) => [k, l[k]]));
const PHASES = phaseScale(content).map((p) => p.id);
const phaseOf = (l) => PHASES.indexOf(l.grade);

/* Play a board out the way 问询 points (a lit piece to its square, else a lit turn, else — 锔 — a lit point to nail or a nail to
   take back): the hint never strands him. */
function playOut(s0) {
  let s = s0, steps = 0;
  while (!s.won && steps < 400) {
    s = act(act(s, { g: 'hint' }).state, { g: 'hint' }).state; // the first ? is the rule; then a lit piece, picked
    const h = s.hint;
    assert.ok(h, 'a lit next piece');
    s = h.put != null || h.take != null ? act(s, { g: 'nail', p: h.put ?? h.take }).state
      : h.turn != null ? act(s, { g: 'turn' }).state : act(s, { g: 'tile', i: h.to }).state;
    steps += 1;
  }
  return { s, steps };
}

test('the module: its name, what it sounds, the shell\'s ? and ↺', () => {
  assert.equal(meta.id, 'pintu');
  assert.ok(meta.how.zh && meta.how.en);
  assert.deepEqual(meta.sounds, ['pick', 'move', 'turn', 'nope']);
  const s = newGame('m', 1);
  assert.equal(meta.ask(s), 'hint');
  assert.equal(meta.restart(s), false, 'a fresh deal has nothing to undo');
  assert.equal(s.n, 3, 'no level of its own: 3×3, every piece out');
  assert.equal(out(s), 9);
});

test('the first meeting is easy for anyone: 3×3, four pieces out in two traded pairs, none turned, no incense — two moves whole', () => {
  const first = LADDER.find((l) => l.id === 'pintu-r0');
  assert.equal(first.grade, 'qi-zero');
  for (let k = 0; k < 40; k++) {
    const s = newGame(`first-${k}`, 1, knob(first));
    assert.equal(s.n, 3);
    assert.equal(out(s), 4, 'two pairs traded');
    assert.equal(turned(s), 0);
    assert.equal(s.turns, false, 'no turning at a first meeting');
    assert.equal(s.par, undefined, 'no incense at a first meeting');
    assert.equal(least(s), 2);
  }
});

test('every level: each deal asks the same fewest moves whatever its seed, its pieces as the level says; a par of parOf(fewest) past 练气零层; a Chinese name', () => {
  for (const l of LADDER) {
    assert.match(l.name?.zh ?? '', /[一-鿿]/, `${l.id}: a Chinese name`);
    assert.ok(l.name?.en, `${l.id}: an English name`);
    assert.equal(l.par, l.grade === 'qi-zero' ? undefined : parOf(fewestOf(l)), `${l.id}: par`);
    for (let k = 0; k < 30; k++) {
      const s = newGame(`lvl-${l.id}-${k}`, 1, knob(l));
      assert.equal(s.n, l.n, l.id);
      assert.equal(least(s), fewestOf(l), `${l.id} seed ${k}: the fewest moves`);
      assert.equal(out(s), l.swaps === 'all' ? l.n * l.n - pinsOf(shapeOf(l)).length : 2 * l.swaps, `${l.id}: pieces out`);
      assert.equal(turned(s), l.turned ?? 0, `${l.id}: pieces turned`);
      assert.equal(s.par, l.par, `${l.id}: its incense`);
      assert.equal(s.peek, l.peek ? l.peek * 1000 : undefined, `${l.id}: its look`);
      if (l.nails) assert.equal(coversOf(s.mend)[0].length, l.nails, `${l.id} seed ${k}: its nails are the fewest that hold every crack`);
    }
    assert.equal(l.score, piecesOf(l), `${l.id}: its score is piecesOf (tools/series-grade.mjs pieces)`);
    assert.deepEqual(newGame('same', 1, knob(l)).tiles, newGame('same', 1, knob(l)).tiles, `${l.id}: the same seed deals the same`);
  }
  assert.notDeepEqual(newGame('a', 1, knob(LADDER.at(-1))).tiles, newGame('b', 1, knob(LADDER.at(-1))).tiles);
  assert.deepEqual(shapeOf({ n: 9 }), shapeOf({}), 'a grid off the ladder: the plain 3×3');
});

test('the ladder: from 练气零层 to 筑基大成 each phase holds at least two levels of its own, and each rung brings one new thing first', () => {
  for (const ph of PHASES.slice(0, 7)) assert.ok(LADDER.filter((l) => l.grade === ph).length >= 2, `${ph}: two levels or more`);
  // Where each new thing is first met (review § 5 一期; Hanli 12-06 「确保玩家筑基中, 不至于抽到练气初的游戏」; 12-13 「拼图那几个也按
  // 你建议」): the incense and the cloth of colours (五色碎布) at 小成, a picture in 4×4 at 中成, turned pieces at 大成, 5×5 at 筑基小成,
  // the picture put away at 筑基中成, 6×6 and 锔 at 筑基大成. The cloth's 16 squares are no picture: its four pinned corners stand for
  // it and only ten squares lie out (piecesOf), so 中成's 「十六块」 is still the first picture in sixteen.
  const first = (has) => Math.min(...LADDER.filter(has).map(phaseOf));
  assert.deepEqual([
    first((l) => l.par), first((l) => l.hue), first((l) => l.n >= 4 && !l.hue), first((l) => l.turned), first((l) => l.n >= 5), first((l) => l.peek),
    first((l) => l.n >= 6), first((l) => l.nails),
  ], [1, 1, 2, 3, 4, 5, 6, 6]);
  // each new thing is named on the level that brings it (`new`, the 图谱's 「新」), and that level comes after every level of its
  // phase that does not hold it — a rung brings one new thing, never two
  const things = [['par', (l) => l.par], ['hue', (l) => l.hue], ['4×4', (l) => l.n >= 4 && !l.hue], ['turned', (l) => l.turned], ['5×5', (l) => l.n >= 5],
    ['peek', (l) => l.peek], ['6×6', (l) => l.n >= 6], ['nails', (l) => l.nails]];
  for (const [name, has] of things) {
    const lv = LADDER.filter(has).sort((a, b) => a.score - b.score)[0];
    assert.ok(lv.new?.zh, `${name}: ${lv.id} names it`);
    const before = LADDER.filter((l) => l.score < lv.score);
    for (const [other, also] of things) if (other !== name && also(lv)) assert.ok(before.some(also), `${lv.id} brings ${name} and ${other} at once`);
  }
  for (let p = 0; p < 7; p++) assert.ok(LADDER.some((l) => phaseOf(l) === p && l.new?.zh), `${PHASES[p]}: a level says what is new`);
  // 锔 is the top: its last level asks more than every other
  assert.equal(LADDER.reduce((a, b) => (b.score > a.score ? b : a)).id, 'pintu-ju8');
  // and the pressure climbs: no level of a phase asks less than every level of the phase below
  for (let p = 1; p < 7; p++) {
    const lo = Math.min(...LADDER.filter((l) => phaseOf(l) === p).map((l) => l.score));
    assert.ok(LADDER.filter((l) => phaseOf(l) === p - 1).every((l) => l.score < lo), `${PHASES[p]} over ${PHASES[p - 1]}`);
  }
});

test('the bot wins every level of the series within its par, in its fewest moves, three stars', () => {
  for (const l of LADDER)
    for (let k = 0; k < 20; k++) {
      let s = newGame(`bot-${l.id}-${k}`, 1, knob(l));
      const fewest = least(s);
      for (let n = 0; n < 2000 && !s.won; n++) {
        const a = bot(s);
        assert.ok(a, `${l.id}: the bot has a move`);
        s = act(s, a).state;
      }
      assert.ok(s.won, `${l.id} seed ${k}: won`);
      assert.equal(s.moves, fewest, `${l.id}: in the fewest`);
      if (l.par) { assert.ok(s.moves <= l.par, `${l.id}: within its par`); assert.equal(s.stars, 3); }
      else assert.equal(s.stars, undefined);
    }
});

test('every deal of every level can be made whole, by the hint alone, in the fewest moves', () => {
  for (const l of LADDER)
    for (let k = 0; k < 6; k++) {
      const s0 = newGame(`solve-${l.id}-${k}`, 1, knob(l));
      const { s, steps } = playOut(s0);
      assert.ok(s.won, `${l.id} seed ${k} whole`);
      assert.ok(steps <= least(s0), `${l.id}: ${steps} lit steps for ${least(s0)}`);
      assert.equal(s.moves, steps);
    }
});

test('一炷香: the incense counts down, goes out at the par, and only 重来 plays on; a win gets stars by its moves', () => {
  const L = LADDER.find((l) => l.id === 'pintu-r1');
  let s = newGame('par', 1, knob(L));
  assert.equal(s.par, L.par);
  assert.match(html(s, 'zh'), new RegExp(`一炷香 · 还剩 ${L.par} 步`));
  // trade the first two squares back and forth: never whole, the incense burns
  for (let n = 0; n < L.par; n++) {
    assert.ok(!s.out, `still lit at ${n}`);
    s = act(act(s, { g: 'tile', i: 0 }).state, { g: 'tile', i: 1 }).state;
  }
  assert.equal(s.moves, L.par);
  assert.equal(s.out, true, 'out at the par');
  assert.equal(s.won, false);
  assert.equal(meta.ask(s), null, 'no 问询 once out');
  assert.equal(act(s, { g: 'tile', i: 2 }).state, s, 'out: a tap does nothing');
  const h = html(s, 'zh');
  assert.match(h, /香灭了/);
  assert.match(h, /data-g="restart"/);
  const again = act(s, { g: 'restart' }).state;
  assert.equal(again.out, undefined);
  assert.equal(again.moves, 0);
  assert.equal(again.par, L.par, 'the same incense again');
  // a win: its stars by its moves (starsFor, the one rule beside 华容道's)
  let w = again;
  while (!w.won) w = act(w, bot(w)).state;
  assert.equal(w.stars, starsFor(w.moves, L.par));
  assert.equal(w.stars, 3);
});

test('问询: the rule is free, a lit move costs one star, and 重来 keeps it; no par stays free', () => {
  const deal = { n: 3, swaps: 2, par: 20 };
  const start = newGame('ask-cost', 1, deal);
  for (const [lang, before, after] of [['zh', '点 ? 看一步，少一颗星', '用过 ?，少一颗星'], ['en', '? shows a move: one star less', '? used: one star less']]) {
    assert.ok(html(start, lang).includes(before));
    const rule = act(start, { g: 'hint' }).state;
    assert.equal(rule.asked, undefined);
    assert.ok(html(rule, lang).includes(before));
    assert.ok(html(rule, lang).includes(lang === 'zh' ? '再点 ? 亮出下一块，少一颗星。' : 'Tap ? again for a next piece, one star less.'), 'the rule tap says the next costs a star');
    const lit = act(rule, { g: 'hint' }).state;
    assert.ok(lit.hint);
    assert.equal(lit.asked, true);
    assert.ok(html(lit, lang).includes(after));
    assert.match(html(lit, lang), /g-pintu-askcost is-paid/);
    const again = act(lit, { g: 'restart' }).state;
    assert.equal(again.asked, true);
    let won = again;
    while (!won.won) won = act(won, bot(won)).state;
    assert.equal(won.stars, 2);
    let free = rule;
    while (!free.won) free = act(free, bot(free)).state;
    assert.equal(free.stars, 3);
    let low = { ...lit, moves: 18 };
    while (!low.won && !low.out) low = act(low, bot(low)).state;
    assert.equal(low.stars, 1);
  }
  let plain = newGame('ask-free', 1, { n: 3, swaps: 2 });
  plain = act(act(plain, { g: 'hint' }).state, { g: 'hint' }).state;
  for (const lang of ['zh', 'en']) assert.doesNotMatch(html(plain, lang), /g-pintu-askcost/);
  while (!plain.won) plain = act(plain, bot(plain)).state;
  assert.equal(plain.stars, undefined);
});

test('过目不忘: the picture beside the board shows for its seconds, counting down, then is put away; whole, it is back; 重来 shows it again', () => {
  const L = LADDER.find((l) => l.peek);
  let s = newGame('peek', 1, knob(L));
  assert.equal(s.live, true, 'the clock runs while it shows');
  assert.match(html(s, 'zh'), new RegExp(`还看 ${L.peek} 秒`));
  s = tick(s, 1500);
  assert.match(html(s, 'zh'), new RegExp(`还看 ${L.peek - 1} 秒`));
  assert.match(html(s, 'zh'), /g-pintu-look"[^>]*><div style="background-image/);
  s = tick(s, L.peek * 1000);
  assert.equal(s.look, 0);
  assert.equal(s.live, false, 'the clock stops once it is put away');
  const gone = html(s, 'zh');
  assert.match(gone, /原图收起了/);
  assert.match(gone, /g-pintu-look is-gone"[^>]*><div style=""/, 'the frame stays, empty');
  assert.equal(tick(s, 1000), s, 'nothing more to count');
  // the board still plays, by the pieces alone
  let w = s;
  while (!w.won) w = act(w, bot(w)).state;
  assert.doesNotMatch(html(w, 'zh'), /is-gone/, 'whole: the picture is back');
  const t = act(act(act(s, { g: 'tile', i: 0 }).state, { g: 'tile', i: 1 }).state, { g: 'restart' }).state;
  assert.equal(t.look, L.peek * 1000);
  assert.equal(t.live, true, '重来 shows it again');
  // a level without a look keeps the picture beside the board
  const plain = newGame('plain', 1, knob(LADDER.find((l) => !l.peek && l.par)));
  assert.equal(plain.live, undefined);
  assert.equal(tick(plain, 5000), plain);
  assert.match(html(plain, 'zh'), /原图/);
});

test('the taps: pick, put back, trade; a turn needs a picked piece; ↺ lays the same deal again', () => {
  let s = newGame('taps', 1, knob(LADDER.find((l) => l.id === 'pintu-r3')));
  const first = s.tiles;
  s = act(s, { g: 'tile', i: 0 }).state;
  assert.equal(s.sel, 0);
  s = act(s, { g: 'tile', i: 0 }).state;
  assert.equal(s.sel, null, 'the same piece again puts it back');
  const r = act(s, { g: 'turn' });
  assert.equal(r.state.refused, true, 'nothing picked: nothing turns');
  assert.deepEqual(sounds(s, r.state), ['nope']);
  s = act(r.state, { g: 'tile', i: 0 }).state;
  const t = act(s, { g: 'tile', i: 1 }).state;
  assert.deepEqual([t.tiles[0], t.tiles[1]], [first[1], first[0]], 'the two traded');
  assert.equal(t.moves, 1);
  assert.deepEqual(sounds(s, t), ['move']);
  const p = act(t, { g: 'tile', i: 2 }).state, q = act(p, { g: 'turn' }).state;
  assert.equal(q.tiles[2].r, (p.tiles[2].r + 1) % 4);
  assert.deepEqual(sounds(p, q), ['turn']);
  assert.equal(meta.restart(q), true);
  const again = act(q, { g: 'restart' }).state;
  assert.deepEqual(again.tiles, first);
  assert.equal(again.moves, 0);
  // the keys: a cursor and a take
  let k = act(newGame('keys', 1), { g: 'cur', dir: 'right' }).state;
  k = act(k, { g: 'cur', dir: 'down' }).state;
  assert.equal(k.cur, 4);
  assert.equal(act(k, { g: 'take' }).state.sel, 4);
});

test('the board draws: a picture cut into its squares, the picture beside it, the turn button only where pieces lie turned', () => {
  const s = newGame('draw', 1, knob(LADDER[0]));
  const h = html(s, 'zh');
  assert.match(h, /class="g-pintu"/);
  assert.equal((h.match(/data-g="tile"/g) ?? []).length, 9);
  assert.match(h, /g-pintu-look/);
  assert.doesNotMatch(h, /data-g="turn"/);
  assert.match(html(newGame('draw', 1, knob(LADDER.find((l) => l.turned))), 'en'), /data-g="turn"/);
  for (const l of LADDER) {
    const g = newGame('words', 1, knob(l));
    assert.doesNotMatch(html(g, 'zh') + html(g, 'en'), /undefined|NaN|\{\w+\}/, l.id);
  }
  const help = html(act(s, { g: 'hint' }).state, 'zh');
  assert.match(help, /点一块，再点另一块/);
});

test('the picture: the deal\'s where it fits the grid (`from` · `most`), picked by the seed, else the built-in list\'s; never a path out of worlds/', () => {
  const zheng = { src: 'worlds/jiuding/art/zheng.webp', a: 1 };
  assert.equal(newGame('p', 1, { pics: [zheng] }).pic.src, zheng.src);
  assert.ok(PICS.some((p) => p.src === newGame('p', 1, { pics: ['../../etc/x.webp'] }).pic.src));
  // past a picture's `most` its tiles twin: the built-in list's instead, and theirs fit too
  const cut4 = { src: 'worlds/jiuding/art/places/fantang.webp', a: 1.5, most: 4 };
  assert.deepEqual(picsOf({ pics: [cut4] }, 4), [cut4]);
  for (const n of [5, 6]) {
    const got = picsOf({ pics: [cut4] }, n);
    assert.ok(got.length && got.every((p) => PICS.includes(p) && !(p.most < n) && !(p.from > n)), `${n}×${n}`);
  }
  // the pale ink map never at 3×3
  for (let k = 0; k < 30; k++) assert.ok(!newGame(`easy-${k}`, 1, knob(LADDER[0])).pic.src.includes('jiuzhou-ink'));
  for (const p of PICS) assert.ok(fs.existsSync(new URL(`../${p.src}`, import.meta.url)), p.src);
  assert.ok(!PICS.some((p) => p.src.includes('chendingshan')), '沉鼎山\'s sky twins at 3×3 (tools/pintu-twins.py)');
});

/* ── The picture table (games.json pintu `pics`, rules/board-pics.mjs): the place's own, the errand's thing ── */
const PICTABLE = content.games.games.find((g) => g.id === 'pintu' && g.pics).pics;
const BACKDROPS = read('../worlds/jiuding/backdrops.json');
const hosts = (p) => [...(p.has?.games ?? []), ...(p.has?.games_pool?.from ?? [])];
const pintuErrands = () => [...content.quests, ...(content.walls?.walls ?? read('../worlds/jiuding/quests/wall.json').walls).flatMap((w) => w.pool ?? w.posts ?? [])]
  .filter((q) => (q.need ?? []).some((n) => n.kind === 'board' && n.task === 'pintu'));

test('the lint: every place board\'s picture is its own place\'s painting (backdrops.json names it), read to 6×6 in its window, or the table says why not', () => {
  const places = allPlaces(content).filter((p) => hosts(p).includes('pintu')).map((p) => p.id);
  assert.equal(places.length, 9);
  for (const id of new Set([...places, ...pintuErrands().map((q) => q.need[0].at)])) {
    const row = PICTABLE.places[id];
    assert.ok(row, `${id}: a row`);
    assert.equal(row.src, `worlds/jiuding/${placeArtOf(BACKDROPS, { at: id }).src}`, `${id}: its own painting`);
    assert.ok(fs.existsSync(new URL(`../${row.src}`, import.meta.url)), row.src);
    if (row.win) assert.deepEqual(windowOf(row), row.win, `${id}: its window lies inside the painting`);
    // the top rung is 6×6: a place short of it names why (tools/pintu-twins.py measures `most` in the window)
    assert.ok(row.most === 6 || (row.most >= 3 && row._why), `${id}: reads to 6×6, or says why not`);
  }
  for (const id of Object.keys(PICTABLE.places)) assert.ok(places.includes(id) || pintuErrands().some((q) => q.need[0].at === id), `${id}: a place 拼图 is met at`);
});

test('the lint: every errand board\'s picture is the thing it names, or its place\'s painting where the table lists that thing as not painted', () => {
  const errands = pintuErrands();
  assert.equal(errands.length, 6, errands.map((q) => q.id).join());
  for (const q of errands) {
    const row = PICTABLE.errands[q.id], words = `${q.title.zh}${q.say.zh}`;
    assert.ok(row, `${q.id}: a row`);
    if (row.src) { assert.ok(words.includes(row.thing), `${q.id}: its picture is the ${row.thing} it names`); continue; }
    assert.equal(row.place, q.need[0].at, `${q.id}: its own place's painting`);
    assert.ok(words.includes(row.lacks), `${q.id}: the thing not painted yet (${row.lacks}) is the one it names`);
  }
  assert.deepEqual(Object.keys(PICTABLE.errands).sort(), errands.map((q) => q.id).sort(), 'no row for an errand that is not one');
});

const T0 = new Date(2026, 9, 20, 9, 0);
// The save's seed pinned: newState seeds it with T0's instant, and a wall-clock T0 is another instant in each time zone (this one
// is T0 where these expectations were made). Which board 藏经阁 offers with no errand hangs on it. tests/day-one-place.test.mjs says why.
const SEED = '2026-10-20T12:00:00.000Z';
let based = null;
const base = () => {
  if (!based) { process.env.LINGJING_STAMINA_LIMIT = '0'; try { based = playTo(content, { ...newState(content, 'zh', T0), seed: SEED }, 'wm-yaban', { now: T0 }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; } }
  return structuredClone(based);
};
const pintuAt = (s) => look(s, content, { now: T0, quests: [] }).tasks.find((x) => x.id === 'pintu');

test('Look deals the table: an errand open where he stands shows its thing (or its place\'s, as listed), a place board its own painting', () => {
  // 柴房's two errands and its own board, 饭堂's two, 藏经阁's wall tag: each dealt as the table says
  const cases = [['wall-20261020-chaifang-menshen', 'chaifang'], ['xu-sun-charm', 'chaifang'], ['wall-20261020-fantang-zaowang', 'fantang'],
    ['guan-fantang-zhengti', 'fantang'], ['wall-20261020-cangjing-chaojing', 'cangjing'], ['xu-waimen-roof', 'cangjing']];
  for (const [qid, at] of cases) {
    const s = { ...base(), place: at, quests: { [qid]: { took: '2026-10-20', have: {} } } };
    const t = pintuAt(s);
    assert.ok(t?.for_errand || t?.hosted, `${qid}: offered at ${at}`);
    const row = PICTABLE.errands[qid.replace(/^wall-\d{8}-/, '')];
    const want = row.src ?? PICTABLE.places[row.place].src;
    assert.deepEqual(t.deal.pics.map((p) => p.src), [want], qid);
    if (!row.src) assert.deepEqual(t.deal.pics[0].win, PICTABLE.places[row.place].win, `${qid}: its place's window`);
    assert.equal(newGame('x', 1, t.deal).pic.src, want, `${qid}: the board cuts it`);
  }
  // with no errand, 藏经阁's own board (its 观里的事 or the drawer's) is its own painting at his grid
  const s = { ...base(), place: 'cangjing' };
  const t = pintuAt(s);
  assert.deepEqual(t.deal.pics.map((p) => p.src), [PICTABLE.places.cangjing.src]);
  assert.equal(t.deal.n, 4, 'his phase deals 4×4 here');
  // the 奇遇's keeps its own pictures; a 秘境 room its 重's backdrop (tests/mijing-deals.test.mjs)
  assert.ok(content.tasks.tasks.find((x) => x.id === 'qiyu-pintu').deal.pics.every((p) => !p.src.includes('/places/')));
});

test('the phone\'s 拼图 carries every picture of the table', () => {
  const have = new Set(boardFiles('pintu'));
  const want = tableArt('pintu');
  assert.ok(want.length >= 7);
  for (const f of want) assert.ok(have.has(f), f);
});

test('no 拼图 errand speaks of 七巧\'s seven pieces (饭堂的蒸屉, 孙二狗的护身符 were 七巧\'s)', () => {
  for (const q of pintuErrands()) {
    const words = JSON.stringify([q.title, q.say, q.done]);
    assert.doesNotMatch(words, /七块|七巧|seven (boards|pieces|scraps)|Seven scraps|tangram/i, q.id);
  }
});

test('the board is cut from the picture\'s window: none, its middle square, as before; `win`, that square; one outside the picture, the middle', () => {
  const style = (pic, n = 3) => html({ ...newGame('w', 1, { pics: [pic] }), tiles: Array.from({ length: n * n }, (_, i) => ({ id: i, r: 0 })) }, 'zh');
  const plain = { src: 'worlds/jiuding/art/places/cangjing.webp', a: 1.5 };
  assert.deepEqual(windowOf(plain), [0.25, 0, 1]);
  assert.deepEqual(windowOf({ a: 0.75 }), [0, 0.125, 0.75]);
  assert.match(style(plain), /background-size:450% 300%;background-position:21\.4286% 0%/, 'the middle square, piece 0');
  const win = { ...plain, win: [0.3, 0, 1] };
  assert.match(style(win), /background-size:450% 300%;background-position:25\.7143% 0%/, 'the window, piece 0');
  const low = { ...plain, win: [0.15, 0.4, 0.6] };
  // 0.6 of the height: the picture is 1.5 / 0.6 × 3 = 7.5 pieces wide, 5 tall; piece 0 sits 0.75 in and 2 down
  assert.match(style(low), /background-size:750% 500%;background-position:11\.5385% 50%/);
  assert.deepEqual(windowOf({ ...plain, win: [1, 0, 0.6] }), [0.25, 0, 1], 'past the right edge: the middle');
  assert.deepEqual(windowOf({ ...plain, win: [0, 0.5, 0.6] }), [0.25, 0, 1], 'past the foot: the middle');
});

test('the board fetches its own stylesheet, once: a page open from before the install still draws it (Hanli 10-27: 「图看不到了」)', () => {
  const fake = (linked) => {
    const kids = [], byId = {};
    return { kids, head: { appendChild: (l) => { kids.push(l); byId[l.id] = l; } }, createElement: () => ({}),
      getElementById: (id) => byId[id] ?? null, querySelector: () => (linked ? {} : null) };
  };
  const bare = fake(false);
  ensureCss(bare); ensureCss(bare);
  assert.equal(bare.kids.length, 1);
  assert.match(bare.kids[0].href, /games\/pintu\.css$/);
  const linked = fake(true);
  ensureCss(linked);
  assert.equal(linked.kids.length, 0, 'a page that links it is left alone');
});

/* ── 七巧 gone from play ── */
const TASKS = read('../worlds/jiuding/tasks/world.json').tasks;

test('七巧 is gone from play: no task, place, errand or new 奇遇 / 传闻 deals it; 拼图 stands where it stood', () => {
  assert.ok(!fs.existsSync(new URL('../scripts/games/qiqiao.js', import.meta.url)), 'the module is deleted');
  assert.ok(!TASKS.some((t) => t.game === 'qiqiao' || t.id === 'qiqiao'));
  const cut = content.games.history.find((g) => g.id === 'qiqiao');
  assert.ok(!content.games.games.some((g) => g.id === 'qiqiao'), 'not among what plays');
  assert.equal(cut.replaced, 'cut', 'the 游戏厅 lists it under 旧版, opening nothing');
  const places = allPlaces(content);
  // Fixed or in a place's daily pool (rules/rotation.mjs): the nine places 七巧 stood, and 藏经阁's pool.
  assert.equal(places.filter((p) => hosts(p).includes('pintu')).length, 9, 'the places 七巧 stood, 藏经阁, 柴房 and 饭堂 (the east wall\'s torn scroll, door god and stove god) — 外门 · 讲堂 · 药园 took 华容道 for it, 2026-10-28 (Hanli: 「拼图也少一点」)');
  for (const p of places) assert.ok(!(p.has?.games ?? []).includes('qiqiao'), p.id);
  for (const q of content.quests) for (const n of q.need ?? []) assert.notEqual(n.task, 'qiqiao', q.id);
  for (const id of ['xu-waimen-roof', 'xu-sun-charm', 'guan-fantang-zhengti']) {
    const q = content.quests.find((x) => x.id === id);
    assert.ok(q, id);
    assert.equal(q.need[0].task, 'pintu', id);
  }
  const pool = read('../worlds/jiuding/qiyu.json');
  const entries = JSON.stringify(pool);
  assert.match(entries, /"task":\s*"qiyu-pintu"/);
  assert.equal(content.tale.games.qiqiao.retired, true);
  assert.equal(content.tale.games.qiqiao.page, 'pintu', 'a tale made before the cut deals 拼图 at its 七巧 step');
  for (const id of ['pintu', 'qiyu-pintu', 'qiyu-qiqiao']) {
    const t = TASKS.find((x) => x.id === id);
    assert.equal(t.game, 'pintu');
    assert.equal(t.climb, undefined, `${id}: no climb of its own — the 拼图 series deals its rung (games.json series.pintu)`);
    for (const p of t.deal?.pics ?? []) assert.ok(fs.existsSync(new URL(`../${p.src}`, import.meta.url)), p.src);
  }
  assert.equal(Math.min(...LADDER.map((l) => l.score)), LADDER.find((l) => l.id === 'pintu-r0').score, 'the easiest is the first meeting');
  assert.deepEqual(TASKS.find((x) => x.id === 'pintu').grant, { table: 'game', units: 2.5, ls: 3 }, '七巧\'s pay, kept (sizes: 修为 since 2026-11-10, 5 at 练气一层; 灵石 since batch 2, 10 then)');
  assert.equal(content.games.games.find((g) => g.id === 'pintu' && !g.replaced).mechanic, '解谜', 'the same kind, so the same share of the layer');
});

test('an old save: a 七巧 offered is let go, a 七巧 done stays on the record', () => {
  const s = newState(content, 'zh', new Date('2026-10-27T12:00:00'));
  const fitted = fitWorld({ ...s, tasks: { ...(s.tasks ?? {}), qiqiao: { status: 'offered' }, 'qiyu-qiqiao': { status: 'offered' } } }, content);
  assert.equal(fitted.tasks.qiqiao, undefined);
  const kept = fitWorld({ ...s, tasks: { ...(s.tasks ?? {}), qiqiao: { status: 'done' } } }, content);
  assert.equal(kept.tasks.qiqiao.status, 'done');
});

test('an old 传闻 holding a 七巧 step deals 拼图 there', () => {
  const all = everyJuan(loadContent()), NOW = new Date('2026-09-11T12:00:00');
  const s0 = { ...newState(all, 'zh', NOW), name: '青玄', step: 1, traits: ['water', 'wood'], scene: null, ended: ['00-prologue'], place: 'sishui', cast: [] };
  const made = tale(s0, all, { now: NOW, quests: [] }, { action: 'make', tale: JSON.stringify(structuredClone(all.tale.example.zh)) }).state;
  const at = made.tale.chain[0].at;
  const old = { ...made, place: at, tale: { ...made.tale, chain: made.tale.chain.map((c, i) => (i === 0 ? { ...c, game: 'qiqiao' } : c)) } };
  const board = look(old, all, { now: NOW, quests: [] }).tale?.step?.board;
  assert.equal(board?.page, 'pintu', JSON.stringify(board));
});

/* ── 五色碎布 (三:285; Hanli 2026-12-13: a rung of 拼图, colours alone — I Love Hue's board) ── */
const CLOTH = LADDER.find((l) => l.hue);

test('五色碎布: no picture, a cloth of five colours; the four corners pinned and never moved; every square a shade apart', () => {
  assert.equal(CLOTH.id, 'pintu-wuse');
  assert.equal(CLOTH.grade, 'qi-xiao');
  for (let k = 0; k < 20; k++) {
    const s = newGame(`cloth-${k}`, 1, knob(CLOTH));
    assert.equal(s.pic, null, 'no picture');
    assert.deepEqual(s.pins, [0, 3, 12, 15]);
    for (const p of s.pins) assert.deepEqual(s.tiles[p], { id: p, r: 0 }, `corner ${p} home`);
    const h = html(s, 'zh');
    assert.doesNotMatch(h, /background-image|g-pintu-look/, 'no picture and no picture beside it');
    assert.equal((h.match(/is-pin/g) ?? []).length, 4);
    assert.match(h, /没有图：照四角的颜色，把布拼顺/, 'its first moment says the rule on the board, not behind ?');
    // a pinned corner refuses a tap, and says so
    const r = act(s, { g: 'tile', i: 0 });
    assert.equal(r.state.refused, true);
    assert.equal(r.state.sel, null);
    assert.match(html(r.state, 'zh'), /这一角钉死了/);
    // 问询 never lights a corner, and plays it out
    const { s: w } = playOut(s);
    assert.ok(w.won);
  }
  // the colours: each of the sixteen at least 13 of 255 from every other (the twin measure of a picture's tiles is 8)
  const rgb = (c) => c.match(/\d+/g).map(Number);
  const cs = [...Array(16).keys()].map((i) => rgb(clothColour('wuse', 4, i)));
  let least = Infinity;
  for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) least = Math.min(least, cs[i].reduce((m, v, k) => m + Math.abs(v - cs[j][k]), 0) / 3);
  assert.ok(least >= 13, `the nearest two squares are ${least.toFixed(1)} apart`);
  assert.match(html(act(newGame('c', 1, knob(CLOTH)), { g: 'hint' }).state, 'zh'), /没有图，只有颜色/);
});

/* ── 锔 (the top of the ladder; the book's last scene mends the bowl — OUTLINE 171) ── */
const JU = LADDER.filter((l) => l.nails);
const wholeOf = (s) => { while (!s.mending && !s.won) s = act(s, bot(s)).state; return s; };

test('锔: whole is not won — the cracks still show and the nails\' turn begins; every crack held wins it', () => {
  assert.deepEqual(JU.map((l) => [l.id, l.grade]), [['pintu-ju7', 'foundation-da'], ['pintu-ju8', 'foundation-da']]);
  for (const l of JU) {
    const s = wholeOf(newGame('ju', 1, knob(l)));
    assert.equal(s.mending, true, `${l.id}: whole, the nails' turn`);
    assert.equal(s.won, false);
    const h = html(s, 'zh');
    assert.match(h, /is-mend/);
    assert.match(h, /box-shadow:inset/, 'the cracks drawn on the pieces');
    assert.equal((h.match(/data-g="nail"/g) ?? []).length, s.mend.pts.filter(Boolean).length, 'a point where each crack runs');
    assert.match(h, new RegExp(`缝还裂着：点缝的交点下锔钉 · ${l.nails} 颗`), 'its first moment says the rule on the board, not behind ?');
    const one = act(s, bot(s)).state;
    assert.match(html(one, 'zh'), new RegExp(`锔钉 剩 ${l.nails - 1} 颗 · 缝 \\d+/${s.mend.cracks.length} 锔上`));
    assert.equal(act(s, { g: 'tile', i: 0 }).state, s, 'the pieces lie still');
    let w = s;
    while (!w.won) w = act(w, bot(w)).state;
    assert.equal(w.put.length, l.nails);
    assert.ok(mended(w.mend, w.put));
    assert.match(html(w, 'zh'), /锔好了/);
    assert.match(html(w, 'zh'), /is-nail/, 'the staples stay on the mended picture');
  }
});

test('锔: the budget is the fewest — nails in reading order run out on every deal; a nail taken back is a move; none left is refused', () => {
  for (const l of JU)
    for (let k = 0; k < 12; k++) {
      let s = wholeOf(newGame(`careless-${l.id}-${k}`, 1, knob(l)));
      for (let p = 0; p < s.mend.pts.length && !s.won; p++) if (s.mend.pts[p] & ~heldOf(s.mend, s.put)) s = act(s, { g: 'nail', p }).state;
      assert.equal(s.won, false, `${l.id} seed ${k}: a careless hand holds every crack within ${l.nails}`);
      assert.equal(s.put.length, l.nails, 'every nail spent');
      const spare = s.mend.pts.findIndex((m, p) => m && !s.put.includes(p));
      const r = act(s, { g: 'nail', p: spare });
      assert.equal(r.state.refused, 'nails');
      assert.match(html(r.state, 'zh'), /锔钉用完了/);
      // 问询 takes a wrong one back first, and plays it out from there
      const h = act(act(r.state, { g: 'hint' }).state, { g: 'hint' }).state;
      assert.ok(h.hint.take != null, 'a nail to take back');
      const back = act(h, { g: 'nail', p: h.hint.take }).state;
      assert.equal(back.moves, s.moves + 1);
      assert.equal(back.put.length, l.nails - 1);
    }
  // a point no crack runs through takes no nail
  const s = wholeOf(newGame('none', 1, knob(JU[0])));
  const bare = s.mend.pts.findIndex((m) => !m);
  if (bare >= 0) assert.equal(act(s, { g: 'nail', p: bare }).state.refused, true);
  // idle, nothing is won; the incense burns out on a hand that puts and takes back
  let idle = s;
  for (let n = 0; n < 500 && !idle.out; n++) idle = act(act(idle, { g: 'nail', p: s.mend.pts.findIndex(Boolean) }).state, { g: 'nail', p: s.mend.pts.findIndex(Boolean) }).state;
  assert.equal(idle.out, true);
  assert.equal(idle.won, false);
  const again = act(idle, { g: 'restart' }).state;
  assert.deepEqual(again.put, []);
  assert.equal(again.mending, undefined, '重来: the pieces dealt again, no nails');
});

test('锔: the shards — seven or eight a deal, each joined and three squares or more, the same seed the same bowl', () => {
  for (const l of JU)
    for (let k = 0; k < 10; k++) {
      const { mend } = newGame(`shards-${l.id}-${k}`, 1, knob(l));
      const n = l.n, at = mend.at, sizes = new Map();
      for (const s of at) sizes.set(s, (sizes.get(s) ?? 0) + 1);
      assert.equal(sizes.size, l.shards);
      for (const [shard, size] of sizes) {
        assert.ok(size >= 3, `shard ${shard}: ${size}`);
        const start = at.indexOf(shard), seen = new Set([start]), todo = [start];
        while (todo.length) {
          const c = todo.pop();
          for (const d of [c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n]) if (d >= 0 && d < n * n && at[d] === shard && !seen.has(d)) { seen.add(d); todo.push(d); }
        }
        assert.equal(seen.size, size, `shard ${shard} is one piece`);
      }
    }
  assert.deepEqual(newGame('same', 1, knob(JU[0])).mend, newGame('same', 1, knob(JU[0])).mend);
});

/* ── 石室四壁 (五:159; Hanli 2026-12-13: a main-line 拼图, the carvings so faint the picture fades) ── */
const SIBI = content.tasks.tasks.find((t) => t.id === 'shishi-sibi');

test('石室四壁: a story board of 拼图 at wm-shishi, before the walls are read; graded at or under its scene; the 回\'s one 拼图', () => {
  const cell = storyCellOf(content, 'shishi-sibi');
  assert.equal(cell.game, 'pintu');
  assert.equal(cell.story.scene, 'wm-shishi');
  const sc = content.chapters['00-waimen'].scenes['wm-shishi'];
  assert.deepEqual(sc.show.filter((c) => c.card === 'board').map((c) => c.id), ['shishi-sibi', 'xirang-yinshen'], 'before the 隐身符\'s board');
  assert.match(sc.story.zh, /也许是一件事。$/, 'the reading stops at the pits');
  assert.match([].concat(sc.story_after)[0].zh, /^石室的四壁，走近了才看得出有刻痕，极浅，极细。/, 'and goes on with the walls once they are pieced');
  assert.equal(SIBI.game, 'pintu');
  assert.ok(SIBI.deal.pics.every((p) => p.src === 'worlds/jiuding/art/places/mijing-shishi.webp'), 'the chamber\'s painting until its walls are painted');
  // the story's 拼图: this one, at 练气小成, scored as a level (games/pintu.js piecesOf) no higher than its phase's band
  const boards = teachingBoards(content, 'pintu');
  assert.deepEqual(boards.map((b) => b.task), ['shishi-sibi']);
  assert.equal(PHASES[scenePhase(content, 'wm-shishi')], 'qi-xiao');
  const score = piecesOf(SIBI.deal);
  assert.ok(score >= SERIES.bands['qi-xiao'] && score < SERIES.bands['qi-zhong'], `${score}: within 练气小成`);
  // no step back from the ladder at its phase: as many pieces out as 小成's most, the incense, and the fade on top
  assert.ok(LADDER.filter((l) => l.grade === 'qi-xiao' && !l.hue).every((l) => piecesOf(l) < score));
  assert.equal(SIBI.deal.par, parOf(fewestOf(SIBI.deal)));
});

test('石室四壁: the picture beside the board pales at each move and is gone at the eighth; back once whole; 重来 shows it again', () => {
  let s = newGame('sibi', 1, SIBI.deal);
  assert.equal(s.fade, 8);
  assert.equal(s.pic.src, 'worlds/jiuding/art/places/mijing-shishi.webp');
  const opacity = (st) => Number(html(st, 'zh').match(/g-pintu-look"[^>]*><div style="[^"]*opacity:([\d.]+)/)?.[1]);
  assert.equal(opacity(s), 1);
  assert.match(html(s, 'zh'), /刻痕渐淡 · 8 步/);
  let last = 1;
  for (let k = 1; k < 8; k++) {
    s = act(act(s, { g: 'tile', i: 0 }).state, { g: 'tile', i: 1 }).state;
    const o = opacity(s);
    assert.ok(o < last, `move ${k}: paler (${o})`);
    last = o;
  }
  s = act(act(s, { g: 'tile', i: 0 }).state, { g: 'tile', i: 1 }).state;
  assert.match(html(s, 'zh'), /g-pintu-look is-gone/);
  assert.match(html(s, 'zh'), /刻痕褪尽了/);
  assert.equal(tick(s, 5000), s, 'by moves, not the clock');
  const again = act(s, { g: 'restart' }).state;
  assert.equal(opacity(again), 1);
  // the human-like hand wins it in its fewest, three stars; an idle one never does
  let w = newGame('sibi-bot', 1, SIBI.deal);
  while (!w.won) w = act(w, bot(w)).state;
  assert.equal(w.moves, fewestOf(SIBI.deal));
  assert.equal(w.stars, 3);
  assert.doesNotMatch(html(w, 'zh'), /is-gone|opacity/, 'whole: the picture is back');
  assert.equal(newGame('sibi-idle', 1, SIBI.deal).won, false);
});

test('石室四壁 in play: at wm-shishi, the passage told, Look deals it as the task has it; the 隐身符\'s board after it; a save past the scene is not dealt it', () => {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try {
    const now = T0, s = toldUpTo(content, playTo(content, newState(content, 'zh', now), 'wm-shishi', { now }).state);
    const L = look(s, content, { now, quests: [] });
    const t = L.tasks.find((x) => x.id === 'shishi-sibi');
    assert.equal(t?.status, 'offered');
    assert.deepEqual(t.deal, SIBI.deal, 'its own deal: no series level and no place picture laid over it');
    assert.equal(newGame('x', 1, t.deal).pic.src, 'worlds/jiuding/art/places/mijing-shishi.webp');
    // a save made before the board, standing past the scene: nothing owed, nothing offered (fitWorld leaves it as it is)
    const played = playTo(content, newState(content, 'zh', now), 'wm-xirang', { now }).state;
    const { 'shishi-sibi': gone, ...rest } = played.tasks;
    const old = fitWorld({ ...played, tasks: rest }, content);
    assert.notEqual(look(old, content, { now, quests: [] }).tasks.find((x) => x.id === 'shishi-sibi')?.status, 'offered');
    assert.equal(old.scene, played.scene);
  } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
});
