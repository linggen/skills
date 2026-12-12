#!/usr/bin/env node
// tools/wuziqi-puzzles.mjs — 五子棋习题: found, proved, written (the review § 4.3 #8; Hanli 2026-12-06: 「越往后, 花样越多, 难度越高」).
//
//   node tools/wuziqi-puzzles.mjs find    play seeded games (the steady rival against itself), keep the positions where the side
//                                         to move forces five in exactly n by fours (VCF) or by fours and threes (VCT), prove
//                                         each, and (re)write scripts/games/wuziqi-puzzles.js — TARGET of each kind and n
//   node tools/wuziqi-puzzles.mjs prove   prove every puzzle in the table again (and print the time each took); all proved, stamp
//                                         the table with the solver as it stands
//   node tools/wuziqi-puzzles.mjs check   prove every puzzle, and say whether the table was made by today's solver
//
// A puzzle is PROVED (proofFaults: none) when, with black to move (the side that forces; colours swapped where it was white):
//   - neither side has a five on the board, nor a point that makes one (no four standing: his every stone is his own threat);
//   - black forces five within n of his stones, each a threat of the puzzle's kind (games/wuziqi-solve.js: fours — VCF — or
//     fours and threes — VCT; white may answer anything), and not within n − 1;
//   - a VCT puzzle has no VCF within n (it needs a three). A VCF puzzle may have a quicker way by threes: the board takes only
//     fours there (its name says so), and by fours it is exactly n.
// The solver's rule is the board's (games/wuziqi.js refuses a stone that is no threat of the kind), so the proof is of the game
// he plays. The table carries `proved`, a digest of the solver's text (games/wuziqi-solve.js and wuziqi-shape.js): a change
// to either fails tests/wuziqi-puzzles.test.mjs until `find` (or `prove` then `find`) is run again.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { aiMove, isFive } from '../scripts/games/wuziqi.js';
import { fivesOf, wins, winningMove } from '../scripts/games/wuziqi-solve.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '../scripts/games/wuziqi-puzzles.js');
const SOLVER = ['../scripts/games/wuziqi-solve.js', '../scripts/games/wuziqi-shape.js'].map((f) => path.join(HERE, f));
const N = 15;
/* How many of each: kind → n → count. */
export const TARGET = { vcf: { 3: 4, 5: 4 }, vct: { 3: 4, 5: 4 } }; // the ladder's four 习题 levels (games.json series.wuziqi)
const MAX_STONES = 44, SEEDS = 1500;

export function solverDigest() {
  const h = crypto.createHash('sha1');
  for (const f of SOLVER) h.update(fs.readFileSync(f));
  return h.digest('hex').slice(0, 12);
}

const boardOf = (pz) => {
  const b = new Array(N * N).fill(0);
  for (const [r, c] of pz.black) b[r * N + c] = 1;
  for (const [r, c] of pz.white) b[r * N + c] = 2;
  return b;
};
/* Why a puzzle is not proved: [] when it is. */
export function proofFaults(pz) {
  const b = boardOf(pz), o = { mode: pz.kind }, out = [];
  if (fivesOf(b, 1).length || fivesOf(b, 2).length) out.push('a four stands on the board');
  for (let i = 0; i < N * N; i++) if (b[i] && isFive(b, i, b[i])) { out.push('a five stands on the board'); break; }
  if (out.length) return out;
  if (!wins(b, 1, pz.n, o)) out.push(`no forced five within ${pz.n}`);
  else if (wins(b, 1, pz.n - 1, o)) out.push(`a five within ${pz.n - 1}`);
  if (pz.kind === 'vct' && wins(b, 1, pz.n, { mode: 'vcf' })) out.push(`fours alone do it within ${pz.n}`);
  return out;
}

