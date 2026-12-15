// 撒豆布阵 (the DEFENCE crowd game, test-only beside 撒豆冲关) — registered as a second game in the 游戏厅 (main,
// 塔防, tall) and nowhere in the story; three columns (Hanli 10-21: 「一共3列, 要么打野猪, 要么打两边的+攻击的卡」): the
// tide down the middle, belts of cards and stone walls down the sides; the squad fires on its own; a card's number grows
// with every hit and pays at its cap or at the line; a wall breaks open (or lifts the squad a tier); the 大妖 charges the
// squad's column. The level file is sound; the engine's arithmetic holds; the balance holds on every level (a sharp
// player wins, one who never buffs, one who never shoots the tide and one who never moves lose, a first-time human wins
// most and fewer up the ladder); the bundle is current, every picture it asks for is there, the font covers every word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BOTS, humanBot, waveLeft, waveCount, newGame, aim, step, sim, stars, beltOf, dpsOf, rateOf, colOf, colMid, castJieyin, jieyinState, beastFor, bossesUp, charging, movesOf, jieyinOf, perRank, FORMS, COLS, TOP } from '../scripts/games/sadoushou/core.js';
import { levelAsked, ladderOf, nextOf, meta, offerJieyin } from '../scripts/games/sadoushou.js';
import { sourceHash } from '../tools/sadoushou/hash.mjs';
import { playedTasks } from './played.mjs';
import { storyCellOf } from '../scripts/story-cell.mjs';
import { arcadeAt } from './arcade-at.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const kit = JSON.parse(readFileSync(at('worlds/jiuding/levels/sadoushou.json'), 'utf8'));
const ladder = ladderOf(kit);            // the 游戏厅's four; the story's own level (守灶台, 2026-10-22) apart
const level = ladder[0];
const story = kit.levels.find((l) => l.id === 'zaotai');
const withMoves = (l) => ({ ...l, jieyin: jieyinOf(kit, l) }); // as the page mounts it (sadoushou.js)
const reg = JSON.parse(readFileSync(at('worlds/jiuding/games.json'), 'utf8'));
const creatures = JSON.parse(readFileSync(at('worlds/jiuding/creatures.json'), 'utf8')).creatures;
const both = (o) => Boolean(o?.zh && o?.en);
const run = (g, sec, x = 0) => { for (let t = 0; t < sec; t += 1 / 30) { aim(g, x); step(g, 1 / 30); } return g; };
const quiet = (lv, belt) => ({ ...lv, waves: [{ t: 999, beasts: [['yezhu', 1]], speed: 1 }], belt: { ...lv.belt, lines: belt } });

