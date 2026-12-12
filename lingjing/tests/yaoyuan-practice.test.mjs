// 药园捉虫 — the 药园's practice board (Hanli 2026-10-27: 「可以, 加吧」): the 打地鼠 kit (games/rain.js) on six rungs
// (games.json the daily rain row's levels), each a day's own rain, dealt by the 捉虫 series by his realm (games.json
// `series.rain`, rules/series.mjs levelFor; 2026-12-06). Every rung is won by a sensible hand, a slow hand finds the later
// rungs harder, idle floods; the board stands in the 药园's pool; a win deals the next unplayed rung of his window.
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as rain from '../scripts/games/rain.js';
import { bot } from '../scripts/games/bots/rain.js';
import { playOnce } from '../tools/board-bots.mjs';
import { loadContent } from '../scripts/content.mjs';
import { look, VERBS } from '../scripts/rules.mjs';
import { placeOf } from '../scripts/rules/world.mjs';
import { gamesEver } from '../scripts/rules/rotation.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
const content = loadContent();
const plain = { ...content, happenings: null };
const TASK = content.tasks.tasks.find((t) => t.id === 'yaoyuan-zhuochong');
const ROW = content.games.games.find((g) => g.task === 'yaoyuan-zhuochong');
const RUNGS = ROW.levels;
const SEEDS = Array.from({ length: 16 }, (_, i) => `2026-10-${10 + i}|s|yaoyuan-zhuochong`);

/* A hand that taps a spot `pace` ms after it sees its grub (rain.js `shows`: a stain in the light, a drop in the dark) — or a
   full basket waiting to be tipped out — a tap every 350 ms at most. */
function hand(L, seed, pace) {
  let s = rain.act(rain.newGame(seed, 1, { levels: [L] }), { g: 'start' }).state, next = 0, worst = 0;
  const seen = {}, wait = {};
  for (let t = 0; t < 400000 && !s.won; t += 50) {
    L.spots.forEach((_, i) => { seen[i] = rain.shows(s, i) ? seen[i] ?? t : null; wait[i] = rain.waitingAt(s, i) ? wait[i] ?? t : null; });
    let i = L.spots.findIndex((_, k) => wait[k] != null && t - wait[k] >= pace);
    if (i < 0) i = L.spots.findIndex((_, k) => s.basins[k] == null && seen[k] != null && t - seen[k] >= pace);
    if (i >= 0 && t >= next) { s = rain.act(s, { g: 'spot', i }).state; next = t + 350; }
    s = rain.tick(s, 50);
    worst = Math.max(worst, s.puddles ?? 0);
    if (s.floods) return { won: false, worst };
  }
  return { won: s.won, worst };
}
/* The turns a rung may name (games/rain.js, the kit's header): each Whac-A-Mole turn is first met on a rung of its own. */
const TURNS = ['decoy', 'tough', 'hop', 'dark', 'feint', 'gust', 'thief'];

/* The ladder (rhythm p1, 2026-12-12; review ~/.cache/linggen-tasks/smallgames-review/rain.md § 5): twelve rungs, each one new
   thing (`new`), never an easier repeat — the 起风 its opening line promised is a turn of the kit now, and the 瓢虫, the fat grub,
   the grub that moves, the lantern, the twitch and the 狰 each have a rung. The grades are tools/series-grade.mjs's. */
