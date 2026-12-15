// 守家 · 三重's two ways (the 守家 rebuild, 2026-12-11; Hanli: 「花样不够」 — Kingdom Rush's branch upgrade): where a level opens
// them (`forks`, 古七 on), each talisman's third upgrade is one of two (core.js FORKS, the one place a fork is decided); a bot
// takes the one the board's beasts call for (forkPick); a `skin` level (泗水路's 弹弓) and every level without `forks` keep the
// plain 三重.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BEASTS, FORKS, STRATS, posOnPath, TORDER, TOWERS, build, forkOf, forkPick, forksOpen, levelsFrom, newGame, sim, spawnAt, step, upgrade } from '../scripts/games/shoulu/core.js';
import { withEngine } from './shoulu-levels.mjs';

const table = JSON.parse(readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8')).games.find((g) => g.id === 'shoulu' && g.levels);
const all = levelsFrom(table), byId = (id) => levelsFrom(withEngine(table)).find((l) => l.id === id);
const forked = all.filter((l) => l.forks);
const open = (over = {}) => { const g = newGame({ ...byId('zl-year-kanlu'), unlock: {}, ...over }, { seed: 'f', headless: true }); g.nextTimer = 1e9; g.money = 1e5; return g; };
const third = (g, type, fork) => { build(g, 0, type); upgrade(g, 0); assert.ok(upgrade(g, 0, fork), `${type} → ${fork}`); return g.towers[0]; };

test('two ways a talisman, each with 守墙关\'s icon, a name and a line in both languages', () => {
  // the four talismans that fire have two ways; 褚先生's 木藤 and 土墙 (phase 2) have none — a new one is a choice made here
  assert.deepEqual(Object.keys(FORKS).sort(), [...TORDER].sort());
  assert.deepEqual(Object.keys(TOWERS).filter((k) => !FORKS[k]).sort(), ['mu', 'tu']);
  for (const [type, ways] of Object.entries(FORKS)) {
    assert.equal(ways.length, 2, type);
    for (const f of ways) {
      assert.ok(existsSync(new URL(`../scripts/games/shouqiang/art/${f.icon}.webp`, import.meta.url)), `${type}.${f.id}: ${f.icon}.webp`);
      assert.ok(f.zh && f.en && f.say.zh && f.say.en, `${type}.${f.id}`);
    }
  }
});

test('the forks open from 古七 (中成) on, never on a skin level; elsewhere 三重 stays plain', () => {
  assert.ok(forked.length >= 2, 'some levels open them');
  for (const l of forked) assert.ok(['qi-zhong', 'qi-da', 'foundation-xiao'].includes(l.realmPhase) || l.realm === 'branch', `${l.id}: from 中成 on (${l.realmPhase})`);
  assert.ok(byId('zl-year-kanlu').forks, '古七 · 头几夜 opens them');
  assert.equal(forksOpen({ forks: true, skin: { jian: {} } }), false, 'a 弹弓 has no 三重 ways');
  const g = newGame(byId('shanlu'), { headless: true }); g.money = 1e5;
  build(g, 0, 'jian'); upgrade(g, 0); upgrade(g, 0, 'pierce');
  assert.equal(g.towers[0].lvl, 2); assert.equal(forkOf(g.towers[0]), null, 'no forks here: the plain 三重');
});

test('a fork is taken at the third upgrade, by its id; an unknown one is refused; none named, the board\'s pick', () => {
  const g = open();
  build(g, 0, 'jian'); upgrade(g, 0);
  assert.equal(upgrade(g, 0, 'chain'), false, 'not a sword\'s way');
  assert.equal(g.towers[0].lvl, 1);
  assert.ok(upgrade(g, 0));
  assert.equal(g.towers[0].fork, forkPick(g, 'jian'));
  assert.equal(forkPick(g, 'jian'), 'pierce', '犰狳 and 当康 come: the heavy blow');
  assert.equal(forkPick(g, 'han'), 'freeze', '狰 and 豺 come quick');
});

test('every way is the board\'s pick on some level that opens the forks (焚地 and 霜降 were never taken before 2026-12-13)', () => {
  const picked = new Set(forked.flatMap((l) => { const g = newGame(l, { seed: 'f', headless: true }); return TORDER.map((k) => forkPick(g, k)); }));
  for (const [type, ways] of Object.entries(FORKS)) for (const f of ways) assert.ok(picked.has(f.id), `${type}.${f.id} is picked somewhere`);
});

// a dummy on the road within `R` of the talisman, standing, playing no skill of its own
function dummy(g, tw, type, k = 0, R = 90) {
  let d = 0;
  for (let x = 0; x < g.L.road.len; x += 2) { const p = posOnPath(g.L.road, x); if (Math.hypot(p.x - tw.x, p.y - tw.y) <= R) { d = x; break; } }
  const b = spawnAt(g, type, d + k * 6); b.speed = 0; b.skills = []; b.hp = b.max = BEASTS[type].boss ? 1e7 : 1e6;
  return b;
}
const spotNearRoad = (g) => g.L.spots.map((s, i) => [i, Math.min(...Array.from({ length: Math.ceil(g.L.road.len / 4) }, (_, k) => { const p = posOnPath(g.L.road, k * 4); return Math.hypot(p.x - s[0], p.y - s[1]); }))]).sort((x, y) => x[1] - y[1])[0][0];
const thirdNear = (g, type, fork) => { const i = spotNearRoad(g); build(g, i, type); upgrade(g, i); assert.ok(upgrade(g, i, fork), `${type} → ${fork}`); return g.towers[i]; };
test('each way does what it says', () => {
  // 添剑: two swords a throw, at two marks
  let g = open(), tw = thirdNear(g, 'jian', 'more');
  dummy(g, tw, 'yezhu', 0); dummy(g, tw, 'yezhu', 1);
  tw.cd = 0; step(g, 1 / 60);
  const swords = g.proj.filter((p) => p.k === 'sword');
  assert.equal(swords.length, 2); assert.notEqual(swords[0].t, swords[1].t);
  // 穿心: one sword, ×2.4
  g = open(); tw = thirdNear(g, 'jian', 'pierce'); dummy(g, tw, 'yezhu');
  tw.cd = 0; step(g, 1 / 60);
  assert.equal(g.proj.length, 1); assert.ok(Math.abs(g.proj[0].dmg - TOWERS.jian.dmg[2] * 2.4) < 1e-9);
  // 焚地: a fire left where it lands, burning what walks in
  g = open(); tw = thirdNear(g, 'huo', 'ground'); let b = dummy(g, tw, 'yezhu');
  tw.cd = 0; for (let k = 0; k < 120 && !g.fires.length; k += 1) step(g, 1 / 60);
  assert.equal(g.fires.length, 1); assert.equal(g.fires[0].by, 'huo');
  const before = b.hp; tw.cd = 1e9; step(g, 0.5); assert.ok(b.hp < before, 'it burns');
  // 冰封: every third pulse freezes all near, never a 大妖
  g = open(); tw = thirdNear(g, 'han', 'freeze'); b = dummy(g, tw, 'lang', 0, 60);
  const boss = dummy(g, tw, 'heyu', 1, 60);
  let froze = 0;
  for (let k = 0; k < 3; k += 1) { tw.cd = 0; b.stunT = 0; step(g, 1 / 60); if (b.stunT > 0.5) froze += 1; }
  assert.equal(froze, 1, 'once in three pulses'); assert.ok(!(boss.stunT > 0.5));
  // 天雷: one mark, struck harder, stunned; 连雷 jumps through seven
  g = open(); tw = thirdNear(g, 'lei', 'strike');
  const row = [0, 1, 2, 3].map((k) => dummy(g, tw, 'yezhu', k));
  tw.cd = 0; step(g, 1 / 60);
  assert.equal(row.filter((x) => x.hp < x.max).length, 1); assert.ok(row.some((x) => x.stunT > 0));
  g = open(); tw = thirdNear(g, 'lei', 'chain');
  const pack = Array.from({ length: 9 }, (_, k) => dummy(g, tw, 'yezhu', k));
  tw.cd = 0; step(g, 1 / 60);
  assert.equal(pack.filter((x) => x.hp < x.max).length, 7);
});

test('the human bot takes the ways on the forks levels, on their own purse, and still wins them', () => {
  let ways = 0, runs = 0;
  for (const l of forked) {
    let won = 0;
    for (let i = 0; i < 6; i += 1) {
      let seen = 0;
      const r = sim(l, (g) => { STRATS.human(g); seen = Math.max(seen, g.towers.filter((tw) => tw?.fork).length); }, { seed: `fork|${i}` });
      if (r.result === 'win') won += 1;
      if (seen) ways += 1;
      runs += 1;
    }
    assert.ok(won >= 4, `${l.id}: won ${won}/6`);
  }
  // the story's two forks boards are short (a talisman seldom reaches 三重 there); the ladder's long nights get there — measured
  // 2026-12-11: 6–7 runs in 36 (the hand spends on more talismans before a third upgrade), so the floor is 5
  assert.ok(ways >= 5, `a 三重 way taken in ${ways}/${runs} runs`);
});
