// The 象棋残局 pool (Hanli 2026-12-01: 「好像重复的, 没有新意, 残局可以越来越复杂」): enough real endgames of every depth,
// each PROVED by the game's own exhaustive search — red to move mates in exactly n, nothing shorter, a legal position —
// and deep boards that never make the player wait. The depth a player is dealt is tests/canju-deal.test.mjs.
//   every puzzle is proved live here (a mate in five takes the game's search a second or two with the settled positions
//   kept: the whole file runs in about twenty seconds), and the bot solves each; the deep ones' table of replies is held
//   to the game's rules-and-search text by a digest (tools/canju-pool.mjs write) and three of them regenerated here.
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  meta, html, PUZZLES, parsePos, legalMoves, move, inCheck, redMates, newGame, act, think, answer,
} from '../scripts/games/xiangqi.js';
import { DEEP } from '../scripts/games/xiangqi-deep.js';
import { HOLDS, MATES, piecesOf } from '../scripts/games/xiangqi-puzzles.js';
import { bot } from '../scripts/games/bots/xiangqi.js';
import { positionFaults } from '../tools/canju-legal.mjs';
import { cutLine, games } from '../tools/canju-derive.mjs';
import { DEEP_FROM, allPuzzles, deepPuzzles, deepReplies, proofFaults, searchDigest } from '../tools/canju-pool.mjs';

const FIRST_NINE = ['shuangche', 'mahoupao', 'baimian', 'chuanxin', 'mabing', 'lianjiang', 'chema', 'shuangma', 'qiche'];
const xy = (i) => `${i % 9},${Math.floor(i / 9)}`;

test('the pool: enough of every depth, ids unique, the first nine kept, every puzzle named in both tongues', () => {
  const count = (n) => PUZZLES[n].length;
  assert.ok(count(1) >= 12 && count(2) >= 15 && count(3) >= 15, `${count(1)} / ${count(2)} / ${count(3)} mates in one / two / three`);
  assert.ok(count(4) >= 8 && count(5) >= 8, `${count(4)} / ${count(5)} mates in four / five`);
  const all = allPuzzles();
  assert.equal(new Set(all.map((p) => p.id)).size, all.length, 'ids are unique');
  assert.equal(new Set(all.map((p) => p.pos)).size, all.length, 'no position twice');
  for (const id of FIRST_NINE) assert.ok(all.some((p) => p.id === id), `${id} keeps its id`);
  for (const [n, list] of Object.entries(PUZZLES)) {
    for (const p of list) {
      assert.equal(p.n, Number(n), `${p.id} stands under its own depth`);
      assert.ok(p.name?.zh && p.name?.en, `${p.id} is named`);
      assert.match(p.id, /^[a-z0-9-]+$/);
    }
  }
});

