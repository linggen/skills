// tools/series-grade.mjs — every level of a small game's series graded on the realm phases, from the story alone
// (rules/series.mjs; Hanli 2026-12-06: 「给小游戏每个关卡也加一个境界」 · every number from a formula, none hand-set).
//
//   node tools/series-grade.mjs           print the table and write `grade` · `score` into games.json's levels
//   node tools/series-grade.mjs --check   print, write nothing; exit 1 when a level's grade or score is stale
//
// A level's grade is the higher of two phases:
//   - its ELEMENT phase: the phase of the scene where the story first shows its newest element (rules/series.mjs
//     scenePhase · taughtAt) — nothing is graded below where the book teaches it (none for a series without elements); a
//     series the story never meets that teaches its own (`teach: "levels"`: 残局's mate patterns) shows an element at the
//     lowest pressure of its levels that hold it (rules/series.mjs ownTaught);
//   - its PRESSURE phase: its score (the registry's `score`, SCORES below) against the story's own boards — each phase's
//     anchor is the lowest score the story deals in that phase; a level takes the phase of the highest anchor its score
//     reaches (below every anchor: the lowest phase). The anchors must rise phase by phase (tests/series.test.mjs).
//     A game the story meets too seldom to anchor it (五子棋 once, 象棋 never) DECLARES its anchors instead: the registry's
//     `bands` (phase id → the least score of that phase), read the same way — the one number per phase set by hand, and
//     shown as declared; every story board of the game must still grade at or below its own scene (`story` below).
// Measured first (2026-12-06): the human-like hand's (tools/board-bots.mjs) share of deaths does not read difficulty —
// it never dies on 最后一罚 (古八) and dies on nine tries in ten on 吸四吐六 (今 · 二) — so the score is the formula.
// games.json is laid out by hand: the two fields are patched in place after each level's `id`, nothing else is rewritten.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { phaseScale } from '../scripts/state.mjs';
import { dealKey, readTable, shareOf } from './wuziqi-sweep.mjs';
import { PUZZLES as WUZIQI_PUZZLES } from '../scripts/games/wuziqi-puzzles.js';
import { elementsOf, scenePhase, seriesLevels, seriesOf, storyBoards, taughtAt, windowLo } from '../scripts/rules/series.mjs';
import { parseLayout, solve, fewestOf, rulesOf } from '../scripts/games/huarong.js';
import { chartOf as qinChart, clockOf as qinClock, readTune } from '../scripts/games/fuqin.js';
import { rulesOf as fighterRules } from '../scripts/games/fighter/core.js';
import { kitTable, loadOf } from './td-story.mjs';
import { HOLDS, PUZZLES } from '../scripts/games/xiangqi-puzzles.js';
import { piecesOf } from '../scripts/games/pintu.js';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../worlds/jiuding/games.json');