/* ── find ── */
const rng = (seed) => { let a = 0; for (const ch of seed) a = Math.imul(a ^ ch.codePointAt(0), 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const cellsOf = (b, who, swap) => b.flatMap((v, i) => (v === (swap ? 3 - who : who) ? [[Math.floor(i / N), i % N]] : []));
/* The positions of one seeded game, the side to move each time: the steady rival (ai3) on both sides, its first moves loose. */
function* positions(seed) {
  const b = new Array(N * N).fill(0), r = rng(`wuziqi-puzzle-${seed}`);
  let who = 1;
  for (let ply = 0; ply < 70; ply++) {
    if (ply >= 8) yield { b: b.slice(), who };
    const i = ply < 6 ? aiMove(b, 1, r, who) : aiMove(b, r() < 0.3 ? 2 : 3, r, who);
    if (i < 0) return;
    b[i] = who;
    if (isFive(b, i, who)) return;
    who = 3 - who;
  }
}
/* The kind and n a position is a puzzle of, else null. */
function classify(b, who, want) {
  if (fivesOf(b, 1).length || fivesOf(b, 2).length) return null;
  const top = (k) => Math.max(...Object.keys(TARGET[k]).filter((n) => want(k, Number(n))).map(Number), 0);
  let vcf = 0;
  for (let n = 2; n <= top('vcf'); n++) if (wins(b, who, n, { mode: 'vcf' })) { vcf = n; break; }
  if (vcf >= 3) return { kind: 'vcf', n: vcf };
  if (vcf) return null; // a win in two: no puzzle
  for (let n = 3; n <= top('vct'); n++) if (wins(b, who, n, { mode: 'vct' })) return { kind: 'vct', n }; // no VCT bin open: none read
  return null;
}
function find() {
  const got = { vcf: {}, vct: {} }, rows = [];
  const want = (k, n) => (TARGET[k][n] ?? 0) > (got[k][n] ?? 0);
  const full = () => Object.entries(TARGET).every(([k, ns]) => Object.entries(ns).every(([n, c]) => (got[k][n] ?? 0) >= c));
  const seen = new Set();
  for (let seed = 0; seed < SEEDS && !full(); seed++) {
    for (const { b, who } of positions(seed)) {
      if (b.filter(Boolean).length > MAX_STONES) break;
      const c = classify(b, who, want);
      if (!c) continue;
      // a slow VCF is a puzzle of its n only where threes are no quicker (checked by proofFaults)
      if (!want(c.kind, c.n)) continue;
      const pz = { kind: c.kind, n: c.n, black: cellsOf(b, 1, who === 2), white: cellsOf(b, 2, who === 2) };
      const key = JSON.stringify([pz.black, pz.white]);
      if (seen.has(key)) continue;
      const t = Date.now(), faults = proofFaults(pz);
      if (faults.length) continue;
      seen.add(key);
      const first = winningMove(boardOf(pz), 1, pz.n, { mode: pz.kind });
      const n0 = (got[c.kind][c.n] = (got[c.kind][c.n] ?? 0) + 1);
      const id = `${c.kind}${c.n}-${String.fromCharCode(96 + n0)}`;
      rows.push({ id, ...pz, first: [Math.floor(first / N), first % N], seed });
      console.log(`${id}  seed ${seed}  ${pz.black.length + pz.white.length} stones  proved in ${Date.now() - t} ms`);
      write(rows); // as it goes: a long search leaves what it found
      break; // one puzzle a game
    }
  }
  write(rows);
  console.log(`wrote ${rows.length} puzzles to scripts/games/wuziqi-puzzles.js`);
  if (!full()) console.log(`short of the target after ${SEEDS} games:`, JSON.stringify(got));
}
function write(found) {
  const rows = [...found].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  const lines = rows.map((p) => `  ${JSON.stringify({ id: p.id, kind: p.kind, n: p.n, black: p.black, white: p.white, first: p.first })},`);
  fs.writeFileSync(OUT, `// generated by tools/wuziqi-puzzles.mjs find — do not edit. Each a position from a seeded game of the steady rival against
// itself, black to move (colours swapped where it was white's): five within \`n\` of his stones, each a threat of its \`kind\`
// (vcf: fours; vct: fours and threes), and not within n − 1 — proved by games/wuziqi-solve.js (\`proved\`: its text's digest).
// \`first\`: a first stone that wins.
export const proved = '${solverDigest()}';
export const PUZZLES = [
${lines.join('\n')}
];
`);

}

async function proveAll() {
  const { PUZZLES, proved } = await import(`${OUT}?t=${Date.now()}`);
  let bad = 0;
  for (const pz of PUZZLES) {
    const t = Date.now(), f = proofFaults(pz);
    if (f.length) bad++;
    console.log(`${pz.id.padEnd(8)} ${f.length ? `FAULT ${f.join('; ')}` : 'proved'}  ${Date.now() - t} ms`);
  }
  return { bad, stale: proved !== solverDigest(), PUZZLES };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  if (cmd === 'find') find();
  else if (cmd === 'prove' || cmd === 'check') {
    const { bad, stale, PUZZLES } = await proveAll();
    if (cmd === 'check' && stale) console.log('the table was proved by another solver text: run prove (or find)');
    // prove: every puzzle proved again by the solver as it stands — the table is stamped with its text (none found anew).
    if (cmd === 'prove' && !bad && stale) { write(PUZZLES); console.log('stamped the table with this solver'); }
    process.exit(bad || (cmd === 'check' && stale) ? 1 : 0);
  } else console.log('usage: node tools/wuziqi-puzzles.mjs find | prove | check');
}
