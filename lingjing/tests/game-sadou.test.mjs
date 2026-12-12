// 撒豆冲关 (the crowd run) — the level file is sound (the series' nineteen levels climbing by realm, 夜山道 → 漳水, each bringing
// something new — phase 2's book gates, weak moments, the hold boss, rescue and 相克 among them; 卷一 beasts only, each level's beasts at or below its realm, a boss at the end, a 60–90 s run, words in both languages), the engine's arithmetic holds (gates, flipping
// gates, beans, hazards, falling rocks, lane hordes, the clash, the boss's slams), the balance holds on EVERY level (a bot
// taking the good gates wins, one taking the bad gates loses, one that never steers loses, a first-time human wins most
// runs and fewer as the ladder climbs), and what Phaser draws exists: the bundle is current, Phaser is the one shared
// vendored build, every picture it asks for is there, the font covers every word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BOTS, humanBot, applyOp, crowdHalf, gatesAt, hordeCount, hordeLeft, leaderOf, newGame, overlap, safeX, sim, slamZones, stars, steer, step } from '../scripts/games/sadou/core.js';
import { levelAsked, meta } from '../scripts/games/sadou.js';
import { creatureRow, withRoots } from '../scripts/games/kit/roots.js';
import { ELEMENTS } from '../scripts/wuxing.js';
import { sourceHash } from '../tools/sadou/hash.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const creatures = JSON.parse(readFileSync(at('worlds/jiuding/creatures.json'), 'utf8')).creatures;
// stamped as the shell stamps it (sadou.js): each beast's 五行 root, for the 相克 rung
const kit = withRoots(JSON.parse(readFileSync(at('worlds/jiuding/levels/sadou.json'), 'utf8')), creatures);
const level = kit.levels[0];
const reg = JSON.parse(readFileSync(at('worlds/jiuding/games.json'), 'utf8'));
const table = JSON.parse(readFileSync(at('worlds/jiuding/levels.json'), 'utf8')).levels;
const both = (o) => Boolean(o?.zh && o?.en);

test('registered: meta, the 游戏厅 row (塔防, featured), the level asked for', () => {
  assert.equal(meta.id, 'sadou');
  assert.ok(both(meta.name) && both(meta.how));
  const row = reg.games.find((g) => g.id === 'sadou');
  assert.ok(row, 'games.json row');
  assert.equal(row.mechanic, '塔防');
  assert.ok(reg.groups.some((g) => g.id === row.group));
  assert.equal(levelAsked(kit, {}, '?dev=1&game=sadou'), level);
  assert.equal(levelAsked(kit, { lv: 'shandao-ye' }, ''), level);
  assert.equal(levelAsked(kit, {}, '?lv=1'), level);
  assert.equal(levelAsked(kit, {}, '?lv=99'), level, 'an unknown level falls back to the first');
  kit.levels.forEach((l, i) => {
    assert.equal(levelAsked(kit, { lv: l.id }, ''), l, l.id);
    assert.equal(levelAsked(kit, {}, `?lv=${i + 1}`), l, `?lv=${i + 1}`);
  });
});

