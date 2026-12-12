#!/usr/bin/env node
// tools/wuziqi-sweep.mjs — the 五子棋 ladder measured: each level (and each story board of the game) played by the human-like
// hands (bots/wuziqi.js handMove: casual, practised and seasoned), GAMES games each, and the share each wins. That share is
// the series' score (tools/series-grade.mjs `rival`: the hands' losses in a hundred) — so a level is graded by how often the
// hands beat it, and the ladder's phases fall by the measure itself (tests/wuziqi-ladder.test.mjs holds the table to the code).
//
//   node tools/wuziqi-sweep.mjs [--games=50] [--only=id,id]   the table, level by level, then each phase's mean
//   node tools/wuziqi-sweep.mjs --write [--only=id,id]        and (re)write tools/wuziqi-sweep.json (rows not run are kept)
//   node tools/wuziqi-sweep.mjs --deals=file.json             a list of { id, …deal } to try before they are levels
//   node tools/wuziqi-sweep.mjs --from=50                     games the table never saw (seeds from 50): the held-out check
//
// Seeded (the game by `sweep-<k>`, the hand by `sweep-hand-<k>`), so a run replays move for move. A clock's pressure is not
// measured (no bot is short of time): tools/series-grade.mjs declares its step.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newGame, act, think, answer } from '../scripts/games/wuziqi.js';
import { HANDS, handMove } from '../scripts/games/bots/wuziqi.js';

export const TABLE = fileURLToPath(new URL('./wuziqi-sweep.json', import.meta.url));
export const GAMES = 50;
export const rng = (seed) => { let a = 0; for (const ch of seed) a = Math.imul(a ^ ch.codePointAt(0), 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* The fields of a deal that change the play (not who the rival is called, nor its face), as one key: a level's row in the
   table, found again by its play alone — a knob changed is a row not yet measured. */
const PLAY = ['ai', 'side', 'limit', 'pits', 'eye', 'rules', 'clock', 'puzzles'];
export const dealKey = (deal) => JSON.stringify(Object.fromEntries(PLAY.filter((k) => deal?.[k] != null).map((k) => [k, deal[k]])));

/* One game of `hand` on the deal: 'won' · 'lost' · 'draw'. */
export function playOut(deal, hand, k) {
  let st = newGame(`sweep-${k}`, 1, deal);
  const r = rng(`sweep-hand-${k}`), me = st.side === 'white' ? 2 : 1;
  for (let n = 0; st.outcome === 'open' && n < 240; n++) {
    const eye = st.eye && !st.board.includes(me) ? st.eye[0] * 15 + st.eye[1] : null;
    const next = act(st, { g: 'play', i: eye ?? handMove(st, hand, r) }).state;
    if (next === st || next.foul) return 'lost'; // a hand that cannot move (never seen; counted against it)
    st = next.wait ? answer(next, think(next)) : next;
  }
  return st.outcome;
}
/* The outcomes of `games` games, one letter each: W won · L lost · D drawn. */
export const outcomesOf = (deal, hand, games = GAMES, from = 0) => Array.from({ length: games }, (_, k) => ({ won: 'W', lost: 'L' }[playOut(deal, hand, from + k)] ?? 'D')).join('');
/* The hands' mean share of wins in a table row. */
export const shareOf = (row) => HANDS.reduce((n, h) => n + [...row.outcomes[h]].filter((c) => c === 'W').length / row.outcomes[h].length, 0) / HANDS.length;
export const readTable = () => (fs.existsSync(TABLE) ? JSON.parse(fs.readFileSync(TABLE, 'utf8')) : { rows: {} });

/* What is measured: every level of the series, and every story board of the game (its own deal). */
export async function dealsToMeasure() {
  const { loadContent } = await import('../scripts/content.mjs');
  const { knobDeal, seriesLevels, storyBoards } = await import('../scripts/rules/series.mjs');
  const content = loadContent();
  const levels = seriesLevels(content, 'wuziqi').map(({ level }) => ({ id: level.id, grade: level.grade, score: level.score, deal: knobDeal(content, 'wuziqi', level) }));
  const story = storyBoards(content, 'wuziqi').map((b) => ({ id: b.task, grade: 'story', score: '', deal: b.level }));
  return [...levels, ...story];
}

async function main() {
  const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
  const games = Number(arg('games', GAMES)), from = Number(arg('from', 0)), only = arg('only', '')?.split(',').filter(Boolean), write = process.argv.includes('--write');
  let rows = arg('deals') ? JSON.parse(fs.readFileSync(arg('deals'), 'utf8')).map((d) => ({ id: d.id, grade: d.grade ?? '', score: '', deal: d })) : await dealsToMeasure();
  if (only?.length) rows = rows.filter((r) => only.includes(r.id));
  const table = readTable(), phases = new Map();
  for (const r of rows) {
    const t = Date.now(), outcomes = Object.fromEntries(HANDS.map((h) => [h, outcomesOf(r.deal, h, games, from)]));
    const row = { ids: [r.id], outcomes }, share = shareOf(row);
    console.log(`${r.id.padEnd(26)} ${String(r.grade).padEnd(17)} ${String(r.score).padEnd(4)} ${HANDS.map((h) => `${h} ${String([...outcomes[h]].filter((c) => c === 'W').length).padStart(2)}/${games}`).join('  ')}  mean ${(100 * share).toFixed(1)}%  (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    if (!phases.has(r.grade)) phases.set(r.grade, []);
    phases.get(r.grade).push(share);
    const key = dealKey(r.deal), was = table.rows[key];
    table.rows[key] = { ids: [...new Set([...(was?.ids ?? []), r.id])].sort(), outcomes };
  }
  console.log([...phases].map(([g, m]) => `${g} ${(100 * m.reduce((a, b) => a + b, 0) / m.length).toFixed(1)}%`).join(' · '));
  if (!write) return;
  if (from) throw new Error('--write keeps the games from seed 0 only');
  // Rows no level or story board plays any more go; each kept row names the levels that play it now.
  const now = await dealsToMeasure(), byKey = new Map();
  for (const r of now) byKey.set(dealKey(r.deal), [...(byKey.get(dealKey(r.deal)) ?? []), r.id]);
  const kept = Object.fromEntries(Object.entries(table.rows).filter(([k]) => byKey.has(k)).map(([k, row]) => [k, { ...row, ids: byKey.get(k).sort() }]).sort(([a], [b]) => a.localeCompare(b)));
  const out = { _about: 'tools/wuziqi-sweep.mjs --write: each 五子棋 level and story board (by its play: dealKey) played by the hands, `games` games each; W won · L lost · D drawn. tools/series-grade.mjs `rival` reads the share; tests/wuziqi-ladder.test.mjs replays a few against the code.', games, hands: HANDS, rows: kept };
  fs.writeFileSync(TABLE, `${JSON.stringify(out, null, 1)}\n`);
  console.log(`wrote ${Object.keys(kept).length} rows to tools/wuziqi-sweep.json${now.some((r) => !kept[dealKey(r.deal)]) ? ` — not yet measured: ${now.filter((r) => !kept[dealKey(r.deal)]).map((r) => r.id).join(' ')}` : ''}`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
