// 撒豆布阵 phase 2 (the 撒豆 rebuild, 2026-12-12; the review's §4.3 · §5): each new thing, behind its level or kit field, held here —
//   - 五行卡 (kit `wuxing`, a card's `wx`): a hit turns it along 相生 (wuxing.js FEEDS), once a `turn` s, never within `lock` of the line;
//     taken, its element's power fires and the squad takes the element;
//   - 奇正 (`qizheng`, 八回「奇正相生」): 正 one column, harder, through a group; 奇 its own column and both others; the toggle never
//     moves the aim; a level without it has none;
//   - a 大妖's weak moment (`weak`, kit/weak.js): a hand that reads 蠪侄's heads / 合窳's cry beats one that ignores them;
//   - rescue (`rescue`): 鬿雀's 豆兵 struck free come back a tier up; kept till its time is up, gone;
//   - 相克 (`ke`): the squad's element on the 大妖's root (wuxing.js clash, to the level's `ke.pow`); a kit not stamped with roots is
//     refused; on 漳水 the hand that plays the cards for the element that overcomes the 大妖 wins far more than one that plays the other;
//   - a `hold` 大妖 (冰夷双龙): won by charges stood out of its column, never by harm.
// The ladder's locks (each rung won ≥ 17/20 by the human hand, lost idle; one new thing a rung): tests/sadoushou-branch.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEAST_DOES, BOTS, aim, colMid, colOf, dpsOf, humanBot, keEls, keOf, newGame, rateOf, setZhen, sim, step } from '../scripts/games/sadoushou/core.js';
import { FEEDS, clash } from '../scripts/wuxing.js';
import { withRoots } from '../scripts/games/kit/roots.js';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const RAW = read('../worlds/jiuding/levels/sadoushou.json');
const KIT = withRoots(RAW, read('../worlds/jiuding/creatures.json').creatures);
const lv = (id) => KIT.levels.find((l) => l.id === id);
const DT = 1 / 30;

/** Steps `g` by `bot` (none: stands, holding the stream as `hold`) until `until(g, events)` or `max` s; the events seen. */
function run(g, { bot = null, until = () => false, max = 400, hold = true, on = () => {} } = {}) {
  while (g.t < max) {
    if (bot) { const a = bot(g); aim(g, typeof a === 'object' ? a.x : a, hold); if (a?.zhen) setZhen(g, a.zhen); }
    step(g, DT);
    const evs = g.events.splice(0);
    for (const e of evs) on(e, g);
    if (until(g, evs)) return evs;
  }
  return [];
}

/* ── 五行卡 ── */

test('五行卡: a hit turns it along 相生, once a `turn` s; never within `lock` of the line; a hit never pays it', () => {
  const W = KIT.wuxing, g = newGame(KIT, lv('bz-jiangtang-wuxing'), { seed: 'wx' });
  const it = g.belt.find((x) => x.wx);
  assert.ok(it && W.turn > 0 && W.lock > 0, 'a 五行卡 on the belt, the kit\'s turn and lock');
  for (const o of g.belt) if (o !== it) o.gone = true;
  aim(g, colMid(it.col === 'L' ? 'R' : 'L'), false); // the squad's own stream off: only the shots this test throws
  const shoot = () => { g.shots.push({ x: colMid(it.col), z: it.z - 0.5, dmg: 1 }); step(g, DT); return g.events.splice(0); };
  it.z = 60;
  const el0 = it.wx;
  let ev = shoot();
  assert.equal(it.wx, FEEDS[el0], 'turned to the one it feeds');
  assert.ok(ev.some((e) => e.t === 'wx_turn' && e.el === FEEDS[el0]));
  shoot();
  assert.equal(it.wx, FEEDS[el0], 'a second hit within `turn` s: no turn');
  run(g, { until: (x) => x.t >= it.turnAt });
  it.z = 60;
  shoot();
  assert.equal(it.wx, FEEDS[FEEDS[el0]], 'after `turn` s it turns again');
  run(g, { until: (x) => x.t >= it.turnAt });
  it.z = W.lock - 1;
  const was = it.wx;
  shoot();
  assert.equal(it.wx, was, 'near the line it holds the face it will give');
  assert.ok(!it.gone && g.stats.turned === 2, 'never paid by a hit');
});

