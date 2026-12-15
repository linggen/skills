// 灵田's bug round (build step 6; task yXIqCxPCVV; Hanli 2026-10 「接雨太多了. 这种小游戏玩一次就够了」, design.md § A visit):
// a patch with bugs is cleared by a ~30-second round of the 捉虫 kit (games/rain.js) in the field's skin — dealt by the series
// (rules/series.mjs levelFor) as one rung by his realm, laid over by rules/lingtian.mjs roundLevel, played by the page alone and
// settled by `lingtian bugs --patch=i --caught=n` through `moved`: 体力 only, no 修为 or 灵石, the patch always cleared, one more
// herb for a round caught enough. The twelve rungs are not edited here; 捉虫 left the drawer and 药园巡夜
// (tests/yaoyuan-practice.test.mjs holds that). Run under TZ=UTC and Asia/Shanghai (the day's walk once every rung is played).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as rain from '../scripts/games/rain.js';
import { bot } from '../scripts/games/bots/rain.js';
import { timedOf } from '../scripts/games/shell.js';
import { playOnce } from '../tools/board-bots.mjs';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { playTo, VERBS } from '../scripts/rules.mjs';
import { roundLevel } from '../scripts/rules/lingtian.mjs';
import { levelFor, seriesLevels } from '../scripts/rules/series.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const content = loadContent();
const T = content.lingtian, R = T.bugs.round;
const START = new Date(2026, 9, 25, 9, 0);
const HOUR_MS = 3_600_000;
const hours = n => new Date(START.getTime() + n * HOUR_MS);
const ctx = (now = START, over = {}) => ({ now, quests: [], ...over });
const RUNGS = seriesLevels(content, 'rain').map(x => x.level);
const ROW = content.games.games.find(g => g.task === 'yaoyuan-zhuochong');

function playedTo(scene, from = newState(content, 'zh', START)) {
  process.env.LINGJING_STAMINA_LIMIT = '0';
  try { return playTo(content, from, scene, { now: START }).state; } finally { delete process.env.LINGJING_STAMINA_LIMIT; }
}
const pastYaoyuan = playedTo('wm-chaifang', playedTo('wm-yaoyuan'));
const withT = over => ({ ...content, lingtian: { ...T, ...over } });
const ALLBUGS = withT({ bugs: { ...T.bugs, chance: 1 } });
const NOBUGS = withT({ bugs: { ...T.bugs, chance: 0 } });
const stood = (over = {}) => ({ ...pastYaoyuan, stamina: 50, stamina_at: START.toISOString(), ...over });
const run = (c, s, now, args, over = {}) => VERBS.lingtian(s, c, ctx(now, over), args);
function move(c, s, now, args) {
  const out = run(c, s, now, args);
  assert.equal(out.result.ok, true, JSON.stringify(out.result));
  assert.ok(out.state);
  return out.state;
}
/* A save whose first patch is planted and bugged by `now` (ALLBUGS always rolls them), and that moment. */
function bugged(over = {}) {
  const s = move(ALLBUGS, stood(over), START, { action: 'plant', patch: 0, id: 'luobo' });
  return { s, now: new Date(Date.parse(s.lingtian.patches[0].bug_at) + 1000) };
}
const open = (s, now, c = ALLBUGS, over = {}) => run(c, s, now, { action: 'bugs', patch: 0 }, over);
const settle = (s, now, caught, c = ALLBUGS) => run(c, s, now, { action: 'bugs', patch: 0, caught });

