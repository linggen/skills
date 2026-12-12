// 守墙关 plays the 阵法 beasts' new skills (the realm pass, step 8): what each does is scripts/games/beast-skills.js's; here, that the engine
// (scripts/games/shouqiang/core.js) gives each its meaning on the wall and in the 药园's lanes — 眠 · 合围 · 大穰 · 俯击 · 食人 · 双龙 — and opens a
// skill only on a level of its realm. tests/beast-skills-one-place.test.mjs holds that nothing else decides them.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SKILLS } from '../scripts/games/beast-skills.js';
import { newGame, step, hurt, place, laneX, jieyinTarget } from '../scripts/games/shouqiang/core.js';

const KIT = JSON.parse(fs.readFileSync(new URL('../worlds/jiuding/levels/shouqiang.json', import.meta.url), 'utf8'));
// the 药园's four-alley wall (zl-fengtou-pig) and its lanes (yaoyuan-4): each field's own waves are laid on below
const WALL = KIT.levels.find((l) => l.id === 'zl-fengtou-pig'), LANE = KIT.levels.find((l) => l.id === 'yaoyuan-4');
const P = (id) => SKILLS[id].params;

/** A field on `base` with `waves`, the lead-in skipped and wave 1 on; the heroes held back unless `fight`. */
function field(base, waves, { realm = 'foundation-xiao', fight = false, seed = 'bs' } = {}) {
  const g = newGame(KIT, { ...base, waves, opening: false, leadSec: 0.01, realmPhase: realm, difficulty: 1 }, { seed });
  run(g, 0.05);
  assert.equal(g.phase, 'wave');
  if (!fight) { g.cool.sword = g.cool.fox = 1e9; }
  return g;
}
/** Run until `pred(g)` (events collected), at most `max` s. */
function until(g, pred, max = 60) {
  const seen = [];
  for (let t = 0; t < max && !pred(g, seen); t += 0.05) { step(g, 0.05); seen.push(...g.events); g.events.length = 0; }
  return seen;
}
/** `s` seconds of play (step() takes at most a quarter second a call). */
function run(g, s) { for (let t = 0; t < s - 1e-9; t += 0.05) step(g, 0.05); }
const of = (g, kind) => g.beasts.filter((b) => b.kind === kind && b.hp > 0);
const inReach = (g) => (b) => b.y >= (g.level.rangeY ?? -Infinity);

test('眠: the first blow lays a 犰狳 down — it stands, takes half, then walks on quicker; once only', () => {
  const g = field(WALL, [[['qiuyu', 1, 1, 0]]]);
  until(g, () => of(g, 'qiuyu')[0] && inReach(g)(of(g, 'qiuyu')[0]));
  const b = of(g, 'qiuyu')[0], y0 = b.y, hp0 = b.hp;
  hurt(g, b, 10, 'fox');
  assert.ok(g.events.some((e) => e.t === 'sleep' && e.id === b.id), 'it lies down');
  assert.equal(hp0 - b.hp, 10, 'the blow that lays it down lands whole');
  hurt(g, b, 10, 'fox');
  assert.equal(hp0 - 10 - b.hp, Math.round(10 * P('mian').takes), 'asleep it takes less');
  run(g, P('mian').for - 0.2);
  assert.equal(b.y, y0, 'asleep it does not walk');
  run(g, 0.4);
  const y1 = b.y; run(g, 1);
  assert.ok(b.y - y1 > b.speed * P('mian').after * 0.9, 'awake it walks quicker');
  g.events.length = 0; hurt(g, b, 1, 'fox');
  assert.ok(!g.events.some((e) => e.t === 'sleep'), 'it plays dead once');
});

