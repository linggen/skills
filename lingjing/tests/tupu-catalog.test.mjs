// The 图谱's facts (scripts/tupu-catalog.js): its entries (entriesOf: skills.json and the tables' `tupu`) held to the data, the one function that
// decides which clues a level uses (`cluesOf`) and the one that decides which 手印 it offers (`sealsOf`), and the page showing
// only what the table holds. Hanli 2026-12-09: 「物品和技能里面能用上图标吗?」 · 「游戏里面能标出用到的手印吗?」.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gameTiles, huiTable, huiTag, kitIdsOf } from '../scripts/arcade-catalog.js';
import { bookEntries, resolveId } from '../scripts/book-order.js';
import { loadContent } from '../scripts/content.mjs';
import { movesOf } from '../scripts/games/sadoushou/core.js';
import { levelDef, readThings, sealsOf, tablesOf, tupu, tupuContext } from '../scripts/tupu-catalog.js';
import { addressOf } from '../scripts/play-address.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), table = huiTable(book, read(`${W}levels/rhythm.json`));
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const rhythm = read(`${W}levels/rhythm.json`);
const tasks = tablesOf(reg).taskFiles.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []);
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm, things: readThings(reg, (f) => read(`${W}${f}`)), ladder: read(`${W}ladder.json`), tasks,
  levels: read(`${W}levels.json`), fights: read(`${W}levels/kapai.json`) });
// the book's things; a ladder's own entries (残局's patterns, tupu-catalog.js ladderEntries) are held apart below
const model = tupu(ctx, { table, kits }), clues = ctx.ix.clues.filter((c) => !c.ladder), allClues = ctx.ix.clues;
const cards = [...model.games.prime.flatMap((s) => s.games), ...model.games.other].flatMap((g) => g.cards);
const storyCard = (task) => model.story.flatMap((s) => s.cards).find((c) => c.tasks.includes(task));
const page = (view, who = 'tester') => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who], { encoding: 'utf8', maxBuffer: 1 << 26 });

/* ── the entries ── */

test('the 图谱 entries: the 128 clues of the tables, each id once, of the eight kinds; the page shows six of them', () => {
  assert.equal(new Set(allClues.map((c) => c.id)).size, allClues.length, 'a ladder\'s entries share no id with the tables\'');
  assert.equal(clues.length, 128); // 18 the pools' beasts the book has not (the realm pass, step 1); 33 skills.json rows of 2026-12-10;
  // 凶崖's 火蛇 (守墙关 phase 1, 2026-12-11)
  assert.equal(new Set(clues.map((c) => c.id)).size, clues.length);
  for (const c of clues) assert.ok(['物', '丹', '符', '印', '诀', '兽', '人', '地'].includes(c.kind), c.id);
  assert.equal(clues.filter((c) => !['人', '地'].includes(c.kind)).length, 114, '物 丹 符 印 诀 兽: the 物品 and 法术技能 views');
});

