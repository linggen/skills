// 守家's levels as the engine tests read them: the kit's own (games.json `shoulu`) and its old 游戏厅 ladder — 石坳 · 山路 · 药园 ·
// 后山 · 黑松岭, dropped from the game 2026-12-14 (守家 phase 4: every level is the story's, tests/shoulu-book.test.mjs) and kept as
// fixed boards for the mechanics tests (tests/fixtures/shoulu-engine-levels.json). Never dealt, never listed.
import { readFileSync } from 'node:fs';

export const engineLevels = JSON.parse(readFileSync(new URL('./fixtures/shoulu-engine-levels.json', import.meta.url), 'utf8')).levels;
/** The kit's row with the engine's fixed boards after its own levels (for `levelsFrom`, or a lookup by id). */
export const withEngine = (row) => ({ ...row, levels: [...row.levels, ...engineLevels] });
