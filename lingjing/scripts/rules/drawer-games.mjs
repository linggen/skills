// rules/drawer-games.mjs — the 小游戏抽屉's catalogue: every small game it may deal, one declared list (rules/drawer.mjs
// draws from it and settles its rounds). Part of the rules engine; rules.mjs is its one door.
//
// Each kind says, from its own module, only how its game is met and run — never when it may be played:
//   entries(content, state, now) → [{ id, title, task?, at?, game? }]  what of it the story has opened (its content there)
//   cost(content, state, entry, now)  the round's 体力 (its minutes, rewards.json stamina.cost)
//   opens(entry, content, s, now)     how the page opens it, on the save the round is open on: { opens, arg?, stage? }
//   walks                             met at a place of the map (`entry.at`): `drawer play` walks him there first
//   takes(verb, args, round, state)   a verb of its game (先放一放 lets it through; the door reads the round with it)
//   moves(verb, args, round, state)   his first move, where the rules see it (a 下联 sent, a card fight's marks)
//   ends(verb, args, round, result, state)  the round over: 'won' · 'lost' — or 'cancel' (its own way out, 收手 · 跳过)
//   drop(s, content, round, now)      on ✕: the game's own open state let go (mutates s)
//   held?(content, state, entry)      what of its own holds the card now (rules/drawer.mjs drawerHeld), never the draw
//   family?                           its entries weigh as ONE game in the draw, one of them picked inside (rules/drawer.mjs
//                                     drawOne): a kind with many entries (the story's levels) never swamps the card
// `state`: the save the verb read.
// A new small game joins the drawer by adding its kind here; nothing else changes. 闭关 and 问签 are never one (Hanli 12-09:
// 「闭关不算小游戏」 · 「问签不进抽屉」): each keeps its own way in (rules/aside.mjs).
import { boardCost, pick, staminaCost } from '../state.mjs';
import { errandWants, winIsSkip } from './tasks.mjs';
import { taskOf } from './errands.mjs';
import { playedRow } from './playpay.mjs';
import { seriesShut } from './series.mjs';
import { allPlaces, placeOpen } from './world.mjs';
import { gamesEver } from './rotation.mjs';
import { boardVaries, wonEver } from './pool.mjs';
import { tideCost, tideEntry } from './shouchao.mjs';
import { boutEntry } from './qiecuo.mjs';
import { kaoCost, kaoEntry, kaoHeld } from './kao.mjs';
import { duiziEntry } from './duizi.mjs';
import { fantongEntry, fantongHeld } from './fantong.mjs';
import { yaoshouEntry, yaoshouDrop } from './yaoshou.mjs';
import { hostedOpen } from './tasks.mjs';
import { encounterOf } from './world.mjs';
import { waveTask, yaoshouWave } from './forms.mjs';
import { sceneBoards } from './parts.mjs';
import { storyBoard } from './skips.mjs';
import { herNear } from './companion.mjs';
import { xinmoEntry } from './xinmo.mjs';

const isTask = (args, r) => String(args?.id ?? '') === r.task;
/* 妖兽出没's wave board (rules/forms.mjs waveTask), named on its entry (`wave`) and so on the round. */
const isWave = (args, r) => Boolean(r.wave) && String(args?.id ?? '') === r.wave;
/* A duel with a pool's beast (world.mjs huntKey: `haunt:<creature>`). */
const isHaunt = (verb, args) => verb === 'duel' && String(args?.id ?? '').startsWith('haunt:');
/* A board's verbs (win · task done | lost | leave | skip) for the round's task. */
const boardTakes = (verb, args, r) => isTask(args, r) && (verb === 'win' || (verb === 'task' && ['done', 'lost', 'leave', 'skip'].includes(args.action)));
/* A board's end: counted won, lost, or put down with its own ✕ (收手 · 跳过, or the board's own 跳过 sent as a skipped win)
   — the drawer's cancel. */
function boardEnds(verb, args, r, result) {
  if (!isTask(args, r) || result?.ok === false) return null;
  if (verb === 'win') return winIsSkip(args) ? 'cancel' : null;
  if (verb !== 'task') return null;
  if (args.action === 'done') return 'won';
  if (args.action === 'lost') return 'lost';
  return ['leave', 'skip'].includes(args.action) ? 'cancel' : null;
}
const boardOpens = e => ({ opens: 'play', arg: e.task, stage: `board:${e.task}` });
const dropWin = (s, content, r) => { if (s.wins?.[r.task]) delete s.wins[r.task]; };
/* A board's 体力: its own minutes, as the row he last played it as (state.mjs boardCost). */
const playedCost = (content, state, e) => boardCost(content, 'game', playedRow(content, e.task, taskOf(content, e.task), state.play_rows?.[e.task] ?? null));
/* A board kind: the defaults above, its own entries and cost. */
const board = (kind, own) => ({ kind, opens: boardOpens, takes: boardTakes, moves: () => false, ends: boardEnds, drop: dropWin, ...own });

