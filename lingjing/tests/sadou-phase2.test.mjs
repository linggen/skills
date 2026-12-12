// 撒豆冲关, phase 2 (the 撒豆 rebuild, 2026-12-12; review ~/.cache/linggen-tasks/smallgames-review/sadou.md § 4.2): the book's
// gates and the 大妖's weak moments, each on a bare road — 丹门's soldiers fall fast in their first fight, 夯实门 halves to
// rise a tier, a 五行门 out of turn gives one, a 门闩墙 takes its toll or the whole crowd, 冰夷双龙 is stood (not struck) and
// 土 stands it better (水来土掩), soldiers struck free of 鬿雀 come back a tier up and the rest are gone, and reading 蠪侄's
// true head and 合窳's cry wins more runs than ignoring them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEAST_DOES, faceOf, humanBot, newGame, sim, step, steer } from '../scripts/games/sadou/core.js';
import { withRoots } from '../scripts/games/kit/roots.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
const kit = withRoots(JSON.parse(readFileSync(at('worlds/jiuding/levels/sadou.json'), 'utf8')), JSON.parse(readFileSync(at('worlds/jiuding/creatures.json'), 'utf8')).creatures);
const lv = (id) => kit.levels.find((l) => l.id === id);
/* A bare road: a start count, a track, the boss far off. */
const road = (track, extra = {}) => ({ ...lv('houshan'), realmPhase: 'qi-zero', track: track.map((t, i) => ({ ...t, i })), start: 100, difficulty: 1, boss: { ...lv('houshan').boss, at: 9000 }, ...extra });
const runTo = (g, d, x = 0) => {
  const ev = [];
  while (g.dist < d && g.phase !== 'won' && g.phase !== 'lost' && g.t < 120) { steer(g, x); step(g, 1 / 30); ev.push(...g.events); g.events.length = 0; }
  return ev;
};

test('夯实门 halves the crowd and tamps it a tier: a soldier then strikes harder and falls slower', () => {
  const g = newGame(kit, road([{ type: 'gates', at: 600, gates: [{ op: '/', n: 2, tier: 1 }, { op: '+', n: 5 }] }]));
  const ev = runTo(g, 900, -0.5);
  const gate = ev.find((e) => e.t === 'gate');
  assert.equal(gate.to, 50);
  assert.equal(gate.tier, 1);
  assert.equal(g.tier, 1);
  // the same horde fought by 50 豆兵 and by 50 纸甲兵: the tier loses fewer
  const fightWith = (tier) => {
    const h = newGame(kit, road([{ type: 'horde', at: 600, beasts: [['yezhu', 12]] }], { start: 50 }));
    h.tier = tier;
    runTo(h, 1400);
    return h.count;
  };
  assert.ok(fightWith(1) > fightWith(0), `${fightWith(1)} vs ${fightWith(0)}`);
});

test('丹门 adds, but its soldiers fall twice as fast in their first fight', () => {
  const left = (dan) => {
    const g = newGame(kit, road([{ type: 'gates', at: 400, gates: [{ op: '+', n: 60, dan }, { op: '+', n: 1 }] }, { type: 'horde', at: 900, beasts: [['yezhu', 15]] }], { start: 40 }));
    runTo(g, 1600, -0.5);
    return g.count;
  };
  assert.ok(left(true) < left(false), `${left(true)} vs ${left(false)}`);
});

test('五行门: the first taken is in turn; then only the one the last feeds (相生) counts — out of turn it gives one', () => {
  const g = newGame(kit, road([]));
  assert.equal(faceOf(g, { op: '+', n: 30, el: 'water' }).n, 30, 'the first');
  g.el = 'water';
  assert.equal(faceOf(g, { op: '+', n: 30, el: 'wood' }).n, 30, '水生木: in turn');
  assert.deepEqual(faceOf(g, { op: 'x', n: 2, el: 'fire' }), { op: '+', n: 1, el: 'fire', off: true }, 'out of turn');
  const r = newGame(kit, road([
    { type: 'gates', at: 500, gates: [{ op: '+', n: 10, el: 'water' }, { op: '+', n: 10, el: 'fire' }] },
    { type: 'gates', at: 1100, gates: [{ op: '+', n: 20, el: 'wood' }, { op: '+', n: 20, el: 'earth' }] },
  ]));
  const ev = runTo(r, 1400, -0.5).filter((e) => e.t === 'gate');
  assert.deepEqual(ev.map((e) => [e.el, e.off, e.chain]), [['water', false, 1], ['wood', false, 2]]);
  assert.equal(r.count, 130);
});

test('门闩墙: a crowd stronger than its number breaks through and pays the toll; a weaker one is lost at its foot', () => {
  const g = newGame(kit, road([{ type: 'wall', at: 600, n: 80, cost: 0.5 }]));
  const w = runTo(g, 900).find((e) => e.t === 'wall');
  assert.deepEqual([w.broke, w.lost, g.count], [true, 40, 60]);
  const h = newGame(kit, road([{ type: 'wall', at: 600, n: 120, cost: 0.5 }]));
  const w2 = runTo(h, 900).find((e) => e.t === 'wall');
  assert.deepEqual([w2.broke, h.count], [false, 0]);
  assert.equal(h.phase, 'lost');
});

