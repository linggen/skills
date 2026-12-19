// rules/verbs.mjs — The verb table, quest and show.
// Part of the rules engine; rules.mjs is its one door.
import { questPays } from './errands.mjs';
import { dayKey, fill, pick } from '../state.mjs';
import { artBrief, artOf, refine } from './arms.mjs';
import { deck } from './cards.mjs';
import { clone, judge, paysOf, refuse, resolve, setRiddleAside } from './core.mjs';
import { choreGrant, kaifuList, kaifuReady } from './chores.mjs';
import { publishMenu, shareRow } from './share.mjs';
import { greet } from './daily.mjs';
import { afterMet, layerMet, awayLine, BOOK_MAX, bookOf, chosenPath, complete, countsOf, forkAt, gearBrief, givesOf, HANDED_KEEP, handedOne, mootQuest, noticeAt, noticeOf, openPaths, questDoneBefore, questNow, questOf, questReady, settleErrands, withGiver } from './errands.mjs';
import { meet } from './road.mjs';
import { wallLapsed, wallPosts } from './rotation.mjs';
import { grantPass } from './world.mjs';
import { remember, writeChoice } from './ledger.mjs';
import { PAGE_OWNS, showable } from '../stage.mjs';
import { bag } from './pouch.mjs';
import { progress } from './did.mjs';
import { divine, fate } from './fortune.mjs';
import { gated } from './locks.mjs';
import { look, stageAt } from './look.mjs';
import { examine } from './examine.mjs';
import { stageTurn } from './gates.mjs';
import { fantong, fantongBook, fantongOpen, fantongRecipes } from './fantong.mjs';
import { xinshi, xinshiDue, xinshiLook } from './xinshi.mjs';
import { drawer } from './drawer.mjs';
import { duel, lundao, questCheck, task, win } from './tasks.mjs';
import { reroll } from './match.mjs';
import { seclude } from './seclusion.mjs';
import { resume, setAside } from './aside.mjs';
import { mijing } from './mijing.mjs';
import { unstick } from './unstick.mjs';
import { reveal } from './wordboard.mjs';
import { story } from './story.mjs';
import { go, lang, move, summarize, trade } from './travel.mjs';
import { placeName, placeOf } from './world.mjs';
import { fly, inkMapOf, jiudingBrief, unfolded, unrolled } from './inkmap.mjs';
import { amend, art, atlas, build, enter, forget, leave, load, make, ring, save, saves, tame, travel, wake, worlds } from './worlds.mjs';
import { yaoshou } from './yaoshou.mjs';
import { panglu, pangluOpen } from './panglu.mjs';
import { lingtian } from './lingtian.mjs';
import { seals, sealsShown } from './seals.mjs';
import { joinConverted } from './cap.mjs';