/* Every (board, place) the practice boards may stand at: each board of the pool `drawer.practice` (pools.json — which boards the
   drawer deals; out of the list is out of the drawer) at each place that hosts it (`has.games` · `has.games_pool`, rules/rotation.mjs
   gamesEver — where a board is hosted is the places' fact, read by the map, the errands and the gates too), a cut board none.
   What a pool board has to be is tests/pools.test.mjs'. tests/pool-draws.mjs holds this set. */
export function practicePairs(content) {
  const out = [], inPool = new Set(content.pools?.['drawer.practice'] ?? []);
  for (const p of allPlaces(content)) for (const id of gamesEver(p)) if (inPool.has(id) && !taskOf(content, id)?.cut) out.push([id, p.id]);
  return out;
}

/* The practice boards: every board a place on his map hosts, once the story has opened it (`after`), its series has a level for
   him, and — one fixed board, won once — it differs each play (rules/pool.mjs boardVaries). Wherever it is hosted: the drawer
   deals it to him where he stands. */
function practiceEntries(content, state, now) {
  const seen = new Set(), places = new Map(allPlaces(content).map(p => [p.id, p]));
  for (const [id, at] of practicePairs(content)) {
    const t = taskOf(content, id);
    if (seen.has(id) || !placeOpen(content, state, places.get(at), now)) continue;
    if (!hostedOpen(content, state, t) || seriesShut(content, state, t, { now })) continue;
    if (!boardVaries(t) && wonEver(state, id)) continue;
    seen.add(id);
  }
  return [...seen].map(id => ({ id: `board:${id}`, task: id, title: String(pick(taskOf(content, id).title, state.lang) ?? id) }));
}

/* The story's levels (Hanli 2026-12-09: 「剧情关也进抽屉」): every board a scene shows that he has won in the story (its task
   done, not left with 算了), a level cut since excepted, once he stands outside that scene — its scene keeps the board as the
   story's. Any passed level qualifies: each is at or below his realm by construction. Played as a practice board is: its play
   pay, its 体力, and nothing in the story moves (tasks.mjs win · taskDone, on the round). An errand that asks for the board
   keeps it its own way. The story's card fights stay the scene's (a way on, its foe set there); 妖兽出没 deals card fights. */
function storyEntries(content, state) {
  const out = [], seen = new Set();
  for (const ch of Object.values(content.chapters ?? {})) for (const sc of Object.values(ch.scenes ?? {})) for (const id of sceneBoards(sc)) {
    const t = taskOf(content, id), held = state.tasks?.[id];
    if (seen.has(id) || !t || t.kind !== 'board' || !t.game || t.cut || t.hosted || held?.status !== 'done' || held.skipped) continue;
    seen.add(id);
    if (storyBoard(content, state, id) || errandWants(content, state, id)) continue;
    out.push({ id: `story:${id}`, task: id, title: String(pick(t.title, state.lang) ?? id) });
  }
  return out;
}

