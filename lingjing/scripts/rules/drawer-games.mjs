// rules/drawer-games.mjs — the 小游戏抽屉's catalogue: every small game it may deal, one declared list (rules/drawer.mjs
// draws from it and settles its rounds). Part of the rules engine; rules.mjs is its one door.
//
// Each kind says, from its own module, only how its game is met and run — never when it may be played:
//   entries(content, state, now) → [{ id, title, task?, at?, game? }]  what of it the story has opened (its content there)
//   cost(content, state, entry, now)  the round's 体力 (its minutes, rewards.json stamina.cost)
//   opens(entry, content, s, now)     how the page opens it, on the save the round is open on: { opens, arg?, stage? }
//   walks                             met at a place of the map (`entry.at`): `drawer play` walks him there first
//   takes(verb, args, round)          a verb of its game (先放一放 lets it through; the door reads the round with it)
//   moves(verb, args, round)          his first move, where the rules see it (a 下联 sent, a card fight's marks)
//   ends(verb, args, round, result)   the round over: 'won' · 'lost' — or 'cancel' (the game's own way out, 收手 · 跳过)
//   drop(s, content, round, now)      on ✕: the game's own open state let go (mutates s)
// A new small game joins the drawer by adding its kind here; nothing else changes. 闭关 is never one (Hanli 12-09).
import { boardCost, pick, staminaCost } from '../state.mjs';
import { taskOf } from './errands.mjs';
import { playedRow } from './playpay.mjs';
import { seriesShut } from './series.mjs';
import { allPlaces, placeOpen } from './world.mjs';
import { gamesEver } from './rotation.mjs';
import { boardVaries, wonEver } from './pool.mjs';
import { tideCost, tideEntry } from './shouchao.mjs';
import { boutEntry } from './qiecuo.mjs';
import { kaoEntry, kaoCost } from './kao.mjs';
import { duiziEntry } from './duizi.mjs';
import { divineEntry } from './fortune.mjs';
import { fantongEntry } from './fantong.mjs';
import { yaoshouEntry, yaoshouDrop } from './yaoshou.mjs';
import { hostedOpen } from './tasks.mjs';
import { encounterOf } from './world.mjs';
import { waveTask, yaoshouWave } from './forms.mjs';

const isTask = (args, r) => String(args?.id ?? '') === r.task;
/* 妖兽出没's wave board (rules/forms.mjs waveTask), named on its entry (`wave`) and so on the round. */
const isWave = (args, r) => Boolean(r.wave) && String(args?.id ?? '') === r.wave;
/* A board's verbs (win · task done | lost | leave | skip) for the round's task. */
const boardTakes = (verb, args, r) => isTask(args, r) && (verb === 'win' || (verb === 'task' && ['done', 'lost', 'leave', 'skip'].includes(args.action)));
/* A board's end: counted won, lost, or put down with its own ✕ (收手 · 跳过) — the drawer's cancel. */
function boardEnds(verb, args, r, result) {
  if (verb !== 'task' || !isTask(args, r) || result?.ok === false) return null;
  if (args.action === 'done') return 'won';
  if (args.action === 'lost') return 'lost';
  return ['leave', 'skip'].includes(args.action) ? 'cancel' : null;
}
const boardOpens = e => ({ opens: 'play', arg: e.task, stage: `board:${e.task}` });
const dropWin = (s, content, r) => { if (s.wins?.[r.task]) delete s.wins[r.task]; };
/* A board kind: the defaults above, its own entries and cost. */
const board = (kind, own) => ({ kind, opens: boardOpens, takes: boardTakes, moves: () => false, ends: boardEnds, drop: dropWin, ...own });

/* The practice boards: every board a place on his map hosts (fixed or pooled — rules/rotation.mjs gamesEver), once the
   story has opened it (`after`), its series has a level for him, and — one fixed board, won once — it differs each play
   (rules/pool.mjs boardVaries). Wherever it is hosted: the drawer deals it to him where he stands. */