test('the 图谱 entries: every first scene exists and is told in a 回 the story plays; first and book are 回 of the book', () => {
  const content = loadContent();
  const scenes = Object.fromEntries(Object.values(content.chapters).flatMap((ch) => Object.values(ch.scenes)).map((sc) => [sc.id, sc]));
  const entries = new Map(bookEntries(book).map((h) => [h.id, h]));
  const played = new Set(rhythm.chapters.flatMap((c) => c.huis).map((h) => table.byLabel.get(h.label.zh)).filter(Boolean).map(huiTag));
  // two clues no scene names: the 塔防's own tower names (剑阵 · 火符 …) and the 后山 birds the game added (鬿雀 · 猲狙)
  // a 后卷 row (later_volume) has no scene yet: its 回 is 后卷 until the story reaches it (tests/later-skills.test.mjs)
  const later = clues.filter((c) => c.later_volume);
  for (const c of later) assert.ok(c.first === '后卷' && !c.scene, `${c.id}: 后卷 has no scene`);
  const told = clues.filter((c) => !c.later_volume);
  assert.deepEqual(told.filter((c) => !c.scene).map((c) => c.id), ['tdfu', 'qique']);
  // 合窳: the table puts it in 古8 (the book first names it there); the scene 09-lingcao it is met in is filed under 古7 (h11)
  const SCENE_ELSEWHERE = ['heyu'];
  for (const c of told) {
    assert.ok(played.has(c.first), `${c.id}: first ${c.first}`);
    for (const h of c.book) assert.ok(played.has(h), `${c.id}: book ${h}`);
    if (!c.scene) continue;
    const sc = scenes[c.scene];
    assert.ok(sc, `${c.id}: scene ${c.scene}`);
    const hui = entries.get(resolveId(book, sc.hui));
    assert.ok(hui && played.has(huiTag(hui)), `${c.id}: ${c.scene} is in a 回 the story plays`);
    if (!SCENE_ELSEWHERE.includes(c.id)) assert.equal(huiTag(hui), c.first, `${c.id}: ${c.scene}'s 回`);
  }
});

// Every id an entry maps (items, cards, creatures, beasts, towers; the beats levels.json `story_uses` · `beat_uses` key) is held by tests/tupu-refs.test.mjs —
// scripts/tupu-refs.mjs REFS is the one place a foreign key is written; here only what is no foreign key: the icons.
test('the 图谱 entries: every icon is a file, and the 人 and 地 the page does not draw have none', () => {
  for (const c of clues) if (c.icon) assert.ok(fs.existsSync(new URL(`${W}${c.icon}`, import.meta.url)), `${c.id}: icon ${c.icon}`);
  assert.ok(clues.filter((c) => c.icon).length >= 30, 'the game\'s own art where a clue has one');
  // 人 and 地 are not drawn, and an icon in this table claims its art for the asset pack of the clue's scene (tools/art-packs.mjs)
  assert.deepEqual(clues.filter((c) => ['人', '地'].includes(c.kind) && c.icon).map((c) => c.id), []);
});