/* A level's pressure, by the registry's `score` name (an open set: a new series names its own here). A story board's own
   level (no id: its deal as it stands) is scored by the same formula, to hold it under the bands — unless it names none of
   the formula's numbers (it plays the page's own default: 接雨 · 十七个盆), shown, not held.
   - `per_second` (几何冲刺): its elements a second at its own tempo — `len` beats at `bpm` (a gate or a flip is met on the
     beat as a spike is; the speed sets only how far apart they stand, the beat when).
   - `rival` (五子棋): measured — the human-like hands' losses in a hundred (bots/wuziqi.js: casual, practised, seasoned;
     tools/wuziqi-sweep.json, 50 games each, a level found by its play: dealKey), and a declared CLOCK_STEP more for a
     clock (no hand is ever short of time, so its pressure is not measured). A level or story board the table lacks throws:
     run tools/wuziqi-sweep.mjs --write. tests/wuziqi-ladder.test.mjs replays the table against the code.
     A 习题 level is declared instead, by its kind and its stones to five (PUZZLE_SCORE: the review's 「按几手胜分级」, VCF
     from 练气大成) — a hand wins one all or never by how deep it reads, so its share measures the bot, not the puzzle.
   - `mate_board` (象棋残局): 10 × the deepest mate its puzzles hold (mate in N, games/xiangqi-puzzles.js) + its `cap`, the most
     pieces a board of it may hold — a move deeper weighs as ten pieces more. A hold (守和, HOLDS: no mate, a long game kept to its
     draw) weighs as the mate its `depth` declares, one deeper than any the pool holds.
   - `moves` (华容道): the fewest moves out of its layout (games/huarong.js solve): a series level's `grid` under its rules
     (fewestOf: the pinned block, the door, the second person, ice, the beam, the tide), or — a story board's own level, with
     layouts — the most of those it deals at its first difficulty.
   - `pieces` (拼图): the pieces to set right — those out of place (every free one, or two a traded pair) and those turned —
     twice that where the picture beside the board is put away after a look (`peek`: each piece found by its edges, not by the
     picture), a quarter more where it fades as he works (`fade`, 石室四壁), and ten for each 锔钉 (锔: where each goes is
     reckoned across every crack) — games/pintu.js piecesOf. The incense (`par`) is not counted: every level past 练气零层
     burns one (games/pintu.js).
   - `leaks_a_second` (捉虫/接雨): the leaks to catch a second of the night, `need` over `limit` (games/rain.js).
   - `room` (砸寨's 柴房): one pull in how many reaches the level's tightest target — 1 ÷ its room (tools/zhazhai/bot.mjs
     windowOf: the share of a pull grid whose flight reaches the pile a weasel hides in, or a soft spot, clear of all else),
     measured when the bundle is built (games/zhazhai/levels.json) and copied on the registry's level with its `ammo`
     (bundleLevel, locked by tests/series.test.mjs). A level of yards (`chaifang-top`: dealt one a day) is its tightest
     yard's.
   - `marks_a_second` (太鼓): the marks of its chart (咚 咔, big ones, a roll or a balloon each once) a second at its tempo
     — its cells are 1/`div` beats at `bpm` (games/taiko.js chartOf reads the same strip).
   - `herb_board` (炼丹): the herbs to pair, times what weighs on each pick — one more half for each rule the level names
     (board.js levelOf: two bends, stacks, the recipe's order, the incense, scorched herbs).
   - `judgements_a_second` (抚琴): what is judged a second — each tile once, a held tile twice (its head and its tail, as
     osu!mania judges them) — over the tune's beats as time, at `bpm` and each speed its `tempo` turns to (games/fuqin.js
     readTune · chartOf · clockOf).
   - `shadow` (格斗's 心魔): his arts × his eye — the moves his mind plays (ARTS: each whose odds are above none in his
     level's `foe.rules.ai`, the kit's own laid under it, games/fighter/core.js rulesOf) times 250 ÷ `react` (how soon he
     answers an opening, 250 ms = 1).
   - `td_load` (守家's and 守墙关's ladders): the life a night sends, its kit's measure (tools/td-story.mjs loadOf, the story
     boards' climb) — a level the series lists by id (守墙关's `kit` series), or a story board's own deal (its `lv`), is that level
     of the kit (td-story.mjs kitTable). */
const LINGJING = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundles = new Map();
/* The numbers a registry level copies from the bundle (`from`): its room and its ammo — or, a level of yards (`yards`: the
   bundle's keys it deals one of a day, rules/series.mjs pageLv), its tightest yard's room and every yard's ammo. Null:
   a key not built. The one reading of the bundle's numbers (tests/series.test.mjs locks the copy). */
