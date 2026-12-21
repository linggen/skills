// The bouts the classic Street Fighter hand (2026-12-21, Hanli: 「就按照经典街霸做吧, 简单一点」) left short of a band test's mark,
// as measured that day: his 飞剑 · 符文 · 五法 · 绝 · 爆气 · 进退 gone, the foes untouched — the brief was "do not retune
// difficulty", so retuning these is Hanli's call. THE ONE LIST: each band test (fighter-reach, fighter-rounds, fighter-ladder,
// story-gedou, xinmo) keeps its rule for every other bout and holds these to exactly what was measured — a new shortfall
// still fails, and a retune that clears one fails too until its row here goes.
/** level id → { the test's check: what was measured }. Checks: reach / reach320 (fighter-reach: the bot at 200 / 320 ms
    wins within bot-1..3), rounds (fighter-rounds), rung · zoner (fighter-ladder: nine in ten of rung-1..10; a hand that
    stands and throws a 掌心火 at every cooldown loses rung-1..3), story320 (story-gedou), xinmo320 (xinmo). The figures in
    brackets: the 30-seed table (win/30 at 200 ms · at 320 ms) after, and before on main 78419742f. */
const SLOW = (after, before) => `lost bot-1..3 at 320 ms [${after}; before ${before}]`;
export const SF_SHORT = {
  'laba-jiuceng': { reach320: SLOW('26 · 3', '30 · 18'), story320: SLOW('26 · 3', '30 · 18') }, // 腊八's 九层: a story bout
  'qiecuo-qinyan': { rung: 'won 8/10 rung seeds [26 · 18; before 30 · 30]' },
  'qiecuo-laba-jiao': { reach320: SLOW('30 · 0', '30 · 7'), rung: 'won 8/10 rung seeds' },
  'qiecuo-laba-shu': { reach320: SLOW('30 · 8', '30 · 19') },
  'qiecuo-laba-ji': { reach320: SLOW('29 · 1', '30 · 24'), zoner: 'a standing 掌心火 at each cooldown won a rung seed' },
  'qiecuo-heqi': { zoner: 'a standing 掌心火 at each cooldown won a rung seed (何七 has no shot and seldom jumps)' },
  'qiecuo-qinyan-lei': { reach320: SLOW('13 · 2', '30 · 24'), rung: 'won 2/10 rung seeds, 血 4.6 (before 10/10, 56.1)' },
  'qiecuo-jiuceng': { reach320: SLOW('18 · 0', '29 · 10'), rung: 'won 7/10 rung seeds, 血 20.2 (before 10/10, 36.5)' },
  'qiecuo-qichangsong': { reach: 'lost bot-1..3 at 200 ms [19 · 0; before 30 · 4]', reach320: SLOW('19 · 0', '30 · 4'), rounds: 'lost bot-1..3 (limit 240 s)', rung: 'won 4/10 rung seeds, 血 11.0 (before 10/10, 49.5)' },
  'xinmo-4': { reach320: SLOW('28 · 4', '30 · 20'), xinmo320: SLOW('28 · 4', '30 · 20') },
  xinmo: { reach320: SLOW('27 · 1', '30 · 17'), xinmo320: SLOW('27 · 1', '30 · 17') },
  'xinmo-6': { reach320: SLOW('23 · 5', '30 · 18'), xinmo320: SLOW('23 · 5', '30 · 18') },
  'xinmo-7': { reach320: SLOW('18 · 1', '29 · 15'), xinmo320: SLOW('18 · 1', '29 · 15') },
};
/** The `${id}:${check}` a test expects short, in the order it walks `ids` and `checks`. */
export const shortOf = (ids, checks) => ids.flatMap((id) => checks.filter((c) => SF_SHORT[id]?.[c]).map((c) => `${id}:${c}`));
