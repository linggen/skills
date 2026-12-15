// What reaches a board's dock. 2026-11-21 (Hanli on his iPhone: 「…老师教过其他手印后, 就换着用, 每个手印都在游戏里用到」) the seals
// took turns among the learned ones; 2026-12-10 (「手印, 在每个小游戏, 每次施法用固定的一个吧」) a level offers ONE, its `cast`
// (games/jieyin/cast.js), and 「每个手印都在游戏里用到」 is held across the levels instead (tests/jieyin-ladder.test.mjs). Here: the
// three hosts hand the dock that one move the same way, the 印谱 reaches a board only as strength (mastery.js `bonus`), and
// the phone deals a board the story's marks as the Mac does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadContent } from '../scripts/content.mjs';
import { newState } from '../scripts/state.mjs';
import { look } from '../scripts/rules.mjs';
import { bookView, seals } from '../scripts/rules/seals.mjs';
import { NONE, masteryFor } from '../scripts/games/jieyin/mastery.js';
import { duelId } from '../scripts/games/jieyin/helper.js';
import { gateOpen as gateShouqiang, offerJieyin as offerShouqiang } from '../scripts/games/shouqiang.js';
import { gateOpen as gateShoulu, offerJieyin as offerShoulu } from '../scripts/games/shoulu.js';
import { gateOpen as gateSadoushou, offerJieyin as offerSadoushou } from '../scripts/games/sadoushou.js';
import { jieyinOf, movesOf } from '../scripts/games/sadoushou/core.js';
import { withEngine } from './shoulu-levels.mjs';

const at = (p) => new URL(`../${p}`, import.meta.url);
const json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
const content = loadContent();
const NOW = new Date(2026, 10, 21, 9, 0);
const jieyin = json('worlds/jiuding/levels/jieyin.json'), shouqiang = json('worlds/jiuding/levels/shouqiang.json'), sadoushou = json('worlds/jiuding/levels/sadoushou.json');
const save = (extra = {}) => ({ ...newState(content, 'zh', NOW), ...extra });
const BOOK = (s) => async (args) => seals(s, content, { now: NOW }, args).result; // the page's `sealBook`, answered by the real rules

test('the book reaches a board only as strength (`bonus`, past 生) through the one read mastery.js makes — never which seal is asked', async () => {
  assert.deepEqual(Object.keys(NONE).sort(), ['bonus', 'flush', 'report'], 'no seam: no strength, nothing reported');
  assert.deepEqual((await masteryFor({})).bonus, {});
  const lesson = save({ marks: ['qiajue-tight'], seals: { book: { bingzhui: { at: NOW.toISOString(), via: 'lesson', hp: 4 } } } });
  const m = await masteryFor({ sealBook: BOOK(lesson) });
  assert.deepEqual(m.bonus, {}, 'learned, still at 生: no strength');
  assert.ok(!('learned' in m), 'the dock asks for the level\'s cast, not the book\'s seals (Hanli 2026-12-10)');
  assert.deepEqual((await masteryFor({ sealBook: async () => { throw new Error('far'); } })).bonus, {}, 'a book out of reach');
  assert.deepEqual((await masteryFor({ sealBook: () => new Promise(() => {}) }, { ms: 30 })).bonus, {}, 'a slow one too');
});

test('the three hosts hand the dock the level\'s ONE move, the same way (games/jieyin/cast.js), and none where the level offers none', async () => {
  const box = { ownerDocument: { defaultView: {} } }, game = { jieyinState: () => ({ on: true, ready: true }), jieyin: () => true, fizzle() {}, paused: () => false, picking: () => false, say() {} };
  const seen = [];
  const load = async () => ({ offerSeals: async (o) => { seen.push(o.moves.map(duelId)); return null; } });
  const wall = (id) => shouqiang.levels.find((l) => l.id === id), sd = (id) => sadoushou.levels.find((l) => l.id === id);
  const home = (id) => withEngine(content.games.games.find((g) => g.id === 'shoulu' && Array.isArray(g.levels))).levels.find((l) => l.id === id);
  await offerShouqiang({ jieyin: shouqiang.jieyin }, box, { allowed: true, lang: 'zh', game, marks: undefined, level: wall('shanmen'), load });
  await offerShoulu(jieyin.hosts.shoulu, box, { allowed: true, lang: 'zh', now: () => ({ g: null }), marks: undefined, toast() {}, paused: () => false, aside: () => false, row: home('houshan'), load });
  await offerSadoushou({ ...sd('heisong'), jieyin: jieyinOf(sadoushou, sd('heisong')) }, box, { allowed: true, lang: 'zh', game, marks: undefined, load });
  assert.deepEqual(seen, [['fuzhan'], ['fuzhan'], ['fuzhan']], '缚斩 on each host\'s two-seal level');
  const before = seen.length;
  await offerShoulu(jieyin.hosts.shoulu, box, { allowed: true, lang: 'zh', now: () => ({ g: null }), marks: undefined, toast() {}, paused: () => false, aside: () => false, row: home('zl-jin-chenmai'), load });
  assert.equal(seen.length, before, '今线 · 沉埋: a story level naming none offers none — no dock');
  await offerShoulu(jieyin.hosts.shoulu, box, { allowed: true, lang: 'zh', now: () => ({ g: null }), marks: [], toast() {}, paused: () => false, aside: () => false, row: home('houshan'), load });
  assert.deepEqual(seen.at(-1), ['feijian'], 'its cast behind the 掐诀 marks, a save without them: the host\'s 飞剑 stands in (never no dock)');
  await offerShouqiang({ jieyin: shouqiang.jieyin }, box, { allowed: true, lang: 'zh', game, marks: [], level: wall('shouchao-4'), load });
  assert.deepEqual(seen.at(-1), ['feijian'], '守墙关: the same (shouchao-4\'s 两印 · 火蛋, a 兽潮 night before 古六)');
  const gate = (m) => !m.from;
  await offerSadoushou({ ...sd('heisong'), jieyin: jieyinOf(sadoushou, sd('heisong'), gate) }, box, { allowed: true, lang: 'zh', game, marks: [], load });
  assert.deepEqual(seen.at(-1), ['feijian'], '撒豆布阵: the same, the mount handing jieyinOf its gate');
  await offerShoulu(jieyin.hosts.shoulu, box, { allowed: true, lang: 'zh', now: () => ({ g: null }), marks: undefined, toast() {}, paused: () => false, aside: () => false, row: { id: 'mijing-1', story: null }, load });
  assert.deepEqual(seen.at(-1), ['feijian'], 'a board off the story naming none: the host\'s own');
});