/* Every verb kept to the story gates (rules/locks.mjs): a shut system's verb is refused `not-yet`. */
export const VERBS = gated({
  look: (s, c, x, args = {}) => {
    // `--at`: look at one thing in the scene (看, rules/examine.mjs) — free, written on the save.
    if (args.at != null) return examine(s, c, x, args);
    // `--day` (the page's preview of a festival, and tests) moves only `today`.
    if (args.day) x = { ...x, day: args.day };
    const woke = wake(s, c, x);
    // An art taught on waking (a companion from before the arts) is said once.
    const learned = woke ? (woke.arts ?? []).filter(id => !(s.arts ?? []).includes(id)).map(id => artBrief(c, woke, artOf(c, id))) : [];
    const aside = setRiddleAside(c, woke ?? s, x) ?? woke;
    // 九鼎 home (rules/inkmap.mjs): the page plays 鼎归 · 地图晕开 when the list grows.
    const jiuding = jiudingBrief(c, aside ?? s);
    const result = { ...look(aside ?? s, c, x), ...(learned.length ? { learned } : {}), ...(jiuding ? { jiuding } : {}) };
    // Said once: the call is marked told the moment it is handed over.
    let next = aside;
    // Pin the first question handed to the page, even if the page closes without an answer.
    const question = x.reader == null && xinshiDue(aside ?? s, c, x.now);
    if (question && (aside ?? s).xinshi?.day !== dayKey(x.now)) {
      next = clone(aside ?? s);
      next.xinshi = { day: dayKey(x.now), id: question.id, done: false, asked: [...(next.xinshi?.asked ?? []), question.id] };
      result.xinshi = xinshiLook(next, c, x.now);
      result.stage = look(next, c, x).stage;
    }
    if (result.quest?.say) {
      next = clone(next ?? aside ?? s);
      next.companion = { ...next.companion, told: true };
    }
    return { state: next, result };
  },
  resolve, judge, task, win, duel, reroll, tame, refine, summarize, move, trade, lang, make, enter, leave, build, worlds, travel, amend, art,
  go, saves, save, load, forget, divine, fate, ring, show, quest, meet, greet, deck, lundao, progress, seclude, bag, fantong, yaoshou,
  // 旁炉 · 炸炉 (rules/panglu.mjs): a herb into the 丹房's side furnace, the batch rolled by his count.
  panglu,
  // 灵田 (rules/lingtian.mjs): his corner of the 药园, his from wm-yaoyuan — its look; refused `not-yet` before.
  lingtian,
  // 师父传印 (rules/seals.mjs): the 印谱's reads, a seal learned, the casts that grow its mastery — the page's writes.
  seals,
  // 秘境探险 (rules/mijing.mjs): the page's own verb — in at the door, the map's rooms, out.
  mijing,
  // 录 shows the 饭桶's 方子 found so far and its 图鉴 (rules/fantong.mjs).
  story: (s, c, x, args) => {
    const out = story(s, c, x, args), found = out.result?.ok ? fantongRecipes(c, s) : [];
    const book = out.result?.ok ? fantongBook(c, s) : null; // and its 图鉴: every thing that has come out
    return found.length || book ? { ...out, result: { ...out.result, ...(found.length ? { fantong: found } : {}), ...(book ? { fantong_book: book } : {}) } } : out;
  },
  // `fantong`: the 物品 panel's 饭桶 chip shows once he holds it.
  // The thing the 饭桶 needs is its tab, never a tile too (Hanli, 2026-10-27: 「饭桶不要出现在储物袋中了」).
  gear: (s, c, x) => {
    const g = gearBrief(c, s, x?.now), open = fantongOpen(c, s), key = c.fantong?.needs?.item;
    // `panglu`: the 旁炉 tab, where he stands at the 丹房's side furnace once it is his (rules/panglu.mjs).
    return { state: null, result: { ok: true, gear: { ...g, ...(open ? { fantong: true, bag: g.bag.filter(i => i.id !== key) } : {}), ...(pangluOpen(c, s) ? { panglu: true } : {}), ...(sealsShown(c, s) ? { seals: true } : {}) } } };
  },
  appear, remember, unstick, xinshi,
  // A 对话 board's word game told on his outright ask (rules/wordboard.mjs): Ling's Reveal, 银月's Whisper.
  reveal,
  // 小游戏抽屉 (rules/drawer.mjs): the one card — look · play · move · cancel.
  drawer,
  // The page's map: each province's places, and the 九州 in ink as the save stands (rules/inkmap.mjs).
  atlas: (s, c, x, args) => {
    const out = atlas(s, c, x, args), ink = inkMapOf(c, s, x.now);
    return ink ? { ...out, result: { ...out.result, ink: { ...ink, shapes: c.world.atlas.shapes ?? {}, ...(c.world.atlas.paint ? { paint: c.world.atlas.paint } : {}) } } } : out;
  },
  fly, unrolled, unfolded,
  // 先放一放 · 接着读 (rules/aside.mjs): the book set aside mid-passage, and taken up at the same beat.
  aside: setAside, resume,
});

/* A beast's first sight (creatures.json `appear`) played on the page's stage
   — the page's alone: kept on the save, so every later meeting shows one line. */
function appear(state, content, ctx, args) {
  const id = String(args.id ?? '');
  if (!content.creatures.creatures.some(c => c.id === id && c.appear)) return refuse('no-appear', null);
  if ((state.appeared ?? []).includes(id)) return { state: null, result: { ok: true, appeared: id, seen: true } };
  const s = clone(state);
  s.appeared = [...(state.appeared ?? []), id];
  return { state: s, result: { ok: true, appeared: id } };
}

/* Quest — 接下 · 交差 · 撂下 (design.md § 差事). The world's errands, taken by
   the player and counted by the rules. `take` at the giver; `turn` wherever he
   stands, the moment the counts are met (a person's, where that person is); `drop` is WoW's abandon, no penalty. */
