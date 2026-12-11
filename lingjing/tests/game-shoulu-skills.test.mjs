// 守家 plays the realm pass's beast skills (stage two, 2026-12-10; Hanli: 「你过一遍小游戏吧, 按照境界, 妖, 和技能等都对上. 小游戏提高
// 一点花样, 和可玩性」): 眠 (犰狳), 合围 (豺), 大穰 (当康), 俯击 (苍鹰), 食人 (鬿雀, 大成), 双龙 (冰夷双龙, 筑基 — 瓦砾's 大妖). What each does is beast-skills.js's (the one place); here
// is what it means on a road of talismans, and that each opens only at its realm (the row's `realmPhase`, written back from the
// levels table). Design: ~/.cache/linggen-tasks/lingjing-realm/design.md § 3; doc/games.md § 守家.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOES, SKILLS } from '../scripts/games/beast-skills.js';
import { BEASTS, BEAST_DOES, TOWERS, beastsOf, build, fliesOn, levelsFrom, newGame, openOn, sell, spawnAt, step, upgrade } from '../scripts/games/shoulu/core.js';

const table = JSON.parse(readFileSync(new URL('../worlds/jiuding/games.json', import.meta.url), 'utf8')).games.find((g) => g.id === 'shoulu' && g.levels);
const levels = levelsFrom(table);
const base = levels.find((l) => l.id === 'zl-year-kanlu');
/** A quiet board at `realm`: no waves called, money to build. */
function board(realm, extra = {}) {
  const g = newGame({ ...base, realmPhase: realm, ...extra }, { seed: 'sk', headless: true });
  g.nextTimer = 1e9; g.money = 1e4;
  return g;
}
const run = (g, s) => { for (let i = 0; i < s * 30 && !g.over; i += 1) step(g, 1 / 30); };

test('the engine says what every thing a skill may do means here (an exhaustive table)', () => {
  assert.deepEqual(Object.keys(BEAST_DOES).sort(), [...DOES].sort());
  const mine = new Set(Object.values(BEASTS).flatMap((b) => b.skills ?? []));
  for (const id of mine) assert.ok(SKILLS[id].in.includes('shoulu'), `${id}: played by 守家`);
  assert.ok(mine.has('shuanglong'), '双龙: 守家\'s since 瓦砾 brings 冰夷双龙');
});

test('a skill opens at its realm: 眠 from 小, 合围 · 大穰 · 俯击 from 中; no realm (a 兽潮 night) — every one the row names', () => {
  assert.deepEqual(openOn({ realmPhase: 'qi-zero' }, 'qiuyu'), []);
  assert.deepEqual(openOn({ realmPhase: 'qi-xiao' }, 'qiuyu'), ['mian', 'jinke']);
  assert.deepEqual(openOn({ realmPhase: 'qi-xiao' }, 'chai'), []);
  assert.deepEqual(openOn({ realmPhase: 'qi-zhong' }, 'chai'), ['weihe']);
  assert.deepEqual(openOn({}, 'cangying'), ['fuji']);
  assert.equal(fliesOn({ realmPhase: 'qi-zhong' }, 'cangying'), true, '苍鹰 flies by its 俯击');
  assert.equal(fliesOn({ realmPhase: 'qi-xiao' }, 'cangying'), false);
  assert.equal(fliesOn({ realmPhase: 'qi-zero' }, 'qique'), true, '鬿雀 flies by its row');
});

test('眠: a 犰狳 hit the first time lies down a moment, takes less, then walks on quicker; at 零 it does not', () => {
  const g = board('qi-xiao'), b = spawnAt(g, 'qiuyu', 120);
  b.hp = b.max = 1e5;
  g.proj.push({ k: 'sword', x: b.x, y: b.y, t: b, lx: b.x, ly: b.y, speed: 1, dmg: 10, ang: 0 });
  step(g, 1 / 30);
  assert.ok(b.sleepT > 0, 'asleep');
  const d0 = b.d;
  const was = b.hp;
  g.proj.push({ k: 'fire', x: b.x, y: b.y, t: b, lx: b.x, ly: b.y, speed: 1, dmg: 100, splash: 10, ang: 0 });
  step(g, 1 / 30);
  assert.ok(Math.abs(was - b.hp - 100 * SKILLS.mian.params.takes) < 1e-6, `asleep it takes ${SKILLS.mian.params.takes}: ${was - b.hp}`);
  run(g, 1);
  assert.ok(Math.abs(b.d - d0) < 1e-6, 'it lies still');
  run(g, SKILLS.mian.params.for);
  const at = b.d; run(g, 1);
  assert.ok(b.d - at > b.speed * 0.98 * SKILLS.mian.params.after * 0.99, 'awake, a little quicker');
  const z = board('qi-zero'), c = spawnAt(z, 'qiuyu', 120);
  c.hp = c.max = 1e5;
  z.proj.push({ k: 'sword', x: c.x, y: c.y, t: c, lx: c.x, ly: c.y, speed: 1, dmg: 10, ang: 0 });
  step(z, 1 / 30);
  assert.ok(!(c.sleepT > 0), 'at 零 no 眠');
});

