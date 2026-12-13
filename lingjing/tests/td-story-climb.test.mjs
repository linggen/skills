// The story's 塔防 boards climb (Hanli 2026-12-06, 灵境: 「难度递进, 花样递进」 per game series; 「你说的问题都改了吧」).
// Through 卷一, board by board in the order the book plays them (levels/rhythm.json), each kit's story load never eases
// back past a small tolerance, each realm phase brings its one new thing, and no two boards deal one level. The boards and
// each kit's measure are read in one place, tools/td-story.mjs; `node tools/td-story-load.mjs --bots` prints them.
//
// The measure is the kit's own: 守墙关 and 守家 the beasts' hp as the engine spawns them, 撒豆布阵 the horde's power at
// its difficulty. It counts a boar and a bird alike, which the hands do not (a 鬿雀 that dives at the furnace weighs more
// than its hp): so a board its own hands cap below the climb is listed in EASED with what was measured, never hidden.
// The 今 boards (沈芒 playing 灵根 on his phone) stand outside 小满's realm and are not on this climb.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KITS, PHASES, hostedBoards, loadOf, storyBoards } from '../tools/td-story.mjs';

const TOL = 0.1; // a board may sit at most this share under the heaviest board before it (same kit, same mode)

/* The boards allowed under the climb: each capped by its own hands (the human-like bot, or its own test), with what was
   measured. The heavier boards before them stay as they were (2026-12-06: easing shipped boards to fit is not the fix —
   the complaint is that the game is too easy). */
const EASED = {
  'chaiduo': '雪夜柴垛 (古二): its own test (tests/game-shoulu.test.mjs, the first three build boards) wants a lazy hand to keep more nights here than on 泗水路 — at hpMul 1.76 it keeps none (as on 泗水路), so it stays at 1.6, Σhp 4.0k against 守火\'s 4.9k (needs 4.41k)',
  'danfang-kanlu': '丹房看炉 (古八, the first board of 大成): its 鬿雀 dive at the furnace past the road — its own test (tests/game-shoulu.test.mjs) holds it at hpMul 1.9 at most (the human hand 19/20 on its seeds, 17/20 at 2.0); its last elite ×4 since stage two (the 两印 target, above 古线\'s one-seal mean), Σhp 8.7k against 古七\'s 15.1k; padding it with boars to the climb made it easier (fire kept 7.05 → 7.85), so it stays where its hands put it',
  'xiongya-huoshe': '凶崖石台 · 四条火蛇 (古五, the 守墙关 rebuild 2026-12-11): one breath before the 踏马符, four fast snakes on a 420 wall — the human hand 19/20 at hpMul 2.4 (the wall left 0.45), 12/20 at 2.8, 8/20 at 3.1; the climb asks 3.1 (0.9 × 抬鹿\'s 3289)',
};

const boards = storyBoards(), hosted = hostedBoards();

test('the story boards are read: three kits, every phase from 零 to 大, each board its level', () => {
  for (const kit of KITS) assert.ok(boards.some((b) => b.game === kit), kit);
  // 筑 (古九) is the series' ladders' alone: every 塔防 board there is a side path (守家 · 守墙关 · 撒豆布阵, 2026-12-11)
  assert.deepEqual([...new Set(boards.map((b) => b.phase))], PHASES.slice(0, 4));
  for (const b of [...boards, ...hosted]) assert.ok(b.level, `${b.task}: its level ${b.lv}`);
  assert.deepEqual(Object.keys(EASED).filter((id) => !boards.some((b) => b.lv === id)), [], 'an EASED board that is no story board');
});

test('no two boards of a kit deal one level, nor one layout (a hosted practice board has a level of its own)', () => {
  const layout = (b) => JSON.stringify([b.level.roads ?? b.level.road ?? b.level.paths ?? b.level.belt?.lines ?? null, b.level.grid ?? null, b.level.waves]);
  for (const kit of KITS) {
    const all = [...boards, ...hosted].filter((b) => b.game === kit);
    const byLv = new Map(), byLayout = new Map();
    for (const b of all) {
      assert.ok(!byLv.has(b.lv), `${kit}: ${b.task} deals ${b.lv}, as ${byLv.get(b.lv)} does`);
      byLv.set(b.lv, b.task);
      const key = layout(b);
      assert.ok(!byLayout.has(key), `${kit}: ${b.lv} lays ${byLayout.get(key)}'s layout`);
      byLayout.set(key, b.lv);
    }
  }
});

test(`the load never eases back: each board at least ${1 - TOL} of the heaviest before it (same kit, same mode)`, () => {
  const low = [];
  for (const kit of KITS) {
    const heaviest = new Map(); // mode → [load, board]
    for (const b of boards.filter((x) => x.game === kit)) {
      const load = loadOf(kit, b.kit, b.level), [top, by] = heaviest.get(b.mode) ?? [0, null];
      if (load < (1 - TOL) * top && !EASED[b.lv]) low.push(`${kit} ${b.hui} ${b.lv} ${Math.round(load)} < ${1 - TOL} × ${by} ${Math.round(top)}`);
      if (load > top) heaviest.set(b.mode, [load, b.lv]);
    }
  }
  assert.deepEqual(low, [], 'a board eases back: raise it by its kit\'s knob as far as its hands allow, or ease the board before');
});

test('an EASED board is under the climb (else it comes off the list)', () => {
  for (const id of Object.keys(EASED)) {
    const b = boards.find((x) => x.lv === id), before = boards.slice(0, boards.indexOf(b)).filter((x) => x.game === b.game && x.mode === b.mode);
    const top = Math.max(...before.map((x) => loadOf(x.game, x.kit, x.level)));
    assert.ok(loadOf(b.game, b.kit, b.level) < (1 - TOL) * top, `${id} climbs now: take it off EASED`);
  }
});

