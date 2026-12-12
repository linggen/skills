// 一炷香 — the one par a puzzle board burns down by moves, and the stars a win under it gets. Shared by 华容道 (games/huarong.js)
// and 拼图 (games/pintu.js): a level past 练气零层 carries a par of its fewest moves; the incense counts down beside the moves,
// goes out at the par unwon (only 重来 plays on), and a win gets stars by its moves — so its pay (balance.json play_pay.stars)
// and a 秘境 room's 气血 (mijing.hurt) read them.

/** 一炷香 for a board whose fewest moves are `fewest`: twice them and ten more (tests/game-huarong.test.mjs, tests/game-pintu.test.mjs). */
export const parOf = (fewest) => 2 * fewest + 10;
/** Stars on a win under a par, by the moves it took: ★★★ within three fifths of the incense, ★★ within three quarters,
    else ★ (a win is always within the par: the incense out ends the play). With parOf, ★★★ is the fewest and a quarter
    more on a long board (116 → 145), and some slack on a short one (17 → 26). */
export const starsFor = (moves, par) => (moves <= Math.round(par * 0.6) ? 3 : moves <= Math.round(par * 0.75) ? 2 : 1);
