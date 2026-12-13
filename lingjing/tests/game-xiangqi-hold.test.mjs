// The hold (守和): 筑基大成's finale is 「七星聚会」 (Hanli 2026-12-13, 「上面的都按你建议做」 — the review's § 6 (2)), the old endgame
// study played to a draw: red holds a forty-three-move game while black, the old book's defence, threatens mate at every turn.
// The player wins by lasting it (or by a position come round the third time without perpetual check), never by a mate he cannot force.
// What the game's own search proves of it is written in scripts/games/xiangqi-hold.js (tools/canju-pool.mjs hold-write) and
// re-proved here to a shallower depth; the draw beyond those depths is the old book's word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { act, answer, blackMates, html, HOLD_SEE, inCheck, legalMoves, move, newGame, parsePos, think, mirror } from '../scripts/games/xiangqi.js';
import { HOLD } from '../scripts/games/xiangqi-hold.js';
import { HOLDS } from '../scripts/games/xiangqi-puzzles.js';
import { bot } from '../scripts/games/bots/xiangqi.js';
import { positionFaults } from '../tools/canju-legal.mjs';
import { HOLD_DEPTHS, holdLine, holdProof, searchDigest } from '../tools/canju-pool.mjs';

const H = HOLDS.find((h) => h.id === 'qixing');
const xy = (i) => `${i % 9},${Math.floor(i / 9)}`;
/* One red move through the page's door, black's answer laid in as the page's Worker does. */
function play(s, [f, t]) {
  const r = act(act(s, { g: 'pick', at: xy(f) }).state, { g: 'go', at: xy(t) });
  return { state: r.state.wait ? answer(r.state, think(r.state)) : r.state, won: r.won };
}
const fresh = () => newGame('t', 1, { puzzle: 'qixing' });

test('七星聚会: a legal start, red to move; the old book\'s line reads move by move to the committed table; proved with this search', () => {
  assert.deepEqual(positionFaults(H.pos), []);
  assert.equal(inCheck(parsePos(H.pos), 'r'), false);
  assert.equal(H.hold, 43);
  const line = holdLine(H);
  assert.equal(line.length, 2 * H.hold - 1, 'red\'s 43 moves and black\'s 42 replies');
  assert.deepEqual(HOLD.qixing.line, line, 'xiangqi-hold.js is the book read on the board (tools/canju-pool.mjs hold-write)');
  assert.equal(HOLD.qixing.proved, searchDigest(), 'proved with the rules-and-search text as it stands');
  assert.deepEqual(HOLD.qixing.depths, HOLD_DEPTHS, 'the table says the depths the tool proves to');
  assert.ok(HOLD.qixing.depths.start >= 5 && HOLD.qixing.depths.line >= 4 && HOLD.qixing.depths.safe >= 4);
});

test('the board turned over is the same game with the sides changed: black\'s mate is red\'s, asked of the mirror', () => {
  const b = parsePos(H.pos);
  assert.equal(mirror(mirror(b)), b);
  assert.equal(legalMoves(mirror(b), 'r').length, legalMoves(b, 'b').length);
  // black threatens mate from the first move: a red move that does not answer it is mated at once
  const idle = legalMoves(b, 'r').find(([f, t]) => !inCheck(move(b, f, t), 'b'));
  assert.ok(blackMates(move(b, idle[0], idle[1]), 1), 'a quiet first move is mated in one');
});

test('re-proved here, shallower (the table holds the deeper proof): no red mate, the line safe, careless first moves lost', () => {
  const p = holdProof(H, { start: 3, line: 3, safe: 3, careless: HOLD_SEE });
  assert.deepEqual(p.faults, []);
  assert.deepEqual(p.careless, HOLD.qixing.careless, 'the careless count is the table\'s (the same depth)');
  assert.ok(p.careless.lost >= p.careless.moves - 4, `${p.careless.lost} of ${p.careless.moves} first moves meet a mate within ${HOLD_SEE}`);
});

test('held: played by the book through the page\'s door, black answers by the book and the 43rd move ends it a draw — a win', () => {
  let s = fresh(), won = false;
  for (let i = 0; i < HOLD.qixing.line.length; i += 2) {
    assert.equal(s.outcome, 'open', `open before red's move ${i / 2 + 1}`);
    const r = play(s, HOLD.qixing.line[i]);
    s = r.state; won = r.won;
    if (i + 1 < HOLD.qixing.line.length) assert.deepEqual(s.last, { from: HOLD.qixing.line[i + 1][0], to: HOLD.qixing.line[i + 1][1], side: 'b' }, `black's book reply ${i / 2 + 1}`);
  }
  assert.equal(won, true);
  assert.equal(s.outcome, 'won');
  assert.equal(s.why, 'held');
  assert.match(html(s, 'zh'), /撑满了，和局，守住了！/);
});