test('合围: a 豺 off the road, once in reach, calls two up near the wall; they call none', () => {
  const g = field(WALL, [[['chai', 1, 1, 0]]]);
  const seen = until(g, (gg, s) => s.some((e) => e.t === 'skill'));
  const lead = of(g, 'chai')[0], calledAt = lead.y;
  assert.ok(seen.some((e) => e.t === 'skill' && e.skill === 'weihe' && e.id === lead.id));
  // the spots are told first (the play marks them), and the two come out there a beat later
  const told = seen.find((e) => e.t === 'flank' && e.id === lead.id);
  assert.ok(told && told.spots.length === P('weihe').n && told.in > 0, 'where they will come is told first');
  assert.equal(of(g, 'chai').length, 1, 'none out yet');
  until(g, () => of(g, 'chai').length > 1, told.in + 0.2);
  const two = of(g, 'chai').filter((c) => c !== lead);
  assert.equal(two.length, P('weihe').n);
  for (const s of told.spots) assert.ok(two.some((c) => Math.hypot(c.x - s.x, c.y - s.y) < 12), 'out where it was told');
  for (const c of two) {
    assert.ok(c.called && c.y > calledAt + 100 && c.y < g.level.wallY, 'behind, toward the wall');
    assert.equal(c.max, Math.round(lead.max * P('weihe').share), 'smaller');
  }
  until(g, () => false, 4);
  assert.equal(of(g, 'chai').length, 3, 'the called ones call no more');
});

test('合围 in the lanes: the two come out behind the first talisman of the lanes either side', () => {
  const g = field(LANE, [[['chai', 1, 1, 0, 2]]]);
  g.ling = 1000;
  for (const c of [1, 3]) { g.seedCool.jian = 0; assert.ok(place(g, 'jian', c, 3)); }
  const seen = until(g, (gg, s) => s.some((e) => e.t === 'skill'));
  const told = seen.find((e) => e.t === 'flank');
  assert.deepEqual(told.spots.map((p) => p.col).sort(), [1, 3], 'the lanes either side are told first');
  until(g, () => of(g, 'chai').some((c) => c.called), told.in + 0.2);
  const two = of(g, 'chai').filter((c) => c.called);
  assert.deepEqual(two.map((c) => c.col).sort(), [1, 3]);
  for (const c of two) assert.ok(c.y > g.units.find((u) => u.col === c.col).y, 'between the talisman and the wall');
});

test('大穰: the beasts about a 当康 mend; one out of its reach does not', () => {
  const g = field(WALL, [[['dangkang', 1, 1, 0], ['yezhu', 2, 0.01, 0]]]);
  until(g, () => g.beasts.length === 3);
  const [d] = of(g, 'dangkang'), [a, b] = of(g, 'yezhu');
  Object.assign(a, { x: d.x + 40, y: d.y }); Object.assign(b, { x: d.x + P('darang').r + 80, y: d.y });
  a.hp = b.hp = 1;
  g.beasts.forEach((x) => { x.stunT = 99; });
  run(g, 2);
  assert.ok(Math.abs(a.hp - (1 + a.max * P('darang').share * 2)) < a.max * 0.05, `mends ${P('darang').share * 100}% a second (${a.hp})`);
  assert.equal(b.hp, 1);
});

test('俯击: a 苍鹰 flies, stands in the air once in reach, then stoops — the nearest defender stands idle', () => {
  const g = field(WALL, [[['cangying', 1, 1, 0]]], { fight: true });
  g.cool.sword = g.cool.fox = 1e9;
  const [h] = of(g, 'cangying');
  assert.ok(h.fly, 'in the air');
  const seen = until(g, (gg, s) => s.some((e) => e.t === 'still'));
  const hover = seen.findIndex((e) => e.t === 'skill' && e.skill === 'fuji');
  assert.ok(hover >= 0);
  const still = seen.find((e) => e.t === 'still');
  assert.ok(['xm', 'yy'].includes(still.tower));
  assert.ok(g.still[still.tower] > P('fuji').still - 0.1);
  // a stilled 小满 throws nothing
  g.cool.sword = 0; g.main = 'jian'; g.still.xm = 1; g.events.length = 0;
  run(g, 0.5);
  assert.ok(!g.events.some((e) => e.t === 'cast' && e.kind === 'sword'), 'no sword while he stands idle');
  run(g, 1);
  assert.ok(g.events.some((e) => e.t === 'cast' && e.kind === 'sword'), 'and he throws again after');
});

