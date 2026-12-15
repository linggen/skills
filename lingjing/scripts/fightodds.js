// fightodds.js — how hard a fight is for him, before he takes it (Hanli 2026-10-27: 「后山是设计的打怪的场所吗?
// 似乎有点难」). Never guessed: the fight's own setup (Look's duel brief — his deck, gear, pills, the beast as the
// door deals it) played out over a few fixed deals by the careful line (fightline.js lookahead, the line the fight
// bands are tuned on, tools/story-fights.mjs), the share won graded 易 · 相当 · 稍难 · 难.
// tests/fightodds.test.mjs holds the grades to the bands' own numbers. Pure: the page runs it when idle and keeps
// the answer by setup, so a Look is never slowed by it.
import { act, begin, foeTurn } from './battle.js';
import { lookahead } from './fightline.js';

export const ODDS_DEALS = 10;
/* The grade by the share won: at or above each floor. The bands hold a first meeting at about 45% (fight-band). */
export const GRADES = [['easy', 0.75], ['fair', 0.5], ['hardish', 0.3], ['hard', 0]];
export const GRADE_WORDS = {
  zh: { easy: '易', fair: '相当', hardish: '稍难', hard: '难' },
  en: { easy: 'Easy', fair: 'Even', hardish: 'Tough', hard: 'Hard' },
};

export const gradeOf = win => GRADES.find(([, floor]) => win >= floor)[0];

/* One deal played out by the careful line. */
function played(setup, catalog, seed) {
  const st = begin({ ...setup, seed }, catalog);
  for (let g = 0; g < 300 && st.outcome === 'open'; g += 1) {
    if (st.whose === 'foe') { foeTurn(st); continue; }
    act(st, lookahead(st), 'you');
  }
  return st.outcome;
}

/* The share of `deals` fixed deals won, and its grade. The deals are the setup's own seed varied, so the
   same door weighs the same each time. */
export function fightOdds(setup, catalog, deals = ODDS_DEALS) {
  let won = 0;
  for (let k = 0; k < deals; k += 1) if (played(setup, catalog, `odds|${setup.seed ?? ''}|${k}`) === 'won') won += 1;
  const win = won / deals;
  return { win, grade: gradeOf(win) };
}

/* The same deals, stopped as soon as the share is sure to fall outside [low, high] (rules/match.mjs weighs a pool's
   every beast and keeps only the ones in its band, or, when none is, the nearest). Resumable: `from` is where an earlier
   weighing stopped ({ won, k }: deals won of the first k played), and low -Infinity, high Infinity plays to the end.
   Answers { won, k, out, win }: `out` 'above' or 'below' when it stopped (`win` the share so far), null when every
   deal was played (`win` is fightOdds's own). */
export function oddsWithin(setup, catalog, deals, low, high, from = { won: 0, k: 0 }) {
  let { won, k } = from;
  const outOf = () => (won > high * deals ? 'above' : won + (deals - k) < low * deals ? 'below' : null);
  while (k < deals && !outOf()) {
    if (played(setup, catalog, `odds|${setup.seed ?? ''}|${k}`) === 'won') won += 1;
    k += 1;
  }
  return { won, k, out: k < deals ? outOf() : null, win: won / deals };
}

/* A setup's key for the page's keeping: what decides the fight, not the deal — and not what only draws it: `fresh` (新) and `pet` (the 狰's 层 and seals
   on its face, in the language of the save; its numbers are in `lifts`). */
export const oddsKey = setup => JSON.stringify({ you: { ...setup.you, fresh: undefined, pet: undefined }, foe: setup.foe });