test('合围: a 豺 that comes into a talisman\'s reach calls two more up on the road past that talisman — weaker, and they call none', () => {
  const g = board('qi-zhong');
  assert.ok(build(g, 2, 'jian'));
  const b = spawnAt(g, 'chai', 0);
  b.hp = b.max = 1e5;
  for (let i = 0; i < 30 * 20 && g.beasts.length < 2; i += 1) step(g, 1 / 30);
  const called = g.beasts.filter((x) => x !== b);
  assert.equal(called.length, SKILLS.weihe.params.n, 'two come up');
  for (const c of called) {
    assert.ok(c.called && c.type === 'chai' && c.d > b.d, 'ahead of it, past the talisman');
    assert.ok(c.d <= g.L.road.len * 0.7 + 14 * SKILLS.weihe.params.n, 'never at the furnace\'s door');
    assert.ok(Math.abs(c.max - Math.round(BEASTS.chai.hp * g.L.hpMul * g.L.diff * (1 + g.L.hpScale * (g.wave - 1)) * SKILLS.weihe.params.share)) <= 1, 'weaker');
  }
  for (const c of called) c.hp = c.max = 1e5;
  run(g, 3);
  assert.equal(g.beasts.length, 3, 'the called ones call none');
});

test('大穰: a 当康 mends the beasts round it; strike it first', () => {
  const g = board('qi-zhong'), k = spawnAt(g, 'dangkang', 100), y = spawnAt(g, 'yezhu', 110);
  k.speed = y.speed = 0;
  y.hp = y.max * 0.5;
  run(g, 2);
  assert.ok(y.hp > y.max * 0.5 + y.max * 0.04, `mended: ${(y.hp / y.max).toFixed(2)}`);
});

test('俯击: a 苍鹰 flies at 中, hangs over a talisman that reaches it, then stoops — that talisman goes quiet', () => {
  const g = board('qi-zhong', { air: [300, -40] });
  const spot = g.L.spots.reduce((m, s, i) => (Math.hypot(s[0] - g.L.furn.x, s[1] - g.L.furn.y) < Math.hypot(g.L.spots[m][0] - g.L.furn.x, g.L.spots[m][1] - g.L.furn.y) ? i : m), 0);
  assert.ok(build(g, spot, 'jian'));
  const b = spawnAt(g, 'cangying', 0);
  b.hp = b.max = 1e5;
  assert.ok(b.fly, 'in the air');
  let hung = false;
  for (let i = 0; i < 30 * 30 && !(g.towers[spot].stillT > 0); i += 1) { step(g, 1 / 30); hung ||= b.z > 0; }
  assert.ok(hung, 'it hung up there first');
  assert.ok(g.towers[spot].stillT > 0, 'the talisman went quiet');
  const cd = g.towers[spot].cd;
  step(g, 1 / 30);
  assert.equal(g.towers[spot].cd, cd - 1 / 30, 'a quiet talisman does not fire');
  assert.ok(TOWERS.jian.air);
});

test('a level that sends a flier (by its row or by a skill open there) has a line for it (`air`)', () => {
  for (const l of levels) for (const t of beastsOf(l)) if (fliesOn(l, t)) assert.ok(Array.isArray(l.air), `${l.id}: ${t} flies, so the row names \`air\``);
});