test('registered beside 撒豆冲关 (main, 塔防, tall); its 游戏厅 ladder off the story; one story row (守灶台, h01)', () => {
  assert.equal(meta.id, 'sadoushou');
  assert.ok(both(meta.name) && both(meta.how) && meta.tall && meta.pause);
  const row = reg.games.find((g) => g.id === 'sadoushou' && !g.task);
  assert.ok(row && row.group === 'tide' && row.mechanic === '塔防'); // 兽潮's four (Hanli 10-28: 「主力塔防作为兽潮的游戏」)
  assert.ok(!row.scene && !row.task && !row.hui, 'not in the story');
  assert.equal(reg.games.indexOf(row), reg.games.findIndex((g) => g.id === 'sadou') + 1, 'tiled right after 撒豆冲关, to compare');
  assert.doesNotMatch(readFileSync(at('worlds/jiuding/qiyu.json'), 'utf8'), /sadoushou/, 'not in the 秘境 pool');
  const all = playedTasks(JSON.parse(readFileSync(at('worlds/jiuding/tasks/world.json'), 'utf8')).tasks).filter((t) => t.game === 'sadoushou');
  // 秘境探险's 守关 room (Hanli 10-28: the 主力 TD kits, 撒豆布阵 among them) — a run's room, never the story's; its series deals it.
  // the swapped boards' levels (`zl-<task>`, tests/story-zhuli.test.mjs) are the 2026-10-28 pass's; the 石室's practice names none
  // (撒豆布阵's series deals it, tests/sadoushou-branch.test.mjs)
  // (古's slots play one fixed ladder level each since 2026-12-15 — tests/story-ladder.test.mjs — so a `bz-` lv is the ladder's)
  const tasks = all.filter((t) => !t.mijing && t.deal?.lv && !t.deal.lv.startsWith('zl-') && kit.levels.find((l) => l.id === t.deal.lv)?.realm !== 'branch');
  assert.deepEqual(tasks.map((t) => [t.id, t.deal.lv]), [['masan-zaotai', 'zaotai']], 'the one story task: 守灶台');
  assert.deepEqual(all.filter((t) => t.mijing).map((t) => t.id), ['mijing-guan-sadoushou'], 'and the 秘境探险 守关 room');
  const h01 = arcadeAt('masan-zaotai')?.at;
  assert.ok(h01 && h01.row.id === 'sadoushou' && h01.lv === 'zaotai', 'the 游戏厅 opens it by its level');
  const cell = storyCellOf({ levels: JSON.parse(readFileSync(new URL('../worlds/jiuding/levels.json', import.meta.url), 'utf8')) }, 'masan-zaotai');
  assert.deepEqual([cell.game, cell.lv, cell.story.scene, cell.story.hui], ['sadoushou', 'zaotai', story.story, 'h01'], 'its cell places it in 第一回');
  ladder.forEach((l, i) => {
    assert.equal(levelAsked(kit, { lv: l.id }, ''), l);
    assert.equal(levelAsked(kit, {}, `?lv=${i + 1}`), l, 'a number climbs the ladder');
  });
  assert.equal(levelAsked(kit, {}, '?lv=99'), level);
  assert.equal(levelAsked(kit, { lv: 'zaotai' }, ''), story, 'the story asks for its level by id');
  assert.equal(nextOf(kit, story), null, 'a story level names no 下一关');
  assert.equal(nextOf(kit, ladder.at(-1)), null, 'the ladder\'s last never points into the story level');
  assert.equal(nextOf(kit, ladder[0]), ladder[1]);
  const src = readFileSync(at('scripts/games/sadoushou.js'), 'utf8');
  assert.match(src, /next: nx\.id/, '下一关');
  assert.match(src, /shell\.lead\((?:said|told), \{ auto: 'read', lang/, 'the lead card at the story\'s pace');
});

test('a ladder of four, each a 回 later, each beast one the book has shown by its 回 (creatures.json `hui`)', () => {
  assert.equal(ladder.length, 4);
  assert.equal(new Set(ladder.map((l) => l.id)).size, 4);
  const order = (h) => ({ h01: 1, h02: 2, h03: 3, h04: 4, h05: 5, h06: 6, h11: 7, h07: 7, h09: 8 })[h];
  const hui = Object.fromEntries(creatures.map((c) => [c.id, c.hui]));
  for (let i = 1; i < ladder.length; i += 1) assert.ok(order(ladder[i].hui) >= order(ladder[i - 1].hui));
  for (const l of ladder) {
    for (const b of new Set([...l.waves.flatMap((w) => w.beasts.map(([x]) => x)), l.boss.beast])) {
      assert.ok(kit.beasts[b] && hui[b], `${l.id}: ${b}`);
      assert.ok(order(hui[b]) <= order(l.hui), `${l.id} (${l.hui}) sends ${b}, met in ${hui[b]}`);
    }
  }
  assert.deepEqual(ladder.map((l) => l.boss.beast), ['longzhi', 'longzhi', 'heyu', 'heyu']);
});

for (const lv of ladder) test(`${lv.id}: the level is data — words in both languages, three columns, a tide in the hundreds, a charging 大妖`, () => {
  assert.ok(lv.kit === 'sadoushou' && lv.story === null && both(lv.title));
  assert.ok(lv.lead.length >= 2 && lv.lead.every(both) && lv.lead.at(-1).big && lv.lead.slice(0, -1).every((l) => !l.big));
  assert.ok(lv.leadSec >= 3 && lv.countdown >= 1, 'it starts by itself after the lead-in');
  for (const [k, lines] of Object.entries(lv.moments)) if (!k.startsWith('_')) assert.ok(lines.length && lines.every(both), k);
  assert.ok(lv.stars[0] > lv.stars[1] && lv.par > 0 && lv.wall > 0 && lv.squad >= 5, 'a squad to see from the start');
  assert.ok(lv.tiers.length >= 2 && lv.tiers.every((t) => both(t.name) && t.power >= 1));
  const belt = beltOf(lv);
  assert.ok(belt.every((it) => it.col === 'L' || it.col === 'R'), 'the belt rides the side columns only');
  assert.ok(belt.some((it) => it.kind === 'block'), 'a stone wall to break');
  assert.ok(belt.some((it) => it.gold && it.cap >= 50), 'a gold card behind it');
  for (const w of belt.filter((it) => it.kind === 'block')) {
    assert.ok(!belt.some((it) => it.kind === 'card' && it.col === w.col && Math.abs(it.z - w.z) < 7 && !(it.gold && it.z > w.z)), 'a wall stands clear');
  }
  const total = lv.waves.reduce((s, w) => s + w.beasts.reduce((a, [, n]) => a + n, 0), 0);
  assert.ok(total >= 300 && total <= 3000, `the 兽潮 counts ${total}`);
  assert.ok(lv.waves.every((w) => !w.span), 'the tide comes down the middle');
  const c = lv.boss.charge;
  assert.ok(lv.boss.hp > 0 && c.every > c.warn && c.warn >= 1.2 && c.kill > 0 && c.kill < 1, 'a charge shown long enough to dodge');
});

test('the ladder brings one new thing a level: red cards, then a wall that lifts the squad a tier, then the fast flyers', () => {
  const red = (l) => beltOf(l).some((it) => it.n < 0);
  const tier = (l) => beltOf(l).some((it) => it.gives === 'tier');
  assert.deepEqual(ladder.map(red), [false, true, true, true]);
  assert.deepEqual(ladder.map(tier), [false, false, true, true]);
  assert.ok(ladder.at(-1).waves.some((w) => w.beasts.some(([b]) => kit.beasts[b].fly)));
});

test('the squad fires on its own up its column, denser and harder the bigger it is', () => {
  const g = newGame(kit, quiet(level, []), { seed: 't' });
  assert.equal(g.squad, level.squad, 'a squad stands from the start');
  run(g, 1, colMid('L'));
  assert.ok(g.shots.length > 0 && g.shots.every((s) => colOf(s.x) === 'L'));
  const r0 = rateOf(g), d0 = dpsOf(g);
  g.squad *= 4;
  assert.ok(rateOf(g) > r0 && dpsOf(g) === d0 * 4);
  g.tier = 1;
  assert.ok(dpsOf(g) > d0 * 4, 'a tier hits harder');
});

test('a card\'s number grows a step a hit, a red one shot past zero turns good; it pays at its cap, or at the line to a squad under it', () => {
  // a −5 card on the left, the squad shooting it: it climbs through zero and pays at its cap
  const red = quiet(level, [{ col: 'L', from: 60, every: 999, cards: [{ n: -5, cap: 10 }] }]);
  const g = newGame(kit, red, { seed: 't' });
  const card = g.belt[0];
  let hits = 0, paid = null;
  for (let i = 0; i < 30 * 8 && !paid; i += 1) {
    aim(g, colMid('L')); step(g, 1 / 30);
    for (const e of g.events) { if (e.t === 'card_hit') hits += 1; if (e.t === 'card') paid = e; }
    g.events.length = 0;
  }
  assert.ok(paid && paid.how === 'cap' && paid.n === 10, JSON.stringify(paid));
  assert.equal(hits, 15, 'from −5 to +10, a step a hit');
  assert.equal(g.squad, level.squad + 10);
  assert.ok(card.gone);
  // standing in the other side column: it reaches the line unpumped and pays nothing; under it: it pays its number
  const plain = quiet(level, [{ col: 'R', from: 20, every: 999, cards: [{ n: 3, cap: 50 }] }]);
  const away = run(newGame(kit, plain, { seed: 't' }), 6, colMid('L'));
  assert.equal(away.squad, level.squad);
  const under = run(newGame(kit, plain, { seed: 't' }), 6, colMid('R'));
  assert.ok(under.squad > level.squad + 3, `pumped on the way down, then taken: ${under.squad}`);
  // a red card left alone and stood under costs
  const bad = quiet(level, [{ col: 'R', from: 6, every: 999, cards: [{ n: -6, cap: 10 }] }]);
  const g2 = newGame(kit, bad, { seed: 't' });
  aim(g2, colMid('R'), false);
  for (let i = 0; i < 60; i += 1) step(g2, 1 / 30);
  assert.equal(g2.squad, level.squad - 6);
});

test('a stone wall shields what is behind it until shot down; one lifts the squad a tier', () => {
  const lv = ladder.find((l) => beltOf(l).some((it) => it.gives === 'tier'));
  const lines = [{ col: 'R', from: 40, every: 999, wall: { hp: 30, gives: 'tier' } }, { col: 'R', from: 46, every: 999, cards: [{ n: 10, cap: 60, step: 2, gold: true }] }];
  const g = newGame(kit, quiet(lv, lines), { seed: 't' });
  const [wall, gold] = g.belt;
  g.squad = 60; // a squad big enough to break it before it rides past
  let broke = null, goldHit = 0;
  for (let i = 0; i < 30 * 8; i += 1) {
    aim(g, colMid('R')); step(g, 1 / 30);
    for (const e of g.events) { if (e.t === 'block') broke = { at: g.t, ...e }; if (e.t === 'card_hit' && e.id === gold.id) { goldHit += 1; assert.ok(broke, 'nothing reaches the gold before the wall is down'); } }
    g.events.length = 0;
  }
  assert.ok(broke && wall.gone && g.tier === 1 && goldHit > 0);
});

test('the grind: the stream takes beasts by power, the front rank first; a wave at the wall costs it', () => {
  const w = { units: [{ b: 'zheng', n: 2, p: 3 }, { b: 'yezhu', n: 4, p: 1 }], hp: 10 };
  assert.equal(waveCount(w), 6);
  w.hp = 7;
  assert.deepEqual(waveLeft(w), [{ b: 'zheng', n: 2 }, { b: 'yezhu', n: 1 }]);
  const g = run(newGame(kit, { ...level, belt: { ...level.belt, lines: [] } }, { seed: 'grind' }), 40, colMid('L'));
  assert.ok(g.wall.hp < level.wall, 'shooting the side only, the tide reaches the wall');
  const s = run(newGame(kit, level, { seed: 'grind' }), 12, colMid('M'));
  assert.ok(s.stats.killed > 20);
});

test('the 大妖 charges the column the squad stands in: still there, it loses a share; moved off, none', () => {
  const lose = (stay) => {
    const g = newGame(kit, { ...level, waves: [], belt: { ...level.belt, lines: [] } }, { seed: 'charge' });
    step(g, 1 / 30);
    assert.equal(g.phase, 'boss');
    g.boss.hp = 1e9;
    g.squad = 100;
    let x = colMid('M'), end = null;
    for (let i = 0; i < 30 * 30 && !end; i += 1) {
      aim(g, x); step(g, 1 / 30);
      for (const e of g.events) { if (e.t === 'charge_warn') { assert.ok(e.sec >= 1.2); if (!stay) x = colMid('L'); } if (e.t === 'charge_end') end = e; }
      g.events.length = 0;
    }
    assert.equal(end.col, 'M');
    return end.lost;
  };
  assert.ok(lose(true) >= 20, 'stood in it');
  assert.equal(lose(false), 0, 'moved off');
});

// a first-time human (reacts ~0.45 s late, reconsiders every ~1.6 s, turns on the tide early or late by up to 60 %, the
// poorer side one time in four, out of the charge three times in five) wins at least this many of 40; the first forgiving
const HUMAN = { shanmen: 35, songlin: 26, yaoyuan: 18, heisong: 18 };
const SLOPPY = { react: 0.7, judge: 1, wrong: 0.5, dodge: 0.3, look: 2.6 };
const seeds = Array.from({ length: 40 }, (_, i) => `h${i}`);
const wins = {};

for (const lv of ladder) {
  test(`${lv.id}: a sharp player wins every seed; never buffing, never shooting the tide, never moving all lose`, () => {
    for (const s of ['sim', 'a', 'b']) {
      const good = sim(kit, lv, BOTS.good, { seed: s });
      assert.ok(good.won, `${s}: ${JSON.stringify({ ...good, stats: undefined })}`);
      assert.ok(good.sec >= 40 && good.sec <= 130, `${good.sec.toFixed(0)} s`);
    }
    for (const b of ['bad', 'greedy', 'idle']) assert.ok(!sim(kit, lv, BOTS[b]).won, b);
  });

  test(`${lv.id}: a first-time human wins ≥ ${HUMAN[lv.id]}/40, stars spread; a sloppy one wins no more`, () => {
    const t0 = Date.now();
    const human = seeds.map((s) => sim(kit, lv, humanBot(s), { seed: s }));
    wins[lv.id] = human.filter((r) => r.won).length;
    assert.ok(wins[lv.id] >= HUMAN[lv.id], `a first-timer wins ${wins[lv.id]}/40`);
    assert.ok(wins[lv.id] < 40 || lv === level, 'not a walkover past the first');
    assert.ok(human.some((r) => r.won && r.stars < 3), 'stars spread');
    const sloppy = seeds.map((s) => sim(kit, lv, humanBot(s, SLOPPY), { seed: s })).filter((r) => r.won).length;
    assert.ok(sloppy <= wins[lv.id], `sloppy ${sloppy} vs ${wins[lv.id]}`);
    assert.ok(Date.now() - t0 < 20000, 'the sims stay quick');
  });
}

test('the ladder climbs: a first-time human wins no more on a later level than the one before (two runs of slack), and fewer at the top', () => {
  const w = ladder.map((l) => wins[l.id] ?? seeds.filter((s) => sim(kit, l, humanBot(s), { seed: s }).won).length);
  for (let i = 1; i < w.length; i += 1) assert.ok(w[i] <= w[i - 1] + 2, `${w}`);
  assert.ok(w.at(-1) < w[0], `${w}`);
});

test('结印: offered only once the 大妖 is out, it strikes the 大妖 whatever lane the hand stood in, then rests', () => {
  const g = newGame(kit, level, { seed: 'jy' });
  assert.equal(jieyinState(g).on, false, 'boss-only: not during the waves');
  assert.equal(castJieyin(g, 'feijian', 'middle'), false);
  const b = newGame(kit, { ...level, waves: [], belt: { ...level.belt, lines: [] } }, { seed: 'jy' });
  step(b, 1 / 30);
  for (let i = 0; i < 90; i += 1) { aim(b, colMid('L')); step(b, 1 / 30); }
  assert.ok(jieyinState(b).ready);
  const hp = b.boss.hp;
  b.events.length = 0;
  assert.equal(castJieyin(b, 'huodan', 'left'), true, 'the hand on the left: still the 大妖 (it is out)');
  const e = b.events.find((x) => x.t === 'spell');
  assert.ok(b.boss.hp < hp && e?.on === 'boss');
  assert.equal(e.x, b.boss.x, 'the 火弹 flies to where the 大妖 stands');
  assert.equal(e.z, b.boss.z);
  assert.ok(!jieyinState(b).ready && jieyinState(b).cool === level.jieyin.cool, 'then the hand rests');
  aim(b, colMid('M'));
  assert.equal(castJieyin(b, 'huodan'), false, 'resting');

  // a big chunk, never the whole fight (found live 10-21: one 火弹 took the 大妖 outright with a ~500 squad)
  const big = newGame(kit, { ...level, waves: [], belt: { ...level.belt, lines: [] } }, { seed: 'jy' });
  for (let i = 0; i < 90; i += 1) { aim(big, colMid('L')); step(big, 1 / 30); }
  big.squad = 600; big.events.length = 0;
  assert.equal(castJieyin(big, 'huodan', 'middle'), true);
  assert.ok(big.boss.hp >= big.boss.hpMax * (1 - level.jieyin.bossCap) - 1e-6 && big.boss.hp > 0, `capped at bossCap: ${big.boss.hp} of ${big.boss.hpMax}`);
  // a 大妖 still beyond the far end is not a target yet (found live 10-21: a cast as it appeared hit it at z≈104)
  const far = newGame(kit, { ...level, waves: [], belt: { ...level.belt, lines: [] } }, { seed: 'jy' });
  step(far, 1 / 30);
  assert.ok(far.boss.on && far.boss.z >= TOP);
  far.spellCool = 0;
  assert.equal(castJieyin(far, 'huodan', 'middle'), false, 'not on the road yet: nothing flies');
  assert.equal(far.casts, 0);
});

test('结印 always strikes a beast, never a card or a wall (Hanli 10-21: 「接了印后, 火弹没有打怪, 打了一个近处的卡」)', () => {
  const lv = { ...level, jieyin: { ...level.jieyin, when: 'always' } };
  const fresh = () => {
    const g = newGame(kit, { ...lv, belt: { ...lv.belt, lines: [] } }, { seed: 'jy-beast' });
    g.phase = 'waves'; g.spellCool = 0; g.belt.length = 0; g.live.length = 0; g.events.length = 0;
    return g;
  };
  const wave = (g, col, front) => {
    const w = { i: g.live.length, span: COLS[col], units: [{ b: 'yezhu', n: 40, p: 1 }], hp: 40, front, speed: 1 };
    g.live.push(w);
    return w;
  };
  // a card and a stone wall nearer than the wave, in the same column: the wave takes the hit
  const g = fresh();
  const card = { kind: 'card', col: 'M', z: 6, n: 2, step: 1, cap: 99 }, wall = { kind: 'block', col: 'M', z: 9, hp: 50 };
  g.belt.push(card, wall);
  const w = wave(g, 'M', 30);
  assert.ok(jieyinState(g).ready);
  assert.equal(castJieyin(g, 'huodan', 'middle'), true);
  assert.equal(card.n, 2, 'the card untouched');
  assert.equal(wall.hp, 50, 'the wall untouched');
  assert.ok(w.hp < 40, 'the wave hit');
  const e = g.events.find((x) => x.t === 'spell');
  assert.deepEqual([e.on, e.col, e.z, e.x], ['wave', 'M', 30, colMid('M')], 'the 火弹 flies to the wave');
  // the hand's lane holds no beast: the nearest wave anywhere (auto-aim)
  const a = fresh();
  a.belt.push({ kind: 'card', col: 'L', z: 4, n: 2, step: 1, cap: 99 });
  wave(a, 'R', 50); const near = wave(a, 'M', 20);
  assert.equal(castJieyin(a, 'huodan', 'left'), true);
  assert.ok(near.hp < 40 && a.events.find((x) => x.t === 'spell').col === 'M', 'auto-aimed at the nearest wave');
  // the lane's own wave beats a nearer one elsewhere
  const l = fresh();
  wave(l, 'M', 10); const right = wave(l, 'R', 40);
  assert.equal(castJieyin(l, 'huodan', 'right'), true);
  assert.ok(right.hp < 40, 'the lane the dock named');
  // only cards and walls on the road, or a wave not yet on it: nothing flies, the seals not spent
  const n = fresh();
  n.belt.push({ kind: 'card', col: 'M', z: 6, n: 2, step: 1, cap: 99 }, { kind: 'block', col: 'L', z: 8, hp: 20 });
  wave(n, 'M', TOP + 2);
  assert.equal(castJieyin(n, 'huodan', 'middle'), false);
  assert.equal(n.spellCool, 0);
  assert.equal(n.casts, 0);
});

test('结印 is never needed (every level is won without a cast) but makes ★★★ easier: faster, under par', () => {
  for (const lv of ladder) {
    const seeds = ['a', 'b', 'c', 'd', 'e', 'f'];
    const bare = seeds.map((s) => sim(kit, lv, BOTS.good, { seed: s })), cast = seeds.map((s) => sim(kit, lv, BOTS.good, { seed: s, casts: true }));
    assert.ok(bare.every((r) => r.won && r.casts === 0), `${lv.id}: won without a cast`);
    const mean = (rs, f) => rs.reduce((a, r) => a + f(r), 0) / rs.length;
    assert.ok(mean(cast, (r) => r.sec) < mean(bare, (r) => r.sec) - 5, `${lv.id}: faster with casts`);
    assert.ok(mean(cast, (r) => r.stars) >= mean(bare, (r) => r.stars), `${lv.id}: no fewer stars`);
    assert.ok(cast.filter((r) => r.stars === 3).length > bare.filter((r) => r.stars === 3).length || lv === level, `${lv.id}: ★★★ easier`);
  }
});

test('结印\'s dock is offered only where it can be: no move → null; else the dock hears the game (state, a cast with its lane, a 走火)', async () => {
  const none = await offerJieyin({ jieyin: null }, {}, { lang: 'zh', game: {} });
  assert.equal(none, null);
  let got = null;
  const calls = [];
  const game = { jieyinState: () => ({ on: true, ready: true }), jieyin: (id, lane) => { calls.push([id, lane]); return true; }, fizzle: () => calls.push('fizzle'), paused: () => false, picking: () => false, say: () => {} };
  const box = { ownerDocument: { defaultView: {} } };
  const ids = (list) => list.map((m) => m?.id ?? m); // rows or ids: the dock reads either (helper.js duelId)
  const h = await offerJieyin(withMoves(level), box, { allowed: true, lang: 'zh', game, marks: [], load: async () => ({ offerSeals: async (o) => { got = o; return { close() {} }; } }) });
  assert.ok(h && got);
  assert.deepEqual(ids(got.moves), ['feijian'], 'the level\'s ONE cast (Hanli 2026-12-10; jieyin/cast.js)');
  assert.equal(got.fastFps, level.jieyin.armedFps, 'the eye\'s armed rate from data');
  assert.ok(got.cast({ type: 'cast', move: 'feijian', lane: 'right' }), '手势斗法\'s cast event: its move and its lane');
  got.fizzle();
  assert.deepEqual(calls, [['feijian', 'right'], 'fizzle']);
  assert.equal(got.state().ready, true);
  const heisong = kit.levels.find((l) => l.id === 'heisong');
  await offerJieyin(withMoves(heisong), box, { allowed: true, lang: 'zh', game, load: async () => ({ offerSeals: async (o) => { got = o; return null; } }) });
  assert.deepEqual(ids(got.moves), ['fuzhan'], 'the 游戏厅 (no marks): its gated two-seal cast open');
  got = null;
  assert.equal(await offerJieyin(withMoves(heisong), box, { allowed: true, lang: 'zh', game, marks: [], load: async () => ({ offerSeals: async (o) => { got = o; return null; } }) }), null, 'before 古六\'s lesson: no dock');
  const tiers = { xiao: ['feijian', 'dianxue', 'zhangfeng', 'quanjin'], fa: ['huodan', 'bingzhui', 'jinren', 'muteng', 'tuqiang'], da: ['huodan2', 'fuzhan', 'jiji', 'huodan4'] };
  const doufa = JSON.parse(readFileSync(at('worlds/jiuding/levels/jieyin.json'), 'utf8')).doufa;
  const has = (tier, id) => (Array.isArray(doufa[tier]) ? doufa[tier].includes(id) : Boolean(doufa[tier]?.[id]));
  for (const [tier, list] of Object.entries(tiers)) for (const id of list) assert.ok(has(tier, id) && kit.jieyinSets.full.some((m) => m.id === id), `${tier} ${id}: 手势斗法's, and in the ladder's set`);
});

/* ── 守灶台 (2026-10-22, Hanli: 「就是在第一次收租那里, 马小宝推倒小满后. 加一个塔防类的」 · 「可以马小宝, 马三两个boss从中路冲下来,
   带一堆家丁等」): 第一回's 收租, 小满's daydream on the floor — the 灶台 and its three bowls for the wall, two 大妖 at once. ── */

const bosses = [story.boss].flat();

test('守灶台 is data: 第一回\'s story level — the 灶台 for the wall (stars = the bowls kept), people not beasts, both words', () => {
  assert.deepEqual([story.story, story.hui, story.kit], ['00-zaotai', 'h01', 'sadoushou']);
  assert.ok(both(story.title) && story.lead.every(both) && story.lead.at(-1).big);
  assert.ok(story.pieces?.n === 3 && both(story.pieces.name), 'three bowls');
  assert.equal(story.par, null, 'no clock on the stars: the bowls kept are the stars');
  for (const [hp, n] of [[90, 3], [61, 3], [60, 2], [31, 2], [30, 1], [1, 1]]) assert.equal(stars(story, hp, 999), n, `${hp} of 90: ${n} bowls`);
  for (const L of ['zh', 'en']) for (const k of ['horde', 'wall', 'won', 'lost']) assert.ok(story.words[L][k], `${L} ${k}`);
  assert.equal(story.face, false, 'no 银月 yet (第一回): no face in a bubble');
  for (const [b, k] of Object.entries(kit.beasts)) if (k.person) assert.ok(!creatures.some((c) => c.id === b) && k.art === 'sadoushou', `${b}: the book's people, the kit's own art`);
  for (const w of story.waves) for (const [b] of w.beasts) assert.ok(kit.beasts[b].person, b);
  const belt = beltOf(story);
  assert.ok(belt.filter((it) => it.kind === 'card').every((it) => it.icon), 'every card a picture');
  for (const ln of story.belt.lines) for (const c of [ln.wall, ...(ln.cards ?? [])].filter(Boolean)) assert.ok(both(c.name) && c.icon, JSON.stringify(c));
  const red = story.belt.lines.flatMap((ln) => ln.cards ?? []).filter((c) => c.n < 0);
  assert.deepEqual(red.map((c) => c.name.zh), ['租', '父债子偿'], 'two red cards, few');
  assert.ok(story.belt.lines.some((ln) => ln.col === 'L' && ln.wall?.gives === 'tier'), '戴九履一 lifts the squad a tier, on the left');
  assert.ok(belt.some((it) => it.col === 'R' && it.gold && it.cap === 60), '家里的碗 behind 沈家的门, on the right');
});

test('守灶台: 马小宝 and 马三 come down the MIDDLE together, each with a crowd of 家丁, each charging its own way (a roll · a slam)', () => {
  assert.deepEqual(bosses.map((b) => b.beast), ['maxiaobao', 'masan']);
  assert.deepEqual(bosses.map((b) => b.charge.kind), ['roll', 'slam']);
  for (const b of bosses) {
    assert.ok(Math.abs(b.at) + b.half <= COLS.M[1] + 0.05, `${b.beast} walks down the middle`);
    assert.ok(b.crowd.beasts.every(([x, n]) => kit.beasts[x].person && n >= 100), `${b.beast} brings a crowd`);
    assert.ok(both(b.warnSay) && b.charge.warn >= 1.5, `${b.beast}: its warning shown long enough`);
  }
  const g = newGame(kit, { ...story, waves: [], belt: { ...story.belt, lines: [] } }, { seed: 'zt' });
  g.squad = 260; // a squad grown as a player's would by then (the belt is off here)
  let together = false, warns = [], won = null;
  for (let t = 0; t < 200 && !won; t += 1 / 30) {
    const c = charging(g);
    aim(g, c ? colMid(c.col === 'L' ? 'R' : 'L') : colMid('M')); // off each charge's column, else at them
    step(g, 1 / 30);
    if (bossesUp(g).filter((b) => b.z < TOP).length === 2) together = true;
    assert.ok(g.bosses.filter((b) => b.mode === 'warn' || b.mode === 'rush').length <= 1, 'one charge at a time');
    for (const e of g.events) { if (e.t === 'charge_warn') warns.push(e.boss); if (e.t === 'end') won = e; }
    g.events.length = 0;
  }
  assert.ok(together, 'both on the road at once');
  assert.ok(warns.includes(0) && warns.includes(1), 'each charges');
  assert.ok(won?.won && g.bosses.every((b) => b.hp <= 0), 'won only with both down');
  // one down, the other still up: not won
  const h = newGame(kit, { ...story, waves: [], belt: { ...story.belt, lines: [] } }, { seed: 'zt' });
  for (let i = 0; i < 120; i += 1) { aim(h, colMid('L')); step(h, 1 / 30); }
  h.bosses[0].hp = 0; step(h, 1 / 30);
  assert.equal(h.phase, 'boss', 'one down is not the win');
  assert.ok(h.events.some((e) => e.t === 'bossdown' && e.boss === 0));
});

test('守灶台: a 桂花糕 taken while 马小宝 walks stops him to eat it; 结印 strikes the nearer 大妖', () => {
  const g = newGame(kit, { ...story, waves: [], belt: { ...story.belt, lines: [] } }, { seed: 'zt' });
  for (let i = 0; i < 150; i += 1) { aim(g, colMid('L')); step(g, 1 / 30); }
  const xb = g.bosses[0];
  assert.equal(xb.mode, 'walk');
  g.belt.push({ id: 999, kind: 'card', col: 'L', z: 0.05, n: 1, step: 1, cap: 10, gone: false, icon: 'icon-guihuagao', feeds: 'maxiaobao', stall: 2 });
  g.events.length = 0;
  step(g, 1 / 30);
  assert.ok(g.events.some((e) => e.t === 'eat' && e.boss === 0) && xb.mode === 'eat', 'he stops to eat');
  const z = xb.z;
  for (let i = 0; i < 30; i += 1) step(g, 1 / 30);
  assert.equal(xb.z, z, 'standing while he eats');
  for (let i = 0; i < 45; i += 1) step(g, 1 / 30);
  assert.notEqual(xb.mode, 'eat', 'then on again');
  const near = g.bosses.reduce((a, b) => (b.z < a.z ? b : a));
  assert.equal(beastFor(g, 'L'), near, '结印: the nearer of the two');
});

test('结印\'s move sets are data (Hanli 10-22, 「可以」): a level casts ONE of its set (2026-12-10) — the ladder the full thirteen, a story level the simple set; 守灶台 飞剑', () => {
  assert.deepEqual(kit.jieyinSets.simple.map((m) => [m.id, Boolean(m.from)]), [['feijian', false], ['huodan', true], ['bingzhui', true], ['jinren', true], ['tuqiang', true], ['huodan2', true], ['huodan4', true]]);
  assert.deepEqual(kit.jieyinUnit, { simple: 4, full: 3 }, 'one power (a 飞剑): 4 s of the squad in the story, 3 on the ladder');
  assert.equal(kit.jieyinSets.full.length, 13);
  for (const l of ladder) assert.deepEqual(movesOf(kit, l).map((m) => m.id), [l.cast], `${l.id}: its cast, of the full set`);
  for (const l of kit.levels.filter((x) => x.story && x.cast)) assert.ok(movesOf(kit, l).length === 1 && movesOf(kit, l).every((m) => kit.jieyinSets.simple.includes(m)), `${l.id}: its cast, of the simple set`);
  assert.deepEqual(movesOf(kit, { story: 'x', jieyin: {} }), [], 'a story level that names no cast: none');
  assert.deepEqual(movesOf(kit, { jieyin: {} }).map((m) => m.id), [kit.jieyinCast], 'a board off the story that names none: the kit\'s own');
  assert.deepEqual(movesOf(kit, story).map((m) => m.id), ['feijian']);
  for (const l of kit.levels) assert.equal(l.jieyin.moves, undefined, `${l.id}: no inline moves — the set names them`);
});

test('守灶台 is the game\'s first 结印 (Hanli 10-22: 「1-6 都是好主意…关键是能留住玩家」): one simple seal, 剑诀 → 飞剑, open before 古六; its first cast played big', async () => {
  const c = story.jieyin;
  assert.deepEqual(movesOf(kit, story).map((m) => [m.id, m.from]), [['feijian', null]], 'only the one-seal move, the simple set\'s 飞剑');
  assert.ok(both(c.first) && both(c.firstCast) && both(c.say));
  assert.equal(c.when, 'waves', 'offered from the waves: time to learn the seal before the end (Hanli 10-22: 「还没结成功就完成了」)');
  const box = { ownerDocument: { defaultView: {} } };
  const game = { jieyinState: () => ({ on: true, ready: true }), jieyin: () => true, fizzle() {}, paused: () => false, picking: () => false, say() {} };
  for (const marks of [[], ['qiajue-tight']]) {
    let got = null;
    await offerJieyin(withMoves(story), box, { allowed: true, lang: 'zh', game, marks, load: async () => ({ offerSeals: async (o) => { got = o; return { close() {} }; } }) });
    assert.deepEqual(got.moves.map((m) => m.id), ['feijian'], `marks ${marks}: 剑诀's 飞剑 alone`);
    assert.equal(got.first, c.first, 'the first-time bubble: 比个剑诀');
  }
  // each ladder level its own one cast (2026-12-10)
  assert.ok(ladder.every((l) => movesOf(kit, l).length === 1), 'the ladder: one cast a level');
  // a cast strikes a 大妖 on the road
  const g = newGame(kit, { ...story, waves: [], belt: { ...story.belt, lines: [] } }, { seed: 'zt-cast' });
  for (let i = 0; i < 150; i += 1) { aim(g, colMid('L')); step(g, 1 / 30); }
  g.spellCool = 0; g.events.length = 0;
  assert.equal(castJieyin(g, 'feijian', 'middle'), true);
  assert.equal(g.events.find((e) => e.t === 'spell')?.on, 'boss');
});

// The very first board gates the way on (the realm pass, stage two, 2026-12-10: a story board holds a first-timer at about 8–10 of 10; was
// 28–35 of 40 from Hanli 10-22's 「难度可以稍微提高一点」, which left the lock seeds at 5/10): 大妖 720 · 880, a charge knocks 28%.
test('守灶台 is gentle but not free (第一回): a first-time human wins 33–38 of 40, stars spread; a sloppy one no more; never needs a cast; the lazy lose', () => {
  const human = seeds.map((s) => sim(kit, story, humanBot(s), { seed: s }));
  const w = human.filter((r) => r.won).length;
  assert.ok(w >= 33 && w <= 38, `a first-timer wins ${w}/40`);
  assert.ok(human.some((r) => r.won && r.stars < 3), 'stars spread');
  assert.ok(human.every((r) => r.casts === 0));
  const sloppy = seeds.map((s) => sim(kit, story, humanBot(s, SLOPPY), { seed: s })).filter((r) => r.won).length;
  assert.ok(sloppy <= w, `sloppy ${sloppy} vs ${w}`);
  for (const s of ['sim', 'a', 'b']) assert.ok(sim(kit, story, BOTS.good, { seed: s }).won, s);
  for (const b of ['bad', 'greedy', 'idle']) assert.ok(!sim(kit, story, BOTS[b]).won, b);
  const cast = seeds.slice(0, 10).map((s) => sim(kit, story, humanBot(s), { seed: s, casts: true }));
  assert.ok(cast.filter((r) => r.won).length >= human.slice(0, 10).filter((r) => r.won).length, '结印 helps, never hurts');
});

// 结印 needs time to be learned (Hanli 10-22: 「结印出现到结束游戏有点块, 还没结成功就完成了」): a first-timer taps, allows
// the camera, reads the frame and makes 剑诀 — seconds of it. Offered from the waves, the dock is up early and long; a
// player whose seal takes 6–10 s after each rest still lands one, every seed.
test('守灶台 gives the seal its time: offered within 10 s, ≥ 15 s of dock before the level can end; a slow sealer (6–10 s) lands a cast every seed', () => {
  const dock = (seed, sealSec) => {
    const lv = withMoves(story), g = newGame(kit, lv, { seed }), bot = humanBot(seed);
    let first = null, on = 0, since = null, ended = null;
    while (g.t < 400 && !ended) {
      aim(g, bot(g), true);
      const st = jieyinState(g);
      if (st.on) { on += 1 / 30; first ??= g.t; }
      if (st.ready) { since ??= g.t; if (g.t - since >= sealSec) { castJieyin(g, null, bossesUp(g).length ? 'middle' : null); since = null; } } else since = null;
      step(g, 1 / 30);
      for (const e of g.events) if (e.t === 'end') ended = e;
      g.events.length = 0;
    }
    return { first, on, casts: g.casts, won: Boolean(ended?.won) };
  };
  for (const sealSec of [6, 10]) {
    const runs = seeds.map((s) => dock(s, sealSec));
    for (const [i, r] of runs.entries()) {
      assert.ok(r.first != null && r.first <= 10, `${seeds[i]}: offered at ${r.first?.toFixed(1)} s`);
      assert.ok(r.on >= 15, `${seeds[i]}: ${r.on.toFixed(1)} s of dock`);
      assert.ok(r.casts >= 1, `${seeds[i]}: a ${sealSec} s seal lands`);
    }
  }
});

test('the bundle is current, loads the one shared Phaser, and every picture and word it needs is there', () => {
  const src = JSON.parse(readFileSync(at('scripts/games/sadoushou/source.json'), 'utf8')).source;
  assert.equal(src, sourceHash(new URL('../tools/sadoushou/', import.meta.url).pathname), 'rebuild: cd tools/sadoushou && npm ci && npm run build');
  const bundle = readFileSync(at('scripts/games/sadoushou/sadoushou.min.mjs'), 'utf8');
  assert.match(bundle, /from\s*"\.\.\/\.\.\/vendor\/phaser\.min\.mjs"/);
  assert.match(bundle, /from\s*"\.\/core\.js"/);
  assert.ok(!/Phaser v3\.\d+/.test(bundle) && bundle.length < 120_000, 'Phaser is not bundled in');
  for (const f of ['units.webp', 'units.json', 'tex-road.webp', 'tex-side.webp']) assert.ok(existsSync(at(`scripts/games/sadou/art/${f}`)), f);
  for (const f of ['wall.webp', 'xiaoman-cast.webp']) assert.ok(existsSync(at(`scripts/games/shouqiang/art/${f}`)), f);
  for (const f of ['yinyue.webp', 'yinyue.json']) assert.ok(existsSync(at(`scripts/games/shoulu/art/${f}`)), f);
  for (const l of ladder) assert.ok(existsSync(at(`worlds/jiuding/art/backdrop/${l.sky ?? 'cloudy-day'}.webp`)), l.id);
  // a level's own ground and pictures (守灶台: its 灶台, the hut floor and far wall, the cards' and walls' icons, the bowl breaking)
  const own = (f) => existsSync(at(`scripts/games/sadoushou/art/${f}.webp`));
  for (const l of kit.levels) {
    for (const f of Object.values(l.art ?? {}).filter(Boolean)) assert.ok(own(f), `${l.id}: ${f}`);
    for (const ln of l.belt.lines) for (const f of [ln.wall?.icon, ...(ln.cards ?? []).map((c) => c.icon)].filter(Boolean)) assert.ok(own(f), `${l.id}: ${f}`);
    if (l.pieces) assert.ok(own(l.pieces.icon) && own('bowl-break'), `${l.id}: its pieces`);
  }
  for (const [b, k] of Object.entries(kit.beasts)) {
    if (b.startsWith('_')) continue;
    const dir = { sadou: 'sadou', sadoushou: 'sadoushou' }[k.art] ?? 'shouqiang';
    for (const f of new Set([...k.frames, k.hit, ...Object.values(k.pose ?? {})])) assert.ok(existsSync(at(`scripts/games/${dir}/art/${b}-${f}.webp`)), `${b}-${f}`);
    if (k.twinArt) for (const f of k.frames) assert.ok(existsSync(at(`scripts/games/${dir}/art/${k.twinArt}-${f}.webp`)), `${k.twinArt}-${f}`); // 双龙 stood: its twin
  }
  const chars = readFileSync(at('scripts/games/sadoushou/font/chars.txt'), 'utf8');
  const play = ['play.js', 'hud.js'].map((f) => readFileSync(at(`tools/sadoushou/src/${f}`), 'utf8')).join('');
  const words = JSON.stringify([kit.levels.map((l) => [l.title, l.lead, l.moments, l.tiers, l.words, l.belt, l.boss, l.pieces]), kit.beasts, kit.fx, kit.wuxing, meta]) + play;
  for (const ch of words.match(/[　-鿿＀-￯]/g)) assert.ok(chars.includes(ch), `font lacks ${ch}`);
  assert.ok(TOP === 100 && COLS.M[0] < 0 && COLS.M[1] > 0);
});

test('the ready card\'s moment (jieyinState `soon`, Hanli 10-28): every wave out, the 大妖 next; not once it is on the road', () => {
  const kit = JSON.parse(readFileSync(new URL('../worlds/jiuding/levels/sadoushou.json', import.meta.url), 'utf8'));
  const l = kit.levels.find((x) => x.boss && (jieyinOf(kit, x)?.when ?? 'boss') === 'boss' && jieyinOf(kit, x));
  if (!l) return;
  const g = newGame(kit, l, { seed: 'soon' });
  assert.equal(jieyinState(g).soon, false, 'the first waves still to come');
  for (const w of g.waves) w.on = true;
  assert.equal(jieyinState(g).soon, true, 'every wave out: the 大妖 next');
  g.phase = 'boss';
  assert.equal(jieyinState(g).soon, false, 'the 大妖 out: the box, not the card');
});

/* ── 兽潮 nights since 2026-11-10 (Hanli at 第20潮, a squad of 1002 against a wave of 81: 「后面太简单, 一直打野猪, 没有其他
   妖. 两边的卡有点单调, 可以加一些变化吗? 比如打一个卡后攻击变火弹之类的」 → 「可以，按这个做」): side cards with powers,
   one attack form at a time, a ceiling on the squad, beasts with roles. Each is the engine's, seeded and headless. ── */

const roles = Object.fromEntries(Object.entries(kit.beasts).filter(([, b]) => b?.walker).map(([k, b]) => [k, b.walker]));
const night = (over = {}) => ({ ...level, waves: [], belt: { ...level.belt, lines: [] }, boss: null, roles, fx: kit.fx, cap: 300, ...over });
/** A game standing still on a night with these waves already on the road (each a group at `front`). */
function onRoad(lv, groups, seed = 'fx') {
  const g = newGame(kit, { ...lv, waves: [{ t: 999, beasts: [['yezhu', 1]], speed: 1 }] }, { seed });
  for (const [i, gr] of groups.entries()) {
    const units = gr.beasts.map(([b, n]) => ({ b, n, p: g.beasts[b].power }));
    const w = { id: 100 + i, i: 50 + i, span: [...(gr.span ?? COLS.M)], units, hp: units.reduce((s, u) => s + u.n * u.p, 0), front: gr.front, speed: gr.speed ?? 0.001, role: gr.role ?? null, depth: 4, n0: units.reduce((s, u) => s + u.n, 0) };
    w.armor = units.some((u) => g.beasts[u.b].armor); w.burst = units.some((u) => g.beasts[u.b].burst);
    if (w.role === 'drift') Object.assign(w, { cx: 0, half: 0.34, to: 0, driftT: 1 });
    if (w.role === 'spit') Object.assign(w, { stand: g.beasts[units[0].b].spit.stand, held: 0, spitT: 1 });
    g.live.push(w);
  }
  return g;
}
const take = (g, id, n = kit.fx[id].card.n) => { g.belt.push({ id: 900 + g.belt.length, kind: 'card', col: 'L', z: 0.01, n, step: 1, cap: 99, fx: id, gone: false }); aim(g, colMid('L')); step(g, 1 / 30); };
const shoot = (g, sec, x = colMid('M')) => { for (let t = 0; t < sec; t += 1 / 30) { aim(g, x); step(g, 1 / 30); } return g; };

test('powers are data: seven, each named in both languages with a hint of at most 20 字, a card to start from; four are attack forms', () => {
  const ids = Object.keys(kit.fx).filter((k) => !k.startsWith('_'));
  assert.deepEqual(ids.sort(), ['bing', 'chuan', 'fen', 'huan', 'huo', 'lei', 'lian']);
  assert.deepEqual(ids.filter((k) => kit.fx[k].form).sort(), [...FORMS].sort());
  assert.deepEqual(['huo', 'lian', 'fen', 'chuan', 'bing', 'lei', 'huan'].map((k) => kit.fx[k].name.zh), ['火弹', '连珠', '分兵', '穿云', '冰符', '雷符', '换命卡']);
  for (const k of ids) {
    const f = kit.fx[k];
    assert.ok(both(f.name) && both(f.short) && both(f.hint) && [...f.hint.zh].length <= 20, k);
    assert.ok(f.card && f.card.step !== 0 && (f.card.cap - f.card.n) * Math.sign(f.card.step) > 0, `${k}: a card that charges toward its cap`);
  }
  for (const [b, w] of Object.entries(roles)) assert.ok(both(w.hint) && [...w.hint.zh].length <= 20, `${b}'s hint`);
});

test('火弹: shots burst — the group hit takes more than a plain shot does, and a group beside it is hurt too', () => {
  const lv = night();
  const two = () => onRoad(lv, [{ beasts: [['yezhu', 400]], front: 40 }, { beasts: [['yezhu', 400]], front: 46, span: [-0.3, 0.3] }]);
  const plain = shoot(two(), 3), fire = two();
  take(fire, 'huo', 9);
  assert.equal(fire.form.id, 'huo');
  shoot(fire, 3);
  const lostPlain = 800 - plain.live.reduce((s, w) => s + waveCount(w), 0), lostFire = 800 - fire.live.reduce((s, w) => s + waveCount(w), 0);
  assert.ok(lostFire > lostPlain * 1.4, `fire ${lostFire} vs plain ${lostPlain}`);
  assert.ok(waveCount(fire.live[1]) < 400 && waveCount(plain.live[1]) === 400, 'the group behind: hurt by the burst only');
});

test('连珠 doubles the shots; 分兵 fires up all three columns; a form runs out on its clock', () => {
  const lv = night();
  const thrown = (form) => { const g = onRoad(lv, []); if (form) take(g, form, 6); g.stats.thrown = 0; shoot(g, 2, colMid('L')); return g; };
  const plain = thrown(null), rapid = thrown('lian');
  assert.ok(Math.abs(rapid.stats.thrown / plain.stats.thrown - 2) < 0.15, `${rapid.stats.thrown} vs ${plain.stats.thrown}`);
  const split = onRoad(lv, []);
  take(split, 'fen', 4);
  shoot(split, 0.5, colMid('L'));
  assert.deepEqual(new Set(split.shots.map((s) => colOf(s.x))), new Set(['L', 'M', 'R']));
  shoot(split, 4, colMid('L'));
  assert.equal(split.form, null, 'four seconds on, it is gone');
  assert.ok(split.shots.every((s) => colOf(s.x) === 'L' || s.z > 5), 'back to the one column');
});

test('穿云: a shot goes through a group and on to the one behind it, and through 合窳\'s armour', () => {
  const lv = night();
  const g = onRoad(lv, [{ beasts: [['yezhu', 300]], front: 30 }, { beasts: [['yezhu', 300]], front: 60 }]);
  take(g, 'chuan', 9);
  shoot(g, 2);
  assert.ok(waveCount(g.live[1]) < 300, 'the group behind is hit');
  const armour = (form) => { const a = onRoad(lv, [{ beasts: [['heyu', 80]], front: 50 }]); if (form) take(a, form, 9); a.events.length = 0; shoot(a, 2); return 400 - a.live[0].hp; };
  const plain = armour(null), pierce = armour('chuan'), fire = armour('huo');
  assert.ok(pierce > plain * 2.5 && fire > plain * 2.5, `plain ${plain.toFixed(0)} · pierce ${pierce.toFixed(0)} · fire ${fire.toFixed(0)}`);
});

test('one attack form at a time: a new one replaces the one on (the event says which); 冰符 and 雷符 replace nothing', () => {
  const g = onRoad(night(), [{ beasts: [['yezhu', 300]], front: 60 }]);
  take(g, 'huo', 8);
  assert.equal(g.form.id, 'huo');
  g.events.length = 0;
  take(g, 'lian', 5);
  const e = g.events.find((x) => x.t === 'form');
  assert.deepEqual([g.form.id, e.form, e.was], ['lian', 'lian', 'huo']);
  take(g, 'bing', 3);
  take(g, 'lei', 1);
  assert.equal(g.form.id, 'lian', 'the instant powers leave the form on');
  assert.ok(g.slowT > 2);
});

test('冰符 slows every beast on the road for its seconds; 雷符 strikes the front ranks of every group', () => {
  const lv = night();
  const walk = (frost) => { const g = onRoad(lv, [{ beasts: [['yezhu', 50]], front: 80, speed: 5 }]); if (frost) take(g, 'bing', 3); aim(g, colMid('L'), false); for (let i = 0; i < 30; i += 1) step(g, 1 / 30); return 80 - g.live[0].front; };
  const free = walk(false), slow = walk(true);
  assert.ok(Math.abs(slow / free - kit.fx.bing.slow) < 0.05, `${slow.toFixed(2)} vs ${free.toFixed(2)}`);
  const g = onRoad(lv, [{ beasts: [['zheng', 30], ['yezhu', 200]], front: 40 }, { beasts: [['qiuyu', 100]], front: 70 }]);
  const per = perRank(COLS.M, lv);
  take(g, 'lei', 2);
  assert.equal(waveCount(g.live[0]), 230 - 2 * per, 'two ranks of the front kind gone');
  assert.equal(waveCount(g.live[1]), 100 - 2 * per);
  assert.ok(g.events.some((e) => e.t === 'lei' && e.hits.length === 2));
});

test('换命: a share of the squad given up for a tier — the attack rises past what was lost; at the top tier, a boost', () => {
  const g = onRoad(night(), []);
  g.squad = 100;
  const before = dpsOf(g);
  take(g, 'huan', -20);
  assert.deepEqual([g.squad, g.tier], [80, 1]);
  assert.ok(dpsOf(g) > before, `${dpsOf(g)} > ${before}`);
  g.tier = g.level.tiers.length - 1;
  take(g, 'huan', -20);
  assert.ok(g.boost > 1 && g.squad === 64);
  // shot, its cost comes down a step a hit
  const s = onRoad(night({ belt: { ...level.belt, lines: [{ col: 'L', from: 50, every: 999, cards: [{ fx: 'huan', ...kit.fx.huan.card }] }] } }), []);
  const card = s.belt[0];
  shoot(s, 1.5, colMid('L'));
  assert.ok(card.n > kit.fx.huan.card.n && card.n <= kit.fx.huan.card.cap, `${card.n}`);
});

test('the squad\'s ceiling: a + card past `cap` pays nothing, a gold one fills it only to the cap; no cap, no ceiling', () => {
  const g = onRoad(night({ cap: 50 }), []);
  g.squad = 45;
  g.belt.push({ id: 1, kind: 'card', col: 'L', z: 0.01, n: 10, step: 1, cap: 99, gone: false });
  aim(g, colMid('L')); step(g, 1 / 30);
  assert.equal(g.squad, 50);
  g.belt.push({ id: 2, kind: 'card', col: 'L', z: 0.01, n: 60, step: 2, cap: 60, gold: true, gone: false });
  step(g, 1 / 30);
  assert.equal(g.squad, 50);
  g.belt.push({ id: 3, kind: 'card', col: 'L', z: 0.01, n: -5, step: 1, cap: 10, gone: false });
  step(g, 1 / 30);
  assert.equal(g.squad, 45, 'a red one still costs');
  const free = newGame(kit, quiet(level, [{ col: 'L', from: 1, every: 999, cards: [{ n: 9, cap: 10 }] }]), { seed: 't' });
  free.squad = 5000; run(free, 1, colMid('L'));
  assert.ok(free.squad > 5000, 'the ladder has no ceiling');
});

test('beast roles: 鬿雀\'s flock changes column; 犰狳 stand and spit until killed; 合窳 armoured; 蠪侄 burst near the wall', () => {
  const lv = night();
  // a wave that brings them splits: the flyers and the spitters walk as their own groups
  const mixed = newGame(kit, { ...lv, waves: [{ t: 0, beasts: [['qiuyu', 20], ['qique', 30], ['yezhu', 40]], speed: 5 }] }, { seed: 'roles' });
  step(mixed, 1 / 30);
  assert.deepEqual(mixed.live.map((w) => w.role).sort(), ['drift', 'spit', null].sort());
  assert.equal(mixed.waves[0].done, false);
  // 鬿雀: a flock that leaves the middle
  const cols = new Set();
  for (let t = 0; t < 14; t += 1 / 30) { aim(mixed, colMid('L'), false); step(mixed, 1 / 30); for (const w of mixed.live) if (w.role === 'drift') cols.add(colOf((w.span[0] + w.span[1]) / 2)); }
  assert.ok(cols.size >= 2, `the flock flew over ${[...cols]}`);
  // 犰狳: walks to its place and stops there, spitting the squad down while it lives
  const sp = onRoad(lv, [{ beasts: [['qiuyu', 30]], front: 60, speed: 5, role: 'spit' }]);
  sp.squad = 200;
  aim(sp, colMid('L'), false);
  for (let i = 0; i < 30 * 8; i += 1) step(sp, 1 / 30);
  assert.equal(sp.live[0].front, kit.beasts.qiuyu.walker.spit.stand, 'it stands');
  assert.ok(sp.squad < 200 && sp.stats.spat > 0, `${sp.squad}`);
  const killed = onRoad(lv, [{ beasts: [['qiuyu', 30]], front: 60, speed: 5, role: 'spit' }]);
  killed.squad = 200;
  shoot(killed, 8);
  assert.equal(killed.stats.spat, 0, 'shot before it spat: no soldier lost');
  // 合窳: a plain shot does `armor` of its harm
  const a = onRoad(lv, [{ beasts: [['heyu', 40]], front: 50 }]), y = onRoad(lv, [{ beasts: [['zheng', 67]], front: 50 }]);
  shoot(a, 2); shoot(y, 2);
  assert.ok(Math.abs((200 - a.live[0].hp) / (201 - y.live[0].hp) - kit.beasts.heyu.walker.armor) < 0.05);
  // 蠪侄: killed far off, nothing; killed near the wall, soldiers go with them
  const far = onRoad(lv, [{ beasts: [['longzhi', 40]], front: 60 }]), near = onRoad(lv, [{ beasts: [['longzhi', 40]], front: 8 }]);
  far.squad = near.squad = 200;
  shoot(far, 3); shoot(near, 3);
  assert.equal(far.stats.burst, 0);
  assert.ok(near.stats.burst > 0 && near.events.length >= 0, `${near.stats.burst}`);
});

test('roles and powers stay off the ladder and 守灶台: their rows name none, so they play as before', () => {
  // the story's own boards from 古四 on carry power cards by realm phase (tests/td-story-climb.test.mjs): not these
  for (const l of [...ladder, story]) {
    assert.ok(!l.roles && !l.fx && l.cap == null, l.id);
    assert.ok(l.belt.lines.every((ln) => (ln.cards ?? []).every((c) => !c.fx)), `${l.id}: no power cards`);
  }
});
