// 撒豆冲关's beasts' skills by realm (the realm pass, stage two; Hanli 2026-12-10: 「按照境界, 妖, 和技能等都对上. 小游戏提高一点
// 花样, 和可玩性」): a level of the kit's own ladder opens each beast's skills up to its realm (beast-skills.js, the one table; the
// engine names none), a horde's kind acting as one beast once the crowd is REACH px off. What each event means on this road is
// core.js BEAST_DOES — this holds it: 眠 (犰狳 lies down, blows count for less), 合围 (豺 slip round to the open lane), 俯击 (苍鹰
// hangs over the crowd's spot, then stoops: standing there, it cannot steer), 食人 (鬿雀, 气·大: carries a file of the crowd off — fight
// the swarm and they come back, run round it and they are gone). A 兽潮 night opens nothing new. (大穰 does not play
// here: a clash is over in about a second, too short for 当康 to mend.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOES, SKILLS } from '../scripts/games/beast-skills.js';
import { BEAST_DOES, BOTS, MARK, REACH, TAKE, gradedOf, marksOf, newGame, openOf, sim, step, steer } from '../scripts/games/sadou/core.js';
import { tide as tideMaker } from '../scripts/games/sadou/tide.js';
import { withRoots } from '../scripts/games/kit/roots.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
// stamped as the shell stamps it (sadou.js): the 相克 rung reads its boss's root
const kit = withRoots(JSON.parse(readFileSync(at('worlds/jiuding/levels/sadou.json'), 'utf8')), JSON.parse(readFileSync(at('worlds/jiuding/creatures.json'), 'utf8')).creatures);
const tide = JSON.parse(readFileSync(at('worlds/jiuding/levels/tide.json'), 'utf8')).sadou.levels;
const lv = (id) => kit.levels.find((l) => l.id === id);
/* A bare road at a level's realm: start count, one horde (and what follows), the boss far off. */
const road = (realmPhase, track, extra = {}) => ({ ...lv('houshan'), realmPhase, track, start: 60, difficulty: 1, boss: { ...lv('houshan').boss, at: 9000 }, ...extra });
const run = (g, until, x = null, dt = 1 / 30) => {
  const ev = [];
  while (!until(g, ev) && g.t < 60 && g.phase !== 'won' && g.phase !== 'lost') {
    if (x != null) steer(g, typeof x === 'function' ? x(g) : x);
    step(g, dt);
    ev.push(...g.events);
    g.events.length = 0;
  }
  return ev;
};

test('every hook event means something here (BEAST_DOES is exhaustive over the table\'s DOES)', () => {
  assert.deepEqual(Object.keys(BEAST_DOES).sort(), [...DOES].sort());
  for (const id of ['mian', 'weihe', 'fuji', 'shiren']) assert.ok(SKILLS[id].in.includes('sadou'), `${id} plays here`);
  assert.ok(!SKILLS.darang.in.includes('sadou'));
});

test('a ladder level opens its beasts\' skills by its realm; a 兽潮 night, laid on a row, opens nothing new', () => {
  for (const l of kit.levels) assert.ok(gradedOf(kit, l), `${l.id} is graded (realmPhase ${l.realmPhase})`);
  assert.deepEqual(openOf(kit, lv('shandao-ye')).qiuyu, [], '气·零: 犰狳 does not sleep yet');
  assert.deepEqual(openOf(kit, lv('heisong')).qiuyu, ['mian'], '气·小: 眠');
  assert.deepEqual(openOf(kit, lv('heisong')).chai, [], '合围 is 气·中');
  assert.deepEqual(openOf(kit, lv('houshan')).chai, ['weihe']);
  assert.deepEqual(openOf(kit, lv('houshan')).cangying, ['fuji']);
  assert.deepEqual(openOf(kit, lv('yaoyuan')).dangkang, [], '当康 is a plain beast here');
  for (const n of tide) {
    const night = { ...lv(n.deal.lv), ...n.deal.over };
    assert.ok(!gradedOf(kit, night), `night ${n.i}`);
    assert.ok(Object.values(openOf(kit, night)).every((ids) => !ids.length), `night ${n.i} opens nothing`);
    // so a stored night plays as it was proven: the row's realm written back changes nothing in it
    const bare = { ...night, realmPhase: undefined };
    assert.deepEqual(sim(kit, night, BOTS.good), sim(kit, bare, BOTS.good), `night ${n.i}`);
  }
});

