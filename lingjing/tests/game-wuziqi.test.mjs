import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meta, newGame, html, act, isFive, fiveAt, starsFor, sounds, QUICK, STEADY } from '../scripts/games/wuziqi.js';
import { pick as casualPick } from '../scripts/games/bots/wuziqi.js';

const N = 15;
const idx = (r, c) => r * N + c;

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
}

function withStones(level, black, white, seed = 's', opts = {}) {
  const st = newGame(seed, level, opts);
  for (const [r, c] of black) st.board[idx(r, c)] = 1;
  for (const [r, c] of white) st.board[idx(r, c)] = 2;
  st.moves = black.length + white.length;
  return st;
}

test('meta and fresh state', () => {
  assert.equal(meta.id, 'wuziqi');
  const st = newGame('x', 2);
  assert.equal(st.board.length, N * N);
  assert.equal(st.outcome, 'open');
  assert.equal(st.ai, 3, 'the rival one step above the realm\'s level');
  assert.equal(newGame('x', 1).ai, 2);
  assert.equal(newGame('x', 3).ai, 4);
  assert.equal(newGame('x', 3, { ai: 2 }).ai, 2, 'a story board names its rival outright');
  assert.equal(newGame('x', 1, { ai: 9 }).ai, 4);
  assert.deepEqual(JSON.parse(JSON.stringify(st)), st);
});

test('five detection in all four directions, and six counts', () => {
  const lines = {
    horizontal: [[5, 1], [5, 2], [5, 3], [5, 4], [5, 5]],
    vertical: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    diagonal: [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4]],
    anti: [[2, 10], [3, 9], [4, 8], [5, 7], [6, 6]],
    six: [[9, 0], [9, 1], [9, 2], [9, 3], [9, 4], [9, 5]],
  };
  for (const [name, cells] of Object.entries(lines)) {
    const b = new Array(N * N).fill(0);
    for (const [r, c] of cells) b[idx(r, c)] = 1;
    for (const [r, c] of cells) assert.ok(isFive(b, idx(r, c), 1), name);
    b[idx(...cells[2])] = 0;
    assert.ok(!isFive(b, idx(...cells[0]), 1), `${name} broken`);
  }
});

test('player making five wins via act', () => {
  const st = withStones(1, [[5, 1], [5, 2], [5, 3], [5, 4]], [[0, 0], [0, 10], [10, 0], [10, 10]]);
  const r = act(st, { g: 'play', i: idx(5, 5) });
  assert.equal(r.won, true);
  assert.equal(r.state.outcome, 'won');
  assert.match(html(r.state), /你胜了/);
  assert.match(html(r.state, 'en'), /You win/);
  assert.equal(r.state.won, true, 'the host reads state.won (mount.js, held wins)');
  assert.equal(act(r.state, { g: 'play', i: idx(9, 9) }).state, r.state, 'no move after the end — the same state, so the host rings');
});

test('the win: stars by his stones, the five drawn, the task\'s line said', () => {
  assert.equal(starsFor(QUICK), 3);
  assert.equal(starsFor(QUICK + 1), 2);
  assert.equal(starsFor(STEADY), 2);
  assert.equal(starsFor(STEADY + 1), 1);
  const st = withStones(1, [[5, 1], [5, 2], [5, 3], [5, 4]], [[0, 0], [0, 10], [10, 0], [10, 10]], 's', { solved: { zh: '阵眼按下去了。', en: 'The eye goes down.' } });
  const r = act(st, { g: 'play', i: idx(5, 5) });
  assert.equal(r.state.stars, 3);
  assert.deepEqual(r.state.line, [idx(5, 1), idx(5, 2), idx(5, 3), idx(5, 4), idx(5, 5)]);
  assert.equal((html(r.state).match(/is-win/g) || []).length, 5);
  assert.match(html(r.state), /阵眼按下去了。/);
  assert.match(html(r.state, 'en'), /The eye goes down\./);
  assert.match(html(r.state), /★★★/);
  const b = new Array(N * N).fill(0);
  for (const c of [3, 4, 5, 6, 7, 8]) b[idx(2, c)] = 2;
  assert.equal(fiveAt(b, idx(2, 5), 2).length, 6, 'six in a row is drawn whole');
  assert.equal(fiveAt(b, idx(9, 9), 2), null);
});