export function quest(state, content, ctx, args) {
  const id = String(args.id ?? ''), lang = state.lang;
  const action = String(args.action ?? 'take');
  // 阶段任务 (rules/gates.mjs): 交差 once the layer is full — it pays 灵石, once.
  if (id === 'stage') return action === 'turn' ? stageTurn(content, state, ctx) : refuse('unknown-action', null, { actions: ['turn'] });
  // The page's own reading of one line: everything a row expands to. It is
  // asked for on a tap and never rides Look, so it costs Ling nothing (his,
  // 2026-09-21: what the page knows it shows — the model is for telling).
  if (action === 'info') return { state: null, result: questInfo(state, content, ctx, id) };
  // 开府 in full, for the page's own section — a read, never on Look.
  if (action === 'kaifu') return { state: null, result: { ok: true, kaifu: kaifuList(state, ctx.quests ?? [], ctx.now, lang, content) } };
  // 传音 (rules/share.mjs): the page's alone — a share made, and the game's own menu put out.
  if (action === 'menu' || action === 'share') return ctx.reader ? refuse('page-only', null) : action === 'menu' ? { state: null, result: publishMenu() } : shareTurn(state, content, ctx);
  // 开府 handed in all at once (Hanli, 2026-11-02): every done row, one tap.
  if (action === 'turn' && id === 'kaifu') return kaifuTurnAll(state, content, ctx);
  // A 功课 is handed in with the same word as any errand; its app is the witness.
  if (action === 'turn' && (ctx.quests ?? []).some(x => x.id === id)) return choreTurn(state, content, ctx, id);
  const q = questOf(content, id);
  if (!q) return refuse('no-such-quest', null, { book: bookOf(content, state, lang, ctx) });
  const s = clone(state);
  s.quests ??= {};

  if (action === 'drop') {
    if (!s.quests[id] || questDoneBefore(s, id)) return refuse('not-taken', null);
    delete s.quests[id];
    return { state: s, result: { ok: true, dropped: id, book: bookOf(content, s, lang, ctx) } };
  }

  if (action === 'take') {
    if (s.quests[id]) return refuse(questDoneBefore(s, id) ? 'already-done' : 'already-taken', null);
    if (q.from?.place !== s.place) return refuse('not-here', null, { at: placeName(content, s, placeOf(content, q.from.place)) });
    if (mootQuest(s, q)) return refuse('already-done', null);
    if (q.opens?.after && !afterMet(content, s, q.opens.after)) return refuse('not-yet', null);
    // 打妖的红牌，五层以下，不许揭 (古七): a layer the tag asks.
    if (!layerMet(content, s, q)) return refuse('not-yet', pick({ zh: '打妖的红牌，五层以下，不许揭。', en: 'A red tag for beast work: below the fifth layer, no one may take it.' }, lang));
    if (Object.keys(s.quests).filter(x => !questDoneBefore(s, x)).length >= BOOK_MAX) {
      return refuse('book-full', pick({ zh: `手上已有${BOOK_MAX}件事，先了一件。`, en: `Three things are already in hand — finish one first.` }, lang), { book: bookOf(content, s, lang, ctx) });
    }
    // One 令 at a time (执事堂, 2026-10-15): the next waits until the first is spent.
    if (q.pass && s.pass) return refuse('pass-held', pick({ zh: '腰里已挂着一块令。先把那一件了了，再来揭。', en: 'A pass already hangs at your belt. See that one through before you take another.' }, lang));
    if (q.notice && noticeAt(content, s, ctx.now)?.id !== id) return refuse('not-posted', null);
    // A wall's tag is taken the day it is up (rules/rotation.mjs), and an earlier day's leaves the save as it is taken.
    if (q.wall && !wallPosts(content, s, ctx.now).some(p => p.id === id)) return refuse('not-posted', pick({ zh: '东墙上今天没挂这块牌子。', en: 'That tag is not on the east wall today.' }, lang));
    for (const old of Object.keys(s.quests)) if (wallLapsed(old, ctx.now)) delete s.quests[old];
    // A notice done on an earlier day has nothing left to say: the save keeps today's only.
    for (const old of Object.keys(s.quests)) if (noticeOf(content, old) && questDoneBefore(s, old) && noticeOf(content, old).day !== q.day) delete s.quests[old];
    s.quests[id] = { took: dayKey(ctx.now), have: {} };
    // A 执事堂 task below the mountain hangs its 令 on him: the road to that one place opens (world.mjs grantPass).
    grantPass(content, s, q, ctx.now);
    return { state: s, result: { ok: true, took: id, title: pick(q.title, lang), book: bookOf(content, s, lang, ctx) } };
  }

  if (action === 'choose') return chooseFork(content, s, ctx, id, q, String(args.path ?? ''));
  if (action !== 'turn') return refuse('unknown-action', null, { actions: ['take', 'turn', 'drop', 'info', 'kaifu', 'choose'] });
  if (!s.quests[id]) return refuse('not-taken', null);
  if (questDoneBefore(s, id)) return refuse('already-done', null);
  if (!questReady(content, s, q)) return refuse('not-done', null, { need: countsOf(content, s, q).map(n => ({ kind: n.kind, have: n.have, n: n.n })) });
  if (!withGiver(s, q)) return refuse('not-with-giver', awayLine(content, s, q), { at: placeName(content, s, placeOf(content, q.from.place)) });
  // What the need consumed: a `carry` hands the thing over.
  const h = complete(content, s, ctx, id, q);
  s.handed = [...(s.handed ?? []), h].slice(-HANDED_KEEP);
  const told = handedOne(content, s, h);
  // What the errand found (`seen`: the 香烛铺's ledger) comes back with the hand-in — the page shows it then — and, as a hand-in
  // met on arrival does (errands.mjs handedOne), the giver's last word and the thing given: a fork's path's own (D-4, 阿禾's
  // 萝卜 are carried, so her word is said at this tap).
  return { state: s, result: { ok: true, turned: id, title: told.title, paid: h.paid, book: bookOf(content, s, lang, ctx),
    ...(q.seen ? { seen: fill(pick(q.seen, lang), s, content) } : {}), ...(told.done ? { done: told.done } : {}), ...(told.gives ? { gives: told.gives } : {}),
    ...(told.next ? { then: told.next } : {}) } };
}

