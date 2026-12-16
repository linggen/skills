// tools/story-ladder.mjs — the story's slots of a series play its ladder IN ORDER (Hanli 2026-12-15, the 图谱's 撒豆布阵:
// 「剧情应该用前面的关卡, 比如关卡1给古1 … 如果关卡多, 每隔1关, 放到剧情里一个, 这样难度和剧情对得上, 最后一回筑基了, 玩后面最难的
// 关卡」 · 「不要这么多. 不好玩」). THE ONE PLACE that decides which ladder level a story slot plays: a slot (a levels.json row the
// series used to deal by his realm, `deal: "series"`) gets a fixed `lv`, written into the table here.
//
//   - Slots in the book's reading order (arcade-catalog.js seatOfTask); the ladder in grade then score order (rules/series.mjs).
//   - Never a level twice, never a beast before the book shows it (`shown`), and a level fits the slot's realm by the realm lock
//     (tupu-catalog.js realmFit, the one place that weighs it): nothing AHEAD of the slot's realm or its 回, ever; a level BEHIND
//     its slot (an easier ladder level where the story stands later) is played in order and its row says so (`realm_hold`):
//     a slot plays only a level allowed where it stands. So the story's first slots play the ladder's first levels (气·零), and
//     筑基's 回 its hardest (Hanli 2026-12-15: 「前面的关卡给前面的剧情用」).
//   - Spread: T is the hardest level allowed at the last slot. The first slot aims at level 1; each next one at the level before
//     it plus (T − that level) ÷ (slots left), at least one — 1:1 while the ladder is as long as the story, every other level
//     where it is longer, and what a blocked stretch (beasts not yet shown) left over is shared by the slots after it. A slot
//     takes the first allowed level at or past its aim, else the next allowed past the one before it. The last takes T.
//   - No kept slot is cut: where the story crowds slots into a stretch the later slots would otherwise run out of levels, the
//     stretch takes the levels its slots need first (`latest` below), and a slot no level can fit stops the tool with an error. A
//     slot already cut (`story.cut`: the scene walks on, no stand-in board) takes no seat on the ladder and never comes back.
//
//   node tools/story-ladder.mjs           print the map
//   node tools/story-ladder.mjs --write   write `lv` into worlds/jiuding/levels.json (then run levels-table --write)
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState, phaseScale } from '../scripts/state.mjs';
import { seriesLevels, seriesOf } from '../scripts/rules/series.mjs';
import { beastOpen } from '../scripts/rules/reveal.mjs';
import { playTo } from '../scripts/rules/progress.mjs';
import { huiOfTask, huiTable, huiTag, kitIdsOf, seatOfTask } from '../scripts/arcade-catalog.js';
import { readThings, realmFit, tablesOf, tupuContext } from '../scripts/tupu-catalog.js';

const HERE = new URL('..', import.meta.url).pathname;
const read = (p) => JSON.parse(fs.readFileSync(`${HERE}worlds/jiuding/${p}`, 'utf8'));
const OUT = `${HERE}worlds/jiuding/levels.json`;

/** Every KEPT series slot of the story: still to be placed (`deal: "series"`), or placed here (`_ladder`, a note levels-table carries).
 *  A slot already cut (`story.cut`, by this tool's first run or by hand) is history: it takes no seat on the ladder and never revives. */
export const slotsOf = (content, game) => (content.levels?.levels ?? []).filter((r) => r.game === game && r.story?.task && !r.story.cut
  && (r.deal === 'series' || r._ladder));

/** The 图谱's context the realm lock reads (as the levels table's tests build it). */
export function lockContext(table) {
  const reg = read('games.json'), book = JSON.parse(fs.readFileSync(`${HERE}story/jiuding-lu/book.json`, 'utf8'));
  const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`levels/${id}.json`)]));
  const tasks = tablesOf(reg).taskFiles.flatMap((f) => read(`tasks/${f}.json`).tasks ?? []);
  return tupuContext({ reg, table, book, kits, tide: read('levels/tide.json'), rhythm: read('levels/rhythm.json'), things: readThings(reg, read),
    ladder: read('ladder.json'), tasks, levels: read('levels.json'), fights: read('levels/kapai.json') });
}

