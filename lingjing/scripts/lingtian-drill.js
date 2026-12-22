// lingtian-drill.js — how a 训练 is seen (design.md § 灵宠 · 训练 in the field): the ONE table of it, pure data. The Mac plays it
// (lingtian-zheng.js `drill`) and the phone plays the same one (linggen-mobile tool/lingjing_lingtian.mjs carries `drillTable()`;
// lingjing_lingtian_zheng.dart). Neither decides anything of it: which skill, whether 银月 teaches and what it reached are the rules'
// answer (rules/lingtian.mjs train: `does`, `taught`, `mark`).
// A taught drill: it walks to her stone, sits and heeds her, does the skill twice, turns back to her and what it gained stands over it.
// Without her: the skill twice where it stands, and the gain. The painted poses that exist, moved by position; the light is code's.
//
// A step: { pose, hold, face?, at?, walk?, dx?, move?, fx?, cue?, mark?, after? }
//   hold   ms it stands (a walk's is its way ÷ PACE instead)      face   1 right, -1 left, 0 the side with the more room (absent: as it faces)
//   at     where, % of the scene; `walk`: it walks there          dx     forward of where the drill stands, %; `move` ms it takes
//   fx     the skill's light: flame · ring · horn · blaze · heal · mote (hers, coming to it)
//   cue    银月's light is on: she is teaching
//   mark   what the drill gained is shown (held HOLD_MARK when it reached a milestone)
//   after  the drill is over (a sheet that stepped down comes back); it goes home — left out when that drill laid it down to sleep

export const PACE = 34; // ms a % of the scene it walks
export const HOLD_MARK = 4200;
const HOME = { x: 80, y: 97 }, BY_HER = { x: 36, y: 97 };
const TIMES = 2;

/* What each kind of skill looks like, by what it does (rules/lingtian.mjs LEADS), so a new skill of a known kind needs nothing here. */
const MOVES = {
  guardMaster: { pose: 'lick', fx: 'heal' },
  damage: { pose: 'bristle', fx: 'flame' },
  hold: { pose: 'bristle', fx: 'ring' },
  pierce: { pose: 'dash', fx: 'horn', dx: 13, move: 240 },
  sweep: { pose: 'bristle', fx: 'blaze' },
};
const OTHER = { pose: 'bristle' };

export function drillSteps(does, taught) {
  const { pose, ...how } = MOVES[does] ?? OTHER;
  const once = [{ pose: 'ready', hold: 380, dx: 0, face: taught ? 1 : 0 }, { pose, hold: 1000, ...how }];
  return [
    ...(taught ? [{ pose: 'walk', at: BY_HER, walk: true }, { pose: 'heed', hold: 1300, face: -1, fx: 'mote', cue: true }] : []),
    ...Array.from({ length: TIMES }, () => once).flat(),
    { pose: 'heed', hold: 1700, dx: 0, mark: true, ...(taught ? { face: -1, cue: true } : {}) },
    { pose: 'walk', at: HOME, walk: true, after: true },
  ];
}

/* Every drill there is, for the phone: { pace, hold_mark, steps: { <does>: { taught, alone } } } — `other` for a skill of no known kind. */
export const drillTable = () => ({
  pace: PACE, hold_mark: HOLD_MARK,
  steps: Object.fromEntries([...Object.keys(MOVES), 'other'].map((k) => [k, { taught: drillSteps(k, true), alone: drillSteps(k, false) }])),
});