/* 拿个主意 — a 差事's fork (errands.mjs errandNow): one path, taken where the fork stands once the errand's own steps are
   met, and never again — its mark is what holds it. What it leaves (the mark, its 恩仇簿 lines) is written where a scene's
   exit writes its own (ledger.mjs writeChoice); a path that asks nothing more is handed in at once, as any errand met. */
function chooseFork(content, s, ctx, id, q, pathId) {
  const lang = s.lang;
  if (!q.fork) return refuse('no-fork', null);
  if (!s.quests[id] || questDoneBefore(s, id)) return refuse(s.quests[id] ? 'already-done' : 'not-taken', null);
  const taken = chosenPath(s, q);
  if (taken) return refuse('already-chosen', null, { path: taken.id });
  const need = countsOf(content, s, q), at = need.findIndex(n => n.kind === 'choose');
  if (need.slice(0, at).some(n => !n.done)) return refuse('not-yet', null, { need: need.slice(0, at).map(n => ({ kind: n.kind, have: n.have, n: n.n })) });
  if (s.place !== forkAt(q)) return refuse('not-here', null, { at: placeName(content, s, placeOf(content, forkAt(q))) });
  const path = openPaths(s, q, ctx.now).find(p => p.id === pathId);
  if (!path) return refuse('unknown-path', null, { paths: openPaths(s, q, ctx.now).map(p => p.id) });
  // A few stones handed over with the choice (`take.wealth`, as a scene exit's — core.mjs resolve): checked before the mark,
  // which is never taken back — short of them, nothing is written and the fork stays (孙二狗's 〔赔个不是〕, D-2).
  const price = path.take?.wealth ?? 0;
  if (price && !((s.wealth ?? 0) >= price)) return refuse('needs-wealth', fill(pick(path.refuse, lang), s, content), { wealth: price });
  if (price) s.wealth -= price;
  const wrote = writeChoice(content, s, path, ctx);
  const handed = settleErrands(content, s, ctx);
  return { state: s, result: { ok: true, chose: path.id, label: fill(pick(path.label, lang), s, content), ...(wrote.length ? { ledger: wrote } : {}), ...(handed.length ? { handed } : {}), book: bookOf(content, s, lang, ctx) } };
}

