// rules/aside.mjs — 先放一放: the book set aside mid-passage, and taken up again at the same beat
// (Hanli, 2026-10-26: 「如果玩家在读剧情时, 能跳出来去玩小游戏, 玩完后在回来接着读, 就能让玩家自己控制…比较灵活」;
// and on what may be played meanwhile: 「后面剧情里的游戏不能跳出去玩」).
// Part of the rules engine; rules.mjs is its one door.
//
// The page plays a passage beat by beat (rules/tell.mjs, dialogue.js). Setting it aside writes its place
// on the save (`aside`: the scene, the passages still to play from the one on show, and the beat), so a
// reload, another browser or the phone takes it up at the same beat (`resume`, the beats built again
// from the book, both languages). While it is set aside the story does not move: one declared rule says
// what may be played — ASIDE_KINDS, each only when its own system has it open now (the 小游戏抽屉's card, 闭关,
// 功课, the story gates) — and every other verb that writes is refused in the world's words. Never inside a
// key beat's lock (world.mjs lockOf: the map is shut there anyway).
import { dayKey, pick, poolSpent } from '../state.mjs';
import { clone, refuse } from './core.mjs';
import { aside as asideItem } from './tell.mjs';
import { encounterOf, lockOf, placeOf, poolWait, sceneOf } from './world.mjs';
import { happeningTray } from './happenings.mjs';
import { visitorsTray } from './visiting.mjs';
import { drawerTakes } from './drawer.mjs';

/* What he is told when a verb would move the story while the book is set aside. */
const HELD = {
  zh: '书还摊在这一页。先接着读完，故事才往下走。',
  en: 'The book is still open at this page. Read on first; then the story moves.',
};
const held = (state, verb) => refuse('aside', pick(HELD, state.lang), { verb });

/* ── The one registry: every game played beside the story, what each may do while the book is set aside, and
   what each puts in 手边的棋局 ──
   Each kind declares, as its own system reads it:
   · `open` / `takes` (先放一放): whether it is open now (from Look's reading as the page gets it — a shut system is
     already out of it) and which verb calls are its. A kind without `open` is never played while the book is set aside.
   · `tray` (rules/tray.mjs, Hanli 2026-11-02): its entries in the tray, each `{ id, title?, left?: {unit, n?, of?},
     places?: [place ids, the first where he stands] | null (anywhere), opens?: the page's opener, arg?, stage?: the
     stage card that already shows it (`card` or `card:id`), task?: the task it stands for, wait_min?: a cooldown, shut?,
     notice?: nothing to open }`. A small game is no kind here: it is the 小游戏抽屉's (rules/drawer-games.mjs), one card,
     Look's `drawer` — never a row of the tray. */
const tasksOf = view => view?.tasks ?? [];
const lockedIn = (view, system) => (view?.locked ?? []).includes(system);
/* 闭关 may be entered: not in one, and not shut by a story gate — or shut with 体力 spent (rules/locks.mjs lockedVerb: no gate
   strands him at 0). */