test('the series\' ladder (the 撒豆 rebuild, 2026-12-11): the kit is games.json series.sadou in order, own ids, places and titles, each level brings something new, and 下一关 names the next', () => {
  // 撒豆冲关 is met off the story only (拾遗, 奇遇, 秘境, the boards), dealt by his realm (rules/series.mjs levelFor); the kit file
  // holds the series' levels in its order, so 下一关 (the next in the file) climbs the ladder
  const ladder = reg.series.sadou.levels;
  assert.deepEqual(kit.levels.map((l) => l.id), ladder.map((l) => l.id));
  assert.equal(new Set(kit.levels.map((l) => l.title.zh)).size, kit.levels.length);
  // each level's realm is its grade (tools/series-grade.mjs, from its load); the ladder climbs 零 → 筑基·大
  const realm = (l) => table.find((r) => r.id === `sadou.${l.id}`)?.realm;
  assert.deepEqual(kit.levels.map(realm), ladder.map((l) => l.grade));
  assert.deepEqual([...new Set(ladder.map((l) => l.grade))], ['qi-zero', 'qi-xiao', 'qi-zhong', 'qi-da', 'foundation-xiao', 'foundation-zhong', 'foundation-da']);
  for (let i = 1; i < ladder.length; i += 1) assert.ok(ladder[i].score > ladder[i - 1].score, `${ladder[i].id} is no heavier than ${ladder[i - 1].id}`);
  // what each level is the first to bring (in data): a beast, a boss, a flipping gate, falling rocks, a lane horde, a 头目 —
  // and phase 2's (2026-12-12): 丹门 (dan), 门闩墙 (wall), 五行门 (el), 夯实门 (tier), a boss's weak moment (蠪侄's true
  // head, 合窳's cry), 冰夷双龙 stood (hold), soldiers struck free of 鬿雀 (rescue), 相克 (ke)
  const brings = (l) => new Set([
    ...l.track.filter((t) => t.type === 'wall').map(() => 'wall'),
    ...l.track.filter((t) => t.type === 'gates').flatMap((t) => t.gates.filter(Boolean).flatMap((g) => ['dan', 'tier', 'el'].filter((k) => g[k] != null))),
    ...(l.boss.weak ? [`weak:${l.boss.weak.kind}`] : []), ...(l.boss.hold ? ['hold'] : []), ...(l.rescue ? ['rescue'] : []), ...(l.ke ? ['ke'] : []),
    ...l.track.filter((t) => t.type === 'gates' && t.flip).map(() => 'flip'),
    ...l.track.filter((t) => t.type === 'rocks').map(() => 'rocks'),
    ...l.track.filter((t) => t.type === 'horde' && t.span).map(() => 'lane'),
    ...l.track.filter((t) => t.type === 'horde' && t.leader).map(() => 'leader'),
    ...l.track.filter((t) => t.type === 'horde').flatMap((t) => t.beasts.map(([b]) => b)),
    `boss:${l.boss.beast}`,
  ]);
  const seen = new Set();
  const news = kit.levels.map((l) => { const n = [...brings(l)].filter((k) => !seen.has(k)).sort(); brings(l).forEach((k) => seen.add(k)); return n; });
  assert.deepEqual(news, [
    ['boss:longzhi', 'yezhu'],
    ['flip'],
    ['weak:head'],
    ['chihu', 'leader', 'mihou'],
    ['xiong'],
    ['fushe'],
    ['dan'],
    ['qiuyu'],
    ['boss:heyu', 'chai', 'dangkang', 'lane', 'lang'],
    ['wall'],
    ['cangying', 'rocks'],
    ['el'],
    ['bibi', 'jingjing', 'qique', 'yuanhu'],
    ['weak:cry'],
    ['tier'],
    ['linghu', 'renyu', 'tianma'],
    ['boss:shuanglong', 'hold'],
    ['rescue'],
    ['ke'],
  ]);
  // and says it: one `new` a level past the first, never repeated, its beast one its waves send
  const things = kit.levels.slice(1).map((l) => l.new?.thing);
  assert.ok(things.every(Boolean) && new Set(things).size === things.length, `${things}`);
  for (const l of kit.levels.slice(1)) {
    assert.ok(both(l.new), l.id);
    if (l.new.beast) assert.ok(l.track.some((t) => t.type === 'horde' && t.beasts.some(([b]) => b === l.new.beast)), `${l.id}: ${l.new.beast}`);
  }
  // no 狰 on the ladder (tamed at wm-yaoyuan, 古四; the series deals into every 回)
  for (const l of kit.levels) assert.ok(!l.track.some((t) => t.type === 'horde' && (t.beasts.some(([b]) => b === 'zheng') || t.leader?.beast === 'zheng')), `${l.id}: a 狰`);
  // a beast met again is stronger (Hanli: 「重逢的妖要变强」): each boss's hp and slams climb with the ladder — a boss stood,
  // not struck down (冰夷双龙), its blows to stand
  for (const b of ['longzhi', 'heyu', 'shuanglong']) {
    const at = kit.levels.filter((l) => l.boss.beast === b), worth = (l) => l.boss.hold ?? l.boss.hp;
    for (let i = 1; i < at.length; i += 1) {
      assert.ok(worth(at[i]) > worth(at[i - 1]), `${b}: hp climbs at ${at[i].id}`);
      assert.ok(at[i].boss.moves.length >= at[i - 1].boss.moves.length, `${b}: no fewer slams at ${at[i].id}`);
    }
  }
  // the shell's 下一关: sadou.js names the following level's id on a win, nothing after the last
  const src = readFileSync(at('scripts/games/sadou.js'), 'utf8');
  assert.match(src, /next: nx\.id/);
  // the road runs no slower as the ladder climbs (how much harder each level plays is the human test below)
  for (let i = 1; i < kit.levels.length; i += 1) assert.ok(kit.levels[i].speed >= kit.levels[i - 1].speed, kit.levels[i].id);
});