test('a loss names the rival (the 阵), draws its five, and deals 再来一局 at the same rival', () => {
  const st = withStones(1, [[5, 2], [5, 3], [5, 4], [0, 5]], [[8, 1], [8, 2], [8, 3], [8, 4]], 'r', { ai: 2, rival: { zh: '阵', en: 'The binding' } });
  const lost = act(st, { g: 'play', i: idx(5, 5) }).state;
  assert.equal(lost.outcome, 'lost');
  assert.match(html(lost), /阵连成了五子/);
  assert.match(html(lost, 'en'), /The binding made five/);
  assert.equal((html(lost).match(/is-win/g) || []).length, 5);
  const again = act(lost, { g: 'again' }).state;
  assert.equal(again.ai, 2);
  assert.deepEqual(again.rival, { zh: '阵', en: 'The binding' });
});

test('a board dealt before 10-19 (level, no ai) still plays, one step above its level', () => {
  const old = { game: 'wuziqi', seed: 'o', base: 'o', again: 0, level: 1, board: new Array(N * N).fill(0), turn: 'black', outcome: 'open', last: null, moves: 0 };
  const r = act(old, { g: 'play', i: idx(7, 7) });
  assert.equal(r.state.moves, 2);
  assert.equal(r.state.board.filter(Boolean).length, 2);
});

test('the rival rises: a casual hand wins most against 公道 (2), and fewer against each stronger one', () => {
  // Node sims on fixed seeds (bots/wuziqi.js, a casual eye: no lookahead, no 跳三).
  const rng = (seed) => { let a = 0; for (const ch of seed) a = Math.imul(a ^ ch.codePointAt(0), 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const wins = (ai) => {
    let n = 0;
    for (let k = 0; k < 24; k++) {
      let st = newGame(`rise-${k}`, 1, { ai });
      const r = rng(`hand-${k}`);
      while (st.outcome === 'open') st = act(st, { g: 'play', i: casualPick(st.board, r) }).state;
      if (st.outcome === 'won') n++;
    }
    return n;
  };
  const [one, two, three] = [wins(1), wins(2), wins(3)];
  assert.ok(one > two && two > three, `wins 1:${one} 2:${two} 3:${three}`);
});

for (const level of [1, 2, 3]) {
  test(`level ${level} blocks a four`, () => {
    // Black has 3 on row 5 (cols 2-4), plays col 5 → four with col 1 and col 6 open ends; one gets blocked.
    const st = withStones(level, [[5, 2], [5, 3], [5, 4]], [[0, 0], [10, 10], [0, 10]]);
    const r = act(st, { g: 'play', i: idx(5, 5) });
    const w = r.state.last.i;
    assert.ok(w === idx(5, 1) || w === idx(5, 6), `blocked at ${w}`);
  });

  test(`level ${level} takes its own win over blocking`, () => {
    const st = withStones(level, [[5, 2], [5, 3], [5, 4], [0, 5]], [[8, 1], [8, 2], [8, 3], [8, 4]]);
    const r = act(st, { g: 'play', i: idx(5, 5) });
    assert.equal(r.state.outcome, 'lost');
    assert.ok([idx(8, 0), idx(8, 5)].includes(r.state.last.i));
    assert.match(html(r.state), /对手连成了五子/);
    assert.match(html(r.state), /data-g="again"/);
  });
}

test('determinism: same seed and moves give the same game', () => {
  const play = () => {
    let st = newGame('seed-7', 2);
    for (const i of [60, 61, 49, 71, 38]) if (st.board[i] === 0) st = act(st, { g: 'play', i }).state;
    const { at, ...rest } = st; // `at`: when the last move was made (the drop-in plays only for a fresh one)
    return rest;
  };
  assert.deepEqual(play(), play());
});

// Scripted player: win > block white's five > extend its own longest line (centre-first ties).
function scripted(board) {
  const count = (i, who) => {
    let best = 0;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
      let n = 1;
      for (const s of [1, -1]) {
        let r = Math.floor(i / N) + dr * s, c = (i % N) + dc * s;
        while (r >= 0 && r < N && c >= 0 && c < N && board[r * N + c] === who) { n++; r += dr * s; c += dc * s; }
      }
      best = Math.max(best, n);
    }
    return best;
  };
  let pick = -1, score = -1;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== 0) continue;
    const r = Math.floor(i / N), c = i % N;
    let s = count(i, 1) * 100 - (Math.abs(r - 5) + Math.abs(c - 5));
    if (count(i, 1) >= 5) s += 1e6;
    else if (count(i, 2) >= 5) s += 1e5;
    if (s > score) { score = s; pick = i; }
  }
  return pick;
}

