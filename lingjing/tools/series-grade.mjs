// tools/series-grade.mjs — every level of a small game's series graded on the realm phases, from the story alone
// (rules/series.mjs; Hanli 2026-12-06: 「给小游戏每个关卡也加一个境界」 · every number from a formula, none hand-set).
//
//   node tools/series-grade.mjs           print the table and write `grade` · `score` into games.json's levels
//   node tools/series-grade.mjs --check   print, write nothing; exit 1 when a level's grade or score is stale
//
// A level's grade is the higher of two phases:
//   - its ELEMENT phase: the phase of the scene where the story first shows its newest element (rules/series.mjs
//     scenePhase · taughtAt) — nothing is graded below where the book teaches it;
//   - its PRESSURE phase: its score (the registry's `score`, rules/series.mjs SCORES) against the story's own boards —
//     each phase's anchor is the lowest score the story deals in that phase; a level takes the phase of the highest
//     anchor its score reaches (below every anchor: the lowest phase).
// The anchors must rise phase by phase (tests/series.test.mjs): a story whose phases do not get denser cannot grade.
// Measured first (2026-12-06): the human-like hand's (tools/board-bots.mjs) share of deaths does not read difficulty —
// it never dies on 最后一罚 (古八) and dies on nine tries in ten on 吸四吐六 (今 · 二) — so the score is the formula.
// games.json is laid out by hand: the two fields are patched in place after each level's `id`, nothing else is rewritten.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { phaseScale } from '../scripts/state.mjs';
import { SCORES, elementsOf, scenePhase, seriesLevels, seriesOf, storyBoards, taughtAt } from '../scripts/rules/series.mjs';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../worlds/jiuding/games.json');

/* One series graded: the anchors, each element's phase, and every level's `{ id, grade, score, element, pressure }`. */
export function gradesOf(content, game) {
  const spec = seriesOf(content, game), scale = phaseScale(content);
  const score = level => SCORES[spec.score](level, elementsOf(spec, level));
  const story = storyBoards(content, game).map(b => ({ ...b, score: score(b.level) }));
  const anchors = [];
  for (const b of story) {
    const a = anchors.find(x => x.phase === b.phase);
    if (a) a.score = Math.min(a.score, b.score); else anchors.push({ phase: b.phase, score: b.score });
  }
  anchors.sort((a, b) => a.phase - b.phase);
  const taught = taughtAt(content, game);
  const elements = new Map([...taught].map(([k, scene]) => [k, scenePhase(content, scene)]));
  const levels = seriesLevels(content, game).map(({ level }) => {
    const els = elementsOf(spec, level), untaught = els.filter(k => !elements.has(k));
    const element = untaught.length ? Infinity : Math.max(0, ...els.map(k => elements.get(k)));
    const s = score(level), pressure = anchors.filter(a => s >= a.score).at(-1)?.phase ?? 0;
    const g = Math.max(element, pressure);
    return { id: level.id, grade: scale[g]?.id ?? null, score: s, element, pressure, untaught, was: { grade: level.grade ?? null, score: level.score ?? null } };
  });
  return { scale, story, anchors, elements, levels };
}

/* The file's text with every level's two fields set (after its `"id": "<id>",`). */
export function patched(text, levels) {
  let out = text;
  for (const l of levels) {
    // either layout the file uses: `"id": "x",` or `"id":"x",`
    const key = new RegExp(`"id": ?${JSON.stringify(l.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},`, 'g'), hits = [...out.matchAll(key)];
    if (hits.length !== 1) throw new Error(`${l.id}: not exactly one level of that id in games.json`);
    const from = hits[0].index + hits[0][0].length, rest = out.slice(from), old = rest.match(/^ ?"grade": ?"[^"]*", ?"score": ?[\d.]+,/);
    out = out.slice(0, from) + ` "grade": ${JSON.stringify(l.grade)}, "score": ${l.score},` + rest.slice(old ? old[0].length : 0);
  }
  return out;
}

function main() {
  const check = process.argv.includes('--check'), content = loadContent();
  let stale = 0, all = [];
  for (const game of Object.keys(content.games?.series ?? {})) {
    const g = gradesOf(content, game), name = i => g.scale[i]?.name.zh ?? String(i);
    console.log(`${game}: anchors ${g.anchors.map(a => `${name(a.phase)} ${a.score}`).join(' · ')}`);
    console.log(`  elements ${[...g.elements].map(([k, p]) => `${k} ${name(p)}`).join(' · ')}`);
    for (const l of g.levels) {
      const bad = l.grade !== l.was.grade || l.score !== l.was.score;
      if (bad) stale++;
      if (l.untaught.length) { console.log(`  ${l.id}: elements the story never shows: ${l.untaught.join(' ')}`); stale++; }
      console.log(`  ${l.id.padEnd(16)} ${String(l.score).padEnd(6)} element ${name(l.element).padEnd(8)} pressure ${name(l.pressure).padEnd(8)} → ${name(g.scale.findIndex(p => p.id === l.grade))}${bad ? `  (was ${l.was.grade} ${l.was.score})` : ''}`);
    }
    all = all.concat(g.levels.filter(l => !l.untaught.length));
    // What a place may deal at each phase (his phase or the one below, rules/series.mjs windowOf, every thing taught):
    // a phase with none sits the series' places out of the draw there — reported, never filled with an easier level.
    const graded = g.levels.map(l => g.scale.findIndex(p => p.id === l.grade)), top = Math.max(...graded);
    const windows = g.scale.slice(0, top + 3).map((p, P) => `${p.name.zh} ${graded.filter(x => x >= Math.max(0, P - 1) && x <= P).length}`);
    console.log(`  a place deals from: ${windows.join(' · ')}${windows.some(w => w.endsWith(' 0')) ? ' — 0: the series sits out there' : ''}`);
  }
  if (check) { if (stale) { console.log(`${stale} stale — run: node tools/series-grade.mjs`); process.exit(1); } return; }
  fs.writeFileSync(FILE, patched(fs.readFileSync(FILE, 'utf8'), all));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