test('the ladder: twelve rungs, each its own and saying its new thing, every turn first met on a rung of its own, harder up the rungs', () => {
  assert.equal(ROW.group, 'daily');
  assert.equal(ROW.mechanic, '打地鼠');
  assert.equal(TASK.game, 'rain');
  assert.deepEqual(TASK.how, RUNGS[0].how, 'the task\'s how-line is the first rung\'s (live 10-27 it read 接雨\'s 「摆盆」); a dealt rung says its own (rules/look.mjs)');
  assert.equal(RUNGS.length, 12);
  assert.equal(TASK.climb, undefined, 'no climb of its own: the series deals it');
  assert.equal(new Set(RUNGS.map((l) => l.id)).size, RUNGS.length, 'no rung twice');
  assert.ok(ROW.levels.every((l) => !l.story && !l.realm), 'a practice ladder, no story level in it');
  for (let i = 1; i < RUNGS.length; i += 1) {
    const [a, b] = [RUNGS[i - 1], RUNGS[i]];
    assert.ok(b.score >= a.score, `${b.id} (${b.score}) is no easier than ${a.id} (${a.score})`);
    assert.notEqual(b.new.zh, a.new.zh, `${b.id}: its own new thing`);
  }
  const first = new Map();
  for (const L of RUNGS) for (const k of TURNS) if (L[k] != null && !first.has(k)) first.set(k, L.id);
  assert.deepEqual([...first.keys()].sort(), [...TURNS].sort(), 'every turn is on the ladder');
  assert.equal(new Set(first.values()).size, TURNS.length, `one new turn a rung: ${JSON.stringify([...first])}`);
  assert.equal(first.get('gust'), 'yaoyuan-5', '起风 is the rung whose opening line says so');
  for (const L of RUNGS) {
    assert.ok(L.new?.zh && L.new?.en, `${L.id}: its new thing in zh and en`);
    for (const k of ['ready', 'go', 'placed', 'wasted', 'flood', 'dry', 'wet', 'short', 'decoy', 'waiting', 'stolen', 'gust']) assert.ok(L.lines.zh[k] && L.lines.en[k], `${L.id} ${k}`);
    for (const p of Object.values(L.art)) assert.ok(fs.existsSync(new URL(`../worlds/jiuding/art/games/${p}`, import.meta.url)), `${L.id}: ${p} painted`);
  }
  assert.equal(new Set(RUNGS.map((l) => l.lines.zh.ready)).size, RUNGS.length, 'each rung opens on its own line');
});

test('every rung: the bot wins it 17 nights in 20 or more, idle floods it within a minute; a 0.6 s hand wins every rung to 练气大成, a 0.9 s hand finds the top harder', () => {
  const SEEDS20 = Array.from({ length: 20 }, (_, i) => `2026-12-${i}|s|yaoyuan-zhuochong`);
  for (const L of RUNGS) {
    const won = SEEDS20.filter((seed) => playOnce(rain, bot, { seed, deal: { levels: [L] } }).won).length;
    assert.ok(won >= 17, `bot ${L.id}: ${won}/20`);
    let s = rain.act(rain.newGame('idle', 1, { levels: [L] }), { g: 'start' }).state;
    for (let t = 0; t < 60000 && !s.floods; t += 50) s = rain.tick(s, 50);
    assert.ok(s.floods >= 1, `${L.id}: idle floods within a minute`);
  }
  for (const L of RUNGS.filter((l) => l.grade !== 'foundation-xiao')) assert.ok(SEEDS.every((seed) => hand(L, seed, 600).won), `${L.id}: a 0.6 s hand wins every seed`);
  assert.ok(SEEDS.every((seed) => hand(RUNGS[0], seed, 900).won), 'the first rung is a 0.9 s hand\'s');
  assert.ok(SEEDS.filter((seed) => hand(RUNGS.at(-1), seed, 900).won).length < SEEDS.length, 'the top rung asks a quicker hand');
});

