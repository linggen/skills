// nudge.js — 「点 ? 看…」: a player stuck on a board must NOTICE that the bar's ? helps (Hanli, on 华容道: he asked
// 「这个游戏怎么过?」 and never knew the ? already lights a next move). After a quiet stretch with no hand on the board the
// ? pulses and one short line stands near it; the player's next hand puts it away, and it returns only after another
// whole stretch.
//
// ONE place decides it, for the Mac's frame and the phone's native bar alike: the shell (games/shell.js) keeps the nudge's
// row in each board's store entry and answers `nudgeOf(id)` — the line to show, or null. The Mac draws it in the frame; the
// phone's host (games/phone/host.js) carries the same answer on its `tools` message, and the native bar only draws what it
// is told: no second timer anywhere. What this file holds is the nudge's own — how long a stretch is, the words, and the
// rule of when it is on; what the shell adds is whether the board is in play (paused, a lead card up).

/** How long the board stands quiet before the ? is pointed at. The one number, for both devices. */
export const NUDGE_QUIET_MS = 40_000;

const WORDS = {
  zh: { step: '点 ? 看下一步', how: '点 ? 看玩法' },
  en: { step: 'Tap ? for the next step', how: 'Tap ? for how to play' },
};

/** The line for a board's ? : 「看下一步」 when the game declares its ask gives a step (`meta.askStep`: 华容道 · 拼图 light
    one move or piece), else 「看玩法」 — a game whose ask only explains. */
export const nudgeLineOf = (mod, lang = 'zh') => WORDS[lang === 'en' ? 'en' : 'zh'][mod?.meta?.askStep ? 'step' : 'how'];

/* A board's nudge is a row the shell keeps in the board's own store entry (so a board forgotten forgets it): { line, last } —
   its line, and when a hand last touched the board. Time is always handed in, never read here. */

/** The row for a board that has a ? with this line (a falsy line: it has none). Drawn again, the row keeps its quiet clock. */
export const nudgeRow = (row, line, now) => (line ? { line, last: row?.last ?? now } : null);

/** A hand on the board (a move, a tap of ?, the pause or the lead card ending): the quiet stretch starts over. */
export const nudgeTouched = (row, now) => (row ? { ...row, last: now } : row);

/** The line to show now, or null: a ? to point at, a board in play (`blocked`: paused, or a lead card up), a whole stretch quiet. */
export const nudgeShown = (row, now, blocked = false, quietMs = NUDGE_QUIET_MS) => (row && !blocked && now - row.last >= quietMs ? row.line : null);
