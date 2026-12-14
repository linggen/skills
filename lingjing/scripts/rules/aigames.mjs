// rules/aigames.mjs — what is left of the AI mini-games' rules: 录's list of the animals an old save guessed. 断案 was cut 2026-10-27,
// the player-asks 二十问 2026-10-28, 砍价 (the shelf's haggle) 2026-12-14 (Hanli: 「砍价也可以去掉了」), and 对对子 the same
// day (rules/duizi.mjs, its guide, form checks and tables: gone). The animals live in worlds/<id>/aigames.json.
import { pick } from '../state.mjs';

const cfgOf = content => content.aigames ?? null;

/* The player-asks 二十问 is cut (Hanli 10-28: 「AI对话的游戏, 最好让AI提问」 · 「AI猜可以, 但别固定30种动物」): she
   guesses now, on the page (games/jinchat-play.js guessGame — 讨饼债, the 游戏厅's 二十问 · 银月). What stays is 录's list
   of the animals an old save guessed (`state.animals`), named from aigames.json `twenty.animals`. */
const animalOf = (content, id) => (cfgOf(content)?.twenty?.animals ?? []).find(a => a.id === id) ?? null;

/* The animals he has named (录): their names, in the order won. */
export const animalsKnown = (content, state) => (state.animals ?? []).map(id => animalOf(content, id)).filter(Boolean).map(a => ({ id: a.id, name: pick(a.name, state.lang) }));
