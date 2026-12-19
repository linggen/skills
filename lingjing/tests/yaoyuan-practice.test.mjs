// 药园捉虫 — the 药园's board that the errand 九节菖蒲 asked for until D-1 (its 捉虫 step, guan-jiujie-2, went when the chain became
// a story; the 灵田 has the bugs now): the 打地鼠 kit (games/rain.js) on one level (games.json the daily rain row), each day its own
// rain. A sensible hand wins it, idle floods; the 药园 still hosts it, the 游戏厅 plays it, and tests/rules.test.mjs stands it at
// other places as its kept board.
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as rain from '../scripts/games/rain.js';
import { bot } from '../scripts/games/bots/rain.js';
import { playOnce } from '../tools/board-bots.mjs';
import { loadContent } from '../scripts/content.mjs';
import { look, VERBS } from '../scripts/rules.mjs';
import { placeOf } from '../scripts/rules/world.mjs';
import { gamesAt } from '../scripts/rules/rotation.mjs';
import { practicePairs } from '../scripts/rules/drawer-games.mjs';

process.env.LINGJING_STAMINA_LIMIT ??= '1';
const content = loadContent();
const plain = content;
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
/* One level since 灵田's bugs went to a tap (Hanli 2026-12-15: 「没用上的接雨都删了吧」 · 「灵田里捉虫, 不要小游戏」): `yaoyuan-5`
   (起风) stayed for the errand 九节菖蒲's 捉虫 step (gone with D-1); the other eleven rungs, their turns and the 捉虫 series went
   (95edc6692). */
const L = RUNGS[0];
test('one level, 起风: its own words and art, no story in it; the task says its line', () => {
  assert.equal(ROW.group, 'daily');
  assert.equal(ROW.mechanic, '打地鼠');
  assert.equal(TASK.game, 'rain');
  assert.deepEqual(RUNGS.map((l) => l.id), ['yaoyuan-5']);
  assert.deepEqual(TASK.how, L.how, 'the task\'s how-line is the level\'s (live 10-27 it read 接雨\'s 「摆盆」)');
  assert.ok(!L.story && !L.realm, 'a place\'s board, no story level');
  for (const k of ['ready', 'go', 'placed', 'wasted', 'flood', 'dry', 'wet', 'short', 'decoy', 'waiting', 'stolen', 'gust']) assert.ok(L.lines.zh[k] && L.lines.en[k], k);
  for (const p of Object.values(L.art)) assert.ok(fs.existsSync(new URL(`../worlds/jiuding/art/games/${p}`, import.meta.url)), `${p} painted`);
});

test('the bot wins it 17 nights in 20 or more, idle floods it within a minute, a 0.6 s hand wins every seed', () => {
  const SEEDS20 = Array.from({ length: 20 }, (_, i) => `2026-12-${i}|s|yaoyuan-zhuochong`);
  const won = SEEDS20.filter((seed) => playOnce(rain, bot, { seed, deal: { levels: [L] } }).won).length;
  assert.ok(won >= 17, `bot: ${won}/20`);
  let s = rain.act(rain.newGame('idle', 1, { levels: [L] }), { g: 'start' }).state;
  for (let t = 0; t < 60000 && !s.floods; t += 50) s = rain.tick(s, 50);
  assert.ok(s.floods >= 1, 'idle floods within a minute');
  assert.ok(SEEDS.every((seed) => hand(L, seed, 600).won), 'a 0.6 s hand wins every seed');
});

test('the wind: every spot rustles at once while it blows', () => {
  let s = rain.act(rain.newGame('turns', 1, { levels: [L] }), { g: 'start' }).state;
  const g = s.sched.gusts[0];
  while (s.t < g.from + 10 && !s.won) s = rain.tick(s, Math.min(50, g.from + 10 - s.t));
  assert.ok(L.spots.every((_, i) => rain.shakeAt(s.sched, i, s.t)));
});

test('a deal plays its one level, named or not; another day, another rain', () => {
  assert.equal(rain.newGame('a', 1, { levels: ROW.levels }).level.id, 'yaoyuan-5');
  assert.equal(rain.newGame('a', 1, { lv: 'nope', levels: ROW.levels }).level.id, 'yaoyuan-5');
  assert.notDeepEqual(rain.newGame('2026-10-27|x|yaoyuan-zhuochong', 1, { levels: ROW.levels }).sched, rain.newGame('2026-10-28|x|yaoyuan-zhuochong', 1, { levels: ROW.levels }).sched, 'another day, another rain');
});

test('捉虫 left the dealers (灵田 build step 6) and the errand (D-1): the drawer, 药园巡夜 and 九节菖蒲 no longer ask it; the 药园 still hosts it', () => {
  // The 药园 hosts it (`has.games`) — hosting is no dealing by itself ("no board stands at a place by itself", design.md § 小游戏抽屉),
  // and since D-1 no errand asks it there (九节菖蒲's 捉虫 step went; a save holding it open has the fork's beat instead).
  assert.ok(gamesAt(placeOf(plain, 'yaoyuan')).includes('yaoyuan-zhuochong'), 'still hosted there');
  assert.ok(!content.quests.some((q) => [...(q.need ?? []), ...(q.fork?.paths ?? []).flatMap((p) => p.need ?? [])].some((n) => n.task === 'yaoyuan-zhuochong')), 'no errand asks it');
  assert.equal((plain.pools['drawer.practice'] ?? []).includes('yaoyuan-zhuochong'), false, 'out of the 小游戏抽屉\'s pool');
  assert.equal(practicePairs(plain).some(([id]) => id === 'yaoyuan-zhuochong'), false, 'so the drawer has no pair for it');
  // …so nothing stands it at the 药园 for a save, as nothing deals it.
  const SAVE = JSON.parse(fs.readFileSync(new URL('./fixtures/saves/waimen.json', import.meta.url), 'utf8'));
  const now = new Date(2026, 9, 27, 10);
  const e = { ...SAVE, place: 'yaoyuan', tier: 'qi', step: 1, progress: 100, stamina: 100, stamina_at: now.toISOString(), quests: {} };
  assert.ok(!look(e, plain, { now, quests: [] }).tasks.some((t) => t.id === 'yaoyuan-zhuochong'), 'no board of its own at the 药园');
});