test('冰夷双龙 is stood, not struck: its blows to stand count down, the stream into it is spent, and 土 stands it better (水来土掩)', () => {
  const base = lv('cg-zhangshui-shuanglong');
  const fightAt = (el, ke) => {
    const g = newGame(kit, { ...base, track: [], start: 400, ke, boss: { ...base.boss, at: 300 } }, { seed: 's' });
    g.el = el;
    const held = [];
    while (g.phase !== 'won' && g.phase !== 'lost' && g.t < 120) { steer(g, 0); step(g, 1 / 30); for (const e of g.events) if (e.t === 'held') held.push(e.by); g.events.length = 0; }
    return { g, held };
  };
  const plain = fightAt(null, false);
  assert.equal(plain.g.phase, 'won');
  assert.ok(plain.held.every((b) => b === 1) && plain.held.length === base.boss.hold, `${plain.held}`);
  assert.ok(plain.g.count < 400, 'standing it costs soldiers');
  const earth = fightAt('earth', true), fire = fightAt('fire', true);
  assert.ok(earth.held.every((b) => b === 1.5), `earth: ${earth.held}`);
  assert.ok(earth.held.length < plain.held.length && plain.held.length < fire.held.length, `${earth.held.length} < ${plain.held.length} < ${fire.held.length}`);
  // and the idle hand loses it (never steering out of the slams)
  assert.equal(sim(kit, base, () => 0).won, false);
});

test('鬿雀 on a rescue level: struck free, they come back a tier up; kept till its time, they are gone', () => {
  const g = newGame(kit, { ...lv('cg-zhangshui-qique'), track: [], start: 100 });
  const it = { i: 0 }, v = { id: 'q', kind: 'qique', x: 0 };
  BEAST_DOES.snatch(g, it, v);
  const n = 100 - g.count;
  BEAST_DOES.drop(g, it, v, { rescued: true });
  assert.deepEqual([g.count, g.tier, g.stats.rescued], [100, 1, n]);
  BEAST_DOES.snatch(g, it, v);
  BEAST_DOES.drop(g, it, v, {});
  assert.ok(g.count < 100 && g.stats.gone > 0, 'let go at its time: gone');
  // off a rescue level a let-go is a let-go, as before
  const h = newGame(kit, { ...lv('shandao'), track: [], start: 100 });
  BEAST_DOES.snatch(h, it, v);
  BEAST_DOES.drop(h, it, v, {});
  assert.deepEqual([h.count, h.tier], [100, 0]);
});

// the weak moment is a thing to read: the same hands, one reading every cue and one none, on the rung that brings it
for (const [id, what] of [['cg-laolin-zhentou', '蠪侄\'s true head'], ['cg-heisong-kusheng', '合窳\'s cry']]) {
  test(`${id}: a hand that reads ${what} wins more than one that ignores it`, () => {
    const seeds = Array.from({ length: 40 }, (_, i) => `h${i}`);
    const wins = (read) => seeds.filter((s) => sim(kit, lv(id), humanBot(s, { read }), { seed: s }).won).length;
    const reads = wins(1), ignores = wins(0);
    assert.ok(reads >= ignores + 8, `reads ${reads}/40, ignores ${ignores}/40`);
  });
}

test('a 大妖 stood, not struck (a level\'s `hold`) is the ladder\'s alone: its beast is `tide: false`, never a 兽潮 night\'s boss (sadou/tide.js beastsOf)', () => {
  const held = new Set(kit.levels.filter((l) => l.boss?.hold).map((l) => l.boss.beast));
  assert.ok(held.size > 0, 'a ladder level holds a 大妖 stood');
  for (const b of held) assert.equal(kit.beasts[b].tide, false, `${b}: a hold boss the tide maker could draw`);
});

// what the player does pays (review 2026-12-12): the same first-time hand, one choice changed, on the rung that brings it
const winsOf = (id, opt, n = 100) => {
  const l = kit.levels.find((x) => x.id === id);
  return Array.from({ length: n }, (_, i) => sim(kit, l, humanBot(`h${i}`, opt), { seed: `h${i}` }).won).filter(Boolean).length;
};
test('鬿雀 rescue pays: freed soldiers come back a tier up and their armour takes part of each slam — the hand that frees them wins clearly more than one that lets them go', () => {
  const freed = winsOf('cg-zhangshui-qique', { rescue: true }), let_ = winsOf('cg-zhangshui-qique', { rescue: false });
  assert.ok(freed - let_ >= 12, `freed ${freed}/100, let go ${let_}/100`);
});
test('相克 bites: at 水来土掩 the hand that ends on 土 wins clearly more than one that ends on the element 冰夷 overcomes', () => {
  const right = winsOf('cg-zhangshui-tuyan', { el: 'right' }), wrong = winsOf('cg-zhangshui-tuyan', { el: 'wrong' });
  assert.ok(right - wrong >= 15, `right ${right}/100, wrong ${wrong}/100`);
});

// review 2026-12-12: a rung a day's deal can hand anyone — each phase-2 rung of the climb won by the first-time hand at least
// 15 of 20 on the lock seeds (the 布阵 ladder's seeds, lock|0…19)
for (const id of ['cg-mijing-menshuan', 'cg-shishi-wuxing', 'cg-heisong-kusheng', 'cg-jiangtang-hangshi', 'cg-zhangshui-shuanglong', 'cg-zhangshui-qique', 'cg-zhangshui-tuyan']) {
  test(`${id}: the first-time hand wins at least 15 of the 20 lock seeds`, () => {
    const l = kit.levels.find((x) => x.id === id);
    const wins = Array.from({ length: 20 }, (_, i) => sim(kit, l, humanBot(`lock|${i}`), { seed: `lock|${i}` }).won).filter(Boolean).length;
    assert.ok(wins >= 15, `${wins}/20`);
  });
}
