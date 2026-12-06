#!/usr/bin/env node
// td-story-load.mjs — the story load of the three 塔防 kits, board by board in book order (rhythm.json), with each kit's own
// measure (守墙关 · 守炉: Σ beast hp as the engine spawns it; 撒豆成兵·守: Σ power × difficulty, its 大妖 too), the realm phase
// of the board's 回, and (with --bots) the human-like hand's win share and the idle hand's.
//   node tools/td-story-load.mjs [--bots] [--seeds 10]
import { storyBoards, loadOf, phaseOf } from './td-story.mjs';
import { readFileSync } from 'node:fs';
import { sim as sqSim, BOTS as sqBots, withRoots } from '../scripts/games/shouqiang/core.js';
import { sim as slSim } from '../scripts/games/shoulu/core.js';
import { sim as sdSim, humanBot, BOTS as sdBots } from '../scripts/games/sadoushou/core.js';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const BOT = process.argv.includes('--bots'), SEEDS = arg('seeds', 10), ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
const creatures = read('worlds/jiuding/creatures.json').creatures;
for (const b of storyBoards()) {
  if (ONLY && !b.lv.includes(ONLY) && b.game !== ONLY) continue;
  let bots = '';
  if (BOT) {
    let won = 0, idle = 0;
    for (let i = 0; i < SEEDS; i += 1) {
      const seed = `lock|${i}`;
      if (b.game === 'shouqiang') { const sq = withRoots(b.kit, creatures); won += sqSim(sq, b.level, sqBots.human, { seed }).won ? 1 : 0; if (i < 3) idle += sqSim(sq, b.level, sqBots.lazy, { seed }).won ? 1 : 0; }
      else if (b.game === 'shoulu') { const r = { globalDifficulty: b.kit.difficulty ?? 1, ...b.level }; won += slSim(r, 'human', { seed }).result === 'win' ? 1 : 0; if (i < 3) idle += slSim(r, 'none', { seed }).result === 'win' ? 1 : 0; }
      else { won += sdSim(b.kit, b.level, humanBot(seed), { seed, casts: false }).won ? 1 : 0; if (i < 3) idle += sdSim(b.kit, b.level, sdBots.idle, { seed }).won ? 1 : 0; }
    }
    bots = ` human ${won}/${SEEDS} idle ${idle}/3`;
  }
  console.log(`${b.game.padEnd(9)} ${b.hui} ${phaseOf(b.hui).padEnd(2)} ${b.mode.padEnd(5)} ${b.task.padEnd(22)} ${b.lv.padEnd(24)} load ${Math.round(loadOf(b.game, b.kit, b.level))}${bots}`);
}
