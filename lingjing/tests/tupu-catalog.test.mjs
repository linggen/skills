// The 图谱's facts (scripts/tupu-catalog.js): the clue table (worlds/jiuding/clues.json) held to the data, the one function that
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
import { TASK_FILES, levelDef, sealsOf, tupu, tupuContext } from '../scripts/tupu-catalog.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const W = '../worlds/jiuding/';
const reg = read(`${W}games.json`), book = read('../story/jiuding-lu/book.json'), table = huiTable(book);
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`${W}levels/${id}.json`)]));
const rhythm = read(`${W}levels/rhythm.json`), clueFile = read(`${W}clues.json`), clues = clueFile.clues;
const tasks = TASK_FILES.flatMap((f) => read(`${W}tasks/${f}.json`).tasks ?? []);
const ctx = tupuContext({ reg, table, book, kits, tide: read(`${W}levels/tide.json`), rhythm, clues: clueFile, ladder: read(`${W}ladder.json`), tasks });
const model = tupu(ctx, { table, kits });
const cards = [...model.games.prime.flatMap((s) => s.games), ...model.games.other].flatMap((g) => g.cards);
const storyCard = (task) => model.story.flatMap((s) => s.cards).find((c) => c.tasks.includes(task));
const page = (view, who = 'tester') => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who], { encoding: 'utf8', maxBuffer: 1 << 26 });

/* ── clues.json ── */

test('clues.json: the 76 clues of the table, each id once, of the eight kinds; the page shows six of them', () => {
  assert.equal(clues.length, 76);
  assert.equal(new Set(clues.map((c) => c.id)).size, clues.length);
  for (const c of clues) assert.ok(['物', '丹', '符', '印', '诀', '兽', '人', '地'].includes(c.kind), c.id);
  assert.equal(clues.filter((c) => !['人', '地'].includes(c.kind)).length, 62, '物 丹 符 印 诀 兽: the 物品 and 法术技能 views');
});