test('a scripted player beats level 1 within 30 moves; AI never plays on an occupied cell', () => {
  let wins = 0;
  for (let k = 0; k < 8; k++) {
    let st = newGame(`seed-${k}`, 1, { ai: 1 });
    for (let m = 0; m < 30 && st.outcome === 'open'; m++) {
      const i = scripted(st.board);
      const before = st.board;
      const r = act(st, { g: 'play', i });
      if (r.state.last.by === 'white') {
        const w = r.state.last.i;
        assert.equal(before[w], 0, 'white played an occupied cell');
        assert.notEqual(w, i);
        assert.equal(r.state.board.filter((v) => v !== 0).length, before.filter((v) => v !== 0).length + 2);
      }
      st = r.state;
      if (r.won) wins++;
    }
  }
  assert.ok(wins >= 1, `scripted player won ${wins} of 8`);
});

test("'again' after a loss deals a fresh board at the same level", () => {
  const st = withStones(2, [[5, 2], [5, 3], [5, 4], [0, 5]], [[8, 1], [8, 2], [8, 3], [8, 4]], 'base');
  const lost = act(st, { g: 'play', i: idx(5, 5) }).state;
  assert.equal(lost.outcome, 'lost');
  assert.equal(act(lost, { g: 'play', i: idx(1, 1) }).state, lost, 'no moves after the end');
  const r = act(lost, { g: 'again' });
  assert.equal(r.won, false);
  assert.equal(r.state.outcome, 'open');
  assert.equal(r.state.ai, 3);
  assert.equal(r.state.again, 1);
  assert.equal(r.state.seed, 'base|again1');
  assert.ok(r.state.board.every((v) => v === 0));
  assert.match(html(r.state), /data-g="play" data-i="0"/);
  // 'again' is refused while a game is open.
  assert.equal(act(r.state, { g: 'again' }).state, r.state);
});

test('act never mutates its input; illegal moves return the same state', () => {
  const st = deepFreeze(newGame('frozen', 3));
  const r = act(st, { g: 'play', i: 60 });
  assert.equal(r.state.board[60], 1);
  assert.equal(st.board[60], 0);
  const f = deepFreeze(r.state);
  assert.equal(act(f, { g: 'play', i: 60 }).state, f);
  assert.equal(act(f, { g: 'play', i: 999 }).state, f);
  assert.equal(act(f, { g: 'nope' }).state, f);
  const r2 = act(f, { g: 'play', i: 0 });
  assert.equal(r2.state.moves, 4);
});

test('html: every point is a play button (a stone too: refused, so the host rings); last move marked', () => {
  let st = newGame('h', 1);
  st = act(st, { g: 'play', i: 60 }).state;
  const out = html(st);
  assert.equal((out.match(/data-g="play"/g) || []).length, N * N);
  assert.equal((out.match(/is-taken/g) || []).length, 2);
  assert.equal(act(st, { g: 'play', i: 60 }).state, st, 'a stone tapped: the same state back');
  assert.equal((out.match(/is-last/g) || []).length, 1);
  assert.match(out, /你执黑落子/);
  assert.doesNotMatch(out, /data-g="again"/);
});

/* ── The ladder's rules (2026-12-11, games.json series.wuziqi): who opens, a stone limit, pits, 困阵's eye, the person ── */
test('side white: the rival opens as black at the centre, he answers as white, and his five wins', () => {
  const st = newGame('w', 1, { ai: 2, side: 'white' });
  assert.equal(st.board[idx(7, 7)], 1, 'the rival opens at the centre');
  assert.deepEqual([st.moves, st.turn, st.side], [1, 'white', 'white']);
  assert.match(html(st), /你执白落子/);
  assert.match(html(st), /is-me-w/);
  const r = act(st, { g: 'play', i: idx(7, 8) }).state;
  assert.equal(r.board[idx(7, 8)], 2, 'his stone is white');
  assert.equal(r.last.by, 'black', 'the rival answers as black');
  assert.deepEqual(sounds(st, r), ['place', 'reply']);
  const win = withStones(1, [[0, 0], [0, 14], [14, 0], [14, 14], [12, 12]], [[5, 1], [5, 2], [5, 3], [5, 4]], 'w2', { ai: 1, side: 'white' });
  const done = act(win, { g: 'play', i: idx(5, 5) });
  assert.equal(done.won, true);
  assert.equal(done.state.stars, 3);
});