/* Each turn as the player meets it (games/rain.js): its tell, and what a tap there does. */
const level = (id) => RUNGS.find((l) => l.id === id);
const play = (L, seed = 'turns') => rain.act(rain.newGame(seed, 1, { levels: [L] }), { g: 'start' }).state;
const runTo = (s, t) => { while (s.t < t && !s.won) s = rain.tick(s, Math.min(50, t - s.t)); return s; };
test('the turns: a 瓢虫 costs a catch, a fat grub drops twice, a grub creeps to a neighbour, a twitch is a wasted reach', () => {
  // 瓢虫: a basket under it lets a grub already caught go, and the hand is busy a beat
  { const L = level('yaoyuan-yichong'); let s = play(L); const d = s.sched.decoys[0];
    assert.ok(d && !rain.leakingAt(s.sched, d.spot, d.from + 10), 'a 瓢虫 sits where nothing leaks');
    s = runTo({ ...s, caught: 3 }, d.from + 10);
    const after = rain.act(s, { g: 'spot', i: d.spot }).state;
    assert.equal(after.note, 'decoy'); assert.equal(after.caught, s.caught - 1); assert.ok(after.busy > after.t); }
  // a fat grub: its leak is followed at once by another at the same spot
  { const L = level('yaoyuan-3'), { leaks } = rain.schedule('turns', L); const fat = leaks.filter((l) => l.fat);
    assert.ok(fat.length >= 4);
    assert.ok(fat.some((a) => fat.some((b) => b !== a && b.spot === a.spot && b.from === a.to)), 'the second follows the first at its spot'); }
  // a grub that moves: a stain with no drops, then a leak at a neighbouring spot from the moment it leaves
  { const L = level('yaoyuan-nuowo'), { leaks } = rain.schedule('turns', L); const ghost = leaks.find((l) => l.hop), moved = leaks.find((l) => l.hopped && l.from === ghost.to);
    assert.ok(ghost && ghost.drops.length === 0 && moved && moved.spot !== ghost.spot);
    const c = L.cols ?? 3; assert.equal(Math.abs(Math.floor(ghost.spot / c) - Math.floor(moved.spot / c)) + Math.abs((ghost.spot % c) - (moved.spot % c)), 1, 'to a neighbour'); }
  // a twitch: no stain (shows false), the leaves rustle (shakeAt), a basket there is a wasted trip
  { const L = level('yaoyuan-jiadong'); let s = play(L); const f = s.sched.shakes[0];
    s = runTo(s, f.from + 10);
    assert.ok(rain.shakeAt(s.sched, f.spot, s.t) && !rain.shows(s, f.spot));
    assert.equal(rain.act(s, { g: 'spot', i: f.spot }).state.note, 'wasted'); }
});
test('the turns: the lantern shows its ring alone, the wind shakes every spot, a full basket waits for a tap and the 狰 takes one left', () => {
  // night: a leak away from the lantern is seen only once its first grub drops; the lantern goes where the basket went
  { const L = level('yaoyuan-denglong'); let s = play(L);
    const far = s.sched.leaks.find((l) => Math.abs(Math.floor(l.spot / 3) - 1) + Math.abs((l.spot % 3) - 1) > 1);
    s = runTo(s, far.from + 10);
    if (s.lamp === 4) assert.equal(rain.shows(s, far.spot), false, 'outside the ring: no stain');
    s = runTo(s, far.drops[0] + 10);
    assert.equal(rain.shows(s, far.spot), true, 'a grub dropped: heard and seen');
    assert.equal(rain.act(s, { g: 'spot', i: far.spot }).state.lamp, far.spot, 'the lantern follows the basket'); }
  // the wind: every spot rustles at once while it blows
  { const L = level('yaoyuan-5'); let s = play(L); const g = s.sched.gusts[0];
    s = runTo(s, g.from + 10);
    assert.ok(L.spots.every((_, i) => rain.shakeAt(s.sched, i, s.t))); }
  // the 狰: a full basket waits; a tap tips it out and counts; left `thief` ms, it is gone and nothing counts
  { const L = level('yaoyuan-zheng'); let s = play(L); const l = s.sched.leaks[0];
    s = runTo(s, l.from + 10); s = rain.act(s, { g: 'spot', i: l.spot }).state; s = runTo(s, l.to + 10);
    assert.ok(rain.waitingAt(s, l.spot) && s.caught === 0, 'full, waiting, not yet counted');
    const tipped = rain.act(s, { g: 'spot', i: l.spot }).state;
    assert.equal(tipped.caught, 1); assert.equal(rain.waitingAt(tipped, l.spot), false);
    const left = runTo(s, l.to + L.thief + 100);
    assert.equal(rain.waitingAt(left, l.spot), false); assert.equal(left.stolen, 1); assert.equal(left.caught, 0); }
});