test('the bot, as a player who knows the old book, holds it', () => {
  let s = fresh(), moves = 0;
  while (s.outcome === 'open' && moves < H.hold + 1) {
    const a = bot(s);
    assert.ok(a, `a move at ${moves + 1}`);
    let r = act(s, a);
    if (a.g === 'pick') r = act(r.state, bot(r.state));
    s = r.state.wait ? answer(r.state, think(r.state)) : r.state;
    moves += 1;
  }
  assert.equal(s.outcome, 'won');
  assert.equal(moves, H.hold);
});

test('careless loses: a quiet first move is mated, and idle play (the first legal move each turn) is mated within a few moves', () => {
  const b = parsePos(H.pos);
  const quiet = legalMoves(b, 'r').find(([f, t]) => blackMates(move(b, f, t), 1));
  let s = play(fresh(), quiet).state;
  assert.equal(s.outcome, 'lost');
  assert.match(html(s, 'zh'), /被将死了，此局告负。/);
  s = fresh();
  let n = 0;
  while (s.outcome === 'open' && n < 10) { s = play(s, legalMoves(s.board, 'r')[0]).state; n += 1; }
  assert.equal(s.outcome, 'lost', `idle: ${n} moves`);
  assert.ok(n <= 4, `idle is mated in ${n}`);
});

test('a careless line off the book is punished: each of the old book\'s first checks swapped for another that lets a mate through loses', () => {
  const b = parsePos(H.pos);
  const lose = legalMoves(b, 'r').filter(([f, t]) => blackMates(move(b, f, t), HOLD_SEE));
  assert.ok(lose.length >= 20);
  for (const m of lose) {
    let s = play(fresh(), m).state, n = 1;
    // red then plays on as best he can: any move after which black has no mate in one
    while (s.outcome === 'open' && n < 8) {
      const ms = legalMoves(s.board, 'r'), safe = ms.find(([f, t]) => !blackMates(move(s.board, f, t), 1)) ?? ms[0];
      s = play(s, safe).state; n += 1;
    }
    assert.equal(s.outcome, 'lost', `first move ${m}: black mates (${n} red moves)`);
  }
});

test('the last move counts: a 43rd move that lets a mate through loses, though the moves ran out', () => {
  let s = fresh();
  for (let i = 0; i < HOLD.qixing.line.length - 1; i += 2) s = play(s, HOLD.qixing.line[i]).state;
  assert.equal(s.left, 1);
  const bad = legalMoves(s.board, 'r').find(([f, t]) => blackMates(move(s.board, f, t), HOLD_SEE));
  assert.ok(bad, 'a last move that lets a mate through');
  const r = play(s, bad);
  assert.equal(r.state.outcome, 'lost');
  assert.equal(r.state.why, 'doomed');
  assert.equal(r.won, false);
});

test('a position come round the third time: a draw (held) — unless red gave check at every move since its first, 长将作负', () => {
  const s0 = fresh(), b = s0.board;
  const [f, t] = HOLD.qixing.line[0], after = move(b, f, t);
  const twice = (check) => [{ b: after, check }, { b: 'x', check }, { b: after, check }, { b: 'y', check }];
  const at = (s) => act(act(s, { g: 'pick', at: xy(f) }).state, { g: 'go', at: xy(t) });
  const quiet = at({ ...s0, book: false, trail: twice(false) });
  assert.equal(quiet.state.outcome, 'won');
  assert.equal(quiet.state.why, 'repeat');
  assert.equal(quiet.won, true);
  const checking = at({ ...s0, book: false, trail: twice(true) });
  assert.equal(inCheck(after, 'b'), true, 'the book\'s first move checks');
  assert.equal(checking.state.outcome, 'lost');
  assert.equal(checking.state.why, 'perpetual');
  assert.match(html(checking.state, 'zh'), /长将不变，判负。/);
  // twice is not yet the third time
  assert.equal(at({ ...s0, book: false, trail: twice(true).slice(0, 2) }).state.wait, true);
});

test('off the book black answers in time, and 再来一局 lays the hold out again', () => {
  // red's fourth move is the first where the book's is not the only one that survives a mate within HOLD_SEE
  let s = fresh();
  for (let i = 0; i < 6; i += 2) s = play(s, HOLD.qixing.line[i]).state;
  const alt = legalMoves(s.board, 'r').filter(([f, t]) => !blackMates(move(s.board, f, t), HOLD_SEE));
  const off = alt.find(([f, t]) => `${f},${t}` !== HOLD.qixing.line[6].join());
  assert.ok(off, 'a move off the book that is not lost at once');
  const r = act(act(s, { g: 'pick', at: xy(off[0]) }).state, { g: 'go', at: xy(off[1]) });
  assert.equal(r.state.book, false);
  const t0 = Date.now(), reply = think(r.state);
  assert.ok(Date.now() - t0 < 2000, 'black thinks within two seconds');
  assert.ok(legalMoves(r.state.board, 'b').some(([a, z]) => a === reply[0] && z === reply[1]), 'a legal reply');
  const again = act(answer(r.state, reply), { g: 'again' }).state;
  assert.deepEqual(again, fresh());
});