const secludable = (content, state, view) => Boolean(view) && !state.seclusion && (!lockedIn(view, 'seclusion') || poolSpent(content, state));
export const PLAY_KINDS = [
  { kind: 'gongke', // 人间功课 (rules/gongke.mjs) — on the goal card, not in the tray
    open: (content, state, view) => (view?.gongke ? [{ id: 'gongke' }] : []),
    takes: (verb, args) => verb === 'task' && args.action === 'check' },
  { kind: 'drawer', // 小游戏抽屉 (rules/drawer.mjs): its one card — and, while its round is open, that game's verbs
    open: (content, state, view) => (view?.drawer?.offer ? [{ id: 'drawer', title: view.drawer.offer.title ?? null }] : []),
    takes: (verb, args, content, state) => drawerTakes(state, verb, args) },
  { kind: 'pool', // a pool's fight at the place he stands — the map's, never the drawer's (world.mjs encounterOf; 体力 is the fight's own)
    open: (content, state, view, now) => { const e = encounterOf(content, state, now); return e?.pool ? [{ id: e.game.id, title: e.creature.name }] : []; },
    takes: (verb, args) => (verb === 'duel' && String(args.id ?? '').startsWith('haunt:')) || verb === 'tame' || verb === 'reroll',
    // Its beast where he stands, or its rest (world.mjs poolWait).
    tray: (content, state, view, now) => {
      const e = encounterOf(content, state, now), w = poolWait(content, state, now);
      if (e?.pool) return [{ id: e.game.id, title: e.creature.name, places: [state.place], opens: 'duel', arg: e.game.id, stage: `duel:${e.game.id}` }];
      return w ? [{ ...w, places: [state.place] }] : [];
    } },
  { kind: 'seclusion', // 闭关, where the story has opened it (rules/seclusion.mjs)
    open: (content, state, view) => (secludable(content, state, view) ? [{ id: 'seclusion' }] : []),
    takes: verb => verb === 'seclude',
    // `standing`: on hand all day, nothing new (Hanli 11-05: 「这个闭关卡一直这么显示吗? 可以折叠进全部dialog里」) — 全部 holds it,
    // never the strip (rules/agenda.mjs). Spent 体力 still brings it to the strip as the one way on (cards.js trayRestHtml).
    // Never dealt by a draw (Hanli 11-09: 「手机上闭关不用放主页面常驻, 全部里有就行」): it stands in 全部 all day
    // (rules/agenda.mjs `standing`).
    tray: (content, state, view) => (secludable(content, state, view) ? [{ id: 'seclusion', left: { unit: 'today' }, opens: 'seclude', stage: 'seclude', standing: true }] : []) },
  { kind: 'her', // 今日传闻 (rules/tale.mjs): the story's own thread, on its card — and 论道 · 定数, her words with him — and
    // 问签 (rules/fortune.mjs), once a real day: never in the 小游戏抽屉 (Hanli 2026-12-09: 「问签不进抽屉」), its own way in.
    open: (content, state, view) => [
      ...(view?.tale && !view.tale.dropped ? [{ id: 'tale', title: view.tale.title ?? null }] : []),
      ...(view && !view.divination && !lockedIn(view, 'divine') ? [{ id: 'divine' }] : []),
    ],
    takes: verb => ['tale', 'lundao', 'divine', 'fate'].includes(verb),
    // In the tray: 问签, till the day's 签 is drawn.
    tray: (content, state, view) => (view && !view.divination && !lockedIn(view, 'divine') ? [{ id: 'divine', left: { unit: 'today' }, opens: 'divine', stage: 'hexagram' }] : []) },
  // `in: 'shi'`: the 事 book lists it (cards.js bookPopHtml) — one place for one thing, the tray holds games only
  // (Hanli 11-02: 「在事里有的, 是否不用放下面显示?」). Declared here, drawn there.
  { kind: 'errands', in: 'shi', // 执事堂's work (errands.mjs workOf): where errands wait to be taken, how many
    tray: (content, state, view) => (view?.work?.kind === 'errand' && view.work.titles?.length
      ? [{ id: 'errands', left: { unit: 'errands', n: view.work.titles.length }, places: [view.work.place.id], opens: 'book', stage: 'offer' }] : []) },
  { kind: 'happening', // 观里的事 (rules/happenings.mjs): the 时辰's happenings lit and not yet gone to — a place, who asks, why;
    // the game it deals named only where he stands. Its own draw.
    tray: (content, state, view, now) => (view ? happeningTray(content, state, now) : []) },
  { kind: 'mijing', // 2026-11-12: 秘境令 away from the door lives in this tray row and 全部; the door and run keep their cards.
    tray: (content, state, view) => (view?.mijing?.away ? [{ id: 'mijing', ...(view.mijing.runs_left != null ? { realm_runs: view.mijing.runs_left, cap_day: view.mijing.cap_day, door_cost: view.mijing.door_cost, notice: view.mijing.runs_left === 0 } : { left: { unit: 'keys', n: view.mijing.keys } }), places: [view.mijing.door.id], stage: 'mijing' }] : []) },
  { kind: 'chance', in: 'shi', // the day's 机缘 (road.mjs chanceBrief): where, the minutes left — met on arrival
    tray: (content, state, view) => { const c = view?.chance; return c?.minutes_left > 0 && !c.here ? [{ id: 'chance', left: { unit: 'ends', n: c.minutes_left }, places: [c.place.id] }] : []; } },
  { kind: 'visitor', in: 'shi', // a visiting shop (rules/visiting.mjs): standing today, or up tomorrow (a notice)
    tray: (content, state, view, now) => (view ? visitorsTray(content, state, now) : []) },
];
/* 先放一放's facet of the registry: the kinds that may be played while the book is set aside. */
export const ASIDE_KINDS = PLAY_KINDS.filter(k => k.open);

/* Verbs that never move the story: reads, the page's own marks, the save's keeping, the shelf, the
   pouch, the 饭桶, an errand held — and these two. */
export const ASIDE_ALWAYS = new Set(['look', 'show', 'progress', 'story', 'bag', 'gear', 'deck', 'atlas', 'saves', 'save', 'load', 'forget',
  'lang', 'summarize', 'greet', 'remember', 'appear', 'unrolled', 'unfolded', 'unstick', 'reveal', 'quest', 'seals', 'trade', 'haggle', 'refine', 'aside', 'resume',
  // 饭桶 · 开炉: the 储物袋's own page, no small game (Hanli 2026-12-12) — as the pouch above, it moves nothing of the story.
  'fantong',
  // 灵田 (rules/lingtian.mjs): his own field, as the 饭桶 — it moves nothing of the story.
  'lingtian']);
/* Verbs that move the story, or take him elsewhere: refused while the book is set aside (Move and Go
   too: no kind takes them since the 秘境 rerun was retired, 2026-10-28). */