test('the table: the round\'s knobs are numbers named placeholders; its lines are in both languages, ≤ 20, and cover every line the kit says', () => {
  for (const k of ['limit', 'need_share', 'bonus', 'bonus_max']) {
    assert.ok(Number.isFinite(R[k]), k);
    assert.ok(T._placeholder.includes(`bugs.round.${k}`), `${k} is a placeholder`);
  }
  assert.equal(R.limit, 30000, 'about 30 s');
  assert.ok(R.spots.length >= Math.max(...RUNGS.map(l => l.spots.length)), 'a row name for every spot of the widest rung');
  const words = (lang, say) => (lang === 'en' ? say.split(/\s+/).length : [...say].length);
  for (const lang of ['zh', 'en']) {
    const lines = R.lines[lang], w = T.words[lang];
    // every line a rung's kit tells (the kit's own fallback is the 接雨 story's voice, never the field's)
    for (const k of ['ready', 'start', 'go', 'placed', 'wasted', 'poured', 'spill', 'thick', 'thicker', 'dry', 'wet', 'short', 'decoy', 'waiting', 'stolen', 'gust', 'full', 'floor', 'drip']) {
      assert.ok(lines[k], `${lang}.${k}`);
      assert.ok(words(lang, lines[k]) <= 20, `${lang}.${k}: ${lines[k]}`);
    }
    for (const k of ['cleared', 'cleared_more', 'no_round', 'no_bugs']) assert.ok(w[k] && words(lang, w[k]) <= 20, `${lang}.${k}`);
    for (const sp of R.spots) assert.ok(sp[lang]);
  }
  assert.deepEqual(ROW.levels.map(l => l.limit), [72000, 84000, 86000, 90000, 92000, 96000, 94000, 98000, 96000, 100000, 108000, 110000], 'the twelve rungs are not trimmed or shortened (Hanli decides that)');
});