for (const level of kit.levels) test(`${level.id}: the level is data — kit, title, a lead-in that ends on a big line, a countdown, stars, moments in both languages`, () => {
  assert.equal(level.kit, 'sadou');
  assert.ok(level.story === null && both(level.title));
  assert.ok(level.lead.length >= 2 && level.lead.every(both));
  assert.ok(level.lead.at(-1).big && level.lead.slice(0, -1).every((l) => !l.big), 'one big banner line, the last');
  if (level === kit.levels[0]) assert.ok(level.lead.at(-1).zh.includes('撒豆成兵'));
  assert.ok((level.difficulty ?? 1) > 0 && (level.difficulty ?? 1) <= 1.5, 'the one knob');
  if (level.tone) assert.ok(/^#[0-9a-f]{6}$/i.test(level.tone.color) && level.tone.alpha > 0 && level.tone.alpha < 0.6);
  assert.ok(level.leadSec >= 3 && level.countdown >= 1, 'it starts by itself after the lead-in — no start tap');
  assert.ok(level.stars[0] > level.stars[1] && level.stars[1] > 0);
  for (const [k, lines] of Object.entries(level.moments)) if (!k.startsWith('_')) assert.ok(lines.length && lines.every(both), k);
  const sec = level.boss.at / level.speed;
  assert.ok(sec >= 55 && sec <= 85, `the run to the boss takes ${sec.toFixed(0)} s`);
  const ats = level.track.map((t) => t.at);
  assert.deepEqual(ats, [...ats].sort((a, b) => a - b), 'the track is in road order');
  assert.ok(ats.at(-1) < level.boss.at);
  for (const it of level.track) {
    assert.ok(['gates', 'beans', 'hazard', 'horde', 'rocks', 'wall'].includes(it.type), it.type);
    if (it.type === 'wall') assert.ok(it.n > 0 && it.cost > 0 && it.cost < 1, '门闩墙: a number to beat, a toll to break it');
    if (it.type === 'gates') {
      assert.equal(it.gates.length, 2);
      for (const g of it.gates.filter(Boolean)) {
        assert.ok(['+', '-', 'x', '/'].includes(g.op) && g.n > 0);
        if (g.dan) assert.equal(g.op, '+', '丹门 adds');
        if (g.tier) assert.equal(g.op, '/', '夯实门 halves to rise');
        if (g.el != null) assert.ok(ELEMENTS.includes(g.el), g.el);
      }
      if (it.flip) assert.ok(it.flip >= 180, 'a flip slow enough to read and steer to');
    }
    if (it.type === 'rocks') assert.ok(it.falls.length && it.gap >= 180 && it.falls.every((x) => Math.abs(x) <= 0.7));
    if (it.type === 'horde' && it.span) assert.ok(it.span[1] - it.span[0] <= 1.2, 'a lane horde leaves a lane open');
  }
  for (const m of level.boss.moves ?? []) assert.ok(['half', 'edges', 'middle'].includes(m), m);
  if (level.boss.weak) assert.ok(['head', 'cry'].includes(level.boss.weak.kind), level.boss.weak.kind);
  if (level.ke) assert.ok(kit.beasts[level.boss.beast].root, '相克: the boss has a root');
  const faces = level.track.filter((t) => t.type === 'gates').flatMap((t) => t.gates.filter(Boolean));
  // a 五行门 road: its doors come in element pairs, all five met (the trap is the door out of turn); a plain pair may close
  // the road (漳水's 相克 rung: the element met at 双龙 is the last 五行 door's); else every kind of gate
  if (faces.some((g) => g.el != null)) {
    for (const t of level.track.filter((x) => x.type === 'gates')) assert.ok(t.gates.every((g) => g?.el != null) || t.gates.every((g) => g?.el == null), 'a pair, both doors or neither');
    const plain = level.track.filter((x) => x.type === 'gates' && x.gates.every((g) => g?.el == null));
    assert.ok(plain.length <= 1 && (!plain.length || plain[0] === level.track.filter((x) => x.type === 'gates').at(-1)), 'at most the last pair plain');
    assert.deepEqual([...new Set(faces.filter((g) => g.el != null).map((g) => g.el))].sort(), [...ELEMENTS].sort(), 'all five doors');
    return;
  }
  const kinds = new Set(faces.map((g) => g.op));
  assert.deepEqual([...kinds].sort(), ['+', '-', '/', 'x'], 'every kind of gate, the traps too');
});

// Each level's beasts are its realm's or the phase before's (the bestiary pass, 2026-12-11: tupu-catalog.js realmFit `under`): 野猪 only on
// the 气·零 road, 赤狐 · 猕猴 on the 气·小 one, 狼 · 精精 in the 药园, 精精 · 妴胡 · 獙獙 down the 气·大 山道.
test('卷一 beasts only (野猪 犰狳 赤狐 猕猴 狼 豺 当康 苍鹰 精精 妴胡 獙獙 鬿雀, the 撒豆 rebuild\'s 熊 蝮蛇 天马 领胡 人鱼, the 合窳 and 蠪侄 bosses; no 狰 since the rebuild), each one a creature of the world, no 夔牛', () => {
  // a kit beast is its creature by id, or by the row's 图谱 name (冰夷双龙 is foe-shuanglong: games/kit/roots.js)
  const used = new Set(kit.levels.flatMap((l) => l.track.filter((t) => t.type === 'horde').flatMap((t) => t.beasts.map(([b]) => b))));
  for (const l of kit.levels) used.add(l.boss.beast);
  for (const b of used) {
    assert.ok(kit.beasts[b], `${b}: stats`);
    const row = creatureRow(creatures, b);
    assert.ok(row, `${b}: in creatures.json`);
    assert.ok(!row.juan || row.juan === 1, `${b}: not from a later 卷`);
  }
  assert.deepEqual([...used].sort(), ['bibi', 'cangying', 'chai', 'chihu', 'dangkang', 'fushe', 'heyu', 'jingjing', 'lang', 'linghu', 'longzhi', 'mihou', 'qique', 'qiuyu', 'renyu', 'shuanglong', 'tianma', 'xiong', 'yezhu', 'yuanhu']);
  assert.equal(level.boss.beast, 'longzhi', 'the first level ends on the 气·零 boss');
  assert.equal(kit.levels.at(-1).boss.beast, 'shuanglong', '漳水: 冰夷双龙, stood not struck');
  for (const b of ['heyu', 'longzhi', 'shuanglong']) assert.ok(both(kit.beasts[b].name), `${b}: a name for the boss bar`);
});

test('the arithmetic: gates, overlap, the horde, stars', () => {
  assert.equal(applyOp(10, { op: '+', n: 5 }), 15);
  assert.equal(applyOp(10, { op: 'x', n: 3 }), 30);
  assert.equal(applyOp(10, { op: '-', n: 15 }), 0, 'never below zero');
  assert.equal(applyOp(11, { op: '/', n: 2 }), 5);
  assert.ok(Math.abs(overlap(0.5, 0.2, 0, 1) - 1) < 1e-9);
  assert.equal(overlap(-0.5, 0.2, 0, 1), 0);
  assert.ok(Math.abs(overlap(0, 0.2, 0, 1) - 0.5) < 1e-9);
  assert.ok(crowdHalf(300) > crowdHalf(10) && crowdHalf(5000) <= 0.9);
  const h = { units: [{ b: 'yezhu', n: 4, p: 2 }, { b: 'qique', n: 3, p: 1 }], hp: 11 };
  assert.equal(hordeCount(h), 7);
  h.hp = 8;
  assert.deepEqual(hordeLeft(h), [{ b: 'yezhu', n: 4 }, { b: 'qique', n: 0 }], 'the last kind listed (the front rank) falls first');
  assert.equal(stars(level, level.stars[0]), 3);
  assert.equal(stars(level, level.stars[1]), 2);
  assert.equal(stars(level, 1), 1);
});

test('a gate is taken by the side the crowd runs on, once', () => {
  const g = newGame(kit, level);
  const first = level.track.find((t) => t.type === 'gates');
  steer(g, -0.6);
  while (g.dist < first.at + 50) step(g, 1 / 30);
  const ev = g.events.filter((e) => e.t === 'gate');
  assert.equal(ev.length, 1);
  assert.equal(ev[0].side, 0);
  assert.equal(g.count, applyOp(level.start, first.gates[0]));
});

test('the clash stops the run and trades soldiers for beasts; the boss slams the side it warned', () => {
  const g = newGame(kit, level);
  const hd = level.track.find((t) => t.type === 'horde');
  g.items.forEach((it) => { if (it.at < hd.at) it.done = true; });
  g.count = 200;
  while (g.phase === 'run' && g.dist < hd.at + 10) { steer(g, 0); step(g, 1 / 30); }
  assert.equal(g.phase, 'clash');
  const d = g.dist, power = hd.beasts.reduce((s, [b, n]) => s + kit.beasts[b].power * n, 0);
  for (let i = 0; i < 300 && g.phase === 'clash'; i += 1) step(g, 1 / 30);
  assert.equal(g.phase, 'run');
  assert.ok(Math.abs(g.dist - d) < 10, 'the crowd held still while fighting');
  assert.ok(Math.abs(200 - g.count - power) <= 2, `lost ${200 - g.count} for ${power} beast-power`);
  // the boss: stand in the warned half and lose soldiers; stand out of it and lose none
  const killed = {};
  for (const dodge of [false, true]) {
    const b = newGame(kit, level);
    b.dist = level.boss.at - 1;
    b.count = 400;
    b.boss.hp = 1e6;                  // a boss that outlasts the slam, so the slam is what's measured
    b.items.forEach((it) => { it.done = true; });
    let warn = null, slam = null;
    while (!slam && b.t < 30 && b.phase === 'boss' || b.phase === 'run' && b.t < 1) {
      step(b, 1 / 30);
      for (const e of b.events) { if (e.t === 'slam_warn') warn = e; if (e.t === 'slam') slam = e; }
      b.events.length = 0;
      if (warn) steer(b, (warn.side === 0) === dodge ? 0.6 : -0.6);
    }
    assert.ok(slam, 'it slams');
    killed[dodge] = slam.killed;
  }
  assert.ok(killed.false > 20, `${killed.false} lost standing under the slam`);
  assert.ok(killed.true * 3 < killed.false, `stepping out saves most (${killed.true} vs ${killed.false}); a big crowd can't clear it all`);
});

test('a flipping gate swaps its faces every `flip` px until the crowd reaches it, and the crowd gets the face it meets', () => {
  const lv = kit.levels.find((l) => l.track.some((t) => t.flip));
  const it = lv.track.find((t) => t.flip);
  assert.deepEqual(gatesAt(it, it.at), it.gates, 'lands as written');
  assert.deepEqual(gatesAt(it, it.at - it.flip - 1), [it.gates[1], it.gates[0]], 'one flip out: swapped');
  assert.deepEqual(gatesAt(it, it.at - 2 * it.flip - 1), it.gates);
  for (const side of [0, 1]) {
    const g = newGame(kit, lv);
    g.items.forEach((t) => { if (t.at < it.at) t.done = true; });
    g.dist = it.at - 600;
    steer(g, side ? 0.6 : -0.6);
    while (g.dist < it.at + 20) step(g, 1 / 30);
    const ev = g.events.find((e) => e.t === 'gate');
    assert.deepEqual(ev.gate, it.gates[side]);
  }
});

test('falling rocks land one by one, each taking the share of the crowd under it; a lane horde is fought only by those who run into it', () => {
  const lv = kit.levels.find((l) => l.track.some((t) => t.type === 'rocks'));
  const ri = lv.track.findIndex((t) => t.type === 'rocks'), it = { ...lv.track[ri], i: ri };
  const run = (x) => {
    const g = newGame(kit, lv);
    g.items.forEach((t) => { if (t !== g.items[it.i]) t.done = true; });
    g.dist = it.at - 50;
    g.count = 100;
    const rocks = [];
    while (g.dist < it.at + it.falls.length * it.gap) { steer(g, x(g)); step(g, 1 / 30); rocks.push(...g.events.filter((e) => e.t === 'rock')); g.events.length = 0; }
    return rocks;
  };
  const under = run((g) => { const n = g.items[it.i].next; return it.falls[Math.min(n, it.falls.length - 1)]; });
  const off = run((g) => BOTS.good(g));
  assert.equal(under.length, it.falls.length);
  assert.ok(under.reduce((s, e) => s + e.killed, 0) > 20, 'standing under them costs');
  assert.ok(off.reduce((s, e) => s + e.killed, 0) * 3 < under.reduce((s, e) => s + e.killed, 0), 'stepping out of the shadows saves most');
  // a lane horde
  const ll = kit.levels.find((l) => l.track.some((t) => t.type === 'horde' && t.span));
  const hd = ll.track.find((t) => t.type === 'horde' && t.span);
  for (const into of [true, false]) {
    const g = newGame(kit, ll);
    g.items.forEach((t) => { if (t.at < hd.at) t.done = true; });
    g.dist = hd.at - 300;
    g.count = 80;
    const x = (hd.span[0] + hd.span[1]) / 2;
    steer(g, into ? x : -Math.sign(x) * 0.8);
    while (g.dist < hd.at + 20 && g.phase !== 'clash') step(g, 1 / 30);
    assert.equal(g.phase === 'clash', into, into ? 'ran into it' : 'ran round it');
  }
});

test('the boss slams in its pattern: 蠪侄 sweeps both edges (stand in the middle) and smashes the middle (step aside)', () => {
  assert.deepEqual(slamZones('half', -0.3), [[-1, 0]]);
  assert.deepEqual(slamZones('half', 0.3), [[0, 1]]);
  const lz = kit.levels.find((l) => l.id === 'cg-xiongya-qiuyu'); // 蠪侄 met last on the ladder, at 凶崖石桥: every slam
  assert.ok(lz.boss.beast === 'longzhi' && lz.boss.moves.includes('edges') && lz.boss.moves.includes('middle'));
  // a small crowd that fits in any safe lane; the boss outlasts it and is fed none, so the slams are what's measured
  const slamsOf = (bot) => {
    const b = newGame(kit, lz);
    b.dist = lz.boss.at - 1;
    b.count = 30;
    Object.assign(b.boss, { hp: 1e6, feedMin: 0, feedRate: 0 });
    b.items.forEach((it) => { it.done = true; });
    const slams = [];
    while (slams.length < lz.boss.moves.length && b.t < 60 && b.phase !== 'lost') {
      steer(b, bot(b));
      step(b, 1 / 30);
      slams.push(...b.events.filter((e) => e.t === 'slam'));
      b.events.length = 0;
    }
    return slams;
  };
  const dodged = slamsOf(BOTS.good), stood = slamsOf((g) => (g.boss.warn ? safeX(g, g.boss.warn.zones, true) : 0));
  assert.deepEqual(dodged.map((e) => e.move), lz.boss.moves);
  assert.ok(dodged.every((e) => e.killed === 0), `dodged: ${dodged.map((e) => e.killed)}`);
  assert.ok(stood.every((e) => e.killed > 0), `stood under: ${stood.map((e) => e.killed)}`);
});

test('头目: from 气·小 on, the last horde before the 大妖 has one — a beast the level sends, worth more as the ladder climbs; it stands last, then falls', () => {
  const worth = [];
  for (const l of kit.levels) {
    const hordes = l.track.filter((t) => t.type === 'horde');
    const led = hordes.filter((t) => t.leader);
    if (l.realmPhase === 'qi-zero') { assert.equal(led.length, 0, '气·零: none'); continue; }
    assert.deepEqual(led, [hordes.at(-1)], `${l.id}: the last horde, only`);
    const { beast, hp } = led[0].leader;
    assert.ok(led[0].beasts.some(([b]) => b === beast), `${l.id}: a 头目 of a kind the horde sends (${beast})`);
    assert.ok(l.moments.leader?.length && l.moments.leader.every(both), `${l.id}: 银月 has a line for it`);
    worth.push(hp);
  }
  assert.deepEqual(worth, [...worth].sort((a, b) => a - b), `worth climbs: ${worth}`);
  assert.ok(both(kit.leader.name), 'its name in both languages');
  // the clash: it is the last one standing, with its own pill, then it falls
  const l = kit.levels.find((x) => x.track.some((t) => t.leader)), at = l.track.findIndex((t) => t.leader);
  const g = newGame(kit, { ...l, track: [l.track[at]], start: 400 }, { seed: 'ld' });
  g.dist = g.items[0].at - 1;
  const seen = [];
  for (let i = 0; i < 30 * 20 && !g.items[0].leaderDown; i += 1) {
    step(g, 1 / 30);
    for (const e of g.events) if (e.t === 'leader' || e.t === 'leader_down') seen.push([e.t, hordeCount(g.items[0].left)]);
    g.events.length = 0;
    const ld = leaderOf(g.items[0].left);
    if (ld && hordeCount(g.items[0].left) > 1) assert.equal(ld.hp, ld.max, 'whole while its horde stands');
  }
  assert.deepEqual(seen, [['leader', 1], ['leader_down', 0]]);
  assert.equal(g.stats.leaders, 1);
  assert.equal(leaderOf(g.items[0].left), null);
});

// the ladder: a first-time human (~400 ms reactions, a wrong gate one time in five, two dodges in three) wins at least
// this many of 40 runs per level — fewer as it climbs, and never the 秘境 pool's wall
const HUMAN = {
  'shandao-ye': 37, 'cg-mengshan-fanfu': 32, 'cg-laolin-zhentou': 30, heisong: 31, 'cg-shiao-xiong': 34, 'cg-chaifang-fushe': 32,
  'cg-chaifang-juqidan': 31, 'cg-xiongya-qiuyu': 28, yaoyuan: 31, 'cg-mijing-menshuan': 27, houshan: 29, 'cg-shishi-wuxing': 23,
  shandao: 30, 'cg-heisong-kusheng': 27, 'cg-jiangtang-hangshi': 28, 'cg-sishui-tianma': 24, 'cg-zhangshui-shuanglong': 29,
  'cg-zhangshui-qique': 29, 'cg-zhangshui-tuyan': 24,
};

for (const level of kit.levels) {
  test(`${level.id}: good gates win ★★★, bad gates lose, never steering loses, careless loses (from 气·小) or wins with fewer stars`, () => {
    const good = sim(kit, level, BOTS.good);
    assert.ok(good.won, JSON.stringify(good));
    assert.equal(good.stars, 3);
    assert.ok(good.sec >= 60 && good.sec <= 95, `${good.sec.toFixed(0)} s`);
    assert.ok(good.peak >= 250, `the crowd snowballs: peak ${good.peak}`);
    const bad = sim(kit, level, BOTS.bad);
    assert.ok(!bad.won && bad.left === 0, JSON.stringify(bad));
    const idle = sim(kit, level, BOTS.idle);
    assert.ok(!idle.won, JSON.stringify(idle));
    // good gates but careless (walks into every hazard, stands under the slam): at best a win with fewer stars
    const careless = sim(kit, level, BOTS.careless);
    assert.ok(!careless.won || careless.stars < 3, JSON.stringify(careless));
    // from 气·小 on, a bot that never dodges loses (the 撒豆 rebuild, 2026-12-11: picking the gates alone no longer carries a level)
    if (level.realmPhase !== 'qi-zero') assert.equal(careless.won, false, `${level.id} (${level.realmPhase}): careless wins`);
  });

  test(`${level.id}: a first-time human wins most runs (≥ ${HUMAN[level.id]}/40); a sloppy one wins fewer`, () => {
    // the lesson from 守墙关 (10-20): a level tuned by perfect bots was too hard for Hanli's first play
    const seeds = Array.from({ length: 40 }, (_, i) => `h${i}`);
    const human = seeds.map((s) => sim(kit, level, humanBot(s), { seed: s }));
    const wins = human.filter((r) => r.won).length;
    assert.ok(wins >= HUMAN[level.id], `a first-timer wins ${wins}/40`);
    assert.ok(wins < 40 || level === kit.levels[0], 'not a walkover');
    assert.ok(human.some((r) => r.won && r.stars === 3) && human.some((r) => r.won && r.stars < 3), 'stars spread');
    const sloppy = seeds.map((s) => sim(kit, level, humanBot(s, { react: 0.6, wrong: 0.35, dodge: 0.4, slam: 0.25 }), { seed: s }));
    const sw = sloppy.filter((r) => r.won).length;
    assert.ok(sw >= 2 && sw < wins, `a sloppy player wins ${sw}/40 — playing better pays`);
  });
}

test('the ladder climbs with its realm: a first-time human wins no more on a later level than on the one before (200 runs, 2% of slack), and the top is felt', () => {
  // 40 runs a level is too few to order levels a few points apart (the per-level floors above): the climb is read on 200
  const seeds = Array.from({ length: 200 }, (_, i) => `h${i}`);
  const wins = kit.levels.map((l) => seeds.filter((s) => sim(kit, l, humanBot(s), { seed: s }).won).length);
  // the climb's top steps wider (review 2026-12-12: every new rung at least 15 of 20 on the lock seeds, the floor before the
  // step): a step between two 筑基 rungs may rise 18 (泗水's 天马, an old rung, plays harder than 冰夷双龙 after it), every other 4
  const slack = (i) => (kit.levels[i].realmPhase?.startsWith('foundation') && kit.levels[i - 1].realmPhase?.startsWith('foundation') ? 18 : 4);
  for (let i = 1; i < wins.length; i += 1) assert.ok(wins[i] <= wins[i - 1] + slack(i), `${kit.levels[i].id}: ${wins}`);
  assert.ok(wins.at(-1) <= wins[0] - 30, `${wins}`);
});

test('the bundle is current, loads the one shared Phaser, and every picture and word it needs is there', () => {
  const src = JSON.parse(readFileSync(at('scripts/games/sadou/source.json'), 'utf8')).source;
  assert.equal(src, sourceHash(new URL('../tools/sadou/', import.meta.url).pathname), 'rebuild: cd tools/sadou && npm run build');
  const bundle = readFileSync(at('scripts/games/sadou/sadou.min.mjs'), 'utf8');
  assert.match(bundle, /from\s*"\.\.\/\.\.\/vendor\/phaser\.min\.mjs"/);
  assert.match(bundle, /from\s*"\.\/core\.js"/);
  assert.ok(!/Phaser v3\.\d+/.test(bundle) && bundle.length < 200_000, 'Phaser is not bundled in');
  assert.ok(existsSync(at('scripts/vendor/phaser.min.mjs')), 'the shared Phaser');
  for (const f of ['units.webp', 'units.json', 'gate-good.webp', 'gate-bad.webp', 'tex-road.webp', 'tex-side.webp', 'edge.webp']) {
    assert.ok(existsSync(at(`scripts/games/sadou/art/${f}`)), f);
  }
  const atlas = JSON.parse(readFileSync(at('scripts/games/sadou/art/units.json'), 'utf8'));
  for (const f of ['soldier-1', 'soldier-2', 'bean', 'pine', 'rock', 'lantern', 'log', 'spikes']) assert.ok(atlas.frames[f], `atlas frame ${f}`);
  for (const [b, k] of Object.entries(kit.beasts)) {
    if (b.startsWith('_')) continue;
    const dir = k.art === 'sadou' ? 'sadou' : 'shouqiang'; // 守墙关's frames, shared; the 黑松岭 boss is this game's own
    for (const f of [...k.frames, k.hit]) assert.ok(existsSync(at(`scripts/games/${dir}/art/${b}-${f}.webp`)), `${b}-${f} (${dir})`);
    if (k.twin) for (const f of [...k.frames, k.hit]) assert.ok(existsSync(at(`scripts/games/${dir}/art/${k.twin}-${f}.webp`)), `${k.twin}-${f} (${dir})`);
  }
  assert.ok(existsSync(at('scripts/games/shouqiang/art/xiaoman-cast.webp')));
  const chars = readFileSync(at('scripts/games/sadou/font/chars.txt'), 'utf8');
  const words = JSON.stringify([kit.levels.map((l) => [l.title, l.lead, l.moments]), kit.beasts, kit.tiers, meta]);
  for (const ch of words.match(/[　-鿿＀-￯]/g)) assert.ok(chars.includes(ch), `font lacks ${ch}`);
  assert.ok(existsSync(at('scripts/games/sadou/font/OFL.txt')));
});
