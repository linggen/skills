// The 游戏厅's catalog (arcade-catalog.js: what is listed, which 回 a row is) and its page, the 图谱 (Hanli 2026-12-09: 「可以, 叫图谱,
// 原型改成4个视图」 · 「游戏视图按照关卡排序, 不按剧情排」 · 「按类型里面标出, 剧情的位置, 比如"今1""古2"」), held on the page as tupu-page.js
// draws it (tools/arcade-page.mjs: a stub document, this checkout's files). What a card carries is tests/tupu-catalog.test.mjs's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { arcadeLevelDeal } from '../scripts/arcade-board.js';
import { gameTiles, huiOfRow, huiOfTask, huiTable, huiTag, kitIdsOf, listedRow, liveRow, playableRow } from '../scripts/arcade-catalog.js';
import { readingOrder, tablesOf } from '../scripts/tupu-catalog.js';
import { storyCellOf, storyCells } from '../scripts/story-cell.mjs';
import * as qm from '../scripts/games/qimai.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const reg = read('../worlds/jiuding/games.json');
const TASKS = new Map(tablesOf(reg).taskFiles.flatMap((f) => read(`../worlds/jiuding/tasks/${f}.json`).tasks ?? []).map((t) => [t.id, t]));
const table = huiTable(read('../story/jiuding-lu/book.json'), read('../worlds/jiuding/levels/rhythm.json'));
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`../worlds/jiuding/levels/${id}.json`)]));
const levelsDoc = read('../worlds/jiuding/levels.json');
const opts = { table, kits, levels: levelsDoc, taskOf: (id) => TASKS.get(id) ?? null }; // the story's cells place its boards (gameTiles)
const page = (view, who = 'tester', lang = 'zh') => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who, lang], { encoding: 'utf8', maxBuffer: 1 << 26 });
const sectionsOf = (html, attr) => [...html.matchAll(new RegExp(`<section class="[^"]*" data-${attr}="([^"]*)"[^>]*><h2>(.*?)</h2>(.*?)</section>`, 'gs'))].map(([, key, head, body]) => ({ key, head: head.replace(/<[^>]+>/g, '').trim(), body }));
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const live = reg.games.filter((g) => listedRow(g) && !g.test);
// 开炉 is no small game (Hanli 2026-12-12): its story pots are story beats, no chip of a 游戏 view's game.
const unlisted = new Set(reg.games.filter((g) => g.not_small_game).map((g) => g.id));
const types = [...new Set(live.map((g) => g.mechanic))];

test('游戏: the sections are the four 精品 types in order, then 其他 holding every other type; no 主力 · 故事 · group section', () => {
  const html = page('game');
  const secs = sectionsOf(html, 'type');
  // no 抽屉 section opens the view (Hanli 2026-12-15: 「可以在图谱页拿掉这一个section」): the drawer deals from the games' own ladders
  assert.deepEqual(secs.map((s) => s.key), [...tablesOf(reg).prime.map(([m]) => m).filter((m) => types.includes(m)), '其他']);
  for (const word of ['主力', '故事', '兽潮', '练习', '日常', '秘境', 'AI', '旧版']) assert.ok(!secs.some((s) => s.head.includes(word)), `no ${word} section`);
  assert.ok(types.includes('躲避障碍') && !types.includes('调息') && !types.includes('几何冲刺'), '调息 and 几何冲刺 are one type: 躲避障碍');
  // a type's games, the one with most levels first: 撒豆布阵 and 守墙关 both stand at 55 live levels since the story ladder
  // (2026-12-15: four and three slots left the story, `story.cut`), so the registry's order breaks the tie — 守墙关 first;
  // then 守家 (its 29 story boards and the daily since phase 4, 2026-12-14: no ladder of its own now), then 撒豆冲关
  const td = secs[0].body.match(/data-game="([^"]+)"/g).map((m) => m.slice(11, -1));
  assert.deepEqual(td, ['shouqiang', 'sadoushou', 'shoulu', 'sadou']);
});