test('one id space: a book seal\'s `move` is the host row\'s id AND its 手势斗法 id, in all three kits (the dock matches the book against either)', () => {
  const rows = [...jieyin.hosts.shoulu.moves, ...shouqiang.jieyin.moves, ...Object.values(sadoushou.jieyinSets).filter(Array.isArray).flat()];
  for (const r of rows) assert.equal(duelId(r), r.id, `${r.id}: the host's id is the dock's`);
  const hostIds = new Set(rows.map((r) => r.id));
  for (const r of content.chuanyin.book) for (const m of r.move) assert.ok(hostIds.has(m), `${r.id}: a kit resolves ${m}`);
});

// 2026-11-21: the Mac hands a board the story's marks (lingjing.js mountData `deal.marks ??= [...(look.marks ?? [])]`); the phone read none,
// so every `from`-gated move stood open there. It now takes them from the rules' book (games/phone/host.js dealOf) — the same `state.marks`.
test('the phone is dealt the marks the Mac is: the rules\' book and Look hold the same ones, and each host offers the same moves for the same save', () => {
  const ladder = sadoushou.levels.find((l) => !l.story), story = sadoushou.levels.find((l) => l.story);
  const hosts = {
    shouqiang: (marks) => shouqiang.jieyin.moves.filter((m) => gateShouqiang(m, marks)).map((m) => m.id),
    shoulu: (marks) => jieyin.hosts.shoulu.moves.filter((m) => gateShoulu(m, marks)).map((m) => m.id),
    'sadoushou full': (marks) => movesOf(sadoushou, ladder).filter((m) => gateSadoushou(m, marks)).map((m) => m.id),
    'sadoushou story': (marks) => movesOf(sadoushou, story).filter((m) => gateSadoushou(m, marks)).map((m) => m.id),
  };
  const saves = { 'a fresh save': [], 'taught tight': ['qiajue-tight'], 'taught loose': ['qiajue-loose'], 'other marks only': ['x', 'y'] };
  for (const [name, marks] of Object.entries(saves)) {
    const s = save({ marks });
    const mac = [...(look(s, content, { now: NOW, quests: [] }).marks ?? [])]; // lingjing.js: `[...(look?.marks ?? [])]`
    const phone = bookView(content, s, NOW).marks;                              // host.js: `[...book.marks]`
    assert.deepEqual(phone, mac, `${name}: the same marks`);
    assert.ok(Array.isArray(phone), 'always an array: a save with none gates, it does not open everything');
    for (const [h, offered] of Object.entries(hosts)) assert.deepEqual(offered(phone), offered(mac), `${name} · ${h}`);
  }
  assert.deepEqual(hosts.shouqiang([]), ['feijian', 'dianxue', 'zhangfeng', 'quanjin'], 'before 古六: the 小招 only, as the Mac');
  assert.deepEqual(hosts.shoulu([]), ['feijian', 'dianxue', 'quanjin'], 'the catalogue: the 小招 open from the start');
  assert.ok(hosts.shouqiang(undefined).length > hosts.shouqiang([]).length, 'what the phone dealt before: no marks, all open');
});

test('the phone host deals the marks at its ONE place, a story board only, from the book it also serves the board', () => {
  const src = fs.readFileSync(at('scripts/games/phone/host.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/ \/\/ .*$/gm, '');
  assert.equal([...src.matchAll(/\bmarks\b\s*\?\?=|\.marks\s*=/g)].length, 1, 'one place assigns a board\'s marks');
  assert.match(src, /async function dealOf\(/);
  assert.match(src, /const book = task\.id \? await bookRead\(\) : null;/, 'a story board only: the 游戏厅 has no save to gate by');
  assert.match(src, /d\.marks \?\?= \[\.\.\.book\.marks\]/);
  assert.match(src, /const dealt = await dealOf\(/);
  assert.equal([...src.matchAll(/rules\('seals', \{ action: 'book' \}\)/g)].length, 1, 'one book read of its own; mastery.js\'s first ask is served from it');
  assert.match(src, /BOOK_MS = 1500/, 'a board\'s start never hangs on the app');
});
