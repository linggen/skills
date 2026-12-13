// The human-like player for 华容道 (games/huarong.js; tools/board-bots.mjs).
// Think it through: a breadth-first search over the board as it stands (shapes only — like pieces are
// interchangeable) gives the shortest way out; then pick the block, push it, one move at a time.
// The plan is kept by board (and, under the tide, by the moves made: the water is part of the board), so a look at a
// board already planned costs nothing. The search and the move are the board's own (huarong.js `solve` · `moveOf`,
// which its 问询 hint reads too): every rule — the pinned block, the door, the second person, ice, the beam, the tide, the lift.
import { solve, moveOf } from '../huarong.js';

export { solve };

const exact = (s, blocks, moves) => `${s.door ?? ''}|${s.ice ? 'ice' : ''}|${s.tide ?? ''}|${s.lift ? 'lift' : ''}|${moves}|${blocks.map((b) => `${b.id}:${b.x},${b.y}`).join(' ')}`;

const plans = new Map(); // exact board → the next { id, dir }

function planFor(s) {
  const key = exact(s, s.blocks, s.tide ? s.moves : 0);
  if (!plans.has(key)) {
    if (plans.size > 5000) plans.clear();
    let b = s.blocks, m = s.moves;
    for (const step of solve(s.blocks, s, s.moves) ?? []) {
      plans.set(exact(s, b, s.tide ? m : 0), step);
      b = moveOf(b, step.id, step.dir, s, m);
      m++;
    }
  }
  return plans.get(key) ?? null;
}

export function bot(s) {
  if (!s || s.won || s.out) return null;
  const step = planFor(s);
  if (!step) return null;
  return s.sel === step.id ? { g: 'move', dir: step.dir } : { g: 'block', b: String(step.id) };
}