/** A 大成 board with one talisman on the spot nearest the bird's line, and a 鬿雀 flying at it. */
function snatchBoard(realm, lvl = 0) {
  const g = board(realm, { air: [300, -40] });
  const line = (s) => Math.abs(s[0] - 300 - (g.L.furn.x - 300) * ((s[1] + 40) / (g.L.furn.y + 40))); // off the bird's straight line
  const spot = g.L.spots.reduce((m, s, i) => (line(s) < line(g.L.spots[m]) ? i : m), 0);
  assert.ok(build(g, spot, 'jian'));
  g.towers[spot].lvl = lvl;
  const b = spawnAt(g, 'qique', 0);
  b.hp = b.max = 1e5; // it lives through the swords
  return { g, b, spot };
}

test('食人 (大成): a 鬿雀 carries off a talisman not yet upgraded — quiet under it, no selling it — then lets go; at 中 it does not', () => {
  assert.deepEqual(openOn({ realmPhase: 'qi-zhong' }, 'qique'), []); // (飞 is its row's: it flies at any realm)
  assert.deepEqual(openOn({ realmPhase: 'qi-da' }, 'qique'), ['fei', 'shiren']);
  const { g, b, spot } = snatchBoard('qi-da');
  const tw = g.towers[spot];
  for (let i = 0; i < 30 * 40 && tw.carried == null && !b.dead; i += 1) step(g, 1 / 30);
  assert.equal(tw.carried, b.id, 'carried off');
  const cd = tw.cd;
  step(g, 1 / 30);
  assert.equal(tw.cd, cd, 'a carried talisman does nothing');
  assert.equal(sell(g, spot), false, 'nor can it be sold');
  g.money = 1e4;
  assert.equal(upgrade(g, spot), false, 'nor upgraded');
  run(g, SKILLS.shiren.params.for + 0.2);
  assert.equal(tw.carried, null, 'its time up, it lets go');
  assert.ok(tw.back, 'back on its spot for good');
  const z = snatchBoard('qi-zhong');
  for (let i = 0; i < 30 * 40 && !z.b.dead && z.b.d < z.b.len - 1; i += 1) { step(z.g, 1 / 30); assert.equal(z.g.towers[z.spot].carried, undefined, 'at 中 no 食人'); }
});

test('食人: struck hard it lets go; an upgraded talisman is never taken; one a wave; the bird in the furnace drops it', () => {
  const { g, b, spot } = snatchBoard('qi-da');
  const tw = g.towers[spot];
  for (let i = 0; i < 30 * 40 && tw.carried == null; i += 1) step(g, 1 / 30);
  assert.equal(tw.carried, b.id);
  g.proj.push({ k: 'sword', x: b.x, y: b.y, t: b, lx: b.x, ly: b.y, speed: 1, dmg: b.max * SKILLS.shiren.params.drop + 1, ang: 0 });
  step(g, 1 / 30);
  assert.equal(tw.carried, null, 'struck hard, it lets go');
  const up = snatchBoard('qi-da', 1);
  for (let i = 0; i < 30 * 40 && !up.b.dead && up.b.d < up.b.len - 1; i += 1) { step(up.g, 1 / 30); assert.equal(up.g.towers[up.spot].carried, undefined, 'upgraded: held fast'); }
  const two = snatchBoard('qi-da');
  two.g.L.spots.forEach((_, i) => build(two.g, i, 'jian')); // a talisman on every spot, every one takeable
  const c = spawnAt(two.g, 'qique', 0); c.hp = c.max = 1e5;
  let most = 0;
  const taken = new Set();
  for (let i = 0; i < 30 * 40 && !two.b.dead && two.b.d < two.b.len - 1; i += 1) {
    step(two.g, 1 / 30);
    two.g.towers.forEach((t, k) => { if (t?.carried != null) taken.add(k); });
    most = Math.max(most, two.g.towers.filter((t) => t?.carried != null).length);
  }
  assert.equal(most, 1, 'one carried at a time');
  assert.equal(taken.size, 1, 'one a wave, though two birds flew the line');
  const leak = snatchBoard('qi-da');
  leak.g.L.waves = []; // no wave to call: only the bird
  for (let i = 0; i < 30 * 40 && leak.g.towers[leak.spot].carried == null; i += 1) step(leak.g, 1 / 30);
  leak.b.d = leak.b.len - 1;
  const lt = leak.g.towers[leak.spot];
  lt.carried = leak.b.id; // still held as it dives in
  run(leak.g, 0.5);
  assert.equal(lt.carried, null, 'into the furnace, it is let go');
});