export function bundleLevel(spec, level) {
  if (!bundles.has(spec.from)) bundles.set(spec.from, new Map(JSON.parse(fs.readFileSync(path.join(LINGJING, spec.from), 'utf8')).levels.filter(l => l.key).map(l => [l.key, l])));
  const all = (level.yards ?? [level.id]).map(k => bundles.get(spec.from).get(k));
  if (!all.length || all.some(l => !l)) return null;
  return { room: Math.min(...all.map(l => l.room)), ammo: [...new Set(all.flatMap(l => l.ammo))] };
}
const PUZZLE = Object.fromEntries([...Object.values(PUZZLES).flat(), ...HOLDS].map(p => [p.id, p]));
const movesOf = (grid, level = {}) => solve(parseLayout(grid), rulesOf(level))?.length ?? Infinity; // a story level's own rules (瓦砾's `lift`)
/* The 心魔's arts: each move his mind may play, by the odds (or the switch) that lets it (games/fighter/core.js decide). */
const ARTS = {
  poke: ai => ai.poke > 0, thrust: ai => ai.thrust > 0, ice: ai => ai.ice > 0, jianqi: ai => ai.qi > 0 && ai.qiGain > 0,
  feijian: ai => ai.feijian > 0, chain: ai => ai.chain > 0, edge: ai => ai.edge !== false, palm: ai => ai.palmOn !== false && ai.palm > 0,
  sweep: ai => ai.sweep > 0, jump: ai => ai.jump > 0, aa: ai => ai.aa > 0, throw: ai => ai.throw > 0, roll: ai => ai.roll > 0, run: ai => ai.run > 0,
  // his own two, learned by the shadows (core.js v9): 随风 (六重), 入隙 (七重)
  suifeng: ai => ai.suifeng > 0, ruxi: ai => ai.ruxi > 0,
  // the branch ladder's (core.js v9): her 符, 雷符, 土墙, volley, count, temper — and 筑基's 护体 (her rules', not her mind's)
  fu: ai => ai.fu > 0, lei: ai => ai.lei > 0, wall: ai => ai.wall > 0, volley: ai => ai.volley > 1, beat: ai => ai.beat > 0, tilt: ai => ai.tilt > 0,
  ward: (ai, foe) => (foe.ward ?? 1) < 1,
};
export const artsOf = level => { const foe = fighterRules(level).foe; return Object.keys(ARTS).filter(k => ARTS[k](foe.ai, foe)); };
// the tune's beats as time by its own clock (games/fuqin.js clockOf: `bpm`, and each speed its `tempo` turns to)
const secondsOfTune = level => qinClock(level).ms(Math.max(...readTune(level.tune, level.key ?? 65).map(n => n.beat + n.len))) / 1000;
const r3 = x => Math.round(x * 1000) / 1000;
const kitLevel = (kit, level) => (level.waves ? level : kit.levels.find((l) => l.id === (level.lv ?? level.id)) ?? null);
/* 五子棋 (`rival`, above): the measured losses, and the step a clock adds — declared, never measured (2026-12-12). */
export const CLOCK_STEP = 6;
export const PUZZLE_SCORE = { vcf: (n) => 50 + 5 * n, vct: (n) => 70 + 5 * n }; // vcf 3 → 65 大 · 5 → 75 基小; vct 3 → 85 基中 · 5 → 95 基大
const sweep = readTable();
function rivalScore(level) {
  if (level.puzzles?.length) return Math.max(...level.puzzles.map((id) => { const p = WUZIQI_PUZZLES.find((x) => x.id === id); return PUZZLE_SCORE[p.kind](p.n); }));
  const row = sweep.rows[dealKey(level)];
  if (!row) throw new Error(`五子棋 ${level.id ?? 'story board'} ${dealKey(level)}: not measured — node tools/wuziqi-sweep.mjs --write`);
  return Math.round(100 * (1 - shareOf(row))) + (Number(level.clock) > 0 ? CLOCK_STEP : 0);
}
export const SCORES = {
  td_load: (level, els, game) => { const kit = kitTable(game), l = kitLevel(kit, level); return l ? Math.round(loadOf(game, kit, l)) : NaN; },
  per_second: (level, els) => Math.round((1000 * els.length * level.bpm) / (60 * level.len)) / 1000,
  rival: rivalScore,
  mate_board: level => 10 * Math.max(...level.puzzles.map(id => PUZZLE[id].n ?? PUZZLE[id].depth)) + Number(level.cap),
  moves: level => (level.layouts ? Math.max(...(level.layouts[1] ?? Object.values(level.layouts)[0]).map(g => movesOf(g, level))) : fewestOf(level)),
  pieces: piecesOf,
  leaks_a_second: level => r3((1000 * level.need) / level.limit),
  room: level => r3(1 / level.room),
  marks_a_second: (level, els) => r3((els.length * Number(level.bpm) * Number(level.div)) / (60 * String(level.chart).replace(/[\s|]/g, '').length)),
  herb_board: level => level.pairs * (1 + ['turns', 'stacks', 'order', 'clock', 'spoiled'].filter(k => (Array.isArray(level[k]) ? level[k].length : level[k]) > 0).length / 2),
  // to 9 places first: a tie on the half (竹影's 45 in 34 2/7 s, 1.3125) rounds up however the clock's float path lands
  judgements_a_second: level => { const notes = qinChart(level); return r3(Number(((notes.length + notes.filter(n => n.hold).length) / secondsOfTune(level)).toFixed(9))); },
  shadow: level => r3((artsOf(level).length * 250) / (fighterRules(level).foe.ai.react ?? 250)), // core.js reads `react ?? 250`
};

