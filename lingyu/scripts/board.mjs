// board.mjs — the blackboard of a lesson as pure functions: what Ling wrote, newest last. live.js takes her writing from the voice
// service, screens.mjs draws it. Nobody else writes on it: what stands there is hers, or the lesson's own heading (the unit's point).
import { BOARD_KINDS } from './live.mjs';

/** As many things as a board holds: the oldest is wiped for a new one. */
export const BOARD_LINES = 5;
export const BOARD_CHARS = 120;

export const clean = () => [];

/** The board after she wrote `args` (JSON text of a write_board call), or the same board when there is nothing to write. */
export function written(board, args) {
  let item = null;
  try { item = JSON.parse(args); } catch { return board; }
  const text = short(item && item.text);
  if (!text || !BOARD_KINDS.includes(item.kind)) return board;
  const wrong = item.kind === 'correction' ? short(item.wrong) : '';
  const line = { kind: item.kind, text, ...(wrong && wrong.toLowerCase() !== text.toLowerCase() ? { wrong } : {}) };
  // The same thing written twice moves to the end.
  return board.filter(b => b.text.toLowerCase() !== text.toLowerCase()).concat(line).slice(-BOARD_LINES);
}
const short = x => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, BOARD_CHARS) : '');