export const CATALOGUE = [
  board('board', {
    entries: practiceEntries,
    cost: playedCost,
  }),
  // The story's levels passed (storyEntries): one family in the draw; a level played with 银月 (`needs: 'her'`) waits for her.
  board('story', {
    family: true,
    entries: storyEntries,
    cost: playedCost,
    held: (content, state, e) => (taskOf(content, e.task)?.needs === 'her' && !herNear(content, state) ? 'her-away' : null),
  }),
  // 兽潮 (rules/shouchao.mjs): tonight's night of 守墙关 and the 主力 塔防 kits.
  board('shouchao', { entries: (content, state) => tideEntry(content, state), cost: (content, state) => tideCost(content, state) }),
  // 比武切磋 (rules/qiecuo.mjs): the next bout on 格斗's board.
  board('qiecuo', {
    entries: (content, state) => boutEntry(content, state),
    cost: (content, state, e) => staminaCost(content, taskOf(content, e.task)?.qiecuo?.cost ?? 'game'),
  }),
  // 心魔 (rules/xinmo.mjs): the shadow his realm deals on 格斗's board; the 秘境's room (a run's board) is its own.
  board('xinmo', {
    entries: (content, state, now) => xinmoEntry(content, state, now),
    cost: playedCost,
    takes: (verb, args, r, state) => !state?.mijing?.run && boardTakes(verb, args, r),
    ends: (verb, args, r, result, state) => (state?.mijing?.run ? null : boardEnds(verb, args, r, result)),
  }),
  // 本王考考你 (rules/kao.mjs): she has him draw a thing they met; `kao open` deals the word, `kao miss` ends it unwon.
  board('kao', {
    entries: (content, state) => kaoEntry(content, state),
    cost: content => kaoCost(content),
    held: (content, state) => kaoHeld(content, state),
    takes: (verb, args, r) => verb === 'kao' || boardTakes(verb, args, r),
    ends: (verb, args, r, result) => (verb === 'kao' && args.action === 'miss' && result?.ok !== false ? 'lost' : boardEnds(verb, args, r, result)),
    drop: (s, content, r) => { dropWin(s, content, r); if (s.kao?.open) s.kao = { ...s.kao, open: null }; },
  }),
  // 妖兽出没 (rules/yaoshou.mjs): one beast of 后山 · 上山路's pool (`at`: play walks him there) — a card duel, or its
  // wave's board (rules/forms.mjs), as the pool deals it once the round is open.
  {
    kind: 'yaoshou',
    walks: true,
    entries: (content, state, now) => yaoshouEntry(content, state, now).map(e => ({ ...e, wave: waveTask(content)?.id ?? null })),
    cost: (content, state) => staminaCost(content, 'duel'),
    opens: (e, content, s, now) => {
      if (!s || s.place !== e.at) return null;
      const wave = yaoshouWave(content, s, now) ? waveTask(content)?.id : null;
      if (wave) return { opens: 'play', arg: wave, stage: `board:${wave}` };
      const enc = encounterOf(content, s, now);
      return enc?.pool ? { opens: 'duel', arg: enc.game.id, stage: `duel:${enc.game.id}` } : null;
    },
    // Its fight: the wave's board, or a duel with the pool's beast — at the round's place only (a fight at another pool is the
    // map's own, paid at its own door).
    takes: (verb, args, r, state) => state?.place === r.at && (isHaunt(verb, args) || ((verb === 'win' || verb === 'task') && isWave(args, r))),
    moves: (verb, args, r, state) => state?.place === r.at && isHaunt(verb, args) && (args.action === 'mark' || args.picks != null),
    ends: (verb, args, r, result, state) => {
      if (state?.place !== r.at) return null;
      if (verb === 'win' && isWave(args, r)) return winIsSkip(args) && result?.ok !== false ? 'cancel' : null;
      if (verb === 'task' && isWave(args, r) && result?.ok !== false) return args.action === 'done' ? 'won' : args.action === 'lost' ? 'lost' : ['leave', 'skip'].includes(args.action) ? 'cancel' : null;
      if (!isHaunt(verb, args) || !result?.ok || !result.outcome) return null;
      return result.outcome === 'won' ? 'won' : 'lost';
    },
    drop: (s, content, r, now) => { if (r.wave && s.wins?.[r.wave]) delete s.wins[r.wave]; yaoshouDrop(s, content, r, now); },
  },
  // 饭桶 · 开炉 (rules/fantong.mjs): a pot fed. Its 体力 is none: the bag pays for it.
  {
    kind: 'fantong',
    entries: (content, state, now) => fantongEntry(content, state, now),
    cost: () => 0,
    held: (content, state) => fantongHeld(content, state),
    opens: () => ({ opens: 'gear', stage: 'fantong' }),
    takes: verb => verb === 'fantong',
    moves: (verb, args) => verb === 'fantong' && args.action === 'feed',
    ends: (verb, args, r, result) => (verb === 'fantong' && args.action === 'feed' && result?.ok && !result.spat_back ? 'won' : null),
    drop: () => {},
  },
  // 对对子 (rules/duizi.mjs): a 上联 from a teacher whose scene is behind him; graded, it is over.
  {
    kind: 'duizi',
    entries: (content, state, now) => duiziEntry(content, state, now),
    cost: content => staminaCost(content, 'game'),
    opens: () => ({ opens: 'duizi', stage: 'duizi' }),
    takes: verb => verb === 'duizi',
    moves: (verb, args) => verb === 'duizi' && ['submit', 'reverse'].includes(args.action),
    ends: (verb, args, r, result) => {
      if (verb !== 'duizi' || result?.ok === false) return null;
      if (args.action === 'grade') return 'won';
      return args.action === 'skip' ? 'cancel' : null;
    },
    drop: (s) => { const r = s.duizi?.round; if (r && !r.mark && !r.skipped) s.duizi = { ...s.duizi, round: { ...r, skipped: true } }; },
  },
];

const BY_KIND = new Map(CATALOGUE.map(g => [g.kind, g]));
export const gameOfKind = kind => BY_KIND.get(kind) ?? null;
/* The kinds, for the lock (tests/drawer-lock.test.mjs). */
export const DRAWER_KINDS = CATALOGUE.map(g => g.kind);