/* One series graded: the anchors (the story's, or the registry's `bands`), each element's phase, every level's
   `{ id, grade, score, element, pressure }`, and the story's boards with the phase their own level grades at. */
export function gradesOf(content, game) {
  const spec = seriesOf(content, game), scale = phaseScale(content);
  const score = level => SCORES[spec.score](level, elementsOf(spec, level), game);
  const story = storyBoards(content, game).map(b => ({ ...b, score: score(b.level) }));
  const anchors = [];
  if (spec.bands) for (const [id, least] of Object.entries(spec.bands)) anchors.push({ phase: scale.findIndex(p => p.id === id), score: least, declared: true });
  else for (const b of story) {
    const a = anchors.find(x => x.phase === b.phase);
    if (a) a.score = Math.min(a.score, b.score); else anchors.push({ phase: b.phase, score: b.score });
  }
  anchors.sort((a, b) => a.phase - b.phase);
  const pressureOf = s => anchors.filter(a => s >= a.score).at(-1)?.phase ?? 0;
  for (const b of story) b.graded = Number.isFinite(b.score) ? pressureOf(b.score) : null;
  // Where each element is first shown: the story's scene — or, in a series that teaches its own (`teach: "levels"`, 残局), the
  // lowest pressure among its levels that hold it (rules/series.mjs ownTaught reads the grades this writes).
  const own = spec.teach === 'levels', all = seriesLevels(content, game).map(({ level }) => level);
  const elements = own ? new Map() : new Map([...taughtAt(content, game)].map(([k, scene]) => [k, scenePhase(content, scene)]));
  if (own) for (const level of all) for (const k of elementsOf(spec, level)) elements.set(k, Math.min(elements.get(k) ?? Infinity, pressureOf(score(level))));
  const levels = all.map(level => {
    const els = elementsOf(spec, level), untaught = els.filter(k => !elements.has(k));
    const element = untaught.length ? Infinity : Math.max(0, ...els.map(k => elements.get(k)));
    const s = score(level), pressure = pressureOf(s);
    const g = Math.max(element, pressure);
    return { id: level.id, grade: scale[g]?.id ?? null, score: s, element, pressure, untaught, new: level.new?.zh ?? null, was: { grade: level.grade ?? null, score: level.score ?? null } };
  });
  return { scale, story, anchors, elements, levels };
}

/* The file's text with every level's two fields set (after its `"id": "<id>",`). Levels live in `series` (a series' own) and
   `games`, so the search starts at `series`: an id higher up is no level — the 图谱's `beside` row of 心魔 is `xinmo`, as the
   fifth shadow is (2026-12-10: the write threw on it). */
export function patched(text, levels) {
  let out = text;
  const from0 = text.search(/"series": ?\{/);
  if (from0 < 0) throw new Error('games.json: no "series"');
  for (const l of levels) {
    // either layout the file uses: `"id": "x",` or `"id":"x",`
    const key = new RegExp(`"id": ?${JSON.stringify(l.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')},`, 'g');
    let hits = [...out.matchAll(key)].filter(h => h.index > from0);
    // a `kit` series lists its levels by id on its own line (`"<game>": {…}`): an id another game's row also uses (撒豆冲关's
    // heisong · yaoyuan · houshan, 守家's ladder) is the one on that line
    if (hits.length > 1 && l.game) {
      const at = out.indexOf(`\n  "${l.game}": {`, from0), end = at < 0 ? -1 : out.indexOf('\n', at + 1);
      hits = hits.filter(h => h.index > at && h.index < end);
    }
    if (hits.length !== 1) throw new Error(`${l.id}: not exactly one level of that id in games.json`);
    // a level whose two fields close its entry (守墙关's index, `{ id, grade, score }`) keeps no comma after them
    const from = hits[0].index + hits[0][0].length, rest = out.slice(from), old = rest.match(/^ ?"grade": ?"[^"]*", ?"score": ?[\d.]+(,?)/);
    const sep = old ? old[1] : /^\s*\}/.test(rest) ? '' : ',';
    out = out.slice(0, from) + ` "grade": ${JSON.stringify(l.grade)}, "score": ${l.score}${sep}` + rest.slice(old ? old[0].length : 0);
  }
  return out;
}