test('clues.json: every first scene exists and is told in a 回 the story plays; first and book are 回 of the book', () => {
  const content = loadContent();
  const scenes = Object.fromEntries(Object.values(content.chapters).flatMap((ch) => Object.values(ch.scenes)).map((sc) => [sc.id, sc]));
  const entries = new Map(bookEntries(book).map((h) => [h.id, h]));
  const played = new Set(rhythm.chapters.flatMap((c) => c.huis).map((h) => table.byLabel.get(h.label.zh)).filter(Boolean).map(huiTag));
  // two clues no scene names: the 塔防's own tower names (剑阵 · 火符 …) and the 后山 birds the game added (鬿雀 · 猲狙)
  assert.deepEqual(clues.filter((c) => !c.scene).map((c) => c.id), ['tdfu', 'qique']);
  // 合窳: the table puts it in 古8 (the book first names it there); the scene 09-lingcao it is met in is filed under 古7 (h11)
  const SCENE_ELSEWHERE = ['heyu'];
  for (const c of clues) {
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

test('clues.json: every mapped id exists — items, 斗法 cards, creatures, 塔防 beasts and towers, icons, and the tasks it names', () => {
  const ids = (f, key) => new Set(read(`${W}${f}`)[key].map((x) => x.id));
  const items = ids('items.json', 'items'), cardIds = ids('cards.json', 'cards'), creatures = ids('creatures.json', 'creatures');
  const beasts = new Set(['shouqiang', 'sadoushou', 'sadou'].flatMap((k) => Object.keys(kits[k].beasts ?? {})));
  const towers = new Set();
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { for (const t of x.towers ?? []) if (typeof t === 'string') towers.add(t); for (const c of x.cards ?? []) towers.add(typeof c === 'string' ? c : c?.id); Object.values(x).forEach(walk); } };
  walk(reg); for (const k of Object.values(kits)) walk(k);
  const beats = new Set(rhythm.chapters.flatMap((c) => c.huis).flatMap((h) => h.items).filter((it) => it.kind !== 'read')
    .map((it) => (it.kind === 'board' || it.kind === 'fight' ? it.id : `${it.kind}:${it.id}`)));
  for (const c of clues) {
    for (const id of c.items ?? []) assert.ok(items.has(id), `${c.id}: item ${id}`);
    for (const id of c.cards ?? []) assert.ok(cardIds.has(id), `${c.id}: card ${id}`);
    for (const id of c.creatures ?? []) assert.ok(creatures.has(id), `${c.id}: creature ${id}`);
    for (const id of c.beasts ?? []) assert.ok(beasts.has(id) || creatures.has(id), `${c.id}: beast ${id}`);
    for (const id of c.towers ?? []) assert.ok(towers.has(id), `${c.id}: tower ${id}`);
    for (const id of c.uses ?? []) assert.ok(beats.has(id), `${c.id}: uses ${id}, no beat of the story`);
    if (c.icon) assert.ok(fs.existsSync(new URL(`${W}${c.icon}`, import.meta.url)), `${c.id}: icon ${c.icon}`);
  }
  assert.ok(clues.filter((c) => c.icon).length >= 30, 'the game\'s own art where a clue has one');
  // 人 and 地 are not drawn, and an icon in this table claims its art for the asset pack of the clue's scene (tools/art-packs.mjs)
  assert.deepEqual(clues.filter((c) => ['人', '地'].includes(c.kind) && c.icon).map((c) => c.id), []);
});

test('TASK_FILES are the task folder\'s files, every one', () => {
  const dir = fs.readdirSync(new URL(`${W}tasks/`, import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  assert.deepEqual([...TASK_FILES].sort(), dir.sort());
});

/* ── which clues a level uses ── */

test('cluesOf: a 塔防 level\'s beasts and plain towers come from its data, a task\'s items from what it gives, the rest as declared', () => {
  // the beasts a level sends: every 守家 story level that sends 野猪 shows it, with no `uses` naming them
  assert.ok(!clues.find((c) => c.id === 'yezhu').uses, '野猪 is never declared');
  assert.ok(storyCard('cave-fire').clues.includes('yezhu'));
  assert.ok(cards.filter((c) => c.clues.includes('yezhu')).length > 46, 'the 兽潮 ladders too, off the story');
  // the kit's towers under their own names; a level that renames its cards (守白菜's 竹竿) is no 剑阵
  assert.ok(storyCard('zhoutian-sanguan').clues.includes('tdfu'));
  assert.ok(!storyCard('baicai-hens').clues.includes('tdfu'));
  assert.deepEqual(storyCard('baicai-hens').clues, ['zhugan', 'luhuaji', 'ahe']);
  // a task's grant: 丹房看炉 gives 十年黄精
  assert.ok(storyCard('danfang-kanlu').clues.includes('jiujie'));
  // declared: a 格斗 bout's opponent, a 躲避障碍 run's 身法
  assert.deepEqual(storyCard('dabi-lu').clues, ['niuzhi', 'wufa', 'lufang', 'wuxingtai']);
  assert.ok(storyCard('jiuge-yubu').clues.includes('yubu'));
});

test('one function decides clue use, one decides seals: the page and arcade.js call neither, nor read clues.json\'s fields', () => {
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

test('every clue id a card shows exists in clues.json — on every view, for the builder and the player', () => {
  const ids = new Set(clues.map((c) => c.id));
  for (const view of ['game', 'story', 'item', 'skill']) for (const who of ['tester', 'player']) {
    const html = page(view, who);
    const shown = [...html.matchAll(/data-el="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(shown.length > 20, `${view} ${who}: icons`);
    for (const id of shown) assert.ok(ids.has(id), `${view} ${who}: ${id}`);
    assert.doesNotMatch(html, /tp-card[^"]*is-prop|建议|去掉/, `${view} ${who}: no proposal is data`);
  }
  // 物品 18 + 丹药 5 + 妖兽 12; 符 8 + 印 4 + 诀 15, then the 17 手印
  assert.equal([...page('item').matchAll(/<button type="button" class="tp-entry/g)].length, 35);
  assert.equal([...page('skill').matchAll(/<button type="button" class="tp-entry/g)].length, 27);
  assert.equal([...page('skill').matchAll(/<div class="tp-entry is-seal/g)].length, 17);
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

test('sealsOf: 守家 offers 飞剑, and 火弹 once 古六\'s 掐诀 is learned (the 回 the marks are given in, read off the data)', () => {
  assert.equal(ctx.order[ctx.learnAt], '古6');
  assert.deepEqual(ids(card('shoulu', (c) => c.huis[0] === '古1')), ['feijian']);
  assert.deepEqual(ids(card('shoulu', (c) => c.huis[0] === '古7')), ['feijian', 'huodan']);
  assert.deepEqual(ids(card('shoulu', (c) => !c.huis.length)), ['feijian', 'huodan'], 'off the story: dealt with no marks, all open');
  assert.deepEqual(card('shoulu', (c) => c.huis[0] === '古7').seals[1].phone, ['wu'], '火弹 is 午文');
});

test('sealsOf: 守墙关 offers its kit\'s moves except on a level that takes none (`jieyin: false`)', () => {
  const off = card('shouqiang', (c) => c.tasks.includes('baicai-hens'));
  assert.equal(levelDef(ctx, 'shouqiang', 'baicai').jieyin, false);
  assert.deepEqual(off.seals, []);
  assert.deepEqual(ids(card('shouqiang', (c) => c.lv === 'yaoyuan-1')), kits.shouqiang.jieyin.moves.map((m) => m.id));
  const da = card('shouqiang', (c) => c.lv === 'yaoyuan-1').seals.find((m) => m.id === 'huodan4');
  assert.deepEqual(da.phone, ['zhang', 'jian', 'shen', 'wu']);
  assert.deepEqual(da.desk, ['shuangzhang', 'shuangjian', 'shen', 'lihuo'], 'a Mac casts it with both hands');
});

test('sealsOf: 撒豆成兵 · 守山门 is its kit\'s own movesOf (called, not copied); 斗法 and the rest offer none', () => {
  for (const c of cards.filter((x) => x.game === 'sadoushou')) {
    const def = levelDef(ctx, 'sadoushou', c.lv ?? reg.games[c.rows[0] ?? c.n].data?.lv);
    const learned = !c.huis.length || c.huis.some((h) => ctx.order.indexOf(h) >= ctx.learnAt);
    assert.deepEqual(ids(c), movesOf(kits.sadoushou, def).filter((m) => learned || !m.from).map((m) => m.id), `${c.k} ${c.name}`);
  }
  assert.ok(cards.some((c) => c.game === 'sadoushou' && c.huis.length && !c.seals.length), 'a story level whose own 结印 is off');
  for (const c of cards.filter((x) => ['kapai', 'fighter', 'dash', 'qimai'].includes(x.game))) assert.deepEqual(c.seals, [], `${c.game} ${c.name}`);
  assert.deepEqual(sealsOf(ctx, { game: 'kapai' }), []);
});

test('the 手印 section: the 17 seals of jieyin.json, each with the moves that cast it and the levels that offer it', () => {
  assert.deepEqual(model.seals.map((s) => s.id), Object.keys(kits.jieyin.seals));
  const by = Object.fromEntries(model.seals.map((s) => [s.id, s]));
  assert.ok(by.jian.levels > 40 && by.jian.casts.includes('飞剑'));
  assert.ok(by.lihuo.casts.includes('四印火蛋'), '离火印: the 火蛋\'s two-hand finisher');
  assert.equal(by.chengjian.levels, 0);
});

/* ── ▶ ── */

test('every level card of 游戏 plays: its link is the chip\'s, a 斗法 card its foe', () => {
  const html = page('game');
  const n = (re) => [...html.matchAll(re)].length;
  assert.equal(n(/<div class="tp-card/g), n(/<a class="tp-play"/g), 'a ▶ a card');
  for (const f of model.games.prime.find((s) => s.mechanic === '斗法').games[0].cards) assert.ok(f.foe && html.includes(`foe=${encodeURIComponent(f.foe).replace(/%2F/g, '%2F')}`), f.name);
  const tiles = gameTiles(reg, { table, kits });
  for (const t of tiles) for (const c of t.levels.filter((l) => l.lv != null)) assert.ok(html.includes(`n=${c.n}&amp;lv=${encodeURIComponent(c.lv)}`), `${t.id} ${c.lv}`);
});
