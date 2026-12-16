// 一炷香 — the one par a puzzle board burns down by moves. Used by 洛书 (games/luoshu.js): its 二试 carries a par, the incense counts
// down beside the moves and goes out at the par unwon (only 重来 plays on).

/** 一炷香 for a board whose fewest moves are `fewest`: twice them and ten more (tests/game-luoshu.test.mjs). */
export const parOf = (fewest) => 2 * fewest + 10;