function main() {
  const check = process.argv.includes('--check'), content = loadContent();
  let stale = 0, all = [];
  for (const game of Object.keys(content.games?.series ?? {})) {
    const g = gradesOf(content, game), name = i => g.scale[i]?.name.zh ?? String(i);
    console.log(`${game}: ${g.anchors[0]?.declared ? 'bands (declared)' : 'anchors'} ${g.anchors.map(a => `${name(a.phase)} ${a.score}`).join(' · ')}`);
    if (g.elements.size) console.log(`  elements ${[...g.elements].map(([k, p]) => `${k} ${name(p)}`).join(' · ')}`);
    // Declared bands are held under the story: each of its boards of the game grades at or below its own scene.
    if (g.anchors[0]?.declared) for (const b of g.story) console.log(`  story ${b.task} at ${name(b.phase)}: ${b.level.id ?? 'its own deal'} ${b.graded == null ? 'plays the page\'s own default: not scored' : `${b.score} → ${name(b.graded)}${b.graded > b.phase ? '  ABOVE ITS SCENE' : ''}`}`);
    for (const l of g.levels) {
      const bad = l.grade !== l.was.grade || l.score !== l.was.score;
      if (bad) stale++;
      if (l.untaught.length) { console.log(`  ${l.id}: elements the story never shows: ${l.untaught.join(' ')}`); stale++; }
      console.log(`  ${l.id.padEnd(16)} ${String(l.score).padEnd(6)} element ${name(l.element).padEnd(8)} pressure ${name(l.pressure).padEnd(8)} → ${name(g.scale.findIndex(p => p.id === l.grade))}${l.new ? `  new: ${l.new}` : ''}${bad ? `  (was ${l.was.grade} ${l.was.score})` : ''}`);
    }
    all = all.concat(g.levels.filter(l => !l.untaught.length).map(l => ({ ...l, game })));
    // What a place may deal at each phase (his phase or the one below, rules/series.mjs windowOf · windowLo, every thing taught):
    // a phase with none sits the series' places out of the draw there — reported, never filled with an easier level.
    // …and under the story's floor (rules/series.mjs storyFloor, Hanli 2026-12-13): at its worst — a story board won whose scene
    // stands at or past his phase — the window is his phase alone. A phase the floor empties that had levels before fails --check.
    const graded = g.levels.map(l => g.scale.findIndex(p => p.id === l.grade)), top = Math.max(...graded);
    const storyTop = Math.max(-1, ...g.story.map(b => b.phase));
    const count = (P, floor) => graded.filter(x => x >= windowLo(P, floor) && x <= P).length;
    const phases = g.scale.slice(0, Math.max(top + 2, 7));
    const windows = phases.map((p, P) => `${p.name.zh} ${count(P)}`);
    console.log(`  a place deals from: ${windows.join(' · ')}${windows.some(w => w.endsWith(' 0')) ? ' — 0: the series sits out there' : ''}`);
    if (storyTop >= 0) {
      const floored = phases.map((p, P) => `${p.name.zh} ${count(P, storyTop)}`), emptied = phases.filter((p, P) => count(P) > 0 && count(P, storyTop) === 0);
      console.log(`  under the story's floor, at worst: ${floored.join(' · ')}${emptied.length ? `  EMPTIED BY THE FLOOR: ${emptied.map(p => p.name.zh).join(' ')}` : ''}`);
      stale += emptied.length;
    }
  }
  if (check) { if (stale) { console.log(`${stale} stale — run: node tools/series-grade.mjs`); process.exit(1); } return; }
  fs.writeFileSync(FILE, patched(fs.readFileSync(FILE, 'utf8'), all));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