test('五行卡 taken: its element\'s power (the kit\'s table) fires and the squad takes the element', () => {
  const powerEvent = { bing: 'bing', huo: 'form', chuan: 'form', mu: 'mu', tu: 'tu' };
  for (const el of Object.keys(FEEDS)) {
    const g = newGame(KIT, lv('bz-jiangtang-wuxing'), { seed: `take|${el}` });
    const it = g.belt.find((x) => x.wx);
    it.wx = el;
    it.z = 0.05;
    g.wall.hp = g.wall.max - 30; // 土 has a wall to mend
    aim(g, colMid(it.col), false);
    step(g, DT);
    const fx = KIT.wuxing[el].fx;
    assert.equal(g.el, el, `${el}: the squad takes it`);
    assert.ok(g.events.some((e) => e.t === 'wx' && e.el === el), `${el}: its event`);
    assert.ok(g.events.some((e) => e.t === powerEvent[fx]), `${el}: its power ${fx} fires`);
  }
});

/* ── 奇正 ── */

test('奇正: 正 up its own column, × mul; 奇 main up its own and side up each other; the toggle never moves the aim', () => {
  const L = lv('bz-jiangtang-qizheng'), q = L.qizheng, g = newGame(KIT, L, { seed: 'zhen' });
  assert.equal(g.zhen, 'zheng', 'a 奇正 level starts 正');
  aim(g, colMid('L'));
  const base = () => dpsOf(g) / rateOf(g);
  const thrown = () => { // the shots thrown over a second (each new one as it leaves the squad)
    const seen = new Set(g.shots), out = [];
    for (let i = 0; i < 30; i += 1) { step(g, DT); for (const x of g.shots) if (!seen.has(x)) { seen.add(x); out.push(x); } }
    g.events.length = 0;
    return out;
  };
  let s = thrown();
  assert.ok(s.length && s.every((x) => x.zhen === 'zheng' && colOf(x.x) === 'L'), '正: one column');
  assert.ok(s.every((x) => Math.abs(x.dmg - base() * q.zheng.mul) < 1e-9), '正: × mul');
  const x0 = g.aimX;
  setZhen(g, 'qi');
  assert.equal(g.aimX, x0, 'the toggle never moves the aim');
  assert.deepEqual(g.events.splice(0), [{ t: 'zhen', zhen: 'qi' }]);
  setZhen(g, 'qi');
  assert.equal(g.events.length, 0, 'already 奇: nothing');
  s = thrown();
  assert.deepEqual([...new Set(s.map((x) => colOf(x.x)))].sort(), ['L', 'M', 'R'], '奇: all three columns');
  const main = s.filter((x) => colOf(x.x) === 'L'), side = s.filter((x) => colOf(x.x) !== 'L');
  assert.ok(main.every((x) => Math.abs(x.dmg - base() * q.qi.main) < 1e-9) && side.every((x) => Math.abs(x.dmg - base() * q.qi.side) < 1e-9), '奇: main and side');
  // a level without 奇正: no formation, the toggle does nothing
  const h = newGame(KIT, lv('bz-zhishi-huanming'), { seed: 'zhen' });
  setZhen(h, 'qi');
  assert.equal(h.zhen, null);
  assert.equal(h.events.length, 0);
});

test('奇正: a 正 shot goes through a group and on up the road (as 穿云)', () => {
  const g = newGame(KIT, lv('bz-jiangtang-qizheng'), { seed: 'pierce' });
  let through = false;
  run(g, { bot: () => ({ x: colMid('M'), zhen: 'zheng' }), until: (x) => (through = x.shots.some((s) => s.zhen === 'zheng' && s.past?.size)), max: 60 });
  assert.ok(through, 'a 正 shot past a group');
});

/* ── a 大妖's weak moment ── */

/** Wins in 20 of the human hand that reads the weak moment (`read`) against the same hand that never does. */
function readVsIgnore(id) {
  let reads = 0, ignores = 0;
  for (let i = 0; i < 20; i += 1) {
    if (sim(KIT, lv(id), humanBot(`lock|${i}`), { seed: `lock|${i}` }).won) reads += 1;
    if (sim(KIT, lv(id), humanBot(`lock|${i}`, { read: 0 }), { seed: `lock|${i}` }).won) ignores += 1;
  }
  return { reads, ignores };
}

