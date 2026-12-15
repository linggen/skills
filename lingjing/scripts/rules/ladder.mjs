// rules/ladder.mjs — the games' ladders in the 小游戏抽屉 (Hanli 2026-12-15: 「抽屉应该从大部分小游戏里抽取…只有少数不进抽屉.
// 比如抽签, 灵田」; first 心魔 alone, 2026-12-09: 「Should 心魔 go into the drawer? yes」). Part of the rules engine; rules.mjs is
// its one door.
//
// Each board of pools.json `drawer.ladders` — a 秘境 room's board, one a game (守墙 · 撒豆 · 撒豆布阵 · 夺路 · 太鼓 · 抚琴 · 心魔)
// — is a game of the drawer's draw, dealt the level its series gives his realm (rules/series.mjs levelFor, as the room's: `seen`
// shared with the room; the 秘境's `place` is the run's, this one's the drawer's), named on the entry and kept on the round
// (`lv`), so the level he was dealt stays it through a reload. Played as a practice board is: its play pay (rules/playpay.mjs,
// by its minutes), its 体力 the drawer's, nothing in the story moves. A run standing in the room is the room's: its board is the
// room's own while one is on, never the round's (a run does not settle a round, nor a round a run's room).
// The story first (Hanli: 「剧情出现了的…小游戏里也要出现」): a game is dealt once he has won a board of it on the same ladder
// (a laned series' lane: 格斗's 心魔 is met at its own slots, never at 切磋), or once the 秘境 is open — its rooms deal them all.
import { pick, seedOf } from '../state.mjs';
import { roundBoard, roundOf, roundOn } from './drawer-round.mjs';
import { levelFor, seriesLevels } from './series.mjs';
import { tierOpen } from './mijing.mjs';
import { wonEver } from './pool.mjs';

const KIND = 'ladder';
/* The place the series deals him by (levelFor `place`: the rotation of a window all played) — the drawer's, one a board. */
export const ladderPlace = task => `drawer|${task}`;
const taskOf = (content, id) => (content.tasks?.tasks ?? []).find(t => t.id === id) ?? null;
/* The boards the drawer deals ladders on: pools.json `drawer.ladders`. */
export const ladderBoards = content => (content.pools?.['drawer.ladders'] ?? []).map(id => taskOf(content, id)).filter(Boolean);
const levelOf = (content, task, lv) => seriesLevels(content, task.game).map(x => x.level).find(l => l.id === lv) ?? null;

/* A board's lane: the ladder it deals on (a laned series' `lanes` key's rows), else its game's one ladder. */
const laneOf = (content, t) => {
  const lanes = content.games?.series?.[t.game]?.lanes;
  return lanes ? (lanes[t.id] ?? [t.id]).join('|') : '';
};
/* Met: a board of the game on the same ladder won, or the 秘境 open (its rooms deal every one). */
const met = (content, state, t) => tierOpen(content, state, 1)
  || (content.tasks?.tasks ?? []).some(u => u.game === t.game && laneOf(content, u) === laneOf(content, t) && wonEver(state, u.id));

/* The drawer's entries: each ladder board he has met, with the level his realm deals (none where no level fits). */
export function ladderEntries(content, state, now) {
  const out = [];
  for (const t of ladderBoards(content)) {
    if (!met(content, state, t)) continue;
    const level = levelFor(content, state, t.game, { place: ladderPlace(t.id), now, lane: t.id });
    if (level) out.push({ id: `${KIND}:${t.id}`, task: t.id, lv: level.id, title: String(pick(level.name, state.lang) ?? pick(t.title, state.lang) ?? t.id) });
  }
  return out;
}
/* Its round is open on this board and no run stands in the room (the room's board is the run's). */
export const ladderHere = (content, state, id) => roundOn(state, KIND) && roundBoard(state, id) && !state.mijing?.run && ladderBoards(content).some(t => t.id === id);

/* Look's row for the board while the round is open: the level's name, and the one level as its deal (one deal, seeded by the
   round: each round its own). */
export function ladderRow(content, state, id) {
  if (!ladderHere(content, state, id)) return {};
  const round = roundOf(state), level = levelOf(content, taskOf(content, id), round.lv);
  if (!level) return {};
  return { title: pick(level.name, state.lang), deal: { lv: level.id, levels: [level], seed: `${seedOf(state)}|${KIND}|${round.rid}` } };
}
