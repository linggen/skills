// rules/xinmo.mjs — 心魔 in the 小游戏抽屉 (Hanli 2026-12-09: 「Should 心魔 go into the drawer? yes」). Part of the rules engine;
// rules.mjs is its one door.
//
// The 格斗 board against 沈小满's own shadow, dealt by the drawer as one of its games — on the task the 秘境's 心魔 room
// plays (tasks/world.json `xinmo`, games.json `series.fighter`), the room itself unchanged. The level is the 心魔 series'
// for his realm (rules/series.mjs levelFor, as the room's: the one the series deals him, `seen` shared with the room — the
// 秘境's `place` is the run's, this one's is the drawer's), named on the entry and kept on the round (`lv`), so the shadow
// he was dealt stays the shadow through a reload. Played as a practice board is: its play pay (rules/playpay.mjs, by its
// minutes), its 体力 the drawer's, nothing in the story moves. A run standing in the room is the room's: its board is
// the room's own while one is on, never the round's (a run does not settle a round, nor a round a run's room).
import { pick, seedOf } from '../state.mjs';
import { roundBoard, roundOf, roundOn } from './drawer-round.mjs';
import { levelFor, seriesLevels } from './series.mjs';
import { tierOpen } from './mijing.mjs';

/* The place the series deals him by (levelFor `place`: the rotation of a window all played) — the drawer's, as the room's is the run's. */
export const XINMO_PLACE = 'drawer|xinmo';
const KIND = 'xinmo';
const xinmoTask = content => (content.tasks?.tasks ?? []).find(t => t.xinmo) ?? null;
const levelOf = (content, task, lv) => seriesLevels(content, task.game).map(x => x.level).find(l => l.id === lv) ?? null;

/* The drawer's entry: the shadow his realm deals (null level: nothing fits his realm, no card) — once the 秘境 is open to
   him, where he meets 心魔 first (Claude 2026-12-09, from Hanli's 「剧情出现了的…小游戏里也要出现」: the story first). */
export function xinmoEntry(content, state, now) {
  const t = tierOpen(content, state, 1) ? xinmoTask(content) : null, level = t ? levelFor(content, state, t.game, { place: XINMO_PLACE, now, lane: t.id }) : null;
  return level ? [{ id: KIND, task: t.id, lv: level.id, title: String(pick(level.name, state.lang) ?? t.id) }] : [];
}
/* Its round is open on this board and no run stands in the room (the room's board is the run's). */
export const xinmoHere = (content, state, id) => roundOn(state, KIND) && roundBoard(state, id) && !state.mijing?.run && xinmoTask(content)?.id === id;

/* Look's row for the board while the round is open: the shadow's name, and the one level as its deal (one deal, seeded by
   the round: each round its own). */
export function xinmoRow(content, state, id) {
  if (!xinmoHere(content, state, id)) return {};
  const round = roundOf(state), level = levelOf(content, xinmoTask(content), round.lv);
  if (!level) return {};
  return { title: pick(level.name, state.lang), deal: { lv: level.id, levels: [level], seed: `${seedOf(state)}|xinmo|${round.rid}` } };
}
