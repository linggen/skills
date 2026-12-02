#!/usr/bin/env node
// tools/canju-derive.mjs — how the 适情雅趣 endgames of xiangqi-puzzles.js were found and cut. Not run by anything.
//
//   node tools/canju-derive.mjs screen <fen-file> [maxn]   which games (by book number) are a forced mate within maxn
//                                                          (default 5), looking at checking moves only: a screen, not a proof
//   node tools/canju-derive.mjs cut <fen-file> <no> <n>    the positions along game <no>'s solution — a mate in n, n−1 … 1 —
//                                                          red's first winning move, then black's best defence
//
// <fen-file> is the book as FEN, one `[FEN "…"]` line a game, numbered by order (the 551 games of 《适情雅趣》 — a public-domain
// Ming book — as kuiba1949/xiangqi-tools publishes them, fen/shiqingyaqu551.fen). What it prints is only a candidate: a
// puzzle goes into the pool after tools/canju-pool.mjs proves it with the game's own search.
import fs from 'node:fs';
import { parsePos, legalMoves, inCheck, move, redMates, blackReply } from '../scripts/games/xiangqi.js';

const sq = (i) => String.fromCharCode(97 + (i % 9)) + Math.floor(i / 9);
const posOf = (b) => [...b].map((p, i) => (p === '.' ? '' : p + sq(i))).filter(Boolean).join(' ');

/** The games of a FEN file as { no, board } with red to move; the book's first rank is rank 0 (black's back rank). */
export function games(file) {
  const out = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\[FEN "(\S+) (w|b) /);
    if (!m) continue;
    const toks = [];
    m[1].split('/').forEach((row, y) => { let x = 0; for (const ch of row) { if (/\d/.test(ch)) x += +ch; else toks.push(ch + String.fromCharCode(97 + x++) + y); } });
    out.push({ no: out.length + 1, red: m[2] === 'w', board: parsePos(toks.join(' ')) });
  }
  return out;
}

// Red to move mates within k by checks alone (or by leaving black no move)? Found means mate; not found means nothing.
function checksMate(b, k, memo = new Map()) {
  const key = `${b}${k}`;
  if (memo.has(key)) return memo.get(key);
  let found = false;
  for (const [f, t] of legalMoves(b, 'r')) {
    const a = move(b, f, t), replies = legalMoves(a, 'b');
    if (!replies.length) { found = true; break; }
    if (k > 1 && inCheck(a, 'b') && replies.every(([g, h]) => checksMate(move(a, g, h), k - 1, memo))) { found = true; break; }
  }
  memo.set(key, found);
  return found;
}

function winningMoves(b, m) {
  return legalMoves(b, 'r').filter(([f, t]) => {
    const a = move(b, f, t), replies = legalMoves(a, 'b');
    return m === 1 ? !replies.length : replies.every(([g, h]) => redMates(move(a, g, h), m - 1));
  });
}

function main([cmd, file, a, b]) {
  const book = games(file);
  if (cmd === 'screen') {
    for (const g of book.filter((x) => x.red)) for (let k = 1; k <= (+a || 5); k++) if (checksMate(g.board, k)) { console.log(`no ${g.no}: a mate in ${k} by checks`); break; }
    return;
  }
  if (cmd === 'cut') {
    let board = book[+a - 1].board;
    for (let m = +b; m >= 1; m--) {
      const wins = winningMoves(board, m);
      console.log(`n=${m} winning moves ${wins.length} :: ${posOf(board)}`);
      if (m === 1 || !wins.length) return;
      const after = move(board, wins[0][0], wins[0][1]), reply = blackReply(after, m - 1);
      board = move(after, reply[0], reply[1]);
    }
    return;
  }
  console.log('usage: canju-derive.mjs screen <fen-file> [maxn] | cut <fen-file> <no> <n>');
}
if (process.argv[1]?.endsWith('canju-derive.mjs')) main(process.argv.slice(2));