// The pieces a pattern cannot be made without (MATES' notes): a check on the tag, not the reading of it.
const NEEDS = {
  baimian: { R: 1 }, shuangche: { R: 2 }, mahoupao: { N: 1, C: 1 }, chuanxin: { R: 1 }, bing: { P: 1 }, shuangma: { N: 2 },
  chema: { R: 1, N: 1 }, mengong: { C: 1 }, zhongpao: { C: 2 }, wocao: { N: 1 }, qiche: { R: 1 }, chendi: { R: 1, C: 1 },
  guajiao: { N: 1 }, tiemen: { R: 1, C: 1 },
  shouhe: {}, // no mate: the hold (守和, HOLDS — tests/game-xiangqi-hold.test.mjs)
};
test('every puzzle carries its mate pattern (杀法), one of MATES, the first nine the one they are named for; the pattern\'s pieces are on the board', () => {
  assert.deepEqual(Object.keys(NEEDS), Object.keys(MATES), 'every pattern checked');
  for (const k of Object.keys(MATES)) assert.ok(MATES[k].zh && MATES[k].en, k);
  const own = { shuangche: 'shuangche', mahoupao: 'mahoupao', baimian: 'baimian', chuanxin: 'chuanxin', mabing: 'bing', lianjiang: 'baimian', chema: 'chema', shuangma: 'shuangma', qiche: 'qiche' };
  assert.deepEqual(Object.keys(own).sort(), [...FIRST_NINE].sort());
  for (const p of allPuzzles()) {
    assert.ok(MATES[p.mate], `${p.id}: ${p.mate} is a pattern`);
    if (own[p.id]) assert.equal(p.mate, own[p.id], `${p.id} is named for its pattern`);
    const red = p.pos.split(' ').filter((s) => /[A-Z]/.test(s[0])).map((s) => s[0]);
    for (const [piece, n] of Object.entries(NEEDS[p.mate])) assert.ok(red.filter((x) => x === piece).length >= n, `${p.id} (${p.mate}): ${n} red ${piece}`);
    assert.equal(piecesOf(p), p.pos.trim().split(/\s+/).length);
  }
  // every pattern has a board: a puzzle, or — 守和 — a hold
  for (const k of Object.keys(MATES)) assert.ok([...allPuzzles(), ...HOLDS].some((p) => p.mate === k), `${k}: a board`);
  assert.ok(allPuzzles().every((p) => p.mate !== 'shouhe') && HOLDS.every((h) => h.mate === 'shouhe'), 'a puzzle mates; a hold holds');
});

test('a name from the book is a book\'s; the book\'s games carry where they come from', () => {
  for (const p of allPuzzles().filter((q) => !FIRST_NINE.includes(q.id))) {
    assert.ok(Array.isArray(p.src) && p.src[0] >= 1 && p.src[0] <= 551 && p.src[1] >= p.n, `${p.id}: src [book no, mate length of the book's position]`);
    assert.equal(p.id, `sq${String(p.src[0]).padStart(3, '0')}${p.src[1] === p.n ? '' : `-${p.n}`}`, `${p.id}: the id says which game and how far on`);
  }
});

test('every puzzle is a legal position, red to move: counts, points, no check, generals not facing', () => {
  for (const p of allPuzzles()) assert.deepEqual(positionFaults(p.pos), [], p.id);
  // …and the checker itself catches what it is for.
  assert.ok(positionFaults('Kd9 Ke9 ke0').length, 'two red generals');
  assert.ok(positionFaults('Kd9 ke0 bd0').length, 'an elephant off its points');
  assert.deepEqual(positionFaults('Kd9 ke0 Pb4 Pa6'), [], 'a soldier across the river may stand on any file');
  assert.ok(positionFaults('Kd9 ke0 Pb6').length, 'a soldier on an odd file before the river');
  assert.ok(positionFaults('Ke9 ke0').length, 'the generals face');
  assert.ok(positionFaults('Kd9 Re5 ke0').length, 'black in check with red to move');
  assert.ok(positionFaults('Kd9 ke0 rd2').length, 'red in check');
  assert.ok(positionFaults('Kd9 Ra1 Ra2 Ra3 ke0').length, 'three rooks');
});

for (const pz of allPuzzles()) {
  test(`puzzle ${pz.id}: by the game's own search red mates in exactly ${pz.n}, and no sooner`, () => {
    assert.deepEqual(proofFaults(pz), []);
    const b = parsePos(pz.pos);
    assert.equal(inCheck(b, 'r'), false);
    assert.equal(redMates(b, pz.n), true);
    assert.equal(redMates(b, pz.n - 1), false);
  });
}

