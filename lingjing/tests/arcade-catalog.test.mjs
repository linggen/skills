// The 游戏厅's two layouts (Hanli 2026-12-09: 「按类型那个view, 都按类型分吧, 主力, 故事都不是类型, 去掉吧 … 类型和关卡就够了」 ·
// 「每回一个section, 列出来里面的游戏」 · 「按类型里面标出, 剧情的位置, 比如"今1""古2"」), held on the page as arcade.js draws it
// (tools/arcade-page.mjs: a stub document, this checkout's files) and on arcade-catalog.js, the one place that decides what is
// listed and which 回 a row is.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { arcadeLevelDeal } from '../scripts/arcade-board.js';
import { gameTiles, huiHeading, huiOfRow, huiTable, huiTag, kitIdsOf, liveRow, storySections, typeSections } from '../scripts/arcade-catalog.js';
import * as qm from '../scripts/games/qimai.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
const reg = read('../worlds/jiuding/games.json');
const table = huiTable(read('../story/jiuding-lu/book.json'));
const kits = Object.fromEntries(kitIdsOf(reg).map((id) => [id, read(`../worlds/jiuding/levels/${id}.json`)]));
const opts = { table, kits };
const page = (view, who = 'tester', lang = 'zh') => execFileSync(process.execPath, [new URL('../tools/arcade-page.mjs', import.meta.url).pathname, view, who, lang], { encoding: 'utf8', maxBuffer: 1 << 26 });
const sectionsOf = (html, attr) => [...html.matchAll(new RegExp(`<section data-${attr}="([^"]*)"><h2>(.*?)</h2>(.*?)</section>`, 'gs'))].map(([, key, head, body]) => ({ key, head: head.replace(/<[^>]+>/g, '').trim(), body }));
const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const live = reg.games.filter((g) => liveRow(g) && !g.test);
const types = [...new Set(live.map((g) => g.mechanic))];

test('按类型: the sections are the types and only the types, the type with most levels first; no 主力 · 故事 · group section', () => {
  const html = page('kind');
  const secs = sectionsOf(html, 'type');
  assert.deepEqual(secs.map((s) => s.key).sort(), [...types].sort(), 'a section a type');
  const weights = secs.map((s) => Number(s.head.match(/(\d+)$/)[1]));
  assert.deepEqual(weights, [...weights].sort((a, b) => b - a), 'most levels first');
  for (const word of ['主力', '故事', '兽潮', '练习', '日常', '秘境', 'AI', '旧版']) assert.ok(!secs.some((s) => s.head.includes(word)), `no ${word} section`);
  for (const g of reg.groups) assert.ok(!secs.some((s) => s.head.replace(/\s*\d+$/, '') === g.zh && !types.includes(g.zh)), `${g.id}: no group section`);
  assert.equal([...html.matchAll(/<section(?! data-type)/g)].length, 0, 'every section of the page is a type');
  assert.ok(types.includes('躲避障碍') && !types.includes('调息') && !types.includes('几何冲刺'), '调息 and 几何冲刺 are one type: 躲避障碍');
});

test('按类型: one tile a game id — its levels the chips; nothing else on it (no id, scene or task)', async () => {
  // (a module that cannot load under node falls back to its id for a name: only the ids of modules that load are checked)
  const loads = new Set((await Promise.all([...new Set(live.map((g) => g.id))].map(async (id) => (await import(`../scripts/games/${id}.js`).then(() => id, () => null))))).filter(Boolean));
  for (const who of ['tester', 'player']) {
    const secs = sectionsOf(page('kind', who), 'type');
    const tiles = secs.flatMap((s) => [...s.body.matchAll(/<(?:a|div) class="arcade-tile[ "]/g)]);
    const ids = who === 'tester' ? new Set(live.map((g) => g.id)) : null;
    if (ids) assert.equal(tiles.length, ids.size, `${who}: a tile a game id (${ids.size})`);
    const all = gameTiles(reg, opts);
    assert.equal(new Set(all.map((t) => t.id)).size, all.length, 'no id has two tiles');
    const text = textOf(secs.map((s) => s.body).join(' '));
    for (const g of live) for (const key of [g.task, g.scene]) if (key) assert.ok(!text.includes(key), `${who}: ${key} is on a tile`);
    for (const t of all.filter((x) => loads.has(x.id))) assert.ok(!text.includes(`${t.id} `), `${who}: the id ${t.id} is on a tile`);
  }
});

test('the tester\'s quiet foot holds 测试 and 旧版; the player\'s page has neither, nor any test, replaced or cut row', () => {
  const tester = page('kind'), player = page('kind', 'player');
  assert.ok(tester.lastIndexOf('<details class="arcade-old">') > tester.lastIndexOf('</section>'), 'quiet, after every section');
  assert.ok(tester.includes('测试 <span'), '测试 at the foot');
  assert.ok(!player.includes('<details') && !player.includes('测试'));
  const tiles = gameTiles(reg, { ...opts, keep: (g) => !g.stage && !g.test && !g.replaced });
  for (const t of tiles) for (const c of t.levels) for (const n of c.rows) assert.ok(liveRow(reg.games[n]) && !reg.games[n].test);
  for (const g of reg.games.filter((x) => x.test)) assert.ok(!tiles.some((t) => t.id === g.id), `${g.id}: a test row is no tile`);
});