/** The map for one series: [{ row, hui, lv }] in reading order, one ladder level each. */
export function ladderMap(content, game, { table, now = new Date(2026, 11, 9), lock = lockContext(table) } = {}) {
  const spec = seriesOf(content, game), scale = phaseScale(content), rank = (id) => scale.findIndex((p) => p.id === id);
  const uses = new Map((content.levels?.levels ?? []).filter((r) => r.game === game).map((r) => [r.level, r.uses ?? {}]));
  // 小满's own story only (古): a 今 slot is 沈芒 playing 灵根 on his phone, dealt by his realm on the 今 line, as before
  const slots = slotsOf(content, game).map((row) => ({ row, seat: seatOfTask(table, row.story.task), hui: huiOfTask(table, row.story.task) }))
    .filter((s) => !s.hui || !huiTag(s.hui).startsWith('今')).sort((a, b) => a.seat - b.seat);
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
    const fits = (l) => {
      const fit = realmFit(lock, { ...s.row, lv: l.id, uses: uses.get(l.id) ?? {}, realm_hold: undefined, ahead_ok: undefined });
      return !fit.ahead.length; // ahead never (a beast the book has not shown); behind only with the hold this tool writes
    };
    s.behind = (l) => Boolean(realmFit(lock, { ...s.row, lv: l.id, uses: uses.get(l.id) ?? {}, realm_hold: undefined, ahead_ok: undefined }).behind);
    s.allowed = ladder.map((l, i) => ((uses.get(l.id)?.beasts ?? []).every((b) => beastOpen(content, state, b)) && fits(l) ? i : -1)).filter((i) => i >= 0);
  }
  const n = slots.length, T = slots.at(-1).allowed.at(-1);
  // `latest[k]`: the last level slot k may take and still leave a level, in order, for every slot after it. No kept slot is cut:
  // a stretch the story crowds (古四's slots, the beasts not yet shown) takes the levels its slots need before any later aim does.
  const latest = new Array(n);
  for (let k = n - 1; k >= 0; k -= 1) latest[k] = slots[k].allowed.filter((i) => k === n - 1 || i < latest[k + 1]).at(-1);
  let last = -1;
  slots.forEach((s, k) => {
    if (latest[k] == null) throw new Error(`${game}: no ladder level left for the slot ${s.row.id} (${s.hui ? huiTag(s.hui) : '?'}) — a slot never leaves the story here`);
    const aim = k === 0 ? 0 : last + Math.max(1, Math.round((T - last) / (n - k))), past = s.allowed.filter((i) => i > last && i <= latest[k]);
    s.at = k === n - 1 && past.includes(T) ? T : past.find((i) => i >= aim) ?? past.at(-1);
    last = s.at;
  });
  return slots.map((s) => ({ row: s.row, hui: s.hui ? huiTag(s.hui) : '?', lv: s.ladder[s.at].id, grade: s.ladder[s.at].grade, index: s.at, behind: s.behind(s.ladder[s.at]) }));
}

// 格斗's 心魔 slots stay dealt by his realm: the shadow is 「另一个沈小满, 按境界一重重来」 — his own realm is the point.
export const LADDER_GAMES = ['sadoushou', 'shouqiang'];

if (import.meta.url === `file://${process.argv[1]}`) {
  const content = loadContent(), table = huiTable(JSON.parse(fs.readFileSync(`${HERE}story/jiuding-lu/book.json`, 'utf8')), read('levels/rhythm.json'));
  const maps = Object.fromEntries(LADDER_GAMES.map((g) => [g, ladderMap(content, g, { table })]));
  for (const [g, m] of Object.entries(maps)) {
    console.log(`== ${g}`);
    for (const s of m) console.log(`${s.hui}\t${s.row.level}\t${s.index + 1}. ${s.lv} (${s.grade})${s.behind ? ' held' : ''}`);
  }
  if (process.argv.includes('--write')) {
    let text = fs.readFileSync(OUT, 'utf8');
    for (const m of Object.values(maps)) for (const s of m) {
      const line = text.split('\n').find((l) => l.includes(`"id":"${s.row.id}"`));
      if (!line) throw new Error(`no row ${s.row.id}`);
      const row = JSON.parse(line.trim().replace(/,$/, ''));
      delete row.deal; delete row.lv; delete row.realm_hold;
      const placed = { ...row, lv: s.lv, _ladder: 'plays the ladder in order (tools/story-ladder.mjs)' };
      if (s.behind) placed.realm_hold = 'the story plays its ladder in order (tools/story-ladder.mjs)';
      text = text.replace(line, line.replace(line.trim().replace(/,$/, ''), JSON.stringify(placed)));
    }
    fs.writeFileSync(OUT, text);
  }
}