test('a deal names its rung (`lv`, rules/series.mjs): the kit plays that one; a deal with no `lv` plays its first level, as the story\'s', () => {
  const deal = { lv: 'yaoyuan-4', levels: ROW.levels };
  assert.equal(rain.newGame('a', 1, deal).level.id, 'yaoyuan-4');
  assert.equal(rain.newGame('a', 1, { levels: ROW.levels }).level.id, 'yaoyuan-1');
  assert.equal(rain.newGame('a', 1, { lv: 'nope', levels: ROW.levels }).level.id, 'yaoyuan-1');
  assert.notDeepEqual(rain.newGame('2026-10-27|x|yaoyuan-zhuochong', 1, deal).sched, rain.newGame('2026-10-28|x|yaoyuan-zhuochong', 1, deal).sched, 'another day, another rain');
});

test('the 药园 pools it; the drawer\'s round on it stands it, Look deals the series\' rung for his realm, and a win deals the next unplayed', () => {
  // A world without 观里的事 (since 2026-11-10 药园巡夜 deals 捉虫 there — tests/happenings.test.mjs); the board dealt by the
  // 小游戏抽屉 (rules/drawer.mjs, 2026-12-09), played where he stands.
  const p = placeOf(plain, 'yaoyuan');
  assert.ok(gamesEver(p).includes('yaoyuan-zhuochong'));
  const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
  const day = (k) => new Date(2026, 9, 27 + k, 10);
  const here = (now, extra = {}) => ({ ...SAVE, place: 'yaoyuan', tier: 'qi', step: 1, progress: 100, stamina: 100, stamina_at: now.toISOString(), ...extra });
  const dealt = (s, now) => {
    const r = VERBS.drawer({ ...s, drawer: { seq: 0, plays: {}, closes: {}, ...(s.drawer ?? {}), round: null, offer: { id: 'board:yaoyuan-zhuochong', seq: s.drawer?.seq ?? 0 } } }, plain, { now, quests: [] }, { action: 'play' });
    assert.equal(r.result.ok, true, JSON.stringify(r.result));
    return r.state;
  };
  const now = day(0), c = { now, quests: [] };
  const s = dealt(here(now), now);
  const row = look(s, plain, c).tasks.find((t) => t.id === 'yaoyuan-zhuochong');
  assert.ok(row, 'the round stands it');
  assert.equal(row.practice, true);
  assert.equal(row.deal.lv, 'yaoyuan-yichong', '练气一层 (小成): his own phase\'s rung first');
  assert.equal(row.how, ROW.levels.find((l) => l.id === 'yaoyuan-yichong').how.zh, 'the frame says the dealt rung\'s own how (its 瓢虫)');
  const won = VERBS.win(s, plain, c, { id: 'yaoyuan-zhuochong', stars: 3 });
  assert.equal(won.result.ok, true, JSON.stringify(won.result));
  assert.deepEqual(won.state.series?.rain?.seen, ['yaoyuan-yichong'], 'the rung behind him');
  const done = VERBS.task(won.state, plain, c, { action: 'done', id: 'yaoyuan-zhuochong' });
  assert.equal(done.result.ok, true, JSON.stringify(done.result));
  assert.ok(done.state.progress > 100, 'a practice board pays its minutes');
  const tomorrow = day(2), again = dealt({ ...done.state, stamina: 100, stamina_at: tomorrow.toISOString() }, tomorrow);
  const next = look(again, plain, { now: tomorrow, quests: [] }).tasks.find((t) => t.id === 'yaoyuan-zhuochong');
  assert.equal(next?.deal?.lv, 'yaoyuan-3', 'two days on, the next unplayed rung of his own phase');
});

