// tools/story-ladder.mjs — the story's slots of a series play its ladder IN ORDER (Hanli 2026-12-15, the 图谱's 撒豆布阵:
// 「剧情应该用前面的关卡, 比如关卡1给古1 … 如果关卡多, 每隔1关, 放到剧情里一个, 这样难度和剧情对得上, 最后一回筑基了, 玩后面最难的
// 关卡」 · 「不要这么多. 不好玩」). THE ONE PLACE that decides which ladder level a story slot plays: a slot (a levels.json row the
// series used to deal by his realm, `deal: "series"`) gets a fixed `lv`, written into the table here.
//
//   - Slots in the book's reading order (arcade-catalog.js seatOfTask); the ladder in grade then score order (rules/series.mjs).
//   - Never a level twice, never a beast before the book shows it (`shown`): a slot plays only a level allowed where it stands.
//   - Spread: T is the hardest level allowed at the last slot. The first slot aims at level 1; each next one at the level before
//     it plus (T − that level) ÷ (slots left), at least one — 1:1 while the ladder is as long as the story, every other level
//     where it is longer, and what a blocked stretch (beasts not yet shown) left over is shared by the slots after it. A slot
//     takes the first allowed level at or past its aim, else the next allowed past the one before it. The last takes T.
//   - A slot with no new level allowed where it stands leaves the story (`story.cut`: the scene walks on, no stand-in board).
//
//   node tools/story-ladder.mjs           print the map
//   node tools/story-ladder.mjs --write   write `lv` / `cut` into worlds/jiuding/levels.json (then run levels-table --write)
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseScale } from '../scripts/state.mjs';
import { seriesLevels, seriesOf } from '../scripts/rules/series.mjs';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { huiOfTask, huiTable, huiTag, seatOfTask } from '../scripts/arcade-catalog.js';

const HERE = new URL('..', import.meta.url).pathname;
const read = (p) => JSON.parse(fs.readFileSync(`${HERE}worlds/jiuding/${p}`, 'utf8'));
const OUT = `${HERE}worlds/jiuding/levels.json`;

/** Every series slot of the story: still to be placed (`deal: "series"`), or placed here (`_ladder`, a note levels-table carries). */
export const slotsOf = (content, game) => (content.levels?.levels ?? []).filter((r) => r.game === game && r.story?.task
  && (r.deal === 'series' || r._ladder));

/** The map for one series: [{ row, hui, lv | null (cut) }] in reading order. */
export function ladderMap(content, game, { table, now = new Date(2026, 11, 9) } = {}) {
  const spec = seriesOf(content, game), scale = phaseScale(content), rank = (id) => scale.findIndex((p) => p.id === id);
  const uses = new Map((content.levels?.levels ?? []).filter((r) => r.game === game).map((r) => [r.level, r.uses ?? {}]));
  const slots = slotsOf(content, game).map((row) => ({ row, seat: seatOfTask(table, row.story.task), hui: huiOfTask(table, row.story.task) }))
    .sort((a, b) => a.seat - b.seat);
  if (!slots.length) return [];
  const ladderFor = (task) => {
    let all = seriesLevels(content, game);
    if (spec.lanes) all = all.filter((x) => (spec.lanes[task] ?? []).includes(x.row?.task ?? x.level.lane));
    return all.map((x) => x.level).sort((a, b) => rank(a.grade) - rank(b.grade) || a.score - b.score || a.id.localeCompare(b.id));
  };
  for (const s of slots) {
    const ladder = ladderFor(s.row.story.task), state = playTo(content, newState(content, 'zh', now), s.row.story.scene, { now }).state;
    s.ladder = ladder;
    // The story never sends a beast before the book shows it, whatever the series declares for its other dealers (`shown`).
    s.allowed = ladder.map((l, i) => ((uses.get(l.id)?.beasts ?? []).every((b) => beastOpen(content, state, b)) ? i : -1)).filter((i) => i >= 0);
  }
  const n = slots.length, T = slots.at(-1).allowed.at(-1);
  let last = -1;
  slots.forEach((s, k) => {
    const aim = k === 0 ? 0 : last + Math.max(1, Math.round((T - last) / (n - k))), past = s.allowed.filter((i) => i > last);
    const pick = k === n - 1 && past.includes(T) ? T : past.find((i) => i >= aim) ?? past[0];
    s.at = pick ?? null;
    if (pick != null) last = pick;
  });
  return slots.map((s) => ({ row: s.row, hui: s.hui ? huiTag(s.hui) : '?', lv: s.at == null ? null : s.ladder[s.at].id, grade: s.at == null ? null : s.ladder[s.at].grade, index: s.at }));
}

// 格斗's 心魔 slots stay dealt by his realm: the shadow is 「另一个沈小满, 按境界一重重来」 — his own realm is the point.
export const LADDER_GAMES = ['sadoushou', 'shouqiang'];

if (import.meta.url === `file://${process.argv[1]}`) {
  const content = loadContent(), table = huiTable(JSON.parse(fs.readFileSync(`${HERE}story/jiuding-lu/book.json`, 'utf8')), read('levels/rhythm.json'));
  const maps = Object.fromEntries(LADDER_GAMES.map((g) => [g, ladderMap(content, g, { table })]));
  for (const [g, m] of Object.entries(maps)) {
    console.log(`== ${g}`);
    for (const s of m) console.log(`${s.hui}\t${s.row.level}\t${s.lv == null ? 'CUT' : `${s.index + 1}. ${s.lv} (${s.grade})`}`);
  }
  if (process.argv.includes('--write')) {
    let text = fs.readFileSync(OUT, 'utf8');
    for (const m of Object.values(maps)) for (const s of m) {
      const line = text.split('\n').find((l) => l.includes(`"id":"${s.row.id}"`));
      if (!line) throw new Error(`no row ${s.row.id}`);
      const row = JSON.parse(line.trim().replace(/,$/, ''));
      delete row.deal; delete row.lv;
      const placed = { ...row, ...(s.lv ? { lv: s.lv } : {}), _ladder: s.lv ? 'plays the ladder in order (tools/story-ladder.mjs)' : 'left the story: no new ladder level here (tools/story-ladder.mjs)' };
      placed.story = { ...row.story, ...(s.lv ? {} : { cut: true }) };
      if (s.lv) delete placed.story.cut;
      text = text.replace(line, line.replace(line.trim().replace(/,$/, ''), JSON.stringify(placed)));
    }
    fs.writeFileSync(OUT, text);
  }
}