test('games.json `tupu.task_files` are the task folder\'s files, every one', () => {
  const dir = fs.readdirSync(new URL(`${W}tasks/`, import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  assert.deepEqual([...tablesOf(reg).taskFiles].sort(), dir.sort());
});

/* ── which clues a level uses ── */

test('cluesOf: a 塔防 level\'s beasts and plain towers come from its data, a task\'s items from what it gives, the rest as declared', () => {
  // the beasts a level sends: every 守家 story level that sends 野猪 shows it, with no `uses` naming them
  assert.ok(![...ctx.ix.uses.values()].flat().includes('yezhu'), '野猪 is never declared');
  assert.ok(storyCard('cave-fire').clues.includes('yezhu'));
  assert.ok(cards.filter((c) => c.clues.includes('yezhu')).length > 46, 'the 兽潮 ladders too, off the story');
  // the kit's towers under their own names; a level that renames its cards (守白菜's 竹竿) is no 剑阵
  assert.ok(storyCard('yaoyuan-xunye').clues.includes('tdfu'));
  assert.ok(!storyCard('baicai-hens').clues.includes('tdfu'));
  assert.deepEqual(storyCard('baicai-hens').clues, ['zhugan', 'luhuaji', 'ahe']);
  // a task's grant: 丹房看炉 gives 十年黄精
  assert.ok(storyCard('danfang-kanlu').clues.includes('jiujie'));
  // declared: a 格斗 bout's opponent, a 躲避障碍 run's 身法
  assert.deepEqual(storyCard('dabi-lu').clues, ['niuzhi', 'wufa', 'lufang', 'wuxingtai']);
  assert.ok(storyCard('jiuge-yubu').clues.includes('yubu'));
});

test('one function decides clue use, one decides seals: the page and arcade.js call neither, nor read an entry\'s mappings', () => {
  const src = (f) => fs.readFileSync(new URL(`../scripts/${f}`, import.meta.url), 'utf8');
  const catalog = src('tupu-catalog.js');
  assert.equal([...catalog.matchAll(/\bcluesOf\(/g)].length, 2, 'defined, called once (a card)');
  assert.equal([...catalog.matchAll(/\bsealsOf\(/g)].length, 2, 'defined, called once (a card)');
  for (const f of ['tupu.js', 'arcade.js']) {
    assert.doesNotMatch(src(f), /\b(cluesOf|sealsOf|sealsOfMove|beastsOf|plainTowersOf|taskItems)\b/, f);
    assert.doesNotMatch(src(f), /\bix\.(beasts|towers|items|uses)\b|\b(c|clue)\.(beasts|towers|items|creatures|uses)\b/, `${f} reads no clue mapping`);
  }
  for (const c of cards) assert.deepEqual(c.clues, [...c.clues].sort((a, b) => clues.findIndex((x) => x.id === a) - clues.findIndex((x) => x.id === b)), 'in the table\'s order');
});

test('every clue id a card shows is an entry of the tables — on every view, for the builder and the player', () => {
  const ids = new Set(allClues.map((c) => c.id));
  for (const view of ['game', 'story', 'item', 'skill']) for (const who of ['tester', 'player']) {
    const html = page(view, who);
    const shown = [...html.matchAll(/data-el="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(shown.length > 20, `${view} ${who}: icons`);
    for (const id of shown) assert.ok(ids.has(id), `${view} ${who}: ${id}`);
    assert.doesNotMatch(html, /tp-card[^"]*is-prop|建议|去掉/, `${view} ${who}: no proposal is data`);
  }
  // 物品 18 + 丹药 5 + 妖兽 31 (18 the pools' beasts, 凶崖's 火蛇); 符 8 + 印 4 + 诀 15 and the four the book lacked, 残局's 15 杀法 · 守和,
  // then the 17 手印; the builder also sees the 29 后卷
  assert.equal([...page('item').matchAll(/<button type="button" class="tp-entry/g)].length, 54);
  assert.equal([...page('skill').matchAll(/<button type="button" class="tp-entry/g)].length, 75);
  assert.equal([...page('skill', 'player').matchAll(/<button type="button" class="tp-entry/g)].length, 46);
  assert.equal([...page('skill').matchAll(/<div class="tp-entry is-seal/g)].length, 17);
});

// 残局's mate patterns (Hanli 2026-12-13, the review of 象棋 § 6 (3)): the ladder's elements are 图谱 entries of kind 杀, carried by
// the levels that hold them (cluesOf, the one decider) — no table of their own, no 回, never a gap; lit once won (tupu.js litCls).
test('残局\'s patterns: an entry each, carried as an icon by every level holding it; lit where won, dim where not, untouched with no save', async () => {
  const { tupuHtml } = await import('../scripts/tupu.js');
  const mates = allClues.filter((c) => c.ladder === 'xiangqi');
  assert.deepEqual(mates.map((c) => c.id), reg.series.xiangqi.order.map((k) => `xiangqi-${k}`));
  assert.ok(mates.every((c) => c.kind === '杀' && c.first === null && c.book.length === 0));
  const g = [...model.games.prime.flatMap((s) => s.games), ...model.games.other].find((x) => x.id === 'xiangqi');
  for (const l of reg.series.xiangqi.levels) assert.deepEqual(g.cards.find((c) => c.lv === l.id).clues, l.mates.map((k) => `xiangqi-${k}`), l.id);
  const html = (won) => tupuHtml(model, ctx, { view: 'skill', lang: 'zh', player: true, names: new Map(), hrefOf: () => null, kindOf: (m) => m, cardName: (id) => id, won });
  assert.doesNotMatch(html(null), /is-won|is-unwon/, 'no save read: nothing lit, nothing dimmed');
  const lit = html(new Set(['xiangqi-baimian']));
  assert.match(lit, /class="tp-entry is-won" data-el="xiangqi-baimian"/);
  assert.match(lit, /class="tp-entry is-unwon" data-el="xiangqi-shouhe"/);
  assert.doesNotMatch(lit, /is-won[^>]*data-el="(?!xiangqi-)/, 'only a ladder\'s entries light');
});

test('the builder sees the gaps (a red edge, 精品游戏里没有) and scene ids; the player sees neither', () => {
  const tester = page('item'), player = page('item', 'player');
  assert.match(tester, /tp-entry is-gap" data-el="mupai"/);
  assert.match(tester, /精品游戏里没有/);
  assert.doesNotMatch(player, /精品游戏里没有|红边/);
  assert.doesNotMatch(player, /tp-gapkey/);
});

/* ── which 手印 a level offers ── */

const card = (game, pred) => cards.find((c) => c.game === game && pred(c));
const ids = (c) => c.seals.map((m) => m.id);

test('sealsOf: 守家 offers a level\'s ONE cast (Hanli 2026-12-10); a gated one only once 古六\'s 掐诀 is learned (the 回 the marks are given in, read off the data)', () => {
  assert.equal(ctx.order[ctx.learnAt], '古6');
  assert.deepEqual(ids(card('shoulu', (c) => c.huis[0] === '古1')), [], '古1\'s 守火: 小满 alone, no 结印 (`jieyin: false`)');
  assert.deepEqual(ids(card('shoulu', (c) => c.lv === 'zl-rent-scale')), ['feijian'], '古2: the host\'s 飞剑');
  const ahe = card('shoulu', (c) => c.lv === 'sj-lingcao-dangkang');
  assert.deepEqual(ids(ahe), ['fuzhan'], '灵草谷 · 第二夜 (the ladder\'s 中成): its two-seal 缚斩');
  assert.deepEqual([ahe.seals[0].phone, ahe.seals[0].desk], [['mao', 'you'], ['mao', 'chengjian']], '卯 → 酉; a Mac\'s 承剑');
  assert.deepEqual(ids(card('shoulu', (c) => c.lv === 'shiao')), ['quanjin'], 'off the story: its own, dealt with no marks');
  assert.deepEqual(ids({ seals: sealsOf(ctx, { game: 'shoulu', def: ahe.def, learned: false }) }), ['feijian'], 'gated, before 古六: the host\'s 飞剑 stands in');
  assert.deepEqual(ids(card('shoulu', (c) => c.lv === 'zl-jin-chenmai')), [], '今线: none');
});

test('sealsOf: 守墙关 offers a level\'s ONE cast, none on a level that takes none (`jieyin: false`)', () => {
  const off = card('shouqiang', (c) => c.tasks.includes('baicai-hens'));
  assert.equal(levelDef(ctx, 'shouqiang', 'baicai').jieyin, false);
  assert.deepEqual(off.seals, []);
  assert.deepEqual(ids(card('shouqiang', (c) => c.lv === 'yaoyuan-1')), ['feijian']);
  const da = card('shouqiang', (c) => c.lv === 'yaoyuan-4').seals;
  assert.deepEqual(da.map((m) => m.id), ['huodan4']);
  assert.deepEqual(da[0].phone, ['jian', 'shen', 'wu'], '三印 · 火蛋');
  assert.deepEqual(da[0].desk, ['shuangjian', 'shen', 'lihuo'], 'a Mac casts it with both hands');
});

test('sealsOf: 撒豆布阵 is its kit\'s own movesOf (called, not copied); 斗法 and the rest offer none', () => {
  for (const c of cards.filter((x) => x.game === 'sadoushou')) {
    const def = c.def; // the card's level (tupu-catalog.js gameCards: its chip's, levelDef)
    assert.equal(def, levelDef(ctx, 'sadoushou', c.lv ?? reg.games[c.n].data?.lv ?? c.id.split('.')[1]), `${c.k} ${c.name}: its def`);
    const learned = !c.huis.length || c.huis.some((h) => ctx.order.indexOf(h) >= ctx.learnAt);
    // a branch slot's card (the 撒豆 rebuild, 2026-12-11) has no level of its own — the series deals one by realm: no seals
    assert.deepEqual(ids(c), def ? movesOf(kits.sadoushou, def).filter((m) => learned || !m.from).map((m) => m.id) : [], `${c.k} ${c.name}`);
  }
  assert.ok(cards.some((c) => c.game === 'sadoushou' && c.huis.length && !c.seals.length), 'a story level whose own 结印 is off');
  for (const c of cards.filter((x) => ['kapai', 'fighter', 'dash', 'qimai'].includes(x.game))) assert.deepEqual(c.seals, [], `${c.game} ${c.name}`);
  assert.deepEqual(sealsOf(ctx, { game: 'kapai' }), []);
});

test('the 手印 section: the 17 seals of jieyin.json, each with the moves that cast it and the levels that offer it', () => {
  assert.deepEqual(model.seals.map((s) => s.id), Object.keys(kits.jieyin.seals));
  const by = Object.fromEntries(model.seals.map((s) => [s.id, s]));
  assert.ok(by.jian.levels > 15 && by.jian.casts.includes('飞剑'));
  assert.ok(by.lihuo.casts.includes('三印 · 火蛋') && by.lihuo.casts.includes('两印 · 火蛋'), '离火印: the 火蛋\'s two-hand finisher');
  assert.ok(by.chengjian.levels > 0 && by.chengjian.casts.includes('缚斩'), '承剑: 缚斩\'s cut, on a Mac');
  assert.equal(by.tiandi.levels, 0);
});

/* ── ▶ ── */

test('every level card of 游戏 plays: its link is the chip\'s, a 斗法 card its foe', () => {
  const html = page('game');
  const n = (re) => [...html.matchAll(re)].length;
  // the level cards (a small game beside the story is a card of its own, tests/tupu-beside.test.mjs: its ▶ only where it plays alone)
  const besides = n(/<div class="tp-card tp-bcard"/g), besidePlays = [...html.matchAll(/<div class="tp-card tp-bcard"[\s\S]*?<div class="tp-where">/g)].filter((m) => m[0].includes('class="tp-play"')).length;
  assert.equal(n(/<div class="tp-card/g) - besides, n(/<a class="tp-play"/g) - besidePlays, 'a ▶ a level card');
  // a link names its level (scripts/play-address.js): `?level=<game>.<level>`, a foe `kapai.<foe>`
  const linked = new Set([...html.matchAll(/href="\?([^"]*)"/g)].map((m) => new URLSearchParams(m[1].replace(/&amp;/g, '&')).get('level')).filter(Boolean));
  for (const f of model.games.prime.find((s) => s.mechanic === '斗法').games[0].cards) assert.ok(f.foe && linked.has(`kapai.${f.foe}`), f.name);
  const tiles = gameTiles(reg, { table, kits });
  for (const t of tiles) for (const c of t.levels.filter((l) => l.lv != null)) assert.ok(linked.has(addressOf(reg, t.id, { lv: c.lv })) || t.row.stage || t.row.ai, `${t.id} ${c.lv}`);
});

test('a level card carries its own line for the hover — 心魔\'s seven layers say what each adds (Hanli 2026-12-09)', () => {
  const xinmo = cards.filter((c) => c.game === 'fighter' && /^心魔 · .重$/.test(c.name));
  assert.equal(xinmo.length, 7, xinmo.map((c) => c.name).join(' '));
  assert.deepEqual(xinmo.map((c) => c.name.slice(-2, -1)), ['一', '二', '三', '四', '五', '六', '七']);
  for (const c of xinmo) assert.ok(c.how && c.how.length <= 12, `${c.name}: ${c.how}`);
});