test('俯击 in the lanes: the talisman it stoops on goes quiet a beat', () => {
  const g = field(LANE, [[['cangying', 1, 1, 0, 2]]]);
  g.ling = 1000;
  const u = place(g, 'jian', 2, 2);
  until(g, (gg, s) => s.some((e) => e.t === 'still'));
  assert.ok(u.stillT > P('fuji').still - 0.2);
});

test('食人: a 鬿雀 at the wall carries off one of 小满\'s 符 — that line stops — and lets go when struck hard; he holds it tight after', () => {
  const g = field(WALL, [[['qique', 1, 1, 0]]]);
  g.skills['huo-blast'] = 2; g.cool.huo = 1e9; // he holds the line; nothing thrown at the bird
  const seen = until(g, (gg, s) => s.some((e) => e.t === 'snatch'));
  const s = seen.find((e) => e.t === 'snatch');
  assert.equal(g.taken.line, 'huo', 'the line he holds most of');
  const [q] = of(g, 'qique');
  hurt(g, q, 1, 'fox');
  assert.ok(g.taken, 'a graze does not shake it loose');
  hurt(g, q, Math.ceil(q.max * P('shiren').drop), 'fox');
  assert.equal(g.taken, null, 'struck hard, it lets go');
  assert.ok(g.events.some((e) => e.t === 'drop' && e.id === s.id));
  assert.ok(g.held > g.t, 'and he holds it tight a while');
});

test('食人 in the lanes: the talisman carried off neither shoots nor blocks; struck, the bird drops it back', () => {
  const g = field(LANE, [[['qique', 1, 1, 0, 2]]]);
  g.ling = 1000;
  const u = place(g, 'jian', 2, 3);
  until(g, (gg, s) => s.some((e) => e.t === 'snatch'));
  assert.ok(u.carried != null);
  const [q] = of(g, 'qique');
  hurt(g, q, Math.ceil(q.max * P('shiren').drop), 'fox');
  assert.equal(u.carried, null);
});

test('双龙: two heads; one down and the other standing pulls it up after a while, at most twice; both down together stay down', () => {
  const g = field(WALL, [[['shuanglong', 1, 1, 0]]]);
  until(g, () => g.beasts.length === 2, 2);
  const [a, b] = of(g, 'shuanglong');
  assert.ok(a && b, 'one spawn, two heads');
  [a, b].forEach((x) => { x.y = 400; x.stunT = 999; });
  hurt(g, a, a.hp + 1, 'fox');
  until(g, () => false, P('shuanglong').within - 0.5);
  assert.ok(!g.beasts.includes(a) || a.hp <= 0, 'not yet');
  const seen = until(g, (gg, s) => s.some((e) => e.t === 'revive'), 2);
  assert.ok(seen.some((e) => e.t === 'revive' && e.id === a.id), 'pulled back up');
  assert.equal(a.hp, Math.round(a.max * P('shuanglong').back));
  hurt(g, a, a.hp + 1, 'fox'); until(g, () => false, P('shuanglong').within + 0.5);
  hurt(g, a, a.hp + 1, 'fox'); until(g, () => false, P('shuanglong').within + 0.5);
  assert.equal(of(g, 'shuanglong').length, 1, `no more than ${P('shuanglong').times} times`);
  hurt(g, b, b.hp + 1, 'fox');
  run(g, 0.1);
  assert.equal(g.beasts.length, 0);
});

test('眠 in the lanes: the first blow lays a 犰狳 down where it stands in its lane; it takes less, then walks on quicker', () => {
  const g = field(LANE, [[['qiuyu', 1, 1, 0, 2]]]);
  until(g, () => of(g, 'qiuyu')[0] && inReach(g)(of(g, 'qiuyu')[0]));
  const b = of(g, 'qiuyu')[0], hp0 = b.hp;
  hurt(g, b, 10, 'fox');
  assert.ok(g.events.some((e) => e.t === 'sleep' && e.id === b.id), 'it lies down');
  hurt(g, b, 10, 'fox');
  assert.equal(hp0 - 10 - b.hp, Math.round(10 * P('mian').takes), 'asleep it takes less');
  const y0 = b.y;
  run(g, P('mian').for - 0.3);
  assert.equal(b.y, y0, 'asleep it holds its place in the lane');
  assert.equal(b.col, 2, 'in its own lane');
  run(g, 0.5);
  const y1 = b.y; run(g, 1);
  assert.ok(b.y - y1 > 0, 'awake it walks on');
});

