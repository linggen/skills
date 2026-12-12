// The alchemy board: pairs vanish together, a mismatch moves the selection,
// and only the last pair wins.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newBoard, tap } from '../scripts/board.js';

const herbs = 'abcdefghij'.split('').map((id) => ({ id, tile: id, label: id }));

test('a board holds each of eight herbs twice', () => {
  const b = newBoard(herbs, 'alchemy-first');
  assert.equal(b.tiles.length, 16);
  const counts = {};
  for (const t of b.tiles) counts[t.id] = (counts[t.id] ?? 0) + 1;
  assert.deepEqual(Object.values(counts), Array(8).fill(2));
});

test('a pair vanishes, a mismatch moves the selection, the last pair wins', () => {
  const b = newBoard(herbs, 'alchemy-first');
  const first = b.tiles.findIndex((t) => t.id !== b.tiles[0].id);
  assert.equal(tap(b, 0), false);
  assert.equal(tap(b, first), false, 'a mismatch');
  assert.equal(b.sel, first, 'the selection moved');
  const byHerb = {};
  b.tiles.forEach((t, i) => (byHerb[t.id] ??= []).push(i));
  b.sel = null;
  const pairs = Object.values(byHerb);
  pairs.slice(0, -1).forEach(([x, y]) => { tap(b, x); assert.equal(tap(b, y), false); });
  const [x, y] = pairs.at(-1);
  tap(b, x);
  assert.equal(tap(b, y), true);
  assert.equal(b.won, true);
  assert.equal(tap(b, 0), false, 'a cleared board takes no more taps');
});

/* 炼丹's ladder (rhythm p1, 2026-12-12; review ~/.cache/linggen-tasks/smallgames-review/others.md § A): the alchemy-daily
   row's levels, one new rule each, dealt by the series; both entrances deal through newBoard and levelIn. */
