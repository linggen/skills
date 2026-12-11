// 手印阶梯 (Hanli 2026-12-10, 灵境): 「手印, 在每个小游戏, 每次施法用固定的一个吧」 · 「结印, 可以逐步增加复杂度, 后面可以结2到3个
// 手印出一个法术」 · 「也可以1个手印, 最多3个, 最后一, 两关」 · 「就算筑基了也不必每次都3个, 大部分时间1个, 2个的少数, 3个的偶尔
// 出现即可」 · 「手印越复杂, 法术越强大, 对应要打的妖也相应的强大」. The three 阵法 (守家 · 守墙关 · 撒豆布阵): each level that offers
// a seal names ONE move, its `cast` (games/jieyin/cast.js; the 图谱 reads it through tupu-catalog.js sealsOf), and the levels
// together climb: mostly one seal, a few two, three only at a game's last levels, each seal open at the level's realm, every
// 文 of the 印谱 used somewhere, a stronger beast to cast at where the spell takes more seals, none on 今线.
// Design: ~/.cache/linggen-tasks/lingjing-realm/design.md § 2; lingjing/doc/design.md § 图谱 (sealsOf), doc/games.md § 结印.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { huiTable, kitIdsOf } from '../scripts/arcade-catalog.js';
import { levelDef, readThings, sealRealms, sealsOf, tablesOf, tupuContext } from '../scripts/tupu-catalog.js';
import { BEASTS, callWave, levelsFrom, newGame as homeGame, step as homeStep } from '../scripts/games/shoulu/core.js';
import { newGame as wallGame, withRoots } from '../scripts/games/shouqiang/core.js';
import { bossRows, newGame as beanGame } from '../scripts/games/sadoushou/core.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), table = huiTable(book, read(`${W}levels/rhythm.json`));
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const tasks = tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []);
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm: read(`${W}levels/rhythm.json`), things: readThings(reg, (f) => read(`${W}${f}`)),
  ladder: read(`${W}ladder.json`), tasks, levels: read(`${W}levels.json`), fights: read(`${W}levels/kapai.json`) });
const jy = kits.jieyin;

const GAMES = ['shoulu', 'shouqiang', 'sadoushou'];
/** A level offers 结印 at all: 守家 every level; 守墙关 unless its `jieyin` is false; 撒豆布阵 where it has a `jieyin`. */
const hosts = (game, def) => (game === 'shoulu' ? true : game === 'shouqiang' ? def.jieyin !== false : Boolean(def.jieyin));
/** On 今线 (沈芒's side line: his realm is not 小满's). */
const jin = (row) => ctx.realms.get(row.realm)?.line === 'jin';
/** How many seals a move takes: a 大招 its sequence, a 小招 or a 法术 one. */
const sealCount = (id) => (jy.doufa.da[id] ? jy.moves[jy.doufa.da[id].move].phone.length : 1);

/* The seal-offering levels of each game, in levels.json order: { game, row, def, line, rank, cast, n }. Its line: the 游戏厅's
   ladder (`story` null) or the story's; its rank: its realm's on the scale. */
const rows = ctx.levels?.levels ?? read(`${W}levels.json`).levels;
const offering = rows.filter((r) => GAMES.includes(r.game)).map((row) => ({ row, def: levelDef(ctx, row.game, row.level) }))
  .filter(({ row, def }) => def && hosts(row.game, def))
  .map(({ row, def }) => ({ game: row.game, row, def, line: def.story ? 'story' : 'ladder', rank: ctx.realms.get(row.realm)?.rank ?? -1, cast: def.cast ?? null, n: def.cast ? sealCount(def.cast) : 0 }));
const casting = (game) => offering.filter((l) => l.game === game && !jin(l.row));

test('each seal-offering level names exactly one cast, of its host\'s rows, at most three seals; 今线 names none and offers none', () => {
  for (const game of GAMES) assert.ok(casting(game).length >= 10, `${game}: its levels are read (${casting(game).length})`);
  for (const l of offering) {
    const offered = sealsOf(ctx, { game: l.game, def: l.def });
    if (jin(l.row)) { assert.equal(l.cast, null, `${l.row.id}: 今线 names none`); assert.deepEqual(offered, [], `${l.row.id}: 今线 offers none`); continue; }
    assert.ok(l.cast, `${l.row.id}: names its cast`);
    assert.deepEqual(offered.map((m) => m.id), [l.cast], `${l.row.id}: offers it alone`);
    assert.ok(l.n >= 1 && l.n <= 3, `${l.row.id}: ${l.n} seals`);
    assert.ok(offered[0].phone.length <= 3 && offered[0].desk.length <= 3, `${l.row.id}: ≤ 3 on a phone and a Mac`);
    const early = sealsOf(ctx, { game: l.game, def: l.def, learned: false }).map((m) => m.id);
    assert.ok(early.length === 1 && [l.cast, 'feijian'].includes(early[0]), `${l.row.id}: before 古六's 掐诀, a dock still (its cast, or 飞剑 standing in): ${early}`);
  }
});

test('most levels one seal (≥ 60%), two a few (≤ 30%), in each game', () => {
  for (const game of GAMES) {
    const ls = casting(game), share = (k) => ls.filter((l) => l.n === k).length / ls.length;
    assert.ok(share(1) >= 0.6, `${game}: one seal ${Math.round(share(1) * 100)}%`);
    assert.ok(share(2) <= 0.3, `${game}: two seals ${Math.round(share(2) * 100)}%`);
    assert.ok(share(2) > 0 && share(3) > 0, `${game}: the ladder climbs to two and three`);
  }
});