test('大穰 in the lanes: a 当康 mends the beast in the next lane; one two lanes off (out of its reach) it does not', () => {
  const g = field(LANE, [[['dangkang', 1, 1, 0, 2], ['yezhu', 1, 1, 0, 3], ['yezhu', 1, 1, 0, 0]]]);
  until(g, () => g.beasts.length === 3);
  const [d] = of(g, 'dangkang'), near = of(g, 'yezhu').find((x) => x.col === 3), far = of(g, 'yezhu').find((x) => x.col === 0);
  for (const x of [near, far]) { x.y = d.y; x.hp = 1; }
  assert.ok(Math.abs(near.x - d.x) <= P('darang').r && Math.abs(far.x - d.x) > P('darang').r, 'the lanes are where the test says');
  g.beasts.forEach((x) => { x.stunT = 99; });
  run(g, 2);
  assert.ok(near.hp > 1 + near.max * P('darang').share, `the next lane mends (${near.hp})`);
  assert.equal(far.hp, 1);
});

test('双龙 in the lanes: the second head walks the next lane; one down, the other standing pulls it up in its own lane', () => {
  const g = field(LANE, [[['shuanglong', 1, 1, 0, 2]]]);
  until(g, () => g.beasts.length === 2, 2);
  const [a, b] = of(g, 'shuanglong');
  assert.equal(Math.abs(a.col - b.col), 1, 'side by side, a lane apart');
  assert.ok(b.second && !a.second, 'the second head is marked (the play draws it as its row\'s `twinArt`)');
  [a, b].forEach((x) => { x.y = 420; x.stunT = 999; });
  const col = a.col;
  hurt(g, a, a.hp + 1, 'fox');
  const seen = until(g, (gg, s) => s.some((e) => e.t === 'revive'), P('shuanglong').within + 1);
  assert.ok(seen.some((e) => e.t === 'revive' && e.id === a.id), 'pulled back up');
  assert.equal(a.col, col, 'back in its own lane');
  assert.equal(a.x, laneX(g, col), 'where its lane is');
});

test('双龙 on the wall: the second head is set beside the first, marked as the other dragon', () => {
  const g = field(WALL, [[['shuanglong', 1, 1, 0]]]);
  until(g, () => g.beasts.length === 2, 2);
  const [a, b] = of(g, 'shuanglong');
  assert.ok(b.second && !a.second);
  assert.ok(KIT.beasts.shuanglong.twinArt, 'the row names the other dragon\'s art');
});

test('双龙 and 结印: a spell goes to the head standing stronger (the pair falls together; a weak one felled first is pulled up)', () => {
  const g = field(WALL, [[['shuanglong', 1, 1, 0]]]);
  until(g, () => g.beasts.length === 2, 2);
  const [a, b] = of(g, 'shuanglong');
  [a, b].forEach((x) => { x.y = 500; x.stunT = 999; });
  a.hp = 10; b.hp = b.max;
  assert.equal(jieyinTarget(g)?.id, b.id);
  a.hp = a.max; b.hp = 10;
  assert.equal(jieyinTarget(g)?.id, a.id);
});

test('a skill opens only on a level of its realm: a 鬿雀 on a 中 level snatches nothing; a 犰狳 on a 零 level does not play dead', () => {
  const g = field(WALL, [[['qique', 1, 1, 0]]], { realm: 'qi-zhong' });
  g.skills['huo-blast'] = 1; g.cool.huo = 1e9;
  const seen = until(g, () => g.wall < g.wallMax - 30, 40);
  assert.ok(!seen.some((e) => e.t === 'snatch'));
  const z = field(WALL, [[['qiuyu', 1, 1, 0]]], { realm: 'qi-zero' });
  until(z, () => of(z, 'qiuyu')[0] && inReach(z)(of(z, 'qiuyu')[0]));
  hurt(z, of(z, 'qiuyu')[0], 5, 'fox');
  assert.ok(!z.events.some((e) => e.t === 'sleep'));
});