function questInfo(state, content, ctx, id) {
  const lang = state.lang, row = bookOf(content, state, lang, ctx).find(b => b.id === id);
  const chore = (ctx.quests ?? []).find(x => x.id === id);
  // `grant` is what was authored; `pays` is what lands — caps, roots, the
  // day's cast and the tier counted (the card shows `pays`).
  if (chore) {
    const { table, ...grant } = choreGrant(content, chore, state, ctx.now);
    return { ok: true, id, kind: 'chore', title: pick(chore.title, lang), app: chore.app, period: chore.period, device: chore.device ?? null, grant,
      pays: { ...paysOf(content, state, ctx.now, { table, ...grant }), stamina: grant.stamina }, ...(row ? { need: row.need, ready: row.ready } : {}) };
  }
  const q = questNow(content, state, id);
  if (!q) return { ok: false, refused: 'no-such-quest' };
  const next = q.then ? questOf(content, q.then) : null;
  return { ok: true, id, kind: 'errand', title: pick(q.title, lang), who: q.from.who ? pick(q.from.who, lang) : null, say: fill(pick(q.say, lang), state),
    from: placeName(content, state, placeOf(content, q.from.place)), grant: q.grant, pays: questPays(content, state, ctx.now, q), taken: Boolean(row),
    ...(row ? { need: row.need, where: row.where, ready: row.ready } : { need: q.need.map(n => ({ kind: n.kind, have: 0, n: n.n })) }),
    ...givesOf(content, q.grant, lang),
    // `then` is the wrapper's word to Ling on every result; the next link is `next`.
    ...(next ? { next: pick(next.title, lang) } : {}) };
}

/* Every 开府 row done and unpaid, handed in together: each paid as its own
   hand-in would be, the sums said once. */
function kaifuTurnAll(state, content, ctx) {
  const ready = kaifuReady(state, ctx.quests ?? [], ctx.now, content);
  if (!ready.length) return refuse('not-done', null);
  let s = state;
  const turned = [], paid = { progress: 0, wealth: 0 };
  let stamina = 0;
  for (const q of ready) {
    const one = questCheck(s, content, ctx, q.id);
    if (!one.state) continue;
    s = one.state;
    turned.push({ id: q.id, title: pick(q.title, state.lang) });
    paid.progress += one.result.paid?.progress ?? 0;
    paid.wealth += (one.result.paid?.wealth ?? 0) + (one.result.owed?.wealth ?? 0);
    if (one.result.paid?.converted) paid.converted = joinConverted(paid.converted, one.result.paid.converted);
    stamina += Number(one.result.stamina?.added ?? one.result.stamina) || 0;
  }
  if (!turned.length) return refuse('not-done', null);
  return { state: s, result: { ok: true, turned: 'kaifu', title: turned.map(t => t.title).join(' · '), quests: turned, paid, stamina, book: bookOf(content, s, state.lang, ctx), kaifu: kaifuList(s, ctx.quests ?? [], ctx.now, state.lang, content) } };
}

/* 传音: the share stamped, then handed in at once (choreTurn). Before 入门 the verb itself is shut (locks.mjs). */
function shareTurn(state, content, ctx) {
  const row = shareRow(ctx.now);
  const out = choreTurn(state, content, { ...ctx, quests: [...(ctx.quests ?? []).filter(x => x.id !== row.id), row] }, row.id);
  return out.state ? { ...out, result: { ...out.result, shared: true } } : out;
}

function choreTurn(state, content, ctx, id) {
  const checked = questCheck(state, content, ctx, id);
  if (!checked.state) return checked;
  const q = ctx.quests.find(x => x.id === id);
  return { state: checked.state, result: { ...checked.result, turned: id, title: pick(q.title, state.lang), book: bookOf(content, checked.state, state.lang, ctx) } };
}

/* Show — the cards Ling puts before the player, WRITTEN DOWN. It was a
   declarative tool until 2026-09-18: the page read the call off the chat
   stream and nobody else ever knew what stood on the stage, so the rules could
   not keep the question off it and a reload wiped it. Now the save holds it,
   which is what lets one reading serve both sides (his law: a widget stands in
   the chat or on the stage, both are told, only one shows it).

   Kept for the scene it was shown at, so walking away clears the stage by
   itself. */
export function show(state, content, ctx, args) {
  let cards = args.cards ?? [];
  if (typeof cards === 'string') { try { cards = JSON.parse(cards); } catch { return refuse('bad-cards', null); } }
  cards = (Array.isArray(cards) ? cards : []).filter(c => c && typeof c.card === 'string').map(c => ({ ...c }));
  if (!cards.length) return refuse('no-cards', null);
  // The panel, the people, the goal… are the page's own (stage.mjs PAGE_OWNS):
  // shown by Ling too they stood twice (2026-09-29). Dropped, and she is told.
  const dropped = cards.filter(c => PAGE_OWNS.has(c.card)).map(c => c.card);
  cards = cards.filter(showable);
  const told = dropped.length ? { dropped, why: 'the page draws these itself' } : {};
  if (!cards.length) return { state, result: { ok: true, shown: [], ...told } };
  const s = clone(state);
  s.shown = cards;
  s.shown_at = stageAt(content, s);
  return { state: s, result: { ok: true, shown: cards, ...told } };
}