import fs from 'node:fs';
import { barred, levelIn, movesOf, SPOILED_COST, incenseLeft, boardHtml } from '../scripts/board.js';
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../worlds/jiuding/${f}`, import.meta.url), 'utf8'));
const HERBS = read('herbs.json').herbs.map((h) => ({ id: h.id, tile: h.tile, label: h.name.zh }));
const ROW = read('games.json').games.find((g) => g.id === 'lianliankan');
const RUNGS = ROW.levels;
const RULES = ['turns', 'stacks', 'order', 'clock', 'spoiled'];
const has = (L, k) => (Array.isArray(L[k]) ? L[k].length : L[k]) > 0;
/* A hand that takes the first pair worth taking, a pair every `pace` ms. */
function play(L, seed, pace = 3000) {
  const b = newBoard(HERBS, 'alchemy-daily', { level: L, seed });
  let now = 1000;
  for (let k = 0; k < 200 && !b.won; k++) {
    const m = movesOf(b).find(([i]) => !b.tiles[i].spoiled);
    if (!m) return { b, won: false };
    tap(b, m[0], now += pace / 2); tap(b, m[1], now += pace / 2);
  }
  return { b, won: b.won };
}

test('the ladder: six rungs, each one new rule over the rung below, its own `new`, graded up the bands', () => {
  assert.equal(ROW.task, 'alchemy-daily');
  assert.deepEqual(read('games.json').series.lianliankan.rows, ['alchemy-daily'], 'the series deals 丹房\'s daily board alone');
  assert.equal(RUNGS.length, 6);
  for (let i = 1; i < RUNGS.length; i += 1) {
    const [a, b] = [RUNGS[i - 1], RUNGS[i]];
    assert.ok(b.score > a.score, `${b.id} is harder than ${a.id}`);
    assert.notEqual(b.new.zh, a.new.zh);
    const added = RULES.filter((k) => has(b, k) && !has(a, k)), dropped = RULES.filter((k) => has(a, k) && !has(b, k));
    assert.equal(added.length, 1, `${b.id}: one new rule (${added})`);
    assert.deepEqual(dropped, [], `${b.id}: keeps every rule below it`);
  }
  for (const L of RUNGS) assert.ok(L.new?.zh && L.new?.en && L.title?.zh && L.title?.en, `${L.id}: its words`);
  assert.deepEqual(RUNGS.find((l) => l.order).order, ['huangjing', 'changpu', 'poria', 'heshouwu'], '第八回 08:17: 君黄精 · 臣九节菖蒲 · 佐茯苓 · 使何首乌');
  assert.ok(RUNGS.every((L) => (L.order ?? []).every((id) => HERBS.some((h) => h.id === id))), 'the recipe\'s herbs are herbs');
});

test('every rung: a deal is the same for one seed, always solvable, and a hand at 3 s a pair wins every seed; idle never does', () => {
  for (const L of RUNGS) {
    const a = newBoard(HERBS, 'x', { level: L, seed: 'same' }), b = newBoard(HERBS, 'x', { level: L, seed: 'same' });
    assert.deepEqual(a.cells, b.cells, `${L.id}: seeded`);
    const won = Array.from({ length: 20 }, (_, n) => play(L, `2026-12-${n}`).won).filter(Boolean).length;
    assert.equal(won, 20, `${L.id}: ${won}/20`);
    const idle = newBoard(HERBS, 'x', { level: L, seed: 'idle' });
    assert.equal(idle.won, false);
  }
});

test('the rules: two bends at most, the herb beneath waits, the recipe\'s order, the incense burns out, a 焦 pair costs incense', () => {
  // two bends: on a full board an inner pair cannot link; its twins at the edge can, round the outside
  { const L = RUNGS.find((l) => l.turns != null && !l.stacks), b = newBoard(HERBS, 'x', { level: L, seed: 'bends' });
    const inner = (i) => { const c = b.cells.findIndex((s) => s.includes(i)), x = c % b.cols, y = Math.floor(c / b.cols); return x > 0 && y > 0 && x < b.cols - 1 && y < b.cells.length / b.cols - 1; };
    const pair = b.tiles.map((_, i) => i).filter(inner).map((i) => [i, b.tiles.findIndex((t, j) => j !== i && t === b.tiles[i])]).find(([, j]) => inner(j));
    assert.ok(pair, "two twins inside"); assert.equal(barred(b, ...pair), "nolink", "two inner twins, walled in");
    assert.ok(movesOf(b).length > 0, 'something links at the edge'); }
  // stacks: the herb beneath is not to be had
  { const L = RUNGS.find((l) => l.stacks && !l.order), b = newBoard(HERBS, 'x', { level: L, seed: 'stack' });
    const st = b.cells.find((s) => s.length > 1);
    assert.ok(st);
    b.sel = null; assert.equal(tap(b, st[0], 1), false); assert.equal(b.note, 'covered'); }
  // the recipe: 臣 before 君 is barred, and free once 君's pair is gone
  { const L = RUNGS.find((l) => l.order && !l.clock), pairOf = (b, id) => b.tiles.map((h, i) => [h, i]).filter(([h]) => h.id === id).map(([, i]) => i);
    const b = Array.from({ length: 40 }, (_, n) => newBoard(HERBS, 'x', { level: L, seed: `order${n}` })).find((t) => barred(t, ...pairOf(t, 'changpu')) === 'order');
    assert.ok(b, 'a deal where 臣 waits on 君');
    pairOf(b, 'huangjing').forEach((i) => b.gone.add(i));
    assert.notEqual(barred(b, ...pairOf(b, 'changpu')), 'order', '君 gone: 臣 may go'); }
  // the incense: lit at the first tap; burnt out, the next tap deals the furnace again
  { const L = RUNGS.find((l) => l.clock && !l.spoiled), b = newBoard(HERBS, 'x', { level: L, seed: 'incense' });
    assert.equal(incenseLeft(b, 0), null, 'not lit');
    tap(b, 0, 1000); assert.equal(incenseLeft(b, 1000), L.clock);
    const was = JSON.stringify(b.cells);
    tap(b, 1, 1000 + L.clock * 1000 + 1);
    assert.equal(b.note, 'burnt'); assert.equal(b.lit, null); assert.notEqual(JSON.stringify(b.cells), was, 'a furnace dealt again'); }
  // a 焦 pair: never needed to win, and it costs SPOILED_COST seconds
  { const L = RUNGS.find((l) => l.spoiled), r = play(L, 'burnt');
    assert.ok(r.won && r.b.tiles.some((t, i) => t.spoiled && !r.b.gone.has(i)), 'won with the 焦 herbs left on the board');
    const b = Array.from({ length: 40 }, (_, n) => newBoard(HERBS, 'x', { level: L, seed: `cost${n}` })).find((t) => movesOf(t).some(([i]) => t.tiles[i].spoiled));
    const m = b && movesOf(b).find(([i]) => b.tiles[i].spoiled);
    b.lit = 1000;
    assert.ok(m, "a 焦 pair to take"); { tap(b, m[0], 2000); tap(b, m[1], 2000); assert.equal(b.burnt, SPOILED_COST); assert.equal(b.note, 'spoiled'); } }
});

test('both entrances read one level: the deal\'s `lv`, else its first; the board says the rung\'s own how', () => {
  assert.equal(levelIn({ lv: RUNGS[2].id, levels: RUNGS }).id, RUNGS[2].id);
  assert.equal(levelIn({ levels: RUNGS }).id, RUNGS[0].id);
  assert.equal(levelIn(undefined), null);
  const page = fs.readFileSync(new URL('../scripts/lingjing.js', import.meta.url), 'utf8'), door = fs.readFileSync(new URL('../scripts/games/lianliankan.js', import.meta.url), 'utf8');
  assert.match(page, /newBoard\(herbs, taskId, \{ level, seed/);
  assert.match(door, /newBoard\(await herbs\(lang\), 'lianliankan', \{ level: levelIn\(data\), seed \}\)/);
  const L = RUNGS.find((l) => l.order), html = boardHtml(newBoard(HERBS, 'x', { level: L, seed: 'h' }), { boardHint: 'hint' }, { lang: 'zh' });
  assert.ok(html.includes(L.how.zh.slice(0, 8)) && html.includes('君 黄精'), 'its how and its recipe');
});

test('a board left with no pair to take is spread out again till it can be cleared; a slow hand lets the incense burn out', () => {
  // twins buried under each other's twin: once the free pair goes, nothing may go — the herbs left are shuffled, solvably
  const L = RUNGS.find((l) => l.stacks && !l.order), b = newBoard(HERBS, 'x', { level: L, seed: 'jam' });
  const ids = [...new Set(b.tiles.map((t) => t.id))].slice(0, 3), of = (id) => b.tiles.map((t, i) => [t, i]).filter(([t]) => t.id === id).map(([, i]) => i);
  const [a, c, f] = ids.map(of);
  b.gone = new Set(b.tiles.map((_, i) => i).filter((i) => ![...a, ...c, ...f].includes(i)));
  b.cells = b.cells.map(() => []);
  b.cells[0] = [...b.cells[0], a[0], c[0]]; b.cells[5] = [c[1], a[1]]; b.cells[10] = [f[0]]; b.cells[12] = [f[1]];
  b.turns = null;
  tap(b, f[0], 1); tap(b, f[1], 2);
  assert.equal(b.note, 'shuffled');
  assert.ok(movesOf(b).length > 0, 'a pair to take after the shuffle');
  for (let k = 0; k < 4 && !b.won; k++) { const m = movesOf(b)[0]; tap(b, m[0], 3); tap(b, m[1], 4); }
  assert.equal(b.won, true, 'and the board clears');
  // the incense: a hand at 3 s a pair makes the pill; at 18 s a pair, it burns out before the last pair
  const clock = RUNGS.find((l) => l.clock && !l.spoiled);
  assert.equal(play(clock, 'slow', 3000).won, true);
  const slow = newBoard(HERBS, 'x', { level: clock, seed: 'slow' });
  let now = 1000, burnt = false;
  for (let k = 0; k < 30 && !slow.won && !burnt; k++) { const m = movesOf(slow)[0]; tap(slow, m[0], now += 9000); burnt = slow.note === 'burnt'; if (!burnt) { tap(slow, m[1], now += 9000); burnt = slow.note === 'burnt'; } }
  assert.equal(burnt, true, 'burnt out'); assert.equal(slow.won, false);
});