test('the ladder-only beasts (`tide: false`: 豺 · 当康 · 苍鹰, and the bestiary pass\'s 狼 · 赤狐 · 猕猴 · 精精 · 妴胡 · 獙獙, the 撒豆 rebuild\'s 熊 · 蝮蛇 · 天马 · 领胡 · 人鱼 and phase 2\'s 冰夷双龙, stood not struck) never come on a made 兽潮 night, every beast met', () => {
  const only = Object.entries(kit.beasts).filter(([, b]) => b?.tide === false).map(([k]) => k).sort();
  assert.deepEqual(only, ['bibi', 'cangying', 'chai', 'chihu', 'dangkang', 'fushe', 'jingjing', 'lang', 'linghu', 'mihou', 'renyu', 'shuanglong', 'tianma', 'xiong', 'yuanhu']);
  for (let i = 0; i < 6; i += 1) {
    const n = tideMaker.night(kit, { seed: `ladder-only|${i}`, tier: i / 5, boss: false, open: () => true });
    assert.ok(n, `night ${i}`);
    assert.deepEqual(n.kinds.filter((k) => only.includes(k)), [], `night ${i} sends ${n.kinds}`);
  }
});

test('眠 (犰狳, 气·小): struck first, it lies down — the blows count for less a while; below its realm, nothing', () => {
  const track = [{ type: 'horde', at: 600, beasts: [['qiuyu', 10]] }];
  const asleep = newGame(kit, road('qi-xiao', track));
  const ev = run(asleep, (g) => g.phase === 'run' && g.items[0].done);
  assert.ok(ev.some((e) => e.t === 'skill' && e.skill === 'mian') && ev.some((e) => e.t === 'sleep' && e.kind === 'qiuyu'));
  const awake = newGame(kit, road('qi-zero', track));
  const ev0 = run(awake, (g) => g.phase === 'run' && g.items[0].done);
  assert.ok(!ev0.some((e) => e.t === 'sleep'));
  assert.ok(asleep.stats.lostClash > awake.stats.lostClash, `a sleeping rank costs more: ${asleep.stats.lostClash} vs ${awake.stats.lostClash}`);
});

test('合围 (豺, 气·中, 药园边\'s lanes): in reach, a lane pack slips round — part of it waits on the open lane; a full-road horde takes them in', () => {
  const lane = newGame(kit, road('qi-zhong', [{ type: 'horde', at: 1200, beasts: [['chai', 10]], span: [-1, 0] }]));
  const ev = run(lane, (g) => g.dist >= 1200 - REACH + 30);
  const fl = ev.find((e) => e.t === 'flank');
  assert.ok(fl && ev.some((e) => e.t === 'skill' && e.skill === 'weihe'));
  assert.equal(fl.n, 6, '0.6 of the ten');
  const pack = lane.items[fl.to];
  assert.deepEqual(pack.span, [0, 1], 'on the open lane');
  assert.equal(pack.at, 1200);
  assert.ok(pack.called && !pack.who.length, 'called beasts start no skill');
  // run round the pack's lane: the pack is met there
  const rest = run(lane, (g) => g.items.every((it) => it.done), 0.6);
  assert.ok(rest.some((e) => e.t === 'horde_miss' && e.i === 0) && rest.some((e) => e.t === 'clash' && e.i === fl.to));
  // across the road: they join it
  const full = newGame(kit, road('qi-zhong', [{ type: 'horde', at: 1200, beasts: [['chai', 10]] }]));
  run(full, (g) => g.dist >= 1200 - REACH + 30);
  assert.equal(full.items.length, 1);
  assert.equal(full.items[0].left.hp, 32, '10 豺 and 6 more, 2 a head');
  // below its realm: no flank
  const low = newGame(kit, road('qi-xiao', [{ type: 'horde', at: 1200, beasts: [['chai', 10]], span: [-1, 0] }]));
  assert.ok(!run(low, (g) => g.items.every((it) => it.done), 0.6).some((e) => e.t === 'flank'));
});

test('俯击 (苍鹰, 气·中, 后山\'s lanes): aloft over the spot the crowd stood on as it came in reach, then it stoops — standing there, the crowd cannot steer; stepped off, nothing', () => {
  const track = [{ type: 'horde', at: 2000, beasts: [['cangying', 4]] }];
  const stand = newGame(kit, road('qi-zhong', track));
  stand.x = stand.target = -0.4;
  let marks = [];
  const ev = run(stand, (g, e) => { if (!marks.length) marks = marksOf(g); return e.some((x) => x.t === 'still'); }, -0.4);
  assert.equal(marks.length, 1);
  assert.ok(Math.abs(marks[0].x + 0.4) < 1e-9 && marks[0].r === MARK, 'its mark: where the crowd stood');
  const still = ev.find((e) => e.t === 'still');
  assert.ok(still.hit && stand.stillT > 0);
  const x0 = stand.x, t0 = stand.t;
  run(stand, (g) => g.t > t0 + 0.5, 0.8);
  assert.equal(stand.x, x0, 'stilled: it runs on where it stands');
  const off = newGame(kit, road('qi-zhong', track));
  off.x = off.target = -0.4;
  const ev2 = run(off, (g, e) => e.some((x) => x.t === 'still'), (g) => (marksOf(g).length ? 0.3 : -0.4));
  assert.ok(!ev2.find((e) => e.t === 'still').hit && off.stillT === 0);
  // the careful bot steps off every mark on the ladder
  for (const l of kit.levels) {
    const g = newGame(kit, l);
    const evs = run(g, () => false, BOTS.good);
    assert.ok(evs.filter((e) => e.t === 'still').every((e) => !e.hit), l.id);
  }
});