test('蠪侄\'s heads (weak.js head): a hand that follows the true head beats one that ignores it', () => {
  const { reads, ignores } = readVsIgnore('bz-laolin-jiushou');
  assert.ok(reads >= 17 && reads - ignores >= 4, `reads ${reads}/20, ignores ${ignores}/20`);
});

test('合窳\'s cry (weak.js cry): a hand that strikes as it cries and clears its packs between beats one that ignores it', () => {
  const { reads, ignores } = readVsIgnore('bz-heisong-kusheng');
  assert.ok(reads >= 17 && reads - ignores >= 6, `reads ${reads}/20, ignores ${ignores}/20`);
});

/* ── rescue ── */

test('rescue: 鬿雀\'s 豆兵 struck free come back a tier up; kept till its time is up, gone; a level without rescue gives them back', () => {
  const carrierOf = (g, n) => { const o = { isBoss: false, id: 99, span: [-0.2, 0.2], front: 40, kind: 'qique' }; g.carried.push({ by: 'w99', n }); return o; };
  const g = newGame(KIT, lv('bz-yading-jiuren'), { seed: 'rescue' });
  const sq = g.squad;
  BEAST_DOES.drop(g, carrierOf(g, 5), { rescued: true });
  assert.equal(g.squad, sq + 5);
  assert.equal(g.tier, 1, 'a tier up');
  assert.ok(g.events.some((e) => e.t === 'rescue' && e.n === 5 && e.up));
  BEAST_DOES.drop(g, carrierOf(g, 4), {});
  assert.equal(g.squad, sq + 5, 'time up: gone');
  assert.equal(g.stats.gone, 4);
  assert.ok(g.events.some((e) => e.t === 'gone' && e.n === 4));
  const h = newGame(KIT, lv('bz-jiangtang-qizheng'), { seed: 'rescue' });
  BEAST_DOES.drop(h, carrierOf(h, 4), {});
  assert.equal(h.squad, h.level.squad + 4, 'no rescue: back as before');
  assert.equal(h.tier, 0);
  assert.ok(h.events.some((e) => e.t === 'drop'));
  // the human hand fires at the carrier: more struck free than lost
  let rescued = 0, gone = 0;
  for (let i = 0; i < 5; i += 1) { const r = sim(KIT, lv('bz-yading-jiuren'), humanBot(`lock|${i}`), { seed: `lock|${i}` }); rescued += r.stats.rescued; gone += r.stats.gone; }
  assert.ok(rescued > gone && rescued > 0, `rescued ${rescued}, gone ${gone}`);
});

/* ── 相克 ── */

test('相克: the squad\'s element on the 大妖\'s root weighs every blow; none taken, × 1; a level without ke, × 1; a kit not stamped is refused', () => {
  const L = lv('bz-zhangshui-xiangke');
  assert.throws(() => newGame(RAW, L, { seed: 'ke' }), /stamp the kit/);
  const g = newGame(KIT, L, { seed: 'ke' }), bs = { beast: L.boss.beast }, root = KIT.beasts[L.boss.beast].root;
  assert.equal(keOf(g, bs), 1, 'no element yet');
  const muls = Object.fromEntries(Object.keys(FEEDS).map((el) => { g.el = el; return [el, keOf(g, bs)]; }));
  const pow = L.ke.pow ?? 1;
  for (const [el, m] of Object.entries(muls)) assert.equal(m, clash(el, root) ** pow, el);
  assert.ok(Object.values(muls).some((m) => m > 1) && Object.values(muls).some((m) => m < 1), `one overcomes it, one is overcome (${JSON.stringify(muls)})`);
  const h = newGame(KIT, lv('bz-laolin-jiushou'), { seed: 'ke' });
  h.el = 'fire';
  assert.equal(keOf(h, { beast: 'longzhi' }), 1);
});