/** A 筑基 board with 冰夷双龙 on the road (its spawn makes the pair) — no talisman, so nothing but the test strikes them. */
function dragons() {
  const g = board('foundation-xiao');
  spawnAt(g, 'shuanglong', 200);
  const a = g.beasts.find((x) => !x.second), b = g.beasts.find((x) => x.second);
  a.d = 200; b.d = 170; a.speed = b.speed = 0;
  step(g, 1 / 30); // placed where they stand
  return { g, a, b };
}
const P = SKILLS.shuanglong.params;
/** A sword that fells `b` on the next step. */
const fell = (g, b) => { g.proj.push({ k: 'sword', x: b.x, y: b.y, t: b, lx: b.x, ly: b.y, speed: 1, dmg: b.hp + 1, ang: 0 }); step(g, 1 / 30); };

test('双龙: 冰夷双龙 comes as two heads, one pair, the second drawn as its row\'s `twinArt`, as tough as the first, walking with it', () => {
  assert.deepEqual(openOn({ realmPhase: 'qi-da' }, 'shuanglong'), [], 'below 筑基 no 双龙');
  assert.deepEqual(openOn({ realmPhase: 'foundation-xiao' }, 'shuanglong'), ['shuanglong']);
  assert.ok(BEASTS.shuanglong.twinArt && BEASTS.shuanglong.boss);
  const { g, a, b } = dragons();
  assert.equal(g.beasts.filter((x) => x.type === 'shuanglong').length, 2, 'two heads, one spawn');
  assert.ok(b.second && !a.second, 'the second head is marked (draw.js draws it as `twinArt`)');
  assert.ok(b.called, 'the second starts no skill of its own (no third head)');
  assert.equal(b.max, a.max);
  const c = board('foundation-xiao');
  spawnAt(c, 'shuanglong', 0);
  assert.equal(c.beasts[0].speed, c.beasts[1].speed, 'the two walk together');
  assert.equal(a.sk.shuanglong.twin, b.id);
  assert.equal(b.sk.shuanglong.twin, a.id);
});

test('双龙: one head struck down while the other stands is pulled back up after `within` s at `back` of its life, paying nothing again; no more than `times`', () => {
  const { g, a, b } = dragons();
  const money = g.money;
  fell(g, a);
  assert.ok(a.dead && g.fallen.includes(a), 'down, and kept');
  assert.equal(g.money, money + a.reward, 'its first fall pays');
  run(g, P.within - 0.5);
  assert.ok(a.dead, 'not yet');
  run(g, 1);
  assert.ok(!a.dead && g.beasts.includes(a) && !g.fallen.includes(a), 'pulled back up');
  assert.equal(a.hp, Math.round(a.max * P.back));
  const again = g.money;
  fell(g, a);
  assert.equal(g.money, again, 'pulled up, it pays nothing a second time');
  run(g, P.within + 0.5);
  assert.ok(!a.dead, 'twice');
  fell(g, a);
  run(g, P.within + 0.5);
  assert.ok(a.dead, `no more than ${P.times} times`);
});

test('双龙: both heads down — the pair is gone and the board can be won; a head into the furnace is never pulled up', () => {
  const { g, a, b } = dragons();
  g.L.waves = []; g.wave = 0;
  fell(g, a);
  fell(g, b);
  assert.deepEqual(g.fallen, [], 'its other head gone too: down for good');
  assert.equal(g.over, 'win');
  const f = dragons();
  f.a.d = f.a.len;
  step(f.g, 1 / 30);
  assert.ok(f.a.dead && !f.g.fallen.includes(f.a), 'into the furnace: not kept');
  run(f.g, P.within + 1);
  assert.ok(f.a.dead, 'never pulled back up');
});

test('漳水岸 (the branch ladder\'s 筑基 step, since the 守家 rebuild) brings 冰夷双龙 as its 大妖', () => {
  const wali = levels.find((l) => l.id === 'sj-zhangshui-shuanglong');
  assert.equal(wali.realmPhase, 'foundation-xiao');
  assert.ok(wali.waves.at(-1).some(([t]) => t === 'shuanglong'));
});