test('three seals only at a game\'s last two levels of its line (by realm, then the series\' order)', () => {
  for (const game of GAMES) for (const line of ['ladder', 'story']) {
    const ls = casting(game).filter((l) => l.line === line).map((l, i) => ({ ...l, i })).sort((a, b) => a.rank - b.rank || a.i - b.i);
    ls.forEach((l, k) => { if (l.n === 3) assert.ok(k >= ls.length - 2, `${game} ${line}: ${l.row.id} is ${k + 1} of ${ls.length}`); });
  }
});

test('every seal of a cast is open at the level\'s realm (sealRealms: the 掐诀 marks\' 回, or from the start), on a phone and a Mac', () => {
  const opens = sealRealms(ctx);
  for (const game of GAMES) for (const l of casting(game)) {
    const [m] = sealsOf(ctx, { game, def: l.def });
    for (const seal of [...m.phone, ...m.desk]) {
      const at = opens[seal] ? ctx.realms.get(opens[seal]) : null;
      assert.ok(!at || at.rank <= l.rank, `${l.row.id} (${l.row.realm}): ${seal} opens at ${opens[seal]}`);
    }
  }
});

test('every 文 of the 印谱 is cast on some level (the 11-21 「每个手印都在游戏里用到」, held across the levels now)', () => {
  const wen = new Set(read(`${W}chuanyin.json`).book.map((r) => r.figures.at(-1))); // a row teaches its last figure; those before are the hand's way there
  const used = new Set(GAMES.flatMap((game) => casting(game).flatMap((l) => sealsOf(ctx, { game, def: l.def }).flatMap((m) => [...m.phone, ...m.desk]))));
  assert.ok(wen.size >= 5, `the book's 文 are read: ${[...wen]}`);
  for (const w of wen) assert.ok(used.has(w), `${w}: no level casts it`);
});

/* The beast a level's dock opens for, its life as the engine gives it: 守家 its last wave's elites and 大妖 (spawned); 守墙关
   its 大妖 or 头目 (the kit's row × hpMul × difficulty × bossHp, core.js spawn); 撒豆布阵 its boss rows × difficulty. */
const homeRows = levelsFrom(reg.games.find((g) => g.id === 'shoulu' && Array.isArray(g.levels)));
const wallKit = withRoots(kits.shouqiang, read(`${W}creatures.json`).creatures);
function targetHp(game, def) {
  if (game === 'shoulu') {
    const g = homeGame(homeRows.find((r) => r.id === def.id), { seed: 'ladder', headless: true });
    for (let w = 0; w < def.waves.length; w += 1) { g.queue.length = 0; callWave(g); }
    g.t = 1e6; homeStep(g, 1 / 30);
    return Math.max(0, ...g.beasts.filter((b) => b.elite || BEASTS[b.type].boss).map((b) => b.max));
  }
  if (game === 'shouqiang') {
    const lv = wallKit.levels.find((l) => l.id === def.id), g = wallGame(wallKit, lv, { seed: 'ladder' });
    const kinds = [...new Set(lv.waves.flat().map((x) => x[0]))].filter((k) => g.beastKit[k]?.boss);
    return Math.max(0, ...kinds.map((k) => Math.round(g.beastKit[k].hp * (lv.hpMul ?? 1) * (lv.difficulty ?? 1) * (lv.bossHp ?? 1))));
  }
  const g = beanGame(kits.sadoushou, def, { seed: 'ladder' });
  return Math.max(0, ...bossRows(def).map((b) => Math.round(b.hp * g.k)));
}
/* A level held under the rule (`game:id`), with what was measured (as td-story-climb's EASED): never hidden. */
const HELD = {
  'sadoushou:heisong': '撒豆布阵 黑松岭 (the ladder\'s last, 缚斩): its 合窳 at 970 × 1.25 = 1213 left a first-time human 11/40 wins (its bar 18/40, tests/game-sadoushou.test.mjs); 1067 → 14/40, 1020 → passes — kept at 1020 (× 1.05), against the ladder\'s one-seal mean 1187 (山门 1440, 松林 1120, 药园 1000 — lowered from 1440 in the realm pass\'s stage two, when its 犰狳 began to spit and lie down there: a first-time human 4/40 at 1440, 21/40 at 1000); since stage two its 鬿雀 also drift and carry 豆兵 off: 21/40',
  'shoulu:danfang-kanlu': '丹房看炉 (古八): its target is a 野猪 elite (×2.5 now, ×2 before) — 387 against 古线\'s one-seal mean 642; its 鬿雀 dive at the furnace is what its own test caps (tests/game-shoulu.test.mjs, hpMul 1.9 at most), and design § 2.3 gives it a 鬿雀 elite (step 4, not built)',
};

test('a spell of more seals meets a stronger beast: the 大妖 / 头目 / elite of a 2- or 3-seal level outlives the mean of its game\'s one-seal levels on the same line', () => {
  for (const game of GAMES) for (const line of ['ladder', 'story']) {
    const ls = casting(game).filter((l) => l.line === line).map((l) => ({ ...l, hp: targetHp(game, l.def) }));
    const ones = ls.filter((l) => l.n === 1 && l.hp > 0), mean = ones.reduce((a, l) => a + l.hp, 0) / ones.length;
    for (const l of ls.filter((x) => x.n > 1)) {
      assert.ok(l.hp > 0, `${l.row.id}: something to cast at`);
      if (HELD[`${game}:${l.def.id}`]) continue;
      assert.ok(l.hp > mean, `${game} ${line}: ${l.row.id} (${l.n} seals) ${l.hp} against the one-seal mean ${Math.round(mean)}`);
    }
  }
  assert.deepEqual(Object.keys(HELD).filter((k) => !offering.some((l) => `${l.game}:${l.def.id}` === k && l.n > 1)), [], 'a HELD level that is no 2- or 3-seal level');
});