/* 花样递进: each realm phase brings one new thing, and what came before stays. */
const after入门 = (b) => b.phase !== '零';

test('守墙关: the wall\'s talisman cards by phase — 小成 剑 · 火, 中成 + 寒, 大成 + 雷 (no 大妖 till 黑松岭); 山门\'s practice is 大成\'s', () => {
  const FAM = { 小: ['huo', 'jian'], 中: ['han', 'huo', 'jian'], 大: ['han', 'huo', 'jian', 'lei'] };
  const fams = (l) => [...new Set(l.cards.map((c) => c.id.split('-')[0]))].filter((f) => f !== 'yy').sort();
  const wall = boards.filter((b) => b.game === 'shouqiang' && b.mode === 'wall' && after入门(b));
  // …less 火 on a board whose every beast fire never burns (凶崖石台's 火蛇, armour `fire: 0`: 火烧不着火 — swords and 银月 only)
  const fireproof = (b) => b.level.waves.flat().every(([k]) => b.kit.beasts[k]?.armor?.fire === 0);
  for (const b of wall) assert.deepEqual(fams(b.level), FAM[b.phase].filter((f) => f !== 'huo' || !fireproof(b)), `${b.lv} (${b.phase})`);
  assert.deepEqual(fams(hosted.find((b) => b.task === 'shanmen-shouqiang').level), FAM.大);
  const boss = wall.filter((b) => b.level.waves.some((w) => w.some(([k]) => b.kit.beasts[k]?.boss)));
  // the 守墙关 rebuild (2026-12-11): the slots that sent 合窳 are side paths now (its 大妖 on the ladder is sq-heisong-heyu,
  // tests/shouqiang-branch.test.mjs); 沂水's 鯥 (phase 2, 2026-12-12) is a red-tag errand's board, a branch slot, not the main
  // line (tests/shouqiang-shapes.test.mjs). The one 大妖 on the main line is 黑松岭's own 合窳 (phase 3, 2026-12-13: 09-heisong,
  // the book's ¶123–175 — the 土墙 that splits; tests/shouqiang-shapes.test.mjs)
  assert.deepEqual(boss.map((b) => b.lv), ['heisong-tuqiang'], 'the main line\'s one 大妖 is 黑松岭\'s');
});

// 银月 is the heart of it (the companion): staging the talismans never takes her cards away. Every wall board from 入门 on
// offered them before the phases came (no `cards`: the kit's every card), so each still does — and 山门's practice too.
test('守墙关: every wall board from 入门 on, and 山门\'s practice, still offers 银月\'s cards', () => {
  const kit = boards.find((b) => b.game === 'shouqiang').kit, mine = kit.cards.filter((c) => c.family === 'yy').map((c) => c.id);
  assert.ok(mine.length >= 2, '银月\'s cards in the kit');
  const wall = [...boards.filter((b) => b.game === 'shouqiang' && b.mode === 'wall' && after入门(b)), hosted.find((b) => b.task === 'shanmen-shouqiang')];
  for (const b of wall) {
    const ids = b.level.cards ? b.level.cards.map((c) => c.id) : kit.cards.map((c) => c.id);
    assert.deepEqual(mine.filter((id) => !ids.includes(id)), [], `${b.lv}: 银月's cards`);
  }
});

test('撒豆布阵: power cards by phase — 小成 火弹 or 冰符, 中成 + 连珠, 大成 + 雷符 or 穿云, 筑基 + 分兵; never one before 入门', () => {
  const NEW = { 小: ['huo', 'bing'], 中: ['lian'], 大: ['lei', 'chuan'], 筑: ['fen'] }, COUNT = { 小: 1, 中: 2, 大: 3, 筑: 4 };
  const powers = (l) => [...new Set(l.belt.lines.flatMap((ln) => (ln.cards ?? []).filter((c) => c.fx).map((c) => c.fx)))];
  for (const b of boards.filter((x) => x.game === 'sadoushou')) {
    const p = powers(b.level);
    if (!after入门(b)) { assert.deepEqual(p, [], b.lv); continue; }
    assert.equal(p.length, COUNT[b.phase], `${b.lv} (${b.phase}): ${p}`);
    assert.ok(p.some((f) => NEW[b.phase].includes(f)), `${b.lv} (${b.phase}): its phase's new power, of ${NEW[b.phase]}`);
    assert.ok(p.every((f) => b.level.fx?.[f]), `${b.lv}: each power's row rides on the level (the phone's table may be old)`);
  }
});

test('守家: 雷符 first comes in 中成 (古七, from the third wave), and 筑基\'s board ends on its own 大妖, 冰夷双龙 (双龙, 2026-12-11)', () => {
  const road = boards.filter((b) => b.game === 'shoulu');
  for (const b of road) {
    const lei = b.level.towers.includes('lei');
    if (b.phase === '零' || b.phase === '小' || b.hui === 'h08') assert.ok(!lei, `${b.lv}: no 雷 before 古七`);
    if (b.hui === 'h11') assert.ok(lei && b.level.unlock?.lei === 3, `${b.lv}: 雷 from the third wave`);
    if (b.phase === '大' || b.phase === '筑') assert.ok(lei, `${b.lv}: 雷`);
  }
  // 筑基's 冰夷双龙 is the branch ladder's top since the 守家 rebuild (2026-12-11): tests/shoulu-branch.test.mjs
});