function practiceEntries(content, state, now) {
  const seen = new Set();
  for (const p of allPlaces(content)) {
    if (!placeOpen(content, state, p, now)) continue;
    for (const id of gamesEver(p)) {
      const t = taskOf(content, id);
      if (!t || seen.has(id) || !t.hosted || t.kind !== 'board' || t.stall || t.cut || t.shouchao || t.qiecuo || t.kao || t.mijing) continue;
      if (!hostedOpen(content, state, t) || seriesShut(content, state, t, { now })) continue;
      if (!boardVaries(t) && wonEver(state, id)) continue;
      seen.add(id);
    }
  }
  return [...seen].map(id => ({ id: `board:${id}`, task: id, title: String(pick(taskOf(content, id).title, state.lang) ?? id) }));
}

export const CATALOGUE = [
  board('board', {
    entries: practiceEntries,
    cost: (content, state, e) => boardCost(content, 'game', playedRow(content, e.task, taskOf(content, e.task), state.play_rows?.[e.task] ?? null)),
  }),
  // 兽潮 (rules/shouchao.mjs): tonight's night of 守墙关 and the 主力 塔防 kits.
  board('shouchao', { entries: (content, state) => tideEntry(content, state), cost: (content, state) => tideCost(content, state) }),
  // 比武切磋 (rules/qiecuo.mjs): the next bout on 格斗's board.
  board('qiecuo', {
    entries: (content, state) => boutEntry(content, state),
    cost: (content, state, e) => staminaCost(content, taskOf(content, e.task)?.qiecuo?.cost ?? 'game'),
  }),
  // 本王考考你 (rules/kao.mjs): she has him draw a thing they met; `kao open` deals the word, `kao miss` ends it unwon.
  board('kao', {
    entries: (content, state) => kaoEntry(content, state),
    cost: content => kaoCost(content),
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
    // Its fight: the wave's board, or a duel with a pool's beast at the round's place.
    takes: (verb, args, r) => (verb === 'duel' && String(args.id ?? '').startsWith('haunt:')) || ((verb === 'win' || verb === 'task') && isWave(args, r)),
    moves: (verb, args) => verb === 'duel' && String(args.id ?? '').startsWith('haunt:') && (args.action === 'mark' || args.picks != null),
    ends: (verb, args, r, result) => {
      if (verb === 'task' && isWave(args, r) && result?.ok !== false) return args.action === 'done' ? 'won' : args.action === 'lost' ? 'lost' : ['leave', 'skip'].includes(args.action) ? 'cancel' : null;
      if (verb !== 'duel' || !String(args.id ?? '').startsWith('haunt:') || !result?.ok || !result.outcome) return null;
      return result.outcome === 'won' ? 'won' : 'lost';
    },
    drop: (s, content, r, now) => { if (r.wave && s.wins?.[r.wave]) delete s.wins[r.wave]; yaoshouDrop(s, content, r, now); },
  },
  // 饭桶 · 开炉 (rules/fantong.mjs): a pot fed. Its 体力 is none: the bag pays for it.
  {
    kind: 'fantong',
    entries: (content, state, now) => fantongEntry(content, state, now),
    cost: () => 0,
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
  // 问卦 (rules/fortune.mjs): the day's 签 — one a day is what a day's 签 is.
  {
    kind: 'divine',
    entries: (content, state, now) => divineEntry(content, state, now),
    cost: () => 0,
    opens: () => ({ opens: 'divine', stage: 'hexagram' }),
    takes: verb => verb === 'divine',
    moves: (verb, args) => verb === 'divine' && (args.action ?? 'draw') === 'draw',
    ends: (verb, args, r, result) => (verb === 'divine' && (args.action || 'draw') === 'draw' && result?.ok ? 'won' : null),
    drop: () => {},
  },
];

const BY_KIND = new Map(CATALOGUE.map(g => [g.kind, g]));
export const gameOfKind = kind => BY_KIND.get(kind) ?? null;
/* The kinds, for the lock (tests/drawer-lock.test.mjs). */
export const DRAWER_KINDS = CATALOGUE.map(g => g.kind);