test('相克 lands: the same shot on the 大妖 takes what the element says — the one that overcomes it, the one it overcomes, none', () => {
  const L = lv('bz-zhangshui-xiangke'), root = KIT.beasts[L.boss.beast].root, pow = L.ke.pow ?? 1;
  const over = Object.keys(FEEDS).find((el) => clash(el, root) > 1), under = Object.keys(FEEDS).find((el) => clash(el, root) < 1);
  const blow = (el) => {
    const g = newGame(KIT, L, { seed: 'ke-blow' });
    run(g, { bot: BOTS.good, until: (x) => x.phase === 'boss' && x.bosses[0].mode === 'walk' && x.bosses[0].z < x.bosses[0].stand + 1 });
    const bs = g.bosses[0];
    g.el = el;
    aim(g, colMid('L'), false); // the squad's own stream off
    g.shots.length = 0;
    g.shots.push({ x: bs.x, z: bs.z - 0.5, dmg: 100 });
    step(g, DT);
    return g.events.find((e) => e.t === 'bosshit')?.d;
  };
  const none = blow(null);
  assert.ok(none > 0, 'a plain blow lands');
  assert.ok(Math.abs(blow(over) - none * clash(over, root) ** pow) < 1e-6, `${over} overcomes ${root}: × ${clash(over, root) ** pow}`);
  assert.ok(Math.abs(blow(under) - none * clash(under, root) ** pow) < 1e-6, `${root} overcomes ${under}: × ${clash(under, root) ** pow}`);
});

test('相克 bites: on 漳水 the hand that plays the 五行卡 for the element that overcomes the 大妖 wins far more than one that plays the other', () => {
  const L = lv('bz-zhangshui-xiangke'), root = KIT.beasts[L.boss.beast].root;
  const els = keEls(newGame(KIT, L, { seed: 'ke' }));
  assert.ok(clash(els.right, root) > 1 && clash(els.wrong, root) < 1, JSON.stringify(els));
  const wins = (ke) => { let w = 0; for (let i = 0; i < 20; i += 1) if (sim(KIT, L, humanBot(`lock|${i}`, { ke }), { seed: `lock|${i}` }).won) w += 1; return w; };
  const right = wins('right'), wrong = wins('wrong');
  assert.ok(right >= 16 && right - wrong >= 10, `${els.right} ${right}/20 vs ${els.wrong} ${wrong}/20`); // measured 18 vs 7
});

/* ── 冰夷双龙 stood ── */

test('a hold 大妖: shots push it, never harm it; a charge stood out of its column is one fewer; taken in it, none', () => {
  const L = lv('bz-zhangshui-zhidang'), g = newGame(KIT, L, { seed: 'hold' });
  run(g, { bot: BOTS.good, until: (x) => x.phase === 'boss' && x.bosses[0].mode === 'walk' });
  const bs = g.bosses[0];
  assert.equal(bs.hp, L.boss.hold, 'its bar: the charges to stand');
  let held = 0, stand = true, endsIn = 0, endsOut = 0, hpOff = false, last = bs.hp;
  run(g, {
    bot: (x) => {
      const c = x.bosses[0];
      if (c.mode === 'warn' || c.mode === 'rush') return stand ? colMid(c.col) : colMid(c.col === 'L' ? 'R' : 'L');
      return colMid('M');
    },
    on: (e) => {
      if (e.t === 'charge_end') { if (stand) endsIn += 1; else endsOut += 1; }
      if (e.t === 'held') held += 1;
      if (e.t === 'charge_end') stand = !stand;
    },
    until: (x) => { if (bs.hp !== last && !(bs.hp < last)) hpOff = true; last = bs.hp; return endsIn >= 2 && endsOut >= 2; },
    max: g.t + 200,
  });
  assert.ok(endsIn >= 2 && endsOut >= 2, 'charges stood in and out');
  assert.equal(held, endsOut, 'only those stood out of its column count');
  assert.equal(bs.hp, L.boss.hold - endsOut, 'its bar falls by them alone');
  assert.ok(!hpOff && g.stats.pushed > 0 && g.stats.bossDmg === 0, 'shots pushed it, harmed nothing');
  assert.ok(bs.z <= bs.stand, 'never pushed past where it stands');
});