test('游戏: a game a node, its levels a card each in its chips\' order — and nothing on a card names a task or scene', async () => {
  const loads = new Set((await Promise.all([...new Set(live.map((g) => g.id))].map(async (id) => (await import(`../scripts/games/${id}.js`).then(() => id, () => null))))).filter(Boolean));
  for (const who of ['tester', 'player']) {
    const html = page('game', who);
    const foot = html.indexOf('<details class="arcade-old">');
    const main = html.slice(html.indexOf('<div class="tp-main">'), foot < 0 ? undefined : foot);
    const nodes = [...main.matchAll(/<details class="tp-game[^"]*" data-game="([^"]+)"[^>]*>(.*?)<\/details>/gs)].map(([, id, body]) => ({ id, body }));
    const all = gameTiles(reg, opts);
    assert.equal(new Set(all.map((t) => t.id)).size, all.length, 'no id has two tiles');
    if (who === 'tester') {
      assert.deepEqual(nodes.map((n) => n.id).sort(), [...new Set(live.map((g) => g.id))].sort(), 'a node a game id');
      for (const n of nodes) {
        const t = all.find((x) => x.id === n.id), cards = [...n.body.matchAll(/<div class="tp-card/g)].length;
        if (t.mechanic === '斗法') assert.ok(cards >= 5, '斗法: the story\'s fights'); else assert.equal(cards, Math.max(1, t.levels.length), `${n.id}: a card a chip`);
        if (t.levels.length) assert.deepEqual([...n.body.matchAll(/<span class="tp-k">(\d+)<\/span>/g)].map((m) => Number(m[1])), t.levels.map((_, i) => i + 1), `${n.id}: the chips' order`);
      }
    }
    const text = textOf(main);
    for (const g of live) for (const key of [g.task, g.scene]) if (key) assert.ok(!text.includes(` ${key} `), `${who}: ${key} is on a card`);
    for (const t of all.filter((x) => loads.has(x.id))) assert.ok(!text.includes(` ${t.id} `), `${who}: the id ${t.id} is on a card`);
  }
});

test('the tester\'s quiet foot holds 测试 and 旧版; the player\'s page has neither, nor any test, replaced or cut row', () => {
  const tester = page('game'), player = page('game', 'player');
  assert.ok(tester.lastIndexOf('<details class="arcade-old">') > tester.lastIndexOf('</section>'), 'quiet, after every section');
  assert.ok(tester.includes('测试 <span'), '测试 at the foot');
  assert.ok(!player.includes('arcade-old') && !player.includes('测试'));
  const tiles = gameTiles(reg, { ...opts, keep: (g) => !g.test && !g.replaced });
  for (const t of tiles) for (const c of t.levels) assert.ok(liveRow(reg.games[c.n]) && !reg.games[c.n].test, `${t.id} ${c.lv}`);
  for (const g of reg.games.filter((x) => x.test)) assert.ok(!tiles.some((t) => t.id === g.id), `${g.id}: a test row is no tile`);
});

/* A row's 回, read independently of the code: 「第七回」 is 古7, 「今 · 三」 is 今3 — whatever its `group` (h11 is 第七回, h09 第八回). */
const NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const expectedTag = (label) => (label.startsWith('第') ? `古${NUM[label[1]]}` : label.startsWith('今') ? `今${NUM[label.at(-1)]}` : null);
// where the story plays a board: its cell in the levels table (scripts/story-cell.mjs), its 回 the cell's
const levels = { levels: levelsDoc };
const huiById = new Map(table.list.map((h) => [h.id, h]));
const cellHui = (g) => { const c = storyCellOf(levels, g.task); return c && !c.story.cut ? huiById.get(c.story.hui) ?? null : null; };

test('古N · 今N: a chip the story plays carries its 回\'s tag, every story board (a cell of the levels table) reachable from a chip of its game that carries it', () => {
  const tiles = gameTiles(reg, opts);
  const story = storyCells(levels);
  assert.ok(story.length > 100);
  for (const cell of story.filter((c) => !unlisted.has(c.game))) {
    const tag = expectedTag(huiById.get(cell.story.hui).label.zh), task = cell.story.task;
    assert.ok(tag, `${cell.story.hui}: a 回 the page knows`);
    assert.equal(huiTag(huiOfTask(table, task)), tag, `${cell.id}`);
    const holders = tiles.filter((t) => t.id === cell.game).flatMap((t) => [...t.levels.filter((c) => c.tasks.includes(task)).map((c) => c.tags), ...(t.tasks.includes(task) ? [t.tags] : [])]);
    assert.ok(holders.length >= 1, `${cell.id}: a chip plays it`);
    for (const h of holders) assert.ok(h.includes(tag), `${cell.id}: tagged ${tag}`); // a row of four levels (喂饼) is four chips
  }
  // a level the story never plays has no tag
  const dash = tiles.find((t) => t.id === 'dash');
  assert.ok(dash.levels.some((c) => !c.tags.length) && dash.levels.some((c) => c.tags.length));
  for (const c of tiles.flatMap((t) => t.levels)) assert.equal(c.tags.length > 0, c.tasks.length > 0);
  // …and on the page: the old line's first and the present line's last
  const tags = [...page('game').matchAll(/<span class="tp-tag (?:gu|jin)">([^<]*)</g)].map((m) => m[1]);
  for (const tag of ['古1', '古7', '古9', '今1', '今4']) assert.ok(tags.includes(tag), tag);
  assert.deepEqual(table.list.slice(0, 13).map(huiTag), ['古1', '古2', '古3', '古4', '古5', '古6', '古7', '古8', '古9', '今1', '今2', '今3', '今4']);
});

test('剧情: a section a 回 in the book\'s reading order (古1 古2 今1 古3 …), its beats a card each in the story\'s order', () => {
  const rhythm = read('../worlds/jiuding/levels/rhythm.json'), book = read('../story/jiuding-lu/book.json');
  const order = ['古1', '古2', '今1', '古3', '古4', '今2', '古5', '古6', '今3', '古7', '古8', '今4', '古9'];
  assert.deepEqual(readingOrder(book).filter((t) => !t.startsWith('未')), order, 'the book reads the lines interleaved');
  for (const who of ['tester', 'player']) {
    const html = page('story', who);
    const secs = [...html.matchAll(/<section class="tp-hui[^"]*" data-hui="([^"]+)"><h2>(.*?)<\/h2>(.*?)<\/section>/gs)].map(([, key, head, body]) => ({ key, head: textOf(head).trim(), body }));
    assert.deepEqual(secs.map((s) => s.key), order, who);
    assert.ok(!html.includes('data-hui="未1"'), 'the 未 prelude is no section');
    for (const s of secs) {
      assert.ok(s.head.startsWith(s.key), s.head);
      const hui = rhythm.chapters.flatMap((c) => c.huis).find((h) => huiTag(table.byLabel.get(h.label.zh) ?? { tag: {}, n: 0 }) === s.key);
      const beats = new Set(hui.items.filter((it) => it.kind !== 'read').map((it) => `${it.kind}:${it.id}`));
      const daily = [...s.body.matchAll(/<div class="tp-card[^"]*" data-beside="/g)].length; // 问签 stands after the beats of the 回 that first opens it
      assert.equal([...s.body.matchAll(/<div class="tp-card/g)].length - daily, beats.size, `${who} ${s.key}: a card a beat`);
    }
  }
  // a board the story plays opens where its chip does: the same row, the same level
  const html = page('story');
  assert.match(html, /href="\?dev=1&amp;level=kapai.longzhi%40/, '斗法 plays its foe');
});

test('调息 keeps two levels, the two the story plays — 洗髓 (古2) and 恬惔虚无 (古8) — and both still deal and play', () => {
  const rows = reg.games.filter((g) => g.id === 'qimai');
  assert.deepEqual(rows.map((g) => g.task), ['sleep-xisui', 'shijie-tiandan']);
  assert.deepEqual(rows.map((g) => huiTag(huiOfRow(table, g))), ['古2', '古8']);
  assert.deepEqual(rows.map((g) => huiTag(cellHui(g))), ['古2', '古8'], 'as their cells place them');
  const tile = gameTiles(reg, opts).find((t) => t.id === 'qimai');
  assert.deepEqual(tile.levels.map((l) => [l.lv, l.tags]), [['xisui', ['古2']], ['tiandan', ['古8']]]);
  assert.equal(tile.mechanic, gameTiles(reg, opts).find((t) => t.id === 'dash').mechanic, 'one type with 夺路');
  for (const l of tile.levels) {
    const deal = arcadeLevelDeal(reg, reg.games[l.n], l.lv);
    assert.equal(deal.levels?.[0]?.id ?? deal.level, l.lv);
    const html = qm.html(qm.newGame('t', 1, deal), 'zh', 'q');
    assert.match(html, /data-g-hold/);
  }
  assert.equal(reg.series.qimai, undefined);
  assert.ok(!reg.groups.some((g) => g.id === 'qimai'));
  assert.equal(reg.games.filter((g) => g.mechanic === '调息' || g.mechanic === '几何冲刺').length, 0, 'no row keeps the old type names');
});

test('every chip deals the level it names, and every live row\'s own levels are on a chip', () => {
  const tiles = gameTiles(reg, opts);
  for (const t of tiles) for (const c of t.levels.filter((x) => x.lv != null)) {
    const row = reg.games[c.n], spec = reg.series?.[t.id], deal = arcadeLevelDeal(reg, row, c.lv);
    if (spec?.knob) {
      const level = spec.levels.find((l) => l.id === c.lv);
      for (const k of spec.knob) assert.equal(deal[k], level[k], `${t.id} ${c.lv}: knob ${k}`);
    } else assert.equal(deal.levels?.[0]?.id ?? deal.lv, c.lv, `${t.id} ${c.lv}: row ${c.n} (${row.task ?? row.group}) deals it`);
  }
  // the story's own levels (`story`) and a 秘境's (`realm`) are played where the story and the room deal them, as before
  for (const [row, n] of reg.games.map((g, i) => [g, i]).filter(([g]) => liveRow(g) && !g.test && !huiOfRow(table, g))) {
    const own = [...(row.levels ?? []).filter((l) => !l.story && !l.realm).map((l) => l.id), ...(row.ladder ?? [])];
    const tile = tiles.find((t) => t.id === row.id);
    for (const id of own) assert.ok(tile.levels.some((c) => c.lv === id), `${row.id} (${row.task ?? row.group}) row ${n}: ${id} is on no chip`);
  }
});

test('playableRow: the one decision of what the player 游戏厅 lists — a board of its own, nothing else', () => {
  const on = { exists: true, ai: false };
  assert.equal(playableRow({ id: 'x' }, on), true);
  assert.equal(playableRow({ id: 'x', test: true }, on), false, "a builder's test");
  assert.equal(playableRow({ id: 'x', replaced: 'cut' }, on), false, 'a replaced row');
  assert.equal(playableRow({ id: 'x' }, { exists: false, ai: false }), false, 'no module');
  assert.equal(playableRow({ id: 'x' }, { ai: false }), false, 'nothing known of the module: not listed');
  assert.equal(playableRow({ id: 'x' }, { exists: true, ai: true }), false, 'a model plays half of it');
  // tupu-page.js hands it what it loads and nothing else decides: no second copy of the conditions on the page.
  const page = fs.readFileSync(new URL('../scripts/tupu-page.js', import.meta.url), 'utf8');
  assert.ok(page.includes('playableRow(g, {'), 'tupu-page.js asks playableRow');
  assert.ok(!/!g\.test\s*&&/.test(page), 'tupu-page.js keeps no copy of the filter');
});