// The game's search was made quicker (the general looked for from outside, what was settled kept by position). Held to the
// plain one: this file's own, which asks legalMoves and nothing else, on every shallow puzzle.
const plainMates = (b, n) => n > 0 && legalMoves(b, 'r').some(([f, t]) => plainLoses(move(b, f, t), n - 1));
const plainLoses = (b, n) => { const rs = legalMoves(b, 'b'); return rs.length === 0 || (n > 0 && rs.every(([f, t]) => plainMates(move(b, f, t), n))); };
test('the game\'s search agrees with the plain one on every mate in one and two, and on the first nine', () => {
  for (const pz of allPuzzles().filter((p) => p.n <= 2 || FIRST_NINE.includes(p.id))) {
    const b = parsePos(pz.pos);
    assert.equal(plainMates(b, pz.n), true, `${pz.id} mates in ${pz.n}`);
    assert.equal(plainMates(b, pz.n - 1), false, `${pz.id} not sooner`);
  }
});

test('the bot, reading the board as a player does, solves every puzzle within its moves', () => {
  for (const pz of allPuzzles()) {
    let s = newGame('bot', 1, { puzzle: pz.id }), moves = 0;
    while (s.outcome === 'open' && moves < pz.n + 1) {
      const a = bot(s);
      assert.ok(a, `${pz.id}: the bot has a move`);
      let r = act(s, a);
      if (a.g === 'pick') r = act(r.state, bot(r.state));
      moves += 1;
      s = r.state.wait ? answer(r.state, think(r.state)) : r.state;
      if (r.won) assert.equal(s.outcome, 'won');
    }
    assert.equal(s.outcome, 'won', `${pz.id} won`);
    assert.ok(moves <= pz.n, `${pz.id}: in ${moves} of ${pz.n}`);
  }
});

test('deep puzzles: the table is the proved one — same rules-and-search text, one entry each, every first move answered', () => {
  const deep = deepPuzzles();
  assert.deepEqual(Object.keys(DEEP).sort(), deep.map((p) => p.id).sort(), 'a table entry for every puzzle from four moves, and no other');
  const digest = searchDigest();
  for (const pz of deep) {
    const e = DEEP[pz.id], b = parsePos(pz.pos);
    assert.equal(e.n, pz.n);
    assert.equal(e.proved, digest, `${pz.id}: proved with other rules-and-search text — run tools/canju-pool.mjs write`);
    const first = legalMoves(b, 'r');
    assert.deepEqual(Object.keys(e.replies).sort(), first.map(([f, t]) => `${f},${t}`).sort(), `${pz.id}: a reply to every legal first move`);
    for (const [f, t] of first) {
      const [g, h] = e.replies[`${f},${t}`], after = move(b, f, t);
      assert.ok(legalMoves(after, 'b').some(([a, c]) => a === g && c === h), `${pz.id} ${f},${t}: black's reply is a legal move`);
    }
  }
  assert.ok(deep.every((p) => p.n >= DEEP_FROM) && deep.length >= 16);
});

test('deep puzzles: the live search is not asked on the first move, and shows the mate live', () => {
  for (const pz of deepPuzzles()) {
    const b = parsePos(pz.pos);
    // The mate itself (a mate in five takes the search a second or two, checks first), the key move found by the bot.
    assert.equal(redMates(b, pz.n), true, `${pz.id} mates in ${pz.n}`);
    for (const [f, t] of legalMoves(b, 'r')) {
      const s = { puzzle: pz.id, n: pz.n, left: pz.n - 1, board: move(b, f, t), last: { from: f, to: t, side: 'r' } };
      assert.deepEqual(think(s), DEEP[pz.id].replies[`${f},${t}`], `${pz.id}: think answers from the table`);
    }
  }
});