test('a stone limit: no five by his limit-th stone is a draw, said so; 再来一局 keeps the limit; stars close in with it', () => {
  let st = newGame('l', 1, { ai: 1, limit: 2 });
  assert.match(html(st), /还剩 2 手/);
  st = act(st, { g: 'play', i: idx(0, 0) }).state;
  assert.match(html(st), /还剩 1 手/);
  st = act(st, { g: 'play', i: idx(14, 14) }).state;
  assert.equal(st.outcome, 'draw');
  assert.match(html(st), /2 手下完，没连成五子/);
  assert.match(html(st, 'en'), /2 stones down, no five/);
  const again = act(st, { g: 'again' }).state;
  assert.deepEqual([again.limit, again.outcome, again.again], [2, 'open', 1]);
  assert.deepEqual([5, 6, 7, 8, 9].map((n) => starsFor(n, 9)), [3, 3, 2, 1, 1]);
  assert.equal(starsFor(QUICK, 0), 3, 'no limit: the marks as before');
});

test('pits: stones no one owns, a wall to every line, drawn as pebbles, never a point to play', () => {
  const st = newGame('p', 1, { ai: 2, pits: [[5, 5], [9, 9]] });
  assert.deepEqual([st.board[idx(5, 5)], st.board[idx(9, 9)]], [3, 3]);
  assert.equal(act(st, { g: 'play', i: idx(5, 5) }).state, st, 'a pit refuses a stone');
  assert.equal((html(st).match(/is-pit/g) || []).length, 2);
  const b = new Array(N * N).fill(0);
  for (const c of [1, 2, 4, 5]) b[idx(3, c)] = 1;
  b[idx(3, 3)] = 3;
  assert.ok(!isFive(b, idx(3, 2), 1), 'a pit breaks the line');
  assert.equal(act(act(st, { g: 'play', i: idx(7, 7) }).state, { g: 'nope' }).state.board.filter((v) => v === 3).length, 2, 'the pits stay through the game');
});

test('the eye (困阵): his first stone only there, ringed; pressed, the pits lift and the rival answers', () => {
  const ring = [[6, 6], [6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [8, 7], [8, 8]];
  const st = newGame('e', 1, { ai: 2, rival: { zh: '阵', en: 'The binding' }, pits: ring, eye: [7, 7] });
  assert.match(html(st), /你先按正中的阵眼/);
  assert.equal((html(st).match(/is-eye/g) || []).length, 1);
  assert.equal(act(st, { g: 'play', i: idx(0, 0) }).state, st);
  const r = act(st, { g: 'play', i: idx(7, 7) }).state;
  assert.equal(r.board.filter((v) => v === 3).length, 0);
  assert.equal(r.moves, 2);
  assert.doesNotMatch(html(r), /is-eye/);
  assert.doesNotMatch(html(r), /g-wuziqi-face/, 'the 阵 has no face');
  const lost = { ...r, outcome: 'lost' };
  assert.equal(act(lost, { g: 'again' }).state.board.filter((v) => v === 3).length, 8, '再来一局 sets the eight again');
});

test('the person: the level\'s foe and face in the foot; a board\'s own rival stands in for both', () => {
  const st = newGame('f', 1, { ai: 1, foe: { zh: '孙二狗', en: 'Sun Ergou' }, face: 'art/people/sunergou.webp' });
  assert.match(html(st), /<img class="g-wuziqi-face" src="[^"]*worlds\/jiuding\/art\/people\/sunergou\.webp"/);
  assert.match(html(st, 'en'), /Sun Ergou/);
  const lost = act(withStones(1, [[5, 2], [5, 3], [5, 4], [0, 5]], [[8, 1], [8, 2], [8, 3], [8, 4]], 'f2', { ai: 1, foe: { zh: '孙二狗', en: 'Sun Ergou' }, face: 'art/people/sunergou.webp' }), { g: 'play', i: idx(5, 5) }).state;
  assert.match(html(lost), /孙二狗连成了五子/);
  assert.equal(act(lost, { g: 'again' }).state.face, 'art/people/sunergou.webp', '再来一局 meets the same person');
  const own = newGame('f3', 1, { rival: { zh: '阵' }, foe: { zh: '孙二狗' }, face: 'art/people/sunergou.webp' });
  assert.deepEqual([own.rival, own.face], [{ zh: '阵' }, undefined]);
  assert.equal(newGame('f4', 1, { foe: { zh: 'x' }, face: '../../etc/x.webp' }).face, undefined, 'only a portrait path');
});