test('each level plays the skills of its realm: none on 气·零, its new beast\'s on each 冲关 rung, 合围 on 药园边, 俯击 on 后山, both and 食人 on 山道', () => {
  const said = (l) => [...new Set(run(newGame(kit, l), () => false, BOTS.good).filter((e) => e.t === 'skill').map((e) => e.skill))].sort();
  // the series' order (games.json series.sadou, the 撒豆 rebuild 2026-12-11): a rung's new beast brings its skill (熊 厚皮, 蝮蛇 毒,
  // 犰狳 眠 at 凶崖石桥, 天马 腾 at 泗水岸); 黑松岭's new thing is its 头目, no skill
  const want = {
    'shandao-ye': [], 'cg-mengshan-fanfu': [], heisong: [], 'cg-shiao-xiong': ['houpi'], 'cg-chaifang-fushe': ['du'], 'cg-xiongya-qiuyu': ['mian'],
    yaoyuan: ['weihe'], houshan: ['fuji', 'mian'],
    // 山道 is 气·大's: the 犰狳 (气·小) and its 眠 are off it since the bestiary pass (2026-12-11, tupu-catalog.js realmFit `under`)
    shandao: ['fuji', 'shiren', 'weihe'], 'cg-sishui-tianma': ['houpi', 'shiren', 'teng'],
    // phase 2's rungs (2026-12-12) bring a gate or a boss, no skill: each plays its neighbour's (门闩墙's road sends 狼, not 苍鹰)
    'cg-laolin-zhentou': [], 'cg-chaifang-juqidan': ['du'], 'cg-mijing-menshuan': ['mian'], 'cg-shishi-wuxing': ['fuji', 'mian'],
    'cg-heisong-kusheng': ['fuji', 'shiren', 'weihe'], 'cg-jiangtang-hangshi': ['fuji', 'shiren', 'weihe'],
    'cg-zhangshui-shuanglong': ['houpi', 'shiren', 'teng'], 'cg-zhangshui-qique': ['fuji', 'shiren', 'weihe'], 'cg-zhangshui-tuyan': ['fuji', 'shiren', 'weihe'],
  };
  assert.deepEqual(Object.keys(want).sort(), kit.levels.map((l) => l.id).sort(), 'every level of the kit');
  for (const [id, skills] of Object.entries(want)) assert.deepEqual(said(lv(id)), skills, id);
});

test('食人 (鬿雀, 气·大, 山道): in reach a swarm carries a file of the crowd off; fight it and they come back, run round it and they are gone; below 气·大, nothing', () => {
  assert.deepEqual(openOf(kit, lv('shandao')).qique, ['shiren']);
  assert.deepEqual(openOf(kit, lv('houshan')).qique, [], '气·中: no 食人');
  const swarm = (realm, span) => newGame(kit, road(realm, [{ type: 'horde', at: 1500, beasts: [['qique', 20]], ...(span ? { span } : {}) }]));
  // across the road: taken a beat before the clash, given back in it
  const g = swarm('qi-da');
  const ev = run(g, (_, e) => e.some((x) => x.t === 'clash_end'), 0);
  const snatch = ev.find((e) => e.t === 'snatch'), drop = ev.find((e) => e.t === 'drop');
  assert.ok(snatch && drop, ev.map((e) => e.t).join(' '));
  assert.equal(snatch.n, Math.round(60 * TAKE), 'a file of the crowd');
  assert.equal(drop.n, snatch.n, 'all of them back');
  assert.ok(ev.indexOf(snatch) < ev.findIndex((e) => e.t === 'clash'), 'taken before the clash');
  assert.equal(g.carried.length, 0);
  // a swarm on one lane, run round: the file is gone
  const r = swarm('qi-da', [0, 1]);
  const er = run(r, (x) => x.dist > 1600, -0.8);
  const gone = er.find((e) => e.t === 'gone');
  assert.ok(er.some((e) => e.t === 'snatch') && gone && gone.n === Math.round(60 * TAKE), er.map((e) => e.t).join(' '));
  assert.equal(r.count, 60 - gone.n);
  assert.equal(r.stats.gone, gone.n);
  // 气·中: nothing taken
  const z = swarm('qi-zhong');
  assert.ok(!run(z, (_, e) => e.some((x) => x.t === 'clash_end'), 0).some((e) => e.t === 'snatch'));
});