test('a table answer is only given to the board it was made for; anything else is searched', () => {
  const pz = PUZZLES[4][0], b = parsePos(pz.pos), moves = legalMoves(b, 'r'), [f, t] = moves[0], [f2, t2] = moves[1];
  const real = { puzzle: pz.id, n: pz.n, left: pz.n - 1, board: move(b, f, t), last: { from: f, to: t, side: 'r' } };
  assert.deepEqual(think(real), DEEP[pz.id].replies[`${f},${t}`]);
  const legal = (s, m) => legalMoves(s.board, 'b').some(([a, c]) => a === m[0] && c === m[1]);
  // The move is named but the board is another (a state from elsewhere): searched, still a legal reply.
  const stray = { ...real, board: move(b, f2, t2) };
  assert.ok(legal(stray, think(stray)));
  // Not the first move (the moves left say so): searched.
  const later = { ...real, left: pz.n - 2 };
  assert.ok(legal(later, think(later)));
  // A puzzle with no table (a mate in two) is searched too.
  const two = newGame('s', 2, { puzzle: 'chuanxin' }), [g, h] = legalMoves(two.board, 'r')[0];
  const asked = { ...two, board: move(two.board, g, h), left: 1, last: { from: g, to: h, side: 'r' } };
  assert.ok(legalMoves(asked.board, 'b').length === 0 || legal(asked, think(asked)));
});

test('regenerating gives the same table (the cheapest deep puzzles; the whole table: tools/canju-pool.mjs check)', () => {
  const some = [...deepPuzzles()].sort((a, b) => a.n - b.n).slice(0, 3);
  for (const pz of some) assert.deepEqual(deepReplies(pz), Object.fromEntries(Object.entries(DEEP[pz.id].replies)), pz.id);
});

test('the ? on a puzzle: the board has no `meta.ask` of its own, so cards.js asks the chat — the same on every puzzle — and every one draws', () => {
  // cards.js: `g.mod.meta.ask?.(state)` — a board that has one answers 问询 itself (华容道, 拼图); this one does not.
  assert.equal(meta.ask, undefined);
  for (const pz of allPuzzles()) {
    const s = newGame('ask', 1, { puzzle: pz.id }), out = html(s);
    assert.equal(s.puzzle, pz.id);
    assert.equal((out.match(/data-g="pick"/g) || []).length, (s.board.match(/[A-Z]/g) || []).length, `${pz.id}: every red piece can be picked`);
    assert.match(out, new RegExp(`红先，${pz.n} 步内将死`), pz.id);
  }
});

test('a puzzle that is a book game as it stands is that game\'s FEN (tools/canju-derive.mjs reads the book\'s, rank 0 first)', () => {
  // 《适情雅趣》 no. 39 and no. 229, as the book's FEN file gives them (kuiba1949/xiangqi-tools, fen/shiqingyaqu551.fen).
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canju-fen-'));
  const file = path.join(dir, 'book.fen');
  fs.writeFileSync(file, '[FEN "2bak1b2/4aR2C/6N1n/9/9/9/5c3/4BC3/3p1r1n1/4K2c1 w - - 0 1"]\n\n[FEN "4k1b2/4aPN2/5a3/9/N8/6C2/4c4/9/2nr1p3/4K4 w - - 0 1"]\n');
  try {
    const [a, b] = games(file), pz = (id) => allPuzzles().find((p) => p.id === id);
    assert.equal(a.board, parsePos(pz('sq039').pos));
    assert.equal(b.board, parsePos(pz('sq229').pos));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a late position is the book game cut along its forced line (tools/canju-derive.mjs cut): 《适情雅趣》 no. 12, a mate in five', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canju-fen-'));
  const file = path.join(dir, 'book.fen');
  fs.writeFileSync(file, '[FEN "1C2kab2/rN2a2R1/2r1c3b/9/9/5R3/9/7C1/9/3K5 w - - 0 1"]\n');
  try {
    const line = cutLine(games(file)[0].board, 5), pz = (id) => allPuzzles().find((p) => p.id === id);
    assert.deepEqual(line.map((r) => r.n), [5, 4, 3, 2, 1]);
    for (const [n, id] of [[3, 'sq012-3'], [1, 'sq012-1']]) {
      const r = line.find((x) => x.n === n);
      assert.equal(r.pos, pz(id).pos, `${id} is the position ${5 - n} moves along the line`);
      assert.equal(r.winners.length, 1, `${id}: one mating key`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
