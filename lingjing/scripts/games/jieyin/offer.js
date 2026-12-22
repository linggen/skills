// offer.js — a game's offer of 结印 to its player, for the kits whose level carries the whole offer (撒豆布阵, 撒豆冲关): the
// save's gate on a move, and the dock (helper.js offerSeals) wired to the play. 守墙关 and 守家 lay their own words and
// ready cards on the dock (games/shouqiang.js, games/shoulu.js offerJieyin).
import { NONE as NO_MASTERY, closing } from './mastery.js';

const HELPER = new URL('./helper.js', import.meta.url);

/** A move's `from` gate: open from the start, or once the save holds any of its marks; no marks given (the 游戏厅) → open.
    The one gate of every 塔防 host (守墙关 · 守家 · 撒豆布阵 · 撒豆冲关). */
export const gateOpen = (row, marks) => !row.from || !Array.isArray(marks) || (row.from.marks ?? []).some((m) => marks.includes(m));

/** 结印's button in the field, where it may be offered (games/jieyin/helper.js decides: no camera → null, nothing drawn,
    and the game is exactly the game without it — Hanli 10-21: 「用户结印失败, 或者不愿意使用摄像头, 塔防游戏也能正常完成」).
    `level.jieyin`: the offer as the kit lays it (its core's jieyinOf); `game`: the play (tools/<g>/src/main.js) — jieyinState ·
    jieyin(move, lane) · fizzle · paused · picking · say · jieyinProgress. What a cast strikes is the kit's core. */
export function offerJieyin(level, box, { lang, game, shell, marks, allowed, feed = false, reading = () => false, load = () => import(HELPER.href), mastery = NO_MASTERY }) {
  if (allowed !== true) return Promise.resolve(null);
  const c = level.jieyin, moves = (c?.moves ?? []).filter((m) => gateOpen(m, marks));
  if (!moves.length) return Promise.resolve(null);
  const t = (o) => o?.[lang] ?? o?.zh ?? '';
  const say = (text) => (shell?.say ? shell.say(lang === 'en' ? 'Xiaoman' : '小满', text, 2200) : game.say('xiaoman', text));
  return load().then(({ offerSeals }) => offerSeals({
    host: box, lang, allowed, feed, env: box.ownerDocument.defaultView ?? globalThis, moves, idle: c.idle, fastFps: c.armedFps,
    // the dock casts back an event (its move, the hand's lane): the row ids here are the 手势斗法 ids
    state: () => game.jieyinState(), cast: (e, lane) => { const ok = game.jieyin(e?.move ?? e, e?.lane ?? lane?.lane ?? lane); if (ok) mastery.report(e?.move ?? e); return ok; }, fizzle: () => game.fizzle(), say,
    call: () => t(game.jieyinState().leader ? c.sayLeader ?? c.say : c.say), first: moves.some((m) => m.id === 'feijian' && !m.from) ? c.first : null,
    paused: () => Boolean(reading() || shell?.paused?.() || game.paused()), aside: () => game.picking(), // reading: the lead card is up
    dock: c.dock, onProgress: (p) => game.jieyinProgress?.(p), // where the frame stands (the kit's data); the hand's progress → 小满 glows
  })).then((h) => closing(h, mastery)).catch((e) => { console.warn('[jieyin] offer', e); return null; });
}
