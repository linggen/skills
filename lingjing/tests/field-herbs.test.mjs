// 灵田's herbs (Hanli 2026-12-14: 「灵草多加一些进数据库, 在灵田里用. 从凡草开始, 萝卜之类的」): items.json holds 50 kinds, one per
// 五行 a 层 (练气一 … 九, 筑基一), each with a `field` block; the 36 new ones are `only: 'field'` and enter no pool — the 灵田 is not built.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadContent } from '../scripts/content.mjs';
import { shelfOf } from '../scripts/rules/look.mjs';
import { comicArt } from '../scripts/games/items-comic.js';

const content = loadContent();
const WORLD = fileURLToPath(new URL('../worlds/jiuding/', import.meta.url));
const ROWS = content.items.items.filter(i => i.field);
const NEW = ROWS.filter(i => i.only === 'field');
// The 14 kinds that were things of the game before the list (they keep their row, level and ink picture).
const OLD = ['luobo', 'banxia', 'chaihu', 'fuling', 'yuanzhi', 'huangjing', 'shihu', 'chonglou', 'heshouwu', 'cangzhu', 'songmo', 'longxu-cao', 'lingzhi', 'ginseng'];
// grow hours by 层: derived (master.lingtian grow: first × growth^(层−1), balance.json lingtian.hours) and laid on at load — items.json holds none
const hoursOf = ceng => content.balance.lingtian.hours[ceng - 1];

test('every field row has a valid 五行, 层 and grow time; each (层, 五行) pair is held once — 50 kinds, 14 old and 36 new', () => {
  assert.equal(ROWS.length, 50);
  for (const i of ROWS) {
    const f = i.field, where = i.id;
    assert.equal(i.kind, 'material', where);
    assert.deepEqual(Object.keys(f).sort(), ['ceng', 'hours', 'wx'], where); // `hours` is laid on at load
    assert.equal(JSON.parse(fs.readFileSync(path.join(WORLD, 'items.json'), 'utf8')).items.find(x => x.id === i.id).field.hours, undefined, `${where}: the file holds no hours`);
    assert.ok(['金', '木', '水', '火', '土'].includes(f.wx), `${where}: wx ${f.wx}`);
    assert.ok(Number.isInteger(f.ceng) && f.ceng >= 1 && f.ceng <= 10, `${where}: ceng ${f.ceng}`);
    assert.equal(f.hours, hoursOf(f.ceng), `${where}: hours ${f.hours}`);
  }
  const pairs = ROWS.map(i => `${i.field.ceng}${i.field.wx}`);
  assert.equal(new Set(pairs).size, 50, 'no (层, 五行) pair twice');
  for (let ceng = 1; ceng <= 10; ceng++) for (const wx of ['金', '木', '水', '火', '土']) assert.ok(pairs.includes(`${ceng}${wx}`), `${ceng}${wx} is held`);
  assert.deepEqual(ROWS.filter(i => !i.only).map(i => i.id).sort(), [...OLD].sort(), 'the 14 old kinds carry the block and nothing else changed');
  assert.equal(NEW.length, 36);
  assert.deepEqual(content.items.items.filter(i => i.only === 'field' && !i.field), [], 'an `only: field` row has its block');
});

test('a new herb is a 卷一 material of its 层, with both names, a unit, its words and a picture; its ink is borrowed, its comic icon its own', () => {
  for (const i of NEW) {
    assert.equal(i.level, i.field.ceng, `${i.id}: level is the 层`);
    assert.ok(!i.juan || i.juan === 1, i.id);
    for (const part of ['name', 'unit', 'about', 'hint']) assert.ok(i[part]?.zh && i[part]?.en, `${i.id}: ${part} in zh and en`);
    assert.ok(fs.existsSync(path.join(WORLD, i.art)), `${i.id}: art ${i.art}`);
    assert.match(comicArt(i.id) ?? '', new RegExp(`items-comic/${i.id}\\.webp$`), `${i.id}: a comic icon in the small games' set`);
    assert.ok(fs.existsSync(path.join(WORLD, `art/items-comic/${i.id}.webp`)), i.id);
  }
});

test('a new herb enters no pool: no shelf, no price, no 图谱, no 饭桶, and no other world file names it', () => {
  const book = new Set(content.fantong.book.rows.map(r => r.item));
  const shelved = new Set(Object.keys(content.dictionary.provinces).flatMap(p => shelfOf(content, p, null, new Date('2026-12-14T12:00:00')).map(i => i.id)));
  for (const i of NEW) {
    assert.deepEqual(i.sold, [], `${i.id}: sold nowhere`);
    assert.ok(!shelved.has(i.id), `${i.id}: on no shelf`);
    assert.ok(!(i.buy > 0) && !(i.sell > 0), `${i.id}: no price (balance.json prices says 0)`);
    assert.ok(!i.tupu, `${i.id}: not in the 图谱`);
    assert.ok(!book.has(i.id), `${i.id}: not in the 饭桶's pool`);
    assert.ok(!i.effect && !i.story, `${i.id}: no effect`);
  }
  // …and no drop, 传闻, reward, errand, shop or scene of the world names one: the id appears in no world file but its own two rows.
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? (e.name === 'art' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
  // Every word a world file says, as a key or a value — less a festival's `dressing.frame`, a picture's name (「aicao」 is a door frame there, not the herb).
  const wordsOf = (x, out = new Set()) => {
    if (typeof x === 'string') out.add(x);
    else if (Array.isArray(x)) x.forEach(v => wordsOf(v, out));
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { out.add(k); if (k !== 'frame') wordsOf(v, out); }
    return out;
  };
  // lingtian.json's `story_seeds` is the one other file that names a herb: the table of where the story first gives its seed (tests/lingtian-sources.test.mjs).
  const files = walk(WORLD).filter(f => f.endsWith('.json') && !/\/(items|balance|lingtian)\.json$/.test(f));
  const named = files.map(f => [f, wordsOf(JSON.parse(fs.readFileSync(f, 'utf8')))]);
  for (const i of NEW) for (const [f, words] of named) assert.ok(!words.has(i.id), `${i.id} is named in ${path.relative(WORLD, f)}`);
  const prices = content.balance?.prices ?? {};
  for (const i of NEW) assert.deepEqual(prices[i.id], { buy: 0, sell: 0 }, `${i.id}: balance.json prices it at 0`);
});