export const ASIDE_REFUSED = new Set(['move', 'go', 'resolve', 'judge', 'travel', 'fly', 'meet', 'ring', 'make', 'enter', 'leave', 'build',
  'worlds', 'amend', 'art', 'mijing',
  // 旁炉 (rules/panglu.mjs): a batch at the 丹房's side furnace — no kind takes it; it waits for the book.
  'panglu']);
/* Verbs some kind may take (a call each kind's `takes` answers); else refused. */
export const ASIDE_KIND_VERBS = new Set(['drawer', 'task', 'win', 'duel', 'reroll', 'tame', 'yaoshou', 'seclude', 'duizi', 'kao', 'tale',
  'lundao', 'divine', 'fate']);

/* What may be played now, while set aside (or, before, whether the control has anything to offer). */
export function asideOffers(content, state, view, now = new Date()) {
  return ASIDE_KINDS.flatMap(k => k.open(content, state, view, now).map(o => ({ kind: k.kind, ...o })));
}

/* The refusal for a verb while the book is set aside, or null. */
export function asideVerb(content, state, verb, args = {}, ctx = {}) {
  if (!state?.aside || ASIDE_ALWAYS.has(verb)) return null;
  // 收手 never moves the story: a board put down while the book is set aside is put down (rules/skips.mjs leaveBoard).
  if (verb === 'task' && args.action === 'leave') return null;
  if (ASIDE_KIND_VERBS.has(verb) && ASIDE_KINDS.some(k => k.takes(verb, args, content, state, ctx.now ?? new Date()))) return null;
  return held(state, verb);
}

/* ── The two verbs ── */

/* A passage key the box plays (tell.mjs keys): a scene's own, its rest after a board, a choice's. */
const KINDS = new Set(['scene', 'after', 'choice']);
const keyOk = (content, state, it) => KINDS.has(it?.of) && typeof it.id === 'string' && Boolean(asideItem(content, state, it));

/* `aside --items=[{of,id},…] --i=<passage> --j=<beat>`: the scene's passages, the one on show and its beat.
   Refused inside a key beat's lock, with nothing to play meanwhile, or for a passage the book
   does not hold here. */
export function setAside(state, content, ctx, args = {}) {
  if (lockOf(content, state)) return refuse('locked', null);
  if (state.fight) return refuse('in-a-fight', null);
  let items = args.items;
  if (typeof items === 'string') { try { items = JSON.parse(items); } catch { return refuse('bad-items', null); } }
  items = (Array.isArray(items) ? items : []).map(it => ({ of: String(it?.of ?? ''), id: String(it?.id ?? '') }));
  if (!items.length || !items.every(it => keyOk(content, state, it))) return refuse('not-a-passage', null);
  const i = Number(args.i ?? 0), j = Number(args.j ?? 0);
  if (![i, j].every((n) => Number.isInteger(n) && n >= 0) || i >= items.length) return refuse('bad-beat', null);
  const s = clone(state);
  s.aside = { scene: state.scene, items, i, j, at: (ctx.now ?? new Date()).toISOString() };
  return { state: s, result: { ok: true, aside: { scene: state.scene, i, j } } };
}

/* `resume`: the passages again as the box plays them (both languages), at the passage and beat set aside — its
   set piece and the ones before it not played again — and the save as before. Back at the scene's
   place if he stands elsewhere. */
export function resume(state, content, ctx) {
  const a = state.aside;
  if (!a) return refuse('not-aside', null);
  const all = a.items.map(it => asideItem(content, state, it)), i = Math.min(a.i ?? 0, all.length - 1);
  const items = all.filter(Boolean), at = Math.max(0, items.indexOf(all[i]));
  const s = clone(state);
  delete s.aside;
  const scene = sceneOf(content, s);
  if (scene?.at && s.place !== scene.at && placeOf(content, scene.at)) s.place = scene.at;
  const unpiece = ({ piece, ...rest }) => rest;
  items.forEach((it, k) => { if (k <= at) for (const lang of ['zh', 'en']) it.beats[lang] = (it.beats[lang] ?? []).map((b, n) => (b.piece && (k < at || n <= a.j) ? unpiece(b) : b)); });
  const j = items.length ? Math.min(a.j, Math.max(0, (items[at].beats.zh ?? []).length - 1)) : 0;
  return { state: s, result: { ok: true, scene: a.scene, i: at, j, items, day: dayKey(ctx.now ?? new Date()) } };
}

/* What Look carries: while set aside, where (the scene, the beat) and what may be played; before, only
   the offers — the page shows 先放一放 while there is something, never inside a key beat's lock. */
export function asideLook(content, state, view, now = new Date()) {
  if (!state.aside && lockOf(content, state)) return null;
  const offers = asideOffers(content, state, view, now);
  if (state.aside) return { aside: { on: true, scene: state.aside.scene, i: state.aside.i ?? 0, j: state.aside.j, offers } };
  return offers.length ? { aside: { on: false, offers } } : null;
}