/* A row's 回, read independently of the code: 「第七回」 is 古7, 「今 · 三」 is 今3 — whatever its `group` (h11 is 第七回, h09 第八回). */
const NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const expectedTag = (hui) => (hui.startsWith('第') ? `古${NUM[hui[1]]}` : hui.startsWith('今') ? `今${NUM[hui.at(-1)]}` : null);

test('古N · 今N: a chip the story plays carries its 回\'s tag, every story row reachable from a chip that carries it', () => {
  const tiles = gameTiles(reg, opts);
  const story = reg.games.map((g, n) => [g, n]).filter(([g]) => liveRow(g) && !g.test && g.hui);
  assert.ok(story.length > 100);
  for (const [g, n] of story) {
    const tag = expectedTag(g.hui);
    assert.ok(tag, `${g.hui}: a 回 the page knows`);
    assert.equal(huiTag(huiOfRow(table, g)), tag, `${g.id}/${g.task} (group ${g.group})`);
    const holders = tiles.filter((t) => t.id === g.id).flatMap((t) => [...t.levels.filter((c) => c.rows.includes(n)).map((c) => c.tags), ...(t.rows.includes(n) ? [t.tags] : [])]);
    assert.ok(holders.length >= 1, `${g.id}/${g.task}: a chip plays it`);
    for (const h of holders) assert.ok(h.includes(tag), `${g.id}/${g.task}: tagged ${tag}`); // a row of four levels (喂饼) is four chips
  }
  // a level the story never plays has no tag
  const dash = tiles.find((t) => t.id === 'dash');
  assert.ok(dash.levels.some((c) => !c.tags.length) && dash.levels.some((c) => c.tags.length));
  for (const c of tiles.flatMap((t) => t.levels)) assert.equal(c.tags.length > 0, c.rows.length > 0);
  // …and on the page: the old line's first and the present line's last
  const tags = [...page('kind').matchAll(/<small class="arcade-lvtag[^"]*">([^<]*)</g)].flatMap((m) => m[1].split(' '));
  for (const tag of ['古1', '古7', '古9', '今1', '今4']) assert.ok(tags.includes(tag), tag);
  assert.deepEqual(table.list.slice(0, 13).map(huiTag), ['古1', '古2', '古3', '古4', '古5', '古6', '古7', '古8', '古9', '今1', '今2', '今3', '今4']);
});

test('按故事: a section a 回 in the order 古1…古9 then 今1…今4, its games a row each with a type; a 回 with none is not shown', () => {
  for (const who of ['tester', 'player']) {
    const html = page('story', who);
    const secs = sectionsOf(html.replace(/<\/ul>/g, ''), 'hui');
    assert.deepEqual(secs.map((s) => s.key), ['古1', '古2', '古3', '古4', '古5', '古6', '古7', '古8', '古9', '今1', '今2', '今3', '今4'], who);
    assert.ok(!html.includes('data-hui="未1"'), 'the 未 prelude plays no game');
    for (const s of secs) {
      assert.ok(s.head.startsWith(s.key), s.head);
      assert.ok([...s.body.matchAll(/<li>/g)].length > 0 && s.body.includes('arcade-kind'), s.key);
    }
    if (who === 'tester') {
      const rows = reg.games.filter((g) => liveRow(g) && !g.test && g.hui);
      for (const s of secs) assert.equal([...s.body.matchAll(/<li>/g)].length, rows.filter((g) => expectedTag(g.hui) === s.key).length, `${s.key}: a row each`);
    }
  }
  assert.equal(huiHeading(table.list[0]), '古1 · 第一回 · 一只破碗辞残照　半张烙饼换妖王');
  const sections = storySections(reg, gameTiles(reg, opts), table);
  for (const { hui, items } of sections) for (const it of items) assert.equal(huiOfRow(table, reg.games[it.n]), hui);
});

test('调息 keeps two levels, the two the story plays — 洗髓 (古2) and 恬惔虚无 (古8) — and both still deal and play', () => {
  const rows = reg.games.filter((g) => g.id === 'qimai');
  assert.deepEqual(rows.map((g) => g.task), ['sleep-xisui', 'shijie-tiandan']);
  assert.deepEqual(rows.map((g) => g.hui), ['第二回', '第八回']);
  const tile = gameTiles(reg, opts).find((t) => t.id === 'qimai');
  assert.deepEqual(tile.levels.map((l) => [l.lv, l.tags]), [['xisui', ['古2']], ['tiandan', ['古8']]]);
  assert.equal(tile.mechanic, gameTiles(reg, opts).find((t) => t.id === 'dash').mechanic, 'one type with 几何冲刺');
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
  for (const [row, n] of reg.games.map((g, i) => [g, i]).filter(([g]) => liveRow(g) && !g.test && !g.hui)) {
    const own = [...(row.levels ?? []).filter((l) => !l.story && !l.realm).map((l) => l.id), ...(row.ladder ?? [])];
    const tile = tiles.find((t) => t.id === row.id);
    for (const id of own) assert.ok(tile.levels.some((c) => c.lv === id), `${row.id} (${row.task ?? row.group}) row ${n}: ${id} is on no chip`);
  }
});
