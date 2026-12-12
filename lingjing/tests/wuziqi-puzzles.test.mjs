// 五子棋习题 (games/wuziqi-puzzles.js, tools/wuziqi-puzzles.mjs; the solver games/wuziqi-solve.js):
//   - every puzzle proved again here — five within its n by threats of its kind, against any answer, and not within n − 1 —
//     and the table made by today's solver text;
//   - the solver on positions laid by hand: a double three wins in three by threes and not at all by fours; the rival's own
//     open three (a counter-four to come) undoes it; after the double three, no answer holds;
//   - the board plays the proof: the puzzle laid, his stone that is no threat refused and said why, the solver's line won at
//     exactly the n-th stone with ★★★, a wrong line ending unwon by the n-th, 再来一局 the same puzzle.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PUZZLES, proved } from '../scripts/games/wuziqi-puzzles.js';
import { proofFaults, solverDigest, TARGET } from '../tools/wuziqi-puzzles.mjs';
import { defences, fewest, threatsOf, winningMove } from '../scripts/games/wuziqi-solve.js';
import { newGame, act, html, think, answer } from '../scripts/games/wuziqi.js';

const N = 15, at = (r, c) => r * N + c;
/* His stone, and the rival's answer (a 习题's rival thinks off the page: think · answer). */
const played = (st, i) => { const s = act(st, { g: 'play', i }).state; return s.wait ? answer(s, think(s)) : s; };
const board = (black, white = []) => {
  const b = new Array(N * N).fill(0);
  for (const [r, c] of black) b[at(r, c)] = 1;
  for (const [r, c] of white) b[at(r, c)] = 2;
  return b;
};

test('every puzzle is proved: five within its n by threats of its kind against any answer, none within n − 1', () => {
  // Exactly what the ladder deals: every puzzle a level's, every level's puzzle in the table.
  const dealt = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8')).series.wuziqi.levels.flatMap((l) => l.puzzles ?? []);
  assert.deepEqual(PUZZLES.map((p) => p.id).sort(), [...dealt].sort(), 'the table holds the ladder\'s puzzles, no more');
  for (const pz of PUZZLES) assert.deepEqual(proofFaults(pz), [], pz.id);
  assert.equal(proved, solverDigest(), 'the table was proved by another solver text: node tools/wuziqi-puzzles.mjs find');
  for (const [kind, ns] of Object.entries(TARGET)) for (const [n, count] of Object.entries(ns)) {
    assert.equal(PUZZLES.filter((p) => p.kind === kind && p.n === Number(n)).length, count, `${kind} in ${n}`);
  }
  assert.equal(new Set(PUZZLES.map((p) => JSON.stringify([p.black, p.white]))).size, PUZZLES.length, 'no two alike');
});

test('the solver: a double three wins in three by threes, never by fours; his own open three undoes it; no answer holds it', () => {
  const b = board([[7, 5], [7, 6], [5, 7], [6, 7]], [[0, 0]]);
  assert.equal(fewest(b, 1, 5, { mode: 'vct' }), 3);
  assert.equal(fewest(b, 1, 5, { mode: 'vcf' }), 0, 'no four to make: no VCF');
  assert.equal(winningMove(b, 1, 3, { mode: 'vct' }), at(7, 7));
  const after = b.slice(); after[at(7, 7)] = 1;
  assert.deepEqual(defences(after, 1), [], 'two open threes: every answer leaves him an open four');
  const countered = board([[7, 5], [7, 6], [5, 7], [6, 7]], [[2, 2], [2, 3], [2, 4]]);
  assert.equal(fewest(countered, 1, 5, { mode: 'vct' }), 0, 'white makes a straight four first');
  assert.ok(threatsOf(b, 1, { mode: 'vcf' }).length === 0 && threatsOf(b, 1, { mode: 'vct' }).includes(at(7, 7)));
});

test('the board plays the proof: laid, refused when no threat, won at exactly the n-th stone, ★★★; 再来一局 the same puzzle', () => {
  for (const pz of PUZZLES) {
    let st = newGame(`pz-${pz.id}`, 1, { puzzle: pz.id, foe: { zh: '褚先生', en: 'Master Chu' } });
    assert.deepEqual([st.puzzle.id, st.limit, st.given, st.side], [pz.id, pz.n, pz.black.length, undefined], pz.id);
    assert.equal(st.board.filter((v) => v === 2).length, pz.white.length);
    const quiet = st.board.findIndex((v, i) => v === 0 && !threatsOf(st.board, 1, { mode: pz.kind }).includes(i));
    const refused = act(st, { g: 'play', i: quiet }).state;
    assert.equal(refused.board[quiet], 0, `${pz.id}: no threat, no stone`);
    assert.match(html(refused), pz.kind === 'vcf' ? /这一手要冲四/ : /这一手要冲四或活三/);
    for (let k = 1; k <= pz.n; k++) {
      const m = winningMove(st.board, 1, pz.n - k + 1, { mode: pz.kind });
      assert.ok(m >= 0, `${pz.id}: the line holds at stone ${k}`);
      st = played(st, m);
      if (k < pz.n) assert.equal(st.outcome, 'open', `${pz.id}: not won before stone ${pz.n}`);
    }
    assert.deepEqual([st.outcome, st.stars], ['won', 3], pz.id);
  }
  // A first stone off the proof (a threat the rival can refute): from there the rival answers by the solver and he never wins.
  const pz = PUZZLES.find((p) => p.kind === 'vct') ?? PUZZLES[0];
  let st = newGame('pz-wrong', 1, { puzzle: pz.id });
  assert.match(html(st), /习题 · /);
  const off = threatsOf(st.board, 1, { mode: pz.kind }).map((i) => played(st, i))
    .find((s) => s.outcome !== 'won' && winningMove(s.board, 1, pz.n - 1, { mode: pz.kind }) < 0);
  assert.ok(off, `${pz.id}: a threat the rival refutes`);
  st = off;
  for (let k = 0; st.outcome === 'open' && k < 40; k++) st = played(st, threatsOf(st.board, 1, { mode: pz.kind })[0]);
  assert.notEqual(st.outcome, 'won', 'a line off the proof does not win');
  assert.ok(['draw', 'lost'].includes(st.outcome), st.outcome);
  const again = act(st, { g: 'again' }).state;
  assert.deepEqual([again.puzzle.id, again.outcome, again.board.filter((v) => v === 1).length], [pz.id, 'open', pz.black.length]);
});