test('the kit: a level with no flood (0) never restarts; the rain ends it at its limit; report() says what a host settles by', () => {
  const L = roundLevel(T, RUNGS[0]);
  assert.equal(L.flood, 0);
  let s = rain.act(rain.newGame('idle', 1, { levels: [L] }), { g: 'start' }).state;
  assert.deepEqual(rain.report(s), { caught: 0, need: L.need, finished: false, played: false }, 'started, no hand yet: ✕ here is free');
  for (let t = 0; t < 120000 && !s.won; t += 50) s = rain.tick(s, 50);
  assert.equal(s.floods, 0, 'idle never floods it');
  assert.ok(s.won && s.t >= R.limit && s.t < R.limit + 100, `it ends at its limit: ${s.t}`);
  assert.deepEqual(rain.report(s), { caught: 0, need: L.need, finished: true, played: false });
  assert.match(rain.html(s, 'zh'), /跑了几条，田还是干净了/, 'the won frame says the field\'s line: short, and clean all the same');
  // the head shows the floor's count with no ceiling
  const live = rain.html(rain.act(rain.newGame('x', 1, { levels: [L] }), { g: 'start' }).state, 'zh');
  assert.match(live, /啃苗 <b>0<\/b><\/span>/);
  assert.doesNotMatch(live, /啃苗 <b>\d+<\/b> \//);
  // a hand put to it is `played`: a wasted trip, a basket set
  const started = rain.act(rain.newGame('p', 1, { levels: [L] }), { g: 'start' }).state;
  const wasted = rain.act(started, { g: 'spot', i: 0 }).state;
  assert.equal(rain.report(wasted).played, true);
  // the flood still works for a level that has one (the story's rungs are as they were)
  assert.ok(RUNGS.every(l => l.flood > 0));
  // a timed board: the page holds it under any cover through the shell (tests/covered-hold.test.mjs), as every kit game
  assert.equal(timedOf(rain, started), true);
});

test('the round is the series\' rung in the field\'s skin: ~30 s, no flood, the bar a share of the rung\'s, the rung\'s turns and id kept', () => {
  for (const rung of RUNGS) {
    const L = roundLevel(T, rung);
    assert.equal(L.id, rung.id, 'the series counts it played by its own id');
    assert.equal(L.limit, R.limit);
    assert.equal(L.flood, 0);
    assert.equal(L.need, Math.max(1, Math.round(rung.need * R.need_share)));
    assert.equal(L.spots.length, rung.spots.length);
    assert.deepEqual(L.spots, R.spots.slice(0, rung.spots.length));
    assert.deepEqual(L.lines, R.lines, 'the field speaks, not 闵丹师 or 阿禾');
    assert.deepEqual(L.art, rung.art, 'the 药园\'s painted beds until the field\'s own art lands');
    for (const k of ['decoy', 'tough', 'hop', 'dark', 'feint', 'gust', 'thief', 'cap', 'lead', 'gap', 'beat']) assert.deepEqual(L[k], rung[k], `${rung.id}.${k} is the rung's`);
    assert.ok(L.how.zh.startsWith(R.how.zh) && L.how.zh.includes(rung.new.zh) && L.how.en.includes(rung.new.en));
  }
});

test('the bot wins every field rung (17 seeds in 20); idle ends at 30 s with nothing; a 0.6 s hand wins them to 练气大成', () => {
  const SEEDS = Array.from({ length: 20 }, (_, i) => `2026-12-${i}|s|lingtian-round`);
  for (const rung of RUNGS) {
    const L = roundLevel(T, rung);
    const won = SEEDS.filter(seed => {
      const r = playOnce(rain, bot, { seed, deal: { levels: [L] } });
      return r.won && r.ms <= R.limit + 200;
    }).length;
    assert.ok(won >= 17, `bot ${rung.id}: ${won}/20 inside 30 s`);
  }
  // a hand at its pace: taps a spot `pace` ms after its stain shows, a tap every 350 ms at most
  function hand(L, seed, pace) {
    let s = rain.act(rain.newGame(seed, 1, { levels: [L] }), { g: 'start' }).state, next = 0;
    const seen = {}, wait = {};
    for (let t = 0; t < 60000 && !s.won; t += 50) {
      L.spots.forEach((_, i) => { seen[i] = rain.shows(s, i) ? seen[i] ?? t : null; wait[i] = rain.waitingAt(s, i) ? wait[i] ?? t : null; });
      let i = L.spots.findIndex((_, k) => wait[k] != null && t - wait[k] >= pace);
      if (i < 0) i = L.spots.findIndex((_, k) => s.basins[k] == null && seen[k] != null && t - seen[k] >= pace);
      if (i >= 0 && t >= next) { s = rain.act(s, { g: 'spot', i }).state; next = t + 350; }
      s = rain.tick(s, 50);
    }
    return rain.report(s);
  }
  for (const rung of RUNGS.filter(l => l.grade !== 'foundation-xiao')) {
    const L = roundLevel(T, rung);
    for (const seed of SEEDS.slice(0, 8)) {
      const r = hand(L, seed, 600);
      assert.ok(r.finished && r.caught >= L.need, `${rung.id} ${seed}: a 0.6 s hand caught ${r.caught}/${L.need}`);
    }
    const idle = hand(L, SEEDS[0], 1e9);
    assert.deepEqual([idle.caught, idle.finished, idle.played], [0, true, false], `${rung.id}: idle`);
  }
});

test('open: a read — the level to play, a seed of the patch\'s own; refused with no bugs, with no round to deal, to Ling and 银月, and at 0 体力; writes nothing', () => {
  const { s, now } = bugged();
  const kept = structuredClone(s);
  const o = open(s, now);
  assert.equal(o.result.ok, true);
  assert.equal(o.state, null, 'opening a round writes nothing');
  assert.deepEqual(s, kept);
  const { round } = o.result;
  const rung = levelFor(content, s, 'rain', { place: 'lingtian', now });
  assert.equal(round.lv, rung.id, 'the series deals it');
  assert.equal(round.patch, 0);
  assert.deepEqual(round.level, roundLevel(T, rung));
  assert.equal(open(s, now).result.round.seed, round.seed, 'reopened, the same rain: no rerolling a round by closing it');
  assert.notEqual(open({ ...s, name: 'else' }, now).result.round.seed, round.seed);
  // bugs on his patch only
  assert.equal(run(ALLBUGS, s, START, { action: 'bugs', patch: 0 }).result.refused, 'no-bugs', 'before they come');
  assert.equal(run(ALLBUGS, s, now, { action: 'bugs', patch: 1 }).result.refused, 'no-bugs', 'an empty patch');
  assert.equal(run(ALLBUGS, s, now, { action: 'bugs', patch: 9 }).result.refused, 'no-patch');
  assert.equal(run(ALLBUGS, stood({ lingtian: undefined }), now, { action: 'bugs', patch: 0 }).result.refused, 'no-bugs');
  // the page is its only witness: never Ling's or 银月's tool
  for (const reader of ['ling', 'yinyue']) {
    for (const args of [{ action: 'bugs', patch: 0 }, { action: 'bugs', patch: 0, caught: 99 }]) {
      const r = run(ALLBUGS, s, now, args, { reader });
      assert.deepEqual([r.result.ok, r.result.refused, r.state], [false, 'page-only', null], `${reader} ${JSON.stringify(args)}`);
    }
  }
  // a series with no level fits (his realm has none): nothing is dealt, never an easier one
  const none = { ...ALLBUGS, games: { ...ALLBUGS.games, series: { ...ALLBUGS.games.series, rain: { ...ALLBUGS.games.series.rain, rows: ['no-such-task'] } } } };
  const noRound = open(s, now, none);
  assert.equal(noRound.result.refused, 'no-round');
  assert.equal(noRound.result.say, T.words.zh.no_round);
  // an empty pool is refused before he plays, not after: the last point still buys it
  const dry = { ...s, stamina: 0, resting: true, stamina_at: now.toISOString() };
  const refusedOpen = open(dry, now);
  assert.deepEqual([refusedOpen.result.ok, refusedOpen.result.refused, refusedOpen.state], [false, 'no-stamina', null]);
  assert.equal(open({ ...s, stamina: 1, stamina_at: now.toISOString() }, now).result.ok, true);
  assert.equal(run(ALLBUGS, { ...s, lang: 'en' }, START, { action: 'bugs', patch: 0 }).result.say, T.words.en.no_bugs);
});

test('settle: the patch is always cleared; caught enough gives one more herb, to bonus_max; 体力 is taken once and nothing else is paid', () => {
  const { s, now } = bugged();
  const need = open(s, now).result.round.level.need;
  const lost = settle(s, now, need - 1);
  assert.equal(lost.result.ok, true, JSON.stringify(lost.result));
  const p = lost.state.lingtian.patches[0];
  assert.equal(p.cleared_at, now.toISOString());
  assert.equal(p.bonus, 0, 'caught short: clean, no bonus (跑了几条，田还是干净了)');
  assert.deepEqual(lost.result.round, { lv: open(s, now).result.round.lv, caught: need - 1, need, won: false });
  assert.equal(lost.result.say, T.words.zh.cleared);
  assert.equal(lost.result.lingtian.patches[0].bugs, false, 'the patch shows clean');
  assert.equal(lost.state.stamina, s.stamina - 1, '体力 once: rewards.json lingtian_bugs');
  assert.equal(lost.state.lingtian.last_act, now.toISOString(), 'it is a move in the field');
  // …and nothing a board pays: no 修为, no 灵石, no task, no win, no play pay
  for (const k of ['progress', 'wealth', 'tasks', 'wins', 'play_rows', 'play_stars', 'owed']) assert.deepEqual(lost.state[k], s[k], k);
  // won: the bonus, and the harvest gives it
  const won = settle(s, now, need);
  assert.equal(won.result.round.won, true);
  assert.equal(won.result.say, T.words.zh.cleared_more);
  assert.equal(won.state.lingtian.patches[0].bonus, R.bonus);
  const later = new Date(now.getTime() + 100 * HOUR_MS);
  const harvested = move(NOBUGS, won.state, later, { action: 'harvest', patch: 0 });
  assert.equal(harvested.lingtian.basket['luobo:0'], 1 + R.bonus, 'one more herb');
  assert.equal(harvested.lingtian.basket['luobo:0'], 1 + Math.min(R.bonus_max, R.bonus));
  // a count above the bar is the bar (the kit ends at its need); not a number is refused and writes nothing
  assert.equal(settle(s, now, need + 40).result.round.caught, need);
  for (const bad of ['x', -1, 1.5]) assert.equal(settle(s, now, bad).result.refused, 'bad-caught', String(bad));
  // bonus_max: a second winning round on the same patch (bugs came again) adds nothing past the cap
  const capped = withT({ bugs: { ...T.bugs, chance: 1, round: { ...R, bonus_max: 1 } } });
  const again = new Date(Date.parse(won.state.lingtian.patches[0].bug_at) + 1000);
  const patch1 = { ...won.state, lingtian: { ...won.state.lingtian, patches: [{ ...won.state.lingtian.patches[0], bug_at: new Date(now.getTime() + 60_000).toISOString() }, ...won.state.lingtian.patches.slice(1)] } };
  const second = run(capped, patch1, new Date(now.getTime() + 120_000), { action: 'bugs', patch: 0, caught: 99 });
  assert.equal(second.result.ok, true, JSON.stringify(second.result));
  assert.equal(second.state.lingtian.patches[0].bonus, R.bonus_max, 'never past bonus_max');
  assert.ok(again > now);
  // the next bugs are rolled from now, never before it
  assert.ok(Date.parse(won.state.lingtian.patches[0].bug_at) >= now.getTime());
  // an empty pool at the end refuses the settle and writes nothing (the open checked it, so only another device's spending gets here)
  const none = settle({ ...s, stamina: 0, resting: true }, now, need);
  assert.deepEqual([none.result.ok, none.result.refused, none.state], [false, 'no-stamina', null]);
});

test('the rung is counted played, so the field deals the next: fresh rungs first in his window, then the day\'s walk — the same in every zone', () => {
  let { s, now } = bugged();
  const dealt = [];
  for (let k = 0; k < 3; k += 1) {
    const o = open(s, now);
    assert.equal(o.result.ok, true, JSON.stringify(o.result));
    dealt.push(o.result.round.lv);
    s = settle(s, now, 0).state;
    // a minute on, bugs on the patch again (their roll is the save's own; set here so the loop is about the series)
    now = new Date(now.getTime() + 60_000);
    s = { ...s, stamina: 50, stamina_at: now.toISOString(), lingtian: { ...s.lingtian, patches: s.lingtian.patches.map((p, i) => (i === 0 ? { ...p, bug_at: new Date(now.getTime() - 1000).toISOString() } : p)) } };
  }
  assert.deepEqual(s.series.rain.seen, dealt, 'each round counted, in the order dealt');
  const firstWindow = dealt.slice(0, 3);
  assert.equal(new Set(firstWindow).size, 3, `each fresh deal is a rung not yet played: ${dealt.join(' ')}`);
  // levelFor's own walk once every rung of the window is played: a rung of the window, by the day
  const spent = { ...s, series: { rain: { seen: RUNGS.map(l => l.id) } } };
  const a = levelFor(content, spent, 'rain', { place: 'lingtian', now }), b = levelFor(content, spent, 'rain', { place: 'lingtian', now: new Date(now.getTime() + 24 * HOUR_MS) });
  assert.ok(a && b);
  assert.equal(levelFor(content, spent, 'rain', { place: 'lingtian', now }).id, a.id, 'the same day, the same rung');
});

test('locks: `.series` is written by series.mjs alone; a field round is no task (tasks.mjs never pays it); `clear` is gone; the cover rule is untouched', () => {
  const dir = path.join(ROOT, 'scripts/rules');
  const writers = fs.readdirSync(dir).filter(f => /\.mjs$/.test(f))
    .filter(f => /\b(?:s|out\.state|state)\.series\s*=[^=]/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  assert.deepEqual(writers, ['series.mjs'], 'the one door of `seen` is seriesPlayed');
  const field = fs.readFileSync(path.join(dir, 'lingtian.mjs'), 'utf8');
  assert.match(field, /seriesPlayed\(out\.state, 'rain', rung\.id\)/);
  assert.doesNotMatch(field, /\bboardGrant\b|\bplayCounted\b|\bpay\(/, 'a field round pays no board pay');
  assert.deepEqual(Object.keys(VERBS).includes('lingtian') && run(ALLBUGS, stood(), START, { action: 'clear', patch: 0 }).result.refused, 'unknown-action');
  // the page's cover rule stays one place (tests/covered-hold.test.mjs): a round the page mounts goes through its boards and the
  // shell, so holdUnseen and momentMay see it — step 11's page (see build-plan.md § Decided in 6)
  const page = fs.readFileSync(path.join(ROOT, 'scripts/lingjing.js'), 'utf8');
  assert.match(page, /const stageCovered = \(\) => popOpen\(\)/);
  assert.match(page, /momentMay\(kind, \{ ahead: ahead\(\), up: momentUp\(\), pending: \[\.\.\.momentPending\], game: timedShown \}\)/);
});
